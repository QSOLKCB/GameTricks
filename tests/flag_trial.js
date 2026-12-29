// Separate Flag Run fixture. The pinned game's slalom driver is consulted
// only while recording the unit-grip tape, never during the substitutions.
globalThis.prepareFlag=async (scenario,raceGrip,flagGrip,keepTrace)=>{
  const {slalom}=await import('/flag-driver.js');
  const [,route,percent]=scenario.split('-').map(Number);
  const lateral=percent/100,limit=120*180;
  const start=multiplier=>{
    const g=Ruin.flagRun.start(route,0);
    g.trial.probe={lateral:multiplier,clearance:Infinity};
    return g;
  };
  globalThis.sceneGrip=Ruin.grip;
  const recording=start(1),inputs=[];
  let recordedTicks=0;
  while(!recording.done && recordedTicks<limit) {
    if(recordedTicks%6===0) inputs.push(slalom(recording));
    Ruin.step(recording,inputs.at(-1));
    recording.events.length=0;
    recordedTicks++;
  }
  if(!recording.done) throw new Error('Incomplete control tape');
  const json=JSON.stringify({recordedTicks,inputs});
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(json));
  const tapeSHA256=Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
  const tape=JSON.parse(json).inputs.map(Object.freeze);
  const step=(g,tick)=>{
    Ruin.step(g,tape[Math.floor((tick-1)/6)]??tape.at(-1));
    g.events.length=0;
  };

  const original=start(lateral),ported=start(lateral),trace=[],fractions=[];
  const errors={scale:0,capacity:0,utilisation:0,wheelKN:0,axleKN:0,unitScale:0};
  const stateErrors={s:0,x:0,v:0,vx:0,slip:0,capacity:0,utilisation:0,splitS:0,finishS:0};
  let tick=0,calls=0,faultKN=0,faultScale=0;
  const diff=(row,key,a,b)=>{row[key]=Math.max(row[key],Math.abs(a-b));};
  globalThis.captureCorner=(i,load)=>{fractions[i]=load;};
  const check=(ax,ay,mu,support,rear=1,probe)=>{
    if(rear!==1 || probe.lateral!==lateral) throw new Error('Unexpected Flag Run demand');
    fractions.length=0;
    const expected=Ruin.grip(ax,ay,mu,support,rear,probe);
    const adapted=flagGrip(ax,ay,mu,support,lateral);
    const unit=raceGrip(ax,ay,mu,support);
    if(fractions.length!==4 || !unit.loadsKN.every((v,i)=>v===adapted.loadsKN[i]))
      throw new Error('Lateral multiplier altered load transfer');
    const loads=fractions.map(v=>v*1.28*9.81*support);
    diff(errors,'scale',expected,adapted.scale);
    diff(errors,'capacity',probe.capacity,adapted.capacity);
    diff(errors,'utilisation',probe.utilisation,adapted.utilisation);
    if(lateral===1) diff(errors,'unitScale',unit.scale,adapted.scale);
    // Deliberate fault. Dividing the transfer input as well as the demand
    // can leave both axle totals unchanged even when individual loads move.
    const wrong=raceGrip(ax,ay/lateral,mu,support);
    faultScale=Math.max(faultScale,Math.abs(expected-wrong.scale));
    for(let j=0;j<4;j++) {
      diff(errors,'wheelKN',loads[j],adapted.loadsKN[j]);
      faultKN=Math.max(faultKN,Math.abs(loads[j]-wrong.loadsKN[j]));
    }
    for(const j of [0,2]) diff(errors,'axleKN',loads[j]+loads[j+1],adapted.loadsKN[j]+adapted.loadsKN[j+1]);
    if(keepTrace) trace.push([tick,ax,ay,mu,support,lateral,...loads,...adapted.loadsKN,
      expected,adapted.scale,probe.capacity,adapted.capacity,probe.utilisation,adapted.utilisation]);
    calls++;
    return expected;
  };
  const grip=(ax,ay,mu,support,rear=1,probe)=>{
    if(rear!==1) throw new Error('Unexpected rear modifier');
    const result=flagGrip(ax,ay,mu,support,probe.lateral);
    probe.capacity=result.capacity;
    probe.utilisation=result.utilisation;
    return result.scale;
  };
  const gateTicks=[],hitTicks=[];
  while(!original.done && tick<limit) {
    tick++;
    globalThis.sceneGrip=check;
    step(original,tick);
    globalThis.sceneGrip=grip;
    step(ported,tick);
    const a=original.trial,b=ported.trial;
    if(original.done!==ported.done || original.missed!==ported.missed || original.cleared!==ported.cleared ||
       a.cursor!==b.cursor || a.hits!==b.hits) throw new Error('Flag outcome changed at '+tick);
    if(a.cursor>gateTicks.length) {
      gateTicks.push(tick);
      diff(stateErrors,'splitS',a.splits.at(-1),b.splits.at(-1));
    }
    if(a.hits>hitTicks.length) {
      for(let i=0;i<a.obstacles.length;i++) {
        if(a.obstacles[i].hit!==b.obstacles[i].hit) throw new Error('Different obstacle');
        if(a.obstacles[i].hit===original.clock) hitTicks.push([tick,i]);
      }
    }
    for(const k of ['s','x','v','vx','slip']) diff(stateErrors,k,original.cars[0][k],ported.cars[0][k]);
    if(calls) for(const k of ['capacity','utilisation']) diff(stateErrors,k,a.probe[k],b.probe[k]);
  }
  delete globalThis.captureCorner;
  const f=original.trial;
  diff(stateErrors,'finishS',original.clock,ported.clock);
  if(!original.done || calls!==tick-360 || gateTicks.length!==f.flags.length || hitTicks.length!==f.hits ||
     !(Math.max(...Object.values(errors),stateErrors.slip,stateErrors.capacity,stateErrors.utilisation)<1e-12 &&
       Math.max(...Object.values(stateErrors))<1e-8) ||
     JSON.stringify(f.record)!==JSON.stringify(ported.trial.record) ||
     (lateral!==1 && !(faultKN>.001 && faultScale>1e-6)))
    throw new Error('Flag replay mismatch '+JSON.stringify({scenario,tick,calls,errors,stateErrors,faultKN,faultScale}));
  if(lateral===1 && JSON.stringify(recording.trial.record)!==JSON.stringify(f.record))
    throw new Error('Unit replay did not reproduce the original');
  const report={scenario,course:f.course.name,lateral,recordedTicks,commands:tape.length,tapeSHA256,
    ticks:tick,heldTicks:Math.max(0,tick-recordedTicks),calls,errors,stateErrors,faultKN,faultScale,
    gateTicks,hitTicks,missed:f.flags.flatMap((g,i)=>g.missed?[i+1]:[]),
    cleared:original.cleared,rawS:original.clock,adjustedS:Ruin.flagRun.total(f.record)};
  return {report,trace,grip,prepare(warm,count){
    const game=start(lateral),lead=912-2*warm;
    if(lead<0 || 912+2*count>tick) throw new Error('Invalid timing window');
    for(let t=1;t<=lead;t++) step(game,t);
    return {game,step(g,i){step(g,lead+2*i+1);step(g,lead+2*i+2);}};
  }};
};
