# Median split widths, midpoint axle loads and Flag Run

29 December 2026 · [Merged PR #12](https://github.com/QSOLKCB/GameTricks/commit/ad094e81cc852d97cd3019310a4c0884a75725bb) · [Tested implementation](https://github.com/QSOLKCB/GameTricks/commit/407f90052c53009c6e937f1345f904acb718f218) · [Roadmap](../ROADMAP.md)

**Keep the lab defaults.** Fixed transition widths met the full requirements on seven of ten camera paths. Midpoint loads passed the frozen schedule experiment, but live ABS changed its decisions. Both trials can be inspected, exported and replayed in the existing labs. The separate Flag Run adapter reproduced all 15 finish records on one pinned version of Outruin3D. No game was modified.

## Lab 22 · Does varying the width cause shimmer?

Open [64² at 45°](../index.html#stable?path=turn&matched=true&size=64&yaw=45&frame=32&blend=true&band=median&lines=true&compare=true). Scan **¼ texel · path median**, switch to **¼ projected texel** and scan again. Uncheck **Blend across splits** to get the hard control. Keep **Trial · fixed margins** checked. The scan measures snapped shadows. The divider compares snapped and free grids.

For each frame, project the two adjacent ground texels onto camera depth. A rectangle of pitch `dx, dz` metres spans `|sin θ| dx + |cos θ| dz` at yaw θ. Take a quarter of the larger span, capped at the 0.60 m margin. For each split independently, sort those 64 widths, including stationary holds and return travel, and average the middle two. Use this width for both poses. The neighbour's weight still varies with receiver distance. A receiver on the split gets a 50/50 blend.

The [sweep](../tests/qualify_splits.js) uses the same depth arrays for all three samples, three cascades, nearest lookup, fixed extents and 0.85 m travel. It checks every hard and moving summary against [PR #12](projected-splits.json). The median requires only camera geometry and texel pitches. It is computed from a known path, so a live camera would need a separate policy. No scene visibility or reference rays inform the choice.

The peak is the largest frame sum of absolute coverage change on receivers crossing splits. It must fall relative to hard splits. Mean shimmer on all shared receivers and mean absolute floor error against Lab 18 must not increase. One-pixel edge F1 must hold or improve. Depth reads per frame per grid must not exceed the moving quarter-texel trial. Decisions use unrounded values. [Full measurements](median-splits.json)

| Map | Turn | Half-widths cm | Peak hard / moving / median | Mean shimmer % hard / median | Reads vs moving | Result |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| 128² | 32° | 8.60 / 18.05 | 39.00 / 35.35 / 36.32 | 0.003666 / 0.003313 | −105.0 | Pass |
| 32² | 15° | 28.22 / 58.28 | 54.00 / 6.05 / 6.74 | 0.007575 / 0.005316 | −181.5 | Pass |
| 32² | 45° | 40.05 / 60.00 | 194.00 / 94.11 / 110.04 | 0.027593 / 0.027511 | −827.6 | Floor error |
| 32² | 90° | 52.60 / 60.00 | 285.00 / 173.47 / 179.29 | 0.035432 / 0.035275 | −151.7 | Pass |
| 64² | 15° | 13.66 / 28.20 | 40.00 / 12.42 / 13.09 | 0.002128 / 0.001366 | −198.5 | Pass |
| 64² | 45° | 19.38 / 41.04 | 79.00 / 49.85 / 57.17 | 0.013415 / 0.013027 | −695.8 | Pass |
| 64² | 90° | 25.45 / 54.12 | 183.00 / 122.75 / 130.66 | 0.026276 / 0.026379 | −464.8 | Shimmer |
| 256² | 15° | 3.33 / 6.88 | 10.00 / 7.65 / 7.89 | 0.000794 / 0.000709 | −27.8 | Pass |
| 256² | 45° | 4.73 / 10.02 | 29.00 / 21.02 / 22.29 | 0.004392 / 0.004364 | −60.3 | Pass |
| 256² | 90° | 6.21 / 13.21 | 37.00 / 35.58 / 35.82 | 0.004691 / 0.004791 | −55.5 | Shimmer |

All ten peaks fell compared with hard splits, but each grew compared with moving widths. Edge F1 held throughout. On the 32² 45° path the median raised floor error from 9.035740% to 9.037334%. At 256² and 90°, changes above 1/255 totalled 354 / 501 / 493 across the three trials. Freezing width alone cannot eliminate the temporal cost. At 64² and 45° it reduced those changes from 4,419 to 3,104 relative to moving widths, still above 1,072 with hard splits.

One 256² atlas uses 786,432 bytes for three float32 maps. Two poses on both grids require four such payloads. The median adds no depth maps. Reads count both poses, including neighbour samples. The 256² quarter turn used 257,644 / 258,794 / 258,739 mean reads per frame per grid.

In the [shadows export](../tests/ports/shadows.mjs), `medianBands(rows)` takes one array of nonnegative half-widths per frame, each in split order. Supply the outputs of `projectedBands(maps, pose, .25, .6)`. For random access, `measureShadows({...p, matched:true, blend:true, band:'median'})` reconstructs the path and reports the fixed widths in `splitWidthsM` and `previousWidthsM`. For a known repeating path, precompute the widths once in the host.

## Lab 26 · How much drift comes from delayed load transfer?

Open [case 125](../index.html#splitabs?turning=true&loadCase=c125&impulse=frozen&frame=50&compare=true) or [case 293](../index.html#splitabs?turning=true&loadCase=c293&impulse=frozen&frame=50&compare=true). Toggle **Midpoint axle loads**. The display shows front and rear loads in kN. The **1 ms log · midpoint** option always records with the original lagged transfer and original pressure calculation. Switch to **Live · midpoint** to let the valves respond to the changed car. The two pitch cases use unrounded inputs from seed 26003. Switch off **Exact case 677** to enable that selector.

### Force balance

The original [solver](../src/turn.js) estimates weight transfer from the preceding step's body-axis force. The trial retains that estimate for the initial prediction of body and wheel velocities. At the predicted midpoint, evaluate the synthetic combined-slip forces for a unit normal load on each wheel. Average the signed longitudinal coefficients on each axle to obtain `a` in front and `b` at the rear. Braking gives negative coefficients.

With front share `f`, total weight `W = 1,280 × 9.81 N` and `k = height / wheelbase = 0.54 / 2.65`, longitudinal force is `Fx = W × (f a + (1 − f) b)`. Solve the pitch balance `f = 0.5 − k Fx / W` directly.

```text
f = (0.5 − k b) / (1 + k (a − b))
front wheel load = W f / 2
rear wheel load  = W (1 − f) / 2
```

The denominator stays above 0.51 with the model's coefficient limit of 1.2. Apply the new loads to both force components before integrating the rims and chassis. The solver checks total normal force and the front axle balance every step. This closes a quasi-static balance at predicted slip. The body still has no pitch inertia, suspension dynamics or lateral transfer. Results measure numerical sensitivity of the [game model](R003.md).

### Results

Each row shows unwrapped final heading in degrees. The [recorded schedules](pitch-sweep.json) retain all 317 and 675 command changes respectively.

| Frozen 1 ms commands | 1 ms | 0.5 ms | 0.25 ms |
| --- | ---: | ---: | ---: |
| 125 lagged | −43.76787 | −42.14452 | −41.43044 |
| 125 midpoint | −40.72912 | −40.74637 | −40.75357 |
| 293 lagged | 99.02193 | 97.65856 | 96.93625 |
| 293 midpoint | 96.01958 | 96.24812 | 96.26147 |

The [sweep](../tests/qualify_loads.js) tests all 1,000 inputs with ABS, first replaying each lagged 1 ms schedule at every step, then running live feedback. It also repeats the previous mixture of 500 ABS and 500 pedal-only runs. This distinction matters because the additional ABS cases include a much larger baseline outlier. The mixed control reproduces [PR #12's sampled results](pressure-impulses.json).

| Population and loads | Max drift ° at successive halvings | Worst cases | Changed 100 Hz logs by step | Stops at each step | p95 stop m at 1 / 0.5 / 0.25 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Frozen ABS, lagged | 2.42698 / 1.42229 | 105 / 105 | 0 / 0 / 0 | 896 | 213.201110 / 213.194469 / 213.190610 |
| Frozen ABS, midpoint | 0.26924 / 0.06732 | 780 / 743 | 0 / 0 / 0 | 896 | 213.200381 / 213.194112 / 213.190433 |
| Live ABS, lagged | 114.76124 / 9.56639 | 881 / 673 | 0 / 0 / 0 | 896 | 213.201110 / 213.194469 / 213.190610 |
| Live ABS, midpoint | 5.48390 / 4.14645 | 264 / 293 | 333 / 237 / 157 | 896 | 213.199644 / 213.193374 / 213.189695 |
| Original mix, lagged | 27.98119 / 3.79468 | 469 / 69 | 0 / 0 / 0 | 910 | 208.741311 / 208.741719 / 208.741910 |
| Original mix, midpoint | 1.44593 / 4.14645 | 556 / 293 | 163 / 113 / 74 | 910 | 208.742019 / 208.742073 / 208.742087 |

Both maxima must fall, all stop identities and command events must match, every p95 must hold or decrease, and total and front load residuals must stay within 10⁻⁸ N. Drift includes 20 s cutoffs. The nearest-rank p95 includes completed stops only. Maximum residuals were 1.82 × 10⁻¹² N total and 3.64 × 10⁻¹² N in pitch. All stop identities held.

**Only frozen ABS passed.** The midpoint runs reached rest at different ticks from the source logs in 28 / 35 / 39 cases. Only the length of the last hold changed. The live command masks changed in hundreds of cases. For case 293 the final two live midpoint headings were 88.44377° and 92.59022°. The original mixed population also had a higher second maximum and a slightly longer p95 at all steps.

Inside the [vehicle export](../tests/ports/vehicle.mjs), use seconds, speed in km/h, pedal in percent and clockwise-positive headings in radians. The returned `extraTicks` is signed. See the [command format](QUALIFICATION.md#replay-a-command-log).

```js
import {loadCases, valveRun, midpointFront} from './gametricks.mjs';
const p = loadCases.c125;
const log = valveRun(p).trace;
const r = valveRun({...p, midLoad:true}, .0005, 'sampled', log);
console.log(r.stats.headingRad * 180 / Math.PI, r.extraTicks); // −40.74637°, −2
console.log(midpointFront(0, 0)); // 0.5 of the static weight
```

## Flag Run · Can one set of inputs reproduce every gate?

The [fixture](../tests/flag_trial.js) reads [Outruin3D at bd329b2](https://github.com/QSOLKCB/Outruin3D/tree/bd329b2054cddd4b9aa2b56d0f9b236f86941a75) with `git show`. It instruments the grip call and observes the four original load fractions in memory. No source or save file in the destination is written.

Start Jackal GT on each course. Run the [slalom driver](https://github.com/QSOLKCB/Outruin3D/blob/bd329b2054cddd4b9aa2b56d0f9b236f86941a75/tests/flag-driver.js) once per recording with a unit multiplier. Serialize the steering and throttle tape, reload it and supply the same commands to the game and port. Each command spans six 120 Hz ticks including the countdown. The harness checks the tape digest across all five multipliers per course. A longer drive holds the final command. At 60%, the three courses needed 16, 19 and 32 extra ticks respectively.

Both simulations use the game's probe mode so that the same edge comparison applies at the gates. Times below are penalty-adjusted seconds. **Both implementations produced identical complete finish records** including raw times, splits, miss counts and sampled positions. The two misses at 60% each cost two seconds. The 100% replay also reproduced its original recording.

| Course | 60% | 95% | 100% | 105% | 140% |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mesa Slalom | 48.49155 | 48.36263 | 48.35606 | 48.34962 | 48.33305 |
| Seabird Sprint | 43.39153 · missed 15 | 41.24687 | 41.23249 | 41.22150 | 41.16208 |
| Night Circuit | 58.91655 · missed 21 | 56.65693 | 56.64723 | 56.64458 | 56.63466 |

There were no obstacle hits. Matching impact handling therefore remains unverified. These results concern fixed inputs and one car. They cannot predict how a player or a driver with live feedback would respond to the altered grip.

### Portable calculation

The [adapter](../src/race-grip.js) takes longitudinal and lateral accelerations in m/s². Positive longitudinal means propulsion, positive lateral turns right and loads the left. Supply positive friction μ, positive support relative to gravity and a lateral multiplier `l` between 0.60 and 1.40. Both support and multiplier default to one. Flags have no rear handbrake modifier. Keep using `raceGrip` for the isotropic shoulder and drift cases.

1. Compute Lab 20's supported load fractions using **actual** accelerations. Clamp the front fraction to 20–80%. Split each axle by the signed lateral shift and keep each wheel between zero and its axle total. Multiply by `1.28 × 9.81 × support` for kN in FL, FR, RL, RR order.
2. The ellipse changes only the request. In the scaled axes, each wheel requests `d = hypot(ax, ay / l) / 4`. With `C = μ × support × 9.81`, sum `min(d, C × wheel share)` over the four wheels to obtain delivered magnitude `D`.
3. Return scale `D / (4d)` or one at rest, capacity `C × l` in m/s² and dimensionless utilisation `D / C`. Reject zero friction for this probe because utilisation would be undefined.

```js
import {flagGrip} from './gametricks.mjs';
const result = flagGrip(0, 12, 1, 1, 1.4);
console.log(result.capacity, result.utilisation, result.loadsKN); // capacity 13.734 m/s²
```

### Precision and deliberate faults

The [first trial](https://github.com/QSOLKCB/GameTricks/commit/39cfef3c5707c2207477f6fbc0de81a579782a17) passed the identical-demand comparisons. Across a complete Night Circuit drive at 140%, however, the slip difference reached 5.42 × 10⁻¹². Directly limiting the magnitude alone left that discrepancy. Calculating both wheel fractions from the half-axle share alone still left a 5.28 × 10⁻¹² difference on Night Circuit at 95%.

The final calculation keeps fractions dimensionless until the output conversion **and** saturates magnitude without dividing then multiplying by the request. It also changes the arithmetic inside the existing isotropic adapter. The [seeded tests](../tests/race-grip.test.js) independently compare both calculations with Lab 20 loads and Lab 16 combined forces in kN.

Across 87,802 driving requests, the maximum errors for grip scale, capacity, utilisation and the unit-multiplier comparison with the isotropic port were all zero on this build. The observed maximum load discrepancy was 3.55 × 10⁻¹⁵ kN at a wheel and 5.33 × 10⁻¹⁵ kN at an axle. The acceptance bound is strictly below 10⁻¹² in each quantity's units. Changing the multiplier alone preserved every wheel load exactly for identical demands. The simulated position, velocity, slip and probe readings also matched at every tick. This is a measured result for these tapes and runtime.

The fault fixture incorrectly uses `ay / l` in load transfer too. The two axle totals can still agree, so the comparison includes every wheel. Peak wheel discrepancies ranged from 0.227 to 2.376 kN across non-unit trials. All twelve detected the fault. The original 1,728-request control and [24,309 shoulder and drift demands](QUALIFICATION-2.md#five-paired-trajectories) also passed. Shoulder events, race snapshots and drift outcomes remained unchanged.

## Timing

Linux x86-64, AMD Ryzen 9 5950X, Playwright 1.62.0, headless Chromium 151.0.7922.34. Timings below give **median / nearest-rank p95 / worst** milliseconds. Run order and host load affected the observations. There is no performance improvement claim.

### Physical GPU

WebGL 1 with four samples at 1280 × 720. ANGLE reported NVIDIA GeForce RTX 5060 Ti via OpenGL ES 3.2. The host reported driver 595.112.07 and 16,311 MiB. Software fallback was disabled. Each run used a fresh page and 24 warm-ups, followed by 120 timed frames. Each frame includes two physics ticks, scene draw and synchronous RGBA readback. The Flag Run window covers ticks 913–1152. The full trajectory comparison runs outside the timer. Presentation, input devices, sound and the game shell are excluded.

| Trial | Game | Port | Port repeat | Game repeat | Peak live vertex buffer bytes |
| --- | --- | --- | --- | --- | ---: |
| [Cinder Pass control](QUALIFICATION.md#outruin3d), PR #12 | 1.7 / 3.3 / 4.8 | 1.6 / 2.5 / 5.2 | 1.8 / 3.7 / 5.1 | 1.6 / 2.7 / 5.5 | 12,702,264 |
| Same control, branch | 1.2 / 2.0 / 5.3 | 1.3 / 2.1 / 4.3 | 1.3 / 1.8 / 3.3 | 1.3 / 2.1 / 4.4 | 12,702,264 |
| Mesa Slalom · 60% | 0.9 / 1.1 / 12.8 | 0.9 / 1.1 / 20.6 | 0.9 / 1.2 / 21.1 | 0.9 / 1.2 / 12.0 | 10,539,144 |
| Seabird Sprint · 60% | 0.9 / 1.1 / 11.5 | 0.9 / 1.2 / 10.7 | 0.9 / 1.0 / 9.8 | 1.0 / 1.2 / 10.6 | 7,850,184 |
| Night Circuit · 60% | 0.9 / 1.3 / 7.6 | 0.9 / 1.1 / 8.2 | 1.0 / 1.3 / 9.6 | 1.0 / 1.2 / 8.0 | 5,842,824 |

[All hardware runs](flag-run.json) include per-frame times rounded to 0.001 ms, outcomes, errors and SHA-256 digests for the full CSV traces. Across all Flag Run port timings the median ranged from 0.9 to 1.0 ms and p95 from 1.0 to 1.3 ms. The worst observed port frame was 21.9 ms. These short windows leave full-course pacing open. Buffer tracking excludes framebuffers, driver allocations and JS objects. CPU readback adds 3,686,400 bytes. Other GPUs and physical touch devices remain untested.

### Software rendering

The [comparison profiler](../tests/profile_integration.py) uses offline Chromium with GPU and WebGL disabled, a 1440 × 900 viewport, eight warm-ups and complete 1200 × 700 canvas readbacks. Lab 22 paints both grids over 64 frames. Lab 26 paints the combined chart for 24 samples. Digest computation is outside the timer.

All 224 [control frames](median-frames.csv) matched the [archived score and 424 view digests](qualification-frames.csv) in separate and interleaved runs. The controls repeat the [six prior workloads](QUALIFICATION-2.md#software-comparison). The table shows the two affected labs. In paired runs the two revisions alternate which draws first each frame. Reverse swaps page order.

| Default trial settings | Separate PR #12 | Separate branch | Paired PR #12 | Paired branch | Reverse PR #12 | Reverse branch |
| --- | --- | --- | --- | --- | --- | --- |
| 22 · 32² | 57.95 / 80.80 / 83.10 | 38.60 / 48.60 / 52.90 | 40.45 / 46.80 / 48.70 | 40.40 / 47.40 / 49.00 | 40.25 / 45.60 / 47.20 | 39.15 / 46.00 / 48.70 |
| 22 · 256² | 55.40 / 84.30 / 89.30 | 45.15 / 55.20 / 58.00 | 43.70 / 49.70 / 50.60 | 44.65 / 49.60 / 52.60 | 44.65 / 50.50 / 51.90 | 44.00 / 51.20 / 53.50 |
| 26 · cached replay | 8.20 / 12.20 / 16.30 | 6.30 / 9.50 / 11.70 | 6.35 / 7.30 / 7.40 | 6.50 / 8.00 / 8.00 | 6.30 / 7.00 / 7.20 | 6.20 / 7.30 / 7.50 |

The [additional trial profiler](https://github.com/QSOLKCB/GameTricks/commit/2cd05449a883b12ba7f83aa24a025ae7208ab10a) runs both options on the branch, then repeats the list in reverse order. Alternating pitch cases 125 and 293 forces a fresh simulation at each frame. Both step sizes and the pedal comparisons are included. Frozen mode also generates the source schedule. A Bun sweep overlapped part of these trials. [All 352 samples per order](trial-frames.csv) matched on scores and pixels between repeats.

| Experiment | First order | Reverse order |
| --- | --- | --- |
| 64² · 45° moving | 47.30 / 62.80 / 66.40 | 39.90 / 50.80 / 54.20 |
| 64² · 45° median | 49.45 / 63.20 / 65.20 | 40.55 / 51.40 / 54.70 |
| 256² · 90° moving | 48.95 / 58.80 / 68.30 | 40.50 / 50.00 / 51.30 |
| 256² · 90° median | 42.75 / 52.90 / 54.50 | 40.55 / 52.30 / 58.50 |
| Frozen · lagged | 38.15 / 52.80 / 56.10 | 42.90 / 56.60 / 57.80 |
| Frozen · midpoint | 44.45 / 59.10 / 60.40 | 44.85 / 60.70 / 62.70 |
| Live · lagged | 35.05 / 45.40 / 55.20 | 35.60 / 57.50 / 63.10 |
| Live · midpoint | 38.70 / 52.50 / 60.80 | 37.55 / 50.60 / 53.90 |

Fewer depth reads did not consistently lower frame time. Midpoint load solves had higher medians than lagged solves in both orders. Use the cached replay numbers only when the inputs remain fixed.

## Regression and reproduction

Bun 1.4.5 passed 91 tests on main and 97 on the branch, including the C99 comparison. The [new tests](../tests/median-loads.test.js) independently recover path medians from raster pitches and check 1,024 signed force pairs. Another 1,024 seeded elliptical demands check conservation and grip. The paired shadow stress test covered 271,564,800 floor samples. The older shadow, vehicle, lighting, valve and pressure results reproduced.

The [browser suite](../tests/qualify.py) exercised all 26 labs offline and from a local static `/GameTricks/` path. The served run disabled WebGL. At each of 1440 × 900 and 375 × 900 with touch emulation on the latter, 117 downloaded records matched on schema, lab, settings, reference and replay URL. It also checked landscape resize, repeated exports and reloads. This verifies local Pages compatibility. The public site was left untouched.

Use the [optional browser setup](RESULTS.md#reproduce). The two new sweeps reproduced byte for byte in separate runs. Run from the repository root.

```sh
work=$(mktemp -d)
bun test
bun tests/stress_shadows.js
bun tests/qualify_splits.js --median > "$work/median.json"
cmp docs/median-splits.json "$work/median.json"
bun tests/qualify_loads.js > "$work/loads.json"
cmp docs/pitch-sweep.json "$work/loads.json"
uv run --no-project --with playwright==1.62.0 python -B tests/qualify.py
mkdir "$work/main"
git archive ad094e81cc852d97cd3019310a4c0884a75725bb | tar -x -C "$work/main"
profile_gametricks_frames() {
  uv run --no-project --with playwright==1.62.0 python -B tests/profile_integration.py "$@"
}
profile_gametricks_frames "$work/main" > "$work/base.json"
profile_gametricks_frames . "$work/base.json" > "$work/branch.json"
profile_gametricks_frames --paired "$work/main" . > "$work/paired.json"
profile_gametricks_frames --paired . "$work/main" > "$work/reverse.json"
profile_gametricks_frames --trials . > "$work/trials.json"
```

See the [previous commands](QUALIFICATION-2.md#reproduce) for the earlier sweeps. The optional hardware checks require the pinned commit in a separate trusted Git checkout and hardware WebGL. Each CSV directory must be new. The flag files use one-based physics ticks including the 360 countdown ticks. Each row records the actual demand and both implementations' wheel loads, scale, capacity and utilisation.

```sh
uv run --no-project --with playwright==1.62.0 python -B tests/profile_consumer.py ../Outruin3D > "$work/road.json"
uv run --no-project --with playwright==1.62.0 python -B tests/profile_consumer.py ../Outruin3D --traces "$work/axles" > "$work/legacy.json"
uv run --no-project --with playwright==1.62.0 python -B tests/profile_consumer.py ../Outruin3D --flags "$work/flags" > "$work/flags.json"
```
