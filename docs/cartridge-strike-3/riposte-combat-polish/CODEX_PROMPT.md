# Codex assignment — issue #98

## Goal and authority

Implement the two improvements selected by Jesper: **a Riposte-like HE explosion and a quick knife sweep that returns to the held firearm**. Use the supplied recordings as visual references and the licensed source already in the repository as implementation material. Keep the existing game architecture and release process.

Read `AGENTS.md`, `HANDOVER.md`, this directory's `README.md`, `SOURCE_MAP.md`, `ACCEPTANCE.md` and `reference/media-analysis.md`. Inspect current remote refs and newer evidence before creating an isolated implementation branch from current `main`. The preparation baseline is `9cfe3ace57aef5009b3dc8dc7f3c7b32dbe6cb88`; it is not a required future branch base if main has advanced.

Deliver reviewed implementation and a playable combined preview. Keep runtime feature changes off main until the applicable gates pass. This assignment prepares a release candidate; it does not by itself authorize a new production activation. Preserve the recorded #97 production and #89 rollback until a separately authorized release. Follow later owner instructions if they extend that scope.

Use the named gameplay and performance specialists where useful and an independent reviewer. Assign one writer for overlapping modules, and run at most one heavy build/test job at a time on the Pi. Keep the two changes separately reviewable. Do not restart the archived CS3/Experience programs.

## 1. HE: replace the current effect with a coherent fire-to-smoke sequence

Inspect the existing event path before writing a new emitter. `Renderer.events()` in `src/fps/render.mjs` calls both `combatVisuals.events()` and `super.events()`. HE currently gets 14/34 particles plus an optional core in `combat-visuals.mjs`, and another 12 short additive sprites in `render-engine.mjs`. Consolidate these HE branches into one logical presentation; adding a third emitter is incorrect. Keep flashbang, smoke grenade and rocket behavior intact unless a necessary shared change is explicitly regression-tested.

Adapt selected pieces of `frontline/source/src/04-fx.js` (`explosionFx`, particle batching/update) and the procedural textures and bounded light preparation in `01-core.js`. Required visual phases:

1. A short bright onset at the authoritative explosion position.
2. Fast, irregular yellow/orange fire expansion with several distinct lobes.
3. Darker separated smoke puffs that rise/spread as the fire disappears.
4. A bounded fade and complete transient cleanup.

Sparks or a small ground accent may support the effect, but are secondary. Do not copy the donor's full particle count, postprocessing or gameplay `explode()` function. The recording does not establish a shockwave, full smoke lifetime, camera shake or damage radius. Do not add a new whole-screen flash/shake effect to satisfy an inferred requirement.

Use pooled/batched GPU resources with fixed capacities and cosmetic randomness independent of simulation RNG. Choose particle count, world size, opacity and duration by matched client measurements; particle count alone does not bound mobile fill cost. Low retains the defining fire-to-smoke phases with lower density and no required dynamic light. Preserve reduced-flash/reduced-motion settings, drawing-buffer/FOV-correct sizing, wall depth testing and opponent readability. This smoke is cosmetic, not a new sight-blocking mechanic; avoid a dense cloud that hides opponents while AI sight is unchanged.

Warm the actual effect materials/textures/lighting variants during the existing cancellable loading/preparation flow. Do not create geometry/materials per burst or compile a new effect shader on the first grenade in combat. Bound concurrent effects, recycle less important tails under saturation, and integrate reset/disposal/context restoration with the current renderer owners. Do not introduce a separate global lifecycle system.

Spawn from accepted, scoped detonation events, not touch input, predicted throw or individual damage records. Use the established event serial and match/world scope for duplicate suppression, preserving distinct simultaneous explosions. Reconnect, old batches, pause/resume and delayed audio readiness must not replay old blasts.

Reuse `riposte-audio.mjs`'s current near/far/debris explosion path. Align one sound sequence with one accepted event; do not layer a second sound stack. Preserve the shared HE fuse, cooking, throw trajectory, inventory, damage/cover rules, bot hearing and server decisions. This HE part alone should require no protocol change.

## 2. Knife: introduce a small shared quick-melee action

The reference shows a quick strike from a firearm, not merely selection of slot 3. CS3 currently has an equipped knife and a coarse whole-model swing; there is no equivalent quick action. Implement this explicitly in the shared Solo/server action model. Do not fake it with a client `select → fire → select` macro, temporarily mutate `actor.weapon` to call gun fire, or overload the existing objective/world `actor.action` flag without auditing its consumers.

### Action contract

- Keep the firearm inventory-selected. Accept one edge-triggered quick-melee command only while the actor is alive, in a valid playing phase, and the normal attack/equip cadence permits it. Use the established player/life/control-epoch/action identity, sequence and confirmation handling.
- Initial donor references: visual gesture **0.42 s**, whoosh around **0.084 s**, contact **0.1428 s** (`0.42 × 0.34`). Contact executes on the first eligible simulation tick at or after the scheduled time. These are starting constants from source, not a promise of sub-tick precision or a measurement of the phone clip.
- Resolve at most one authoritative strike using CS3's knife rules: **45 base damage, 1.65 m reach, 0.6 s attack cadence**, including existing armour, hit zones, cover, body blocking, teams, bonuses and modes. Preserve the attack lock across gun/knife and weapon switches. Visual recovery at 0.42 s must not permit an early gunshot before the 0.6 s attack lock expires.
- Use the actor's valid current eye/aim at contact. No selected target, magnetism, automatic forward lunge, speed boost, copied donor 200 damage or 2.2 m range. Do not add the entire wind-up to the existing lag-compensation allowance.
- Reject input during reload, bolt/pump, equip, active grenade/cooking, objective interaction, another melee action or an invalid phase. Do not queue a surprising delayed strike, cancel ammunition handling silently, spend a bullet or refund ammunition.
- While quick melee is active, gun fire, reload and grenade initiation cannot interrupt it or bypass its lock. An explicit weapon-selection command cancels any not-yet-executed contact and the transient presentation, applies normal selection rules, and retains the attack lock. Never force the old firearm back after the player deliberately selected another weapon. Record any necessary refinement of this first-slice policy in the review.
- Death, respawn, round/world change, leave and relevant control-epoch invalidation cancel an unperformed contact. Pause/blur clears pending local intent and follows the established Solo/online control-reset semantics. Do not pretend a local pause can undo an already accepted server hit. Late acknowledgements must not resurrect the animation, hit, sound or old aim state.
- Use the same action timing and hit logic in Solo and multiplayer. Extend typed input/state/event contracts only as necessary. Bump and validate the protocol if the wire contract changes; do not retain protocol 26 merely to match the old release table.
- Keep the equipped knife's existing immediate accepted-fire hit rule. It may share the improved model and fitted held pose, but its timing must not change accidentally through a shared quick-animation constant.

### Presentation and sound

Adapt `knifeBladeGeometry()`/`buildKnifeModel()`, the **quick `KNIFE_ANIM`** wrist/forearm path, grip transform and recovery from `06c-models.js`. `KNIFE_STAB` is the different held-knife sequence; it alone does not meet the recording. Lower the firearm and ADS presentation, raise the recognizable blade at the right, sweep across toward the low left, withdraw the hand, and restore the same gun with unchanged ammunition, attachments and identity.

Retain CS3's skinned CC0 hands, sleeves and current appearance pipeline, including earned/private compatible clothing. Donor and CS3 hand axes and finger arrays differ. Map the motion and grip into the existing rig; do not copy donor arm meshes or raw finger arrays. Apply appearance synchronization and sleeve fitting to the temporary knife rig too. Cache owned meshes/materials and clear them on the normal lifecycle boundaries.

Drive the action from scoped action age, not accumulated frame counts. The local view may predict motion/whoosh, while the server owns contact and damage. Confirmations reconcile rather than replay the action. Give observers a compatible lightweight action cue through the existing presentation path; do not replace their animation framework. Restore ADS only from the player's current valid held/toggled intent, never a stale saved pre-strike boolean.

Reuse existing knife whoosh and confirmed impact audio. A miss can whoosh; a hit sound requires an authoritative accepted hit. Preserve event deduplication and audio readiness behavior. Do not import the donor's embedded `HIT_SAMPLE`, Mixamo clips or full audio engine.

### Input without making the default HUD crowded

- Add editable **Quick knife** with default **T** through existing keyboard bindings. F=Aim, V=Inspect, G=Drop and 3=equipped Knife keep their roles. Saved custom bindings win; use the existing conflict resolution instead of reserving T unconditionally.
- Add rising-edge **R3 / standard gamepad button 11**, with existing neutral-required behavior on connect/reset. Preserve other controller mappings.
- Add **Knife** to the existing MORE sheet. Provide an optional movable quick-knife touch button, **disabled by default**, through the saved layout system for players wanting immediate access. Preserve the nine ordinary default button footprints and their gestures. Do not repurpose WEAPON or add long-press semantics.
- Verify movement/look while using the opt-in button, pointer ownership and cancellation. MORE already cancels an active grenade gesture; test MORE → Knife with a pending grenade acknowledgement and let server busy-state rules decide acceptance. No ghost throw, gunshot or melee after release/reset.

## 3. Verify and deliver

Use the focused checks in [ACCEPTANCE.md](ACCEPTANCE.md), existing repository gates and independent source review on the final candidate. Extend tests for actual new state/network risks; do not create a new test framework or assert copied implementation constants as the only evidence.

Provide matched old/new clips at identical framing, render size and quality, including normal-speed knife action and HE fire/smoke stages. Measure cold preparation, first live burst, warm single burst and concurrent bursts on the client with fixed recorded settings. Report actual frame-time distributions and resource bounds; server tick timing and a 30 fps recording do not establish phone GPU performance.

Publish one combined preview with separate test data, exact head/build/protocol and simple instructions for Solo, HE and Quick knife on desktop and iPhone. State how to enable the optional touch button. Include a two-client session, input/lifecycle evidence, before/after media, provenance/attribution, meaningful performance measurements and the independent review outcome. Keep physical iPhone/Android/controller tests and subjective listening explicitly separate from emulation; request owner playtest after the preview is concrete.

Update this task's status, issue and HANDOVER with what is implemented, what is verified and any remaining limits. A green check is not visual acceptance. Stop at a reviewable preview unless later owner instructions authorize merge and production release. Do not spend this assignment on unrelated backlog items, a map redesign, global HUD redesign, new bots, weapon rebalance or a replacement engine.
