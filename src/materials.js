(() => {
  'use strict';
  const { W, H, surface, random, parallax, mix, clamp, stone, reflection, gradient, glow, poly } = GameTricks;
  const tau = Math.PI * 2;

  // Build a repeating machined panel with an emissive stripe, studs and a recessed seam.
  function panel() {
    const n = 256, values = new Float32Array(n*n), pixels = new Uint8ClampedArray(n*n*4);
    const rng = random(500);
    function at(x, y) { return (x & 255) + ((y & 255) << 8); }
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const a = Math.abs(x-128), b = Math.abs(y-128);
        const d = Math.min(118-a, 118-b, (207-a-b)*.707);
        const screw = Math.hypot(a-86, b-86);
        const slot = Math.min(78-a, 66-b, (124-a-b)*.707);
        let z = .93 - .62 * clamp(d / 11) - .22 * clamp(slot / 6);
        if (d>16 && d<21) z += .14;
        if (slot>9 && slot<13) z += .1;
        if (screw < 9) z = screw<6 ? .23 : .44;
        if (b>84 && b<95 && a<43) z = .48;
        values[at(x,y)] = z;
      }
    }
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const i = at(x,y), z = values[i];
        const dx = (values[at(x+1,y)] - values[at(x-1,y)]) * 8;
        const dy = (values[at(x,y+1)] - values[at(x,y-1)]) * 8;
        const light = clamp((.38+dx+.65*dy) / Math.hypot(dx,dy,1));
        const grain = 9*(rng()-.5) + 2*Math.sin(y*1.75);
        const lum = (1-z) * (.17+light*1.3) + grain/155;
        const paint = z<.2;
        const hot = z === Math.fround(.48);
        pixels[i*4] = hot ? 255 : 12 + lum * (paint ? 217 : 104);
        pixels[i*4+1] = hot ? 217 : 16 + lum * (paint ? 85 : 118);
        pixels[i*4+2] = hot ? 92 : 22 + lum * (paint ? 34 : 139);
        pixels[i*4+3] = 255;
      }
    }
    const address = (u,v) => at(Math.floor(u*n),Math.floor(v*n));
    return { depth: (u,v) => values[address(u,v)], address, pixels };
  }
  let tile;
  function relief(p, flat = false, preview = false) {
    tile ??= panel();
    const w = preview ? 300 : 960, h = Math.round(w*H/W);
    const c = surface(w,h), frame = c.createImageData(w,h);
    const out = frame.data, hit = {};
    const radians = p.angle * Math.PI / 180;
    const displacement = flat ? 0 : Math.tan(radians) * p.depth / 100;
    let reads = 0;
    for (let y = 0; y < h; y++) {
      const py = y/h-.5, perspective = 1/(1+py*.85*Math.sin(radians));
      for (let x = 0; x < w; x++) {
        const a = (x/w-.5)*4.3*perspective, b = py * 2.51 * perspective / Math.cos(radians);
        const u = .92*a+.392*b+.49, v = .92*b-.392*a+.48;
        let index;
        if (displacement) {
          parallax(tile.depth,u,v,-.392*displacement,-.92*displacement,p.layers,hit);
          index = tile.address(hit.u,hit.v);
          reads += hit.reads;
        } else index = tile.address(u,v);
        const intensity = 1.1-.55*(py*py+(.5-x/w)**2) + .23*Math.sin(u+v*.77);
        const pos = 4*(y*w+x);
        for(let j=0;j<3;j++) out[pos+j] = tile.pixels[index*4+j]*intensity;
        out[pos+3]=255;
      }
    }
    c.putImageData(frame,0,0);
    return { paint: ctx => ctx.drawImage(c.canvas,0,0,W,H),
      stats: { width:w, height:h, depthReads:reads, readsPerPixel:reads/(w*h) },
      metrics: ['Depth reads / px',(reads/(w*h)).toFixed(2),'Plane','2 tris'] };
  }

  function texture(p, base = false, preview = false) {
    const recipe = { v:1, seed:p.seed, size:preview ? 128 : +p.size, bands:p.bands, warp:base ? 0 : p.warp };
    const start = performance.now();
    const data = stone(recipe);
    const elapsed = performance.now()-start;
    const n = recipe.size, c = surface(n,n);
    c.putImageData(new ImageData(data,n,n),0,0);
    const bytes = new TextEncoder().encode(JSON.stringify(recipe)).byteLength;
    function paint(ctx) {
      const scale = p.repeat ? 350 : 700;
      ctx.save();
      ctx.translate((W-scale)/2,0);
      ctx.scale(scale/n,scale/n);
      ctx.fillStyle = ctx.createPattern(c.canvas,'repeat');
      ctx.fillRect(-W*n/scale,0,2*W*n/scale,H*n/scale);
      ctx.restore();
    }
    return { paint, tile:c.canvas, stats:{ recipe, recipeBytes:bytes, rgbaBytes:data.byteLength, generationMs:elapsed },
      metrics:['Recipe',bytes+' B','Raw RGBA',data.byteLength/1024+' KiB'] };
  }

  // Synthetic equirectangular studio. Draw three copies so blur crosses the longitude seam.
  function studio(roughness) {
    const c = surface(1024,512);
    c.fillStyle = gradient(c,0,512,[[0,'#080f20'],[.35,'#324174'],[.47,'#d9817c'],[.5,'#ffdbac'],
      [.501,'#1b1929'],[.62,'#555168'],[1,'#0c0f16']]);
    c.fillRect(0,0,1024,512);
    for (let i=0;i<8;i++) {
      const x = i*128;
      c.fillStyle = i%2 ? '#101626' : '#080d1c';
      c.fillRect(x,192+Math.sin(i*3.52)*44,103,95);
      c.fillStyle = i%2 ? '#ffad66' : '#91dfff';
      for (let j=0;j<4;j++) c.fillRect(x+9+5*j,152,3,105);
      glow(c,x+19,189,57,i%2?'#ff653a80':'#258bff83');
      c.fillStyle = '#f4f8ff';
      c.fillRect(x+30,91,78,18);
      c.fillStyle = '#2a2739';
      c.fillRect(x+51,250,8,262);
      poly(c,null,[x+35,259,x+73,275,x+110,259],i%2?'#ffaa79':'#67ceff',3);
    }
    for(let i=0;i<6;i++) {
      c.fillStyle='#181a2b';
      c.fillRect(0,300+30*i,1024,2);
    }
    const blur = surface(1024,512);
    blur.filter = 'blur('+(roughness*.2)+'px)';
    for(let i=-1;i<=1;i++) blur.drawImage(c.canvas,i*1024,0);
    return blur.getImageData(0,0,1024,512).data;
  }

  function probe(p, frozen = false, preview = false) {
    const w = preview ? 300 : 900, h = Math.round(w*H/W);
    const c = surface(w,h), image = c.createImageData(w,h), rgba = image.data;
    const env = studio(p.roughness);
    const yaw = p.yaw / 360;
    let lookups = 0;
    const sample = (lon,lat) => 4*((Math.floor(1024*lon)&1023) + 1024*clamp(Math.floor(lat*512),0,511));
    for(let j=0;j<h;j++) {
      for(let i=0;i<w;i++) {
        const pos = (j*w+i)*4;
        const x = (i-w*.5)/(h*.344), y = (h*.46-j)/(h*.344), r2 = x*x+y*y;
        let a, gain, edge = 0;
        if (r2 <= 1) {
          const z = Math.sqrt(1-r2);
          const [rx,ry,rz] = reflection([0,0,1],[x,y,z]);
          a = sample(.5+Math.atan2(rx,rz)/tau+(frozen?0:yaw),.5-Math.asin(clamp(ry,-1,1))/Math.PI);
          gain = p.reflectivity/100;
          edge = (1-z)**3 * 133 + (1-gain)*(35+88*Math.max(0,y-x*.4));
          lookups++;
        } else {
          a = sample(.5+(i/w-.5)*.32+yaw,.51+(j/h-.5)*.35);
          gain = (.74-.056*r2) * (1-.91*Math.exp(-1.7*x*x-50*(y+1.03)**2));
        }
        for(let k=0;k<3;k++) rgba[pos+k] = env[a+k]*gain+edge;
        rgba[pos+3] = 255;
      }
    }
    c.putImageData(image,0,0);
    return { paint:ctx=>ctx.drawImage(c.canvas,0,0,W,H), stats:{ sphereSamples:lookups, width:w,height:h, yaw:p.yaw },
      metrics:['Sphere pixels', lookups.toLocaleString('en-US'),'Reads / hit','1'] };
  }
  Object.assign(GameTricks.scenes,{ relief, texture, probe });
})();
