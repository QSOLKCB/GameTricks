import {test,expect} from 'bun:test';
import {compareDemand} from './feedback.js';

const baseline={scale:1,capacity:10,utilisation:0,loadsKN:[3,4,2,1]};

test('Flag Run checks finite errors per demand including strict limits and cancelling wheel errors',()=>{
  const errors={};
  compareDemand(errors,baseline,{...baseline,utilisation:9e-13});
  compareDemand(errors,baseline,baseline);
  expect(errors).toEqual({wheelKN:0,axleKN:0,scale:0,capacity:0,utilisation:9e-13});
  for(const fault of [{utilisation:1e-12},{scale:NaN},{capacity:Infinity},{loadsKN:[3,4,2]},
    {loadsKN:[4,3,2,1]},{loadsKN:[3+8e-13,4+8e-13,2,1]}]) {
    expect(()=>compareDemand({},baseline,{...baseline,...fault})).toThrow();
  }
});
