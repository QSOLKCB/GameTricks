import {test,expect} from 'bun:test';
import '../src/kernels.js';
import '../src/draw.js';
import '../src/studio.js';
import '../src/reuse.js';
import '../src/screen.js';
import '../src/panel.js';

const {random,historyWindow,cutError,resolveShadow,depthHit,thicknessSweep,roverScene,contactStudy,
  lightWell,gather,insideProbe,lookupProbe,orangeRay,studio:{box}}=GameTricks;

test('1,000 seeded cut windows contain exactly the reachable pose history, including wrap',()=>{
  const rng=random(19002);
  for(let i=0;i<1000;i++) {
    const frame=Math.floor(rng()*80),history=1+Math.floor(rng()*12);
    const ids=Array.from({length:history},(_,k)=>(frame-k+80)%80);
    const same=ids.filter(t=>(t<40)===(frame<40));
    expect(historyWindow(frame,history,'reset')).toBe(same.length);
    expect(historyWindow(frame,history,'keep')).toBe(history);
    expect(historyWindow(frame,history,'loop')).toBe(history);
  }
  for(const frame of [0,40]) expect(historyWindow(frame,12,'reset')).toBe(1);
});

test('a retained mask can survive a cut even when object motion is followed',()=>{
  const old={samples:[1,0,0],hard:[1,0,0],motionX:2,cx:0};
  const now={samples:[0,0,1],hard:[0,0,1],motionX:2,cx:2};
  const frames=[now,old];
  const resolve=(mode,reject=false)=>resolveShadow(frames.slice(0,historyWindow(40,2,mode)),3,true,reject);
  const reset=resolve('reset'),stale=resolve('keep');
  expect([...reset.values]).toEqual(now.samples);
  expect(cutError(stale.values,reset.values)).toEqual({changed:2,mae:1/3});
  expect(resolve('keep',true).values).toEqual(reset.values);
  expect(cutError([1/255],[0]).changed).toBe(0);
});

test('1,000 seeded marches reproduce independent first-hit decisions at all thirty thicknesses',()=>{
  const rng=random(23002),gaps=[],truth=[];
  for(let trial=0;trial<1000;trial++) {
    const w=11,h=8,g={width:w,height:h,scale:6,id:[],depth:[]};
    for(let j=0;j<w*h;j++) {
      g.id.push(Math.floor(rng()*5));
      g.depth.push(rng()*2);
    }
    const i=Math.floor(rng()*w*h),count=4+Math.floor(rng()*45),step=2.5*rng()/count;
    const a=rng()*Math.PI*2,z=2*rng()-1,r=Math.sqrt(1-z*z),x=r*Math.cos(a),y=r*Math.sin(a);
    const gap=depthHit(g,i,x,y,z,step,count,Infinity,.012,0,true);
    gaps.push(gap);
    truth.push(rng()<.5);
    const candidates=[];
    for(let k=1;k<=count;k++) {
      const u=Math.round(i%w+6*k*step*x),v=Math.round(Math.floor(i/w)+6*k*step*y);
      if(u<0 || u>=w || v<0 || v>=h) break;
      const j=v*w+u,d=g.depth[i]+k*step*z-g.depth[j];
      if(g.id[j]!==g.id[i] && d>.012) candidates.push({j,d});
    }
    for(let k=1;k<=30;k++) {
      const expected=candidates.find(c=>c.d<=k/20)?.j??-1;
      expect(depthHit(g,i,x,y,z,step,count,k/20,.012)).toBe(expected);
      expect(gap<=k/20).toBe(expected>=0);
    }
  }
  for(const bin of thicknessSweep(gaps,truth)) {
    expect(bin.missed).toBe(gaps.filter((gap,i)=>truth[i] && gap>bin.thickness).length);
    expect(bin.falseHits).toBe(gaps.filter((gap,i)=>!truth[i] && gap<=bin.thickness).length);
  }
  expect(thicknessSweep([.05,.05+Number.EPSILON,Infinity],[0,1,1])[0])
    .toEqual({thickness:.05,missed:2,falseHits:1});
});

test('the off-screen box changes geometry but leaves every visible depth and screen gap alone',()=>{
  const a=roverScene(240,140,.25),b=roverScene(240,140,.25,'outside');
  expect(b.depth).toEqual(a.depth);
  const p={steps:24,length:1.15,angle:-112};
  const base=contactStudy(a,p),outside=contactStudy(b,p);
  expect(outside.blockerPixels).toBe(0);
  expect(outside.blockerOnly).toBeGreaterThan(0);
  expect(outside.gaps).toEqual(base.gaps);
  expect(outside.sweep[12].missed-base.sweep[12].missed).toBe(outside.blockerOnly);
  const zero=contactStudy(b,{...p,length:0});
  expect(zero.sweep.every(row=>row.falseHits===0 && row.missed===0)).toBe(true);
  const edge=contactStudy(roverScene(240,140,.25,'edge'),p);
  expect(edge.blockerPixels).toBeGreaterThan(0);
});

test('independent orange reference obeys the finite segment and a hidden blocker',()=>{
  const panel=box(-3.25,1,0,.5,2,2),far=box(10,10,10,1,1,1);
  const scene=[far,far,far,panel];
  const ray=(z,length)=>orangeRay(scene,0,0,1,z,-1,0,0,length);
  expect(ray(0,2.99)).toBe('outside');
  expect(ray(0,3)).toBe('visible');
  expect(ray(1.01,4)).toBe('outside');
  scene.push(box(-1,1,0,.125,2,2));
  expect(ray(0,4)).toBe('blocked');
  expect(lookupProbe('open',true,0,1,0,-1,0,0,4)).toBe(true);
  expect(lookupProbe('local',true,0,1,0,-1,0,0,4)).toBeNull();
});

test('1,000 seeded directions cannot inject local light on the wrong side of the wall',()=>{
  const rng=random(24002);
  let faulty=0;
  for(let i=0;i<1000;i++) {
    const x=-2.15+5*rng(),y=3*rng(),z=6*rng()-3;
    const a=rng()*Math.PI*2,dy=2*rng()-1,r=Math.sqrt(1-dy*dy);
    const args=[true,x,y,z,-r*Math.abs(Math.cos(a)),dy,r*Math.sin(a),7];
    expect(lookupProbe('local',...args)).toBeNull();
    if(lookupProbe('open',...args)) faulty++;
  }
  expect(faulty).toBeGreaterThan(100);
});

test('paired crop preserves screen rays, charges reads and independently detects leaking fills',()=>{
  const scene=lightWell(144,84,true),p={reach:4.5,crop:0};
  const full=gather(scene,p,8);
  const probe=mode=>gather(scene,{...p,panel:'orange',probe:mode},8);
  const open=probe('open'),local=probe('local');
  expect(local.rays).toBe(full.rays);
  expect(local.hits+local.croppedHits).toBe(full.hits);
  expect(open.channels).toEqual(local.channels);
  expect(open.panel.stats.lookups).toBe(open.rays-open.hits);
  expect(open.panel.stats.wallLeaks).toBeGreaterThan(0);
  expect(local.panel.stats.wallLeaks).toBe(0);
  expect(local.panel.stats.expected).toBe(open.panel.stats.expected);
  for(const {panel:{stats:s}} of [open,local]) {
    expect(s.fills).toBe(s.recovered+s.edgeLeaks+s.occludedLeaks);
    expect(s.lookups).toBeGreaterThanOrEqual(s.fills);
    expect(s.missing).toBeLessThanOrEqual(s.expected);
  }
  // Corrupt only the scoring geometry after capture. Lighting must stay identical.
  scene.g.objects[3].y=50;
  const corrupt=probe('local');
  expect(corrupt.panel.stats.visible).toBe(0);
  expect(local.panel.stats.visible).toBeGreaterThan(0);
  expect(corrupt.channels).toEqual(local.channels);
  expect(corrupt.panel.fill).toEqual(local.panel.fill);
});

test('invalid windows, ray budgets, probes and non-finite values are rejected',()=>{
  for(const bad of [-1,NaN,Infinity]) {
    expect(()=>historyWindow(bad,8,'reset')).toThrow();
    expect(()=>contactStudy({}, {angle:0,length:bad,steps:4})).toThrow();
    expect(()=>gather({}, {reach:1,crop:0},bad)).toThrow();
    expect(()=>roverScene(1,1,bad)).toThrow();
  }
  expect(()=>insideProbe('unknown',true,2)).toThrow();
  expect(()=>historyWindow(0,13,'loop')).toThrow();
  expect(()=>cutError([0],[])).toThrow();
  expect(()=>thicknessSweep([1],[])).toThrow();
});
