// A directional shadow atlas for the ground plane of a desert viaduct.
// One light ray has constant (x - sx*y, z - sz*y). Height gives its depth.
(() => {
  'use strict';
  const {mix}=GameTricks;
  const near=5,far=85,lens=380,horizon=114,eye=3.4,sz=.71;
  function splits(count,blend) {
    const ends=[near];
    for(let i=1;i<count;i++) {
      const t=i/count;
      ends.push(mix(near+(far-near)*t,near*(far/near)**t,blend));
    }
    ends.push(far);
    return ends;
  }
  function cascadeIndex(ends,z) {
    let i=0;
    while(i<ends.length-2 && z>=ends[i+1]) i++;
    return i;
  }

  // Intersect a vertical interval with the X and Z slabs of a caster.
  // The sun is always to the left (sx < 0) and ahead (sz > 0).
  function casterDepth(box,x,z,sx) {
    const low=Math.max(box.y0,(box.x1-x)/sx,(box.z0-z)/sz);
    const high=Math.min(box.y1,(box.x0-x)/sx,(box.z1-z)/sz);
    return low<high ? high : 0;
  }
  function makeMap(boxes,start,end,n,sx,centre=0,snapped=false) {
    // Fit the camera slice at ground level, with a one-texel filtering gutter.
    const right=end*300/lens, dx=2*right/(n-2), dz=(end-start)/(n-2);
    const index=snapped?snapIndex(centre,dx):0;
    const grid=snapped?{col:index-n/2,row:-1,anchor:start}:null;
    const left=(snapped?index*dx:centre)-right-dx;
    return rasterMap(boxes,start,end,n,sx,left,start-dz,dx,dz,grid);
  }

  function rasterMap(boxes,start,end,n,sx,left,top,dx,dz,grid=null) {
    const depth=new Float32Array(n*n);
    for(const b of boxes) {
      // Include casters outside the slice whenever their shadow reaches it.
      const i0=Math.max(0,Math.floor((b.x0-sx*b.y0-left)/dx));
      const i1=Math.min(n-1,Math.floor((b.x1-sx*b.y1-left)/dx));
      const j0=Math.max(0,Math.floor((b.z0-sz*b.y1-top)/dz));
      const j1=Math.min(n-1,Math.floor((b.z1-sz*b.y0-top)/dz));
      for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++) {
        const k=j*n+i;
        const x=grid?(grid.col+i+.5)*dx:left+(i+.5)*dx;
        const z=grid?grid.anchor+(grid.row+j+.5)*dz:top+(j+.5)*dz;
        const y=casterDepth(b,x,z,sx);
        if(y>depth[k]) depth[k]=y;
      }
    }
    return {start,end,n,dx,dz,left,top,depth,grid};
  }
  function snapIndex(x,step) {
    if(!Number.isFinite(x) || !Number.isFinite(step) || step<=0 || !Number.isFinite(x/step))
      throw new RangeError('Expected a finite coordinate and positive texel spacing');
    return Math.round(x/step);
  }
  const snapCentre=(x,step)=>snapIndex(x,step)*step;

  function movingMaps(ends,n,pan,snap) {
    return ends.slice(1).map((end,i)=>makeMap(boxes,ends[i],end,n,-1.25,pan,snap));
  }

  function mapShadow(map,x,z,filtered) {
    const {n,dx,dz,left,top,depth,grid}=map;
    // Round once in the common lattice, then subtract the integer crop.
    // Subtracting a floating origin first can reverse a nearest tie.
    const u=(grid?x:x-left)/dx-.5, v=(z-(grid?grid.anchor:top))/dz-.5;
    const offset=grid?grid.row*n+grid.col:0;
    if(!filtered) return +(depth[Math.round(v)*n+Math.round(u)-offset]>0);
    const i=Math.floor(u), j=Math.floor(v), k=j*n+i-offset;
    const a=mix(+(depth[k]>0),+(depth[k+1]>0),u-i);
    const b=mix(+(depth[k+n]>0),+(depth[k+n+1]>0),u-i);
    return mix(a,b,v-j);
  }

  const boxes=[];
  function box(x,y,z,width,height,length,material) {
    boxes.push({x0:x-width/2,x1:x+width/2,y0:y,y1:y+height,z0:z-length/2,z1:z+length/2,material});
  }
  for(let i=0;i<10;i++) {
    const z=9+8*i;
    for(const sign of [-1,1]) {
      const x=sign*4.25;
      box(x,0,z,1.6,.7,1.6,1);
      box(x,.7,z,1.1,4.9,1.1,0);
      box(x,5.6,z,1.65,.5,1.6,1);
      box(x,6.1,z,.74,.67,.74,2);
      box(sign*3.3,0,z-2.85,.22,1,.22,2);
    }
    if(i%3===1) box(0,5.6,z,7,.45,1.1,1);
  }

  Object.assign(GameTricks,{splits,cascadeIndex,casterDepth,makeMap,rasterMap,mapShadow,snapIndex,snapCentre,movingMaps});
  GameTricks.viaduct={near,far,lens,horizon,eye,sz,boxes};
})();
