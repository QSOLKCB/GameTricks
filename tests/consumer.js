// Loaded by profile_consumer.py in the destination page, without the site UI.
async ({mode,warm,count,scenario,keepTrace})=>{
  await import('/example.mjs');
  const {raceGrip,flagGrip,revision}=await import('/gametricks.mjs');
  const canvas=document.querySelector('#road');
  const gl=canvas.getContext('webgl',{alpha:false,antialias:true,depth:true});
  const info=gl?.getExtension('WEBGL_debug_renderer_info');
  const renderer=info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
  if(!renderer || /swiftshader|llvmpipe|software/i.test(renderer))
    throw new Error('Hardware WebGL unavailable');
  // Buffer payloads allocated through the destination's WebGL 1 path.
  const sizes=new Map();
  let live=0,peakBufferBytes=0;
  const allocate=gl.bufferData.bind(gl),remove=gl.deleteBuffer.bind(gl);
  gl.bufferData=(target,data,usage)=>{
    const buffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    live+=data.byteLength-(sizes.get(buffer)||0);
    sizes.set(buffer,data.byteLength);
    peakBufferBytes=Math.max(peakBufferBytes,live);
    allocate(target,data,usage);
  };
  gl.deleteBuffer=b=>{
    live-=sizes.get(b)||0;
    sizes.delete(b);
    remove(b);
  };

  const grip=(...args)=>raceGrip(...args).scale;
  // An unadapted Lab 20 load calculation misses the destination's axle cap.
  const brake=[-17,0,1.14,1,1,null];
  const boundary={native:Ruin.grip(...brake),ported:grip(...brake),uncapped:grip(...brake,false)};
  if(!(Math.abs(boundary.native-boundary.ported)<1e-12 &&
       Math.abs(boundary.native-boundary.uncapped)>.01)) throw new Error('Axle cap check failed');
  const view=Ruin.view(canvas,document.querySelector('#fx'));
  if(view.low) throw new Error('Unexpected canvas fallback');
  const create=()=>{
    const state=Ruin.create(0,0,1);
    state.clock=0;
    for(const c of state.cars) c.v=31;
    return state;
  };
  const controlStep=(state,i)=>{
    const brake=i>=54 && i<100;
    const input={gas:!brake,brake,steer:i<36 ? 0 : i<70 ? .6 : i<98 ? -.55 : 0};
    for(let k=0;k<2;k++) Ruin.step(state,input);
  };
  const trial=scenario?.startsWith('flag-')?await prepareFlag(scenario,raceGrip,flagGrip,keepTrace):
    scenario?await prepareTrial(scenario,raceGrip,keepTrace):null;
  let calls=0,maxScaleError=0;
  if(!trial) {
    globalThis.sceneGrip=(...args)=>{
      const expected=Ruin.grip(...args);
      maxScaleError=Math.max(maxScaleError,Math.abs(grip(...args)-expected));
      calls++;
      return expected;
    };
    const control=create();
    for(let i=0;i<warm+count;i++) controlStep(control,i);
    if(calls!==12*(warm+count) || !(maxScaleError<1e-12)) throw new Error('Grip mismatch');
  }
  globalThis.sceneGrip=mode==='native'?Ruin.grip:trial?.grip??grip;
  const {game,step}=trial?trial.prepare(warm,count):{game:create(),step:controlStep};
  const times=[],states=[];
  const pixels=new Uint8Array(innerWidth*innerHeight*4);
  for(let i=0;i<warm+count;i++) {
    const start=performance.now();
    step(game,i);
    view.draw(game,'race',game.clock,1/60);
    gl.readPixels(0,0,innerWidth,innerHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    const elapsed=performance.now()-start;
    if(i>=warm) times.push(elapsed);
    for(const c of game.cars) states.push(c.x,c.s,c.v,c.vx,c.slip);
  }
  if(gl.getError() || gl.isContextLost() || !states.every(Number.isFinite) ||
     gl.drawingBufferWidth!==innerWidth || gl.drawingBufferHeight!==innerHeight ||
     !pixels.some((v,i)=>i%4!==3 && v!==pixels[i%4])) throw new Error('Invalid race frame');
  return {mode,revision,renderer,boundary,peakBufferBytes,
    ...(trial?{report:trial.report,trace:trial.trace}:{calls,maxScaleError}),
    readbackBytes:pixels.byteLength,samples:gl.getParameter(gl.SAMPLES),times,states};
}
