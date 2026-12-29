// Keep the hard and blended samples on the very same depth arrays.
import '../src/kernels.js';
import '../src/cascades.js';
import '../src/shadow-path.js';

const {shadowPair,scoreShadows}=GameTricks;
const settings={path:'turn',travel:.85,count:3,fit:'fixed',filter:false,matched:true};

export function passesSplit(hard,blend) {
  return blend.peak<hard.peak && blend.shimmer<=hard.shimmer && blend.edgeF1>=hard.edgeF1;
}

function trial(size,yaw) {
  const empty=()=>({peak:0,frame:0,shimmer:0,edgeF1:0,mae:0,meanReads:0,changes:0});
  const hard=empty(),blend=empty();
  function add(r,s) {
    if(s.crossDelta>r.peak) { r.peak=s.crossDelta; r.frame=s.frame; }
    r.shimmer+=s.shimmer/64;
    r.edgeF1+=s.edges.f1/64;
    r.mae+=s.mae/64;
    r.meanReads+=s.depthReads/64;
    r.changes+=s.changed;
  }
  for(let frame=0;frame<64;frame++) {
    const pair=shadowPair({...settings,size,yaw,frame,blend:true});
    if(pair.overlap!==.15) throw new Error('Expected 15 cm half-width');
    add(hard,scoreShadows({...pair,overlap:0}));
    add(blend,scoreShadows(pair));
  }
  return {size,yaw,hard,blend,pass:passesSplit(hard,blend)};
}

if(import.meta.main) {
  const rows=[32,64,256].flatMap(n=>[15,45,90].map(yaw=>trial(n,yaw)));
  console.log(JSON.stringify({settings,frames:64,marginM:.6,halfWidthM:.15,
    control:trial(128,32),rows,pass:rows.every(r=>r.pass)},null,2));
}
