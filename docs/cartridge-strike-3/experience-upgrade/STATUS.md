# Experience upgrade — current status

**30 November 2026. Integrated preview available on the Pi LAN. Release qualification continues.**

- Integration branch: `develop/cs3-experience-upgrade`.
- Reviewed base/main: `090fd3d0757649831c4659b694bd9772452fd9d3`.
- Reviewed base tree: `71064f0b042a9e9b6235903ac09d776d15d1369b`.
- All owner decisions Q01–Q24 are resolved in [PLAN.md](PLAN.md).
- Prepared head: `f3c6281b100e7628945f14c2d90022d62656f400`. Development uses a dedicated Pi worktree.
- The Pi continues serving CS3 `ea4467672af055c013380e7542be32cc1a32a27f` at protocol 22. [Baseline receipt](evidence/baseline/README.md).

| Package | State | Next action / evidence |
| --- | --- | --- |
| CS3X-00 Foundation | IMPLEMENTED | [PR #74](https://github.com/capstere/Cartridge-strike2/pull/74). Hosted distribution, Windows Chromium LAN and macOS WebKit LAN passed. The Mac gameplay job timed out on the baseline touch orientation transition. Only the failed job was rerun. [Run 46419125774](https://github.com/capstere/Cartridge-strike2/actions/runs/46419125774). |
| CS3X-01 Visible menu slice | IMPLEMENTED | [PR #75](https://github.com/capstere/Cartridge-strike2/pull/75). Desktop V3D displayed the new Main and truthful FFA setup. The integrated head reached Solo through one Start with pointer lock. Update the English journey on the published PR to exercise the new Loadout and closed Locked slots. |
| CS3X-02 Complete flows | IMPLEMENTED | Compact Pause and contextual Options, loadout tabs, locked slots, profile identity, room classes and blue admission. Independent review found Back/cold Retry, touch rotation, dialog Escape and asset policy issues. Follow-up commits address them. Final mounted seat and admission checks remain. |
| CS3X-03 Controls and health | IN PROGRESS | Versioned Shift/Ctrl/C/X, authoritative health, HP-based feedback and source-to-runtime hooks integrated. Protocol 23 and the requested Riposte flash behavior are implemented. Three full exposures captured a pixel-exact white screen. Reduced flash preserved scene detail. [Recorded gameplay](evidence/flash/README.md). Final hosted gates remain. |
| CS3X-04 Sound and motion | IN PROGRESS | Donor menu click, motion and combat cues integrated. [Event matrix](AUDIO.md). Riposte flash detonation and ring envelopes verified in Chromium PCM, including the quiet Reduced flash path. [Recorded gameplay](evidence/flash/README.md). Final hosted gates remain. |
| CS3X-05 Models | IMPLEMENTED | 36 focused tests and six native V3D runs. Ten warmed operators prepared in a median 84.3 ms versus 175.3 ms, with identical paired Floor 5 pixels. Saved rig parsed and was selected in-browser. Final normal rendered private-character deployment remains. [Model evidence](models/README.md). |
| CS3X-06 Review and release | IN PROGRESS | [Integrated preview and protected predecessor backup](evidence/integration/README.md). Fulfill flash, final review, hosted regression/distribution and both mandated soaks. Keep the working Pi release active through qualification. |

## Preparation review

Navigation, gameplay and audio/assets reviews informed this plan. The root review confirmed the current code paths, CI branch filters, input mappings, health rule absence, existing audio reuse and model batching. These are preparation findings, not completed implementation packages.

Final independent plan reviews of navigation/owner decisions and controls/health/authority found no blocking omissions or material contradictions. Local repository-relative links and the screenshot identity manifest were checked. No game test suite was run for this documentation-only preparation.

The owner supplied fourteen current menu screenshots. [OWNER_FEEDBACK.md](OWNER_FEEDBACK.md) records their findings and identities; source originals remain in the owner's project attachments. The repository carries the technical reference source and historical recording evidence. Reproduce before/after scenes from the actual checkout for this phase.

## Handoff discipline

For each package record its actual commit(s), passing checks, rendered evidence, review outcome and unresolved limits. Use IN PROGRESS / IMPLEMENTED / VERIFIED / BLOCKED as appropriate. Record the exact next step before pausing or changing sessions. Do not advance a package to VERIFIED from code inspection alone when its acceptance requires a browser or runtime observation.

The lead owns HTML, routes, shared patterns, `app.mjs`, CI and generated manifests. Controls own the versioned keyboard binding module and widget. Health owns the common simulation and damage presentation helper. Audio owns menu interactions, event routing and its source ledger. Those specialists work in separate Pi worktrees. One rendering or load-test job runs at a time.

The menu emits explicit route and Solo setup state. The app captures validated Solo configuration on Start; one launch flow owns cancellation, retry and real capture recovery. Shared keyboard definitions feed runtime and settings. Health and audio enter the render/simulation loop through their existing authority and event boundaries.

The frozen candidate is `50838e372bbae19f767bb1a8df5bacbc3035adb2` on [PR #77](https://github.com/capstere/Cartridge-strike2/pull/77). Build `dc06083c8fcdcdeefe6d1e615d7aa70764ebd0a1abe0ea92c23659b33ab650fd`, protocol 23. The Pi LAN preview on port 18640 now includes flash. The [candidate soak](https://github.com/capstere/Cartridge-strike2/actions/runs/46425567728), [regression](https://github.com/capstere/Cartridge-strike2/actions/runs/46425567798) and [distribution jobs](https://github.com/capstere/Cartridge-strike2/actions/runs/46425567808) are running.

Current next step: qualify exact PR #77 and verify the native saved-character and private-room journeys. Review its endurance archive, stage the pinned candidate and run the independent promotion gates only after integration is green. Production remains `ea446767` until the new gates pass.
