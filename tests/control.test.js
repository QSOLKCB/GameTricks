import { test, expect } from 'bun:test';
import '../src/kernels.js';
import '../src/draw.js';
import '../src/grip.js';
import '../src/vehicle.js';
import '../src/control.js';

const {random,tractionRun,brakeRun,splitRun,solveForces,corner}=GameTricks;
const drive={throttle:80,dry:1.05,patch:.3,target:.15};
const split={speed:100,pedal:100,left:.28,right:.92,transfer:true,pair:false};

test('drive torque cuts reduce sustained wheelspin on the timed strip',()=>{
  const run=tractionRun(drive,true),a=run.stats,b=tractionRun(drive,false).stats;
  expect(run.samples.filter(s=>s.mu===drive.patch).map(s=>s.t)).toEqual(
    run.samples.slice(100,300).map(s=>s.t));
  expect(a.cuts).toBeGreaterThan(0);
  expect(b.cuts).toBe(0);
  expect(a.spinTimeS).toBeLessThan(b.spinTimeS);
  expect(a.speedKmh).toBeGreaterThan(b.speedKmh);
  expect(Math.abs(a.speedKmh-tractionRun(drive,true,.0005).stats.speedKmh)).toBeLessThan(1);
  const idle=tractionRun({...drive,throttle:0},true).stats;
  expect([idle.cuts,idle.peakSlip,idle.speedKmh]).toEqual([0,0,18]);
  const flat={...drive,patch:drive.dry};
  expect(tractionRun(flat,true)).toEqual(tractionRun(flat,false));
});

test('1,000 seeded launches keep drive torque, speed and slip bounded',()=>{
  const rng=random(25);
  for(let i=0;i<1000;i++) {
    const p={throttle:100*rng(),target:.05+.35*rng(),dry:.1+1.2*rng(),patch:.1+1.2*rng()};
    const {samples,stats}=tractionRun(p,i%2===0);
    expect(samples.length).toBe(401);
    expect(samples.every((s,j)=>s.drive>=0 && s.drive<=p.throttle/100 &&
      s.rim>=s.speed-1e-8 && s.slip>=0 && s.slip<=1 &&
      (!j || (s.x>=samples[j-1].x && s.speed>=samples[j-1].speed)))).toBe(true);
    expect(stats.speedKmh).toBeLessThanOrEqual(3.6*(5+4*9.81*Math.max(p.dry,p.patch)));
  }
});

test('four identical fixed loads recover Lab 21 and uniform roads produce no yaw moment',()=>{
  for(const abs of [false,true]) {
    const p={...split,left:.9,right:.9,transfer:false};
    const a=splitRun(p,abs),b=brakeRun({...p,mu:.9,target:.15},abs);
    expect(a.stats.distanceM).toBeCloseTo(b.stats.distanceM,8);
    expect(a.stats.releases).toEqual(Array(4).fill(b.stats.releases));
    expect(a.stats.peakMomentNm).toBe(0);
    expect(splitRun({...p,transfer:true},abs).stats.peakMomentNm).toBe(0);
  }
});

test('swapping road sides reverses the moment and mirrors all four wheel histories',()=>{
  const a=splitRun(split,true),b=splitRun({...split,left:split.right,right:split.left},true);
  expect(a.stats.distanceM).toBe(b.stats.distanceM);
  expect(a.stats.peakMomentNm).toBeGreaterThan(0);
  expect(a.samples.length).toBe(b.samples.length);
  for(const [i,s] of a.samples.entries()) {
    const other=b.samples[i];
    expect(s.moment+other.moment).toBe(0);
    expect(s.wheels).toEqual([1,0,3,2].map(k=>other.wheels[k]));
    const [fl,fr,rl,rr]=s.wheels.map(w=>w.forceN);
    expect(s.moment).toBeCloseTo((fr-fl+rr-rl)*1.58/2,9);
  }
});

test('independent and paired valves trade stopping distance against peak moment on the default split',()=>{
  const a=splitRun(split,true),b=splitRun(split,false),paired=splitRun({...split,pair:true},true);
  expect([a,b,paired].every(r=>r.stats.stopped)).toBe(true);
  expect(b.stats.releases).toEqual([0,0,0,0]);
  expect(a.stats.releases.every(n=>n>0)).toBe(true);
  expect(a.samples.at(-1).wheels.every(w=>w.loadN===320*9.81 && w.forceN===0)).toBe(true);
  expect(a.stats.distanceM).toBeLessThan(b.stats.distanceM);
  expect(a.stats.peakMomentNm).toBeGreaterThan(b.stats.peakMomentNm);
  expect(paired.stats.peakMomentNm).toBeLessThan(a.stats.peakMomentNm);
  expect(paired.stats.distanceM).toBeGreaterThan(a.stats.distanceM);
  const shared=({wheels:w})=>w[0].pressure===w[1].pressure && w[2].pressure===w[3].pressure;
  expect(paired.samples.every(shared)).toBe(true);
  expect(a.samples.every(shared)).toBe(false);
  expect(a.samples.some(s=>s.wheels[0].loadN>s.wheels[2].loadN)).toBe(true);
  expect(Math.abs(a.stats.distanceM-splitRun(split,true,.0005).stats.distanceM)).toBeLessThan(1);
});

test('coasting and low-grip runs retain residual speed at the cutoff',()=>{
  const coast=splitRun({...split,pedal:0},true).stats;
  expect(coast.distanceM).toBeCloseTo(20*split.speed/3.6,8);
  expect(coast.releases).toEqual([0,0,0,0]);
  const slick=splitRun({...split,speed:130,left:.2,right:.2},true).stats;
  for(const run of [coast,slick]) {
    expect(run.stopped).toBe(false);
    expect(run.durationS).toBe(20);
    expect(run.finalSpeed).toBeGreaterThan(0);
  }
});

test('1,000 coupled tyre solves satisfy the chassis constraint and each force limit',()=>{
  const rng=random(26),{mass,inertia,radius}=corner;
  for(let i=0;i<1000;i++) {
    const wheels=Array.from({length:4},()=>({equalise:7000*rng(),capacity:6000*rng()}));
    const decel=solveForces(wheels);
    expect(wheels.reduce((total,w)=>total+w.force,0)).toBeCloseTo(4*mass*decel,8);
    for(const w of wheels) {
      const bound=Math.max(0,w.equalise-decel*inertia/(radius*radius));
      expect(w.force).toBeCloseTo(Math.min(w.capacity,bound),4);
    }
  }
});

test('1,000 split-road runs conserve load and respect the road, pedal and speed limits',()=>{
  const rng=random(260);
  for(let i=0;i<1000;i++) {
    const p={speed:30+100*rng(),pedal:100*rng(),left:.1+1.1*rng(),right:.1+1.1*rng(),
      pair:!!(i&2),transfer:!!(i&4)};
    const {samples,stats}=splitRun(p,!!(i&1));
    expect(stats.stopped?stats.finalSpeed===0:stats.durationS===20).toBe(true);
    expect(samples.every((s,j)=>s.speed>=0 && (!j || (s.speed<=samples[j-1].speed && s.x>=samples[j-1].x)) &&
      Math.abs(s.wheels.reduce((sum,w)=>sum+w.loadN,0)-1280*9.81)<1e-8 &&
      s.wheels.every((w,k)=>w.rim>=0 && w.rim<=s.speed+1e-8 && w.slip>=0 && w.slip<=1 &&
        w.pressure>=0 && w.pressure<=p.pedal/100 && w.forceN>=0 &&
        w.forceN<=w.loadN*(k%2?p.right:p.left)+1e-8))).toBe(true);
  }
},60000);
