export const GRENADE_TYPES = Object.freeze(['he', 'smoke', 'flash']);

export function grenadeType(inventory, preferred) {
  return inventory?.[preferred] > 0 ? preferred : GRENADE_TYPES.find(type => inventory?.[type] > 0) || preferred;
}

// One finger owns both edges, including a tap completed before the equip animation.
export class DirectGrenadeButton {
  constructor(getGame, playable) {
    this.getGame = getGame;
    this.playable = playable;
    this.preference = 'he';
    this.serial = 0;
    this.gesture = null;
  }

  get type() {
    return this.gesture?.type || grenadeType(this.getGame()?.player?.inventory, this.preference);
  }

  blocksFire() {
    const gesture = this.gesture;
    if (!gesture) return false;
    const game = this.getGame(), actor = game?.player;
    if (game !== gesture.game || !actor?.alive || actor.id !== gesture.actorId ||
        actor.lifeId !== gesture.life || actor.controlEpoch !== gesture.epoch ||
        game.state.round !== gesture.round || game.state.matchId !== gesture.match) {
      this.handle('cancel');
      return false;
    }
    if (gesture.down || (gesture.accepted && game.directGrenadePending(gesture.serial))) return true;
    this.gesture = null;
    return false;
  }

  handle(phase) {
    const gesture = this.gesture;
    if (phase === 'cancel') {
      this.gesture = null;
      if (gesture?.accepted) gesture.game.directGrenadeCommand('cancel', gesture.type, gesture.serial);
      return;
    }
    if (phase === 'release') {
      if (!gesture?.down) return;
      gesture.down = false;
      if (gesture.accepted) gesture.game.directGrenadeCommand('release', gesture.type, gesture.serial);
      return;
    }
    const game = this.getGame(), actor = game?.player;
    if (!this.playable() || !actor?.alive || game.phase !== 'active' || this.blocksFire()) return;
    const type = this.type;
    if (phase === 'cycle') {
      const stocked = GRENADE_TYPES.filter(id => actor.inventory[id] > 0);
      if (stocked.length) this.preference = stocked[(stocked.indexOf(type) + 1) % stocked.length];
      return;
    }
    if (phase !== 'press') return;
    const serial = ++this.serial;
    this.gesture = {game, actorId:actor.id, life:actor.lifeId, epoch:actor.controlEpoch,
      round:game.state.round, match:game.state.matchId, serial, type, down:true,
      accepted:actor.inventory[type] > 0 && game.directGrenadeCommand('press', type, serial)};
  }
}
