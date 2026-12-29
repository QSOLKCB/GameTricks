# GameTricks roadmap

[Run the experiments](index.html) · [All 26 comparisons](README.md) · [Measured results](docs/RESULTS.md) · [Sources](docs/SOURCES.md)

**The refinement phase** asks which techniques survive a harder scene and which ones a game can reuse. R001 through R003 have software evidence. R004 remains proposed. Keep the existing settings and results available so a change in the reference remains visible.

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

## Next · Reuse in an existing game

GAMETRICKS-R004 · Integration and qualification

For each successful change, add a minimal input and expected output beside the relevant [tests](tests/), then document the smallest callable function, units and failure case in the [porting notes](README.md#take-a-technique-into-a-game). Include the source revision and licence when sharing it. A consumer such as Outruin 3D should be able to try the calculation locally without importing this site's UI.

Run the original comparisons and the new boundary cases with Bun. Check the exported settings from both the local HTML and the project path. Record browser, device, viewport, warm-up and sample count with timings. Keep results from a destination game separate from timings in this workshop.

### Follow-up experiments from the audit

- In Lab 22, cache the shared floor projection and exact mask for both grids. Require identical score fields and image bytes on all 64 turn frames at 32² and 256². Compare median and p95 with the same readback settings and include extra memory.
- [x] Labs 21, 25 and 26 reject steps that cannot divide the 10 ms control period. R003 retains the original 1 ms and 0.5 ms controls.
- In Lab 26, compare the sampled ABS controller with a filtered slip signal on the same 1,000 seeds and the two worst heading cases. Require lower maximum heading drift at 1, 0.5 and 0.25 ms without increasing p95 stopping distance or changing which runs finish. Retain the original valve trace.
- In Lab 22, vary the overlap width while keeping both atlas footprints fixed. Compare split change, whole-path shimmer and edge F1 to the hard split on the same texels. Require a lower peak split change without increased mean shimmer or reduced F1 before adopting a default.
- In Lab 24, hold the room boundary, camera and rays fixed and double the probe's angular resolution. Require zero wrong-room fills and lower total lost plus excess orange energy than zero fill with and without the partition. Report probe bytes separately.
- In Lab 19, compare the whole-window reset with rejection based on projected surface identity after a partial camera jump. Require equal or lower residual error in the first eight frames and no increase in error against the dense mask on continuous flight.
