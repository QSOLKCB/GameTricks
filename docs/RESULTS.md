# First measurements

Recorded 24 December 2026 on a Linux x86-64 test host. These observations describe these inputs and implementations. The first six experiments use a 2D canvas, with software sampling for the two material demonstrations. No production game or GPU frame budget was measured.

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

The optional URL argument accepts a served subdirectory, for example `http://127.0.0.1:8000/GameTricks/` when serving the checkout’s parent. Checks cover 1440 px and 375 px viewports, all eleven scenes, comparison and reset, the notes, reduced motion, malformed fragment handling, the numerical benchmark, JSON downloads, settings replay and tile PNG dimensions. The viewport checks use a desktop engine at two widths. Real phone GPU and touch performance remain unmeasured.

## Visibility and cameras

Measured on 24 December 2026 in headless Chromium 151.0.7922.34. The tests compare 1200 × 700 canvas pixels before the HTML controls are drawn. The temporal score uses the smaller internal image. These measurements do not establish a GPU speedup.

### 07 · Which objects can the renderer skip?

Of 136 cargo boxes, 25 fell outside the horizontal view and 54 were fully behind the doors. Drawing the remaining **57** produced the same pixels as drawing all 111 in-view boxes with opaque shutters. At a camera offset of 2 m, reusing the centre view’s shutter decision instead changed 72,086 pixels relative to the full draw. This is an intentional failure case. A game needs to invalidate stale visibility information as the eye or occluders move.

### 08 · How much of the back wall is visible?

The six openings exposed 36.41% rear wall area at the default eye point and depth, before adding the window frames. At zero depth the shader and the flat mode matched exactly. The default WebGL 2 and software images differed at 3 of 840,000 pixels. The test allows fewer than 0.1% different pixels for floating-point differences at texture boundaries. This threshold applies only to this comparison. The software path also runs when WebGL is disabled.

### 09 · What do cached trees cost?

At an 18 m radius, 15 of the 377 candidate trees used live meshes and 362 used cards. The count changed from 32,422 triangles to **2,014 triangle equivalents**, a 93.79% reduction. The eight cached views add 896 KiB of raw RGBA data and require 688 source triangles to bake when the cache is cold. The default scene shares one tree across every instance. A real forest may need many more atlases, more lighting variants and a way to hide changes between views. At 100 m, the scene matched the all-mesh reference pixel for pixel.

### 10 · What does a bad history sample look like?

Frame 15 uses eight pixels of horizontal travel per frame, a 480 × 280 output and 33,600 input colour samples per frame. We compute mean absolute error over the three 8-bit colour channels. Smaller values are better.

| Reconstruction | Mean absolute error |
| --- | ---: |
| Single input expanded to 2 × 2 blocks | 5.760 |
| Four phases with motion and rejection disabled | 2.188 |
| Reject changed surfaces only | 1.370 |
| Reproject motion and reject changed surfaces | 0.041 |
| Same resolve with zero travel | 0.000 |

The default resolve reused 99,894 samples and fell back to a current-frame block sample at 906 positions. Static recovery is exact here because four phases cover a fixed grid and the scene stays constant. The reference colours feed only the error calculation. An idealised full-resolution surface mask supplies identity and translation. The demonstration omits the cost of estimating motion and rebuilding history after a camera cut.

### 11 · Does shrinking a model change its apparent size?

The default reference camera lost 11,866 of 129,739 projected tool pixels behind the wall at 0.36 m. With the same world lens and a quarter-scale model, all 129,739 pixels were visible. In the independent pass, the 74° weapon lens produced 136,639 visible pixels at both scales. Changing scale alone changed zero output pixels in that pass. A 3D game must still handle collisions and world interaction independently of this visual effect.

### Reproduce the software path

Run the [browser suite](../tests/browser.py) normally for the default path. With Playwright and its test browser installed, disable WebGL explicitly for a second run.

```sh
GT_SOFTWARE=1 uv run --no-project --with playwright==1.62.0 python tests/browser.py
```

The browser suite checks comparison images, exercises the temporal transport controls, and reloads each of the five new experiments from its exported URL fragment to compare the resulting JSON. Bun covers geometry, ray boundaries, atlas wrapping, temporal sampling and projection separately. The shutter, room and camera tests each include 1,000 deterministic cases.
