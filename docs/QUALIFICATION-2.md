# Projected texels, brake impulses and race grip

29 December 2026 · [Merged PR #11](https://github.com/QSOLKCB/GameTricks/commit/8736258faa2cecd329659c46dcd19d40d5ca0dfc) · [Tested implementation](https://github.com/QSOLKCB/GameTricks/commit/79a66813bd97d2db66b8c6a2c7ac33109dbda7ea) · [Roadmap](../ROADMAP.md)

**Keep hard splits and midpoint braking as defaults.** Both new trials are available in the existing labs. Smaller peak jumps hid additional shimmer. Even with identical valve schedules, integrating pressure exactly sometimes increased heading drift. The exported grip adapter passed two shoulder entries and three drift courses on a single pinned destination. Adoption remains a decision for that game.

## Lab 22 · Does a texel predict a good transition width?

[Inspect frame 32](../index.html#stable?path=turn&matched=true&size=256&yaw=90&frame=32&blend=true&band=half&lines=true). Scan with **Blend across splits** off and on, keeping **Trial · fixed margins** enabled. The cyan strips show the blend region. The scan measures the snapped grid. The divider still compares free and snapped grids.

The [sweep](../tests/qualify_splits.js) uses the ten [previous paths](QUALIFICATION.md). Test 15°, 45° and 90° at 32², 64² and 256² plus 32° at 128². Each uses 64 frames, 0.85 m travel, three cascades, fixed extents and nearest sampling. Hard splits, the 15 cm control and all three trials read the same depth arrays with 60 cm margins. This isolates the sampling weights from changes of map pitch.

For ground pitches `dx` and `dz` in metres and camera depth axis `(sin θ, cos θ)`, the projected span is `|sin θ| dx + |cos θ| dz`. At each split take the larger adjacent span, multiply by the trial fraction and cap the half-width at 0.60 m. At distance `d < width` from the split, give the neighbour weight `0.5 × (1 − d / width)`. Recompute for the preceding pose when comparing the same world point. Reusing today's width for yesterday's sample would conceal a change in the weights.

Each path must strictly lower the largest sum of absolute coverage changes on receivers crossing splits. Mean shimmer on all common receivers and mean floor absolute error against Lab 18's exact rays must never rise. One-pixel edge F1 must never fall. The [full results](projected-splits.json) include the fixed-width control, worst frames, width ranges, workload and changed counts. Comparisons use unrounded means.

| Half-width | Lower peaks | Higher shimmer | Higher floor error | Passed all conditions | Extra depth reads per frame per grid, range of path means |
| --- | ---: | ---: | ---: | ---: | ---: |
| ¼ texel | 10 | 5 | 1 | 5/10 | 1,037–7,023 |
| ½ texel | 10 | 7 | 2 | 2/10 | 1,182–7,170 |
| 1 texel | 10 | 8 | 3 | 1/10 | 1,523–7,176 |

Edge F1 held in all 30 pairs. On the 256² quarter turn, a half texel shifted the peak from 37 at frame 30 to 35.05 at frame 32. Mean floor error fell from 1.001414% to 1.000038% and F1 stayed at 98.6944%. Yet changes above 1/255 rose from 354 to 573 and mean shimmer from 0.004691% to 0.004810%. A varying weight can change a sample even when the selected cascade stays the same. At 32² and 45°, even the quarter texel raised floor error from 9.035740% to 9.037366%.

The 256² half-texel example used 259,048 mean depth reads per frame per grid, up from 257,644, including the previous pose. The depth payload stays at `3 × size² × 4` bytes per atlas, or 786,432 bytes at 256². Two poses and both grids occupy four such payloads during comparison. This excludes scoring masks and canvas storage.

The [shadows export](../tests/ports/shadows.mjs) accepts `projectedBands([{dx:.2,dz:.3},{dx:.5,dz:.4}], {sin:0,cos:1})` and returns one 0.20 m half-width. Pass a fraction in (0, 1] and an available margin in metres as optional third and fourth arguments. The defaults are 0.5 and 0.6. The scene exports `splitWidthsM` and `previousWidthsM` in split order and the largest current width in `overlapM`. This projection assumes the lab's rectangular ground texels and yaw-only camera.

## Lab 26 · What changes with the same commands?

[Replay filtered case 677](../index.html#splitabs?turning=true&case677=true&valves=filtered&frame=100&compare=true&impulse=area). Compare the two **1 ms log** settings under **Brake pressure**, then try **Live · analytic**. Flip **Half step**. Frozen analytic headings at 1 and 0.5 ms were 24.925° and 24.938°. Live analytic headings were 24.925° and 176.422°. A more precise pressure integral still leaves feedback sensitive to the slip thresholds.

### Integration

Pressure is normalised to [0, pedal]. Rebuild at +4/s toward the pedal limit and release at −9/s toward zero. For a segment of duration `h` seconds with initial pressure `p`, slope `r` and bound `b`, set `t = min(h, (b − p) / r)`. Its area is `t × (p + 0.5 r t) + (h − t) b`. At a delayed switch split the interval, clamp the pressure reached and integrate the other slope. The solver uses the respective mean pressure for the half-step prediction and the whole rim step. The no-reversal clamp can reduce applied braking. Tyre forces, load transfer and body motion retain the [R003 approximations](R003.md).

Run inside the exported vehicle directory with Bun.

```js
import {pressureImpulse, case677, valveRun} from './gametricks.mjs';
const area = pressureImpulse(0, false, .02, .01); // 0.00015 normalised pressure seconds
console.log(2200 * area); // 0.33 N·m·s available
const log = valveRun(case677, .001, 'filtered').trace;
const replay = valveRun(case677, .0005, 'filtered', log, true);
console.log(replay.stats.headingRad * 180 / Math.PI, replay.extraTicks);
```

`pressureImpulse(p, release, limit, duration, delay=0)` takes finite inputs with `0 ≤ p ≤ limit ≤ 1`. Both times are in [0, 0.01] seconds. A positive delay means the opposite valve state lasts until the switch. The fifth argument of `valveRun` or `turnRun` enables the analytic calculation. Omit the trace for live feedback. See the [command format](QUALIFICATION.md#replay-a-command-log).

### Results

The [sweep](../tests/qualify_impulses.js) repeats 1,000 inputs from seed 26003 per mode, 500 ABS and 500 pedal-only. Physics steps are 1, 0.5 and 0.25 ms. For **fixed** replay all three steps use the original 1 ms commands. For **perStep** each step uses its own original commands. **Live** allows analytic braking to affect subsequent decisions. The original sampled and filtered logs for case 677 are read from the [previous measurements](qualification-valves.json).

Each cell below gives the largest absolute difference in continuous final heading in degrees for the first and second halving, including 20 s cutoffs. Compare each candidate with its own controller. The last column counts ABS cases with changed live decision masks at each step.

| Controller | Fixed midpoint | Fixed analytic | Own step midpoint | Own step analytic | Live analytic | Changed masks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Sampled | 1.623 / 0.722 | 1.653 / 0.750 | 27.981 / 3.795 | 27.981 / 3.804 | 28.347 / 3.697 | 79 / 36 / 9 |
| Filtered | 6.060 / 8.362 | 5.822 / 8.444 | 151.317 / 6.091 | 151.315 / 6.091 | 151.497 / 5.909 | 61 / 29 / 11 |
| One tick delay | 3.837 / 2.016 | 3.985 / 2.047 | 2.991 / 2.616 | 3.139 / 2.616 | 3.057 / 2.616 | 47 / 14 / 7 |
| Interpolated | 2.893 / 1.452 | 2.807 / 1.548 | 1.863 / 0.897 | 1.863 / 0.897 | 1.868 / 0.896 | 253 / 133 / 59 |
| Filtered + interpolated | 2.965 / 1.321 | 3.084 / 1.364 | 0.798 / 0.690 | 0.975 / 0.695 | 0.840 / 0.702 | 208 / 109 / 41 |

Acceptance requires both maxima to fall, identical 100 Hz commands including offsets, identical stop identities and no increase in nearest-rank p95 path among completed stops at any step. **No mode passed.** The worst fixed sampled cases remained 125 and 293. All 910 sampled stops remained stops. Fixed sampled midpoint p95 paths were 208.7413105, 208.7417193 and 208.7419099 m. Analytic paths were 208.7413085, 208.7417173 and 208.7419099 m. The interpolated fixed trial increased the first p95 by 0.000499 m.

All replays preserved the recorded change events and offsets. The last hold can differ in duration as the car reaches rest. For fixed sampled analytic replay, 5, 10 and 12 cases had different tick counts from their source logs. The [complete results](pressure-impulses.json) separate those lengths from lost or changed commands. Including offsets, 450 live interpolated cases changed at each step. These tests measure sensitivity in a game model. They do not establish vehicle accuracy.

## Outruin3D · Shoulder and drift

The [harness](../tests/profile_consumer.py) reads [bd329b2](https://github.com/QSOLKCB/Outruin3D/tree/bd329b2054cddd4b9aa2b56d0f9b236f86941a75) with `git show`. Only the in-memory page intercepts the grip call. The original and substituted cars receive identical player controls every six physics ticks (20 Hz input, 120 Hz physics). Rivals, steering, scoring and the HUD-independent finish logic belong to the game. No destination file changed.

The [adapter](../src/race-grip.js) ships in the vehicle export. For example, `raceGrip(-12,14,1.2,1.4,.24)` requests 12 m/s² braking and 14 m/s² rightward acceleration at μ = 1.2, support 1.4 and 24% rear grip. It returns `{scale, loadsKN}` with loads in FL, FR, RL, RR order. Support defaults to one and must be positive. Rear grip defaults to one and ranges from zero to one. Positive lateral acceleration loads the left tyres.

1. Feed `-ax / (9.81 × support)` and `ay / (9.81 × support)` to Lab 20's load calculation, limiting braking input to preserve the destination's 20–80% front axle bounds. Scale normal loads by support. Each axle's reference load is the sum of the game's two observed corner fractions times `1.28 × 9.81 × support` kN.
2. Request `(ax, ay) / 4` per wheel. Use Lab 16's combined grip limit in m/s² with capacity `μ × support × 9.81 × load fraction`. Apply the rear multiplier only to the rear capacities. The destination supplies μ already reduced by a factor of 0.57 on the shoulder.
3. Divide summed delivered magnitudes by total demand. Return one for zero demand. The adapter rejects Flag Run probes. Its optional anisotropic budget needs a separate fixture.

The [first adapter](https://github.com/QSOLKCB/GameTricks/commit/b8516d8) converted demand and capacity to kN before limiting. On identical requests the scale error stayed below 10⁻¹², but rival feedback grew a slip difference to 1.724 × 10⁻¹² in the shoulder trial. Keeping both quantities in acceleration units brought the maximum observed slip difference down to 1.764 × 10⁻¹³. Removing the axle cap changes a −17 m/s² fixture from 0.631569 to 0.596622. Removing the shoulder or handbrake grip loss in the replays produced peak scale errors of 0.160–0.243.

### Five paired trajectories

Use Jackal GT on Rival. On Cinder Pass, start six cars at 31 m/s, player centred, with the accelerator down. Full lock for 1.5 s missed the shoulder in the first attempt. The [final fixture](../tests/consumer_trials.js) steers toward the edge for 240 ticks, reverses for 210 and centres for 150. Contact starts when the car centre crosses the road's shoulder threshold. Each five-second run returned to the road at tick 286 with one scrape, 120 HP and sixth place. These are partial races. For Switchback Drift, the game's [driver](https://github.com/QSOLKCB/Outruin3D/blob/bd329b2054cddd4b9aa2b56d0f9b236f86941a75/tests/drift-driver.js) applies the handbrake for 11 inputs per bend. Rear grip reached 0.24 on all three courses.

| Trial | Ticks | Requests | On shoulder or reduced rear | Front range kN | Rear range kN | Matched result |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Left shoulder | 600 | 3,600 | 64 | 4.16–8.77 | 9.86–14.22 | Enter at 222 |
| Right shoulder | 600 | 3,600 | 68 | 4.16–8.61 | 9.86–14.22 | Enter at 218 |
| Mesa Sweep | 4,994 | 4,994 | 4,147 | 3.41–13.68 | 7.42–12.63 | Gold · 49,508 |
| Tideway | 5,732 | 5,732 | 4,885 | 3.41–13.68 | 7.42–12.63 | Gold · 61,882 |
| Afterglow | 6,383 | 6,383 | 5,536 | 3.41–13.68 | 7.42–12.63 | Gold · 82,187 |

Across 24,309 requests, maximum absolute errors were 3.33 × 10⁻¹⁶ in grip scale and 5.33 × 10⁻¹⁵ kN per axle. Both were required below 10⁻¹² on identical demands. Separate simulations compared slip below 10⁻¹² and position, velocity and drift angle within 10⁻⁸ in m, m/s and degrees at every tick. Entry and return ticks, finish ticks, per-bend points, clean counts, spins, totals and grades matched exactly. The [measurements](road-grip.json) include SHA-256 digests of the five reproducible axle CSVs, outcomes, maximum errors and timings rounded to 0.001 ms. The harness writes full traces to the requested directory.

## Timing and verification

Linux x86-64, Ryzen 9 5950X, Playwright 1.62.0 and headless Chromium 151.0.7922.34. Each cell gives median / nearest-rank p95 / worst milliseconds. Runs appear in acquisition order. Timing varied even on unchanged workloads. These measurements establish no speedup.

### Physical WebGL

ANGLE reported NVIDIA GeForce RTX 5060 Ti via OpenGL ES 3.2, driver 595.112.07, 16,311 MiB reported by the host. WebGL 1, four samples, software fallback disabled, 1280 × 720. Each fresh page ran 24 warm-up frames then 120 timed frames of two physics ticks, scene draw and synchronous RGBA readback. Timing starts on the first shoulder contact or rear grip ≤ 0.25 (tick 866 in drift). The [original control](QUALIFICATION.md#outruin3d) starts its timed frames after the same warm-up. Its 1,728 demands matched again at both revisions.

| Scene | Game | Port | Port repeat | Game repeat | Peak tracked buffer bytes |
| --- | --- | --- | --- | --- | ---: |
| Control, PR #11 | 1.1 / 1.4 / 3.3 | 1.1 / 1.6 / 3.5 | 1.1 / 1.4 / 3.3 | 1.1 / 1.5 / 3.0 | 12,702,264 |
| Control, this revision | 1.3 / 1.9 / 4.0 | 1.2 / 2.0 / 4.5 | 1.2 / 1.7 / 3.5 | 1.2 / 1.6 / 4.4 | 12,702,264 |
| Left shoulder | 1.1 / 1.4 / 12.6 | 1.1 / 1.4 / 11.4 | 1.1 / 1.5 / 12.3 | 1.1 / 1.4 / 11.1 | 12,707,784 |
| Right shoulder | 1.0 / 1.3 / 11.5 | 1.0 / 1.3 / 11.7 | 1.1 / 1.4 / 11.6 | 1.0 / 1.3 / 11.2 | 12,707,784 |
| Mesa Sweep | 0.9 / 1.0 / 13.1 | 0.9 / 1.1 / 16.6 | 1.0 / 1.1 / 12.3 | 1.0 / 1.3 / 13.7 | 10,245,144 |
| Tideway | 0.9 / 1.1 / 12.0 | 0.9 / 1.1 / 11.4 | 0.9 / 1.0 / 12.3 | 0.9 / 1.1 / 9.7 | 7,558,824 |
| Afterglow | 0.9 / 1.0 / 7.9 | 0.9 / 1.1 / 5.7 | 0.9 / 1.1 / 5.7 | 0.9 / 1.1 / 7.0 | 5,518,344 |

Tracking covers explicit live vertex buffer payloads. The CPU readback array adds 3,686,400 bytes. Framebuffers, driver allocations and JS objects are excluded. Full trajectory checks, input recording, the game shell, audio and presentation are outside the timer. The short window cannot qualify whole-course frame pacing. Other GPUs and physical mobile devices remain untested.

### Software comparison

The [offline comparison](../tests/profile_integration.py) disabled GPU and WebGL. The viewport was 1440 × 900. Each sample includes scene construction, painting and synchronous readback of both 1200 × 700 views or the combined Lab 26 chart. Eight warm-ups per case preceded 64 turn frames or 24 alternating frames. Lab 22 used default hard splits on the 32° turn. The remaining pairs alternate Lab 19's retained history at frames 40/41, Lab 23's outside blocker at 0.25/0.275 m lift, Lab 24's orange source and local probe at two reaches and Lab 26's default turning chart and frame 36.

| Scene | PR #11 | Branch | Branch repeat | PR #11 repeat |
| --- | --- | --- | --- | --- |
| 22 · 32² | 36.70 / 46.90 / 50.20 | 40.55 / 54.30 / 55.60 | 53.75 / 74.90 / 107.70 | 46.55 / 62.60 / 72.90 |
| 22 · 256² | 40.85 / 51.10 / 52.90 | 47.55 / 59.00 / 59.60 | 55.00 / 72.70 / 85.00 | 50.40 / 63.90 / 70.30 |
| 19 | 18.45 / 21.20 / 22.50 | 20.85 / 24.50 / 24.70 | 26.05 / 33.10 / 35.50 | 19.75 / 22.50 / 23.90 |
| 23 | 157.10 / 161.60 / 163.80 | 157.65 / 159.90 / 160.30 | 221.15 / 239.20 / 269.40 | 168.80 / 188.20 / 190.10 |
| 24 | 181.95 / 186.20 / 192.80 | 222.85 / 279.70 / 283.80 | 225.40 / 247.40 / 249.60 | 199.95 / 208.80 / 229.70 |
| 26 | 6.00 / 7.90 / 8.90 | 9.45 / 13.30 / 14.00 | 8.60 / 11.10 / 15.90 | 6.60 / 9.80 / 11.90 |

Branch medians were higher in both pairings, including Labs 19, 23 and 24 whose scene implementations were unchanged. The baseline itself varied substantially. A regression cannot be ruled out. The [224 frame timings](comparison-frames.csv) join to the [previous digests](qualification-frames.csv) by id, size and index. All 224 score digests and 424 view digests matched in each run. These are control frames. The projected and impulse sweeps above report accuracy and workload separately.

### Interleaved check

To reduce time between measurements, the [additional profiler mode](https://github.com/QSOLKCB/GameTricks/commit/ed3aeb38aea91e01c2610c67dd6592adbb8b79ab) keeps two offline pages open and alternates which renders first on successive frames, including warm-up. A second pass reverses the page order. The same settings, counts and digests apply. A Bun sweep was running concurrently. The [paired samples](interleaved-frames.csv) give a check on order sensitivity under load.

| Scene | PR #11 | Branch | PR #11 reversed | Branch reversed |
| --- | --- | --- | --- | --- |
| 22 · 32² | 39.85 / 46.20 / 47.90 | 40.65 / 48.20 / 54.50 | 41.55 / 46.90 / 49.50 | 41.85 / 49.00 / 51.20 |
| 22 · 256² | 51.00 / 70.70 / 77.60 | 54.20 / 69.20 / 83.90 | 47.30 / 54.90 / 57.60 | 46.90 / 55.30 / 57.80 |
| 19 | 21.70 / 23.50 / 26.90 | 23.30 / 29.50 / 32.90 | 19.50 / 21.00 / 24.10 | 18.85 / 22.50 / 24.10 |
| 23 | 161.80 / 177.20 / 180.40 | 162.00 / 182.40 / 182.40 | 158.70 / 169.80 / 180.30 | 159.75 / 166.10 / 168.40 |
| 24 | 190.80 / 198.70 / 199.10 | 193.00 / 197.70 / 198.70 | 187.05 / 188.90 / 189.10 | 186.75 / 189.70 / 192.50 |
| 26 | 7.20 / 8.90 / 9.10 | 7.40 / 8.30 / 8.50 | 6.65 / 7.60 / 8.00 | 6.55 / 7.20 / 7.40 |

The median difference changed sign on four cases, including Lab 22 at 256² and Lab 26. At 32² the Lab 22 branch remained 0.80 and 0.30 ms slower. Repeat on an idle machine before assigning a cost to the new code.

### Regression coverage

Bun 1.4.5 passed 84 tests on the merged control and 91 on the branch, including the C99 comparison. The [numerical fixtures](../tests/qualification.test.js) check 1,024 projected footprints against their four corners and 1,024 pressure intervals against 2,048-subinterval quadrature. Another [1,024 load cases](../tests/race-grip.test.js) check support, conservation, the axle cap and mirroring. Altered valve masks and delays, degraded floor accuracy and missing grip loss demonstrate that the checks can reject plausible wrong results. A separate 1,024 paired shadow frames covered 271,564,800 floor samples.

The [browser suite](../tests/qualify.py) exercised all 26 labs offline from disk and from a local static `/GameTricks/` path with WebGL disabled on the served run. At each of 1440 × 900 and 375 × 900 with touch on the latter, 108 downloaded records matched across paths on schema, lab, settings, reference and replay URL. Checks include rotation to 812 × 375, repeat downloads and reloading the new comparisons. This verifies the local Pages layout. No live deployment was performed.

## Reproduce

Use the [optional browser setup](RESULTS.md#reproduce). From the repository root, run the following with a fresh temporary directory. The repeated trials take longer than the ordinary test suite.

```sh
work=$(mktemp -d)
bun test
bun tests/stress_shadows.js
bun tests/sweep_shadows.js
bun tests/sweep_vehicle.js
bun tests/sweep_vehicle.js --slider
bun tests/qualify_variants.js
uv run --no-project --with playwright==1.62.0 python -B tests/qualify_cut.py
bun tests/qualify_splits.js > "$work/fixed.json"
cmp docs/qualification-splits.json "$work/fixed.json"
bun tests/qualify_splits.js --projected > "$work/projected.json"
cmp docs/projected-splits.json "$work/projected.json"
bun tests/qualify_valves.js > "$work/valves.json"
cmp docs/qualification-valves.json "$work/valves.json"
for mode in sampled filtered delayed linear filteredLinear
do
  bun tests/qualify_impulses.js "$mode" > "$work/$mode.json"
done
uv run --no-project --with playwright==1.62.0 python -B tests/qualify.py
mkdir "$work/main"
git archive 8736258faa2cecd329659c46dcd19d40d5ca0dfc | tar -x -C "$work/main"
profile_gametricks_frames() {
  uv run --no-project --with playwright==1.62.0 python -B tests/profile_integration.py "$@"
}
profile_gametricks_frames "$work/main" > "$work/base.json"
profile_gametricks_frames . "$work/base.json" > "$work/branch.json"
profile_gametricks_frames . "$work/base.json" > "$work/repeat.json"
profile_gametricks_frames "$work/main" "$work/base.json" > "$work/control.json"
profile_gametricks_frames --paired "$work/main" . > "$work/pairs.json"
profile_gametricks_frames --paired . "$work/main" > "$work/reverse.json"
```

The five mode files in loop order form the array in [pressure-impulses.json](pressure-impulses.json). For the optional destination runs, use a separate trusted Outruin3D checkout with the pinned commit and hardware WebGL. The export reads committed HEAD. The final command creates a new directory of per-request CSVs with zero-based tick, car, contact, μ, support, rear scale and both implementations' axle loads and grip.

```sh
uv run --no-project --with playwright==1.62.0 python -B tests/profile_consumer.py ../Outruin3D > "$work/road.json"
uv run --no-project --with playwright==1.62.0 python -B tests/profile_consumer.py ../Outruin3D --traces "$work/axles" > "$work/trials.json"
```
