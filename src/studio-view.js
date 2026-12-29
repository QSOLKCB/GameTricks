// Canvas presentation for studio.js.
(() => {
  'use strict';
  const {surface,clamp,studio:{geometry,box,ball},obscurance,smoothAO,discSamples,visibility}=GameTricks;

  const blue=[52,119,137], ivory=[239,231,213], clay=[238,113,72];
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
  Object.assign(GameTricks.scenes,{ambient,shadows});
})();
