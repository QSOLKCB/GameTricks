// A single full-screen triangle samples an atlas of five faces per room.
// The 2D facade frame hides the margins. Both paths sample the same texels.
(() => {
  'use strict';
  const { W,H,roomHit,surface,gradient,glow,disk,poly,random,clamp }=GameTricks;
  const N=256, paneWidth=348, paneHeight=276;
  const colours=['#fdad53','#75cbff','#fb8372','#fbc876','#e589cd','#51d2c6'];
  let atlas, pixels, renderGL;

  function paintRoom(c,id,face) {
    const light=colours[id], ink='#171a32', rng=random(70+id);
    const rect=(x,y,w,h,colour)=>{c.fillStyle=colour;c.fillRect(x,y,w,h);};
    c.fillStyle=gradient(c,0,N,[[0,ink],[.65,light],[1,'#332537']]);
    c.fillRect(0,0,N,N);
    if(face===3 || face===4) {
      rect(0,0,N,N,face===3?'#271a34aa':'#38213766');
      for(let i=0;i<9;i++) rect(i*32,0,2,N,'#150e29a8');
      if(face===3) {
        rect(36,116,184,14,'#fff8c8');
        glow(c,128,125,106,light+'7e');
      } else {
        rect(39,10,170,154,'#381c38');
        rect(46,16,156,142,light+'36');
      }
      return;
    }
    rect(0,0,N,11,ink); rect(0,235,N,21,ink);
    if(face===1 || (face===0 && id%3===1)) {
      rect(14,28,106,207,ink);
      for(let j=0;j<5;j++) {
        rect(20,35+40*j,94,34,'#363449');
        for(let i=0;i<9;i++) {
          const h=9+rng()*21;
          rect(23+i*10,69+40*j-h,7,h,colours[Math.floor(rng()*6)]);
        }
      }
    } else {
      rect(20,49,93,79,ink); rect(26,55,81,67,'#f5dcab');
      disk(c,75,78,14,light);
      poly(c,'#334360',[26,103,56,76,84,108,107,92,107,122,26,122]);
      poly(c,ink,[26,115,69,94,107,115,107,122,26,122]);
      rect(13,179,112,56,ink); rect(19,187,101,4,light+'82');
      rect(57,178,30,65,ink);
    }
    if(face===2) {
      for(let j=0;j<10;j++) rect(134+j*11,40,7,180,'#141b30ba');
      return;
    }
    // Pendant, desk, monitor and a potted plant.
    const lamp=id%2?182:143;
    rect(lamp-1,0,3,68,ink);
    glow(c,lamp,81,87,light);
    disk(c,lamp,83,11,'#fff8cc');
    poly(c,ink,[lamp-26,81,lamp-9,63,lamp+9,63,lamp+26,81]);
    rect(96,177,152,10,ink);
    rect(108,186,7,59,ink); rect(224,186,7,59,ink);
    rect(126,132,63,39,ink); rect(131,137,53,29,'#5599ad');
    rect(155,163,6,17,ink);
    for(let j=0;j<4;j++) rect(135,141+5*j,10+32*rng(),2,'#b6eecb');
    rect(205,159,21,20,'#251932');
    for(let j=0;j<7;j++) {
      c.fillStyle='#152e38';
      c.beginPath();
      const angle=-1.2+.4*j;
      c.ellipse(215+Math.sin(angle)*11,160-Math.cos(angle)*18,4,17,angle,0,7);
      c.fill();
    }
    rect(0,0,256,256,'#1d163927');
  }
  function getAtlas() {
    if (atlas) return atlas;
    const c=surface(5*N,6*N);
    for(let id=0;id<6;id++) for(let face=0;face<5;face++) {
      c.save();
      c.translate(face*N,id*N);
      c.beginPath(); c.rect(0,0,N,N); c.clip();
      paintRoom(c,id,face);
      c.restore();
    }
    atlas=c.canvas;
    return atlas;
  }

  const vertex=`#version 300 es
  void main(){
    vec2 p=vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
    gl_Position=vec4(p*2.0-1.0,0.0,1.0);
  }`;
  const fragment=`#version 300 es
  precision highp float;
  uniform highp sampler2D rooms;
  uniform vec2 eye;
  uniform float depth;
  out vec4 colour;
  void main(){
    vec2 p=vec2(gl_FragCoord.x,700.0-gl_FragCoord.y);
    vec2 cell=floor(p/vec2(400.0,350.0));
    vec2 uv=clamp((mod(p,vec2(400.0,350.0))-vec2(26.0,37.0))/vec2(348.0,276.0),0.0,1.0);
    vec2 d=(p-eye)/vec2(840.0,710.0);
    vec2 dist=mix(uv,1.0-uv,greaterThan(d,vec2(0.0)));
    vec2 t=dist/max(abs(d),vec2(1e-8));
    float z=min(depth,min(t.x,t.y));
    vec2 hit=uv+d*z;
    int face=0;
    if (z<depth) {
      if (t.x<=t.y) {
        face=d.x>0.0 ? 2 : 1;
        hit.x=d.x>0.0 ? 1.0-z/depth : z/depth;
      } else {
        face=d.y>0.0 ? 4 : 3;
        hit.y=d.y>0.0 ? 1.0-z/depth : z/depth;
      }
    }
    ivec2 tile=ivec2(face,int(cell.y)*3+int(cell.x));
    colour=texelFetch(rooms,256*tile+clamp(ivec2(hit*256.0),ivec2(0),ivec2(255)),0);
  }`;

  function initGL() {
    const canvas=document.createElement('canvas');
    canvas.width=W; canvas.height=H;
    const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false});
    if(!gl) return null;
    canvas.addEventListener('webglcontextlost',()=>{ renderGL=undefined; });
    const program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,getAtlas());
    const eyeLoc=gl.getUniformLocation(program,'eye'), depthLoc=gl.getUniformLocation(program,'depth');
    return (c,eye,depth)=>{
      if(gl.isContextLost()) return false;
      gl.uniform2fv(eyeLoc,eye);
      gl.uniform1f(depthLoc,depth);
      gl.drawArrays(gl.TRIANGLES,0,3);
      c.drawImage(canvas,0,0);
      return true;
    };
  }

  function software(c,eye,depth) {
    const image=getAtlas();
    pixels ??= new Uint32Array(image.getContext('2d').getImageData(0,0,image.width,image.height).data.buffer);
    const data=c.createImageData(W,H), out=new Uint32Array(data.data.buffer), hit={};
    for(let id=0;id<6;id++) {
      const x0=400*(id%3)+26, y0=350*Math.floor(id/3)+37;
      for(let y=0;y<paneHeight;y++) for(let x=0;x<paneWidth;x++) {
        roomHit((x+.5)/paneWidth,(y+.5)/paneHeight,
          (x+x0+.5-eye[0])/840,(y+y0+.5-eye[1])/710,depth,hit);
        const a=hit.face*N+clamp(Math.floor(hit.u*N),0,N-1);
        const b=id*N+clamp(Math.floor(hit.v*N),0,N-1);
        out[(y0+y)*W+x0+x]=pixels[b*image.width+a];
      }
    }
    c.putImageData(data,0,0);
  }
  // Intersect the projected rear rectangle with the pane before adding mullions.
  function backFraction(eye,depth) {
    function span(start,width,pupil,f) {
      const edge=px=>clamp((px-pupil)*f/(f+depth*width)+pupil,start,start+width);
      return (edge(start+width)-edge(start))/width;
    }
    let area=0;
    for(let id=0;id<6;id++) {
      area+=span(400*(id%3)+26,paneWidth,eye[0],840)*span(350*Math.floor(id/3)+37,paneHeight,eye[1],710);
    }
    return area/6;
  }
  function frame(c,glass) {
    c.fillStyle='#101728';
    for(let x=0;x<=W;x+=400) c.fillRect(x-26,0,52,H);
    for(let y=0;y<=H;y+=350) c.fillRect(0,y-37,W,74);
    for(let x=0;x<W;x+=400) for(let y=0;y<H;y+=350) {
      c.save();
      c.translate(x,y);
      c.fillStyle='#263149'; c.fillRect(0,5,400,23); c.fillRect(0,328,400,5);
      c.fillStyle='#546079'; c.fillRect(16,318,368,6);
      c.strokeStyle='#060d20'; c.lineWidth=9; c.strokeRect(26,37,348,276);
      c.fillStyle='#0e1624'; c.fillRect(90,37,7,276); c.fillRect(26,86,348,6);
      c.beginPath(); c.rect(26,37,348,276); c.clip();
      c.globalAlpha=glass/100;
      c.fillStyle=gradient(c,37,313,[[0,'#7196bc'],[.5,'#94779377'],[1,'#19385c']]);
      c.fillRect(26,37,348,276);
      for(let i=0;i<4;i++) {
        const a=160+i*67+x*.06;
        poly(c,'#d9feff59',[a,37,a+42,37,a-128,313,a-170,313]);
      }
      c.restore();
    }
  }
  function interiors(p,flat=false,preview=false) {
    const c=surface(), eye=[600+p.eyeX,350+p.eyeY], depth=flat?0:p.depth;
    if(!preview && renderGL===undefined) {
      try { renderGL=initGL(); }
      catch(error) { console.warn('Using software room sampling',error); renderGL=null; }
    }
    const gpu=!preview && renderGL && renderGL(c,eye,depth);
    if(!gpu) software(c,eye,depth);
    frame(c,p.glass);
    const rear=backFraction(eye,depth);
    const backend=gpu?'WebGL 2':'Software';
    return { paint:ctx=>ctx.drawImage(c.canvas,0,0),stats:{backend,windows:6,depth,rearWallFraction:rear},
      metrics:['Back wall',(100*rear).toFixed(1)+'%','Renderer',backend] };
  }
  GameTricks.backFraction=backFraction;
  GameTricks.scenes.interiors=interiors;
})();
