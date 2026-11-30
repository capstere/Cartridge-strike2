# Owner feedback — evidence and code map

Reviewed on 30 November 2026 against main `090fd3d0757649831c4659b694bd9772452fd9d3`. Jesper then selected the first/recommended answers to questions 1–22 and refined 23–24. [PLAN.md](PLAN.md#2-locked-owner-decisions) is the authoritative decision record for this assignment.

## Current-menu screenshot findings

All fourteen screenshots below were visually reviewed. Their original pixel dimensions are 2880×1800; this is image resolution, not a claim about CSS viewport or device pixel ratio. The originals remain in Jesper's ChatGPT project attachments and are not assumed to exist on the Pi. [owner-screenshots.json](owner-screenshots.json) identifies the exact reviewed files by hash. Do not publish these attachments as game assets.

The table is sufficient to reproduce the problems in the reviewed checkout. Capture the new phase's own before/after views from the real game at known CSS dimensions. Do not wait for the old chat or attachments to become available in a new Codex session.

| Owner screenshot | Observed issue | Required result |
| --- | --- | --- |
| MAIN-MENU.png | Huge left title, gold 3/Play, dominant right character, multiple header utilities and duplicate Options. | Centered blue composition; Play/Loadout/Options; restrained identity header and news footer. |
| PLAY.png | Three large cards clustered upper-left, extensive unused space, unavailable Public matches given prominence. | Centered Solo/With friends choice; hide unavailable public entry. |
| CLASSES.png | Left-heavy list/detail view, gold headings/selection, many locked slots, competing Equip and Open Solo setup actions. | Shared Loadout view; Classes/Outfits tabs, collapsed locked slots and context-aware return. |
| OPTIONS AND CONTROLS.png | Long mixed form; Match seed near the top; desktop/gamepad, gameplay and audio options intermixed. | Clear Game/Audio/Video/Controls categories and Advanced; consistent Back and readable form rows. |
| SOLO MATCH.png | Wide scattered columns and actions. FFA selected while roster/objective still says teams, 5v5 and bomb/defuse. | One coherent setup and validated mode-aware summary; actual participants; class chosen before Start. |
| START MATCH.png | An additional small left-side Choose your class/Deploy panel after setup, with distant cancel/return. | One ordinary pre-match class choice and one normal Start, with loading/cancellation retained. |
| PAUSED.png | Large settings wall beside Resume; a stretched Return to lobby area; excessive information. | A compact Resume/Options/Return to lobby view with settings one level deeper. |
| PROFILE.png | Local guest and Local operator cards repeat local-save explanation and different next actions. | One clear identity state and relevant actions in the shared shell. |
| PLAYER_PROFILE.png | Online profile uses different font/layout and a separate Private multiplayer return link. | Consistent presentation and safe contextual return while retaining real account origin/scope. |
| FAMILY ROOM.png | Separate generic form design, gold action/line, server invitation followed by a separate room password step. | Shared blue admission design, clear next step and preservation of legitimate access scopes. |
| QUICK JOIN.png | Opens the same family admission screen despite its generic name and global placement. | Family room first under Play/With friends, clear purpose, no competing header entry. |
| PRIVATE ROOMS.png | Different generic form design from game menus; gold action and explanatory admission text. | Shared shell and distinct Join/Create intentions; relevant fields only. |
| INVITATION CODE.png | Another wide sparse standalone form with gold Join room and weak return context. | Consistent join presentation and clear navigation/errors. |
| WHATS NEW.png | Left-aligned narrow cards with large empty screen, gold metadata and full utility header. | Readable centered news view reached through the footer. |

Browser/PWA title bars and address bars visible in some screenshots are browser chrome, not game UI defects.

## Source-to-work map

These are confirmed code observations at the reviewed revision, not new live-browser reproductions.

| Finding | Code entry points | Implementation concern |
| --- | --- | --- |
| Click-stack Back | [menu-navigation.mjs](../../../src/fps/menu-navigation.mjs), `go`, `previous`, `parentScreenURL` | Semantic hierarchy/return context, URL reconciliation and focus restoration. |
| Duplicate navigation | [index.html](../../../fps/index.html), [match-flow.mjs](../../../src/fps/match-flow.mjs) | Remove parallel Options/family entry and utility clutter without losing settings. |
| Conflicting palettes | [cs-theme.css](../../../ui/cs-theme.css), [routes.css](../../../fps/routes.css), [account.css](../../../fps/account.css) | Shared semantic color tokens; blue states across standalone documents. |
| Stale FFA team/bomb text | [lobby-stage.mjs](../../../src/fps/lobby-stage.mjs), `syncTeam`; [app.mjs](../../../src/fps/app.mjs), `updateMode`; [match-flow.mjs](../../../src/fps/match-flow.mjs), `snapshot`; Solo HTML | One setup configuration drives controls, summaries, briefing and actual start. |
| Repeated deployment and activation edge | [app.mjs](../../../src/fps/app.mjs), `launchMatch`, `deploymentOptions`; [match-flow.mjs](../../../src/fps/match-flow.mjs) | Preserve valid user-gesture handling, Classic equipment rules, cancellation and one real launch. |
| Split guest/online profiles | [account-profile.mjs](../../../src/fps/account-profile.mjs), [account.html](../../../fps/account.html), [network/menu.mjs](../../../src/fps/network/menu.mjs) | Shared presentation with honest origin/session boundaries and safe return. |
| Desktop Rush on X | [app.mjs](../../../src/fps/app.mjs), `input`; [rush.mjs](../../../src/fps/rush.mjs) | Change action binding/discoverability, reuse existing Rush/slide/fire buffering. |
| Transient damage, no passive HP recovery | [app.mjs](../../../src/fps/app.mjs), `presentViewEffects`; [game.mjs](../../../src/fps/game.mjs), step/damage; network projections | Compose HP-based effects and add one server-authoritative regen rule. `body-recovery.mjs` is collision recovery, not healing. |
| Missing UI click / old death vocal | [riposte-audio.mjs](../../../src/fps/riposte-audio.mjs), [action-audio.mjs](../../../src/fps/action-audio.mjs) | Direct click import plus correct damage/death/kill event mapping and mix. |
| Existing static batching and authored rig | [render-engine.mjs](../../../src/fps/render-engine.mjs), [character-library.mjs](../../../src/fps/character-library.mjs), [character-actors.mjs](../../../src/fps/character-actors.mjs) | Measure active runtime costs; preserve personal-content adapters and gameplay alignment. |

The core audio comparison used Git blob SHA-1 identities (including the Git blob header) against the uploaded reference's file bytes: 54 `riposte-*` and 18 `ffsl-*` files matched, 72 of 96 core audio files total. Map ambience in other directories was outside that count. File identity does not establish which events play them or how the complete mix sounds.

## Reference sources available in the repository

- [Riposte UI sounds](../../../frontline/source/src/05-audio.js): `UI_SND`, `sfxUi`, `sfxUiPlay`, `sfxDown`.
- [Riposte menu handling](../../../frontline/source/src/09e-menus.js): audio gesture initialization and activation hook. Its history stack must be adapted to the owner's new navigation contract.
- [Riposte shell](../../../frontline/source/shell.html): interaction timings, `.mbtn`, `scrIn`, panel transitions and reduced motion.
- [Riposte binds](../../../frontline/source/src/08a-binds.js), [player](../../../frontline/source/src/08-player.js), [controller](../../../frontline/source/src/07c-controller.js), [core presentation](../../../frontline/source/src/01-core.js): input, healing, movement and screen feedback.
- [NOTICE](../../../frontline/source/NOTICE.md) and [sound credits](../../../frontline/source/assets/sfx/credits.json): per-asset source requirements.
- [Existing reference review](../SOURCE_REVIEW.md) and [recording review](../RECORDING_REVIEW.md): version differences and historical scenario mapping.

Audit scope: screenshots, repository/source review and content identity checks. No new performance measurement, physical-device playtest or comprehensive listening session was performed while preparing this plan. Implementation evidence must be captured and described honestly.
