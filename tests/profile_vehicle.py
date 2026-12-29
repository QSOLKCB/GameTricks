"""Profile Lab 26 offline, with a checkout directory as the optional argument."""
import json
import math
from pathlib import Path
import statistics
import sys

from playwright.sync_api import sync_playwright

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
VIEW = {"width": 1440, "height": 900}
RUN = """({changes, rebuild})=>{
  const {labs,scenes,surface}=GameTricks;
  const def=labs.find(l=>l.id==='splitabs');
  const settings={...Object.fromEntries(def.fields.map(f=>[f.key,f.value])),...changes};
  const c=surface(),times=[];
  let pixels,stats;
  for(let n=-4;n<32;n++) {
    const variant=rebuild?{left:settings.right,right:settings.left}:{frame:settings.frame+1};
    const args=n%2?{...settings,...variant}:settings;
    const start=performance.now();
    const view=scenes.splitabs(args,true);
    view.paint(c,0);
    const data=c.getImageData(0,0,1200,700).data;
    const ms=performance.now()-start;
    if(n>=0) times.push(ms);
    if(n===30) { pixels=data; stats=view.stats; }
  }
  let fingerprint=2166136261;
  for(const v of pixels) fingerprint=Math.imul(fingerprint^v,16777619);
  return {settings,rebuild,stats,fingerprint:fingerprint>>>0,times};
}"""


def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--disable-gpu", "--disable-webgl"])
        page = browser.new_page(viewport=VIEW, reduced_motion="reduce", offline=True)
        page.goto((ROOT / "index.html").as_uri()+"#splitabs")
        page.wait_for_selector("#metrics dd")
        page.evaluate("async()=>{for(let i=0;i<30;i++) await new Promise(requestAnimationFrame)}")
        cases = [{}]
        if page.locator("#param-turning").count():
            cases += [dict(turning=True), dict(turning=True, fine=True)]
        runs = []
        for changes in cases:
            for rebuild in (False, True):
                run = page.evaluate(RUN, dict(changes=changes, rebuild=rebuild))
                times = sorted(run["times"])
                run.update(medianMs=statistics.median(times),
                           p95Ms=times[math.ceil(.95*len(times))-1], worstMs=max(times))
                runs.append(run)
        print(json.dumps(dict(browser=browser.version, viewport=VIEW, warmup=4, runs=runs)))
        browser.close()


if __name__ == "__main__":
    main()
