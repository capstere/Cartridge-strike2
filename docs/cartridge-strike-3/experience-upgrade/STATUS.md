# Experience upgrade — current status

**30 November 2026: plan prepared; implementation not started.**

- Integration branch: `develop/cs3-experience-upgrade`.
- Reviewed base/main: `090fd3d0757649831c4659b694bd9772452fd9d3`.
- Reviewed base tree: `71064f0b042a9e9b6235903ac09d776d15d1369b`.
- All owner decisions Q01–Q24 are resolved in [PLAN.md](PLAN.md).
- The documentation preparation contains no runtime, deployment, credential or production-state change.
- The previous release's runtime/physical-device evidence remains historical; this phase has no new live verification yet.

| Package | State | Next action / evidence |
| --- | --- | --- |
| CS3X-00 Foundation | READY TO START | After owner kickoff, verify working tree, refs and actual production; enable new-branch CI; capture reproducible baseline and assign file ownership. |
| CS3X-01 Visible menu slice | NOT STARTED | Build Main → Play → Solo/Loadout/Options with blue shell, correct Back and one normal Start. |
| CS3X-02 Complete flows | NOT STARTED | Apply shared shell/navigation to remaining menus, profiles, admission, private/family lobby and pause; correct mode-derived information. |
| CS3X-03 Controls and health | NOT STARTED | Shift/Ctrl/C/X bindings, migration, authoritative regeneration and HP-driven damage feedback. |
| CS3X-04 Sound and motion | NOT STARTED | Direct donor click/animations and complete event/mix audit with death replacement. |
| CS3X-05 Models | NOT STARTED | Bounded active-asset comparison and justified improvement; preserve future personal content. |
| CS3X-06 Review and release | NOT STARTED | Integrated acceptance, independent review, required CI/soak, recovery-ready staging and authorized release. |

## Preparation review

Navigation, gameplay and audio/assets reviews informed this plan. The root review confirmed the current code paths, CI branch filters, input mappings, health rule absence, existing audio reuse and model batching. These are preparation findings, not completed implementation packages.

Final independent plan reviews of navigation/owner decisions and controls/health/authority found no blocking omissions or material contradictions. Local repository-relative links and the screenshot identity manifest were checked. No game test suite was run for this documentation-only preparation.

The owner supplied fourteen current menu screenshots. [OWNER_FEEDBACK.md](OWNER_FEEDBACK.md) records their findings and identities; source originals remain in the owner's project attachments. The repository carries the technical reference source and historical recording evidence. Reproduce before/after scenes from the actual checkout for this phase.

## Handoff discipline

For each package record its actual commit(s), passing checks, rendered evidence, review outcome and unresolved limits. Use IN PROGRESS / IMPLEMENTED / VERIFIED / BLOCKED as appropriate. Record the exact next step before pausing or changing sessions. Do not advance a package to VERIFIED from code inspection alone when its acceptance requires a browser or runtime observation.

Current next step: send the [kickoff](README.md#ready-to-send-kickoff) to a new Codex chat using Astra High in the Pi development environment, then begin CS3X-00.
