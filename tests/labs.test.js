import { test, expect } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import '../src/kernels.js';
import '../src/stone.js';
import '../src/sources.js';
import '../src/labs.js';

const { ridgeGrid, parallax, reflection, suspension, stone, periodicNoise, methods, estimate, sweep, labs, sources } = GameTricks;

test('all five video records lead to a registered lab and every source is reachable', () => {
  expect(new Set(labs.map(l=>l.id)).size).toBe(26);
  expect(new Set(sources.map(s=>s.id)).size).toBe(5);
  for (const [i,s] of sources.entries()) {
    expect(labs.find(l=>l.id===s.lab).source).toBe(i);
    expect(s.at).toBeLessThan(s.seconds);
    expect(s.segments).toBeGreaterThan(0);
  }
});
test('ridge triangle count changes only across the right thresholds', () => {
  expect([100,101,200,201].map(d=>ridgeGrid(d,100).triangles)).toEqual([8192,2048,2048,512]);
  const distances = [2400,1450,820,450,180];
  for(const [radius,count] of [[60,2560],[540,19456],[2400,40960]]) {
    expect(distances.reduce((sum,d)=>sum+ridgeGrid(d,radius).triangles,0)).toBe(count);
  }
});
test('POM interpolates a known intersection and terminates at the depth bound', () => {
  const hit = parallax(()=>.37,1,2,.4,.7,8);
  expect(hit.u).toBeCloseTo(1-.37*.4,12);
  expect(hit.v).toBeCloseTo(2-.37*.7,12);
  expect(hit.reads).toBe(4);
  expect(parallax(()=>1,.2,.4,0,0,32)).toEqual({u:.2,v:.4,reads:33});
  expect(parallax(()=>0,.2,.4,2,2,4).reads).toBe(1);
  expect(parallax(u=>u,1,0,.25,0,7).u).toBeCloseTo(.8,12);
});
test('seeded stone is reproducible and its noise field wraps on both axes', () => {
  const opts = {seed:3,bands:4,size:64,warp:60};
  const a=stone(opts);
  expect(a.byteLength).toBe(4*64*64);
  expect(a).toEqual(stone(opts));
  expect(a).not.toEqual(stone({...opts,seed:4}));
  const f=periodicNoise(92);
  for(let n=4;n<=256;n*=2) {
    expect(f(.375,.25,n)).toBe(f(-.625,1.25,n));
    expect(f(.25,0,n)).toBeCloseTo(f(.25,1-1e-9,n),9);
    expect(f(1,.5,n)).toBeCloseTo(f(1e-10,.5,n),9);
  }
});
test('spring is stationary at rest and damping removes residual motion', () => {
  const opts = {rate:32,damping:.32,bump:8};
  const flat = suspension({...opts,bump:0});
  expect(flat.maxRise).toBeLessThan(1e-10);
  expect(flat.peakLoad).toBeCloseTo(320*9.81,8);
  const tuned = suspension(opts);
  expect(tuned.samples.length).toBe(961);
  expect(tuned.maxRise).toBeCloseTo(suspension(opts,1/480).maxRise,3);
  const tail = run => Math.max(...run.samples.slice(-120).map(s=>Math.abs(s.y)));
  expect(tail(tuned)).toBeLessThan(tail(suspension({...opts,damping:0}))*.01);
  for(const rate of [16,65]) for(const damping of [0,1.5]) {
    const run = suspension({rate,damping,bump:12});
    expect(run.samples.every(s=>s.load>=0 && Number.isFinite(s.y))).toBe(true);
  }
});
test('mirror vector matches face-on, grazing and oblique unit rays', () => {
  const dir=[0,0,1];
  expect(reflection(dir,dir)).toEqual(dir);
  expect(reflection(dir,[1,0,0])).toEqual([0,0,-1]);
  for(let i=0;i<1000;i++) {
    const ray=reflection(dir,[Math.sin(i),0,Math.cos(i)]);
    expect(Math.hypot(...ray)).toBeCloseTo(1,12);
    expect(ray[0]).toBeCloseTo(Math.sin(2*i),12);
  }
});
test('Newton refinements reduce sampled peak error for every family', () => {
  for(const method of Object.keys(methods)) {
    const [seed,one,two]=[0,1,2].map(n=>sweep(method,n));
    expect(seed.peak).toBeGreaterThan(one.peak);
    expect(one.peak).toBeGreaterThan(two.peak);
    expect(two.peak).toBeLessThan(.000016);
    expect(two.rms).toBeLessThan(two.peak);
    for(let e=-126;e<=127;e++) {
      const x=2**e;
      expect(Math.abs(estimate(x,method,2)/methods[method].ref(x)-1)).toBeLessThan(.000017);
    }
  }
  expect(sweep('classic',1).peak).toBeCloseTo(.001752253589,10);
  expect(sweep('lomont',1).peak).toBeCloseTo(.001751217236,10);
});
test('guard inputs outside the float32 experiment', () => {
  for(const x of [0,-0,-1,Infinity,NaN,2**-127,2**128]) expect(()=>estimate(x)).toThrow();
  expect(()=>estimate(1,'bad')).toThrow();
  expect(()=>estimate(1,'classic',Infinity)).toThrow();
});
test('C99 and JS produce the same 24,582 float32 outputs', () => {
  const dir=mkdtempSync(join(tmpdir(),'gt-test-'));
  try {
    const exe=join(dir,'rsqrt');
    const cc=Bun.spawnSync(['cc','-std=c99','-O2','-Wall','-Wextra','-Werror','-pedantic','-ffp-contract=off','tests/rsqrt.c','-lm','-o',exe]);
    if(cc.exitCode) throw new Error(cc.stderr.toString());
    const result=Bun.spawnSync([exe]);
    expect(result.exitCode).toBe(0);
    const native = new Float32Array(Uint8Array.from(result.stdout).buffer);
    const js=[];
    for(const method of ['classic','lomont']) for(let steps=0;steps<=2;steps++) {
      for(let i=0;i<=4096;i++) js.push(estimate(1+3*i/4096,method,steps));
    }
    expect(native.length).toBe(24582);
    expect(native).toEqual(new Float32Array(js));
    const edges=Bun.spawnSync([exe,'--edges']);
    expect(edges.exitCode).toBe(0);
    const expected=[];
    for(const method of ['classic','lomont']) for(let steps=0;steps<=2;steps++) {
      for(let e=-126;e<=127;e++) {
        for(const x of [2**e,2**e*(2-2**-23)]) {
          const y=estimate(x,method,steps);
          expect(Number.isFinite(y) && y>0).toBe(true);
          expected.push(y);
        }
      }
    }
    expect(new Float32Array(Uint8Array.from(edges.stdout).buffer)).toEqual(new Float32Array(expected));
  } finally {
    rmSync(dir,{recursive:true,force:true});
  }
});
