import {addVideoDiagnostics} from './video-diagnostics.mjs';

const CATEGORIES = [
  ['game','Game'], ['controls','Controls'], ['video','Video'],
  ['audio','Audio'], ['accessibility','Accessibility']
];
const COMPACT = '(max-width: 700px), (pointer: coarse)';
const FOCUS_ATTRIBUTES = [
  'data-setting','data-keyboard-binding','data-bonus-binding','data-options-category',
  'data-options-heading','data-options-all','data-options-focus','data-layout-edit',
  'data-look-reset','data-install-game','data-import-saves','id'
];

export function captureOptionsFocus(panel) {
  const active = panel.ownerDocument.activeElement;
  if (!panel.contains(active)) return null;
  for (const attribute of FOCUS_ATTRIBUTES) {
    if (active.hasAttribute(attribute)) {
      return {attribute, value:active.getAttribute(attribute), slot:active.getAttribute('data-slot')};
    }
  }
  return null;
}

// Move the existing setting controls into each page so inputs, values and their
// listeners keep the same owners in Main, Pause and the multiplayer lobby.
export function layoutOptions(panel, {touch = false, controller = false, mountKeyboard, fullscreen, music, diagnostics, focus} = {}) {
  const doc = panel.ownerDocument;
  const media = doc.defaultView.matchMedia(COMPACT);
  function element(tag, className, label) {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (label) node.textContent = label;
    return node;
  }
  function control(key) {
    return panel.querySelector(`[data-setting="${key}"]`)?.closest('label');
  }
  function addControls(group, keys) {
    for (const key of keys) {
      const row = control(key);
      if (row) group.append(row);
    }
  }
  function move(group, selectors) {
    for (const selector of selectors) {
      const node = panel.querySelector(selector);
      if (node) group.append(node);
    }
  }
  function fieldset(parent, name) {
    const group = element('fieldset', 'options-group');
    group.append(element('legend', '', name));
    parent.append(group);
    return group;
  }

  const activeCategory = CATEGORIES.some(([id]) => id === panel.dataset.optionsSelected)
    ? panel.dataset.optionsSelected : 'game';
  panel.classList.add('options-layout');
  panel.dataset.optionsPicker ??= 'true';
  const nav = element('nav', 'options-categories');
  nav.setAttribute('aria-label', 'Options categories');
  const pages = element('div', 'options-pages');
  const all = element('button', 'options-all', '← All categories');
  all.type = 'button';
  all.setAttribute('data-options-all', '');
  pages.append(all);
  const sections = new Map();
  const buttons = new Map();
  for (const [id, label] of CATEGORIES) {
    const heading = element('h3', 'options-title', label);
    heading.id = `${panel.id}-category-${id}`;
    heading.dataset.optionsHeading = id;
    heading.tabIndex = -1;
    const section = element('section', 'options-page');
    section.dataset.optionsPage = id;
    section.setAttribute('aria-labelledby', heading.id);
    section.append(heading);
    pages.append(section);
    sections.set(id, section);

    const button = element('button', '', label);
    button.type = 'button';
    button.dataset.optionsCategory = id;
    button.addEventListener('click', () => open(id, false, true));
    nav.append(button);
    buttons.set(id, button);
  }

  const game = sections.get('game');
  addControls(game, ['autoReload','grenadeGuide','grenadeWarning','hudMode']);
  move(game, ['.focus-session-summary','[data-install-game]','[data-install-note]']);
  if (panel.id === 'menu-settings' && doc.location.pathname.startsWith('/play/fps/')) {
    const transfer = doc.createElement('button');
    transfer.type = 'button';
    transfer.dataset.importSaves = '';
    transfer.textContent = 'Import local saves';
    game.append(transfer);
  }

  const controls = sections.get('controls');
  const primary = controller ? 'controller' : touch ? 'touch' : 'keyboard';
  const devices = {
    keyboard:'Mouse & keyboard', touch:'Touch', controller:'Controller', common:'Aim across devices'
  };
  for (const device of [primary,'common',...['keyboard','touch','controller'].filter(id => id !== primary)]) {
    const group = fieldset(controls, devices[device]);
    if (device === 'keyboard') {
      addControls(group, ['sensitivity']);
      mountKeyboard?.(group);
      for (const row of panel.querySelectorAll('[data-bonus-binding=bonusKeys]')) group.append(row.closest('label'));
      const reset = group.querySelector('button');
      if (reset) reset.dataset.optionsFocus = 'keyboard-reset';
    } else if (device === 'touch') {
      const touchAssistNote = control('mobileAimAssist')?.nextElementSibling;
      addControls(group, ['touchMode','touchStick','touchRun','touchSneak','touchDrop','touchInspect','touchLookSensitivity','touchDoubleAim','touchQuickShot','mobileAimAssist','mobileAutoFire']);
      if (touchAssistNote?.matches('.setting-note')) {
        touchAssistNote.textContent = 'Touch aim slows near visible opponents.';
        group.append(touchAssistNote);
      }
      move(group, ['[data-mobile-fire-note]','[data-layout-edit]','[data-touch-help]']);
    } else if (device === 'controller') {
      group.append(element('p', 'setting-note', 'Left stick moves and right stick looks. Press L3 to run or B to crouch. LT aims and RT fires. Start pauses. Use the D-pad and A in menus.'));
      for (const row of panel.querySelectorAll('[data-bonus-binding=bonusPad]')) group.append(row.closest('label'));
    } else {
      addControls(group, ['zoomSensitivity','invertLookY']);
      move(group, ['[data-look-reset]']);
    }
  }
  const video = sections.get('video');
  addControls(video, ['graphics','fieldOfView','powerSaving','ambientOcclusion','dynamicResolution']);
  move(video, ['[data-quality-help]']);
  if (fullscreen) video.append(fullscreen);
  addVideoDiagnostics(video, diagnostics);
  const audio = sections.get('audio');
  addControls(audio, ['volume','menuMusicVolume','announcementVolume','combatSounds','radioVoice']);
  if (music) audio.append(music);
  addControls(sections.get('accessibility'), ['reducedMotion','reducedFlash','blood']);

  // Preserve supporting notes and any future unclassified settings in Game.
  while (panel.firstChild) game.append(panel.firstChild);
  panel.append(nav, pages);

  function open(id, picker, interacted = false) {
    panel.dataset.optionsSelected = id;
    panel.dataset.optionsPicker = String(picker);
    for (const [name,section] of sections) {
      section.hidden = name !== id;
      if (name === id) buttons.get(name).setAttribute('aria-current', 'page');
      else buttons.get(name).removeAttribute('aria-current');
    }
    if (!interacted) return;
    const scroller = panel.closest('#mm-settings, #pause .pause-card, #room-options-view');
    scroller?.scrollTo({top:0, behavior:'instant'});
    if (media.matches) (picker ? buttons.get(id) : sections.get(id).firstElementChild).focus({preventScroll:true});
  }

  all.addEventListener('click', () => open(panel.dataset.optionsSelected, true, true));
  open(activeCategory, panel.dataset.optionsPicker === 'true');
  if (focus) {
    const restored = [...panel.querySelectorAll(`[${focus.attribute}]`)].find(node =>
      node.getAttribute(focus.attribute) === focus.value && node.getAttribute('data-slot') === focus.slot
    );
    restored?.focus({preventScroll:true});
  }
}
