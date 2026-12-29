import {test,expect} from 'bun:test';
import '../src/kernels.js';
import '../src/vehicle.js';
import '../src/control.js';
import '../src/turn.js';

const {turnRun,splitRun,tractionRun,brakeRun,advanceBody,resultant,turnModel,random,stepDrift}=GameTricks;
const split={turning:true,speed:100,pedal:100,left:.28,right:.92,transfer:true,pair:false};
const swap=p=>({...p,left:p.right,right:p.left});
const deg=180/Math.PI;

test('right braking and a front side force have positive moments, independent of speed',()=>{
  const zero={fx:0,fy:0};
  const f=resultant([zero,{fx:-1000,fy:100},zero,{fx:-200,fy:-100}]);
  expect(f).toEqual({fx:-1200,fy:0,braking:948,moment:1213});
  const s={u:10,v:0,yaw:0,x:0,y:0,distance:0,heading:0};
  advanceBody(s,f,.001);
  expect(s.yaw).toBeCloseTo(.001*1213/2200,14);
  expect(s.heading).toBeCloseTo(.0005*s.yaw,14);
  expect(s.x).toBeCloseTo(.01-.5*1e-6*1200/1280,14);
  // A spinning body in free flight must keep a straight world trajectory.
  Object.assign(s,{u:10,v:0,yaw:Math.PI,x:0,y:0,distance:0,heading:0});
  for(let i=0;i<1000;i++) advanceBody(s,{...zero,moment:0},.001);
  expect(s.x).toBeCloseTo(10,10);
  expect(s.y).toBeCloseTo(0,10);
  expect(s.u).toBeCloseTo(-10,10);
  expect(s.speed).toBeCloseTo(10,10);
});

test('step validation keeps the 10 ms clock, rejects unbounded work and malformed inputs',()=>{
  for(const dt of [0,-.001,.003,.0007,1e-9,NaN,Infinity]) {
    for(const run of [turnRun,tractionRun,brakeRun,splitRun])
      expect(()=>run({...split,turning:false},true,dt)).toThrow();
  }
  expect(()=>turnRun(split,true,.002)).toThrow();
  for(const key of ['left','right','speed','pedal'])
    for(const bad of [NaN,Infinity,-.01,131]) expect(()=>turnRun({...split,[key]:bad},true)).toThrow();
  expect(()=>turnRun({...split,pair:'no'},true)).toThrow();
  expect(()=>stepDrift({dt:.001},{dt:.001})).toThrow();
  const p={...split,turning:false};
  expect(splitRun(p,true).stats.distanceM).toBeCloseTo(83.172137077,8);
  for(const run of [splitRun(p,true,.01/12),turnRun(split,true,.01/12)])
    expect(run.samples.slice(0,-1).every((s,i)=>Math.abs(s.t-i/100)<1e-12)).toBe(true);
});

test('equal grip, rest, coast and unfinished stops use full planar speed',()=>{
  for(const pair of [false,true]) for(const abs of [false,true]) {
    const {samples,stats}=turnRun({...split,pair,right:split.left},abs);
    expect(samples.every(s=>!s.y && !s.lateralMS && !s.yawRateRadS && !s.headingRad && !s.moment)).toBe(true);
    expect(stats.distanceM).toBe(stats.forwardM);
  }
  const rest=turnRun({...split,speed:0},true);
  expect(rest.samples.length).toBe(1);
  expect(rest.stats.stopped).toBe(true);
  const coast=turnRun({...split,pedal:0},true);
  expect(coast.stats.distanceM).toBeCloseTo(20*100/3.6,8);
  expect(coast.stats.peakMomentNm).toBe(0);
  const slick=turnRun({...split,speed:130,left:.2,right:.2},true);
  for(const {stats,samples} of [coast,slick]) {
    expect(stats.durationS).toBe(20);
    expect(stats.finalSpeed).toBeGreaterThan(0);
    expect(stats.stopped).toBe(false);
    expect(samples.length).toBe(2001);
  }
});

test('the default halving check catches heading drift even when distances agree',()=>{
  const run=splitRun(split,true),fine=turnRun(split,true,.0005),quarter=turnRun(split,true,.00025);
  expect(run).toEqual(turnRun(split,true));
  expect(run.samples.some(s=>s.forwardMS<0 && s.speed>10)).toBe(true);
  expect(run.stats.peakOffsetM).toBeGreaterThan(Math.abs(run.stats.lateralM));
  expect(run.stats.peakHeadingRad*deg).toBeGreaterThan(180);
  expect(run.stats.headingRad*deg).toBeGreaterThan(30);
  for(const d of [stepDrift(run.stats,fine.stats),stepDrift(fine.stats,quarter.stats)]) {
    expect(d.sameOutcome).toBe(true);
    expect(Math.abs(d.distanceM)).toBeLessThan(.1);
    expect(Math.abs(d.lateralM)).toBeLessThan(.1);
    expect(Math.abs(d.headingRad*deg)).toBeLessThan(1);
    expect(Math.abs(d.peakMomentNm)).toBeLessThan(100);
  }
  const fault=stepDrift(run.stats,{...fine.stats,headingRad:-fine.stats.headingRad});
  expect(Math.abs(fault.headingRad*deg)).toBeGreaterThan(60);
  const paired=turnRun({...split,pair:true},true);
  expect(paired.stats.peakHeadingRad).toBeLessThan(run.stats.peakHeadingRad);
  expect(paired.stats.distanceM).toBeGreaterThan(run.stats.distanceM);
  expect(paired.samples.every(({wheels:w})=>w[0].pressure===w[1].pressure && w[2].pressure===w[3].pressure)).toBe(true);
});

function mirror(a,b) {
  return a.samples.length===b.samples.length && a.stats.distanceM===b.stats.distanceM &&
    a.stats.peakMomentNm===b.stats.peakMomentNm && a.samples.every((s,i)=>{
      const t=b.samples[i];
      return s.x===t.x && s.y===-t.y && s.headingRad===-t.headingRad && s.t===t.t &&
        s.lateralMS===-t.lateralMS && s.moment===-t.moment && s.yawRateRadS===-t.yawRateRadS &&
        s.wheels.every((w,j)=>w.fxN===t.wheels[j^1].fxN && w.fyN===-t.wheels[j^1].fyN);
    });
}

function physical(run,p) {
  let previous=Infinity;
  return run.samples.every(s=>{
    const w=s.wheels;
    const torque=w.reduce((m,v,i)=>m+(i<2?1:-1)*1.325*v.fyN+(i%2?-1:1)*.79*v.fxN,0);
    const energy=1280*s.speed**2/2+2200*s.yawRateRadS**2/2+
      w.reduce((sum,t)=>sum+1.2*(t.rim/.32)**2/2,0);
    if(!(energy<=previous+1e-6)) return false;
    previous=energy;
    return Number.isFinite(s.headingRad) && Math.abs(s.moment-torque)<1e-8 &&
      Math.abs(Math.hypot(s.forwardMS,s.lateralMS)-s.speed)<1e-9 &&
      Math.hypot(s.x,s.y)<=s.distanceM+1e-8 && s.t<=20 &&
      Math.abs(w.reduce((sum,t)=>sum+t.loadN,0)-turnModel.massKg*9.81)<1e-8 &&
      w.every((t,j)=>t.loadN>=0 && t.slip>=0 && t.slip<=1 && t.pressure>=0 && t.pressure<=p.pedal/100 &&
        Math.hypot(t.fxN,t.fyN)<=t.loadN*(j%2?p.right:p.left)+1e-8);
  });
}

test('corrupted yaw, lateral force and displacement cannot pass the independent checks',()=>{
  const a=turnRun(split,true),b=turnRun(swap(split),true);
  expect(mirror(a,b)).toBe(true);
  expect(physical(a,split)).toBe(true);
  b.samples[12].y+=.1;
  expect(mirror(a,b)).toBe(false);
  a.samples[10].moment*=-1;
  expect(physical(a,split)).toBe(false);
  a.samples[10].moment*=-1;
  a.samples[20].wheels[0].fyN=1e6;
  expect(physical(a,split)).toBe(false);
});

test('a 12% valve boundary separates the two replayable runs at 2.61 seconds',()=>{
  const p={...split,left:1.03,right:.32,pedal:55};
  const [a,b]=[.001,.0005].map(dt=>turnRun(p,true,dt));
  const gap=GameTricks.firstPressureSplit(a.samples,b.samples);
  expect(gap.wheel).toBe(0);
  expect(gap.commandS).toBeCloseTo(2.61,10);
  expect(gap.slip[0]).toBeLessThan(.12);
  expect(gap.slip[1]).toBeGreaterThan(.12);
  expect(gap.nextPressure[0]).toBeCloseTo(.04,10);
  expect(gap.nextPressure[1]).toBe(0);
  expect(GameTricks.firstPressureSplit(a.samples,a.samples)).toBeNull();
  expect(stepDrift(a.stats,b.stats).headingRad*deg).toBeLessThan(-15);
});

test('1,000 seeded manoeuvres mirror every sample, dissipate energy and share tyre budgets',()=>{
  const rng=random(26003);
  for(let i=0;i<1000;i++) {
    const p={speed:30+100*rng(),pedal:100*rng(),left:.1+1.1*rng(),right:.1+1.1*rng(),
      transfer:!!(i&1),pair:!!(i&2)};
    const abs=!!(i&4),dt=i%10===0?.0005:.001;
    const a=turnRun(p,abs,dt),b=turnRun(swap(p),abs,dt);
    expect(mirror(a,b),'mirror '+i).toBe(true);
    expect(physical(a,p),'physics '+i).toBe(true);
    expect(a.stats.stopped?a.stats.finalSpeed===0:a.stats.durationS===20).toBe(true);
  }
},90000);
