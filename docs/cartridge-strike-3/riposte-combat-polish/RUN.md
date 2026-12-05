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

## Client and room verification

The GitHub candidate was `6c1b6998fb4d799af10317d277b9eed4615f6191`, tree `2932923ec87dc5ffda951e9a0dbcd5cf01d22135`, build `a1a8f1be44f5c77e4d4c940685c2e646346e6f17141cccf5f948f29bcf7291d9`, protocol 26. The comparison includes four matched clips, the raw native samples, visual landmarks, controlled late-smoke timing and reset counts. [Measured results and clips](evidence/README.md) · [Independent final review](independent-review.json)

Two independent clients played over the isolated public HTTPS/WSS origin. Both saw a single identical equipped-knife attack and HE detonation. Another room paired a rendered touch player with an independent observer. A manual swing had one prediction, one confirmation and one suppressed duplicate. An eligible automatic attack dealt 45 damage. A cloned delivery produced no second swing or HE. [Public two-client probe](evidence/preview-two-client.json) · [Rendered room](evidence/rendered-two-client.json)

Guest Solo used the ordinary public menu, WEAPON, FIRE and grenade control, then opened and closed the map and paused and resumed. The controlled Solo automatic case compared a target in range with the same target outside reach. A returning preview account signed in, played Solo, kept its seat through Options and Back in Family, Create and Join, and returned to main in the same tab. [Touch Solo](evidence/preview-touch.json) · [Automatic attacks](evidence/solo-auto.json) · [Room navigation](evidence/preview-navigation.json)

The isolated comparison build runs on its own authority, SQLite database and family file. Choose **Play → Solo**, then WEAPON twice from the primary and use FIRE. Manual fire can be selected in Options. Its temporary link is valid while the preview connector retains its hostname. The user units are `cs3-night98-authority.service` and `cs3-night98-connector.service`. The current origin is in `~/.local/state/cs3-night-preview-98/origin`. [Playable comparison build](https://pgp-overnight-prophet-isolation.trycloudflare.com/play/fps/)

## Production and recovery

The public deployment switched to `a6bbb9e221e081625929794ac116c6c9d4ad71a4` after a fresh backup and isolated two-client rehearsal of `b010ddd6dd9c2d658db0dd4caea904c23da5c244`. The manager fenced admission and observed zero players and rooms, including reconnect reservations. The staged package matched all 865 project files from the reviewed preview. The canonical client and authority agreed on build `a1a8f1be44f5c77e4d4c940685c2e646346e6f17141cccf5f948f29bcf7291d9`, protocol 26, and completed two independent public gameplay checks. The scheduled monitor observed HTTP 200 on both probes. [Production, preservation and recovery receipt](production.json) · [Rollback commands](../BACKUP_AND_ROLLBACK.md)

GitHub completed 17 applicable PR jobs with 3 conditional skips. The compared pull request head and merge have the same tree. Documentation commits preserve the identity of the installed runtime. [Hosted checks](https://github.com/capstere/Cartridge-strike2/pull/100/checks)
