// Gameplay defaults from docs/FPS_SPEC.md. Every timer uses simulation seconds.
export const TEAMS = Object.freeze({ analysts: 'Analysts', counterAnalysts: 'Counter Analysts' });
export const DEFAULT_DIFFICULTY = 'casual';
// Only enemy behaviour and enemy damage to the human differ. Health, player
// weapon damage, economy, geography and every objective timer remain shared.
export const DIFFICULTIES = Object.freeze({
  casual: Object.freeze({ id: 'casual', name: 'Casual', description: 'Recommended. Enemies react more slowly, fire short bursts and deal 55% damage to you.',
    reactionMin: .9, reactionMax: 1.2, turnSpeed: 2.5, initialAimError: .17, steadyAimError: .035, settleTime: 2,
    distanceErrorScale: 18, movingAimPenalty: .32, hurtAimPenalty: 2.4, hurtRecovery: 1.1,
    burstMin: 2, burstMax: 3, pauseMin: .75, pauseMax: 1.15, reacquireGrace: .65, humanAttackers: 2, humanDamage: .55 }),
  normal: Object.freeze({ id: 'normal', name: 'Normal', description: 'Enemies react faster, fire more often and deal full damage.',
    reactionMin: .48, reactionMax: .7, turnSpeed: 4.5, initialAimError: .10, steadyAimError: .023, settleTime: 1.15,
    distanceErrorScale: 28, movingAimPenalty: .22, hurtAimPenalty: 1.5, hurtRecovery: .8,
    burstMin: 3, burstMax: 5, pauseMin: .35, pauseMax: .6, reacquireGrace: .75, humanAttackers: 3, humanDamage: 1 }),
  hard: Object.freeze({ id: 'hard', name: 'Hard', description: 'Enemies react quickly, aim more accurately and fire longer bursts. Full damage and normal visibility rules apply.',
    reactionMin: .23, reactionMax: .38, turnSpeed: 7.5, initialAimError: .065, steadyAimError: .015, settleTime: .65,
    distanceErrorScale: 40, movingAimPenalty: .14, hurtAimPenalty: .9, hurtRecovery: .6,
    burstMin: 4, burstMax: 7, pauseMin: .18, pauseMax: .35, reacquireGrace: .85, humanAttackers: 5, humanDamage: 1 }),
});
export const TEAMMATE_DIFFICULTY = Object.freeze({ ...DIFFICULTIES.normal, id: 'teammate', name: 'Teammate',
  reactionMin: .32, reactionMax: .32, turnSpeed: 6, initialAimError: .06, steadyAimError: .018, settleTime: .6,
  burstMin: 4, burstMax: 6, pauseMin: .18, pauseMax: .35, humanDamage: 1 });
export const CONFIG = Object.freeze({
  difficulty: DEFAULT_DIFFICULTY, mode: 'classic', friendlyFire: false, hostageDamage: false, wanderers: true, respawnDelay: 3, spawnProtection: 1.8,
  fixedStep: 1 / 60, maxCatchUp: .05, buyTime: 15, roundTime: 120, bombTime: 40,
  plantTime: 3, defuseTime: 5, resultTime: 5, matchWins: 5,
  health: 100, startMoney: 800, winMoney: 3250, lossMoney: 1400,
  lossIncrement: 500, maxLossMoney: 3400, killMoney: 300, maxMoney: 16000,
  radius: .20, standingHeight: 1.70, crouchingHeight: 1.08,
  runSpeed: 4.2, sneakSpeed: 1.65, crouchSpeed: 1.35, botSpeed: 3.15,
  hostageSpeed: 2.9, gravity: 18, jumpSpeed: 5.4,
  interactDistance: 1.65, buyRadius: 5, smokeDuration: 16, smokeRadius: 3.4,
  grenadeFuse: 1.8, grenadeSpeed: 9, grenadeRadius: .10,
  flashDuration: 3, flashRadius: 18, heRadius: 6,
  botDecisionInterval: .18, botVision: 32, botFov: 2.55,
  botMemory: 5, botFire: true,
});

// Game profiles adapted from Riposte 5.6.0 06i-armes.js. Copyright 2026 BenDBSS, MIT.
// range limits CS3 collision. falloffStart/End bound the independent damage curve.
const pistol = {slot:'pistol', cost:0, range:65, pellets:1, automatic:false};
const primary = {slot:'primary', range:85, pellets:1, automatic:true};
export const WEAPONS = Object.freeze({
  p9: { ...pistol, id:'p9', name:'Sidearm A', team:'analysts', donorKey:'m9', magazine:15, reserve:60, interval:60/480,
    damage:38, farDamage:20, falloffStart:8, falloffEnd:26, headMultiplier:1.5, legMultiplier:.85,
    spread:.026, adsSpread:.004, movingSpread:.010, recoil:.019, adsTime:.14, adsFov:.85, reload:1.45, reloadEmpty:1.75 },
  p12: { ...pistol, id:'p12', name:'Sidearm B', team:'counterAnalysts', donorKey:'usp', magazine:12, reserve:60, interval:60/420,
    damage:44, farDamage:24, falloffStart:8, falloffEnd:26, headMultiplier:1.5, legMultiplier:.85,
    spread:.025, adsSpread:.0035, movingSpread:.010, recoil:.024, adsTime:.15, adsFov:.85, reload:1.50, reloadEmpty:1.80 },
  ar47: { ...primary, id:'ar47', name:'Arc Rifle', team:'analysts', cost:2700, donorKey:'ak47', magazine:30, reserve:120, interval:60/600,
    damage:38, farDamage:27, falloffStart:18, falloffEnd:48, headMultiplier:1.5, legMultiplier:.85,
    spread:.036, adsSpread:.0016, movingSpread:.034, recoil:.0145, adsTime:.25, adsFov:.72, reload:2.5, reloadEmpty:3.0 },
  cr4: { ...primary, id:'cr4', name:'Pulse Carbine', team:'counterAnalysts', cost:3100, donorKey:'m4', magazine:30, reserve:150, interval:60/780,
    damage:32, farDamage:22, falloffStart:18, falloffEnd:50, headMultiplier:1.6, legMultiplier:.85,
    spread:.032, adsSpread:.0012, movingSpread:.030, recoil:.0105, adsTime:.22, adsFov:.72, reload:2.1, reloadEmpty:2.6 },
  smg: { ...primary, id:'smg', name:'Pulse SMG', cost:1250, donorKey:'mp5', magazine:30, reserve:180, interval:60/900,
    damage:28, farDamage:15, falloffStart:10, falloffEnd:28, headMultiplier:1.5, legMultiplier:.85,
    spread:.024, adsSpread:.0025, movingSpread:.012, recoil:.0078, adsTime:.17, adsFov:.8, reload:1.9, reloadEmpty:2.3 },
  shotgun: { ...primary, id:'shotgun', name:'Breach Shotgun', cost:1800, donorKey:'m1014', magazine:8, reserve:32, interval:60/240,
    automatic:false, pellets:8, range:30, damage:22, farDamage:6, falloffStart:6, falloffEnd:20, headMultiplier:1.2, legMultiplier:.9,
    spread:.075, adsSpread:.058, movingSpread:.010, recoil:.046, adsTime:.22, adsFov:.82,
    shellStart:.32, shellTime:.46, shellEnd:.30, reload:.32+.46+.30, reloadEmpty:.32+8*.46+.30 },
  sniper: { ...primary, id:'sniper', name:'Scout Rifle', cost:4750, donorKey:'l96', magazine:5, reserve:25, interval:60/48,
    automatic:false, boltTime:1.05, range:130, damage:110, farDamage:110, falloffStart:120, falloffEnd:220, headMultiplier:2.5, legMultiplier:.8,
    spread:.09, adsSpread:0, movingSpread:.06, recoil:.045, adsTime:.36, adsFov:.27, reload:3.0, reloadEmpty:3.4 },
  bazooka: { ...primary, id: 'bazooka', name: 'Rocket Launcher', cost: 3600, magazine: 1, reserve: 5, damage: 150, interval: 1.1, reload: 2.8, range: 88, spread: 0, movingSpread: 0, automatic: false, recoil: .06, projectile: true },
  knife: { id: 'knife', name: 'Knife', slot: 'knife', cost: 0, damage: 45, range: 1.65, interval: .6, pellets: 1, spread: 0, movingSpread: 0, recoil: .035 },
  smoke: { id: 'smoke', name: 'Smoke Cartridge', slot: 'grenade', cost: 300, limit: 1, interval: .6 },
  flash: { id: 'flash', name: 'Flash Cartridge', slot: 'grenade', cost: 200, limit: 2, interval: .6 },
  he: { id: 'he', name: 'HE Cartridge', slot: 'grenade', cost: 300, limit: 1, interval: .6 },
  bomb: { id: 'bomb', name: 'Mission bomb', slot: 'bomb', cost: 0 },
  armor: { id: 'armor', name: 'Body armor', slot: 'armor', cost: 650 },
});

export const PRIORITY = Object.freeze({ detonation: 0, defuse: 1, rescue: 2, elimination: 3, draw: 3, timeout: 4 });
export function seededRandom(seed = 1) {
  let value = seed >>> 0;
  return () => { value += 0x6D2B79F5; let n = value; n = Math.imul(n ^ n >>> 15, n | 1); n ^= n + Math.imul(n ^ n >>> 7, n | 61); return ((n ^ n >>> 14) >>> 0) / 4294967296; };
}
