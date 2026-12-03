# Issue #89 — owner acceptance and production activation

Recorded on 3 December 2026. The owner accepted the game and authorized this release. Pi activation and production verification have been completed. [Production receipt](production.json)

## Owner decision

Jesper reported that Codex had finished, that he had played the delivered game and that it was good. He explicitly requested that the latest versions be on the server and GitHub. This authorizes production activation of the already reviewed #89 release below. The device, browser and exact playtest cases were not specified, so this acceptance does not establish every physical-device, installation, controller or listening test.

No further owner publication decision is pending for this same approved build. Use the existing recovery and cutover procedure and report any actual technical blocker.

## Exact approved source

| Identity | Value |
| --- | --- |
| Integrated PR | [#95](https://github.com/capstere/Cartridge-strike2/pull/95), merged; focused #91–#94 also merged |
| Release commit | `fd9c254da32a5a70ddb41cd178783083ba8278c6` |
| Reviewed preview | `ec07d6b2bbd8fd4c1476374574a8caf675a3c7f2` |
| Expected build | `2c9cd76801ae176e9f45437f8931a5db09f9c438ad4d10bf0fbf86d776862009` |
| Expected protocol | 26 |
| Production before activation | #88, `42ecc1b5f0dbf115366f6eb9699c69a4163dc1ca`, build `5b4a5b97`, protocol 25 |
| Rollback before activation | #85, `65596ae1f38c38c414d46aae42d735334f8bdbbe`, protocol 24 |

The release runtime and tests match the reviewed preview. The merge's additional files and subsequent main commits are documentation/evidence. All 17 applicable jobs passed on each final PR head; the merge and handover push workflows also passed. [Merge review](merge-review.json) · [Preview evidence](README.md)

## External observation before activation

Read-only public HTTP checks on **2026-12-03 at 16:06–16:08 UTC** showed:

- [Production entry](https://cs2.capstere.com/play/fps/): HTTP 200, `Cache-Control: private, no-store`, Cloudflare `DYNAMIC`. Its HTML matched the recorded #88 client.
- The [build module linked by that HTML](https://cs2.capstere.com/play/shared/multiplayer/build.mjs?asset=5dbeba576691a857) still contained protocol **25** and build `5b4a5b97f35476dc078ee1ff69adc5fed311133dddc44d92ba1fdb12925f77e3`.
- The [preview](https://surgeon-mit-scene-follow.trycloudflare.com/play/fps/) exposed release `ec07d6b2bbd8fd4c1476374574a8caf675a3c7f2`; its build module contained protocol **26** and build `2c9cd76801ae176e9f45437f8931a5db09f9c438ad4d10bf0fbf86d776862009`.
- These reads did not sign in, create a room, inspect private state or verify current authority health/occupancy. They do not replace host-local release and service checks.

GitHub main already contains #89. The repository has no Pi activation job: its existing workflows run tests, export the private package for validation and publish GitHub Pages. Pi activation must run through the existing host-local release manager. This ChatGPT session has no configured Pi SSH/remote execution connection.

## Bounded task for Codex on the Pi

Read current AGENTS, HANDOVER, project status and [backup/rollback guidance](../BACKUP_AND_ROLLBACK.md). Refresh remote refs and actual Pi state. Preserve unrelated local work.

1. Stage the exact approved release commit using the existing distribution and pinned management tools. Verify the expected build and protocol against the reviewed source.
2. Make a fresh consistent private backup of accounts, progression, loadouts, family settings and necessary operator configuration. Rehearse #88 restoration in isolated state with two clients. Preserve the installed stable [health monitor](../operations/health-monitor.json).
3. Wait for active and reserved seats to drain naturally, then activate the client and authority together through the existing release manager. Retain production private state and the separation from preview data.
4. Verify the canonical HTTPS/WSS production address: matching client/server contract and normal cache update; returning-account Solo; Family/Create/Join; Options → Back retaining connection/seat/class/role; Leave → Main retaining sign-in and the same tab; two independent clients moving/firing/reloading.
5. Check Ctrl+Space and C+Space, crouched pose/landing and pause/resume; Copy diagnostics in Main, paused Solo and a room, including selectable fallback; and one representative corrected Floor 5 shot.
6. Verify both direct health probes and a **natural timer firing after activation**. Compare retained account/progression/loadout and family state with the backup. After successful activation, confirm **#88 as the immediate rollback** and retain #85 as an older recovery release.
7. Push a sanitized `follow-up-89/production.json` receipt and update HANDOVER, project status and the recovery guide with actual release identities, times, results and limitations. Run applicable checks for the resulting commits.

If deployment verification fails, use the existing guarded recovery procedure and report the observed failure. Keep the task scoped to activation, production verification and handover. Long FFA route waits remain a separate later implementation task.

Return a concise Swedish report with the production link, actual revision, build, protocol, rollback identity and receipt URL. Distinguish the owner's accepted playtest, automated/emulated checks and any physical-device checks actually performed.
