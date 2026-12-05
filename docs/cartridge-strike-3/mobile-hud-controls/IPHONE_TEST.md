# Five checks on Jesper’s iPhone

Open the preview link in [PR #101](https://github.com/capstere/Cartridge-strike2/pull/101) in **Safari**. Choose **Play → Solo → Start match** and turn the phone sideways. The preview has its own accounts and room data. Guest Solo starts from the main menu. For a second player, use **Play → With friends → Create room** and share the invitation shown in the lobby. Both players must use the preview origin. The preview’s server invite is supplied privately to Jesper.

| Check | Try this on the phone |
| --- | --- |
| 1. FIRE drag | Move with the left thumb. Hold FIRE with the right thumb and slide past its edge and across a nearby control. Turning and firing should continue. Lift to stop manual fire, then interrupt a second hold by leaving Safari and returning. Check that the trigger released. Repeat with optional auto-fire enabled in Controls. Use WEAPON twice from the primary and repeat in empty space with the knife. |
| 2. Fresh press | Keep a look finger down as a pickup becomes reachable or a bonus becomes ready. Moving or lifting that finger should do nothing to the new action. Lift and tap it again to act. If grenade stock returns under a look finger, keep that finger down and lift it. There should be no throw. With stock available, start a fresh press on the grenade button, drag to aim, then release. Check for one grenade and no firearm shot. |
| 3. Contrast and reach | Move past a white wall and into a darker room. Check the crosshair, attack icon, ammo, health/armor and bonus states while moving. Note any unreadable icon, unintended tap or control you cannot reach with two thumbs. |
| 4. Safari layout | Expand and collapse Safari’s bars. Try both landscape orientations and rotate to portrait and back. Resume if the game pauses. Check the notch, Home indicator, control positions and whether a previous hold has stopped. |
| 5. Your saved layout | On the original origin export your touch profile from **Options → Controls → Edit touch layout**. Import and save it on the preview. Check positions, sizes, opacity, firing preference and WEAPON/knife after reloading. In the preview editor try **Reset to new default layout** and save explicitly. |

If a saved profile is unavailable, the [example v1 export](example-v1-layout.json) has a custom FIRE, WEAPON and RELOAD with optional auto-fire enabled. Paste its JSON into the preview editor’s import field. To preserve your own settings, export them first.

Send the iPhone model, iOS/Safari version, which layout and browser-bar position you used, the CSS/visual viewport dimensions if available, and one result for checks 1–5. Add a screenshot or short reproduction for anything that felt wrong. These physical checks await Jesper’s feedback.
