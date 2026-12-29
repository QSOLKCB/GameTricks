"""Compare Flag Run physics in offline Chromium. Raw tapes go in a new directory."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright
from profile_consumer import DEST, ROOT, destination_page, read, sources


def record(page, model, route, percent, directory, archive, disturb=False):
    case = dict(model=model, route=route, percent=percent, disturb=disturb)
    row = page.evaluate("async p => (await import('/feedback.js')).qualify(p)", case)
    tapes = row.pop("tapes")
    hashes = row["sha256"] = {}
    for name, tape in tapes.items():
        raw = tape.encode()
        hashes[name] = sha256(raw).hexdigest()
        stem = "disturbed" if disturb else f"{model}-{route}-{percent}"
        with (directory / f"{stem}-{name}.json").open("xb") as out:
            out.write(raw)
    if tapes["game"] != tapes["port"]:
        raise ValueError(f"Different decisions {case}")
    if model == 0:
        control = archive[f"flag-{route}-{percent}"]
        for field in ("ticks", "calls", "gateTicks", "hitTicks", "missed", "cleared", "rawS", "adjustedS"):
            if row["fixed"][field] != control[field]:
                raise ValueError(f"Changed fixed control {case} {field}")
        if hashes["unit"] != control["tapeSHA256"]:
            raise ValueError(f"Changed Jackal tape {case}")
    return row


def main(checkout, directory):
    previous = json.loads((ROOT / "docs/flag-run.json").read_bytes())
    archive = {entry["report"]["scenario"]: entry["report"] for entry in previous["flags"]}
    if previous["destination"] != DEST or len(archive) != 15:
        raise ValueError("Unexpected Flag Run reference")
    code = sources(checkout, True, True)
    directory.mkdir()
    with TemporaryDirectory() as temp, sync_playwright() as pw:
        port = Path(temp) / "vehicle"
        subprocess.run(["bun", "tools/port.js", "vehicle", port], cwd=ROOT, check=True, stdout=sys.stderr)
        files = {"/gametricks.mjs": (port / "gametricks.mjs").read_bytes(),
                 "/flag-driver.js": read(checkout, "tests/flag-driver.js"),
                 "/feedback.js": Path(__file__).with_name("feedback.js").read_bytes()}
        browser = pw.chromium.launch()
        page = destination_page(browser, code, files)
        rows = [record(page, m, r, p, directory, archive)
                for m in range(3) for r in range(3) for p in (100, 60, 95, 105, 140)]
        disturbed = record(page, 0, 0, 100, directory, archive, True)
        browser.close()
    counts = {}
    for mode in ("feedback", "fixed"):
        runs = [row[mode] for row in rows]
        counts[mode] = dict(demands=sum(r["calls"] for r in runs),
                            timeouts=sum(r["status"] == "timeout" for r in runs),
                            unfinished=sum(r["status"] != "finished" for r in runs),
                            hits=sum(len(r["hitTicks"]) for r in runs),
                            misses=sum(len(r["missed"]) for r in runs))
    result = dict(destination=DEST, browser=browser.version, counts=counts, rows=rows, disturbed=disturbed)
    print(json.dumps(result, allow_nan=False, separators=(",", ":")).replace('{"model":', '\n{"model":'))
    if not counts["feedback"]["hits"] or not disturbed["feedback"]["penaltyS"] or disturbed["feedback"]["status"] != "finished":
        raise ValueError("Missing strike or penalty")
    if any(not r.get("fault") for r in rows if r["percent"] != 100):
        raise ValueError("Incorrect adapter escaped detection")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("checkout", type=Path)
    parser.add_argument("directory", type=Path)
    args = parser.parse_args()
    main(args.checkout, args.directory)
