"""Matched offline comparison runs. Pass a checkout, optionally a baseline JSON."""
import json
import math
from pathlib import Path
import statistics
import sys

from playwright.sync_api import sync_playwright

VIEW = {"width": 1440, "height": 900}
# Compare on. Render and synchronously read both complete views before the
# divider, or one combined chart for Lab 26. Digests are outside the timer.
RUN = """async ([id,changes,key,variant])=>{
  const {surface,labs,scenes}=GameTricks;
  const lab=labs.find(l=>l.id===id), render=scenes[id];
  const settings={...Object.fromEntries(lab.fields.map(f=>[f.key,f.value])),...changes};
  const canvas=surface(), frames=[];
  const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
    n=>n.toString(16).padStart(2,'0')).join('');
  const path=id==='stable';
  for(let i=-8;i<(path?64:24);i++) {
    const p={...settings};
    if(path) p.frame=(i+64)%64;
    else if(i%2) p[key]=variant;
    const start=performance.now();
    const view=render.pair?render.pair(p):render(p,!!lab.overlay);
    const views=lab.overlay?[view]:[view,view.reference||render(p,true)];
    const bytes=views.map(v=>{
      v.paint(canvas,0);
      return canvas.getImageData(0,0,1200,700).data;
    });
    const ms=performance.now()-start;
    if(i>=0) frames.push({ms,rgba:await Promise.all(bytes.map(digest)),
      stats:await digest(new TextEncoder().encode(JSON.stringify(views.map(v=>v.stats))))});
  }
  return {id,settings,alternate:path?'frames 0..63':{[key]:variant},frames};
}"""

CASES = [
    ("stable", dict(path="turn", size=size), None, None) for size in ("32", "256")
] + [
    ("reuse", dict(camera="keep", frame=40), "frame", 41),
    ("contact", dict(blocker="outside", lift=.25), "lift", .275),
    ("ssgi", dict(panel="orange", wall=True, probe="local"), "reach", 4.25),
    ("splitabs", dict(turning=True), "frame", 36),
]


def profile(root):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--disable-gpu", "--disable-webgl"])
        page = browser.new_page(viewport=VIEW, reduced_motion="reduce", offline=True)
        page.goto((root / "index.html").resolve().as_uri()+"#stable")
        page.wait_for_selector("#metrics dd")
        page.evaluate("async()=>{for(let i=0;i<30;i++) await new Promise(requestAnimationFrame)}")
        runs = []
        for case in CASES:
            run = page.evaluate(RUN, case)
            times = sorted(f["ms"] for f in run["frames"])
            run.update(medianMs=statistics.median(times),
                       p95Ms=times[math.ceil(.95*len(times))-1], worstMs=max(times))
            runs.append(run)
        result = dict(browser=browser.version, viewport=VIEW, warmup=8, runs=runs)
        browser.close()
        return result


def compare(a, b):
    for key in ("browser", "viewport", "warmup"):
        if a[key] != b[key]:
            raise ValueError(f"Different {key}")
    # Older controls lack these opt-in fields. An enabled trial must still fail.
    defaults = {"stable": {"matched": False, "band": "fixed"},
                "splitabs": {"valves": "sampled", "case677": False, "impulse": "live"}}
    for x, y in zip(a["runs"], b["runs"], strict=True):
        x = {**x, "settings": {**defaults.get(x["id"], {}), **x["settings"]}}
        y = {**y, "settings": {**defaults.get(y["id"], {}), **y["settings"]}}
        for key in ("id", "settings", "alternate"):
            if x[key] != y[key]:
                raise ValueError(f"Different {key}")
        for i, (old, new) in enumerate(zip(x["frames"], y["frames"], strict=True)):
            for key in ("rgba", "stats"):
                if old[key] != new[key]:
                    raise ValueError(f"{x['id']} {x['settings']} frame {i} differs in {key}")


if __name__ == "__main__":
    result = profile(Path(sys.argv[1]))
    if len(sys.argv) > 2:
        compare(json.loads(Path(sys.argv[2]).read_text()), result)
    print(json.dumps(result))
