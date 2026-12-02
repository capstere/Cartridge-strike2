# Combat and loading candidate

The isolated Raspberry Pi preview serves commit `f771577533ea642ff85006a9820d7aa4a52e88ac`, build `06598eddeb5cc3d5a7f18a233b5305a0e0a154c52bcd49137ce50d2e17a9b2ba`, protocol 24. The branch starts at main `d161a12683beef50dd1e85b00eac786a95b000d9` (PR #84). The preview has its own authority, accounts, access codes and family room. Jesper retains the production release decision. [Play the preview](https://temple-jewish-driver-blank.trycloudflare.com/play/fps/) · [PR #85](https://github.com/capstere/Cartridge-strike2/pull/85)

## What changes in play

| Area | Main | Reviewed candidate |
| --- | --- | --- |
| Cold Floor 5 start on Pi 5 | 11.73 s to control, 4,883 ms longest subsequent frame | 20.01 s to control, 166.6 ms longest subsequent frame, zero over 250 ms |
| Warm Floor 5 start | 6.21 s to control, 200 ms longest frame | 8.62 s to control, 100.1 ms longest frame |
| Same circle on a resized 844 × 327.6 mobile surface | 190 × 160 pixels | 158 × 161 pixels, both cameras following the canvas |
| MP5 iron sight, fixed eight-metre opponent | 5.3% of the target silhouette visible | 34.3% visible. The same test also covers both pistols, both rifles, the shotgun and the composited scope in game. |
| Confirmed combat and death | Head marker rendered white and several messages used the same space | Separate hit shapes and colors, confirmed per-shot audio, readable session rewards, damage direction, armor, reload instruction and respawn countdown |

The seven saved IDs select M9, USP, M4A1, AK-47, MP5, M1014 and L96 presentations on the shared Solo and server rules. A magazine insert, a shell transfer, the end of a reload and the bolt each occur at their accepted action time. Near/far damage, hit region, spread and firing cadence now follow the selected donor profiles. This changes game balance. CS3 keeps its collision distances, armor, difficulty, progression and team rules. The launcher, knife, grenades and mission equipment retain their own paths. The source reference is the pinned public Riposte 5.6.0 snapshot. [Profiles, damage and shots to defeat](rules/README.md) · [Weapons, optics, costs and source credits](weapons/README.md)

## Before and after

- Compare loading and the first actions in ordinary Floor 5 play. The movies were recorded separately from all timing samples. [Main movie](readiness/before/journey.mp4) · [Candidate movie](readiness/after/journey.mp4) · [Native measurements and method](readiness/README.md)
- Compare all seven sights on an authored enemy and inspect the isolated donor action poses. [Desktop](weapons/floor5-desktop.jpg) · [Touch landscape](weapons/floor5-phone.jpg) · [Donor and CS3 iron sights](weapons/ads-comparison.jpg) · [Reloads](weapons/reload-comparison.jpg)
- Follow three accepted eliminations, an assist, incoming fire and the subsequent respawn through the actual HUD. [Mobile before and after](feedback/landscape.jpg) · [Desktop before and after](feedback/desktop.jpg) · [Recap and measurements](feedback/README.md)

## Verification and release

The independent reviewer traced the public source and server contracts and inspected the final rendered views. Review changes covered preparation of the issued class and spawn, cancellation of the correct overlay, reconnect during a map offer, missing or double visual action cues, scope-label contrast, the TDM briefing and two touch HUD overlaps. The final Floor 5 weapon run hit its intended actor with all seven families on both surfaces. A moving target and an obstructing wall exercised the sight ray. The shots-to-defeat records contain 42 paired cases for damage, range, body region and armor. [Rules and real two-client evidence](rules/README.md) · [Rendered action and scope records](weapons/observations.json)

The reviewer also played the public HTTPS build through Main → Play → Solo, using the normal game URL. Cancel stayed visible during preparation. The game captured the mouse, applied forward movement and aim, spent one rifle round (30/120 to 29/120), reloaded to 30/119 and switched to Sidearm A. The reviewer approved this build for the PR and preview.

The public account journey exercised desktop, emulated portrait and emulated landscape. Each completed registration, recovery, sign-in, Family, Create, Join and Leave with zero extra tabs, zero app departures, and three closed room connections. The two rendered family clients separately exercised an interrupted Ready operation, a lost map offer, an active TDM late join and the same seat on reconnect. [Account and room receipt](preview-journey.json) · [Family observation](readiness/after/family/late-admission.json)

The legacy-save browser test transferred a fitted character between two independent origins, preserved its bytes and selected it in Solo. Conflicting saved operators, repeated imports, explicit overwrite, invalid data and the existing model selection were checked. [Save compatibility receipt](saved-compatibility.json)

The 478 shared unit tests passed on the reviewed runtime. The server foundation, Windows and Linux LAN browser jobs passed on the same product. The ongoing PR check view records the final hosted status for each revision. [Repository checks](https://github.com/capstere/Cartridge-strike2/pull/85/checks)

Pi measurements use native V3D with Chromium 156.0.8078.79. Mobile projection and touch used emulation. The original owner phone, physical Android/iPhone installation, physical controller feel and the cause of the owner's particular screenshot remain unverified. A temporary Cloudflare tunnel exposes the isolated Pi service while its connector runs.

The Pi continues to serve gameplay revision `6d2684f8e735480fceb6a79d83aa74a121a09b2b`, build `0cd7940aa1df40e24a3aeaaf1492120c7f47aec5890ea2f193fe2a19d2892da6`, protocol 23. Its previous release points to `3c5605142dc7e35987b7fd02ed10983521a1cba1`.
