import { test, expect } from 'bun:test';
import '../src/kernels.js';
import '../src/draw.js';
import '../src/cascades.js';
import '../src/shadow-path.js';

import {passesSplit} from './qualify_splits.js';
const {shadowPose,shadowPair,measureShadows,scoreShadows,edgeScore,snapCentre,
  viaduct:{boxes},random,casterDepth,mapShadow}=GameTricks;
const pan={frame:3,travel:.85,count:3,size:'128'};
const turn={...pan,path:'turn',frame:42};

test('the historical pan and Lab 18 floor reference survive the new scoring pass',()=>{
  for(const snap of [false,true]) {
    const s=measureShadows(pan,snap);
    expect(s.pixels).toBe(131940);
    expect(s.excluded).toBe(660);
    expect(s.changed).toBe(snap?0:2668);
    expect(s.shimmer).toBe(s.changed/s.pixels);
    expect(s.mae).toBe((snap?2007:2154)/132600);
    expect(s.mapBytes).toBe(196608);
    expect(s.depthReads).toBe(264540);
    const filtered=measureShadows({...pan,filter:true},snap);
    expect(filtered.changed).toBe(snap?0:12780);
    expect(filtered.depthReads).toBe(4*s.depthReads);
  }
});

test('hold, lateral leg, turn, exact return and out-of-order replay',()=>{
  const pose=i=>shadowPose(i,.85,'turn');
  expect(pose(8)).toEqual(pose(0));
  expect(pose(11)).toEqual(shadowPose(3,.85));
  expect(pose(40).degrees).toBe(32);
  expect(pose(63)).toEqual(pose(0));
  const a=measureShadows(turn);
  expect(a.crossings).toBe(813);
  expect(a.changed).toBe(41);
  expect(a.changed).toBe(a.crossChanged);
  expect(a.depthReads).toBe(a.pixels+a.floorPixels);
  expect(a.excluded+a.pixels).toBe(a.floorPixels);
  const b=measureShadows({...turn,frame:63});
  const c=measureShadows({...turn,frame:0});
  expect(b.mae).toBe(c.mae);
  expect(b.edges).toEqual(c.edges);
  expect(b.originsM).toEqual(c.originsM);
  expect(c.changed).toBe(0);
  expect(measureShadows(JSON.parse(JSON.stringify(turn)))).toEqual(a);
  const blend=measureShadows({...turn,blend:true});
  expect(blend.depthReads).toBeGreaterThan(a.depthReads);
  expect(blend.crossDelta).toBeLessThan(a.crossDelta);
  expect(measureShadows({...turn,fit:'tight'}).changed).toBeGreaterThan(a.changed);
});

test('stationary controls, sub-texel travel, repeated split crossings and a quarter turn',()=>{
  for(const size of [32,256]) for(const filter of [true,false]) {
    for(const options of [{path:'still'},{yaw:0,travel:0},{frame:5},{frame:13,travel:1e-12}]) {
      const stats=measureShadows({...turn,size,filter,...options});
      expect(stats.changed).toBe(0);
      expect(stats.shimmer).toBe(0);
      expect(stats.excluded).toBe(0);
    }
    for(const frame of [28,39,40,41,52]) {
      const s=measureShadows({...turn,frame,size,yaw:90,filter});
      expect(s.crossings).toBeGreaterThan(0);
      expect(s.changed).toBe(s.crossChanged);
      expect(s.excluded).toBeGreaterThan(0);
      expect(s.pixels).toBeGreaterThan(0);
      expect(s.mae).toBeGreaterThanOrEqual(0);
      expect(s.mae).toBeLessThan(1);
    }
  }
});

test('1,000 seeded turns cover every corner, gutter, projected texel and grid phase',()=>{
  const rng=random(22001);
  for(let trial=0;trial<1000;trial++) {
    const size=[32,64,128,256][trial%4],count=1+Math.floor(rng()*4);
    const p={...turn,size,count,fit:rng()<.5?'fixed':'tight',blend:rng()<.5,
      yaw:90*rng(),frame:25+Math.floor(rng()*32),travel:1.4*rng()};
    const snapped=rng()<.5;
    const {now,old,current}=shadowPair(p,snapped);
    const angle=current.degrees*Math.PI/180,s=Math.sin(angle),c=Math.cos(angle);
    for(const [i,m] of now.entries()) {
      for(const d of [m.start,m.end]) for(const sign of [-1,1]) {
        const u=sign*300*d/380;
        const col=(current.pan+u*c+d*s-m.left)/m.dx-.5;
        const row=(d*c-u*s-m.top)/m.dz-.5;
        expect(Math.min(col,row)).toBeGreaterThanOrEqual(-1e-10);
        expect(Math.max(col,row)).toBeLessThanOrEqual(size-1+1e-10);
      }
      if(snapped && p.fit==='fixed') {
        for(const q of [(m.left-old[i].left)/m.dx,(m.top-old[i].top)/m.dz])
          expect(q).toBeCloseTo(Math.round(q),10);
      }
      const k=Math.floor(rng()*size*size);
      const x=m.left+(k%size+.5)*m.dx,z=m.top+(Math.floor(k/size)+.5)*m.dz;
      const exact=Math.max(...boxes.map(b=>casterDepth(b,x,z,-1.25)));
      expect(m.depth[k]).toBe(Math.fround(exact));
    }
  }
});

test('an independent previous-screen projection and exhaustive geometry check the scoring path',()=>{
  const pair=shadowPair({...turn,frame:37},false);
  const {previous:v,old,ends}=pair;
  let included=0,cross=0,changed=0;
  scoreShadows(pair,(i,x,z,d,a,truth,delta,visible,crossed)=>{
    if(i%97) return;
    const direction=Math.atan2(x-v.pan,z)-v.degrees*Math.PI/180;
    const depth=Math.hypot(x-v.pan,z)*Math.cos(direction);
    const col=300+380*Math.tan(direction),row=114+3.4*380/depth;
    expect(visible).toBe(depth>=5 && depth<=85 && col>0 && col<600 && row<350);
    expect(truth).toBe(+boxes.some(b=>casterDepth(b,x,z,-1.25)>0));
    if(!visible) return;
    included++;
    const band=z=>ends.slice(1,-1).filter(end=>end<=z).length;
    expect(crossed).toBe(band(d)!==band(depth));
    cross+=+crossed;
    expect(delta).toBe(Math.abs(a-mapShadow(old[band(depth)],x,z,false)));
    changed+=+(delta>0);
  });
  expect(included).toBeGreaterThan(1000);
  expect(cross).toBeGreaterThan(0);
  expect(changed).toBeGreaterThan(0);
});

test('a receiver exactly at X=0 selects the same world cell after a crop shift',()=>{
  const p={...turn,frame:56,travel:1,yaw:78,size:256,count:1};
  const {now,old}=shadowPair(p);
  const z=13.818181818181818;
  // Local floating-point coordinates used to round 125.49999999999999
  // down while rounding 111.5 up, flipping pixel 124472 with no split.
  for(const x of [-1e-12,0,1e-12]) for(const filter of [false,true])
    expect(mapShadow(now[0],x,z,filter)).toBe(mapShadow(old[0],x,z,filter));
  expect(mapShadow(now[0],0,z,false)).toBe(1);
  expect(measureShadows(p).changed).toBe(0);
  expect(measureShadows({...p,filter:true}).shimmer).toBe(0);
});

test('faults distinguish a stationary displaced shadow from a corrupted prior mask',()=>{
  const pair=shadowPair({...turn,path:'still'});
  const clean=scoreShadows(pair);
  // Translate both grids by three texels without updating their depths.
  for(const m of [...pair.old,...pair.now]) {
    m.grid.col+=3;
    m.left+=3*m.dx;
  }
  const shifted=scoreShadows(pair);
  expect(shifted.changed).toBe(0);
  expect(shifted.mae).toBeGreaterThan(3*clean.mae);
  expect(shifted.edges.f1).toBeLessThan(clean.edges.f1-.2);
  pair.old[0].depth.fill(0);
  const corrupt=scoreShadows(pair);
  expect(corrupt.changed).toBeGreaterThan(0);
  expect(corrupt.mae).toBe(shifted.mae);
  const left=[0,1,1,1,1,1],right=[0,0,0,0,0,1];
  expect(edgeScore(left,right,6).f1).toBe(0);
  expect(edgeScore(left,left,6).f1).toBe(1);
});

test('reject malformed settings before allocating maps and handle half-step ties',()=>{
  for(const [key,values] of Object.entries({
    frame:[-1,64,.5,NaN],travel:[Infinity,-1,1.5,null],yaw:[91,-1,NaN,'32'],
    count:[0,5,1.5,NaN],size:[0,31,'128px',Infinity,'__proto__',4096],
    path:['constructor',null],fit:['bad'],filter:[1],blend:['false']
  })) for(const value of values) expect(()=>shadowPair({...turn,[key]:value})).toThrow();
  for(const step of [0,-1,NaN,Infinity]) expect(()=>snapCentre(3,step)).toThrow();
  expect(()=>snapCentre(Infinity,1)).toThrow();
  expect(()=>edgeScore([],[],0)).toThrow();
  expect(snapCentre(-.75,.5)).toBe(-.5);
  expect(snapCentre(.75,.5)).toBe(1);
});

test('shared receivers preserve independent grid scores, visibility and row order',()=>{
  for(const preview of [true,false]) {
    for(const options of [{size:32},{size:256,yaw:90,filter:true,blend:true,fit:'tight'},{path:'still'}]) {
      const p={...turn,...options};
      const counts=[0,0];
      const visit=j=>(i,x,z,d,a,exact,delta,visible,crossed)=>{
        if(!Number.isFinite(x+z+d+a+exact+delta) || (crossed && !visible))
          throw new Error('Invalid projection');
        counts[j]++;
      };
      const both=GameTricks.compareShadows(p,visit(0),visit(1),preview);
      for(const i of [0,1]) {
        expect(counts[i]).toBe(both[i].floorPixels);
        expect(both[i]).toEqual(measureShadows(p,i===0,undefined,preview));
      }
    }
  }
});


test('15 cm trial fixes both footprints even with blending disabled',()=>{
  for(const snapped of [true,false]) for(const yaw of [0,15,45,90]) {
    const p={...turn,yaw,size:32,matched:true};
    const hard=shadowPair(p,snapped),blend=shadowPair({...p,blend:true},snapped);
    expect(hard.overlap).toBe(0);
    expect(blend.overlap).toBe(.15);
    expect(hard.now).toEqual(blend.now);
    expect(hard.old).toEqual(blend.old);
    expect(blend.now).toEqual(shadowPair({...p,matched:false,blend:true},snapped).now);
  }
  const p={...turn,frame:43,matched:true};
  expect(measureShadows(p).crossDelta).toBe(39);
  expect(measureShadows({...p,blend:true}).crossDelta).toBeCloseTo(35.9528468642,8);
  expect(measureShadows({...p,count:1,blend:true})).toEqual(measureShadows({...turn,frame:43,count:1}));
  expect(()=>shadowPair({...p,matched:'true'})).toThrow(RangeError);
});

test('a lower peak cannot excuse lost accuracy or higher shimmer',()=>{
  const hard={peak:10,shimmer:.01,edgeF1:.9},better={...hard,peak:9};
  expect(passesSplit(hard,better)).toBe(true);
  for(const fault of [{shimmer:.01000001},{edgeF1:.89999},{peak:10},{peak:NaN}])
    expect(passesSplit(hard,{...better,...fault})).toBe(false);
});
