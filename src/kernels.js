// Standalone numerical kernels. Load as a classic script or import for side effects.
(() => {
  'use strict';
  const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
  const mix = (a, b, t) => a + (b - a) * t;
  function random(seed) {
    let state = seed >>> 0;
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  // Shared kN friction circle for the grip and load experiments.
  function tyreGrip({longitudinal,lateral,load,mu}) {
    if(!Number.isFinite(load) || !Number.isFinite(mu) || load<0 || mu<0)
      throw new RangeError('Expected nonnegative load and friction');
    return limitGrip(longitudinal,lateral,mu*load);
  }
  // Either forces or accelerations, with the same units for both axes and the limit.
  function limitGrip(longitudinal,lateral,limit) {
    const request=Math.hypot(longitudinal,lateral);
    if(!Number.isFinite(longitudinal) || !Number.isFinite(lateral) ||
       !Number.isFinite(request) || !Number.isFinite(limit) || limit<0)
      throw new RangeError('Expected finite demand and a nonnegative limit');
    const scale=request>limit ? limit/request : 1;
    // Independent clamps model a common mistake when combining two axes.
    const boxX=clamp(longitudinal,-limit,limit), boxY=clamp(lateral,-limit,limit);
    return {limit,request,scale,fx:longitudinal*scale,fy:lateral*scale,
      delivered:request*scale,boxX,boxY,independent:Math.hypot(boxX,boxY)};
  }

  // One projected grid per ridge. Coarsen both axes, retaining the boundary.
  function ridgeGrid(distance, radius, full = false) {
    const stride = full ? 1 : distance <= radius ? 1 : distance <= 2 * radius ? 2 : 4;
    const columns = 256 / stride, rows = 16 / stride;
    return { stride, columns, rows, triangles: 2 * columns * rows };
  }

  // Walk from the surface towards the interior. Depth 0 means a high spot.
  // Interpolate the signed gap at the last pair of samples to reduce stair steps.
  function parallax(depth, u, v, du, dv, steps, hit = {}) {
    let gap = depth(u, v), layer = 0;
    let reads = 1;
    for (let i = 1; gap > 0 && i <= steps; i++) {
      layer = i / steps;
      const next = depth(u - layer * du, v - layer * dv) - layer;
      reads++;
      if (next <= 0) layer = (i - 1 + gap / (gap - next)) / steps;
      gap = next;
    }
    hit.u = u - layer * du;
    hit.v = v - layer * dv;
    hit.reads = reads;
    return hit;
  }

  // Integrate one corner with a prescribed road height. Positive y is up.
  function suspension({ rate, damping, bump }, dt = 1 / 240) {
    const steps=Math.round(4/dt);
    if(![rate,damping,bump,dt].every(Number.isFinite) || rate<=0 || damping<0 ||
       steps<1 || steps>1e6) throw new RangeError('Invalid spring or integration interval');
    const mass = 320, g = 9.81, k = rate * 1000;
    const c = 2 * damping * Math.sqrt(k * mass);
    const sag = mass * g / k;
    if(![k,c,sag].every(Number.isFinite)) throw new RangeError('Invalid spring constants');
    const samples = [];
    let y = 0, vy = 0, previous = 0;
    let maxRise = 0, peakLoad = 0;
    for (let i = 0; i <= steps; i++) {
      const t = i * dt;
      const road = bump / 100 * Math.sin(Math.PI * clamp((t - 0.6) / 0.4)) ** 2;
      const compression = sag + road - y;
      const load = compression <= 0 ? 0 : Math.max(0, k * compression + c * ((road - previous) / dt - vy));
      if(!Number.isFinite(load) || !Number.isFinite(y)) throw new RangeError('Unstable spring');
      samples.push({ t, road, y, load });
      maxRise = Math.max(maxRise, y);
      peakLoad = Math.max(peakLoad, load);
      vy += (load / mass - g) * dt;
      y += vy * dt;
      previous = road;
    }
    return { samples, maxRise, peakLoad, sag, c, mass, dt };
  }

  // Unit vector from surface to eye and unit outward normal.
  function reflection(eye, normal) {
    const d = 2 * (eye[0] * normal[0] + eye[1] * normal[1] + eye[2] * normal[2]);
    return normal.map((n, i) => n * d - eye[i]);
  }

  const bits = new Uint32Array(1), float = new Float32Array(bits.buffer);
  const methods = {
    classic: { name: 'Inverse sqrt · 0x5f3759df', ref: x => 1 / Math.sqrt(x) },
    lomont: { name: 'Inverse sqrt · 0x5f375a86', ref: x => 1 / Math.sqrt(x) },
    sqrt: { name: 'Square root · half exponent', ref: Math.sqrt },
    reciprocal: { name: 'Reciprocal · 0x7ef00000', ref: x => 1 / x }
  };
  // Positive normal binary32 input only. JS intermediates are binary64.
  // Round the estimate to binary32 after every refinement.
  function estimate(value, method = 'classic', passes = 1) {
    if (!Number.isInteger(passes) || passes < 0 || passes > 2) throw new RangeError('Expected 0, 1 or 2 steps');
    if (!Number.isFinite(value)) throw new RangeError('Expected positive normal float32');
    float[0] = value;
    const x = float[0];
    if (!(x >= 2 ** -126 && Number.isFinite(x))) throw new RangeError('Expected positive normal float32');
    const raw = bits[0];
    switch (method) {
      case 'classic': bits[0] = 0x5f3759df - (raw >>> 1); break;
      case 'lomont': bits[0] = 0x5f375a86 - (raw >>> 1); break;
      case 'sqrt': bits[0] = (raw >>> 1) + 0x1fc00000; break;
      // Scaling avoids negative encoded seeds near the top of the float32 range.
      case 'reciprocal': {
        if (x >= 2 ** 125) return Math.fround(estimate(x / 16, method, passes) / 16);
        bits[0] = 0x7ef00000 - raw;
        break;
      }
      default: throw new RangeError('Unknown method');
    }
    let y = float[0];
    for (let i = 0; i < passes; i++) {
      if (method === 'sqrt') y = Math.fround((y + x / y) / 2);
      else if (method === 'reciprocal') y = Math.fround(y * (2 - x * y));
      else y = Math.fround(y * (1.5 - 0.5 * x * y * y));
    }
    return y;
  }
  function sweep(method, passes, count = 4097) {
    let peak = 0, worstX = 1, sum = 0;
    const errors = new Float64Array(count);
    for (let i = 0; i < count; i++) {
      const x = Math.fround(1 + 3 * i / (count - 1));
      const error = estimate(x, method, passes) / methods[method].ref(x) - 1;
      if (Math.abs(error) > peak) { peak = Math.abs(error); worstX = x; }
      errors[i] = error;
      sum += error * error;
    }
    return { peak, worstX, rms: Math.sqrt(sum / count), errors };
  }
  globalThis.GameTricks = { clamp, mix, random, tyreGrip, limitGrip, ridgeGrid, parallax, suspension,
    reflection, methods, estimate, sweep };
})();
