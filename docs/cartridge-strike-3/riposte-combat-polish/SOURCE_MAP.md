# Riposte combat polish: source map

**Scope correction, 5 December 2026:** reuse the existing equipped knife and WEAPON selection. The former new quick-melee/input requirement is withdrawn; see the [HUD revision](../mobile-hud-controls/PLAN.md). Source facts about the recorded quick animation remain reference material.

## Baselines and evidence

The official reference is [BenDBSS/Riposte-Frontline-Source, v5.6.0, commit `31ca050d`](https://github.com/BenDBSS/Riposte-Frontline-Source/tree/31ca050d8ce59f4885c01a3237f68cdf186c9b60). The reviewed CS3 baseline is [`9cfe3ace`](https://github.com/capstere/Cartridge-strike2/tree/9cfe3ace57aef5009b3dc8dc7f3c7b32dbe6cb88).

Relevant donor code already exists in CS3's `frontline/source`; adapt selected functions through existing modules. Do not refresh the whole donor tree or replace the engine. Selected upstream files were fetched and compared; their exact identities are in [source-manifest.json](source-manifest.json). The uploaded and vendored `06c-models.js` match Git blob `7288a8a0ae14bb43b1593e9016badca37e4d6517`.

The website's observed `cod-build` value `a2a0c704aafc` does **not** identify either recording's build. Recordings establish visual targets; source constants establish implementation references. Neither establishes measured CS3 performance or identical live-site code.

## HE explosion: reusable presentation

| Pinned source | Reuse and boundary |
|---|---|
| [`04-fx.js:325–360`](https://github.com/BenDBSS/Riposte-Frontline-Source/blob/31ca050d8ce59f4885c01a3237f68cdf186c9b60/src/04-fx.js#L325-L360), `explosionFx()` | Short bright onset, irregular expanding fire, outward sparks and slower dark smoke. Adapt the phase recipe, not its complete particle counts or global dependencies. |
| [`04-fx.js:6–81,213–225`](https://github.com/BenDBSS/Riposte-Frontline-Source/blob/31ca050d8ce59f4885c01a3237f68cdf186c9b60/src/04-fx.js#L6-L81), `Particles`, `pointScale()`, `onResizeFx()` | Bounded typed-array batches and point sizing from actual drawing-buffer height/FOV. Reuse these principles with CS3 resource ownership and cosmetic randomness. |
| [`01-core.js:170–216`](https://github.com/BenDBSS/Riposte-Frontline-Source/blob/31ca050d8ce59f4885c01a3237f68cdf186c9b60/src/01-core.js#L170-L216), `buildFxTextures()` | Generate only selected glow/star/smoke textures once before play. No large asset import is required. |
| [`04-fx.js:307–322`](https://github.com/BenDBSS/Riposte-Frontline-Source/blob/31ca050d8ce59f4885c01a3237f68cdf186c9b60/src/04-fx.js#L307-L322), `shockRing()`/`updateRings()` | Optional capped ground response using CS3 surface queries. Visual ring size is not damage radius. |

Do not port [`07-bots.js:698–724`, `explode()`](https://github.com/BenDBSS/Riposte-Frontline-Source/blob/31ca050d8ce59f4885c01a3237f68cdf186c9b60/src/07-bots.js#L698-L724): it combines incompatible damage ownership, AI, prop forces and camera effects. New screen flashes or aim-changing shake are unnecessary for the recorded distant blast.

### Current HE extension points

There are **two existing HE visual owners**. [`combat-visuals.mjs:44–50`](https://github.com/capstere/Cartridge-strike2/blob/9cfe3ace57aef5009b3dc8dc7f3c7b32dbe6cb88/src/fps/combat-visuals.mjs#L44-L50) emits **14 particles on Low or 34 otherwise**, plus an optional core. [`render-engine.mjs:149`](https://github.com/capstere/Cartridge-strike2/blob/9cfe3ace57aef5009b3dc8dc7f3c7b32dbe6cb88/src/fps/render-engine.mjs#L149) adds **12** legacy HE sprites. `Renderer.events()` invokes both. Consolidate their HE branches into one bounded owner; preserve unrelated flash/rocket behavior.

Feed existing authoritative HE events, never button presses, predicted throws or individual damage records. Integrate `prepare/events/update/clear/dispose` with [`render.mjs:440–451`](https://github.com/capstere/Cartridge-strike2/blob/9cfe3ace57aef5009b3dc8dc7f3c7b32dbe6cb88/src/fps/render.mjs#L440-L451) and [`spawn-preparation.mjs:184–257`](https://github.com/capstere/Cartridge-strike2/blob/9cfe3ace57aef5009b3dc8dc7f3c7b32dbe6cb88/src/fps/spawn-preparation.mjs#L184-L257). Retain scoped event deduplication, lifecycle cleanup, reduced-flash/motion settings and Low quality identity. Keep smoke cosmetic and sufficiently transparent for opponent readability.

Preserve [`Game.detonateGrenade()` and grenade updates](https://github.com/capstere/Cartridge-strike2/blob/9cfe3ace57aef5009b3dc8dc7f3c7b32dbe6cb88/src/fps/game.mjs#L587-L635): trajectory, inventory, fuse, cover checks, damage and bot events. HE presentation alone needs no new protocol.

Use a private cosmetic random generator and fixed resource pools. Prepare textures, materials and any lighting variants before the first live explosion; no per-particle Three.js meshes or combat-time shader creation. Surface queries must resolve the actual floor in the multilevel building. Clear particles and scheduled accents on existing scope resets; paused Solo follows simulation time. Keep multiple legitimate detonations distinct even when their damage/action metadata overlaps.

## Knife: quick strike versus equipped knife

The recording shows a firearm lowering, a knife swipe, and that firearm returning. CS3 currently provides an equipped knife and a coarse whole-model swing, not this quick action.

| Pinned source | Reuse and boundary |
|---|---|
| [`06c-models.js:145–197`](https://github.com/BenDBSS/Riposte-Frontline-Source/blob/31ca050d8ce59f4885c01a3237f68cdf186c9b60/src/06c-models.js#L145-L197), `knifeBladeGeometry()`/`buildKnifeModel()` | Procedural 0.185 m blade, serrated spine, guard and ringed handle. Adapt through existing Three.js shape/material batching; geometry must not determine damage reach. |
| [`06c-models.js:208–226,323–329`](https://github.com/BenDBSS/Riposte-Frontline-Source/blob/31ca050d8ce59f4885c01a3237f68cdf186c9b60/src/06c-models.js#L208-L226), `KNIFE_ANIM`, `KNIFE_POSE`, `keySpline()`, `_km` | The **quick right-to-left** camera-space wrist path and blade-to-hand transform. This documents the recorded quick motion; borrow visual ideas only for the existing equipped attack. |
| [`06c-models.js:244–317`](https://github.com/BenDBSS/Riposte-Frontline-Source/blob/31ca050d8ce59f4885c01a3237f68cdf186c9b60/src/06c-models.js#L244-L317), `KNIFE_HELD`, `KNIFE_STAB`, `knifeGripMatrix()` | Primary reference for equipped grip/recovery and the **held left-to-right** strike. Adapt its motion with the clip's visual character while retaining the current equipped-knife action. |
| [`06f-hands.js:634–653,806–820`](https://github.com/BenDBSS/Riposte-Frontline-Source/blob/31ca050d8ce59f4885c01a3237f68cdf186c9b60/src/06f-hands.js#L634-L653), `makeArm()`/`placeArm()` | Reference shoulder/elbow/wrist solution. Donor right-hand side is `-1`; CS3 uses `+1` and a different skinned rig. Map poses instead of copying arm meshes or finger arrays. |

[`08-player.js:112–118,366–388`](https://github.com/BenDBSS/Riposte-Frontline-Source/blob/31ca050d8ce59f4885c01a3237f68cdf186c9b60/src/08-player.js#L366-L388) references a `.42 s` gesture and normalized contact `.34`: **142.8 ms**, a donor-source fact, not a measured video fact or an instruction for CS3. Preserve current equipped-knife contact timing. Exclude donor lunge, target magnetism, hold-to-equip, speed boost and damage values.

### Current knife extension points

[`model-primitives.mjs:349–357,649–684`](https://github.com/capstere/Cartridge-strike2/blob/9cfe3ace57aef5009b3dc8dc7f3c7b32dbe6cb88/src/fps/model-primitives.mjs#L649-L684) owns the current blade/swing. Adapt `models.mjs` and the existing equipped-knife renderer with a better blade and hand-led sweep, retaining the selected knife and normal weapon switching. Reuse [`presentation-hands.mjs`](https://github.com/capstere/Cartridge-strike2/blob/9cfe3ace57aef5009b3dc8dc7f3c7b32dbe6cb88/src/fps/presentation-hands.mjs), sleeve fitting and `syncWeaponAppearance()`; preserve outfits and existing control footprints.

Current [`config.mjs:67`](https://github.com/capstere/Cartridge-strike2/blob/9cfe3ace57aef5009b3dc8dc7f3c7b32dbe6cb88/src/fps/config.mjs#L67) specifies **45 base damage, 1.65 m range, .6 s cadence**. Equipped-knife `Game.fire()` resolves immediately. The corrected task retains that accepted-fire rule and ordinary collision/damage behavior. It adds no new shared action or delayed contact.

Reuse existing accepted-fire identity, prediction/confirmation handling and transient reset paths. No new typed melee command or wire contract is called for. Keep weapon selection and current cadence authoritative; geometry/animation changes must not cancel ammunition handling, produce duplicate contact feedback or replay stale attacks. The [current control audit](../mobile-hud-controls/CODE_AUDIT.md) documents mobile WEAPON, FIRE and auto-fire behavior.

## Audio and rights

No new sound import is required. [`riposte-audio.mjs`](https://github.com/capstere/Cartridge-strike2/blob/9cfe3ace57aef5009b3dc8dc7f3c7b32dbe6cb88/src/fps/riposte-audio.mjs#L216-L269) already owns knife contact/swing and near/far explosion/debris layers. Preserve its buses, freshness rules and deduplication.

Retain **Copyright (c) 2026 BenDBSS**, the [MIT license](https://github.com/BenDBSS/Riposte-Frontline-Source/blob/31ca050d8ce59f4885c01a3237f68cdf186c9b60/LICENSE), attribution comments and CS3's existing notices. The [upstream NOTICE](https://github.com/BenDBSS/Riposte-Frontline-Source/blob/31ca050d8ce59f4885c01a3237f68cdf186c9b60/NOTICE.md) excludes branding, Mixamo soldier animation files, embedded `HIT_SAMPLE`, music and separately licensed assets from blanket MIT coverage. Do not import them. Existing sound credits remain applicable.

## Optional later candidates — outside this task

- Held-knife breathing/run posture from `knifeHeld()`, without movement-speed changes.
- Small knife-sound variation through the existing audio owner, only after checking per-sample credits.
