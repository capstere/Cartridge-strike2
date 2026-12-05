import assert from 'node:assert/strict';
import test from 'node:test';
import {PerspectiveCamera, Vector3} from '../../vendor/three/three.module.js';
import {makeWeapon, animateWeapon, makeActor, animateActor, disposeWeaponResources} from './models.mjs';
import {rememberKnifeSwing, knifeSwingAt} from './knife-presentation.mjs';
import {disposeCharacterLibrary, installCharacterTemplates} from './character-library.mjs?v=6.1.2';
import {originalOperator} from '../../tools/original-operator-fixture.mjs';

const wielder = () => ({id:'local', team:'analysts', lifeId:4, controlEpoch:3, alive:true, weapon:'knife',
  x:0, y:0, z:0, height:1.72, onGround:true});

test('a confirmed knife attack keeps its original age and cannot cross lives or a control reset', () => {
  const actor = wielder(), owner = {};
  const attack = {type:'shot', weapon:'knife', actorId:actor.id, lifeId:4, actionId:'local:4:3:8', time:5};
  rememberKnifeSwing(owner, attack, actor, 5);
  rememberKnifeSwing(owner, {...attack, time:5.07, controlEpoch:3, eventId:83}, actor, 5.12);
  assert.equal(knifeSwingAt(owner, actor), 5);
  assert.equal(knifeSwingAt(owner, {...actor, weapon:'p9'}), -Infinity);
  assert.equal(knifeSwingAt(owner, {...actor, alive:false}), -Infinity);
  assert.equal(knifeSwingAt(owner, {...actor, lifeId:5}), -Infinity);
  assert.equal(knifeSwingAt(owner, {...actor, controlEpoch:4}), -Infinity);
  owner.knifeSwing = null;
  owner.knifeResetAt = 5.1;
  rememberKnifeSwing(owner, {...attack, time:5.1}, actor, 5.11);
  assert.equal(knifeSwingAt(owner, actor), -Infinity);
  const next = {...attack, time:5.6, actionId:'local:4:3:9'};
  rememberKnifeSwing(owner, next, actor, 6.1);
  assert.equal(knifeSwingAt(owner, actor), -Infinity);
  rememberKnifeSwing(owner, next, actor, 5.64);
  assert.equal(knifeSwingAt(owner, actor), 5.6);
});

test('both viewports show a fitted blade throughout the wrist-led swing and return to the held pose', () => {
  const actor = wielder(), model = makeWeapon('knife');
  const {rightHand, rightArm, leftHand, weapon, grip, muzzle} = model.userData;
  const vec = () => new Vector3();
  for (const aspect of [16/9, 844/390]) {
    const camera = new PerspectiveCamera(60, aspect, .01, 5);
    const samples = [];
    for (const age of [0, .076, .136, .223, .42]) {
      animateWeapon(model, actor, 10 + age, 1/60, {swingAt:10});
      const point = weapon.localToWorld(grip.clone());
      assert.ok(point.distanceTo(rightHand.localToWorld(new Vector3(.003,.014,-.030))) < 1e-6);
      assert.ok(Math.abs(rightArm.userData.wristPoint.distanceTo(rightArm.userData.elbow) - .27) < 1e-6);
      const hand = rightHand.getWorldPosition(vec()).project(camera), tip = weapon.localToWorld(muzzle.clone()).project(camera);
      assert.ok([hand,tip].every(p => Math.abs(p.x)<1 && Math.abs(p.y)<1));
      samples.push({hand,tip,off: leftHand.getWorldPosition(vec()).project(camera)});
    }
    assert.ok(samples[1].hand.x < -.18 && samples[3].hand.x > .38, 'wrist crosses the view');
    assert.ok(samples[1].tip.x < samples[1].hand.x && samples[3].tip.x > samples[3].hand.x, 'wrist rotation carries the blade');
    assert.ok(samples[1].off.distanceTo(samples[3].off)<.008, 'the supporting hand stays clear of the sweep');
    assert.ok(samples.at(-1).tip.distanceTo(samples[0].tip)<.008, 'blade recovers to the held position');
  }
});

test('an observer sees the original operator wrist carry its equipped blade at the accepted attack time', async t => {
  installCharacterTemplates(await originalOperator('male'), await originalOperator('female'));
  t.after(disposeCharacterLibrary);
  const actor = wielder(), model = makeActor('analysts', actor.id), d = model.userData;
  const pose = age => {
    animateActor(model, actor, 10 + age, 1/60, {swingAt:10});
    const wrist = d.avatar.bones.get('hand_r').getWorldPosition(new Vector3());
    const handle = d.weaponModel.localToWorld(d.weaponModel.userData.grip.clone());
    assert.ok(wrist.distanceTo(handle)<.047, 'handle follows the hand bone');
    return wrist;
  };
  const raised = pose(.076);
  assert.ok(pose(.076).distanceTo(raised)<1e-5, 'paused time holds the pose');
  assert.ok(pose(.223).x-raised.x>.25, 'observer sees the swing');
  pose(.42);
  actor.weapon = 'p9';
  animateActor(model, actor, 10.6, 1/60);
  assert.equal(d.avatar.knifeArm.applied,false);
});

test.after(disposeWeaponResources);
