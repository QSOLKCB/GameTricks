// Outruin3D adapter for the vehicle port. Acceleration in m/s², loads in
// kN, wheel order FL, FR, RL, RR. Positive ay transfers load to the left.
// The support factor scales the normal loads. Only grip changes at the rear.
(() => {
  'use strict';
  const {clamp,wheelLoads,turnModel,limitGrip,corner}=GameTricks;
  const staticKN=turnModel.massKg/1000*corner.g;
  const limit=.3*turnModel.wheelbaseM/corner.height;

  function raceGrip(ax,ay,mu,support=1,rear=1,probe=null,cap=true) {
    if(probe!=null || typeof cap!=='boolean') throw new RangeError('Expected isotropic race inputs');
    return solve(ax,ay,mu,support,rear,cap,1,false);
  }

  // Flag Run's optional tyre experiment changes the lateral demand axis.
  // It has no handbrake modifier. The caller owns the game's mutable probe.
  function flagGrip(ax,ay,mu,support=1,lateral=1) {
    if(!(mu>0) || !Number.isFinite(lateral) || lateral<.6 || lateral>1.4)
      throw new RangeError('Expected positive grip and a 60–140% lateral multiplier');
    return solve(ax,ay,mu,support,1,true,lateral,true);
  }

  function solve(ax,ay,mu,support,rear,cap,lateral,telemetry) {
    if(![ax,ay,mu,support,rear].every(Number.isFinite) ||
       mu<0 || support<=0 || rear<0 || rear>1) throw new RangeError('Expected isotropic race inputs');
    const g=corner.g*support;
    // The destination caps front load at 20–80%. The uncapped path is
    // retained for the boundary fault fixture.
    const loadsKN=wheelLoads(cap?clamp(-ax/g,-limit,limit):-ax/g,ay/g);
    // Keep the driver's request and the friction budget in m/s². Converting
    // both to forces first can magnify roundoff in rival steering feedback.
    const side=ay/lateral;
    const demand=Math.hypot(ax,side)/4;
    const capacity=mu*support*corner.g;
    let total=0;
    for(let i=0;i<4;i++) {
      const share=loadsKN[i]/staticKN;
      total+=limitGrip(ax/4,side/4,capacity*share*(i>=2?rear:1)).delivered;
      loadsKN[i]*=support;
    }
    const scale=demand?total/(4*demand):1;
    if(!Number.isFinite(demand) || !Number.isFinite(scale) || !loadsKN.every(Number.isFinite)) throw new RangeError('Invalid force budget');
    if(!telemetry) return {scale,loadsKN};
    const utilisation=total/capacity;
    if(!Number.isFinite(utilisation) || !Number.isFinite(capacity*lateral))
      throw new RangeError('Invalid grip telemetry');
    return {scale,loadsKN,capacity:capacity*lateral,utilisation};
  }
  Object.assign(GameTricks,{raceGrip,flagGrip});
})();
