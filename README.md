# GameTricks

**QSOL-IMC · Experimental game development**

[Run the labs](https://qsolkcb.github.io/GameTricks/) · [Video notes and references](docs/SOURCES.md) · [First measurements](docs/RESULTS.md) · [Apache 2.0](LICENSE)

Can you spot the moment a mountain loses three quarters of its triangles? Does a bit trick still beat the browser's square root? Change one variable, compare the result, and keep the measurements for the game that might use it.

## Six experiments

| Lab | Try this | What to check before a port |
| --- | --- | --- |
| [01 · Level of detail](https://qsolkcb.github.io/GameTricks/#alpine?wire=true&compare=true&cut=50) | Drag the split across a ridge. Lower the detail radius, then remove the haze. | Count the submitted triangles and inspect popping at transitions. |
| [02 · Parallax occlusion](https://qsolkcb.github.io/GameTricks/#relief?compare=true) | Tilt the panels and reduce the number of layers. | Compare height reads with the seams and features the ray misses. |
| [03 · Procedural textures](https://qsolkcb.github.io/GameTricks/#texture) | Keep the seed fixed. Double the resolution and save the repeating tile as a PNG. | Record recipe bytes, raw memory, generation time and encoded size separately. |
| [04 · Suspension rig](https://qsolkcb.github.io/GameTricks/#rig?compare=true) | Overlay an undamped trace, then tune a 320 kg corner over a bump. | Check body rise, peak load and settling at a fixed physics step. |
| [05 · Reflection probes](https://qsolkcb.github.io/GameTricks/#probe?compare=true) | Turn the camera with half the reflection frozen. | Look for highlights that stick to the surface and missing local objects. |
| [06 · Fast inverse square root](https://qsolkcb.github.io/GameTricks/#maths) | Switch constants, change the Newton step count and run a local benchmark. | Compare peak and RMS errors with native maths on the target platform. |

Each lab includes **How it works**, a reference mode, the limits of the experiment and a starting point for porting it. **Export result** saves a local JSON record with settings, measurements and a replay fragment. Paste the fragment after the site URL or the local HTML filename to restore the settings. Timing and animation phase can change on replay.

## Run offline

Open [index.html](index.html) directly from a checkout. Keep the neighbouring files in place. The runtime uses HTML, CSS, classic JavaScript and Canvas 2D. All six scenes and their thumbnails are generated locally. Source links open only on request. There are no runtime packages, account requirements, analytics or external assets.

The existing Pages site can serve the repository root. To check the same paths locally, run the following command in the repository and open [localhost](http://127.0.0.1:8000/).

```sh
uv run --no-project python -m http.server 8000 --bind 127.0.0.1
```

## Take a technique into a game

- [Numerical kernels](src/kernels.js) expose the mesh policy, height-field intersection, quarter-car integrator, reflection vector and float32 estimates through `globalThis.GameTricks`. The [seeded tile generator](src/stone.js) needs only those kernels.
- [gt_rsqrt.h](include/gt_rsqrt.h) provides a C99 implementation for the two inverse square root constants. It uses `memcpy` for representation transfer. On supported IEEE 754 platforms, try `gt_rsqrt(length_squared, GT_RSQRT_CLASSIC, 1)`. Check for zero length before normalising a vector. Use normal floating-point semantics and disable contraction when comparing bits.
- [The first measurements](docs/RESULTS.md) include browser timings, test commands and an example where the classic approximation cost more than the native expression.

## Check a change

From the repository root, run `bun test` with Bun 1.3.6 and a C99 compiler named `cc`. The suite compiles its C test into a temporary directory. No package install is needed. The optional [browser checks](tests/browser.py) exercise the offline page and the same files under a subdirectory.

## Add a lab

1. Name the game decision. Choose a reference and a result that could make you reject the trick.
2. Isolate the computation. Register a scene in `GameTricks.scenes` and load its script before [app.js](src/app.js). Return a paint function, two labelled readings and serialisable measurements.
3. Add the controls, default inputs, comparison labels and limitations to [labs.js](src/labs.js). Record the inspiration and distinguish an observed effect from a proposed implementation.
4. Test a known case, a boundary and a failure mode. Check the exported settings and replay the scene. Before adopting it, measure on the destination engine with representative content.

Possible follow-ups from the first five videos include a frozen visibility set for inspecting culling, screen-edge reflection failure with a probe fallback, and a friction-circle test for braking during a turn.

Original code and generated examples are distributed under [Apache 2.0](LICENSE). Referenced videos, papers and guides remain with their respective owners.
