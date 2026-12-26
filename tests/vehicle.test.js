import { test, expect } from 'bun:test';
import '../src/kernels.js';
import '../src/draw.js';
import '../src/grip.js';
import '../src/vehicle.js';

const {random,suspension,wheelLoads,loadRun,brakeCurve,brakeRun}=GameTricks;
const load={brake:.7,turn:.8,mu:.95,damping:.32,bump:8};
const pedal={speed:100,mu:.9,target:.15,pedal:100};

test('flat-road transfer conserves support and mirrors left and right across 1,000 manoeuvres',()=>{
  const rng=random(20);
  for(let i=0;i<1000;i++) {
    const brake=rng(),turn=1.2*rng();
    const a=wheelLoads(brake,turn),b=wheelLoads(brake,-turn);
    expect(a.reduce((sum,l)=>sum+l,0)).toBeCloseTo(1280*9.81/1000,12);
    expect(Math.min(...a)).toBeGreaterThanOrEqual(0);
    expect(a[0]).toBeCloseTo(b[1],12);
    expect(a[3]).toBeCloseTo(b[2],12);
    expect(a[0]+a[1]).toBeGreaterThanOrEqual(a[2]+a[3]);
  }
  expect(wheelLoads(1,1.2)[3]).toBe(0);
});

test('the bump drives one corner in kN, each tyre obeys its own limit',()=>{
  const run=loadRun(load), flat=loadRun({...load,bump:0});
  const rig=suspension({...load,rate:32});
  for(const [i,s] of run.samples.entries()) {
    const delta=rig.samples[i].load/1000-run.staticLoad;
    expect(s.loads[0]).toBeCloseTo(Math.max(0,flat.samples[i].loads[0]+delta),11);
    expect(s.loads.slice(1)).toEqual(flat.samples[i].loads.slice(1));
    expect(s.tyres.every(t=>t.delivered<=t.limit+1e-12)).toBe(true);
    expect(s.delivered).toBeLessThanOrEqual(s.requested+1e-12);
  }
  expect(run.samples[180].delivered).toBeLessThan(run.samples[180].baseline);
  expect(loadRun({...load,mu:0}).samples.every(s=>s.delivered===0)).toBe(true);
});

test('curve peaks at 15% slip, full lock has lower grip and release only occurs under demand',()=>{
  expect([0,.15,1].map(brakeCurve)).toEqual([0,1,.64]);
  const idle=brakeRun({...pedal,pedal:0},true).stats;
  expect(idle.stopped).toBe(false);
  expect(idle.durationS).toBe(20);
  expect(idle.distanceM).toBeCloseTo(20*100/3.6,8);
  expect(idle.releases).toBe(0);
  const light={...pedal,pedal:25};
  expect(brakeRun(light,true)).toEqual(brakeRun(light,false));
});

test('default ABS reduces lock time and the simulated stop converges under a half step',()=>{
  const a=brakeRun(pedal,true).stats,b=brakeRun(pedal,false).stats;
  expect(a.stopped && b.stopped).toBe(true);
  expect(a.distanceM).toBeLessThan(b.distanceM);
  expect(a.lockTimeS).toBeLessThan(b.lockTimeS);
  expect(a.releases).toBeGreaterThan(0);
  expect(b.releases).toBe(0);
  expect(Math.abs(a.distanceM-brakeRun(pedal,true,.0005).stats.distanceM)).toBeLessThan(.12);
});

test('1,000 seeded brake runs obey speed, distance, wheel and pressure bounds',()=>{
  const rng=random(21);
  for(let i=0;i<1000;i++) {
    const p={speed:30+100*rng(),pedal:100*rng(),mu:.25+.95*rng(),target:.06+.34*rng()};
    const {samples,stats}=brakeRun(p,i%2===0);
    expect(stats.durationS).toBeLessThanOrEqual(20);
    expect(stats.distanceM).toBeLessThanOrEqual(stats.durationS*p.speed/3.6+1e-7);
    expect(samples.every((s,j)=>s.speed>=0 && s.rim>=0 && s.rim<=s.speed+1e-8 &&
      s.pressure>=0 && s.pressure<=p.pedal/100 && s.slip>=0 && s.slip<=1 &&
      (!j || (s.x>=samples[j-1].x && s.speed<=samples[j-1].speed)))).toBe(true);
    expect(stats.stopped?stats.finalSpeed===0:stats.durationS===20).toBe(true);
  }
});
