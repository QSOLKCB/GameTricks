// Metres. Round on a common light-space lattice before cropping the atlas.
import {snapCentre,shadowPose,measureShadows,edgeScore} from './gametricks.mjs';

const p={frame:42,path:'turn',travel:.85,count:3,size:128};
const s=measureShadows(p,true);
const edge=[0,0,1,1];
if(snapCentre(.31,.2)!==.4 || shadowPose(63,.85,'turn').pan!==0 ||
   s.changed!==41 || s.crossings!==813 || s.mapBytes!==196608 ||
   edgeScore(edge,edge,4).f1!==1) throw new Error('Cascade mismatch');
console.log('41 changes at 813 crossings, 196608 bytes');
