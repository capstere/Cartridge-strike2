import test from 'node:test';
import assert from 'node:assert/strict';
import {interactionKey} from '../../shared/multiplayer/input.mjs';
import {validateNetworkInput} from '../../shared/multiplayer/protocol.mjs';
import {predictedSeat} from './prediction-fixture.mjs';

test('a touch USE tap survives zero prediction steps and is sent only once in a catch-up batch',async t=>{
  const {session}=await predictedSeat(t), g=session.view;
  session.room.send=()=>{};
  const drop=()=>{
    g.state.drops.length=0;
    g.dropItem(g.player,g.weaponItem('shotgun'));
    const action=g.availableInteraction();
    assert.equal(action.type,'pickupWeapon');
    return g.beginTouchUse(interactionKey(action),false);
  };
  const advance=(steps,touchUse)=>{
    session.predict.tick=()=>steps;
    session.advanceFrame(performance.now(),{touchUse});
  };
  const tap=drop();
  advance(0,tap);
  assert.equal(session.input.sentCount,0);assert(tap.active);
  advance(1,tap);
  assert.equal(session.input.at(1).interact,true);assert.equal(session.input.at(1).touchUseTarget,tap.key);assert(!tap.active);
  const next=drop();advance(2,next);
  assert.deepEqual([2,3].map(i=>session.input.at(i).interact),[false,true]);
  assert(!next.active);
  const old=drop();advance(0,old);drop();advance(1,old);
  assert.equal(session.input.at(4).interact,false);
  const swapped=drop();advance(0,swapped);
  g.state.drops.length=0;g.dropItem(g.player,g.weaponItem('cr4'));advance(1,swapped);
  assert.equal(session.input.at(5).interact,false);
  const paused=drop();advance(0,paused);session.setInputEnabled(false);session.setInputEnabled(true);
  advance(1,paused);assert.equal(session.input.at(6).interact,false);
  const stale=drop();session.lastPatch=performance.now()-1500;advance(0,stale);
  session.lastPatch=performance.now();advance(1,stale);assert.equal(session.input.at(7).interact,false);
  const fresh=drop();advance(1,fresh);assert.equal(session.input.at(8).interact,true);
});


test('a submitted touch pickup cannot change to the next weapon before the authority ticks',async t=>{
  const {game,actor,state,session}=await predictedSeat(t), view=session.view;
  for (const [g,a] of [[game,actor],[view,view.player]]) {
    g.state.drops.length=0;
    for (const [index,weapon] of ['shotgun','smg'].entries()) {
      g.dropItem(a,g.weaponItem(weapon));g.state.drops.at(-1).id='drop-'+(20+index);
    }
  }
  const action=view.availableInteraction(),press=view.beginTouchUse(interactionKey(action),false);
  assert.equal(press.key,'pickupWeapon:drop-20:');
  session.advanceFrame(performance.now(),{touchUse:press});
  const sent=session.input.at(1),holding=actor.weapon;
  assert.equal(sent.touchUseTarget,press.key);
  game.state.drops.shift(); // Another player wins the race after this sample was sent.
  game.stepActors(new Map([[actor.id,validateNetworkInput(sent,actor,state.tick)]]));
  assert.equal(actor.weapon,holding);assert.equal(game.state.drops[0].id,'drop-21');
  game.stepActors(new Map([[actor.id,{interact:false}]]));
  const next=interactionKey(game.availableInteraction(actor));assert.equal(next,'pickupWeapon:drop-21:');
  game.stepActors(new Map([[actor.id,validateNetworkInput({...sent,touchUseTarget:next},actor,state.tick)]]));
  assert(!game.state.drops.some(d=>d.id==='drop-21'));
});
