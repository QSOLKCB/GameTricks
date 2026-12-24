(() => {
  'use strict';
  const { W,H,project,focal,viewPoint,surface,gradient,disk,glow,poly,label,clamp }=GameTricks;
  const wallX=.032;
  // Original induction tool. Extrude chamfered sections and circular collars along +Z.
  function projector() {
    const mesh=[];
    const graphite=[50,62,78], black=[23,28,41], amber=[245,132,31], alloy=[139,161,177], cyan=[86,255,249];
    function face(a,b,c,col,k) {
      const [r,g,v]=col.map(i=>clamp(Math.round(i*k),0,255));
      mesh.push({vertices:[a,b,c],colour:(255<<24)|(v<<16)|(g<<8)|r});
    }
    function part(x,y,z,end,w,h,col,circle=false) {
      const bevel=Math.min(w,h)*.26;
      const path=circle ? Array.from({length:16},(_,i)=>[w*Math.cos(i*Math.PI/8),h*Math.sin(i*Math.PI/8)]) :
        [[w-bevel,h],[-w+bevel,h],[-w,h-bevel],[-w,-h+bevel],[-w+bevel,-h],[w-bevel,-h],[w,-h+bevel],[w,h-bevel]];
      const near=path.map(([a,b])=>[x+a,y+b,z]);
      const far=path.map(([a,b])=>[x+a,y+b,end]);
      for(let i=0;i<path.length;i++) {
        const j=(i+1)%path.length;
        const dx=path[j][0]-path[i][0],dy=path[j][1]-path[i][1];
        const k=col===cyan?1:.84+(-dx*.39+dy*.24)/Math.hypot(dx,dy);
        face(near[i],near[j],far[i],col,k);
        face(far[i],near[j],far[j],col,k);
        face([x,y,z],near[i],near[j],col,col===cyan?1:.81);
        face([x,y,end],far[i],far[j],col,.7);
      }
    }
    const ring=(z,end,r,col)=>part(0,0,z,end,r,r,col,true);
    ring(.49,1,.034,black);
    ring(.916,.994,.05,graphite);
    ring(.946,.961,.052,amber);
    ring(.902,.915,.043,cyan);
    for(let i=0;i<6;i++) ring(.709+.03*i,.726+.03*i,.046,alloy);
    part(0,0,.272,.698,.062,.063,graphite);
    part(0,0,.55,.703,.067,.071,amber);
    part(0,0,.47,.55,.066,.067,black);
    part(0,0,.152,.384,.074,.071,amber);
    part(0,0,.176,.265,.076,.073,graphite);
    part(0,.068,.34,.551,.041,.007,black);
    for(let i=0;i<11;i++) part(0,.076,.348+.018*i,.359+.018*i,.04,.005,alloy);
    for(const sign of [-1,1]) {
      part(.066*sign,.005,.366,.683,.006,.034,black);
      part(.073*sign,.022,.388,.675,.003,.004,cyan);
      for(let i=0;i<8;i++) part(.073*sign,-.008,.41+i*.031,.423+i*.031,.005,.019,alloy);
      part(.071*sign,.007,.268,.36,.007,.027,graphite);
      for(let i=0;i<3;i++) part(.079*sign,.006,.286+i*.017,.295+i*.017,.002,.015,amber);
    }
    // Hollow sight. The centred camera looks through its aperture.
    part(0,.077,.285,.348,.054,.012,black);
    for(const sign of [-1,1]) {
      part(sign*.043,.111,.29,.337,.007,.034,graphite);
      part(sign*.042,.111,.288,.293,.003,.007,cyan);
      part(sign*.03,.077,.283,.29,.004,.004,alloy,true);
    }
    part(0,.143,.29,.337,.048,.006,graphite);
    part(0,.078,.672,.691,.005,.028,black);
    part(0,.107,.672,.691,.003,.004,cyan);
    part(0,.08,.141,.267,.035,.008,graphite);
    for(let i=0;i<4;i++) part(0,.089,.176+.022*i,.188+.022*i,.023,.002,cyan);
    return mesh;
  }
  const model=projector();

  // Rasterize the nearest tool surface once. A reciprocal-depth buffer gives
  // a perspective-correct test even when the wall slices through a triangle.
  function raster(vertices,colour,depth,pixels) {
    const [[x,y,z],[bx,by,bz],[cx,cy,cz]]=vertices;
    const dx=bx-x, dy=by-y, ex=cx-x, ey=cy-y;
    const det=dx*ey-dy*ex;
    if(Math.abs(det)<1e-8) return;
    const l=Math.max(0,Math.floor(Math.min(x,bx,cx))), r=Math.min(W-1,Math.floor(Math.max(x,bx,cx)));
    const top=Math.max(0,Math.floor(Math.min(y,by,cy))), bottom=Math.min(H-1,Math.floor(Math.max(y,by,cy)));
    for(let j=top;j<=bottom;j++) for(let i=l;i<=r;i++) {
      const u=((i+.5-x)*ey-(j+.5-y)*ex)/det;
      const v=((j+.5-y)*dx-(i+.5-x)*dy)/det;
      if(u< -1e-9 || v< -1e-9 || u+v>1.000000001) continue;
      const inv=(1-u-v)/z+u/bz+v/cz;
      const index=j*W+i;
      if(inv>depth[index]) { depth[index]=inv; pixels[index]=colour; }
    }
  }

  function hangar(c,f,wall) {
    const at=(x,y,z)=>project([x,y,z],f);
    c.fillStyle=gradient(c,0,H,[[0,'#131b2e'],[.48,'#385571'],[1,'#161a2a']]);
    c.fillRect(0,0,W,H);
    poly(c,'#283747',[...at(-4,-1.7,1),...at(-4,-1.7,30),...at(4,-1.7,30),...at(4,-1.7,1)]);
    for(let k=-8;k<=8;k++) {
      const x=k*.5;
      poly(c,null,[...at(x,-1.7,1),...at(x,-1.7,30)],'#152132',2);
    }
    for(let z=30;z>1;z-=2) {
      poly(c,null,[...at(-4,-1.7,z),...at(4,-1.7,z)],'#121a2b',2);
      for(const a of [-1,1]) {
        const strip=(x,y,b,h,colour,start,end)=>poly(c,colour,
          [...at(a*x,y,start),...at(a*b,h,start),...at(a*b,h,end),...at(a*x,y,end)]);
        strip(3.8,-1.7,3.8,2.8,'#253448',z,z+2);
        strip(3.79,-.7,3.79,-.52,'#d68238',z,z+2);
        strip(3.77,1.43,3.77,1.58,'#8de6ff',z,z+1.54);
        strip(1.15,2.7,1.39,2.7,'#c3faff',z,z+1.65);
        strip(1.64,-1.7,1.76,-1.7,'#ed9d44',z,z+1.42);
        strip(3.46,-1.7,3.65,-1.7,'#5fc3d1',z,z+1.75);
        if(z%4===0) {
          const beam=[...at(3.8*a,-1.7,z),...at(3.8*a,1.7,z),...at(2.6*a,2.7,z),...at(0,2.7,z)];
          poly(c,null,beam,'#111929',f*.24/z);
          poly(c,null,beam,'#48586a',f*.08/z);
        }
      }
    }
    glow(c,600,337,247,'#45b5be75');
    const radius=f*.055;
    c.fillStyle='#0e1b2c'; c.fillRect(600-radius*1.55,350-radius*1.5,radius*3.1,radius*3);
    for(let i=5;i>0;i--) disk(c,600,350,radius*i/5,i%2?'#fb753f':'#182339');
    const edge=600+f*wallX/wall;
    c.save();
    c.translate(edge,350);
    const s=f/(wall*1200); c.scale(s,s);
    c.fillStyle=gradient(c,-430,430,[[0,'#47536b'],[.45,'#364152'],[1,'#161f2f']]);
    c.fillRect(0,-1600,2000,3200);
    for(let i=-4;i<4;i++) {
      const y=395*i-228;
      c.fillStyle='#192337'; c.fillRect(0,y,2000,14);
      c.fillStyle='#5f6a7b'; c.fillRect(0,y+14,2000,4);
      for(let j=0;j<3;j++) {
        c.fillStyle='#111c29'; c.fillRect(96,y+55+16*j,149,8);
      }
    }
    c.fillStyle='#101824'; c.fillRect(0,-1600,53,3200);
    for(let i=-1500;i<1500;i+=84) poly(c,'#e57828',[7,i,47,i-34,47,i+5,7,i+39]);
    c.fillStyle='#798aa0'; c.fillRect(53,-1600,4,3200);
    c.fillStyle='#97a2b5'; c.font='900 106px sans-serif'; c.fillText('11',92,5);
    label(c,'RANGE',96,35,'#b4bdcf',21);
    c.restore();
    return edge;
  }

  function viewmodel(p,reference=false) {
    const c=surface(), f=focal(p.worldFov);
    const edge=hangar(c,f,p.wall);
    const scale=reference ? 1 : p.scale/100;
    const isolated=!reference && p.isolate;
    const lens=isolated ? focal(p.toolFov) : f;
    const depth=new Float32Array(W*H);
    const layer=surface(), image=layer.createImageData(W,H), pixels=new Uint32Array(image.data.buffer);
    for(const tri of model) {
      const projected=tri.vertices.map(v=>{
        const point=viewPoint(v,scale,p.aim);
        return [...project(point,lens),point[2]];
      });
      raster(projected,tri.colour,depth,pixels);
    }
    let covered=0, hidden=0;
    for(let i=0;i<depth.length;i++) if(depth[i]) {
      covered++;
      if(!isolated && i%W+.5>=edge && depth[i]<1/p.wall) {
        pixels[i]=0;
        hidden++;
      }
    }
    layer.putImageData(image,0,0);
    c.drawImage(layer.canvas,0,0);
    for(let i=0;i<4;i++) {
      const x=Math.cos(i*Math.PI/2),y=Math.sin(i*Math.PI/2);
      poly(c,null,[600+8*x,350+8*y,600+19*x,350+19*y],'#0c1219',5);
      poly(c,null,[600+8*x,350+8*y,600+19*x,350+19*y],'#eaffec',2);
    }
    disk(c,600,350,2,'#eaffff');
    const stats={projectedPixels:covered,hiddenPixels:hidden,visiblePixels:covered-hidden,
      muzzleDepthM:scale,isolated,weaponFov:isolated?p.toolFov:p.worldFov,wallEdgePx:edge};
    return {paint:ctx=>ctx.drawImage(c.canvas,0,0),stats,
      note:'Muzzle depth '+scale.toFixed(2)+' m · '+(isolated?'Independent depth':'Shared depth'),
      metrics:['Visible pixels',(covered-hidden).toLocaleString('en-US'),'Wall loss',covered?(100*hidden/covered).toFixed(1)+'%':'—']};
  }
  GameTricks.scenes.viewmodel=viewmodel;
})();
