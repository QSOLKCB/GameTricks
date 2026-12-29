// Build a portable ES module from the same classic scripts used offline.
// The CLI reads a single committed tree, including the example and licence.
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

export const ports={
  shadows:{
    files:['kernels','cascades','shadow-path'],
    api:'snapIndex snapCentre splits cascadeIndex casterDepth rasterMap makeMap mapShadow shadowPose shadowPair scoreShadows compareShadows measureShadows edgeScore projectedBands medianBands'
  },
  history:{
    files:['reuse'],
    api:'historyWindow resolveShadow cutError'
  },
  lighting:{
    files:['kernels','studio','screen','panel'],
    api:'studio depthHit thicknessSweep blocksRay contactStudy roverScene lightWell gather bakePanel lookupProbe orangeRay'
  },
  vehicle:{
    files:['kernels','vehicle','control','turn','valves','race-grip'],
    api:'tyreGrip wheelLoads brakeRun tractionRun splitRun updateValves turnRun turnModel resultant advanceBody stepDrift firstPressureSplit valveRun crossingPhase case677 pressureImpulse raceGrip flagGrip midpointFront loadCases'
  }
};

export async function writePort(name,out,revision,read) {
  if(!Object.hasOwn(ports,name)) throw new RangeError('Unknown technique');
  const {files,api}=ports[name];
  const source='https://github.com/QSOLKCB/GameTricks/tree/'+revision;
  const parts=['// GameTricks · Apache-2.0 · see LICENSE', '// '+source,
    'export const revision='+JSON.stringify(revision)+';'];
  if(files[0]!=='kernels') parts.push('const GameTricks={};');
  for(const key of files) {
    const path='src/'+key+'.js',code=await read(path);
    parts.push('// '+path);
    // kernels.js registers on globalThis in the site. Give it a private
    // namespace so importing the module never replaces a host game's state.
    parts.push(key==='kernels'?
      'const GameTricks=((globalThis)=>{\n'+code+'\nreturn globalThis.GameTricks;\n})({});':code);
  }
  parts.push('export const {'+api.split(' ').join(',')+'}=GameTricks;\n');
  const example=await read('tests/ports/'+name+'.mjs'),license=await read('LICENSE');
  const notes=[
    '# GameTricks · '+name,'','Source '+source,'','Apache-2.0. Keep LICENSE with the code.',
    '', 'Run `bun example.mjs` locally. Import named functions from `./gametricks.mjs`.',
    '', '[Units, assumptions and failure cases]('+source+'/README.md#take-a-technique-into-a-game)',''
  ];
  // Require a fresh directory. Never replace a consumer's existing files.
  await mkdir(out);
  for(const [path,body] of Object.entries({'gametricks.mjs':parts.join('\n'),
    'example.mjs':example,LICENSE:license,'README.md':notes.join('\n')}))
    await writeFile(join(out,path),body,{flag:'wx'});
}

if(import.meta.main) {
  const [name,out]=Bun.argv.slice(2);
  if(!Object.hasOwn(ports,name) || !out)
    throw new Error('Usage: bun tools/port.js '+Object.keys(ports).join('|')+' NEW_DIRECTORY');
  const git=(...args)=>{
    const r=Bun.spawnSync(['git',...args],{cwd:join(import.meta.dir,'..')});
    if(r.exitCode) throw new Error(r.stderr.toString());
    return r.stdout.toString();
  };
  const rev=git('rev-parse','HEAD').trim();
  await writePort(name,out,rev,path=>git('show',rev+':'+path));
  console.log(name,rev,out);
}
