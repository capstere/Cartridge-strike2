# CS3X-05 operator models

The issued operators keep their original geometry, motion banks, team equipment and silhouettes. Fitted soles and uppers now use one immutable geometry set per source rig. Each wearer still binds its own bones and materials. Role patches use one canvas source per role with individual texture handles for renderer cleanup. Saved and roster-assigned GLBs retain their own authored geometry and existing validation.

## Request inventory and decisions

Observed in fresh Chromium profiles at the normal Main entry with the default Floor 5 Laboratory. Resource Timing reports encoded response-body sizes. The requests and bytes were the same on both runtime revisions.

| Active asset | Responses | Decision |
| --- | ---: | --- |
| Issued player operators and their headshot banks | Male 1,979,872 B, female 2,128,972 B, headshot 52,324 B and 52,212 B | Keep the rig and art. Optimize repeated preparation and texture allocation based on the matched scene below. |
| Business hostage | 10,179,392 B | Keep the distinct visitor rig. The offline renderer preloads it and uses it for Classic hostages. The online renderer loads it at Classic preparation. The request trace confirms its preload response size. Isolated decode, scheduling and animation costs would require a different test. |
| Danceman | 1,810,602 B gzip | Keep the recognizable character and existing compressed path. The default Floor 5 offline renderer preloads it for the Endless resident scene. The uncompressed source GLB is 5,738,204 B and did not appear in the request trace. |

The drying oven appeared in the furniture catalog and did not appear as a request in this scene. The two additional asset decisions were limited to the hostage and Danceman. A stylized replacement would require new run, crouch, slide, equipment and death alignment verification. This comparison found a repeatable reduction on the retained assets, including an identical matched in-play image, so the package implements sharing and ends the replacement experiment.

The male source checksum required by legacy saved designs remains `780a0473bc7202fae47647986918dede4598286c3e2ec95ac03710aa8d00405c`. Both builds use those source assets and the same canonical gameplay dimensions.

## Reproduction

The matched native V3D run used source baseline `f3c6281b100e7628945f14c2d90022d62656f400` and model runtime `caa34da696e591774663380dcd513ee6661b3442`. It used Raspberry Pi 5 Model B, Debian 12, Chromium 156.0.8078.79, ANGLE Broadcom V3D 7.1.10.2 OpenGL ES 3.1 in headless mode with software rasterization disabled. The baseline and candidate served the same pre-upgrade menus from isolated loopback static roots. Use the final integration qualification to assess the new menu presentation and its freshly generated distribution manifest.

From the repository root with Playwright Core from the existing Frontline tooling installed:

```sh
CHROMIUM_PATH=/usr/bin/chromium \
MODEL_BASE_ORIGIN=http://127.0.0.1:18791 \
MODEL_CANDIDATE_ORIGIN=http://127.0.0.1:18792 \
MODEL_EVIDENCE_DIR=/tmp/cs3x-model-native \
node tools/experience-model-browser.mjs
```

Each browser opened the normal Main menu and started Solo Free-for-All on Floor 5 at seed 42, 1000×660 CSS pixels, Low graphics, reduced motion, and fixed resolution. The tool then parked the mounted roster in a repeatable in-game sightline and used the game renderer at fixed simulation increments. This separates matched rendering work from differing inputs and AI paths. It also timed five groups of ten avatar creations after the rig and textures were already loaded in each browser. Frame intervals are headless browser animation-frame observations. Submission times measure render-call duration on the main thread.

## Matched results

Three cold Chromium runs per build, alternating in baseline–candidate, candidate–baseline, baseline–candidate order. Each run sampled 90 displayed-scene frame intervals after a 19-frame warm-up.

| Measurement | Baseline | Candidate |
| --- | ---: | ---: |
| Cold Main preview readiness | 19.50–20.04 s | 19.62–19.80 s |
| Ten repeated avatar creations, per-run median | 169.5–180.8 ms | 77.8–84.4 ms |
| Distinct fitted geometry objects across the ten issued operators | 40 | 8 |
| Distinct role-patch texture sources across the ten issued operators | 10 | 2 |
| Active renderer geometry and texture objects | 693 geometries, 134 textures | 673 geometries, 129 textures |
| Scene draw calls, triangles and posed operators in each measured frame | 543, 326,373, 7 | 543, 326,373, 7 |
| Median browser frame interval | 50.00 ms | 50.00–50.10 ms |
| Per-run 95th-percentile browser frame interval | 66.70 ms | 66.70–66.80 ms |
| Median main-thread render submission | 18.00–19.30 ms | 17.90–18.90 ms |
| Per-run 95th-percentile main-thread render submission | 25.50–31.60 ms | 24.10–35.10 ms |

Median ten-operator creation dropped from 175.3 ms to 84.3 ms. Cold preview readiness and steady frame timings overlap. The measured gain is repeat creation and fewer resident objects. Renderer counts refer to objects, and the benchmark did not profile GPU bytes or a physical display. [Request inventory and samples](comparison.json)

The first matched 850×561 Floor 5 renders produced the same RGB bytes. The live menu captures differed at 190 of 660,000 pixels, all around the operator, with 12 pixels differing by more than one RGB level. The preview keeps the same role marks, silhouette and boots. [Baseline menu](baseline-menu.png) · [Candidate menu](candidate-menu.png) · [Matched Floor 5 render](candidate-floor5.png)

## Personal-model adapter

[character-descriptor.mjs](../../../../src/fps/character-descriptor.mjs) declares each built-in rig's source, axis convention, visual height, clips, character/equipment anchors and available first-person material hints. The runtime maps native bone names to the renderer's roles and can alias native clips without rewriting their authored tracks. The business hostage uses this path with its own `Hips`, `Chest` and foot names. Knockdown clips are optional and checked against the actual rig before playback.

A future player rig can supply a descriptor and an approved loader. Its descriptor must provide the native tracks and anchors required by the existing player renderer, including the wrist/support hand, legs and grounded soles. The adapter can supply look-up material names for the first-person assembly. The V1 roster contract and private Studio loader still enforce their source hashes, embedded bytes, same-rig clips and gameplay-independent slots. A broader third-party importer requires a separately versioned validation path.

## Saved character verification

The retained Studio pilot passed the candidate's existing source checksum, thirteen original clip checks, ten skinned meshes and two shoe anchors. A CPU check instantiated it on both teams, posed the held SMG and selected the saved short-sleeve material profile. The CPU check skipped image decoding.

The original browser checks established version-one IndexedDB migration and stable project identity. The older [integration receipt](../evidence/integration/saved-character.json) covers Cancel and both team appearances on candidate `dc06083c` and records `retry: false`.

The follow-up covered the published Pages build `6e91b09c` in one isolated Chromium profile with a generated compatible GLB stored locally. An ordinary reload retained the selected design. Cancel during a held model fetch returned to Solo and prevented a late launch. A deliberately injected map HTTP 503 produced the real Retry screen. Retry kept the selection and Scout class and launched once. The selected model rendered on Counter Analysts and Analysts with matching first-person hands and sleeves, while the other operator kept the issued model. [Published-build procedure and evidence](../evidence/production/saved-character/README.md)

Focused Node verification passed 36 tests covering the shared footwear lifecycle, directional and four-kit poses, equipped headshot landings, private validation, first-person equipment and reload appearance, and the original Danceman rules.
