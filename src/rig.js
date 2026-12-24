(() => {
  'use strict';
  const { W, H, surface, gradient, poly, disk, label, glow, suspension, clamp } = GameTricks;

  function wheel(c, x, y, spin) {
    c.save();
    c.translate(x,y);
    c.rotate(spin);
    for (const [r,col] of [[62,'#070a11'],[57,'#181921'],[48,'#090d14'],[43,'#a3adbb'],[40,'#232d3e'],[32,'#495060']]) disk(c,0,0,r,col);
    for(let i=0;i<10;i++) {
      c.rotate(Math.PI/5);
      poly(c,'#c5ccd5',[-6,-6,-3,-41,3,-41,4,-5]);
      poly(c,'#66758c',[0,-6,0,-41,4,-41,6,-6]);
      disk(c,0,-53,1.6,'#5d6570');
    }
    disk(c,0,0,13,'#0b101c');
    disk(c,0,0,7,'#ffc548');
    c.restore();
  }

  function coupe(c) {
    const ink='#121a27', yellow='#ffb724';
    poly(c,ink,[199,338,218,242,326,228,458,136,667,131,839,224,985,251,1037,301,1049,357,248,357]);
    poly(c,gradient(c,156,346,[[0,'#fc9413'],[.48,'#ffdf4e'],[.53,'#ffb413'],[1,'#be4519']]),
      [196,289,223,235,339,216,449,141,519,127,671,131,817,213,960,237,1036,281,1041,352,207,347]);
    poly(c,ink,[350,216,464,145,533,138,663,141,802,219]);
    poly(c,'#476787',[383,209,469,152,521,148,501,211]);
    poly(c,'#304659',[531,211,547,146,659,150,774,214]);
    poly(c,'#77a6b6',[547,147,653,151,738,197,542,173]);
    poly(c,'#0d1826',[759,205,740,198,722,206,737,221,763,222]);
    poly(c,'#fff39e',[222,240,341,216,799,218,986,253,765,229,302,234]);
    poly(c,ink,[213,259,248,246,285,246,271,263,213,273]);
    poly(c,'#ff3521',[214,252,277,248,266,257,214,265]);
    poly(c,ink,[951,264,1025,273,1041,299,975,288]);
    poly(c,'#fffad9',[968,269,1021,276,1030,287,976,281]);
    glow(c,1011,281,53,'#fff19c80');
    poly(c,ink,[1033,314,982,319,957,343,1044,343]);
    poly(c,ink,[234,344,1048,344,1057,355,238,358]);
    poly(c,'#6a2825',[476,337,512,310,782,281,770,337]);
    poly(c,ink,[485,338,540,320,769,298,752,338]);
    poly(c,null,[489,224,480,257,497,328,709,328,751,241,749,221],'#713925',2);
    poly(c,ink,[512,241,551,241,546,247,509,247]);
    poly(c,ink,[217,233,212,208,167,200,172,190,292,194,282,203,241,206,243,230]);
    for(let i=0;i<3;i++) poly(c,ink,[674+i*23,323,708+i*23,284,722+i*23,284,688+i*23,323]);
    c.font='italic 900 66px sans-serif';
    c.fillStyle=ink;
    c.fillText('04',556,301);
    for(const x of [357,863]) {
      c.beginPath();
      c.arc(x,350,77,Math.PI,2*Math.PI);
      c.fillStyle='#111220';
      c.fill();
      c.lineWidth=7;
      c.strokeStyle=yellow;
      c.stroke();
    }
  }

  function rig(p, reference = false) {
    const run = suspension(p);
    const control = reference ? suspension({...p,damping:0}) : null;
    const { samples, dt, maxRise, peakLoad } = run;
    const chart = surface(), c = chart;
    c.fillStyle=gradient(c,0,H,[[0,'#10172b'],[.52,'#344360'],[.6,'#202837'],[1,'#0c101b']]);
    c.fillRect(0,0,W,H);
    for(let x=0;x<W;x+=50) poly(c,null,[x,0,x,418],'#ffffff0c');
    for(let y=0;y<419;y+=50) poly(c,null,[0,y,W,y],'#ffffff0c');
    glow(c,584,241,422,'#709bcc63');
    const ticks = [0,1,2,3,4];
    const pathX = t => 78 + t*261;
    const scale = Math.max(.1, maxRise, control?.maxRise || 0, p.bump/100);
    const pathY = v => 553 - 75*v/scale;
    for(const t of ticks) {
      const x = pathX(t);
      poly(c,null,[x,471,x,630],'#ffffff22');
      label(c,t+' s',x,651,'#afb4c1',17,'center');
    }
    poly(c,null,[78,553,1122,553],'#ffffff4a');
    const trace = (series, key, colour, lineWidth) => {
      const coords = series.flatMap(s=>[pathX(s.t),pathY(s[key])]);
      poly(c,null,coords,colour,lineWidth);
    };
    trace(samples,'road','#91bdff',2.6);
    if(control) {
      c.setLineDash([9,6]);
      trace(control.samples,'y','#ff936e',2.4);
      c.setLineDash([]);
      label(c,'— Undamped',425,458,'#ff936e',21);
    }
    trace(samples,'y','#d3fe70',4);
    label(c,'— Road',78,458,'#91bdff',21);
    label(c,'— Body',240,458,'#d3fe70',21);
    label(c,'±'+(scale*100).toFixed(1)+' cm',1122,458,'#afb4c1',18,'right');
    function paint(ctx, time) {
      const s = samples[Math.floor((time%4)/dt)];
      ctx.drawImage(chart.canvas,0,0);
      const body = s.y*435, road = s.road*435;
      ctx.save();
      ctx.translate(0,-road);
      ctx.fillStyle='#171b26';
      ctx.fillRect(0,411,W,13);
      ctx.fillStyle='#7e8da5';
      ctx.fillRect(0,410,W,3);
      ctx.fillStyle='#f3f4fe';
      for(let i=0;i<14;i++) ctx.fillRect(i*100-(time*490)%100,416,55,3);
      ctx.restore();
      ctx.save();
      ctx.translate(0,-body);
      coupe(ctx);
      ctx.restore();
      for(const x of [357,863]) {
        const spring = [];
        for(let i=0;i<=12;i++) spring.push(x+(i%2?10:-10),280-body+i*(70+body-road)/12);
        poly(ctx,null,spring,'#e3ff84',4);
        wheel(ctx,x,349-road,time*8);
      }
      const x = pathX(s.t);
      poly(ctx,null,[x,471,x,630],'#ffffff8a',1.8);
      disk(ctx,x,pathY(s.y),6,'#d3fe70');
    }
    return { paint, stats:{ massKg:run.mass, dampingNsPerM:run.c, staticSagM:run.sag, dt, maxRiseM:maxRise, peakLoadN:peakLoad },
      metrics:['Peak rise',(maxRise*100).toFixed(1)+' cm','Peak load',(peakLoad/1000).toFixed(2)+' kN'] };
  }
  GameTricks.scenes.rig = rig;
})();
