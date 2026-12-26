// Orthographic geometry buffers shared by the occlusion and area light labs.
// Pixel coordinates map to world-space positions in metres. +Y is up.
(() => {
  'use strict';
  const {surface,clamp,random}=GameTricks;
  const tau=2*Math.PI;
  const blue=[52,119,137], ivory=[239,231,213], clay=[238,113,72];
  const ball=(x,y,z,r,rgb)=>({x,y,z,r,rgb});
  const box=(x,y,z,w,h,d,rgb)=>({x,y,z,w:w/2,h:h/2,d:d/2,rgb});

  function courtyard() {
    const blocks=[
      box(0,-.13,0,6.7,.26,5.4,ivory),
      box(0,-.31,0,7,.12,5.7,blue),
      box(-1.4,.6,1.22,2.1,1.2,1.9,ivory),
      ball(-1.38,1.93,1.2,.73,clay),
      box(1.24,.73,1.35,1.24,1.46,1.5,blue),
      ball(1.24,1.9,1.4,.44,ivory),
      ball(.14,.49,-.9,.49,blue),
      ball(.92,.28,-1.36,.28,clay)
    ];
    for(let i=0;i<6;i++) {
      const y=.2*(i+1);
      blocks.push(box(-1.4,y/2,-1.93+.4*i,2.1,y,.4,ivory));
    }
    for(let i=0;i<3;i++) {
      const x=2.7, z=-1.7+i*.85;
      blocks.push(box(x,.65+.23*i,z,.68,1.3+i*.46,.68,ivory));
    }
    return blocks;
  }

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
  const paint=c=>ctx=>ctx.drawImage(c.canvas,0,0,1200,700);
  let courtyardBuffer, raw, blurred, key;
  function ambient(p,reference=false,preview=false) {
    const w=preview?240:600, h=preview?140:350;
    const version=[w,p.radius,p.samples,p.bias].join('/');
    if(courtyardBuffer?.width!==w) courtyardBuffer=geometry(courtyard(),w,h,true);
    const g=courtyardBuffer;
    if(!reference && key!==version) {
      raw=obscurance(g,p.radius,p.samples,p.bias);
      blurred=null;
      key=version;
    }
    if(!reference && p.blur && !blurred) blurred=smoothAO(g,raw);
    const field=p.blur?blurred:raw;
    const c=surface(w,h), image=c.createImageData(w,h);
    const ground=[121,160,165];
    let total=0, max=0, contact=0;
    for(let i=0;i<w*h;i++) {
      const dark=reference ? 0 : clamp(field[i]*p.strength);
      total+=dark; max=Math.max(max,dark);
      if(dark>.1) contact++;
      const rgb=g.id[i]?g.objects[g.id[i]-1].rgb:ground;
      const direct=.33*Math.max(0,.88*g.ny[i]-.32*g.nx[i]-.34*g.nz[i]);
      const brightness=.73*(1-dark)+direct;
      for(let k=0;k<3;k++) image.data[4*i+k]=p.only ? 255*(1-dark) : rgb[k]*brightness;
      image.data[4*i+3]=255;
    }
    c.putImageData(image,0,0);
    return {paint:paint(c),stats:{width:w,height:h,meanOcclusion:total/(w*h),peakOcclusion:max,
      contactPixels:contact,sampleAttempts:reference || !p.radius ? 0:w*h*p.samples},
      metrics:['Mean AO',(100*total/(w*h)).toFixed(2)+'%','Peak AO',(100*max).toFixed(1)+'%'],
      note:contact.toLocaleString('en-US')+' pixels lose over 10% of ambient light'};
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

  function shadows(p,hard=false,preview=false) {
    const w=preview?240:600,h=preview?140:350;
    const spheres=[ball(-.5,1+p.lift,.2,1,[247,122,45]),ball(-2.52,.63,-1,.63,[49,105,147]),
      ball(1.86,.73,-1.25,.73,[235,183,57]),ball(-2.84,.4,1.56,.4,ivory)];
    const g=geometry(spheres,w,h,false);
    const light=[p.light,6.5,-3.6];
    const samples=discSamples(hard?0:p.radius,preview?8:p.samples);
    const c=surface(w,h), image=c.createImageData(w,h);
    const ground=[225,217,190], trim=[42,64,81];
    let partial=0, covered=0, floor=0;
    for(let i=0;i<w*h;i++) {
      const x=g.x[i],y=g.y[i],z=g.z[i],id=g.id[i];
      const v=visibility(x,y,z,light,spheres,id,samples);
      if(!id) {
        floor++;
        if(v===0) covered++;
        else if(v<1) partial++;
      }
      const dx=light[0]-x,dy=light[1]-y,dz=light[2]-z;
      const nx=g.nx[i],ny=g.ny[i],nz=g.nz[i];
      const diffuse=Math.max(0,(nx*dx+ny*dy+nz*dz)/Math.sqrt(dx*dx+dy*dy+dz*dz));
      const band=Math.abs(ny-.16);
      const rgb=!id ? ground : band<.048 ? trim : band<.132 ? ivory : spheres[id-1].rgb;
      const tile=!id && (Math.abs(Math.sin(x*2))<.015 || Math.abs(Math.sin(z*2))<.015) ? .84 : 1;
      const glint=id ? 170*Math.max(0,ny*.835-nz*.55)**85 : 0;
      for(let k=0;k<3;k++) {
        const ambient=[.27,.32,.43][k]+.06*ny;
        image.data[4*i+k]=p.only ? v*255 : tile*rgb[k]*(ambient+diffuse*v*(.91-k*.085))+glint*v;
      }
      image.data[4*i+3]=255;
    }
    c.putImageData(image,0,0);
    return {paint:paint(c), stats:{width:w,height:h,groundPixels:floor,umbra:covered,penumbra:partial,
      lit:floor-covered-partial,rays:w*h*samples.length,samples:samples.length},
      metrics:['Penumbra',(100*partial/floor).toFixed(2)+'%','Full shadow',(100*covered/floor).toFixed(2)+'%'],
      note:samples.length+' rays per pixel · '+partial.toLocaleString('en-US')+' partially lit floor pixels'};
  }
  GameTricks.studio={geometry,box,ball};
  Object.assign(GameTricks,{obscurance,smoothAO,discSamples,visibility,blocked});
  Object.assign(GameTricks.scenes,{ambient,shadows});
})();
