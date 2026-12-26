// Short ray tests in the visible depth layer of an orthographic view.
// Positions and depth are in metres. Screen coordinates increase downwards.
(() => {
  'use strict';
  const {surface,random,smoothAO,studio:{geometry,box,ball}}=GameTricks;
  const dot=(a,x,y,z)=>a[0]*x+a[1]*y+a[2]*z;
  const viewDirection=(g,x,y,z)=>[g.right,g.down,g.forward].map(a=>dot(a,x,y,z));

  // A depth texel represents a finite slab. Stop at the first different
  // primitive inside the slab. Do not wrap into adjacent rows at the border.
  function depthHit(g,i,dx,dy,dz,step,count,thickness,bias,inset=0) {
    const w=g.width, x=i%w, y=(i/w)|0;
    const du=dx*step*g.scale,dv=dy*step*g.scale,dd=dz*step;
    for(let k=1;k<=count;k++) {
      const u=Math.round(x+k*du),v=Math.round(y+k*dv);
      if(u<inset || u>=w-inset || v<0 || v>=g.height) return -1;
      const j=v*w+u;
      if(g.id[i]===g.id[j]) continue;
      const gap=g.depth[i]+k*dd-g.depth[j];
      if(gap>bias && gap<=thickness) return j;
    }
    return -1;
  }
  function painted(c,stats,metrics,note) {
    return {paint:ctx=>ctx.drawImage(c.canvas,0,0,1200,700),stats,metrics,note};
  }

  // A small inspection rover. The sample buffer contains only the nearest face.
  function rover(lift) {
    const rubber=[42,47,64],shell=[248,139,53],steel=[112,132,153],ivory=[248,240,215];
    const parts=[];
    const block=(x,y,z,w,h,d,col)=>parts.push(box(x,y+lift,z,w,h,d,col));
    const sphere=(x,y,z,r,col)=>parts.push(ball(x,y+lift,z,r,col));
    block(0,.83,0,3.65,.48,1.72,rubber);
    block(0,1.2,0,3.8,.44,1.83,shell);
    block(-.28,1.59,0,2.93,.34,1.67,ivory);
    block(-.8,1.82,0,1.51,.12,1.38,steel);
    for(let k=0;k<9;k++) block(-1.44+.16*k,1.92,0,.08,.12,1.23,rubber);
    for(const x of [-1.55,0,1.55]) {
      block(x,.55,0,.24,.28,2.72,steel);
      for(const side of [-1,1]) {
        sphere(x,.61,side*1.21,.61,rubber);
        sphere(x,.61,side*1.62,.29,steel);
        sphere(x,.61,side*1.83,.12,shell);
      }
    }
    for(const z of [-.64,.64]) {
      block(1.93,1.21,z,.13,.28,.36,rubber);
      block(2.01,1.21,z,.05,.14,.25,[255,247,141]);
    }
    block(.68,2.22,0,.22,1.1,.3,rubber);
    block(.68,1.9,0,.6,.28,.55,steel);
    block(.68,2.92,0,.85,.68,1.48,shell);
    block(1.14,2.9,0,.1,.52,1.33,rubber);
    for(const z of [-.36,.36]) sphere(1.19,2.89,z,.18,[89,218,237]);
    block(-1.58,2.56,.65,.045,1.7,.045,rubber);
    sphere(-1.58,3.45,.65,.105,[255,69,43]);
    return parts;
  }

  // Independent finite segment test against the underlying spheres and boxes.
  function blocksRay(o,x,y,z,light,length) {
    if(length<=0) return false;
    const a=o.x-x,b=o.y-y,c=o.z-z;
    if(o.r) {
      const t=dot(light,a,b,c), d=o.r*o.r-a*a-b*b-c*c+t*t;
      if(d<=0) return false;
      const l=Math.sqrt(d);
      return t+l>0 && t-l<length;
    }
    // Most of the pad is too far from this box even for a full-length ray.
    if(Math.abs(a)>length+o.w || Math.abs(c)>length+o.d || Math.abs(b)>length+o.h) return false;
    let lo=0,hi=length;
    for(let axis=0;axis<3;axis++) {
      const offset=axis===0?a:axis===1?b:c, half=axis===0?o.w:axis===1?o.h:o.d;
      const v=light[axis];
      if(Math.abs(v)<1e-10) {
        if(Math.abs(offset)>half) return false;
      } else {
        const t=(offset-half)/v,u=(offset+half)/v;
        lo=Math.max(lo,Math.min(t,u));
        hi=Math.min(hi,Math.max(t,u));
        if(lo>=hi) return false;
      }
    }
    return hi>lo;
  }
  let roverBuffer,truth,truthKey;
  function contact(p,reference=false,preview=false) {
    const w=preview?216:480,h=preview?126:280;
    if(roverBuffer?.width!==w || roverBuffer.lift!==p.lift) {
      roverBuffer=geometry(rover(p.lift),w,h,false,{span:9.8,angle:.72,elevation:.49,centre:1.25});
      roverBuffer.lift=p.lift;
    }
    const g=roverBuffer, angle=p.angle*Math.PI/180;
    const light=[Math.cos(angle)*.8,.6,Math.sin(angle)*.8];
    const [dx,dy,dz]=viewDirection(g,...light);
    const key=[w,p.lift,p.angle,p.length].join('/');
    const score=key!==truthKey;
    if(score) { truth=new Uint8Array(w*h); truthKey=key; }
    const c=surface(w,h),image=c.createImageData(w,h),ground=[201,203,186];
    let hits=0,eligible=0,missed=0,falseHits=0;
    for(let i=0;i<w*h;i++) {
      const x=g.x[i],y=g.y[i],z=g.z[i],id=g.id[i];
      const d=Math.max(0,dot(light,g.nx[i],g.ny[i],g.nz[i]));
      let blocked=false;
      if(d>0) {
        eligible++;
        if(score && p.length>0) {
          for(let j=0;j<g.objects.length;j++) {
            if(j+1===id) continue;
            if(blocksRay(g.objects[j],x,y,z,light,p.length)) { truth[i]=1; break; }
          }
        }
        if(!reference && p.length>0) {
          blocked=depthHit(g,i,dx,dy,dz,p.length/p.steps,p.steps,p.thickness,.012)>=0;
        }
        if(blocked) { hits++; if(!truth[i]) falseHits++; }
        else if(truth[i]) missed++;
      }
      const material=id?g.objects[id-1].rgb:ground;
      const stripe=!id && Math.abs(Math.abs(z)-2.35)<.13;
      const joint=!id && (Math.abs(Math.sin(x*1.35))<.023 || Math.abs(Math.sin(z*1.35))<.023);
      const base=stripe ? [239,157,34] : material;
      for(let k=0;k<3;k++) {
        const sky=[.31,.36,.48][k]+.12*g.ny[i];
        const sun=blocked?0:d*(1.08-.11*k);
        let value=base[k]*(sky+sun)*(joint ? .76 : 1);
        if(p.view==='mask') value=blocked?0:255;
        if(p.view==='errors') {
          value=blocked!==Boolean(truth[i]) ? (blocked?[252,73,157]:[255,181,42])[k] : value*.32;
        }
        image.data[4*i+k]=value;
      }
      image.data[4*i+3]=255;
    }
    c.putImageData(image,0,0);
    const stats={eligible,hits,missed,falseHits,error:(missed+falseHits)/eligible};
    return painted(c,stats,['Shadowed',(100*hits/eligible).toFixed(2)+'%','Mismatch',(100*stats.error).toFixed(2)+'%'],
      missed.toLocaleString('en-US')+' missed · '+falseHits.toLocaleString('en-US')+' false hits'+
      (p.view==='errors'?' · Amber / pink':''));
  }
  // A two-colour light well. Only the inward faces of the panels emit.
  function lightWell(w,h) {
    const slate=[.2,.24,.32],white=[.78,.8,.85],floor=[.46,.5,.58];
    const pieces=[
      box(0,-.16,0,7.2,.32,7.2,floor),
      box(-3.36,1.52,0,.32,3.04,7.2,slate),
      box(0,1.52,3.36,6.4,3.04,.32,slate),
      box(-3.16,1.6,.28,.1,2.32,4.7,white),
      box(-.28,1.6,3.16,4.7,2.32,.1,white),
      box(0,.27,.15,2.25,.54,2.25,white),
      ball(0,1.46,.15,.92,white),
      ball(-1.42,.48,-1.61,.48,white),
      ball(1.85,.63,.53,.63,white),
      box(2.27,.49,-1.62,.92,.98,.92,white),
      box(.44,.12,-2.27,1.37,.24,.78,white)
    ];
    for(let j=0;j<5;j++) {
      const offset=-2.18+j*1.1;
      pieces.push(box(-3.04,1.58,offset,.14,2.61,.07,slate));
      pieces.push(box(-offset,1.58,3.04,.07,2.61,.14,slate));
    }
    const g=geometry(pieces,w,h,true,{span:13.7,angle:Math.PI/4,elevation:.49,centre:1.35});
    const light=new Float32Array(3*w*h), albedo=new Float32Array(3*w*h);
    const normal=new Float32Array(3*w*h);
    for(let i=0;i<w*h;i++) {
      const id=g.id[i],nx=g.nx[i],ny=g.ny[i],nz=g.nz[i];
      const rgb=id?pieces[id-1].rgb:[.038,.06,.11];
      const emit=id===4 && nx>0 ? [6,.32,.04] : id===5 && nz<0 ? [.03,1.8,7] : null;
      normal.set(viewDirection(g,nx,ny,nz),3*i);
      const direct=.032+.28*Math.max(0,.32*nx+.89*ny-.32*nz);
      const seam=id===1 && (Math.abs(Math.sin(g.x[i]*2))<.025 || Math.abs(Math.sin(g.z[i]*2))<.025);
      for(let k=0;k<3;k++) {
        albedo[3*i+k]=emit?0:rgb[k]*(seam ? .45 : 1);
        light[3*i+k]=emit?emit[k]:albedo[3*i+k]*direct;
      }
    }
    return {g,light,normal,albedo};
  }

  // A pair of unit tangents and a known normal form a local hemisphere.
  function tangents(x,y,z) {
    const sign=z>=0?1:-1, a=-1/(sign+z), b=x*y*a;
    return [1+sign*x*x*a,sign*b,-sign*x,b,sign+y*y*a,-y];
  }
  function gather(scene,p,count) {
    const {g,normal,light,albedo}=scene,n=g.width*g.height;
    const channels=Array.from({length:3},()=>new Float32Array(n));
    const inset=Math.floor(p.crop*g.width/100),steps=16;
    const dirs=Array.from({length:count},(_,k)=>{
      const r=Math.sqrt((k+.5)/count),angle=k*2.39996323;
      return [r*Math.cos(angle),r*Math.sin(angle),Math.sqrt(1-r*r)];
    });
    const rng=random(24);
    let hits=0,rays=0;
    for(let i=0;i<n && p.reach>0;i++) {
      const j=i*3, x=i%g.width, phase=rng()*2*Math.PI;
      if(!g.id[i] || !(albedo[j] || albedo[j+1] || albedo[j+2]) || x<inset || x>=g.width-inset) continue;
      const nx=normal[j],ny=normal[j+1],nz=normal[j+2];
      const basis=tangents(nx,ny,nz), c=Math.cos(phase),s=Math.sin(phase);
      rays+=count;
      for(const d of dirs) {
        const u=d[0]*c-d[1]*s,v=d[0]*s+d[1]*c;
        const dx=u*basis[0]+v*basis[3]+d[2]*nx;
        const dy=u*basis[1]+v*basis[4]+d[2]*ny;
        const dz=u*basis[2]+v*basis[5]+d[2]*nz;
        const q=depthHit(g,i,dx,dy,dz,p.reach/steps,steps,.36,.014,inset);
        if(q<0) continue;
        const k=3*q;
        if(dx*normal[k]+dy*normal[k+1]+dz*normal[k+2]>=0) continue;
        hits++;
        // Cosine-weighted directions already include the receiver cosine.
        // Read only the direct buffer, never the evolving bounce.
        for(let m=0;m<3;m++) channels[m][i]+=light[k+m]*albedo[j+m]/count;
      }
    }
    return {channels,hits,rays};
  }

  let well,cacheKey,indirect,smoothed;
  function ssgi(p,reference=false,preview=false) {
    const w=preview?192:384,h=preview?112:224,count=preview?6:p.samples;
    if(well?.g.width!==w) well=lightWell(w,h);
    const {g,light}=well;
    const key=[w,p.reach,count,p.crop].join('/');
    const active=!reference && p.gain>0;
    if(active && cacheKey!==key) {
      indirect=gather(well,p,count);
      cacheKey=key;
      smoothed=null;
    }
    if(active && p.blur && !smoothed) smoothed=indirect.channels.map(a=>smoothAO(g,a));
    const c=surface(w,h),image=c.createImageData(w,h);
    let total=0;
    const inset=Math.floor(w*p.crop/100);
    for(let i=0;i<w*h;i++) {
      const outside=i%w<inset || i%w>=w-inset;
      for(let k=0;k<3;k++) {
        const bounce=active && !outside ? p.gain*(p.blur?smoothed:indirect.channels)[k][i] : 0;
        total+=bounce;
        const l=(p.only?0:light[3*i+k])+bounce;
        const exposed=255*Math.sqrt(l/(1+l));
        image.data[i*4+k]=outside ? .28*exposed : exposed;
      }
      image.data[i*4+3]=255;
    }
    c.putImageData(image,0,0);
    const rays=active?indirect.rays:0,hits=active?indirect.hits:0;
    const stats={rays,hits,misses:rays-hits,meanBounce:total/(w*h*3),inset};
    return painted(c,stats,['Ray hits',(rays?100*hits/rays:0).toFixed(1)+'%','Mean bounce',stats.meanBounce.toFixed(3)],
      hits.toLocaleString('en-US')+' hits · '+(rays-hits).toLocaleString('en-US')+' misses');
  }
  Object.assign(GameTricks,{depthHit,viewDirection,blocksRay,tangents,gather});
  Object.assign(GameTricks.scenes,{contact,ssgi});
})();
