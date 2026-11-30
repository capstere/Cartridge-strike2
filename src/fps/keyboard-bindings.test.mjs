import test from 'node:test';
import assert from 'node:assert/strict';
import {KeyboardBindings, KEYBOARD_BINDING_VERSION, keyboardHints} from './keyboard-bindings.mjs';
import {beginBufferedSlide} from './rush.mjs';

test('legacy settings adopt the new defaults and keep unrelated shortcuts', () => {
  const settings = {graphics:'low',bonusKeys:['KeyP','KeyO','KeyH'],bonusPad:[15,12,13]};
  const keyboard = new KeyboardBindings(settings);
  for (const [code,action] of [
    ['ShiftLeft','rush'], ['ShiftRight','rush'], ['ControlLeft','crouchHold'], ['ControlRight','crouchHold'],
    ['KeyC','crouchToggle'], ['KeyX','sneak'], ['ArrowUp','forward'], ['KeyA','left'],
    ['KeyE','interact'], ['KeyQ','previous'], ['KeyR','reload'], ['KeyF','aim'], ['KeyV','inspect'],
    ['Digit4','slot4'], ['Tab','scoreboard'], ['Escape','pause']
  ]) assert.equal(keyboard.actionFor(code),action,code);
  assert.match(keyboardHints(keyboard),/Shift Rush · Ctrl hold crouch · C toggle crouch · X sneak/);
  assert.match(keyboardHints(keyboard),/Z radio/);
  assert.doesNotMatch(keyboardHints(keyboard,{radio:false}),/radio/);
  assert.deepEqual(settings,{graphics:'low',bonusKeys:['KeyP','KeyO','KeyH'],bonusPad:[15,12,13]});
});

test('each side of a modifier works and repeats cannot reactivate a cleared hold', () => {
  const keyboard = new KeyboardBindings({});
  keyboard.down('KeyW');
  assert.equal(keyboard.down('ShiftLeft'),'rush');
  assert.equal(keyboard.down('ShiftRight'),null);
  assert.equal(keyboard.held('forward'),true);
  assert.equal(keyboard.held('rush'),true);
  keyboard.up('ShiftLeft');
  assert.equal(keyboard.held('rush'),true);
  keyboard.up('ShiftRight');
  assert.equal(keyboard.held('rush'),false);
  keyboard.down('KeyX');
  assert.equal(keyboard.held('sneak'),true);

  keyboard.clear();
  assert.equal(keyboard.down('KeyW',true),null);
  assert.equal(keyboard.down('KeyX',true),null);
  assert.equal(keyboard.held('forward'),false);
  assert.equal(keyboard.held('sneak'),false);
  assert.equal(keyboard.down('KeyW'),'forward');
});

test('a crouch hold and toggle are independent, with one edge per activation', () => {
  const keyboard = new KeyboardBindings({});
  keyboard.down('ControlRight');
  assert.equal(keyboard.crouched,true);
  assert.equal(keyboard.takeCrouchEdge(),true);
  keyboard.down('ControlLeft');
  assert.equal(keyboard.takeCrouchEdge(),false);
  keyboard.up('ControlRight');
  assert.equal(keyboard.crouched,true);

  keyboard.down('KeyC');
  assert.equal(keyboard.takeCrouchEdge(),true);
  assert.equal(keyboard.down('KeyC',true),null);
  assert.equal(keyboard.down('KeyC'),null);
  assert.equal(keyboard.takeCrouchEdge(),false);
  keyboard.up('ControlLeft');
  assert.equal(keyboard.crouched,true);
  keyboard.up('KeyC');
  assert.equal(keyboard.crouched,true);

  keyboard.down('ControlLeft');
  assert.equal(keyboard.takeCrouchEdge(),true);
  keyboard.down('KeyC');
  assert.equal(keyboard.takeCrouchEdge(),false);
  assert.equal(keyboard.crouched,true);
  keyboard.up('ControlLeft');
  assert.equal(keyboard.crouched,false);
  keyboard.up('KeyC');
  keyboard.down('KeyC');
  assert.equal(keyboard.crouched,true);
  keyboard.clear();
  assert.equal(keyboard.crouched,false);
  assert.equal(keyboard.takeCrouchEdge(),false);
});

test('both crouch controls produce the existing buffered slide input', () => {
  for (const code of ['ControlLeft','KeyC']) {
    const keyboard = new KeyboardBindings({});
    keyboard.down('KeyW');
    keyboard.down('ShiftRight');
    keyboard.down(code);
    const frame = {
      forward:Number(keyboard.held('forward')),
      sprint:keyboard.held('rush'),
      crouch:keyboard.crouched,
      crouchEdge:keyboard.takeCrouchEdge()
    };
    const player = {rushing:true,onGround:true,moving:5,travelDirX:1,travelDirZ:0};
    assert.equal(beginBufferedSlide(player,frame,1,1/60,4),true,code);
    assert.equal(player.crouchHeld,true);
    assert.equal(keyboard.takeCrouchEdge(),false);
  }
});

test('save, reload and reset preserve unrelated settings and versioned actions', () => {
  const settings = {
    bonusKeys:['KeyJ','KeyH','KeyK'],
    keyboardBindings:{version:KEYBOARD_BINDING_VERSION,other:true,actions:{privateAction:'KeyR'}}
  };
  const keyboard = new KeyboardBindings(settings);
  keyboard.down('KeyC');
  assert.deepEqual(keyboard.bind('sneak','KeyN'),{ok:true,changed:true});
  assert.equal(keyboard.crouched,false);
  assert.equal(keyboard.takeCrouchEdge(),false);
  assert.equal(keyboard.actionFor('KeyX'),null);

  const reloadedSettings = JSON.parse(JSON.stringify(settings));
  const reloaded = new KeyboardBindings(reloadedSettings);
  assert.equal(reloaded.actionFor('KeyN'),'sneak');
  assert.match(keyboardHints(reloaded),/N sneak/);
  reloaded.reset();
  assert.equal(reloaded.actionFor('KeyX'),'sneak');
  assert.deepEqual(reloadedSettings.bonusKeys,settings.bonusKeys);
  assert.equal(reloadedSettings.keyboardBindings.other,true);
  assert.equal(reloadedSettings.keyboardBindings.actions.privateAction,'KeyR');
});

test('conflicts identify existing movement, Killstreak and remappable controls', () => {
  const settings = {};
  const keyboard = new KeyboardBindings(settings);
  for (const [key,message] of [
    ['KeyW','W is already used for Move forward.'],
    ['KeyP','P is already used for a Killstreak shortcut.'],
    ['KeyC','C is already used for Toggle crouch.'],
    ['Control','Ctrl is already used for Hold to crouch.'],
    ['MetaLeft','Choose a supported key for this control.']
  ]) assert.deepEqual(keyboard.bind('sneak',key),{ok:false,message});
  assert.deepEqual(settings,{});
  assert.equal(keyboard.actionFor('KeyX'),'sneak');
});

test('a damaged partial record cannot displace intact choices or strand an action', () => {
  const bad = {version:KEYBOARD_BINDING_VERSION,actions:{rush:'KeyC',sneak:'KeyW',crouchHold:'KeyC'}};
  const keyboard = new KeyboardBindings({keyboardBindings:bad});
  assert.equal(keyboard.actionFor('KeyC'),'rush');
  assert.equal(keyboard.actionFor('KeyW'),'forward');
  assert.equal(keyboard.actionFor('KeyX'),'sneak');
  assert.equal(keyboard.actionFor('ControlLeft'),'crouchHold');
  const repairedKey = keyboard.selectedKey('crouchToggle');
  assert.notEqual(repairedKey,'KeyC');
  assert.equal(keyboard.actionFor(repairedKey),'crouchToggle');

  const newer = {keyboardBindings:{version:KEYBOARD_BINDING_VERSION+1,actions:{crouchHold:'KeyN'}}};
  assert.equal(new KeyboardBindings(newer).actionFor('ControlLeft'),'crouchHold');
  assert.equal(newer.keyboardBindings.actions.crouchHold,'KeyN');
});
