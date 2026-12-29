"""Lab 19 partial-cut fixture using the real aircraft masks, offline."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

RUN = """()=>{
  const {surface,scenes,resolveShadow,discSamples,cutError}=GameTricks;
  const width=480,height=280,n=width*height,c=surface(width,height);
  c.scale(.4,.4); // cancel the presentation scale, one source texel per pixel
  const travel=48,radius=10,history=8;
  const p={travel,radius,history,only:true,motion:true,reject:true,camera:'loop'};
  const fresh=(frame,radius)=>{
    scenes.reuse({...p,frame,radius},true).paint(c);
    const data=c.getImageData(0,0,width,height).data;
    const mask=new Uint8Array(n);
    for(let i=0;i<n;i++) {
      if(data[i*4]!==0 && data[i*4]!==255) throw new Error('Interpolated binary mask');
      mask[i]=+(data[i*4]===0);
    }
    return mask;
  };
  // Both strategies see the same noise. Slide the complete masks without
  // cropping the silhouette. Label static receiver strips every 32 pixels.
  const cache=new Map();
  function sample(frame) {
    if(!cache.has(frame)) cache.set(frame,{samples:fresh(frame,radius),hard:fresh(frame,0)});
    return cache.get(frame);
  }
  function trial(jump) {
    const frames=[];
    let resetMae=0,identityMae=0;
    const residual=[];
    for(let frame=33;frame<48;frame++) {
      const shift=frame>=40?jump:0,src=sample(frame);
      const hard=new Uint8Array(n),samples=new Uint8Array(n),identity=new Int16Array(n);
      for(let i=0;i<n;i++) {
        const x=i%width-shift;
        if(x>=0) { samples[i]=src.samples[i-shift]; hard[i]=src.hard[i-shift]; }
        identity[i]=2*Math.floor(x/32)+hard[i];
      }
      const cx=Math.round(256+travel*Math.sin(frame*Math.PI*2/80))+shift;
      frames.unshift({samples,hard,identity,cx});
      if(frames.length>history) frames.pop();
      if(frame<40) continue;
      const reset=resolveShadow(frames.slice(0,jump?frame-39:history),width,true,true).values;
      const tagged=frames.map(f=>({...f,hard:f.identity}));
      const candidate=resolveShadow(tagged,width,true,true).values;
      // Isolate old samples from the filter's own rejection of fresh history.
      const clean=resolveShadow(tagged.slice(0,jump?frame-39:history),width,true,true).values;
      residual.push(cutError(candidate,clean).changed);
      const dense=new Float32Array(n);
      for(const [dx,dy] of discSamples(radius,96)) {
        const offset=width*Math.round(dy)+Math.round(dx);
        for(let i=0;i<n;i++) dense[i]+=hard[i+offset]||0;
      }
      for(let i=0;i<n;i++) dense[i]/=96;
      const baseline=cutError(reset,dense).mae;
      if(!jump && Math.abs(baseline-scenes.reuse({...p,frame}).stats.mae)>1e-9)
        throw new Error('Continuous control differs from Lab 19');
      resetMae+=baseline/8;
      identityMae+=cutError(candidate,dense).mae/8;
    }
    return {jump,resetMae,identityMae,residual};
  }
  return {travel,radius,history,continuous:trial(0),partial:trial(12)};
}"""

if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--disable-gpu", "--disable-webgl"])
        page = browser.new_page(offline=True, reduced_motion="reduce")
        page.goto((Path(__file__).resolve().parents[1] / "index.html").as_uri()+"#reuse")
        print(json.dumps(page.evaluate(RUN), indent=2))
        browser.close()
