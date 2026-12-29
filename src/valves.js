// Lab 26 timing experiments. One decision per 10 ms tick. The controller
// sees only sampled slip. A tick is an integer, offsets within it are seconds.
(() => {
  'use strict';
  const {turnRun,turnModel,corner:{releaseValve}}=GameTricks;
  const periodS=turnModel.controllerS;
  const modes=['sampled','filtered','linear','filteredLinear','delayed'];
  // Unrounded input at zero-based index 677 of the seed 26003 sweep.
  const case677=Object.freeze({speed:113.37499336339533,pedal:84.43500290159136,
    left:1.1649272550828758,right:1.1989415934542196,transfer:true,pair:false});
  // Frozen and live outliers from the seed 26003 load sweep.
  const loadCases=Object.freeze({
    c125:Object.freeze({speed:101.38783098198473,pedal:52.97208542469889,
      left:1.0250817862339319,right:.31990580542478714,transfer:true,pair:false}),
    c264:Object.freeze({speed:90.8861533459276,pedal:48.004927416332066,
      left:.3795591415837407,right:.5398194461362437,transfer:false,pair:false}),
    c293:Object.freeze({speed:107.82338098622859,pedal:86.84289942029864,
      left:.10840806858614088,right:.5000381162622944,transfer:true,pair:false}),
    c881:Object.freeze({speed:103.04195263423026,pedal:79.81528940144926,
      left:.8501751908101142,right:.9191579753765837,transfer:true,pair:false})
  });

  // Estimate the fraction of the preceding interval at which the signal
  // crossed the active threshold. Use that phase in the upcoming interval.
  // This is causal and introduces a one-period lag relative to the crossing.
  function crossingPhase(previous,current,threshold) {
    if(![previous,current,threshold].every(v=>Number.isFinite(v) && v>=0 && v<=1) ||
        previous===current || threshold<Math.min(previous,current) || threshold>Math.max(previous,current))
      throw new RangeError('Expected a bracketed slip threshold');
    return (threshold-previous)/(current-previous);
  }

  function validate(trace,pair) {
    const bad=()=>{throw new RangeError('Invalid valve trace');};
    if(trace?.periodS!==periodS || !Number.isInteger(trace.ticks) || trace.ticks<0 ||
       trace.ticks>turnModel.cutoffS/periodS || !Array.isArray(trace.changes)) bad();
    let prior=-1,mask=0;
    for(const row of trace.changes) {
      if(!row || !Number.isInteger(row.tick) || row.tick<=prior || row.tick>=trace.ticks ||
         !Number.isInteger(row.mask) || row.mask<0 || row.mask>15 || row.mask===mask ||
         (pair && ![0,3,12,15].includes(row.mask))) bad();
      if(row.delayS!==undefined) {
        if(!Array.isArray(row.delayS) || row.delayS.length!==4) bad();
        for(let j=0;j<4;j++) {
          const d=row.delayS[j];
          if(!Number.isFinite(d) || d<0 || d>periodS || (d && !((mask^row.mask)&(1<<j))) ||
             (pair && d!==row.delayS[j^1])) bad();
        }
      }
      prior=row.tick;
      mask=row.mask;
    }
  }

  function valveRun(p,dt=.001,mode='sampled',replay,analytic=false,dense=false) {
    if(!modes.includes(mode)) throw new RangeError('Unknown timing mode');
    if(replay!==undefined) validate(replay,p.pair);
    const filtered=mode==='filtered' || mode==='filteredLinear';
    const linear=mode==='linear' || mode==='filteredLinear';
    const trace={periodS,ticks:0,changes:[]};
    const signal=[0,0,0,0],previous=[0,0,0,0];
    let mask=0,index=0;
    function command(wheels,slip,speed,pair) {
      const tick=trace.ticks++,old=mask;
      const event=replay?.changes[index];
      if(event?.tick===tick) { mask=event.mask; index++; }
      for(let j=0;j<4;j++) {
        previous[j]=signal[j];
        const value=slip(wheels[j]);
        signal[j]=filtered ? .5*(signal[j]+value) : value;
      }
      for(let j=0;j<4;j++) {
        const w=wheels[j],bit=1<<j;
        const now=pair?Math.max(signal[j],signal[j^1]):signal[j];
        const was=pair?Math.max(previous[j],previous[j^1]):previous[j];
        const release=replay ? !!(mask&bit) : releaseValve(w.release,now,.15,speed);
        w.delayS=0;
        if(w.release===release) continue;
        if(replay) w.delayS=event.delayS?.[j]??0;
        else if(speed>=1.5) {
          const threshold=w.release ? .15-.03 : .15+.03;
          const bracketed=w.release?was>=threshold:was<=threshold;
          if(linear && bracketed) w.delayS=periodS*crossingPhase(was,now,threshold);
          if(mode==='delayed') w.delayS=periodS;
        }
        if(release) w.cycles++;
        w.release=release;
        mask=release?mask|bit:mask&~bit;
      }
      if(mask!==old) {
        const change={tick,mask};
        if(wheels.some(w=>w.delayS)) change.delayS=wheels.map(w=>w.delayS);
        trace.changes.push(change);
      }
    }
    const run=turnRun(p,true,dt,command,analytic,dense);
    // A frozen schedule is open loop. Beyond the log hold the last valve
    // state explicitly and expose any difference in the run length.
    return {...run,trace,extraTicks:replay?trace.ticks-replay.ticks:0};
  }

  Object.assign(GameTricks,{valveRun,crossingPhase,case677,loadCases});
})();
