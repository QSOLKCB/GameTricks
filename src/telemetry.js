(() => {
  'use strict';
  const {charts,tractionRun,splitRun,clamp,label,disk,glow,gradient,poly}=GameTricks;
  const {racer,field,grid,plot,chartX,chartY,line,left,right,top,bottom}=charts;
  const lime='#c0fa72',cyan='#63e3f5',amber='#ffb44e',coral='#ff8267',text='#e7f2f6',muted='#a7bad1';
  function bar(c,x,y,width,value,col) {
    c.fillStyle='#364a63'; c.fillRect(x,y,width,13);
    c.fillStyle=col; c.fillRect(x,y,width*clamp(value),13);
  }

  function wheel(c,s) {
    c.save();
    c.translate(284,213);
    glow(c,0,0,254,'#147a9db5');
    for(const [r,col] of [[154,'#070b16'],[140,'#243044'],[134,'#101522'],[111,'#a8bbca'],[104,'#2c394b'],[94,'#111826']]) {
      disk(c,0,0,r,col);
    }
    c.save(); c.rotate(s.angle);
    for(let i=0;i<48;i++) {
      c.rotate(Math.PI/24);
      line(c,[0,-140,7,-153],i%12===0?lime:'#2d3a4d',6);
    }
    for(let i=0;i<10;i++) {
      c.rotate(Math.PI/5);
      poly(c,'#5b7794',[-10,-10,-27,-94,-11,-102,10,-21]);
      poly(c,'#c5d1dd',[-10,-10,-27,-94,-20,-99,0,-20]);
    }
    disk(c,0,0,39,'#172a40');
    for(let i=0;i<5;i++) { c.rotate(2*Math.PI/5); disk(c,0,26,5,'#a5b7cf'); }
    disk(c,0,0,16,amber);
    c.restore();
    c.lineWidth=12;
    const start=Math.PI*.75;
    for(const [v,col] of [[1,'#304e65'],[s.slip,s.slip>.3?coral:cyan]]) {
      c.beginPath(); c.arc(0,0,174,start,start+1.5*Math.PI*v);
      c.strokeStyle=col; c.stroke();
    }
    c.restore();
  }

  let launchKey,controlled,full;
  function traction(p,compare=false) {
    const key=[p.throttle,p.patch,p.dry,p.target].join('/');
    if(launchKey!==key) {
      controlled=tractionRun(p,true); full=tractionRun(p,false);
      launchKey=key;
    }
    const c=field(),s=controlled.samples[5*p.frame],a=controlled.stats,b=full.stats;
    wheel(c,s);
    const patch=s.t>=1 && s.t<3;
    label(c,patch?'TEST STRIP':'BASE SURFACE',534,63,patch?cyan:muted,24);
    label(c,'μ '+s.mu.toFixed(2),1118,63,cyan,26,'right');
    line(c,[534,82,1118,82],'#43586c');
    for(const [i,name,value,col] of [[0,'Road speed',s.speed,text],[1,'Tyre surface',s.rim,cyan]]) {
      const y=137+i*62;
      label(c,name,534,y,muted,25);
      label(c,(value*3.6).toFixed(1)+' km/h',1118,y,col,34,'right');
    }
    for(const [i,name,value,col] of [[0,'Drive torque',s.drive,lime],[1,'Wheel slip',s.slip,cyan]]) {
      const y=256+i*74;
      label(c,name,534,y,col,24);
      label(c,(100*value).toFixed(1)+'%',1118,y,col,24,'right');
      bar(c,534,y+14,584,value,col);
    }
    label(c,s.t.toFixed(2)+' s',284,406,text,24,'center');
    label(c,'Slip %',left,452,cyan,22);
    label(c,'Torque %',237,452,lime,22);
    if(compare) label(c,'Unassisted slip %',430,452,amber,22);
    label(c,'Strip from 1 to 3 s',right,452,muted,20,'right');
    c.fillStyle='#47b9e51b';
    c.fillRect(chartX(.25),top,chartX(.75)-chartX(.25),bottom-top);
    grid(c,4,100);
    const domain=a=>a.t/4;
    if(compare) plot(c,full.samples,domain,a=>a.slip,amber,true);
    plot(c,controlled.samples,domain,a=>a.drive,lime);
    plot(c,controlled.samples,domain,a=>a.slip,cyan);
    const x=chartX(s.t/4);
    line(c,[x,top,x,bottom],text);
    disk(c,x,chartY(s.slip),6,cyan);
    const stats={frame:p.frame,current:s,assisted:a,unassisted:b};
    return {paint:ctx=>ctx.drawImage(c.canvas,0,0),stats,
      metrics:['TCS at 4 s',a.speedKmh.toFixed(1)+' km/h','No TCS',b.speedKmh.toFixed(1)+' km/h'],
      note:'Above 30% slip · TCS '+a.spinTimeS.toFixed(2)+' s / Off '+b.spinTimeS.toFixed(2)+' s'};
  }

  function splitRoad(c,s,p) {
    c.save();
    c.beginPath(); c.rect(450,0,300,408); c.clip();
    for(const side of [-1,1]) {
      const mu=side<0?p.left:p.right,x=side<0?450:600;
      const tone=clamp(1-mu);
      c.fillStyle=gradient(c,0,408,[[0,'#465675'],[1,'#283546']]);
      c.fillRect(x,0,150,408);
      c.fillStyle='rgba(156,233,246,'+tone+')'; c.fillRect(x,0,150,408);
      c.fillStyle='#0a152326'; c.fillRect(600+side*77-13,0,26,408);
      for(let j=0;j<10;j++) {
        const y=j*52+(s.x*28)%52-52;
        c.fillStyle='#f3e8c3aa'; c.fillRect(600+side*138-3,y,6,26);
      }
    }
    c.restore();
    racer(c,600,204,1.17,0,cyan,p.pedal>0 && s.t>0);
  }
  let stopKey,active,pedal;
  function splitabs(p,compare=false) {
    if(p.turning) return GameTricks.turnChart(p,compare);
    const key=[p.speed,p.pedal,p.left,p.right,p.transfer,p.pair].join('/');
    if(stopKey!==key) {
      active=splitRun(p,true); pedal=splitRun(p,false);
      stopKey=key;
    }
    const a=active.stats,b=pedal.stats,c=field();
    const duration=Math.max(a.durationS,b.durationS);
    const t=duration*(p.frame/100);
    const s=t>=a.durationS?active.samples.at(-1):active.samples[Math.floor(t*100)];
    splitRoad(c,s,p);
    for(let j=0;j<4;j++) {
      const x=j%2?795:57,y=j<2?85:245,w=s.wheels[j];
      label(c,['FL','FR','RL','RR'][j],x,y,text,26);
      label(c,'μ '+(j%2?p.right:p.left).toFixed(2),x+72,y,muted,23);
      label(c,(w.loadN/1000).toFixed(2)+' kN',x+348,y,text,22,'right');
      for(const [k,name,value,col] of [[0,'Pressure',w.pressure,lime],[1,'Slip',w.slip,cyan]]) {
        const pos=y+38+k*39;
        label(c,name,x,pos,col,20);
        bar(c,x+114,pos-14,159,value,col);
        label(c,(100*value).toFixed(0)+'%',x+348,pos,col,21,'right');
      }
    }
    label(c,(s.speed*3.6).toFixed(1)+' km/h',57,388,text,22);
    label(c,t.toFixed(2)+' s',1139,388,text,22,'right');
    label(c,'Yaw moment (kN·m)',left,450,text,21);
    label(c,'ABS',364,450,lime,21);
    if(compare) label(c,'Pedal only',454,450,amber,21);
    label(c,(s.moment/1000).toFixed(2)+' kN·m',right,450,text,22,'right');
    const peak=Math.max(1,Math.ceil(Math.max(a.peakMomentNm,b.peakMomentNm)/1000));
    for(let i=0;i<=4;i++) {
      const x=chartX(i/4);
      line(c,[x,top,x,bottom],'#384b60');
      label(c,+(i*duration/4).toFixed(2)+' s',x,667,muted,19,'center');
    }
    for(const j of [-1,0,1]) {
      const y=chartY((j+1)/2);
      line(c,[left,y,right,y],j?'#384b60':'#657585');
      label(c,j*peak,60,y+6,muted,20,'right');
    }
    const moment=v=>.5+.5*v.moment/(peak*1000),domain=v=>v.t/duration;
    if(compare) plot(c,pedal.samples,domain,moment,amber,true);
    plot(c,active.samples,domain,moment,lime);
    const x=chartX(p.frame/100);
    line(c,[x,top,x,bottom],text);
    if(t<=a.durationS) disk(c,x,chartY(moment(s)),5,lime);
    const stats={frame:p.frame,timeS:t,current:s,assisted:a,unassisted:b};
    return {paint:ctx=>ctx.drawImage(c.canvas,0,0),stats,
      metrics:[a.stopped?'ABS stop':'ABS at 20 s',a.distanceM.toFixed(1)+' m',
        b.stopped?'Pedal stop':'Pedal at 20 s',b.distanceM.toFixed(1)+' m'],
      note:'Peak yaw moment · ABS '+(a.peakMomentNm/1000).toFixed(2)+' / Pedal '+(b.peakMomentNm/1000).toFixed(2)+' kN·m'+
        (a.stopped?'':' · ABS at cutoff '+a.finalSpeed.toFixed(2)+' m/s')+
        (b.stopped?'':' · Pedal at cutoff '+b.finalSpeed.toFixed(2)+' m/s')};
  }
  Object.assign(GameTricks.scenes,{traction,splitabs});
})();
