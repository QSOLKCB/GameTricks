(() => {
  'use strict';
  const slider = (key,name,value,min,max,step,unit='') => ({ key,name,value,min,max,step,unit });
  const toggle = (key,name,value=false) => ({ key,name,value });
  const select = (key,name,value,options) => ({ key,name,value,options });
  GameTricks.labs = [
    {
      id:'alpine', title:'Level of detail', category:'Rendering', animated:true,
      description:'Reduce distant geometry and see how much detail survives in the mountain skyline.',
      alt:'Five mountain ridges, a forest lookout and a lake at sunset.',
      compare:['Full mesh','Adaptive LOD'],
      fields:[slider('radius','Detail distance',540,60,2400,10,' m'),slider('haze','Atmospheric haze',85,0,100,1,'%'),
        slider('travel','Camera travel',34,0,90,1,' px'),toggle('wire','Wireframe')],
      try:'Turn on Wireframe and Compare. Drag the divider across a peak, then drop the detail distance below 180 m. Where does the outline change first?',
      idea:'Five projected grids sit at 180, 450, 820, 1,450 and 2,400 metres. Inside the chosen radius each uses 256 × 16 cells. Beyond it, stride doubles on both axes. Beyond twice the radius it quadruples. Haze can soften a transition but cannot restore an edge.',
      code:'stride = distance <= radius ? 1\n       : distance <= 2 * radius ? 2 : 4\ntriangles = 2 * (256 / stride) * (16 / stride)',
      limits:'Only the ridge meshes count. The sky, tree silhouettes, lookout and water are separate drawing work. The camera slides cached layers sideways. A game with forward travel should add hysteresis or cross-fades at the thresholds and measure actual frame time.',
      files:'alpine.js · kernels.js', source:0
    },
    {
      id:'relief', title:'Parallax occlusion', category:'Shading',
      description:'Trace a height field to give a flat metal panel depth at an oblique viewing angle.',
      alt:'Orange industrial panels with recessed seams, fasteners and light strips.',
      compare:['Flat UVs','Parallax'],
      fields:[slider('angle','View angle',52,0,76,1,'°'),slider('depth','Relief depth',17,0,35,1,'%'),
        slider('layers','Depth layers',32,4,64,4)],
      try:'Compare the raised centres with the flat texture. Lower the layer count to four and look along the seams. Return the view to 0° to make both sides coincide.',
      idea:'Walk into a periodic depth map along the projected view direction. When the ray passes below the surface, interpolate between the last two samples. The hit shifts texture coordinates while the outer boundary stays flat.',
      code:'gap = depth(uv - offset * t) - t\nweight = previousGap / (previousGap - gap)',
      limits:'The canvas evaluates a virtual two-triangle plane in software. Reads count height lookups per shaded pixel, excluding the colour fetch. Thin features can be missed and grazing angles can shimmer. This tests standard POM. The silhouette technique discussed in the video is a hypothesis.',
      files:'materials.js · kernels.js', source:2
    },
    {
      id:'texture', title:'Procedural textures', short:'Tiny textures', category:'Storage',
      description:'Grow a seamless stone tile from a compact recipe and measure the memory it expands into.',
      alt:'A repeating mineral texture with jade, teal and gold veins.',
      compare:['No warp','Warped'],
      fields:[slider('seed','Seed',94,1,999,1),slider('bands','Vein frequency',6,1,16,1),
        slider('warp','Domain warp',48,0,100,1,'%'),select('size','Tile resolution','512',{'128':'128 × 128','256':'256 × 256','512':'512 × 512','1024':'1024 × 1024'}),
        toggle('repeat','Show repeats')],
      try:'Switch on Show repeats to inspect the seams. Keep the seed fixed and increase resolution. Export the PNG to compare its actual encoded size with the raw RGBA allocation.',
      idea:'A seeded table supplies periodic value noise at six frequencies. A second pass warps the sampling coordinates before a palette turns the field into veins. The compact JSON recipe regenerates a square tile locally.',
      code:'bytes = width × height × 4\nrecipeBytes = UTF8(JSON.stringify(recipe)).length',
      limits:'Recipe size excludes generator code, palette and runtime. RGBA bytes cover one pixel buffer only. Generation time excludes canvas upload and PNG encoding. For a game, compare total distribution size, startup time and peak memory against shipping compressed textures.',
      files:'stone.js · materials.js', source:1
    },
    {
      id:'rig', title:'Suspension rig', category:'Physics', animated:true, overlay:true,
      description:'Tune one corner of a car and follow its response to a single bump over four seconds.',
      alt:'A yellow coupé above a graph of road and sprung mass displacement over time.',
      compare:['Undamped','Tuned'],
      fields:[slider('rate','Spring rate',32,16,65,1,' kN/m'),slider('damping','Damping ratio',.32,0,1.5,.01),
        slider('bump','Bump height',8,0,12,1,' cm')],
      try:'Enable Compare to add the undamped trace. Set the damping ratio near 1 and watch the body settle. Increase the bump and see how the peak force changes.',
      idea:'A 320 kg sprung mass starts at static sag. The road rises and falls smoothly over 0.4 seconds. A spring and damper support the body at 240 fixed steps per second. The two visible wheels illustrate the same corner.',
      code:'c = 2ζ√(km)\nx = mg/k + road − body\nload = x > 0 ? max(0, kx + cẋ) : 0',
      limits:'The peak load includes static weight. Wheel position follows the road directly. The model omits unsprung mass, tyre deformation, pitch, travel stops and lateral forces. A game controller needs independent contacts at each wheel.',
      files:'rig.js · kernels.js', source:3
    },
    {
      id:'probe', title:'Reflection probes', category:'Lighting',
      description:'Turn the camera around a chrome sphere and test how a cached panorama sells the reflection.',
      alt:'A reflective metal sphere in an orange and blue studio.',
      compare:['Frozen lookup','View dependent'],
      fields:[slider('yaw','Camera yaw',54,-180,180,1,'°'),slider('roughness','Roughness',9,0,100,1,'%'),
        slider('reflectivity','Reflectivity',94,0,100,1,'%')],
      try:'Compare the two halves at 0° and rotate the camera. On the left the environment stays glued to the sphere. On the right the reflection tracks the view.',
      idea:'For every sphere pixel, reflect a parallel eye ray about the surface normal. Rotate its longitude by the camera yaw, then read a synthetic studio panorama. The background turns on both sides.',
      code:'R = 2 dot(N, V) N − V\nu = 0.5 + atan2(R.x, R.z) / (2π) + yawTurns',
      limits:'The read count covers the sphere only. The panorama is rebuilt on parameter changes. A blur stands in for roughness. This distant probe cannot reproduce nearby objects moving relative to one another. The rally clip inspired this test and does not establish how that scene was made.',
      files:'materials.js · kernels.js', source:4
    },
    {
      id:'maths', title:'Fast inverse square root', short:'Fast inverse sqrt', category:'Maths', overlay:true,
      description:'Compare bit-level estimates with native maths, then measure what each Newton step buys.',
      alt:'Signed relative error against input x from 1 to 4, with reference and estimate at the selected input.',
      compare:['Bit seed','Refined'],
      fields:[select('method','Algorithm','classic',Object.fromEntries(Object.entries(GameTricks.methods).map(([id,m])=>[id,m.name]))),
        slider('passes','Newton steps',1,0,2,1),slider('x','Inspect input',2.25,1,4,.001)],
      try:'Set Newton steps to zero. Add one step, then two. Compare overlays the unrefined seed on a common scale. Try the second constant and the square root and reciprocal variants. Run a benchmark to test this browser.',
      idea:'A shared four-byte buffer reinterprets a positive normal float32 as an unsigned integer. Adjusting its exponent gives an initial estimate. Each refinement rounds back to float32. Peak and RMS relative errors use 4,097 evenly spaced samples from 1 to 4, including both endpoints.',
      code:'i = 0x5f3759df − (bits(x) >>> 1)\ny = float(i)\ny = f32(y × (1.5 − 0.5 × x × y × y))',
      limits:'The plot rescales vertically. JavaScript intermediates are binary64. The benchmark times 262,144 evaluations per path with one warm-up and eight alternating rounds. It includes guards and function calls. Native results round to float32 for timing. The plot uses unrounded references. Check performance on the target engine and guard zero-length vectors.',
      files:'math.js · kernels.js', source:5
    },
    {
      id:'occlusion', title:'Occlusion culling', category:'Visibility',
      description:'Slide past the shutters and see which cargo boxes the renderer can safely skip.',
      alt:'A sunset freight yard viewed through two sliding blast doors.',
      compare:['Draw all in view','Cull hidden boxes'],
      fields:[slider('camera','Camera offset',.55,-3,3,.05,' m'),slider('opening','Door opening',42,0,100,1,'%'),
        toggle('xray','X-ray shutters'),toggle('freeze','Freeze culling at centre')],
      try:'Compare with solid doors. Both halves should match. Switch on X-ray shutters to see the skipped boxes. Freeze culling and move sideways to expose holes from an outdated visibility decision.',
      idea:'Project the near and far corners of each box, discard boxes outside the screen, then test the remaining horizontal spans against the opaque, full-height shutters. Keep every span touching the opening or its two-pixel margin.',
      code:'hidden = behindDoor && (right < gapLeft − 2\n                     || left > gapRight + 2)',
      limits:'Only the doors occlude. The reference still excludes off-screen boxes. X-ray changes the drawing of the doors after the test. Missed bounds count skipped boxes whose live bounds reach the opening, even if other cargo would hide them. Freezing keeps the current opening but tests it from camera offset zero.',
      files:'occlusion.js · spatial.js', source:0, at:96
    },
    {
      id:'interiors', title:'Window interiors', category:'Shading',
      description:'Look through six flat windows and move the eye point to reveal the walls behind the glass.',
      alt:'Six lit rooms with pendant lamps, workstations, bookshelves and coloured reflections.',
      compare:['Flat image','Interior mapping'],
      fields:[slider('eyeX','Eye offset',-174,-680,680,2,' px'),slider('eyeY','Eye height offset',36,-400,400,2,' px'),
        slider('depth','Room depth',1.1,0,2.5,.05,' widths'),slider('glass','Glass reflection',23,0,100,1,'%')],
      try:'Turn the reflection down. Compare the pictures as you move the eye point sideways. At zero depth both halves should show only the back walls.',
      idea:'Each window starts a ray at its surface. Find the first intersection with one of five faces inside a virtual box, then sample the corresponding patch in a texture atlas. The furniture and lighting are drawn into the textures.',
      code:'t = min(depth, distanceToX / abs(dx),\n               distanceToY / abs(dy))\nhit = windowUV + t × direction',
      limits:'Back wall is the projected rear area across the six openings before the frames and glass. The building stays fixed while the virtual eye moves. Furniture has no independent depth. WebGL 2 uses a fragment shader. A software sampler uses the same atlas when WebGL is unavailable.',
      files:'interiors.js · spatial.js', source:0, at:611
    },
    {
      id:'forest', title:'Impostor forests', category:'Rendering',
      description:'Trade distant fir trees for cached views and inspect the silhouettes as the camera moves.',
      alt:'A sunlit woodland trail with low-poly fir trees and mountains in the distance.',
      compare:['Full meshes','Mesh + cards'],
      fields:[slider('camera','Camera offset',0,-5,5,.1,' m'),slider('range','Mesh radius',18,0,100,1,' m'),
        select('views','Views per tree','8',{'1':'1 · Fixed','4':'4 · Quarter turns','8':'8 · Eighth turns','16':'16 · Fine steps'}),
        toggle('mark','Outline meshes and cards')],
      try:'Set the mesh radius to zero. Compare one cached view against sixteen and slide sideways. Outlines mark live meshes in cyan and impostors in gold. Raise the radius to 100 m for an all-mesh check.',
      idea:'Render the same asymmetrical fir from equally spaced directions into transparent tiles. Beyond the radius, select the nearest view in the tree’s local coordinates and scale a camera-facing rectangle by projected height.',
      code:'slot = round((treeYaw − bearing) × views / 2π)\nslot = positiveModulo(slot, views)',
      limits:'One mesh has 86 triangles. Each canvas image counts as two triangle equivalents. The estimate excludes baking, shadows, blending and overdraw. The atlas figure is raw RGBA for the selected views of one shared tree. Distant cards cannot reproduce exact perspective, and changing slots can cause a pop.',
      files:'forest.js · spatial.js', source:0, at:203
    },
    {
      id:'temporal', title:'Temporal reconstruction', short:'Temporal resolve', category:'Sampling',
      animated:true, frames:60,
      description:'Recover detail from four staggered frames and expose ghost trails around a moving ship.',
      alt:'A small racing spacecraft crosses a striped sun above a neon city.',
      compare:['Single frame','Temporal resolve'],
      fields:[slider('frame','Frame',15,0,59,1),slider('speed','Travel per frame',8,0,12,1,' px'),
        slider('blend','History weight',100,0,100,1,'%'),toggle('motion','Motion vectors',true),
        toggle('reject','Reject changed surfaces',true)],
      try:'Play or scrub the sequence. Compare the one-pixel stars and the ship’s outline. Disable both safeguards to make trails visible. Restore rejection first, then motion vectors. Set travel to zero and history weight to 100% to check exact static recovery.',
      idea:'Each input samples one of four positions in every 2 × 2 block. For a missing pixel, search three earlier frames at its previous position. Optionally reject a different surface ID. Blend valid history with the current block sample, otherwise keep the current sample.',
      code:'previousX = x + oldObjectX − currentObjectX\nvalid = sampledAt(previousX, y) && sameSurface\nresolved = valid ? mix(current, history, weight) : current',
      limits:'Mean absolute error (MAE) compares RGB channels against the native 480 × 280 frame on a 0–255 scale. Each input has 33,600 colour samples. The experiment uses ideal full-resolution surface masks and integer motion. It recreates four inputs for each frame so replay works when scrubbing. This is a sampling demonstration with no throughput claim.',
      files:'temporal.js', source:0, at:486
    },
    {
      id:'viewmodel', title:'Weapon camera', category:'First person', cut:76,
      description:'Separate the weapon projection from the world camera and test clipping against a nearby wall.',
      alt:'A three-dimensional induction tool with a glowing sight in a hangar beside a striped wall.',
      compare:['World camera','Test camera'],
      fields:[slider('worldFov','World field of view',90,55,115,1,'°'),slider('toolFov','Weapon field of view',74,50,110,1,'°'),
        slider('wall','Wall distance',.36,.15,1.3,.01,' m'),slider('scale','Scale about eye',100,10,100,5,'%'),
        toggle('isolate','Separate weapon pass',true),toggle('aim','Aim down sights')],
      try:'Move the divider across the barrel. Change the world field of view while the weapon uses its own lens. Switch off the separate pass and shrink the model until it clears the wall. Aim down sights to check the reticle.',
      idea:'Rasterise an original 3D model with its own depth buffer. The world camera tests its closest fragments against the wall. The separate pass composites the weapon after the world and uses an independent horizontal field of view. Scaling every eye-space coordinate together shortens its reach without changing its projected position.',
      code:'f = 600 / tan(horizontalFov / 2)\nscreenX = 600 + f × (scale × x) / (scale × z)',
      limits:'Wall loss measures the fraction of projected weapon pixels hidden by the bulkhead. The reference uses a full-size model with shared depth. The separate pass ignores that wall. A game still needs world-space interaction tests and a near-wall pose. The reticle stays at the centre of the world view.',
      files:'viewmodel.js · spatial.js', source:0, at:571
    }
  ];
})();
