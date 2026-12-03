# Short landscape with an active control zone

These captures show Sector H on Floor 5 in a live Endless Solo match with the Clean HUD, Low graphics and manual FIRE. The camera, SMG, three stocked grenade types and zone state are the same in each pair. The Pi used native V3D graphics. Chromium emulated the touchscreen, viewport and display cutouts.

| Surface | Previous layout | Final layout |
| --- | --- | --- |
| 667 × 320, flat display | [![TYPE covers the zone score](before-667x320.jpg)](before-667x320.jpg) | [![TYPE is clear of the zone score](after-667x320.jpg)](after-667x320.jpg) |
| 568 × 320, 26 px left and 24 px right safe areas | [![MORE covers the Analysts score](before-568x320-notch.jpg)](before-568x320-notch.jpg) | [![Both team scores and the mode fit between MORE and PAUSE](after-568x320-notch.jpg)](after-568x320-notch.jpg) |
| 568 × 320, 44 px side safe areas | [![Map touches the sector card](before-568x320-wide.jpg)](before-568x320-wide.jpg) | [![The map and sector card have a visible gap](after-568x320-wide.jpg)](after-568x320-wide.jpg) |

At 667 × 320, TYPE clears the zone card by 27.5 CSS px and the sector score by 36.5 px. At 568 × 320 with the 26 px left inset, the Analysts digit starts 9 px beyond MORE. The score strip has 4 px clearance from MORE and PAUSE. With the wider cutouts, the map clears the zone card by 4 px. The sector name, state, timer, scores and “ENDLESS ACTION ∞” all fit in their panels.

A single match exercised 54 viewport, safe-area and fire-mode combinations, plus three checks at 759, 760 and 761 px around the score-strip breakpoint. Each of the 57 trusted touch presses selected the next stocked type while the SMG stayed equipped. The test measured the visible touch buttons, team score strip, sector card, map and reticle. The separate AIM and FIRE controls toggled aim and fired one round. The default 844 × 328 layout and both sides of the 840 px TYPE breakpoint were included. [Measurements and controls](measurements.json)

A 50 px custom TYPE button retained its 81% horizontal anchor, 23% vertical anchor and 0.75 opacity. The final build also imported a version-1 profile through the actual editor. Run retained its configured position, 49 px size and 0.7 opacity, and the same control became STEADY while scoped. [Optional Run](after-v1-run.jpg) · [Held STEADY](after-v1-steady.jpg)

| Source | Revision | Build | Protocol |
| --- | --- | --- | --- |
| Before | `e591ac0ceafa96cff256f8fbfdbe6c8f462a545b` | `e1909f603acc4b4aaf3facabe4def1ecfb6917685a2ea9ca68b36d9cc7154407` | 25 |
| Final | `6c1b0f9d2f3fdbfd7abe386c36b4e1953d46104f` | `b352d7cae73412847dfee90d46212b4abf0908398935812f784b5c641d25b664` | 25 |

The [focused browser test](../../../../../../tools/mobile-zone-controls-browser.mjs) accepts `FPS_TEST_ORIGIN`, `CHROMIUM_PATH` and `CS3_ZONE_OUTPUT`. Set `CS3_ZONE_EXPECT` to the build hash to enforce its identity. The previous-layout run also sets `CS3_ZONE_BASELINE=1` to confirm that the original overlaps can be reproduced.
