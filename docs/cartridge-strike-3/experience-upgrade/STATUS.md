# Experience upgrade — release history

**Current continuation: [HANDOVER.md](../../../HANDOVER.md) and [project status](../PROJECT_STATUS.md).** Published [PR #82](https://github.com/capstere/Cartridge-strike2/pull/82#issuecomment-7324015446) supersedes this document's #79 production and rollback identities. All seven Experience packages are complete; the records below apply to their original revisions.

The later [Pi first-match profile](../menu-account-polish/PI_FIRST_MATCH.md) identifies the glass transmission shader path; the fix remains open. Do not interpret the earlier unprofiled observation below as the latest diagnosis.

## Experience release — 30 November 2026

**The Experience release from PR #79 was published on GitHub Pages and the Raspberry Pi.** The production build and technical release gates are recorded in the [production receipt](evidence/production/README.md).

- Integration branch: `develop/cs3-experience-upgrade`.
- Reviewed base/main: `090fd3d0757649831c4659b694bd9772452fd9d3`.
- Reviewed base tree: `71064f0b042a9e9b6235903ac09d776d15d1369b`.
- All owner decisions Q01–Q24 are resolved in [PLAN.md](PLAN.md).
- Prepared head: `f3c6281b100e7628945f14c2d90022d62656f400`. Development uses a dedicated Pi worktree.
- The pre-upgrade Pi served CS3 `ea4467672af055c013380e7542be32cc1a32a27f` at protocol 22. [Baseline receipt](evidence/baseline/README.md).

| Package | State | Evidence |
| --- | --- | --- |
| CS3X-00 Foundation | VERIFIED | [PR #74](https://github.com/capstere/Cartridge-strike2/pull/74) and baseline receipt. Its final fixes are in the integrated branch. Hosted Windows Chromium and macOS WebKit LAN passed on `32877a2`. The exact candidate passed all hosted gates. |
| CS3X-01 Visible menu slice | VERIFIED | [PR #75](https://github.com/capstere/Cartridge-strike2/pull/75). Native Pi and hosted Windows Chromium reached the selected class in Solo after one Start with pointer lock. The driver also exercised 30 Profile/Options cycles, menu routes and nested Pause. |
| CS3X-02 Complete flows | VERIFIED | Compact Pause, contextual Options, Loadout tabs, collapsed locked slots, blue private admission and server-validated lobby classes. Independent review prompted fixes to Back/cold Retry, touch rotation, Escape and asset policy. Native release journey passed English navigation and ordinary touch interaction on build `28160d4f`. |
| CS3X-03 Controls and health | VERIFIED | Live Pi keyboard Rush, slide, C crouch and X sneak passed with real damage and health recovery. Authoritative flash uses protocol 23. Three complete whiteouts and a Reduced flash comparison are recorded from Solo and multiplayer. [Flash evidence](evidence/flash/README.md). |
| CS3X-04 Sound and motion | VERIFIED | Donor menu, motion and combat cues with native menu activations and browser PCM checks. The reused flash transient and ring are timed separately from the whiteout, as in Riposte. [Event and audio evidence](AUDIO.md). |
| CS3X-05 Models | VERIFIED | 36 focused tests and six native V3D runs. Median preparation for ten warmed operators was 84.3 ms versus 175.3 ms, with identical paired Floor 5 pixels. Published Pages passed the saved-rig reload, Cancel, Retry and both-team Solo deployment. [Model evidence](models/README.md) · [Published check](evidence/production/saved-character/README.md). |
| CS3X-06 Review and release | VERIFIED | [Promotion PR #79](https://github.com/capstere/Cartridge-strike2/pull/79). Exact promotion gates and independent review passed. The new build is live on both surfaces. [Production evidence](evidence/production/README.md). |

## Preparation record

Navigation, gameplay and audio/assets reviews informed this plan. The root review confirmed the current code paths, CI branch filters, input mappings, health rule absence, existing audio reuse and model batching. These are preparation findings, not completed implementation packages.

Final independent plan reviews of navigation/owner decisions and controls/health/authority found no blocking omissions or material contradictions. Local repository-relative links and the screenshot identity manifest were checked. No game test suite was run for this documentation-only preparation.

The owner supplied fourteen menu screenshots. [OWNER_FEEDBACK.md](OWNER_FEEDBACK.md) records their findings and identities. The repository carries the technical reference source, historical recordings and the mounted menu comparisons linked below.

## Handoff discipline

For each package record its actual commit(s), passing checks, rendered evidence, review outcome and unresolved limits. Use IN PROGRESS / IMPLEMENTED / VERIFIED / BLOCKED as appropriate. Record the exact next step before pausing or changing sessions. Do not advance a package to VERIFIED from code inspection alone when its acceptance requires a browser or runtime observation.

The lead owns HTML, routes, shared patterns, `app.mjs`, CI and generated manifests. Controls own the versioned keyboard binding module and widget. Health owns the common simulation and damage presentation helper. Audio owns menu interactions, event routing and its source ledger. Those specialists work in separate Pi worktrees. One rendering or load-test job runs at a time.

The menu emits explicit route and Solo setup state. The app captures validated Solo configuration on Start; one launch flow owns cancellation, retry and real capture recovery. Shared keyboard definitions feed runtime and settings. Health and audio enter the render/simulation loop through their existing authority and event boundaries.

The earlier candidate `32877a2f218a92c60ba7c3ab2c41219b17f22f46` introduced protocol 23 build `aa0ac3aef9f984656adb1ff28db503e30afc83619bfd8776aa5cf3e754e4eca1` on the [Pi LAN preview](http://192.168.1.127:18643/fps/). Its [hosted regression](https://github.com/capstere/Cartridge-strike2/actions/runs/46427228232) exposed outdated controller cold-load and nested Pause fixtures. The [distribution run](https://github.com/capstere/Cartridge-strike2/actions/runs/46427228019) found a mobile footer tap failure. The fixes are in build `28160d4f84e94a6ba557086345cb37a7a8ee3cf616eb95eb5badd1670211f91b`. The native English journey passed on that build before publication. The [prior soak](https://github.com/capstere/Cartridge-strike2/actions/runs/46427228110) is tied to `32877a2`.

Candidate `bab3d9a654ff507581d3dcb2f0ab073fd6249e53` fixed the hosted controller fixture and mobile News tap. Subsequent work fixed the underlying portrait overflow identified by the mounted arsenal journey and isolated the private network summary from Solo's asynchronous initialization. The native account arsenal scenario reached the real signed class and its attachments after the portrait fix. Build `6e91b09c3366ce0291dffbb35bfde40a6f47f001ea35c373d2b5a0deb6566a8e` contains both fixes. [Same-run flash and game audio recordings](evidence/flash/README.md#flash-and-sound-in-the-same-run) are stored with their capture timings.

The verified integration candidate was `0447b56fb5b6306547b2ddcd1f56e3d7dd662f44` on [PR #77](https://github.com/capstere/Cartridge-strike2/pull/77), tree `ca7acd5794ab35c0163dcce7e71b678525d8c24d`, protocol 23 and build `6e91b09c3366ce0291dffbb35bfde40a6f47f001ea35c373d2b5a0deb6566a8e`. The [stage verification](evidence/integration/candidate-0447b56/stage.json) checked all 775 public file digests. The Pi served `ea4467672af055c013380e7542be32cc1a32a27f` during this candidate stage.

The exact candidate passed [all four distribution gates](https://github.com/capstere/Cartridge-strike2/actions/runs/46432991929), including native hosted public caches from CS2 and CS3, the English touch journey, public recovery and immutable staging. Its [native Pi loopback](evidence/integration/candidate-0447b56/native-loopback.json) exercised two real rendered clients through movement, combat, reload, respawn and 20 disposal cycles. Independent review checked the 12 flash media digests and actual paired audio and visuals. All 14 [hosted regression jobs](https://github.com/capstere/Cartridge-strike2/actions/runs/46432991941) passed. The [candidate soak](https://github.com/capstere/Cartridge-strike2/actions/runs/46432991950) passed. Its downloaded archive was verified against the exact head and build. Physical Windows/macOS/phone play and physical audio or display timing remain unmeasured.

The exact staged [family-room journey](evidence/integration/candidate-0447b56/family-room.json) passed cold/cached private and project-path navigation, two waiting seats through Options Back, live play, same-seat reconnect, post-reconnect firing and voluntary cleanup to zero rooms and players. [Exact candidate flash recordings](evidence/flash/README.md#exact-candidate-recapture) repeat all four captured scenarios with the running audio graph.


The mounted [desktop comparison](evidence/integration/candidate-0447b56/menu/desktop-comparison.jpg), [mobile portrait](evidence/integration/candidate-0447b56/menu/portrait-comparison.jpg), [mobile landscape](evidence/integration/candidate-0447b56/menu/landscape-comparison.jpg) and [navigation recording](evidence/integration/candidate-0447b56/menu/navigation.mp4) show the previous release and the promoted UI. [Layout receipt](evidence/integration/candidate-0447b56/menu/browser.json) covers 1366×768, 1440×900, 1920×1080 and a 1093×614 CSS viewport to approximate 125% zoom layout. No overflow or blocked tap was observed in the exercised routes.

The [same-schema operator exercise](evidence/integration/candidate-0447b56/operator-rehearsal.json) ran on disposable systemd units with the pinned manager and verified public WSS. It refused an occupied cutover, activated the exact candidate, retained a new v5 account and Meltem family setting after returning to CS3, then recovered from an interrupted failed verification without interrupting the test player's seat. The real production service and tunnel identities remained stable. The [protocol transition](evidence/integration/candidate-0447b56/version-transition.json) rejected the old authenticated protocol and stale seat, then admitted a fresh protocol 23 browser.


[Hosted browser receipts](evidence/integration/candidate-0447b56/hosted-browser.json) preserve the Windows keyboard/mouse and macOS WebKit runs, plus the two-profile family and signed arsenal results. The source ZIPs were checked against their GitHub artifact digests.

[PR #77](https://github.com/capstere/Cartridge-strike2/pull/77) merged to development as `de1e3c00ddc1befaba055fef3693361d2d0cc153`. The Git tree is byte-identical to the verified candidate. [Integration soak](evidence/integration/candidate-0447b56/integration-soak.json) completed 1,800.26 seconds with 30 reconnects, 20 seat replacements, 2,706 combat respawns, and zero rooms after the last leave.

[Promotion PR #79](https://github.com/capstere/Cartridge-strike2/pull/79) merged over the prior main `090fd3d0757649831c4659b694bd9772452fd9d3`. The [promotion stage](evidence/integration/candidate-0447b56/promotion-stage.json) was pinned to `de1e3c00ddc1befaba055fef3693361d2d0cc153` with its 775 public digests. The [promotion regression](https://github.com/capstere/Cartridge-strike2/actions/runs/46438852607), [distribution and cache gates](https://github.com/capstere/Cartridge-strike2/actions/runs/46438852470) and [separate promotion soak](https://github.com/capstere/Cartridge-strike2/actions/runs/46438853809) passed.


The [production browser rehearsal](evidence/integration/candidate-0447b56/promotion-rendered-rehearsal.json) used a disposable TLS authority on the pinned promotion runtime. Two rendered test clients verified family access and the private-room flow, authoritative touch Rush and release, firing, reload, scheduled game audio, same-seat reconnect after a real transport cut, and voluntary exit. The [two-SDK authority rehearsal](evidence/integration/candidate-0447b56/promotion-authority-health-rehearsal.json) used legal movement and one Compact Arena body shot. Both clients observed 82 HP, the 4.5-second wait, intermediate recovery at 45 HP/s and a return to 100 with the victim's controls paused. These isolated rehearsals preceded production activation.

Production is live at [GitHub Pages](https://capstere.github.io/Cartridge-strike2/fps/) and [the private family entry](https://cs2.capstere.com/room/JESPERS-ROOM). [PR #79](https://github.com/capstere/Cartridge-strike2/pull/79) merged as `3bb067c4039f652a2325ef694f77f9412c792336`. Its tree matches staged and active Pi revision `de1e3c00ddc1befaba055fef3693361d2d0cc153`. Both surfaces report protocol 23 and build `6e91b09c3366ce0291dffbb35bfde40a6f47f001ea35c373d2b5a0deb6566a8e`.

The promotion completed 14 regression jobs, four distribution gates, and its separate 1,800.27-second soak. The independent reviewer matched both soak archives to their commits, verified the Pages and activation receipts, and confirmed the restored predecessor account and family data. The production browser exercised the named private endpoint through actual touch Rush, firing, reload, sound, same-seat reconnect and intentional departure. A separate live SDK check observed the authoritative health recovery. [Final evidence and recovery](evidence/production/README.md).

The technical release gates are closed. The rollback target is `ea4467672af055c013380e7542be32cc1a32a27f`. The earlier CS2 recovery remains installed.

## Post-release follow-up

[PR #78](https://github.com/capstere/Cartridge-strike2/pull/78) carries the handover and the follow-up evidence for the published `3bb067c4039f652a2325ef694f77f9412c792336` runtime. The [private-character run](evidence/production/saved-character/README.md) passed ordinary reload with selection intact, Cancel during real asset loading, a deliberately induced retryable map error and recovery, and rendered deployment for both Solo teams. The [continuous gameplay capture](evidence/production/gameplay/README.md) covers movement through death/respawn and links the Riposte comparison required by [ACCEPTANCE.md](ACCEPTANCE.md).

### Confirmed product defects

On published Pages, ordinary Solo Endless on Floor 5 stalled for 3.53 seconds during the first match in a fresh Pi Chromium/V3D session. The check ran without screen or audio recording. The next match in the same session had a 134 ms maximum frame gap. The saved-character flow and tested gameplay actions completed. At this checkpoint the cause was still open. Subsequent [Pi profiling](../menu-account-polish/PI_FIRST_MATCH.md) identified shader compilation in the glass transmission render pass; a complete fix and checks on other devices remain open. [Frame probe](evidence/production/gameplay/frame-control.json)

### Verification limits

The saved model was a compatible generated fixture on native Pi Chromium. The recording documents capture interruptions and the actions the original footage can substantiate. Physical Windows, Mac and phone feel, physical speaker/display timing and level-matched audio parity remain unmeasured. The [short owner checks](ACCEPTANCE.md) remain available for those devices.
