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

  function shadowPair(p,snapped=true) {
    const {frame,travel,path='pan',yaw=32,count,fit='fixed',blend=false,filter=false}=p;
    const n=typeof p.size==='string' && sizes.some(size=>String(size)===p.size) ? Number(p.size) : p.size;
    if(!sizes.includes(n) || !Number.isInteger(count) || count<1 || count>4 ||
       !['fixed','tight'].includes(fit) || [filter,blend,snapped].some(v=>typeof v!=='boolean'))
      throw new RangeError('Invalid cascade settings');
    const pose=i=>shadowPose(i,travel,path,yaw);
    const current=pose(frame),previous=pose((frame+63)%64);
    const ends=splits(count,.75), overlap=blend && count>1 ? .6 : 0;
    const turning=path==='turn' && yaw>0;
    const slices=ends.slice(1).map((end,i)=>{
      const lo=ends[i]-(i ? overlap : 0),hi=end+(i<count-1 ? overlap : 0);
      const bounds=view=>footprint(lo,hi,view);
      // Fix each axis independently using the actual discrete yaw sweep.
      // Re-fitting every frame changes texel pitch even after rounding.
      const sweep=turning && fit==='fixed' ? Array.from({length:17},(_,k)=>bounds(pose(24+k))) : [];
      const width=Math.max(0,...sweep.map(b=>b.width));
      const length=Math.max(0,...sweep.map(b=>b.length));
      return view=>{
        const b=bounds(view), dx=(width||b.width)/(n-2), dz=(length||b.length)/(n-2);
        const x=b.x+view.pan;
        if(!snapped) return rasterMap(boxes,lo,hi,n,sx,x-n/2*dx,b.z-n/2*dz,dx,dz);
        const anchor=(lo+hi)/2;
        const col=snapIndex(x,dx)-n/2,row=snapIndex(b.z-anchor,dz)-n/2;
        return rasterMap(boxes,lo,hi,n,sx,col*dx,anchor+row*dz,dx,dz,{col,row,anchor});
      };
    });
    const maps=view=>!turning && !overlap ? movingMaps(ends,n,view.pan,snapped) : slices.map(make=>make(view));
    return {frame,snapped,current,previous,ends,overlap,filter,now:maps(current),old:maps(previous)};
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

  function scoreShadows(pair,visit,preview=false) {
    const w=preview?240:600;
    const {frame,snapped,current,previous,now,old,ends,overlap,filter}=pair;
    const scale=600/w,h=350/scale,first=Math.ceil((horizon+eye*lens/far)/scale-.5);
    const floorPixels=(h-first)*w;
    const truth=new Uint8Array(floorPixels),actual=new Uint8Array(floorPixels);
    let pixels=0,changed=0,total=0,crossings=0,crossChanged=0,crossDelta=0,reads=0;
    let error=0,closeError=0,close=0;
    function sample(maps,i,d,x,z) {
      reads++;
      const a=mapShadow(maps[i],x,z,filter);
      if(!overlap) return a;
      const gap=Math.min(d-ends[i],ends[i+1]-d);
      if(gap>=overlap) return a;
      const other=maps[i+(d-ends[i]<overlap?-1:1)];
      if(!other) return a;
      reads++;
      return mix(a,mapShadow(other,x,z,filter),.5*(1-gap/overlap));
    }
    for(let j=first;j<h;j++) {
      const d=eye*lens/((j+.5)*scale-horizon), band=cascadeIndex(ends,d);
      for(let i=0;i<w;i++) {
        const u=((i+.5)*scale-300)*d/lens;
        const x=current.pan+u*current.cos+d*current.sin,z=d*current.cos-u*current.sin;
        const a=sample(now,band,d,x,z);
        const exact=exactShadow(x,z),k=(j-first)*w+i;
        actual[k]=+(a>=.5);
        truth[k]=exact;
        error+=Math.abs(a-exact);
        if(d<15) { close++; closeError+=Math.abs(a-exact); }

        // Invert the previous pose, including the bottom of the raster.
        const dx=x-previous.pan, oldD=dx*previous.sin+z*previous.cos;
        const lateral=dx*previous.cos-z*previous.sin;
        const visible=oldD>=Math.max(near,bottom) && oldD<=far && Math.abs(lateral)<300*oldD/lens;
        let delta=0,crossed=false;
        if(visible) {
          const prevBand=cascadeIndex(ends,oldD);
          delta=Math.abs(a-sample(old,prevBand,oldD,x,z));
          total+=delta;
          changed+=+(delta>1/255);
          pixels++;
          crossed=prevBand!==band;
          if(crossed) {
            crossings++;
            crossChanged+=+(delta>1/255);
            crossDelta+=delta;
          }
        }
        if(visit) visit(j*w+i,x,z,d,a,exact,delta,visible,crossed);
      }
    }
    return {frame,panM:current.pan,previousM:previous.pan,snapped,
      yawDeg:current.degrees,previousYawDeg:previous.degrees,splits:ends,overlapM:overlap,
      stepM:now.map(m=>m.dx),originsM:now.map(m=>m.left),
      zStepM:now.map(m=>m.dz),zOriginsM:now.map(m=>m.top),
      mapBytes:now.reduce((sum,m)=>sum+m.depth.byteLength,0),depthReads:reads*(filter?4:1),
      changed,pixels,shimmer:pixels?total/pixels:null,excluded:floorPixels-pixels,
      crossings,crossChanged,crossDelta,floorPixels,mae:error/floorPixels,nearMae:closeError/close,
      edges:edgeScore(actual,truth,w)};
  }

  const measureShadows=(p,snapped=true,visit,preview=false)=>
    scoreShadows(shadowPair(p,snapped),visit,preview);
  Object.assign(GameTricks,{shadowPose,shadowPair,measureShadows,scoreShadows,edgeScore});
})();
