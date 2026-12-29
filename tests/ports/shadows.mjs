// Metres. Round on a common light-space lattice before cropping the atlas.
import {snapCentre,shadowPose,shadowPair,scoreShadows,measureShadows,edgeScore,projectedBands} from './gametricks.mjs';

const p={frame:42,path:'turn',travel:.85,count:3,size:128};
const s=measureShadows(p,true);
const edge=[0,0,1,1];
if(snapCentre(.31,.2)!==.4 || shadowPose(63,.85,'turn').pan!==0 ||
   s.changed!==41 || s.crossings!==813 || s.mapBytes!==196608 ||
   edgeScore(edge,edge,4).f1!==1) throw new Error('Cascade mismatch');
console.log('41 changes at 813 crossings, 196608 bytes');

// Keep the 60 cm atlas margin and narrow only the blend weights.
const atlas=shadowPair({...p,frame:43,blend:true});
const hard=scoreShadows({...atlas,overlap:0});
const soft=scoreShadows({...atlas,overlap:.15});
if(hard.crossDelta!==39 || soft.crossDelta.toFixed(2)!=='35.95') throw new Error('Blend mismatch');
const maps=[{dx:.2,dz:.3},{dx:.5,dz:.4}];
if(projectedBands(maps,{sin:0,cos:1})[0]!==.2) throw new Error('Depth projection mismatch');
const fixed=measureShadows({...p,matched:true,blend:true,band:'median'});
if(fixed.splitWidthsM.some((v,i)=>v!==fixed.previousWidthsM[i])) throw new Error('Median moved');
