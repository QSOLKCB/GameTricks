// Run with Bun. Keep the two dt values on exactly the same 100 Hz controller.
import '../src/kernels.js';
import '../src/vehicle.js';
import '../src/control.js';
import '../src/turn.js';

const {splitRun,turnRun,stepDrift,random,turnModel,firstPressureSplit}=GameTricks;
const base={speed:100,pedal:100,left:.28,right:.92,pair:false,transfer:true};
const inputs={
  independent:base,mirror:{...base,left:.92,right:.28},paired:{...base,pair:true},
  pedal:base,equal:{...base,left:.9,right:.9},slick:{...base,speed:130,left:.2,right:.2},
  coast:{...base,pedal:0},extreme:{...base,left:.1,right:1.2,speed:130}
};
const cases={};
for(const [name,p] of Object.entries(inputs)) {
  const abs=name!=='pedal';
  const turning=[.001,.0005,.00025].map(dt=>turnRun(p,abs,dt).stats);
  cases[name]={p,abs,straight:splitRun(p,abs).stats,turning,delta:stepDrift(...turning)};
}

const seed=26003,count=1000,rng=random(seed),trials=[];
const slider=Bun.argv.includes('--slider');
for(let i=0;i<count;i++) {
  const p={speed:30+100*rng(),pedal:100*rng(),left:.1+1.1*rng(),right:.1+1.1*rng(),
    transfer:!!(i&1),pair:!!(i&2)};
  const abs=!!(i&4);
  if(slider) {
    p.speed=Math.round(p.speed/5)*5;
    p.pedal=Math.round(p.pedal/5)*5;
    p.left=+p.left.toFixed(2);
    p.right=+p.right.toFixed(2);
  }
  const coarse=turnRun(p,abs).stats,fine=turnRun(p,abs,.0005).stats;
  trials.push({i,p,abs,coarse,fine,delta:stepDrift(coarse,fine)});
}
const distribution={};
for(const key of ['distanceM','lateralM','headingRad','peakMomentNm','finalSpeed']) {
  const value=r=>Math.abs(r.delta[key]);
  const sorted=trials.slice().sort((a,b)=>value(a)-value(b));
  distribution[key]={median:(value(sorted[499])+value(sorted[500]))/2,
    p95:value(sorted[949]),maximum:value(sorted.at(-1)),worst:sorted.at(-1).i};
}
const worst=trials.filter(t=>Object.values(distribution).some(row=>row.worst===t.i));
const outcomes=trials.filter(t=>!t.delta.sameOutcome);
const overTenDegrees=trials.filter(t=>Math.abs(t.delta.headingRad)>Math.PI/18).length;
// Locate the first differing valve response on the most sensitive heading.
// Compare only common 10 ms samples. The final rest sample may be off-grid.
const trial=trials[distribution.headingRad.worst];
const [a,b]=[.001,.0005].map(dt=>turnRun(trial.p,trial.abs,dt).samples);
const pressureSplit=firstPressureSplit(a,b);
const refinement=[.001,.0005,.00025,.000125,.0000625].map(dt=>{
  const angle=abs=>turnRun(trial.p,abs,dt).stats.headingRad;
  return {dt,absRad:angle(true),pedalRad:angle(false)};
});
console.log(JSON.stringify({model:turnModel,cases,seed,count,slider,distribution,overTenDegrees,
  worst,outcomes,pressureSplit,refinement},null,2));
