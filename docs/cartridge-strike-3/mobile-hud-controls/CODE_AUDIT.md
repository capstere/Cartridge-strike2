# Mobile HUD: current-code audit

**5 December 2026; inspected main `4e5d36c34f21ebf426489841639309dfa187d1d4`.** Issue #98 was open as preparation, with no open PRs returned. Unpublished work on the Pi is unknown. This is source inspection, not a fresh runtime reproduction, physical-device test or production verification.

## Features already present

The revised HUD should reuse these controls rather than introduce parallel implementations.

| Feature | Current behavior and source |
| --- | --- |
| FIRE with aiming | A captured FIRE pointer holds fire and sends its drag deltas to `onLook`; release/cancel ends the action. [MobileControls](https://github.com/capstere/Cartridge-strike2/blob/4e5d36c34f21ebf426489841639309dfa187d1d4/src/fps/mobile-controls.mjs#L132-L197) |
| Auto-fire | Defaults on for Solo, off for fresh network mode; explicit saved preference wins. FIRE is conditionally hidden. The screenshot is consistent with auto-fire, not proof that manual firing is absent. [Settings](https://github.com/capstere/Cartridge-strike2/blob/4e5d36c34f21ebf426489841639309dfa187d1d4/src/fps/app.mjs#L65-L70) · [Visibility](https://github.com/capstere/Cartridge-strike2/blob/4e5d36c34f21ebf426489841639309dfa187d1d4/src/fps/tactical-controls.mjs#L164-L177) |
| Movement and AIM | Floating joystick is default; fixed is available. AIM supports tap-toggle, temporary hold and dragging. Optional double-tap aim is enabled by default. [Defaults/help](https://github.com/capstere/Cartridge-strike2/blob/4e5d36c34f21ebf426489841639309dfa187d1d4/src/fps/mobile-profile.mjs#L1-L42) |
| ADS and assistance | Per-weapon FOV/timing, look/zoom sensitivity and visible-target friction already exist. Friction slows touch by up to 40%; it does not rotate or pull aim. [Tactical rules](https://github.com/capstere/Cartridge-strike2/blob/4e5d36c34f21ebf426489841639309dfa187d1d4/src/fps/tactical-rules.mjs#L15-L97) |
| Empty-magazine reload | Enabled by default; requests the existing reload once after a stable empty magazine for 300 ms, subject to eligibility/reserves. [Reload rules](https://github.com/capstere/Cartridge-strike2/blob/4e5d36c34f21ebf426489841639309dfa187d1d4/src/fps/tactical-rules.mjs#L99-L118) |
| HUD editor | Drag, size, opacity, save/reset and versioned import/export already exist. Settings use browser localStorage; this audit establishes no cloud/account synchronization. [Editor](https://github.com/capstere/Cartridge-strike2/blob/4e5d36c34f21ebf426489841639309dfa187d1d4/src/fps/mobile-layout.mjs) · [Persistence](https://github.com/capstere/Cartridge-strike2/blob/4e5d36c34f21ebf426489841639309dfa187d1d4/src/fps/app.mjs#L349) |
| Combat feedback | Body/head/kill markers, damage direction and low-ammo state already exist. [Combat HUD](https://github.com/capstere/Cartridge-strike2/blob/4e5d36c34f21ebf426489841639309dfa187d1d4/src/fps/combat-hud.mjs#L82-L185) · [Low ammo](https://github.com/capstere/Cartridge-strike2/blob/4e5d36c34f21ebf426489841639309dfa187d1d4/src/fps/focus-hud.mjs#L7-L8) |

## WEAPON and equipped knife

WEAPON invokes the existing cycle **primary → pistol → knife**, excluding explosives. [Cycle and test](https://github.com/capstere/Cartridge-strike2/blob/4e5d36c34f21ebf426489841639309dfa187d1d4/tools/precision.test.mjs#L80-L83).

With **auto-fire off**, FIRE is visible for knife and requests its ordinary attack. Manual holding does not automatically repeat this nonautomatic weapon. With **auto-fire on**, FIRE is hidden for knife too, but knife is explicitly eligible for reticle-triggered attacks within its range and cover/body/smoke rules. Network code generates ordinary attack edges; it grants no special authority. [Target query](https://github.com/capstere/Cartridge-strike2/blob/4e5d36c34f21ebf426489841639309dfa187d1d4/src/fps/game.mjs#L381-L410) · [Network input](https://github.com/capstere/Cartridge-strike2/blob/4e5d36c34f21ebf426489841639309dfa187d1d4/src/fps/network/session.mjs#L694-L727).

Thus knife selection/combat exists, but auto mode provides no visible manual trigger for an intentional empty-space swing. One stable attack position with a knife icon can reuse the existing attack; its visibility policy needs an explicit design decision.

Preserve the equipped knife, WEAPON cycle and current immediate accepted-hit behavior, **45 base damage, 1.65 m range and 0.6 s cadence**. Improve its fitted blade/hand animation. Withdraw the earlier proposed `quickMelee`, delayed contact, T/R3 bindings and Knife-in-MORE requirements from #98. A new return-to-firearm mechanic was an overinterpretation of the reference, not necessary for this owner correction. [Current knife](https://github.com/capstere/Cartridge-strike2/blob/4e5d36c34f21ebf426489841639309dfa187d1d4/src/fps/config.mjs#L67).

## USE: availability differs from execution

The HUD shows USE for a real interaction **or any nearest door**. The door query checks horizontal centre distance below 2.2 m, without viewing direction, line of sight, height or useful door state. [HUD](https://github.com/capstere/Cartridge-strike2/blob/4e5d36c34f21ebf426489841639309dfa187d1d4/src/fps/focus-hud.mjs#L171-L175) · [Door query](https://github.com/capstere/Cartridge-strike2/blob/4e5d36c34f21ebf426489841639309dfa187d1d4/src/fps/doors.mjs#L69).

In Endless without weapon drops, `Game.interact()` returns immediately: proximity can advertise an unusable action. Ordinary doors also open automatically on approach through their own update, independently of USE. A door opening without a tap therefore does not prove a false interaction input. [Interaction execution](https://github.com/capstere/Cartridge-strike2/blob/4e5d36c34f21ebf426489841639309dfa187d1d4/src/fps/game.mjs#L669-L692) · [Automatic doors](https://github.com/capstere/Cartridge-strike2/blob/4e5d36c34f21ebf426489841639309dfa187d1d4/src/fps/doors.mjs#L41-L56).

Genuine bomb/hostage/pickup queries already check applicable phase/team/state, reach and visibility; execution adds busy/hold conditions. They do not require exact crosshair alignment. Only duration actions such as plant/defuse need **Hold**; pickups/escort have different semantics. Reuse/refine a narrow, side-effect-free current-action query shared by prompt and execution, rather than inventing new interaction ranges or a global framework. Automatic doors should not advertise an unnecessary manual action. [Queries and labels](https://github.com/capstere/Cartridge-strike2/blob/4e5d36c34f21ebf426489841639309dfa187d1d4/src/fps/game.mjs#L637-L667).

Conditional hiding currently applies only to Clean. Held controls remain present for pointer cleanup. The revised genuine-availability rule should cover gameplay in both styles while preserving release/cancel handling. A newly appearing control requires a fresh press and cannot capture an existing camera drag. Visibility code itself does not set interact input.

## Bonus rings must represent real states

Bonuses are earned through eligible-kill progression: UAV/Rage/Immortal thresholds are **3/5/8**, with charges and ready/active/spent states. Active durations are **15/15/8 seconds**. They are not generic automatically recharging abilities. Claude's “Rage 8 s cooldown” is mockup notation, not a rule to implement. Rings may show earned progress or active remaining time with distinguishable states. [Bonus rules](https://github.com/capstere/Cartridge-strike2/blob/4e5d36c34f21ebf426489841639309dfa187d1d4/src/fps/bonuses.mjs#L4-L43) · [Presentation](https://github.com/capstere/Cartridge-strike2/blob/4e5d36c34f21ebf426489841639309dfa187d1d4/src/fps/bonus-hud.mjs#L14-L24).

**Owner clarification, 5 December (1A, 2A):** false-positive USE visibility only; keep automatic doors. Manual FIRE is the main mobile control, optional auto-fire retained, and the same attack control must remain available with either firing setting and use a knife icon for equipped knife. The existing behavior described above is a baseline, not the desired final visibility policy. See [the confirmed plan](PLAN.md) and [issue #99](https://github.com/capstere/Cartridge-strike2/issues/99). Preserve saved layouts and input ownership; avoid new aim magnetism, ADS tuning, gyro, peek or combat rebalance in this bounded HUD work.
