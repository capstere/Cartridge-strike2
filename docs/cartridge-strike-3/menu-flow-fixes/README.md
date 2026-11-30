# Family play and menu return

This follow-up to [PR #80](https://github.com/capstere/Cartridge-strike2/pull/80) starts from main `9e740fdeb75b979e28cc5fb851aca24abb748390`. The pull request carries the HTTPS preview, browser receipts and hosted checks. The room uses disposable access codes and a separate account database.

## Walkthrough

1. Choose **Family play** on Main. First-time visitors enter the server invite, then their player name and the family password. A device with remembered room access sees its usual shorter form.
2. **Back to menu** works before joining, including after a rejected code or connection error. **Cancel** withdraws a pending join. Pages links carry a fixed return marker through both forms. Direct and new-tab links use the Pi's public Main by default. A pilot without that public game uses the Pages menu.
3. In the waiting room, open **Options**, choose a category and select **Back**. The same seat, class and host controls are still present. **Leave room** closes the session and opens Main with the current account.
4. Choose **Sign in** to use an existing account in Solo, or **Recover account** to recover one. New registrations are paused on both the profile page and the game menu. The server rejects registration while the pause is active.
5. On a portrait screen, the Solo class and Start now appear before the briefing. Video options show the Low preset's resolution and shadow information in the accompanying quality text. Lobby choices have room for the full team and map names.

## Verification and release

- `tools/menu-account-polish-browser.mjs` walks the guest and signed-in menus, saved settings and class, both admission errors, a transport error, a delayed reservation, host and guest Options, and voluntary departure. It also checks a separate tab at the mirrored Pages project path. Supply `CS3_POLISH_CHARACTER` with a local compatible test operator to include the saved-character reload.
- The existing Windows desktop menu journey runs for `cs3/menu-*` pull requests. The mobile browser tests use touch emulation.
- At the start of this follow-up, Pages deployed main `9e740fdeb75b979e28cc5fb851aca24abb748390`, build `8b466d6111290e6d6d761b950f2121d2ce033fb286799993429441d68a3ff6ca`. The Pi runs `de1e3c00ddc1befaba055fef3693361d2d0cc153`, build `6e91b09c3366ce0291dffbb35bfde40a6f47f001ea35c373d2b5a0deb6566a8e`. Its previous release is `ea4467672af055c013380e7542be32cc1a32a27f`.
- After review, use the [existing operator release process](../../../deploy/online/README.md). The [separate first-match investigation](../menu-account-polish/PI_FIRST_MATCH.md) remains open.

At 390 × 844, after the entrance animation, the top of Class moved from 1,024 to 170 CSS pixels and Start from 1,182 to 250. Both controls passed center hit tests without scrolling. [Before](evidence/portrait-before.jpg) · [After](evidence/portrait-after.jpg)

The first publicly tested export was staged from `36451b660893c65db61a9919848f1a015e71996e`, protocol 23, build `e8ef7986919012392600e7276618dc11335270da485c9c06593f9c99b37aca59`. A fresh client on that HTTPS origin signed in with an existing preview account, entered the protected room, selected a class, kept host through Options and returned to Main. One WSS opened and closed. [Public browser receipt](evidence/preview-browser.json) · [320 px Video settings](evidence/video-320.jpg) · [PR #81](https://github.com/capstere/Cartridge-strike2/pull/81)

The final candidate is build `863a7826d4b53fd2980a71deb060867c85c9e8f8ea73bdd9104b40d668085efa`. It loads the private session module before displaying the admission form. In the expired-invite reproduction the matchmaker then reports an expired session and offers **Sign in again**. The latest preview link, exported revision and hosted runs are on PR #81.
