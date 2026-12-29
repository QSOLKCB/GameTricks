// Isolate load timing from pressure integration. Keep sampled 100 Hz
// decisions and the original pressure quadrature throughout.
import {vehicleInputs,seed,count} from './vehicle_inputs.js';
import {summary,add,finish,passesImpulse} from './qualify_impulses.js';
import pressure from '../docs/pressure-impulses.json';

const {valveRun,turnRun}=GameTricks;
const steps=[.001,.0005,.00025];

export function passesLoads(control,candidate) {
  return passesImpulse(control,candidate) && candidate.maxLoadErrorN<=1e-8 && candidate.maxPitchErrorN<=1e-8;
}

function pair() {
  return {lagged:summary(),midpoint:{...summary(),maxLoadErrorN:0,maxPitchErrorN:0}};
}

function compare(row,base,trial,i,logs) {
  for(const runs of [base,trial]) {
    if(runs.some(r=>r.stats.stopped!==runs[0].stats.stopped))
      throw new Error('Halving changed stop identity at '+i);
  }
  add(row.lagged,base,i,base,logs);
  add(row.midpoint,trial,i,base,logs);
  for(const {stats:s} of trial) {
    for(const key of ['maxLoadErrorN','maxPitchErrorN']) {
      if(!Number.isFinite(s[key])) throw new Error('Invalid load at '+i);
      row.midpoint[key]=Math.max(row.midpoint[key],s[key]);
    }
  }
}

function qualify() {
  const frozen=pair(),live=pair(),mixed=pair(),cases=[];
  for(const {p,i,abs} of vehicleInputs()) {
    const q={...p,midLoad:true};
    const base=steps.map(dt=>valveRun(p,dt));
    const trial=steps.map(dt=>valveRun(q,dt));
    compare(live,base,trial,i,base.map(r=>r.trace));
    // Also reproduce R003's alternating ABS and pedal-only population.
    if(abs) compare(mixed,base,trial,i,base.map(r=>r.trace));
    else compare(mixed,steps.map(dt=>turnRun(p,false,dt)),steps.map(dt=>turnRun(q,false,dt)),i);
    const trace=base[0].trace;
    const replay=input=>steps.map(dt=>valveRun(input,dt,'sampled',trace));
    const fixed=replay(p),candidate=replay(q);
    compare(frozen,fixed,candidate,i,steps.map(()=>trace));
    if(i===125 || i===293) {
      const details=runs=>runs.map(({stats:s,extraTicks})=>({
        headingDeg:s.headingRad*180/Math.PI,distanceM:s.distanceM,stopped:s.stopped,extraTicks
      }));
      cases.push({i,p,trace,lagged:details(fixed),midpoint:details(candidate),
        liveLagged:details(base),liveMidpoint:details(trial)});
    }
  }
  for(const row of [frozen,live,mixed]) {
    finish(row.lagged);
    finish(row.midpoint);
    row.pass=passesLoads(row.lagged,row.midpoint);
  }
  const old=pressure.find(r=>r.mode==='sampled').perStep.midpoint;
  for(const key of ['stops','maxDriftDeg','worst','p95M'])
    if(!Bun.deepEquals(mixed.lagged[key],old[key])) throw new Error('Changed baseline '+key);
  return {seed,count,steps,cases,frozen,live,mixed,pass:frozen.pass && live.pass && mixed.pass};
}

if(import.meta.main && Bun.argv[2]==='--decisions') {
  const {decisions}=await import('./valve_decisions.js');
  console.log(JSON.stringify(decisions(Bun.argv[3])).replace(/"(i|id|from)":/g,'\n"$1":'));
} else if(import.meta.main) console.log(JSON.stringify(qualify(),null,2));
