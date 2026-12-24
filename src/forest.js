(() => {
  'use strict';
  const { W,H,random,atlasView,gradient,surface,poly,glow,disk,clamp }=GameTricks;
  const tau=2*Math.PI, skyLine=318, lens=710, eye=3.3;
  const atlasWidth=128, atlasHeight=224;
  const centre=z=>1.5*Math.sin(z*.14)-.7;

  function fir() {
    const rng=random(919), mesh=[];
    const cone=(y,h,width,facets,wood=false)=>{
      const phase=rng()*tau;
      const root=[(rng()-.5)*.075,y+h,0], points=[];
      const palette=wood?['#241b27','#38232b','#613328','#9f6140']:
        ['#102f35','#174340','#215648','#2d6951','#467e50','#84a54e','#d6c561'];
      for(let j=0;j<facets;j++) {
        const angle=phase+j*tau/facets;
        const r=width*(wood?1:.73+.44*rng());
        points.push([r*Math.cos(angle),y+(wood?0:rng()*.07),r*Math.sin(angle)]);
      }
      for(let j=0;j<facets;j++) {
        const light=.46+.37*Math.cos(phase+(j+.5)*tau/facets+2.4)+.32*(rng()-.5)+.12*y;
        const colour=palette[clamp(Math.floor(light*palette.length),0,palette.length-1)];
        mesh.push({points:[root,points[j],points[(j+1)%facets]],colour});
      }
    };
    cone(0,.93,.036,8,true);
    for(let i=0;i<6;i++) cone(.105+.121*i,.37-.013*i,.24-.028*i,13);
    return mesh;
  }
  const tree=fir();
  const grove=[];
  const rng=random(832);
  for (let row=0;row<22;row++) {
    const z=6+row*3.15;
    for(let x=-57;x<=57;x+=3) {
      const tx=x+rng()*2, tz=z+rng()*2;
      if(Math.abs(tx-centre(tz))<2.5 || rng()<.22) continue;
      grove.push({x:tx,z:tz,h:3.8+2.85*rng(),angle:tau*rng()});
    }
  }

  // The same rotated triangles produce the atlas (orthographic) and live trees
  // (perspective with per-vertex depth). Local coordinates use tree height as 1.
  function drawFir(c,angle,distance,side,vertical=0) {
    const cos=Math.cos(angle), sin=Math.sin(angle);
    const faces=tree.map(({points,colour})=>{
      const xy=[];
      let depth=0;
      for(const [x,y,z] of points) {
        const dx=cos*x+sin*z, dz=cos*z-sin*x;
        const k=1/(1+dz*distance);
        xy.push((dx-side*dz)*k,(-y-vertical*dz)*k);
        depth+=dz;
      }
      return {xy,depth,colour};
    });
    faces.sort((a,b)=>b.depth-a.depth);
    for(const face of faces) poly(c,face.colour,face.xy);
  }

  let atlas;
  function bake(views) {
    if(atlas?.length===views) return atlas;
    atlas=Array.from({length:views},(_,i)=>{
      const t=surface(atlasWidth,atlasHeight);
      t.translate(64,219); t.scale(207,207);
      drawFir(t,tau*i/views,0,0);
      return t.canvas;
    });
    return atlas;
  }

  function forestPlan(p,full=false) {
    const views=Number(p.views), items=[];
    const counts=Array(views).fill(0);
    let impostors=0;
    for (const t of grove) {
      const side=(t.x-p.camera)/t.z, x=600+side*lens;
      const y=skyLine+eye*lens/t.z, scale=t.h*lens/t.z;
      const width=scale*Math.hypot(1,side);
      if(x+width*.4<0 || x-width*.4>W) continue;
      const use=!full && Math.hypot(t.x-p.camera,t.z)>p.range;
      const slot=atlasView(t.angle-Math.atan(side),views);
      if(use) { impostors++; counts[slot]++; }
      items.push({...t,side,x,y,scale,width,use,slot});
    }
    items.sort((a,b)=>b.z-a.z);
    const meshes=items.length-impostors;
    const total=items.length*tree.length, submitted=meshes*tree.length+impostors*2;
    return {items,stats:{ meshes,impostors,viewsUsed:counts.filter(n=>n).length,viewHistogram:counts,
      trianglesPerMesh:tree.length,meshReference:total,triangleEquivalents:submitted,
      reduction:1-submitted/total,atlasBytes:impostors ? views*atlasWidth*atlasHeight*4 : 0,
      bakeTriangles:impostors ? views*tree.length : 0 }};
  }

  function valley(c,cam) {
    c.fillStyle=gradient(c,0,skyLine,[[0,'#396682'],[.5,'#86b5b4'],[1,'#ffde9c']]);
    c.fillRect(0,0,W,H);
    glow(c,710,155,217,'#fff9acaa');
    disk(c,710,155,56,'#fffcce');
    const noise=random(123);
    for(let i=0;i<48;i++) {
      const x=noise()*W,y=48+noise()*142;
      poly(c,'#ffffdf3b',[x,y,x+100*noise(),y-6,x+215*noise(),y]);
    }
    for(let k=0;k<3;k++) {
      const peaks=[];
      for(let i=-2;i<=14;i++) {
        const x=i*104+noise()*48-cam*(2+k*3);
        const y=skyLine-54+32*k-noise()*128-Math.cos(i*1.53)*37;
        peaks.push([x,y]);
      }
      poly(c,['#799ca0','#508487','#3d696d'][k],
        [...peaks.flat(),1350,skyLine+5,-150,skyLine+5]);
      for(let i=1;i<peaks.length-1;i++) {
        const [x,y]=peaks[i], [l,ly]=peaks[i-1], [r,ry]=peaks[i+1];
        poly(c,'#1939513a',[x,y,r,ry,x-50,skyLine]);
        if(k===0 && y<ly && y<ry) {
          poly(c,'#ffecc0',[x,y,x+(r-x)*.5,y+(ry-y)*.5,x+9,y+16,x-9,y+39,x-18,y+19,
            x+(l-x)*.72,y+(ly-y)*.72]);
        }
      }
    }
    c.fillStyle=gradient(c,skyLine,700,[[0,'#a5bc7b'],[.35,'#bfaf56'],[1,'#7f813d']]);
    c.fillRect(0,skyLine,W,H-skyLine);
    const left=[],right=[];
    for(let y=skyLine+1;y<=H;y++) {
      const z=eye*lens/(y-skyLine);
      const x=600+(centre(z)-cam)*lens/z;
      const width=(1.42+noise()*.15)*lens/z;
      left.push(x-width,y);
      right.push([x+width,y]);
    }
    poly(c,'#e3b974',[...left,...right.reverse().flat()]);
    for(let i=0;i<2300;i++) {
      const x=noise()*W,y=skyLine+noise()*(H-skyLine);
      const h=(y-skyLine)*.028*noise();
      const z=eye*lens/(y-skyLine);
      if(Math.abs((x-600)*z/lens+cam-centre(z))<1.5) {
        c.fillStyle='#885e413d'; c.fillRect(x,y,1+h,1+h/4);
      } else {
        poly(c,i%2?'#f2cf69':'#516736',[x,y,x-1,y-h,x+3,y]);
      }
    }
  }

  function forest(p,full=false) {
    const {items,stats}=forestPlan(p,full);
    const tiles=stats.impostors ? bake(+p.views) : null;
    const c=surface();
    valley(c,p.camera);
    for(const {x,y,scale} of items) {
      poly(c,'#2138324a',[x-scale*.09,y,x+scale*.09,y,x+scale*.57,y+scale*.11,x+scale*.33,y+scale*.09]);
    }
    for(const t of items) {
      c.save();
      c.translate(t.x,t.y);
      c.globalAlpha=clamp(1.15-t.z/88,.36,1);
      if(t.use) {
        c.scale(t.width/207,t.scale/207);
        c.drawImage(tiles[t.slot],-64,-219);
      } else {
        c.scale(t.scale,t.scale);
        drawFir(c,t.angle,t.h/t.z,t.side,eye/t.z);
      }
      c.restore();
      if(p.mark) {
        const w=t.width*.31;
        c.strokeStyle=t.use?'#ffca70b0':'#81fff6b0';
        c.lineWidth=1.5;
        c.strokeRect(t.x-w,t.y-t.scale,w*2,t.scale);
      }
    }
    return {paint:ctx=>ctx.drawImage(c.canvas,0,0),stats,
      note:stats.meshes+' meshes · '+stats.impostors+' cards · '+stats.atlasBytes/1024+' KiB atlas',
      metrics:['Triangle equiv.',stats.triangleEquivalents.toLocaleString('en-US'),'Saved',(100*stats.reduction).toFixed(1)+'%']};
  }
  GameTricks.forestPlan=forestPlan;
  GameTricks.scenes.forest=forest;
})();
