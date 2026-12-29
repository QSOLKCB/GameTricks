import {test,expect} from 'bun:test';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {ports,writePort} from '../tools/port.js';

const read=path=>readFile(join(import.meta.dir,'..',path),'utf8');
const failures={
  shadows:k=>[()=>k.snapCentre(1,0),()=>k.shadowPose(64,1),()=>k.edgeScore([],[],1)],
  history:k=>[()=>k.historyWindow(40,0,'reset'),()=>k.cutError([NaN],[0]),
    ()=>k.resolveShadow([{samples:[0],cx:.1}],1,true,false),
    ()=>k.resolveShadow([{samples:[1,0]},{samples:[1]}],1,false,false)],
  lighting:k=>[()=>k.thicknessSweep([Infinity],[]),()=>k.thicknessSweep([NaN],[1]),
    ()=>k.bakePanel(Infinity,1),()=>k.bakePanel(0,24),
    ()=>k.lookupProbe('unknown',false,0,0,0,0,1,0,1)],
  vehicle:k=>[()=>k.turnRun({},true),()=>k.splitRun({},true,.003),
    ()=>k.stepDrift({dt:.001},{dt:.001})]
};
for(const name of Object.keys(ports)) {
  test(name+' runs in a clean directory and leaves the host namespace untouched',async()=>{
    const dir=await mkdtemp(join(tmpdir(),'gt-port-'));
    try {
      const out=join(dir,name);
      await writePort(name,out,'fixture',read);
      const file=join(out,'gametricks.mjs');
      expect(await Bun.file(file).text()).not.toMatch(/\b(document|window\.|HTMLCanvasElement|OffscreenCanvas)\b|GameTricks\.scenes/);
      const host=globalThis.GameTricks;
      const k=await import(pathToFileURL(file).href);
      expect(k.revision).toBe('fixture');
      expect(globalThis.GameTricks).toBe(host);
      for(const key of ports[name].api.split(' ')) expect(k[key]).toBeDefined();
      for(const fail of failures[name](k)) expect(fail).toThrow(RangeError);
      const check=Bun.spawnSync([process.execPath,'example.mjs'],{cwd:out});
      expect(check.exitCode,check.stderr.toString()).toBe(0);
      expect(await Bun.file(join(out,'LICENSE')).text()).toBe(await read('LICENSE'));
      await expect(writePort(name,out,'fixture',read)).rejects.toThrow();
    } finally {
      await rm(dir,{recursive:true,force:true});
    }
  });
}
