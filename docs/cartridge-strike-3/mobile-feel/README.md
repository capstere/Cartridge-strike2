# Mobile controls, movement audio and damage feedback

[Playable implementation, review and recorded comparisons](STATUS.md)

## Assignment and release order

Owner feedback and source review, **2 December 2026**. Jesper played the combat/loading preview in PR #85 and likes the improved feel. He authorizes that release to be published when its remaining gates pass. Complete #85 and its production receipt first; implement this follow-up on a focused branch from the resulting current `main`. Do not fold this unreviewed scope into the already previewed candidate.

This document records a concrete implementation assignment, not completed implementation or a production test. Read `AGENTS.md`, `HANDOVER.md`, current status and later release evidence first. The audit below is pinned to **`45abef974df9153c2eb6f61fe822bf6ee69204f3`**. Recheck the implementation after #85 lands. The available source reference is the supplied/vendored **Riposte 5.6.0**; these findings do not establish the version of a later hosted Riposte game.

### Owner reference images

Original, unedited screenshots supplied by Jesper. They establish layout/appearance, not timing, frame rate or sound.

| Current CS3 mobile MORE | Riposte mobile controls/minimap | Riposte injury appearance |
| --- | --- | --- |
| [Open image](reference/cs3-mobile-more.webp) | [Open image](reference/riposte-mobile-hud.webp) | [Open image](reference/riposte-damage.webp) |

![CS3 mobile MORE drawer](reference/cs3-mobile-more.webp)

![Riposte mobile grenade and compact minimap](reference/riposte-mobile-hud.webp)

![Riposte red injury vignette and directional arc](reference/riposte-damage.webp)

## 1. Simplify the default mobile controls

**Default MORE: BUY, MAP and STATS.** Remove SNEAK, DROP, RUSH and INSPECT from its default content. Put the grenade action directly in the gameplay control cluster. Retain an accessible contextual team-radio route where the mode supports it.

The user's observation needs one factual distinction: default joystick outer travel already activates Rush, so MORE's additional Rush action is redundant. Sneak, Drop and Inspect are independent actions in current code. Small stick deflection reduces velocity but does not set the quiet Sneak mode. Do not describe those actions as already supplied by the stick.

- Keep existing joystick Rush, the optional Run-button preference and scoped STEADY behavior. Do not delete the shared Run control wholesale.
- Offer Sneak, Drop and Inspect as optional touch controls through the existing Controls/layout interface, off in the new default layout. Preserve an intentional contextual bomb-drop route in modes that need it. Keep keyboard/controller bindings and underlying actions.
- Preserve custom control placements and sizes. The current layout format validates a fixed list of controls; extend/migrate it compatibly. Existing version-1 exports must still import. Missing new controls receive defaults; existing anchors/opacity/sizes must not be discarded.
- Preserve pointer ownership and release handling. Do not clone active buttons, hide a held input before its release, or leave an input pressed after a drawer/orientation/focus change.

Sources: [MORE construction](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/src/fps/focus-hud.mjs#L33-L95), [default profile](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/src/fps/mobile-profile.mjs#L2-L41), [movement modes](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/src/fps/movement.mjs#L33-L38), [layout format](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/src/fps/mobile-layout.mjs#L4-L60).

## 2. Direct grenade access and a visible compact minimap

### Grenade control

Current GREN only selects/cycles the grenade; the separate fire control then becomes THROW. Moving that selection button alone would not reproduce Riposte's direct control. The donor uses press/hold to prepare and release to throw.

- Place a readable grenade icon / GREN. control in the right-side action area, clear of AIM, jump/crouch, reload/ammo and camera drag. It must be usable while moving and looking.
- Press/hold prepares the chosen available grenade using existing shared rules; release throws exactly once. A quick tap must retain its release until legal preparation completes, then perform one throw.
- Show selected type and stock. Preserve HE, smoke and flash. Use a separate small type selector when several types are carried; do not assign both cooking and type selection to the same hold gesture.
- Empty stock must be obvious and cannot fire the previous firearm. Preserve return to the previous legal weapon and existing firearm auto-fire/manual-fire and rocket behavior.
- Multiplayer weapon selection is asynchronous. Queue the intended grenade action through selection/equip acknowledgement, bound to the current life/control epoch. Do not implement `select('4')` followed by an immediate unscoped fire flag; that can use the old gun or lose a quick tap. Authority owns stock and projectiles.
- Clear stuck inputs and invalidate queued actions that have not started on pointer cancellation, blur, rotation, death and reconnect. A cancelled quick tap must not throw later when an acknowledgement arrives. Preserve fuse rules: an already armed HE may need to drop under existing rules; it must not silently return to inventory. Demonstrate one throw/decrement per completed valid throw, zero for empty/rejected/unarmed-cancelled actions, and no stray firearm shot.

Sources: [current dispatch](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/src/fps/app.mjs#L238-L265), [THROW control](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/src/fps/tactical-controls.mjs#L163-L174), [network selection](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/src/fps/network/session.mjs#L108-L120), [grenade interruption](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/src/fps/game.mjs#L527-L560), [donor touch control](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/frontline/source/src/09q-tactile.js#L88-L108).

### Compact map

The map already exists. Mobile Clean HUD deliberately hides it with `.map-panel{display:none}`. Show the existing compact map by default at top-left with a short readable location label; reposition MORE to avoid it. MAP continues opening the expanded map. Fit short landscape, portrait and safe areas without stretching.

Reuse cached static geometry and existing update cadence. Preserve self/team/objectives, legitimate pings and UAV reveal rules; do not render every received network actor as an enemy marker. No replacement map engine is required.

Sources: [mobile hide rule](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/fps/focus-hud.css#L92-L129), [team markers](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/src/fps/minimap-cache.mjs#L171-L198), [UAV/pings/objectives](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/src/fps/minimap-cache.mjs#L291-L335).

## 3. Adopt the complete donor movement sound treatment

This applies to desktop and mobile. Several donor recordings are already present, but file reuse alone has not reproduced the behavior.

| Verified gap at the audit revision | Required improvement |
| --- | --- |
| Movement emits `rush`; audio gives higher step gain and gear noise to `run`. Rush falls through to a lower gain without gear. | Correct the mode mapping and match donor normal/sprint treatment. |
| The current step timer runs at fixed intervals after tiny movement. The donor uses distance/phase, so slow stick travel changes rhythm. | Use actual travel, ground contact and slide state for cosmetic cadence, with no walking sounds while still, airborne or sliding. |
| Only 14 movement recordings are in the active bank, versus 50 in the available donor bank; most surfaces use one take. | Use the complete relevant donor banks and avoid immediate repeats, with separate pitch variation for steps/gear and jump/land. |
| Carpet explicitly keeps the old Kenney carpet cue; Floor 5 is predominantly carpet. | Remove that old-audio exception. Select and document the closest soft donor treatment after a short level-matched comparison; the donor has no exact carpet bank. |
| Landing has a fixed main gain and carries no impact-speed value. | Capture pre-impact vertical speed and reproduce the donor's bounded landing strength without changing movement physics. |

Port the movement behavior from `frontline/source/src/05-audio.js` and local distance/phase logic from `08-player.js`, adapting to the shared architecture. Include material mapping, variants, gain, pitch, gear timing, jump, landing and slide. Check actual routes and floor heights, not only material-name unit cases. Jump and slide already contain donor-derived behavior; preserve what is correct.

**Keep cosmetic sound separate from simulation hearing.** Current `moveActor()` events also feed AI hearing in `soundEvents`. Do not change bot detection cadence/ranges merely to match local audio. Keep current speeds, Rush/slide physics, sneaking, occlusion and authority. Give each audible event one owner; prompt local presentation must not play again when its server confirmation arrives. Respect existing IDs, freshness and life/epoch resets, and do not leak unheard enemies through new client events. Correct the movement mix without replacing all weapon channels, spatial audio or reverb indiscriminately.

The relevant movement recordings are already present under `frontline/source/assets/sfx/foley/`. Their recorded source credits are CC0; preserve manifests and attribution/provenance. Normal prepared play must use the intended samples, with fallback usage visible in diagnostic evidence rather than silently accepted.

Sources: [active movement audio](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/src/fps/riposte-audio.mjs#L151-L178), [shared movement events](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/src/fps/movement.mjs#L60-L82), [donor audio](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/frontline/source/src/05-audio.js), [donor rhythm](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/frontline/source/src/08-player.js#L348-L359), [credits](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/frontline/source/assets/sfx/credits.json).

## 4. Port the actual injury vignette

The requested image shows a screen-space red injury mask and direction arc, not extra world blood particles. Current CS3 uses two smooth radial gradients. PR #85 already adds direction arcs, but the irregular donor mask, scene darkening/desaturation and its hit/recovery treatment are still absent.

Port the small procedural damage block and its timing from the donor: `01-core.js` noise helpers at 923–924 and damage block at 1036–1047; `09-game.js` hit accumulation at 32–41 and smoothing/decay at 799–803. It needs no external blood texture. Match edge irregularity, central target visibility, worsening injury and recovery. Use the donor arc appearance/timing through the existing confirmed incoming-vector system.

- Apply one bounded final damage composite after both the world and held weapon, before the DOM HUD. It must work on Low/mobile and neutral Floor 5 as well as Standard. Editing only `VisualDepth` would miss those paths and the separately drawn weapon.
- Preserve healthy colors and avoid duplicate tone mapping/color conversion. Prepare the new shader during existing loading; do not import the donor's entire bloom/AO pipeline.
- Use confirmed local hits and authoritative HP; accumulate a hit once. Keep event IDs, life and control epochs. Never use hidden attacker coordinates for direction.
- Reset shocks on death, spectator/replay, life/round/map change, Leave and renderer reset. Reconnection may restore steady injury from current HP but must not replay old hits.
- Preserve saved effect preferences. Full blood gives the reference appearance; Reduced lowers red coverage; Off removes the bloody mask but retains readable non-blood damage feedback. Reduced flash limits transient intensity and pulse; reduced motion/OS preference removes pulse and scale jolts. Record these intentional adaptations when comparing images.
- Preserve authoritative recovery, hit/aim alignment and flash-grenade behavior. Camera shake/aim punch is outside this bounded request; do not introduce it as an incidental dependency.

The donor shader code is MIT; retain its copyright and permission notice. Its unrelated branding/music/animation exceptions are not needed for this effect.

Sources: [current gradients](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/fps/hud.css#L449-L461), [current injury state](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/src/fps/damage-feedback.mjs#L6-L28), [donor shader](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/frontline/source/src/01-core.js#L1036-L1047), [donor decay](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/frontline/source/src/09-game.js#L799-L803), [Low/neutral path](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/src/fps/render.mjs#L122-L126), [separate weapon draw](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/src/fps/render-engine.mjs#L230), [MIT notice](https://github.com/capstere/Cartridge-strike2/blob/45abef974df9153c2eb6f61fe822bf6ee69204f3/licenses/riposte-MIT.txt).

## 5. Evidence and completion

Use focused existing checks and a small set of meaningful additions for new behavior. The lead assigns independent review and coordinates at most one heavy Pi job at a time. Do not require Jesper to become the regression tester.

1. Record default mobile HUD/MORE and grenade use in portrait and short landscape. Verify moving + looking + throw, short tap/hold, all three types, empty stock and cancellation in Solo and a two-client room. Each completed valid throw creates exactly one projectile and stock decrement; empty/rejected/unarmed-cancelled actions create zero. Armed interruption retains the existing drop/expiry behavior. Show optional Run/STEADY and old layout import still work.
2. Record a controlled walk–Rush–stop–jump–land–slide route with stereo sound on hard/soft/metal or wood surfaces, desktop and emulated touch, Solo and multiplayer. Include Floor 5 carpet and slow stick movement. Compare with the pinned donor at matched settings and levels; check no duplicate/stale cues and unchanged AI hearing. State which comparisons were actually listened to.
3. Capture healthy → confirmed hit → critical health → recovery → death/respawn against the reference, with viewport, HP and effect settings recorded. Verify Standard/Low, desktop/mobile aspect ratios, reduced options and a multiplayer victim; record added frame-time/readiness cost. Keep the target, map and controls readable.
4. Run applicable repository gates on the final candidate. Preserve accounts, saves, progression, weapon IDs, private-family access and same-app/same-tab navigation. Distinguish automated, emulated, native Pi and physical-phone evidence. Update HANDOVER/current status with implemented work, remaining limits and actual release identity; this plan itself is not a deployment receipt.

Deliver the implementation PR, concise before/after evidence and an honest list of any remaining differences from the supplied reference. Do not mark matching files or green assertions alone as proof of identical game feel.
