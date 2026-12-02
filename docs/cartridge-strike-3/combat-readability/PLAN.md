# CS3 combat readability and loading — next Codex assignment

Prepared **2 December 2026** from Jesper's feedback and a source audit. **State: READY FOR IMPLEMENTATION; no gameplay fix or new Pi release is claimed by this document.**

[Execution prompt](CODEX_PROMPT.md) · [Current handover](../../../HANDOVER.md) · [Project status](../PROJECT_STATUS.md)

## 1. Owner direction and intended result

Jesper wants a clear, polished loading screen so players understand that the game is preparing. He prefers actual preparation before control is handed over to a visibly stalled or incorrectly presented match.

He explicitly prefers Riposte's complete aiming, weapon handling and combat feedback. Replacing CS3's ordinary weapon models is authorized when that is the cleaner route. Implement a coherent donor-derived system rather than another small correction to the crosshair or a cosmetic loading timer.

The result must provide:

- Stable mobile proportions and a deliberate balance between image clarity and frame pacing.
- A loading screen that becomes visible before expensive work and tracks real preparation.
- Clear sightlines and consistent model, hands, ADS, recoil, firing, reloading and sound for the seven existing firearms.
- Readable hit/headshot/elimination feedback, incoming damage, rewards, killfeed, ammo and contextual death/respawn information.
- The Cartridge identity, existing game modes, server authority, accounts and same-app room journeys.

This supersedes the old source review's initial preference to retain the existing first-person weapon meshes and initial tuning. Its authority, provenance and compatibility boundaries still apply. The completed CS3/CS3X programs are history.

## 2. Evidence, versions and limits

| Item | Verified reference |
| --- | --- |
| CS3 source audited | cdba2d6a421f211233776bdd4ce7589e6e3002fa, main when this plan was prepared |
| Last recorded gameplay deployment | #82 at 6d2684f8e735480fceb6a79d83aa74a121a09b2b; see HANDOVER for build and recovery identities |
| Vendored donor tree | frontline/source at d7661a36d439a246464b0d1c060b5f19715ac7ea |
| Official public donor checked | BenDBSS/Riposte-Frontline-Source main at 31ca050d8ce59f4885c01a3237f68cdf186c9b60, labelled 5.6.0 |
| Donor boundary | The public source snapshot is not proof of parity with the latest hosted Riposte game or the separately supplied 5.20.1 recordings |
| Work performed for this plan | Source comparison, supplied screenshot review, repository/version checks; no native Pi benchmark, physical-phone reproduction or playable port |
| Implementation state | All work below is pending; historical tests are supporting context, not acceptance of this task |

The [import manifest][S-import], [source review][S-review], [donor README][D-readme] and [official source revision][D-upstream] identify the source. Keep the vendored donor pinned. Do not refresh the whole donor or import its generated standalone game into CS3.

### Owner screenshots

These are the three original images supplied for the 2 December report. They are reference observations, not matched benchmark captures. The exact runtime revision, graphics scale and viewport telemetry at capture are unknown. The first two use different modes/positions and must not be presented as a controlled comparison.

| Report | Original file / repository copy | Dimensions | SHA-256 |
| --- | --- | --- | --- |
| Wider, coarser mobile world | IMG_8665.png / [mobile-wide.png](reference/mobile-wide.png) | 2622 × 1206 | 5b7e73d6e5877ea8b77aef6062b045731e190daeebfdb30c7cebfa2f59e02baf |
| Owner's normal comparison | IMG_8666.png / [mobile-normal.png](reference/mobile-normal.png) | 2622 × 1206 | 97241d12a5e09acd41f80e55dd54c5edc91db58ed757008fb8dd230069a7c009 |
| Pulse SMG aiming obstruction | IMG_8651.jpeg / [pulse-smg-aim.jpeg](reference/pulse-smg-aim.jpeg) | 1536 × 706 | cfe014040d391a0f640231325c122b9f7e1a999c2e9408f92e070c4730406ffc |

### Confirmed findings versus hypotheses

| Finding | Evidence and implication |
| --- | --- |
| Mobile image quality changes automatically | Touch defaults to Low without a saved choice; dynamic resolution defaults on; mobile antialiasing is off. Low pixel ratio cap 0.78 can be multiplied by dynamic scale down to 0.55. This can create jagged edges, but does not prove the scale in an owner's screenshot. [Settings][S-settings], [renderer][S-render], [adaptive resolution][S-adaptive]. |
| Stretching is not explained by uniform resolution reduction | Both dimensions are scaled equally. A camera/canvas/viewport mismatch is the leading hypothesis, not a reproduced root cause. Engine resize uses innerWidth/innerHeight; the app's visualViewport listener only checks portrait/landscape. [Resize][S-resize], [orientation handling][S-orientation]. |
| A real loading UI already exists | match-flow.mjs supplies map/mode/team, status, Cancel and Retry. Its engineReady condition reads a hidden loading note, and it leaves once start hides the menu and shows HUD. These are not proof that every first-use GPU variant is warm. Extend this flow. [Existing loading][S-loading]. |
| A cold rendering problem is documented | Native Pi Floor 5 profiling found glass-pass program/uniform work; rejected prototypes still left about 1.9 seconds of stall. Those are the report's historical build measurements, not current-release measurements. [Pi profile][S-pi]. |
| Online preparation is currently ordered after admission in one path | Session sends admission ready after loadWorld; server can spawn/enable a TDM actor; app subsequently runs optional prepareSpawnFrame. It is Low/extension-specific, bounded, and errors are caught. Lengthening that overlay alone could leave an active player waiting. [Session][S-ready], [server admission][S-admission], [app preparation][S-prep], [optional warmup][S-warmup]. |
| Current ADS is centered but can obscure targets | Fixed sight markers are centered; the SMG marker is on a relatively thick block. Ordinary ADS leaves the HUD crosshair visible at a smaller size. Current tests verify marker alignment, not target visibility around it. [Sight alignment][S-sights], [sight geometry][S-sight-model], [ADS][S-ads], [existing test][S-sight-test]. |
| Hit feedback has conflicting ownership | Generic hit controls a short marker lifetime, CombatHUD controls type/label, and later hud.css forces the marker white. Replace/consolidate these owners; verify computed styles. [Marker styling][S-hit-style], [CombatHUD][S-combat-hud]. |
| Several requested effects already exist | Authoritative health recovery, damage-edge math, full/reduced flash, donor firearm/hurt/down/head/kill sounds and some recoil are already integrated. Extend the actual runtime paths and preserve their authority/lifecycle semantics. [Health][S-health], [damage][S-damage], [audio evidence][S-audio]. |

## 3. Implementation boundaries and defaults

- Start a fresh isolated worktree/branch from current main, suggested name cs3/riposte-combat-loading. Check open PRs and running versions first.
- The intended delivery is one coherent reviewable upgrade, with incremental commits/checkpoints for loading, weapons and combat HUD. Do not restart the old multi-package release program.
- Use the project specialists in AGENTS.md where useful. One writer owns overlapping renderer/app/weapon files; at most one heavy job runs at a time on the Pi.
- Port donor algorithms, procedural geometry, choreography, data and combat styling through CS3 adapters. Keep one Three runtime: CS3 r180. The donor uses r147 and global lexical state. Audit materials, color spaces, camera projection, scratch buffers and disposal.
- Preserve stable weapon/class/attachment IDs and compatible saved loadouts. Replacing the representation does not authorize deleting saves or resetting accounts.
- Implement donor-derived weapon behavior in the shared simulation when it affects valid actions, ammo, damage or shot direction. The server remains authoritative; Solo and multiplayer use the same rules.
- Preserve the economy, progression/reward accounting, armor, teams, modes/objectives, family access, custom characters and world collision. Any necessary weapon-rule change must have a recorded before/after mapping and matching prediction/server behavior.
- Keep current keyboard/touch/controller bindings and input ownership, with input-aware prompts. Preserve Rush, crouch/slide, buffered fire, reconnect and cancel behavior.
- Keep English UI, Cartridge-blue emphasis, existing team colors and red damage/warnings. Adapt donor headshot accent to Cartridge blue with shape/text distinctions; do not make general navigation amber.
- This task ends with a reviewed PR, runnable preview and honest evidence. Production activation is a separate release action under Jesper's current release instruction; an old kickoff is not authorization to replace the live Pi game.

## 4. Workstream A — actual readiness and stable mobile presentation

### Loading and preparation

Use the existing match-flow/loading UI as the single presentation owner for Solo and private-room preparation. Adopt the useful donor mechanisms from [09a-loading.js][D-load], [menuLoading][D-load-menu] and [GPU preparation][D-gpu]:

1. Paint the screen before heavy construction and yield between bounded preparation batches.
2. Show the selected map and short English stages tied to real work: Loading map, Preparing characters, Preparing weapons, Preparing visuals, Ready. Keep technical shader names in diagnostics.
3. Use completed-task/phase progress where known. Otherwise show an honest indeterminate stage. Do not invent an elapsed-time percentage or impose Riposte's artificial 900 ms minimum warm-load delay.
4. Define readiness explicitly for the current world revision, renderer/context, relevant graphics configuration, selected compatible character and weapon/attachment profile.
5. Prepare the selected spawn scene and first-use variants: actual glass transmission passes, the relevant skinned operators, selected first-person model/optics, shot lighting, required render targets and texture uploads. Compilation promises alone are insufficient where a real draw triggers more work.
6. Render the actual required first-use paths behind the screen, restoring render targets, viewports, scissor, layers, lights and materials. Invalidate readiness after relevant changes/context loss. Do not warm every unused map/weapon at every launch.
7. Show gameplay/control only when the current generation is ready. A cancelled, timed-out, replaced or disposed generation cannot mark another generation ready.
8. Preserve Cancel, Retry, account/class/model selection, hidden-document handling and single-launch ownership. Unavailable audio unlock must retain normal gesture-based browser behavior rather than deadlock readiness.

The [Pi profile][S-pi] names remaining cold glass/operator variants. Measure a fresh current baseline, then demonstrate that the work has moved before control. A prettier overlay is not acceptance of the cold-stall fix.

### Multiplayer readiness

Prepare required local visuals before admission ready where feasible. If a separate readiness phase is necessary, make it bounded and server-owned, with explicit protocol/schema compatibility and timeouts.

Do not confuse admission ready with lobby playerReady. Preserve worldRevision, room/life/control epoch and stale-completion guards. Do not add client-controlled invulnerability, indefinite seat reservations or a global pause.

An arriving brother must load independently while an existing JESPERS-ROOM match continues. Keep TDM join-in-progress, Classic next-round waiting, capacity/bot replacement and same-seat reconnect. Handle a host changing the map during loading and cancellation before or after a pending connection.

### Mobile aspect and clarity

Treat aspect correctness separately from image quality and loading:

- Record on dimension changes: inner and visual viewport sizes, actual canvas rectangle, backing buffer, both camera aspects, DPR, graphics quality and dynamic scale.
- Reproduce the wider frame or capture the mismatch before claiming its root cause. Do not infer it from jagged pixels alone.
- Synchronize the renderer, world camera, weapon camera and dependent render targets from one consistent measured surface. Cover resize, visualViewport changes, orientation settling, fullscreen, pageshow, background/resume and context restoration.
- Adapt [Riposte's viewport synchronization][D-viewport] and [lifecycle rechecks][D-viewport-events] to CS3. Do not blindly copy its iOS height heuristic.
- Resolution adaptation may change pixel density but must not change proportions or framing.
- Evaluate the Low/dynamic floor and edge quality with matched image/frame measurements. Do not blindly force full device DPR or switch off all adaptive quality.
- Keep the fix active after loading: browser chrome or rotation can change the viewport later.

## 5. Workstream B — a coherent Riposte-derived weapon system

### Selected replacement targets

Use the seven existing firearm IDs. These are chosen integration targets, not a claim that every current CS3 model, sound and stat already matches the donor.

| Stable CS3 ID | Donor target | Required representation |
| --- | --- | --- |
| p9 | M9 | Pistol model, sights/optics, hands, recoil, handling, correct eligible audio |
| p12 | USP | Same complete family; reconcile current generic pistol sound/profile |
| cr4 | M4A1 | Rifle model, sights/optics, two-hand choreography and associated profile |
| ar47 | AK-47 | Rifle model, sights/optics, magazine/bolt choreography and profile |
| smg | MP5 | Replace Pulse SMG's obstructive sight picture; match all presentation and mechanics |
| shotgun | M1014 | Shotgun sight/model, shell-by-shell loading behavior and appropriate firing/action sequence |
| sniper | L96 | Precision model and complete scope/bolt sequence, retaining functional magnification and clear aiming |

The [existing recoil mapping][S-recoil] supports most family correspondences. The donor [weapon definitions][D-defs] and model families specify the actual targets. Record final donor keys and parameter values in the implementation's weapon map before tuning.

Keep CS3 IDs and existing class/team eligibility. Seven coherent weapons are the scope; adding the donor's other firearms, unlock tree or economy is not required.

### Selected base profiles

Use these audited donor values as the base profile, then apply each retained CS3 attachment/perk exactly once. They are source values, not measured input latency or a claim of balanced CS3 time-to-kill.

| CS3 ID / donor key | Magazine / reserve | RPM | Tactical / empty reload | ADS response parameter | Current CS3 body damage → donor near / far |
| --- | --- | --- | --- | --- | --- |
| ar47 / ak47 | 30 / 120 | 600 | 2.50 / 3.00 s | 0.25 | 34 → 38 / 27 |
| cr4 / m4 | 30 / 150 | 780 | 2.10 / 2.60 s | 0.22 | 29 → 32 / 22 |
| smg / mp5 | 30 / 180 | 900 | 1.90 / 2.30 s | 0.17 | 18 → 28 / 15 |
| shotgun / m1014 | 8 / 32 | 240, semi-auto | 0.32 s start, 0.46 s per shell, 0.30 s end | 0.22 | 13 × 8 → (22 / 6) × 8 |
| sniper / l96 | 5 / 25 | 48, bolt | 3.00 / 3.40 s | 0.36 | 105 → 110 / 110 |
| p9 / m9 | 15 / 60 | 480, semi-auto | 1.45 / 1.75 s | 0.14 | 23 → 38 / 20 |
| p12 / usp | 12 / 60 | 420, semi-auto | 1.50 / 1.80 s | 0.15 | 29 → 44 / 24 |

Sources: [CS3 base definitions][S-defs], [donor base definitions][D-defs] and [donor action state machine][D-controller]. The ADS parameter drives a damped curve; it is not an exact animation-completion time. Read the actual range endpoints, head/leg multipliers and spread units from the pinned definitions/controller; do not reinterpret donor range endpoints as CS3's maximum trace range.

Knife, bazooka, mission bomb and Cartridge grenades remain necessary. Reuse donor knife/hand choreography where compatible; retain and integrate Cartridge-specific equipment and launcher presentation where there is no matching donor weapon. Explicitly document these supported exceptions. Do not remove an existing slot because it lacks a donor equivalent.

### Port the complete presentation chain

| Layer | Donor source family | CS3 integration requirement |
| --- | --- | --- |
| Geometry/materials and moving parts | 06j-modeles, 06jb-formes, 06k-modeles-base, 06l/06m/06n/06o/06oa model families | One registered factory per existing firearm, with consistent held/remote/dropped/preview identity and measured render cost |
| Hands/grips and view rig | 06c-models, 06f-hands, 06a-rig | Match wrist/grip/reload contacts; retain Cartridge sleeves, team/private-character appearance and compatible rigs |
| ADS/optics and FOV | 06-weapons, 06p-accessoires, 08-player | Import sightY/adsZ, relevant viewmodel FOV and optic masking/reticle behavior as a coherent camera/model setup |
| Motion and event response | 06-weapons, 06cy-ressorts, 07ca-recul, 07c-controller | ADS, movement, Rush/slide, recoil, landing, equip/inspect and interruptions use accepted simulation/action state |
| Reload and action choreography | 06d-reload, 06-weapons, 08-player | Actual tactical/empty reload, shell insertion, bolt/pump and hand transitions share timing with ammo/fire eligibility and foley |
| Muzzle, cases and impacts | 04-fx, 06-weapons, 09-game | Use final model transforms for cosmetics; authoritative eye/aim ray and collision still determine hits |
| Sound | 05-audio, 05a-sfx plus current CS3 audio adapters | Reconcile existing licensed banks with the selected model/action; avoid duplicate shots, hit confirmations or stale reload cues |

[Weapon choreography][D-weapons] · [Reload code][D-reload] · [Hands][D-hands] · [Optics][D-optics] · [Geometry][D-iron]

Default to the complete replacement for the seven firearm presentations. A small local tweak is not the requested outcome. If a donor dependency makes one selected family impractical, document the concrete blocker and retain a working supported representation while asking only about a genuine product tradeoff.

### Sightline and aiming requirements

- Use the donor's screen-proportioned thin/open iron sights and per-model sightline/depth, including the front post tip rather than an obscuring block on the aiming point.
- Treat geometry, camera FOV, distance, optic masks and reticle as one system. Copying 44 degrees alone into the existing camera/model would enlarge the weapon and is not a fix.
- Keep target visibility around the aiming point at low mobile render resolution and on desktop. Aim must help the player identify and follow a target.
- Hip-fire reticle spacing must reflect the implemented spread and world projection. Fade the normal crosshair when the weapon sight/optic takes over, using the donor transition as the baseline.
- Maintain a single correct relationship between visible aim, transmitted shot yaw/pitch and server rewind/hit ray, including recoil and any camera response. Do not move the HUD crosshair away from the actual firing direction.
- Keep Scout's functioning scope behavior during migration and verify the final L96 scope; do not regress it to the obstructed ordinary sight path.
- Include the applicable donor scope breathing/stabilization behavior and optic-specific presentation. Route any contextual breath action through the existing binding/input system; preserve Rush outside that context and provide a usable touch/controller path.
- Preserve current custom FOV/sensitivity and aiming input semantics, or migrate a changed setting explicitly without discarding saved choices.

### Gameplay rules and timing

A full weapon port includes supported behavior, not only appearance. The default decision is to adopt the seven selected donor base profiles, including firing cadence, magazine/reserve, ADS response, recoil/spread, tactical/empty reload, shell loading, bolt restrictions and the donor near/far damage and head/leg rules through the shared simulation. This is an intentional weapon-balance change and must be reported as such. Retain CS3's health/regeneration, armor, economy, difficulty, team and bonus systems around the new weapon profiles.

Before implementation, write a table of old and selected donor values, units and transition semantics. Include magazine/reserve, cadence, aim/movement spread, recoil, range/falloff, hit-zone treatment, reload stages and fire eligibility. Separate presentation tuning from rule changes.

Specific mismatches need implementation rather than animation tricks:

- CS3 currently fills a magazine at reload completion; donor magazine insertion and fire-unlock are separate moments, and some families use per-shell or bolt state.
- Donor falloff/hit-zone behavior cannot be implemented by changing only an unrelated headshot label. Apply the selected damage model once through shared authoritative damage, preserving CS3 armor, friendly-fire/difficulty/bonus rules. Define head/body/leg classification against the actual CS3 authoritative hit volumes and historical pose; do not use client mesh intersections as authority. Document any necessary adaptation instead of claiming byte-for-byte whole-engine parity.
- Network snapshots/action events must carry sufficient phase/state for observers, reconnect and late join. Version protocol/build contracts where required.
- Saved inventory/profile migration must preserve identity and legal selections, clamp changed capacities consistently and never silently grant or lose unrelated progression.
- Do not import donor client-predicted remote deaths, peer authority, account APIs or economy.

The implementation report must identify any donor behavior deliberately not adopted and why; do not claim full parity with an omitted firing/reload/scope path.

## 6. Workstream C — coordinated combat HUD and feedback

Extract the donor's combat presentation/helpers and relevant styling, not its full menu shell. Consolidate the current competing owners into a clear event-to-presentation path.

| Component | Adopt/adapt | CS3 contract |
| --- | --- | --- |
| Hip-fire / ADS reticle | Spread-responsive spacing, smooth transition, unobstructed optic/iron sight | Actual shared weapon spread and projection; one aiming point |
| Body/head/lethal hit marker | Animated four-arm marker, distinct shapes, lethal ring, donor lifetimes as baseline | Only confirmed hostile hit/lethal events; fix the white override and competing timer owners |
| Points/XP/medals | Small bounded queue near the sight, restrained animation | Real event numbers and labels; session points and account XP are different |
| Killfeed | Attacker, victim, weapon, headshot and local involvement; bounded count and fade | Authoritative kill events; safe text rendering; no duplicate history after reconnect |
| Incoming damage | Directional arcs, health-dependent red edges, gradual clearing, restrained camera response | Authoritative HP/hurt/life data; clear central view; reduced-motion/flash support |
| Health/armor | Compact readable health/recovery presentation | Keep both CS3 HP and armor; existing 4.5 s / 45 HP/s authority remains the source |
| Ammo/reload | Magazine/reserve, appropriate pips, low-ammo indication, contextual reload prompt | Actual inventory and staged reload; current binding/touch/gamepad glyph |
| Streaks | Compact readiness/active feedback | Existing UAV, Rage and Immortal only, with usable mobile activation and actual charge/duration |
| Death/respawn | Clear compact recap and truthful next action/timer | Existing killer/weapon/recap data, Classic waiting and authorized replay/respawn |

Use [donor HUD helpers][D-hud], [hit-marker styling][D-marker], [damage rendering][D-hurt] and [current CombatHUD][S-combat-hud] as starting points.

### Event and UI invariants

- Consume confirmed combat-hit, combat-medal, kill and reward events. Preserve eventId/match/round/world/life/controlEpoch validation and reset transient state on respawn, leave, rematch, reconnect and replay transitions.
- Keep immediate local shot cosmetics where already supported; they must not become invented hit/kill success.
- Never award success for misses, world impacts, friendly fire, hostages, self damage, immune or protected targets.
- Do not paste donor reward literals into account XP. Current session kill/assist points and persistent XP are distinct systems; render the actual event value with the correct label. [Session scoring][S-score], [account rewards][S-progression].
- Use authorized damage direction already supplied, or a deliberately scoped server event. Do not expose hidden opponent positions just to draw an arc.
- Resolve the marker's DOM/CSS/event ownership, not another cascade of overriding selectors.
- One event produces one intended sound and animation. Clear timers/queues/listeners and do not replay missed cues after stalls or muted/background intervals.
- Keep the central aiming area clear. Objective status, rewards, low ammo, streaks and damage can coincide; verify the combined layout on short landscape screens with safe areas and touch controls.
- Use color plus shape/text distinctions. General emphasis is Cartridge blue, body hit neutral, warnings/damage red; team identity retains its existing colors.
- Use current binding labels; remove hard-coded desktop-only reload instructions from touch/controller presentation.
- Preserve existing health recovery and full/reduced flash. Improve their presentation without restarting those completed mechanics.
- The donor's haptics or extra vehicle streaks are not required. Do not claim physical vibration/rumble support without a device run.

## 7. Audio, provenance and reusable code

Much of the eligible donor audio is already shipped, including firearm layers, hurt/down and head/elimination accents. Use the [current audio matrix][S-audio] and actual runtime call sites as the baseline. Reconcile model/action/sound choice and mix instead of reimporting the whole sound bank.

Keep the copied code's MIT notice. The [donor NOTICE][D-notice] explicitly separates branding, music, Mixamo soldier clips and some sounds from the code license. Preserve current replacements and exclusions. Use the per-recording credit ledger for any newly selected take and retain required attribution. The separately sourced HIT_SAMPLE is not made available by the code license; the current original body-hit replacement remains a supported option.

Do not add donor branding, official account/peer endpoints, missing restricted soldier animations or excluded music. FPS procedural hand/weapon choreography can be adapted while preserving existing character appearance and rigs.

There is no need to replace maps, all operators or the menu shell to complete this task. Procedural geometry is not an automatic performance win: measure draw calls, triangles, preparation time, frame pacing and disposal for the chosen weapon models.

## 8. Execution order and review

1. **Baseline and contracts.** Recheck remote main and active Pi identity. Record current cold/warm loading, weapon/ADS views and combined HUD. Finalize seven-weapon mapping, behavior migration and readiness contract. Do not spend the assignment recreating this audit.
2. **Loading and dimensions.** Implement real readiness/progress and viewport synchronization, preserving admission/cancel flows. Demonstrate the known cold-render path before claiming it fixed.
3. **Complete weapon slice, then all seven.** Establish one complete firearm path (Pulse SMG/MP5) covering model, ADS, server behavior, reload and audio; review it visually, then apply the established adapter to the other six. Finish the whole approved set, including special-item compatibility.
4. **Combat presentation.** Integrate the coherent HUD/damage/reward layer with actual confirmed events and input layouts.
5. **Integrated evidence and independent review.** Run focused checks for changed risks and the repository's applicable gates. Deliver a reviewable PR and preview from the exact tested commit.

Keep checkpoints in this directory with current progress, commands/results, source/target mapping and evidence. Use a concise STATUS.md during implementation. Record blocked items explicitly. Fix an evidenced defect instead of adding a broad unrelated redesign.

## 9. Acceptance and evidence

### Loading / mobile

- Matched native Pi fresh-browser baseline/candidate trials, same map/quality/scene and no screen recording during timing; include warm replay.
- Record time to loading-screen paint, time to control, largest frame gap and count of gaps over the existing report's 250 ms marker. Keep raw samples and exact build/browser/GPU identity.
- The documented multi-second cold compilation pause must not remain after control is enabled. Investigate post-ready gaps over 250 ms in the first-playable/first-weapon sequence and resolve those attributable to missed preparation; do not close the cold-stall issue with the same pause merely hidden later in a countdown.
- Separately record the visible loading journey and first ADS/fire/reload/switch. Do not use recorded timing as the only performance evidence.
- Exercise slow assets, failure, Cancel, Retry, map replacement, background/resume and context recovery. A cancelled generation never starts later; all resources and test rooms are released.
- In two rendered clients, one continues a family match while the other prepares and joins. No premature active exposure, forced lobby return or whole-room pause.
- Record viewport/canvas/camera dimensions through portrait/landscape, toolbar/fullscreen changes and return from background. Use the same 3D reference shape/camera to assess proportions.
- Physical iPhone/Android evidence is distinct from emulation. If physical reproduction is unavailable, retain that gap and do not mark the owner's stretched-frame report definitively resolved solely from a fixed-size emulator.

### Weapons / HUD

- A seven-row weapon checklist with model, iron sight/optic, ADS in/out, first shot, automatic/semi-auto behavior, recoil, tactical/empty reload, action interruption, equip, Rush/slide and remote representation.
- Side-by-side or consistently captured donor/candidate views for the seven mapped families. Align action, pose/target distance, FOV and dimensions; label version/device and any unmapped behavior.
- Target visibility at identical positions/distances under hip-fire, full ADS and transition, including low actual render resolution. Centerline math alone is insufficient.
- The visible aiming point agrees with the actual shot ray and hit result, including recoil, moving targets, obstruction and relevant optics.
- Server/Solo tests for accepted firing/reload phases, magazine/reserve conservation, shell/bolt behavior, interrupts and reconciled state. Reconnect and late observers see the correct action.
- Before/after damage and shots-to-kill cases for near/far distances, head/body/legs, armor and current difficulty/bonus modifiers, including pellets and attachments. Confirm that weapon bonuses, armor and donor multipliers are not applied twice.
- Controlled body/head/kill/assist sequence, multiple incoming directions while turning, low health and recovery, low ammo, objective plus streak-ready, death/respawn and normal/reduced effects.
- No invented or duplicate hit/kill/XP confirmation. Displayed rewards reconcile to the relevant authoritative records and lifetime.
- Desktop mouse/keyboard, hosted browser targets and mobile touch layouts are labelled accurately; preserve safe areas, aim-drag and multi-touch ownership.
- Compare frame pacing/render cost at matched resolution and verify bounded DOM/effect queues and disposal over repeated matches. Do not hide regressions by lowering only the candidate's resolution.

Use existing tools/tests where relevant: match-flow-browser, saved-character-browser, unified-app-browser, network-family-browser, network-spawn-profile, bonus-cold-cancel, mobile-reliability-browser, view-arms-capture, recoil-autofire, reload-foley, experience-audio/flash and family/deployment server tests. Adapt targeted checks for the new contracts; do not just assert the implementation's own chosen constants.

### Final handover

Provide the PR and exact candidate commit/build, preview, concise before/after video/screenshots, actual executed tests and measurements, independent review findings, unresolved limitations and the specific production/recovery state. Update root HANDOVER and PROJECT_STATUS only with verified outcomes. A new documentation commit is not a Pi deployment.

## 10. What to ask Jesper

The direction, seven-weapon replacement, loading screen and combat-HUD scope are decided. Do not request reconfirmation for these or for routine adapter choices.

Ask a short, concrete question only if there is a genuine unresolved product conflict, unavailable reference needed to reproduce a specific claimed behavior, or an access/asset issue with no suitable supported fallback. Continue independent work while that question is open. Never turn an untested hypothesis or unavailable physical-device result into a success claim.


## Source links pinned to the audit

[S-import]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/frontline/import-manifest.json
[S-review]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/docs/cartridge-strike-3/SOURCE_REVIEW.md
[D-readme]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/frontline/source/README.md#L3-L9
[D-upstream]: https://github.com/BenDBSS/Riposte-Frontline-Source/tree/31ca050d8ce59f4885c01a3237f68cdf186c9b60
[S-settings]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/src/fps/app.mjs#L63-L71
[S-render]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/src/fps/render-engine.mjs#L35-L45
[S-adaptive]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/src/fps/adaptive-resolution.mjs
[S-resize]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/src/fps/render-engine.mjs#L140
[S-orientation]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/src/fps/app.mjs#L1189-L1202
[S-loading]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/src/fps/match-flow.mjs#L67-L159
[S-pi]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/docs/cartridge-strike-3/menu-account-polish/PI_FIRST_MATCH.md
[S-ready]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/src/fps/network/session.mjs#L331-L368
[S-admission]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/server/network-room.mjs#L77-L107
[S-prep]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/src/fps/app.mjs#L669-L680
[S-warmup]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/src/fps/render.mjs#L235-L314
[S-sights]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/src/fps/models.mjs#L28-L42
[S-sight-model]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/src/fps/model-primitives.mjs#L217-L227
[S-ads]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/src/fps/tactical-controls.mjs#L192-L207
[S-sight-test]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/src/fps/view-grips.test.mjs#L171-L189
[S-hit-style]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/fps/hud.css#L75-L77
[S-combat-hud]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/src/fps/combat-hud.mjs
[S-health]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/src/fps/health.mjs
[S-damage]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/src/fps/damage-feedback.mjs
[S-audio]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/docs/cartridge-strike-3/experience-upgrade/AUDIO.md
[D-load]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/frontline/source/src/09a-loading.js#L21-L130
[D-load-menu]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/frontline/source/src/09e-menus.js#L538-L577
[D-gpu]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/frontline/source/src/01a-gpu.js#L293-L350
[D-viewport]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/frontline/source/src/01-core.js#L1296-L1327
[D-viewport-events]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/frontline/source/src/01-core.js#L1506-L1510
[S-recoil]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/src/fps/riposte-recoil.mjs#L25-L36
[D-defs]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/frontline/source/src/06i-armes.js
[S-defs]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/src/fps/config.mjs#L39-L55
[D-controller]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/frontline/source/src/07c-controller.js#L155-L265
[D-weapons]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/frontline/source/src/06-weapons.js
[D-reload]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/frontline/source/src/06d-reload.js
[D-hands]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/frontline/source/src/06f-hands.js
[D-optics]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/frontline/source/src/06p-accessoires.js
[D-iron]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/frontline/source/src/06jb-formes.js#L149-L186
[D-hud]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/frontline/source/src/09-game.js#L170-L240
[D-marker]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/frontline/source/shell.html#L1467-L1481
[D-hurt]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/frontline/source/src/01-core.js#L1036-L1047
[S-score]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/src/fps/combat-flow.mjs#L78-L106
[S-progression]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/server/progression.mjs#L39-L58
[D-notice]: https://github.com/capstere/Cartridge-strike2/blob/cdba2d6a421f211233776bdd4ce7589e6e3002fa/frontline/source/NOTICE.md
