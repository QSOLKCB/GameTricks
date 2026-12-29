// Fixed-step game tyre experiments. SI internally. Wheel order FL, FR, RL, RR.
(() => {
  'use strict';
  const {clamp,brakeCurve,wheelLoads,corner}=GameTricks;
  const {mass,g,radius:r,inertia,track,releaseValve,brakePressure,controlTicks}=corner;

  function tractionRun(p,assisted,dt=.001) {
    if(typeof assisted!=='boolean' || ![p.dry,p.patch,p.throttle].every(Number.isFinite) ||
       Math.min(p.dry,p.patch,p.throttle)<0 || !Number.isFinite(Math.max(p.dry,p.patch)*mass*g) ||
       p.throttle>100 || (assisted && !(Number.isFinite(p.target) && p.target>=0 && p.target<=1)))
      throw new RangeError('Invalid traction inputs');
    const interval=controlTicks(dt), demand=p.throttle/100, samples=[];
    let v=5,omega=v/r,x=0,angle=0,drive=0,cut=false,cuts=0,peak=0,spinTime=0;
    // Normalise by the faster surface for a bounded driving slip.
    const slip=()=>clamp(1-v/Math.max(v,r*omega));
    // Integer boundaries keep substeps on the same side of each transition
    // as the command and displayed sample, even if 100*interval*dt rounds down.
    const friction=i=>i>=100*interval && i<300*interval ? p.patch : p.dry;
    const record=i=>samples.push({t:i/interval/100,x,angle,speed:v,rim:r*omega,slip:slip(),drive,mu:friction(i)});
    record(0);
    for(let i=0;i<400*interval;i++) {
      const s=slip();
      peak=Math.max(peak,s);
      if(s>.3) spinTime+=dt;
      if(i%interval===0 && assisted) {
        if(s>p.target+.025 && !cut) { cut=true; cuts++; }
        else if(s<p.target-.025) cut=false;
      }
      drive=clamp(drive+dt*(cut?-12:3),0,demand);
      const torque=drive*1200;
      const capacity=friction(i)*mass*g*brakeCurve(s);
      const equalise=((r*omega-v)/dt+r*torque/inertia)/(1/mass+r*r/inertia);
      const force=Math.min(capacity,Math.max(0,equalise));
      const next=v+dt*force/mass;
      angle+=dt*omega;
      omega+=dt*(torque-r*force)/inertia;
      x+=dt*(v+next)/2;
      v=next;
      if((i+1)%interval===0) record(i+1);
    }
    return {samples,stats:{distanceM:x,speedKmh:v*3.6,peakSlip:peak,spinTimeS:spinTime,cuts,dt}};
  }

  // A common chassis velocity couples the four wheel impulses. Each tyre
  // force is bounded by its slip curve and the force needed to match the
  // new road speed. The fixed point contracts by at most I/(m*r²) < .04.
  function solveForces(wheels) {
    let decel=0;
    for(let pass=0;pass<6;pass++) {
      for(const wheel of wheels) {
        wheel.force=clamp(wheel.equalise-decel*inertia/(r*r),0,wheel.capacity);
      }
      decel=((wheels[0].force+wheels[1].force)+(wheels[2].force+wheels[3].force))/(4*mass);
    }
    return decel;
  }

  // Decide all four valves from the preceding state before pairing axles.
  function updateValves(wheels,slip,speed,pair) {
    const release=wheels.map(w=>releaseValve(w.release,slip(w),.15,speed));
    for(let j=0;j<4;j++) {
      const open=release[j] || (pair && release[j^1]);
      if(open && !wheels[j].release) wheels[j].cycles++;
      wheels[j].release=open;
    }
  }

  function splitRun(p,abs,dt=.001) {
    if(p.turning) return GameTricks.turnRun(p,abs,dt);
    corner.checkBrakes(p,abs,[p.left,p.right]);
    if(![p.transfer,p.pair].every(v=>v===undefined || typeof v==='boolean'))
      throw new RangeError('Invalid split-road mode');
    const interval=controlTicks(dt),duration=20,pedal=p.pedal/100,samples=[];
    let v=p.speed/3.6,x=0,moment=0,peakMoment=0,decel=0;
    const wheels=[p.left,p.right,p.left,p.right].map(mu=>({
      mu,omega:v/r,pressure:0,release:false,cycles:0,load:mass*g,force:0,lock:0
    }));
    const slip=w=>v>0?clamp(1-r*w.omega/v):0;
    const record=t=>samples.push({t,x,speed:v,moment,wheels:wheels.map(w=>({
      slip:slip(w),rim:r*w.omega,pressure:w.pressure,loadN:w.load,forceN:w.force
    }))});
    record(0);
    for(let i=0;i<Math.round(duration/dt) && v>0;i++) {
      // Quasi-static pitch response to the preceding step's deceleration.
      const loads=wheelLoads(p.transfer?decel/g:0,0);
      if(i%interval===0 && abs) updateValves(wheels,slip,v,p.pair);
      for(let j=0;j<4;j++) {
        const w=wheels[j],s=slip(w);
        if(s>=.99) w.lock+=dt;
        w.load=1000*loads[j];
        w.pressure=brakePressure(w.pressure,w.release,pedal,dt);
        w.torque=2200*w.pressure;
        w.capacity=w.mu*w.load*brakeCurve(s);
        w.equalise=(v-r*w.omega)*inertia/(dt*r*r)+w.torque/r;
      }
      decel=solveForces(wheels);
      const next=Math.max(0,v-decel*dt);
      for(const w of wheels) {
        w.omega=clamp(w.omega+dt*(r*w.force-w.torque)/inertia,0,next/r);
      }
      // Clockwise viewed from above is positive. Constrain the rig to a
      // straight line and report the moment, without integrating steering.
      moment=((wheels[1].force-wheels[0].force)+(wheels[3].force-wheels[2].force))*track/2;
      peakMoment=Math.max(peakMoment,Math.abs(moment));
      x+=dt*(v+next)/2;
      v=next;
      if(!v) {
        moment=0;
        for(const w of wheels) {
          w.force=0;
          w.load=mass*g;
        }
      }
      if((i+1)%interval===0 || !v) record((i+1)*dt);
    }
    return {samples,stats:{stopped:v===0,durationS:samples.at(-1).t,distanceM:x,
      finalSpeed:v,peakMomentNm:peakMoment,lockTimeS:wheels.map(w=>w.lock),
      releases:wheels.map(w=>w.cycles),dt}};
  }
  Object.assign(GameTricks,{tractionRun,splitRun,solveForces,updateValves});
})();
