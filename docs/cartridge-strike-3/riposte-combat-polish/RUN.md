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
