# Experience production release

Cartridge-Strike 3 Experience went live on 30 November 2026. [Play on Pages](https://capstere.github.io/Cartridge-strike2/fps/) · [Private family room](https://cs2.capstere.com/room/JESPERS-ROOM)

GitHub [PR #79](https://github.com/capstere/Cartridge-strike2/pull/79) merged as `3bb067c4039f652a2325ef694f77f9412c792336`. Pages and the Pi use Git tree `ca7acd5794ab35c0163dcce7e71b678525d8c24d`, protocol 23 and runtime build `6e91b09c3366ce0291dffbb35bfde40a6f47f001ea35c373d2b5a0deb6566a8e`. The pinned Pi revision is `de1e3c00ddc1befaba055fef3693361d2d0cc153`. [Production identities](identity.json)

| Gate | Observed result |
| --- | --- |
| Hosted | All 14 [promotion regression jobs](https://github.com/capstere/Cartridge-strike2/actions/runs/46438852607) and all four [distribution gates](https://github.com/capstere/Cartridge-strike2/actions/runs/46438852470) passed on the promotion head. The main push unit and distribution checks passed. |
| Endurance | Both hosted archives were verified independently against their revisions and build. Integration ran 1,800.26 seconds and promotion ran 1,800.27 seconds. Each sustained ten clients through 30 reconnects, 20 seat replacements, and cleanup to zero rooms. [Integration](../integration/candidate-0447b56/integration-soak.json) · [Promotion](soak-promotion.json) |
| Pages | The [Pages deployment](https://github.com/capstere/Cartridge-strike2/actions/runs/46444648630) succeeded. Ordinary and revalidated responses matched the reviewed hashes on nine published routes. The 24 excluded paths returned 404 for both URL forms. [All 66 requests](pages.json) |
| Pi cutover | The pinned manager activated at an idle census and verified two public HTTPS/WSS SDK clients on Floor 5. Both moved, fired, reloaded, and left. The production game and tunnel remained active. [Activation](activation.json) |
| Live rendered play | Two independent Pi Chromium/V3D browsers used the actual public Pages entry and the named private endpoint. Family access and Options returned to the same room. Emulated touch reached and released authoritative Rush, fired and reloaded, scheduled game audio, and regained the same seat after its TCP tunnel was severed. Both browsers left normally. [Browser receipt](browser.json) |
| Live health | Two official SDK clients in an isolated private production room shared one nonlethal Compact Arena hit from 100 to 82 HP. Both observed the 4.5-second delay and 45 HP/s recovery to 100 within fixed-tick tolerance while the victim's controls were paused. [Authority receipt](authority-health.json) |

The Pi retains verified CS3 recovery revision `ea4467672af055c013380e7542be32cc1a32a27f` and the older CS2 release. The fresh schema-v5 backup and isolated restore verified the account data and the family settings round trip. Use the existing pinned manager to recover at an idle census. [Protected backup receipt](precutover-backup.json) · [Recovery guide](../../../BACKUP_AND_ROLLBACK.md)

The Windows and macOS results are hosted browser runs. The Pi rendered with native graphics and emulated touch. Physical Windows/Mac/phone feel and physical speaker or display latency remain unmeasured. [Hosted receipts](../integration/candidate-0447b56/hosted-browser.json) · [Exact flash recordings](../flash/README.md#exact-candidate-recapture)

The post-release follow-up on the published runtime adds the [saved private-character journey](saved-character/README.md) and the [continuous gameplay capture with sound and Riposte comparison](gameplay/README.md).
