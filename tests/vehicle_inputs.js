import '../src/kernels.js';

// Keep the PR #9 case order, including pedal-only cases and unfinished runs.
export const seed=26003,count=1000;
export function* vehicleInputs(slider=false) {
  const rng=GameTricks.random(seed);
  for(let i=0;i<count;i++) {
    const p={speed:30+100*rng(),pedal:100*rng(),left:.1+1.1*rng(),right:.1+1.1*rng(),
      transfer:!!(i&1),pair:!!(i&2)};
    if(slider) {
      p.speed=Math.round(p.speed/5)*5;
      p.pedal=Math.round(p.pedal/5)*5;
      p.left=+p.left.toFixed(2);
      p.right=+p.right.toFixed(2);
    }
    yield {i,p,abs:!!(i&4)};
  }
}
