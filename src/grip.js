// Tyre coordinates in kN. Fx points forward, Fy points right, Fz is the load.
(() => {
  'use strict';
  const {surface,poly,clamp,disk,label,glow,gradient}=GameTricks;
  const cx=350,cy=350,step=44,extent=6;
  const amber='#ffb34f', mint='#c0fa72', blue='#66cfff', text='#e0ebf4', quiet='#a0b6c9';

  function tyreGrip({longitudinal,lateral,load,mu}) {
    const limit=mu*load;
    const request=Math.hypot(longitudinal,lateral);
    const scale=request>limit ? limit/request : 1;
    // Independent clamps model a common mistake when combining two axes.
    const boxX=clamp(longitudinal,-limit,limit), boxY=clamp(lateral,-limit,limit);
    return {limit,request,scale,fx:longitudinal*scale,fy:lateral*scale,
      delivered:request*scale,boxX,boxY,independent:Math.hypot(boxX,boxY)};
  }
  function gripDemand(x,y,dragging=false) {
    if(!dragging && Math.max(Math.abs(x-cx),Math.abs(y-cy))>step*extent+12) return null;
    const quantise=v=>Math.round(10*clamp(v/step,-extent,extent))/10;
    return {longitudinal:quantise(cy-y),lateral:quantise(x-cx)};
  }

  function tread(c) {
    c.save();
    c.translate(801,155);
    glow(c,0,0,142,'#4db7ed40');
    c.beginPath(); c.roundRect(-57,-98,114,196,23);
    c.fillStyle='#0b1018'; c.fill();
    c.strokeStyle='#647689'; c.lineWidth=3; c.stroke();
    c.clip();
    for(const side of [1,-1]) {
      c.scale(side,1);
      for(let j=-115;j<100;j+=23) {
        poly(c,'#2f4356',[3,j,26,j+9,26,j+27,3,j+18]);
        poly(c,'#52677a',[31,j+9,56,j+2,56,j+20,31,j+27]);
      }
    }
    c.fillStyle='#c0fa7244'; c.fillRect(-47,-39,94,78);
    c.strokeStyle=mint; c.lineWidth=2; c.strokeRect(-47,-39,94,78);
    c.restore();
  }

  function grip(p,compare=false) {
    const stats=tyreGrip(p);
    const {limit,scale,request,fx,fy,delivered,boxX,boxY,independent}=stats;
    const c=surface();
    c.fillStyle=gradient(c,0,700,[[0,'#152839'],[1,'#111924']]);
    c.fillRect(0,0,1200,700);
    const line=(x,y,u,v,col,width=2)=>poly(c,null,[x,y,u,v],col,width);
    const radius=limit*step;
    disk(c,cx,cy,radius,'#84fa7a14');
    for(let i=-extent;i<=extent;i++) {
      const v=i*step;
      const col=i===0 ? '#7e97a8':'#385264';
      line(cx+v,86,cx+v,614,col);
      line(86,cy+v,614,cy+v,col);
      if(i && i%2===0) {
        label(c,i,69,cy-v+7,quiet,21,'right');
        label(c,i,cx+v,644,quiet,21,'center');
      }
    }
    label(c,'DRIVE  +Fx',cx,53,text,24,'center');
    label(c,'BRAKE  −Fx',cx,677,text,24,'center');
    label(c,'+Fy',629,358,text,23);
    c.save();
    c.translate(cx,cy);
    if(compare) {
      c.setLineDash([9,7]); c.strokeStyle=blue; c.lineWidth=3;
      c.strokeRect(-radius,-radius,2*radius,2*radius);
      line(0,0,step*boxY,-step*boxX,blue,3);
      c.setLineDash([]);
    }
    c.beginPath(); c.arc(0,0,radius,0,2*Math.PI);
    c.strokeStyle=mint; c.lineWidth=4; c.stroke();
    const x=step*p.lateral,y=-step*p.longitudinal;
    c.setLineDash([10,8]);
    line(0,0,x,y,amber,5);
    c.setLineDash([]);
    line(0,0,step*fy,-step*fx,mint,7);
    disk(c,0,0,5,text);
    glow(c,step*fy,-step*fx,37,'#c0fa7255');
    disk(c,step*fy,-step*fx,10,mint);
    c.beginPath(); c.arc(x,y,16,0,2*Math.PI);
    c.strokeStyle=amber; c.lineWidth=4; c.stroke();
    if(compare) {
      c.strokeStyle=blue; c.lineWidth=3;
      c.strokeRect(step*boxY-12,-step*boxX-12,24,24);
    }
    c.restore();

    line(698,54,698,649,'#385264');
    tread(c);
    label(c,'GRIP LIMIT',904,99,quiet,24);
    label(c,limit.toFixed(2)+' kN',900,160,mint,49);
    label(c,'μ × Fz',904,206,text,25);
    const row=(y,name,n,col)=>{
      label(c,name,746,y,col,25);
      label(c,n.toFixed(2)+' kN',1150,y,col,26,'right');
      line(746,y+24,1150,y+24,'#314454',8);
      line(746,y+24,746+404*n/Math.hypot(extent,extent),y+24,col,8);
    };
    row(322,'Requested',request,amber);
    row(401,'Delivered',delivered,mint);
    if(compare) row(480,'Per axis',independent,blue);
    else label(c,'Drag the request ring',746,482,quiet,24);
    line(746,534,1150,534,'#385264');
    label(c,'Fx  Forward',746,582,text,24);
    label(c,fx.toFixed(2)+' kN',1150,582,mint,26,'right');
    label(c,'Fy  Right',746,630,text,24);
    label(c,fy.toFixed(2)+' kN',1150,630,mint,26,'right');
    return {paint:ctx=>ctx.drawImage(c.canvas,0,0),stats,
      metrics:['Delivered',delivered.toFixed(2)+' kN','Demand met',request?(scale*100).toFixed(1)+'%':'Idle'],
      note:'Limit '+limit.toFixed(2)+' kN · '+(compare ?
        'Separate axes '+independent.toFixed(2)+' kN · Excess '+Math.max(0,independent-limit).toFixed(2)+' kN' :
        'Fx '+fx.toFixed(2)+' kN · Fy '+fy.toFixed(2)+' kN')};
  }
  Object.assign(GameTricks,{tyreGrip,gripDemand});
  GameTricks.scenes.grip=grip;
})();
