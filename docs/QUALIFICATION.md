# Qualification after R004

[Baseline after PR #10](https://github.com/QSOLKCB/GameTricks/commit/4a44cfe1bffd133bcb7e4a2bca3c2414efd75eb0) · [Tested implementation](https://github.com/QSOLKCB/GameTricks/commit/58d90da7b18166c30e0fabd8ced4941da1fee699) · [Roadmap](../ROADMAP.md)

**Keep both original defaults.** Blending reduced the worst shadow jump on all nine turns. One turn shimmered more. Interpolating valve times reduced the worst heading difference across 1,000 braking inputs, but the 95th percentile stop grew longer. The experiments are available in Labs 22 and 26. Separately, an exported grip calculation matched a six-car scene in [Outruin3D](#outruin3d) on physical graphics hardware.

## Lab 22 · Hold the texels still while changing the weights

Open [the exception](../index.html#stable?path=turn&matched=true&size=256&yaw=90&frame=32) and scan. Enable **Blend across splits** and scan again. Keep **15 cm trial · fixed margins** on for both scans. The divider still compares free and snapped grids. The scan measures the snapped grid.

The normal blend grows the maps by 0.60 m on each side of an internal split. Comparing it to ordinary hard splits changes the pitch too. The new trial keeps that 0.60 m margin in both poses even when blending is off. The [sweep](../tests/qualify_splits.js) shares the actual depth arrays. Within 0.15 m of a split, the neighbouring cascade gets weight `0.5 × (1 − distance / 0.15)`. Beyond that range only the selected cascade contributes.

The first row repeats the [R004 control](R004.md). All paths have 64 frames, 0.85 m travel, fixed extents, three cascades and nearest sampling. Peak is the largest sum of absolute coverage changes on common world receivers that changed cascade. Shimmer is the mean of the frame means across **all** common receivers. Edge F1 compares binary shadow edges against the Lab 18 geometry within one pixel. Each pair must strictly lower the peak with no rise in shimmer or loss of F1. Decisions use unrounded values.

| Map | Turn | Peak, hard → blend | Mean shimmer %, hard → blend | Mean F1 % in both | Result |
| --- | ---: | ---: | ---: | ---: | --- |
| 128² | 32° | 39 → 35.95 | 0.003666 → 0.003331 | 95.1175 | Pass |
| 32² | 15° | 54 → 12.68 | 0.007575 → 0.003040 | 70.1982 | Pass |
| 32² | 45° | 194 → 145.53 | 0.027593 → 0.025827 | 63.4407 | Pass |
| 32² | 90° | 285 → 239.52 | 0.035432 → 0.033985 | 54.6803 | Pass |
| 64² | 15° | 40 → 11.92 | 0.002128 → 0.001110 | 87.2973 | Pass |
| 64² | 45° | 79 → 59.86 | 0.013415 → 0.012516 | 86.2051 | Pass |
| 64² | 90° | 183 → 146.39 | 0.026276 → 0.026085 | 78.6703 | Pass |
| 256² | 15° | 10 → 2.98 | 0.000794 → 0.000340 | 99.4131 | Pass |
| 256² | 45° | 29 → 19.58 | 0.004392 → 0.004314 | 99.0775 | Pass |
| 256² | 90° | 37 → 35.33 | 0.004691 → 0.004811 | 98.6944 | Fail |

At 256² and 90° the peak moved from frame 30 to 32. Changes above 1/255 rose from 354 to 538 over the path. Varying weights can change coverage even before a receiver crosses the split. Mean depth reads rose from 257,644 to 258,946 per frame per grid. Each current atlas still takes 786,432 bytes. Mean absolute floor error fell from 1.0014% to 1.0000%. A better peak alone hides the temporal cost. Conversely, even a passing 32² result can have poor spatial accuracy. [All split measurements](qualification-splits.json)

## Lab 26 · Which valve moved first?

Open [case 677](../index.html#splitabs?turning=true&case677=true&valves=filtered&frame=100&compare=true). The preset uses the exact continuous inputs from seed 26003. It temporarily hides manual grip and pedal controls. Compare both integration steps and select **Filtered + interpolated**. The pressure diagnostic shows raw slip. The filter separately retains half the preceding signal at each tick, starting from zero.

The [recording](qualification-valves.json) contains the 1 ms schedules for the original and filtered controllers. At tick 30 (0.30 s), filtered front-left slip was 11.9771% at 1 ms and 12.0114% at 0.5 ms. These straddle the 12% rebuild threshold. Directly recording commands catches a change even when pressure saturation masks it. Each run reproduced all samples and statistics from its own serialised commands. Holding the 1 ms commands fixed isolates integration drift from changes in feedback.

| Case 677 final heading | 1 ms | 0.5 ms | 0.25 ms |
| --- | ---: | ---: | ---: |
| Original live | 17.972° | 17.979° | 18.300° |
| Original frozen | 17.972° | 17.979° | 17.982° |
| Filtered live | 24.924° | 176.241° | 182.331° |
| Filtered frozen | 24.924° | 24.938° | 24.944° |
| Filtered + interpolated live | 31.081° | 31.197° | 31.220° |

### Causal timing

The [controller](../src/valves.js) reads longitudinal slip once every 10 ms. It releases above 0.18 and rebuilds below 0.12. For paired valves use the larger of the two signals at each tick. On a bracketed transition from signal A to B, the crossing fraction is `(threshold − A) / (B − A)`. Apply the command at that fraction of the **next** interval. This gives a one-period lag relative to the estimated crossing and never reads a future sample. The delay-only control waits a full tick after detection. Below 1.5 m/s, rebuild immediately. An unbracketed change also takes effect at once.

The [integrator](../src/turn.js) evaluates pressure at the midpoint and end of each physics step. If the valve switches within the step, integrate the old slope to the switch, clamp to the pedal range and integrate the new slope. The rates remain +4 and −9 per second. Tyre forces still use the midpoint approximation. The method interpolates the sampled signal, which cannot reveal multiple crossings between samples. See [R003](R003.md) for the body model, rest test and units.

### Full qualification

The [sweep](../tests/qualify_valves.js) uses the same 1,000 continuous inputs as R003, including pedal-only controls. Maxima include cutoffs and use absolute differences in continuous final heading. The p95 uses nearest rank among completed stops only. The candidate must reduce both maxima relative to original, keep 100 Hz and the same stop outcomes, and never increase p95 at any step.

| Signals and timing | Max drift °, 1 → 0.5 / 0.5 → 0.25 ms | Stops at each step | p95 path m, 1 / 0.5 / 0.25 ms |
| --- | ---: | ---: | ---: |
| Original | 27.981 / 3.795 | 910 | 208.741 / 208.742 / 208.742 |
| Filtered | 151.317 / 6.091 | 909 | 210.932 / 210.932 / 210.932 |
| One tick delay | 2.991 / 2.616 | 911 | 212.266 / 212.282 / 212.282 |
| Interpolated | 1.863 / 0.897 | 910 | 210.820 / 210.795 / 210.794 |
| Filtered + interpolated | 0.798 / 0.690 | 909 | 210.932 / 210.932 / 210.932 |

Only the unfiltered interpolation preserved all original outcomes among the alternatives. Case 223 became a cutoff under both filtered policies. Case 612 stopped under the delay-only control. None passed. The plain delay also reduced drift, so the improvement cannot all be attributed to the choice of interpolation. These are game model results only.

### Replay a command log

Export [vehicle](../tools/port.js) and run the following inside its directory. The portable module also exports `crossingPhase` for two finite, distinct samples bracketing a threshold in [0, 1].

```js
import {case677, valveRun} from './gametricks.mjs';
const a = valveRun(case677, .001, 'filtered');
const trace = JSON.parse(JSON.stringify(a.trace));
const b = valveRun(case677, .0005, 'filtered', trace);
console.log((b.stats.headingRad - a.stats.headingRad) * 180 / Math.PI); // about 0.01349°
```

Modes are `sampled`, `filtered`, `delayed`, `linear` and `filteredLinear`. With a trace the schedule takes precedence over feedback. Start with all valves rebuilding. Each change has an integer tick and a target release mask with FL, FR, RL, RR in bits 0 through 3. Optional `delayS` gives four offsets within the tick, in seconds. Omitted offsets are zero. Replay holds the last command beyond the log. Signed `extraTicks` reports the difference in run lengths. Check that field before interpreting the frozen comparison. It was zero here.

## Outruin3D

On 29 December 2026 the [consumer harness](../tests/profile_consumer.py) read [Outruin3D at bd329b2](https://github.com/QSOLKCB/Outruin3D/tree/bd329b2054cddd4b9aa2b56d0f9b236f86941a75) from a separate local checkout. It imported the committed GameTricks vehicle module and ran [its example](../tests/ports/vehicle.mjs) in each offline page. The example checked the 790 N·m moment, 100.81 m path, mirrored offsets and frozen log. The harness then redirected one grip call in memory for the [scene comparison](../tests/consumer.js). No destination file changed.

**What transferred.** Outruin3D's [race model](https://github.com/QSOLKCB/Outruin3D/blob/bd329b2054cddd4b9aa2b56d0f9b236f86941a75/src/race.js) asks for acceleration in m/s². Multiply each component by 1,280 kg / 4 / 1,000 to get a per-wheel request in kN. Feed signed braking and lateral accelerations divided by gravity times the support multiplier into `wheelLoads`. Preserve the game's 20–80% front load bounds by clamping braking input before the call. Multiply each load by support, apply rear grip scaling where appropriate, then sum `tyreGrip`'s delivered magnitudes and divide by total demand. At zero demand return one.

At −17 m/s², zero lateral demand, μ = 1.14 and unit support, omitting the axle cap gave 0.596622. With the cap both implementations gave 0.631569. This deliberate fault demonstrates why importing the load helper alone is insufficient. The adapter rejects Flag Run's optional lateral multiplier. The race uses only loads and grip from the module. Its steering, rivals, camera and position integration remain the game's own. The Lab 26 turning solver ran in the fixture only.

**Scene.** Cinder Pass, Jackal GT, Rival, all six cars rolling at 31 m/s. Two 120 Hz steps per frame. Steer straight for frames 0–35, +0.6 for 36–69, −0.55 for 70–97 and straight thereafter. Brake on frames 54–99 and use the accelerator otherwise. Over 144 frames the maximum difference across 1,728 grip requests was 3.33 × 10⁻¹⁶ against a 10⁻¹² bound. Across all six cars the largest position difference was under 3 × 10⁻¹⁴ m and the largest velocity difference under 1.2 × 10⁻¹³ m/s. The harness checks position, velocity and slip against the first run at every frame with a 10⁻⁸ absolute tolerance per field.

**Hardware.** Headless Chromium 151.0.7922.34, Playwright 1.62.0, Linux x86-64, Ryzen 9 5950X, 1280 × 720, WebGL 1, four samples. The scene context reported ANGLE on NVIDIA GeForce RTX 5060 Ti via OpenGL ES 3.2. The host reported driver 595.112.07 and 16,311 MiB. Software rasterizer fallback was disabled. Each fresh page had 24 warm-ups and 120 timed frames. Each time includes the physics steps, scene draw and synchronous full RGBA readback. The game shell, presentation, audio, input devices and pre-timing oracle pass are excluded. These are end-to-end scene costs with readback.

| Run in order | Median ms | p95 ms | Worst ms |
| --- | ---: | ---: | ---: |
| Original | 1.50 | 2.10 | 5.20 |
| Export | 1.40 | 2.10 | 3.90 |
| Export | 1.40 | 2.00 | 4.20 |
| Original | 1.30 | 1.90 | 4.30 |

Peak tracked live WebGL vertex buffer payload was 12,702,264 bytes in each run. The reusable CPU readback array occupied another 3,686,400 bytes. Tracking covers explicit buffer allocations and deletions. Framebuffer storage, multisample surfaces, driver copies, JS objects and other VRAM are excluded. [Raw destination measurements](qualification-consumer.json)

This qualifies one scene and one device. It gives no basis for a general speedup, handling change or adoption in another game. Longer races, other modes, phones and other GPUs need separate measurements.

## Workshop verification

The merged control passed 77 Bun tests. The branch passed 84 tests with 145,114 assertions locally under Bun 1.4.5. The [fault tests](../tests/valves.test.js) cover a shifted command, invalid offsets and timing, saturation inside a step, mirrored controls and failed acceptance conditions. The additional stress run covered 1,024 full-resolution frame pairs and 271,564,800 receivers. Both R003 sweeps, R004's variant script and the original shadow sweep matched their previous outputs byte for byte.

All 26 labs passed the [Chromium suite](../tests/qualify.py) offline and on the local Pages project path. At both 1440 and 375 px widths, 101 downloaded records matched on schema, lab, settings, reference and replay fragment across the two paths. The tests include touch emulation, rotation, scan, reload and exact-case replay. Live Pages deployment, other browsers and physical touch remain unverified.

**Software timings** use the same CPU model and browser as above, with GPU and WebGL disabled, 1440 × 900 and eight warm-ups. The [R004 settings](R004.md#performance) include full 1200 × 700 readback, 64 samples for each turn and 24 for each other case. Median averages the middle pair. P95 uses nearest rank. The archived and current builds matched all score and RGBA digests across 224 samples in each comparison. Only absent opt-in fields were filled with their original defaults. These timings measure the preserved comparison scenes, including cached Lab 26 replay. They exclude the full sweeps.

| Case | Main, median / p95 / worst ms | Branch | Branch repeat | Main repeat |
| --- | ---: | ---: | ---: | ---: |
| Lab 22, 32² | 36.90 / 45.9 / 51.6 | 41.25 / 53.6 / 55.2 | 37.00 / 46.4 / 47.7 | 36.10 / 46.6 / 47.7 |
| Lab 22, 256² | 41.30 / 50.6 / 57.8 | 45.15 / 57.4 / 64.5 | 40.05 / 49.8 / 51.6 | 40.55 / 50.9 / 52.9 |
| Lab 19 | 18.80 / 20.7 / 27.2 | 21.05 / 28.9 / 31.6 | 17.75 / 18.9 / 19.2 | 18.25 / 20.1 / 25.3 |
| Lab 23 | 159.85 / 162.9 / 164.0 | 169.10 / 202.0 / 210.3 | 160.50 / 165.8 / 194.1 | 156.75 / 157.9 / 158.5 |
| Lab 24 | 182.20 / 187.0 / 189.5 | 206.60 / 221.0 / 223.7 | 181.05 / 183.1 / 183.2 | 183.20 / 184.9 / 187.4 |
| Lab 26 | 5.80 / 9.4 / 10.8 | 6.20 / 10.4 / 11.2 | 5.90 / 8.5 / 9.0 | 6.05 / 9.5 / 10.9 |

The first branch run was slower across all six cases, including the unchanged lighting kernels. The reverse comparison was mixed. Timing differences are inconclusive. [Per-frame times and digests](qualification-frames.csv)

## Reproduce

Use the [optional browser setup](RESULTS.md#reproduce). The last command needs a separate trusted Outruin3D Git checkout containing the pinned commit and hardware WebGL. It reads the committed vehicle export and destination sources in memory. Skip it when qualifying only the workshop.

```sh
bun test
bun tests/stress_shadows.js
bun tests/sweep_shadows.js
bun tests/sweep_vehicle.js
bun tests/sweep_vehicle.js --slider
bun tests/qualify_variants.js
bun tests/qualify_splits.js
bun tests/qualify_valves.js
uv run --no-project --with playwright==1.62.0 python -B tests/qualify.py

work=$(mktemp -d)
mkdir "$work/main"
git archive 4a44cfe1bffd133bcb7e4a2bca3c2414efd75eb0 | tar -x -C "$work/main"
profile_gametricks_comparisons() {
  uv run --no-project --with playwright==1.62.0 python -B tests/profile_integration.py "$@"
}
profile_gametricks_comparisons "$work/main" > "$work/base.json"
profile_gametricks_comparisons . "$work/base.json" > "$work/branch.json"
profile_gametricks_comparisons . "$work/base.json" > "$work/repeat.json"
profile_gametricks_comparisons "$work/main" "$work/base.json" > "$work/control.json"
uv run --no-project --with playwright==1.62.0 python -B tests/profile_consumer.py ../Outruin3D
```
