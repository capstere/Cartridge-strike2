# Shots and visible cover

The #88 baseline was `44d95b246bfbcf0c6ba87ada79edd8ca85b34a28`. Collision changes are in `3d4159968cd62d7246c1156915330f8c8b719e95`. The room regression and dependency inventory are in `ba8caccdfb708d6c168a8f6755518b87766bbf77`. The comparisons used local checkouts on the Raspberry Pi 5. Production was running #88 throughout the measurements.

## Reproduced changes

Distances are metres from the ray origin. A Three.js raycaster intersected the published geometry in the running browser. The browser's shared world and `Game.traceHitscan` were queried independently of the visible meshes. A seeded SMG shot through each confirmed problem also ran through `Game.fire`, the renderer's tracer buffer and its impact decal placement.

| Location and aim | Visible face | Before | After |
| --- | ---: | --- | --- |
| Floor 5 dining chair `V1-SEAT-1L1`, between legs | Clear for 0.80 | Chair at 0.1600 | Clear |
| Same chair, near leg | 0.2334 | Chair at 0.1600 | Chair at 0.2334 |
| Same chair, above the old movement box | 0.5188 | Clear | Chair back at 0.5188 |
| Same chair, solid seat | 0.1600 | Chair at 0.1600 | Chair at 0.1600 |
| Floor 5 desk `NY-OBJ-0033`, between legs | Wall behind at 0.88218 | Desk at 0.0500 | Wall at 0.88218 |
| Same desk, near leg | 0.1075 | Desk at 0.0500 | Desk at 0.1075 |
| Same desk, solid top | 0.0500 | Desk at 0.0500 | Desk at 0.0500 |
| Saved studio table `NY-BORD-0001`, between legs / on a leg | Clear / 0.1150 | Table at 0.0800 in both | Clear / 0.1150 |
| Meltem pier chapel, entrance casing at `z=1.04` | 0.36997 | Wall at 0.4000 | Casing at 0.3700 |

- **Crouched, Floor 5.** From `(-27.3, 0.96, -9)` the visible face behind the desk was `(-27.3, 0.28655, -11.03218)`. Previously the tracer stopped in air at `(-27.3, 0.56233, -10.2)` and a decal appeared there. The corrected tracer and impact meet the visible wall at `(-27.3, 0.28656, -11.03218)`. The decal centre sits 9 mm forward on the visible surface.
- **Standing, Meltem.** From `(-37, 1.55, 1.06)` the casing face is at `x=-37.36997`. Previously the tracer ended at `-37.400` and the decal at `-37.391` was behind the visible trim. They now end at `-37.370` and `-37.361`. At `z=1.04` the normal decal support test suppresses a stamp that would hang over the edge. The tracer still reaches the face.

The furniture renderer and shared collision adapter now use the same local box dimensions for tabletops, dining-chair seats and backs, and legs. Five or six oriented boxes per corrected item are registered once in the static 2 m ray grid. The capsule, floor, navigation and movement broad phase retain the existing volumes. Other callers of the shared world ray, including sightlines and projectile paths, see the same open gaps. Saved procedural tables without an asset ID retain their original leg placement. The new upright parts cover the floor-mounted furniture tested here. A wall-mounted item with a nonzero roll retains its original collision policy. The Meltem map compiler adds two 3 cm deep, 12 cm wide, shot-only boxes to the existing 4 m reference grid. These are the two straight uprights from `cyChapel` and `casing` in the imported source.

## Checked without a blocking defect

- On Floor 5 an eye-height ray at `(-17.804,1.52,-34.035)` touched the end of `WALL-001-1` at 0.270 m. A parallel ray 0.270 m to the side cleared it. The adjacent leafless passage `BYGG-D-0033` was clear for 1.2 m from both sides.
- On Floor 5 the visible pane of `WALL-035-1/pane-0`, its blocker and its hit decision agreed at 0.7825 m from both sides. Both 1.6 m segments were clear after shattering the pane. The existing glass transition tests also passed.
- At Meltem's pier, a chest-height ray crossed the gap between the pickets at `(-35.47018,0.63,0.95)` through 0.90 m. The deck surface differed by 0.04 mm between the compressed mesh and gameplay. The centre of the chapel doorway was clear for 1.3 m. At `z=1.25` the adjacent wall agreed within 0.10 mm. The probe covered these named examples and the two straight jambs.

## Cost on the Pi

The acceptance checks were agreement with the visible fixtures within 1 mm, an unchanged movement footprint, an indexed ray path, and a 60 Hz simulation step with seven extra authority shots below 16.67 ms at p95. The test did not require a constant time per ray after further surfaces became reachable. The full sets of run results include p50, p95, maxima and slow counts. [Measured runs](cover-results.json) · [Reproduction script](cover-cost.mjs)

Both checkouts used the full maps, seed 89 and the same seven fixed 35 m ray paths per map. The Pi 5 Model B Rev 1.1 ran 64-bit Node 26.13.0 with the `ondemand` CPU governor. Chromium 156 used native Broadcom V3D 7.1.10.2 via ANGLE, an 844 × 390 desktop viewport, and a 717 × 331 Low canvas. The spatial oracle for Meltem's railing used Standard quality and included the fine-detail meshes. One heavy Pi job held the shared lock at a time.

- **Browser.** Solo Endless had ten actors loaded. The game loop was frozen at the same camera pose to remove AI and input variation. Each of 140 measured animation frames followed a 40-frame warm-up. Each frame performed 112 indexed queries and a normal render. Frame work measures JavaScript and WebGL submission. The animation-frame interval also includes scheduling and presentation. No GPU completion barrier, per-ray logging or triangle oracle ran inside the timed batches.
- **Authority.** The 60 Hz headless simulation stepped two human slots, zero bots, no input, and no transport. Each of 640 measured steps followed 160 warm-up steps. The probe separately timed a 128-ray batch, the simulation tick, and seven additional `Game.traceHitscan` calls. The synchronous loop measures CPU work. Wall-clock intervals between server ticks and network latency were outside this isolated benchmark.

| p95 over the two runs | Floor 5 #88 | Floor 5 candidate | Meltem #88 | Meltem candidate |
| --- | ---: | ---: | ---: | ---: |
| Browser ray (µs) | 4.46 | 7.14 | 8.04–8.93 | 10.71–12.50 |
| Browser frame work (ms) | 8.00–8.50 | 8.40–10.20 | 6.80–7.50 | 7.30–10.10 |
| Animation-frame interval (ms) | 33.40 | 33.40 | 16.80 | 16.80 |
| Authority ray (µs) | 1.43–1.46 | 2.31–2.41 | 7.28–7.64 | 7.26–7.41 |
| Simulation step (ms) | 0.135–0.137 | 0.128–0.134 | 0.068–0.079 | 0.064–0.076 |
| Simulation plus seven hitscans (ms) | 0.158–0.163 | 0.158–0.163 | 0.135–0.145 | 0.126–0.143 |

All 5120 measured authority steps including extra hitscans stayed within 16.67 ms.

Browser and simulation samples were run twice per revision and map, in opposite before/after order. The Floor 5 fixtures now traverse real open space and reach more surfaces. The extra browser ray work is measurable. Whole-frame results also include unrelated rendering and operating-system variation. The longer Meltem browser ray batches were observed in both runs. The isolated Node measurements do not identify their precise cause. The browser results are automated Pi desktop runs. Physical handset controls, physical handset performance and subjective play feel remain unverified here.

After installing the existing server and browser test dependencies in the measured checkout, serve it on loopback. `PROBE` can point at the same script in the candidate checkout while running the baseline.

```sh
export PROBE=/path/to/candidate/docs/cartridge-strike-3/follow-up-89/cover-cost.mjs
node --import ./server/register-shared.mjs "$PROBE" server floor5-prepared
CHROMIUM_PATH=/path/to/native-chromium node "$PROBE" browser floor5-prepared http://127.0.0.1:8080
```

Substitute `meltem` for the reference map. `src/fps/shot-cover.test.mjs` exercises the visible furniture surfaces and real shot events. `src/fps/reference-world.test.mjs` covers the chapel and the reference navigation graph. The three focused geometry and adapter suites passed 27/27. All 6 tests in `server/test/lag-compensation.test.mjs` passed on standalone candidate `74c926dc9dcd785b1da622decbd3663fc315bdf3`, build `ec993c2e`, protocol 25. The two-client Colyseus room agreed on live and historical queries for the chair opening, seat back, desk leg and wall behind the desk.
