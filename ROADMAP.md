# GameTricks roadmap

[Run the experiments](index.html) · [All 26 comparisons](README.md) · [Measured results](docs/RESULTS.md) · [Sources](docs/SOURCES.md)

**The refinement phase** asks which techniques survive a harder scene and which ones a game can reuse. R001 and R002 have software evidence. Later missions remain proposed. Keep the existing settings and results available so a change in the reference remains visible.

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

## Next · Will the split-road car hold a line?

GAMETRICKS-R003 · Vehicle dynamics

[Lab 26](src/control.js) measures a yaw moment while travelling straight. Add an optional turning model to this experiment. Keep the original straight run as a control.

1. Feed the four forces into a bounded yaw and lateral-motion step. Publish the assumed inertia, units, sign convention and step size.
2. Swap the high-grip side. Compare mirrored heading and lateral displacement, stopping distance and peak moment. Equal grip with centred steering should produce no turn.
3. Halve the time step and report drift. Label an unfinished run with remaining speed at the cutoff. Keep the game model's limits with the result.

## Reuse in an existing game

GAMETRICKS-R004 · Integration and qualification

For each successful change, add a minimal input and expected output beside the relevant [tests](tests/), then document the smallest callable function, units and failure case in the [porting notes](README.md#take-a-technique-into-a-game). Include the source revision and licence when sharing it. A consumer such as Outruin 3D should be able to try the calculation locally without importing this site's UI.

Run the original comparisons and the new boundary cases with Bun. Check the exported settings from both the local HTML and the project path. Record browser, device, viewport, warm-up and sample count with timings. Keep results from a destination game separate from timings in this workshop.

### Follow-up experiments from the audit

- In Lab 22, cache the shared floor projection and exact mask for both grids. Require identical score fields and image bytes on all 64 turn frames at 32² and 256². Compare median and p95 with the same readback settings and include extra memory.
- In Labs 21, 25 and 26, try steps that do not divide the 10 ms control period. Require explicit rejection or exact control times, finite state and a bounded cutoff. Keep the existing 1 ms and 0.5 ms traces as controls.
- In Lab 22, vary the overlap width while keeping both atlas footprints fixed. Compare split change, whole-path shimmer and edge F1 to the hard split on the same texels. Require a lower peak split change without increased mean shimmer or reduced F1 before adopting a default.
- In Lab 24, hold the room boundary, camera and rays fixed and double the probe's angular resolution. Require zero wrong-room fills and lower total lost plus excess orange energy than zero fill with and without the partition. Report probe bytes separately.
- In Lab 19, compare the whole-window reset with rejection based on projected surface identity after a partial camera jump. Require equal or lower residual error in the first eight frames and no increase in error against the dense mask on continuous flight.
