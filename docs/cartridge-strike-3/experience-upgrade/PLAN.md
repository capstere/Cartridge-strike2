# CS3 Experience upgrade — implementation plan

> **Historical plan, completed in the Experience release.** Start new work with [HANDOVER.md](../../../HANDOVER.md) and [current project status](../PROJECT_STATUS.md). Owner decisions below remain useful where not superseded by later feedback. Published [PR #82](https://github.com/capstere/Cartridge-strike2/pull/82#issuecomment-7324015446) requires account and private-room navigation inside the full game at `/play/fps/`; it supersedes the separate-document/origin allowance and hosting restriction in sections 4.1 and 4.3. Old branch names, kickoff instructions and package sequencing are not the next assignment.

## 1. Assignment and baseline

Owner: Jesper. Decisions confirmed on 30 November 2026 (Europe/Stockholm). Repository: `capstere/Cartridge-strike2`. Integration branch: `develop/cs3-experience-upgrade`.

The reviewed main is `090fd3d0757649831c4659b694bd9772452fd9d3`, Git tree `71064f0b042a9e9b6235903ac09d776d15d1369b`. Main remained at that revision when this plan was prepared; no open PR was returned by the repository check. The November 28 production receipt records Pi runtime `ea4467672af055c013380e7542be32cc1a32a27f`, protocol 22, and retained CS2 `8307e91118dba4fdca964012d2b0c247a40221fd`. These are recorded baselines, not a new live Pi measurement. Recheck the running service and current remote refs at execution time.

The original thirteen CS3 packages were released. This follow-up addresses owner-observed usability and feel gaps. Preserve their useful implementations and regression coverage. Do not restart the original task DAG, recreate the whole FPS, or equate historical green tests with approval of the current menus.

The job is to implement a substantial, coherent experience improvement. A color-only patch or a new design document is not completion. Work through CS3X-00–CS3X-06 and the acceptance matrix. Authorization for execution and gated release is supplied by the owner's launch instruction; the [kickoff](README.md#ready-to-send-kickoff) states it explicitly.

## 2. Locked owner decisions

"A on all questions except 23 and 24" means the first/recommended choice, including Yes in the Yes/No questions. These are requirements, not pending proposals.

| ID | Decision |
| --- | --- |
| Q01 | A centered overall composition containing menu and character side by side. |
| Q02 | A clear, restrained visual style with sharp forms and blue accents. |
| Q03 | A recognizable laboratory background, subdued behind readable controls. |
| Q04 | Keep a character in the main menu, with less visual dominance. |
| Q05 | One **Loadout** entry containing **Classes** and **Outfits** tabs. |
| Q06 | Open Profile through a compact name/avatar control in the header. |
| Q07 | **Family room** is the first option under **Play → With friends**. |
| Q08 | Hide unavailable **Public matches** from player navigation until usable. |
| Q09 | Put **What's new** in a small footer link. |
| Q10 | One coherent Solo setup with map, mode, class and Start Match. |
| Q11 | Select class before starting. The normal path has no second class/Deploy confirmation. |
| Q12 | Group locked class slots in a collapsed **Locked slots** section. |
| Q13 | The first pause view contains **Resume**, **Options**, **Return to lobby**. |
| Q14 | Put technical/uncommon settings such as Match seed under **Advanced**. |
| Q15 | Hold Shift for Rush. |
| Q16 | Hold Ctrl for crouch; C toggles crouch. Both support the existing contextual slide. |
| Q17 | Keep sneak/walk on X; allow rebinding. |
| Q18 | Reference-close red damage response and a persistent/pulsing low-HP edge. |
| Q19 | Start regeneration after 4.5 seconds without received damage, at 45 HP/s, capped at 100 HP. |
| Q20 | Regeneration applies in every supported mode, including Classic. |
| Q21 | Humans and standard combat bots follow the same regeneration rule. |
| Q22 | Regenerate HP only; armor remains separate. |
| Q23 | The owner has no attachment to the current Quaternius characters. Choose the simplest good solution now. A straightforward stylized/procedural replacement is welcome when it improves fluidity or visual coherence. Preserve the path to future personal models; current faces/models are not a protected requirement. |
| Q24 | Windows with mouse and keyboard is primary. Mac must also work; desktop and mobile must share a coherent design and functioning controls. |

Additional explicit owner requirements:

- Use Cartridge blue throughout general navigation. `#E4B55F`, `#E6BD6C`, `#DEA651` and similar amber/gold accents are exclusively COUNTER ANALYSTS team indicators. This applies to hover, focus, selection, labels, buttons and standalone account/admission pages.
- Remove duplicate navigation on the same screen. Back must not replay every Profile/Options click.
- Reuse Riposte's click sound and interaction animation mechanisms directly, adapted to Cartridge's palette.
- Map all corresponding game sound events to the intended Riposte sounds/behavior. Replace the unsatisfactory death response. Keep appropriate Cartridge-specific sounds only for events with no reference equivalent.
- Keep Cartridge's laboratory world, team identity, private multiplayer and personal-content direction. Implement reference mechanics through the existing authoritative architecture.
- Keep English player-facing UI, as in the existing project.

Routine details not listed here are for the lead to resolve consistently. Do not request another broad design interview. Ask only when a concrete missing fact or permission prevents safe completion; finish independent work first.

## 3. Evidence that makes this implementation necessary

See [OWNER_FEEDBACK.md](OWNER_FEEDBACK.md) for all fourteen reviewed screens and traceable source locations.

- `src/fps/menu-navigation.mjs` pushes history for each route and uses `history.back()` before its semantic parent. This explains repeated backward traversal.
- `fps/index.html` exposes Options both in the header and Main. The header also accumulates music, fullscreen, Profile and Quick join; Quick join currently means the family-room path.
- `ui/cs-theme.css` already defines Cartridge blues, but `fps/routes.css` and `fps/account.css` override general interactions with amber.
- Solo HTML, `lobby-stage.mjs::syncTeam`, `app.mjs::updateMode`, and `match-flow.mjs::snapshot` do not derive all summaries from one mode-aware configuration. FFA can show Classic team/bomb information.
- `app.mjs::input` maps desktop Rush to X and sneak to Shift. Rush itself is implemented and must be reused.
- Existing damage feedback is a short 0.55-second overlay. It does not provide the reference's persistent HP-dependent response. Passive health regeneration is absent from the reviewed common simulation.
- A content comparison found 72 of 96 files in `assets/fps/audio/` byte-identical to the uploaded Riposte assets. Menu `ui_click-1` and body-down `p_down` are missing from that set. Correct event wiring and mix are necessary alongside new imports.
- The renderer already batches static GLB geometry by material and spatial area. File origin/size alone does not establish a performance bottleneck.

Reference versions must remain explicit. The uploaded donor identifies as 5.6.0, earlier recordings include 5.20.1 behavior, and the existing Rush adapter names 5.6.1. Check the actual vendored functions and recorded scenarios; do not claim that all three are one identical release or that an untested online version was reviewed.

## 4. Target menu and navigation contract

### 4.1 Screen structure

| Screen/context | Main content and actions | Return behavior |
| --- | --- | --- |
| Main | Play (primary), Loadout, Options; compact Profile identity; What's new and Credits in footer. Balanced character beside menu. | Root. |
| Play | Solo and With friends. No unavailable public-match card. | Main. |
| With friends | Family room first, then Join room and Create room. | Play. |
| Solo | Map, mode, selected class/loadout, relevant match settings, accurate summary and one Start Match. | Play, preserving useful selections. |
| Map picker | Available compatible maps, actual preview and clear selected state. | Solo with settings and focus preserved. |
| Loadout | Classes / Outfits tabs; current selection, editing and preview. Locked slots collapsed. | Original opener: Main, Solo or lobby. |
| Profile | One clear identity/account state, statistics and relevant account actions. | Original safe game/menu context. |
| Options | Game / Audio / Video / Controls; Advanced for uncommon technical settings. | Original Main, Solo, lobby or pause context. |
| Pause | Resume / Options / Return to lobby. | Resume keeps the current match; Options returns to Pause. |
| News | Readable centered release notes with small metadata. | Main. |

**Historical scope, superseded by #82's [unified app contract](../unified-app/README.md):** Profile, account, invitation, family-room and ordinary private-lobby documents must use the same visual components and navigation language even where separate origins/pages remain necessary. Keep existing access scopes, remembered grants, stable family URL and account protections. Do not introduce a hosting/authentication migration to solve styling.

The main header should not contain a second Options, a second Play/family shortcut, or competing music/fullscreen buttons. Put music controls in Audio and fullscreen in Video. Keep a consistent contextual Back placement on subviews. Selected team must not recolor the global menu: Counter Analysts gold belongs to its swatch/badge/team roster only. Natural colors in world artwork are not navigation accents.

### 4.2 Layout and styling

Build one shared shell, spacing scale, type hierarchy, button family, form row, tab, dialog, focus and status treatment. Reuse the existing blue tokens and local typefaces. Consolidate conflicting declarations instead of adding another large override layer.

Use a centered content width of approximately 1120–1280 CSS px on large desktops, with responsive margins and readable left-aligned text within the composition. Treat this as an implementation starting point, not a reason to clip a smaller display. Main and Play should have no vertical scroll at 1366×768 or 1440×900 at normal zoom. Long editors/settings may scroll within a clearly bounded content area; title, Back and necessary action context must remain understandable.

Use visual hierarchy to keep one primary action per task. Do not stretch short forms or buttons across unused screen height. Keep the selected character supportive on Main and purposeful in Outfits/Solo. Downsize or rearrange the preview on narrow viewports before sacrificing controls. On mobile preserve the same terminology, blue palette and hierarchy while using an appropriate stacked/touch layout, safe areas and at least 44 CSS-px touch targets.

Menus must remain usable with keyboard focus, visible selected/disabled states, reduced motion, a slow/loading preview and a failed optional model. A preview failure must not silently replace an explicitly selected incompatible character with another; use the existing recovery/selection flow. General text and controls need adequate contrast, including blue buttons.

### 4.3 Back, Escape and browser history

Use semantic parent and return context as explicit navigation state. Opening Options from a lobby preserves the lobby; changing peer settings/profile views must not accumulate return steps. Loadout tab changes are within one screen. A dialog consumes Escape before the screen does; one keypress produces one navigation action.

Do not implement game Back as unqualified `history.back()`. Reconcile URL/deep-link state with browser Back/Forward so genuine page navigation still works. Restore focus to the opener, preserve applicable configuration, cancel obsolete requests, and prevent history loops. The existing donor stack is not itself the desired solution.

**Historical two-origin flow; see the [current app and migration guide](../unified-app/README.md):** GitHub Pages guest state and Pi account sessions have distinct origins. A visual unification must not pretend they share cookies or IndexedDB. Keep same-origin authenticated requests and existing generation/reset guards. When a document change is necessary, make the return destination and any reconnect explicit and use existing authorization. A simple Options visit from an active room should not disconnect its seat.

### 4.4 Solo configuration and one normal Start

Create or reuse one validated setup model containing map, mode, player count/bots, team when relevant, class/loadout and other supported host/solo choices. Render setup, loading briefing and match startup from that model. Map-specific narrative must not override the selected mode's real objective.

Switching Classic → FFA → Domination → Classic must immediately update team controls, roster, format, objectives, loadout availability and briefing. FFA must never claim 5v5, allied teammates or bomb/defuse. If a faction choice affects appearance only, label it accordingly. Display actual participant counts. Preserve map/mode capability checks and Classic's existing economy; selecting a class must not accidentally grant free Classic weapons.

Move class selection before Start. Normal launch is validated setup → one Start → loading/countdown → playable match. Do not replace the removed Deploy step with a routine second Resume click. `app.mjs::launchMatch` has a user-activation branch that currently can do that after async loading; address it deliberately. Prewarm needed assets where appropriate and initiate audio/mouse capture/fullscreen from supported user gestures. Browser-denied capture, a backgrounded tab or load error may need a recovery action, clearly presented as recovery rather than the ordinary flow. Never try to bypass browser gesture rules.

Double activation starts exactly one match. Cancel/failure/retry preserve choices and obsolete async completion cannot launch later. Apply consistent pre-match class selection to online flows while preserving real ready/host start rules and legitimate mid-match deployment/respawn rules. Do not remove a server-required ready transition merely to reduce clicks.

## 5. Input, damage, regeneration and feel

### 5.1 Controls

Create one action/binding definition used by runtime input, Options and help. Defaults: Shift hold Rush; Ctrl hold crouch; C toggle crouch; X hold sneak; preserve established other actions. Both crouch forms request the existing slide when its conditions are met. Do not build a second Rush or slide implementation.

Version stored bindings. Migrate old defaults and preserve intentional custom mappings where present. Detect and explain collisions. Define held/toggled crouch interaction so releasing Ctrl respects the intended toggle state; reset transient holds/edges safely on focus loss, pause and life/context changes. Display current bindings after remap and reload.

Validate actual Windows browser shortcuts, especially Ctrl+W while moving forward. Do not assume fullscreen or keyboard lock suppresses OS/browser shortcuts everywhere. C must remain a reliable crouch path in a normal browser window. Verify Mac separately; retain touch Run/joystick Rush, touch aiming/fire, controller actions and accessibility settings.

Preserve the existing action IDs, input epochs, life/weapon association, stale-input cancellation and exactly-once buffered fire through Rush recovery. A key change alone does not justify new network messages; examine actual compatibility requirements.

### 5.2 Authoritative health regeneration

Implement one common rule for alive humans and standard combat bots in every supported mode, including Classic and Team Deathmatch: after more than 4.5 simulation seconds since the last accepted damage, heal 45 HP per simulation second to a maximum of 100. Armor does not regenerate. Existing independent neutral/special-NPC rules must not be silently rewritten.

Use simulation time and `dt`, not wall time, render cadence or browser timers. Preserve enough HP precision internally. The server is authoritative online; the offline game uses the same rule. An accepted hit causing HP or armor loss resets the wait. An ignored/blocked event must not reset it accidentally. Define damage/death processing before regeneration so a lethal hit cannot be survived by healing earlier in the same tick.

Do not heal dead actors, respawn them, count healing as combat credit, or restore armor. Reset life-specific damage/regen state on respawn, new round and new match. Offline pause stops simulation and healing; one online player's menu does not stop the server. Respect existing invulnerability/killstreak behavior. Preserve ordinary maxima rather than lowering unrelated special-actor HP.

Existing replication carries HP and hurt state. Verify wire precision and compatibility/build fingerprints; change schema or protocol version only when the actual compatibility contract requires it. Regenerate required build/config/catalog hashes through the project tools. Do not accept client-reported healing.

### 5.3 Damage response and reference feel

Use one composed damage effect based on the latest received hit and current HP: an immediate red reaction, a persistent low-HP edge/pulse, and recovery as HP returns. Reuse donor curves/mechanisms where compatible. Preserve a clear center for aiming and honor reduced-flash/reduced-motion settings. Reset properly for death, respawn, spectator/replay transitions and map changes.

Compare movement start/stop, Rush entry/release, slide, ADS, the first accepted shot after Rush, recoil, weapon recovery and the full hit→low HP→heal/death sequence against the identified reference. Reuse existing movement/weapon springs, event timing and presentation layers. Tune a coherent small set of causes; do not globally multiply speed or rewrite networking to manufacture perceived pace. A movement-rule change must reach offline simulation, authority and prediction together.

Record real continuous gameplay sequences. A static sprint pose, a synthetic key flag or a single best latency pair does not prove the intended feel. Use Windows as the target client; Pi native rendering and hosted/emulated checks have their own evidence labels.

### 5.4 Flash grenade presentation

A fully effective flash grenade fills the entire affected player's viewport with solid white, including weapon view and HUD. Vision returns progressively and smoothly. Reuse the actual Riposte: Frontline rendering curve and timing from the checked-in donor wherever compatible. Record the source function and reference version used. Partial exposure, facing, distance and line-of-sight retain the authoritative flash rules. Solo and multiplayer must present the same flash curve from authoritative exposure and simulation time, including desktop and mobile.

Keep the existing Reduced flash option and its quieter/less intense experience. Its visual and audio alternatives must preserve accessibility without changing authoritative hit outcomes. Clear obsolete exposure on life, replay/spectator, map and match boundaries. Coordinate CS3X-03 with CS3X-04 so detonation, ringing and recovery agree with the actual flash seen by the victim and remain consistent across perspectives.

Capture actual uninterrupted rendered gameplay in Solo and a two-client multiplayer fixture. Keep timestamped frames or recordings showing solid-white onset, return of the scene, partial effects and Reduced flash. Include desktop and a touch layout. Describe the capture environment and whether touch was physical or emulated.

## 6. Audio and interaction animation

Use the actual donor implementations as the starting point:

- `frontline/source/src/05-audio.js`, `UI_SND`, `sfxUi`, `sfxUiPlay` and `sfxDown`.
- `frontline/source/src/09e-menus.js`, gesture-based audio initialization and common menu activation handling.
- `frontline/source/shell.html`, interaction tokens, `.mbtn`, `scrIn` and panel in/out transitions.
- `frontline/source/assets/sfx/credits.json`, `frontline/source/NOTICE.md` and existing project notices.

Menu click: use `ui/ui_click-1.mp3` directly, one consistent take without randomized pitch. Deduplicate global and local handlers so one real activation creates one sound. Mouse hover remains silent; keyboard/controller focus feedback and slider ticks are separately controlled as in the donor. Unlock audio through valid user gestures and retain reliable behavior before the first match and after returning to menus. Share master/mute settings; do not leak AudioContexts or leave menu audio dependent on a disposed match sound system.

Port the donor's stable button background/side-marker feedback, active state and short screen/panel transitions. Starting reference timings are 120/200/320 ms for interactions/screens and 220/160 ms for panel entry/exit. Recolor them blue. Never delay the action until an animation or sound finishes, animate the entire hit target away from the pointer, or require motion for understanding.

Create `evidence/audio-events.md` during implementation. Each row must state actual event/call site, present response, selected donor file or synthesis function, source/license, local/remote perspective, timing/level and verification. Cover menu, weapons/reload stages, movement, impact/material, player hurt/death/body down, kill/headshot, grenades, pickups, match signals, radio and atmosphere that actually occur in CS3. Do not add unused mechanics or preload hundreds of unrelated sounds merely to claim all files were imported.

Reuse the 72 already-identical core files and the existing positional/occlusion/event pipeline. Add the missing menu response and replace the current generated death vocal with the appropriate reference sequence. `p_down` is body-down feedback, not a substitute for every hurt, death or kill confirmation. Distinguish own damage/death, a remote body fall and a credited kill/headshot. Preserve exactly-once online audio and authoritative action timing.

Preload predictable sounds in bounded groups, with shared ownership and cleanup. Do not first fetch/decode a sound at its trigger or replay an old event when loading finishes. Review master/category volumes so music, radio, atmosphere and UI do not mask movement or weapon feedback. Record decoded output and listen to representative sequences where the environment supports it; state when only event/timing checks were possible.

The click and `p_down` have documented CC0 sources. Preserve per-file attribution for CC BY content. The donor NOTICE lists separate terms for original music, HIT_SAMPLE and baked Mixamo animations. Use already cleared equivalents for exceptions while pursuing the requested sound coverage; do not silently reintroduce excluded files or treat source-code MIT licensing as covering every asset. A narrow asset exception must not halt unrelated audio work.

## 7. Models and future personal characters

The owner explicitly permits replacement of the current default characters. Do not prioritize preserving their faces over a simpler, more coherent solution. Keep the laboratory/team identity and useful optional characters such as Dansmannen recognizable where relevant, while allowing straightforward stylization.

Bound this investigation to the current player-character path plus at most two assets that are actually loaded in representative scenes. Repository candidates include `Business_Man_Quaternius_Anims.glb` (about 10.18 MB), `assets/fps/Danceman/Danceman.glb` (about 5.74 MB), and `furniture-editor/library/models/fps/laboratory-drying-oven.glb` (about 1.30 MB). These sizes identify candidates, not established bottlenecks. Check current call sites, map conditions and actual requests before selecting them.

Compare the current asset with a sensible optimization and, if promising, one simple stylized/procedural alternative. Measure cold load/preparation, active render calls/materials and repeated frame-time distributions in the same scene and quality settings. Attribute memory counters correctly; renderer object counts are not memory bytes. Compare a candidate against CS3's own baseline, not against a smaller unrelated Riposte map. Include visible appearance and animation quality in the decision. Stop optional experiments once the evidence supports keep/optimize/replace; do not hold menu/audio delivery for a broad asset rewrite.

Implement a straightforward replacement when it provides a credible visual or measured runtime gain for proportionate effort. Record the chosen result and rejected alternative succinctly. A justified keep/optimize decision is valid; claiming a performance win from file size alone is not.

Preserve the existing content registry, stable IDs, saved private-character records and recovery route. Keep model source, scale/axes, rig/semantic animation mapping, equipment anchors, appearance/team data and first-person hints behind an explicit adapter/descriptor. A future personal model must be able to use a different compatible rig through an adapter rather than require changes to combat, account or network rules. Do not turn the current palette-only appearance example into a claim that arbitrary Meshy models already work.

If changing the default rig, retain the compatible legacy/private path and verify it. Ensure first-person hands/sleeves, held weapons, third-person motions, crouch/slide, death/headshot presentation, previews and hit/collision alignment remain coherent. Keep canonical gameplay dimensions and authority behavior unless a separately justified gameplay change is required. Cosmetic substitutions must not introduce a combat advantage or unauthorized upload.

This phase does not include a new character editor, automatic rigging service, a general Meshy import studio or wholesale map/model conversion. Deliver a concrete documented extension point and prove existing compatible personal content still survives and runs.

## 8. Execution packages and ownership

Use one lead, up to three bounded delegated threads and one writer per shared file. At most one heavy Pi job runs at a time. Separate worktrees for parallel changes; server production and private state stay outside development experiments. A specialist does not start other handover work or spawn further specialists.

| Package | Prerequisite | Work and acceptance result |
| --- | --- | --- |
| CS3X-00 Foundation | Owner kickoff | Verify refs/worktree/runtime; connect new branch to required CI; capture a reproducible current-menu baseline; establish shared navigation/setup/input/audio interfaces and file ownership. Reuse existing recovery evidence, refresh what changed. |
| CS3X-01 Visible menu slice | 00 | Implement shared blue shell and Main → Play → Solo/Loadout/Options/Back as a working slice. Include pre-start class selection and the normal single-Start path. Capture desktop/mobile views early and share the preview while continuing work. |
| CS3X-02 Complete surrounding flows | 01 | Apply the same system to map selection, profile/account/admission/private/family lobby, locked slots, news and three-action pause. Correct mode-derived information and return contexts across documents. |
| CS3X-03 Controls and health | 00; integrate on 01 | Natural configurable bindings, migration, existing Rush/slide, common authoritative regeneration and integrated damage/low-HP response and full-screen flash grenade recovery. Tune reference feel in real sequences. |
| CS3X-04 Sound and motion | 01; coordinate with 03 | Direct donor click/interaction reuse, complete audio-event matrix, death replacement, flash audio alignment, event timing and category mix across menu/match/return. |
| CS3X-05 Bounded model improvement | 01; coordinate with 03 | Measure selected active assets, implement justified simple optimization/replacement, preserve future personal-model adapter and existing private content. |
| CS3X-06 Integrated release | 02, 03, 04, 05 | Independent review, targeted plus required release checks, versioned exports/cache update, recovery-ready staging, owner-authorized production release and verified live journeys. |

The menu slice comes first as a visible outcome. Controls/audio work can proceed independently after interfaces and file ownership are agreed. The early preview is an information/feedback checkpoint, not a new mandatory design-approval wait. Continue with the locked choices unless the owner steers the work.

Suggested focused branches: `cs3x/00-foundation`, `cs3x/01-menu`, `cs3x/02-flows`, `cs3x/03-controls-health`, `cs3x/04-audio`, `cs3x/05-models`, `cs3x/06-release`, all targeting the new integration branch. Keep commits small enough to review and revert by concern. A serial implementation is acceptable when that is simpler; use the same package/evidence boundaries.

### Shared-file ownership

| Owner/scope | Primary files | Coordination |
| --- | --- | --- |
| UI/navigation | `fps/index.html`, menu/account/lobby CSS, `ui/cs-theme.css`, `menu-navigation.mjs`, `lobby-stage.mjs`, `match-flow.mjs`, profile/network menu views | Own the shared shell and navigation/setup presentation; coordinate account/server boundaries with lead. |
| Gameplay/input | common simulation/movement/Rush, input binding module, damage presentation | Own health/control rules and relevant server/client tests. |
| Audio/assets | audio modules, selected sound files, animation reuse, chosen model adapters/assets | Own audio matrix and model evidence; no overlapping UI/CSS edits without handoff. |
| Lead/integration | `app.mjs` integration points, generated build/catalog contracts, CI, release tooling/status | Serialize shared-file patches. Review integrated behavior rather than just cherry-picking independent green branches. |

All names above are scopes, not a requirement to create new agent definitions. Use existing project specialists when available. Assign exact paths and acceptance criteria before edits. Independent review must be performed by someone other than the author of the reviewed change where tools permit; do not invent a review receipt.

## 9. CI, verification and release

### 9.1 New branch must receive the existing gates

At the reviewed baseline, `.github/workflows/fps-regression.yml` and `release-distribution.yml` filter PR bases to `main` and `develop/cartridge-strike-3`. The soak workflow also names the old release/integration heads. A new integration branch does not automatically receive those checks.

CS3X-00 must add `develop/cs3-experience-upgrade` to the appropriate PR base filters and allow the final `cs3x/06-release` → new integration and new integration → `main` soak paths, preserving existing paths and same-repository checks. Keep the 30-minute soak for final candidate/promotion, not every cosmetic commit. Confirm an actual required run on the correct head; a skipped workflow is not a pass. Do not relax branch protection or remove test assertions to get green checks.

Use focused checks while iterating and the required existing regression/distribution/soak gates for release. Update tests that intentionally encode the old menu flow to assert the new behavior, not merely to tolerate missing UI. Avoid repeated full suites without a changed risk or gate. Read current workflow commands rather than guessing a root npm script; this repository has `server/package.json` and no root package.json at the baseline.

### 9.2 Meaningful evidence

[ACCEPTANCE.md](ACCEPTANCE.md) defines the concrete user journeys and simulation assertions. Keep before/after captures at matching viewports, short actual interaction/combat recordings and compact measured results. Include revision/build, device/OS/browser, map/mode, settings and input method. Label hosted Windows/macOS, Linux/Pi native, device emulation and physical hardware distinctly. Never represent a synthetic event or emulated touch run as physical input-to-photon or speaker-onset measurement.

Use the existing Windows/macOS hosted matrix for compatible browser journeys and extend affected scenarios. Windows desktop is primary, Mac secondary, and physical mobile feel should be checked when accessible. If a physical device is unavailable, complete all available implementation and verification, record exactly what is untested, and provide the playable preview plus the short manual smoke in ACCEPTANCE. Do not stop other packages just to wait for a device. A material unresolved control/gameplay defect blocks release; missing optional measurement must not be presented as a pass or silently turned into a new universal approval gate.

Capture a real matched baseline before behavior changes. Reuse unaffected November 28 evidence as historical context; refresh checks affected by new menus, health, audio, models and manifests. Passing a package means its specific criteria are supported, not that the owner is guaranteed to prefer every detail. Incorporate actual owner feedback whenever received.

### 9.3 Production and recovery

The launch prompt authorizes gated release. Use the existing immutable stage/pinned-manager process documented in [BACKUP_AND_ROLLBACK.md](../BACKUP_AND_ROLLBACK.md) and the [production receipt](../evidence/release/production/README.md). Do not hardcode historical instructions that say CS2 is still active. The previous working CS3 release is the ordinary rollback candidate for this upgrade; retain the older CS2 recovery path as well.

Before cutover, record current active/previous refs and take a consistent private backup of current account/family state using the established procedure. Verify candidate-specific recovery for any state change, especially input/settings migration. Keep backup data/secrets out of Git and public assets. Use isolated staging state/ports and preserve active players. A running live service is not a development checkout.

Regenerate manifests/compatibility hashes through existing tools and verify public/private exports. Review notes, owner uploads, donor source and private data must stay outside game distributions and service-worker precaches. Check upgrades from the currently released CS3 browser profile as well as required legacy recovery; the existing old CS2 cache fixture alone does not cover this follow-up.

Promote the exact reviewed candidate, subject to the existing branch checks and user's execution authorization. Activate the Pi only at a safe idle/drained point through the pinned manager. Verify actual public Pages routes and private HTTPS/WSS gameplay with two clients, family-room access, movement/Rush, shooting/reload, HP recovery, sound events, leave/reconnect and ordinary reload/cache behavior. If a gate fails, keep/restore the working release with the tested procedure and finish the precise correction. Never fabricate availability of host permissions or bypass an approval denial.

### 9.4 Completion and continuation

Update STATUS after each package with commit, evidence, reviewer/checks and next step. Preserve it before context compaction or handing off. Keep the original task manifest/status as historical release records; track this new phase separately. Do not use arbitrary percentage estimates.

Final response to Jesper: playable links; visible and gameplay changes; new default controls; actual Windows/Mac/mobile test coverage; remaining measured limits or blockers; PR/revision/build; production state and rollback target. If release is blocked, deliver the completed preview and one concrete next action. Do not describe a plan or skipped scenario as implemented/verified.

## 10. Existing commands and source entry points

Resolve current workflow versions and host prerequisites first. These are known repository entry points, not instructions to run every heavy command after every edit:

```sh
npm ci --prefix server --ignore-scripts
npm run build --prefix server
npm run build --prefix server -- --check
npm test --prefix server
node --experimental-loader ./tools/vendor-three-test-loader.mjs --test src/fps/*.test.mjs tools/*.test.mjs
node tools/verify-owner-runtime.mjs
node tools/runtime-distribution.mjs check
```

Build/test commands modify generated development artifacts only in the development worktree. Follow the repository's current Node/loader and browser setup from CI. Export public and pilot builds to new temporary directories with `tools/runtime-distribution.mjs`; use current release commands for staging. Do not overwrite a running release directory.

Relevant existing browser drivers include `tools/release-visual.mjs`, `tools/release-visual-cache.mjs`, `tools/custom-match-browser.mjs`, `tools/network-launch-browser.mjs`, `tools/multimap-recovery-browser.mjs` and `tools/appearance-browser.mjs`. Extend the relevant existing tests with the new acceptance cases; keep one authoritative test for each meaningful behavior.

Source guidance: [architecture](../ARCHITECTURE.md), [source review](../SOURCE_REVIEW.md), [content contracts](../CONTENT_PIPELINE.md), [appearance example and limitations](../content/appearance.md), [production receipt](../evidence/release/production/README.md). The old UI choices that conflict with the owner's November 30 decisions are superseded for this assignment; their technical compatibility and recovery constraints remain relevant.
