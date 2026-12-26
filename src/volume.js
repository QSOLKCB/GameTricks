// A pinhole view down a station hall. Distances are in metres, +Y is up.
(() => {
  'use strict';
  const {surface}=GameTricks;
  const eye=2.2, drift=-.74;
  const transmittance=(density,length)=>Math.exp(-density*length);

  // Project a point towards the sun until it reaches the wall at x = -6.
  function windowOpen(y,z,width) {
    if(z<2 || z>=23 || y<3.15 || y>7.65) return false;
    const rel=Math.abs((z-2)%3-1.5);
    return rel<width/2 && rel>.038 && Math.abs(y-5.9)>.06;
  }
  function sunlight(x,y,z,sun) {
    const run=x+6;
    return windowOpen(y+run*sun.slope,z-run*drift,sun.width)
      ? transmittance(sun.density,run*sun.stretch) : 0;
  }
  // Integrate single scattering from front to back. Source intensity is
  // sampled once per interval. Extinction across the interval is exact.
  function scatter(dx,dy,dz,length,sun,steps,phase) {
    const stride=length/steps, decay=transmittance(sun.density,stride);
    if(decay===1) return 0;
    // In a homogeneous medium the path from each step to the window
    // also changes by a constant amount, so reuse its exponential.
    const dxSun=dx*sun.stretch;
    let weight=(1-decay)*transmittance(sun.density,6*sun.stretch+phase*stride*dxSun);
    const falloff=decay*transmittance(sun.density,stride*dxSun);
    let total=0;
    for(let j=0;j<steps;j++) {
      const d=(j+phase)*stride;
      const run=6+dx*d;
      if(windowOpen(eye+dy*d+run*sun.slope,dz*d-run*drift,sun.width)) total+=weight;
      weight*=falloff;
    }
    return total;
  }

  const tile=(v,p)=>Math.abs(v/p-Math.round(v/p))*p;
  // The material function writes display intensities for the opaque pass.
  function hall(x,y,z,face,sun,col) {
    let r=20,g=38,b=60;
    const a=Math.abs(x), beam=sunlight(x,y,z,sun);
    if(face==='floor') {
      const seam=tile(x,1.6)<.018 || tile(z,1.6)<.018;
      const rail=Math.abs(a-2.2)<.045 || Math.abs(a-2.4)<.02;
      const k=seam ? .35 : rail ? 1.55 : .85+.11*Math.sin(x*63+z*17)*Math.cos(z*69);
      r=k*(28+215*beam); g=k*(46+147*beam); b=k*(65+62*beam);
    } else if(face==='roof') {
      const cross=tile(z-2,3)<.19 || tile(a,2)<.08;
      r=cross?8:22; g=cross?14:33; b=cross?28:51;
      if(tile(a-3,6)<.06 && !cross) { r=170; g=236; b=248; }
    } else if(face==='end') {
      const radius=Math.hypot(x,y-5.25);
      if(a<2.4 && y<3.45) {
        r=7; g=16; b=26;
        if(tile(x,1.15)<.028 || tile(y,3.4)<.06) {r=66; g=101; b=131;}
      } else if(radius<1.25) {
        const hand=(Math.abs(x)<.05 && y>=5.2 && y<6.15) ||
          (Math.abs(y-5.25+.6*x)<.07 && x>0 && x<.64);
        if(radius<1.07 && !hand) {r=255; g=215; b=128;}
        else {r=8; g=11; b=18;}
      } else if(Math.abs(a-2.55)<.06 && y<3.65 || Math.abs(y-3.6)<.06 && a<2.6) {
        r=96; g=238; b=255;
      } else if(tile(a,1)<.04 || tile(y,1)<.04) {r=10; g=18; b=34;}
    } else {
      const pillar=tile(z-2,3);
      if(x<0 && windowOpen(y,z,sun.width)) {
        r=355; g=266+8*y; b=120+19*y;
      } else if(pillar<.24 || y<.27 || tile(y-2.4,5.45)<.12) {
        r=8; g=15; b=30;
      } else if(y<2.35) {
        if(y>1.75 && y<2.02) {r=179; g=52; b=22;}
        else if(tile(z,.3)<.04) {r=12; g=23; b=34;}
      } else if(pillar<.31) {r=74; g=97; b=114;}
      else if(x>0 && tile(y,1.15)<.025) {r=8; g=17; b=27;}
      if(x>0) {r+=beam*165; g+=beam*112; b+=beam*51;}
    }
    col[0]=r; col[1]=g; col[2]=b;
  }

  function volume(p,reference=false,preview=false) {
    const w=preview?240:600,h=preview?140:350;
    const c=surface(w,h),image=c.createImageData(w,h),col=[0,0,0];
    const slope=Math.tan(p.angle*Math.PI/180);
    const sun={slope,stretch:Math.hypot(1,slope,drift),density:p.density,width:p.width};
    const air=[34,50,79],light=[655,399,127];
    let total=0, transmitted=0;
    for(let j=0;j<h;j++) for(let i=0;i<w;i++) {
      const u=(i+.5-w/2)/(.625*w),v=(h*.58-j-.5)/(.625*w);
      const side=6/Math.abs(u), cap=v>0?(8-eye)/v:-eye/v;
      const z=Math.min(side,cap,24), norm=Math.sqrt(1+u*u+v*v), length=z*norm;
      const face=z===side?'side':z===cap?(v>0?'roof':'floor'):'end';
      hall(u*z,eye+v*z,z,face,sun,col);
      const t=transmittance(sun.density,length);
      const value=reference ? 0 : scatter(u/norm,v/norm,1/norm,length,sun,p.steps,p.jitter ? (52.982*((.06711*i+.00584*j)%1)%1) : .5);
      total+=value; transmitted+=t;
      const offset=(j*w+i)*4;
      for(let k=0;k<3;k++) {
        const base=p.only?0:col[k]*t+air[k]*(1-t);
        image.data[offset+k]=base+value*light[k];
      }
      image.data[offset+3]=255;
    }
    c.putImageData(image,0,0);
    const samples=reference || !p.density ? 0 : w*h*p.steps;
    const stats={samples,meanTransmission:transmitted/(w*h),meanScatter:total/(w*h)};
    return {paint:ctx=>ctx.drawImage(c.canvas,0,0,1200,700),stats,
      metrics:['Transmission',(100*stats.meanTransmission).toFixed(1)+'%','Mean scatter',stats.meanScatter.toFixed(3)],
      note:samples.toLocaleString('en-US')+' light tests · '+w+' × '+h+' rays'};
  }
  Object.assign(GameTricks,{transmittance,windowOpen,sunlight,scatter});
  GameTricks.scenes.volume=volume;
})();
