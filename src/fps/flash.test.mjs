import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from './game.mjs';
import {applyFlash, flashExposure, flashImpairment, flashOpacity} from './flash.mjs';
import {respawnActor} from './action-rules.mjs';
import {createWorld} from './world.mjs';

test('full flash holds opaque white, follows the Riposte power curve, and has a short residual fade', () => {
  const actor = {alive: true};
  applyFlash(actor, 1, 5, 3);
  assert.equal(flashOpacity(actor, 4.99), 0);
  assert.equal(flashOpacity(actor, 5), 1);
  assert.equal(flashOpacity(actor, 6.8), 1);
  assert.ok(Math.abs(flashOpacity(actor, 7.4) - .5 ** .7) < 1e-10);
  assert.ok(flashOpacity(actor, 8) > 0);
  assert.equal(flashOpacity(actor, 8.1), 0);
  assert.ok(Math.abs(flashOpacity(actor, 7.99999) - flashOpacity(actor, 8.00001)) < .00004);
  for (let i = 1; i < 310; i++) {
    const time = 5 + i / 100;
    assert.ok(flashOpacity(actor, time) <= flashOpacity(actor, time - .01));
    assert.equal(flashOpacity(actor, time, true), flashOpacity(actor, time) * .45);
  }
  assert.ok(flashImpairment(actor, 6.8) < .5, 'gameplay impairment retains linear recovery');
  assert.equal(flashOpacity({...actor, alive: false}, 5), 0);
});

test('exposure tapers with range and facing, and an overlapping weak flash does not replace a strong one', () => {
  assert.equal(flashExposure(3.5, .75, 18), 1);
  assert.equal(flashExposure(2, -1, 18), .2);
  assert.equal(flashExposure(18, 1, 18), 0);
  assert.ok(flashExposure(10, 1, 18) > flashExposure(10, .2, 18));
  assert.ok(flashExposure(8, 1, 18) > flashExposure(10, 1, 18));
  const actor = {alive: true};
  applyFlash(actor, .05, 5, 3);
  assert.equal(flashOpacity(actor, 5), 0);
  applyFlash(actor, 1, 5, 3);
  applyFlash(actor, .2, 5.5, 3);
  assert.equal(actor.flashUntil, 8);
  assert.equal(flashOpacity(actor, 5.5), 1);
  applyFlash(actor, 1, 5.8, 3);
  assert.equal(actor.flashUntil, 8.8);
});

test('Game flash blast respects solid cover, smoke, and life boundaries', () => {
  const project = JSON.parse(readFileSync(new URL('../../levels/synthetic-demo.json', import.meta.url)));
  const world = createWorld({fresh: true, levelProject: project});
  const game = new Game(world, {controllers: {'analysts-0': 'human'}, config: {mode: 'endless', wanderers: false}}).start();
  const actor = game.player;
  Object.assign(actor, {x: 0, y: 0, z: 0, yaw: 0, pitch: 0, spawnProtectedUntil: 0});
  const grenade = {type: 'flash', x: 0, y: actor.height - .27, z: -2};
  world.segmentClear = () => false;
  game.detonateGrenade(grenade);
  assert.equal(flashOpacity(actor, game.state.time), 0);
  world.segmentClear = () => true;
  game.state.smokes = [{x: 0, y: actor.height - .12, z: -1, radius: .8, until: 100}];
  game.detonateGrenade(grenade);
  assert.equal(flashOpacity(actor, game.state.time), 0);
  game.state.smokes = [];
  game.detonateGrenade(grenade);
  assert.equal(flashOpacity(actor, game.state.time), 1);
  game.pause(true);
  const time = game.state.time;
  game.update(1);
  assert.equal(game.state.time, time);
  assert.equal(flashOpacity(actor, time), 1);
  game.pause(false);
  assert.ok(game.damage(actor, 500, null));
  assert.equal(flashOpacity(actor, time), 0);
  assert.ok(respawnActor(game, actor));
  assert.equal(flashOpacity(actor, time), 0);
  const next = {type: 'flash', x: actor.x, y: actor.y + actor.height - .27, z: actor.z - 2};
  actor.yaw = 0;
  game.detonateGrenade(next);
  assert.equal(flashOpacity(actor, time), 1);
  game.beginRound();
  assert.equal(flashOpacity(actor, game.state.time), 0);
});
