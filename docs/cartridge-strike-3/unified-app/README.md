# One game window

The full app starts at `https://cs2.capstere.com/play/fps/`. Main, Solo, the account panel, Family play, Create room, Join room, Options and the lobby share the game document. The installed app starts and stays in the same scope. Existing profile, family and invitation addresses enter their corresponding panel. A shared invitation is redeemed inside the app.

## Player journey

- Select **Guest · Sign in** on Main. Sign in, create an account or recover an account. After creating or recovering an account, save the recovery code and select **I saved my code** to continue. The account menu shows the signed-in identity.
- Choose **Family play** on Main. Enter the server invitation and family password when prompted. A remembered room can be entered again on the same device under its existing access rules.
- Choose **Play → With friends** to create a private room or enter an invitation. The host can issue an invitation from the lobby. **Options → Back** retains the current player seat, class and host. **Leave room** closes the connection and returns to signed-in Main.
- To use an existing Pages installation, launch it on the device that holds the saves. Select **Download local saves**, keep the file and copy the new game address. Open the address in the browser, install the new app, then import the file inside the app under **Options → Game**. A regular browser can use **Open full game** in the same tab. The download screen stays inside an installed Pages window. The old copy remains on the device. Accounts, progression and room membership continue to use the existing server.

## Verification

The full journey driver is `tools/unified-app-browser.mjs`. Its receipt records the browser, viewport, build identity, document retention, extra tabs and closed room connections. Desktop, portrait and landscape use the same controls a player uses. The installed run explicitly installs and launches the app through desktop Chromium. The two-origin test in `tools/local-saves-browser.mjs` transfers real local characters and compares their content and selections across independently stored origins.

Production recovery starts from the approved #81 revision `3c5605142dc7e35987b7fd02ed10983521a1cba1` and build `863a7826d4b53fd2980a71deb060867c85c9e8f8ea73bdd9104b40d668085efa`. This preview uses an isolated server, account database, room settings and access codes.
