(() => {
  'use strict';
  const { surface,gradient,poly,disk,glow,random }=GameTricks;
  const width=480,height=280, size=width*height;
  const spriteWidth=158,spriteHeight=86;
  const phases=[[0,0],[1,1],[1,0],[0,1]];
  let artwork;

  // Ping-pong motion, including the three frames preceding frame zero.
  const shipX=(frame,speed)=>240+(15-Math.abs(30-((frame%60+60)%60)))*speed;
  const phase=frame=>phases[(frame%4+4)%4];

  function layers() {
    const c=surface(width,height), r=random(53);
    c.fillStyle=gradient(c,0,height,[[0,'#100d28'],[.54,'#442356'],[1,'#ed6c69']]);
    c.fillRect(0,0,width,height);
    for(let i=0;i<860;i++) {
      const x=r()*width,y=r()*height;
      c.fillStyle=i%2?'#ffcbb7':'#b7e9ff';
      c.fillRect(x|0,y|0,1,1);
      if(i%40===0) glow(c,x,y,10,'#81c9ffba');
    }
    glow(c,328,129,156,'#ff8559');
    disk(c,328,129,85,'#ffe290');
    for(let y=88;y<211;y+=7) {
      const dx=Math.sqrt(85*85-(y-129)**2);
      c.fillStyle='#fa755c';
      c.fillRect(328-dx,y,2*dx,1+(y-88)*.032);
    }
    for(let i=0;i<4;i++) {
      const y=174+i*7;
      poly(c,null,[0,y+i*7,144,y+9,318,y,480,y+7],'#ffcbcb80',1);
    }
    for(let i=0;i<42;i++) {
      const x=i*12,y=208-r()*60;
      c.fillStyle='#392454'; c.fillRect(x,y,12,94);
      for(let j=0;j<8;j++) {
        c.fillStyle=j%2?'#ff976f':'#976497';
        c.fillRect(x+2,y+3+4*j,4+r()*5,1);
      }
    }
    for(const x of [14,112,390,449]) {
      const y=x===112?92:43;
      const steel='#211935';
      poly(c,steel,[x-9,238,x,y,x+18,y-12,x+35,222]);
      poly(c,null,[x+6,y,x+7,y-36,x+13,y-36,x+13,y],steel,1);
      for(let j=0;j<14;j++) {
        c.fillStyle=j%2?'#71809b':'#cf686f';
        c.fillRect(x+2,y+5+j*9,17,1);
      }
      disk(c,x+10,y-37,1.5,'#ff674e');
      glow(c,x+10,y-37,7,'#ff614c90');
    }
    c.fillStyle='#161832'; c.fillRect(0,218,width,62);
    for(let i=-16;i<=16;i++) poly(c,null,[240+i*7,218,240+i*34,280],'#5a4567',.9);
    for(let i=0;i<8;i++) poly(c,null,[0,218+i*i,480,218+i*i],'#8e527b',.9);
    c.fillStyle='#ffc769'; c.fillRect(0,218,width,2);

    const s=surface(spriteWidth,spriteHeight);
    const hull=(colour,points)=>poly(s,colour,points,'#19162c',1.3);
    hull('#f05c37',[44,39,22,8,42,10,87,39]);
    hull('#e7d4ad',[50,46,36,21,50,21,91,48]);
    hull('#313244',[20,40,97,37,149,50,133,56,30,58]);
    hull('#e9dfc3',[34,40,78,35,94,25,111,26,127,39,151,48,77,50,48,56]);
    hull('#244662',[85,36,97,27,110,28,124,39]);
    poly(s,null,[90,35,99,28,109,28,117,34],'#97fbff',1.6);
    hull('#cf452c',[55,45,98,46,71,72,31,78]);
    poly(s,null,[81,48,52,73],'#f3e5bc',5);
    hull('#374265',[24,33,62,35,75,43,60,51,24,50]);
    poly(s,null,[27,36,55,37],'#85fdff',2);
    for(let i=0;i<6;i++) poly(s,null,[36+i*4,40,33+i*4,47],'#121933',1);
    poly(s,'#50edff',[24,37,24,47,0,42]);
    poly(s,'#ffffeb',[24,40,24,44,4,42]);
    for(let i=0;i<10;i++) s.fillRect(99+i*3,43,1,2);
    return {
      background:new Uint32Array(c.getImageData(0,0,width,height).data.buffer),
      sprite:new Uint32Array(s.getImageData(0,0,spriteWidth,spriteHeight).data.buffer)
    };
  }

  function reconstruct(p,background,sprite) {
    // Four quarter-rate colour buffers. The full-resolution ID mask acts as
    // an idealised motion/depth prepass. Native colour only enters scoring.
    const frames=[];
    for(let age=0;age<4;age++) {
      const frame=p.frame-age, [ox,oy]=phase(frame);
      const left=shipX(frame,p.speed)-spriteWidth/2;
      const colour=new Uint32Array(size/4), ids=new Uint8Array(size);
      for(let y=0;y<height;y++) {
        const sy=y-87;
        for(let x=0;x<width;x++) {
          const i=x+y*width, sx=x-left;
          const texel=sy>=0 && sy<spriteHeight && sx>=0 && sx<spriteWidth ? sprite[sy*spriteWidth+sx] : 0;
          ids[i]=texel ? 1 : 0;
          if((x&1)===ox && (y&1)===oy) colour[(y>>1)*(width/2)+(x>>1)]=texel||background[i];
        }
      }
      frames.push({colour,ids,ox,oy,left});
    }
    const now=frames[0], single=new Uint32Array(size), output=new Uint32Array(size);
    let sum=0, baseSum=0, reused=0, rejected=0, unmatched=0;
    for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
      const i=x+width*y, id=now.ids[i], row=(y>>1)*(width/2);
      const current=now.colour[row+(x>>1)];
      single[i]=current|0xff000000;
      let old=current, mix=0;
      if((x&1)!==now.ox || (y&1)!==now.oy) {
        for(let age=1;age<=3;age++) {
          const frame=frames[age];
          const hx=x+(p.motion && id ? frame.left-now.left : 0);
          if(hx<0 || hx>=width || (hx&1)!==frame.ox || (y&1)!==frame.oy) continue;
          if(p.reject && frame.ids[y*width+hx]!==id) { rejected++; continue; }
          old=frame.colour[row+(hx>>1)];
          mix=p.blend/100;
          if(mix>0) reused++;
          break;
        }
        if(mix===0) unmatched++;
      }
      const truth=id ? sprite[(y-87)*spriteWidth+x-now.left] : background[i];
      let value=0;
      for(let shift=0;shift<24;shift+=8) {
        const a=(current>>>shift)&255, b=(old>>>shift)&255, target=(truth>>>shift)&255;
        const channel=Math.round(a+(b-a)*mix);
        value|=channel<<shift;
        sum+=Math.abs(channel-target);
        baseSum+=Math.abs(a-target);
      }
      output[i]=value|0xff000000;
    }
    return {single,output,stats:{ width,height,frame:p.frame,phase:[now.ox,now.oy],colourSamplesPerFrame:size/4,
      reused,rejected,spatialFallbacks:unmatched,mae:sum/(size*3),singleMAE:baseSum/(size*3) }};
  }

  function temporal(p,reference=false) {
    artwork ??= layers();
    const {single,output,stats}=reconstruct(p,artwork.background,artwork.sprite);
    function result(buffer,measured) {
      const c=surface(width,height);
      c.putImageData(new ImageData(new Uint8ClampedArray(buffer),width,height),0,0);
      const paint=ctx=>{
        ctx.save();
        ctx.imageSmoothingEnabled=false;
        ctx.drawImage(c.canvas,0,0,1200,700);
        ctx.restore();
      };
      return {paint,stats:measured,
        note:measured.rejected+' rejected samples · '+(100*measured.reused/size).toFixed(1)+'% history coverage',
        metrics:['Single MAE',stats.singleMAE.toFixed(3),'Resolved MAE',measured.mae.toFixed(3)]};
    }
    const base=()=>result(single.buffer,{...stats,mae:stats.singleMAE,reused:0,rejected:0,spatialFallbacks:size*.75});
    if(reference) return base();
    // The comparison and the resolve use the very same jittered frame.
    return {...result(output.buffer,stats), get reference() { return base(); }};
  }
  Object.assign(GameTricks,{shipX, reconstruct});
  GameTricks.scenes.temporal=temporal;
})();
