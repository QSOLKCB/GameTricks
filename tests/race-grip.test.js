import {test,expect} from 'bun:test';
import '../src/kernels.js';
import '../src/vehicle.js';
import '../src/control.js';
import '../src/turn.js';
import '../src/race-grip.js';

const {raceGrip,random}=GameTricks;

test('1,024 supported loads conserve weight and mirror under cornering, including the shoulder',()=>{
  const rng=random(112611);
  for(let i=0;i<1024;i++) {
    const ax=40*rng()-20,ay=50*rng()-25,mu=1.14*(i%2 ? .57 : 1),support=1+.68*rng(),rear=.24+.76*rng();
    const a=raceGrip(ax,ay,mu,support,rear),b=raceGrip(ax,-ay,mu,support,rear);
    const weight=1.28*9.81*support;
    const front=weight/2-1.28*ax*.54/2.65;
    const [fl,fr,rl,rr]=a.loadsKN;
    expect(fl+fr+rl+rr).toBeCloseTo(weight,12);
    expect(fl+fr).toBeCloseTo(Math.min(.8*weight,Math.max(.2*weight,front)),12);
    expect(a.loadsKN.every((n,j)=>n>=0 && Math.abs(n-b.loadsKN[j^1])<1e-12)).toBe(true);
    expect(a.scale).toBeCloseTo(b.scale,12);
    expect(a.scale>=0 && a.scale<=1+1e-12).toBe(true);
  }
});

test('reject lost axle caps, lost shoulder or rear grip, and unsupported Flag Run probes',()=>{
  const brake=[-17,0,1.14,1,1,null];
  const a=raceGrip(...brake).scale;
  expect(a).toBeCloseTo(.6315694117647058,12);
  expect(a-raceGrip(...brake,false).scale).toBeGreaterThan(.03);
  const normal=raceGrip(-12,14,1.2,1.4);
  const drift=raceGrip(-12,14,1.2,1.4,.24);
  expect(normal.loadsKN).toEqual(drift.loadsKN);
  expect(normal.scale).toBeGreaterThan(drift.scale);
  expect(raceGrip(-12,14,1.2*.57,1.4).scale).toBeLessThan(normal.scale);
  expect(raceGrip(0,0,0).scale).toBe(1);
  for(const args of [[NaN,1,1],[0,0,Infinity],[0,0,1,0],[0,0,1,1,-1],[0,0,1,1,1,{lateral:1}]])
    expect(()=>raceGrip(...args)).toThrow(RangeError);
});
