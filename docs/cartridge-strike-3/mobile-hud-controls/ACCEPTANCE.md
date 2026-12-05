# Mobile HUD #99 — acceptance and physical iPhone test card

Owner additions recorded on **5 December 2026**. Apply with the [confirmed plan](PLAN.md) and [night assignment](../NIGHT_RUN_2026-12-05.md). These are required outcomes, not claims that testing has happened.

Use focused automated/browser checks during stages 1–2, then repeat the actual finger, readability and Safari cases on Jesper’s physical iPhone in **stage 3**. An emulated pass must not mark a physical test as complete. Stage 4 is adjustment and final verification after that feedback.

## The five required physical checks

| ID | Action to test on the phone | Passing result |
| --- | --- | --- |
| H99-1 — FIRE drag | Hold FIRE and drag the same finger beyond its visible boundary into the game view, including across other controls. Move with the left thumb at the same time. Then lift; repeat with a cancelled gesture. | Camera control remains continuous, without a jump or another control taking the gesture. Release/cancel clears the manual trigger and pointer ownership. Optional auto-fire remains governed by its existing eligibility rules; no duplicate attack or stale input. |
| H99-2 — Fresh press | Keep an existing look or FIRE drag down while USE becomes available, a bonus becomes ready, or grenade stock changes from unavailable to available under that finger. Then lift it. | No activation, charge/grenade use, throw preparation or pointer theft occurs, including on lift. Only a fresh valid press can start the newly eligible action. An already-valid grenade gesture still supports press → aim-drag → release, producing one grenade and no extra firearm shot. |
| H99-3 — Contrast | Play over sharp white walls and dark areas at normal playing scale. Compare idle, pressed, unavailable, ready and active states. | Control outlines/icons, crosshair, ammo, health/armor and essential state indicators remain legible. Readiness is distinguishable without color alone. Matched screenshots or short footage show the result; a blurred-background mockup is not acceptance evidence. |
| H99-4 — Landscape Safari | Use landscape Safari with browser address/toolbar chrome expanded and collapsed, including transitions. Check the Home indicator, notch/safe areas and rotation away and back. | Essential controls remain visible, reachable and aligned with their touch targets. No clipping, overlap, stuck input or accidental activation. Browser interruption safely cancels owned input when needed. Do not rely on arbitrary-element fullscreen or a successful orientation-lock request. |
| H99-5 — Existing layouts | Load a real or reproducible custom layout saved before this update, then use the new default separately. Save/reload and round-trip supported import/export. | Action identities still map correctly after icon changes. Preserve position, size, opacity and explicit settings. FIRE and the equipped-knife icon share the existing attack identity. No silent layout reset. The new default requires an explicit reset action; safe-area clamping keeps controls usable without discarding the saved layout. |

### Precision for input tests

- H99-1 covers the existing captured-pointer behavior; adapt the current owner rather than creating a parallel gesture system. Preserve automatic, semi-automatic, equipped-knife press and sniper quick-shot semantics. In manual mode release stops the manual firing request; optional auto-fire may legitimately continue only under its normal rules during active play.
- H99-2 concerns a pointer that **did not start a valid gesture for that action**. It must not cancel an intentional grenade hold/aim/release gesture that was valid at pointer-down. Use controlled supported state changes in the harness; do not introduce grenade regeneration to make a test.
- Hidden/ineligible controls pass camera drags as intended and retain no invisible interactive rectangle. A newly eligible control requires a fresh press in both Clean and Full. USE appearing must not move nearby controls.
- Also check pause, app/browser blur, lost pointer capture and rotation for safe release, without a stale attack or delayed activation on resume. Pointer ownership is per finger.

## Stage 1–2 preview checks

Exercise the five cases above wherever automation can observe the real behavior, using existing tests/browser harnesses. Save the phone-only parts as **not run**, with a short owner test route.

Before delivering the preview, also verify the already-confirmed scope:

- USE is absent near an ordinary automatic door when no executable interaction exists in Endless. Automatic opening still works. Real pickups and Classic objective actions remain usable according to their current tap/hold, team, phase, range and relevant line-of-sight rules.
- FIRE remains available in normal active play in manual and optional auto-fire modes. New/unset preferences default to manual; explicit old preferences survive. A manual press cannot double-trigger with auto-fire. Preserve sniper quick-shot and exclusive direct-grenade ownership.
- WEAPON cycles through the existing weapons and knife. The same attack slot, with a knife icon, permits an intentional empty-space swing. No extra Knife control, Knife in MORE, default left FIRE or central ammo gesture.
- Bonus rings show earned progress/readiness or remaining active duration, using the existing UAV/Rage/Immortal rules. No invented cooldown.
- The clear look area, compact health/armor, passive ammo and touch footprints remain usable in new and saved layouts. Preserve current FOV/ADS, aiming and combat balance.
- Two-client preview and ordinary Solo/Family/Create/Join navigation remain sound; Options → Back retains the room connection/seat, and Leave → Main retains login in the same tab.

Use focused regression coverage, not an exhaustive cross-product of every state. Keep before/after scenes, camera, CSS viewport, render size and quality comparable. Prior #97 opacity evidence is a baseline reference, not a result for this candidate.

## Evidence and completion

Record the exact preview commit, client/server build and protocol. For physical results record iPhone model, iOS/Safari version, orientation, CSS/visual viewport and browser-chrome state, layout origin (old custom or new default), and H99-1…H99-5 results with evidence or a clear not-run/blocked reason. Keep personal account data and private layout identifiers out of public evidence.

Separate automated, emulated, physical-owner and subjective results. Screenshots alone cannot prove pointer behavior or thumb reach. A short owner report linked to the exact preview may supply physical evidence; do not invent telemetry the owner did not provide.

Keep #99 and its preview PR open pending stage 3 feedback and stage 4 adjustment. The night assignment authorizes a preview, not production activation of #99. Final merge/release follows the owner’s subsequent feedback and applicable authorization.
