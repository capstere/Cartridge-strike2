# Acceptance: Riposte combat polish

Baseline: CS3 `9cfe3ace57aef5009b3dc8dc7f3c7b32dbe6cb88`. This assignment combines HE presentation with a new shared `quickMelee` action. Use the supplied recordings and selected, already-vendored Riposte symbols. Preserve attribution; no engine replacement, vendor refresh or unrelated gameplay work. Acceptance requires observable behavior and evidence, not implementation-shaped tests.

## 1. HE gameplay and event ownership

HE remains presentation-only. Preserve fuse **1.8 s**, launch speed **9**, projectile radius **0.10**, damage radius **6**, and existing `105*(1-d/heRadius)` damage with armour, bonus, friendly-fire and cover rules. Trajectory, cooking/in-hand detonation, inventory, authoritative event count, bot hearing and gameplay RNG remain identical for identical inputs. Cosmetic smoke must not enter gameplay smoke volumes or visibility tests.

Consolidate both current HE emitters: `combat-visuals.mjs` and the twelve-sprite branch in `render-engine.mjs`. Exactly one presenter owns the new HE sequence. Preserve flashbang, smoke-grenade, rocket and bomb behavior outside the declared change.

Use confirmed detonation identity, scoped by match/world and event ID; do not trigger from predicted throws or damage records. Cloned duplicates cannot replay effects; distinct same-tick grenades remain distinct. Preserve existing Riposte near/far/debris audio through its current owner: no second blast path or added ringing system. Verify onset, spatial position, occlusion, mute and delayed-source cleanup.

## 2. HE visual landmarks

Match the reference's bright onset, irregular warm fire lobes, then darker rising/spreading smoke. Small sparks may support the effect but are not established as a separate visible requirement by the recording. Show the principal phases on Low and full quality; Low reduces detail/overdraw while retaining identity. Compare onset, approximately 0.2, 0.6 and 1.5 seconds, and fade in matched old/new captures.

Check bright office, dark room, doorway/cover, upper floor, mid-air and near-camera views. Smoke must not bleed conspicuously through adjacent rooms/floors or become a prolonged opaque screen while AI still sees through it. Surface effects use the actual floor. Ring size never defines damage radius. Reduced flashes preserves readable fire/smoke without bright accents; reduced motion disables added shake. No camera effect changes aim rays. Keep the HUD and its default touch footprints intact.

## 3. Quick melee timing and authority

Implement one shared Solo/server action, not a client select/fire/select macro. Keep the firearm inventory-selected. Initial source-derived references are **142.8 ms contact offset** and **0.42 s visual gesture**; preserve the **0.6 s attack lock** across gun and knife. The first two values are implementation starting points, not video measurements; document any justified tuning. Contact resolves on the first eligible simulation tick at or after the offset; do not claim sub-tick precision.

One accepted action produces at most one authoritative strike, never damage before contact. Reuse knife base damage **45**, range **1.65 m**, collision/body blocking, armour, hit-zone, bonus and friendly-fire rules. Actual HP loss follows those rules. Use valid actor eye/aim at contact; no lunge, target magnetism or stored-target following. Do not add wind-up duration to the existing rewind allowance.

The existing equipped knife retains its immediate accepted-fire hit rule and 0.6 s cadence. Sharing its improved mesh/pose must not silently delay its hit. Predicted motion/whoosh cannot establish a hit: impact sound, damage and kill feedback require confirmation.

## 4. Action conflicts, recovery and lifecycle

Reject quick melee during reload, bolt/pump, equip, active grenade/cooking, objective interaction, another melee, death or invalid phase. Do not queue it for later, silently cancel reload, or spend/refund ammunition.

During the action, reject conflicting fire/reload/grenade initiation without deferred surprises. Explicit weapon selection cancels any unperformed contact and the transient presentation, follows normal selection rules and retains the attack deadline; never restore the old gun against the player's deliberate selection. After visual recovery, the original 0.6 s attack deadline still applies. Cancellation or switching cannot shorten it. Movement and look remain governed by existing rules.

Lower the gun, release ADS presentation, perform the hand-led swipe, then restore the same gun, ammunition, attachments and appearance. Restore ADS only when current valid held/toggled intent requests it. Test holding/releasing aim during the swing.

Death, respawn, world/phase change, leave and invalid control scope cancel unperformed contact; already-applied damage is never undone. Solo pause freezes simulation/action age. Network pause does not stop the server: an already-valid accepted strike may complete there. Resume must reflect current authoritative state without replaying contact, sound or a stale animation. Late acknowledgements cannot resurrect a cancelled action.

## 5. Controls, rig and multiplayer

Add editable keyboard **T**, preserving saved conflicting assignments through existing binding repair. Keep F/V/G/3 meanings. **R3/button 11** uses a rising edge and neutral-on-connect/reset. Touch gets a Knife entry in MORE and an optional movable quick button, disabled by default; preserve WEAPON cycling and the nine ordinary default control areas. Check MORE during pending grenade acknowledgement and movement/look with touch.

The reference quick path is `KNIFE_ANIM`, distinct from held `KNIFE_STAB`. Capture gun lowering, upright blade, right-to-left swipe, withdrawal and gun return. Preserve CS3 gloves/sleeves and selected appearance. Check phase landmarks for reversed wrists, floating gloves, handle gaps, clipping and detached sleeves in mobile landscape and desktop framing.

Use two clients to verify owner prediction, observer phases, confirmation before/after presentation, held/repeated inputs, delayed/duplicated delivery and frame stalls. Life/control-epoch resets and reconnects cannot produce duplicate hits or historical effects. Update the necessary quick-melee protocol contract deliberately; incompatible clients fail clearly. HE needs no new authority.

## 6. Resource and performance gates

Use bounded GPU batches, lights, decals and voices with documented saturation behavior. No per-event geometry/material/texture creation, unbounded particle lists or combat-time shader compilation. Cosmetic RNG is separate. Warm resources through existing cancellable readiness; cover context restore, quality/render-scale changes, orientation and FOV. Disposed owners discard late preparation results.

Measure baseline/candidate on identical hardware, scene, actors and settings: cold preparation, first live HE/melee, warmed single actions, four concurrent HEs and repeated recovery. Record p50/p95/p99/max client frame time, >50 ms frames, draw calls, program compilation, actual render scale, pool high water, GPU resources and voices. Server ticks do not establish client GPU performance; 30 Hz recordings do not establish game FPS.

Choose and record numerical gates **before tuning**. Proposed starting gates are warmed single-action p95 ≤ baseline+2 ms, four-HE p95 ≤ baseline+4 ms, and no new effect-attributable >50 ms frame. These are proposals, not measured promises; justify hardware-specific choices. Report baseline failures and resolution reductions honestly. Repeated saturation/leave/rejoin/reset must plateau and return to documented retained resource levels.

## 7. Evidence and release boundary

Extend focused existing tests and harnesses; no new framework or exhaustive mirrored matrix. Cover range/cover/contact timing, cooldown bypass, busy rejection, event deduplication and lifecycle failures.

Provide a playable preview, exact head/build/protocol, matched before/after clips, settings/hardware, concise receipts and independent review of the final head. Smoke-test login, Solo, Create/Join room, Options → Back preserving seat/connection, and Leave → Main preserving login in the same app/tab.

Separate automated/emulated results from owner review on physical iPhone, Android/controller and subjective sound/feel. Missing physical evidence remains explicitly pending. This assignment supplies preview and review evidence; it does not grant new production, merge or deployment authorization.

