# Experience upgrade — acceptance

Use this matrix with [PLAN.md](PLAN.md). Record `PASS`, `FAIL` or `NOT RUN`, an exact candidate revision/build and a compact evidence reference. Tests may cover multiple related rows; do not create one shallow test per CSS declaration. A stated expectation is not a test result.

## Evidence environments

- **Primary:** Windows desktop, mouse/keyboard, Chromium/Edge/Chrome as actually available.
- **Secondary:** Mac desktop; record browser and real hardware or hosted runner. Use the existing macOS CI capabilities.
- **Responsive:** 1366×768 and 1440×900 desktop CSS viewports; a wide 1920×1080 view; approximately 390×844 portrait and 844×390 landscape touch layouts. Also check enlarged text/zoom for clipping.
- **Physical feel:** owner-accessible Windows/Mac and at least one physical phone when available. Label missing devices explicitly. Pi/native Linux rendering and emulated touch do not establish physical Windows/phone latency or speaker onset.
- **Network:** isolated staging with at least two independent clients and representative bots, then the existing authorized public endpoint check at release.

## A. First impression and layout

| ID | Required observation |
| --- | --- |
| UI-01 | Main has a centered balanced menu/character composition, subdued recognizable lab, Play as primary, Loadout and Options secondary, compact identity control and small footer news/credits. |
| UI-02 | General UI uses Cartridge blue. Inspect normal, hover, focus, active, selected, disabled and error states. No amber/gold general actions, focus rings or metadata; COUNTER ANALYSTS badges/swatches remain distinct. Changing team does not recolor the global shell. |
| UI-03 | Main/Play fit at 1366×768 and 1440×900 without scrolling. Wide screens do not strand content at one edge; narrow/mobile screens retain clear actions and touch targets without overlap or horizontal overflow. |
| UI-04 | Main, Play, Solo, Loadout, maps, Options, Profile, account/admission, private/family lobby, pause and News visibly share typography, spacing, buttons and return placement. |
| UI-05 | No same-screen duplicate Options/Quick join. Unavailable public matches are absent from navigation, including alternative/profile routes. Music/fullscreen are available in appropriate settings. |
| UI-06 | Classes and Outfits are Loadout tabs; locked slots are collapsed. Existing equipment, unlocks, appearance choices and saved compatible characters remain accessible. |
| UI-07 | Keyboard focus, reduced motion, optional-preview loading/error and readable contrast work. A long form scrolls coherently; a three-action pause does not become a stretched settings wall. |

Capture before/after at matching dimensions for Main, Play, Solo, Loadout, Options, private admission/Profile and pause. Add mobile comparison views and a short continuous navigation recording. Judge composition in the rendered game; stylesheet inspection alone does not satisfy UI-01–UI-04.

## B. Navigation and correct setup

| ID | Exercise and expected result |
| --- | --- |
| NAV-01 | Switch Profile/Options 30 times from Main: one game Back/Escape returns to Main. If the final UI exposes these as separate modal/tab contexts, exercise the equivalent state transitions and confirm no accumulated click chain. |
| NAV-02 | Switch Classes/Outfits tabs repeatedly: Back returns to the opener, not previous tabs. Solo → map picker → Back restores configuration and focus. |
| NAV-03 | Family/private lobby → Options → Back preserves room, seat, host status and choices without unnecessary reconnect. Profile document transitions use a correct authorized return path. |
| NAV-04 | Match → Pause → Options → Back → Resume returns to the same match. Escape closes the nearest dialog first, once per press. Online pause does not claim that the global match stopped. |
| NAV-05 | Direct links, ordinary reload and browser Back/Forward produce valid screens and no loop, blank view or automatic match restart. Cancelled/obsolete profile requests cannot repaint a newer screen. |
| FLOW-01 | Classic → FFA → Domination → Classic, plus Team Deathmatch/Endless when supported: controls, actual player/bot counts, objectives, equipment and briefing match the chosen configuration. FFA has no 5v5/allied roster/bomb wording. |
| FLOW-02 | Change compatible maps, reload saved selection and retry a failed load: no stale mode/map text or unsupported mode is started. Loading briefing uses the actual mode. |
| FLOW-03 | From normal Solo setup, choose class, activate Start once and reach play without another class/Deploy/normal Resume prompt. Classic economy remains correct. |
| FLOW-04 | Double-click/Enter generates one launch. Cancel or leave during load: late completion never starts a match. Retry retains selected settings. Background/capture failures provide recovery without duplicate launch. |
| FLOW-05 | Family room stays first under With friends. Join and Create show their relevant fields. First-time and remembered access, invalid code, sign-in/out and stable JESPERS-ROOM URL still work. Credentials/room permissions retain their established scopes. |

Test the actual mounted route controller and browser journeys, not just URL parsing helpers. Include a cold and a returning profile. Avoid using a fixture-only route that bypasses normal startup.

## C. Controls and combat feedback

| ID | Exercise and expected result |
| --- | --- |
| INPUT-01 | Windows W+Shift enters Rush; release recovers; Ctrl holds crouch; C toggles; crouch under valid Rush conditions slides; X sneaks. Visible tips match actual settings. |
| INPUT-02 | Rebind, save/reload and reset defaults. Existing intentional custom bindings are preserved where present; migrated old defaults are correct and conflicts understandable. |
| INPUT-03 | Hold/release/toggle interplay, pause, blur and refocus do not stick inputs. Verify Ctrl+W/browser shortcuts practically and ensure C works in ordinary windowed play. |
| INPUT-04 | Release Rush into ADS/fire, including a short buffered press: the intended accepted shot occurs exactly once. Preserve stale-input/life/weapon checks and no replayed shot after death/reconnect. |
| INPUT-05 | Mac, touch Run/joystick Rush and controller actions remain correct. Physical checks and emulation are separately identified. |
| HP-01 | With fixed simulation time, no healing before 4.5 seconds after received damage. Thereafter heal at 45 HP/s within one tick tolerance, capped at 100; preserve internal precision. |
| HP-02 | New accepted damage resets the waiting period. Armor-only accepted damage is handled deliberately; ignored/invulnerable events do not accidentally delay recovery. Armor itself never regenerates. |
| HP-03 | Damage/death resolves before healing for that tick. No lethal-hit rescue, dead-player healing or spontaneous respawn. New life/round/match resets state correctly. |
| HP-04 | Repeat for human and standard combat bot in every supported mode, explicitly including Classic and Team Deathmatch. Preserve independent special/neutral NPC rules. |
| HP-05 | Offline pause stops healing; online local pause does not stop authority time. Two clients converge on the same authoritative HP; client requests cannot manufacture healing. |
| FX-01 | Received hit gives immediate red feedback; low HP leaves a reference-close edge/pulse; actual regeneration fades it appropriately. The aim center remains usable. |
| FX-02 | Death/respawn, replay/spectator and map/round switches clear or retarget feedback correctly. Reduced-flash/motion settings work. |
| FLASH-01 | A fully exposed player sees the entire viewport become solid white after a real flash grenade. HUD, first-person weapon and world are hidden by the effect. Timestamped recorded frames show smoothly returning vision using the traced Riposte curve and timing. |
| FLASH-02 | Real Solo and replicated multiplayer hits give matching results for equivalent exposure. Include desktop and touch layouts, a partial/unexposed observer, and stale-life/reset boundaries. Record physical or emulated touch accurately. |
| FLASH-03 | Reduced flash produces the accessible lower-intensity visual and audio response while keeping the same authority rules. Record the effect in real play and compare both settings. |

Record one continuous first-person sequence: movement start/stop → Rush → slide → aim/fire after Rush → reload → received hit → low HP → recovery → death/respawn. Compare with the correctly identified reference version. Test with actual gameplay progressing throughout, not paused screenshots alone.

The published build has a [continuous take with game audio, a timestamped receipt and the scoped Riposte comparison](evidence/production/gameplay/README.md).

## D. Audio and animation

| ID | Required observation |
| --- | --- |
| AUDIO-01 | Direct donor menu click is audible on a normal valid first interaction, one sound per activation, consistent pitch. No mouse-hover sound carpet or doubled global/local handler sound. |
| AUDIO-02 | Button hover/focus/press and panel/screen transitions use the donor mechanisms with blue styling and reduced-motion behavior. Actions are immediate and hit targets stay stable. |
| AUDIO-03 | The event matrix covers every corresponding existing CS3 event with source, selected response, perspective, timing/mix and verification. Exceptions/Cartridge-only events are explicit; no accidental old fallback remains. |
| AUDIO-04 | Own hurt/death, remote body down and kill/headshot confirmation are distinct and correctly triggered. The generated old death vocal is replaced in the normal runtime path. |
| AUDIO-05 | Weapon/reload/movement/grenade/match sequences preserve simulation alignment and exactly-once online events; late asset decoding never replays stale events. |
| AUDIO-06 | Master/mute and category balance work before a match and after repeated menu → match → menu journeys. No growing active audio owners or new context per click. Representative mixed output is reviewed at comparable level. |
| AUDIO-07 | The real flash grenade detonation and victim ringing match the compatible Riposte timing and perspective. Compare the recording with the corresponding whiteout and recovery, including Reduced flash. |

## E. Models and personal content

| ID | Required observation |
| --- | --- |
| ASSET-01 | Current character plus at most two selected active assets have a documented keep/optimize/replace decision. Actual loading and matched repeated measurements support performance claims; screenshots support visual judgments. |
| ASSET-02 | A replacement, if chosen, handles required motions, held equipment, first-/third-person consistency, previews, headshot/death presentation and canonical collision/hit alignment. |
| ASSET-03 | An existing compatible saved private character survives reload/migration and still deploys. An incompatible record remains recoverable with clear feedback. No private content is silently deleted or uploaded. [Published saved-character journey](evidence/production/saved-character/README.md). |
| ASSET-04 | Future personal models have an identified adapter/descriptor for source, axes/scale, rig/clip mapping, anchors and appearance. A different supported rig does not require rewriting combat/network rules. Do not claim arbitrary new Meshy imports were implemented. |

## F. Integration and release

| ID | Required observation |
| --- | --- |
| RELEASE-01 | New-branch CI filters actually run the relevant Windows/macOS and regression/distribution jobs. Final soak runs on the reviewed candidate/promotion paths. Skipped checks are not counted as passing. |
| RELEASE-02 | Required build/catalog/protocol fingerprints, public/pilot export verification and affected regression tests pass. Source/reference media and private data are excluded from published runtime/precache. |
| RELEASE-03 | Existing CS3 browser state upgrades through ordinary reload; saved controls/content survive. Retain required older recovery checks. |
| RELEASE-04 | Independent review checks this matrix and actual rendered evidence. Every untested physical device/measurement is disclosed with its practical implication. |
| RELEASE-05 | Current CS3 backup/rollback target and compatible family/account recovery are verified as required by changed state. Exact candidate is staged without altering active matches. |
| RELEASE-06 | After owner-authorized safe cutover, actual Pages and private HTTPS/WSS two-client play pass, including family access, changed controls/health, sound, reconnect and leave. Record active build/revision and recovery target. |

## Short owner smoke when a physical device is not available to the agent

Provide a playable staging link and these steps without blocking unrelated implementation:

1. On Windows, open Main, Play, Loadout, Profile and Options; repeatedly switch and use Back. Confirm the layout is clear and return behavior predictable.
2. Select Solo → FFA and inspect its actual objective/participants. Select a class and start once.
3. Try W+Shift, Ctrl and C, then X in a normal window; release Rush into a shot. Report any browser shortcut or stuck control.
4. Take damage, move into safety, observe the red low-HP edge and HP returning after the wait. Check the death response in a separate life.
5. Pause → Options → Back → Resume; listen to menu and match feedback. Join the family room with another player if available.
6. Repeat the important navigation/control steps on Mac and touch steps on a phone. Record OS/browser/device and the observed issue, if any.

The lead must distinguish this owner observation from automated checks. Continue all available work and provide a precise blocker only if a material required outcome cannot be established.
