# Backup and rollback

## Current production and immediate rollback — issue #99

The Pi serves `39a0e8adb3668491cb3af064f152fca1174a8e1b`, build `aef71ddef4e7b60e874b2a725cdec0233080c19edb77ec53747a8e381c245a1f`, protocol 27. Its installed `previous` link selects #98 at `a6bbb9e221e081625929794ac116c6c9d4ad71a4`, build `a1a8f1be44f5c77e4d4c940685c2e646346e6f17141cccf5f948f29bcf7291d9`, protocol 26. Both read account schema 5. [Production and recovery receipt](mobile-hud-controls/production.json)

The fresh backup `20261205T071829048061Z` and the manager’s activation backup `20261205T072204001056Z` are root-private under `/var/lib/cartridge-strike2-online/backups/`. The rehearsal started #98 twice from restored data on an isolated loopback network. Two clients moved, fired and reloaded. Two family clients received all 12 settings across restart. The restored SQLite database matched all 16 original tables in both directions. The source bundle for #98 and #96 was verified from an empty repository. These backups and the rehearsal are on the same Pi.

For an ordinary rollback, keep the current database, family file and access configuration. Confirm the installed links above and wait for zero connected players and zero rooms, including rooms held for reconnection. Run the pinned manager. It switches client and authority together, verifies public gameplay and preserves schema-5 records. A pending cutover uses the operator guide’s resume procedure. [Operator guide](../../deploy/online/README.md)

```sh
manager=/opt/cartridge-strike2-pilot/operations/39a0e8adb3668491cb3af064f152fca1174a8e1b/deploy/online/manage.py
sudo /usr/bin/python3 -I "$manager" status
readlink -f /opt/cartridge-strike2-pilot/current /opt/cartridge-strike2-pilot/previous
sudo /usr/bin/python3 -I "$manager" rollback
sudo /usr/bin/python3 -I "$manager" verify
```

## Previous verified recovery point — issue #98

At the #98 cutover, production was `a6bbb9e221e081625929794ac116c6c9d4ad71a4`, build `a1a8f1be44f5c77e4d4c940685c2e646346e6f17141cccf5f948f29bcf7291d9`, protocol 26. The installed `previous` link pointed to #96 at `b010ddd6dd9c2d658db0dd4caea904c23da5c244`, build `ee299eb268f8894b1e8ec73fa595f9c234ed27c5811e924b33f5dd273600018c`, protocol 26. Both releases use account schema 5. [Production and recovery evidence](riposte-combat-polish/production.json)

The fresh backup `20261205T013805754486Z` and the manager's activation backup `20261205T014659137473Z` reside under the Pi's root-private backup directory. The isolated predecessor served two clients from restored state. All 16 account tables matched their backup in both directions. The original family data matched byte for byte. The procedure also verified the retained source bundle. Off-device recovery is still untested.

For the historical #98-to-#96 rollback, check both installed links, preserve the current account database and family file, and wait for zero connected players, rooms and reconnect reservations. The installed manager verifies public gameplay after switching both client and authority. An interrupted cutover uses the operator guide's resume procedure. [Operator guide](../../deploy/online/README.md)

```sh
manager=/opt/cartridge-strike2-pilot/operations/a6bbb9e221e081625929794ac116c6c9d4ad71a4/deploy/online/manage.py
sudo /usr/bin/python3 -I "$manager" status
readlink -f /opt/cartridge-strike2-pilot/previous
sudo /usr/bin/python3 -I "$manager" rollback
sudo /usr/bin/python3 -I "$manager" verify
```

## Previous verified recovery point — issue #96

Production runs `b010ddd6dd9c2d658db0dd4caea904c23da5c244`, build `ee299eb268f8894b1e8ec73fa595f9c234ed27c5811e924b33f5dd273600018c`, protocol 26. The verified `previous` link selects #89 at `fd9c254da32a5a70ddb41cd178783083ba8278c6`, build `2c9cd76801ae176e9f45437f8931a5db09f9c438ad4d10bf0fbf86d776862009`, protocol 26. #88 is retained as older recovery. The public client and authority were checked together after activation. [Production receipt](mobile-hud-light/production.json)

The same-Pi private backup `20261203T231404379874Z` contains the consistent schema-5 database, family settings, operator configuration, service definitions and a verified source bundle for #89 and #88. The isolated restore matched all 16 account tables. The #89 authority ran a two-client match and served all 12 family settings again after a restart. The manager recorded its own cutover backup `20261203T231613643548Z`. The post-release comparison checked accounts, progression, loadouts, family settings and service configuration. Both backups are root-private under `/var/lib/cartridge-strike2-online/backups/`. Off-device restoration remains unverified.

For an ordinary rollback to #89, preserve the current schema-5 database and family file. Check that `current` is the release above and `previous` is #89. Wait for occupied rooms and reconnect reservations to drain. The pinned manager switches both client and authority and exercises two clients through the public origin. A pending cutover uses the operator guide’s recovery procedure. [Operator guide](../../deploy/online/README.md)

```sh
manager=/opt/cartridge-strike2-pilot/operations/b010ddd6dd9c2d658db0dd4caea904c23da5c244/deploy/online/manage.py
sudo /usr/bin/python3 -I "$manager" status
readlink -f /opt/cartridge-strike2-pilot/previous
sudo /usr/bin/python3 -I "$manager" rollback
sudo /usr/bin/python3 -I "$manager" verify
```

## Previous verified recovery point — issue #89

At the #89 cutover, production ran `fd9c254da32a5a70ddb41cd178783083ba8278c6`, build `2c9cd76801ae176e9f45437f8931a5db09f9c438ad4d10bf0fbf86d776862009`, protocol 26. The Pi's `previous` link then pointed to #88 at `42ecc1b5f0dbf115366f6eb9699c69a4163dc1ca`, build `5b4a5b97f35476dc078ee1ff69adc5fed311133dddc44d92ba1fdb12925f77e3`, protocol 25. Both use account schema 5. #85 remains installed at `65596ae1f38c38c414d46aae42d735334f8bdbbe`, protocol 24. [Production and recovery evidence](follow-up-89/production.json)

The fresh same-Pi backup `20261203T161806954749Z` contains a consistent copy of the account database, family settings and operator configuration. The isolated #88 authority started twice from restored data. Two clients played and replicated all 12 family settings after a restart. The operator also verified the #88/#85 source bundle. The cutover configuration backup is `20261203T162048345565Z`. Both backups are private under `/var/lib/cartridge-strike2-online/backups/`. Off-device restoration remains unverified.

For the historical #89-to-#88 rollback, retain the live schema-5 data and current family file. Confirm the release links, wait for the connected and reserved rooms to drain, and use the pinned #89 manager. It verifies the public client and authority with two clients. The root-owned health monitor uses its stable path independently of both releases.

```sh
manager=/opt/cartridge-strike2-pilot/operations/fd9c254da32a5a70ddb41cd178783083ba8278c6/deploy/online/manage.py
sudo /usr/bin/python3 -I "$manager" status
readlink -f /opt/cartridge-strike2-pilot/previous
sudo /usr/bin/python3 -I "$manager" rollback
sudo /usr/bin/python3 -I "$manager" verify
```

## Previous verified recovery point — PR #88

At the #88 cutover, the Raspberry Pi ran `42ecc1b5f0dbf115366f6eb9699c69a4163dc1ca`, build `5b4a5b97f35476dc078ee1ff69adc5fed311133dddc44d92ba1fdb12925f77e3`, protocol 25. Its `previous` pointer selected #85 at `65596ae1f38c38c414d46aae42d735334f8bdbbe`, build `355e232001abe84010f9c115101e592852c37aae394bc9a764c047cf0ebc8f84`, protocol 24. Both releases use account schema 5. The same-device rehearsal ran #85 on restored account and family data, played a two-client match and checked all 12 family settings after a restart. The backup also contains the private configuration, service definitions and a verified source bundle for #85 and #82. Off-device recovery remains unverified. [Production receipt and backup identifiers](mobile-feel/production.json)

For the historical #88-to-#85 rollback, confirm that `current` is #88 and `previous` is #85, then wait for zero rooms and players, including reconnect reservations. The pinned manager switches the client and authority together and verifies public multiplayer. Keep the current schema-5 database and family settings through an ordinary rollback.

```sh
manager=/opt/cartridge-strike2-pilot/operations/42ecc1b5f0dbf115366f6eb9699c69a4163dc1ca/deploy/online/manage.py
sudo /usr/bin/python3 -I "$manager" status
readlink -f /opt/cartridge-strike2-pilot/previous
sudo /usr/bin/python3 -I "$manager" rollback
sudo /usr/bin/python3 -I "$manager" verify
```

## Previous verified recovery point — PR #85

On 2 December the Pi ran `65596ae1f38c38c414d46aae42d735334f8bdbbe`, build `355e232001abe84010f9c115101e592852c37aae394bc9a764c047cf0ebc8f84`, protocol 24. Its retained recovery release was #82 at `6d2684f8e735480fceb6a79d83aa74a121a09b2b`, protocol 23, also compatible with account schema 5. The private backup, isolated recovery and public two-client results are in the [#85 production receipt](combat-readability/production.json). Off-device recovery remains unverified.

## Previous verified recovery point — PR #82

The [1 December 2026 production receipt](https://github.com/capstere/Cartridge-strike2/pull/82#issuecomment-7324015446) records gameplay release/Pi revision `6d2684f8e735480fceb6a79d83aa74a121a09b2b`, build `0cd7940aa1df40e24a3aeaaf1492120c7f47aec5890ea2f193fe2a19d2892da6`, and retained Pi recovery revision `3c5605142dc7e35987b7fd02ed10983521a1cba1` (#81). A fresh private backup and isolated restore passed; existing account and family data were preserved.

Use [HANDOVER.md](../../HANDOVER.md) and actual active/previous release state before any operation. Later documentation or Pages commits do not prove a Pi activation. The CS2 and original-CS3 revisions below are historical recovery records, not the ordinary rollback target for #82. Keep private backups and credentials out of Git. Off-device recovery is still unverified.

## Historical recovery procedures and evidence

The original baselines and procedures below retain their audit value. Select the current pinned management tool and compatible data backup from the actual deployment; do not blindly execute an archived SHA or treat an old “CS2 active” statement as current state.

## GitHub baseline — verified
- Recoverable CS2 baseline: 239b15b01040c2b0a1fd394f3be158cfb006d82a
- tree: 55f0c61077b49c0cd4b0f16cf8864fb24bcee3c3
- backup branch: backup/cs2-2026-11-27-239b15b, verified via branch listing at the exact SHA, not protected. Do not advance/delete it. Optionally create local annotated tag and independently store Git bundle on Pi before implementation; do not claim immutable remote tag.
- preparation branch: prepare/cartridge-strike-3. No game code or deployment modification in preparation.
- Restore source in separate checkout/worktree from SHA or backup branch, verify tree. Never force-push main as a routine rollback.

## Pi recovery baseline verified November 27, 2026
The private recovery rehearsal verified live revision 8307e91118dba4fdca964012d2b0c247a40221fd, build 30f8f4af97b2b082f995196f06f498b132ba9bf8d303671ee8ab8d4b69590385. Verify actual with cs2-online status, service status and readlink of actual active release. Existing deploy/online/README.md documents production loopback 2568, original service/2567 left untouched, named Cloudflare tunnel, /opt/cartridge-strike2-pilot/releases/GIT_SHA, root-only backups /var/lib/cartridge-strike2-online/backups/, /etc/cartridge-strike2-pilot private config, /var/lib/cartridge-strike2-family-room/settings.json. Both restored releases started using copied application and runtime files in a private network namespace. The new copy replicated 12 family settings to two clients and preserved a settings change across restart. The former release read seven supported settings from the same v1 copy. A public two-client match on the original service then verified movement, shots and reload. [Recovery receipt](baseline/recovery.json).

The root-only rehearsal procedure and raw results are retained beside the private backup under identifier `cs3-00-20261127T100538Z-5f336b`. Inspect its `procedure/README.md` for exact commands and paths. This copy shares the production disk. Repeat the backup with new account data, off-device status and candidate-specific migration tests for release. Keep secrets private.
1. On Pi record exact current/previous release SHA, manifest/build/protocol, service/tunnel config references, room count and state schema. Verify current functional two-client flow when safe.
2. Prepare private timestamped root-owned backup with strict permissions (0700 dir/0600 secrets), copy actual current release and prior known-good release or verify retained immutable release dirs and local bundle, private config/family state, service drop-ins, deployment tool identity, future account DB and WAL via consistent SQLite backup or equivalent. Ensure disk space and checksums; no live DB file copy without consistency. Save only sanitized receipts in repo. If backup requires quiet rooms, wait for natural drain; never evict active users.
3. Restore copy into isolated staging port/state; verify checksum, service and two-client game plus family settings/migration. Document rollback rehearsal. Save exact commands that actually passed.
4. Stage approved exact commit with bash deploy/pilot/stage-release.sh per existing guide, validate build, migrations and idle rooms. Use sudo cs2-online activate FULL_SHA and sudo cs2-online verify. Existing tool atomically switches/reverts on failed checks; verify compatibility with new database migration before relying on it.
5. On failure stop candidate safely after room drain, use sudo cs2-online rollback with verified prior release. Restore compatible private settings/DB snapshot if schema cannot roll back; never overwrite post-release user data without explicit recovery plan (export/replay compatible deltas or preserve snapshot). Verify health AND gameplay via two clients through HTTPS/WSS, legacy family link and restored settings. Do not change unrelated DNS or original service.
6. If failure before release, retain CS2 active, keep branch/evidence and diagnose. Production activation only after approved implementation, full tests and rollback readiness.

Browser localStorage/IndexedDB migration: preserve old key/version copy where feasible, do not delete private saved characters/maps; validate copy before switching, recovery/export route. Account data remains outside repo/releases. The preparation review did not exercise production recovery. Verify the private restore before any production change.

## Audit the distribution boundary before staging CS3

The reviewed main adds 112,852,683 bytes of PNG and ZIP blobs. None are listed in the CS2 build-info runtime files. deploy/pilot/stage-release.sh archives the whole Git tree and copies it into the versioned release. server/local-server.mjs separately enforces publicFiles for HTTP. Being absent from the HTTP allowlist therefore says nothing about disk usage or the contents of a Pages publication. Read-only HEAD checks returned HTTP 200 for /fps/, /IMG_8150.PNG and the unsuffixed recording ZIP on the existing Pages site. The deployed site currently serves those two reference files. Determine the publishing configuration in CS3-00. Before CS3-12, inspect an isolated staged artifact and Pages output, exclude review media from both game distributions, and check cold network requests, SW cache entries, local disk footprint and representative asset URLs. Keep owner uploads in Git history. Build/validation dependencies such as shared furniture modules and import metadata still need to be available to the build.

deploy/online/manage.py's backup covers configuration, links and service files. Its rollback activates the previous release. Rehearse the **separate** family settings and future account data restore in isolated state. Store the working restore and post-snapshot write handling in a private runbook and publish a sanitized result only.

## CS3-12 production state and post-snapshot recovery

The [fresh CS2 restore](evidence/release/recovery.json) exercised both retained services in an isolated network namespace. The [account and family conversion](evidence/release/migration.json) used a copy of its real 12-field family settings. A disposable signed-in user recorded two wins after the first account snapshot. One win waited in the durable journal behind an independent SQLite writer. The recovered database contained both results, six kills and the original session. CS2 successfully opened the projected family settings with the new friendly-fire choice. Its Floor 5/TDM fallback represented a CS3 Meltem/Domination selection. The candidate’s exact original selection and journal were retained separately.

Stage the exact approved Git commit with `bash deploy/pilot/stage-release.sh`. The script verifies both the production runtime and its separate root-owned management bundle, including the pinned SDK. Operate with `sudo /usr/bin/python3 -I /opt/cartridge-strike2-pilot/operations/REVIEWED_SHA/deploy/online/manage.py activate FULL_REVIEWED_SHA`. Use that same immutable path for `verify`, `rollback` and `resume`. Production can keep the original CS2 wrapper for its historical services.

Activation takes an exclusive operator lock. Once the Pi reports zero connected and reserved rooms, the manager briefly freezes the dedicated public connector, checks the authority twice, records the previous/candidate revisions in a durable private cutover record and switches the service. It reopens the connector before the public WSS proof. If that proof fails after a player enters, rollback waits for the match and its reconnect reservation to drain. A separate systemd guard thaws the connector after manager loss. A failed or interrupted operation is resumable from the pinned manager using `resume`; it verifies the previous service with two independent public clients. If authority occupancy is unknown, inspect the service before resuming. The probe drops to the game UID. The offline rollback converter runs under that UID on disposable copies and publishes only a validated family envelope and restorable database. The original account database and journal remain private. The retained backup shares the Pi disk. Off-device disaster recovery remains untested.

To repeat only the disposable state conversion, run `node tools/release-recovery.mjs PREVIOUS_RELEASE BACKED_UP_FAMILY_SETTINGS NEW_PRIVATE_DIRECTORY` using absolute paths and the isolated backup. Keep the private files on the host. A handover can publish the resulting proof.json. An operator restoring CS3 after a CS2 interval should compare CS2’s latest preferences with the saved CS3 family envelope before choosing its map and mode. The frozen original, compatible projection, consolidated SQLite recovery and exact cold copies are all retained.

### Recover the public Pages site independently

The public predecessor is main at `5364240599164c0aee278bb0ac2a35d662c3a818`. The release workflow rehearses its return from a candidate in a separate checkout. For a real public rollback, fetch the current main, then run `python3 deploy/online/pages-recovery.py 5364240599164c0aee278bb0ac2a35d662c3a818 origin/main /absolute/new-recovery-tree` from the reviewed CS3 source. In that new checkout create a focused rollback branch, commit the prepared tree, open a normal PR against main and verify its CS2 regression and exact public site jobs. Merge after review, then check the public build, module, existing saves and denied upload URLs. The script preserves original history and records the rollback as a new commit. It leaves CS3 source, private runtime, tests and handovers in place. The emergency Pages configuration publishes the archived public CS2 files under cs2-recovery/, preserves query strings and fragments on the normal entry URLs, and retires the CS3 offline worker. The verifier checks every archived file and redirect. Returning to the normal public CS3 site requires reverting only this recovery commit. The independently versioned Pi release stays under the operator’s control.
