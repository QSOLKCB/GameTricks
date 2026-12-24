(() => {
  'use strict';
  const { W, H, mix, random, clamp, ridgeGrid, surface, gradient, disk, glow, poly } = GameTricks;
  const sun = 425, water = 497;
  const distances = [2400, 1450, 820, 450, 180];
  const profiles = [
    [230, 196, 221, 209, 275, 295, 267, 232, 245, 158, 218, 193, 247, 205, 205],
    [187, 144, 244, 272, 317, 342, 303, 277, 225, 274, 236, 205, 129, 196, 230],
    [221, 178, 239, 203, 313, 363, 389, 356, 336, 279, 281, 245, 208, 155, 245],
    [240, 260, 307, 341, 365, 411, 427, 394, 379, 346, 312, 332, 260, 278, 285],
    [312, 318, 372, 405, 431, 471, 478, 472, 458, 415, 383, 380, 357, 327, 320]
  ];
  const rgb = a => 'rgb(' + a.join(',') + ')';
  const blend = (a, b, t) => a.map((v, i) => Math.round(mix(v, b[i], clamp(t))));
  function height(profile, x, seed) {
    const a = clamp((x + 100) / 1400) * (profile.length - 1);
    const i = Math.floor(a);
    let y = mix(profile[i], profile[i + 1] ?? profile[i], a - i);
    for (let j = 0; j < 5; j++) {
      y += 13 * Math.sin(x * 0.054 * 2.1 ** j + seed * (j + 2)) * 0.59 ** j;
    }
    return y;
  }

  function sky() {
    const c = surface(), rng = random(137);
    c.fillStyle = gradient(c, 0, water, [[0,'#274365'],[.22,'#74789b'],[.44,'#ed9280'],[.66,'#ffbb6d'],[1,'#fff6bf']]);
    c.fillRect(0, 0, W, H);
    glow(c, sun, 212, 347, '#ffb64d');
    for (let i = 0; i < 145; i++) {
      const x = rng() * W, y = 108 + rng() * 194, w = 8 + rng() ** 3 * 270;
      c.fillStyle = rng() > .3 ? '#ffe4b836' : '#ba6e7b36';
      c.beginPath();
      c.ellipse(x, y, w, 0.35 + rng() ** 2 * 3.7, -.02, 0, 7);
      c.fill();
    }
    for (let i = 0; i < 135; i++) disk(c, rng() * W, rng() * 125, rng() * 1.4, '#ffeac883');
    glow(c, sun, 224, 149, '#fff78cbb');
    disk(c, sun, 224, 53, '#fff7c9');
    for (let i = 0; i < 8; i++) {
      c.fillStyle = '#ffce8a8a';
      c.fillRect(sun - 85 + rng() * 88, 245 + rng() * 32, 68 + rng() * 75, 1 + rng() * 4);
    }
    return c.canvas;
  }

  function pine(c, x, y, h, colour, rng) {
    const w = h * (.105 + .069 * rng());
    c.fillStyle = colour;
    c.fillRect(x - w * .064, y - h * .82, w * .128, h * .84);
    const n = h > 50 ? 24 : 8;
    c.beginPath();
    c.moveTo(x, y - h);
    for (const side of [-1, 1]) {
      for (let j = 1; j <= n; j++) {
        const t = j / n, a = y - h + t * h * .9;
        const b = side * w * (.12 + t * .93) * (.62 + .49 * rng());
        c.lineTo(x + b * .48, a - h * .05);
        c.lineTo(x + b, a);
        c.lineTo(x + b * .65, a - h * .008);
        c.lineTo(x + b * .85, a + h * .018);
        c.lineTo(x + b * .25, a - rng() * h * .06);
      }
      c.lineTo(x, y - h * .1);
      c.lineTo(x, y - h);
    }
    c.fill();
  }

  // Tessellate the same silhouette function at three different sample rates.
  function ridge(index, p, full) {
    const grid = ridgeGrid(distances[index], p.radius, full);
    const { columns, rows } = grid;
    const c = surface(W + 200), rng = random(8001 + index);
    c.translate(100, 0);
    const haze = p.haze / 100;
    const fog = [[255,182,132],[230,144,128],[179,114,128],[115,91,125],[53,68,96]][index];
    const base = blend([23,34,56], fog, haze);
    const treeColour = rgb(blend([13,27,42], fog, haze * .92));
    const vertices = [];
    for (let row = 0; row <= rows; row++) {
      const line = [], v = row / rows;
      for (let i = 0; i <= columns; i++) {
        const u = i / columns * 1400 - 100;
        const x = u + v * 32 * Math.sin(u * .031 + index) + v * ((u - sun) / 14);
        const y = mix(height(profiles[index], u, index) + index * 1.2, water + 16, v);
        line.push([x, y]);
      }
      vertices.push(line);
    }
    const edge = vertices[0].flat();
    poly(c, rgb(base), [...edge, 1300, water + 40, -100, water + 40]);
    let drawn = 0;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < columns; i++) {
        const a = vertices[j][i], b = vertices[j][i + 1];
        const d = vertices[j + 1][i], e = vertices[j + 1][i + 1];
        const facing = (a[1] - b[1]) * Math.sign(a[0] - sun);
        const light = clamp(.14 + facing / (b[0] - a[0]) * .48);
        const snow = clamp((246 - a[1] + 18 * Math.sin(i * 1.7)) / 55);
        const lit = blend(base, [255,197,148], light * (.19 + .61 * snow) * (1 - j / rows));
        const colour = blend(lit, [252,164,134], haze * (j / rows) ** 2 * .47);
        const outline = p.wire ? '#deffb799' : null;
        poly(c, rgb(colour), [...a, ...b, ...d], outline, .8);
        poly(c, rgb(blend(colour, base, .31)), [...b, ...e, ...d], outline, .8);
        drawn += 2;
      }
    }
    if (index >= 3) {
      for (let n = 0; n < 1000; n++) {
        const z = rng() * columns, i = Math.floor(z);
        const x = mix(vertices[0][i][0], vertices[0][i+1][0], z-i);
        const y = mix(vertices[0][i][1], vertices[0][i+1][1], z-i);
        const h = (index === 4 ? 4 : 2) * (1 + 4 * rng() ** 2);
        pine(c, x, y + 2, h, treeColour, rng);
      }
    }
    return { image: c.canvas, drawn };
  }

  function lookout(c, x, y) {
    c.save();
    c.translate(x, y);
    const ink = '#171b2b', edge = '#ed8854';
    const beam = (pts, w = 3, col = ink) => poly(c, null, pts, col, w);
    for (const side of [-1,1]) {
      beam([side*26,-96,side*36,10], 7);
      beam([side*25,-89,side*-34,-7], 4);
      beam([side*28,-56,side*42,-53,side*24,-21], 4);
    }
    for (let t=0; t<10; t++) beam([-39+t*5,-53-t*4, -26+t*5,-53-t*4], 2);
    beam([-30,-51,30,-51],6);
    beam([-54,-95,55,-95],7);
    beam([-54,-111,54,-111],2);
    for (let i = -54; i <= 54; i+=9) beam([i,-111,i,-95], 1.7);
    c.fillStyle=ink;
    c.fillRect(-37,-133,74,35);
    for (let i=0; i<8; i++) {
      c.fillStyle = i<5 ? '#ffba63' : '#bd5642';
      c.fillRect(-34+9*i,-131,7,14);
    }
    poly(c, ink, [-47,-133,-17,-149,22,-149,47,-133]);
    beam([-47,-134,-17,-150,22,-150],2,edge);
    beam([-35,-97,-35,-132],2,edge);
    beam([14,-147,14,-200],2);
    beam([7,-178,22,-178],1.6);
    beam([14,-190,-8,-146],1);
    beam([-18,-143,-18,-164],4);
    disk(c,14,-200,2.8,'#ff4629');
    glow(c,14,-200,14,'#ff3424a8');
    glow(c,-13,-125,35,'#ff8c3a66');
    for (let n=0; n<2; n++) {
      c.beginPath();
      c.moveTo(36,-102+n*7);
      c.quadraticCurveTo(189,1+n*9,369,-75+n*7);
      c.strokeStyle=ink;
      c.lineWidth=1.4;
      c.stroke();
    }
    c.restore();
  }

  function shore() {
    const c = surface(W+200), rng = random(8843);
    c.translate(100,0);
    const bank = [490,510,546,604,652,696,650,603,565,512,474,478,497,465,442];
    const land = x => height(bank, x, 5) + Math.sin(x/36)*8;
    const line = [];
    for (let x=-100;x<=1300;x+=4) line.push(x,land(x));
    poly(c, '#202035', [...line,1300,H,-100,H]);
    for (let i=0; i<430; i++) {
      const x = rng()*1400-100, y = land(x);
      if (x<800 || x>985) {
        pine(c,x,y+9,12+(rng()**2)*(x<350||x>1030 ? 127 : 53),'#202034',rng);
      }
      if (x > 580) {
        const r = 12+rng()*54;
        poly(c, '#31263b', [x,y,x+r*.7,y-6,x+r,y+8,x+r*.22,y+r]);
      }
    }
    lookout(c, 903, 483);
    const tiles = [552,595,660,701,732,772,766,710,656,597,548,550,527,520,528];
    for (let i=0; i<700; i++) {
      const x = rng()*1400-100, y = height(tiles,x,0);
      pine(c,x,y+54,62+rng()**2*130,'#111929',rng);
    }
    for(const x of [-20,38,119,196,1056,1135,1212]) {
      pine(c,x,H+45,231 + rng()*244,'#0b1321',rng);
    }
    return c.canvas;
  }

  const range = p => ({ radius:p.radius, haze:p.haze, wire:p.wire });
  let backdrop, bank;
  function landscape(p, full = false) {
    backdrop ??= sky();
    bank ??= shore();
    const layers = distances.map((_, i) => ridge(i, range(p), full));
    const triangles = layers.reduce((sum, layer) => sum + layer.drawn, 0);
    const total = distances.reduce((sum, d) => sum + ridgeGrid(d, p.radius, true).triangles, 0);
    const lake = surface();
    lake.fillStyle = gradient(lake,water,H,[[0,'#f5af8c'],[.5,'#9d7486'],[1,'#374061']]);
    lake.fillRect(0, water, W, H-water);
    const rng = random(123);
    for (let i=0; i<1850; i++) {
      const x=rng()*W, y=water+rng()*(H-water);
      lake.fillStyle=Math.abs(x-sun)<90*rng() ? '#ffde93cc' : (rng()<.5 ? '#542f5133':'#ffd1a54a');
      lake.fillRect(x,y,rng()*46,1+rng());
    }
    function paint(c, time) {
      c.drawImage(backdrop,0,0);
      const pan = Math.sin(time*.32)*p.travel;
      layers.forEach((layer, i) => {
        c.drawImage(layer.image,-100+pan*(.035+.16*i),0);
      });
      c.drawImage(lake.canvas,0,0);
      for(let i=0;i<28;i++) {
        c.fillStyle='#fff6b698';
        c.fillRect(sun + 65*Math.cos(i*2.7+time*.54),water+4+i*4.5,3+17*(1+Math.sin(time*2+i)),1.6);
      }
      c.drawImage(bank,-100+pan,0);
      for(let i=0;i<7;i++) {
        const x=(563+i*24+time*11)%1440-40, y=151+Math.sin(i*35)*18+i*3;
        const dy=Math.sin(time*4+i)*3.3-3;
        poly(c,null,[x-7,y+dy,x-2,y-2,x,y,x+3,y-3,x+7,y+dy],'#3d3447',1.9);
      }
    }
    return { paint, stats: { triangles, fullTriangles:total, reduction: 1-triangles/total },
      metrics: ['Triangles', triangles.toLocaleString('en-US'), 'Saved', (100*(1-triangles/total)).toFixed(1)+'%'] };
  }
  GameTricks.scenes.alpine = landscape;
})();
