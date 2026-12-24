import { test, expect } from 'bun:test';
import '../src/kernels.js';
import '../src/draw.js';
import '../src/reflections.js';
import '../src/bake.js';
import '../src/studio.js';
import '../src/grip.js';

const { random, traceColumn, irradiance, bakeMap, lookupLight, obscurance, smoothAO,
  blocked, discSamples, visibility, tyreGrip, gripDemand } = GameTricks;

test('reflected rays stay in their column and respect step and viewport bounds', () => {
  const depth=new Float32Array(2*350);
  // Horizon 100, floor row 200, z = 14.04 m projects to row 100.
  for(let y=98;y<=102;y++) depth[y*2+1]=14.04;
  expect(traceColumn(depth,1,200,100,34,3,2)).toBe(201);
  expect(traceColumn(depth,1,200,100,33,3,2)).toBe(-1);
  expect(traceColumn(depth,0,200,100,128,3,2)).toBe(-1);
  expect(traceColumn(depth,1,200,20,128,3,2)).toBe(-1);
  depth[201]=0; // A thin hole at the refined intersection.
  expect(traceColumn(depth,1,200,100,128,3,2)).toBe(-1);
});

test('lightmap charts retain their own endpoints, interpolate and clamp to the edge', () => {
  const map=bakeMap(8,3.5);
  expect(map.data.byteLength).toBe(2*8*8*3*4);
  for(const wall of [true,false]) {
    const sample=(u,v)=>lookupLight(map,wall,u,v,[]);
    for(const u of [0,3/7,1]) for(const v of [0,5/7,1]) {
      const expected=irradiance(wall,u,v,3.5,[]);
      sample(u,v).forEach((value,i)=>expect(value).toBeCloseTo(expected[i],6));
    }
    expect(sample(-1,2)).toEqual(sample(0,1));
    const centre=sample(.5,.5);
    const corners=[sample(3/7,3/7),sample(3/7,4/7),sample(4/7,3/7),sample(4/7,4/7)];
    centre.forEach((value,k)=>expect(value).toBeCloseTo(corners.reduce((s,p)=>s+p[k],0)/4,10));
  }
});

test('higher resolution reduces interpolation error but cannot repair a stale bake', () => {
  const rng=random(71), coarse=bakeMap(8,3.5), fine=bakeMap(128,3.5);
  let low=0, high=0, stale=0;
  for(let i=0;i<1000;i++) {
    const wall=i%2,u=rng(),v=rng();
    const ref=irradiance(wall,u,v,3.5,[]);
    const moved=irradiance(wall,u,v,-2,[]);
    const a=lookupLight(coarse,wall,u,v,[]),b=lookupLight(fine,wall,u,v,[]);
    for(let k=0;k<3;k++) {
      low+=Math.abs(ref[k]-a[k]);
      high+=Math.abs(ref[k]-b[k]);
      stale+=Math.abs(moved[k]-b[k]);
    }
  }
  expect(high).toBeLessThan(low*.05);
  expect(stale).toBeGreaterThan(low);
});

test('only neighbours above the tangent and within reach contribute to AO', () => {
  const g={width:3,height:1,scale:2,x:[-.5,0,.5],y:[0,0,0],z:[0,0,0],
    nx:[0,0,0],ny:[1,1,1],nz:[0,0,0]};
  const middle=(radius=1,bias=0)=>obscurance(g,radius,64,bias)[1];
  expect(middle()).toBe(0);
  g.y[0]=g.y[2]=.3;
  expect(middle()).toBeGreaterThan(0);
  expect(middle(1,.3)).toBe(0);
  expect(middle(.5)).toBe(0);
  expect(middle(0)).toBe(0);
  g.y[0]=g.y[2]=-.3;
  expect(middle()).toBe(0);
});

test('the AO filter shares smooth surfaces and stops at depth or normal changes', () => {
  const g={width:3,height:1,depth:[2,2,3],nx:[0,0,0],ny:[1,1,1],nz:[0,0,0]};
  const values=[1,0,1];
  expect(smoothAO(g,values)[1]).toBeCloseTo(1/3,6);
  g.ny[0]=0; g.nz[0]=1;
  expect(smoothAO(g,values)[1]).toBe(0);
});

test('a segment excludes blockers behind the light, behind the receiver and the owner', () => {
  const hit=(y,owner=0)=>blocked(0,0,0,0,4,0,[{x:0,y,z:0,r:.5}],owner);
  expect(hit(2)).toBe(true);
  expect(hit(2,1)).toBe(false);
  expect(hit(5)).toBe(false);
  expect(hit(-1)).toBe(false);
  expect(hit(0)).toBe(true);
});

test('a point source is binary and a finite disc permits partial visibility', () => {
  const sphere={x:0,y:2,z:0,r:.35};
  const light=[0,4,0], samples=discSamples(1,48);
  const visible=pattern=>visibility(0,0,0,light,[sphere],0,pattern);
  expect(discSamples(0,48)).toEqual([[0,0]]);
  expect(visible(discSamples(0,48))).toBe(0);
  expect(samples.every(([x,z])=>Math.hypot(x,z)<=1)).toBe(true);
  expect(visible(samples)).toBeGreaterThan(0);
  expect(visible(samples)).toBeLessThan(1);
  expect(visibility(0,0,0,light,[],0,samples)).toBe(1);
});

test('combined braking and cornering preserve direction with one shared grip limit', () => {
  const p={longitudinal:-4,lateral:3,mu:.9,load:4};
  const result=tyreGrip(p);
  expect(result.request).toBe(5);
  expect(result.limit).toBe(3.6);
  expect(result.fx).toBeCloseTo(-2.88,12);
  expect(result.fy).toBeCloseTo(2.16,12);
  expect(result.independent).toBeGreaterThan(result.limit);
  expect(tyreGrip({...p,load:0}).delivered).toBe(0);
  expect(tyreGrip({...p,mu:0}).delivered).toBe(0);
  expect(tyreGrip({...p,load:0,longitudinal:0,lateral:0}).scale).toBe(1);
  const rng=random(16);
  for(let i=0;i<1000;i++) {
    const x=12*rng()-6,y=12*rng()-6,load=5*rng(),mu=1.2*rng();
    const {fx,fy}=tyreGrip({longitudinal:x,lateral:y,load,mu});
    expect(Math.hypot(fx,fy)).toBeCloseTo(Math.min(mu*load,Math.hypot(x,y)),12);
    expect(x*fy-y*fx).toBeCloseTo(0,12);
    expect(x*fx+y*fy).toBeGreaterThanOrEqual(0);
  }
});

test('the chart maps forward up, right across and confines a drag to the slider range', () => {
  expect(gripDemand(350,350)).toEqual({longitudinal:0,lateral:0});
  expect(gripDemand(482,526)).toEqual({longitudinal:-4,lateral:3});
  expect(gripDemand(1000,0)).toBeNull();
  expect(gripDemand(1000,0,true)).toEqual({longitudinal:6,lateral:6});
});
