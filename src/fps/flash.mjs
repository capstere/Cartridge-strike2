// Riposte Frontline: flashSeen/flashTick (07-bots.js) and the shader's
// residual decay (09-game.js). Sample in simulation time for either client.
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const unit = value => clamp(value, 0, 1);
const smooth = (min, max, value) => {
  const x = unit((value - min) / (max - min));
  return x * x * (3 - 2 * x);
};

export const FLASH_HEIGHT_OFFSET = .15;
const EXPONENT = .7;
const RESIDUAL_DECAY = 1.4;

export function flashExposure(distance, facing, radius) {
  if (distance >= radius) return 0;
  const range = distance <= 3.5 ? 1 : 1 - smooth(3.5, radius, distance);
  const look = .2 + .8 * smooth(-.2, .75, facing);
  return range * look;
}

// The additive donor shader's .92 * 1.08 peak is almost white. A fully
// exposed view uses actual opaque white in Cartridge's screen overlay.
const peakOpacity = strength => strength >= 1 ? 1 : Math.min(.92, .15 + .85 * strength) * 1.08;

export function applyFlash(actor, strength, time, maxDuration) {
  if (!(strength > .05)) return;
  const duration = maxDuration * strength;
  const remaining = Math.max(0, (actor.flashUntil || 0) - time);
  // As in Riposte, a weak follow-up cannot cut short a stronger flash.
  if (peakOpacity(strength) * duration <= peakOpacity(actor.flashStrength || 0) * remaining) return;
  actor.flashStart = time;
  actor.flashUntil = time + duration;
  actor.flashStrength = strength;
  actor.flash = strength;
}

export function clearFlash(actor) {
  actor.flash = actor.flashStart = actor.flashUntil = actor.flashStrength = 0;
}

export function flashImpairment(actor, time) {
  if (!actor?.alive || !(actor.flashUntil > time)) return 0;
  return actor.flashStrength * unit((actor.flashUntil - time) / (actor.flashUntil - actor.flashStart));
}

export function flashOpacity(actor, time, reducedFlash = false) {
  if (!actor?.alive || !actor.flashStrength || time < actor.flashStart) return 0;
  const remaining = actor.flashUntil - time;
  const duration = actor.flashUntil - actor.flashStart;
  const peak = peakOpacity(actor.flashStrength);
  if (remaining <= -peak / RESIDUAL_DECAY) return 0;

  const fade = clamp(duration * .5, .4, 1.2);
  let opacity;
  if (remaining >= fade) opacity = peak;
  else {
    // The donor carries the previous frame at a decay of 1.4/s while the
    // power curve falls faster. Sample that tangent tail without frame history.
    const ratio = Math.min(1, duration / fade, (peak * EXPONENT / (fade * RESIDUAL_DECAY)) ** (1 / (1 - EXPONENT)));
    const tailStart = fade * ratio;
    opacity = remaining >= tailStart ? peak * (remaining / fade) ** EXPONENT
      : Math.max(0, peak * ratio ** EXPONENT - (tailStart - remaining) * RESIDUAL_DECAY);
  }
  return opacity * (reducedFlash ? .45 : 1);
}
