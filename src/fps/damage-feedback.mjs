import {HEALTH_CAP} from './health.mjs';

const clear = Object.freeze({hitOpacity: 0, edgeOpacity: 0, direction: null});
const unit = value => Math.min(1, Math.max(0, value));

export function damageFeedback(actor, time, {hit, reducedFlash = false, reducedMotion = false} = {}) {
  if (!actor?.alive || !Number.isFinite(actor.hp)) return clear;

  const missing = unit(1 - actor.hp / HEALTH_CAP);
  const age = time - actor.hurtTime;
  const matchingHit = hit && hit.actorId === actor.id && hit.time === actor.hurtTime &&
    hit.lifeId === (actor.lifeId ?? 0) && hit.controlEpoch === (actor.controlEpoch ?? 0);
  // The latest authoritative hurt time also covers missing event details, for
  // example when a hit arrives while the online player's controls are disabled.
  const strength = matchingHit ? hit.amount / 90 : Math.min(.36, missing);
  const hitOpacity = Number.isFinite(age) && age >= 0
    ? Math.max(0, Math.min(.8, Math.max(.2, strength)) - age * .9) * (reducedFlash ? .48 : .75)
    : 0;

  // Shape the red edge around missing health. The donor's mild 7 rad/s pulse
  // stays at the screen edge, with steady feedback in either reduced mode.
  const severity = unit((missing - .15) / .65);
  const edge = severity * severity * (3 - 2 * severity);
  const pulse = reducedFlash || reducedMotion ? 1 : 1 + .1 * Math.sin(time * 7) * missing * missing;
  return {
    hitOpacity,
    edgeOpacity: edge * missing * pulse * (reducedFlash ? .38 : .65),
    direction: hitOpacity > 0 && matchingHit ? hit.direction ?? null : null,
  };
}
