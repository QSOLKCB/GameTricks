# GameTricks roadmap

[Run the experiments](https://qsolkcb.github.io/GameTricks/) · [All 26 comparisons](README.md#twenty-six-experiments) · [Measured results](docs/RESULTS.md) · [Sources](docs/SOURCES.md)

## [v1.0.0 — THE GAUNTLET](https://github.com/QSOLKCB/GameTricks/releases/tag/v1.0.0)

Released **29 December 2026** at [`4f2cb87`](https://github.com/QSOLKCB/GameTricks/commit/4f2cb8705929e9fa1681a0df31b4f0317bd52784) after [PR #15](https://github.com/QSOLKCB/GameTricks/pull/15). All six milestones are complete. The [release notes](RELEASE_NOTES-v1.0.0.md) cover the workshop and four portable examples. [What remains to test](#what-remains-to-test) lists the gaps in coverage.

| Milestone | What we learned |
| --- | --- |
| [R001 · Shadow stability](docs/R001.md) | Snapping stabilised the grid within each cascade. The boundaries still moved. |
| [R002 · Screen-space lighting](docs/R002.md) | A camera cut left stale shadows. A local light probe prevented light leaking from the wrong room but still overlit the scene. |
| [R003 · Vehicle dynamics](docs/R003.md) | Split-road braking exposed how a change in integration step can alter an ABS decision. |
| [R004 · Portable techniques](docs/R004.md) | The shadows, history, lighting and vehicle examples ran outside the workshop. |
| [R005 · The Final Qualification](docs/R005.md) | The pinned Outruin3D driver and port matched in 90 scenarios. No tested shadow blend passed all ten paths. |
| [R006 · The Gauntlet](docs/R006.md) | All 1,118 offline exports replayed after the fixes. The archived R005 controls reproduced unchanged. |

## First · Can a shadow stay still through a turn?

[Lab 22](src/stable.js) moved the camera sideways. At frame 3 the free grid changed 2,668 ground samples and the snapped grid changed none. A turn changes the shadow footprint. GAMETRICKS-R001 tested a turning camera against the same geometry. See the [report](docs/R001.md) and [worst crossing](docs/r001-crossing.png).

- [x] Save a short camera path with a stationary hold, the existing pan, a turn across a cascade split and a return to the first pose. Include the frame in the exported settings.
- [x] Replay with free and snapped grids at the same map size. Compare shadow coverage at world positions visible in both frames. Exclude newly revealed ground and report how much was excluded.
- [x] Measure edge error against [Lab 18](src/cascades.js) at matching poses, alongside shimmer, atlas bytes and median and 95th-percentile frame time. Keep the worst frame and its neighbour.
- [x] Turn the camera motion off. Any change in the static shadow mask needs a reproducer. Reload the exported turn offline and check the same frame again.

A stationary but visibly displaced shadow is a failed comparison. On the 32° path a fixed grid removed within-slice flips. It still changed samples at the boundaries. The 32² maps lost too much edge detail to recommend. Check the receiver and budget in each destination.

## Second · Where does screen-space lighting fail?

GAMETRICKS-R002 · Screen-space lighting · [Implemented and tested in software](docs/R002.md)

- [x] Lab 23 sweeps 30 thicknesses at a fixed ray length. The invisible blocker added 589 missed rays with the rover lifted 25 cm. Zero length reproduced the unshadowed image.
- [x] Lab 24 pairs the same rays with zero fill and probe fill. Reject the unrestricted probe. The room restriction eliminated fills behind this wall, but edge errors remain.
- [x] Lab 19 measures recovery at both camera cuts. Reset reproduced a fresh frame. The retained eight-frame run took seven frames to clear.

| Existing experiment | Change one input | Decision to make |
| --- | --- | --- |
| 23 · Rover contact shadows | Lift the rover and move a blocker off screen. Sweep depth thickness at fixed ray length. | Plot false hits and missed blockers separately against the geometry reference. Check that zero length still gives the unshadowed image. |
| 24 · Diffuse bounce | Crop one bright panel. Compare a zero contribution on a miss with a local probe fallback using the same rays. | Record lost light, edge leaks and added lookups. Reject a fallback that adds light behind a solid wall. |
| 19 · Shadow history | Cut directly between two camera poses, then repeat with history cleared. | Count frames until the old shadow disappears. Check that a reset reproduces a fresh first frame. |

Keep independent geometry tests in the scoring path. Feeding ground truth back into the effect would conceal the missing information.

## Third · Will the split-road car hold a line?

GAMETRICKS-R003 · Vehicle dynamics · [Implemented and tested in software](docs/R003.md)

[Lab 26](src/control.js) retains the original straight run as a control. Enable [Turning](src/turn.js) to couple the wheels to a moving chassis.

- [x] Feed four bounded contact forces into planar motion. The 1 ms step uses 2,200 kg·m² yaw inertia, metres and positive clockwise rotation.
- [x] Mirror heading and lateral displacement without changing path length or peak moment. Equal grip and centred steering produced zero yaw.
- [x] Report half-step drift, remaining speed at the 20 s cutoff and model limits. The default final heading moved by 0.375°. The largest difference in 1,000 continuous-input cases was 27.98°. Heading convergence remains unqualified.

## Fourth · Reuse in an existing game

GAMETRICKS-R004 · Integration and qualification · [Implemented and qualified locally](docs/R004.md)

- [x] Supply runnable [examples](tests/ports/) and [porting notes](README.md#take-a-technique-into-a-game) for the refined calculations. Each exported module includes a source revision and licence and runs without the site's UI.
- [x] Run the original and boundary cases with Bun. Compare downloaded replay settings across offline HTML and the local Pages project path at desktop and touch widths.
- [x] Measure matching comparison frames with the browser, device, viewport, warm-up and sample count recorded. The measurements are specific to GameTricks.
- [x] Qualify one exported fixture and a representative scene in a separate consumer checkout. [Outruin3D on an RTX 5060 Ti](docs/QUALIFICATION.md#outruin3d) reproduced the vehicle example and matched the grip scale for 1,728 demands. Keep the game's axle cap. The report gives separate timings, memory and limits. Adoption remains a destination decision.

### Follow-up experiments from the audit

- [x] Lab 22 shares each projected receiver and its exact shadow across both grids. All 64 turn frames at 32² and 256² matched the baseline scores and image digests. See the [cost and memory accounting](docs/R004.md#performance).
- [x] Labs 21, 25 and 26 reject steps that cannot divide the 10 ms control period. R003 retains the original 1 ms and 0.5 ms controls.
- [x] Lab 26 rejected half-weight slip filtering on the 1,000 seeds and two sensitive cases. Maximum heading drift rose, p95 stopping distance increased and one completion changed. Keep the original valves.
- [x] Lab 22 tried 0–60 cm blend widths on the same atlas. Only 15 cm lowered the peak split change without increasing mean shimmer or reducing edge F1 on this turn.
- [x] Lab 24 rejected the 48 × 24 probe. It used 4,608 bytes and avoided wrong-room fills, yet lost plus excess orange energy still exceeded zero fill with the partition.
- [x] Lab 19 rejected the projected strip identity trial after a 12 px jump. It retained old history and increased continuous-flight error against the dense mask.

### Qualification follow-up

- [x] Repeat the 15 cm Lab 22 comparison at 32², 64² and 256² with turns of 15°, 45° and 90°. Eight pairs met all three conditions on identical footprints. At 256² and 90° the peak fell and edge F1 held, but mean shimmer rose. Keep the original default.
- [x] Replay Lab 26 case 677 from seed 26003 with logged valve times. Test interpolated crossings on the full set. The raw signal kept the 10 ms period and every stop outcome and reduced worst heading drift. The p95 stop grew by 2.08 m, so retain sampled control.

### Qualification after PR #11

[Measurements, acceptance tests and reproduction](docs/QUALIFICATION-2.md)

- [x] Lab 22 · Test three projected texel widths on the same ten paths. All lowered peak split change and held edge F1. None avoided increases in mean shimmer and floor MAE across every path. All cost extra reads. Keep hard splits.
- [x] Lab 26 · Replay each logged schedule with analytic pressure impulses. All frozen changes retained their 100 Hz timing and stop identities. No controller lowered maximum heading drift at both halvings with no longer p95 stop at any step. Keep midpoint integration.
- [x] Destination · Trace both axles through two shoulder entries and three Switchback Drift courses with reduced rear grip. All 24,309 grip requests agreed within 10⁻¹² and the same inputs gave matching outcomes. The port excludes Flag Run.

### Qualification after PR #12

[Measurements, acceptance tests and reproduction](docs/QUALIFICATION-3.md)

- [x] Lab 22 · Freeze the quarter-texel half-width at its path median per split. Seven paths passed. All ten lowered the hard-split peak and cost fewer reads than moving widths. One raised floor error and two raised shimmer. Keep hard splits.
- [x] Lab 26 · Reproduce cases 125 and 293 and test midpoint load transfer. The 1,000 frozen ABS runs passed both halvings. Live ABS kept the stop identities but changed 333 command sequences at 1 ms. Keep lagged loads.
- [x] Destination · Replay the three Flag Run courses at five lateral multipliers. All 87,802 requests matched grip, capacity and utilisation and all 15 finish records matched. Scaling load transfer too failed the independent wheel checks. Keep the Flag Run adapter separate from isotropic grip.

<a id="next-qualification-experiments"></a>

### GAMETRICKS-R005 · The final qualification

[Acceptance rules, measurements and reproduction](docs/R005.md) · All three experiments completed. Adoption remains separate.

- [x] Lab 22 · On identical atlases, near-only blending passed 7/10 paths, far-only passed 2/10 and both bands passed 7/10. Separate crossing peaks and within-slice shimmer explain why no setting qualified on all ten. Keep hard splits.
- [x] Lab 26 · All 18 live schedules in cases 881, 264 and 293 reproduced every sample. The 12 single-wheel interventions preserved the prefix and reversed exactly. The mixed control still fails the second drift and stopping-distance checks. Retain lagged loads and the sampled controller.
- [x] Destination · The pinned Flag Run driver and port matched on all 45 feedback and 45 fixed-input scenarios, including impacts and penalties. A disturbed feedback drive also reproduced a missed gate. Keep the lateral adapter separate. No game adoption or speedup follows from these tests.

<a id="next--gametricks-r006--the-gauntlet"></a>

### GAMETRICKS-R006 · The Gauntlet

[Coverage by lab](docs/R006.md#coverage-by-lab) · [Reproduction commands](docs/R006.md#reproduce) · [CI on the tagged commit](https://github.com/QSOLKCB/GameTricks/actions/runs/52458510232)

- [x] Correct the one-tick chart error, grip transition timing, replay normalisation and export state. Reject invalid numerical inputs.
- [x] Replay 43 exports per lab in a fresh Chromium process. The 1,118 records include 1,040 seeded cases. Both processes produced the same [canonical digest](docs/R006.md#export-reload-and-failure-detection).
- [x] Recheck the four portable examples and the pinned consumer controls. The release keeps the original defaults. The paired timings establish no general speedup.

## What remains to test

| Open check | Evidence to collect |
| --- | --- |
| Physical phones | Repeat the touch, export and replay checks on hardware. Record device, browser, orientation and viewport alongside the emulated results. |
| Other browsers and GPUs | Replay the same settings on another engine and GPU. Log the renderer, compare measurements and save the first differing frame. [R006](docs/R006.md#release-boundary) documents the tested scope. |
| Sustained downloads | Investigate the [two burst timeouts](docs/R006.md#export-reload-and-failure-detection). All 24 targeted downloads passed. Repeat at a recorded rate and verify every saved file by replay. |
| Adoption in another scene | Measure the reference and the port on identical inputs in the destination game. Keep results separate from the [pinned Flag Run trial](docs/R006.md#physical-gpu--pinned-flag-run). |

### Deferred research

Lab 22 · Keep hard splits as the reference. Compare any new blend policy on all ten [R005 paths](docs/R005.md), including peak boundary changes, within-slice shimmer and edge accuracy.

Lab 26 · Case 293 at tick 816 crossed zero contact speed during a spin. Compare a regularised slip sensor against the original on mirrored near-zero crossings and the full mixed and all-ABS populations. Require finite, symmetric transitions, unchanged stop identities, no longer p95 stops and lower maximum heading drift at both halvings. Keep this controller experiment outside release qualification.
