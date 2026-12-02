/**
 * Precision controls adapted to Cartridge Strike from Riposte: Frontline 5.6.0.
 * References: 09qd-visee.js (touch friction), 07c-controller.js (ADS spread and
 * delayed auto-reload), 07ca-recul.js (ADS multiplier). Copyright 2026 BenDBSS.
 * MIT attribution retained in licenses/riposte-MIT.txt and riposte-NOTICE.md.
 * No aim snapping/tracking, imported animations or restricted assets.
 */
import { WEAPONS } from './config.mjs';

export const clamp01 = value => Math.max(0, Math.min(1, Number(value) || 0));
export const canAim = weapon => {
  const w = WEAPONS[weapon];
  return !!w && !w.projectile && ['primary', 'pistol'].includes(w.slot);
};
export function advanceAim(amount, wanted, dt, weapon) {
  const rate = weapon?.donorKey ? 2.2 / Math.max(.05, weapon.adsTime) : 14;
  return amount + ((wanted ? 1 : 0) - amount) * (1 - Math.exp(-rate * Math.max(0, Math.min(.1, dt))));
}
export function aimFov(weapon, zoom = 1, baseFov = 76) {
  const base = WEAPONS[weapon];
  return (base?.adsFov ? baseFov * base.adsFov : weapon === 'sniper' ? 24 : weapon === 'shotgun' ? 60 : 52) / zoom;
}
export const isManualOnly = weapon => {
  const w = WEAPONS[weapon];
  return !w || !!w.projectile || ['grenade', 'bomb', 'armor'].includes(w.slot);
};

/** The slope of the simulated shot cone, projected by the HUD in screen pixels. */
export function shotSpread(actor, weapon) {
  const w = typeof weapon === 'string' ? WEAPONS[weapon] : weapon;
  if (!w) return 0;
  if (!w.donorKey) return ((actor.moving || 0) > .3 ? w.movingSpread : w.spread) + (actor.recoil || 0) * .18 + (actor.flash || 0) * .12;
  const aim = clamp01(actor.aimAmount);
  const flash = (actor.flash || 0) * .12;
  if (w.pellets > 1) return w.spread + (w.adsSpread - w.spread) * aim + flash;
  const moving = Math.min(1.5, (actor.moving || 0) / 4.75);
  let spread = w.spread + (w.adsSpread - w.spread) * aim * aim;
  spread += w.movingSpread * moving * (1 - aim * .7) + (actor.shotBloom || 0) * (1 - aim * .6);
  if (actor.onGround === false) spread += .05;
  if (actor.crouching) spread *= .8;
  if (w.bipod && actor.crouching && actor.moving < .4) spread *= .6;
  if (w.boltTime && aim < .95) spread = Math.max(.06, spread);
  return spread + flash;
}

// Uniform disc in the plane perpendicular to the actual camera/authority ray.
// Slope zero retains that exact ray, even when looking nearly straight up/down.
export function spreadDirection(forward, spread, random) {
  if (!spread) return forward;
  const angle = random() * Math.PI * 2;
  const radius = Math.sqrt(random()) * spread;
  const right = Math.cos(angle) * radius, up = Math.sin(angle) * radius;
  const horizontal = Math.hypot(forward.x, forward.z);
  const rx = horizontal > 1e-8 ? -forward.z / horizontal : 1;
  const rz = horizontal > 1e-8 ? forward.x / horizontal : 0;
  const scale = 1 / Math.sqrt(1 + radius * radius);
  return {
    x:(forward.x + rx * right - rz * forward.y * up) * scale,
    y:(forward.y + horizontal * up) * scale,
    z:(forward.z + rz * right + rx * forward.y * up) * scale,
  };
}

export function firearmDamage(weapon, distance, zone) {
  if (!weapon.donorKey) return weapon.damage;
  const fraction = clamp01((distance - weapon.falloffStart) / (weapon.falloffEnd - weapon.falloffStart));
  const body = weapon.damage + (weapon.farDamage - weapon.damage) * fraction;
  return body * (zone === 'head' ? weapon.headMultiplier : zone === 'legs' ? weapon.legMultiplier : 1);
}

/** Friction slows a finger near a VISIBLE enemy. It never changes the aim itself. */
export function aimFriction(game, yaw, pitch) {
  const p = game?.player;
  if (!p?.alive || game.phase !== 'active' || game.state.paused || p.flash >= .3 ||
      p.action || !canAim(p.weapon) || !Number.isFinite(yaw) || !Number.isFinite(pitch)) return 1;
  const w = WEAPONS[p.weapon], from = { x: p.x, y: p.y + p.height - .12, z: p.z };
  const cp = Math.cos(pitch), forward = { x: -Math.sin(yaw) * cp, y: Math.sin(pitch), z: -Math.cos(yaw) * cp };
  let friction = 1;
  for (const other of game.actors) {
    if (!other.alive || other === p || !other.team || (game.state.mode!=='ffa'&&other.team === p.team)) continue;
    // Closest height on the body to the sightline avoids only helping at chest height.
    const flat = Math.hypot(other.x - from.x, other.z - from.z);
    const to = { x: other.x, y: Math.max(other.y + .12, Math.min(other.y + other.height - .08,
      from.y + Math.tan(pitch) * flat)), z: other.z };
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
    const distance = Math.hypot(dx, dy, dz);
    if (distance < .5 || distance > Math.min(w.range, 60)) continue;
    const angle = Math.acos(Math.max(-1, Math.min(1, (dx * forward.x + dy * forward.y + dz * forward.z) / distance)));
    const radius = Math.atan2(other.radius || .2, distance), cone = radius + .065;
    if (angle > cone) continue;
    if (!game.world.segmentClear(from, to, { vision: false }) || game.smokeBlocks(from, to)) continue;
    friction = Math.min(friction, 1 - .4 * clamp01((cone - angle) / Math.max(.001, cone)));
  }
  return friction;
}

/** Stable empty magazine for 300 ms triggers the existing reload action once. */
export class EmptyMagazineReload {
  constructor() { this.reset(); }
  reset() { this.item = null; this.actor = null; this.since = null; this.weapon = null; }
  tick(game, enabled = true, interacting = false) {
    const p = game?.player, w = WEAPONS[p?.weapon];
    const allowed = enabled && p?.alive && game.phase === 'active' && !game.state.paused &&
      !p.action && !interacting && !p.reloadUntil && w?.reload && ['primary', 'pistol'].includes(w.slot);
    if (!allowed) { this.reset(); return false; }
    const item = game.item(p);
    if (!item || item.ammo > 0 || !(item.reserve > 0)) { this.reset(); return false; }
    const actorKey=game.network?p.id+':'+p.lifeId+':'+p.controlEpoch:p;
    const itemKey=game.network?item.id:item;
    if (itemKey !== this.item || actorKey !== this.actor || p.weapon !== this.weapon || this.since === null) {
      this.item = itemKey; this.actor = actorKey; this.weapon = p.weapon; this.since = game.state.time;
      return false;
    }
    if (game.state.time - this.since < .30 - 1e-8) return false;
    this.reset();
    return game.reload(p);
  }
}

/** Reach every usable firearm/knife with one touch; never select an explosive. */
export function nextWeapon(actor) {
  const ids = [actor?.inventory?.primary?.id, actor?.inventory?.pistol?.id,
    actor?.inventory?.knife?.id].filter(Boolean);
  if (!ids.length) return null;
  return ids[(ids.indexOf(actor.weapon) + 1) % ids.length];
}
