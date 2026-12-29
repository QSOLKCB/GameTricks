import {test,expect} from 'bun:test';
import './qualify_splits.js';
import {measure,summarize,failures} from './split_boundaries.js';

const {shadowPair,scoreShadows}=GameTricks;
const p={frame:40,path:'turn',travel:.85,size:32,yaw:90,matched:true,blend:true,count:3,band:'median'};

test('disabled splits neither read nor blend, including one or no internal boundary',()=>{
  for(const count of [1,2,3,4]) {
    const both=shadowPair({...p,count});
    for(const band of ['near','far']) {
      const one=shadowPair({...p,count,band});
      expect(one.now).toEqual(both.now);
      expect(one.old).toEqual(both.old);
      expect(one.locked).toEqual(both.locked?.map((v,i)=>i===(band==='near'?0:count-2)?v:0)??null);
      expect(scoreShadows({...one,overlap:0})).toEqual(scoreShadows({...both,overlap:0}));
      expect(scoreShadows(shadowPair({...p,count,band,path:'still'})).shimmer).toBe(0);
    }
  }
  const both=shadowPair(p),mask=new Uint8Array(600*350);
  const hard=measure({...both,overlap:0},mask,true);
  expect(measure({...both,locked:[0,0]},mask)).toEqual(hard);
  for(const [i,band] of ['near','far'].entries()) {
    const s=measure(shadowPair({...p,band}),mask);
    expect(s.within[1-i]).toBe(0);
    expect(s.cross[1-i]).toBe(hard.cross[1-i]);
  }
  mask.fill(0);
  expect(()=>measure(both,mask)).toThrow('receiver');
});

test('the maximum of frame sums is not the sum of split maxima',()=>{
  const frames=[[7,0],[2,6]].map((cross,frame)=>({frame,cross,total:cross[0]+cross[1],
    counts:[7,6],within:[0,0],shimmer:.01,mae:.02,shared:800,excluded:0,changes:8,edgeF1:.9,reads:1600}));
  const s=summarize(frames);
  expect(s.peak).toBe(8);
  expect(s.split.map(v=>v.peak)).toEqual([7,6]);
  expect(s.split.map(v=>v.atPeak)).toEqual([2,6]);
  expect(s.neighbour.frame).toBe(0);
  expect(failures(s,{...s,shimmer:.01000000001,mae:.03,edgeF1:.8,meanReads:1601},s))
    .toEqual(['peak','shimmer','mae','edgeF1','meanReads']);
});
