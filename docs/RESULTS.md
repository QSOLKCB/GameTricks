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

The optional URL argument accepts a served subdirectory, for example `http://127.0.0.1:8000/GameTricks/` when serving the checkout’s parent. Checks cover 1440 px and 375 px viewports, all 26 scenes, comparison and reset, the notes, reduced motion, malformed fragment handling, the numerical benchmark, JSON downloads, settings replay and tile PNG dimensions. The viewport checks use a desktop engine at two widths. Real phone GPU and touch performance remain unmeasured.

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

The browser suite checks comparison images, exercises the temporal transport controls, and reloads each of Labs 07–26 from its exported URL fragment to compare the resulting JSON. Bun covers geometry, ray boundaries, atlas wrapping, temporal sampling and projection separately. The shutter, room and camera tests each include 1,000 deterministic cases.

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

## Shadows and braking

Measured on 26 December 2026 in headless Chromium 151.0.7922.34 using the defaults unless indicated. The rendering experiments use software buffers. Their reference passes, history reconstruction and scoring all add work. These results measure the images and the simulated motion, with no GPU performance claim.

### 17 · When do light shafts disappear?

At 0.06 m⁻¹ extinction, the hall transmitted a mean 44.26% of the light from its surfaces. At 40 steps per pixel, the additional single-scattering contribution averaged 0.1023 before tinting. Four steps cut the number of window tests from 8,400,000 to 840,000 and gave a similar mean of 0.1030. Switch off jitter to see the sampling bands that an average conceals. Closing the windows removed the shafts. Setting extinction to zero removed both the shafts and attenuation. Each of those settings matched its own uniform-fog reference pixel for pixel.

### 18 · What can a fixed depth-map budget buy?

The default 75% logarithmic weighting places the three depth ranges between 5, 17.56, 39.38 and 85 metres. Error is the mean absolute difference between the shadow value and exact binary box visibility on the ground before the towers are composited. The near region covers 90,000 pixels of the 132,600-pixel floor.

| Maps | Raw depth | Near error below 15 m | Entire floor error |
| --- | ---: | ---: | ---: |
| 1 × 128² | 64 KiB | 10.60% | 8.14% |
| 4 × 64² | 64 KiB | 2.67% | 2.45% |
| 3 × 128² | 192 KiB | 1.61% | 1.47% |
| 3 × 128² with four-tap filtering | 192 KiB | 2.34% | 2.09% |

The first two rows hold storage constant. The interactive divider instead holds resolution per map constant. Filtering smooths jagged edges while increasing error against this hard-shadow target.

### 19 · When does history make a shadow worse?

Frame 4 uses a 10 px disc radius, 126 px travel amplitude and a 480 × 280 receiver. We compare the estimated shadow mask with a separate estimate using 96 disc directions. The score includes the whole deck before drawing the aircraft.

| Visibility estimate | Mean absolute mask error |
| --- | ---: |
| Fresh sample | 2.13% |
| Eight frames, stationary lookups and no rejection | 3.36% |
| Eight frames, stationary lookups with centre-ray rejection | 2.03% |
| Eight frames following the shadow with rejection | 0.72% |

Stationary rejection discarded 38,970 samples. Following the shadow instead moved 76,440 history lookups outside the view and reused 864,360. The centre ray then agreed for all in-bounds samples because the silhouette translates rigidly in whole pixels. Setting the radius to zero reproduced the current hard shadow exactly. The 80-frame loop can reconstruct its history even when scrubbing across frame zero.

### 20 · How much grip can a lightly loaded tyre deliver?

At frame 15 (0.75 s), the four normal loads were 6.26, 2.85, 3.43 and 1.06 kN in front-left, front-right, rear-left and rear-right order. With equal demands and a friction coefficient of 0.95, the four tyres delivered 9.31 kN of the requested 11.20 kN. The fixed-load comparison delivered the full request.

At frame 18 (0.90 s), the front-left tyre carried 2.70 kN with the bump and 5.61 kN on a flat road. Total force delivered rose from 8.72 to 9.34 kN when the bump was removed. The prescribed load transfer preserves total flat-road support. The suspension disturbance adds vertical acceleration independently. No force is redistributed to another wheel when a tyre saturates.

### 21 · Does pressure modulation help this tyre model?

The test starts at 100 km/h with peak friction 0.9. The wheel radius is 0.32 m, rotational inertia is 1.2 kg·m² and maximum brake torque is 2,200 N·m. Both runs ramp pressure up at four full scales per second. The controller checks slip every 10 ms and releases pressure at nine full scales per second. The integrator uses 1 ms steps.

| Test | Distance | Stop time | Time at ≥99% slip |
| --- | ---: | ---: | ---: |
| Full pedal, unassisted | 68.22 m | 4.913 s | 4.680 s |
| Full pedal, ABS at 15% slip target | 56.78 m | 4.036 s | 0.235 s |
| Quarter pedal, either mode | 75.55 m | 5.397 s | 0.009 s |

The controller released pressure 29 times in the full-pedal run. Halving the integration step gave 56.72 m with the same 10 ms control interval. A zero pedal produced 555.56 m of coasting by the 20 s cutoff. The UI labels unfinished runs by elapsed time. These figures belong to a synthetic fixed-load game model with known vehicle speed and no aerodynamic drag. They cannot predict real stopping distances.

## Screen lighting and wheel control

Recorded 26 December 2026 with the default settings unless noted. Chromium 151.0.7922.34 renders these labs in software. The counts below include diagnostic work and describe the sampled images. They give no GPU timing estimate. The vehicle tests share Lab 21’s synthetic tyre curve, a 1 ms integration step and a 10 ms controller interval.

### 22 · Do the shadows move with the camera?

At frame 3 the eye moved from 0.166 m to 0.247 m along the lateral axis. Both modes used three 128 × 128 maps. Of the 131,940 ground samples visible in both frames, 2,668 changed on the free grid and **zero changed on the snapped grid**. The comparison samples the previous map at each current world position before the pillars are drawn. An amber mark in Highlight changes shows where a difference occurred.

Shimmer is the mean absolute change in shadow coverage. With nearest sampling the free grid scored 2.022%. Filtering four taps reduced that mean to 1.787% while spreading changes larger than 1/255 over 12,780 samples. With no travel the two images matched exactly. A stable grid can still have jagged edges. See Lab 18 for spatial error.

#### R001 · Through a turn

On 29 December 2026 the original pan reproduced all 64 frames’ exported numerical results for both grids. A separate 32° turn with fixed extents and three 128² maps gave the following unweighted means over 64 frames, including the hold and return. Ground truth comes from Lab 18’s box intersections at each pose.

| Grid | Shimmer | Changed per frame | Floor MAE | Edge F1 within one pixel |
| --- | ---: | ---: | ---: | ---: |
| Free | 1.99306% | 2,561.84 | 2.0933% | 94.63% |
| Snapped | 0.00347% | 4.41 | 2.1088% | 94.49% |

All 282 snapped changes occurred on cascade crossings. At frame 42, 41 of 813 crossing samples flipped on the snapped grid and 37 on the free grid. Free also changed 3,600 samples within slices. See the [paired crops, alternate fits, timings and limitations](R001.md) and [raw frames](r001-frames.csv).

### 23 · Where does the contact ray miss the rover?

For each of 127,312 pixels facing the light, a finite segment test checks the scene’s boxes and balls independently of the 480 × 280 depth image. A missed blocker leaves a surface too bright. A false hit darkens it. The following runs used a 1.15 m ray.

| Steps | Thickness | Screen hits | Missed blockers | False hits | Mismatch |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 24 | 0.65 m | 5,515 | 1,148 | 178 | 1.04% |
| 24 | 0.05 m | 2,402 | 4,096 | 13 | 3.23% |
| 4 | 0.65 m | 4,611 | 1,963 | 89 | 1.61% |

Thinning the slab removed most false hits and lost many real contacts. Trace errors shows both costs. At zero length both tests found zero blockers and the shaded image matched the unshadowed reference.

### 24 · How much light survives a cropped view?

The 384 × 224 light well uses a cosine-weighted hemisphere, up to 16 depth steps per ray and a gain of 2.5. The gather reads the direct image once per accepted hit. Misses contribute zero. Mean bounce includes all RGB channels over the whole frame, after filtering and gain, before tone mapping.

| Rays per receiver | Inset per side | Rays cast | Accepted hits | Mean bounce |
| ---: | ---: | ---: | ---: | ---: |
| 16 | 0% | 528,576 | 135,168 | 0.0580 |
| 4 | 0% | 132,144 | 34,119 | 0.0589 |
| 16 | 40% | 206,384 | 34,736 | 0.0122 |

Four rays preserved a similar mean. Disable the filter to inspect the noise. Increasing the inset removes both emitters and receivers from the available image. The fall in the mean includes both effects. Zero gain and zero reach each reproduced direct lighting pixel for pixel.

### 25 · When does reducing torque help?

Both launches start at 18 km/h with 80% throttle. Friction falls from 1.05 to 0.30 at 1 s and recovers at 3 s. The timed strip gives both runs equal exposure even when their speeds differ. Driving slip is the road-to-rim speed difference divided by the faster rim speed.

| Run | Time above 30% slip | Peak slip | Road speed at 4 s |
| --- | ---: | ---: | ---: |
| Unassisted | 2.979 s | 96.0% | 85.05 km/h |
| 15% target | 0.072 s | 37.5% | 89.60 km/h |

The controller cut torque 11 times. With friction held at 1.05 the two histories were identical. Zero throttle preserved 18 km/h. Halving the integration step gave 90.42 km/h for the controlled launch. Small changes in the timing of a threshold crossing can change the next torque command.

### 26 · Can a shorter stop pull harder to one side?

The 1,280 kg straight-line rig starts at 100 km/h under full pedal. Left friction is 0.28, right friction is 0.92 and load transfer is enabled. A positive yaw moment means the brakes pull towards the right. The peak is the largest absolute value across all integration steps. The graph samples every 10 ms and can miss a brief peak.

| Controller | Stopping distance | Stop time | Peak yaw moment |
| --- | ---: | ---: | ---: |
| Pedal only | 102.36 m | 7.371 s | 3.34 kN·m |
| Independent ABS | 83.17 m | 6.007 s | 4.17 kN·m |
| Paired valves by axle | 172.30 m | 12.544 s | 3.01 kN·m |

Independent valves let the high-grip side brake harder. Pairing releases both valves on an axle when either tyre exceeds its slip limit, sacrificing stopping force. Swapping sides reversed the moment and preserved the stopping distance. With equal friction of 0.90 and transfer disabled, the independent run reproduced Lab 21’s 56.78 m stop with zero yaw moment. Halving the integration step on the default split gave 83.89 m.

At 130 km/h with friction 0.20 on both sides, the controlled car still had 2.77 m/s of speed at 20 s. Its 381.08 m reading is distance travelled by the cutoff. The rig does not integrate yaw, steering or lateral slip. The figures illustrate a game model and cannot predict a real vehicle’s path or stopping distance.

## R002 · Missing screen information

Recorded 29 December 2026. The [engineering report](R002.md) includes the [paired captures](r002-lighting.png), [timing samples and settings](r002-measurements.json) and interpretation. The three original default views retained their measurements and canvas fingerprints in the same software Chromium build.

| Lab | Perturbation | Observation |
| --- | --- | --- |
| 19 | Cut by 144 px at frame 40 with eight samples | 4,610 pixels differed from a clean restart. The difference reached zero at frame 47. Reset matched the fresh render immediately. |
| 23 | Lift 0.25 m, extra blocker outside the left edge, 24 steps over 1.15 m | At 0.65 m thickness the trace missed 1,986 blocked rays and produced 638 false hits. Adding the off-screen box raised the miss count by 589. |
| 24 | Hide orange radiance, install the partition and use 16 rays per receiver | The unrestricted probe filled 47,997 rays behind the wall. The local version filled zero there, yet still added 810 incorrect contributions elsewhere. |

Each result concerns this controlled scene. Screen-space hit rates alone cannot certify lighting quality.

## R003 · Split-road turning

Recorded 29 December 2026. The straight rig above remains the default. On the same 100 km/h, 0.28 left and 0.92 right inputs, enabling **Turning** lets local wheel speed and lateral slip change the braking forces. The two modes therefore need separate baselines.

| 1 ms run | Travel | Final right offset | Final heading | Peak absolute net moment |
| --- | ---: | ---: | ---: | ---: |
| Independent ABS | 100.81 m | +4.24 m | +43.83° | 6.77 kN·m |
| Swap grip | 100.81 m | −4.24 m | −43.83° | 6.77 kN·m |
| Paired ABS | 172.69 m | +7.63 m | +5.91° | 2.01 kN·m |
| Both sides 0.90 | 57.84 m | 0 m | 0° | 0 kN·m |

The independent car rotated as far as 184.37° before coming back. Halving the step changed its final heading by −0.375°. The largest absolute heading change across 1,000 seeded inputs was 27.98°. With 0.20 grip on both sides at 130 km/h, the turning model still had 2.83 m/s remaining after travelling 380.65 m at 20 s.

See the [report](R003.md), [path view](r003-braking.png) and [raw measurements](r003-measurements.json) for the pressure divergence, sample settings and software timings. These are game model results only.

## R004 · Integration and qualification

Recorded 29 December 2026 against [merged PR #9](https://github.com/QSOLKCB/GameTricks/commit/3d186d0dcf8ebae9c889c3f89c83e8c8125fcb9d). The four [portable examples](../tests/ports/) ran outside the site. All 26 labs passed the browser checks. At each tested width, 95 downloaded settings records agreed between offline HTML and the local Pages project path.

| Lab | Qualification decision |
| --- | --- |
| 19 | Keep the reset. A 12 px jump with strip identity rejection left 4,837 affected pixels on the cut and raised continuous-flight mask error. |
| 22 | Sharing receivers preserved both grids across the complete 32² and 256² turns. On fixed 128² footprints, a 15 cm blend reduced peak split change from 39 to 35.95 with lower shimmer and equal edge F1. Test more poses before adopting it. |
| 23 | The off-screen blocker comparison and the original thickness sweep survived extraction into the lighting module. |
| 24 | The larger 4,608-byte local probe still overlit the partitioned room. Keep zero fill there. |
| 26 | Reject half-weight filtering. Worst heading drift rose to 151.32° and one stop became a cutoff. Both original sweeps reproduced their R003 results. |

The [R004 report](R004.md) records the [software frame comparisons](r004-frames.csv), [trial outputs](r004-trials.json) and extra live memory. Timing variation prevents a speedup claim. Consumer and physical hardware qualification remain open.

## Qualification after R004

Recorded 29 December 2026. The [follow-up report](QUALIFICATION.md) gives the exact inputs, paired frame times, hardware check and limits.

- **Lab 22** · Eight of nine [turns](qualification-splits.json) passed. On the 256² quarter turn, blending over 15 cm lowered peak split change from 37 to 35.33, yet raised mean shimmer from 0.004691% to 0.004811%. Keep hard splits as the default.
- **Lab 26** · Freezing the filtered 1 ms commands in case 677 reduced the 0.5 ms heading difference from 151.32° to 0.0135°. Across [1,000 inputs](qualification-valves.json), interpolating raw crossings reduced the worst 1 versus 0.5 ms drift from 27.98° to 1.86°. The 1 ms p95 stop grew from 208.74 to 210.82 m. Keep the original controller.
- **Outruin3D** · With the destination's axle cap, exported loads and tyre grip agreed with 1,728 requests on Cinder Pass. The [physical GPU run](qualification-consumer.json) covered a single scene. No performance improvement is established.

## Qualification after PR #11

29 December 2026 · [Engineering report and reproduction](QUALIFICATION-2.md) · [Frame times](comparison-frames.csv)

- **Lab 22** · All 30 [projected blends](projected-splits.json) reduced peak change while preserving edge F1. Quarter, half and whole texel widths passed the full spatial and temporal test on 5, 2 and 1 of 10 paths respectively. Each required more reads. Keep hard splits.
- **Lab 26** · With sampled 1 ms schedules frozen, [analytic brake impulses](pressure-impulses.json) increased worst heading drift from 1.623° to 1.653° and from 0.722° to 0.750° across successive halvings. All 910 stops were retained. Live analytic feedback altered 79 sampled decision sequences at 1 ms. Keep midpoint pressure.
- **Outruin3D** · On an RTX 5060 Ti, [two shoulder entries and three drift courses](road-grip.json) matched the game's outcomes. Maximum grip discrepancy across 24,309 requests was 3.33 × 10⁻¹⁶. Maximum axle load discrepancy was 5.33 × 10⁻¹⁵ kN. The port covers isotropic grip only.

## Qualification after PR #12

29 December 2026 · [Report and reproduction](QUALIFICATION-3.md) · [Control timings](median-frames.csv) · [Trial timings](trial-frames.csv)

- **Lab 22** · [Median quarter-texel widths](median-splits.json) passed seven of ten paths. All reduced peak change relative to hard splits and used fewer reads than moving widths. The 32² 45° turn still raised floor error and the 64² and 256² quarter turns raised shimmer. Keep hard splits.
- **Lab 26** · [Midpoint loads](pitch-sweep.json) reduced worst heading drift from 2.427° to 0.269° and 1.422° to 0.067° across the two halvings on 1,000 frozen ABS logs. Live ABS kept all 896 stop identities, but 333 command sequences changed at 1 ms. Keep lagged transfer.
- **Outruin3D** · [Flag Run](flag-run.json) matched all 15 finish records including both missed gates at 60% lateral grip. On the tested build all 87,802 grip scales, capacities and utilisation values matched exactly. All twelve non-unit runs detected the fault that altered load transfer too. The fixed tapes had no obstacle hits.

## R005 · The final qualification

29 December 2026 · [Engineering report, controls and reproduction](R005.md)

- **Lab 22** · [First band only, last only and both](split-boundaries.json) passed 7, 2 and 7 of ten paths respectively. Even a split with zero crossing change could contribute within-slice shimmer.
- **Lab 26** · [Eighteen live schedules](valve-decisions.json) reproduced all 406,451 recorded states. One 10 ms change in case 264 shifted heading by over 100° under fixed subsequent commands. Live step halving changed it by 5.48°. Keep sampled valves and lagged loads.
- **Outruin3D** · [Independent drivers](flag-feedback.json) matched across 263,389 feedback and 263,723 fixed-input demands. All finished. The standard feedback drives hit three obstacles and missed no flags. A separate forced wide entry reproduced a two-second penalty.

## R006 · The Gauntlet

29 December 2026 · [Coverage, defects, timing distributions and reproduction](R006.md)

All 26 labs reproduced their default, minimum, maximum and 40 seeded exports each. The candidate corrects sample selection at 8.20 s on a 20 s trace, the one-second grip transition at 73 substeps per command and replay links that could silently change settings. The archived domain controls and R005 summaries reproduced unchanged.
