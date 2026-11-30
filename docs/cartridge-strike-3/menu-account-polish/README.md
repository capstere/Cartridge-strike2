# Menu, account and lobby polish

The candidate is based on main `35ce5529dc9ac7e5d0e83b300f4cf4c5184e7d10`. The [Experience production handover](../experience-upgrade/STATUS.md) records the running release and its recovery revision.

- Main retains Play, Loadout and Options. `Guest · Sign in` opens the existing account flow, including account creation and recovery. The signed-in menu exposes profile management and sign-out. Sign-in and Cancel return to the opener. Solo uses the signed loadout alongside existing deployment choices.
- `/play/fps/` serves the manifest-allowlisted game from the Pi origin. It shares the Pi's browser storage with its existing game. The existing `/profile`, `/join` and room links remain valid. Pages opens the Pi sign-in in a separate tab and keeps its own tab, settings, installed game and private character storage. Public Solo choices such as map, mode, team and seed can be carried to the other tab. Personal data and credentials stay on their originating sites.
- Options in Main, Pause and the room use the same five category pages. Solo match rules moved beside class selection. The waiting room shows map and mode, the roster and the player's class. Match settings and Invite contain their existing actions and server permissions. Opening Options keeps the same waiting seat and host role.
- The [separate Pi investigation](PI_FIRST_MATCH.md) traced the cold Floor 5 stall. Both measured render prototypes were rejected because they moved cost into loading and left a long live pause. The menu package carries the profiling evidence.

The isolated preview uses an independent account database and family room. Release remains a separate review and operator cutover using the existing distribution, backup and rollback procedure. [Recovery procedure](../BACKUP_AND_ROLLBACK.md)
