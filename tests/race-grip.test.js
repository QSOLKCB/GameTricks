import {test,expect} from 'bun:test';
import '../src/kernels.js';
import '../src/vehicle.js';
import '../src/control.js';
import '../src/turn.js';
import '../src/race-grip.js';

const {raceGrip,flagGrip,random}=GameTricks;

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

test('1,024 elliptical budgets preserve actual wheel loads and match the isotropic limit',()=>{
  const rng=random(712);
  for(let i=0;i<1024;i++) {
    const ax=40*rng()-20,ay=50*rng()-25,support=1+.68*rng(),mu=.4+rng();
    const lateral=[.6,.95,1,1.05,1.4][i%5];
    const result=flagGrip(ax,ay,mu,support,lateral),unit=raceGrip(ax,ay,mu,support);
    expect(result.loadsKN).toEqual(unit.loadsKN);
    expect(flagGrip(ax,ay,mu,support,1).scale).toBe(unit.scale);
    // Independent Labs 20 and 16 calculation in kN with a 1.28 tonne car.
    const g=9.81*support,limit=.3*2.65/.54;
    const loads=GameTricks.wheelLoads(GameTricks.clamp(-ax/g,-limit,limit),ay/g).map(n=>n*support);
    for(let j=0;j<4;j++) expect(result.loadsKN[j]).toBeCloseTo(loads[j],12);
    const need=Math.sqrt(ax*ax+ay*ay/(lateral*lateral))/4;
    const force=loads.reduce((sum,load)=>sum+GameTricks.tyreGrip({
      longitudinal:1.28*ax/4,lateral:1.28*ay/lateral/4,load,mu
    }).delivered,0);
    expect(result.scale).toBeCloseTo(force/(4*1.28*need),12);
    expect(result.capacity).toBeCloseTo(mu*support*9.81*lateral,12);
    expect(result.utilisation).toBeCloseTo(force/(mu*support*9.81*1.28),12);
    expect(result.scale).toBeCloseTo(flagGrip(ax,-ay,mu,support,lateral).scale,12);
  }
});

test('Flag Run zero request, limits and faulty transfer applied to both axes',()=>{
  const rest=flagGrip(0,0,1);
  expect([rest.scale,rest.utilisation]).toEqual([1,0]);
  expect(flagGrip(-17,0,1.14,1,.6).scale).toBe(raceGrip(-17,0,1.14).scale);
  const right=flagGrip(4,9,1.14,1,.6),wrong=raceGrip(4,9/.6,1.14);
  expect(right.loadsKN[0]+right.loadsKN[1]).toBeCloseTo(wrong.loadsKN[0]+wrong.loadsKN[1],12);
  expect(Math.abs(right.loadsKN[0]-wrong.loadsKN[0])).toBeGreaterThan(.1);
  expect(Math.abs(right.scale-wrong.scale)).toBeGreaterThan(.01);
  for(const invalid of [0,.599,1.401,NaN,Infinity,'1',null])
    expect(()=>flagGrip(0,1,1,1,invalid)).toThrow(RangeError);
  for(const args of [[0,0,0],[0,1,NaN],[1,Infinity,1],[1,2,1,-1]])
    expect(()=>flagGrip(...args)).toThrow(RangeError);
});
