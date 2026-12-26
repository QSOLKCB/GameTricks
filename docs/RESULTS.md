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

The optional URL argument accepts a served subdirectory, for example `http://127.0.0.1:8000/GameTricks/` when serving the checkout’s parent. Checks cover 1440 px and 375 px viewports, all sixteen scenes, comparison and reset, the notes, reduced motion, malformed fragment handling, the numerical benchmark, JSON downloads, settings replay and tile PNG dimensions. The viewport checks use a desktop engine at two widths. Real phone GPU and touch performance remain unmeasured.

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

The browser suite checks comparison images, exercises the temporal transport controls, and reloads each of Labs 07–16 from its exported URL fragment to compare the resulting JSON. Bun covers geometry, ray boundaries, atlas wrapping, temporal sampling and projection separately. The shutter, room and camera tests each include 1,000 deterministic cases.

## Lighting and tyre grip

Recorded on 24 December 2026 in Chromium 151.0.7922.34. Labs 12–15 evaluate 600 × 350 pixels in software and scale the result to the shared canvas. Use the defaults unless a setting is specified. Reference computations and diagnostics also run on the CPU. Counts describe these scenes and give no frame-rate prediction.

### 12 · How much can the depth buffer recover?

| Look down | Trace steps | Floor pixels | Screen hits | Probe only |
| ---: | ---: | ---: | ---: | ---: |
| 0 px | 96 | 75,552 | 69,009 | 6,543 |
| 60 px | 96 | 111,552 | 82,538 | 29,014 |
| 120 px | 96 | 147,552 | 60,932 | 86,620 |
| 60 px | 24 | 111,552 | 19,179 | 92,373 |
| 60 px | 0 | 111,552 | 0 | 111,552 |

At the default 60 px shift, **26.0%** of floor pixels relied entirely on the probe. The 3,432 edge blends are included in screen hits. Reducing the step budget created misses even with the camera fixed. At zero steps the moving orb still appears above the floor but has no reflection. Disabling the fallback matched the screen-only reference pixel for pixel.

### 13 · When does a larger lightmap help?

| Map per surface | Two maps | Stored lamp | Live lamp | Mean RGB error |
| --- | ---: | ---: | ---: | ---: |
| 8 × 8 | 1.5 KiB | 3.5 m | 3.5 m | 3.551 |
| 32 × 32 | 24 KiB | 3.5 m | 3.5 m | 0.207 |
| 128 × 128 | 384 KiB | 3.5 m | 3.5 m | 0.012 |
| 32 × 32 | 24 KiB | 3.5 m | −2 m | 25.959 |
| 32 × 32 | 24 KiB | −2 m | −2 m | 0.175 |

Each map stores three float32 channels per texel. Mean absolute error uses the 8-bit RGB receiver colours after applying the material and display curve, before drawing the lamps. After moving the lamp to −2 m, **Rebake here** removed most of the error without increasing memory. Both positions are saved in the replay settings.

### 14 · What does filtering do to contact detail?

With 24 samples and edge-aware filtering, the courtyard lost a mean **5.84%** of its ambient light. At 44,722 pixels the loss exceeded 10%. With four samples, the peak loss fell from 92.73% to 68.32% when filtering was enabled, while mean loss changed from 6.13% to 6.12%. Inspect the stair edges as well as the average. A zero radius produced no occlusion. Zero strength reproduced the unoccluded image exactly.

### 15 · Where do soft edges appear?

With a 1.3 m emitter radius and 24 light samples, the number of partially lit floor pixels rose from 12,241 at zero clearance to 20,641 at 0.63 m and 47,093 at 1.5 m. The total includes all visible floor shadows, including overlaps. At the default clearance, 10,382 of 191,175 floor pixels were fully shadowed. Setting the radius to zero reduced the segment count from 5,040,000 to 210,000, left no partially lit pixels and matched the point-source image exactly. The lab samples visibility only.

### 16 · Can two legal force components exceed one tyre’s grip?

The default contact load is 4 kN and the coefficient is 0.9. A request for 4 kN of braking and 3 kN to the right has magnitude 5 kN. Independent clamps give (−3.6, 3) kN, or **4.686 kN** combined. The shared 3.6 kN limit scales both requests by 0.72, giving (−2.88, 2.16) kN. With no load, the tyre delivers no force. The Bun suite checks magnitude and direction on 1,000 seeded inputs. This idealised limiter does not predict real vehicle behaviour.
