# Codex assignment — issue #98, corrected 5 December

## Current goal and owner correction

Implement **the Riposte-like HE explosion and improved presentation of CS3's existing equipped knife**. Jesper rejected the added mobile Knife entry/control and emphasized the existing WEAPON cycle and simple finger controls. This correction supersedes the 4 December quick-melee action/input plan.

Read `AGENTS.md`, `HANDOVER.md`, this directory's `README.md`, `SOURCE_MAP.md`, `ACCEPTANCE.md`, the owner recordings and `../mobile-hud-controls/PLAN.md`. Current remote main at preparation is `4e5d36c34f21ebf426489841639309dfa187d1d4`; check newer refs before starting. Source-only inspection found no open PR at that time, but this does not establish whether unpublished Pi work exists. Preserve any ongoing work and identify the scope delta; do not reset another worktree or discard reusable changes.

Use a focused implementation branch from current main. Keep the two presentation changes separately reviewable, preserve source attribution and deliver one playable preview with evidence and independent review. This planning revision neither implements a feature nor activates production. Current production/rollback remain recorded in HANDOVER. The owner's [5 December sequential night assignment](../NIGHT_RUN_2026-12-05.md) now authorizes bounded #98 merge and Pi publication after review, CI and recovery/release checks; follow that execution wrapper when invoked. It does not authorize #99 production.

The mobile HUD review is separate design work. Do not silently include a broad layout rewrite, auto-fire default changes, USE gameplay redesign or new input mappings in #98. Its owner-confirmed correction applies now: no Knife in MORE, no extra knife button, no new quickMelee command, T/R3 mapping, delayed contact rule or forced firearm return.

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

## 2. Knife: improve the existing equipped weapon

WEAPON already cycles primary → pistol → knife. The normal attack already uses the selected knife, in Solo and multiplayer. Keep this route and improve its visible blade, grip, wrist/forearm sweep and recovery.

Use `knifeBladeGeometry()`/`buildKnifeModel()` and fitted grip/held-pose data from `frontline/source/src/06c-models.js`. The source has both quick `KNIFE_ANIM` and equipped `KNIFE_STAB`/`KNIFE_HELD` branches. The recording depicts the former, but the selected CS3 scope is equipped presentation. Reuse useful motion/shape ideas deliberately; do not import the donor's weapon-state machine, quick action, target magnetism, lunge, speed boost, damage or input scheme.

Retain CS3's current skinned CC0 hands, sleeves and appearance materials, including compatible saved/private outfits. The rigs use different axes and finger representations; map the pose rather than copying donor arm meshes or raw finger arrays. Preserve appearance synchronization, sleeve fitting, cached geometry/material ownership and renderer lifecycle cleanup. Avoid floating gloves, reversed wrists, handle gaps and blade/arm clipping.

Keep **45 base damage, 1.65 m range, 0.6 s cadence and the existing immediate accepted-fire hit rule**, including current armour, hit-zone, cover/body/team rules. Do not introduce the previously proposed 142.8 ms authoritative contact delay or retime hits to match a visual frame. Do not grant early attacks through animation recovery or selection. Existing normal weapon-switch and busy-state semantics govern the equipped knife.

Drive the cosmetic swing from the existing accepted/predicted attack identity and simulation-aware age, and reconcile confirmations without duplicate swings. Keep existing whoosh and confirmed impact audio through their current owner. One accepted attack cannot produce duplicate hits, sounds or stale replay after death, pause/control reset, leave or reconnect. Do not import embedded HIT_SAMPLE or packed Mixamo content.

Use the existing controls for preview: select knife through WEAPON and attack through the ordinary trigger. Auto-fire currently hides FIRE, and knife can auto-attack a valid close reticle target; to record deliberate empty-space swings, use the existing manual-fire setting. Do not invent a new menu control to make the recording. The owner-confirmed #99 HUD plan makes the same attack slot remain visible, without adding a knife action; implementation stays separate from #98.

## 3. Verify and deliver

Use the focused checks in `ACCEPTANCE.md` and applicable existing repository gates. No new testing framework is needed. Compare HE authoritative outcomes with effects before/after; compare existing equipped-knife accepted hits, ammo, cadence, range/cover and controls before/after. Both changes should remain within presentation and existing event contracts.

Capture matched old/new clips on sharp gameplay with identical framing, render size and quality. Include HE onset/fire/smoke/fade and knife selection, visible sweep and held-knife recovery. Do not claim automatic firearm return or exact video timing. Check normal and Low quality, outfit consistency and the existing light HUD.

Measure cold preparation, first live effect, warm actions and concurrent HEs on the client with fixed recorded settings. Report frame-time distributions and bounded resources; server tick timing and a 30 fps video do not prove phone GPU performance. Use the existing loading and lifecycle owners.

Publish one combined preview with separate test data, exact head/build/protocol and simple Solo/iPhone instructions. Include two-client behavior, before/after media, provenance, relevant checks and independent final review. Distinguish emulation from physical iPhone/Android/controller tests and subjective listening. Make the concrete preview/media available for owner visual assessment. Under the 5 December night assignment, missing subjective/physical assessment is reported accurately and does not create an extra approval round for #98 publication; #99 retains its explicit physical-phone gate. Update issue/status/handover with actual progress; do not claim production activation from a documentation or preview commit.
