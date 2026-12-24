# First measurements

Recorded 24 December 2026 on a Linux x86-64 test host. These observations describe these inputs and implementations. Rendering is performed by a 2D canvas, with software sampling for the two material demonstrations. No production game or GPU frame budget was measured.

## What changed at the defaults

| Lab | Observed result | Scope |
| --- | --- | --- |
| Terrain | 19,456 triangles with a 540 m detail radius, down from 40,960 at full detail | 52.5% fewer ridge triangles. The rest of the scene and compositing still cost work. |
| Parallax | 13.59 depth reads per pixel | 960 × 560 software samples at 52°, depth 17% and 32 layers. Colour reads excluded. |
| Stone | 48 UTF-8 bytes of recipe, 1,048,576 bytes in a 512 × 512 RGBA buffer | Recipe v1 with seed 94, six bands and warp 48. Excludes code, other buffers and encoding. |
| Suspension | 9.3 cm peak rise and 4.77 kN peak support force | 8 cm bump over 0.4 s, 32 kN/m spring and 0.32 damping ratio. |
| Probe | 102,466 sphere pixels at one panorama lookup each | 900 × 525 raster. Excludes background, blur, generation and display scaling. |

## Fast maths

We evaluated 4,097 evenly spaced float32 inputs from 1 through 4 inclusive against binary64 reference expressions. The table gives the largest observed absolute relative error as a percentage. It is a sample, with no claim of a global bound.

| Estimate | Seed only | One Newton step | Two Newton steps |
| --- | ---: | ---: | ---: |
| Inverse sqrt · 0x5f3759df | 3.43756% | 0.175225% | 0.00046473% |
| Inverse sqrt · 0x5f375a86 | 3.43596% | 0.175122% | 0.00046473% |
| Square root | 6.06386% | 0.173343% | 0.00015137% |
| Reciprocal | 6.25000% | 0.390625% | 0.00152895% |

On this grid, Lomont’s constant slightly reduced the one-step peak while increasing the one-step RMS error from about 0.11443% to 0.11449%. Pick the metric that matters to the game.

Bun 1.3.6 and GCC 14.2.0 agreed bit for bit on 24,582 finite float32 results across both inverse square root seeds and all three step counts. The C test compiled with `-std=c99 -O2 -ffp-contract=off`. The multiplication order and rounding points matter. Neither implementation claims exact reproduction of different historical compiler settings.

### Local timing

In one headless Chromium 151.0.7922.34 run from disk, median times per 262,144 calls were **1.60 ms** for `Math.fround(1 / Math.sqrt(x))` and **3.00 ms** for the guarded classic approximation with one refinement. A separate run under a local HTTP subdirectory measured **1.60 ms** and **3.20 ms** respectively. Each run used one warm-up per path, then eight alternating rounds with retained checksums.

The native expression won these two comparisons. They include JavaScript call overhead, validation, buffer reinterpretation and rounding. JIT decisions, timer precision, load and hardware can all change the comparison. Neither C performance nor shader performance follows from these measurements. Run the benchmark locally and export its raw rounds before deciding.

## Reproduce

From the repository root on a system with a C99 compiler available as `cc`, run the following.

```sh
bun test
```

Optional browser checks use Python Playwright 1.62.0. The setup below downloads the test dependency and browser once. Set `CHROMIUM` to a compatible executable to use an existing browser instead of the install command.

```sh
uv run --no-project --with playwright==1.62.0 python -m playwright install chromium --only-shell
uv run --no-project --with playwright==1.62.0 python tests/browser.py
```

The optional URL argument accepts a served subdirectory, for example `http://127.0.0.1:8000/GameTricks/` when serving the checkout’s parent. Checks cover 1440 px and 375 px viewports, all six scenes, comparison and reset, the notes, reduced motion, malformed fragment handling, the numerical benchmark, JSON downloads, settings replay and tile PNG dimensions. The viewport checks use a desktop engine at two widths. Real phone GPU and touch performance remain unmeasured.
