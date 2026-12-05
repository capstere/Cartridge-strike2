# Cartridge-Strike 3 documentation

The Raspberry Pi serves the lighter mobile HUD from PR #97 at `b010ddd6`, build `ee299eb2`, protocol 26. The production receipt covers the public client and authority, returning-account play, emulated touch controls, saved data and the two-client rehearsal of the immediate #89 rollback. [Play](https://cs2.capstere.com/play/fps/) · [Production receipt](cartridge-strike-3/mobile-hud-light/production.json) · [Current handover](../HANDOVER.md) · [Project status](cartridge-strike-3/PROJECT_STATUS.md)

The four matched image pairs show the Clean HUD changes. Readability and touch feel on a physical handset remain open. [Task and images](cartridge-strike-3/mobile-hud-light/README.md) · [Unified app and save transfer guide](cartridge-strike-3/unified-app/README.md) · [Recovery guidance](cartridge-strike-3/BACKUP_AND_ROLLBACK.md)

**5 December night sequence.** [Codex Pi assignments](cartridge-strike-3/NIGHT_RUN_2026-12-05.md): reviewed #98 merge/publication, then a separate #99 playable preview awaiting physical iPhone feedback. [Five HUD acceptance checks](cartridge-strike-3/mobile-hud-controls/ACCEPTANCE.md). Prepared instructions are not a started task or a new release.

**5 December owner correction.** [Mobile HUD plan](cartridge-strike-3/mobile-hud-controls/PLAN.md), [current control/USE audit](cartridge-strike-3/mobile-hud-controls/CODE_AUDIT.md) and supplied icon/text references. Keep WEAPON and the existing equipped knife; no Knife in MORE or extra knife control. [Issue #99](https://github.com/capstere/Cartridge-strike2/issues/99) records confirmed choices 1A/2A: manual-first FIRE, optional auto-fire with the attack control still visible, contextual USE and unchanged automatic doors. Exact layout follows sharp-gameplay and physical iPhone preview feedback.

**Issue #98, revised scope.** [HE explosion and equipped-knife presentation](cartridge-strike-3/riposte-combat-polish/README.md), [corrected Codex prompt](cartridge-strike-3/riposte-combat-polish/CODEX_PROMPT.md), [source map](cartridge-strike-3/riposte-combat-polish/SOURCE_MAP.md) and [acceptance criteria](cartridge-strike-3/riposte-combat-polish/ACCEPTANCE.md). The former new quick-action contract is withdrawn. Planning changes do not activate a new Pi release.

The [original CS3 program](cartridge-strike-3/README.md) and [Experience upgrade](cartridge-strike-3/experience-upgrade/README.md) are completed release archives. New work follows Jesper's current feedback and starts from current main.

**Previous Pi release.** [PR #95](https://github.com/capstere/Cartridge-strike2/pull/95) merged issue #89's jump timing and crouch-jump, visible shot collision, bot fairness and Video diagnostics. The [reviewed preview and measurements](cartridge-strike-3/follow-up-89/README.md) and [merge review](cartridge-strike-3/follow-up-89/merge-review.json) identify the exact source and limits. #89 retained #88 as its rollback at the time of its release. The [mobile feel evidence](cartridge-strike-3/mobile-feel/STATUS.md) records the controls, grenades, minimap, movement audio and injury feedback published in #88. Physical-device testing and human listening remain open. The [combat and loading work](cartridge-strike-3/combat-readability/STATUS.md) was already published in #85; its original plan is not a new assignment.

---

# Cartridge-Strike 2 documentation archive

The current [handover](../HANDOVER.md) takes precedence over historical work queues below. The [November 9 FPS audit](playtest-audit/README.md) contains reproducible findings, hardware limitations and before/after screenshots.

| Area | References |
| --- | --- |
| Rendering and HUD | [Asset loading and memory](asset-memory/README.md) · [Measured optimization](measured-performance/README.md) · [Populated Endless profile](endless-profile/README.md) · [Render efficiency](render-efficiency.md) · [Detail efficiency](detail-efficiency.md) · [Focus HUD](focus-hud.md) · [Touch controls](mobile-controls.md) · [Mobile and CI reliability](mobile-ci/README.md) |
| Combat and objectives | [Floor 5 bot tactics](floor5-bot-tactics.md) · [Precision weapons](precision-pack.md) · [Reload Foley](reload-foley.md) · [Throwables](throwable-cartridges.md) · [Grenade awareness](grenade-awareness.md) · [Hostages](business-hostages.md) |
| Layout and traversal | [Level format decisions](level-project-decisions.md) · [Owner layout release](../OWNER_LAYOUT_RELEASE.md) · [Glass passages](glass-passages.md) · [Facility detail release](../FACILITY_DETAILS_RELEASE.md) |
| Floor 5 residents | [Living zombies, animation mapping and validation](zombies/gameplay.md) · [Danceman and round-start audio](danceman.md) |
| Floor 5 appearance | [Visual direction](floor5-visual-direction.md) · [Materials](floor5-material-pass.md) · [Curtains and finishes](floor5-curtains-finishes.md) · [Office finishes](office-finishes.md) · [Player-facing fiction](player-facing-fiction.md) |
| Assets and provenance | [FPS furniture](fps-furniture-library.md) · [GeneXpert models](genexpert-models.md) · [Onboard library](onboard-library.md) · [Model attribution](onboard-model-attribution.md) · [Restoration record](restore-onboard-13.md) · [Validation](restore-onboard-13-validation.md) · [Credits](../credits.html) |
| Multiplayer maps | [Kartval, kartregistret och reproducerbara prov](multiplayer/compact-arena/README.md) |
| Multiplayer foundation | [Pass 1 implementation, headless tests and framework decision](multiplayer/README.md) |
| Project history | [FPS-only release notes](../LOVABLE_CHANGES.md) · [October roadmap for the original project](roadmap.md) |
