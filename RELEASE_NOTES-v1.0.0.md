# GameTricks v1.0.0 — THE GAUNTLET

29 December 2026 · [Published release](https://github.com/QSOLKCB/GameTricks/releases/tag/v1.0.0) · [Tagged source](https://github.com/QSOLKCB/GameTricks/tree/v1.0.0) · [Run the labs](https://qsolkcb.github.io/GameTricks/)

GameTricks brings together 26 interactive graphics and simulation experiments. Compare an approximation with its reference, change one input, inspect the readings and download a replay.

## Getting started

Open `index.html` from a complete checkout in a modern desktop browser. Keep `src/`, `style.css`, `mark.svg` and `LICENSE` beside it. The experiments run locally without a build, package install or network connection. Source and repository links leave the offline site only when opened.

Try **Compare** on the first lab, move the divider and change the detail distance. In [Lab 22](index.html#stable?path=turn&matched=true&blend=true&band=near&frame=43&compare=true), scan the camera path and step through a split crossing. In [Lab 26](index.html#splitabs?turning=true&loadCase=c881&frame=100&compare=true), switch the integration step to see how an ABS decision affects the trajectory.

Use the JSON export to save measurements and settings. Append the `replay` fragment to the local or hosted page address. The `GameTricks/1` format, original URLs and defaults remain available. Lab 03 also exports the generated tile as PNG. Live benchmark timings and free-running animation clocks depend on the host.

## Included

- Geometry, visibility, materials, reflection, texture synthesis and C99/JavaScript numerical comparisons.
- Lighting, temporal history, contact shadows, cascade stability and probe fallback with explicit error measurements.
- Suspension, grip, load transfer, ABS, traction control and split-road motion. Exact outlier presets retain the original unrounded inputs.
- Canonical replay links, corrected sampling at control boundaries and input guards for the numerical routines.

## Portable techniques

From a Git checkout with Bun, run `bun tools/port.js vehicle ./vehicle-port` and then `bun ./vehicle-port/example.mjs`. Choose a new output directory. Replace `vehicle` with `shadows`, `history` or `lighting` to export another family. Each dependency-free ES module comes from committed HEAD with an example, source revision and licence. See the [integration notes](README.md#take-a-technique-into-a-game) for units and conventions.

## Limits

- The software renderer covers the window experiment when WebGL 2 is unavailable. Rendering cost and benchmark numbers are machine-specific. Touch emulation does not qualify a physical phone.
- Screen-space methods miss hidden information. None of the tested split blends passed every path. A stable shadow can still be spatially wrong.
- Vehicle models are synthetic. Live ABS can change decisions with the integration step. A cutoff distance is travel to 20 seconds when the car has yet to stop. Heading convergence remains unqualified.
- The pinned consumer trial checks one Outruin3D revision. No destination changes or general speedup are implied.

## Verification and credits

Run `bun test` with a C99 compiler named `cc`. For browser and release checks follow the [Gauntlet report](docs/R006.md) and [browser setup](docs/RESULTS.md#reproduce). The [source notebook](docs/SOURCES.md) credits the original videos, papers and guides. GameTricks code and generated examples are distributed under [Apache 2.0](LICENSE). Referenced works retain their own rights.
