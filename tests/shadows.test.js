import { test, expect } from 'bun:test';
import '../src/kernels.js';
import '../src/draw.js';
import '../src/studio.js';
import '../src/volume.js';
import '../src/cascades.js';
import '../src/reuse.js';

const {random,transmittance,windowOpen,sunlight,scatter,splits,cascadeIndex,
  casterDepth,makeMap,mapShadow,resolveShadow}=GameTricks;

test('attenuation composes and the closed station admits no sunlight',()=>{
  expect(transmittance(.2,0)).toBe(1);
  expect(transmittance(.2,10)).toBeCloseTo(transmittance(.2,3)*transmittance(.2,7),12);
  expect(windowOpen(4,3,1.5)).toBe(true);
  expect(windowOpen(4,3.5,1.5)).toBe(false);
  const sun={slope:.5,stretch:1.4,density:.06,width:0};
  expect(scatter(0,0,1,20,sun,16,.5)).toBe(0);
  expect(scatter(0,0,1,20,{...sun,width:2,density:0},16,.5)).toBe(0);
  expect(scatter(0,0,1,20,{...sun,width:2},16,.5)).toBeGreaterThan(0);
});

test('1,000 incremental scattering integrals match independent per-step attenuation',()=>{
  const rng=random(17);
  for(let i=0;i<1000;i++) {
    const u=rng()*1.6-.8,v=rng()*.6-.2,n=Math.hypot(u,v,1),slope=.2+1.5*rng();
    const sun={slope,stretch:Math.hypot(1,.74,slope),density:.2*rng(),width:rng()*2.8};
    const length=n*Math.min(24,6/Math.abs(u),v>0?5.8/v:-2.2/v);
    const steps=4+Math.floor(61*rng()), phase=rng();
    let expected=0;
    for(let j=0;j<steps;j++) {
      const start=length*j/steps, end=length*(j+1)/steps, z=(start+(end-start)*phase)/n;
      const weight=Math.exp(-sun.density*start)-Math.exp(-sun.density*end);
      expected+=weight*sunlight(u*z,2.2+v*z,z,sun);
    }
    expect(scatter(u/n,v/n,1/n,length,sun,steps,phase)).toBeCloseTo(expected,11);
  }
});

test('cascade boundaries assign each split to its farther neighbour',()=>{
  expect(splits(1,.5)).toEqual([5,85]);
  expect(splits(4,0)).toEqual([5,25,45,65,85]);
  expect(splits(2,1)[1]).toBeCloseTo(Math.sqrt(5*85),12);
  for(let count=1;count<=4;count++) for(const blend of [0,.25,.75,1]) {
    const ends=splits(count,blend);
    for(let i=0;i<count;i++) {
      expect(ends[i]).toBeLessThan(ends[i+1]);
      expect(cascadeIndex(ends,ends[i])).toBe(i);
      expect(cascadeIndex(ends,ends[i+1]-1e-6)).toBe(i);
    }
    expect(cascadeIndex(ends,85)).toBe(count-1);
  }
});

test('a caster beyond the slice can project into it and nearer light depths win',()=>{
  const block={x0:-4,x1:-1,y0:1,y1:5,z0:11,z1:13};
  expect(casterDepth(block,0,9,-1)).toBe(4);
  expect(casterDepth(block,10,9,-1)).toBe(0);
  const map=makeMap([block,{...block,y1:3}],5,10,64,-1);
  expect(mapShadow(map,0,9,false)).toBe(1);
  expect(mapShadow(map,0,9,true)).toBe(1);
  expect(mapShadow(map,0,6,false)).toBe(0);
  expect(Math.max(...map.depth)).toBeCloseTo(5);
});

test('1,000 projected texels match exhaustive intersections including the gutter',()=>{
  const rng=random(18);
  const boxes=Array.from({length:14},()=>{
    const x0=16*rng()-8,z0=14*rng()+4;
    return {x0,x1:x0+1.7,y0:.5,y1:5.6,z0,z1:z0+2};
  });
  const map=makeMap(boxes,5,15,32,-1.3);
  for(let i=0;i<1000;i++) {
    const col=Math.floor(rng()*32),row=Math.floor(rng()*32);
    const x=map.left+(col+.5)*map.dx,z=map.top+(row+.5)*map.dz;
    const d=Math.max(...boxes.map(b=>casterDepth(b,x,z,-1.3)));
    expect(map.depth[row*32+col]).toBeCloseTo(d,5);
    expect(mapShadow(map,x,z,false)).toBe(+(d>0));
  }
});

test('shadow reuse reprojects, rejects changed coverage and never wraps across a row',()=>{
  const frame=(cx,samples)=>({cx,samples,hard:samples});
  const a=frame(1,[0,1,0,0, 0,0,1,0]);
  const b=frame(0,[1,0,0,0, 0,1,0,0]);
  const history=[a,b];
  const follow=resolveShadow(history,4,true,true);
  expect([...follow.values]).toEqual(a.samples);
  expect(follow.outside).toBe(2);
  expect(follow.reused).toBe(6);
  expect(follow.rejected).toBe(0);
  const ghost=resolveShadow(history,4,false,false);
  expect([...ghost.values]).toEqual([.5,.5,0,0, 0,.5,.5,0]);
  const checked=resolveShadow(history,4,false,true);
  expect(checked.rejected).toBe(4);
  expect([...checked.values]).toEqual(a.samples);
  expect(resolveShadow([a],4,true,true).reused).toBe(0);
});
