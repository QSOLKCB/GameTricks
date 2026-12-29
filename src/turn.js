// Lab 26. Centred steering, right-positive body coordinates at the mass centre.
// SI throughout except the input speed (km/h), pedal (%) and displayed angles.
(() => {
  'use strict';
  const {clamp,corner,brakeCurve,wheelLoads,updateValves}=GameTricks;
  const {mass,g,radius,inertia,track,wheelbase,pressureRate,brakePressure,controlTicks}=corner;
  const M=4*mass, a=wheelbase/2, b=track/2;
  const model=Object.freeze({massKg:M,yawInertiaKgM2:2200,wheelbaseM:wheelbase,trackM:track,
    slipFloorMS:4,restMS:.02,controllerS:.01,cutoffS:20,steerRad:0});

  // Resolve all four contact forces in the SAME body frame. Group by axle
  // so mirroring the two sides changes signs without changing summation order.
  function resultant([fl,fr,rl,rr]) {
    const front=fl.fy+fr.fy,rear=rl.fy+rr.fy;
    const braking=b*((fl.fx-fr.fx)+(rl.fx-rr.fx));
    return {fx:(fl.fx+fr.fx)+(rl.fx+rr.fx),fy:front+rear,
      braking,moment:braking+a*(front-rear)};
  }

  // Constant world force over one step. Rotate the updated velocity into
  // the new body axes exactly, avoiding energy growth from Euler cross terms.
  function advanceBody(s,force,dt) {
    const u=s.u+dt*force.fx/M,v=s.v+dt*force.fy/M;
    const yaw=s.yaw+dt*force.moment/model.yawInertiaKgM2;
    const angle=dt*(s.yaw+yaw)/2;
    const dx=dt*(s.u+u)/2,dy=dt*(s.v+v)/2;
    const c=Math.cos(s.heading),d=Math.sin(s.heading);
    s.x+=c*dx-d*dy;
    s.y+=d*dx+c*dy;
    s.distance+=Math.sqrt(dx*dx+dy*dy);
    s.heading+=angle;
    s.yaw=yaw;
    const ca=Math.cos(angle),sa=Math.sin(angle);
    s.u=ca*u+sa*v;
    s.v=ca*v-sa*u;
    s.speed=Math.sqrt(u*u+v*v);
  }

  // Slip velocity at a contact includes yaw and wheel rotation. Apply the
  // synthetic Lab 21 curve once to the vector, sharing one friction budget.
  function contactForce(w,s,rim) {
    const forward=s.u-s.yaw*w.y;
    const dx=forward-rim,dy=s.v+s.yaw*w.x;
    const norm=Math.sqrt(dx*dx+dy*dy);
    const slip=norm/Math.max(model.slipFloorMS,Math.abs(forward),Math.abs(rim));
    const k=norm?w.mu*w.load*brakeCurve(slip)/norm:0;
    w.fx=-dx*k;
    w.fy=-dy*k;
  }
  // A brake can hold the rim still but cannot drive it backwards.
  function brakeRim(w,pressure,dt) {
    const free=w.rim-dt*radius*radius*w.fx/inertia;
    return Math.sign(free)*Math.max(0,Math.abs(free)-dt*radius*2200*pressure/inertia);
  }

  // A scheduled transition may fall inside this step. Integrate each
  // pressure ramp up to its own bounds before reversing the slope.
  function ramp(w,demand,start,duration) {
    const before=(w.delayS??0)-start;
    if(!(before>0)) return brakePressure(w.pressure,w.release,demand,duration);
    if(before>=duration) return brakePressure(w.pressure,!w.release,demand,duration);
    const atSwitch=brakePressure(w.pressure,!w.release,demand,before);
    return brakePressure(atSwitch,w.release,demand,duration-before);
  }

  // Integrate a linear segment up to saturation and the flat part after.
  // The units are normalised pressure × seconds. Multiplying by 2200 N·m
  // gives available angular impulse, subject to the rim's no-reversal rule.
  function segmentArea(p,release,limit,dt) {
    const slope=pressureRate(release),bound=release?0:limit;
    const t=Math.min(dt,(bound-p)/slope);
    return t*(p+.5*slope*t)+(dt-t)*bound;
  }
  function area(p,release,limit,dt,delay) {
    if(delay<=0) return segmentArea(p,release,limit,dt);
    if(delay>=dt) return segmentArea(p,!release,limit,dt);
    const split=brakePressure(p,!release,limit,delay);
    return segmentArea(p,!release,limit,delay)+segmentArea(split,release,limit,dt-delay);
  }
  function pressureImpulse(p,release,limit,dt,delay=0) {
    if(typeof release!=='boolean' || ![p,limit,dt,delay].every(Number.isFinite) ||
       p<0 || p>limit || limit>1 || dt<0 || dt>model.controllerS ||
       delay<0 || delay>model.controllerS) throw new RangeError('Invalid pressure interval');
    return area(p,release,limit,dt,delay);
  }

  // Signed longitudinal force per newton of normal load on each axle,
  // averaged over its two tyres at the predicted midpoint velocities.
  // f = .5 - h/L * (f*front + (1-f)*rear). No pitch inertia.
  const pitch=corner.height/wheelbase;
  function midpointFront(front,rear) {
    if(!(Math.abs(front)<=1.2+1e-12 && Math.abs(rear)<=1.2+1e-12 &&
         Number.isFinite(front) && Number.isFinite(rear))) throw new RangeError('Invalid traction coefficient');
    return (.5-pitch*rear)/(1+pitch*(front-rear));
  }

  function midpoint(s,wheels,demand,dt,elapsed,analytic,midLoad) {
    const h=dt/2;
    for(const w of wheels) contactForce(w,s,w.rim);
    const start=resultant(wheels);
    const mid={u:s.u+h*(start.fx/M+s.yaw*s.v),v:s.v+h*(start.fy/M-s.yaw*s.u),
      yaw:s.yaw+h*start.moment/model.yawInertiaKgM2};
    for(const w of wheels) {
      const delay=(w.delayS??0)-elapsed;
      const pressure=analytic?area(w.pressure,w.release,demand,dt,delay)/dt:ramp(w,demand,elapsed,h);
      const half=analytic?area(w.pressure,w.release,demand,h,delay)/h:(w.pressure+pressure)/2;
      const rim=brakeRim(w,half,h);
      // Keep the old loads in the predictor. Solve the new loads together
      // before applying either the rim impulse or the chassis impulse.
      if(midLoad) w.load=1;
      contactForce(w,mid,rim);
      if(midLoad) w.midPressure=pressure;
      else w.rim=brakeRim(w,pressure,dt);
      w.pressure=ramp(w,demand,elapsed,dt);
    }
    if(midLoad) {
      const front=midpointFront((wheels[0].fx+wheels[1].fx)/2,(wheels[2].fx+wheels[3].fx)/2);
      for(const w of wheels) {
        w.load=M*g/2*(w.x>0?front:1-front);
        w.fx*=w.load;
        w.fy*=w.load;
        w.rim=brakeRim(w,w.midPressure,dt);
      }
    }
    const f=resultant(wheels);
    // Express the midpoint impulse in the initial axes for advanceBody.
    const angle=s.yaw*h,c=Math.cos(angle),d=Math.sin(angle);
    return {...f,bodyFx:f.fx,fx:c*f.fx-d*f.fy,fy:d*f.fx+c*f.fy};
  }

  // Dense recording includes every integration boundary, starting at t=0.
  function turnRun(p,abs,dt=.001,controller=updateValves,analytic=false,dense=false) {
    const interval=controlTicks(dt);
    const {midLoad=false}=p;
    if(interval<10 || ![p.speed,p.pedal,p.left,p.right].every(Number.isFinite) ||
       p.speed<0 || p.speed>130 || p.pedal<0 || p.pedal>100 ||
       Math.min(p.left,p.right)<.1 || Math.max(p.left,p.right)>1.2 ||
       ![abs,p.transfer,p.pair,analytic,midLoad,dense].every(v=>typeof v==='boolean'))
      throw new RangeError('Invalid split-road inputs or step above 1 ms');
    const speed=p.speed/3.6,samples=[];
    const s={u:speed,v:0,speed,yaw:0,heading:0,x:0,y:0,distance:0};
    const wheels=[p.left,p.right,p.left,p.right].map((mu,i)=>({
      mu,x:i<2?a:-a,y:i%2?b:-b,rim:speed,pressure:0,release:false,cycles:0,
      load:mass*g,fx:0,fy:0,lock:0
    }));
    let force=resultant(wheels),peak=0,peakBrake=0,peakRate=0,peakOffset=0,peakHeading=0;
    let stopped=speed===0,maxLoadErrorN=0,maxPitchErrorN=0;
    // The valves sense longitudinal braking slip, even during a slide.
    function slip(w) {
      const forward=s.u-s.yaw*w.y;
      return forward?clamp(1-w.rim/forward):0;
    }
    function record(t) {
      samples.push({t,x:s.x,y:s.y,distanceM:s.distance,speed:s.speed,
        forwardMS:s.u,lateralMS:s.v,headingRad:s.heading,yawRateRadS:s.yaw,
        moment:force.moment,brakingMomentNm:force.braking,
        wheels:wheels.map(w=>({slip:slip(w),rim:w.rim,pressure:w.pressure,
          loadN:w.load,fxN:w.fx,fyN:w.fy}))});
    }
    record(0);
    const steps=model.cutoffS/model.controllerS*interval;
    for(let i=0;i<steps && !stopped;i++) {
      const loads=wheelLoads(p.transfer?-(force.bodyFx??0)/(M*g):0,0);
      if(abs && i%interval===0) controller(wheels,slip,s.speed,p.pair);
      for(let j=0;j<4;j++) {
        const w=wheels[j];
        if(slip(w)>=.99) w.lock+=dt;
        w.load=1000*loads[j];
      }
      force=midpoint(s,wheels,p.pedal/100,dt,i%interval*dt,analytic,midLoad && p.transfer);
      if(midLoad) {
        const front=wheels[0].load+wheels[1].load,rear=wheels[2].load+wheels[3].load;
        maxLoadErrorN=Math.max(maxLoadErrorN,Math.abs(front+rear-M*g));
        const expected=M*g/2-(p.transfer?pitch*force.bodyFx:0);
        maxPitchErrorN=Math.max(maxPitchErrorN,Math.abs(front-expected));
      }
      advanceBody(s,force,dt);
      peak=Math.max(peak,Math.abs(force.moment));
      peakBrake=Math.max(peakBrake,Math.abs(force.braking));
      peakRate=Math.max(peakRate,Math.abs(s.yaw));
      peakOffset=Math.max(peakOffset,Math.abs(s.y));
      peakHeading=Math.max(peakHeading,Math.abs(s.heading));
      // Never freeze a moving rim, a spin in place or a sideways slide.
      if(s.speed<model.restMS && Math.abs(s.yaw)*Math.hypot(a,b)<model.restMS &&
         wheels.every(w=>Math.abs(w.rim)<model.restMS)) {
        stopped=true;
        s.u=s.v=s.yaw=s.speed=0;
        for(const w of wheels) {
          w.rim=w.fx=w.fy=0;
          w.load=mass*g;
        }
        force=resultant(wheels);
      }
      if(dense || (i+1)%interval===0 || stopped) record((i+1)*dt);
    }
    return {samples,stats:{stopped,durationS:samples.at(-1).t,distanceM:s.distance,
      forwardM:s.x,lateralM:s.y,headingRad:s.heading,finalSpeed:s.speed,
      peakMomentNm:peak,peakBrakingMomentNm:peakBrake,peakYawRateRadS:peakRate,
      peakOffsetM:peakOffset,peakHeadingRad:peakHeading,
      ...(midLoad?{maxLoadErrorN,maxPitchErrorN}:{}),
      lockTimeS:wheels.map(w=>w.lock),releases:wheels.map(w=>w.cycles),dt}};
  }

  function stepDrift(coarse,fine) {
    if(coarse.dt!==2*fine.dt) throw new RangeError('Expected a half-step run');
    const delta={sameOutcome:coarse.stopped===fine.stopped};
    for(const key of ['distanceM','durationS','forwardM','lateralM','headingRad','peakMomentNm','finalSpeed'])
      delta[key]=fine[key]-coarse[key];
    return delta;
  }

  // Compare only common 10 ms records. A terminal rest sample can be off-grid.
  // A pressure difference identifies a response, not necessarily the first
  // differing valve command (a saturated pressure can mask that command).
  function firstPressureSplit(a,b) {
    for(let i=1;i<Math.min(a.length,b.length);i++) {
      if(Math.abs(a[i].t-i/100)>1e-10 || Math.abs(b[i].t-i/100)>1e-10) break;
      const wheel=a[i].wheels.findIndex((w,j)=>Math.abs(w.pressure-b[i].wheels[j].pressure)>1e-8);
      if(wheel>=0) return {wheel,commandS:a[i-1].t,slip:[a,b].map(r=>r[i-1].wheels[wheel].slip),
        nextPressure:[a,b].map(r=>r[i].wheels[wheel].pressure)};
    }
    return null;
  }
  Object.assign(GameTricks,{turnRun,turnModel:model,resultant,advanceBody,stepDrift,firstPressureSplit,pressureImpulse,midpointFront});
})();
