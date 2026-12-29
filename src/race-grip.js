// Outruin3D adapter for the vehicle port. Acceleration in m/s², loads in
// kN, wheel order FL, FR, RL, RR. Positive ay transfers load to the left.
// The support factor scales the normal loads. Only grip changes at the rear.
(() => {
  'use strict';
  const {clamp,turnModel,corner}=GameTricks;
  const staticKN=turnModel.massKg/1000*corner.g;

  // Lab 20's transfer in fractions of supported weight. Resolve both sides
  // from the half-axle load to avoid subtracting nearly equal kN values.
  function shares(ax,ay,support,cap) {
    const pitch=ax*corner.height/(corner.wheelbase*corner.g*support);
    const shift=ay*corner.height/(2*corner.track*corner.g*support);
    const front=cap?clamp(.5-pitch,.2,.8):clamp(.5-pitch);
    const axle=f=>[clamp(f/2+shift,0,f),clamp(f/2-shift,0,f)];
    return [...axle(front),...axle(1-front)];
  }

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
       mu<0 || support<=0 || rear<0 || rear>1) throw new RangeError('Invalid race inputs');
    // The destination caps front load at 20–80%. The uncapped path is
    // retained for the boundary fault fixture.
    const loadsKN=shares(ax,ay,support,cap);
    // Keep the driver's request and the friction budget in m/s². Converting
    // both to forces first can magnify roundoff in rival steering feedback.
    const side=ay/lateral;
    const demand=Math.hypot(ax,side)/4;
    const capacity=mu*support*corner.g;
    let total=0;
    for(let i=0;i<4;i++) {
      const share=loadsKN[i];
      // The caller needs only the magnitude. Saturate it directly so the
      // divide and multiply for a component scale cannot perturb feedback.
      total+=Math.min(demand,capacity*share*(i>=2?rear:1));
      loadsKN[i]*=staticKN*support;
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
