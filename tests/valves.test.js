import {test,expect} from 'bun:test';
import {vehicleInputs} from './vehicle_inputs.js';
import {passesValves} from './qualify_valves.js';

const {turnRun,case677:p,valveRun,crossingPhase}=GameTricks;
const copy=x=>JSON.parse(JSON.stringify(x));

test('case 677 reproduces the filtered split and isolates it by exact command replay',()=>{
  expect([...vehicleInputs()][677]).toEqual({i:677,p,abs:true});
  const a=valveRun(p,.001,'filtered'),b=valveRun(p,.0005,'filtered');
  const mask=run=>run.trace.changes.filter(e=>e.tick<=30).at(-1).mask;
  expect(mask(a)^mask(b)).toBe(1);
  expect(a.trace.ticks).toBe(400);
  expect((b.stats.headingRad-a.stats.headingRad)*180/Math.PI).toBeCloseTo(151.31653143,7);
  const frozen=valveRun(p,.0005,'filtered',copy(a.trace));
  expect(frozen.extraTicks).toBe(0);
  expect((frozen.stats.headingRad-a.stats.headingRad)*180/Math.PI).toBeCloseTo(.013492902,7);
  const bad=copy(a.trace);
  bad.changes.find(e=>e.tick===30).tick--;
  expect(valveRun(p,.001,'filtered',bad).stats.headingRad).not.toBe(a.stats.headingRad);
});

test('all timed commands survive JSON replay, mirror and keep the 100 Hz clock',()=>{
  for(const mode of ['sampled','filtered','linear','filteredLinear','delayed']) {
    for(const pair of [false,true]) {
      const input={...p,pair};
      const a=valveRun(input,.001,mode);
      const b=valveRun({...input,left:p.right,right:p.left},.001,mode);
      expect(a.stats.headingRad).toBe(-b.stats.headingRad);
      expect(a.stats.distanceM).toBe(b.stats.distanceM);
      expect(a.trace.ticks).toBe(a.samples.length-1);
      expect(a.samples.slice(0,-1).every((s,i)=>Math.abs(s.t-i/100)<1e-12)).toBe(true);
      if(mode==='sampled') expect(a.stats).toEqual(turnRun(input,true).stats);
      expect(valveRun(input,.001,mode,copy(a.trace))).toEqual(a);
    }
  }
  expect(valveRun({...p,speed:0},.001,'linear').trace.ticks).toBe(0);
  expect(valveRun({...p,pedal:0},.001,'linear').trace.changes).toEqual([]);
});

test('interpolate both directions and clamp each part of an off-grid pressure ramp',()=>{
  expect(crossingPhase(.1,.3,.15)).toBeCloseTo(.25,15);
  expect(crossingPhase(.3,.1,.15)).toBeCloseTo(.75,15);
  expect(crossingPhase(0,1,0)).toBe(0);
  expect(crossingPhase(0,1,1)).toBe(1);
  const log={periodS:.01,ticks:2,changes:[{tick:1,mask:15,delayS:[.0055,.0055,.0055,.0055]}]};
  // From 4%, build to the 5% pedal cap, release for 4.5 ms.
  for(const dt of [.001,.0005,.00025]) {
    const run=valveRun({...p,pedal:5},dt,'linear',log);
    expect(run.samples[2].wheels[0].pressure).toBeCloseTo(.05-9*.0045,12);
    expect(run.extraTicks).toBe(1998);
  }
});

test('reject malformed signals, incompatible clocks, impossible masks and offsets',()=>{
  for(const values of [[.1,.2,.3],[.1,.1,.1],[0,NaN,1],[-1,.2,0],[0,1,Infinity]])
    expect(()=>crossingPhase(...values)).toThrow(RangeError);
  expect(()=>valveRun(p,.001,'typo')).toThrow(RangeError);
  const change={tick:1,mask:3},log={periodS:.01,ticks:2,changes:[change]};
  for(const fault of [{periodS:.02},{ticks:1},{changes:[change,change]},
    ...[{mask:17},{mask:1},{tick:.1},{delayS:[0]},{delayS:[0,0,.01,0]},
      {delayS:[.01,.02,0,0]},{delayS:[NaN,NaN,0,0]}].map(f=>({changes:[{...change,...f}]}))])
    expect(()=>valveRun({...p,pair:true},.001,'linear',{...log,...fault})).toThrow(RangeError);
});

test('a better heading alone cannot pass the qualification',()=>{
  const a={periodS:.01,maxDriftDeg:[10,3],changed:[],stops:[3,3,3],p95M:[50,49,49]};
  const better={...a,maxDriftDeg:[1,1]};
  expect(passesValves(a,better)).toBe(true);
  for(const fault of [{changed:[0]},{maxDriftDeg:[1,3]},{periodS:.02},{stops:[2,3,3]},{p95M:[50,49.001,49]}])
    expect(passesValves(a,{...better,...fault})).toBe(false);
});
