import { equippedDefinition } from './arsenal.mjs';

const $ = id => document.getElementById(id);
const GRENADE_TYPES = {he:'HE', smoke:'SMOKE', flash:'FLASH'};
export const normalizeHudMode = value => value === 'full' ? 'full' : 'clean';

export function isLowAmmo(weapon,item) {
  return !!weapon?.magazine && item?.ammo<weapon.magazine && item.ammo<=Math.max(2,Math.floor(weapon.magazine*.2));
}

export function focusHudSettings(settings) {
  const mode = normalizeHudMode(settings.hudMode);
  return `<label class="setting">HUD layout <select data-setting="hudMode" aria-label="HUD layout"><option value="clean" ${mode === 'clean' ? 'selected' : ''}>Clean · recommended</option><option value="full" ${mode === 'full' ? 'selected' : ''}>Full · all panels</option></select></label><p class="setting-note">Clean shows health, ammo and objectives. Tap More for extra mobile controls. Full shows all panels.</p><p class="focus-session-summary" hidden></p>`;
}

/** Presentation only. Reuses existing controls/listeners and never changes Game. */
export class FocusHud {
  constructor({ settings, mobile, getGame, getModal, onMap, onStats, onRadio, canRadio, getGrenadeType }) {
    Object.assign(this, { settings, mobile, getGame, getModal, onMap, onStats, onRadio, canRadio, getGrenadeType });
    this.settings.hudMode = normalizeHudMode(settings.hudMode);
    this.mode = null; this.expanded = false; this.game = null; this.weapon = null;
    this.inventoryUntil = 0;
    this.spawnText = $('spawn-protection').textContent;
    this.buttons = new Map();
    if (mobile.root) this.installDrawer();
    this.applyMode();
    window.addEventListener('blur', () => this.reset());
    window.addEventListener('orientationchange', () => this.reset());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.reset(); });
  }

  installDrawer() {
    const root = this.mobile.root;
    for (const b of root.querySelectorAll('[data-mobile-action]')) this.buttons.set(b.dataset.mobileAction, b);
    this.buttons.get('interact').hidden = true;
    this.more = document.createElement('button');
    this.more.type = 'button'; this.more.id = 'mobile-more'; this.more.className = 'mobile-button mobile-more';
    this.more.textContent = 'MORE'; this.more.setAttribute('aria-label', 'Show more game controls');
    this.more.setAttribute('aria-expanded', 'false'); this.more.setAttribute('aria-controls', 'mobile-utilities');
    this.drawer = document.createElement('div');
    this.drawer.id = 'mobile-utilities'; this.drawer.hidden = true;
    this.drawer.setAttribute('role', 'group'); this.drawer.setAttribute('aria-label', 'Extra game controls');
    root.append(this.more, this.drawer);
    this.more.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault(); e.stopPropagation(); this.setExpanded(!this.expanded);
    });
    // Keyboard/switch-control activation is separate from pointer activation.
    this.more.addEventListener('click', e => { if (e.detail === 0) this.setExpanded(!this.expanded); });
    // BUY keeps its original listener and identity in both HUD layouts.
    this.drawer.append(this.buttons.get('buy'));
    this.buttons.get('buy').addEventListener('pointerup',()=>this.setExpanded(false));
    const utilities = [
      ['karta','MAP','Toggle tactical map',this.onMap],
      ['resultat','STATS','Pause and view session stats',this.onStats],
      ['radio','RADIO','Open team radio',this.onRadio]
    ];
    for (const [id,label,description,action] of utilities) {
      if(!action)continue;
      const button = document.createElement('button');
      button.type='button';button.className='mobile-button utility-extra';
      button.dataset.utility=id;button.textContent=label;button.setAttribute('aria-label',description);
      if (id==='radio') {this.radio=button;button.hidden=true;}
      // Finish the tap before opening an interactive overlay underneath it.
      button.addEventListener('click',event=>{event.stopPropagation();this.setExpanded(false);action();});
      this.drawer.append(button);
    }
    const grenade=this.buttons.get('grenade');
    this.grenadeStock=document.createElement('small');
    this.grenadeStock.className='grenade-stock';
    grenade.replaceChildren('GREN.',this.grenadeStock);
  }

  applyMode() {
    const mode = normalizeHudMode(this.settings.hudMode);
    this.settings.hudMode = mode;
    if (mode === this.mode) return;
    this.reset(); this.mode = mode;
    document.documentElement.dataset.hud = mode;
    if (this.more) {
      this.more.hidden = false;
      for (const b of this.buttons.values()) b.removeAttribute('data-focus-hidden');
    }
    const spawn = $('spawn-protection');
    spawn.textContent = mode === 'clean' ? 'SPAWN PROTECTION' : this.spawnText;
    spawn.title = this.spawnText;
  }

  setExpanded(value) {
    const g = this.getGame();
    const next = !!value && !!g?.player?.alive && !this.getModal();
    if (!this.drawer) return;
    if (this.expanded !== next) this.mobile.cancelGrenade();
    this.expanded = next; this.drawer.hidden = !next;
    this.more.setAttribute('aria-expanded', String(next));
    this.more.setAttribute('aria-label', next ? 'Close extra game controls' : 'Show more game controls');
    this.more.textContent = next ? 'CLOSE' : 'MORE';
  }

  reset() { this.setExpanded(false); }

  contextButton(action, visible) {
    const button = this.buttons.get(action);
    if (!button) return;
    // Never remove a held control while the finger is down: pointerup/cancel
    // must still arrive at the original listener to release its action.
    const held = [...this.mobile.buttonPointers.values()].includes(button);
    button.toggleAttribute('data-focus-hidden', this.mode === 'clean' && !visible && !held);
  }

  interactionKey(action) {
    if (!action) return null;
    return action.type + ':' + (action.target.id ?? 'bomb') + ':' + (action.target.escortId ?? '');
  }

  updateInteraction(game, action) {
    const button = this.buttons.get('interact');
    if (!button) return;
    this.mobile.setInteractionTarget(this.interactionKey(action));
    if (button.hidden !== !action) button.hidden = !action;
    if (!action) return;
    const label = game.interactionPrompt(action, true);
    if (button.getAttribute('aria-label') !== label) {
      button.setAttribute('aria-label', label);
      button.title = label;
      button.dataset.useGesture = action.duration ? 'hold' : 'tap';
    }
  }

  updateTouchUtilities(game,player) {
    const inventory=player.inventory;
    const available=Object.keys(GRENADE_TYPES).filter(id=>inventory[id]>0);
    const type=this.getGrenadeType?.() || available[0] || 'he';
    const count=inventory[type]||0;
    const label=GRENADE_TYPES[type]+' ×'+count;
    if(this.grenadeStock.textContent!==label){
      this.grenadeStock.textContent=label;
      const button=this.buttons.get('grenade');
      button.setAttribute('aria-label',count?'Prepare '+GRENADE_TYPES[type]+' grenade, '+count+' available':'Grenades empty');
      button.setAttribute('aria-disabled',String(!count));
    }
    const carrier=game.state.bomb?.carrierId===player.id;
    const drop=this.buttons.get('drop');
    const dropLabel=carrier?'DROP BOMB':'DROP';
    if(drop.textContent!==dropLabel){
      drop.textContent=dropLabel;drop.setAttribute('aria-label',carrier?'Drop carried bomb':'Drop item');
      drop.toggleAttribute('data-bomb-drop',carrier);
    }
    for(const [action,visible] of [['grenadeType',available.length>1],['sneak',this.settings.touchSneak],
      ['drop',carrier||this.settings.touchDrop],['inspect',this.settings.touchInspect]]){
      const button=this.buttons.get(action);
      if(!button)continue;
      const held=!visible && this.mobile.buttonPointers.size>0 && [...this.mobile.buttonPointers.values()].includes(button);
      const hide=!visible&&!held;
      if(button.hidden!==hide)button.hidden=hide;
    }
    if(this.radio){
      const hide=!this.canRadio?.();
      if(this.radio.hidden!==hide)this.radio.hidden=hide;
    }
  }

  update(interaction) {
    this.applyMode();
    const g = this.getGame(), p = g?.player;
    if (!p) { this.updateInteraction(g, null); this.reset(); return; }
    const root = document.documentElement;
    const live = p.alive && !this.getModal() && !g.state.paused;
    if (!live) this.reset();
    root.classList.toggle('hud-playing', !!live);
    root.classList.toggle('hud-freeplay', g.config.mode === 'endless' && $('control-card').hidden);
    root.classList.toggle('hud-low-health', p.alive && p.hp <= 30);
    const w = equippedDefinition(p), item = g.item(p);
    root.classList.toggle('hud-low-ammo', isLowAmmo(w,item));
    if (g !== this.game || p.weapon !== this.weapon) {
      this.game = g; this.weapon = p.weapon; this.inventoryUntil = g.state.time + 2;
    }
    root.classList.toggle('hud-inventory-peek', g.state.time < this.inventoryUntil);
    const summaries = document.querySelectorAll('.focus-session-summary');
    for (const el of summaries) {
      el.hidden = this.getModal() !== 'pause';
      if (!el.hidden) {
        const c = p.combat;
        const text = `SESSION · ${p.kills} kills · ${c?.assists || 0} assist · ${p.deaths} deaths · ${c?.points || 0} points · best streak ${c?.bestStreak || 0}`;
        if (el.textContent !== text) el.textContent = text;
      }
    }
    if (!this.mobile.enabled) return;
    this.more.hidden = !p.alive;
    this.updateTouchUtilities(g,p);
    const firearm = ['primary', 'pistol'].includes(w?.slot);
    this.contextButton('reload', firearm && (p.reloadUntil || (item && item.ammo < w.magazine)));
    this.updateInteraction(g, live ? (interaction === undefined ? g.availableInteraction(p) : interaction) : null);
  }
}
