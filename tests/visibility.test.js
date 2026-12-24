import { test, expect } from 'bun:test';
import '../src/kernels.js';
import '../src/draw.js';
import '../src/spatial.js';
import '../src/occlusion.js';
import '../src/interiors.js';
import '../src/forest.js';
import '../src/temporal.js';
import '../src/labs.js';

const { random, shutterEdges, classifyBox, visibleSet, roomHit, backFraction, atlasView,
  forestPlan, reconstruct, shipX, project, focal, viewPoint, labs }=GameTricks;
const defaults=id=>Object.fromEntries(labs.find(lab=>lab.id===id).fields.map(f=>[f.key,f.value]));

test('1,000 shutter cases retain every box that intersects the open span',()=>{
  const rand=random(47);
  for(let i=0;i<1000;i++) {
    const camera=rand()*6-3, gap=shutterEdges(camera,rand()*100);
    const b={x:rand()*60-30,w:rand()*6,z:6+rand()*22,d:rand()*6};
    const corners=[b.z,b.z+b.d].flatMap(z=>[-1,1].map(sign=>600+700*(b.x+sign*b.w/2-camera)/z));
    const l=Math.min(...corners), r=Math.max(...corners);
    const result=classifyBox(b,camera,gap);
    if(result==='hidden') expect(r<gap[0]-2 || l>gap[1]+2).toBe(true);
    else if(result==='outside') expect(r< -2 || l>1202).toBe(true);
    else expect(l<=gap[1]+2 && r>=gap[0]-2 && l<=1202 && r>=-2).toBe(true);
  }
  expect(classifyBox({x:1,w:.1,z:4,d:1},0,[580,620])).toBe('visible');
  expect(classifyBox({x:2,w:1,z:10,d:2},0,[460,688])).toBe('visible');
});
test('occlusion accounts for all boxes and stale visibility can hide an exposed box',()=>{
  const p=defaults('occlusion');
  const {stats:s}=visibleSet(p);
  expect([s.total,s.outside,s.candidates,s.submitted,s.culled,s.missedBounds]).toEqual([136,25,111,57,54,0]);
  expect(visibleSet(p,true).stats.submitted).toBe(s.candidates);
  expect(visibleSet({...p,camera:2,freeze:true}).stats.missedBounds).toBeGreaterThan(0);
  expect(visibleSet({...p,camera:0,freeze:true}).stats.missedBounds).toBe(0);
});
test('parallel, oblique and corner rays exit the correct face with finite coordinates',()=>{
  expect(roomHit(.5,.5,0,0,2)).toEqual({u:.5,v:.5,face:0,z:2});
  for(const [dx,dy,face] of [[-1,0,1],[1,0,2],[0,-1,3],[0,1,4],[1,-1,2]]) {
    const hit=roomHit(.5,.5,dx,dy,1);
    expect(hit.face).toBe(face);
    expect(hit.z).toBe(.5);
  }
  expect(roomHit(1,0,3,-1,0)).toEqual({u:1,v:0,face:0,z:0});
  const rand=random(34);
  for(let i=0;i<1000;i++) {
    const h=roomHit(rand(),rand(),rand()*4-2,rand()*4-2,rand()*2.5);
    expect(h.u>=0 && h.u<=1 && h.v>=0 && h.v<=1).toBe(true);
  }
  expect(backFraction([600,350],0)).toBe(1);
  expect(backFraction([426,386],1.1)).toBeCloseTo(.36410822,7);
  expect(backFraction([600,350],2)).toBeLessThan(backFraction([600,350],1));
});
test('nearest atlas view wraps cleanly and the distance range reaches both endpoints',()=>{
  for(const n of [1,4,8,16]) {
    expect(atlasView(-.001,n)).toBe(0);
    expect(atlasView(2*Math.PI-.001,n)).toBe(0);
    for(let i=0;i<n;i++) expect(atlasView(2*Math.PI*i/n,n)).toBe(i);
  }
  const p=defaults('forest');
  const {stats:s}=forestPlan(p);
  expect([s.meshes,s.impostors,s.triangleEquivalents,s.atlasBytes]).toEqual([15,362,2014,917504]);
  for(let camera=-5;camera<=5;camera+=.25) {
    const all=forestPlan({...p,camera,range:100}).stats;
    const cards=forestPlan({...p,camera,range:0}).stats;
    expect(all.impostors).toBe(0);
    expect(cards.meshes).toBe(0);
    expect(all.meshes).toBe(cards.impostors);
    expect(cards.triangleEquivalents).toBe(cards.impostors*2);
    expect(all.triangleEquivalents).toBe(all.meshReference);
    expect(all.atlasBytes).toBe(0);
  }
});

const background=Uint32Array.from({length:480*280},(_,i)=>0xff000000 | ((i*491)%0x1000000));
const sprite=Uint32Array.from({length:158*86},(_,i)=>i%5?0xff00faff:0);
const resolve=overrides=>reconstruct({...defaults('temporal'),...overrides},background,sprite);
test('four phases exactly restore a static image, including wraparound',()=>{
  for(const frame of [0,1,2,3,59]) {
    const {stats}=resolve({frame,speed:0});
    expect(stats.mae).toBe(0);
    expect(stats.reused).toBe(3*stats.colourSamplesPerFrame);
    expect(stats.rejected).toBe(0);
  }
  expect(shipX(-1,8)).toBe(shipX(59,8));
  expect(shipX(0,8)).toBe(shipX(60,8));
});
test('history weight zero is single frame, motion and rejection avoid false samples',()=>{
  const zero=resolve({blend:0});
  expect(zero.output).toEqual(zero.single);
  const naive=resolve({motion:false,reject:false}).stats;
  const valid=resolve({}).stats;
  expect(valid.mae).toBeLessThan(naive.mae);
  expect(valid.rejected).toBeGreaterThan(0);
  expect(valid.reused+valid.spatialFallbacks).toBe(3*valid.colourSamplesPerFrame);
});
test('camera scale preserves the projected point, while a different lens changes its footprint',()=>{
  const rand=random(1234);
  for(let i=0;i<1000;i++) {
    const vertex=[rand()*.2,rand()*.1,.15+rand()*.85];
    const lens=focal(55+60*rand()), scale=.1+rand()*.9, aim=i%2===0;
    const full=viewPoint(vertex,1,aim), shrunk=viewPoint(vertex,scale,aim);
    const a=project(full,lens), b=project(shrunk,lens);
    expect(shrunk[2]).toBeLessThan(full[2]);
    expect(a[0]).toBeCloseTo(b[0],9);
    expect(a[1]).toBeCloseTo(b[1],9);
  }
  expect(focal(60)).toBeGreaterThan(focal(90));
  expect(project(viewPoint([0,.111,.68],1,true),focal(75))).toEqual([600,350]);
});
