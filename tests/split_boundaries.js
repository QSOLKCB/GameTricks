// Score exactly two internal splits. Attribution observes the sampler, never
// the Lab 18 ray. A zero width disables the neighbour read on both poses.
import archive from '../docs/median-splits.json';

export function failures(hard,trial,both) {
  const gates={peak:trial.peak<hard.peak,shimmer:trial.shimmer<=hard.shimmer,
    mae:trial.mae<=hard.mae,edgeF1:trial.edgeF1>=hard.edgeF1,meanReads:trial.meanReads<=both.meanReads};
  return Object.keys(gates).filter(k=>!gates[k]);
}

function check(ok,where) {
  if(!ok) throw new Error('Boundary comparison: '+where);
}

export function measure(pair,mask,control=false) {
  const {ends,frame,fraction,overlap}=pair;
  const widths=(maps,pose)=>!overlap?[0,0]:pair.locked??GameTricks.projectedBands(maps,pose,fraction,overlap);
  const now=widths(pair.now,pair.current),old=widths(pair.old,pair.previous);
  const counts=[0,0],cross=[0,0],within=[0,0];
  const s=GameTricks.scoreShadows(pair,(index,x,z,d,a,exact,delta,visible,crossed,band,prior,oldD)=>{
    const id=1+band+3*(prior+1);
    if(control) mask[index]=id;
    else if(mask[index]!==id) throw new Error('Different receiver '+index+' at '+frame);
    if(!visible) return;
    if(crossed) {
      check(Math.abs(band-prior)===1,'multiple splits in one step');
      const i=Math.min(band,prior);
      counts[i]++;
      cross[i]+=delta;
    } else if(delta) {
      // Snapped fixed-pitch maps cannot change away from blend support.
      let found=-1;
      for(let i=0;i<2;i++) {
        const split=ends[i+1];
        if(Math.abs(d-split)<now[i] || Math.abs(oldD-split)<old[i]) {
          check(found<0,'ambiguous within-slice sample');
          found=i;
        }
      }
      check(found>=0,'change outside both bands at '+frame);
      within[found]+=delta;
    }
  });
  const total=cross[0]+cross[1];
  check(counts[0]+counts[1]===s.crossings && Math.abs(total-s.crossDelta)<1e-9 &&
    Math.abs(total+within[0]+within[1]-s.shimmer*s.pixels)<1e-9,'unaccounted change');
  if(frame<=8) check(s.shimmer===0 && !s.changed && !s.excluded,'stationary hold');
  return {frame,total:s.crossDelta,counts,cross,within:within.map(v=>v/s.pixels),
    shared:s.pixels,excluded:s.excluded,changes:s.changed,shimmer:s.shimmer,
    mae:s.mae,edgeF1:s.edges.f1,reads:s.depthReads};
}

export function summarize(frames) {
  const best=get=>frames.reduce((a,b)=>get(b)>get(a)?b:a);
  const peak=best(f=>f.total);
  const sum=get=>frames.reduce((a,f)=>a+get(f),0);
  const mean=get=>sum(get)/frames.length;
  const split=[0,1].map(i=>{
    const own=best(f=>f.cross[i]);
    return {crossings:sum(f=>f.counts[i]),atPeak:peak.cross[i],peak:own.cross[i],
      frame:own.frame,within:mean(f=>f.within[i])};
  });
  return {peak:peak.total,frame:peak.frame,shimmer:mean(f=>f.shimmer),edgeF1:mean(f=>f.edgeF1),
    mae:mean(f=>f.mae),meanReads:mean(f=>f.reads),changes:sum(f=>f.changes),
    shared:sum(f=>f.shared),excluded:sum(f=>f.excluded),split,
    neighbour:frames.at(peak.frame-1),worst:peak};
}

function path(settings,control) {
  const {size,yaw,widthsM}=control;
  const rows={hard:[],moving:[],near:[],far:[],frozen:[]};
  const mask=new Uint8Array(600*350);
  for(let frame=0;frame<64;frame++) {
    const pair=GameTricks.shadowPair({...settings,size,yaw,frame,blend:true,band:'median'});
    check(Bun.deepEquals(pair.locked,widthsM),'path medians');
    const variants={hard:{overlap:0},moving:{locked:null},near:{locked:[widthsM[0],0]},
      far:{locked:[0,widthsM[1]]},frozen:{}};
    for(const [name,override] of Object.entries(variants)) {
      const s=measure({...pair,...override},mask,name==='hard');
      if(frame===63) for(const k of ['mae','edgeF1'])
        check(s[k]===rows[name][0][k],'return '+k);
      rows[name].push(s);
    }
  }
  const scores={};
  for(const [name,frames] of Object.entries(rows)) {
    const s=scores[name]=summarize(frames);
    if(control[name]) for(const [key,v] of Object.entries(control[name]))
      check(s[key]===v,[size,yaw,name,key].join('/'));
  }
  for(const name of ['near','far','frozen'])
    scores[name].failed=failures(scores.hard,scores[name],scores.frozen);
  return {size,yaw,widthsM,...scores};
}

export function boundaries(settings) {
  const cases=[archive.control,...archive.rows];
  check(cases.length===10 && Bun.deepEquals(archive.settings,settings),'path matrix');
  const rows=cases.map(c=>path(settings,c));
  return JSON.stringify({settings,frames:64,rows}).replace(/"(size|hard|moving|near|far|frozen)":/g,'\n"$1":');
}
