# Combat readability candidate

The integration branch starts at main `d161a12683beef50dd1e85b00eac786a95b000d9` (PR #84). The Pi reported live gameplay `6d2684f8e735480fceb6a79d83aa74a121a09b2b`, protocol 23, build `0cd7940a`, and recovery `3c5605142dc7e35987b7fd02ed10983521a1cba1` at the start of this work. The candidate uses separate runtime and account data.

## Measurement baseline

A fresh native Chromium process on Pi V3D reproduced the first-match hitch in Floor 5 Solo Endless. Two post-control intervals exceeded 250 ms, with a maximum of 3,583 ms. The warm replay peaked at 100 ms. The original owner images have different game states and no matching camera or resolution telemetry.

## Integration in progress

The loading work tracks the actual rendered surface and prepares the selected spawn before control. The seven stable inventory keys carry the selected donor profiles through shared game rules. Combat presentation uses confirmed simulation events. The final review, comparisons, exact build and preview will be recorded here after integration.
