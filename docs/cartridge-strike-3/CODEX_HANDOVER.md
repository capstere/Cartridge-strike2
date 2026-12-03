# Codex handover — start with the current release

Updated 3 December 2026. Read the root [HANDOVER.md](../../HANDOVER.md), [project status](PROJECT_STATUS.md), [unified app guide](unified-app/README.md) and [PR #88 Pi production receipt](mobile-feel/production.json) for current work.

PR #88 is running on the Pi with #85 retained for rollback. The original thirteen CS3 packages and all seven Experience packages are completed. Start new implementation from current `main` and Jesper's current feedback. The development branches named below are historical.

The retained [Experience plan](experience-upgrade/PLAN.md) explains earlier owner decisions. Its old separate-document/origin allowance is superseded by the full game's same-app navigation. Keep the coordination, saved-content and recovery requirements in [AGENTS.md](../../AGENTS.md).

## Historical instructions below

The following release identities, next steps and execution procedure are archived context for their original revisions. They are not the current work queue or a new release authorization.

## Original CS3 release and archived handover


All 13 development packages are VERIFIED. [Production release #72](https://github.com/capstere/Cartridge-strike2/pull/72) promoted the tested tree. The Pi runs revision `ea4467672af055c013380e7542be32cc1a32a27f`, protocol 22. The retained previous release is CS2 `8307e91118dba4fdca964012d2b0c247a40221fd`. Read the [production receipt](evidence/release/production/README.md) for live public and private verification, measured limits and the CS2 recovery route. No implementation package remains open.

**Owner authorization recorded.** Jesper approved PR #47 at `f1f36396`. Preparation merged at `5364240599164c0aee278bb0ac2a35d662c3a818`. The authorization covers development and eventual release after the documented gates. Resume from `develop/cartridge-strike-3` and the first eligible unfinished row in [tasks.json](tasks.json). Read [project status](PROJECT_STATUS.md) for current measurements and open checks.

Run `node docs/cartridge-strike-3/verify-program.mjs` after updating the manifest and status table. It lists the packages whose dependencies permit work and reports inconsistent status or dependency cycles. Open focused pull requests against `develop/cartridge-strike-3`. These run the full FPS regression workflow. The final release PR targets `main`.

## Earlier November 28 checkpoints

Start from the [current task states](PROJECT_STATUS.md). Verified packages are CS3-00, CS3-01, CS3-02, CS3-03, CS3-04, CS3-05, CS3-07. Preparation #47 and accounts #55 have merged. Keep the 02 performance investigation separate from physical display latency. The active Pi installation is CS2 revision 8307e911.

| Development PR | Evidence and next check |
| --- | --- |
| [#56 maps](https://github.com/capstere/Cartridge-strike2/pull/56) | Merged at 7e980312. Native four-map and graphics review and [nine corrected-head jobs](https://github.com/capstere/Cartridge-strike2/actions/runs/46133947108) passed. Start the eligible CS3-08 navigation package on cs3/08-navigation. |
| [#60 Floor 5](https://github.com/capstere/Cartridge-strike2/pull/60) | All 24 world and weapon image comparisons and 12 continuously running native action sequences passed. In four fresh Chromium compositor traces, keyboard presentation changed from 121.7 to 69.1 ms and emulated touch from 347.9 to 167.3 ms. These are single paired samples. The [16-capture reduction](evidence/rush/latency/input-delivery.md) found 60.3 ms of renderer time and 14.2 ms of simulation within the corrected 87.4 ms before touch dispatch. Browser routing and physical-phone timing remain open. Merged at dba7c40e after [all nine jobs](https://github.com/capstere/Cartridge-strike2/actions/runs/46132543306). Both parent manifests retained all 700 runtime paths. |
| [#59 operators](https://github.com/capstere/Cartridge-strike2/pull/59) | Desktop and emulated touch reproduced all four wardrobe/match images and sixteen directional images pixel for pixel on the integrated protocol 19 build. The [retained private Studio GLB](evidence/wardrobe/saved-character.json) rendered ten skinned meshes on each team, passed retry and incompatible-rig recovery, and generated zero uploads. Independent review passed. All [ten jobs on 0fa23549](https://github.com/capstere/Cartridge-strike2/actions/runs/46132263419) passed. Merged into development at 9e9da21a. CS3-03 subsequently passed final operator qualification in PR #61. The [wardrobe receipt](evidence/wardrobe/README.md) includes both native repetitions. |
| [#58 streaks](https://github.com/capstere/Cartridge-strike2/pull/58) | Merged at e67f32af following [ten successful jobs](https://github.com/capstere/Cartridge-strike2/actions/runs/46133071502). Two rendered players, native touch emulation, ten-seat UAV load, immutable reload intervals, foley and reconnect passed independent review. CS3-06 is active on cs3/06-mobile-input. |

The protocol 20 operator investigation measured the following first-use costs. The original missing reload cue followed a 2.333 s change in simulation time. Fresh two-client Pi runs measured visible first-sightline renders of 4.790 and 5.014 s in the two focus conditions. A stage-instrumented run attributed at least 5.1 s of a 5.219 s observer draw to synchronous WebGL program information queries during first use. Individual texture submissions peaked near 4 ms. The [cold baseline and diagnostic](https://github.com/capstere/Cartridge-strike2/tree/54898cd7eda6dba91b2733de070e7333882eda9a/docs/cartridge-strike-3/evidence/streaks/cold-sightline) are saved. A segmented real-rig preparation regained both reload cues and brought one observer trial down to 63 ms. Native review subsequently confirmed rotation and texture disposal using two live render contexts. The five-second admission cost and the first-HUD stall remain under measurement. The forced owner relocation also exposed a separate cold static-scene cost. Physical device timing requires separate evidence.

The [operator correction](https://github.com/capstere/Cartridge-strike2/pull/61) merged at 055b8875 with [ten passing jobs](https://github.com/capstere/Cartridge-strike2/actions/runs/46138855938). Final native and resource evidence is in [cold sightline](evidence/streaks/cold-sightline/README.md). CS3-09 is active on cs3/09-arsenal. CS3-06 and CS3-08 continue on their focused branches. Serialize native acceptance on the Pi.

The branch chain preserves overlapping generated contracts and their individual reviews. After each merge, reconcile status by package and compare all runtime files from each included parent. Physical-phone, speaker and subjective human balance evidence are still separate from Pi Chromium measurements. Production remains subject to CS3-12.

## Archived lead execution procedure
1. Read README, MASTER_PLAN, CURRENT_STATE_AUDIT, decisions, architecture, source matrix, all specifications, task DAG, existing root handover and deploy docs. Use English for player UI and new project documentation. No need to ask owner to repeat prior chats. Recheck current main and backup reference, production revision and exact repo/working tree; do not assume identical. Review any intervening changes. Verify existing CI and Pi CLI agent discovery, current processes and resource limits. 
2. Start CS3-00: private backup/restore rehearsal, fresh matched baselines, actual comparative reference/CS2 gameplay and code traces, rights/source pin, confirm interface contracts. If unable to reach Pi or devices, state precise blocker; do not fake tests. Do not change production yet.
3. Create CS3 integration branch from approved preparation merge. Follow tasks.json dependencies and package ownership. Lead delegates with specific worktree/files/tests; at most three delegated threads, one heavy Pi job. Use actual reference source functions before writing replacements, adapt r147 to current r180; preserve existing valuable implementations. If custom agent definitions unsupported, use same scopes sequentially.
4. Implement one playable vertical slice and verify before expanding. Use focused commits/PRs and independent reviewer. Run relevant existing and new tests, exact build hashes and real browser evidence. No placeholder-complete claims. Update docs/status/tasks per package; persist state before context resets. Continue independent work around blockers.
5. Complete all required workstreams, English UI, Rush, bonuses, quick join, secure persistence, maps and extensibility. Record any scope limitation and actual best viable alternative. Preserve existing games and family access. No mandatory PeerJS, no new permanent repo. Reassess if a feature needs larger refactor; record rationale and preserve compatibility.
6. Final package CS3-12: independent release review, full CI, physical-device status, migration/backups and rollback rehearsal, staging with separate state, public HTTPS/WSS two-client gameplay and room drain. Activate exact reviewed SHA using existing tooling only when authorized and all release gates pass. If release blocked, leave CS2 production active and report next action. Do not overwrite secrets, DNS or unrelated service.
7. Return owner one clear status: completed packages and evidence, open blockers, exact build/PRs, access instructions, rollback receipt and physical-device verification. Lead handles coordination, no repeated owner micromanagement.

All important decisions and baseline evidence are in this directory. Historical root HANDOVER remains valid for CS2 recovery. If user asks generic historical handover without explicit CS3 approval, respect gate.

For this revision, start with the [source inventory](SOURCE_REVIEW.md), the [16 screenshot states](UI_UX_SPECIFICATION.md) and the [five timed recordings](RECORDING_REVIEW.md). Fetch the recorded main revision independently of the prep ref. Use V4 for long-gun Rush and V1 for countdown/near-wall pose. Keep the evidence outside game assets. Verify every listed dependency is VERIFIED before opening a task. The first implementation deliverable after authorization is the CS3-00 baseline and restore receipt.

