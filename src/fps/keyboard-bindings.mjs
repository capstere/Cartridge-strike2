import {BONUS_KEYS} from './bonus-hud.mjs';

export const KEYBOARD_BINDING_VERSION = 1;

const fixed = (label, ...keys) => ({label, keys});
const edit = (label, key) => ({label, keys:[key], editable:true});
const ACTIONS = {
  forward:fixed('Move forward', 'KeyW', 'ArrowUp'),
  back:fixed('Move back', 'KeyS', 'ArrowDown'),
  left:fixed('Move left', 'KeyA'),
  right:fixed('Move right', 'KeyD'),
  turnLeft:fixed('Turn left', 'ArrowLeft'),
  turnRight:fixed('Turn right', 'ArrowRight'),
  rush:edit('Hold to Rush', 'Shift'),
  crouchHold:edit('Hold to crouch', 'Control'),
  crouchToggle:edit('Toggle crouch', 'KeyC'),
  sneak:edit('Hold to sneak', 'KeyX'),
  jump:fixed('Jump', 'Space'),
  interact:fixed('Interact', 'KeyE'),
  aim:fixed('Aim', 'KeyF'),
  inspect:fixed('Inspect weapon', 'KeyV'),
  reload:fixed('Reload', 'KeyR'),
  buy:fixed('Loadout / buy', 'KeyB'),
  scoreboard:fixed('Scoreboard', 'Tab'),
  previous:fixed('Previous equipment', 'KeyQ'),
  slot1:fixed('Primary weapon', 'Digit1'),
  slot2:fixed('Secondary weapon', 'Digit2'),
  slot3:fixed('Knife', 'Digit3'),
  slot4:fixed('Cartridge grenade', 'Digit4'),
  slot5:fixed('Objective bomb', 'Digit5'),
  drop:fixed('Drop equipment', 'KeyG'),
  map:fixed('Tactical map', 'KeyM'),
  radio:fixed('Radio', 'KeyZ'),
  pause:fixed('Menu', 'Escape'),
  confirm:fixed('Confirm', 'Enter')
};

const EDITABLE = Object.keys(ACTIONS).filter(action => ACTIONS[action].editable);
const MODIFIERS = {Shift:['ShiftLeft','ShiftRight'], Control:['ControlLeft','ControlRight']};
const physicalCodes = key => MODIFIERS[key] ?? [key];
const KEY_NAMES = new Map([
  ['Shift','Shift'], ['Control','Ctrl'], ['Space','Space'], ['Tab','Tab'], ['Escape','Esc'], ['Enter','Enter'],
  ['ArrowUp','Up arrow'], ['ArrowDown','Down arrow'], ['ArrowLeft','Left arrow'], ['ArrowRight','Right arrow'],
  ...[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(letter => ['Key'+letter,letter]),
  ...[...'0123456789'].map(digit => ['Digit'+digit,digit]),
  ['Backquote','`'], ['Minus','−'], ['Equal','='], ['BracketLeft','['], ['BracketRight',']'],
  ['Backslash','\\'], ['Semicolon',';'], ['Quote',"'"], ['Comma',','], ['Period','.'], ['Slash','/'],
  ...[...'0123456789'].map(digit => ['Numpad'+digit,'Numpad '+digit])
]);
const REPAIR_KEYS = ['KeyN','KeyT',...KEY_NAMES.keys()];

// These keys are also assigned by controls whose pickers or context own them.
const RESERVED = new Map([
  ...BONUS_KEYS.map(key => [key,'a Killstreak shortcut']),
  ['Digit6','a radio command']
]);
for (const {editable,keys,label} of Object.values(ACTIONS)) {
  if (!editable) for (const key of keys) RESERVED.set(key,label);
}

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const storedActions = value => isRecord(value) && value.version === KEYBOARD_BINDING_VERSION && isRecord(value.actions)
  ? value.actions : {};

function readBindings(value) {
  // Earlier releases had fixed movement keys and saved only the independent
  // killstreak choices. An absent versioned record adopts the current defaults.
  const saved = storedActions(value);
  const assigned = {};
  const taken = new Set(RESERVED.keys());
  function assign(action, key) {
    if (!KEY_NAMES.has(key) || taken.has(key)) return;
    taken.add(key);
    assigned[action] = key;
  }
  for (const action of EDITABLE) assign(action,saved[action]);
  for (const action of EDITABLE) {
    if (!assigned[action]) assign(action,ACTIONS[action].keys[0]);
  }
  for (const action of EDITABLE) {
    // Repair a damaged partial record without displacing a surviving binding.
    if (!assigned[action]) assign(action,REPAIR_KEYS.find(key => !taken.has(key)));
  }
  return assigned;
}

export class KeyboardBindings {
  #settings;
  #assigned;
  #codesByAction;
  #actionsByCode;
  #pressed = new Set();
  #crouchToggled = false;
  #crouchEdge = false;
  #jumpEdge = false;

  constructor(settings) {
    this.#settings = settings;
    this.#assigned = readBindings(settings.keyboardBindings);
    this.#indexActions();
  }

  #indexActions() {
    this.#codesByAction = new Map();
    this.#actionsByCode = new Map();
    for (const [action,definition] of Object.entries(ACTIONS)) {
      const codes = this.#keys(action,definition).flatMap(physicalCodes);
      this.#codesByAction.set(action,codes);
      for (const code of codes) this.#actionsByCode.set(code,action);
    }
  }

  #keys(action, definition = ACTIONS[action]) {
    return definition.editable ? [this.#assigned[action]] : definition.keys;
  }

  #save() {
    const previous = this.#settings.keyboardBindings;
    const extras = previous?.version === KEYBOARD_BINDING_VERSION ? previous : {};
    this.#settings.keyboardBindings = {
      ...extras,
      version:KEYBOARD_BINDING_VERSION,
      actions:{...storedActions(previous),...this.#assigned}
    };
    this.clear();
    this.#indexActions();
  }

  actionFor(code) { return this.#actionsByCode.get(code) ?? null; }

  down(code, repeat = false) {
    const action = this.actionFor(code);
    if (!action || repeat || this.#pressed.has(code)) return null;
    const wasHeld = this.held(action);
    this.#pressed.add(code);
    if (action === 'jump' && !wasHeld) this.#jumpEdge = true;
    if (action === 'crouchHold' && !wasHeld) this.#crouchEdge = true;
    if (action === 'crouchToggle') {
      this.#crouchToggled = !this.#crouchToggled;
      if (this.#crouchToggled) this.#crouchEdge = true;
    }
    return wasHeld ? null : action;
  }

  up(code) { return this.#pressed.delete(code) ? this.actionFor(code) : null; }

  held(action) { return this.#codesByAction.get(action)?.some(code => this.#pressed.has(code)) ?? false; }

  get crouched() { return this.#crouchToggled || this.held('crouchHold'); }

  takeJumpEdge() {
    const edge = this.#jumpEdge;
    this.#jumpEdge = false;
    return edge;
  }

  takeCrouchEdge() {
    const edge = this.#crouchEdge;
    this.#crouchEdge = false;
    return edge;
  }

  clear() {
    this.#pressed.clear();
    this.#jumpEdge = false;
    this.#crouchToggled = false;
    this.#crouchEdge = false;
  }

  label(action) { return this.#keys(action).map(key => KEY_NAMES.get(key)).join(' / '); }

  bind(action, key) {
    if (!EDITABLE.includes(action) || !KEY_NAMES.has(key)) {
      return {ok:false,message:'Choose a supported key for this control.'};
    }
    const other = EDITABLE.find(id => id !== action && this.#assigned[id] === key);
    const conflict = other ? ACTIONS[other].label : RESERVED.get(key);
    if (conflict) return {ok:false,message:`${KEY_NAMES.get(key)} is already used for ${conflict}.`};
    const changed = key !== this.#assigned[action];
    if (changed) {
      this.#assigned[action] = key;
      this.#save();
    }
    return {ok:true,changed};
  }

  reset() {
    this.#assigned = readBindings();
    this.#save();
  }

  selectedKey(action) { return this.#assigned[action]; }
}

export function keyboardHints(keyboard, {radio = true} = {}) {
  const label = action => keyboard.label(action);
  const move = ['forward','left','back','right'].map(action => label(action).split(' / ')[0]).join('');
  return [
    `${move} move`, 'Right mouse aim', `${label('slot1')}–${label('slot5')} equipment`,
    `${label('buy')} buy`, `${label('interact')} interact`, `${label('map')} map`,
    ...(radio ? [`${label('radio')} radio`] : []),
    `${label('rush')} Rush`, `${label('crouchHold')} hold crouch`, `${label('crouchToggle')} toggle crouch`,
    `${label('sneak')} sneak`, `${label('jump')} jump`, `${label('reload')} reload`,
    `${label('inspect')} inspect`, `${label('pause')} menu`
  ].join(' · ');
}

export function mountKeyboardBindings(root, keyboard, onChange = () => {}) {
  const doc = root.ownerDocument;
  const status = doc.createElement('p');
  status.className = 'setting-note';
  status.setAttribute('role','status');
  const controls = EDITABLE.map(action => {
    const row = doc.createElement('label');
    row.className = 'setting';
    const select = doc.createElement('select');
    select.dataset.keyboardBinding = action;
    for (const [key,name] of KEY_NAMES) {
      const option = doc.createElement('option');
      option.value = key;
      option.textContent = name;
      select.append(option);
    }
    select.addEventListener('change',() => {
      const result = keyboard.bind(action,select.value);
      refresh();
      status.textContent = result.ok ? `${ACTIONS[action].label} · ${keyboard.label(action)}` : result.message;
      if (result.changed) onChange();
    });
    row.append(ACTIONS[action].label,select);
    root.append(row);
    return [action,select];
  });
  const reset = doc.createElement('button');
  reset.type = 'button';
  reset.textContent = 'Reset keyboard bindings';
  reset.addEventListener('click',() => {
    keyboard.reset();
    refresh();
    status.textContent = 'Default keyboard bindings restored.';
    onChange();
  });
  const note = doc.createElement('p');
  note.className = 'setting-note';
  note.textContent = 'Browsers may reserve Ctrl+W. Use toggle crouch while moving forward.';
  root.append(reset,status,note);
  function refresh() {
    for (const [action,select] of controls) select.value = keyboard.selectedKey(action);
  }
  refresh();
  return refresh;
}
