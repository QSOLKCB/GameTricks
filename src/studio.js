// Orthographic geometry buffers shared by the occlusion and area light labs.
// Pixel coordinates map to world-space positions in metres. +Y is up.
(() => {
  'use strict';
  const {clamp,random}=GameTricks;
  const tau=2*Math.PI;
  const ball=(x,y,z,r,rgb)=>({x,y,z,r,rgb});
  const box=(x,y,z,w,h,d,rgb)=>({x,y,z,w:w/2,h:h/2,d:d/2,rgb});

  function geometry(objects,width,height,ao,view={}) {
    const size=width*height, scale=width/(view.span ?? (ao ? 10.9 : 11.2));
    const fields=['x','y','z','nx','ny','nz','depth'];
    const g={width,height,scale,id:new Uint8Array(size),objects};
    for(const key of fields) g[key]=new Float32Array(size);
    const angle=view.angle ?? (ao ? .62 : .26), elevation=view.elevation ?? (ao ? .54 : .75);
    const a=Math.sin(angle), b=Math.cos(angle), s=Math.sin(elevation), c=Math.cos(elevation);
    const dx=-a*c,dy=-s,dz=b*c;
    g.right=[b,0,a];
    g.down=[a*s,-c,-b*s];
    g.forward=[dx,dy,dz];
    const floor=ao?-.37:0, centre=view.centre ?? (ao ? .55 : .65);
    const [invX,invY,invZ]=[1/dx,1/dy,1/dz];
    for(let j=0;j<height;j++) for(let i=0;i<width;i++) {
      const index=j*width+i, u=(i+.5-width/2)/scale, v=(height/2-j-.5)/scale;
      const ox=b*u-a*s*v-20*dx, oy=centre+c*v-20*dy, oz=a*u+b*s*v-20*dz;
      let best=(floor-oy)*invY, nx=0,ny=1,nz=0,id=0;
      for(let k=0;k<objects.length;k++) {
        const o=objects[k], x=o.x-ox,y=o.y-oy,z=o.z-oz;
        if(o.r) {
          const t=dx*x+dy*y+dz*z;
          const delta=o.r*o.r+t*t-x*x-y*y-z*z;
          if(delta<0) continue;
          const near=t-Math.sqrt(delta);
          if(near>=best) continue;
          best=near;
          nx=(best*dx-x)/o.r; ny=(best*dy-y)/o.r; nz=(best*dz-z)/o.r;
        } else {
          // Signs of the three camera components are fixed throughout the shot.
          const tx=(x+o.w)*invX,ty=(y+o.h)*invY,tz=(z-o.d)*invZ;
          const enter=Math.max(tx,ty,tz);
          const exit=Math.min((x-o.w)*invX,(y-o.h)*invY,(z+o.d)*invZ);
          if(enter>=best || enter>exit) continue;
          best=enter;
          nx=enter===tx?1:0; ny=enter===ty?1:0; nz=enter===tz?-1:0;
        }
        id=k+1;
      }
      g.x[index]=ox+dx*best; g.y[index]=oy+dy*best; g.z[index]=oz+dz*best;
      g.nx[index]=nx; g.ny[index]=ny; g.nz[index]=nz;
      g.depth[index]=best; g.id[index]=id;
    }
    return g;
  }

  // Screen-space obscurance. Only neighbours above the local tangent plane
  // and within the world-space support radius remove ambient light.
  function obscurance(g,radius,samples,bias) {
    const {width:w,height:h,x,y,z,nx,ny,nz,scale}=g;
    const values=new Float32Array(w*h);
    if(radius<=0) return values;
    const pattern=[];
    for(let k=0;k<samples;k++) {
      const a=2.39996323*k, r=radius*scale*(k+.5)/samples;
      pattern.push([Math.cos(a)*r,Math.sin(a)*r]);
    }
    const noise=random(14);
    for(let i=0;i<values.length;i++) {
      const sx=i%w, sy=(i/w)|0;
      const rotation=noise()*tau, sin=Math.sin(rotation), cos=Math.cos(rotation);
      let occ=0;
      for(let j=0;j<samples;j++) {
        const offset=pattern[j];
        const px=sx+Math.round(cos*offset[0]-sin*offset[1]);
        const py=sy+Math.round(sin*offset[0]+cos*offset[1]);
        if(px<0 || px>=w || py<0 || py>=h) continue;
        const q=py*w+px;
        const dx=x[q]-x[i],dy=y[q]-y[i],dz=z[q]-z[i];
        const d2=dx*dx+dy*dy+dz*dz;
        if(d2===0 || d2>=radius*radius) continue;
        const above=dx*nx[i]+dy*ny[i]+dz*nz[i]-bias;
        if(above>0) occ+=above*(1/Math.sqrt(d2)-1/radius);
      }
      values[i]=occ/samples;
    }
    return values;
  }

  function smoothAO(g,values) {
    const {width:w,height:h,depth,nx,ny,nz}=g;
    const result=new Float32Array(w*h);
    for(let i=0;i<values.length;i++) {
      const x=i%w,y=(i/w)|0;
      let total=0, weight=0;
      for(let dy=-2;dy<=2;dy++) for(let dx=-2;dx<=2;dx++) {
        if(x+dx<0 || x+dx>=w || y+dy<0 || y+dy>=h) continue;
        const j=i+dy*w+dx;
        if(Math.abs(depth[i]-depth[j])>.095 || nx[i]*nx[j]+ny[i]*ny[j]+nz[i]*nz[j]<.85) continue;
        const wj=1/(1+dx*dx+dy*dy);
        total+=values[j]*wj;
        weight+=wj;
      }
      result[i]=total/weight;
    }
    return result;
  }
  // Intersect a finite segment from a receiver to a sample on the emitter.
  function blocked(x,y,z,dx,dy,dz,spheres,owner) {
    const length2=dx*dx+dy*dy+dz*dz;
    if(length2===0) return false;
    for(let j=0;j<spheres.length;j++) {
      if(j+1===owner) continue;
      const sphere=spheres[j], vx=sphere.x-x,vy=sphere.y-y,vz=sphere.z-z;
      const t=clamp((dx*vx+dy*vy+dz*vz)/length2);
      const a=vx-t*dx,b=vy-t*dy,c=vz-t*dz;
      if(a*a+b*b+c*c<sphere.r*sphere.r) return true;
    }
    return false;
  }
  function discSamples(radius,count) {
    if(radius===0 || count===1) return [[0,0]];
    return Array.from({length:count},(_,i)=>{
      const a=2.39996323*i,r=radius*Math.sqrt((i+.5)/count);
      return [r*Math.cos(a),r*Math.sin(a)];
    });
  }
  function visibility(x,y,z,light,spheres,owner,samples) {
    let clear=0;
    for(let k=0;k<samples.length;k++) {
      if(!blocked(x,y,z,light[0]+samples[k][0]-x,light[1]-y,light[2]+samples[k][1]-z,spheres,owner)) clear++;
    }
    return clear/samples.length;
  }

  GameTricks.studio={geometry,box,ball};
  Object.assign(GameTricks,{obscurance,smoothAO,discSamples,visibility,blocked});
})();
