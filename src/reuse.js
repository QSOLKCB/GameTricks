// Orthographic view. A translating aircraft casts a soft shadow onto a flat deck.
// All positions are integer receiver pixels so replay needs no resampling.
(() => {
  'use strict';
  const {surface,poly,disk,label,gradient,glow,discSamples,random}=GameTricks;
  const w=480,h=280,period=80,size=240,cy=184;
  const centre=(frame,travel)=>Math.round(256+travel*Math.sin(frame*Math.PI*2/period));

  function aircraft(c) {
    const ink='#122237',orange='#ff702f',trim='#ffc861',alloy='#57697b';
    for(const side of [1,-1]) {
      c.save(); c.scale(side,1);
      poly(c,ink,[2,-20,92,14,94,25,4,20]);
      poly(c,orange,[9,-15,89,14,90,21,9,13]);
      poly(c,trim,[14,-13,89,14,70,12,16,-6]);
      poly(c,ink,[25,4,81,16,50,16]);
      poly(c,'#fff1c8',[49,0,59,3,60,17,51,16]);
      poly(c,ink,[18,-10,26,-22,37,-17,39,32,19,32]);
      poly(c,alloy,[21,-9,28,-17,34,-14,36,24,21,24]);
      poly(c,ink,[23,-8,33,-10,33,-4,23,-3]);
      poly(c,orange,[25,0,31,-2,32,20,25,20]);
      poly(c,ink,[5,17,11,13,49,34,49,40,7,33]);
      poly(c,orange,[9,20,46,35,46,37,10,31]);
      for(let i=0;i<4;i++) disk(c,24+3*i,30,1.5,'#6ffaff');
      poly(c,ink,[69,2,75,3,77,25,71,27]);
      disk(c,73,6,1.7,side>0?'#7af7bc':'#ff6555');
      c.restore();
    }
    poly(c,ink,[0,-53,9,-36,18,2,10,35,-10,35,-18,2,-9,-36]);
    poly(c,orange,[0,-48,7,-31,14,2,7,29,-7,29,-14,2,-7,-31]);
    poly(c,trim,[0,-46,7,-30,14,2,6,22,0,8]);
    poly(c,ink,[0,-32,7,-17,8,-6,0,2,-8,-6,-7,-17]);
    poly(c,'#7fcde1',[0,-27,5,-15,5,-9,0,-4,-4,-10]);
    for(let y=10;y<26;y+=4) poly(c,null,[-5,y,5,y],ink,2);
  }

  function deck() {
    const c=surface(w,h);
    c.fillStyle=gradient(c,0,h,[[0,'#7cb8bc'],[.7,'#c8e0d4'],[1,'#96bdbb']]);
    c.fillRect(0,0,w,h);
    const noise=random(611);
    for(let i=0;i<3500;i++) {
      c.fillStyle='#31435113'; c.fillRect(noise()*w,noise()*h,noise()*4,.6);
    }
    for(let x=0;x<w;x+=80) for(let y=0;y<h;y+=70) {
      c.strokeStyle='#31576b55'; c.lineWidth=.8; c.strokeRect(x,y,80,70);
      for(const a of [4,76]) for(const b of [4,66]) disk(c,x+a,y+b,.9,'#29405b80');
    }
    for(const y of [12,256]) {
      c.fillStyle='#19394d'; c.fillRect(0,y,w,10);
      for(let x=0;x<w;x+=16) poly(c,'#fec253',[x,y,x+7,y,x+1,y+10,x-6,y+10]);
    }
    c.strokeStyle='#ffffff8a'; c.lineWidth=4;
    c.beginPath(); c.arc(240,140,104,0,Math.PI*2); c.stroke();
    for(let x=0;x<w;x+=23) c.fillRect(x,139,13,2);
    label(c,'19',28,122,'#365e6e9c',45);
    label(c,'DECK',30,134,'#365e6ec7',9);
    return c.getImageData(0,0,w,h).data;
  }

  // Sample a jittered parallel light direction by translating the silhouette.
  // Bake a denser independent visibility estimate strictly for scoring.
  let mask,ground,target,targetRadius;
  const cache=new Map();
  function prepare(radius) {
    if(!mask) {
      const c=surface(size,size);
      c.translate(size/2,size/2);
      aircraft(c);
      mask=c.getImageData(0,0,size,size).data.filter((v,i)=>i%4===3).map(a=>+(a>=128));
      ground=deck();
    }
    if(radius===targetRadius) return;
    targetRadius=radius;
    target=new Float32Array(size*size);
    const directions=discSamples(radius,96);
    for(const [dx,dy] of directions) {
      const offset=Math.round(dy)*size+Math.round(dx);
      for(let y=50;y<180;y++) for(let x=0;x<size;x++) {
        const i=y*size+x;
        target[i]+=mask[i+offset];
      }
    }
    for(let i=0;i<target.length;i++) target[i]/=directions.length;
    cache.clear();
  }

  // Bounds include the entire silhouette plus the largest disc (16 px).
  // Extra transparent columns on both sides keep offset reads in padding.
  const localIndex=(x,y,cx)=>(y-cy+size/2)*size+x-cx+size/2;
  function shadowFrame(frame,travel,radius,cut) {
    const offset=cut ? (frame<40?72:-72) : 0;
    const motionX=centre(frame,travel),cx=motionX+offset,key=[frame,cx,offset].join('/');
    if(cache.has(key)) return cache.get(key);
    const noise=random(0x74d38+frame*371), samples=new Uint8Array(w*h);
    const hard=new Uint8Array(w*h);
    for(let y=cy-70;y<cy+60;y++) {
      for(let x=Math.max(0,cx-120);x<Math.min(w,cx+120);x++) {
        const i=y*w+x, m=localIndex(x,y,cx);
        const a=6.283185307*noise(),r=radius*Math.sqrt(noise());
        samples[i]=mask[m+Math.round(r*Math.cos(a))+size*Math.round(r*Math.sin(a))];
        hard[i]=mask[m];
      }
    }
    const result={cx,motionX,offset,samples,hard};
    if(cache.size>=24) cache.delete(cache.keys().next().value);
    cache.set(key,result);
    return result;
  }

  // Newest first. Reject off-screen history and optional centre-ray changes.
  function resolveShadow(frames,width,motion,reject) {
    const current=frames[0], n=current.samples.length;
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
  function reconstruct(p,frame,camera) {
    const length=historyWindow(frame,p.history,camera);
    const frames=Array.from({length},(_,k)=>shadowFrame((frame-k+period)%period,p.travel,p.radius,camera!=='loop'));
    return {...resolveShadow(frames,w,p.motion,p.reject),length,current:frames[0]};
  }
  let studyKey,study;
  function recovery(p) {
    const start=p.frame<40?0:40;
    const key=[start,p.travel,p.history,p.radius,p.motion,p.reject].join('/');
    if(key!==studyKey) {
      const curve=[];
      let recoveryFrames=0;
      for(let frame=start;frame<start+p.history;frame++) {
        const kept=reconstruct(p,frame,'keep'),reset=reconstruct(p,frame,'reset');
        const diff=cutError(kept.values,reset.values);
        if(diff.changed) recoveryFrames=frame-start+1;
        curve.push({frame,...diff});
      }
      study={curve,recoveryFrames};
      studyKey=key;
    }
    return study;
  }

  function reuse(p,reference=false) {
    prepare(p.radius);
    const camera=p.camera??'loop',cut=camera!=='loop';
    const run=reconstruct(reference?{...p,history:1}:p,p.frame,camera);
    const {cx,offset}=run.current;
    const {values,rejected,outside,reused}=run;
    const reset=cut && camera==='keep' && !reference && p.frame%40<p.history-1 ?
      reconstruct(p,p.frame,'reset').values : values;
    const c=surface(w,h), out=c.createImageData(w,h);
    let total=0;
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
      const i=y*w+x,v=values[i],tile=y*w+(x-offset+w)%w;
      const truth=Math.abs(x-cx)<size/2 && y>=cy-70 && y<cy+60 ? target[localIndex(x,y,cx)] : 0;
      total+=Math.abs(v-truth);
      for(let k=0;k<3;k++) {
        const lit=p.only?255*(1-v):ground[4*tile+k]*(1-v*(.87-.11*k));
        out.data[4*i+k]=cut && p.residual ? .18*lit+Math.abs(v-reset[i])*[210,109,28][k] : lit;
      }
      out.data[4*i+3]=255;
    }
    c.putImageData(out,0,0);
    if(!p.only && !(cut && p.residual)) {
      c.translate(cx-16,81); aircraft(c);
      for(const x of [-28,28]) glow(c,x,31,12,'#41e5ffab');
    }
    const stats={frame:p.frame,window:run.length,mae:total/(w*h),rejected,outside,reused};
    if(cut) {
      const {changed,mae}=cutError(values,reset);
      const retained=!reference && camera==='keep';
      const {curve,recoveryFrames}=recovery(p);
      Object.assign(stats,{offsetPx:offset,age:p.frame%40,ghostPixels:changed,ghostMae:mae,
        recoveryFrames:retained?recoveryFrames:0,retainedCurve:curve});
    }
    return {paint:ctx=>ctx.drawImage(c.canvas,0,0,1200,700),stats,
      metrics:['Mask error',(100*stats.mae).toFixed(2)+'%','Reused',reused.toLocaleString('en-US')],
      note:cut?stats.ghostPixels.toLocaleString('en-US')+' residual pixels · '+run.length+' frames in window':
        rejected.toLocaleString('en-US')+' changed samples rejected · '+outside.toLocaleString('en-US')+' outside view'};
  }
  Object.assign(GameTricks,{resolveShadow,cutError,historyWindow});
  GameTricks.scenes.reuse=reuse;
})();
