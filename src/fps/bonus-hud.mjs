import {BONUSES, BONUS_HZ, bonusTick} from './bonuses.mjs';

// Restrict choices to controls left free by movement, radio, inspection and weapons.
export const BONUS_KEYS = ['KeyH','KeyJ','KeyK','KeyU','KeyI','KeyO','KeyY','KeyP','KeyL'];
export const BONUS_PAD = [12, 15, 13];
const padNames = {12:'D-pad up', 15:'D-pad right', 13:'D-pad down'};

export function bonusBindings(saved, allowed) {
  if (Array.isArray(saved) && saved.length === BONUSES.length &&
      new Set(saved).size === saved.length && saved.every(value => allowed.includes(value))) return [...saved];
  return allowed.slice(0, BONUSES.length);
}

const progressFor = (bonus, item) => Math.min(item.threshold, bonus?.progress || 0);

export function bonusPresentation(bonus, item, tick) {
  if (bonus?.active?.id === item.id && bonus.active.endTick > tick) {
    const remaining = bonus.active.endTick - tick;
    return ['active', Math.ceil(remaining / BONUS_HZ) + ' s', Math.min(100, Math.round(100 * remaining / item.durationTicks))];
  }
  if (bonus?.charges?.[item.id]) return ['ready','Ready',100];
  if (bonus?.earnedMask & (1 << (item.slot - 1))) return ['spent','Used',0];
  const earned = progressFor(bonus, item);
  return ['locked', earned + '/' + item.threshold, Math.round(100 * earned / item.threshold)];
}

export class BonusHud {
  constructor(root, settings, activate) {
    this.root = root;
    this.preferences = settings;
    this.keys = bonusBindings(settings.bonusKeys, BONUS_KEYS);
    this.pad = bonusBindings(settings.bonusPad, BONUS_PAD);
    this.presses = new Map();
    this.release = null;
    // A mobile browser can synthesize a click on a freshly enabled button
    // when the finger originally went down on the look surface underneath.
    const doc = root.ownerDocument;
    doc.addEventListener('pointerdown', event => {
      this.release = null;
      this.presses.delete(event.pointerId);
      if (event.button !== 0 || !root.contains(event.target)) return;
      const button = event.target.closest?.('button');
      if (button?.parentNode === root && !button.disabled)
        this.presses.set(event.pointerId, button);
    }, true);
    doc.addEventListener('pointerup', event => {
      const button = this.presses.get(event.pointerId);
      this.presses.delete(event.pointerId);
      this.release = button?.contains(event.target) && !button.disabled ? button : null;
    }, true);
    const cancel = event => this.presses.delete(event.pointerId);
    root.addEventListener('pointercancel', cancel);
    root.addEventListener('lostpointercapture', cancel);
    const interrupt = () => { this.presses.clear(); this.release = null; };
    doc.defaultView.addEventListener('blur', interrupt);
    doc.defaultView.addEventListener('orientationchange', interrupt);
    doc.addEventListener('visibilitychange', () => { if (doc.hidden) interrupt(); });
    this.buttons = BONUSES.map(item => {
      const button = document.createElement('button');
      const field = document.createElement('span');
      const title = document.createElement('strong');
      const state = document.createElement('span');
      const key = document.createElement('kbd'); key.hidden=true;
      button.type = 'button';
      button.dataset.bonusName = item.name;
      field.className = 'bonus-field';
      title.textContent = item.name;
      field.append(title,state);
      button.append(field,key);
      button.addEventListener('click', event => {
        const release = this.release;
        this.release = null;
        // WebKit can give the compatibility click a different pointer ID.
        // The down/up pair above already established which button was tapped.
        if (event.detail === 0 || release === button)
          activate(item.slot);
      });
      root.append(button);
      return {button,state,key,percent:null};
    });
  }
  update(game, blocked, mode='keyboard') {
    this.root.hidden = blocked || game.phase !== 'active' || !game.player?.alive;
    if (this.root.hidden) {
      this.presses.clear();
      this.release = null;
      return;
    }
    const bonus = game.player.bonus;
    const tick = bonusTick(game.state.time);
    for (const [i,item] of BONUSES.entries()) {
      const view = this.buttons[i], {button,state,key} = view;
      const [kind,text,percent] = bonusPresentation(bonus,item,tick);
      if (mode === 'touch' && view.percent !== percent) {
        button.style.setProperty('--bonus-progress', percent + '%');
        view.percent = percent;
      }
      const compact = mode === 'touch' && this.preferences.hudMode === 'clean';
      const status = kind === 'active' ? (compact ? 'On ' : 'Active · ') + text : text;
      const label = item.name + ', ' + status + ', ' + this.keys[i].slice(3) + ' or ' + padNames[this.pad[i]];
      if (button.getAttribute('aria-label') !== label) {
        button.dataset.state = kind;
        button.setAttribute('aria-label', label);
        button.title = label;
        state.textContent = status;
      }
      if(key){
        key.hidden=kind!=='ready' || mode==='touch';
        const binding=mode==='pad'?padNames[this.pad[i]]:this.keys[i].slice(3);
        if(!key.hidden && key.textContent!==binding)key.textContent=binding;
      }
      const disabled = kind !== 'ready' || Boolean(bonus?.active);
      if (button.disabled !== disabled) {
        button.disabled = disabled;
        if (disabled) {
          if (this.release === button) this.release = null;
          for (const [id, origin] of this.presses) if (origin === button) this.presses.delete(id);
        }
      }
    }
  }
  settings(panel, settings, save) {
    for (const [index,item] of BONUSES.entries()) {
      for (const [field, values, options, name] of [
        ['bonusKeys',this.keys,BONUS_KEYS,'key'], ['bonusPad',this.pad,BONUS_PAD,'gamepad']
      ]) {
        const label = document.createElement('label');
        const select = document.createElement('select');
        label.className = 'setting';
        label.append(item.name + ' ' + name,select);
        select.dataset.bonusBinding = field;
        select.dataset.slot = String(index);
        for (const value of options) select.add(new Option(padNames[value] || String(value).slice(3),String(value)));
        select.value = String(values[index]);
        select.addEventListener('change', () => {
          const value = options.find(option => String(option) === select.value);
          if (value === undefined) return;
          const duplicate = values.indexOf(value);
          if (duplicate >= 0) values[duplicate] = values[index];
          values[index] = value;
          settings[field] = [...values];
          for (const control of document.querySelectorAll('select[data-bonus-binding]')) {
            if (control.dataset.bonusBinding === field) control.value = String(values[Number(control.dataset.slot)]);
          }
          save();
        });
        panel.append(label);
      }
    }
  }
}
