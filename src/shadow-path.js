// Lab 22. Ground receivers in metres, +Z forward at yaw zero, +X right.
// No DOM or persistent frame history. Reconstruct both poses for random access.
(() => {
  'use strict';
  const {viaduct,casterDepth,splits,cascadeIndex,rasterMap,mapShadow,movingMaps,snapIndex,mix}=GameTricks;
  const {near,far,eye,lens,horizon,boxes,sz}=viaduct;
  const slope=300/lens, bottom=eye*lens/(350-horizon), sx=-1.25;
  const sizes=[32,64,128,256];

  function shadowPose(frame,travel,path='pan',yaw=32) {
    if(!Number.isInteger(frame) || frame<0 || frame>=64 ||
       !Number.isFinite(travel) || travel<0 || travel>1.4 ||
       !Number.isFinite(yaw) || yaw<0 || yaw>90 || !['pan','turn','still'].includes(path))
      throw new RangeError('Invalid camera path');
    let pan=0,degrees=0;
    if(path==='pan') pan=travel*Math.sin(frame*Math.PI/32);
    if(path==='turn') {
      const t=Math.min(16,Math.max(0,frame-8));
      pan=frame>56 ? travel*(63-frame)/7 : travel*Math.sin(t*Math.PI/32);
      degrees=yaw*Math.max(0,16-Math.abs(frame-40))/16;
    }
    const angle=degrees*Math.PI/180;
    return {pan,degrees,sin:Math.sin(angle),cos:Math.cos(angle)};
  }

  // Light coordinates on the ground are world X,Z. Project all four corners
  // of the receiver trapezoid, including any overlap with adjacent slices.
  function footprint(start,end,{sin,cos}) {
    const x0=Math.min(start*(sin-slope*cos),end*(sin-slope*cos));
    const x1=end*(sin+slope*cos);
    const z0=Math.min(start*(cos-slope*sin),end*(cos-slope*sin));
    const z1=end*(cos+slope*sin);
    return {x:(x0+x1)/2,z:(z0+z1)/2,width:x1-x0,length:z1-z0};
  }

  // Project the rectangle of one ground texel onto camera depth. Use the
  // coarser adjacent footprint and never read outside the shared margin.
  function projectedBands(maps,{sin,cos},fraction=.5,margin=.6) {
    if(!maps.length || !Number.isFinite(fraction) || fraction<=0 || fraction>1 ||
       !Number.isFinite(margin) || margin<0 || !(Math.abs(Math.hypot(sin,cos)-1)<1e-12))
      throw new RangeError('Invalid projected band');
    const spans=maps.map(({dx,dz})=>{
      if(!(dx>0 && dz>0 && Number.isFinite(dx+dz))) throw new RangeError('Invalid texel pitch');
      return Math.abs(sin)*dx+Math.abs(cos)*dz;
    });
    return spans.slice(1).map((v,i)=>Math.min(margin,fraction*Math.max(v,spans[i])));
  }
  // One projected half-width per split per path frame, including holds.
  // Sort copies so callers can keep their chronological samples.
  function medianBands(rows) {
    if(!Array.isArray(rows) || !rows.length || !Array.isArray(rows[0]))
      throw new RangeError('Expected path widths');
    const count=rows[0].length,n=rows.length;
    for(const row of rows) {
      if(!Array.isArray(row) || row.length!==count) throw new RangeError('Inconsistent split count');
      for(const v of row) if(!Number.isFinite(v) || v<0) throw new RangeError('Invalid split width');
    }
    return rows[0].map((_,i)=>{
      const values=rows.map(row=>row[i]).sort((a,b)=>a-b);
      const low=values[Math.floor((n-1)/2)],high=values[Math.floor(n/2)];
      return low+(high-low)/2;
    });
  }
  const bands={fixed:0,quarter:.25,median:.25,near:.25,far:.25,half:.5,one:1};

  function shadowPair(p,snapped=true) {
    const {band='fixed'}=p;
    const {frame,travel,path='pan',yaw=32,count,fit='fixed',blend=false,matched=false,filter=false}=p;
    const n=typeof p.size==='string' && sizes.some(size=>String(size)===p.size) ? Number(p.size) : p.size;
    if(!sizes.includes(n) || !Number.isInteger(count) || count<1 || count>4 ||
       typeof band!=='string' || !Object.hasOwn(bands,band) ||
       !['fixed','tight'].includes(fit) || [filter,blend,matched,snapped].some(v=>typeof v!=='boolean'))
      throw new RangeError('Invalid cascade settings');
    const pose=i=>shadowPose(i,travel,path,yaw);
    const current=pose(frame),previous=pose((frame+63)%64);
    // Keep the atlas margin constant in the narrow-blend experiment.
    // Switching weights must never move the texels in either pose.
    const ends=splits(count,.75), margin=(blend || matched) && count>1 ? .6 : 0;
    const fraction=matched && blend && margin ? bands[band] : 0;
    const overlap=blend ? (matched && !fraction ? margin/4 : margin) : 0;
    const turning=path==='turn' && yaw>0;
    const slices=ends.slice(1).map((end,i)=>{
      const lo=ends[i]-(i ? margin : 0),hi=end+(i<count-1 ? margin : 0);
      const bounds=view=>footprint(lo,hi,view);
      // Fix each axis independently using the actual discrete yaw sweep.
      // Re-fitting every frame changes texel pitch even after rounding.
      const sweep=turning && fit==='fixed' ? Array.from({length:17},(_,k)=>bounds(pose(24+k))) : [];
      const width=Math.max(0,...sweep.map(b=>b.width));
      const length=Math.max(0,...sweep.map(b=>b.length));
      const geometry=view=>{
        const b=bounds(view);
        return {b,dx:(width||b.width)/(n-2),dz:(length||b.length)/(n-2)};
      };
      function raster(view) {
        const {b,dx,dz}=geometry(view);
        const x=b.x+view.pan;
        if(!snapped) return rasterMap(boxes,lo,hi,n,sx,x-n/2*dx,b.z-n/2*dz,dx,dz);
        const anchor=(lo+hi)/2;
        const col=snapIndex(x,dx)-n/2,row=snapIndex(b.z-anchor,dz)-n/2;
        return rasterMap(boxes,lo,hi,n,sx,col*dx,anchor+row*dz,dx,dz,{col,row,anchor});
      }
      return {geometry,raster};
    });
    // The path is known in advance. No extra depth maps or visibility tests
    // enter the estimate, even when the user refits each frame.
    const locked=fraction && ['median','near','far'].includes(band) ? medianBands(Array.from({length:64},(_,i)=>{
      const view=pose(i);
      return projectedBands(slices.map(slice=>slice.geometry(view)),view,fraction,margin);
    })) : null;
    if(locked && band!=='median') {
      const keep=band==='near'?0:locked.length-1;
      for(let i=0;i<locked.length;i++) if(i!==keep) locked[i]=0;
    }
    const maps=view=>!turning && !margin ? movingMaps(ends,n,view.pan,snapped) : slices.map(slice=>slice.raster(view));
    return {frame,snapped,current,previous,ends,overlap,fraction,locked,filter,now:maps(current),old:maps(previous)};
  }

  // This broad phase only accelerates the independent Lab 18 scoring rays.
  const buckets=new Map();
  for(const b of boxes) {
    for(let i=Math.floor(b.z0-sz*b.y1);i<=Math.floor(b.z1-sz*b.y0);i++) {
      if(!buckets.has(i)) buckets.set(i,[]);
      buckets.get(i).push(b);
    }
  }
  function exactShadow(x,z) {
    const row=buckets.get(Math.floor(z));
    if(row) for(const b of row) {
      if(x>=b.x0-sx*b.y0 && x<=b.x1-sx*b.y1 && casterDepth(b,x,z,sx)>0) return 1;
    }
    return 0;
  }

  // Mark both sides of every horizontal or vertical coverage transition.
  // Ignore the sky. Count matches in both directions within a 3x3 window.
  function edgeScore(actual,truth,w) {
    if(!Number.isInteger(w) || w<=0 || !actual.length || actual.length!==truth.length || actual.length%w)
      throw new RangeError('Expected two equal rectangular masks');
    function edges(mask) {
      const set=new Uint8Array(mask.length);
      for(let k=0;k<mask.length;k++) {
        if(k%w && mask[k]!==mask[k-1]) set[k]=set[k-1]=1;
        if(k>=w && mask[k]!==mask[k-w]) set[k]=set[k-w]=1;
      }
      return set;
    }
    function tally(a,b) {
      let total=0,miss=0;
      for(let k=0;k<a.length;k++) if(a[k]) {
        total++;
        let hit=false;
        for(let j=k-w;j<=k+w;j+=w) {
          if(b[j] || (k%w && b[j-1]) || (k%w!==w-1 && b[j+1])) { hit=true; break; }
        }
        if(!hit) miss++;
      }
      return {total,miss};
    }
    const a=edges(actual),b=edges(truth);
    const found=tally(a,b),expected=tally(b,a);
    const precision=found.total?1-found.miss/found.total:1;
    const recall=expected.total?1-expected.miss/expected.total:1;
    return {found,expected,f1:precision+recall?2*precision*recall/(precision+recall):0};
  }

  // A comparison shares the receiver and its reference ray only. Keep the
  // two atlases, lookups, edge masks and all error accumulators independent.
  function scorer(pair,visit,w,truth) {
    const {frame,snapped,current,previous,now,old,ends,overlap,filter}=pair;
    const widths=pair.fraction && overlap ? pair.locked??projectedBands(now,current,pair.fraction,overlap) : null;
    const prior=widths && (pair.locked??projectedBands(old,previous,pair.fraction,overlap));
    const floorPixels=truth.length,actual=new Uint8Array(floorPixels);
    let pixels=0,changed=0,total=0,crossings=0,crossChanged=0,crossDelta=0,reads=0;
    let error=0,closeError=0,close=0;
    function sample(maps,i,d,x,z) {
      reads++;
      const a=mapShadow(maps[i],x,z,filter);
      if(!overlap) return a;
      const gap=Math.min(d-ends[i],ends[i+1]-d);
      if(gap>=overlap) return a;
      const lower=d-ends[i]<overlap;
      const other=maps[i+(lower?-1:1)];
      if(!other) return a;
      const width=widths?(maps===now?widths:prior)[lower?i-1:i]:overlap;
      if(gap>=width) return a;
      reads++;
      return mix(a,mapShadow(other,x,z,filter),.5*(1-gap/width));
    }
    function add(index,k,x,z,d,band,exact,oldD,prevBand) {
      const a=sample(now,band,d,x,z);
      actual[k]=+(a>=.5);
      error+=Math.abs(a-exact);
      if(d<15) { close++; closeError+=Math.abs(a-exact); }
      const visible=prevBand!==-1,crossed=visible && prevBand!==band;
      let delta=0;
      if(visible) {
        delta=Math.abs(a-sample(old,prevBand,oldD,x,z));
        total+=delta;
        changed+=+(delta>1/255);
        pixels++;
        if(crossed) {
          crossings++;
          crossChanged+=+(delta>1/255);
          crossDelta+=delta;
        }
      }
      if(visit) visit(index,x,z,d,a,exact,delta,visible,crossed,band,prevBand,oldD);
    }
    function finish() {
      return {frame,panM:current.pan,previousM:previous.pan,snapped,
        yawDeg:current.degrees,previousYawDeg:previous.degrees,splits:ends,overlapM:widths?Math.max(...widths):overlap,
        ...(widths?{splitWidthsM:widths,previousWidthsM:prior}:{}),
        stepM:now.map(m=>m.dx),originsM:now.map(m=>m.left),
        zStepM:now.map(m=>m.dz),zOriginsM:now.map(m=>m.top),
        mapBytes:now.reduce((sum,m)=>sum+m.depth.byteLength,0),depthReads:reads*(filter?4:1),
        changed,pixels,shimmer:pixels?total/pixels:null,excluded:floorPixels-pixels,
        crossings,crossChanged,crossDelta,floorPixels,mae:error/floorPixels,nearMae:closeError/close,
        edges:edgeScore(actual,truth,w)};
    }
    return {add,finish};
  }

  // Consume the projection immediately, without storing full-resolution
  // world coordinates or caching anything across camera poses.
  function project(pair,visit,preview,other,secondVisit) {
    const {current,previous,ends}=pair,w=preview?240:600;
    const scale=600/w,h=350/scale,first=Math.ceil((horizon+eye*lens/far)/scale-.5);
    const truth=new Uint8Array((h-first)*w);
    const firstGrid=scorer(pair,visit,w,truth);
    const secondGrid=other && scorer(other,secondVisit,w,truth);
    for(let j=first;j<h;j++) {
      const d=eye*lens/((j+.5)*scale-horizon),band=cascadeIndex(ends,d);
      for(let i=0;i<w;i++) {
        const u=((i+.5)*scale-300)*d/lens;
        const x=current.pan+u*current.cos+d*current.sin,z=d*current.cos-u*current.sin;
        const k=(j-first)*w+i,exact=exactShadow(x,z);
        truth[k]=exact;
        const dx=x-previous.pan,oldD=dx*previous.sin+z*previous.cos;
        const lateral=dx*previous.cos-z*previous.sin;
        const visible=oldD>=Math.max(near,bottom) && oldD<=far && Math.abs(lateral)<300*oldD/lens;
        const prevBand=visible?cascadeIndex(ends,oldD):-1;
        firstGrid.add(j*w+i,k,x,z,d,band,exact,oldD,prevBand);
        if(secondGrid) secondGrid.add(j*w+i,k,x,z,d,band,exact,oldD,prevBand);
      }
    }
    return secondGrid?[firstGrid.finish(),secondGrid.finish()]:firstGrid.finish();
  }

  const scoreShadows=(pair,visit,preview=false)=>project(pair,visit,preview);
  const compareShadows=(p,snappedVisit,freeVisit,preview=false)=>
    project(shadowPair(p,true),snappedVisit,preview,shadowPair(p,false),freeVisit);
  const measureShadows=(p,snapped=true,visit,preview=false)=>
    scoreShadows(shadowPair(p,snapped),visit,preview);
  Object.assign(GameTricks,{shadowPose,shadowPair,measureShadows,scoreShadows,compareShadows,edgeScore,projectedBands,medianBands});
})();
