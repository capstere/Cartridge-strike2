import assert from 'node:assert/strict';
import test from 'node:test';
import {Renderer} from '../src/fps/render-engine.mjs';

test('the first-person camera follows the accepted swing of its selected teammate', () => {
  const actor = id => ({id, alive:true, weapon:'knife', lifeId:2, controlEpoch:3});
  const local = actor('local'), teammate = actor('teammate'), other = actor('other');
  const renderer = Object.assign(Object.create(Renderer.prototype), {
    actors:new Map([[teammate.id,{userData:{}}]]), combatEffects:{handle() {}}
  });
  const game = {player:local, state:{actors:[local,teammate,other],time:4}};
  const swing = (actor,time) => ({type:'shot',weapon:'knife',actorId:actor.id,time,lifeId:2,controlEpoch:3});
  renderer.events([swing(local,3.8),swing(teammate,4)],game);
  assert.equal(renderer.viewKnifeSwingAt(teammate,local),4);
  assert.equal(renderer.viewKnifeSwingAt(local,local),3.8);
  assert.equal(renderer.viewKnifeSwingAt(other,local),-Infinity);
  teammate.lifeId++;
  assert.equal(renderer.viewKnifeSwingAt(teammate,local),-Infinity);
});
