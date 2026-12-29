import {test,expect} from 'bun:test';
import {passesMedian} from './qualify_splits.js';
import {passesLoads} from './qualify_loads.js';
import {vehicleInputs} from './vehicle_inputs.js';

const {shadowPair,scoreShadows,projectedBands,medianBands,midpointFront,random,loadCases,valveRun}=GameTricks;

test('median uses every pose and the right pitch for each split, including tight refits',()=>{
  const rows=[[.2,.5],[.1,.3],[.4,.1],[.5,.2]];
  expect(medianBands(rows)[0]).toBeCloseTo(.3,14);
  expect(medianBands(rows)[1]).toBe(.25);
  expect(rows[0]).toEqual([.2,.5]);
  expect(medianBands([[.1],[.5],[.2]])).toEqual([.2]);
  for(const bad of [[],[[1],[]],[[NaN]],[[Infinity]],[[-1]],null])
    expect(()=>medianBands(bad)).toThrow(RangeError);
  for(const fit of ['tight','fixed']) {
    const p={fit,path:'turn',yaw:90,travel:.85,count:4,size:32,blend:true,matched:true};
    const moving=Array.from({length:64},(_,frame)=>{
      const pair=shadowPair({...p,frame,band:'quarter'});
      return projectedBands(pair.now,pair.current,.25);
    });
    const widths=[0,1,2].map(i=>{
      const sorted=moving.map(row=>row[i]).sort((a,b)=>a-b);
      return (sorted[31]+sorted[32])/2;
    });
    for(const frame of [63,32,0,40,19]) {
      const pair=shadowPair({...p,frame,band:'median'});
      expect(pair.now).toEqual(shadowPair({...p,frame,blend:false}).now);
      const score=scoreShadows(pair);
      expect(score.splitWidthsM).toEqual(widths);
      expect(score.previousWidthsM).toEqual(widths);
    }
  }
  const good={shimmer:.01,edgeF1:.9,peak:10,mae:.1,meanReads:110};
  const hard={...good,peak:20,meanReads:100};
  expect(passesMedian(hard,good,good)).toBe(true);
  expect(passesMedian(hard,good,{...good,meanReads:110.001})).toBe(false);
});

test('1,024 signed force pairs satisfy pitch balance and reversal symmetry',()=>{
  const rng=random(26125);
  for(let i=0;i<1024;i++) {
    const a=2.4*rng()-1.2,b=2.4*rng()-1.2,f=midpointFront(a,b);
    expect(f).toBeGreaterThan(0);
    expect(f).toBeLessThan(1);
    expect((.5-f)*2.65).toBeCloseTo(.54*(a*f+b*(1-f)),14);
    expect(midpointFront(-b,-a)).toBeCloseTo(1-f,14);
  }
  for(const value of [NaN,Infinity,-1.3,1.3,null,'1'])
    expect(()=>midpointFront(value,0)).toThrow(RangeError);
});

test('original sampled schedules stay fixed for cases 125 and 293, including final holds',()=>{
  for(const {p,i} of vehicleInputs()) {
    if(i!==125 && i!==293) continue;
    expect(loadCases['c'+i]).toEqual(p);
    const source=valveRun(p).trace;
    const q={...p,midLoad:true};
    for(const dt of [.001,.0005,.00025]) {
      const r=valveRun(q,dt,'sampled',JSON.parse(JSON.stringify(source)));
      expect(r.trace.changes).toEqual(source.changes);
      expect(r.extraTicks).toBe(i===125?-2:2);
      expect(r.stats.maxLoadErrorN).toBeLessThan(1e-8);
      expect(r.stats.maxPitchErrorN).toBeLessThan(1e-8);
      for(const {wheels:w} of r.samples) {
        const front=w[0].loadN+w[1].loadN;
        const fx=w.reduce((v,t)=>v+t.fxN,0);
        if(Math.abs(front-(1280*9.81/2-.54*fx/2.65))>1e-8) throw new Error('Lagged load');
      }
    }
    const a=valveRun(q),b=valveRun({...q,left:p.right,right:p.left});
    expect(a.stats.headingRad).toBe(-b.stats.headingRad);
    expect(a.stats.distanceM).toBe(b.stats.distanceM);
    expect(valveRun({...q,transfer:false}).samples).toEqual(valveRun({...p,transfer:false}).samples);
    expect(()=>valveRun({...p,midLoad:1})).toThrow(RangeError);
  }
});

test('better drift cannot hide a lost command, changed outcome, longer stop or incorrect load',()=>{
  const old={periodS:.01,maxDriftDeg:[1,1],p95M:[10,10,10],stops:[3,3,3],changed:[],differentCommands:[0,0,0]};
  const good={...old,maxDriftDeg:[.1,.1],maxLoadErrorN:0,maxPitchErrorN:0};
  expect(passesLoads(old,good)).toBe(true);
  for(const fault of [{differentCommands:[0,0,1]},{changed:[7]},{p95M:[10,10.01,10]},
    {maxLoadErrorN:.001},{maxPitchErrorN:NaN},{maxDriftDeg:[.1,1]}])
    expect(passesLoads(old,{...good,...fault})).toBe(false);
});
