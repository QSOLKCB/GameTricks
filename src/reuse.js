// Horizontal integer motion on a row-major receiver mask.
(() => {
  'use strict';
  const period=80;
  // Newest first. Reject off-screen history and optional centre-ray changes.
  function resolveShadow(frames,width,motion,reject) {
    if(!Number.isInteger(width) || width<=0 || !frames.length ||
       !frames[0].samples.length || frames[0].samples.length%width)
      throw new RangeError('Expected nonempty rectangular masks');
    const current=frames[0], n=current.samples.length;
    for(const f of frames) {
      if(f.samples.length!==n || (reject && f.hard?.length!==n) ||
         (motion && !Number.isSafeInteger(f.motionX??f.cx)))
        throw new RangeError('Inconsistent history masks or noninteger motion');
    }
    const values=new Float32Array(n);
    let rejected=0, outside=0;
    for(let i=0;i<n;i++) {
      const x=i%width;
      let sum=current.samples[i], count=1;
      for(let k=1;k<frames.length;k++) {
        // The game's object velocity does not describe a camera teleport.
        const old=frames[k], shift=motion ? (old.motionX??old.cx)-(current.motionX??current.cx) : 0;
        if(x+shift<0 || x+shift>=width) { outside++; continue; }
        const j=i+shift;
        if(reject && old.hard[j]!==current.hard[i]) { rejected++; continue; }
        sum+=old.samples[j]; count++;
      }
      values[i]=sum/count;
    }
    return {values,rejected,outside,reused:n*(frames.length-1)-rejected-outside};
  }

  // Compare retained history with a reconstruction starting at the cut.
  // This isolates old history from the noise in the current sample.
  function cutError(kept,reset) {
    if(!kept.length || kept.length!==reset.length) throw new RangeError('Expected equal masks');
    let changed=0,total=0;
    for(let i=0;i<kept.length;i++) {
      const difference=Math.abs(kept[i]-reset[i]);
      if(!Number.isFinite(difference)) throw new RangeError('Non-finite mask difference');
      if(difference>1/255) changed++;
      total+=difference;
    }
    return {changed,mae:total/kept.length};
  }
  function historyWindow(frame,count,camera) {
    if(!Number.isInteger(frame) || frame<0 || frame>=period ||
       !Number.isInteger(count) || count<1 || count>12 || !['loop','keep','reset'].includes(camera))
      throw new RangeError('Invalid shadow history');
    return camera==='reset'?Math.min(count,1+frame%40):count;
  }
  Object.assign(GameTricks,{resolveShadow,cutError,historyWindow,historyPeriod:period});
})();
