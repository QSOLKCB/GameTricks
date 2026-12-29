import {test,expect} from 'bun:test';
import {passesProjection} from './qualify_splits.js';
import {sameCommands,passesImpulse} from './qualify_impulses.js';
import previous from '../docs/qualification-valves.json';

const {shadowPair,scoreShadows,projectedBands,measureShadows,random,pressureImpulse,valveRun}=GameTricks;

test('depth projection agrees with the four corners of 1,024 rotated texels',()=>{
  const rng=random(1122);
  for(let i=0;i<1024;i++) {
    const angle=(rng()-.5)*2*Math.PI, sin=Math.sin(angle),cos=Math.cos(angle);
    const maps=Array.from({length:3},()=>({dx:rng()+.01,dz:rng()+.01}));
    const spans=maps.map(({dx,dz})=>{
      const z=[0,sin*dx,cos*dz,sin*dx+cos*dz];
      return Math.max(...z)-Math.min(...z);
    });
    const result=projectedBands(maps,{sin,cos});
    for(let j=0;j<2;j++)
      expect(result[j]).toBeCloseTo(Math.min(.6,Math.max(spans[j],spans[j+1])/2),14);
  }
  const maps=[{dx:.25,dz:1},{dx:.5,dz:2}];
  expect(projectedBands(maps,{sin:0,cos:1})).toEqual([.6]);
  expect(projectedBands(maps,{sin:1,cos:0})).toEqual([.25]);
  for(const value of [0,NaN,Infinity,-1]) {
    expect(()=>projectedBands(maps,{sin:value,cos:0},value)).toThrow(RangeError);
    expect(()=>projectedBands([{dx:value,dz:1}],{sin:0,cos:1})).toThrow(RangeError);
  }
});

test('each camera pose uses its own blend width, preserving depth arrays and hard control',()=>{
  const p={frame:32,size:256,path:'turn',yaw:90,travel:.85,count:3,matched:true,blend:true,band:'half'};
  const pair=shadowPair(p),hard=shadowPair({...p,blend:false});
  expect(pair.now).toEqual(hard.now);
  expect(pair.old).toEqual(hard.old);
  const s=scoreShadows(pair);
  expect(s.splitWidthsM).toEqual(projectedBands(pair.now,pair.current));
  expect(s.previousWidthsM).toEqual(measureShadows({...p,frame:31}).splitWidthsM);
  expect(s.previousWidthsM).not.toEqual(s.splitWidthsM);
  expect(s.crossDelta).toBeCloseTo(35.050846318,7);
  expect(s.depthReads).toBeGreaterThan(scoreShadows(hard).depthReads);
  expect(measureShadows({...p,count:1})).toEqual(measureShadows({...p,count:1,blend:false}));
  for(const band of ['one','half','quarter']) {
    expect(measureShadows({...p,band,path:'still',filter:true}).shimmer).toBe(0);
    expect(measureShadows({...p,band,frame:63}).mae).toBe(measureShadows({...p,band,frame:0}).mae);
  }
  for(const band of ['__proto__','two',NaN,null]) expect(()=>shadowPair({...p,band})).toThrow();
  const control={peak:3,shimmer:.001,edgeF1:.9,mae:.01};
  expect(passesProjection(control,{...control,peak:2})).toBe(true);
  expect(passesProjection(control,{...control,peak:2,mae:.010001})).toBe(false);
});

test('pressure impulse handles clipping, reversal and tiny steps',()=>{
  expect(pressureImpulse(0,false,.02,.01)).toBeCloseTo(.00015,15);
  expect(pressureImpulse(.045,true,1,.01)).toBeCloseTo(.0001125,15);
  expect(pressureImpulse(.04,true,.05,.01,.0055)).toBeCloseTo(.000396375,15);
  expect(pressureImpulse(0,true,0,.001)).toBe(0);
  expect(pressureImpulse(.5,true,1,0)).toBe(0);
  expect(pressureImpulse(.5,false,1,1e-12)).toBeCloseTo(5e-13,20);
  for(const args of [[NaN,true,1,.01],[.6,true,.5,.01],[0,false,Infinity,.001],
    [0,1,.5,.001],[0,false,.5,-1],[0,true,.5,.01,NaN],[0,true,1,.011]])
    expect(()=>pressureImpulse(...args)).toThrow(RangeError);
});

test('1,024 pressure schedules agree with an independent dense midpoint quadrature',()=>{
  const rng=random(1126);
  for(let i=0;i<1024;i++) {
    const cap=.1*rng(),p=rng()*cap,dt=.01*rng(),delay=.01*rng(),release=!!(i%2);
    const clip=v=>Math.min(cap,Math.max(0,v));
    const change=clip(p+delay*(release?4:-9));
    const n=2048;
    let sum=0;
    for(let j=0;j<n;j++) {
      const t=(j+.5)*dt/n;
      sum+=t<delay?clip(p+t*(release?4:-9)):clip(change+(t-delay)*(release?-9:4));
    }
    const actual=pressureImpulse(p,release,cap,dt,delay);
    expect(Math.abs(actual-sum*dt/n)).toBeLessThan(2e-10);
  }
});

test('frozen impulse runs retain commands, mirror exactly and expose altered offsets',()=>{
  const {p,sampled,filtered}=previous.diagnostic;
  for(const source of [sampled,filtered]) {
    const a=valveRun(p,.0005,'sampled',source.trace,true);
    expect(a.trace).toEqual(source.trace);
    expect(a.stats).toEqual(valveRun(p,.0005,'sampled',JSON.parse(JSON.stringify(a.trace)),true).stats);
  }
  const a=valveRun(p,.001,'linear',undefined,true);
  const b=valveRun({...p,left:p.right,right:p.left},.001,'linear',undefined,true);
  expect(a.stats.headingRad).toBe(-b.stats.headingRad);
  expect(a.stats.distanceM).toBe(b.stats.distanceM);
  const bad=structuredClone(a.trace);
  const offsets=bad.changes.find(e=>e.delayS).delayS;
  offsets[offsets.findIndex(v=>v>0)]=0;
  expect(sameCommands(a.trace,bad)).toBe(false);
  expect(sameCommands(a.trace,bad,false)).toBe(true);
  bad.changes[0].mask^=1;
  expect(sameCommands(a.trace,bad,false)).toBe(false);
  const base={periodS:.01,stops:[1,1,1],changed:[],maxDriftDeg:[2,1],p95M:[2,2,2],differentCommands:[0,0,0]};
  const better={...base,maxDriftDeg:[1,.9]};
  expect(passesImpulse(base,better)).toBe(true);
  expect(passesImpulse(base,{...better,differentCommands:[0,0,1]})).toBe(false);
  expect(passesImpulse(base,{...better,p95M:[2.001,2,2]})).toBe(false);
});
