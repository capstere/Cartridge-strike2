# Bot fairness in issue #89

The shared Solo and authoritative bot controller now starts listening at the beginning of its current life, validates the target's current life before firing a cached burst, and restricts cover reservations to allies in team modes. The implementation uses the existing Yuka memory and decision loop.

## Floor 5 examples

Each case used the same prepared Floor 5 file and seed 42 against `44d95b24` and the candidate. The baseline uses the same gameplay and authority sources as production revision `42ecc1b5`. Solo used `Game.update`. The authority used the room's seat assignment and `AuthoritativeSimulation.tick`. The two simulations use their normal default difficulty. The focused cases isolate a few participants and stage specific positions and event times.

| Situation | Production source | Candidate |
| --- | --- | --- |
| A human fires on the other side of a partition just before the listening bot respawns | The new bot investigates `(25.928, 32.531)`, the exact origin of a sound emitted while it was dead, in Solo and on the server. | The new bot has no contact. A second shot from the same position after respawn starts an investigation in both simulations. Neither shot grants visual targeting. |
| The human dies during a bot's rifle burst in the C08 lane | The bot fires two more rounds in Solo and three on the server before its next decision. | Zero extra rounds in both. When the human respawns and returns to the lane, a fresh detection and the usual reaction delay precede the first shot. |
| A wounded FFA bot chooses a reachable shelter while a hidden opponent from the same roster reserves it | The bot moves its chosen cover point by 0.906 m solely because of the opponent's private reservation. | The point stays at `(33.972, 33.024)`. In team Endless/TDM, a real ally's reservation still shifts it by 0.906 m. The existing sightline, cover and capsule checks choose both points. |

## Investigated cases that passed on both versions

- **Loss of sight and last-known search.** The observer first sees the human at `(33.6, 24.5)`. An opaque partition cuts off a cached firing command immediately. The next decision releases the target and directs the bot toward the last sighting. A second silent move behind the partition does not change the stored location. At the inspected point the bot stops and looks. The existing Meltem test separately exercises actual travel to a remembered sound through a stair route.
- **Cover, route selection and objectives.** With an ally's reservation the bot selects a second sheltered, reachable point. Existing cases exercise separate Floor 5 lift approaches, a route change on a reported danger, clearance at a doorway, and wounded bots completing a cover move. A defender assigned to owned Domination point C stays within the point for 90 consecutive ticks in both simulations, with zero displacement. Local SDK Classic tests also run real server bot pickup, planting, defusing and physical hostage escort.
- **A new life and fair difficulty.** After a normal target respawn, sight and a fresh reaction delay already work when the human re-enters the lane. The candidate fired its first shot after 1.083 s in Solo and 0.867 s on the authority, for reaction delays of 1.035 s and 0.665 s in those encounters. The SDK test also checks Casual, Normal and Hard reaction and hit behaviour, room authority, reconnect, bot seat replacement and rematch.

The focused reproduction failed six times on the production source, once per defect per simulation. Six controls passed. The candidate passed all 12. The two existing navigation/tactics suites passed all 21 cases, and all five tests in the local SDK difficulty/Classic suites passed.

## Raspberry Pi cost

The load harness ran a scripted human plus nine native bots on all five maps, once per profile and revision. Each run advanced 900 fixed 60 Hz simulation ticks. Floor 5 used Classic, and the other four used Solo Endless or authoritative TDM. CPU time is Node process user plus system CPU during the tick loop. Bot update time uses a monotonic timer around each real controller update. Tick time includes the whole simulation step. All heavy jobs used the same exclusive Pi lock.

| Metric across the ten matched runs | Production source | Candidate |
| --- | ---: | ---: |
| Mean process CPU per simulation tick | 0.740 ms | 0.713 ms |
| Mean elapsed time per live bot update | 0.0259 ms | 0.0248 ms |
| Highest per-map p95 for all bot updates in one tick | 1.300 ms | 1.356 ms |
| Highest per-map p99 for the complete tick | 3.242 ms | 3.715 ms |
| Full ticks above 16.67 ms | 2 of 9,000 | 2 of 9,000 |
| Worst full tick | 24.449 ms | 23.818 ms |
| Shots before the bot's reaction time | 0 | 0 |

Every map/profile pair had the same p95 and p99 request-to-usable-path delay in both revisions. The slowest p99 was 45 ticks on Floor 5 Classic. Across all ten runs the scheduler admitted at most one new bot route search per tick. The measurements include warm-up inside each tick loop. Individual timing differences vary with the run and simulated actions.

A separate full-seat Floor 5 FFA run used one human and seven Solo bots or nine authoritative bots. The authority assigned seats with its normal respawn routine before the first timed tick. At seed 42, p95 request-to-usable-path was 127 ticks on Solo on both revisions, and 91 to 81 ticks on the authority. Each 900-tick run had one full tick over 16.67 ms. In that first pair mean CPU per tick rose from 1.998 to 2.355 ms on Solo and from 2.774 to 2.932 ms on the authority.

Repeating FFA with the candidate first at seeds 17, 42 and 93 produced mean CPU of 2.114 ms per tick for the production source and 2.148 ms for the candidate. Mean bot update time was 0.1613 to 0.1649 ms. Four of 5,400 full ticks exceeded 16.67 ms on the production source and three on the candidate. No bot fired early. FFA route waits remain a playtest limitation. The slowest per-run p99 was 166 ticks (2.77 s) before and after, though the simulation continued advancing and the scheduler admitted at most one new bot route search per tick.

The machine-readable measurements include per-map CPU, individual bot-update mean, aggregate bot time, full tick percentiles, route admission bounds, and overdue ticks. [Pi measurements](bots-performance.json)

## Reproduction

Run from the candidate checkout with the baseline and candidate available as separate working trees. The standard SDK suites require the locked dependencies in `server/`.

```sh
node --import ./server/register-shared.mjs --test --test-concurrency=1 \
  tools/bot-fairness.test.mjs tools/bot-navigation-budget.test.mjs tools/bot-tactics.test.mjs
(cd server && node --import ./register-shared.mjs --test --test-concurrency=1 \
  test/online-bot-difficulty.test.mjs test/online-classic.test.mjs)
for tree in "$BASE_TREE" "$CANDIDATE_TREE"; do
  node --import ./server/register-shared.mjs tools/bot-navigation-load.mjs \
    --root "$tree" --seeds 42 --ticks 900
  node --import ./server/register-shared.mjs tools/bot-navigation-load.mjs \
    --ffa --maps floor5-prepared --root "$tree" --seeds 17,42,93 --ticks 900
done
```

These are scripted fixed-step and local SDK observations. Physical-device performance, human judgement of bot behaviour, sound and multiplayer game feel require playtesting.
