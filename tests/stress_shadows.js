// Optional full-resolution pass. Run with bun tests/stress_shadows.js.
import '../src/kernels.js';
import '../src/draw.js';
import '../src/cascades.js';
import '../src/shadow-path.js';

const {measureShadows,random}=GameTricks, rng=random(922);
let total=0;
for(let i=0;i<1024;i++) {
  const p={frame:Math.floor(rng()*64),path:['turn','still','turn','pan'][i%4],yaw:Math.floor(rng()*91),
    fit:rng()<.5?'fixed':'tight',travel:Math.round(28*rng())/20,size:[32,64,128,256][Math.floor(rng()*4)],
    count:1+Math.floor(rng()*4),blend:rng()<.5,filter:rng()<.5};
  const s=measureShadows(p,true);
  const r=measureShadows(p,false);
  if(!Number.isFinite(s.shimmer+r.shimmer+s.mae+r.mae+s.edges.f1+r.edges.f1) ||
     s.floorPixels!==s.pixels+s.excluded || r.pixels!==s.pixels || s.crossings!==r.crossings ||
     s.depthReads!==r.depthReads || s.crossChanged>s.changed || s.changed>s.pixels ||
     s.crossChanged>s.crossings || (p.path==='still' && (s.shimmer || r.shimmer || s.excluded)) ||
     (p.fit==='fixed' && !p.blend && s.changed!==s.crossChanged))
    throw new Error(JSON.stringify({p,s,r}));
  total+=s.floorPixels+r.floorPixels;
}
console.log('1,024 paired frames passed. Floor samples',total);
