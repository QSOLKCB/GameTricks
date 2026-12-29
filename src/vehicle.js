// Reuse Lab 04's 320 kg corner and Lab 16's friction circle.
// Forces are in kN in the load experiment, N in the braking integrator.
(() => {
  'use strict';
  const {suspension,tyreGrip,clamp}=GameTricks;
  const g=9.81,mass=320,staticLoad=mass*g/1000;
  const height=.54,track=1.58,wheelbase=2.65;

  // Order FL, FR, RL, RR. Positive turn is right, loading the left tyres.
  function wheelLoads(brake,turn) {
    if(!Number.isFinite(brake) || !Number.isFinite(turn)) throw new RangeError('Invalid acceleration');
    const weight=4*staticLoad;
    const front=weight*clamp(.5+brake*height/wheelbase);
    const lateral=weight*turn*height/(2*track);
    const axle=load=>{
      const left=clamp(load/2+lateral,0,load);
      return [left,load-left];
    };
    return [...axle(front),...axle(weight-front)];
  }
  function loadRun(p) {
    const rig=suspension({rate:32,damping:p.damping,bump:p.bump});
    const ease=x=>.5-.5*Math.cos(Math.PI*clamp(x));
    const samples=rig.samples.map(({t,load})=>{
      const brake=p.brake*ease(t/.6)*ease((2.45-t)/1.5);
      const turn=p.turn*ease((t-.25)/.8)*ease((3.5-t)/1.05);
      const loads=wheelLoads(brake,turn);
      // Only the front-left corner rides over the bump. Its vertical impulse
      // can change the total instantaneous support force on the chassis.
      loads[0]=Math.max(0,loads[0]+load/1000-staticLoad);
      const demand={longitudinal:-brake*staticLoad,lateral:turn*staticLoad,mu:p.mu};
      const base=tyreGrip({...demand,load:staticLoad});
      const tyres=loads.map(load=>tyreGrip({...demand,load}));
      const delivered=tyres.reduce((sum,r)=>sum+r.delivered,0);
      return {t,brake,turn,loads,tyres,delivered,requested:4*base.request,baseline:4*base.delivered};
    });
    return {dt:rig.dt,samples,staticLoad};
  }

  // Synthetic tyre response. On the sliding branch the force falls towards
  // 64% of peak. Neither this curve nor the controller is vehicle calibration.
  function brakeCurve(slip) {
    const s=clamp(slip);
    if(s<.15) return s/.15;
    return 1-.36*(s-.15)/.85;
  }
  const radius=.32, inertia=1.2;
  function releaseValve(previous,s,target,speed) {
    if(speed<1.5 || s<target-.03) return false;
    return s>target+.03 || previous;
  }
  const pressureRate=release=>release?-9:4;
  const brakePressure=(pressure,release,pedal,dt)=>clamp(pressure+dt*pressureRate(release),0,pedal);
  // Never round a requested physics step to a different controller rate.
  function controlTicks(dt) {
    const n=Math.round(.01/dt);
    if(!Number.isFinite(dt) || n<1 || n>1000 || Math.abs(n*dt-.01)>1e-15)
      throw new RangeError('Expected 1 to 1000 equal steps per 10 ms');
    return n;
  }
  function checkBrakes(p,abs,friction) {
    if(typeof abs!=='boolean' || !Number.isFinite(p.speed) || !Number.isFinite(p.speed*20) || p.speed<0 ||
       !Number.isFinite(p.pedal) || p.pedal<0 || p.pedal>100 ||
       friction.some(mu=>!Number.isFinite(mu) || mu<0 || !Number.isFinite(mu*4*mass*g)))
      throw new RangeError('Invalid braking inputs');
  }
  function brakeRun(p,abs,dt=.001) {
    checkBrakes(p,abs,[p.mu]);
    if(abs && !(Number.isFinite(p.target) && p.target>=0 && p.target<=1))
      throw new RangeError('Invalid slip target');
    const pedal=p.pedal/100;
    const peak=p.mu*mass*g;
    const interval=controlTicks(dt), duration=20;
    let speed=p.speed/3.6,omega=speed/radius,pressure=0,x=0;
    let release=false,releases=0,lockTime=0,peakSlip=0;
    const slip=()=>speed>0?clamp(1-omega*radius/speed):0;
    const samples=[];
    const record=t=>samples.push({t,x,speed,rim:omega*radius,pressure,slip:slip()});
    record(0);
    for(let i=0;i<Math.round(duration/dt) && speed>0;i++) {
      const s=slip();
      peakSlip=Math.max(peakSlip,s);
      if(s>=.99) lockTime+=dt;
      if(i%interval===0) {
        const open=abs && releaseValve(release,s,p.target,speed);
        if(open && !release) releases++;
        release=open;
      }
      pressure=brakePressure(pressure,release,pedal,dt);
      const torque=2200*pressure;
      // Limit the traction impulse to that needed to equalise road and rim
      // speeds in one step. This prevents a numerical reversal near rest.
      const equalise=((speed-radius*omega)/dt+radius*torque/inertia)/
        (1/mass+radius*radius/inertia);
      const force=Math.min(peak*brakeCurve(s),Math.max(0,equalise));
      const next=Math.max(0,speed-dt*force/mass);
      omega=Math.max(0,omega+dt*(force*radius-torque)/inertia);
      x+=dt*(speed+next)/2;
      speed=next;
      if(!speed) omega=0;
      if((i+1)%interval===0 || !speed) record((i+1)*dt);
    }
    const last=samples.at(-1);
    const stats={distanceM:x,durationS:last.t,stopped:speed===0,lockTimeS:lockTime,
      releases,peakSlip,finalSpeed:speed,dt};
    return {samples,stats};
  }
  GameTricks.corner={mass,g,radius,inertia,track,wheelbase,height,releaseValve,pressureRate,brakePressure,controlTicks,checkBrakes};
  Object.assign(GameTricks,{wheelLoads,loadRun,brakeCurve,brakeRun});
})();
