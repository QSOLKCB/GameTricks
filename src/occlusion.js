(() => {
  'use strict';
  const { W,H,surface,gradient,poly,glow,disk,label,shutterEdges,classifyBox,random } = GameTricks;
  const cargo = [];
  const rng = random(414);
  for (let row=0; row<6; row++) {
    for (let i=-6; i<=6; i++) {
      if (Math.abs(i)<1 || (Math.abs(i)===1 && row<2)) continue;
      const stack=1+Math.floor(rng()*3);
      for (let j=0; j<stack; j++) cargo.push({
        x: i*3.32 + (row%2)*.27, y: j*2.12, z: 8+row*3.9, w:3.18, h:2.1, d:3.6,
        id:cargo.length, shade:Math.floor(rng()*5)
      });
    }
  }
  function visibleSet(p, reference=false) {
    const gate=shutterEdges(p.camera,p.opening);
    const testX=p.freeze && !reference ? 0 : p.camera;
    const testGate=shutterEdges(testX,p.opening);
    const objects=[], skipped=[];
    let outside=0, missing=0, candidates=0;
    for (const box of cargo) {
      const live=classifyBox(box,p.camera,gate);
      if(live==='outside') { outside++; continue; }
      candidates++;
      // Freeze the occlusion decision only. New frustum entrants are retained.
      if(!reference && classifyBox(box,testX,testGate)==='hidden') {
        skipped.push(box.id);
        if(live==='visible') missing++;
      } else objects.push(box);
    }
    objects.sort((a,b)=>b.z-a.z || Math.abs(b.x-p.camera)-Math.abs(a.x-p.camera) || a.y-b.y);
    return { gate, objects, stats:{ total:cargo.length, outside, candidates, submitted:objects.length,
      culled:skipped.length, skipped, missedBounds:missing } };
  }

  const coats=['#368e95','#ec7e38','#b84438','#3d6086','#efb03f'];
  function container(c,b,cam) {
    const x0=b.x-b.w/2, x1=x0+b.w;
    const x=(v,z=b.z)=>600+(v-cam)*700/z;
    const y=(v,z=b.z)=>328+(2.3-v)*700/z;
    const l=x(x0), r=x(x1), t=y(b.y+b.h), floor=y(b.y), back=b.z+b.d;
    const side=cam>x1?x1:x0;
    c.save();
    if (cam>x1 || cam<x0) {
      const face=[x(side),t,x(side,back),y(b.y+b.h,back),x(side,back),y(b.y,back),x(side),floor];
      poly(c,coats[b.shade],face);
      poly(c,'#10193288',face,'#202434',1.1);
      for(let i=1;i<15;i++) {
        const z=b.z+i*b.d/15;
        poly(c,null,[x(side,z),y(b.y,z),x(side,z),y(b.y+b.h,z)],'#11192577',1.8);
      }
    }
    if (b.y+b.h<2.3) {
      const far=y(b.y+b.h,back);
      poly(c,'#f5bd75',[l,t,r,t,x(x1,back),far,x(x0,back),far]);
    }
    c.translate(l,t);
    c.scale((r-l)/300,(floor-t)/200);
    c.fillStyle=coats[b.shade];
    c.fillRect(0,0,300,200);
    c.strokeStyle='#142232'; c.lineWidth=5; c.strokeRect(2,2,296,196);
    c.fillStyle='#fff1b982'; c.fillRect(4,4,292,4);
    for(let x=15;x<294;x+=18) {
      c.fillStyle='#20192443'; c.fillRect(x,14,9,172);
      c.fillStyle='#fff1cd3d'; c.fillRect(x,14,2,172);
    }
    for(const x of [32,139,161,268]) {
      c.fillStyle='#18263b'; c.fillRect(x-4,9,8,182);
      c.fillStyle='#b3b1a6'; c.fillRect(x,10,3,180);
    }
    c.fillStyle='#152838'; c.fillRect(183,32,70,37);
    label(c,String(1000+b.id),218,58,'#fef7c6',22,'center');
    c.fillStyle='#ffffffbc'; c.fillRect(50,136,52,19);
    c.fillStyle='#212431'; c.fillRect(55,140,21,11);
    c.fillStyle='rgba(27,42,64,'+Math.min(.55,(b.z-6)*.019)+')';
    c.fillRect(0,0,300,200);
    c.restore();
  }

  function yard(c,cam) {
    c.fillStyle=gradient(c,0,335,[[0,'#28527d'],[.57,'#e59873'],[1,'#ffd592']]);
    c.fillRect(0,0,W,H);
    const x=660-cam*20;
    glow(c,x,187,178,'#ffcd7b');
    disk(c,x,187,39,'#fffbe0');
    const ink='#674655';
    for(let i=-2;i<4;i++) {
      const u=403+i*282-cam*21, y=122+32*(i%2);
      poly(c,null,[u-21,332,u,y,u+20,332],ink,9);
      poly(c,null,[u-57,y+26,u+195,y+26],ink,11);
      poly(c,null,[u-57,y+20,u,y-18,u+177,y+20,u,y-4,u-57,y+20],ink,2);
      poly(c,null,[u+132,y+22,u+132,y+103,u+140,y+103,u+140,y+22],ink,1.5);
      c.fillStyle=ink; c.fillRect(u+112,y+101,48,9);
    }
    c.fillStyle=gradient(c,328,700,[[0,'#94605a'],[.4,'#483e49'],[1,'#121a29']]);
    c.fillRect(0,328,W,372);
    for(let i=-15;i<16;i++) {
      const x=600+(i*2-cam)*372/2.3;
      poly(c,null,[600,328,x,700],'#25242e',2);
      if(Math.abs(i)===1) poly(c,'#f5b74c',[600,328,x-6,700,x+6,700]);
    }
    for(let z=5;z<80;z+=2) {
      const y=328+1610/z;
      poly(c,null,[0,y,W,y],'#131d2a88',2);
    }
  }

  function shutter(c,edge,side,ghost) {
    c.save();
    c.translate(edge,0);
    c.scale(side,1);
    c.globalAlpha=ghost ? .23 : 1;
    c.fillStyle=gradient(c,0,H,[[0,'#36445a'],[.6,'#202d40'],[1,'#121722']]);
    c.fillRect(0,0,2000,H);
    for(let i=0;i<2000;i+=360) {
      for(let y=30;y<700;y+=302) {
        c.fillStyle='#091624'; c.fillRect(i+42,y,321,286);
        c.fillStyle='#3a4859'; c.fillRect(i+49,y+6,308,274);
        c.fillStyle='#243245'; c.fillRect(i+49,y+9,308,271);
        for(let t=0;t<4;t++) {
          c.fillStyle='#121e30'; c.fillRect(i+78,y+35+t*13,142,7);
        }
        for(const dx of [60,344]) for(const dy of [22,260]) disk(c,i+dx,y+dy,4,'#0e1825');
      }
    }
    c.fillStyle='#101a28'; c.fillRect(0,0,34,H);
    for(let y=-60;y<H;y+=52) poly(c,'#e5a944',[7,y,28,y+19,28,y+42,7,y+23]);
    for(const y of [108,491]) {
      c.fillStyle='#121622'; c.fillRect(32,y-7,20,100);
      c.fillStyle='#a1fff4'; c.fillRect(37,y,8,86);
      glow(c,44,y+42,63,'#23faec4f');
    }
    c.restore();
  }

  function occlusion(p,reference=false) {
    const {gate,objects,stats}=visibleSet(p,reference);
    const c=surface();
    yard(c,p.camera);
    for (const box of objects) container(c,box,p.camera);
    shutter(c,gate[0],-1,p.xray);
    shutter(c,gate[1],1,p.xray);
    if(!p.xray) {
      for(const [i,edge] of gate.entries()) {
        const x=edge+(i===0?-166:166);
        c.font='900 116px sans-serif'; c.fillStyle='#b1bec538'; c.textAlign='center';
        c.fillText('07',x,297);
      }
    }
    return {paint:ctx=>ctx.drawImage(c.canvas,0,0),stats,
      note:stats.candidates+' in view · '+stats.outside+' outside · '+stats.missedBounds+' missed bounds',
      metrics:['Boxes drawn',stats.submitted,'Culled',stats.culled]};
  }
  GameTricks.visibleSet=visibleSet;
  GameTricks.scenes.occlusion=occlusion;
})();
