"""Record fresh offline exports or compare a previous file in a new process."""
import argparse
import hashlib
import json
import math
from pathlib import Path
from random import Random
from urllib.parse import urlencode

from playwright.sync_api import sync_playwright
from browser import LABS, LOCAL
from readings import check_readings

SEED, ROUNDS = 26006, 40

# Read the visible controls after a browser hash navigation. The full browser
# suites exercise downloads. For the high-volume sweep read the same Blob
# before handing it to the download manager, without writing 1,118 files.
SNAPSHOT = """async hash=>{
  if(location.hash!==hash) {
    await new Promise(resolve=>{
      addEventListener('hashchange',resolve,{once:true});
      location.hash=hash;
    });
  }
  await new Promise(requestAnimationFrame);
  const fields={};
  for(const input of document.querySelectorAll('[id^="param-"]')) {
    const v=input.type==='checkbox'?input.checked:input.type==='range'?input.valueAsNumber:input.value;
    fields[input.id.slice(6)]=v;
  }
  const get=id=>document.getElementById(id);
  const snapshot={fields,cut:get('wipe').valueAsNumber,
    compare:get('compare').getAttribute('aria-pressed')==='true',
    labels:[get('before').textContent,get('after').textContent],
    metrics:Array.from(document.querySelectorAll('#metrics dt,#metrics dd'),e=>e.textContent)};
  let blob;
  const create=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;
  try {
    URL.createObjectURL=data=>{blob=data; return create.call(URL,data);};
    HTMLAnchorElement.prototype.click=function() {
      if(!this.download || !this.href.startsWith('blob:')) throw Error('Invalid download');
      snapshot.filename=this.download;
      URL.revokeObjectURL(this.href);
    };
    get('export').click();
  } finally {
    URL.createObjectURL=create;
    HTMLAnchorElement.prototype.click=click;
  }
  if(blob?.type!=='application/json') throw Error('Missing JSON export');
  return [snapshot,await blob.text()];
}"""


def cases(labs):
    rng = Random(SEED)
    for round_id in range(-3, ROUNDS):
        for lab in labs:
            args = {}
            for f in lab["fields"]:
                if round_id == -3:
                    value = f["value"]
                elif "options" in f or isinstance(f["value"], bool):
                    choices = list(f["options"]) if "options" in f else [False, True]
                    value = choices[0] if round_id == -2 else (
                        choices[-1] if round_id == -1 else rng.choice(choices))
                else:
                    ticks = round((f["max"]-f["min"])/f["step"])
                    step = {-2: 0, -1: ticks}.get(round_id)
                    if step is None:
                        step = rng.randrange(ticks+1)
                    value = round(f["min"]+step*f["step"], 6)
                args[f["key"]] = value
            compare = round_id != -3 and (round_id < 0 or bool(rng.getrandbits(1)))
            cut = rng.randint(1, 99) if compare and not lab.get("overlay") else lab.get("cut", 50)
            query = {k: str(v).lower() if isinstance(v, bool) else v for k, v in args.items()}
            if compare:
                query.update(compare="true", cut=cut)
            lab_id = lab["id"]
            fragment = "#"+lab_id+("?" + urlencode(query) if round_id != -3 else "")
            if lab_id == "stable" and args["mask"]:
                args["errors"] = False
            yield lab, fragment, args, compare, cut


def fixture(i):
    # Independently reconstruct the continuous inputs, including pedal-only indices.
    state = 26003
    def draw():
        nonlocal state
        state = (1664525*state + 1013904223) % (1 << 32)
        return state / (1 << 32)
    for _ in range(4*i):
        draw()
    return dict(speed=30+100*draw(), pedal=100*draw(), left=.1+1.1*draw(),
                right=.1+1.1*draw(), transfer=bool(i & 1), pair=bool(i & 2))


def verify(lab, params, compare, cut, ui, report):
    name = lab["id"]
    assert report["schema"] == "GameTricks/1" and report["lab"] == name
    assert ui["fields"] == params, (ui["fields"], params)
    assert (ui["compare"], ui["cut"]) == (compare, cut)
    settings = params.copy()
    if name == "splitabs" and params["turning"]:
        preset = "c677" if params["case677"] else params["loadCase"]
        if preset != "manual":
            inputs = fixture(int(preset[1:]))
            assert report["measured"]["fixture"] == inputs
            settings.update(inputs)
    assert settings == report["settings"], (settings, report["settings"])
    if "frame" in params:
        assert params["frame"] == report["measured"]["frame"]
    labels = lab["compare"]
    if name == "contact" and params["view"] == "truth":
        labels = ["Geometry", "Screen trace"]
    if name == "ssgi" and params["panel"] == "orange":
        labels = ["Zero on miss", "Local probe" if params["probe"] == "local" else "Open probe"]
    assert ui["labels"] == labels and report["reference"] == (labels[0] if compare else None)
    assert ("referenceMeasurements" in report) == (compare and not lab.get("overlay", False))
    for key in ("measured", "referenceMeasurements"):
        if key in report:
            finite(report[key], key)
            report[key].pop("generationMs", None)
    check_readings(name, params, report["measured"], report.get("referenceMeasurements"), ui["metrics"])


def finite(value, path):
    if isinstance(value, dict):
        for key, item in value.items():
            finite(item, path+"."+key)
    elif isinstance(value, list):
        for i, item in enumerate(value):
            finite(item, f"{path}[{i}]")
    elif value is None:
        # JSON also turns NaN and infinity into null. Only absent pressure
        # divergence is an intentional null in these numeric measurements.
        assert path == "measured.pressureSplit", path
    elif isinstance(value, (int, float)):
        assert math.isfinite(value), path


def match(expected, actual, path="export"):
    # Python would otherwise accept a boolean in place of 0 or 1.
    assert type(expected) is type(actual), (path, type(expected), type(actual))
    if isinstance(expected, dict):
        assert expected.keys() == actual.keys(), (path, expected.keys() ^ actual.keys())
        for key in sorted(expected):
            match(expected[key], actual[key], path+"."+key)
    elif isinstance(expected, list):
        assert len(expected) == len(actual), (path, len(expected), len(actual))
        for i, (left, right) in enumerate(zip(expected, actual)):
            match(left, right, f"{path}[{i}]")
    else:
        assert expected == actual, (path, expected, actual)


def run(path, replay):
    if not __debug__:
        raise RuntimeError("Assertions must be enabled")
    digest = hashlib.sha256()
    errors = []
    with path.open("r" if replay else "x") as stream, sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--disable-gpu", "--disable-webgl"])
        page = browser.new_page(offline=True, reduced_motion="reduce", viewport=dict(width=1440, height=900))
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
        page.on("requestfailed", lambda req: errors.append(req.url))
        page.on("request", lambda req: errors.append(req.url) if not req.url.startswith(LOCAL.rsplit("/", 1)[0]+"/") else None)
        page.goto(LOCAL)
        page.wait_for_selector("#metrics dd")
        labs = page.evaluate("GameTricks.labs")
        assert tuple(l["id"] for l in labs) == LABS
        for index, (lab, original, params, compare, cut) in enumerate(cases(labs)):
            fragment = original
            try:
                if replay:
                    expected = json.loads(stream.readline())
                    fragment = expected["replay"]
                ui, raw = page.evaluate(SNAPSHOT, fragment)
                assert not errors, errors
                assert ui["filename"] == f"GameTricks-{lab['id']}.json"
                result = json.loads(raw)
                verify(lab, params, compare, cut, ui, result)
                line = json.dumps(result, sort_keys=True, separators=(",", ":"), allow_nan=False)+"\n"
                if replay:
                    match(expected, result)
                else:
                    stream.write(line)
                digest.update(line.encode())
            except Exception as exc:
                raise RuntimeError(f"seed {SEED}, case {index}, input {original}, replay {fragment}") from exc
        assert index+1 == len(LABS)*(ROUNDS+3)
        if replay:
            assert not stream.read(), "Unexpected extra records"
        browser.close()
    print(json.dumps(dict(seed=SEED, browser=browser.version, labs=len(LABS), seeded=ROUNDS*len(LABS),
                          total=index+1, sha256=digest.hexdigest())))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", type=Path)
    parser.add_argument("--replay", action="store_true")
    args = parser.parse_args()
    run(args.path, args.replay)
