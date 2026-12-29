// Diagnostic for independent, sampled valves only. Use the actual recorded
// masks, including unchanged ticks. Compare integration samples before and
// after replay rather than using pressure differences as command proxies.
import {mkdirSync,writeFileSync} from 'node:fs';
import {vehicleInputs,seed} from './vehicle_inputs.js';

const names=['FL','FR','RL','RR'];
const steps=[.001,.0005,.00025];
const models=['lagged','midpoint'];
const ensure=(ok,where)=>{if(!ok) throw new Error(where);};

function expand(log) {
  const masks=[];
  let mask=0,index=0;
  for(let tick=0;tick<log.ticks;tick++) {
    const e=log.changes[index];
    if(e?.tick===tick) {
      ensure(!e.delayS,'Expected sampled commands');
      mask=e.mask;
      index++;
    }
    masks.push(mask);
  }
  ensure(index===log.changes.length && log.periodS===.01,'Invalid log');
  return masks;
}

export function firstMask(a,b) {
  const common=Math.min(a.ticks,b.ticks),left=expand(a),right=expand(b);
  for(let tick=0;tick<common;tick++) {
    if(left[tick]!==right[tick]) return {tick,masks:[left[tick],right[tick]]};
  }
  const extra=(a.ticks>b.ticks?a:b).changes.find(e=>e.tick>=common);
  return {tick:null,reason:extra?'change beyond common horizon':a.ticks===b.ticks?'identical':'terminal hold',
    ...(extra?{extra}:{})};
}

export function swap(log,tick,j) {
  const values=expand(log);
  ensure(Number.isInteger(tick) && tick>=0 && tick<values.length &&
    Number.isInteger(j) && j>=0 && j<4,'Invalid swap');
  // If an edited final command outlives its source run, explicitly restore
  // the original held mask for all further ticks up to the cutoff.
  if(tick===values.length-1 && values.length<2000) values.push(values.at(-1));
  values[tick]^=1<<j;
  const changes=[];
  values.forEach((mask,t)=>{if(mask!==(values[t-1]??0)) changes.push({tick:t,mask});});
  return {periodS:.01,ticks:values.length,changes};
}

export function match(a,b,where,through) {
  const n=through??Math.max(a.samples.length,b.samples.length)-1;
  for(let i=0;i<=n;i++) {
    if(!a.samples[i] || !Bun.deepEquals(a.samples[i],b.samples[i]))
      throw new Error(where+' sample '+i+' '+JSON.stringify([a.samples[i],b.samples[i]]));
  }
  if(through===undefined) {
    ensure(Bun.deepEquals(a.stats,b.stats),where+' statistics');
    if(!Bun.deepEquals(a.trace,b.trace)) throw new Error(where+' mask '+JSON.stringify(firstMask(a.trace,b.trace)));
  }
}

function outcome({stats:s,trace,extraTicks}) {
  ensure(Number.isFinite(s.headingRad+s.distanceM+s.finalSpeed+s.durationS),'Nonfinite trajectory');
  return {headingDeg:s.headingRad*180/Math.PI,distanceM:s.distanceM,stopped:s.stopped,
    stopTick:s.stopped?trace.ticks:null,steps:Math.round(s.durationS/s.dt),speedMS:s.finalSpeed,extraTicks};
}

function solve(input,dt,log) {
  const run=GameTricks.valveRun(input,dt,'sampled',log,false,true);
  const stride=GameTricks.corner.controlTicks(dt),masks=expand(run.trace);
  ensure(run.samples.length===outcome(run).steps+1,'Missing integration samples');
  const expected=log && expand(log);
  for(const [tick,mask] of masks.entries()) {
    const {speed,wheels}=run.samples[tick*stride];
    const previous=masks[tick-1]??0;
    // Independent hysteresis oracle on pre-command samples. A replay
    // instead holds the supplied final mask after exhausting the tape.
    const want=log?(expected[tick]??expected.at(-1)??0):wheels.reduce((bits,{slip},j)=>{
      const release=speed>=1.5 && (previous&(1<<j)?slip>=.12:slip>.18);
      return release?bits|(1<<j):bits;
    },0);
    ensure(mask===want,'Mask at tick '+tick+': '+mask+' vs '+want);
  }
  return {...run,input,dt,stride,masks};
}

function context(run,tick,j) {
  const releasing=(run.masks[tick-1]??0)&(1<<j);
  const window=[];
  for(let t=tick-1;t<=tick+1;t++) {
    if(t<0 || t>=run.trace.ticks) continue;
    const s=run.samples[t*run.stride],w=s.wheels[j];
    const y=(j%2?1:-1)*GameTricks.turnModel.trackM/2;
    window.push([t,run.masks[t],s.speed,w.slip,w.pressure,w.rim,w.loadN,s.yawRateRadS,s.forwardMS-s.yawRateRadS*y]);
  }
  return {threshold:releasing ? .12 : .18,window};
}

function compare(a,b) {
  const first=firstMask(a.trace,b.trace),tick=first.tick;
  const row={from:a.id,to:b.id,...first};
  if(tick===null) return row;
  row.edits=[];
  for(let j=0;j<4;j++) {
    if(!((a.masks[tick]^b.masks[tick])&(1<<j))) continue;
    const label=a.id+' vs '+b.id+' '+tick+' '+names[j];
    const edited=swap(a.trace,tick,j);
    for(const [t,mask] of expand(edited).entries()) {
      const value=a.masks[t]??a.masks.at(-1);
      const expected=t===tick?(value&~(1<<j))|(b.masks[t]&(1<<j)):value;
      ensure(mask===expected,label+' collateral change');
    }
    const run=solve(a.input,a.dt,edited);
    const through=tick*a.stride;
    match(a,run,label,through);
    const undo=swap(edited,tick,j);
    if(undo.ticks>a.trace.ticks) {
      undo.ticks=a.trace.ticks;
      undo.changes=undo.changes.filter(e=>e.tick<undo.ticks);
    }
    ensure(Bun.deepEquals(undo,a.trace),label+' undo');
    match(a,solve(a.input,a.dt,undo),label+' restored');
    row.edits.push({wheel:names[j],before:[context(a,tick,j),context(b,tick,j)],
      prefixSamples:through+1,swapped:outcome(run)});
  }
  return row;
}

function diagnose({i,p},directory) {
  ensure(!p.pair && Bun.deepEquals(p,GameTricks.loadCases['c'+i]),'Seed fixture '+i);
  const runs=[],comparisons=[];
  let previous;
  for(const dt of steps) {
    const live=models.map(model=>solve({...p,midLoad:model==='midpoint'},dt));
    const fixed=live.map((r,k)=>{
      const id=models[k]+'-'+dt*1000,log=JSON.stringify(r.trace);
      if(directory) writeFileSync(directory+'/'+i+'-'+id+'.json',log,{flag:'wx'});
      const self=solve(r.input,dt,JSON.parse(log));
      match(r,self,i+' '+id+' self');
      const cross=solve(live[1-k].input,dt,JSON.parse(log));
      runs.push({id,ticks:r.trace.ticks,events:r.trace.changes.length,
        sha256:Bun.SHA256.hash(log,'hex'),live:outcome(r),otherLoadsSameLog:outcome(cross)});
      return {...self,id};
    });
    comparisons.push(compare(fixed[0],fixed[1]));
    if(previous) for(const k of [0,1]) comparisons.push(compare(previous[k],fixed[k]));
    previous=fixed;
  }
  return {i,p,runs,comparisons};
}

export function decisions(directory) {
  if(directory) mkdirSync(directory);
  const inputs=[...vehicleInputs()];
  const cases=[881,264,293].map(i=>diagnose(inputs[i],directory));
  return {seed,periodS:.01,window:['tick','mask','speedMS','slip','pressure','rimMS','loadN','yawRateRadS','contactMS'],cases};
}
