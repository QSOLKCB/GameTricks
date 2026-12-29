# Source notebook

Reviewed on 24 December 2026. The five links came from the original GameTricks brief. The [structured records](../src/sources.js) retain the video ID, channel ID, title, publication timestamp with its source offset, duration, English track type, segment count and a useful entry point. Dates below use the source offset.

YouTube watch-page metadata and the five English caption tracks were retrieved separately. The caption reader was `youtube-transcript-api` 1.2.6. The review used timestamped text and descriptions. Automated captions can misidentify names and technical terms. The notes below are original summaries. The repository contains no copied caption tracks, videos, thumbnails or game assets.

| Video | Channel | Published | Length | English caption segments |
| --- | --- | --- | --- | --- |
| [How Games Fake Realistic Graphics](https://youtu.be/TZJhMkoKGjE) | Mehdi MMO | 2026-12-22 | 11:41 | 323 automatic |
| [Video Games Could Be Tiny. Why Aren’t They?](https://youtu.be/VRZ3H_FWwxI) | Worlds In Motion | 2026-10-17 | 13:18 | 236 standard |
| [How Crimson Desert Fakes Realism (It’s Genius)](https://youtu.be/TUAyiCswYt4) | Next Level Game Art | 2026-04-09 | 09:48 | 255 automatic |
| [A new Free Guide for Game Devs and LLMs about Car Controller Physics.](https://youtu.be/iYLAKpM1B2Y) | PrototypeEverything | 2026-11-12 | 03:16 | 95 automatic |
| [How the f*ck did AI make THIS??](https://youtu.be/kxZjr8Zn9Ek) | Asmongold TV | 2026-12-23 | 14:09 | 198 automatic |

## Mehdi MMO → Labs 01 and 05

At [00:58](https://youtu.be/TZJhMkoKGjE?t=58) the walkthrough separates rendering visibility from world state. At [02:50](https://youtu.be/TZJhMkoKGjE?t=170) a tree can lose geometry as its projected footprint shrinks. The mountain scene substitutes a repeatable ridgeline. Hold haze constant to isolate mesh changes. Inspect the wireframe with the divider parked over a peak.

The [05:59](https://youtu.be/TZJhMkoKGjE?t=359) and [06:52](https://youtu.be/TZJhMkoKGjE?t=412) sections pair the limits of screen-space information with fallback reflections. Lab 05 isolates the latter. A future screen-space experiment could pan a bright object off camera and measure the resulting gap.

## Worlds In Motion → Lab 03

The analysis of .kkrieger covers procedural geometry around [05:30](https://youtu.be/VRZ3H_FWwxI?t=330), texture synthesis around [07:00](https://youtu.be/VRZ3H_FWwxI?t=420) and the costs of pushing this approach across a production game around [10:50](https://youtu.be/VRZ3H_FWwxI?t=650). A short description can expand into a large asset. It also creates a dependency on the generator. Lab 03 measures one such trade with an original mineral tile. [Creator’s bibliography](https://lermand.com/videos/compress)

## Next Level Game Art → Lab 02

The depth-buffer observations around [01:21](https://youtu.be/TUAyiCswYt4?t=81), the silhouette problem at [03:00](https://youtu.be/TUAyiCswYt4?t=180) and the artefacts around [06:45](https://youtu.be/TUAyiCswYt4?t=405) suggest ways to interrogate apparent surface depth. The explanation offered for the commercial game is speculative. Our software experiment implements conventional parallax occlusion mapping with a fixed outline. [LearnOpenGL on the last two depth samples](https://learnopengl.com/Advanced-Lighting/Parallax-Mapping)

## PrototypeEverything → Lab 04

The [00:47 overview](https://youtu.be/iYLAKpM1B2Y?t=47) links the parts of a vehicle controller. The accompanying [spring and damper chapter](https://vehicle-fundamentals.prototypeeverything.com/suspension/spring-damper/) gives the force law. The four-second test uses one vertical degree of freedom, a prescribed road input, a unilateral spring and a non-negative support force. It cannot predict steering or grip.

## Asmongold TV → Lab 05

This is a reaction compilation. Around [09:09](https://youtu.be/kxZjr8Zn9Ek?t=549) a rally scene draws attention to changes in reflections as the view turns. Lab 05 asks whether a highlight stays consistent with the view using an original synthetic panorama and sphere. The video alone cannot verify how the highlighted projects were built, what models were involved, or how they perform during play.

## Additional numerical reference → Lab 06

Chris Lomont, [Fast Inverse Square Root](https://0x5f37642f.com/documents/LomontInvSqrt.pdf), compares the well-known `0x5f3759df` seed with `0x5f375a86`. The lab also explores related bit estimates for ordinary square root and reciprocal. Each method has a separate reference expression. Historical speed figures do not establish performance in a current browser.

## Visibility and cameras

The second set of labs returns to five passages in Mehdi MMO’s [How Games Fake Realistic Graphics](https://youtu.be/TZJhMkoKGjE). Each link goes to the relevant English caption passage. The examples, algorithms and measurements here describe the GameTricks implementations.

| Lab | Passage | Experiment |
| --- | --- | --- |
| 07 | [01:36 · Occlusion](https://youtu.be/TZJhMkoKGjE?t=96) | Hold the door geometry constant and change the eye position. A frozen decision can incorrectly hide a newly exposed object. |
| 08 | [10:11 · Interior mapping](https://youtu.be/TZJhMkoKGjE?t=611) | A ray through a flat opening chooses a virtual wall, floor or ceiling in a small texture atlas. |
| 09 | [03:23 · Distant trees](https://youtu.be/TZJhMkoKGjE?t=203) | Capture several directions of one asymmetric tree and compare the nearest view with a live mesh. |
| 10 | [08:06 · Temporal samples](https://youtu.be/TZJhMkoKGjE?t=486) and [08:57 · Ghosting](https://youtu.be/TZJhMkoKGjE?t=537) | Interleave four sample positions, track the moving object and discard stale samples from a different surface. |
| 11 | [09:31 · Separate weapon rendering](https://youtu.be/TZJhMkoKGjE?t=571) | Test two distinct controls over visible clipping. One changes the model’s depth about the eye. The other composites a second view after drawing the wall. |

## Lighting and tyre grip

| Lab | Starting point | What the lab adds |
| --- | --- | --- |
| 12 | Mehdi MMO on [screen-space rays at 06:41](https://youtu.be/TZJhMkoKGjE?t=401) and [probe fallback at 06:52](https://youtu.be/TZJhMkoKGjE?t=412) | A horizontal reflector lets us trace one depth column per pixel. A static forward view supplies the missing directions. Its lack of a moving orb makes stale data easy to spot. |
| 13 | Mehdi MMO on [baked illumination at 04:07](https://youtu.be/TZJhMkoKGjE?t=247) | Two independent surface grids let us score resolution error and stale lighting separately. |
| 14 | Mehdi MMO on [ambient occlusion at 09:46](https://youtu.be/TZJhMkoKGjE?t=586) | A staircase isolates contact detail. The controls expose the effects of bias, radius, sampling and filtering. |
| 15 | Original companion experiment to Lab 14 | A separate direct light experiment measures how much of a disc each receiver sees. The ambient occlusion passage concerns a different source of shading. |
| 16 | PrototypeEverything introduces [tyre forces at 01:00](https://youtu.be/iYLAKpM1B2Y?t=60). The Vehicle Fundamentals [braking chapter](https://vehicle-fundamentals.prototypeeverything.com/assists/anti-lock/) discusses combined grip. | Compare two independent clamps with a radial clamp on a single contact patch. The input is a force request, with no brake controller or slip solver. |

## Shadows and braking

The following references informed the 26 December 2026 experiments. The scenes, parameter choices and measurements belong to GameTricks.

| Lab | Reading | Scope |
| --- | --- | --- |
| 17 | [Physically Based Rendering, 4th ed., Transmittance](https://pbr-book.org/4ed/Volume_Scattering/Transmittance) | The hall uses exponential attenuation along the camera and sunlight paths. Aperture visibility and a fixed warm tint make the single-scattering contribution easy to isolate. |
| 18 | [Microsoft, Cascaded Shadow Maps](https://learn.microsoft.com/windows/win32/dxtecharts/cascaded-shadow-maps) | The road uses one light map per camera depth range. Restricting the receiver to a plane makes the reference test against each casting box tractable. |
| 19 | [AMD, FidelityFX Denoiser](https://github.com/GPUOpen-Effects/FidelityFX-Denoiser) | The shadow denoising discussion motivates testing noisy visibility history. The lab implements a small independent average with known motion and a centre-ray check. |
| 20 | PrototypeEverything at [00:58](https://youtu.be/iYLAKpM1B2Y?t=58) and [Weight transfer and wheel load](https://vehicle-fundamentals.prototypeeverything.com/suspension/wheel-load/) | The load transfer is prescribed analytically. Lab 04 supplies a single vertical disturbance and Lab 16 limits the resulting tyre forces. |
| 21 | PrototypeEverything at [01:08](https://youtu.be/iYLAKpM1B2Y?t=68) and [Anti-lock brakes](https://vehicle-fundamentals.prototypeeverything.com/assists/anti-lock/) | The lab tests a pressure controller with two slip thresholds against the same pedal ramp. The chosen force curve, controller timings and stopping distances are illustrative. |

## Screen lighting and wheel control

The five experiments below use the existing GameTricks rendering and tyre models. The references give background on each technique. The scenes, controllers and comparison measurements are local to this project.

| Lab | Reading | Scope |
| --- | --- | --- |
| 22 | [Microsoft, moving the light in texel-sized increments](https://learn.microsoft.com/en-us/windows/win32/dxtecharts/common-techniques-to-improve-shadow-depth-maps#moving-the-light-in-texel-sized-increments) | Keep Lab 18’s light orientation and slice extents fixed. Quantise the lateral offset of each shadow map to its own texel spacing. |
| 23 | [Epic Games, contact shadows](https://dev.epicgames.com/documentation/unreal-engine/contact-shadows-in-unreal-engine) | Trace towards a directional light in one visible depth layer. A separate finite ray test scores what the screen trace missed or invented. |
| 24 | [Epic Games, screen space global illumination](https://dev.epicgames.com/documentation/unreal-engine/screen-space-global-illumination?application_version=4.27) | Experiment with emissive surfaces, sampling noise and the loss of off-screen sources. The software gather uses a single direct-colour buffer. |
| 25 | [Vehicle Fundamentals, traction control](https://vehicle-fundamentals.prototypeeverything.com/assists/traction/) | Use driving slip to modulate torque. Both runs use Lab 21’s synthetic slip curve and the same timed change of surface. |
| 26 | [Vehicle Fundamentals, anti-lock brakes](https://vehicle-fundamentals.prototypeeverything.com/assists/anti-lock/) and [wheel load](https://vehicle-fundamentals.prototypeeverything.com/suspension/wheel-load/) | Couple four Lab 21 wheels through longitudinal chassis speed and Lab 20’s load transfer. The split-road comparison reports the moment from opposing sides with the chassis held straight. |

## R001 · Turning the Lab 22 camera

The starting implementation is [GameTricks at 7b041fd](https://github.com/QSOLKCB/GameTricks/tree/7b041fd08f87f69687e62514341bd3cb1b9bb95d). Lab 18 supplies the box scene, directional projection, slice distribution and continuous ray test. Lab 22 keeps its original pan and the texel-increment reference above. The turn, path-wide fit, overlap experiment, scoring code, timings and [mask crops](r001-crossing.png) were produced here. No external images, captures or measurements enter the comparison.

[3D Lab’s lighting study](https://github.com/QSOLKCB/3DLab/blob/main/docs/LIGHTING.md) provides a useful target for the one-pixel edge check. GameTricks specifies its own receiver resolution, mask threshold, neighbourhood and reference in the [engineering report](R001.md). The scores cannot be compared directly across scenes. The destination projects linked in that report were inspected for integration opportunities only.

## R002 · Screen-space lighting

The [merged R001 revision](https://github.com/QSOLKCB/GameTricks/tree/b61a18c5f8a4b769ce8925493019083c09653635) supplies the aircraft, rover, room, box and sphere tests and sampling sequences. The existing entries for Labs 19, 23 and 24 above retain the original AMD and Epic references. Lab 05 supplies the earlier probe comparison.

The two-pose cut, thickness histogram, one-panel source mask, directional probe and independent orange-light score are local experiments. The probe samples an analytic emitter in this room. No external capture, lighting data or third-party implementation was imported. [Reproduction and provenance](R002.md) include the code revision and the [capture script](../tests/capture_lighting.py).

## R003 · Vehicle dynamics

The [merged R002 revision](https://github.com/QSOLKCB/GameTricks/tree/b3b9651a6de6d401b951d13e59f7ead9915294d5) supplies Lab 20's load transfer, Lab 21's synthetic slip curve and controller, Lab 26's four-wheel straight rig and the original car artwork. The references for those labs above still apply.

The [planar model](../src/turn.js), vector slip law, assumed inertia, low-speed thresholds, midpoint step and seeded comparisons were developed in this repository. The [capture](r003-braking.png) shows the local browser experiment. No vehicle data or third-party simulator was imported. The [engineering report](R003.md) explains the assumptions and measured limitations.

## R004 · Integration and qualification

The control is [GameTricks after PR #9](https://github.com/QSOLKCB/GameTricks/tree/3d186d0dcf8ebae9c889c3f89c83e8c8125fcb9d). The four [portable examples](../tests/ports/) use the same local scripts as the workshop. The [exporter](../tools/port.js) records the committed tree and copies its [Apache 2.0 licence](../LICENSE). Preserve both and any applicable notices when sharing changes. The earlier references for R001–R003 remain in this notebook.

The [partial-cut fixture](../tests/qualify_cut.py) measures the aircraft's own binary masks. The [other trials](../tests/qualify_variants.js) reuse the original turn, analytic panel, road inputs and seed 26003. No destination code, artwork, timings or privately supplied assets are included. See [R004](R004.md) for procedure and limitations.

## Qualification after R004

[PR #10's merged tree](https://github.com/QSOLKCB/GameTricks/tree/4a44cfe1bffd133bcb7e4a2bca3c2414efd75eb0) supplies the shadow and vehicle controls. The fixed-margin comparison, timed valve logs and interpolation trials use the same synthetic geometry, model and input sequence. [Case 677](qualification-valves.json) is zero-based in seed 26003.

The [Outruin3D snapshot](https://github.com/QSOLKCB/Outruin3D/tree/bd329b2054cddd4b9aa2b56d0f9b236f86941a75) supplied the race, renderer, grip reference and scene for the [consumer check](QUALIFICATION.md#outruin3d). Its [licence](https://github.com/QSOLKCB/Outruin3D/blob/bd329b2054cddd4b9aa2b56d0f9b236f86941a75/LICENSE) and [notices](https://github.com/QSOLKCB/Outruin3D/blob/bd329b2054cddd4b9aa2b56d0f9b236f86941a75/NOTICE) remain with the destination. The optional harness reads the separate local checkout. No game assets ship with this comparison.

## Qualification after PR #11

[The merged control](https://github.com/QSOLKCB/GameTricks/tree/8736258faa2cecd329659c46dcd19d40d5ca0dfc) supplies the ten camera paths, margin convention, pressure rates and logged commands. The [new comparisons](QUALIFICATION-2.md) derive their widths from the lab's own map pitches and integrate the existing piecewise linear pressure model. Lab 18 remains the independent spatial reference.

The same pinned Outruin3D revision supplies the [race and grip calculation](https://github.com/QSOLKCB/Outruin3D/blob/bd329b2054cddd4b9aa2b56d0f9b236f86941a75/src/race.js) and [Switchback Drift driver](https://github.com/QSOLKCB/Outruin3D/blob/bd329b2054cddd4b9aa2b56d0f9b236f86941a75/tests/drift-driver.js). The [trial harness](../tests/consumer_trials.js) supplies the shoulder input schedule, observes the destination's load fractions and compares them with the independently exported Labs 16 and 20 calculations. The game and driver load from the local Git object database only for this optional check.

## Qualification after PR #12

[Merged PR #12](https://github.com/QSOLKCB/GameTricks/tree/ad094e81cc852d97cd3019310a4c0884a75725bb) supplies the projected widths and the previous sampled pressure schedules. The [median and pitch trials](QUALIFICATION-3.md) use the same camera geometry, lab tyre curve and chassis constants. Cases 125 and 293 are zero-based continuous inputs from [seed 26003](../tests/vehicle_inputs.js).

The [Flag Run fixture](../tests/flag_trial.js) uses the pinned game's [course and timing rules](https://github.com/QSOLKCB/Outruin3D/blob/bd329b2054cddd4b9aa2b56d0f9b236f86941a75/src/flag-run.js) and [analogue driver](https://github.com/QSOLKCB/Outruin3D/blob/bd329b2054cddd4b9aa2b56d0f9b236f86941a75/tests/flag-driver.js). The multiplier set, tick convention and tail hold follow its [second-run comparison](https://github.com/QSOLKCB/Outruin3D/blob/bd329b2054cddd4b9aa2b56d0f9b236f86941a75/tools/second-run.js). The [vehicle adapter](../src/race-grip.js) follows the [destination's grip budget](https://github.com/QSOLKCB/Outruin3D/blob/bd329b2054cddd4b9aa2b56d0f9b236f86941a75/src/race.js) in normalised load fractions. The destination [licence](https://github.com/QSOLKCB/Outruin3D/blob/bd329b2054cddd4b9aa2b56d0f9b236f86941a75/LICENSE) and [notices](https://github.com/QSOLKCB/Outruin3D/blob/bd329b2054cddd4b9aa2b56d0f9b236f86941a75/NOTICE) remain with the separate checkout.

## R005 · The final qualification

The [PR #13 tree](https://github.com/QSOLKCB/GameTricks/tree/2c7bc7f9c331f9b7e5fde653354768eb21f4b0cf) supplies the median-width, pitch and fixed-driver controls. The new [split](../tests/split_boundaries.js) and [decision](../tests/valve_decisions.js) measurements use existing lab geometry, Lab 18 rays and seed 26003. The [feedback fixture](../tests/qualify_feedback.py) reads the same pinned Outruin3D sources and driver as the fixed control. The steering disturbance and faulty transfer are local test inputs. Only measurements and tape digests are included.
