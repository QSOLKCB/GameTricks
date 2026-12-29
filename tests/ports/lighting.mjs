// Minimum valid gaps in metres. Infinity means no candidate. 1 means blocked.
import {thicknessSweep,depthHit,lookupProbe} from './gametricks.mjs';

const row=thicknessSweep([.05,.06,Infinity],[0,1,1])[0];
const view={width:2,height:1,scale:1,id:[1,2],depth:[1,.75]};
const hit=depthHit(view,0,1,0,0,1,1,.25,.012);
// Opposite room, unit direction towards -X, 4 m reach. Skip the lookup.
const dark=lookupProbe('local',true,0,1,0,-1,0,0,4);
if(row.thickness!==.05 || row.missed!==2 || row.falseHits!==1 || hit!==1 || dark!==null)
  throw new Error('Lighting mismatch');
console.log('2 misses, 1 false hit at 0.05 m, opposite room skipped');
