import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../src/fps/game.mjs';
import {FocusHud} from '../src/fps/focus-hud.mjs';
import {createWorld} from '../src/fps/world.mjs';
import {CLASSIC_NETWORK_CONFIG, NETWORK_CONFIG} from '../shared/multiplayer/rules.mjs';

const level = JSON.parse(readFileSync(new URL('../levels/synthetic-demo.json',import.meta.url)));
function match(mode, online) {
  const world = createWorld({fresh:true,levelProject:structuredClone(level)});
  const config = online ? (mode === 'classic' ? CLASSIC_NETWORK_CONFIG : NETWORK_CONFIG) : {};
  const game = new Game(world, {controllers:{'analysts-0':'human','counterAnalysts-0':'human'},
    localPlayerId:'counterAnalysts-0', config:{...config,mode,zombies:false,wanderers:false}}).start();
  game.warmupRemaining = 0;
  game.state.phase = 'active';
  return game;
}
const place = (actor,x,z) => Object.assign(actor,{x,z,y:0,moving:0,onGround:true});
for (const online of [false,true]) {
  const mode = online ? 'online authority' : 'Solo';
  test(`${mode} shows reachable ground weapons and executes the same tap`, () => {
    const game = match('endless',online), actor = game.player;
    place(actor,3,.4);
    const item = game.weaponItem('shotgun');
    const drop = (x,y,z) => { game.state.drops.length=0; game.dropItem({x,y,z},item); };
    drop(3,3,.4); assert.equal(game.availableInteraction(),null);
    drop(3,0,-.4); assert.equal(game.availableInteraction(),null);
    drop(3.35,0,.4);
    const action = game.availableInteraction();
    assert.equal(action.type,'pickupWeapon');
    assert.match(game.interactionPrompt(action,true),/^Tap · Pick up /);
    assert.match(game.prompt(),/^E · Pick up /);
    actor.reloadUntil=10;
    assert.equal(!!game.availableInteraction(),!online);
    if (online) {
      game.interact(actor,{interact:true});
      assert.equal(game.state.drops[0],action.target);
    }
    actor.reloadUntil=0;
    for (const phase of ['buy','result','match']) {
      game.state.phase=phase; assert.equal(game.availableInteraction(),null);
    }
    game.state.phase='active';
    for (const [object,key,value] of [[actor,'alive',false],[game.state,'paused',true],[game,'warmupRemaining',1]]) {
      const previous=object[key];object[key]=value;assert.equal(game.availableInteraction(),null);object[key]=previous;
    }
    game.interact(actor,{interact:true});
    assert.equal(actor.inventory.primary.id,item.id);
    assert(!game.state.drops.includes(action.target));
  });
  test(`${mode} distinguishes bomb and escort taps from stationary objective holds`, () => {
    const game=match('classic',online), attacker=game.player;
    const defender=game.actors.find(actor=>actor.team==='analysts');
    const site=game.world.anchors.bomb;
    place(attacker,site.x,site.z);
    const plant=game.availableInteraction(attacker);
    assert.equal(plant.type,'plant');assert.equal(plant.duration,game.config.plantTime);
    assert.match(game.interactionPrompt(plant,true),/^Hold · Plant/);
    game.interact(attacker,{interact:true});assert.equal(attacker.action.type,'plant');
    attacker.moving=.2;
    assert.equal(game.availableInteraction(attacker),null);
    game.interact(attacker,{interact:true});assert.equal(attacker.action,null);
    attacker.moving=0;attacker.onGround=false;assert.equal(game.availableInteraction(attacker),null);
    attacker.onGround=true;
    Object.assign(game.bomb,{status:'dropped',carrierId:null,x:site.x,y:0,z:site.z});
    const pickup=game.availableInteraction(attacker);
    assert.equal(game.interactionPrompt(pickup,true),'Tap · Pick up bomb');
    game.interact(attacker,{interact:true});assert.equal(game.bomb.carrierId,attacker.id);
    Object.assign(game.bomb,{status:'planted',carrierId:null,deadline:45});
    place(defender,site.x,site.z);
    const defuse=game.availableInteraction(defender);
    assert.equal(game.interactionPrompt(defuse,true),'Hold · Defuse');
    game.interact(defender,{interact:true});assert.equal(defender.action.type,'defuse');
    game.interact(defender,{interact:false});assert.equal(defender.action,null);
    const hostage=game.hostages[0];place(attacker,hostage.x,hostage.z);
    const escort=game.availableInteraction(attacker),key=FocusHud.prototype.interactionKey(escort);
    assert.equal(game.interactionPrompt(escort,true),'Tap · Start escort');
    game.interact(attacker,{interact:true});assert.equal(hostage.escortId,attacker.id);
    const stop=game.availableInteraction(attacker);
    assert.equal(game.interactionPrompt(stop,true),'Tap · Stop escort');
    assert.notEqual(FocusHud.prototype.interactionKey(stop),key);
  });
}
