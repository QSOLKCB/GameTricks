"""Offline Lab 19/23/24 comparisons. Pass a checkout directory to profile a baseline."""
import json
import math
from pathlib import Path
import statistics
import sys

from playwright.sync_api import sync_playwright

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
VIEW = {"width": 1440, "height": 900}

RUN = """({id,changes})=>{
  const {labs,scenes,surface}=GameTricks;
  const def=labs.find(l=>l.id===id);
  const settings=Object.fromEntries(def.fields.map(f=>[f.key,f.value]));
  const p={...settings,...changes},c=surface(),times=[];
  let pixels,stats;
  for(let n=-2;n<12;n++) {
    // Alternate two inputs to force the relevant calculation on each frame.
    const variant=id==='reuse'?{frame:(p.frame+1)%80}:id==='contact'?{lift:p.lift+.025}:{reach:p.reach-.25};
    const args=n%2?{...p,...variant}:p;
    const start=performance.now();
    const view=scenes[id](args);
    view.paint(c,0);
    const data=c.getImageData(0,0,1200,700).data;
    const ms=performance.now()-start;
    if(n>=0) times.push(ms);
    if(n===10) { pixels=data; stats=view.stats; }
  }
  let fingerprint=2166136261;
  for(const v of pixels) fingerprint=Math.imul(fingerprint^v,16777619);
  return {id,settings:p,stats,fingerprint:fingerprint>>>0,times};
}"""


def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--disable-gpu", "--disable-webgl"])
        page = browser.new_page(viewport=VIEW, reduced_motion="reduce", offline=True)
        page.goto((ROOT / "index.html").as_uri()+"#reuse")
        page.wait_for_selector("#metrics dd")
        page.evaluate("async()=>{for(let i=0;i<30;i++) await new Promise(requestAnimationFrame)}")
        cases = [("reuse", {}), ("contact", {}), ("ssgi", {})]
        if page.locator("#param-camera").count():
            cases += [
                ("reuse", dict(camera="keep", frame=40)),
                ("reuse", dict(camera="reset", frame=40)),
                ("contact", dict(blocker="outside", lift=.25)),
                ("ssgi", dict(panel="orange", probe="open")),
                ("ssgi", dict(panel="orange", probe="local")),
                ("ssgi", dict(panel="orange", probe="open", wall=True)),
                ("ssgi", dict(panel="orange", probe="local", wall=True)),
            ]
        runs = []
        for lab, changes in cases:
            run = page.evaluate(RUN, dict(id=lab, changes=changes))
            times = sorted(run["times"])
            run.update(medianMs=statistics.median(times),
                       p95Ms=times[math.ceil(.95*len(times))-1], worstMs=max(times))
            runs.append(run)
        print(json.dumps(dict(browser=browser.version, viewport=VIEW, warmup=2, runs=runs)))
        browser.close()


if __name__ == "__main__":
    main()
