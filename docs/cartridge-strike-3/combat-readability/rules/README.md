# Shared weapon rules

The baseline is main d161a12. The reference is the vendored Riposte 5.6.0 game, specifically 06i-armes, 07c-controller, 07-bots, 07ca-recul and the body regions in 06b-soldier. Lengths are simulation units, time is in seconds, and all damage values are virtual hit points before CS3 armor or difficulty.

| Stable ID / reference | Magazine + reserve, before → after | Interval, before → after | Tactical / empty reload, before → after | Body per pellet, before → near / far | Falloff start / end | Head / leg multiplier |
| --- | --- | --- | --- | --- | --- | --- |
| smg / mp5 | 30+120 → 30+180 | .075 → 60/900 | 1.8 → 1.9 / 2.3 | 18 → 28 / 15 | 10 / 28 | 1.5 / .85 |
| p9 / m9 | 20+80 → 15+60 | .23 → 60/480 | 1.55 → 1.45 / 1.75 | 23 → 38 / 20 | 8 / 26 | 1.5 / .85 |
| p12 / usp | 12+72 → 12+60 | .29 → 60/420 | 1.55 → 1.5 / 1.8 | 29 → 44 / 24 | 8 / 26 | 1.5 / .85 |
| cr4 / m4 | 30+90 → 30+150 | .095 → 60/780 | 2.1 → 2.1 / 2.6 | 29 → 32 / 22 | 18 / 50 | 1.6 / .85 |
| ar47 / ak47 | 30+90 → 30+120 | .105 → 60/600 | 2.3 → 2.5 / 3 | 34 → 38 / 27 | 18 / 48 | 1.5 / .85 |
| shotgun / m1014 | 8+32 → 8+32 | .85 → 60/240 | 2.6 → .32 start + .46 per shell + .30 end | 13×8 → (22 / 6)×8 | 6 / 20 | 1.2 / .9 |
| sniper / l96 | 5+25 → 5+25 | 1.25 → 60/48 | 2.9 → 3 / 3.4 | 105 → 110 / 110 | 120 / 220 | 2.5 / .8 |

| Stable ID | Baseline standing / moving spread | New standing hip / ADS / movement term | ADS response / FOV multiplier | Reference sight recoil vertical / horizontal |
| --- | --- | --- | --- | --- |
| smg | .006 / .027 | .024 / .0025 / .012 | .17 / .80 | .0078 / .0062 |
| p9 | .010 / .047 | .026 / .004 / .010 | .14 / .85 | .019 / .008 |
| p12 | .010 / .047 | .025 / .0035 / .010 | .15 / .85 | .024 / .009 |
| cr4 | .006 / .036 | .032 / .0012 / .030 | .22 / .72 | .0105 / .0045 |
| ar47 | .006 / .036 | .036 / .0016 / .034 | .25 / .72 | .0145 / .0075 |
| shotgun | .055 / .075 | .075 / .058 / .010 | .22 / .82 | .046 / .016 |
| sniper | .001 / .095 | .090 / 0 / .060 | .36 / .27 | .045 / .010 |

Previously, CS3 used independent yaw/pitch offsets in a square, reduced the cone for a human aiming, and applied flat damage at all distances and body regions. The shared cone now samples a uniform disc. Hip and ADS half-widths are slopes relative to the center ray. With movement, bloom, stance and impairment applied, the HUD can project this same radius onto the screen. The reference uses its fixed pellet cone for buckshot. The preserved slug attachment switches to one projectile with 86 to 46 hit points over the reference 16–52 distance interval, a 1.5 head multiplier and a .85 legs multiplier. It uses its own optic/hip cone.

CS3 keeps its collision distances (65 for pistols, 85 for service rifles and SMG, 30 for shotgun and 130 for sniper, before attachments), maps, cover and authoritative historical body volumes. Linear falloff uses the actual trace distance. The upper 17% of the CS3 box remains the head and the lower half represents the reference leg volumes. The current or rewound standing or crouching height supplies both thresholds. CS3 cannot distinguish individual arms with its player box. NPCs retain their existing neutral/resident geometry.

In the baseline a magazine filled only on completion. The new magazine reaches inventory at 60% of the accepted duration. Firing unlocks at 100%. The original empty/tactical choice survives the transfer and late observation. Shells transfer one at a time. A fire request with a shell available finishes the current insertion and the end phase. Switching preserves already transferred ammunition. A non-final sniper shot blocks reloading through its 1.05-second bolt cycle and the normal 1.25-second fire interval. Switching, death and round changes clear transient actions. The original CS3 launcher, grenades, knife and mission bomb keep their dedicated actions.

The version-one arsenal and account formats persist selection IDs, attachments, camo and progression. They do not persist ammunition or transient phases. A new kit starts with its actual profile capacity. An in-place change of fittings caps its magazine and returns overflow to the reserve up to the issued reserve capacity. Older profiles use the existing validation and entitlement path.

The selected action times use the approved base table above. At the end of 06i-armes.js, the donor standalone game applies a further 0.90 to magazine/shell time and 0.88 to ADS response. CS3 deliberately uses the specified base response and duration. Firing rate uses the original RPM and carries fractional step remainder through the 60 Hz simulation. The CS3 character controller, movement speed, Rush and original look sensitivity settings continue to govern input. Equipped sights scale the selected field of view. A normal firearm draw gates shooting and reloading for .44 seconds. CS3 exposes the selected inventory ID immediately to preserve purchases, swaps and the existing HUD contract.

## Gameplay checks

The comparison fires center-sampled rays through the same standing CS3 hitbox on both revisions. Each case uses 100 HP, fixed health during the volley and either zero or 100 initial armor. The shotgun rows land all eight pellets. The far lane stays within each CS3 trace limit. Each cell below shows trigger pulls to defeat an unarmored target at the near / far distance.

| Weapon | Distances | Before, body | After, body |
| --- | --- | --- | --- |
| Sidearm A | 4 / 35 | 5 / 5 | 3 / 5 |
| Sidearm B | 4 / 35 | 4 / 4 | 3 / 5 |
| Pulse Carbine | 4 / 55 | 4 / 4 | 4 / 5 |
| Arc Rifle | 4 / 55 | 3 / 3 | 3 / 4 |
| Pulse SMG | 4 / 35 | 6 / 6 | 4 / 7 |
| Breach Shotgun | 4 / 25 | 1 / 1 | 1 / 3 |
| Scout Rifle | 4 / 125 | 1 / 1 | 1 / 1 |

The [full 42 paired cases](damage.json) also record head and leg damage, armor absorption and armored shots to defeat. Reproduce the comparison with `node docs/cartridge-strike-3/combat-readability/rules/measure.mjs <before-checkout> <after-checkout>`. The runner imports the game and collision rules from the two supplied checkouts.

Two real Colyseus SDK clients in a loopback room received identical accepted shot IDs and spent ammunition for all seven firearms and the launcher. Each applicable swap interrupted an unfinished reload. Both observers saw inserted magazines while firing was locked, individually conserved shells, and the bolt gate. The [rules-only checkpoint receipt](two-seats.json) records the source commit, local build and per-weapon observations. The joined candidate has its own integration identity.
