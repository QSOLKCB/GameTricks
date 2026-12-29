// Outruin3D adapter for the vehicle port. Acceleration in m/s², loads in
// kN, wheel order FL, FR, RL, RR. Positive ay transfers load to the left.
// The support factor scales the normal loads. Only grip changes at the rear.
(() => {
  'use strict';
  const {clamp,wheelLoads,turnModel,tyreGrip,corner}=GameTricks;
  const k=turnModel.massKg/4000;
  const limit=.3*turnModel.wheelbaseM/corner.height;

  function raceGrip(ax,ay,mu,support=1,rear=1,probe=null,cap=true) {
    if(probe!=null || typeof cap!=='boolean' || ![ax,ay,mu,support,rear].every(Number.isFinite) ||
       mu<0 || support<=0 || rear<0 || rear>1) throw new RangeError('Expected isotropic race inputs');
    const g=corner.g*support;
    // The destination caps front load at 20–80%. The uncapped path is
    // retained for the boundary fault fixture.
    const loadsKN=wheelLoads(cap?clamp(-ax/g,-limit,limit):-ax/g,ay/g);
    const demand=Math.hypot(ax,ay)*k;
    let total=0;
    for(let i=0;i<4;i++) {
      loadsKN[i]*=support;
      total+=tyreGrip({longitudinal:ax*k,lateral:ay*k,load:loadsKN[i],
        mu:mu*(i>=2?rear:1)}).delivered;
    }
    const scale=demand?total/(4*demand):1;
    if(!Number.isFinite(demand) || !Number.isFinite(scale) || !loadsKN.every(Number.isFinite)) throw new RangeError('Invalid force budget');
    return {scale,loadsKN};
  }
  GameTricks.raceGrip=raceGrip;
})();
