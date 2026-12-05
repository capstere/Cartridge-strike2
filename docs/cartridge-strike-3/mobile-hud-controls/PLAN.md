# Mobile HUD revision — simple two-thumb controls

**Stage 4 completed on 5 December 2026.** Jesper accepted the playable preview and requested its immediate release with the approved design. PR #101 shipped on the Pi as `39a0e8adb3668491cb3af064f152fca1174a8e1b`, protocol 27. The sections below preserve the original stages and acceptance criteria. [Owner decision](https://github.com/capstere/Cartridge-strike2/pull/101#issuecomment-7433976782) · [Production and recovery receipt](production.json)

**Original plan, 5 December 2026.** Jesper confirmed choices 1A and 2A for the staged HUD work in [issue #99](https://github.com/capstere/Cartridge-strike2/issues/99).

Jesper corrected the previous knife plan: mobile already has WEAPON cycling, so Knife must not be added to MORE or become another dedicated mobile control. He prefers the supplied icon mockup and wants attractive, efficient finger controls that remain easy to learn. USE should be available only when an action can actually be performed. This correction takes precedence over the 4 December quick-melee input proposal in issue #98.

Read the [source audit](CODE_AUDIT.md) before treating a mockup suggestion as a missing feature. Current main was inspected at `4e5d36c34f21ebf426489841639309dfa187d1d4`; no open PR existed at that check. Unpublished work on the Pi is not observable from this fact. Do not interrupt an active Codex task, reset its worktree, or infer deployment permission from this plan.

## Reference images and their limits

| Reference | Meaning |
| --- | --- |
| [Current game](reference/current-game.webp) | Owner screenshot of the current HUD in Endless; source for existing layout and the reported USE symptom. |
| [Text mockup](reference/claude-text-mockup.webp) | Owner-supplied design feedback with explanatory labels. |
| [Preferred icon mockup](reference/claude-icon-mockup.webp) | Preferred visual direction; individual placements and added mechanics are proposals, not blanket owner approval. |

![Preferred icon direction supplied by the owner](reference/claude-icon-mockup.webp)

All three received files are 1536 × 706. The quoted feedback mentions a 2622 × 1206 original, which is not the uploaded file size. The mockups blur the gameplay background: this makes them appear calmer and increases apparent contrast. Compare any candidate on the same **sharp, moving gameplay**, including light walls and dark rooms. Do not blur the game to match the mockup or infer touch sizes from screenshot pixels.

## 1. Decisions already made by the owner

- Keep weapon cycling available on mobile. **No Knife in MORE and no additional dedicated knife button.**
- Prefer icons and a clearer control hierarchy over the current text grid.
- Keep interaction availability meaningful. Being near a door is insufficient by itself.
- Optimize for ordinary two-thumb play and a clear game view. Advanced controls must not be required to play.
- Manual FIRE is the main mobile control; auto-fire remains an optional setting. FIRE remains visible and usable in both modes during ordinary active play, with a knife icon on the same attack control when equipped. Preserve existing explicit saved firing preferences; new/unset preferences default to manual.
- No default left FIRE; a separate advanced option may be considered later, not implemented in this slice.
- Owner confirmed passive ammo, compact health/armour, real bonus progression or active-duration rings, sharp gameplay references and unchanged FOV/aim rules.
- Review the playable design on physical iPhone before finalizing layout. This is planning, not permission to deploy a broad redesign.

The recommended knife scope is now **improved blade/grip/hand motion for the existing equipped knife**. WEAPON selects it, and the existing attack action uses it. Withdraw the proposed new quickMelee command, T/R3 mappings, delayed contact contract and automatic firearm return from issue #98. The Riposte film remains a motion/style reference; its control scheme is not an implicit requirement. Existing knife damage, range, cadence and accepted-fire timing remain intact.

## 2. Recommended layout

| Area | Proposal | Reason |
| --- | --- | --- |
| Left thumb | Retain the existing floating joystick and saved fixed-stick option. | Movement should not compete with another default left-thumb action. |
| Right thumb's resting area | One prominent FIRE/attack control, with the existing hold-and-drag look behavior. The same slot can use a blade icon while a knife is equipped. | One learned attack location; no separate knife control. FIRE remains available with optional auto-fire enabled; manual firing takes precedence. |
| Around attack | AIM, JUMP and CROUCH within a short thumb movement; RELOAD and GRENADE farther out, with clear spacing. | A curved cluster is worth testing; exact coordinates must follow actual phone reach and free camera-drag area. |
| Weapon switch | Keep a distinct, reachable WEAPON control, restyled with a recognizable weapon/switch icon. | It preserves the user's familiar route to firearms and knife. |
| Ammunition | Compact, passive ammo/weapon information just above the right cluster. | Frees the low-right resting position without putting a new gesture beside the crosshair. |
| USE | A reserved, fixed reachable slot that appears only for an executable action. Optional passive target/progress text near the crosshair. | Context can change without moving the other controls or stealing camera input. |
| Bonuses | Test a compact row above the right cluster, retaining UAV → Rage → Immortal order. | Improves reach from the current bottom-center location while avoiding accidental FIRE/grenade presses. |
| Health/armour | Test a compact strip directly below the minimap, or a nearby unobstructed placement. | Keeps it out of the usual left-thumb area without building a tall opaque top-left panel. |
| Top HUD | Retain the existing readable minimap, score/timer and pause structure initially. Shorten objective text only if its meaning survives. | The owner and supplied feedback identify the right control area as the main problem. |

### Keep the important gestures simple

FIRE already supports aiming while held. Preserve captured-pointer ownership even after the thumb slides outside the circle, and clear the manual trigger on release/cancel. Optional auto-fire remains governed by its existing eligibility rules during active play. Sliding across another button must not trigger it. Automatic weapons repeat through the existing weapon rules; semi-automatic weapons retain their existing press-edge behavior.

Keep one right attack control in the ordinary layout. A second left FIRE is an advanced layout option, not a new default requirement. A left thumb firing instead of moving does not solve ordinary two-thumb simultaneous movement; a three-/four-finger grip is a different usage pattern.

Do not make small ammo text near the crosshair the sole weapon selector. Aiming drags and tap/swipe weapon changes in the same central area invite accidental selection, and require a longer thumb reach. Keep ammunition passive and the weapon switch explicit. Do not add long-press or swipe-to-knife gestures.

AIM already supports tap/hold behavior and per-weapon ADS. Explain the existing controls clearly; do not silently substitute generic zoom times, FOV numbers or new jump/reload/sprint cancellation rules from the feedback.

## 3. USE: fix the availability contract first

Source inspection found a mismatch, not a newly reproduced runtime test:

- Clean HUD can show USE whenever `doors.nearest(player)` returns a door. That query is only horizontal proximity.
- The actual `Game.interact()` path can reject interaction in Endless when no weapon drop is available. The screenshot is in Endless.
- Ordinary doors already open on proximity through a separate door system. Their opening is not proof of a synthesized USE press.
- Full HUD currently retains USE; the owner's new contextual requirement should be handled consistently in both playable layouts.

The correction should derive availability and action label from the same existing executable-action semantics used by gameplay. Respect mode, phase, actor state, reach, relevant line of sight and target availability. Do not introduce pixel-precise crosshair targeting as an unannounced mobile difficulty change.

Distinguish tap actions (such as pickup or escort) from hold actions (plant/defuse). A generic HOLD prompt for every nearby object would be incorrect. Keep automatic door behavior unless the owner explicitly requests a separate change to it.

When a valid action appears under an existing look finger, it must require a **new press**. Preserve ongoing pointer ownership; disappearance or invalidation must release the interaction safely. Hidden/ineligible controls must not retain an invisible hitbox. Other controls must not reflow when USE appears. Client prompts and authoritative action validation must agree.

**Owner confirmed 2A:** incorrect visibility/availability only. Ordinary automatic door opening is intentional and must remain unchanged. The source finding matches the report; a fresh before/after runtime reproduction remains required.

## 4. Visual style and information hierarchy

Use a coherent set of legible SVG icons, dark translucent fills and a thin contrasting edge. Keep visible pressed/active/disabled states and accessible English action names. An icon does not remove the need for an understandable label in settings/help. Use original icons or retain the license/provenance of any external set.

The preferred reference supports a game-like icon style. Its gloss, large bright rings and multiple accent colours need restraint over real gameplay. FIRE can be more prominent than adjacent controls, while the other controls stay quieter. Preserve Cartridge-blue navigation and team colours; use state and shape as well as colour to communicate readiness.

Improve crosshair contrast with a restrained dark outline/shadow around its light strokes. Preserve existing spread, hit/head/kill and damage-direction feedback. Do not replace those systems during a layout task.

Bonus rings must display the game's **real earned progress/readiness**, not a fabricated time cooldown. The mockup's Rage “8 s” is illustrative. A locked/unavailable bonus should continue passing camera drags through; becoming ready under a finger still requires a new press. Keep the existing bonus identifiers, effects and rules.

The short objective line must still identify the relevant objective, who controls it, direction/distance and what any timer means. Do not turn every mode into “H · HELD” or replace alive counts with fixed five-bar graphics without mode-aware meaning. Existing kill-feed fading can remain.

## 5. Physical size, browser limits and performance

Specify interactive sizes in the actual **CSS viewport**, separately from screenshot pixels or Android dp. Use roughly 44 CSS px as a lower design floor for secondary touch targets, with larger primary targets; this borrows W3C's enhanced target-size guidance, not a claim that a minimum alone proves FPS usability. Initial prototype ranges might be 72–88 CSS px for attack, 52–64 for frequent actions and 44–52 for secondary controls, adjusted to fit measured devices without overlap. These are starting ranges, not an accepted final layout. Preserve accessible hit areas even when the visible icon is smaller.

Account for iPhone safe areas, browser chrome, the Home indicator, orientation and saved layouts. Gaps and thumb travel matter alongside diameter. Do not promise that “90 dp” from another platform will fit every landscape phone. Respect existing settings rather than overwriting a player's layout on upgrade.

Prefer lightweight SVG/CSS, cached elements and restrained opacity/transforms. Do not add a full-screen blur, expensive filters or per-frame layout churn. Verify hit regions as well as opaque screen coverage. Haptics are optional, capability-dependent feedback; standard web vibration is not a dependable Safari/iPhone feature. Essential feedback must work visually and through the existing audio path.

## 6. Reuse what already works

The [source audit](CODE_AUDIT.md) establishes existing fire-and-look, floating joystick, weapon cycling, configurable aim/look, delayed empty-magazine reload, HUD position/size/opacity editing and mild aim friction. These are not new development tasks. Keep current aim friction; magnetic aim pull would change gameplay. Gyroscope aiming, peeking, new ranked restrictions and a new aim/weapon balance system are outside this revision.

## 7. Confirmed firing and USE decisions

**1A — Manual FIRE as the main control.** The one right attack button stays visible in both firing modes during normal active play. Auto-fire is an optional setting; preserve explicit saved preferences and use manual for new/unset preferences across Solo and online. While equipped with a knife, the same control displays a blade icon and permits a deliberate swing even with no target. Preserve existing accepted-fire cadence, automatic/semi-automatic rules, ADS/sniper quick-shot and grenade handling. The normal input path must arbitrate manual and automatic sources so one press cannot create a duplicate attack, and release/cancel/weapon switch cannot leave stale input. Test auto-to-manual handoff and return to auto-fire under ordinary weapon timing. Do not duplicate the direct grenade gesture with a second active throw control; retain existing exclusive action and nonplaying-state gates.

**2A — USE visibility only.** Fix the false-positive availability in Endless and both HUD modes without changing automatic door behavior. No report of a synthesized USE press was made. Keep actual executable-action checks and fresh-press ownership.

WEAPON stays, no Knife in MORE, no extra knife action and no default left FIRE. The owner accepted the remaining recommendations above, including the compact health strip, passive ammunition, real bonus states and sharp-gameplay comparison. Exact coordinates, contrast and thumb comfort still need physical preview approval.

## 8. Bounded delivery sequence

Preparation and owner choices 1A/2A are recorded. The [5 December night assignment](../NIGHT_RUN_2026-12-05.md) authorizes stages 1–2 after #98 is published and verified; it does not activate this plan by itself.

1. **Stage 1 — USE implementation:** reproduce and correct availability with focused tests. Keep automatic doors and genuine interaction tap/hold semantics.
2. **Stage 2 — coded, playable layout preview:** adapt the existing controls/editor to one icon layout on sharp gameplay and the confirmed manual-first, visible attack policy. Include manual/auto-fire, knife, zero grenades, real bonus states and contextual USE. Preserve old saved layouts and provide an explicit reset-to-new-default route. Run the automatable parts of the [acceptance checks](ACCEPTANCE.md) and deliver a separate playable preview/PR.
3. **Stage 3 — physical iPhone acceptance:** Jesper checks reach, simultaneous movement/look/fire, mis-taps and H99-1…H99-5 on the exact preview. Record the device/browser and viewport states. Physical acceptance cannot be supplied by emulation.
4. **Stage 4 — adjust and finalize after phone feedback:** refine the preview, verify the final candidate and resolve independent review. This is final adjustment, not the first code implementation. Keep the work separately reviewable from HE/knife presentation; merge/release only with the applicable later authorization.

The five mandatory checks are FIRE drag outside the button, fresh press for newly available USE/bonus/grenade actions, contrast over sharp light/dark scenes, landscape Safari with visible/hidden browser chrome and Home indicator, and compatible pre-existing HUD layouts. [Test steps, passing results and evidence requirements](ACCEPTANCE.md). A valid grenade gesture keeps its press → aim-drag → release contract; the fresh-press rule blocks gestures that never owned that action.

For all stages, distinguish source findings, emulated tests, rendered measurements and physical-owner preference. No green test suite proves thumb comfort. Keep production and rollback unchanged by #99 until a later authorized release.

## Primary reference material

- [W3C: enhanced target size in CSS pixels](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced).
- [MDN: pointer capture](https://developer.mozilla.org/en-US/docs/Web/API/Element/setPointerCapture).
- [WebKit: safe areas and margins](https://webkit.org/blog/7929/designing-websites-for-iphone-x/).
- [Activision's controls guide](https://blog.activision.com/call-of-duty/2019-10/Getting-a-Grip-on-the-Call-of-Duty-Mobile-Controls) documents configurable layouts and different fire modes. It is an example, not evidence that every mobile FPS has one universal solution.
- [MDN: Vibration API limitations](https://developer.mozilla.org/en-US/docs/Web/API/Vibration_API).
