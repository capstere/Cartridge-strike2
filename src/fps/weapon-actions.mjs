// Adapted from Riposte 5.6.0 07c-controller.js. Copyright 2026 BenDBSS, MIT.
// Simulation seconds only. Both Solo and the room tick the same item and clock.
const EPS = 1e-8;

export function copyWeaponHandling(to, from) {
  to.reloadPhase = from?.reloadPhase || '';
  to.reloadPhaseAt = from?.reloadPhaseAt || 0;
  to.reloadPhaseDuration = from?.reloadPhaseDuration || 0;
  to.reloadEmpty = !!from?.reloadEmpty;
  to.boltUntil = from?.boltUntil || 0;
  to.equipUntil = from?.equipUntil || 0;
  to.shotBloom = from?.shotBloom || 0;
}

export function cancelReload(actor) {
  actor.reloadPhase = '';
  actor.reloadStartedAt = actor.reloadDuration = actor.reloadUntil = 0;
  actor.reloadPhaseAt = actor.reloadPhaseDuration = 0;
  actor.reloadEmpty = actor.stopShells = false;
  actor.reloadingItem = null;
}

export function resetWeaponHandling(actor) {
  cancelReload(actor);
  actor.equipUntil = actor.boltUntil = actor.shotBloom = actor.aimAmount = 0;
  actor.aiming = false;
}

function phase(actor, name, at, duration) {
  actor.reloadPhase = name;
  actor.reloadPhaseAt = at;
  actor.reloadPhaseDuration = duration;
}

export function beginReload(actor, weapon, item, time, scale) {
  if (!item || !weapon?.reload || actor.reloadUntil || actor.action ||
      actor.boltUntil > time + EPS || actor.equipUntil > time + EPS ||
      item.ammo >= weapon.magazine || item.reserve <= 0) return false;
  actor.pendingShot = null;
  actor.slideBuffer = 0;
  actor.reloadEmpty = item.ammo === 0;
  actor.reloadStartedAt = time;
  actor.reloadingItem = item;
  actor.stopShells = false;
  if (weapon.shellTime) {
    // Capture attachments and Rage when the action is accepted.
    actor.shellTime = weapon.shellTime * scale;
    actor.shellEndTime = weapon.shellEnd * scale;
    const start = weapon.shellStart * scale;
    const count = Math.min(weapon.magazine - item.ammo, item.reserve);
    actor.reloadDuration = start + count * actor.shellTime + actor.shellEndTime;
    phase(actor, 'shellStart', time, start);
  } else {
    actor.reloadDuration = (actor.reloadEmpty ? weapon.reloadEmpty ?? weapon.reload : weapon.reload) * scale;
    phase(actor, 'magazine', time, actor.reloadDuration * (weapon.donorKey ? .6 : 1));
  }
  actor.reloadUntil = time + actor.reloadDuration;
  return true;
}

export function stopShellReload(actor, item) {
  if (actor.reloadPhase !== 'shell' || actor.stopShells || !item?.ammo) return;
  actor.stopShells = true;
  actor.reloadUntil = actor.reloadPhaseAt + actor.reloadPhaseDuration + actor.shellEndTime;
  actor.reloadDuration = actor.reloadUntil - actor.reloadStartedAt;
}

export function advanceReload(actor, weapon, item, time) {
  if (!actor.reloadPhase) return;
  if (!item || item !== actor.reloadingItem) {
    cancelReload(actor);
    return;
  }
  // An observer can arrive part-way through an action. Simulation catch-up
  // transfers at most the shells that fit in this finite magazine.
  while (actor.reloadPhase && time + EPS >= actor.reloadPhaseAt + actor.reloadPhaseDuration) {
    const at = actor.reloadPhaseAt + actor.reloadPhaseDuration;
    switch (actor.reloadPhase) {
      case 'magazine': {
        const take = Math.min(weapon.magazine - item.ammo, item.reserve);
        item.ammo += take;
        item.reserve -= take;
        phase(actor, 'seated', at, actor.reloadUntil - at);
        break;
      }
      case 'shellStart':
        phase(actor, 'shell', at, actor.shellTime);
        break;
      case 'shell':
        item.ammo++;
        item.reserve--;
        if (actor.stopShells || item.ammo >= weapon.magazine || !item.reserve)
          phase(actor, 'shellEnd', at, actor.shellEndTime);
        else phase(actor, 'shell', at, actor.shellTime);
        break;
      default:
        cancelReload(actor);
    }
  }
}

// A fixed 60 Hz simulation alternates integer step counts for fractional RPM.
// Idle time and a delayed input cannot accumulate extra rounds.
export function nextFireTime(previous, now, interval, step) {
  const continuous = previous > 0 && now - previous <= step + EPS;
  return (continuous ? previous : now) + interval;
}
