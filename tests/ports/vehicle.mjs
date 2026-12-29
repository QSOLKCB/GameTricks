// Order FL, FR, RL, RR. Signed newtons, clockwise positive.
import {resultant,turnRun,stepDrift,case677,valveRun,pressureImpulse,raceGrip,flagGrip,loadCases} from './gametricks.mjs';

const zero={fx:0,fy:0};
const force=resultant([zero,{fx:-1000,fy:0},zero,zero]);
const p={speed:100,pedal:100,left:.28,right:.92,pair:false,transfer:true};
const a=turnRun(p,true).stats,b=turnRun({...p,left:p.right,right:p.left},true).stats;
const delta=stepDrift(a,turnRun(p,true,.0005).stats);
if(force.moment!==790 || !a.stopped || a.lateralM!==-b.lateralM ||
   a.distanceM.toFixed(2)!=='100.81' || Math.abs(delta.headingRad)>.02)
  throw new Error('Braking mismatch');
console.log('790 N·m clockwise, 100.81 m path, mirrored offsets');

const log=valveRun(case677,.001,'filtered');
const frozen=valveRun(case677,.0005,'filtered',JSON.parse(JSON.stringify(log.trace)));
if(frozen.extraTicks || Math.abs(log.stats.headingRad-frozen.stats.headingRad)>.00025)
  throw new Error('Frozen valve schedule mismatch');

// Build at 4/s from zero to 2% in 5 ms, then hold for 5 ms.
if(Math.abs(pressureImpulse(0,false,.02,.01)-.00015)>1e-15)
  throw new Error('Pressure integral mismatch');

const road=raceGrip(-17,0,1.14);
if(Math.abs(road.scale-.6315694117647058)>1e-12)
  throw new Error('Destination axle cap mismatch');
const wide=flagGrip(0,12,1,1,1.4),unit=flagGrip(0,12,1);
if(wide.scale<=unit.scale || wide.loadsKN.some((v,i)=>v!==unit.loadsKN[i]) ||
   Math.abs(wide.capacity-13.734)>1e-12) throw new Error('Flag Run mismatch');

const trace=valveRun(loadCases.c125).trace;
const solved=valveRun({...loadCases.c125,midLoad:true},.0005,'sampled',trace);
if(solved.stats.maxLoadErrorN>1e-8 || Math.abs(solved.stats.headingRad*180/Math.PI+40.74637)>.00001)
  throw new Error('Midpoint load mismatch');
