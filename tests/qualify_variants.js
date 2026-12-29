// Additional roadmap trials. Run separately from the timed browser comparisons.
import '../src/kernels.js';
import '../src/cascades.js';
import '../src/shadow-path.js';
import '../src/studio.js';
import '../src/screen.js';
import '../src/panel.js';
import '../src/vehicle.js';
import '../src/control.js';
import '../src/turn.js';

const {shadowPair,scoreShadows,lightWell,gather,bakePanel,updateValves,turnRun,random}=GameTricks;

// Change only the sampling weights. Even the hard split uses the wide maps.
function overlap() {
  const rows=[0,.15,.3,.45,.6].map(width=>({width,shimmer:0,f1:0,peak:0,frame:0}));
  for(let frame=0;frame<64;frame++) {
    const pair=shadowPair({path:'turn',frame,size:128,travel:.85,count:3,blend:true});
    for(const r of rows) {
      const s=scoreShadows({...pair,overlap:r.width});
      r.shimmer+=s.shimmer/64;
      r.f1+=s.edges.f1/64;
      if(s.crossDelta>r.peak) { r.peak=s.crossDelta; r.frame=frame; }
    }
  }
  return rows;
}

function probes() {
  const results=[];
  for(const wall of [false,true]) {
    const scene=lightWell(384,224,wall);
    for(const n of [24,48]) {
      const capture=bakePanel(n,n/2);
      const r=gather(scene,{reach:4.5,crop:0,panel:'orange',probe:'local'},16,capture);
      const s=r.panel.stats,k=2.5/(384*224);
      results.push({wall,columns:n,bytes:capture.map.byteLength,rays:r.rays,hits:r.hits,
        lookups:s.lookups,wallLeaks:s.wallLeaks,zeroLoss:s.expected*k,
        lost:s.missing*k,excess:s.excess*k});
    }
  }
  return results;
}

// Each run starts with new wheels. The filter keeps half the previous
// signal at each 10 ms tick. The pressure ramp and thresholds stay fixed.
function filtered(wheels,slip,speed,pair) {
  for(const w of wheels) w.signal=.5*((w.signal??0)+slip(w));
  updateValves(wheels,w=>w.signal,speed,pair);
}

function controllers() {
  const rng=random(26003),steps=[.001,.0005,.00025];
  const report=[undefined,filtered].map(controller=>({controller:controller?'filtered':'original',
    peaks:[0,0],worst:[],distances:[[],[],[]],cutoffs:[0,0,0],cases:[]}));
  const changed=[];
  function check(p,abs,id,extra=false) {
    const runs=report.map((row,j)=>{
      const trial=steps.map(dt=>turnRun(p,abs,dt,j?filtered:undefined).stats);
      if(!extra) trial.forEach((s,k)=>{
        if(s.stopped) row.distances[k].push(s.distanceM);
        else row.cutoffs[k]++;
        if(!k) return;
        const drift=Math.abs(s.headingRad-trial[k-1].headingRad)*180/Math.PI;
        if(drift>row.peaks[k-1]) {
          row.peaks[k-1]=drift;
          row.worst[k-1]=id;
        }
      });
      if(id===469 || extra) row.cases.push({id,headings:trial.map(s=>s.headingRad*180/Math.PI)});
      return trial;
    });
    if(runs[0].some((s,i)=>s.stopped!==runs[1][i].stopped)) changed.push(id);
  }
  for(let i=0;i<1000;i++) {
    const p={speed:30+100*rng(),pedal:100*rng(),left:.1+1.1*rng(),right:.1+1.1*rng(),
      transfer:!!(i&1),pair:!!(i&2)};
    check(p,!!(i&4),i);
  }
  check({speed:100,pedal:55,left:1.03,right:.32,transfer:true,pair:false},true,'slider 125',true);
  for(const row of report) {
    row.p95=row.distances.map(v=>v.sort((a,b)=>a-b)[Math.ceil(.95*v.length)-1]);
    delete row.distances;
  }
  return {steps,seed:26003,count:1000,report,changed};
}

console.log(JSON.stringify({overlap:overlap(),probes:probes(),controllers:controllers()},null,2));
