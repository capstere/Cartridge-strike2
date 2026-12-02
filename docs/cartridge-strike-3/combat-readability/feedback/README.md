# Confirmed combat feedback

The same seeded Floor 5 Solo game supplied the before and after frames. The fixture positions the players and asks the game's damage system to resolve each event. The normal event listener, HUD, audio selection and renderer then present the result. The desktop viewport is 1120 × 630. The reduced-effects touch viewport is 844 × 390. Both use native Pi Chromium and Low quality with dynamic resolution disabled.

The comparison uses main `d161a12683beef50dd1e85b00eac786a95b000d9` and candidate `eb3f1b230395570920eb3c6ebb07ee180d5f9a6c`, public build `355e232001abe84010f9c115101e592852c37aae394bc9a764c047cf0ebc8f84`.

| Scene | Observed result |
| --- | --- |
| Body, head and elimination | The browser reported three different computed colors. The head marker has four arms and a label. Lethal hits add a ring. The game selects one confirmation from the accepted shot. |
| Three eliminations and an assist | Each elimination earned 100 session points. The assist brought the total to 335. The first streak became ready and the queue stayed at three entries. |
| Two attackers, a turn and recovery | Two damage directions rotated with the player. The player reached 29 HP with 12 armor. Recovery began after the authoritative delay. The arcs cleared. |
| Objective, low magazine and quick actions | Both widths retained the objective, aim point, low-ammo action, earned streak and killfeed. All three rewards stayed clear of the touch reload instruction. |
| Elimination and respawn | The recap named the attacker and the weapon. Skipping the replay exposed a three-second countdown. Touch input could not restart the timed match. Both surfaces returned with 100 HP, a new life and cleared rewards. |

During a connected match the private reward message carries the authority's value and event time. The HUD labels those awards as Match XP. The account result comes from ranked settlement. Session points use a separate counter. Hidden, repeated, stale and previous-life events are exercised by the presentation tests.

[Desktop before and after](desktop.jpg) · [Short touch landscape before and after](landscape.jpg) · [Head marker and mobile respawn recap](head-and-respawn.jpg) · [Main observations](before.json) · [Final candidate observations](after.json) · [Reproduction driver](../../../../tools/combat-feedback-browser.mjs)
