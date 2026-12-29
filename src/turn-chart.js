// Lab 26 presentation. The path uses equal scales on both axes. The car
// symbol shows body orientation at the sampled position, enlarged for clarity.
(() => {
  'use strict';
  const {turnRun,turnModel,stepDrift,charts,label,disk}=GameTricks;
  const {racer,field,line,chartX,chartY,plot,left,right,top,bottom}=charts;
  const lime='#c0fa72',cyan='#63e3f5',amber='#ffb44e',text='#e7f2f6',muted='#a7bad1';
  const degrees=r=>r*180/Math.PI;
  const signed=(v,n=1)=>Math.abs(v)<.5*10**(-n)?(0).toFixed(n):(v>0?'+':'')+v.toFixed(n);
  const end=s=>s.stopped?'Stop '+s.durationS.toFixed(2)+' s':'20 s · '+s.finalSpeed.toFixed(2)+' m/s';

  function map(c,runs,time) {
    const [abs,pedal]=runs;
    const points=runs.flatMap(r=>r.samples);
    const min=Math.min(0,...points.map(s=>s.x));
    const span=Math.max(10,Math.max(...points.map(s=>s.x))-min);
    const width=Math.max(span,...runs.map(r=>r.stats.peakOffsetM*5));
    const scale=700/width;
    const x=s=>88+(s.x-min)*scale,y=s=>222+s.y*scale;
    const cell=10**Math.floor(Math.log10(width/8));
    const step=cell*[1,2,5,10].find(n=>n*cell>=width/8);
    c.save();
    c.beginPath(); c.rect(0,60,858,340); c.clip();
    c.fillStyle='#263949'; c.fillRect(0,60,858,340);
    for(let j=-1;j<=1;j+=2) {
      c.fillStyle='#101e2b55'; c.fillRect(0,222+j*96-3,858,6);
      c.setLineDash([32,18]); line(c,[0,222+126*j,858,222+126*j],'#d0dce442',3);
    }
    c.setLineDash([]);
    for(let i=0;i<=width/step+1;i++) {
      const X=x({x:i*step});
      line(c,[X,60,X,400],'#91c4db32');
      if(X<825) label(c,i*step+' m',X,389,muted,18,'center');
    }
    line(c,[0,222,858,222],'#e3f5ff63',2);
    label(c,'LEFT',17,86,muted,17);
    label(c,'RIGHT',17,338,muted,17);
    function track(run,col,dashed) {
      const paths=run.samples;
      const i=time>=run.stats.durationS?paths.length-1:Math.floor(time*100);
      const s=paths[i],last=paths.at(-1);
      const coords=paths.flatMap(t=>[x(t),y(t)]);
      c.setLineDash(dashed?[10,7]:[]);
      line(c,coords,col+'66',4);
      if(i) line(c,coords.slice(0,2*i+2),col,5);
      c.setLineDash([]);
      disk(c,x(last),y(last),7,col);
      disk(c,x(last),y(last),4,'#172737');
      racer(c,x(s),y(s),dashed?.24:.32,Math.PI/2+s.headingRad,col,s.speed>0 && s.wheels.some(w=>w.pressure>0));
      return s;
    }
    if(pedal) track(pedal,amber,true);
    const s=track(abs,lime,false);
    c.restore();
    return s;
  }

  function heading(c,runs,duration,time,s) {
    const peak=Math.max(10,10*Math.ceil(degrees(Math.max(...runs.map(r=>r.stats.peakHeadingRad)))/10));
    const height=t=>.5+.5*degrees(t.headingRad)/peak;
    label(c,'Heading (°)',left,451,text,23);
    label(c,'Clockwise +',right,451,muted,20,'right');
    for(let i=0;i<=4;i++) {
      const x=chartX(i/4);
      line(c,[x,top,x,bottom],'#384b60');
      label(c,+(i*duration/4).toFixed(2)+' s',x,668,muted,19,'center');
    }
    for(const j of [-1,0,1]) {
      const y=chartY((j+1)/2);
      line(c,[left,y,right,y],j?'#384b60':'#657585');
      label(c,j*peak,65,y+6,muted,18,'right');
    }
    for(const [i,r] of runs.entries()) {
      const path=r.stats.durationS<duration?[...r.samples,{...r.samples.at(-1),t:duration}]:r.samples;
      plot(c,path,t=>t.t/duration,height,i?amber:lime,!!i);
    }
    const x=chartX(time/duration);
    line(c,[x,top,x,bottom],text);
    disk(c,x,chartY(height(s)),6,lime);
  }

  let key,coarse,fine,pressureSplit,sourceTrace;
  function turnChart(p,compare) {
    const fixture=p.case677?GameTricks.case677:GameTricks.loadCases[p.loadCase];
    if(fixture) p={...p,...fixture};
    if(!p.transfer && p.midLoad) p={...p,midLoad:false};
    const frozen=p.impulse==='frozen' || p.impulse==='area';
    const analytic=p.impulse==='area' || p.impulse==='feedback';
    const trial=frozen || analytic || fixture || p.midLoad || (p.valves && p.valves!=='sampled');
    const id=[p.speed,p.pedal,p.left,p.right,p.transfer,p.pair,p.valves,p.case677,p.impulse,p.loadCase,p.midLoad].join('/');
    if(key!==id) {
      sourceTrace=frozen?GameTricks.valveRun({...p,midLoad:false},.001,p.valves).trace:undefined;
      const pair=dt=>[trial?GameTricks.valveRun(p,dt,p.valves,sourceTrace,analytic):turnRun(p,true,dt),
        turnRun(p,false,dt,undefined,analytic)];
      coarse=pair(.001);
      fine=pair(.0005);
      pressureSplit=GameTricks.firstPressureSplit(coarse[0].samples,fine[0].samples);
      key=id;
    }
    const [abs,pedal]=p.fine?fine:coarse;
    const runs=compare?[abs,pedal]:[abs],a=abs.stats,b=pedal.stats;
    const duration=Math.max(a.durationS,b.durationS),time=duration*(p.frame/100);
    const c=field(),s=map(c,runs,time);
    label(c,'ABS',42,39,lime,24);
    if(compare) label(c,'Pedal only',128,39,amber,23);
    label(c,'Plan view · equal scale',822,39,muted,20,'right');
    label(c,'ABS    '+s.t.toFixed(2)+' s',888,41,lime,24);
    const data=[
      ['Speed',(3.6*s.speed).toFixed(1)+' km/h'],
      ['Heading',signed(degrees(s.headingRad))+'°'],
      ['Right offset',signed(s.y,2)+' m'],
      ['Yaw rate',signed(degrees(s.yawRateRadS))+'°/s']
    ];
    data.forEach(([name,value],i)=>{
      const y=90+i*84;
      label(c,name,889,y,muted,20);
      label(c,value,889,y+37,i===2?cyan:text,32);
    });
    heading(c,runs,duration,time,s);
    const differences=[0,1].map(i=>stepDrift(coarse[i].stats,fine[i].stats));
    return {paint:ctx=>ctx.drawImage(c.canvas,0,0),
      stats:{frame:p.frame,timeS:time,current:s,assisted:a,unassisted:b,model:turnModel,pressureSplit,
        ...(fixture?{fixture}:{}),
        ...(fixture && !p.case677?{caseIndex:Number(p.loadCase.slice(1))}:{}),
        ...(trial?{valves:p.valves,trace:abs.trace}:{}),
        ...(frozen || analytic?{analytic,sourceTrace,extraTicks:abs.extraTicks}:{}),
        halfMinusFull:{assisted:differences[0],unassisted:differences[1]}},
      metrics:[a.stopped?'ABS stop':'ABS at 20 s',a.distanceM.toFixed(1)+' m',
        b.stopped?'Pedal stop':'Pedal at 20 s',b.distanceM.toFixed(1)+' m'],
      note:'ABS · '+end(a)+' / Pedal · '+end(b)+' · Peak ABS offset '+a.peakOffsetM.toFixed(2)+' m'};
  }

  function turnScores({assisted:a,unassisted:b,halfMinusFull:d,current:s,pressureSplit:gap,fixture,valves,
    sourceTrace,extraTicks,analytic,caseIndex=677}) {
    const get=id=>document.getElementById(id);
    get('drive-live').textContent='ABS · '+s.t.toFixed(2)+' s · '+(s.speed*3.6).toFixed(1)+
      ' km/h · '+signed(degrees(s.headingRad))+'° · '+signed(s.y,2)+' m';
    get('drive-title').textContent='Final position · '+a.dt*1000+' ms';
    const rows=get('drive-scores');
    rows.replaceChildren();
    for(const [name,s] of [['ABS',a],['Pedal',b],['Δ ABS',d.assisted],['Δ Pedal',d.unassisted]]) {
      const row=rows.insertRow(),delta=name.startsWith('Δ');
      const format=v=>delta?signed(v,3):v.toFixed(2);
      for(const value of [name,format(s.distanceM),format(s.lateralM),format(degrees(s.headingRad)),format(s.peakMomentNm/1000)])
        row.insertCell().textContent=value;
    }
    const preset=fixture?'Case '+caseIndex+' · '+fixture.speed.toFixed(3)+' km/h · '+fixture.pedal.toFixed(3)+
      '% pedal · μ '+fixture.left.toFixed(5)+' left / '+fixture.right.toFixed(5)+
      ' right · independent, load transfer '+(fixture.transfer?'on. ':'off. '):'';
    const timing=valves==='linear' || valves==='filteredLinear'?
      'The crossing phase is applied one tick later. ':'';
    const schedule=sourceTrace?'Frozen 1 ms log · '+sourceTrace.changes.length+' command changes · '+
      signed(extraTicks,0)+' ticks versus log. ':analytic?'Live feedback. ':'';
    const axle=j=>((s.wheels[j].loadN+s.wheels[j+1].loadN)/1000).toFixed(3);
    const loads=a.maxLoadErrorN!==undefined || caseIndex!==677?
      (fixture && !fixture.transfer?'Static':a.maxLoadErrorN!==undefined?'Midpoint':'Lagged')+
      ' · Front '+axle(0)+' kN · Rear '+axle(2)+' kN. ':'';
    get('drive-note').textContent=preset+loads+timing+schedule+'Δ = 0.5 ms minus 1 ms. Last column shows peak net moment. '+
      (!d.assisted.sameOutcome || !d.unassisted.sameOutcome?'Step size changed which run stopped before 20 s. '
        :'Grip stays with each wheel through a spin. ')+
      'The car symbols are enlarged.';
    const detail=get('drive-gap');
    detail.hidden=!gap;
    if(gap) detail.textContent='First ABS pressure difference · '+['FL','FR','RL','RR'][gap.wheel]+
      ' after '+gap.commandS.toFixed(2)+' s · raw slip '+gap.slip.map(v=>(100*v).toFixed(3)+'%').join(' vs ')+
      ' (1 ms vs 0.5 ms).';
  }

  Object.assign(GameTricks,{turnChart,turnScores});
})();
