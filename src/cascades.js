// A directional shadow atlas for the ground plane of a desert viaduct.
// One light ray has constant (x - sx*y, z - sz*y). Height gives its depth.
(() => {
  'use strict';
  const {surface,gradient,poly,disk,glow,random,mix,clamp}=GameTricks;
  const near=5,far=85,lens=380,horizon=114,eye=3.4,sz=.71;
  const colours=[[249,111,72],[60,225,191],[96,137,247],[250,187,66]];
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

  function vista(c,night=false,yaw=0) {
    c.fillStyle=gradient(c,0,145,night?[[0,'#0a1032'],[.65,'#733975'],[1,'#f78576']]:[[0,'#29799c'],[.65,'#83d6dc'],[1,'#ffe5a7']]);
    c.fillRect(0,0,600,350);
    // A cylindrical backdrop turns with the eye. Extend the original
    // seeded panorama without changing the initial view or Lab 18.
    const scroll=lens*yaw;
    c.save();
    c.translate(-scroll,0);
    if(night) {
      const stars=random(22);
      for(let i=0;i<175;i++) disk(c,stars()*600,stars()*90,stars()*.9,'#ffcfe6');
      if(scroll) for(let i=0;i<175;i++) disk(c,600+stars()*600,stars()*90,stars()*.9,'#ffcfe6');
      glow(c,364,53,79,'#62e9ff69');
      disk(c,364,53,31,'#c6f8ff');
    } else {
      glow(c,191,62,96,'#fff1b390');
      disk(c,191,62,30,'#fff6c5');
    }
    const rng=random(981);
    for(let j=0;j<3;j++) {
      const ridge=[0,160];
      const extra=random(1917+j);
      for(let x=0;x<=615+scroll;x+=15) {
        const y=96+j*14+Math.sin(.037*x+2*j)*17-24*(x<=615?rng():extra());
        ridge.push(x,y,x+6,y);
      }
      poly(c,night?['#553260','#402858','#231c43'][j]:['#ad9d9e','#bf7964','#934e47'][j],ridge.concat([620+scroll,160]));
    }
    c.restore();
  }
  const screenPoint=(x,y,z)=>[300+x*lens/z,horizon+(eye-y)*lens/z];
  const neon={
    '#ce6743':'#2b3264','#974137':'#302751','#2e9a9c':'#23507f',
    '#ffb556':'#7087be','#ffcb7b':'#7167a1','#ffd87d':'#66f9ff',
    '#ed954a':'#ff64ab','#fff1ae':'#8bffff','#eb854d':'#764f98'
  };
  // Clip in camera space before division. A large yaw can put a corner
  // behind the eye while the opposite edge is still on screen.
  function projectFace(points,pan,sin,cos) {
    const face=points.map(([x,y,z])=>[(x-pan)*cos-z*sin,y,(x-pan)*sin+z*cos]);
    const projected=[],clip=.1;
    let a=face.at(-1);
    for(const b of face) {
      if((a[2]<clip)!==(b[2]<clip)) {
        const t=(clip-a[2])/(b[2]-a[2]);
        projected.push(...screenPoint(mix(a[0],b[0],t),mix(a[1],b[1],t),clip));
      }
      if(b[2]>=clip) projected.push(...screenPoint(...b));
      a=b;
    }
    return projected;
  }
  function architecture(c,pan=0,night=false,yaw=0) {
    const sin=Math.sin(yaw),cos=Math.cos(yaw),slope=300/lens;
    const ink=['#653636','#492d3b','#194754'];
    const sandstone=['#ce6743','#974137','#2e9a9c'];
    for(const b of boxes.slice().sort((a,b)=>(b.z0+b.z1)-(a.z0+a.z1))) {
      const {x0,x1,z0,z1,y0,y1,material:m}=b;
      if(yaw && (x1-pan)*(cos+slope*sin)+z0*(slope*cos-sin)<0 &&
                (x1-pan)*(cos+slope*sin)+z1*(slope*cos-sin)<0) continue;
      const quad=(col,...xyz)=>{
        const haze=clamp((z0-8)/95);
        if(night) col=neon[col]||'#23203b';
        const rgb=(night?[157,73,158]:[255,193,146]).map((fog,k)=>Math.round(mix(parseInt(col.slice(1+2*k,3+2*k),16),fog,haze)));
        const face=yaw ? projectFace(xyz,pan,sin,cos) : xyz.flatMap(([x,y,z])=>screenPoint(x-pan,y,z));
        if(face.length) poly(c,'rgb('+rgb.join(',')+')',face);
      };
      const front=(col,lo,hi)=>quad(col,[x0,lo,z0],[x1,lo,z0],[x1,hi,z0],[x0,hi,z0]);
      if(x1<pan || x0>pan) {
        const x=x1<pan?x1:x0;
        quad(x1<pan ? ink[m]:'#ffb556',[x,y0,z0],[x,y0,z1],[x,y1,z1],[x,y1,z0]);
      }
      const y=y1<eye?y1:y0;
      if(y1<eye || y0>eye) quad(y1<eye?'#ffcb7b':ink[m],[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]);
      front(sandstone[m],y0,y1);
      if(m===0) {
        for(let h=1;h<5.6;h+=.82) front('#a44b3c',h,h+.036);
        front('#ffd87d',4.9,5.23);
        front('#592c39',5.23,5.6);
        quad('#7b3c38',[x0+.21,1.65,z0],[x1-.21,1.65,z0],[x1-.21,4.6,z0],[x0+.21,4.6,z0]);
        quad('#ed954a',[x0+.34,1.85,z0],[x1-.34,1.85,z0],[x1-.34,4.4,z0],[x0+.34,4.4,z0]);
      } else if(m===2) front('#fff1ae',y1-.25,y1-.09);
      else front('#eb854d',y1-.14,y1);
    }
  }

  function cascades(p,reference=false,preview=false) {
    const n=Number(p.size), sx=-p.sun;
    const ends=splits(reference?1:p.count,p.blend/100);
    const maps=ends.slice(1).map((z,i)=>makeMap(boxes,ends[i],z,n,sx));
    const w=preview?240:600,h=preview?140:350,scale=600/w,c=surface(w,h);
    c.scale(1/scale,1/scale);
    vista(c);
    const image=c.getImageData(0,0,w,h);
    let error=0,pixels=0,close=0,closeError=0;
    for(let j=0;j<h;j++) {
      const z=eye*lens/((j+.5)*scale-horizon);
      if(z<near || z>far) continue;
      const index=cascadeIndex(ends,z);
      const row=boxes.filter(b=>b.z0-sz*b.y1<=z && b.z1-sz*b.y0>=z);
      for(let i=0;i<w;i++) {
        const x=((i+.5)*scale-300)*z/lens, a=Math.abs(x);
        const occ=mapShadow(maps[index],x,z,p.filter);
        let exact=0;
        for(const b of row) if(casterDepth(b,x,z,sx)>0) { exact=1; break; }
        const e=Math.abs(occ-exact);
        error+=e; pixels++;
        if(z<15) { close++; closeError+=e; }
        const stripe=a<.065 && z%4<2.25 || Math.abs(a-2.76)<.05;
        const road=a<3 ? (stripe?[255,232,154]:[185,120,90]) : [250,174,96];
        const grain=.97+.03*Math.sin(x*71+z*27)*Math.cos(z*46);
        const fog=clamp((z-12)/92);
        for(let k=0;k<3;k++) {
          const shaded=mix(road[k],[63,54,83][k],occ)*grain;
          const colour=mix(shaded,[255,193,146][k],fog);
          image.data[4*(w*j+i)+k]=p.tint?mix(colour,colours[index][k],.48):colour;
        }
      }
    }
    c.putImageData(image,0,0);
    architecture(c);
    const mapBytes=maps.reduce((s,m)=>s+m.depth.byteLength,0);
    const stats={mapBytes,splits:ends,nearTexel:maps[0].dx,mae:error/pixels,nearMae:closeError/close,
      floorPixels:pixels,nearPixels:close};
    return {paint:ctx=>ctx.drawImage(c.canvas,0,0,1200,700),stats,
      metrics:['Near error',(stats.nearMae*100).toFixed(2)+'%','Depth maps',mapBytes/1024+' KiB'],
      note:'Floor error '+(stats.mae*100).toFixed(2)+'% · Splits '+ends.map(d=>+d.toFixed(1)).join(' / ')+' m'};
  }
  Object.assign(GameTricks,{splits,cascadeIndex,casterDepth,makeMap,rasterMap,mapShadow,snapIndex,snapCentre,movingMaps});
  GameTricks.viaduct={near,far,lens,horizon,eye,sz,boxes,vista,architecture};
  GameTricks.scenes.cascades=cascades;
})();
