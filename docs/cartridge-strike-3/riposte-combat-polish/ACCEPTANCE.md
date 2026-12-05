# Acceptance: Riposte combat polish

Baseline: CS3 `9cfe3ace57aef5009b3dc8dc7f3c7b32dbe6cb88`. Corrected on 5 December 2026: this assignment combines HE presentation with improved existing equipped-knife presentation; the proposed new quickMelee action is withdrawn. Use the supplied recordings and selected, already-vendored Riposte symbols. Preserve attribution; no engine replacement, vendor refresh or unrelated gameplay work. Acceptance requires observable behavior and evidence, not implementation-shaped tests.

## 1. HE gameplay and event ownership

HE remains presentation-only. Preserve fuse **1.8 s**, launch speed **9**, projectile radius **0.10**, damage radius **6**, and existing `105*(1-d/heRadius)` damage with armour, bonus, friendly-fire and cover rules. Trajectory, cooking/in-hand detonation, inventory, authoritative event count, bot hearing and gameplay RNG remain identical for identical inputs. Cosmetic smoke must not enter gameplay smoke volumes or visibility tests.

Consolidate both current HE emitters: `combat-visuals.mjs` and the twelve-sprite branch in `render-engine.mjs`. Exactly one presenter owns the new HE sequence. Preserve flashbang, smoke-grenade, rocket and bomb behavior outside the declared change.

Use confirmed detonation identity, scoped by match/world and event ID; do not trigger from predicted throws or damage records. Cloned duplicates cannot replay effects; distinct same-tick grenades remain distinct. Preserve existing Riposte near/far/debris audio through its current owner: no second blast path or added ringing system. Verify onset, spatial position, occlusion, mute and delayed-source cleanup.

## 2. HE visual landmarks

Match the reference's bright onset, irregular warm fire lobes, then darker rising/spreading smoke. Small sparks may support the effect but are not established as a separate visible requirement by the recording. Show the principal phases on Low and full quality; Low reduces detail/overdraw while retaining identity. Compare onset, approximately 0.2, 0.6 and 1.5 seconds, and fade in matched old/new captures.

Check bright office, dark room, doorway/cover, upper floor, mid-air and near-camera views. Smoke must not bleed conspicuously through adjacent rooms/floors or become a prolonged opaque screen while AI still sees through it. Surface effects use the actual floor. Ring size never defines damage radius. Reduced flashes preserves readable fire/smoke without bright accents; reduced motion disables added shake. No camera effect changes aim rays. Keep the HUD and its default touch footprints intact.

## 3. Existing knife gameplay and improved presentation

Preserve the current equipped-knife accepted-fire hit rule, base damage **45**, reach **1.65 m**, **0.6 s** cadence, range/cover/body blocking, armour, hit zones, bonuses and team rules. No new delayed-contact action, target magnetism, lunge, speed boost, automatic firearm return or network command. The donor's 142.8 ms quick-contact value is not a CS3 requirement.

Show a recognizable blade, fitted grip and smooth hand/forearm sweep with recovery to the equipped knife. Preserve current glove/sleeve appearance, including compatible private outfits. Check mobile landscape and desktop phase landmarks for reversed wrists, floating gloves, handle gaps and clipping. Compare accepted hits/misses, damage and repeat cadence before/after; visual changes cannot alter simulation outcomes.

## 4. Controls, lifecycle and multiplayer

Keep WEAPON's primary → pistol → knife cycle and normal attack controls. No Knife in MORE, extra knife button, T/R3 quick-action binding or client select/fire/select macro. Existing auto-fire/manual settings retain their behavior. Demonstrate deliberate knife swings using the existing manual mode, and valid-target attacks using auto mode. The same normal attack can receive a different icon in a later HUD revision; that is separate from this presentation task.

Preserve ordinary selection, reload/equip/busy semantics and the authoritative attack cadence. Existing lifecycle/reset behavior governs pause, death/respawn, phase/map change, leave and reconnect. Late confirmations must not duplicate swings, damage or audio. Do not resurrect a stale action after control reset.

Use two clients to verify owner prediction, observer presentation, accepted/duplicate delivery and reset behavior through the existing attack path. Keep confirmed contact audio distinct from swing whoosh. No ammunition loss or extra gunshot may accompany selecting or using the knife. Check movement/look plus existing knife/grenade controls and retained same-app navigation.

## 5. HUD scope and visual evidence

Preserve the current HUD while implementing #98. The separately reviewable [HUD revision](../mobile-hud-controls/PLAN.md) records the owner's icon preference and USE availability problem; it does not silently expand this combat task into a layout or balance rewrite. Its rejection of additional knife controls applies immediately.

Before/after clips should show the existing weapon selection, knife sweep and recovery, not promise the donor video's quick firearm-return control scheme. Keep source facts, video observations and owner decisions distinct. Do not change knife hit timing to match a captured video frame.

## 6. Resource and performance gates

Use bounded GPU batches, lights, decals and voices with documented saturation behavior. No per-event geometry/material/texture creation, unbounded particle lists or combat-time shader compilation. Cosmetic RNG is separate. Warm resources through existing cancellable readiness; cover context restore, quality/render-scale changes, orientation and FOV. Disposed owners discard late preparation results.

Measure baseline/candidate on identical hardware, scene, actors and settings: cold preparation, first live HE/melee, warmed single actions, four concurrent HEs and repeated recovery. Record p50/p95/p99/max client frame time, >50 ms frames, draw calls, program compilation, actual render scale, pool high water, GPU resources and voices. Server ticks do not establish client GPU performance; 30 Hz recordings do not establish game FPS.

Choose and record numerical gates **before tuning**. Proposed starting gates are warmed single-action p95 ≤ baseline+2 ms, four-HE p95 ≤ baseline+4 ms, and no new effect-attributable >50 ms frame. These are proposals, not measured promises; justify hardware-specific choices. Report baseline failures and resolution reductions honestly. Repeated saturation/leave/rejoin/reset must plateau and return to documented retained resource levels.

## 7. Evidence and release boundary

Extend focused existing tests and harnesses; no new framework or exhaustive mirrored matrix. Cover unchanged range/cover/hit timing, cadence, event deduplication and relevant lifecycle failures.

Provide a playable preview, exact head/build/protocol, matched before/after clips, settings/hardware, concise receipts and independent review of the final head. Smoke-test login, Solo, Create/Join room, Options → Back preserving seat/connection, and Leave → Main preserving login in the same app/tab.

Separate automated/emulated results from owner review on physical iPhone, Android/controller and subjective sound/feel. Missing physical evidence remains explicitly pending. These acceptance criteria define evidence rather than granting release authority. The later [5 December night assignment](../NIGHT_RUN_2026-12-05.md) explicitly authorizes #98 merge and Pi publication once its review, CI and recovery/release gates pass. That authorization does not claim unperformed owner playtests and does not extend to #99 production.

