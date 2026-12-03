import {HEALTH_CAP} from './health.mjs';

// Riposte 5.6.0, src/09-game.js. Copyright (c) 2026 BenDBSS, MIT.
// Cartridge supplies confirmed damage and health from its own simulation.
const missingHealth = p => Math.max(0, Math.min(1, 1 - p.hp / HEALTH_CAP));
const sameLife = (e, p) => e.actorId === p.id && (e.lifeId ?? 0) === (p.lifeId ?? 0) &&
  (e.controlEpoch ?? 0) === (p.controlEpoch ?? 0);

const sameScope = (scope, game, p) => scope?.state === game.state && scope.round === game.state.round &&
  scope.revision === game.worldRevision && scope.actor === p.id && scope.life === p.lifeId && scope.epoch === p.controlEpoch;

export class InjuryFeedback {
  constructor() {
    this.reset();
  }

  reset() {
    // A reconnect or replay can return to this same game and life. A delayed
    // copy of a hit from before that transition must never restart the flash.
    this.barrier = this.scope ?? this.barrier;
    if (this.barrier) this.barrierTime = this.barrier.state.time;
    this.scope = null;
    this.hurt = 0;
    this.shock = 0;
    this.serial = -1;
  }

  sync(game, view) {
    const s = game.state, p = game.player;
    if (view !== p || !p?.alive || !Number.isFinite(p.hp) || s.phase !== 'active') {
      if (this.scope) this.reset();
      return false;
    }
    if (this.barrier && (!sameScope(this.barrier, game, p) || s.time < this.barrierTime)) this.barrier = null;
    if (!sameScope(this.scope, game, p) || s.time < this.frameTime) {
      this.scope = {state:s, round:s.round, revision:game.worldRevision, actor:p.id, life:p.lifeId, epoch:p.controlEpoch};
      this.hurt = missingHealth(p);
      this.shock = 0;
      this.shockTime = this.frameTime = s.time;
      this.serial = -1;
    }
    return true;
  }

  decayShock(time) {
    this.shock = Math.max(0, this.shock - Math.max(0, time - this.shockTime) * .9);
    this.shockTime = Math.max(this.shockTime, time);
  }

  events(events, game) {
    const p = game.player;
    if (!this.sync(game, p)) return;
    const now = game.state.time;
    for (const e of events) {
      if (e.type !== 'damage' || !sameLife(e, p)) continue;
      const serial = e.eventId ?? e.serial;
      if (!Number.isSafeInteger(serial) || serial <= this.serial) continue;
      this.serial = serial;
      if (!(e.amount > 0) || !Number.isFinite(e.amount) || !Number.isFinite(e.time) ||
          now - e.time > .7 || e.time > now + .12 ||
          (this.barrier && e.time <= this.barrierTime)) continue;
      const at = Math.min(now, e.time);
      this.decayShock(at);
      this.shock = Math.min(.8, this.shock + Math.max(0, e.amount / 90 - (this.shockTime - at) * .9));
    }
  }

  frame(game, view) {
    if (!this.sync(game, view)) return false;
    const t = game.state.time, dt = Math.max(0, t - this.frameTime);
    const target = missingHealth(view);
    this.hurt += (target - this.hurt) * (1 - Math.exp(-(target > this.hurt ? 14 : 2.2) * dt));
    this.frameTime = t;
    this.decayShock(t);
    // Below half a display code at full recovery the output is visually clear.
    if (!target && this.hurt < .001) this.hurt = 0;
    return this.hurt > 0 || this.shock > 0;
  }
}
