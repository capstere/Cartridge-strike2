import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/fps/game.mjs';
import {createHeadlessSimulation, loadHeadlessWorld} from '../server/headless.mjs';
import {NETWORK_CONFIG} from '../shared/multiplayer/rules.mjs';
import {prepareNetworkWorld} from '../shared/multiplayer/world.mjs';

const mapId = 'floor5-prepared';
const playerId = 'analysts-0';
const observerId = 'counterAnalysts-0';
const otherId = 'counterAnalysts-1';
const controllers = Object.fromEntries(['analysts','counterAnalysts'].flatMap(team =>
  Array.from({length: 5}, (_, i) => {
    const id = team + '-' + i;
    return [id, id === observerId || id === otherId ? 'bot' : 'human'];
  })));
const eye = a => ({x:a.x, y:a.y+a.height-.12, z:a.z});
const ground = a => ({x:a.x, y:a.y, z:a.z});
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);

async function fixture(profile, mode) {
  const config = {mode, firefight:false, wanderers:false, zombies:false, danceman:false, deploymentSeconds:0};
  let game, tick;
  if (profile === 'Solo') {
    const {world} = await loadHeadlessWorld(mapId);
    game = new Game(world, {seed:42, localPlayerId:playerId, controllers, config}).start();
    tick = () => { game.update(1/60); return game.drainEvents(); };
  } else {
    const roomSeats = Object.fromEntries(Object.keys(controllers).map(id => [id, 'human']));
    const sim = await createHeadlessSimulation({mapId, seed:42, controllers:roomSeats, config:{...NETWORK_CONFIG,...config}});
    game = sim.game;
    prepareNetworkWorld(game.world);
    // The room allocates seat templates before assigning its vacant seats to bots.
    for (const actor of game.actors) actor.controllerType = controllers[actor.id];
    game.state.round = 0;
    game.beginRound();
    tick = () => sim.tick();
  }
  game.state.time = 10;
  game.state.zombies = [];
  for (const hostage of game.hostages) hostage.alive = false;
  const observer = game.actors.find(a => a.id === observerId);
  const player = game.actors.find(a => a.id === playerId);
  const other = game.actors.find(a => a.id === otherId);
  for (const a of game.actors) {
    a.alive = a === observer || a === player;
    a.lifeId ??= 1;
    a.respawnAt = null;
    a.spawnProtectedUntil = 0;
  }
  game.drainEvents();
  return {game,tick,observer,player,other};
}

for (const profile of ['Solo','authority']) {
  test(profile+' hears a hidden player only for sounds emitted during the listening bot’s life', async t => {
    const {game,tick,observer,player} = await fixture(profile,'endless');
    Object.assign(player,{x:25.928,y:0,z:32.531});
    assert(game.damage(observer,1000,player,'smg'));
    const previousLife = observer.lifeId;
    game.state.time = observer.respawnAt - 1/120;
    game.emit('shot',player,{weapon:'smg'});
    tick();
    assert(observer.alive && observer.lifeId>previousLife);
    assert(distance(observer,player)<10);
    assert(!game.canSee(eye(observer),eye(player)), 'Floor 5 partition blocks visual detection');
    const bot = observer.bot;
    assert.equal(bot.target,null);
    const heardBeforeSpawn = bot.investigation?.lastKnownGround ?? null;
    game.emit('shot',player,{weapon:'smg'});
    for (let i=0;i<20;i++) tick();
    const heardAfterSpawn = bot.investigation?.lastKnownGround ?? null;
    t.diagnostic(JSON.stringify({heardBeforeSpawn,heardAfterSpawn}));
    assert.equal(heardBeforeSpawn,null);
    assert.deepEqual(heardAfterSpawn,ground(player));
    assert.equal(bot.target,null);
  });

  test(profile+' stops a cached burst when its target dies and waits for a new sighting on respawn', async t => {
    const {game,tick,observer,player} = await fixture(profile,'endless');
    Object.assign(observer,{x:22.8,y:0,z:-12,yaw:0,pitch:0});
    Object.assign(player,{x:22.8,y:0,z:-15,armor:0});
    game.config.botSpeed = 0;
    let first;
    for (let i=0;i<150&&!first;i++) first=tick().find(e=>e.type==='shot'&&e.actorId===observer.id);
    assert.equal(first?.targetId,player.id);
    const life=player.lifeId;
    assert(game.damage(player,1000,observer,'smg'));
    let shotsAtDeadTarget=0;
    const nextDecision = observer.bot.nextDecision;
    for (let i=0;i<30 && game.state.time<nextDecision-1/60;i++) {
      shotsAtDeadTarget += tick().filter(e=>e.type==='shot'&&e.actorId===observer.id).length;
    }
    // Wait for the normal respawn, then stage the same clear sightline for the new life.
    let detection, second;
    for (let i=0;i<240&&!player.alive;i++) {
      const events=tick();
      detection ??= events.find(e=>e.type==='detected'&&e.actorId===observer.id&&e.targetId===player.id);
    }
    assert(player.lifeId>life);
    Object.assign(player,{x:22.8,y:0,z:-15});
    Object.assign(observer,{x:22.8,y:0,z:-12,yaw:0,pitch:0});
    observer.bot.nextDecision=0;
    for (let i=0;i<210&&!second;i++) {
      const events=tick();
      detection ??= events.find(e=>e.type==='detected'&&e.actorId===observer.id&&e.targetId===player.id);
      second ??= events.find(e=>e.type==='shot'&&e.actorId===observer.id&&e.targetId===player.id);
    }
    assert(detection && second);
    assert(second.time>=detection.reactionAt);
    t.diagnostic(JSON.stringify({shotsAtDeadTarget,reactionSeconds:detection.reactionAt-detection.time,firstShotSeconds:second.time-detection.time}));
    assert.equal(shotsAtDeadTarget,0);
  });

  test(profile+' investigates its last sighting when a player moves silently behind a solid partition', async t => {
    const {game,observer,player} = await fixture(profile,'endless');
    const bot = observer.bot;
    Object.assign(observer,{x:35.722,y:0,z:33.024});
    Object.assign(player,{x:33.6,y:0,z:24.5});
    observer.yaw = Math.atan2(observer.x-player.x,observer.z-player.z);
    bot.update(1/60);
    assert.equal(bot.target?.entity,player);
    const seen = ground(player);
    game.state.time = bot.target.reactionAt+.01;
    bot.nextDecision = 0;
    assert(bot.update(1/60).fire);
    Object.assign(player,game.world.anchors.analysts[0]);
    assert(!game.canSee(eye(observer),eye(player)));
    assert(bot.target.visible && bot.command.fire);
    assert(!bot.update(1/60).fire,'the wall stops the cached command before another decision');
    game.state.time = bot.nextDecision+.01;
    bot.update(1/60);
    assert.equal(bot.target,null);
    assert.equal(bot.mode,'investigate');
    game.state.time = bot.inquiry.ready+.01;
    bot.nextDecision = 0;
    bot.update(1/60);
    assert(distance(bot.goal,seen)<1e-8);
    Object.assign(player,game.world.anchors.analysts[1]);
    assert(!game.canSee(eye(observer),eye(player)));
    Object.assign(observer,seen);
    game.state.time = bot.nextDecision+.01;
    assert(!bot.update(1/60).fire);
    assert.equal(bot.target,null);
    assert.deepEqual(bot.investigation.lastKnownGround,seen);
    assert.equal(bot.goal,null);
    t.diagnostic(JSON.stringify({lastSighting:seen,inspected:ground(observer),livePosition:ground(player)}));
  });

  test(profile+' holds an owned Domination point when assigned to defend', async t => {
    const {game,tick,observer,player} = await fixture(profile,'dom');
    const flag = game.state.zones.find(z=>z.id==='C');
    flag.owner = observer.team;
    flag.progress = -1;
    Object.assign(observer,ground(flag));
    Object.assign(player,game.world.anchors.analysts[0]);
    assert(!game.canSee(eye(observer),eye(player)));
    for (let i=0;i<90;i++) tick();
    assert.equal(observer.aiState,'Holding point');
    assert.equal(observer.bot.goal,null);
    assert.equal(flag.owner,observer.team);
    assert(distance(observer,flag)<.05);
    t.diagnostic(JSON.stringify({flag:flag.id,heldSeconds:1.5,displacement:distance(observer,flag)}));
  });

  for (const mode of ['ffa','endless']) {
    test(profile+' '+mode+' cover respects only allied reservations, with an unseen seat in the same roster', async t => {
      const {game,observer,player,other} = await fixture(profile,mode);
      Object.assign(observer,{x:35.722,y:0,z:33.024});
      Object.assign(player,{x:33.6,y:0,z:24.5});
      other.alive = true;
      Object.assign(other,game.world.anchors.analysts[0]);
      const bot=observer.bot;
      bot.style.angle=0;
      bot.style.preference=.55;
      observer.hp=30;
      observer.yaw=Math.atan2(observer.x-player.x,observer.z-player.z);
      assert(!game.canSee(eye(observer),eye(other)));
      assert(game.canSee(eye(observer),eye(player)));
      bot.perceive();
      assert.equal(bot.target?.entity,player);
      const threat=bot.target.lastSensedPosition;
      game.state.time=bot.target.reactionAt+.01;
      const choose=()=>{
        bot.nextCover=0;
        bot.planCombat();
        assert(bot.coverMove,'a wounded bot reserves reachable cover');
        return bot.coverMove.point;
      };
      const free=choose();
      assert(distance(observer,free)>.3 && game.world.navigation.clear(observer,free));
      assert(!game.canSee({...free,y:1.35},threat));
      other.bot.coverMove={point:free,until:game.state.time+2};
      const reserved=choose();
      const shift=distance(free,reserved);
      t.diagnostic(JSON.stringify({clearCover:[free.x,free.z],withPrivateReservation:[reserved.x,reserved.z],shift}));
      if (mode==='ffa') assert.equal(shift,0);
      else assert(shift>=.75);
    });
  }
}
