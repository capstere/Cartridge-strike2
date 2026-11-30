import test from 'node:test';
import assert from 'node:assert/strict';
import {Client} from '@colyseus/sdk';
import {createLocalServer} from '../local-server.mjs';
import {defaultArsenal} from '../../src/fps/arsenal.mjs';
import {MAP_CONTRACTS} from '../../shared/multiplayer/build.mjs';
import {flashOpacity} from '../../src/fps/flash.mjs';
import {own, options, ready, send, until, delay} from './helpers.mjs';

test('an equipped flash cartridge replicates a stable exposure through a victim reconnect', {timeout: 18000}, async t => {
  const local = await createLocalServer({testMatch: {continuous: true}, port: 0});
  t.after(() => local.close());
  const connect = () => new Client(local.url, {headers: {Origin: local.url}});
  const first = await connect().create('private-fps', {...options, team: 'analysts'});
  first.reconnection.enabled = false;
  for (const key of ['events', 'problem', 'bonusState', 'class-choice']) first.onMessage(key, () => {});
  first.onMessage('clock-probe', token => first.send('clock-echo', token));
  await until(() => first.state?.mapId && own(first), 'thrower reserved');
  first.send('ready', {...MAP_CONTRACTS[first.state.mapId], worldRevision: first.state.worldRevision,
    arsenalProfile: {...defaultArsenal(), selected: 'raider'}});
  await until(() => own(first)?.ready, 'Raider admitted');
  assert.equal(own(first).handling.flashCount, 1);

  const second = await ready(await connect().joinById(first.roomId, {...options, team: 'counterAnalysts'}));
  second.onMessage('bonusState', () => {});
  const [room] = local.rooms;
  const game = room.sim.game;
  const seat = room.seats.get(second.sessionId), victim = seat.actor;
  const shooter = room.seats.get(first.sessionId).actor;
  Object.assign(shooter, {x: 20, y: 0, z: -20, yaw: 0, pitch: 0});
  Object.assign(victim, {x: 20, y: 0, z: -16, yaw: 0, pitch: 0});
  const select = {slot: 'flash', serial: 1, lifeId: shooter.lifeId, controlEpoch: shooter.controlEpoch};
  first.send('select', select);
  await until(() => own(first).weapon === 'flash', 'Raider equips real cartridge');
  await delay(260);
  send(first, {fire: true, fireId: 1, yaw: 0});
  await until(() => first.state.grenades.size === 1, 'fire released a live cartridge');
  assert.equal(own(first).handling.flashCount, 0);

  // Give the thrown cartridge a deterministic, uncovered detonation point.
  Object.assign(game.state.grenades[0], {x: victim.x, y: victim.y + victim.height - .27, z: victim.z - 2,
    vx: 0, vy: 0, vz: 0, deadline: game.state.time + game.config.fixedStep});
  const remoteVictim = () => first.state.actors.get(victim.id);
  await until(() => own(second).handling.flashStrength === 1 && remoteVictim().handling.flashStrength === 1,
    'both sockets replicate a full flash on the victim');
  const {flashStart, flashUntil} = victim;
  assert.equal(flashUntil, flashStart + 3);
  function sample(actor, time) {
    const {flashStart, flashUntil, flashStrength} = actor.handling;
    return flashOpacity({alive: actor.alive, flashStart, flashUntil, flashStrength}, time);
  }
  assert.equal(sample(own(second), flashStart), 1);
  assert.equal(sample(remoteVictim(), flashStart + 2.4), sample(own(second), flashStart + 2.4));
  assert.equal(victim.hp, 100);

  Object.assign(second.reconnection, {enabled: true, minUptime: 0, minDelay: 50, maxDelay: 120});
  const epoch = victim.controlEpoch, life = victim.lifeId;
  seat.client.ref.terminate();
  await until(() => own(second)?.controlEpoch > epoch, 'victim reconnects while flashed');
  assert.equal(own(second).lifeId, life);
  assert.equal(own(second).handling.flashStart, flashStart);
  assert.equal(own(second).handling.flashUntil, flashUntil);
  assert.equal(sample(own(second), flashUntil + .1), 0);
});
