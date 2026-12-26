// A horizontal reflector with an off-axis projection. X stays constant along a
// reflected ray, so we only have to march along one depth-buffer column.
(() => {
  'use strict';
  const {surface,gradient,random,disk,glow,clamp}=GameTricks;
  const w=600,h=350, focus=390, eye=1.8;
  const base=330;
  let staticView, probe;

  function skyline(c) {
    const rng=random(348);
    c.fillStyle=gradient(c,0,base,[[0,'#090d28'],[.46,'#2f2059'],[.74,'#903966'],[1,'#fa8160']]);
    c.fillRect(0,0,w,base+2);
    for(let i=0;i<600;i++) {
      c.fillStyle='#f6e3ffbb';
      c.fillRect(Math.floor(rng()*w),Math.floor(rng()*base),1,1);
    }
    glow(c,355,235,118,'#ffa594aa');
    disk(c,355,235,42,'#ffdbac');
    for(let j=0;j<2;j++) for(let x=-6;x<w;) {
      const width=8+Math.floor(rng()*19),height=18+Math.floor(rng()*(j?49:90));
      c.fillStyle=j?'#17162e':'#422653';
      c.fillRect(x,base-height,width,height);
      c.fillRect(x+6,base-height-12,2,13);
      for(let y=base-height+3;y<base;y+=5) for(let k=x+3;k<x+width-1;k+=4) {
        c.fillStyle=rng()>.65?'#fd967a':rng()>.45?'#a26396':'#473059';
        c.fillRect(k,y,2,2);
      }
      x+=width+Math.floor(4*rng());
    }
  }

  // Static, front-facing quayside structures have known camera-space depths.
  // The second capture is taken at floor height and excludes the moving orb.
  function capture(height) {
    const c=surface(w,base+h), depth=new Float32Array(w*(base+h));
    const drop=z=>Math.round(height*focus/z);
    c.save(); c.translate(0,drop(42)); skyline(c); c.restore();
    depth.fill(42,0,(base+drop(42))*w);
    const towers=[
      [26,20,69,149],[154,18,60,197],[468,17,54,164],[561,21,46,115],
      [98,10,61,206],[424,9,51,185],[536,7,75,254],[216,7.8,52,228]
    ];
    for(const [x,z,width,tall] of towers.sort((a,b)=>b[1]-a[1])) {
      const bottom=base+drop(z), top=bottom-tall;
      const colour=x<200 || x===424 ? '#53f4ff':'#ff5084';
      for(let y=top;y<bottom;y++) depth.fill(z,y*w+x,y*w+Math.min(w,x+width));
      c.save();
      c.beginPath(); c.rect(x,top,width,tall); c.clip();
      c.fillStyle='#101326'; c.fillRect(x,top,width,tall);
      c.fillStyle='#292441'; c.fillRect(x+width*.67,top,width*.28,tall);
      for(let i=11;i<tall;i+=23) {
        c.fillStyle='#473251'; c.fillRect(x+4,top+i,width-8,3);
        c.fillStyle='#0b1223'; c.fillRect(x+4,top+i+4,width-7,2);
      }
      c.fillStyle=colour; c.fillRect(x+5,top+8,4,tall-19);
      c.fillRect(x+5,top+8,width-12,3);
      c.fillRect(x+width-10,top+10,2,tall-28);
      for(let i=0;i<5;i++) c.fillRect(x+14,bottom-10-i*6,width-30,2);
      for(let i=0;i<tall;i+=16) glow(c,x+6,top+i,28,colour+'40');
      c.restore();
    }
    return {depth,rgba:c.getImageData(0,0,w,base+h).data};
  }

  // The ray's projected Y at scene depth Z is 2*horizon - row + 2*eye*f/Z.
  // Test a finite thickness in screen pixels and refine the hit on that plane.
  function traceColumn(depth,x,row,horizon,steps,stride,width=w) {
    const vanishing=2*horizon-row;
    for(let n=1;n<=steps;n++) {
      const y=row-stride*n;
      if(y<0 || y<=vanishing) break;
      const z=depth[y*width+x];
      if(z===0) continue;
      const hit=vanishing+2*eye*focus/z;
      if(hit<y || hit>y+stride) continue;
      const index=Math.round(hit)*width+x;
      if(depth[index]===z) return index;
    }
    return -1;
  }

  function reflections(p,reference=false) {
    staticView ??= capture(eye);
    probe ??= capture(0);
    const horizon=175-p.look, offset=(base-horizon)*w;
    const depth=staticView.depth.slice(offset,offset+w*h);
    const colour=staticView.rgba.slice(4*offset,4*(offset+w*h));
    // A moving, emissive billboard is captured only by the live colour buffer.
    const orbX=300+p.orb, orbY=horizon-10;
    for(let y=Math.max(0,orbY-34);y<=orbY+34;y++) for(let x=orbX-34;x<=orbX+34;x++) {
      const d=Math.hypot(x-orbX,y-orbY), i=y*w+x;
      if(d>34 || (depth[i] && depth[i]<6.8)) continue;
      depth[i]=6.8;
      const lum=clamp(1-Math.hypot(x-orbX+10,y-orbY+14)/50);
      colour[4*i]=255; colour[4*i+1]=Math.round(78+lum*177);
      colour[4*i+2]=Math.round(16+lum*163); colour[4*i+3]=255;
    }
    const c=surface(w,h), image=c.createImageData(w,h);
    const out=image.data;
    let hits=0, misses=0, fallback=0, faded=0;
    const enabled=p.fallback && !reference;
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
      const i=y*w+x;
      if(depth[i]) {
        for(let k=0;k<4;k++) out[4*i+k]=colour[4*i+k];
        continue;
      }
      const hit=traceColumn(depth,x,y,horizon,p.steps,3);
      if(hit>=0) hits++; else misses++;
      const weight=hit<0 ? 0 : clamp(Math.floor(hit/w)/14);
      const source=(base-(y-horizon))*w+x;
      const backup=enabled && weight<1 && probe.depth[source]>0;
      if(backup) {
        if(hit<0) fallback++;
        else faded++;
      }
      const z=eye*focus/(y-horizon), worldX=(x-300)*z/focus;
      const grout=Math.abs(Math.sin(worldX*1.65))<.022 || Math.abs(Math.sin(z*1.65))<.038;
      const gain=(grout ? .23 : .81)*(1-.28*(y-horizon)/h);
      for(let k=0;k<3;k++) {
        const live=hit>=0 ? colour[4*hit+k]*weight : 0;
        const cached=backup ? probe.rgba[4*source+k]*(1-weight) : 0;
        out[4*i+k]=p.mask ? (hit>=0?[160,244,103]:backup?[54,160,246]:[116,47,75])[k]
          : [9,15,29][k]+gain*(live+cached);
      }
      out[4*i+3]=255;
    }
    c.putImageData(image,0,0);
    const floorPixels=hits+misses;
    return {paint:ctx=>ctx.drawImage(c.canvas,0,0,1200,700),
      stats:{floorPixels,hits,misses,probeOnly:fallback,edgeBlends:faded,unfilled:misses-fallback,probeEnabled:enabled},
      note:p.mask?'Green · hit   /   Blue · probe   /   Plum · miss':(misses-fallback).toLocaleString('en-US')+' misses without a source · '+faded+' edge blends',
      metrics:['Screen hits',(100*hits/floorPixels).toFixed(1)+'%','Probe only',(100*fallback/floorPixels).toFixed(1)+'%']};
  }
  GameTricks.traceColumn=traceColumn;
  GameTricks.scenes.reflections=reflections;
})();
