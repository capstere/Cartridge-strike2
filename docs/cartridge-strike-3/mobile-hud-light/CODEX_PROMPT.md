# Codex launch prompt — lighter mobile gameplay HUD

**Completed implementation assignment.** PR #97 is merged. The current next step is the already-authorized [Pi release assignment](release-authorization.md). The original prompt below is retained as scope/history; do not restart implementation.

Work in `capstere/Cartridge-strike2` on issue **#96**, the next owner-prioritised assignment.

Read `AGENTS.md`, the current section of `HANDOVER.md`, `docs/cartridge-strike-3/PROJECT_STATUS.md`, and `docs/cartridge-strike-3/mobile-hud-light/README.md`. Open both images under that directory's `reference/` folder. Jesper supplied the physical iPhone gameplay screenshot, approved the lighter generated concept and asked for this to be the next task. The concept is a visual target, not evidence of implemented behaviour or exact geometry.

Implement a focused first pass of the existing mobile Clean HUD: shallow match and zone information, lighter touch-control and joystick backgrounds, slender bonus progress fields, less backing around health/ammo and quieter minimap/utility framing. Preserve every function, readable value and effective touch target. Keep current control positions and gestures initially. Preserve separate match/zone scores, ready/active bonus behaviour, direct grenade preparation/release with camera dragging, AIM dragging, crouch-jump, manual reload, weapon switching and conditional FIRE. Honour saved layouts and safe areas; check Full and desktop because styles are shared.

Start from current remote `main` in a focused branch/worktree. Inspect the existing implementation before editing. Do not restart completed CS3/Experience programmes. Keep palette/outfit work, bot work, gesture redesign and combined Weapon/ammo actions outside this first delivery. Do not change the world, camera/FOV, rendering scale or gameplay to make a screenshot resemble the reference.

Produce a playable isolated preview and one focused PR. Capture matched actual before/after scenes and the important HUD states listed in the task; verify pointer combinations and cancellation, relevant existing tests and final CI. Obtain an independent review of the final source and rendered evidence. Report commit/build/protocol and distinguish automation, emulation and physical-device checks. Record any unavailable physical iPhone test honestly. Update the task checklist and handover with the result.

Use the current session's release authorization and repository recovery procedure for any later production step. The planning commit and approved concept alone do not establish production activation or acceptance of an implemented build.
