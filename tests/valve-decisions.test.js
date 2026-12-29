import {test,expect} from 'bun:test';
import './qualify_loads.js';
import {firstMask,match,swap} from './valve_decisions.js';
import {vehicleInputs} from './vehicle_inputs.js';

const {loadCases,valveRun}=GameTricks;

test('sampled commands distinguish different masks, a missing event and a shorter final hold',()=>{
  const a={periodS:.01,ticks:4,changes:[{tick:1,mask:1}]};
  expect(firstMask(a,{...a,ticks:3})).toEqual({tick:null,reason:'terminal hold'});
  expect(firstMask(a,{...a,ticks:1,changes:[]}).extra).toEqual(a.changes[0]);
  expect(firstMask(a,swap(a,2,3))).toEqual({tick:2,masks:[1,9]});
  expect(swap(a,3,1).changes.slice(-2)).toEqual([{tick:3,mask:3},{tick:4,mask:1}]);
  expect(()=>swap(a,4,0)).toThrow();
});

test('live outliers recover from a one-wheel edit at an exact sampled boundary',()=>{
  for(const {i,p} of vehicleInputs()) {
    if(![881,264,293].includes(i)) continue;
    expect(loadCases['c'+i]).toEqual(p);
    const dt=i===293 ? .00025 : .001;
    const run=trace=>valveRun(p,dt,'sampled',trace,false,true);
    const a=run(),b=valveRun({...p,midLoad:true},dt);
    const expected=i===881?{tick:47,masks:[0,4]}:i===293?{tick:816,masks:[4,14]}:{tick:null,reason:'identical'};
    expect(firstMask(a.trace,b.trace)).toEqual(expected);
    const other=i===264?valveRun(p,dt/2):b;
    const {tick,masks}=firstMask(a.trace,other.trace);
    if(i===264) expect(tick).toBe(103);
    const step=tick*Math.round(.01/dt);
    for(let j=0;j<4;j++) if((masks[0]^masks[1])&(1<<j)) {
      const edit=swap(a.trace,tick,j);
      const changed=run(edit);
      match(a,changed,'prefix',step);
      expect(changed.samples[step+1].wheels[j].pressure).not.toBe(a.samples[step+1].wheels[j].pressure);
      const restored=run(swap(edit,tick,j));
      match(a,restored,'restored');
      restored.samples[step-1].wheels[0].loadN+=.01;
      expect(()=>match(a,restored,'fault')).toThrow('sample '+(step-1));
    }
  }
});
