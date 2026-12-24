(() => {
  'use strict';
  const { W, H, surface, gradient, poly, disk, label, methods, estimate, sweep } = GameTricks;
  const percent = n => Number((n*100).toPrecision(4)) + '%';
  function maths(p, compare = false) {
    const c = surface();
    const { peak, worstX, rms, errors } = sweep(p.method,p.passes);
    const seed = compare ? sweep(p.method,0) : null;
    const x = Math.fround(p.x), exact = methods[p.method].ref(x);
    const approx = estimate(x,p.method,p.passes);
    const bound = (seed ? seed.peak : peak) * 1.12;
    const chartX = input => 177 + (input-1)*313;
    const chartY = err => 353 - err/bound * 195;
    c.fillStyle = gradient(c,0,H,[[0,'#1e2237'],[1,'#0c101b']]);
    c.fillRect(0,0,W,H);
    label(c,'SIGNED RELATIVE ERROR',74,87,'#c1c7d0',21);
    label(c,'●  '+p.passes+' Newton '+(p.passes===1?'step':'steps'),1111,87,'#caff69',22,'right');
    if (seed) label(c,'– –  Seed',782,87,'#f9a376',22,'right');
    for(let j=-2;j<=2;j++) {
      const value = bound*j/2, y = chartY(value);
      poly(c,null,[177,y,1116,y], j===0 ? '#a0b0cd88' : '#a0b0cd33',1.4);
      label(c,percent(value),154,y+6,'#b0bac9',18,'right');
    }
    for(let j=0;j<=12;j++) {
      const v = 1 + j*.25, screenX = chartX(v);
      poly(c,null,[screenX,158,screenX,548],'#b1bdd326',1.3);
      if(j%2===0) label(c,v.toFixed(1),screenX,580,'#aebccc',19,'center');
    }
    function trace(values, stroke, shade) {
      const coords = [];
      for(let i=0;i<values.length;i++) coords.push(chartX(1+3*i/(values.length-1)),chartY(values[i]));
      if(shade) poly(c,'#bdff5613',[177,353,...coords,1116,353]);
      poly(c,null,coords,stroke,shade ? 3.8 : 2.7);
    }
    if (seed) {
      c.setLineDash([11,7]);
      trace(seed.errors,'#ffa572',false);
      c.setLineDash([]);
    }
    trace(errors,'#caff69',true);
    const sx = chartX(x);
    poly(c,null,[sx,137,sx,548],'#e2e8f2ad',1.8);
    disk(c,sx,chartY(approx/exact-1),8,'#fafdfb');
    label(c,'x = '+x.toFixed(3),sx,126,'#f2f5fd',21,'center');
    label(c,'Reference  '+exact.toPrecision(9),145,632,'#c4cbdb',21);
    label(c,'Estimate  '+approx.toPrecision(9),1096,632,'#caff69',21,'right');
    return { paint: ctx => ctx.drawImage(c.canvas,0,0), stats:{
      sampleCount:errors.length, domain:[1,4], peakAbsoluteRelativeError:peak, worstX, rmsRelativeError:rms,
      x, exact, estimate:approx, signedRelativeError:approx/exact-1 },
      metrics:['Peak error',percent(peak),'RMS error',percent(rms)] };
  }

  // Warm both paths, alternate order, retain checksums. Includes JS call and guard costs.
  async function benchmark({ method, passes }) {
    const count = 262144, ref = methods[method].ref;
    const values = Float32Array.from({length:count},(_,i)=>1+3*(i%4097)/4096);
    function time(fn) {
      let sum = 0;
      const start = performance.now();
      for (let i=0;i<count;i++) sum += fn(values[i]);
      return { ms:performance.now()-start, sum };
    }
    const paths = [x=>Math.fround(ref(x)),x=>estimate(x,method,passes)];
    const rounds = [[],[]];
    paths.forEach(time);
    for (let i=0;i<8;i++) {
      await new Promise(resolve=>setTimeout(resolve,0));
      for (const index of [i%2,1-i%2]) rounds[index].push(time(paths[index]));
    }
    const median = r => {
      const ms = r.map(s=>s.ms).sort((a,b)=>a-b);
      return (ms[3]+ms[4])/2;
    };
    return { count, reference:rounds[0], approximation:rounds[1],
      medianReferenceMs:median(rounds[0]), medianApproximationMs:median(rounds[1]) };
  }
  GameTricks.scenes.maths = maths;
  GameTricks.benchmark = benchmark;
})();
