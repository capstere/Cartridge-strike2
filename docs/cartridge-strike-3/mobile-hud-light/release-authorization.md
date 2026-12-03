# Authorized Raspberry Pi release — issue #96 / PR #97

**Completed.** The Pi activated this release on 3 December 2026 at 23:16 UTC (4 December, 00:16 CET), and the post-release checks passed. #89 is the immediate rollback. [Production receipt](production.json)

## Decision and state at authorization

Jesper instructed ChatGPT to review Codex's delivery carefully and, if satisfactory, make it the new server version and push/merge it on GitHub. The independent source, visual/evidence and release reviews found no blocker. All 17 applicable CI jobs passed on the final PR head, with three conditional skips. **The review condition has been met and publication is authorized.** A further release-permission question is not required solely because the earlier preview handover deferred that decision.

[PR #97](https://github.com/capstere/Cartridge-strike2/pull/97) is merged. The merged Git tree is identical to the reviewed final head. This assignment completes Pi activation and verification; it does not restart implementation.

| Identity | Exact value |
| --- | --- |
| Release to stage and activate | `b010ddd6dd9c2d658db0dd4caea904c23da5c244` |
| Reviewed final PR head | `fdd3aa2d1e455594ef89ddbee354d49a1ce26f07` |
| Reviewed/merged Git tree | `65c05cddfc60192b68131920f6377446f44e8f4d` |
| Expected public client and authority build | `ee299eb268f8894b1e8ec73fa595f9c234ed27c5811e924b33f5dd273600018c` |
| Expected protocol | 26 |
| Last directly observed production release | #89, `fd9c254da32a5a70ddb41cd178783083ba8278c6` |
| Expected immediate rollback after activation | The retained #89 release above, build `2c9cd768`, protocol 26 |

Before this assignment, public HTTPS reads confirmed production #89 and the isolated preview at runtime `9836ae9c`, build `ee299eb2`. The review session has no Pi administrative connection and has **not** activated the release. A GitHub merge or Pages deployment does not establish Pi publication. [Merge review and observed identities](merge-review.json)

The approved concept and earlier #89 playtest are not a physical acceptance test of the implemented #96 build. Physical iPhone/Android readability and touch feel, native iOS text scaling and off-device recovery remain unverified. Keep these limits visible; do not invent device evidence or turn them into a new approval requirement contrary to the current release instruction.

## Execute on the Pi using the established release process

1. Read current `AGENTS.md`, `HANDOVER.md`, [backup and rollback guidance](../BACKUP_AND_ROLLBACK.md) and the [operator guide](../../../deploy/online/README.md). Recheck actual active/previous identities and any later deployment receipt. Preserve concurrent work. Use a focused detached checkout at the exact merge SHA above; later handover-only commits are not a different gameplay target.
2. Verify the candidate build/manifest and normal release gates. Preserve a fresh, consistent private account database backup, progression/loadouts, family settings, configuration and recovery material according to the existing procedure. Rehearse the retained #89 release from isolated state with two clients; do not expose private data in GitHub.
3. Stage from that exact checkout. `stage-release.sh` reads HEAD and takes no SHA argument:

   ```sh
   set -e
   test "$(git rev-parse HEAD)" = b010ddd6dd9c2d658db0dd4caea904c23da5c244
   bash deploy/pilot/stage-release.sh
   ```

   This installs the dependency-closed runtime and its pinned, root-owned management bundle. The separate `--export-to` mode is an isolated distribution export, not production activation.

4. Wait for a natural drain to zero connected players/rooms and reconnect reservations. Use the pinned manager's normal admission fence and occupancy checks; do not evict players or bypass the existing release checks.

   ```sh
   cs3_release_manager=/opt/cartridge-strike2-pilot/operations/b010ddd6dd9c2d658db0dd4caea904c23da5c244/deploy/online/manage.py
   sudo /usr/bin/python3 -I "$cs3_release_manager" status
   sudo /usr/bin/python3 -I "$cs3_release_manager" activate b010ddd6dd9c2d658db0dd4caea904c23da5c244
   sudo /usr/bin/python3 -I "$cs3_release_manager" verify
   ```

5. Verify the public entry `https://cs2.capstere.com/play/fps/`: release header, linked client assets and authority must match the expected release/build/protocol. Verify that an ordinary previously used browser profile upgrades from #89 without deleting its saved data. Check returning-account Solo, Family/Create/Join, Options → Back retaining the connection/seat, and Leave → signed-in Main in the same tab. Run the normal public two-client movement/fire/reload check.
6. Perform a focused production HUD smoke: Clean appearance, compact/expanded minimap, conditional FIRE, direct grenade preparation/release/cancel and camera drag, AIM dragging, crouch-jump, reload/weapon switch and a ready bonus. Confirm an inactive bonus passes camera input through and a bonus becoming ready under a held contact requires a fresh press. Preserve Full and a saved touch profile. Label emulated input honestly.
7. Confirm accounts, progression, loadouts and the current family settings against the fresh backup. Verify the retained #89 rollback identity and the stable health monitor, including a natural scheduled run reporting success for both authority and tunnel. Use the established rollback/resume procedure if activation or verification fails, preserving post-snapshot player data.

## Required completion record

- Add a sanitized `docs/cartridge-strike-3/mobile-hud-light/production.json` with the actual activation/verification times, active and previous SHAs, full build/protocol, client/authority agreement, occupancy handling, backup/restore checks, public gameplay/HUD checks, state preservation and health timer result.
- Update `HANDOVER.md`, `PROJECT_STATUS.md`, `docs/README.md`, this task's README and `BACKUP_AND_ROLLBACK.md` with the observed production/rollback state. Keep the earlier preview and merge receipts as history.
- Close issue #96 as completed after the authorized publication and its receipt are verified. Push the final documentation and report its CI result.
- Tell Jesper in Swedish what is actually live, the production link, exact release/build/protocol, rollback and any remaining physical-device limits. If a genuine operational blocker occurs, report the concrete blocker and completed steps; do not claim publication from a merge alone.

The scope is the reviewed lighter mobile HUD release. Do not combine it with new outfit colours, bot work or other feature changes.
