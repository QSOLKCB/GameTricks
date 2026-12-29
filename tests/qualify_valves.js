// Run separately from bun test. Report all 1,000 cases, including cutoffs.
import {vehicleInputs,seed,count} from './vehicle_inputs.js';
import '../src/vehicle.js';
import '../src/control.js';
import '../src/turn.js';
import '../src/valves.js';

const {valveRun,turnRun,turnModel}=GameTricks;
const steps=[.001,.0005,.00025],deg=180/Math.PI;

export function passesValves(base,trial) {
  return trial.periodS===base.periodS && !trial.changed.length &&
    base.maxDriftDeg.every((v,i)=>trial.maxDriftDeg[i]<v) &&
    base.stops.every((v,i)=>trial.stops[i]===v && trial.p95M[i]<=base.p95M[i]);
}

function diagnose(p,mode) {
  const runs=steps.map(dt=>valveRun(p,dt,mode));
  const frozen=steps.map(dt=>valveRun(p,dt,mode,runs[0].trace));
  const headings=rs=>rs.map(r=>r.stats.headingRad*deg);
  for(const r of runs) {
    const replay=valveRun(p,r.stats.dt,mode,JSON.parse(JSON.stringify(r.trace)));
    if(JSON.stringify(replay)!==JSON.stringify(r)) throw new Error('Valve replay mismatch');
  }
  return {liveDeg:headings(runs),frozenDeg:headings(frozen),extraTicks:frozen.map(r=>r.extraTicks),
    trace:runs[0].trace};
}

function qualify() {
  const modes=['sampled','filtered','delayed','linear','filteredLinear'];
  const rows=modes.map(mode=>({mode,periodS:turnModel.controllerS,maxDriftDeg:[0,0],worst:[],
    distances:[[],[],[]],changed:[]}));
  let diagnostic;
  for(const {p,i,abs} of vehicleInputs()) {
    if(i===677) {
      const sampled=diagnose(p,'sampled'),filtered=diagnose(p,'filtered');
      const [a,b]=steps.slice(0,2).map(dt=>valveRun(p,dt,'filtered'));
      const split=a.trace.changes.find((e,j)=>e.tick!==b.trace.changes[j]?.tick || e.mask!==b.trace.changes[j]?.mask);
      const tick=Math.min(split.tick,b.trace.changes[a.trace.changes.indexOf(split)].tick);
      const signal=run=>run.samples.slice(0,tick+1).reduce((x,s)=>.5*(x+s.wheels[0].slip),0);
      diagnostic={i,p,sampled,filtered,firstFilteredSplit:{tick,frontLeft:[signal(a),signal(b)]}};
    }
    const control=steps.map(dt=>turnRun(p,abs,dt).stats);
    for(const row of rows) {
      const results=abs && row.mode!=='sampled'?steps.map(dt=>valveRun(p,dt,row.mode).stats):control;
      if(results.some((r,k)=>r.stopped!==control[k].stopped)) row.changed.push(i);
      results.forEach((s,k)=>{
        if(!Number.isFinite(s.headingRad+s.distanceM)) throw new Error('Invalid integration');
        if(s.stopped) row.distances[k].push(s.distanceM);
        if(!k) return;
        const drift=Math.abs(s.headingRad-results[k-1].headingRad)*deg;
        if(drift>row.maxDriftDeg[k-1]) {
          row.maxDriftDeg[k-1]=drift;
          row.worst[k-1]=i;
        }
      });
      if(i===677) row.case677Deg=results.map(s=>s.headingRad*deg);
    }
  }
  for(const row of rows) {
    row.stops=row.distances.map(v=>v.length);
    row.p95M=row.distances.map(v=>v.sort((a,b)=>a-b)[Math.ceil(.95*v.length)-1]);
    delete row.distances;
    if(row!==rows[0]) row.pass=passesValves(rows[0],row);
  }
  return {seed,count,steps,rows,diagnostic};
}

if(import.meta.main) console.log(JSON.stringify(qualify(),null,2));
