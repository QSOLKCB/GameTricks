import {test,expect} from 'bun:test';
import '../src/kernels.js';
import '../src/vehicle.js';
import '../src/control.js';
import '../src/draw.js';
import '../src/wheels.js';

const {tyreGrip,tractionRun,brakeRun,splitRun,estimate,suspension}=GameTricks;
const drive={throttle:80,dry:1,patch:.3,target:.15};
const braking={speed:100,pedal:90,mu:.9,target:.15,transfer:true,pair:false,left:.4,right:.9};

test('20 second scrub selects the exact tick for every percent and preserves partial stops',()=>{
  const {sampleIndex}=GameTricks.charts;
  const coast=splitRun({...braking,pedal:0},true);
  for(let frame=0;frame<=100;frame++) {
    const t=coast.stats.durationS*(frame/100);
    expect(sampleIndex(coast,t)).toBe(20*frame);
  }
  expect(sampleIndex(coast,8.2-1e-9)).toBe(819);
  const stopped=brakeRun(braking,true);
  expect(sampleIndex(stopped,stopped.stats.durationS)).toBe(stopped.samples.length-1);
  expect(sampleIndex(stopped,20)).toBe(stopped.samples.length-1);
});

test('the patch covers exactly controller ticks 100 through 299, even at 73 substeps',()=>{
  for(const n of [1,10,73,121,999]) {
    const run=tractionRun(drive,true,.01/n);
    expect(run.samples).toHaveLength(401);
    expect(run.samples.map(s=>s.mu)).toEqual(Array.from({length:401},(_,t)=>t>=100 && t<300 ? .3 : 1));
    expect(run.samples[100].t).toBe(1);
    expect(run.samples[300].t).toBe(3);
  }
});

test('zero grip and zero request are valid, malformed loads and requests fail closed',()=>{
  const idle={longitudinal:0,lateral:0,load:0,mu:1};
  expect(tyreGrip(idle).delivered).toBe(0);
  expect(tyreGrip({...idle,longitudinal:1}).scale).toBe(0);
  for(const load of [-1,NaN,Infinity,undefined,'1']) expect(()=>tyreGrip({...idle,load})).toThrow(RangeError);
  expect(()=>tyreGrip({...idle,mu:-1})).toThrow(RangeError);
  expect(()=>tyreGrip({...idle,longitudinal:Infinity})).toThrow(RangeError);
  expect(()=>tyreGrip({...idle,longitudinal:Number.MAX_VALUE,lateral:Number.MAX_VALUE})).toThrow(RangeError);
});

test('invalid controls cannot produce a plausible stop or a non-finite trace',()=>{
  for(const [run,input,fields] of [[tractionRun,drive,['throttle','dry','patch','target']],
    [brakeRun,braking,['speed','pedal','mu','target']],[splitRun,braking,['speed','pedal','left','right']]]) {
    for(const field of fields) for(const value of [undefined,NaN,Infinity,-1,'0'])
      expect(()=>run({...input,[field]:value},true)).toThrow(RangeError);
    expect(()=>run(input,'false')).toThrow(RangeError);
  }
  expect(brakeRun({...braking,speed:0},true).stats.stopped).toBe(true);
  expect(splitRun({...braking,left:0,right:0},true).stats.stopped).toBe(false);
  expect(tractionRun({...drive,patch:0,dry:0},true).stats.speedKmh).toBe(18);
});

test('invalid spring steps and non-numeric float inputs are rejected',()=>{
  const p={bump:0,rate:32,damping:0};
  for(const dt of [NaN,-1,Infinity,0,1e-25]) expect(()=>suspension(p,dt)).toThrow(RangeError);
  expect(()=>suspension({...p,rate:0})).toThrow(RangeError);
  expect(()=>estimate('2')).toThrow(RangeError);
});
