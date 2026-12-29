"""Pass a tree and optional baseline JSON, --paired BASE BRANCH, or --trials TREE."""
import json
import math
from pathlib import Path
import statistics
import sys

from playwright.sync_api import sync_playwright

VIEW = {"width": 1440, "height": 900}
# Compare on. Render and synchronously read both complete views before the
# divider, or one combined chart for Lab 26. Digests are outside the timer.
PREPARE = """([id,changes,key,variant])=>{
  const {surface,labs,scenes}=GameTricks;
  const lab=labs.find(l=>l.id===id), render=scenes[id];
  const settings={...Object.fromEntries(lab.fields.map(f=>[f.key,f.value])),...changes};
  const canvas=surface(), frames=[];
  const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
    n=>n.toString(16).padStart(2,'0')).join('');
  const path=id==='stable';
  const frame=async i=>{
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
  };
  const result={id,settings,alternate:path?'frames 0..63':{[key]:variant},frames};
  return {frame,result,count:path?64:24};
}"""
RUN = """async args=>{
  const {frame,result,count}=(""" + PREPARE + """)(args);
  for(let i=-8;i<count;i++) await frame(i);
  return result;
}"""

CASES = [
    ("stable", dict(path="turn", size=size), None, None) for size in ("32", "256")
] + [
    ("reuse", dict(camera="keep", frame=40), "frame", 41),
    ("contact", dict(blocker="outside", lift=.25), "lift", .275),
    ("ssgi", dict(panel="orange", wall=True, probe="local"), "reach", 4.25),
    ("splitabs", dict(turning=True), "frame", 36),
]

# Compare the opt-in calculations on the same checkout. Alternating exact
# inputs forces the braking solver to run again instead of redrawing a chart.
TRIALS = [
    ("stable", dict(path="turn", size=size, yaw=yaw, matched=True, blend=True, band=band), None, None)
    for size, yaw in (("64", 45), ("256", 90)) for band in ("quarter", "median")
] + [
    ("splitabs", dict(turning=True, impulse=pressure, loadCase="c125", midLoad=mid), "loadCase", "c293")
    for pressure in ("frozen", "live") for mid in (False, True)
]


def open_page(browser, root):
    page = browser.new_page(viewport=VIEW, reduced_motion="reduce", offline=True)
    page.goto((root / "index.html").resolve().as_uri()+"#stable")
    page.wait_for_selector("#metrics dd")
    page.evaluate("async()=>{for(let i=0;i<30;i++) await new Promise(requestAnimationFrame)}")
    return page


def paired_frames(pages, case):
    # Neighbouring samples see similar host load. Alternate which revision
    # draws first. Each page keeps its own surfaces, scene and caches.
    handles = [page.evaluate_handle(PREPARE, case) for page in pages]
    try:
        count = handles[0].evaluate("test=>test.count")
        for i in range(-8, count):
            for handle in (handles if i % 2 == 0 else reversed(handles)):
                handle.evaluate("(test,i)=>test.frame(i)", i)
        return [handle.evaluate("test=>test.result") for handle in handles]
    finally:
        for handle in handles:
            handle.dispose()


def profile(root, peer=None, cases=CASES):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--disable-gpu", "--disable-webgl"])
        pages = [open_page(browser, root)]
        if peer:
            pages.append(open_page(browser, peer))
        results = [dict(browser=browser.version, viewport=VIEW, warmup=8, runs=[]) for _ in pages]
        for case in cases:
            rows = paired_frames(pages, case) if peer else [pages[0].evaluate(RUN, case)]
            for result, run in zip(results, rows, strict=True):
                times = sorted(f["ms"] for f in run["frames"])
                run.update(medianMs=statistics.median(times),
                           p95Ms=times[math.ceil(.95*len(times))-1], worstMs=max(times))
                result["runs"].append(run)
        browser.close()
        if peer:
            compare(*results)
            return dict(baseline=results[0], branch=results[1])
        return results[0]


def compare(a, b):
    for key in ("browser", "viewport", "warmup"):
        if a[key] != b[key]:
            raise ValueError(f"Different {key}")
    # Older controls lack these opt-in fields. An enabled trial must still fail.
    defaults = {"stable": {"matched": False, "band": "fixed"},
                "splitabs": {"valves": "sampled", "case677": False, "impulse": "live",
                             "midLoad": False, "loadCase": "manual"}}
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
    if sys.argv[1] == "--paired":
        result = profile(Path(sys.argv[2]), Path(sys.argv[3]))
    elif sys.argv[1] == "--trials":
        first = profile(Path(sys.argv[2]), cases=TRIALS)
        second = profile(Path(sys.argv[2]), cases=reversed(TRIALS))
        compare(first, {**second, "runs": second["runs"][::-1]})
        result = dict(forward=first, reverse=second)
    else:
        result = profile(Path(sys.argv[1]))
        if len(sys.argv) > 2:
            compare(json.loads(Path(sys.argv[2]).read_text()), result)
    print(json.dumps(result))
