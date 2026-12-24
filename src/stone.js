(() => {
  'use strict';
  const { random, mix, clamp } = GameTricks;
  function periodicNoise(seed) {
    const rng = random(seed);
    const field = Float32Array.from({ length: 65536 }, rng);
    const smooth = t => t * t * (3 - 2 * t);
    return (u, v, repeat) => {
      const x = (u - Math.floor(u)) * repeat, y = (v - Math.floor(v)) * repeat;
      const a = Math.floor(x), b = Math.floor(y);
      const ax = (a + 1) % repeat, by = (b + 1) % repeat;
      const tx = smooth(x - a), ty = smooth(y - b);
      return mix(mix(field[a + b * 256], field[ax + b * 256], tx),
                 mix(field[a + by * 256], field[ax + by * 256], tx), ty);
    };
  }

  // Sample a toroidal field. Every frequency is integral, including the warp.
  function stone({ seed, size, bands, warp }) {
    const noise = periodicNoise(seed);
    const palette = [[5,26,38],[9,64,70],[20,119,109],[79,198,154],
      [181,245,185],[227,164,80],[148,82,27],[14,51,52]];
    const data = new Uint8ClampedArray(size*size*4);
    function fbm(u, v) {
      let a = .5, z = 0;
      for (let n = 4; n <= 128; n *= 2) {
        z += noise(u, v, n) * a;
        a *= .5;
      }
      return z;
    }
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size, v = y / size, offset = (y * size + x) * 4;
        const f = fbm(u,v);
        const w = warp / 100;
        const z = fbm(u + w * f, v + w * noise(u, v, 4) * .43);
        const wave = .5 + .5 * Math.sin(bands * z * 6.283185);
        const vein = clamp((.64 * wave ** 2 + .8 * z - .22) * .96, 0, .99999);
        const index = Math.floor(vein * 7), t = vein * 7 - index;
        const grain = (noise(u, v, 256) - .5) * 16;
        for (let i = 0; i < 3; i++) data[offset+i] = mix(palette[index][i], palette[index+1][i], t) + grain;
        data[offset+3] = 255;
      }
    }
    return data;
  }
  Object.assign(GameTricks,{ periodicNoise, stone });
})();
