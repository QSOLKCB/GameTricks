# GameTricks roadmap

[Run the experiments](index.html) · [All 26 comparisons](README.md) · [Measured results](docs/RESULTS.md) · [Sources](docs/SOURCES.md)

**The refinement phase** asks which techniques survive a harder scene and which ones a game can reuse. The work below is proposed. Keep the existing settings and results available so a change in the reference remains visible.

## First · Can a shadow stay still through a turn?

[Lab 22](src/stable.js) moved the camera sideways. At frame 3 the free grid changed 2,668 ground samples and the snapped grid changed none. A turn changes the shadow footprint. That is the next test before recommending the method for a moving camera in 3D Lab.

- [ ] Save a short camera path with a stationary hold, the existing pan, a turn across a cascade split and a return to the first pose. Include the frame in the exported settings.
- [ ] Replay with free and snapped grids at the same map size. Compare shadow coverage at world positions visible in both frames. Exclude newly revealed ground and report how much was excluded.
- [ ] Measure edge error against [Lab 18](src/cascades.js) at matching poses, alongside shimmer, atlas bytes and median and 95th-percentile frame time. Keep the worst frame and its neighbour.
- [ ] Turn the camera motion off. Any change in the static shadow mask needs a reproducer. Reload the exported turn offline and check the same frame again.

Publish a side-by-side crop of the worst split crossing. Recommend snapping only for the paths where the stability gain survives an edge-quality check. A stationary but visibly displaced shadow is a failed comparison.

## Next · Where does screen-space lighting fail?

| Existing experiment | Change one input | Decision to make |
| --- | --- | --- |
| 23 · Rover contact shadows | Lift the rover and move a blocker off screen. Sweep depth thickness at fixed ray length. | Plot false hits and missed blockers separately against the geometry reference. Check that zero length still gives the unshadowed image. |
| 24 · Diffuse bounce | Crop one bright panel. Compare a zero contribution on a miss with a local probe fallback using the same rays. | Record lost light, edge leaks and added lookups. Reject a fallback that adds light behind a solid wall. |
| 19 · Shadow history | Cut directly between two camera poses, then repeat with history cleared. | Count frames until the old shadow disappears. Check that a reset reproduces a fresh first frame. |

Keep independent geometry tests in the scoring path. Feeding ground truth back into the effect would conceal the missing information.

## Then · Will the split-road car hold a line?

[Lab 26](src/control.js) measures a yaw moment while travelling straight. Add an optional turning model to this experiment. Keep the original straight run as a control.

1. Feed the four forces into a bounded yaw and lateral-motion step. Publish the assumed inertia, units, sign convention and step size.
2. Swap the high-grip side. Compare mirrored heading and lateral displacement, stopping distance and peak moment. Equal grip with centred steering should produce no turn.
3. Halve the time step and report drift. Label an unfinished run with remaining speed at the cutoff. Keep the game model's limits with the result.

## Reuse in an existing game

For each successful change, add a minimal input and expected output beside the relevant [tests](tests/), then document the smallest callable function, units and failure case in the [porting notes](README.md#take-a-technique-into-a-game). Include the source revision and licence when sharing it. A consumer such as Outruin 3D should be able to try the calculation locally without importing this site's UI.

Run the original comparisons and the new boundary cases with Bun. Check the exported settings from both the local HTML and the project path. Record browser, device, viewport, warm-up and sample count with timings. Keep results from a destination game separate from timings in this workshop.
