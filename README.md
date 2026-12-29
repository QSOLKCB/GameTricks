[![GameTricks v1.0.0 — THE GAUNTLET. Run the labs](docs/gametricks-banner.svg)](https://qsolkcb.github.io/GameTricks/)

[![Release v1.0.0](https://img.shields.io/badge/release-v1.0.0-c0fa72?style=flat-square)](https://github.com/QSOLKCB/GameTricks/releases/tag/v1.0.0)
[![GameTricks labs CI on main](https://github.com/QSOLKCB/GameTricks/actions/workflows/labs.yml/badge.svg?branch=main)](https://github.com/QSOLKCB/GameTricks/actions/workflows/labs.yml?query=branch%3Amain)
[![26 interactive labs](https://img.shields.io/badge/labs-26-63e3f5?style=flat-square)](#twenty-six-experiments)
[![4 portable ES modules](https://img.shields.io/badge/ES_modules-4-ffb44e?style=flat-square)](#take-a-technique-into-a-game)
[![Apache 2.0 licence](https://img.shields.io/badge/licence-Apache_2.0-d1d5db?style=flat-square)](LICENSE)

# GameTricks

**[Run the labs](https://qsolkcb.github.io/GameTricks/)** · [Download v1.0.0 (ZIP)](https://github.com/QSOLKCB/GameTricks/archive/refs/tags/v1.0.0.zip) · [Run offline](#run-offline) · [Measurements](docs/RESULTS.md) · [Video notes and references](docs/SOURCES.md) · [Roadmap](ROADMAP.md)

Can you spot the moment a mountain loses three quarters of its triangles? Does a bit trick still beat the browser's square root? Change one variable, compare the result, and keep the measurements for the game that might use it.

## [v1.0.0 — THE GAUNTLET](https://github.com/QSOLKCB/GameTricks/releases/tag/v1.0.0)

**Check the one-tick fix.** Open [Lab 26 at 41% with the brake pedal released](https://qsolkcb.github.io/GameTricks/#splitabs?pedal=0&frame=41) and select **Export result**. In the JSON, `measured.current.t` should be `8.2`. The old chart selected 8.19 seconds because the floating-point calculation fell just below sample 820. Append the exported `replay` fragment to your local `index.html` address to check the same sample offline.

The release also fixes traction-control timing, rejects invalid numerical inputs and preserves active settings in replay links. [The Gauntlet](docs/R006.md) replayed 1,118 offline exports across all 26 labs and matched 27,630 C99 and JavaScript float32 estimates bit for bit. See the [coverage and limits](ROADMAP.md#what-remains-to-test) before using a result in another game.

## Twenty-six experiments

| Lab | Try this | What to check before a port |
| --- | --- | --- |
| [01 · Level of detail](https://qsolkcb.github.io/GameTricks/#alpine?wire=true&compare=true&cut=50) | Drag the split across a ridge. Lower the detail radius, then remove the haze. | Count the submitted triangles and inspect popping at transitions. |
| [02 · Parallax occlusion](https://qsolkcb.github.io/GameTricks/#relief?compare=true) | Tilt the panels and reduce the number of layers. | Compare height reads with the seams and features the ray misses. |
| [03 · Procedural textures](https://qsolkcb.github.io/GameTricks/#texture) | Keep the seed fixed. Double the resolution and save the repeating tile as a PNG. | Record recipe bytes, raw memory, generation time and encoded size separately. |
| [04 · Suspension rig](https://qsolkcb.github.io/GameTricks/#rig?compare=true) | Overlay an undamped trace, then tune a 320 kg corner over a bump. | Check body rise, peak load and settling at a fixed physics step. |
| [05 · Reflection probes](https://qsolkcb.github.io/GameTricks/#probe?compare=true) | Turn the camera with half the reflection frozen. | Look for highlights that stick to the surface and missing local objects. |
| [06 · Fast inverse square root](https://qsolkcb.github.io/GameTricks/#maths) | Switch constants, change the Newton step count and run a local benchmark. | Compare peak and RMS errors with native maths on the target platform. |
| [07 · Occlusion culling](https://qsolkcb.github.io/GameTricks/#occlusion?compare=true&xray=true) | Turn off X-ray, freeze culling at the centre and move sideways. | Check that solid shutters produce the same pixels as drawing every in-view box. |
| [08 · Window interiors](https://qsolkcb.github.io/GameTricks/#interiors?compare=true) | Move the virtual eye across six windows and reduce room depth to zero. | Compare a flat texture with a ray-box shader and measure how much back wall remains visible. |
| [09 · Impostor forests](https://qsolkcb.github.io/GameTricks/#forest?compare=true&range=8) | Walk sideways, outline the swap and change the number of baked views. | Weigh the triangle reduction against atlas memory, overdraw and popping. |
| [10 · Temporal reconstruction](https://qsolkcb.github.io/GameTricks/#temporal?compare=true) | Play or scrub one frame at a time. Disable motion vectors and surface rejection. | Compare mean RGB error and inspect trails against the moving ship. |
| [11 · Weapon camera](https://qsolkcb.github.io/GameTricks/#viewmodel?compare=true&cut=76) | Change the two fields of view, toggle the separate pass and shrink the model about the eye. | Check wall clipping, on-screen size and reticle alignment. |
| [12 · Screen-space reflections](https://qsolkcb.github.io/GameTricks/#reflections?compare=true&look=105) | Look down, check Show sources and lower the step count. | Count probe fills, then find the orb missing from the static capture. |
| [13 · Baked lighting](https://qsolkcb.github.io/GameTricks/#baked?lamp=-2&compare=true) | Inspect the stale light pool, click Rebake here and change the map size. | Compare lightmap bytes with the mean RGB error against live lighting. |
| [14 · Ambient occlusion](https://qsolkcb.github.io/GameTricks/#ambient?samples=4&only=true) | Turn off the blur. Check the stair edges, then vary the sampling radius. | Look for noise, halos and lost contact detail. |
| [15 · Soft shadows](https://qsolkcb.github.io/GameTricks/#shadows?compare=true&only=true) | Lift the orange ball while keeping the others on the floor. | Check partial coverage and banding as the emitter and sample count change. |
| [16 · Tyre grip](https://qsolkcb.github.io/GameTricks/#grip?compare=true) | Drag the amber ring to brake while cornering, then reduce normal load. | Compare the friction circle with the excess force allowed by independent axis limits. |
| [17 · Volumetric lighting](https://qsolkcb.github.io/GameTricks/#volume?compare=true) | Close the station windows, then reopen them and cut the ray steps to four. | Separate surface lighting, haze, sample bands and jitter. |
| [18 · Cascaded shadow maps](https://qsolkcb.github.io/GameTricks/#cascades?compare=true&tint=true) | Inspect the depth bands, disable the tint and change the spacing. | Compare shadow error near the posts against map memory. |
| [19 · Temporal shadow reuse](https://qsolkcb.github.io/GameTricks/#reuse?compare=true&motion=false&reject=false) | Try a [camera cut](https://qsolkcb.github.io/GameTricks/#reuse?camera=keep&frame=40&compare=true). Switch from Keep history to Reset history. | Check the old shadow against a clean restart, then inspect the recovery curve. |
| [20 · Dynamic tyre loads](https://qsolkcb.github.io/GameTricks/#loads?compare=true&frame=18) | Scrub the front-left bump and reverse the turn. | Check each tyre’s available grip against the fixed-load estimate. |
| [21 · Anti-lock braking](https://qsolkcb.github.io/GameTricks/#abs?compare=true) | Compare full braking, a light pedal and no pedal. | Watch slip and pressure, compare wheel lock and check whether each car stops within 20 s. |
| [22 · Stabilised shadow cascades](https://qsolkcb.github.io/GameTricks/#stable?compare=true&mask=true) | Replay the original pan or [inspect the turn at frame 42](https://qsolkcb.github.io/GameTricks/#stable?path=turn&frame=42&compare=true&mask=true&cut=22). Step back one frame. | Compare shimmer with floor error and edge agreement. Try a tighter grid or blend across splits. |
| [23 · Contact shadows](https://qsolkcb.github.io/GameTricks/#contact?compare=true&view=errors) | Lift the rover and move the [extra blocker off screen](https://qsolkcb.github.io/GameTricks/#contact?view=errors&lift=.25&blocker=outside). | Drag across the thickness plot to separate missed blockers in amber from false hits in pink. |
| [24 · Screen-space global illumination](https://qsolkcb.github.io/GameTricks/#ssgi?compare=true) | Crop the [orange source](https://qsolkcb.github.io/GameTricks/#ssgi?panel=orange&compare=true&wall=true) and compare two probe settings. | Check lost light, excess light and probe reads. Reject any fill behind the partition. |
| [25 · Traction control](https://qsolkcb.github.io/GameTricks/#traction?compare=true) | Scrub past the change of grip at one second. Try a higher slip target. | Compare wheelspin duration and road speed after four seconds. |
| [26 · Four-wheel ABS](https://qsolkcb.github.io/GameTricks/#splitabs?compare=true) | Try [Turning](https://qsolkcb.github.io/GameTricks/#splitabs?turning=true&compare=true), swap sides and pair the valves. | Compare path length, lateral offset, heading and peak moment. Halve the step and inspect drift. |

Each lab includes **How it works**, a reference mode, the limits of the experiment and a starting point for porting it. **Export result** saves a local JSON record with settings, measurements and a replay fragment. Paste the fragment after the site URL or the local HTML filename to restore the settings. Labs 10, 19–22, 25 and 26 pause on export and record the selected frame. Timings and free-running animation phases can change on replay.

Replay links use the first value of each key. Use decimal numbers within the slider range, exact option names and `true` or `false` for switches. Empty and invalid values restore the field default. Numbers snap to the nearest tick with ties going up. Export saves the active experiment even after opening **All labs**. See the [replay checks and coverage by lab](docs/R006.md#coverage-by-lab).

### Inspect the turn

In Lab 22 choose **Hold, pan, turn & return**, enable **Compare** and select **Scan path**. The scan stops at the worst snapped split crossing when one exists. Drag the divider across the left-hand pillars. **Highlight changes** marks changes at a split in green. **Show spatial errors** reveals missing and excess shadow even at a standstill. Export the selected frame and append the JSON `replay` value to the local HTML filename to restore it.

The [R001 engineering report](docs/R001.md) includes the [worst crossing and its neighbour](docs/r001-crossing.png), [per-frame measurements](docs/r001-frames.csv) and the cost of adding the geometry checks.

Try [the 90° turn at 256²](index.html#stable?path=turn&matched=true&size=256&yaw=90&frame=32). Leave **Trial · fixed margins** on. Scan with **Blend across splits** off, then on. **Split half-width** starts at 15 cm. Try [half a projected texel](index.html#stable?path=turn&matched=true&size=256&yaw=90&frame=32&blend=true&band=half&lines=true) and scan again. Both blends lower the worst jump on the snapped grid, yet raise mean shimmer. Check floor error and read cost alongside the peak.

On [the 64² turn](index.html#stable?path=turn&matched=true&size=64&yaw=45&frame=32&blend=true&band=median&lines=true&compare=true), scan **¼ texel · path median** and then **¼ projected texel**. The median fixes each split's width across the 64 frames. On this turn the fixed widths reduce shimmer and depth reads, but the worst jump grows relative to the moving widths.

Try [the first split alone](index.html#stable?path=turn&matched=true&size=64&yaw=90&frame=52&blend=true&band=near&lines=true&compare=true), then **Median · last split only**. A width of zero means a hard boundary. On this 90° path the first band alone passed the [spatial, temporal and sampling checks](docs/R005.md). Enabling both raised shimmer.

### Inspect missing screen information

The [R002 report](docs/R002.md) pairs [six captures](docs/r002-lighting.png) with [measurements](docs/r002-measurements.json). The original uninterrupted flight, rover without an extra blocker and two-panel light well remain the defaults. The new cut and thickness curves accept pointer, touch and keyboard input. Export includes the selected frame or thickness and its curve. In Lab 24, **Compare** with the orange source cropped puts a zero contribution on each miss on the left and the probe fallback on the right.

### Inspect split-road braking

Lab 26 starts on the original straight rig. Enable **Turning** to release the yaw constraint. The car can slide sideways or backwards. The line follows the mass centre and the nose shows heading. **Compare** adds the pedal-only run. Try **Swap sides** and **Equal grip**, then open **Drift case**. At 55% pedal, changing the integration step moved the final heading by 19.4° in this game model.

The [R003 report](docs/R003.md) includes the [path view](docs/r003-braking.png), [measurements](docs/r003-measurements.json), signs and limitations. Export records the selected run, the differences between 0.5 ms and 1 ms and the first measured ABS pressure difference, when present. A car still moving at 20 s reports distance travelled and remaining speed.

Open [exact case 677](index.html#splitabs?turning=true&case677=true&valves=filtered&frame=100&compare=true). Flip **Half step** and watch the nose rotate. Change **Valve timing** to **Filtered + interpolated**. This settles the heading in this example, but the [full sweep](docs/QUALIFICATION.md) found longer stops. Turn off **Exact case 677** to restore the editable controls.

To isolate pressure integration, [replay the filtered commands](index.html#splitabs?turning=true&case677=true&valves=filtered&frame=100&compare=true&impulse=area). Under **Brake pressure** compare the two **1 ms log** choices. Both use the same valve schedule. Switch to **Live · analytic** and halve the step to see how changing the feedback affects heading. Export includes the original and applied logs for frozen runs.

Open [pitch case 125](index.html#splitabs?turning=true&loadCase=c125&impulse=frozen&frame=50&compare=true). Toggle **Midpoint axle loads**. Watch the front and rear loads during braking and compare the final heading differences. Repeat with **Exact case 293** under **Pitch test**. Change **Brake pressure** to **Live · midpoint** to let the valves respond to the new dynamics.

In [case 881](index.html#splitabs?turning=true&loadCase=c881&frame=100&compare=true), the first changed rear-left command at 0.47 s precedes a 114.76° difference between steps. Try **Exact case 264** to isolate step size with load transfer off. The [valve replay](docs/R005.md) tests a single 10 ms command change with the rest of the schedule fixed.

## Run offline

Extract the [v1.0.0 source ZIP](https://github.com/QSOLKCB/GameTricks/archive/refs/tags/v1.0.0.zip) or use a Git checkout. Open [index.html](index.html) in a browser and keep the neighbouring files in place.

The runtime uses HTML, CSS, classic JavaScript and Canvas 2D. Lab 08 uses a WebGL 2 fragment shader when available and otherwise samples the same room atlas in software. All 26 scenes and their thumbnails are generated locally. Source links open only on request. There are no runtime packages, account requirements, analytics or external assets.

The existing Pages site can serve the repository root. To check the same paths locally, run the following command in the repository and open [localhost](http://127.0.0.1:8000/).

```sh
uv run --no-project python -m http.server 8000 --bind 127.0.0.1
```

## Take a technique into a game

### Run a portable example

From a GameTricks Git checkout, choose **shadows**, **history**, **lighting** or **vehicle** and a new directory. The [export tool](tools/port.js) reads files from the committed HEAD. It leaves pending edits alone. Run this example with Bun.

```sh
bun tools/port.js vehicle ./vehicle-port
bun ./vehicle-port/example.mjs
```

The example checks a +790 N·m clockwise moment, a 100.81 m path and mirrored offsets. Copy the directory with its Apache 2.0 licence and source record. Import named functions from `gametricks.mjs` in a game. The generated module has a private namespace, no dependencies and no UI. The workshop itself still opens directly from disk without an export step.

| Portable example | Smallest useful call and expected output | Units and failure case |
| --- | --- | --- |
| [Shadows](tests/ports/shadows.mjs) | `snapCentre(.31,.2)` gives 0.4. `compareShadows(p)` returns snapped then free scores for one pose. | Metres on a common light-space lattice. Positive pitch is required. A changing pitch can move an edge even after snapping. |
| [History](tests/ports/history.mjs) | `historyWindow(40,8,'reset')` gives one sample. `cutError([1,0],[0,0])` gives one changed pixel and 0.5 mean error. | Frame indices 0–79, cuts at 0 and 40. Motion uses whole pixels. Unequal mask lengths or fractional motion invalidate the resolve. |
| [Contacts](tests/ports/lighting.mjs) | `thicknessSweep([.05,.06,Infinity],[0,1,1])[0]` gives two misses and one false hit at 0.05 m. | One minimum gap in metres per independent blocker flag. Infinity means no candidate. An invisible blocker cannot be recovered from depth. |
| [Probe rejection](tests/ports/lighting.mjs) | `lookupProbe('local',true,0,1,0,-1,0,0,4)` returns null and skips the read. | XYZ and reach in metres, Y up, unit world direction. The authored room test prevents this leak. Edge leaks remain. Zero fill is safer behind the partition. |
| [Braking](tests/ports/vehicle.mjs) | `resultant` on four signed force pairs gives +790 N·m with −1,000 N forward on the front right alone. `turnRun(p,true,.001)` records the response. | FL, FR, RL, RR. Positive yaw turns right. Inputs use km/h, pedal percent and seconds. Check `stopped` and remaining m/s at cutoff. Valve decisions can change when halving the step. |
| [Race grip](src/race-grip.js) | `raceGrip(-17,0,1.14)` returns a scale of 0.631569 and four wheel loads in kN. | Acceleration in m/s², positive lateral to the right. Keep the 20–80% front axle limits. This adapter supports isotropic grip only. |
| [Flag Run](tests/ports/vehicle.mjs) | `flagGrip(0,12,1,1,1.4)` gives 13.734 m/s² lateral capacity, utilisation, grip scale and wheel loads. | Pass actual acceleration in m/s². The 0.60–1.40 multiplier affects lateral demand. Keep the original acceleration for weight transfer. |

The [R004 report](docs/R004.md) records the original portable examples. See [valve replay and the first hardware run](docs/QUALIFICATION.md) and [projected widths, pressure impulses and shoulder and drift trials](docs/QUALIFICATION-2.md) for measured limits and integration examples.

The [median and pitch controls](docs/QUALIFICATION-3.md) include the original 15 Flag Run trials. [R005](docs/R005.md) isolates both cascade boundaries and individual ABS decisions, then compares 45 independent feedback drives against 45 fixed-input controls. The defaults remain unchanged.

### Source files

- [Numerical kernels](src/kernels.js) expose the mesh policy, height-field intersection, quarter-car integrator, reflection vector and float32 estimates through `globalThis.GameTricks`. The [seeded tile generator](src/stone.js) needs only those kernels.
- [Spatial maths](src/spatial.js) isolates the shutter test, ray-box intersection, nearest atlas direction and viewmodel projection. [Temporal reconstruction](src/temporal.js) keeps the native image separate from the resolve and uses it for scoring.
- The [reflection tracer](src/reflections.js) searches a projected depth column. [Baked lighting](src/bake.js) separates the light function, map creation and lookup. [Studio lighting](src/studio.js) shares a position and normal buffer across several experiments with different visibility tests.
- [Tyre grip](src/kernels.js) exposes `tyreGrip({longitudinal, lateral, load, mu})`. Use kN for both requests and the non-negative contact load. To feed it a sample from Lab 04, divide the suspension load in newtons by 1,000.
- [Volume integration](src/volume.js), [directional shadow maps](src/cascades.js) and [shadow history](src/reuse.js) expose separate functions for ray integration, depth sampling and temporal averaging.
- [Vehicle dynamics](src/vehicle.js) keeps the load and ABS simulations independent of [chart rendering](src/wheels.js). Lab 20 feeds the existing spring and friction circle into a four-wheel manoeuvre. Lab 21 isolates slip control on one fixed-load corner.
- [Shadow paths](src/shadow-path.js) expose `shadowPose`, `shadowPair`, `measureShadows` and `edgeScore`. Try `GameTricks.snapCentre(.31,.2)` for a 0.4 m centre on a 20 cm grid. Keep pitch fixed through a turn and check the [failure cases and porting example](docs/R001.md#porting). [Screen lighting](src/screen.js) shares a finite depth march between contact shadows and a one-bounce diffuse gather. The geometry reference is only used for scoring.
- [Camera cuts](src/reuse.js) expose `historyWindow(40,8,'reset')` for a one-frame restart. [Contact sweeps](src/screen.js) histogram minimum gaps in metres. [Local probe lookups](src/panel.js) keep the room constraint separate from the visibility score. See [porting and failure cases](docs/R002.md#porting).
- [Wheel controllers](src/control.js) expose `tractionRun` and `splitRun`. Both return 10 ms samples and summary statistics without needing a canvas. [Telemetry](src/telemetry.js) replays these samples without rerunning physics on every frame.
- [Planar braking](src/turn.js) exposes `turnRun`, `resultant` and `advanceBody`. See the [Bun example](docs/R003.md#porting) for inputs, units and a mirror check. Labs 21, 25 and 26 reject steps that cannot divide the 10 ms controller period.
- [gt_rsqrt.h](include/gt_rsqrt.h) provides a C99 implementation for the two inverse square root constants. It uses `memcpy` for representation transfer. On supported IEEE 754 platforms, try `gt_rsqrt(length_squared, GT_RSQRT_CLASSIC, 1)`. Check for zero length before normalising a vector. Use normal floating-point semantics and disable contraction when comparing bits.
- [The first measurements](docs/RESULTS.md) include browser timings, test commands and an example where the classic approximation cost more than the native expression.

## Check a change

Run `uv run --no-project --with playwright==1.62.0 python -B tests/qualify.py` after the [optional Chromium setup](docs/RESULTS.md#reproduce). It runs both browser suites and compares the downloaded settings and replay links across file and HTTP. See [R004 reproduction](docs/R004.md#reproduce) for the performance and boundary checks.

From the repository root, run `bun test` with Bun and a C99 compiler named `cc`. CI pins Bun 1.3.6. Local R006 checks used 1.4.5. The suite compiles its C test into a temporary directory. No package install is needed. The optional [browser checks](tests/browser.py) exercise the offline page or the same files under a subdirectory. See the [software-rendering command](docs/RESULTS.md#reproduce-the-software-path) and [measurements for Labs 22–26](docs/RESULTS.md#screen-lighting-and-wheel-control).

To reproduce the v1.0.0 results, [repeat the seeded sweep in two fresh processes](docs/R006.md#reproduce). The [release notes](RELEASE_NOTES-v1.0.0.md) summarise the supported workflows and remaining limits.

## Add a lab

1. Name the game decision. Choose a reference and a result that could make you reject the trick.
2. Isolate the computation. Register a scene in `GameTricks.scenes` and load its script before [app.js](src/app.js). Return a paint function, two labelled readings and serialisable measurements.
3. Add the controls, default inputs, comparison labels and limitations to [labs.js](src/labs.js). Record the inspiration and distinguish an observed effect from a proposed implementation.
4. Test a known case, a boundary and a failure mode. Check the exported settings and replay the scene. Before adopting it, measure on the destination engine with representative content.

The [roadmap](ROADMAP.md) records the six completed milestones and the checks still open after v1.0.0.

Original code and generated examples are distributed under [Apache 2.0](LICENSE). Referenced videos, papers and guides remain with their respective owners.
