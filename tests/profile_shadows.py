"""Time the Lab 22 scene, canvas paint and synchronous readback, offline."""
import json
import math
from pathlib import Path
import statistics
import sys

from playwright.sync_api import sync_playwright

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
VIEW = {"width": 1440, "height": 900}

RUN = """({path, reference}) => {
  const {scenes, surface, labs}=GameTricks;
  const lab=labs.find(l=>l.id==='stable');
  const params=Object.fromEntries(lab.fields.map(f=>[f.key,f.value]));
  const ctx=surface();
  const frames=[];
  for(let i=-8;i<64;i++) {
    const frame=(i+64)%64;
    const p={...params,path,frame};
    const start=performance.now();
    const view=scenes.stable(p, reference);
    view.paint(ctx,0);
    ctx.getImageData(0,0,1200,700);
    const ms=performance.now()-start;
    if(i>=0) frames.push({ms,...view.stats});
  }
  return {settings:{...params,path},reference,frames};
}"""


def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--disable-gpu", "--disable-webgl"])
        page = browser.new_page(viewport=VIEW, reduced_motion="reduce", offline=True)
        page.goto((ROOT / "index.html").as_uri()+"#stable")
        page.wait_for_selector("#metrics dd")
        # Drain thumbnail work before running a synchronous batch.
        page.evaluate("""async () => {
          for(let i=0;i<30;i++) await new Promise(requestAnimationFrame);
        }""")
        runs = []
        paths = ["pan"]
        if page.locator("#param-path").count():
            paths.append("turn")
        for path in paths:
            for reference in (True, False):
                run = page.evaluate(RUN, {"path": path, "reference": reference})
                times = sorted(frame["ms"] for frame in run["frames"])
                run.update(medianMs=statistics.median(times),
                           p95Ms=times[math.ceil(.95*len(times))-1], worstMs=max(times))
                runs.append(run)
        print(json.dumps(dict(browser=browser.version, viewport=VIEW, warmup=8, runs=runs)))
        browser.close()


if __name__ == "__main__":
    main()
