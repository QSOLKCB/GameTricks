import { test, expect } from 'bun:test';
import '../src/kernels.js';
import '../src/draw.js';
import '../src/studio.js';
import '../src/cascades.js';
import '../src/stable.js';
import '../src/screen.js';

const {random,splits,snapCentre,movingMaps,mapShadow,depthHit,blocksRay,
  studio:{box,ball},tangents,gather}=GameTricks;

test('each cascade moves by whole texels and keeps the same world samples',()=>{
  const rng=random(22),ends=splits(3,.75),initial=movingMaps(ends,128,0,true);
  let differences=0;
  for(const pan of [-1.2,-.51,.31,.85]) {
    const snapped=movingMaps(ends,128,pan,true), free=movingMaps(ends,128,pan,false);
    for(let i=0;i<250;i++) {
      const k=i%3,m=snapped[k],old=initial[k];
      const z=m.start+rng()*(m.end-m.start),x=(rng()-.5)*z;
      const offset=m.left-old.left;
      expect(Math.abs(offset-pan)).toBeLessThanOrEqual(.5*m.dx);
      expect(offset).toBeCloseTo(snapCentre(pan,m.dx),11);
      for(const filter of [false,true]) {
        const before=mapShadow(old,x,z,filter);
        expect(mapShadow(m,x,z,filter)).toBeCloseTo(before,11);
        if(Math.abs(mapShadow(free[k],x,z,filter)-before)>.01) differences++;
      }
    }
  }
  expect(differences).toBeGreaterThan(0);
});

test('screen march respects bias, thickness, budget, primitive IDs and image boundaries',()=>{
  const g={width:5,height:2,scale:1,id:[1,1,2,3,1,2,2,2,2,2],
    depth:[2,1.9,1.8,1.9,2,1.9,1.9,1.9,1.9,1.9]};
  const trace=(steps,thickness=.25,bias=.01)=>depthHit(g,0,1,0,0,1,steps,thickness,bias);
  expect(trace(1)).toBe(-1);
  expect(trace(3)).toBe(2);
  expect(trace(3,.15)).toBe(3);
  expect(trace(3,.25,.21)).toBe(-1);
  expect(depthHit(g,4,1,0,0,1,2,.25,.01)).toBe(-1);
  expect(depthHit(g,2,1,0,.05,1,2,.25,.01,2)).toBe(-1);
});

test('the geometry reference only counts blockers on the finite light segment',()=>{
  for(const shape of [box(2,0,0,1,1,1),ball(2,0,0,.5)]) {
    const hit=(length,y=0,dir=1)=>blocksRay(shape,0,y,0,[dir,0,0],length);
    expect(blocksRay(shape,2,0,0,[1,0,0],0)).toBe(false);
    expect(hit(1.49)).toBe(false);
    expect(hit(1.51)).toBe(true);
    expect(hit(5,.51)).toBe(false);
    expect(hit(5,0,-1)).toBe(false);
  }
});

test('hemisphere basis stays orthonormal across 1,000 normals including both poles',()=>{
  const rng=random(24);
  for(let i=0;i<1000;i++) {
    const z=i<2?2*i-1:2*rng()-1, r=Math.sqrt(1-z*z),angle=2*Math.PI*rng();
    const x=r*Math.cos(angle),y=r*Math.sin(angle);
    const [a,b,c,d,e,f]=tangents(x,y,z);
    expect(Math.hypot(a,b,c)).toBeCloseTo(1,12);
    expect(Math.hypot(d,e,f)).toBeCloseTo(1,12);
    expect(a*d+b*e+c*f).toBeCloseTo(0,12);
    expect(a*x+b*y+c*z).toBeCloseTo(0,12);
    expect(d*x+e*y+f*z).toBeCloseTo(0,12);
  }
});

test('one bounce reads only front-facing direct colour and includes misses in the mean',()=>{
  // A single receiver surrounded by a constant emitter in screen space.
  const n=81,i=40,j=3*i,g={width:9,height:9,scale:12,id:new Uint8Array(n).fill(2),
    depth:new Float32Array(n).fill(2)};
  const light=new Float32Array(3*n).fill(4),normal=new Float32Array(3*n),albedo=new Float32Array(3*n);
  for(let k=0;k<n;k++) normal[3*k+2]=-1;
  g.id[i]=1;
  normal[j+2]=1;
  albedo.set([0,.5,.25],j);
  const scene={g,light,normal,albedo},p={reach:.4,crop:0};
  const result=gather(scene,p,32);
  expect(result.rays).toBe(32);
  expect(result.hits).toBeGreaterThan(0);
  expect(result.hits).toBeLessThan(32);
  expect(result.channels.map(c=>c[i])).toEqual([0,2*result.hits/32,result.hits/32]);
  expect(light.every(v=>v===4)).toBe(true);
  expect(gather(scene,{...p,reach:0},32).rays).toBe(0);
  for(let k=0;k<n;k++) normal[3*k+2]=1;
  expect(gather(scene,p,32).hits).toBe(0);
});
