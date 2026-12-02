# One game window — published in PR #82

[Play the published game](https://cs2.capstere.com/play/fps/) · [Production receipt](https://github.com/capstere/Cartridge-strike2/pull/82#issuecomment-7324015446) · [Current handover](../../../HANDOVER.md)

The 1 December 2026 receipt records #82 release `6d2684f8e735480fceb6a79d83aa74a121a09b2b`, build `0cd7940a`, on Pi and Pages. Registration, sign-in, Solo and all three room journeys passed the recorded production check. Later documentation commits may advance main/Pages without a new Pi activation. Physical iPhone/Android installation remains untested.

The published game uses `/play/fps/` as its full app on the game server. Main, the account panel, Family play, Create room, Join room, lobby Options and Leave operate in the mounted game document. Solo uses the same app window, including when a map or private operator selection reloads its scoped game URL. The installed app starts and stays in the same scope. Existing profile, family and invitation addresses enter their corresponding panel. A shared invitation is redeemed inside the app.

## Player journey

- Select **Guest · Sign in** on Main. Sign in, create an account or recover an account. After creating or recovering an account, save the recovery code and select **I saved my code** to continue. The account menu shows the signed-in identity.
- Choose **Family play** on Main. Enter the server invitation and family password when prompted. A remembered room can be entered again on the same device under its existing access rules.
- Choose **Play → With friends** to create a private room or enter an invitation. The host can issue an invitation from the lobby. **Options → Back** retains the current player seat, class and host. **Leave room** closes the connection and returns to signed-in Main.
- To use an existing Pages installation, launch it on the device that holds the saves. Select **Download local saves**, keep the file and copy the new game address. Open the address in the browser, install the new app, then import the file inside the app under **Options → Game**. A regular browser can use **Open game** in the same tab. The download screen stays inside an installed Pages window. The old copy remains on the device. Accounts, progression and room membership continue to use the existing server.

## Play and watch

Use the [production game](https://cs2.capstere.com/play/fps/) for play. Temporary preview URLs and fixture credentials in the historical PR discussion are not production entry points. [Watch the archived continuous walkthrough](journey.mp4).

The 2 min 3 s silent recording on revision `f3579324` (build `a8bde452`) follows a disposable account from Main through registration, recovery, sign-in and the three room entries. It also shows Solo deployment, a later private match and the final signed-in Main. Its account codes belong to the temporary local fixture.

## Verification

The full journey driver is `tools/unified-app-browser.mjs`. Its receipt records the browser, viewport, build identity, document retention, extra tabs and closed room connections. Desktop, portrait and landscape use the same controls a player uses. The installed run explicitly installs and launches the app through desktop Chromium. The two-origin test in `tools/local-saves-browser.mjs` transfers real local characters and compares their content and selections across independently stored origins.

| Surface | Window | Extra tabs | App-scope departures | Closed room connections |
| --- | --- | --- | --- | --- |
| Pi Chromium, mouse and keyboard | 1280 × 720 | 0 | 0 | 4 |
| Emulated portrait touch | 390 × 844 | 0 | 0 | 3 |
| Emulated landscape touch | 844 × 390 | 0 | 0 | 3 |
| Installed Linux Chromium app | 1018 × 630 | 0 | 0 | 3 |
| Public HTTPS preview, desktop | 1280 × 720 | 0 | 0 | 3 |

These five recorded runs used build `a8bde452`. Each kept its original game document and finished at signed-in Main. Desktop additionally deployed into Solo after leaving the third room, then started another online match. Both game clocks advanced while the game canvas drew new frames. [Full browser receipts](browser-journeys.json)

The file transfer retained source saves, imported settings into a new installation, preserved existing choices by default and handled a conflicting model ID. A compatible private model was loaded and selected in Solo after reload. An unreadable legacy model was named and left on the source device. The legacy installed Pages branch was exercised with a simulated standalone signal. Physical iOS and Android installation behavior remains unverified. [Save transfer receipt](local-saves.json)

The subsequent WebKit family-room check exposed an audio preload continuing as a legacy room link left its document. The updated cue queue cancels on departure and resumes unfinished clips on return. The [family restart receipt](family-restart.json) records build `81e1d585` for all three clients. WebKit and Chromium entered the same match, the authority restarted, and desktop Chromium rejoined the saved family room. All four cleanup observations found zero rooms, players and matches. The 18 focused audio tests passed, including automatic recovery after a transient fault in an active document. The final candidate check results are tracked in [PR #82](https://github.com/capstere/Cartridge-strike2/pull/82).

On a software-rendered Windows runner the first family visit showed one admission, then socket reconnections during long frame gaps. A Pi comparison on Floor 5 found 25,992 unnecessary WebGL draws per six seconds behind the waiting panel, including while Options was open. Reusing the covered backdrop removed those repeated draws, with 360 authority ticks and 120 state patches in each six-second window. Resizing, switching maps and starting a match still produced new frames. Final build `0cd7940a` also preserves continuous animation on the reference maps. [Paired V3D measurements](waiting-backdrop.json)

The #82 production receipt retains #81 revision `3c5605142dc7e35987b7fd02ed10983521a1cba1` (build `863a7826d4b53fd2980a71deb060867c85c9e8f8ea73bdd9104b40d668085efa`) for Pi recovery. The earlier preview used an isolated server, account database, room settings and access codes. Consult [recovery guidance](../BACKUP_AND_ROLLBACK.md) and actual deployed state before a future operation.
