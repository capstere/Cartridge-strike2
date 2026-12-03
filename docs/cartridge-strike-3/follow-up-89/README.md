# Issue #89 playable preview

The Raspberry Pi served the integrated preview at revision `ec07d6b2bbd8fd4c1476374574a8caf675a3c7f2`, build `2c9cd76801ae176e9f45437f8931a5db09f9c438ad4d10bf0fbf86d776862009`, protocol 26, on 3 December 2026. The public client matched the running authority. The integrated candidate merged through [PR #95](https://github.com/capstere/Cartridge-strike2/pull/95) at `fd9c254da32a5a70ddb41cd178783083ba8278c6` on 3 December 2026; focused PRs #91–#94 are also merged. Jesper accepted his playtest and explicitly authorized production activation on 3 December 2026. Pi activation and production verification are the next bounded task. [Approved release assignment](release-authorization.md) · [Merge review](merge-review.json). [Play the preview](https://surgeon-mit-scene-follow.trycloudflare.com/play/fps/) · [Browser, two-client and CI results](preview.json)

The preview has its own authority, local port, SQLite database, invite, family settings and Cloudflare Tunnel. Select Play → Solo to try it. Family and private rooms use preview credentials. The temporary hostname lasts for the lifetime of the preview connector. Production serves #88, build `5b4a5b97` and protocol 25. Its rollback points to #85. [Production game](https://cs2.capstere.com/play/fps/) · [#88 production receipt](../mobile-feel/production.json) · [Installed health monitor](../operations/health-monitor.json)

## What changed

| Area | On #88 | In the preview |
| --- | --- | --- |
| Jump | Ctrl+Space stayed grounded on Floor 5. A short press before landing was lost. | The player jumps with a 1.08 m crouched capsule. C keeps its toggle through landing. A press up to 120 ms before landing or 100 ms after leaving an edge can launch once. |
| Cover | A crouched shot under a Floor 5 desk stopped at 0.050 m in empty space. A shot missed the visible chair back. | The first shot meets the wall at 0.882 m. The chair back and Meltem chapel jambs stop shots on their visible surfaces. The shot proxies preserve the furniture footprint used for player movement. |
| Bots | A newly respawned bot investigated sounds from its prior life. A cached burst added two Solo shots or three authority shots at a dead target. A hidden FFA opponent's reservation moved a bot's choice of cover by 0.906 m. | The respawned bot hears new sounds, both bursts stop when the target dies, and only real allies reserve cover for each other. Difficulty settings retain their existing reaction delays. |
| Diagnostics | Options → Video had no graphics report. | Copy diagnostics provides an English report on demand. It records build and revision, map and mode, browser family, dimensions, both cameras, adaptive and actual pixel density, graphics settings and up to 120 recent frame samples. |

The controls included intact and broken glass viewed from both sides, wall corners, a doorway and a pier railing gap. Those shot decisions already agreed with the visible fixtures. Last-known-position search, allied cover reservations and objective holding also passed before and after the bot changes. The individual receipts identify the maps, seeds, cases and test commands. [Movement](https://github.com/capstere/Cartridge-strike2/blob/00c7452de9bb4895c7a458749a699284f4deff52/docs/cartridge-strike-3/follow-up-89/jump.md) · [Cover](https://github.com/capstere/Cartridge-strike2/blob/7f26717f95f224a57690a43eb40a228131610f4d/docs/cartridge-strike-3/follow-up-89/cover.md) · [Bots](https://github.com/capstere/Cartridge-strike2/blob/5fc11e648375389adffbda555148865281373d37/docs/cartridge-strike-3/follow-up-89/bots.md)

## Public play and review

Pi Chromium followed Main → Play → Solo → Endless → Deploy. Ctrl+Space and C then Space each produced one takeoff and landing, 11 rendered airborne frames and 0.765 m of rise. A separate controlled native V3D scene compared both poses of the same airborne opponent from one camera. The head was 1.576 m above the feet upright and 0.768 m crouched. The existing touch Jump control accepted one short emulated tap. [Upright](airborne-upright.png) · [Crouched](airborne-crouched.png)

Two independent SDK clients joined over public HTTPS/WSS, saw both players, moved, fired, reloaded and left. The browser copied diagnostics to the clipboard in Main and selected the full fallback text when clipboard access was unavailable in paused Solo. In the family room it retained the same socket, roster, class and document. The report excluded account names, invitation codes, tokens, private URLs and save contents. [Public measurements and sample reports](preview.json) · [Video diagnostics fallback](diagnostics.jpg)

The staged server supplies its Git revision in the game document response. A static export still reports its build and uses “unavailable” when its host supplies no revision. The ambient occlusion field records the saved setting. The Low renderer can make this effect unavailable.

Independent review reproduced a client-only jump when an acknowledgement from before a pause arrived after resuming. After the fix, the reviewer exercised delivery while paused, before sending the first new frame and after a fresh deliberate press. The old jump stayed cleared and the fresh input replayed correctly. The graphics report now labels its adaptive multiplier and measured buffer density separately. The reviewer also compared 176 shot-proxy centres against the rendered surfaces of rotated and mirrored older furniture. All four areas passed re-review on the integrated source.

On an earlier diagnostics-only head, the existing online-bonuses test timed out waiting for the visible Rage effect after reconnect. The same test passed on the Pi and the final diagnostics head passed the foundation job with its original assertions. [Earlier hosted run](https://github.com/capstere/Cartridge-strike2/actions/runs/47095108281/job/144213860700)

## Raspberry Pi cost and remaining playtests

On Floor 5 the p95 browser ray cost rose from 4.46 to 7.14 µs. Browser frame work under 112 extra rays per frame went from 8.00–8.50 to 8.40–10.20 ms. The authority stayed at 0.158–0.163 ms p95 per simulation step with seven extra hitscans. All 5,120 measured collision steps met the 16.67 ms budget: 2,560 baseline and 2,560 candidate steps. These were isolated CPU measurements with two human slots, no bots, no input and no transport; they do not establish sustained loaded-server timing or renderer frame rate. [Methods and per-map results](https://github.com/capstere/Cartridge-strike2/blob/7f26717f95f224a57690a43eb40a228131610f4d/docs/cartridge-strike-3/follow-up-89/cover.md)

Across five maps, average process CPU for the bot scenarios went from 0.740 to 0.713 ms per step. In the separate three-seed Floor 5 free-for-all comparison it went from 2.114 to 2.148 ms. Long FFA path waits persist, with the highest per-run p99 at 166 ticks (2.77 s) in both versions. Jesper has since reported a good playtest and accepted publication. His device, browser and exact cases were not recorded. Device-specific iPhone, Android and controller checks, handset performance and dedicated listening remain unverified. [Bot timings](https://github.com/capstere/Cartridge-strike2/blob/5fc11e648375389adffbda555148865281373d37/docs/cartridge-strike-3/follow-up-89/bots-performance.json)

## Reviewed GitHub heads

| Pull request | Verified head |
| --- | --- |
| [Graphics diagnostics #91](https://github.com/capstere/Cartridge-strike2/pull/91) | `a7f89356` |
| [Bot fairness #92](https://github.com/capstere/Cartridge-strike2/pull/92) | `5fc11e64` |
| [Movement and prediction #93](https://github.com/capstere/Cartridge-strike2/pull/93) | `00c7452d` |
| [Shot collision #94](https://github.com/capstere/Cartridge-strike2/pull/94) | `7f26717f` |
| [Integrated preview #95](https://github.com/capstere/Cartridge-strike2/pull/95) | `ec07d6b2` |

All 17 applicable hosted jobs passed on each of the five final heads. The optional soak, conditional Windows experience job and Pages publication job were skipped by their workflow conditions. The integrated commit includes the four focused heads as ancestors. The focused receipts also record local source identifiers used for measurement. The GitHub heads above contain the corresponding source and evidence. [Workflow runs for each verified head](preview.json)

## Merge review and next task

A fresh read-only source and evidence review covered final head `ec07d6b2bbd8fd4c1476374574a8caf675a3c7f2`, including the final jump acknowledgement and diagnostics corrections after earlier automatic GitHub review comments. It found no merge-blocking defect. The merge preserves the reviewed runtime and tests and adds the documentation/evidence commit already on main. [Review scope and check identities](merge-review.json)

The owner-authorized next task is [production activation and verification on the Pi](release-authorization.md), preserving current private state and rehearsing #88 as the immediate rollback. The health monitor must pass a natural timer invocation after activation. Record actual production and previous-release identities before starting another feature task. The dense-FFA route-wait follow-up stays separate. Its next baseline should use a published merged SHA; the existing focused performance receipts contain local intermediate source identifiers and are not fresh measurements of the final merged release.
