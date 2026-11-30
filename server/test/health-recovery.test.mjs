import test from 'node:test';
import assert from 'node:assert/strict';
import {Client} from '@colyseus/sdk';
import {createLocalServer} from '../local-server.mjs';
import {own, options, ready, send, until, delay} from './helpers.mjs';
import {validateNetworkInput} from '../../shared/multiplayer/protocol.mjs';

test('online input validation rejects client-owned health and healing timestamps', () => {
  const frame = {lifeId: 1, controlEpoch: 0, sampleTick: 42, fireId: 0, reloadId: 0};
  const actor = {lifeId: 1, controlEpoch: 0};
  assert.doesNotThrow(() => validateNetworkInput(frame, actor, 42));
  for (const fields of [{hp: 100}, {hurtTime: 0}, {armor: 100}]) {
    assert.throws(() => validateNetworkInput({...frame, ...fields}, actor, 42), /Unknown input field/);
  }
});

test('a live TDM shot and recovery converge over two SDK connections while the victim is locally paused', {timeout: 18000}, async t => {
  const local = await createLocalServer({testMatch: {continuous: true}, port: 0});
  t.after(() => local.close());
  const connect = () => new Client(local.url, {headers: {Origin: local.url}});
  const first = await ready(await connect().create('private-fps', {...options, team: 'analysts'}));
  const second = await ready(await connect().joinById(first.roomId, {...options, team: 'counterAnalysts'}));
  first.onMessage('bonusState', () => {});
  second.onMessage('bonusState', () => {});
  const [room] = local.rooms;
  const game = room.sim.game;
  assert.equal(first.state.mode, 'tdm');
  const shooter = room.seats.get(first.sessionId).actor;
  const seat = room.seats.get(second.sessionId);
  const victim = seat.actor;
  Object.assign(shooter, {x: 20, y: 0, z: -18, yaw: 0, pitch: 0, spawnProtectedUntil: 0});
  Object.assign(victim, {x: 20, y: 0, z: -16, armor: 30, spawnProtectedUntil: 0});
  await delay(250);
  send(first, {yaw: Math.PI, fire: true, fireId: 1});
  await until(() => victim.hp < 100, 'an admitted shot hit the victim');
  assert.ok(victim.hp > 0);
  const {hp, armor, hurtTime} = victim;
  const observed = () => first.state.actors.get(victim.id);
  await until(() => own(second).hp === hp && observed()?.hp === hp, 'both sockets got the exact fractional hit');

  second.send('controls', {enabled: false, lifeId: victim.lifeId, controlEpoch: seat.epoch});
  await until(() => !seat.enabled, 'server disabled only victim input');
  await until(() => game.state.time - hurtTime >= 4, 'authority advanced during local pause');
  assert.equal(victim.hp, hp);
  assert.equal(own(second).hp, hp);
  assert.equal(observed().hp, hp);
  await until(() => {
    const recovered = own(second).hp;
    return recovered > hp && recovered < 100 && observed().hp === recovered;
  }, 'fractional recovery agreed between both sockets');
  assert.equal(victim.hurtTime, hurtTime);
  await until(() => own(second).hp === 100 && observed().hp === 100, 'full health was replicated to both sockets');
  assert.equal(victim.hp, 100);
  assert.equal(own(second).armor, armor);
  assert.equal(observed().armor, armor);
  assert.equal(seat.enabled, false);
});
