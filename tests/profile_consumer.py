"""Read one Outruin3D commit without changing the checkout. Requires WebGL."""
import argparse
import csv
import json
import math
from pathlib import Path
import re
import statistics
import subprocess
import sys
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

DEST = "bd329b2054cddd4b9aa2b56d0f9b236f86941a75"
ROOT = Path(__file__).resolve().parents[1]
VIEW = dict(width=1280, height=720)
WARM, COUNT = 24, 120


def read(checkout, name):
    return subprocess.check_output(["git", "-C", checkout, "show", DEST + ":" + name], text=True)


def sources(checkout, trials, flag_run=False):
    # Use the destination's simulation and renderer. Stop before audio and the
    # game loop. The instrumentation exists only in this page's memory.
    scripts = []
    for path in re.findall(r'<script defer src="(src/[\w-]+\.js)"', read(checkout, "index.html")):
        scripts.append(read(checkout, path))
        if path == "src/view.js":
            break
    code = "\n".join(scripts)
    hooks = {"const scale=grip(": "const scale=globalThis.sceneGrip("}
    if trials:
        hooks["const scale=grip("] = "globalThis.motionContext?.(c.id,off);const scale=globalThis.sceneGrip("
        hooks["delivered+=Math.min(demand,"] = "globalThis.captureCorner?.(i,load);delivered+=Math.min(demand,"
        fixture = "flag_trial.js" if flag_run else "consumer_trials.js"
        code += "\n" + Path(__file__).with_name(fixture).read_text()
    for original, replacement in hooks.items():
        if code.count(original) != 1:
            raise ValueError("Unexpected destination grip call")
        code = code.replace(original, replacement)
    return code


def destination_page(browser, code, files):
    page = browser.new_page(viewport=VIEW, offline=True, reduced_motion="reduce")

    def serve(route):
        path = route.request.url.removeprefix("http://localhost")
        if path == "/":
            route.fulfill(content_type="text/html", body='<canvas id="road"></canvas><canvas id="fx"></canvas>'
                          '<style>canvas{position:absolute;inset:0;width:100%;height:100%}</style>')
        elif path in files:
            route.fulfill(content_type="text/javascript", body=files[path])
        else:
            route.abort()

    page.route("**/*", serve)
    page.goto("http://localhost/")
    page.add_script_tag(content=code)
    return page


def profile(browser, code, files, mode, scenario, keep_trace):
    page = destination_page(browser, code, files)
    run = page.evaluate(Path(__file__).with_name("consumer.js").read_text(),
                        dict(mode=mode, warm=WARM, count=COUNT, scenario=scenario, keepTrace=keep_trace))
    page.close()
    times = sorted(run["times"])
    run.update(medianMs=statistics.median(times), p95Ms=times[math.ceil(.95*COUNT)-1], worstMs=max(times))
    return run


def compare(browser, code, files, scenario, trace_dir):
    rows = []
    for mode in ("native", "ported", "ported", "native"):
        run = profile(browser, code, files, mode, scenario, bool(trace_dir and not rows))
        states = run.pop("states")
        trace = run.pop("trace", [])
        if not rows:
            baseline = states
            if trace_dir:
                if len(trace) != run["report"]["calls"]:
                    raise ValueError("Incomplete axle trace")
                with (trace_dir / (scenario + ".csv")).open("x", newline="") as f:
                    writer = csv.writer(f)
                    if scenario.startswith("flag-"):
                        loads = [role+wheel+"KN" for role in ("native", "port") for wheel in ("FL", "FR", "RL", "RR")]
                        writer.writerow(["tick", "ax", "ay", "mu", "support", "lateral", *loads,
                                         "nativeScale", "portScale", "nativeCapacity", "portCapacity",
                                         "nativeUtilisation", "portUtilisation"])
                    else:
                        writer.writerow(["tick", "car", "shoulder", "mu", "support", "rearGrip",
                                         "nativeFrontKN", "portFrontKN", "nativeRearKN", "portRearKN",
                                         "nativeScale", "portScale"])
                    writer.writerows(trace)
        elif run["renderer"] != rows[0]["renderer"] or run.get("report") != rows[0].get("report"):
            raise ValueError("Device or replay changed")
        fields = ("acrossM", "alongM", "speedMS", "lateralMS", "slip")
        errors = [abs(a-b) for a, b in zip(states, baseline, strict=True)]
        run["maxStateError"] = {k: max(errors[i::len(fields)]) for i, k in enumerate(fields)}
        if max(errors) > 1e-8:
            raise ValueError("Divergent vehicle state")
        rows.append(run)
    return rows


def main(checkout, trace_dir, flag_run=False):
    code = sources(checkout, trace_dir, flag_run)
    with TemporaryDirectory() as temp, sync_playwright() as pw:
        port = Path(temp) / "vehicle"
        subprocess.run(["bun", "tools/port.js", "vehicle", port], cwd=ROOT, check=True, stdout=sys.stderr)
        files = {"/" + name: (port / name).read_bytes() for name in ("gametricks.mjs", "example.mjs")}
        if trace_dir:
            driver = "/flag-driver.js" if flag_run else "/drift-driver.js"
            files[driver] = read(checkout, "tests"+driver)
            trace_dir.mkdir()
        flags = ["--enable-gpu", "--use-angle=gl", "--disable-software-rasterizer"]
        browser = pw.chromium.launch(args=flags)
        trials = ["left", "right", "drift0", "drift1", "drift2"] if trace_dir else [None]
        if flag_run:
            trials = [f"flag-{r}-{p}" for r in range(3) for p in (100, 60, 95, 105, 140)]
        rows, tapes = [], {}
        for case in trials:
            runs = compare(browser, code, files, case, trace_dir)
            if flag_run:
                report = runs[0]["report"]
                key, digest = report["course"], report["tapeSHA256"]
                if tapes.setdefault(key, digest) != digest:
                    raise ValueError("Driver inputs changed across lateral multipliers")
            rows.extend(runs)
        print(json.dumps(dict(destination=DEST, browser=browser.version, flags=flags, viewport=VIEW,
                              warmup=WARM, samples=COUNT, runs=rows), indent=2, allow_nan=False))
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("checkout", type=Path)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--traces", type=Path, help="Run shoulder and drift trials and create this new CSV directory")
    modes.add_argument("--flags", type=Path, help="Replay Flag Run tapes and create this new CSV directory")
    args = parser.parse_args()
    main(args.checkout, args.traces or args.flags, args.flags is not None)
