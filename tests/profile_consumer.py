"""Read one Outruin3D commit without changing the checkout. Requires WebGL."""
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


def sources(checkout):
    def read(name):
        return subprocess.check_output(["git", "-C", checkout, "show", DEST + ":" + name], text=True)

    # Use the destination's simulation and renderer. Stop before audio and the
    # game loop. The instrumentation exists only in this page's memory.
    scripts = []
    for path in re.findall(r'<script defer src="(src/[\w-]+\.js)"', read("index.html")):
        scripts.append(read(path))
        if path == "src/view.js":
            break
    code = "\n".join(scripts)
    if code.count("const scale=grip(") != 1:
        raise ValueError("Unexpected destination grip call")
    return code.replace("const scale=grip(", "const scale=globalThis.sceneGrip(")


def profile(browser, code, port, mode):
    page = browser.new_page(viewport=VIEW, offline=True, reduced_motion="reduce")
    files = {"/" + name: (port / name).read_bytes() for name in ("gametricks.mjs", "example.mjs")}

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
    run = page.evaluate(Path(__file__).with_name("consumer.js").read_text(),
                        dict(mode=mode, warm=WARM, count=COUNT))
    page.close()
    times = sorted(run["times"])
    run.update(medianMs=statistics.median(times), p95Ms=times[math.ceil(.95*COUNT)-1], worstMs=max(times))
    return run


def main(checkout):
    code = sources(checkout)
    with TemporaryDirectory() as temp, sync_playwright() as pw:
        port = Path(temp) / "vehicle"
        subprocess.run(["bun", "tools/port.js", "vehicle", port], cwd=ROOT, check=True, stdout=sys.stderr)
        flags = ["--enable-gpu", "--use-angle=gl", "--disable-software-rasterizer"]
        browser = pw.chromium.launch(args=flags)
        rows = []
        for mode in ("native", "ported", "ported", "native"):
            run = profile(browser, code, port, mode)
            states = run.pop("states")
            if not rows:
                baseline = states
            elif run["renderer"] != rows[0]["renderer"]:
                raise ValueError("Device changed")
            fields = ("acrossM", "alongM", "speedMS", "lateralMS", "slip")
            errors = [abs(a-b) for a, b in zip(states, baseline, strict=True)]
            run["maxStateError"] = {k: max(errors[i::len(fields)]) for i, k in enumerate(fields)}
            if max(errors) > 1e-8:
                raise ValueError("Divergent vehicle state")
            rows.append(run)
        print(json.dumps(dict(destination=DEST, browser=browser.version, flags=flags, viewport=VIEW,
                              warmup=WARM, samples=COUNT, runs=rows), indent=2, allow_nan=False))
        browser.close()


if __name__ == "__main__":
    main(sys.argv[1])
