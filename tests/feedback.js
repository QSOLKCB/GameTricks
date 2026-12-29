// Offline, simulation only. Each side's actual grip call supplies its own
// telemetry and result. Neither the driver nor the port sees the oracle.
export function compareDemand(errors,game,port) {
  function diff(key,a,b,index) {
    const error=Math.abs(a-b);
    if(!Number.isFinite(a) || !Number.isFinite(b) || !(error<1e-12))
      throw new Error(JSON.stringify({key,index,a,b,error}));
    errors[key]=Math.max(errors[key]??0,error);
  }
  for(let j=0;j<4;j++) diff('wheelKN',game.loadsKN[j],port.loadsKN[j],j);
  for(const j of [0,2]) diff('axleKN',game.loadsKN[j]+game.loadsKN[j+1],port.loadsKN[j]+port.loadsKN[j+1],j/2);
  for(const k of ['scale','capacity','utilisation']) diff(k,game[k],port[k]);
}

const fixed=new Map();
const limit=180*120,delay=360;
const state=g=>{
  const {s,x,v,vx,slip}=g.cars[0],f=g.trial;
  return {s,x,v,vx,slip,clock:g.clock,cursor:f.cursor,hits:f.hits,missed:g.missed,cleared:g.cleared,
    split:f.splits.at(-1),done:g.done,events:g.events};
};

export async function qualify({route,model,percent,disturb=false}) {
  const {slalom}=await import('/flag-driver.js');
  const {flagGrip,raceGrip}=await import('/gametricks.mjs');
  const lateral=percent/100,key=model+'-'+route;
  const start=()=>{
    const g=Ruin.flagRun.start(route,model);
    g.trial.probe={lateral,clearance:Infinity};
    return g;
  };
  const errors={};
  let fault;

  function pair(mode,tapes,expected) {
    const cars=[start(),start()],inputs=[[],[]],commands=[],snapshots=[];
    const gateTicks=[],hitTicks=[],missed=[],fractions=[];
    let tick=0,calls=0,requests=[];
    function check(ok,reason) {
      if(!ok) throw new Error(JSON.stringify({model,route,percent,mode,tick,reason,commands,
        states:cars.map(state),requests,expected:expected?.[tick-1]}));
    }
    globalThis.captureCorner=(i,load)=>{fractions[i]=load;};
    function native(ax,ay,mu,support,rear=1,probe) {
      fractions.length=0;
      const scale=Ruin.grip(ax,ay,mu,support,rear,probe);
      check(fractions.length===4,'missing corner');
      requests.push({args:[ax,ay,mu,support,rear,probe.lateral],scale,
        loadsKN:fractions.map(v=>v*1.28*9.81*support),capacity:probe.capacity,utilisation:probe.utilisation});
      return scale;
    }
    function port(ax,ay,mu,support,rear=1,probe) {
      const result=flagGrip(ax,ay,mu,support,probe.lateral);
      probe.capacity=result.capacity;
      probe.utilisation=result.utilisation;
      requests.push({args:[ax,ay,mu,support,rear,probe.lateral],...result});
      return result.scale;
    }
    check(cars.every(g=>g.clock===-3),'countdown');
    while(!cars[0].done && tick<limit) {
      tick++;
      if((tick-1)%6===0) {
        for(const [j,g] of cars.entries()) {
          const tape=tapes?.[j];
          const command=tape ? tape.inputs[(tick-1)/6]??tape.inputs.at(-1) : slalom(g);
          // Supplemental feedback penalty fixture. Force a wide entry to
          // gate 1, then return control to the unmodified slalom driver.
          if(!tape && disturb && tick>delay && tick<=960) command.steer=-.35;
          inputs[j].push(command);
          commands[j]=command;
        }
        check(commands.every(c=>typeof c.gas==='boolean' && Number.isFinite(c.steer)) &&
          JSON.stringify(commands[0])===JSON.stringify(commands[1]),'driver');
      }
      requests=[];
      for(const [j,g] of cars.entries()) {
        globalThis.sceneGrip=j?port:native;
        Ruin.step(g,commands[j]);
        check(requests.length===(tick>delay?j+1:0),'physics cadence');
      }
      if(tick>delay) {
        calls++;
        const [a,b]=requests,[ax,ay,mu,support,rear,factor]=a.args;
        check(rear===1 && factor===lateral && a.args.every((v,i)=>Number.isFinite(v) && v===b.args[i]),'demand');
        try { compareDemand(errors,a,b); } catch(e) { check(false,e.message); }
        // Inject the wrong transfer into an otherwise correct port result.
        // The production comparator must reject the individual wheel loads.
        if(!fault && lateral!==1) {
          const wrong=raceGrip(ax,ay/lateral,mu,support);
          try { compareDemand({},a,{...b,loadsKN:wrong.loadsKN}); }
          catch(e) {
            const witness=JSON.parse(e.message);
            check(witness.key==='wheelKN' && witness.error>=1e-12,'unexpected fault');
            fault={mode,tick,args:a.args,...witness};
          }
        }
      }
      const [g,h]=cars,f=g.trial,other=h.trial;
      // Inspect the event queue before the host would consume it.
      const snapshot=JSON.stringify(state(g));
      check(snapshot===JSON.stringify(state(h)),'state or events');
      for(const car of cars) {
        const {s,x,v,vx,slip}=car.cars[0];
        check([s,x,v,vx,slip,car.clock].every(Number.isFinite),'nonfinite state');
      }
      if(expected) check(snapshot===expected[tick-1],'replay');
      else snapshots.push(snapshot);
      if(f.hits>hitTicks.length) {
        for(const [i,o] of f.obstacles.entries()) {
          check(o.hit===other.obstacles[i].hit && o.side===other.obstacles[i].side,'obstacle');
          if(o.hit===g.clock) hitTicks.push([tick,i]);
        }
        check(g.events.some(e=>e.type==='impact') && hitTicks.length===f.hits,'impact event');
      }
      if(f.cursor>gateTicks.length) {
        const i=gateTicks.length,miss=!!f.flags[i].missed;
        check(f.cursor===i+1 && !!other.flags[i].missed===miss && Number.isFinite(f.splits[i]) &&
          g.events.some(e=>e.type===(miss?'escape':'supply')),'gate result');
        gateTicks.push(tick);
        if(miss) missed.push(i+1);
      }
      for(const car of cars) car.events.length=0;
    }
    const g=cars[0],f=g.trial;
    check(missed.length===g.missed && g.cleared+g.missed===gateTicks.length,'penalties');
    check(!expected || tick===expected.length,'replay length');
    check(JSON.stringify(f.record)===JSON.stringify(cars[1].trial.record),'finish records');
    const penaltyS=2*g.missed,adjustedS=g.done?Ruin.flagRun.total(f.record):null;
    if(g.done) check(gateTicks.length===f.flags.length && adjustedS===g.clock+penaltyS &&
      Ruin.flagRun.decode(JSON.stringify(f.record),route,model),'finish');
    const report={status:g.done?'finished':'timeout',ticks:tick,calls,gateTicks,hitTicks,missed,
      cleared:g.cleared,penaltyS,rawS:g.clock,adjustedS};
    return {inputs,report,snapshots,record:f.record};
  }

  try {
    const live=pair('feedback');
    const json=live.inputs.map(inputs=>JSON.stringify({recordedTicks:live.report.ticks,inputs}));
    const replay=pair('replay',json.map(s=>JSON.parse(s)),live.snapshots);
    if(JSON.stringify([live.report,live.record])!==JSON.stringify([replay.report,replay.record]))
      throw new Error('Feedback replay changed '+key+'-'+percent);
    if(percent===100 && !disturb) fixed.set(key,json[0]);
    const unit=fixed.get(key);
    if(!unit) throw new Error('Run unit grip first');
    const control=pair('fixed',[JSON.parse(unit),JSON.parse(unit)],percent===100 && !disturb?live.snapshots:null);
    const tape=JSON.parse(unit);
    let different=0,first=null;
    live.inputs[0].forEach((c,i)=>{
      const old=tape.inputs[i]??tape.inputs.at(-1);
      if(c.gas!==old.gas || c.steer!==old.steer) {
        different++;
        first??=6*i+1;
      }
    });
    return {model,car:Ruin.garage[model].name,route,course:start().trial.course.name,percent,
      first,different,feedback:live.report,fixed:control.report,errors,fault,
      tapes:{game:json[0],port:json[1],unit}};
  } finally {
    delete globalThis.captureCorner;
    globalThis.sceneGrip=Ruin.grip;
  }
}
