# Codex on Raspberry Pi — execute the CS3 combat and loading upgrade

Read root AGENTS.md and the current section of HANDOVER.md first. Then read docs/cartridge-strike-3/combat-readability/PLAN.md in full, including its original owner screenshots and pinned source references.

Implement that plan. It is the selected follow-up assignment, not a request for another general audit. Discuss progress and the handover with Jesper in Swedish; keep player-facing UI and technical project documentation in English.

## Goal and authorization

Jesper wants a clear loading experience, reliable mobile proportions and Riposte's coherent aiming, weapon handling and combat feedback. He explicitly authorizes replacing the existing ordinary weapon presentations and adopting the matching weapon mechanics when that is the cleaner implementation.

Use the seven stable CS3 firearm IDs with the selected donor profiles: p9→M9, p12→USP, cr4→M4A1, ar47→AK-47, smg→MP5, shotgun→M1014 and sniper→L96. Preserve saved IDs/classes/attachments/camos/progression. Keep the supported Cartridge-specific launcher, knife, grenades and mission equipment through explicit adapters.

Port complete model/hand/sight/optic/FOV/animation/recoil/reload/effect/audio chains. Implement actual changed action timing, ammo, damage/falloff/hitzone and firing rules in the shared simulation and server, with a recorded before/after profile table. Maintain CS3's health/regeneration, armor, economy, difficulty, bonuses, teams, maps and modes. Do not leave new animation running over incompatible old ammo/fire rules.

## Required outcomes

1. Extend the existing loading screen: paint before heavy work, show real preparation stages and gate control on current-generation readiness. Prepare the necessary first-use render/material/weapon paths. Preserve Cancel/Retry and selected character/class. A timer or delayed overlay exit is not a fix for the cold shader stall.
2. Keep an ongoing family match running while another player prepares and joins. Complete required preparation before active admission where feasible; any additional readiness phase must be bounded and server-owned. Preserve TDM late join, Classic waiting, world revisions, cancellation and same-seat reconnect.
3. Measure and correct mobile canvas/camera/viewport synchronization. Treat wider proportions and reduced resolution as separate issues. The owner's stretch cause is not yet proven; do not report a guessed root cause as confirmed. Evaluate image clarity without sacrificing frame pacing through an unmeasured full-DPR change.
4. Replace the seven firearm experiences coherently. Use donor screen-proportioned sights, model depth/FOV, optics and action choreography; keep the visible aim and authoritative shot ray aligned. Include normal/empty reload, shell and bolt states, Rush/slide/ADS transitions, interruption and all supported attachment variants.
5. Adopt the coordinated combat HUD: spread reticle, body/head/lethal hit animation, bounded reward queue, enriched killfeed, directional damage/health edges, health/armor, ammo/reload, compact existing streaks and clear death/respawn information. Resolve the current white hit-marker override and competing owners. Keep the aiming area and touch controls clear.
6. Use authoritative confirmed events and actual reward values. Session points and account XP remain distinct. No client-predicted enemy death, duplicated hit sound, invented XP or notification burst after reconnect/replay.
7. Reuse eligible donor sound/code already present; reconcile model/action/audio choices. Preserve the existing MIT notices, per-asset credits and excluded branding/music/Mixamo/HIT_SAMPLE boundaries.

## Execution and verification

Recheck current main, open PRs and actual Pi production identity. Work in an isolated branch/worktree from current main, suggested cs3/riposte-combat-loading. Use the named specialists as directed by AGENTS.md; coordinate overlapping files and run at most one heavy Pi job at a time.

Build one complete Pulse SMG/MP5 path, inspect it, then finish the other six and special-item compatibility. Integrate the loading and HUD work into one coherent candidate. Do not import the donor's standalone global bundle, second Three engine, peer networking, account services, menu shell, new weapon-unlock economy or unrelated vehicle systems.

Use targeted existing checks, the applicable repository gates and independent review. Verify actual rendered play and both network clients, not just functions or screenshot existence. Follow PLAN.md's evidence criteria:

- Cold/warm native Pi timing without recording, plus a separate visible journey.
- Consistent donor/candidate aiming and action captures for all seven weapons.
- Actual target visibility, correct shot ray, shared ammo/reload/damage semantics and preserved saves.
- Desktop and mobile layouts, same-tab account/room navigation, late join, reconnect, cancellation and cleanup.
- Honest separation of source inspection, emulation, hosted browsers and physical-device evidence.

Do not promise exact latest-live-Riposte parity from its older public source. Do not claim an unavailable physical-device test passed. Ask only when a real unresolved product/reference/access issue cannot be handled within the plan; continue independent work while waiting.

## Delivery

Maintain a concise STATUS.md and evidence in docs/cartridge-strike-3/combat-readability/. Update HANDOVER.md and PROJECT_STATUS.md with actual results.

Deliver a reviewed PR, a playable isolated HTTPS preview, the exact tested commit/build, concise before/after evidence, executed checks and unresolved limitations. Keep production activation outside this assignment unless Jesper separately authorizes that release. Preserve the current live server and recovery state.

Do not finish with only an analysis, a proposed patch or a partial one-weapon demonstration. Complete the approved implementation and reviewable candidate, or identify the concrete blocker and completed scope truthfully.
