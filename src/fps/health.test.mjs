import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from './game.mjs';
import {respawnActor} from './action-rules.mjs';
import {InjuryFeedback} from './damage-feedback.mjs';
import {CombatHUD} from './combat-hud.mjs';
import {simulationMode, soloSideSize} from './match-modes.mjs';
import {createWorld} from './world.mjs';

const demo = JSON.parse(readFileSync(new URL('../../levels/synthetic-demo.json', import.meta.url)));
const dt = 1 / 60;
const within = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} ≈ ${expected}`);

function fixture(mode, {networkSlice = false, ...settings} = {}) {
  const world = createWorld({fresh: true, levelProject: structuredClone(demo)});
  const game = new Game(world, {
    controllers: {'analysts-0': 'human', 'counterAnalysts-0': networkSlice ? 'human' : 'bot'}, localPlayerId: 'analysts-0',
    config: {mode: simulationMode(mode), networkSlice, buyTime: 0, spawnProtection: 0, wanderers: false, ...settings},
  }).start();
  const bot = game.actors.find(actor => actor.id === 'counterAnalysts-0');
  if (networkSlice) {
    // The online room creates bots from a prepared human-seat template.
    bot.controllerType = 'bot';
    bot.alive = false;
    assert.ok(respawnActor(game, bot));
  }
  // Leave the standard bot in the simulation while isolating the intended hits.
  bot.bot.update = () => ({});
  const tick = count => {
    for (let n = 0; n < count; n++) {
      if (networkSlice) game.stepActors();
      else game.update(dt);
    }
  };
  tick(1);
  return {game, bot, player: game.player, tick};
}

for (const [mode, networkSlice] of [
  ['classic', false], ['endless', false], ['ffa', false], ['dom', false],
  ['classic', true], ['tdm', true], ['ffa', true], ['dom', true],
]) {
  test(`${networkSlice ? 'authority' : 'solo'} ${mode} uses the same fixed-step regeneration for human and bot`, () => {
    const {game, player, bot, tick} = fixture(mode, {networkSlice});
    if (!networkSlice) assert.equal(game.actors.length, 2 * soloSideSize(mode));
    for (const actor of [player, bot]) {
      actor.armor = 20;
      assert.ok(game.damage(actor, 17.25, null, 'he'));
    }
    const before = player.hp, armor = player.armor;
    const score = structuredClone(game.state.score);
    game.drainEvents();
    tick(270);
    assert.equal(player.hp, before);
    assert.equal(bot.hp, before);
    tick(1);
    within(player.hp, before + .75);
    within(bot.hp, before + .75);
    tick(60);
    assert.equal(player.hp, 100);
    assert.equal(bot.hp, 100);
    assert.equal(player.armor, armor);
    assert.equal(bot.armor, armor);
    assert.deepEqual(game.state.score, score);
    assert.ok(!game.drainEvents().some(event => ['damage', 'hit', 'kill'].includes(event.type)));
  });
}

test('accepted damage restarts recovery even when only armor changes, blocked hits do not', () => {
  const {game, player, bot, tick} = fixture('classic');
  player.armor = .5;
  assert.ok(game.damage(player, 20, null));
  player.armor = .5;
  const hp = player.hp;
  tick(180);
  const first = player.hurtTime;
  // Proportional absorption normally spills through to HP. Here only the
  // smaller-number armor value can represent the change at float64 precision.
  assert.ok(game.damage(player, 1e-15, null));
  assert.equal(player.hp, hp);
  assert.ok(player.armor < .5);
  assert.ok(player.hurtTime > first);
  assert.equal(game.events.findLast(event => event.type === 'damage').amount, 0);
  const armorHit = player.hurtTime;
  tick(180);
  player.spawnProtectedUntil = game.state.time + 1;
  assert.equal(game.damage(player, 20, bot), false);
  assert.equal(player.hurtTime, armorHit);
  player.spawnProtectedUntil = 0;
  const tickNumber = Math.round(game.state.time / dt);
  player.bonus.active = {id: 'immortal', startTick: tickNumber, endTick: tickNumber + 180};
  assert.equal(game.damage(player, 20, bot), false);
  assert.equal(game.damage(player, Number.MIN_VALUE, null, 'void'), false);
  assert.equal(player.hurtTime, armorHit);
  tick(90);
  assert.equal(player.hp, hp);
  tick(1);
  within(player.hp, hp + .75);
});

test('a lethal hit on the first recovery tick wins over healing and the next life resets', () => {
  const {game, player, tick} = fixture('endless', {respawnDelay: 30});
  player.armor = 0;
  assert.ok(game.damage(player, 90, null));
  tick(270);
  assert.equal(player.hp, 10);
  // The blast deals 10.25, which the player could survive if this tick's
  // .75 healing resolved first. In-hand HE can damage its owner.
  const grenadeY = player.y + player.height - .12 - .08 + game.config.heRadius * (1 - 10.25 / 105);
  game.state.grenades.push({type: 'he', id: 'fixture', inHand: true, ownerId: player.id,
    x: player.x, y: grenadeY, z: player.z, deadline: game.state.time + dt});
  tick(1);
  assert.equal(player.hp, 0);
  assert.equal(player.alive, false);
  assert.equal(player.deaths, 1);
  tick(450);
  assert.equal(player.hp, 0);
  assert.equal(player.alive, false);
  const life = player.lifeId;
  player.respawnAt = game.state.time + dt;
  tick(1);
  assert.equal(player.hp, 100);
  assert.ok(player.lifeId > life);
  assert.equal(player.hurtTime, -Infinity);
});

test('offline pause freezes recovery, and Classic round and match resets clear surviving hurt state', () => {
  const {game, player, tick} = fixture('classic', {hostageDamage: true});
  const hostage = game.hostages[0];
  assert.ok(game.damage(player, 40, null));
  assert.ok(game.damage(hostage, 40, null));
  tick(270);
  game.pause(true);
  const pausedAt = game.state.time;
  tick(120);
  assert.equal(game.state.time, pausedAt);
  assert.equal(player.hp, 60);
  game.pause(false);
  tick(1);
  within(player.hp, 60.75);
  assert.equal(hostage.hp, 60);
  game.beginRound();
  assert.equal(player.hp, 100);
  assert.equal(player.hurtTime, -Infinity);
  tick(1);
  assert.ok(game.damage(player, 10, null));
  game.start();
  assert.equal(game.player.hp, 100);
  assert.equal(game.player.hurtTime, -Infinity);
});

test('confirmed injury stacks once and follows authoritative health into recovery', () => {
  const injury = new InjuryFeedback(), p = {id:'player', alive:true, hp:100, lifeId:4, controlEpoch:3};
  const game = {player:p, state:{phase:'active', time:1, round:2}, worldRevision:1};
  const hit = (serial, amount) => ({type:'damage', actorId:p.id, lifeId:p.lifeId, controlEpoch:p.controlEpoch,
    serial, time:game.state.time, amount});
  assert.equal(injury.frame(game, p), false);
  game.state.time += .1;
  p.hp = 60;
  const first = hit(11, 18), second = hit(12, 22);
  injury.events([first, second], game);
  injury.events([first, second], game);
  assert(injury.frame(game, p));
  within(injury.shock, 40/90);
  within(injury.hurt, .4 * (1 - Math.exp(-1.4)));
  game.state.time += .2;
  injury.frame(game,p);
  within(injury.shock, 40/90 - .18);
  injury.events([hit(13,100)],game);
  within(injury.shock,.8);
  game.state.time += 2;
  p.hp = 100;
  const before = injury.hurt;
  injury.frame(game,p);
  assert.equal(injury.shock,0);
  within(injury.hurt,before*Math.exp(-4.4));
  game.state.time += 4;
  assert.equal(injury.frame(game,p),false);
});

test('damage presentation clears across life, round, map, spectators and reconnect', () => {
  const injury = new InjuryFeedback(), p = {id:'local', alive:true, hp:30, lifeId:3, controlEpoch:7};
  const g = {player:p, state:{phase:'active', round:1, time:8}, worldRevision:1};
  const hit = {type:'damage', eventId:77, time:8, amount:30, actorId:p.id, lifeId:3, controlEpoch:7};
  assert(injury.frame(g,p)); within(injury.hurt,.7);
  for (const stale of [{...hit, lifeId:2}, {...hit, actorId:'other'}, {...hit, controlEpoch:6},
                        {...hit, eventId:70, time:7}, {...hit, eventId:71, time:9}]) injury.events([stale],g);
  assert.equal(injury.shock,0);
  injury.events([hit],g);
  within(injury.shock,30/90);
  injury.reset();
  injury.events([hit,{...hit,eventId:78}],g);
  assert.equal(injury.shock,0);
  within(injury.hurt,.7);
  g.state.time += .15;
  injury.events([{...hit,eventId:79,time:g.state.time}],g);
  assert(injury.shock>0);
  g.worldRevision++;
  assert(injury.frame(g,p));assert.equal(injury.shock,0);
  assert.equal(injury.frame(g,{...p,id:'spectated'}),false);
  p.alive=false;
  assert.equal(injury.frame(g,p),false);
  p.alive=true;p.lifeId++;p.controlEpoch++;p.hp=100;g.state.round++;
  assert.equal(injury.frame(g,p),false);
  injury.events([hit],g);
  assert.equal(injury.shock,0);
});


test('a late same-life hit from inside a closed replay cannot restart the shock or direction arc', () => {
  const injury=new InjuryFeedback(), p={id:'local',alive:true,hp:70,lifeId:1,controlEpoch:2};
  const g={player:p,state:{round:1,time:5,phase:'active'},worldRevision:1};
  const arc={node:{},at:-Infinity,x:0,z:0};
  const hud=Object.assign(Object.create(CombatHUD.prototype),{
    arcs:[arc],marker:{getAnimations:()=>[],dataset:{}},nodes:{'combat-hit-label':{},'combat-warning':{}},
    feed:{replaceChildren(){}},rewards:{replaceChildren(){}},
  });
  const hit={type:'damage',eventId:21,actorId:'local',lifeId:1,controlEpoch:2,amount:30,time:5.95,direction:{x:1,z:0}};
  injury.frame(g,p);hud.sync(g);
  injury.reset();hud.reset();                  // enter replay
  g.state.time=6;injury.reset();hud.reset();   // leave before any live render
  g.state.time=6.05;hud.sync(g);
  injury.events([hit],g);hud.damage(hit);
  assert.equal(injury.shock,0);assert.equal(arc.at,-Infinity);
  assert(injury.frame(g,p));within(injury.hurt,.3);
  const fresh={...hit,eventId:22,time:6.05};
  injury.events([fresh],g);hud.damage(fresh);
  within(injury.shock,30/90);assert.equal(arc.at,6.05);
});
