import assert from 'node:assert/strict';
import test from 'node:test';
import {Scene} from '../../vendor/three/three.module.js';
import {CombatVisuals} from './combat-visuals.mjs';
import {AudioSystem} from './riposte-audio.mjs';

const event = (id, extra={}) => ({type:'he', serial:id, eventId:id, matchId:8, worldRevision:2,
  round:3, time:11, x:1, y:4, z:2, ...extra});
function fixture(settings={}) {
  const game = {state:{time:11, matchId:8, round:3}, worldRevision:2};
  const world = {raycast:()=>null};
  const visuals = new CombatVisuals(new Scene(), world, settings);
  return {game, world, visuals, he:visuals.he};
}

test('one confirmed blast per scoped ID reaches the HE batch and the existing spatial audio path', () => {
  const {game, visuals, he} = fixture();
  game.network = true;
  const audio = new AudioSystem(null, {}), heard = [];
  audio.context = {state:'running'};
  audio.listener = {x:0, y:0, z:0};
  audio.explosion = e => heard.push(e.eventId);
  const first = event(71), simultaneous = event(72), damage = {...first,type:'damage'};
  const play = events => {
    const batch = visuals.events(events,game);
    for (const e of batch) if (e.type === 'he') audio.handleEvent(e,game.state.time);
    visuals.update(game);
    return batch;
  };
  assert.deepEqual(play([first,{...first},damage,simultaneous,event(73,{predicted:true}),
    event(74,{time:9}),event(75,{matchId:7}),event(76,{worldRevision:1}),event(77,{round:2}),
    event(78,{eventId:undefined})]), [first,damage,simultaneous]);
  assert.deepEqual(heard,[71,72]);
  assert.equal(he.activeCount,2);
  assert.equal(visuals.items.length,0);
  visuals.clear();
  play([{...first},event(79,{time:10.99})]);
  assert.equal(he.activeCount,0);
  game.state.matchId++;
  const next=event(71,{matchId:9});
  play([next]);
  assert.equal(he.activeCount,1);
  assert.deepEqual(heard,[71,72,71]);
  visuals.dispose();
});

test('a reset accepts new confirmed detonations on the same tick and retires earlier serials', () => {
  for (const network of [false,true]) {
    const {game,visuals,he} = fixture();
    const audio = new AudioSystem(null,{}), heard = [];
    audio.context = {state:'running'};
    audio.listener = {x:0,y:0,z:0};
    audio.explosion = e => heard.push(e.eventId ?? e.serial);
    game.network = network;
    game.state.time = 6;
    const detonation = serial => event(serial,{eventId:network ? serial : undefined,time:6});
    const play = events => {
      const accepted = visuals.events(events,game);
      for (const e of accepted) audio.handleEvent(e,game.state.time);
      visuals.update(game);
    };
    play([detonation(40)]);
    assert.equal(he.activeCount,1);
    game.eventSerial = 41; // Solo already issued #41 before reset, ahead of the renderer.
    visuals.clear();
    const firstNew = network ? 41 : 42;
    play([detonation(40),detonation(39),...(network ? [] : [detonation(41)]),
      detonation(firstNew),detonation(firstNew+1),detonation(firstNew),{...detonation(75),time:5.99}]);
    assert.deepEqual(heard,[40,firstNew,firstNew+1]);
    assert.equal(he.activeCount,2);
    visuals.dispose();
  }
});

test('Low and standard retain fire and rising smoke, limit travel at cover, and keep four preallocated slots', () => {
  for (const graphics of ['low','standard']) {
    const {game, visuals, he, world} = fixture({graphics,reducedFlash:true});
    world.raycast = () => ({distance:.5});
    const geometry = he.mesh.geometry, material = he.mesh.material, texture = he.texture;
    for (let n=1;n<=12;n++) visuals.events([event(n)],game);
    visuals.update(game);
    assert.equal(he.activeCount,4);
    assert.ok(geometry.instanceCount<=64);
    const {origin,travel,life}=geometry.attributes;
    const inSlot = he.counts[0], kinds=[];
    for (let i=0;i<inSlot;i++) {
      kinds.push(life.getW(i));
      assert.deepEqual([origin.getX(i),origin.getY(i),origin.getZ(i)],[1,4,2]);
      assert.ok(Math.hypot(travel.getX(i),travel.getY(i),travel.getZ(i))<=.5);
      assert.ok(travel.getY(i)>=0);
    }
    assert.deepEqual([...new Set(kinds)],[0,1]);
    assert.equal(inSlot,graphics==='low'?8:15);
    assert.equal(material.depthTest,true);
    assert.equal(material.depthWrite,false);
    assert.equal(material.uniforms.fullFlash.value,0);
    game.state.time+=2.5;
    visuals.update(game);
    assert.equal(he.activeCount,0);
    assert.equal(geometry.instanceCount,0);
    assert.ok(!he.mesh.visible);
    assert.equal(he.mesh.geometry,geometry);
    assert.equal(he.mesh.material,material);
    assert.equal(he.texture,texture);
    visuals.dispose();
  }
});

test('quiet and paused views consume events, and a fresh Solo serial works with full flash', () => {
  const {game,visuals,he} = fixture({graphics:'standard',reducedFlash:false});
  const solo = event(81,{eventId:undefined});
  assert.deepEqual(visuals.events([solo],game,{presentHE:false}),[]);
  assert.deepEqual(visuals.events([{...solo}],game),[]);
  game.state.paused = true;
  assert.deepEqual(visuals.events([event(82)],game),[]);
  game.state.paused = false;
  assert.deepEqual(visuals.events([event(82)],game),[]);
  visuals.events([{...solo,serial:83}],game);
  visuals.update(game);
  assert.equal(he.counts[0],16);
  assert.equal(he.mesh.geometry.attributes.life.getW(15),2);
  assert.equal(he.mesh.material.uniforms.fullFlash.value,1);
  game.state.round++;
  visuals.update(game);
  assert.equal(he.activeCount,0);
  visuals.dispose();
});
