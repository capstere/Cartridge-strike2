# Menu, account and lobby polish

The candidate is based on main `35ce5529dc9ac7e5d0e83b300f4cf4c5184e7d10`. The [Experience production handover](../experience-upgrade/STATUS.md) records the running release and its recovery revision.

- Main retains Play, Loadout and Options. `Guest · Sign in` opens the existing account flow, including account creation and recovery. The signed-in menu exposes profile management and sign-out. Sign-in and Cancel return to the opener. Solo uses the signed loadout alongside existing deployment choices.
- `/play/fps/` serves the manifest-allowlisted game from the Pi origin. It shares the Pi's browser storage with its existing game. The existing `/profile`, `/join` and room links remain valid. Pages opens the Pi sign-in in a separate tab and keeps its own tab, settings, installed game and private character storage. Public Solo choices such as map, mode, team and seed can be carried to the other tab. Personal data and credentials stay on their originating sites.
- Options in Main, Pause and the room use the same five category pages. Solo match rules moved beside class selection. The waiting room shows map and mode, the roster and the player's class. Match settings and Invite contain their existing actions and server permissions. Opening Options keeps the same waiting seat and host role.
- The [separate Pi investigation](PI_FIRST_MATCH.md) traced the cold Floor 5 stall. Both measured render prototypes were rejected because they moved cost into loading and left a long live pause. The menu package carries the profiling evidence.

The isolated preview uses an independent account database and family room. Release remains a separate review and operator cutover using the existing distribution, backup and rollback procedure. [Recovery procedure](../BACKUP_AND_ROLLBACK.md)

## Verification

[PR #80](https://github.com/capstere/Cartridge-strike2/pull/80) carries protocol 23, build `3b48533b89cb4a51cdef066bd7ba6e25cbc6c52096bbf0a13847d65b97e8efd6`.

- Native Pi Chromium 156 ran the ordinary public game and sign-in over an isolated HTTPS authority at 1280×720 and with 390×844 emulated touch. Both kept the selected class, team, local settings and generated private operator through Cancel, Back, sign-in and reload. The desktop client deployed in Solo Endless with the signed Assault class's Pulse Carbine and opened the same Options in Pause. Two waiting clients kept the same WebSocket, roster, class, host visibility and opener focus through lobby Options. The [combined browser receipt](evidence/browser.json) predates only the final lobby dropdown spacing and its regenerated manifests.
- The [lobby suite](evidence/lobby.json) passed on the final runtime. It tested host and guest permissions, match-rule replication, Floor 5 and Compact Arena changes, mobile host takeover, match start, rematch and settings retained across authority restart. [Desktop waiting room](evidence/desktop-waiting-room.jpg) · [Portrait waiting room](evidence/mobile-waiting-room.jpg) · [Portrait host](evidence/mobile-compact-host.jpg)
- Reviewed screenshots show more compact account navigation and readable category pages. Native lobby selects may trim a few letters of their longest choices. The map and mode summaries show their full names. [Desktop Main before and after](evidence/desktop-main-comparison.jpg) · [Desktop Options before and after](evidence/desktop-options-comparison.jpg) · [Portrait Options before and after](evidence/mobile-options-comparison.jpg) · [Portrait account journey](evidence/mobile-account.jpg)
- Physical phone and desktop hardware beyond the Pi browser remain unverified. The generated operator proves the existing browser-storage path. No personal model is included in the evidence.
