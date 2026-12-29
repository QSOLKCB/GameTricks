// Keep the hard and blended samples on the very same depth arrays.
import '../src/kernels.js';
import '../src/cascades.js';
import '../src/shadow-path.js';

const {shadowPair,scoreShadows}=GameTricks;
const settings={path:'turn',travel:.85,count:3,fit:'fixed',filter:false,matched:true};

export function passesSplit(hard,blend) {
  return blend.peak<hard.peak && blend.shimmer<=hard.shimmer && blend.edgeF1>=hard.edgeF1;
}

export function passesProjection(hard,blend) {
  return passesSplit(hard,blend) && blend.mae<=hard.mae;
}

function trial(size,yaw,projected=false) {
  const empty=()=>({peak:0,frame:0,shimmer:0,edgeF1:0,mae:0,meanReads:0,changes:0});
  const hard=empty(),blend=empty();
  const variants=[.25,.5,1].map(fraction=>({fraction,...empty(),minM:Infinity,maxM:0}));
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
    if(projected) for(const row of variants) {
      const s=scoreShadows({...pair,overlap:.6,fraction:row.fraction});
      add(row,s);
      row.minM=Math.min(row.minM,...s.splitWidthsM);
      row.maxM=Math.max(row.maxM,...s.splitWidthsM);
    }
  }
  if(projected) {
    for(const row of variants) row.pass=passesProjection(hard,row);
    return {size,yaw,hard,blend,variants};
  }
  return {size,yaw,hard,blend,pass:passesSplit(hard,blend)};
}

if(import.meta.main) {
  const projected=Bun.argv.includes('--projected');
  const rows=[32,64,256].flatMap(n=>[15,45,90].map(yaw=>trial(n,yaw,projected)));
  const control=trial(128,32,projected);
  const result={settings,frames:64,marginM:.6,halfWidthM:.15,control,rows};
  if(projected) result.passedFractions=control.variants.filter((v,i)=>
    v.pass && rows.every(r=>r.variants[i].pass)).map(v=>v.fraction);
  else result.pass=rows.every(r=>r.pass);
  console.log(JSON.stringify(result,null,2));
}
