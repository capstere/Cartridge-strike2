# Jump timing and crouch-jump

The comparison uses the #88 game in main `44d95b24` and the rendered candidate `07a2e433` (movement `3ca23bc3`, blocked slide press `fa64c70b`). The subsequent network correction is `03253b1a`. Both run at 60 Hz with the existing 5.4 m/s jump impulse and 18 m/s² gravity. Protocol 26 sends the physical press separately from its held level and replicates the two timing deadlines. A receiver can replay a landing from a snapshot captured after the press and before contact.

## Before and after

| Controlled input | #88 | Candidate |
| --- | --- | --- |
| Hold Ctrl and press Space on Floor 5 | Stayed on the floor | Rose 0.085 m on the first step, with 1.08 m capsule height and 5.1 m/s upward velocity |
| Toggle crouch with C and tap Space between fixed steps | Stayed on the floor | Jumped crouched, with the toggle still active |
| Tap and release the existing touch Jump button between simulation samples | Missed the tap | Jumped immediately and landed once |
| Show a crouched airborne opponent on Floor 5 | Standing jump clip, head bone 1.579 m above feet | Crouch clip, head bone 0.784 m above feet |
| Tap while descending from 0.18 m, then release | Landed and stayed grounded | Landed and jumped once on contact |
| Walk off a 2 m reference-map ledge, then press after 50 ms | Continued falling | Jumped once with the configured impulse |
| Release crouch below a 1.28 m table underside | Allowed standing through the tabletop | Kept the crouched capsule beneath the triangles, then stood after clearing the edge |

At fixed-step resolution, a press 116.7 ms before contact succeeds and 133.3 ms expires. After leaving support, 100 ms succeeds and 116.7 ms expires. The configured deadlines are 120 ms and 100 ms respectively. Jumping spends both deadlines. Holding Space through 75 steps and landing produced a single jump. A slide-jump keeps its standing-clearance test. After a grounded slide-jump hits an overhead obstruction, clearing the obstruction requires a fresh press.

## Verification

- On Raspberry Pi 5, Chromium 156.0.8078.79 rendered the actual Floor 5 Solo game. Playwright drove desktop Ctrl/Space and C/Space, then released Ctrl and toggled crouch with C. A touch-enabled Chromium viewport tapped the existing Jump button and released it before the next simulation step. The game launched once. The first-person camera remained 0.96 m above the crouched feet. A controlled airborne opponent was in the frustum, using the original authored rig. The browser reported zero page errors in both versions. [Rendered observations](jump-rendered.json)
- Shared simulation tests cover sampling above and below the fixed rate, late and expired edges, regular mid-air crouch, held and toggled posture, low headroom, jump and landing events, and the original slide and blocked slide-jump. They check the eye position and trace the shared hitbox above and just below the crouched head. The original male and female rigs each keep their crouched head pose in flight and return to the ordinary jump clip on release. The standing-to-crouched airborne animation transition follows one fixed tick.
- Two local Colyseus SDK clients joined a real Floor 5 room. A press and a release arrived in the same authority tick. Both clients received the pending deadline, the crouched upward pose and the same single jump event. Quiet input ticks preserved the held stance. Disabling controls cleared the waiting request for both seats. A second test compared an independently simulated client directly to authority through 12 unacknowledged input steps and SDK replay, including the contact tick. Height, position, vertical velocity and jump timing agreed.
- Lifecycle checks exercise Solo pause, death, respawn, deployment and Classic round changes. Network admission initializes fresh jump state, and the reconnect test covers rejection of a press carrying the previous control epoch.

Independent review reproduced a same-life pause race. A press at 0.09 m above the floor, falling at 2 m/s, left a pending jump in a snapshot taken before opening Options. After a quick resume, that late acknowledgement restored a deadline of 0.136667 s on the client while the authority held zero. The session now records the last sent input sequence and its SDK epoch at the control transition. It discards cleared movement requests from acknowledgements through that sequence. Newer inputs still replay and newer authoritative buffers still restore normally. With five neutral steps both simulations now land without jumping. With a fresh post-resume press both jump once, even when the press precedes the delayed acknowledgement.

All 53 scoped checks passed. Run them from the repository root with the following command.

```sh
node --import ./server/register-shared.mjs --test --test-concurrency=1 \
  src/fps/jump.test.mjs src/fps/rush.test.mjs src/fps/keyboard-bindings.test.mjs \
  tools/network-protocol.test.mjs server/test/jump.test.mjs server/test/direct-grenade-prediction.test.mjs \
  tools/operator-wardrobe.test.mjs
```

## Capsule-query cost

The Pi 5 measurement compared the #88 game with the shared movement implementation in `3ca23bc3`. It used Node 26.13.0 and the Floor 5 physics implementation on a controlled floor and tabletop. For each case the probe warmed for 10,000 calls, then took the median of seven 10,000-call batches. Standing movement now skips the extra clearance check. Trying to stand into a tabletop pays for checking its actual triangles.

| Operation | #88, µs/call | Candidate, µs/call |
| --- | ---: | ---: |
| Standing shared movement tick | 1.690 | 1.104 |
| Crouched to standing in open space | 0.439 | 0.324 |
| Crouched to standing under the tabletop | 0.771 | 1.236 |

To repeat, run `node --import ./server/register-shared.mjs --no-warnings /path/to/jump-cost.mjs` from each checkout. The fixture measures query cost and is independent of renderer frame time.

Physical phone, tablet and controller testing and subjective movement or audio feel remain unverified. Gamepad A was sampled automatically with a standard gamepad fixture.
