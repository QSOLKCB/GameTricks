// Canvas presentation for screen.js.
(() => {
  'use strict';
  const {surface,smoothAO,roverScene,contactStudy,lightWell,gather,dot3:dot}=GameTricks;

  function painted(c,stats,metrics,note) {
    return {paint:ctx=>ctx.drawImage(c.canvas,0,0,1200,700),stats,metrics,note};
  }

  let roverBuffer,sceneKey,study,studyKey;
  function contact(p,reference=false,preview=false) {
    const w=preview?216:480,h=preview?126:280;
    const key=[w,p.lift,p.blocker].join('/');
    if(sceneKey!==key) {
      roverBuffer=roverScene(w,h,p.lift,p.blocker);
      sceneKey=key;
    }
    const g=roverBuffer,traceKey=[key,p.angle,p.length,p.steps].join('/');
    if(studyKey!==traceKey) {
      study=contactStudy(g,p);
      studyKey=traceKey;
    }
    const {light,gaps,truth,eligible,blockerPixels,blockerOnly,sweep}=study;
    const c=surface(w,h),image=c.createImageData(w,h),ground=[201,203,186];
    let hits=0,missed=0,falseHits=0,blockerMissed=0;
    for(let i=0;i<w*h;i++) {
      const x=g.x[i],z=g.z[i],id=g.id[i];
      const d=Math.max(0,dot(light,g.nx[i],g.ny[i],g.nz[i]));
      const blocked=reference ? p.view==='truth' && !!truth[i] : gaps[i]<=p.thickness;
      if(blocked) { hits++; if(!truth[i]) falseHits++; }
      else if(truth[i]) {
        missed++;
        if(truth[i]===g.blockerId) blockerMissed++;
      }
      const material=id?g.objects[id-1].rgb:ground;
      const stripe=!id && Math.abs(Math.abs(z)-2.35)<.13;
      const joint=!id && (Math.abs(Math.sin(x*1.35))<.023 || Math.abs(Math.sin(z*1.35))<.023);
      const base=stripe ? [239,157,34] : material;
      for(let k=0;k<3;k++) {
        const sky=[.31,.36,.48][k]+.12*g.ny[i];
        const sun=blocked?0:d*(1.08-.11*k);
        let value=base[k]*(sky+sun)*(joint ? .76 : 1);
        if(p.view==='mask' || p.view==='truth') value=blocked?0:255;
        if(p.view==='errors') {
          value=blocked!==Boolean(truth[i]) ? (blocked?[252,73,157]:[255,181,42])[k] : value*.32;
        }
        image.data[4*i+k]=value;
      }
      image.data[4*i+3]=255;
    }
    c.putImageData(image,0,0);
    const stats={eligible,hits,missed,falseHits,error:(missed+falseHits)/eligible,
      blockerPixels,blockerOnly,blockerMissed,...(reference?{}:{sweep})};
    return painted(c,stats,['Shadowed',(100*hits/eligible).toFixed(2)+'%','Mismatch',(100*stats.error).toFixed(2)+'%'],
      missed.toLocaleString('en-US')+' missed · '+falseHits.toLocaleString('en-US')+' false hits'+
      (g.blockerId>0?' · Blocker '+blockerPixels+' px · '+blockerMissed+' of '+blockerOnly+' missed':''));
  }
  let well,cacheKey,indirect,smoothed;
  function ssgi(p,reference=false,preview=false) {
    const w=preview?192:384,h=preview?112:224,count=preview?6:p.samples;
    const cropped=p.panel==='orange',wall=cropped && !!p.wall,probe=cropped && !reference;
    if(well?.g.width!==w || !!well.g.wall!==wall) well=lightWell(w,h,wall);
    const {g,light}=well;
    const key=[w,p.reach,count,p.crop,cropped,p.probe,wall].join('/');
    const active=(cropped || !reference) && p.gain>0;
    if(active && cacheKey!==key) {
      indirect=gather(well,p,count);
      cacheKey=key;
      smoothed=null;
    }
    if(active && p.blur && !smoothed) smoothed=indirect.channels.map(a=>smoothAO(g,a));
    const c=surface(w,h),image=c.createImageData(w,h);
    let total=0;
    const inset=Math.floor(w*p.crop/100),panel=active && cropped?indirect.panel:null;
    const diagnostic=panel && p.leaks;
    for(let i=0;i<w*h;i++) {
      const outside=i%w<inset || i%w>=w-inset;
      for(let k=0;k<3;k++) {
        // Filter the common screen term only. Never spread a probe across rooms.
        const base=active?(p.blur?smoothed:indirect.channels)[k][i]:0;
        const bounce=active && !outside ? p.gain*(base+(panel && probe?panel.fill[k][i]:0)) : 0;
        total+=bounce;
        const l=(p.only?0:light[3*i+k])+bounce;
        const exposed=255*Math.sqrt(l/(1+l));
        let output=outside ? .28*exposed : exposed;
        if(diagnostic) {
          const missing=probe?panel.lost[i]:panel.zeroLoss[i],extra=probe?panel.leak[i]:0;
          output=.15*output+Math.min(1,missing*6)*[255,181,42][k]+Math.min(1,extra*6)*[252,73,157][k];
        }
        image.data[i*4+k]=output;
      }
      image.data[i*4+3]=255;
    }
    c.putImageData(image,0,0);
    const rays=active?indirect.rays:0,hits=active?indirect.hits:0;
    const stats={rays,hits,misses:rays-hits,meanBounce:total/(w*h*3),inset};
    if(cropped) {
      const a=panel?.stats;
      const amount=x=>p.gain*(x||0)/(w*h);
      Object.assign(stats,{croppedHits:panel?indirect.croppedHits:0,visible:a?.visible||0,
        lookups:probe?a?.lookups||0:0,fills:probe?a?.fills||0:0,recovered:probe?a?.recovered||0:0,
        edgeLeaks:probe?a?.edgeLeaks||0:0,occludedLeaks:probe?a?.occludedLeaks||0:0,
        wallLeaks:probe?a?.wallLeaks||0:0,lostLight:amount(probe?a?.missing:a?.expected),
        excessLight:amount(probe?a?.excess:0),expectedLight:amount(a?.expected)});
      return painted(c,stats,['Lost light',stats.lostLight.toFixed(4),'Excess light',stats.excessLight.toFixed(4)],
        stats.lookups.toLocaleString('en-US')+' probe reads · '+stats.fills.toLocaleString('en-US')+' fills · '+
        stats.wallLeaks.toLocaleString('en-US')+' behind wall');
    }
    return painted(c,stats,['Ray hits',(rays?100*hits/rays:0).toFixed(1)+'%','Mean bounce',stats.meanBounce.toFixed(3)],
      hits.toLocaleString('en-US')+' hits · '+(rays-hits).toLocaleString('en-US')+' misses');
  }
  Object.assign(GameTricks.scenes,{contact,ssgi});
})();
