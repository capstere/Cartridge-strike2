# Issue 98 on the Raspberry Pi

## Baseline and acceptance thresholds

At preflight on 5 December 2026 the public client and local authority agreed on build `ee299eb268f8894b1e8ec73fa595f9c234ed27c5811e924b33f5dd273600018c`, protocol 26. The active installation was `b010ddd6dd9c2d658db0dd4caea904c23da5c244`, with `fd9c254da32a5a70ddb41cd178783083ba8278c6` in the previous slot. The initial local census returned zero players and rooms. The issue branch starts at main `3a512f123073408af24e5068d7860b3245424197`.

The performance comparison uses the same Pi, scene, actors, quality, drawing buffer and field of view on both builds. The following limits were selected before tuning.

| Measurement | Acceptance threshold |
| --- | --- |
| Warm individual HE or knife, p95 frame interval | At most 2 ms above the matched baseline |
| Four simultaneous HEs, p95 frame interval | At most 4 ms above the matched baseline |
| New frames over 50 ms attributable to the effect | Zero, with an idle control and repeats to investigate timing excursions |
| First live action | No new effect shader program after preparation |
| Repeated bursts and recovery | Fixed pool capacity, no growing geometry, material or texture count, and zero active effects after expiry |

Cold preparation and first live action timings are reported alongside warm distributions. Physical handset and controller feel and subjective listening require a real device or listener.

## Gameplay results

For the same inputs the production baseline and the candidate produced identical grenade trajectories, inventory debits, detonation events, AI hearing, blast damage and cover outcomes. The fixture also exercises a detonation in hand and an equipped-knife miss beyond reach. Its two output files had SHA-256 `c8ced13c0747aa3306929f6927bb34d0d8249c39906835ca8f4f569495c7ee15`. [Output](evidence/rules.json) · [Probe](evidence/rules-probe.mjs)

In five fixed-step Classic runs the accepted knife attacks occurred on ticks 14 and 50 at 60 Hz. A body hit dealt 45 damage on the accepted tick. Armour reduced the health loss to 30.6. A wall, range and an intervening teammate each prevented damage. Both firearms retained their ammunition. [Fixed-step results](evidence/knife-authority.json) · [Probe](evidence/knife-authority.mjs)

Run either probe with Node's `--import ./server/register-shared.mjs` from the checkout being compared. Pass that checkout's path as the final argument to `knife-authority.mjs`.
