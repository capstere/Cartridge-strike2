export const HEALTH_CAP = 100;
const HEALTH_RECOVERY_DELAY = 4.5;
const HEALTH_PER_SECOND = 45;

export function regenerateHealth(actors, time, dt, startingHealth) {
  const maximum = Math.min(startingHealth, HEALTH_CAP);
  for (const actor of actors) {
    if (!actor.alive || actor.hp >= maximum ||
        (actor.controllerType !== 'human' && actor.controllerType !== 'bot') ||
        !Number.isFinite(actor.hurtTime)) continue;
    // The threshold can fall partway through a tick. Roundoff at the exact
    // boundary must not grant a sliver of healing before the next tick.
    const eligible = time - (actor.hurtTime + HEALTH_RECOVERY_DELAY);
    if (eligible > 1e-8) {
      actor.hp = Math.min(maximum, actor.hp + Math.min(dt, eligible) * HEALTH_PER_SECOND);
    }
  }
}
