// Both charts use the same plan view and a scrubbed, deterministic timeline.
(() => {
  'use strict';
  const {surface,gradient,poly,label,glow,disk,loadRun,brakeRun}=GameTricks;
  const lime='#c0fa72', amber='#ffb44e',cyan='#63e3f5',coral='#ff8267',text='#dae8ee',muted='#a1b3c6';
  function line(c,points,col,width=2) { poly(c,null,points,col,width); }

  // A timeline may land a few ulps below an exact 100 Hz boundary.
  // Rest can also occur between ticks, so prefer the actual terminal sample.
  function sampleIndex(run,seconds) {
    if(seconds>=run.stats.durationS) return run.samples.length-1;
    const tick=seconds*100;
    return Math.floor(tick+4*Number.EPSILON*tick);
  }

  function racer(c,x,y,scale,angle,accent,light) {
    c.save(); c.translate(x,y); c.rotate(angle); c.scale(scale,scale);
    const ink='#080e1c',glass='#18334b';
    glow(c,0,0,170,accent+'29');
    for(const side of [-1,1]) {
      c.save(); c.scale(side,1);
      for(const y of [-91,52]) {
        c.fillStyle=ink; c.fillRect(41,y,32,53);
        c.fillStyle='#435062'; c.fillRect(65,y+3,3,47);
      }
      poly(c,ink,[-1,-137,38,-133,60,-118,66,-70,55,-15,66,72,66,117,54,138,-1,138]);
      poly(c,accent,[-1,-133,37,-129,56,-115,62,-72,51,-15,62,73,62,115,52,131,-1,131]);
      poly(c,'#ffffff75',[34,-124,54,-112,61,-75,50,-30,47,-91]);
      poly(c,ink,[19,-123,46,-117,51,-104,34,-111]);
      line(c,[29,-119,44,-114,47,-108],'#fff9dd',4);
      poly(c,'#00000056',[22,-101,35,-92,29,-73,17,-82]);
      poly(c,ink,[4,-133,13,-132,13,-67,4,-69]);
      poly(c,ink,[45,-27,76,-32,75,-20,46,-12]);
      poly(c,glass,[38,-26,49,-3,51,55,42,37]);
      poly(c,'#ffffff52',[48,8,49,50,44,34]);
      poly(c,ink,[36,65,57,76,54,107,42,108]);
      for(let j=0;j<4;j++) line(c,[43,79+j*7,55,82+j*7],'#71808b',2);
      poly(c,ink,[4,89,13,89,13,132,4,132]);
      line(c,[28,127,51,123],light?'#ff452f':'#9b2531',7);
      if(light) glow(c,42,124,23,'#ff392cbb');
      c.restore();
    }
    poly(c,ink,[-43,-51,-19,-63,19,-63,43,-51,35,-11,-35,-11]);
    poly(c,glass,[-38,-49,-19,-58,19,-58,38,-49,31,-18,-31,-18]);
    poly(c,'#528096',[-38,-49,-19,-58,17,-58,-17,-18,-31,-18]);
    poly(c,ink,[-31,42,31,42,38,88,-38,88]);
    for(let i=0;i<5;i++) line(c,[-29,50+7*i,29,50+7*i],'#405367',3);
    disk(c,0,15,22,ink); label(c,'GT',0,23,'#ffffff',23,'center');
    c.fillStyle=ink; c.fillRect(-69,107,138,11);
    c.fillStyle=accent; c.fillRect(-64,109,128,3);
    c.restore();
  }

  const left=80,right=1120,top=480,bottom=635;
  const chartX=t=>left+(right-left)*t;
  const chartY=y=>bottom-(bottom-top)*y;
  function plot(c,samples,x,y,colour,dashed=false) {
    const points=[];
    for(const s of samples) points.push(chartX(x(s)),chartY(y(s)));
    if(dashed) c.setLineDash([10,7]);
    line(c,points,colour,3);
    c.setLineDash([]);
  }
  function grid(c,seconds,scale) {
    for(let i=0;i<=4;i++) {
      const x=chartX(i/4);
      line(c,[x,top,x,bottom],'#394759');
      label(c,+(i*seconds/4).toFixed(2)+' s',x,667,muted,19,'center');
    }
    for(let i=0;i<=2;i++) {
      const y=chartY(i/2);
      line(c,[left,y,right,y],'#394759');
      label(c,+(i*scale/2).toFixed(1),62,y+6,muted,18,'right');
    }
  }
  function field() {
    const c=surface();
    c.fillStyle=gradient(c,0,700,[[0,'#152e41'],[.58,'#162333'],[.6,'#101a28'],[1,'#0d1624']]);
    c.fillRect(0,0,1200,700);
    return c;
  }

  let loadKey,lastLoad;
  function loads(p,compare=false) {
    const key=[p.brake,p.turn,p.damping,p.bump,p.mu].join('/');
    if(key!==loadKey) { lastLoad=loadRun(p); loadKey=key; }
    const {samples,staticLoad}=lastLoad;
    const s=samples[p.frame*12],c=field();
    const maxLoad=Math.max(7,...samples.flatMap(a=>a.loads));
    for(let x=0;x<=1200;x+=40) line(c,[x,0,x,410],'#8199ab15',1);
    for(let y=10;y<410;y+=40) line(c,[0,y,1200,y],'#8199ab15',1);
    racer(c,600,210,1.22,0,amber,s.brake>.1);
    const wheels=['FRONT LEFT','FRONT RIGHT','REAR LEFT','REAR RIGHT'];
    for(let i=0;i<4;i++) {
      const x=i%2?774:76,y=i<2?92:267;
      const load=s.loads[i], tyre=s.tyres[i], tint=tyre.scale<1?coral:cyan;
      const edge=i%2?x-18:x+368;
      line(c,[edge,y+26,600+(i%2?1:-1)*92,y+26],'#849daf',2);
      disk(c,edge,y+26,5,tint);
      label(c,wheels[i],x,y,muted,22);
      label(c,load.toFixed(2)+' kN',x+350,y,text,28,'right');
      c.fillStyle='#374960'; c.fillRect(x,y+16,350,22);
      c.fillStyle=tint; c.fillRect(x,y+16,350*load/maxLoad,22);
      if(compare) {
        const marker=x+350*staticLoad/maxLoad;
        line(c,[marker,y+9,marker,y+45],amber,4);
      }
      label(c,'Grip '+tyre.limit.toFixed(2)+' kN',x,y+72,muted,21);
      label(c,tyre.request?(100*tyre.scale).toFixed(0)+'% met':'Idle',x+350,y+72,tint,21,'right');
    }
    label(c,'Brake '+s.brake.toFixed(2)+' g',76,393,text,23);
    label(c,s.t.toFixed(2)+' s',600,393,muted,22,'center');
    label(c,'Turn '+s.turn.toFixed(2)+' g',1124,393,text,23,'right');
    const scale=Math.max(4,Math.ceil(Math.max(...samples.map(v=>v.requested))));
    grid(c,4,scale);
    label(c,'Demand (kN)',80,454,cyan,22);
    label(c,'Delivered',300,454,lime,22);
    if(compare) label(c,'Fixed loads',505,454,amber,22);
    const trace=(field,col,dash)=>plot(c,samples,a=>a.t/4,a=>a[field]/scale,col,dash);
    trace('requested',cyan);
    trace('delivered',lime);
    if(compare) trace('baseline',amber,true);
    const x=chartX(s.t/4);
    line(c,[x,top,x,bottom],text);
    disk(c,x,chartY(s.delivered/scale),6,lime);
    const stats={frame:p.frame,timeS:s.t,loadKN:s.loads,limitKN:s.tyres.map(t=>t.limit),
      deliveredKN:s.delivered,requestedKN:s.requested,fixedKN:s.baseline,staticKN:staticLoad,
      limited:s.tyres.filter(t=>t.scale<1).length};
    return {paint:ctx=>ctx.drawImage(c.canvas,0,0),stats,
      metrics:['Requested',s.requested.toFixed(2)+' kN','Delivered',s.delivered.toFixed(2)+' kN'],
      note:s.t.toFixed(2)+' s · '+stats.limited+' tyres limited · Fixed loads '+s.baseline.toFixed(2)+' kN'};
  }

  let brakeKey,assisted,manual;
  function abs(p,compare=false) {
    const key=[p.speed,p.mu,p.pedal,p.target].join('/');
    if(key!==brakeKey) {
      assisted=brakeRun(p,true); manual=brakeRun(p,false);
      brakeKey=key;
    }
    const a=assisted.stats,b=manual.stats,c=field();
    const seconds=Math.max(a.durationS,b.durationS),time=seconds*p.frame/100;
    const range=Math.ceil(Math.max(a.distanceM,b.distanceM)/10)*10;
    const read=run=>run.samples[sampleIndex(run,time)];
    const instant=read(assisted);
    c.fillStyle='#354451'; c.fillRect(0,76,1200,234);
    for(let i=0;i<2;i++) {
      const y=i?310:62;
      c.fillStyle='#f1e2bc'; c.fillRect(0,y,1200,14);
      for(let x=0;x<1200;x+=60) { c.fillStyle='#ff6557'; c.fillRect(x,y,30,14); }
    }
    c.setLineDash([24,16]); line(c,[0,193,1200,193],'#d3e2db85',4); c.setLineDash([]);
    for(let i=0;i<=4;i++) {
      const x=chartX(i/4);
      line(c,[x,76,x,310],'#c6dee52a');
      label(c,(range*i/4)+' m',x,354,muted,20,'center');
    }
    function lane(run,y,col,name) {
      const s=read(run),end=chartX(run.stats.distanceM/range), x=chartX(s.x/range);
      for(const dy of [-23,23]) line(c,[left,y+dy,x,y+dy],'#152331',8);
      line(c,[left,y,x,y],col,4);
      if(run.stats.stopped) line(c,[end,y-49,end,y+49],col,3);
      racer(c,x,y+5,.43,Math.PI/2,col,s.pressure>0);
      label(c,name+'  '+(s.speed*3.6).toFixed(0)+' km/h',94,y-35,col,21);
      label(c,(run.stats.stopped?'Stop ':'At 20 s ')+run.stats.distanceM.toFixed(1)+' m',1102,y-35,col,21,'right');
    }
    lane(assisted,136,lime,'ABS');
    if(compare) lane(manual,254,amber,'Pedal');
    else {
      label(c,'Wheel speed  '+(instant.rim*3.6).toFixed(1)+' km/h',90,264,cyan,24);
      label(c,'Slip  '+(instant.slip*100).toFixed(0)+'%',608,264,coral,24,'center');
      label(c,'Pressure  '+(instant.pressure*100).toFixed(0)+'%',1100,264,lime,24,'right');
    }
    label(c,'BRAKE TEST',600,42,text,25,'center');
    label(c,'Time '+time.toFixed(2)+' s',80,396,text,22);
    label(c,'Target slip '+Math.round(p.target*100)+'%',1120,396,coral,22,'right');
    grid(c,seconds,100);
    label(c,'Slip %',80,454,cyan,22);
    label(c,'Pressure %',270,454,lime,22);
    if(compare) label(c,'Unassisted slip %',518,454,amber,22);
    const target=chartY(p.target);
    line(c,[left,target,right,target],coral,1.5);
    const domain=s=>s.t/seconds;
    if(compare) plot(c,manual.samples,domain,s=>s.slip,amber,true);
    plot(c,assisted.samples,domain,s=>s.pressure,lime);
    plot(c,assisted.samples,domain,s=>s.slip,cyan);
    const cursor=chartX(time/seconds);
    line(c,[cursor,top,cursor,bottom],text);
    if(time<=a.durationS) disk(c,cursor,chartY(instant.slip),6,cyan);
    const stats={frame:p.frame,timeS:time,assisted:a,unassisted:b,
      speedKmh:instant.speed*3.6,slip:instant.slip,pressure:instant.pressure};
    const distance=run=>run.distanceM.toFixed(1)+' m';
    return {paint:ctx=>ctx.drawImage(c.canvas,0,0),stats,
      metrics:[a.stopped?'ABS stop':'ABS at 20 s',distance(a),b.stopped?'Pedal stop':'Pedal at 20 s',distance(b)],
      note:'Wheel lock · ABS '+a.lockTimeS.toFixed(2)+' s / Pedal '+b.lockTimeS.toFixed(2)+' s'};
  }
  GameTricks.charts={racer,field,grid,plot,chartX,chartY,line,left,right,top,bottom,sampleIndex};
  Object.assign(GameTricks.scenes,{loads,abs});
})();
