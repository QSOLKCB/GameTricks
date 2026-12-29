// Offline validation only. Run both solvers on a single recorded input tape.
// The destination owns its steering, transitions, scoring and end conditions.
globalThis.prepareTrial=async (scenario,raceGrip,keepTrace)=>{
  const {driftDriver}=await import('/drift-driver.js');
  const side=scenario==='left'?-1:scenario==='right'?1:0;
  const route=side?0:Number(scenario.at(-1));
  const create=()=>{
    const g=side?Ruin.create(0,0,1):Ruin.drift.start(route,0,1);
    g.clock=0;
    if(side) {
      for(const c of g.cars) c.v=31;
      g.cars[0].x=0;
    }
    return g;
  };
  const original=create(),ported=create(),drive=driftDriver(),inputs=[],trace=[];
  const corners=[],events=[],minKN=[Infinity,Infinity],maxKN=[0,0];
  const maxError={acrossM:0,alongM:0,speedMS:0,lateralMS:0,slip:0,angleDeg:0};
  let calls=0,offCalls=0,reduced=0,minRear=1,first=-1,offRoad=false;
  let tick=0,id,off,maxScaleError=0,maxAxleErrorKN=0,ignoredGripError=0;
  const portEvents=[];
  let portOff=false;
  // Read the reference's actual load fractions, independently of the port.
  globalThis.motionContext=(car,shoulder)=>{id=car;off=shoulder;};
  globalThis.captureCorner=(i,load)=>{corners[i]=load;};
  const check=(ax,ay,mu,support,rear=1,probe)=>{
    corners.length=0;
    const expected=Ruin.grip(ax,ay,mu,support,rear,probe);
    const {scale,loadsKN}=raceGrip(ax,ay,mu,support,rear,probe);
    if(corners.length!==4) throw new Error('Missing reference loads');
    maxScaleError=Math.max(maxScaleError,Math.abs(scale-expected));
    const axles=[];
    for(let j=0;j<2;j++) {
      const native=(corners[2*j]+corners[2*j+1])*support*9.81*1.28;
      const adapted=loadsKN[2*j]+loadsKN[2*j+1];
      maxAxleErrorKN=Math.max(maxAxleErrorKN,Math.abs(native-adapted));
      minKN[j]=Math.min(minKN[j],adapted);
      maxKN[j]=Math.max(maxKN[j],adapted);
      axles.push(native,adapted);
    }
    if(keepTrace) trace.push([tick,id,+off,mu,support,rear,...axles,expected,scale]);
    if(id===0 && off!==offRoad) {
      offRoad=off;
      events.push({tick,off});
    }
    if(off) offCalls++;
    if(rear<1) reduced++;
    minRear=Math.min(minRear,rear);
    if(off || rear<1) {
      const fault=raceGrip(ax,ay,off?mu/.57:mu,support,1);
      ignoredGripError=Math.max(ignoredGripError,Math.abs(fault.scale-expected));
    }
    if(first<0 && id===0 && (side?off:rear<=.25)) first=tick;
    calls++;
    return expected;
  };
  const substitute=(...args)=>{
    if(id===0 && off!==portOff) {
      portOff=off;
      portEvents.push({tick,off});
    }
    return raceGrip(...args).scale;
  };
  const outcome=g=>g.drift?{
    done:g.done,score:g.drift.score,grade:Ruin.drift.grade(g.drift),spins:g.drift.spins,
    clean:g.drift.clean,points:g.drift.history.map(h=>h.points)
  }:{done:g.done,missed:g.missed,cleared:g.cleared,place:Ruin.position(g),hp:g.cars[0].hp,
    shoulderEvents:g.events.filter(e=>e.type==='scrape').length};
  let input;
  for(;tick<(side?600:14400) && !original.done;tick++) {
    if(tick%6===0) {
      input=side?{gas:true,steer:tick<240?side:tick<450?-side:0}:drive(original);
      inputs.push(Object.freeze({...input}));
    }
    const controls=inputs.at(-1);
    globalThis.sceneGrip=check;
    Ruin.step(original,controls);
    globalThis.sceneGrip=substitute;
    Ruin.step(ported,controls);
    if(original.done!==ported.done) throw new Error('Finish tick changed');
    for(const a of original.cars) {
      const b=ported.cars[a.id];
      for(const [key,field] of [['acrossM','x'],['alongM','s'],['speedMS','v'],['lateralMS','vx'],['slip','slip']])
        maxError[key]=Math.max(maxError[key],Math.abs(a[field]-b[field]));
    }
    if(!side) maxError.angleDeg=Math.max(maxError.angleDeg,Math.abs(original.drift.angle-ported.drift.angle));
  }
  delete globalThis.captureCorner;
  delete globalThis.motionContext;
  if(first<0 || (side?!events.some(e=>!e.off):!original.done || minRear>.25) ||
     !(ignoredGripError>1e-3)) throw new Error("Missing grip loss "+JSON.stringify({scenario,first,events,minRear,ignoredGripError}));
  if(!(maxScaleError<1e-12 && maxAxleErrorKN<1e-12 && maxError.slip<1e-12 &&
       Math.max(...Object.values(maxError))<1e-8) || JSON.stringify(events)!==JSON.stringify(portEvents) ||
     JSON.stringify(outcome(original))!==JSON.stringify(outcome(ported)))
    throw new Error('Outcome mismatch '+JSON.stringify({scenario,maxScaleError,maxAxleErrorKN,maxError,
      original:outcome(original),ported:outcome(ported)}));
  // The first measured frame contains the first shoulder contact or full
  // handbrake application. Replay exactly the same commands during profiling.
  const at=(g,t)=>Ruin.step(g,inputs[Math.floor(t/6)]);
  const report={scenario,course:original.r.name,ticks:tick,commands:inputs.length,calls,first,events,
    offCalls,reduced,minRear,minKN,maxKN,maxScaleError,maxAxleErrorKN,maxError,ignoredGripError,
    outcome:outcome(original)};
  return {report,trace,prepare(warm,count){
    const lead=first-2*warm;
    if(lead<0 || lead+2*(warm+count)>tick) throw new Error('Trial too short');
    const game=create();
    for(let i=0;i<lead;i++) at(game,i);
    return {game,step(g,i){at(g,lead+2*i);at(g,lead+2*i+1);}};
  }};
};
