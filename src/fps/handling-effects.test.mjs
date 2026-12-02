import assert from 'node:assert/strict';
import test from 'node:test';
import {CombatEffects} from './effects.mjs';

function fixture(weapon='sniper'){
  const actor={id:'player',weapon,alive:true,lifeId:1,controlEpoch:1};
  const game={state:{round:1,time:10},phase:'active',actors:[actor]};
  const ejections=[];
  const effects=Object.assign(Object.create(CombatEffects.prototype),{
    settings:{},seen:new Set(),pendingCasings:new Map(),
    ejectCasing(actor,time){ejections.push([actor.id,time]);}
  });
  const shoot=event=>effects.handle([{type:'shot',actorId:actor.id,weapon,...event}],game);
  return {effects,actor,game,ejections,shoot};
}

test('one physical casing follows each local prediction and only one accepted automatic or delayed bolt cycle',()=>{
  for(const [weapon,lag] of [['p9',0],['cr4',0],['shotgun',0],['sniper',.56]]){
    const {effects,game,ejections,shoot}=fixture(weapon);
    for(let id=1;id<=2;id++){
      const start=game.state.time,actionId='player:1:1:'+id;
      shoot({actionId,predicted:true});
      shoot({actionId,eventId:40+id,serial:40+id});
      effects.advanceCasings(start+lag-.001);
      assert.equal(ejections.length,lag?id-1:id);
      effects.advanceCasings(start+lag);
      assert.equal(ejections.length,id);
      game.state.time++;
    }
    assert.equal(effects.pendingCasings.size,0);
  }
});

test('a delayed casing cannot cross a weapon change, death, life, control, round or result boundary',()=>{
  for(const change of [
    ({actor})=>{actor.weapon='p9';},({actor})=>{actor.alive=false;},
    ({actor})=>{actor.lifeId++;},({actor})=>{actor.controlEpoch++;},
    ({game})=>{game.state.round++;},({game})=>{game.phase='result';},
    ({effects,game,actor})=>effects.handle([{type:'switch',actorId:actor.id}],game)
  ]){
    const f=fixture();f.shoot({serial:1});change(f);
    f.effects.advanceCasings(10.6);
    assert.equal(f.ejections.length,0);assert.equal(f.effects.pendingCasings.size,0);
  }
});

test('a final L96 shot does not start a fictitious unlocking or eject animation',()=>{
  const f=fixture();f.actor.boltUntil=9.91;f.shoot({serial:11});f.effects.advanceCasings(10.7);
  assert.deepEqual(f.ejections,[]);assert.equal(f.effects.pendingCasings.size,0);
});

test('a local predicted shot may receive its accepted bolt interval after the muzzle event',()=>{
  const f=fixture();f.actor.boltUntil=0;f.shoot({actionId:'first',predicted:true});
  f.actor.boltUntil=11.05;f.effects.advanceCasings(10.56);assert.deepEqual(f.ejections,[[f.actor.id,10.56]]);
});
