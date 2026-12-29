// Compare quadrature on the same controller outputs. The full sweep is optional
// and runs outside bun test. Each invocation emits one controller's results.
import {vehicleInputs,seed,count} from './vehicle_inputs.js';
import {passesValves} from './qualify_valves.js';
import previous from '../docs/qualification-valves.json';

const {valveRun,turnRun,turnModel}=GameTricks;
const steps=[.001,.0005,.00025],deg=180/Math.PI;

// A different terminal rest tick can truncate a command log. Detect a lost
// event separately from a different number of held ticks.
export function sameCommands(a,b,includeOffsets=true) {
  return a.periodS===b.periodS && a.changes.length===b.changes.length && a.changes.every((e,i)=>{
    const f=b.changes[i];
    return e.tick===f.tick && e.mask===f.mask && (!includeOffsets ||
      [0,1,2,3].every(j=>(e.delayS?.[j]??0)===(f.delayS?.[j]??0)));
  });
}

export function summary() {
  return {periodS:turnModel.controllerS,maxDriftDeg:[0,0],worst:[],distances:[[],[],[]],
    changed:[],differentCommands:[0,0,0],differentMasks:[0,0,0],differentLengths:[0,0,0]};
}

export function add(row,runs,i,control,logs) {
  if(runs.some((r,k)=>r.stats.stopped!==control[k].stats.stopped)) row.changed.push(i);
  runs.forEach(({stats:s,trace},k)=>{
    if(!Number.isFinite(s.headingRad+s.distanceM)) throw new Error('Invalid integration');
    if(s.stopped) row.distances[k].push(s.distanceM);
    if(logs) {
      if(!sameCommands(trace,logs[k])) {
        row.differentCommands[k]++;
        if(!sameCommands(trace,logs[k],false)) row.differentMasks[k]++;
      }
      if(trace.ticks!==logs[k].ticks) row.differentLengths[k]++;
    }
    if(k) {
      const drift=Math.abs(s.headingRad-runs[k-1].stats.headingRad)*deg;
      if(drift>row.maxDriftDeg[k-1]) {
        row.maxDriftDeg[k-1]=drift;
        row.worst[k-1]=i;
      }
    }
  });
  if(i===677) row.case677Deg=runs.map(r=>r.stats.headingRad*deg);
}

export function finish(row) {
  row.stops=row.distances.map(v=>v.length);
  row.p95M=row.distances.map(v=>v.sort((a,b)=>a-b)[Math.ceil(.95*v.length)-1]);
  delete row.distances;
}

export function passesImpulse(control,trial) {
  return passesValves(control,trial) &&
    [control,trial].every(row=>row.differentCommands.every(n=>n===0));
}

function qualify(mode) {
  const old=previous.rows.find(r=>r.mode===mode);
  if(!old) throw new Error('Expected one of '+previous.rows.map(r=>r.mode).join(', '));
  const fixed={midpoint:summary(),analytic:summary()};
  const perStep={midpoint:summary(),analytic:summary()};
  const live=summary();
  for(const {p,i,abs} of vehicleInputs()) {
    if(!abs) {
      const base=steps.map(dt=>turnRun(p,false,dt));
      const exact=steps.map(dt=>turnRun(p,false,dt,undefined,true));
      for(const pair of [fixed,perStep]) {
        add(pair.midpoint,base,i,base);
        add(pair.analytic,exact,i,base);
      }
      add(live,exact,i,base);
      continue;
    }
    const base=steps.map(dt=>valveRun(p,dt,mode));
    const logs=base.map(r=>r.trace);
    if(i===677 && previous.diagnostic[mode]?.trace) {
      const stored=previous.diagnostic[mode].trace;
      if(!sameCommands(stored,logs[0]) || stored.ticks!==logs[0].ticks)
        throw new Error('Case 677 schedule differs from the archived log');
      logs[0]=stored;
    }
    const locked=steps.map(()=>logs[0]);
    const frozen=steps.map((dt,k)=>k?valveRun(p,dt,mode,locked[k]):base[0]);
    const area=steps.map((dt,k)=>valveRun(p,dt,mode,locked[k],true));
    const matched=steps.map((dt,k)=>k?valveRun(p,dt,mode,logs[k],true):area[0]);
    const feedback=steps.map(dt=>valveRun(p,dt,mode,undefined,true));
    add(fixed.midpoint,frozen,i,frozen,locked);
    add(fixed.analytic,area,i,frozen,locked);
    add(perStep.midpoint,base,i,base,logs);
    add(perStep.analytic,matched,i,base,logs);
    add(live,feedback,i,base,logs);
  }
  finish(live);
  for(const pair of [fixed,perStep]) {
    finish(pair.midpoint);
    finish(pair.analytic);
    pair.pass=passesImpulse(pair.midpoint,pair.analytic);
  }
  for(const key of ['stops','maxDriftDeg','p95M','worst']) {
    if(old[key].some((v,i)=>Math.abs(v-perStep.midpoint[key][i])>1e-9))
      throw new Error('Baseline mismatch for '+key);
  }
  const livePass=passesImpulse(perStep.midpoint,live);
  return {mode,seed,count,steps,fixed,perStep,live,livePass,pass:fixed.pass && perStep.pass && livePass};
}

if(import.meta.main) console.log(JSON.stringify(qualify(Bun.argv[2]??'sampled'),null,2));
