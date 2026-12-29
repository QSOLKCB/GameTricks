import {expect,test} from 'bun:test';
import '../src/kernels.js';
import '../src/labs.js';
import '../src/replay.js';

const {labs,defaults,readReplay,replayHash}=GameTricks;

test('reject empty, invalid, inherited and non-finite fields without losing valid neighbours',()=>{
  for(const raw of ['','%20','%00','0x1','NaN','-Infinity','1e999','6','-1','3?4','undefined']) {
    const {params}=readReplay('#grip?load='+raw+'&load=1&lateral=2');
    expect(params.load).toBe(4);
    expect(params.lateral).toBe(2);
  }
  const s=readReplay('#stable?path=constructor&mask=true&errors=true&count=2&count=3&fit=__proto__');
  expect([s.params.path,s.params.mask,s.params.errors,s.params.count,s.params.fit])
    .toEqual(['pan',true,false,2,'fixed']);
  expect(readReplay('#splitabs?transfer=false&transfer=true').params.transfer).toBe(false);
  expect(readReplay('#splitabs?transfer=bad').params.transfer).toBe(true);
  expect(readReplay('#viewmodel?cut=NaN').cut).toBe(76);
  expect(readReplay('#unknown?radius=60&compare=true')).toEqual(readReplay('#alpine'));
  expect(readReplay('#grip?load=-0').params.load).toBe(0);
  expect(readReplay('#traction?target=.145').params.target).toBe(.15);
  expect(readReplay('#traction?target=.1449999').params.target).toBe(.14);
});

test('every supported slider tick, toggle and option survives canonical export',()=>{
  for(const lab of labs) {
    for(const f of lab.fields) {
      const values=f.options?Object.keys(f.options):typeof f.value==='boolean'?[false,true]:
        Array.from({length:1+Math.round((f.max-f.min)/f.step)},(_,i)=>+((f.min+i*f.step).toFixed(6)));
      for(const v of values) {
        const params={...defaults(lab),[f.key]:v};
        const hash=replayHash(lab,params,true,38);
        const got=readReplay(hash);
        expect(got.params).toEqual(params);
        expect(replayHash(got.lab,got.params,got.compare,got.cut)).toBe(hash);
      }
    }
  }
});
