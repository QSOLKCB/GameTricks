// GameTricks/1 fragment handling is independent of the DOM. Read the first
// occurrence of a key, even when that occurrence falls back to its default.
(() => {
  'use strict';
  const {labs}=GameTricks;
  const defaults=lab=>Object.fromEntries(lab.fields.map(f=>[f.key,f.value]));

  function field(f,raw) {
    if(raw===null) return f.value;
    if(f.options) return Object.hasOwn(f.options,raw)?raw:f.value;
    if(typeof f.value==='boolean') return raw==='true'?true:raw==='false'?false:f.value;
    // Number('') and Number('0x1') would silently select valid controls.
    if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)) return f.value;
    const x=Number(raw);
    if(!Number.isFinite(x) || x<f.min || x>f.max) return f.value;
    // At a decimal halfway point choose the higher slider tick. Allow
    // for cancellation against the minimum before dividing by the step.
    const error=4*Number.EPSILON*Math.max(Math.abs(x),Math.abs(f.min),f.step);
    const tick=Math.round((x-f.min+error)/f.step);
    return Number((f.min+tick*f.step).toFixed(6)) || 0;
  }

  function readReplay(hash) {
    const [id,...rest]=hash.slice(1).split('?');
    const lab=labs.find(l=>l.id===id)??labs[0];
    const args=new URLSearchParams(id===lab.id?rest.join('?'):'');
    const params=defaults(lab);
    for(const f of lab.fields) params[f.key]=field(f,args.get(f.key));
    if(lab.id==='stable' && params.mask) params.errors=false;
    const cut=field({min:1,max:99,step:1,value:lab.cut??50},args.get('cut'));
    return {lab,params,compare:args.get('compare')==='true',cut};
  }

  function replayHash(lab,params,compare,cut) {
    const args=new URLSearchParams();
    for(const f of lab.fields) if(params[f.key]!==f.value) args.set(f.key,params[f.key]);
    if(compare) {
      args.set('compare','true');
      if(!lab.overlay) args.set('cut',cut);
    }
    return '#'+lab.id+(args.size?'?'+args:'');
  }

  Object.assign(GameTricks,{defaults,readReplay,replayHash});
})();
