# GameTricks roadmap

[Run the experiments](index.html) · [All 26 comparisons](README.md) · [Measured results](docs/RESULTS.md) · [Sources](docs/SOURCES.md)

**The refinement phase** asks which techniques survive a harder scene and which ones a game can reuse. R001 through R004 now have software evidence. Physical hardware and destination measurements remain open. Keep the existing settings and results available so a change in the reference remains visible.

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
- [ ] Qualify in a destination game on physical hardware. In a separate consumer checkout, replay one exported fixture and a representative scene. Require agreement with the fixture, record scene-specific failure cases and publish separate median, p95, worst and memory results.

### Follow-up experiments from the audit

- [x] Lab 22 shares each projected receiver and its exact shadow across both grids. All 64 turn frames at 32² and 256² matched the baseline scores and image digests. See the [cost and memory accounting](docs/R004.md#performance).
- [x] Labs 21, 25 and 26 reject steps that cannot divide the 10 ms control period. R003 retains the original 1 ms and 0.5 ms controls.
- [x] Lab 26 rejected half-weight slip filtering on the 1,000 seeds and two sensitive cases. Maximum heading drift rose, p95 stopping distance increased and one completion changed. Keep the original valves.
- [x] Lab 22 tried 0–60 cm blend widths on the same atlas. Only 15 cm lowered the peak split change without increasing mean shimmer or reducing edge F1 on this turn.
- [x] Lab 24 rejected the 48 × 24 probe. It used 4,608 bytes and avoided wrong-room fills, yet lost plus excess orange energy still exceeded zero fill with the partition.
- [x] Lab 19 rejected the projected strip identity trial after a 12 px jump. It retained old history and increased continuous-flight error against the dense mask.

### Next qualification experiments

- Repeat the 15 cm Lab 22 comparison at 32², 64² and 256² with turns of 15°, 45° and 90°. Before changing the default require lower peak split change, no higher mean shimmer and no lower edge F1 in every pair on the same footprints.
- Replay Lab 26 case 677 from seed 26003 with exactly logged valve times, then interpolate threshold crossings. Require lower worst heading drift across the full set, the same controller period and completion counts, and no increase in p95 stopping distance.
