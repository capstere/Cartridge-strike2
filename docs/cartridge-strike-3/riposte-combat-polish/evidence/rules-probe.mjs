// Run from the checkout being measured. The fixed fixture exercises the game itself.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const moduleAt = path => import(pathToFileURL(resolve(path)));
const {Game, WEAPONS, eye} = await moduleAt('src/fps/game.mjs');
const {initializeCombat} = await moduleAt('src/fps/combat-flow.mjs');

function duel(distance, blocked = false) {
  const wall = {distance:.32,normal:{x:0,y:0,z:1},material:'concrete',id:'cover'};
  const world = {raycast:() => blocked ? wall : null, segmentClear:() => !blocked};
  const g = new Game(world,{seed:98,difficulty:'normal'});
  Object.assign(g.state,{mode:'classic',phase:'active',time:1});
  for (const [team,z] of [['analysts',0],['counterAnalysts',-distance]]) {
    g.actors.push({id:team+'-0',name:team,team,x:0,y:0,z,height:1.7,radius:.2,
      yaw:0,pitch:0,weapon:'knife',inventory:g.startInventory(team),alive:true,hp:100,
      armor:60,kills:0,deaths:0,money:0,nextShot:0,recoil:0,controllerType:'human'});
  }
  initializeCombat(g);
  g.pendingDamage=[];
  return g;
}
function knife(distance,blocked) {
  const g=duel(distance,blocked), [source,target]=g.actors;
  source.pitch=Math.atan2(target.height*.62-eye(source).y,distance-target.radius);
  const ammo=source.inventory.pistol.ammo;
  assert(g.fire(source));
  const hit=g.pendingDamage.shift();
  if(hit)g.damage(hit.target,hit.amount,hit.source,hit.kind,hit);
  assert.equal(!!hit,!blocked && distance===1.2);
  const events=g.drainEvents().map(({type,time})=>[type,time]);
  if(hit)assert(events.some(([type,t])=>type==='combat-hit' && t===1));
  assert.equal(source.inventory.pistol.ammo,ammo);
  const next=source.nextShot;
  g.state.time=next-.01;assert.equal(g.fire(source),false);
  g.state.time=next;assert(g.fire(source));
  return {distance,blocked,baseDamage:WEAPONS.knife.damage,range:WEAPONS.knife.range,cadence:next-1,
    acceptedTime:events[0][1],hp:target.hp,armor:target.armor,ammo,events};
}
function grenade(inHand,blocked) {
  const g=duel(1.4,blocked), [source,target]=g.actors;
  source.weapon='he';source.inventory.he=1;
  assert(g.throwGrenade(source,'he',{drop:inHand,inHand,restore:false}));
  const item=g.state.grenades[0], start=g.state.time, trajectory=[];
  const launch=[item.vx,item.vy,item.vz],deadline=item.deadline,radius=item.radius;
  // Place the second actor in blast range at the simulated endpoint of an ordinary throw.
  for(let tick=1;g.state.grenades.length && tick<=130;tick++){
    g.state.time=start+tick*g.config.fixedStep;
    if(g.state.time+1e-8>=deadline && !inHand)Object.assign(target,{x:item.x,y:item.y,z:item.z-.9});
    g.updateGrenades(g.config.fixedStep);
    if(tick%12===0)trajectory.push([item.x,item.y,item.z]);
  }
  assert.equal(g.state.grenades.length,0);assert.equal(source.inventory.he,0);assert.equal(g.state.smokes.length,0);
  const events=g.drainEvents().filter(e=>e.type==='he');assert.equal(events.length,1);
  assert.equal(g.soundEvents.filter(e=>e.type==='he').length,1);
  const damage=g.pendingDamage.map(({target,amount})=>[target.id,amount]);
  assert.equal(damage.some(([id])=>id===target.id),!blocked);
  return {inHand,blocked,launch,fuse:deadline-start,radius,damageRadius:g.config.heRadius,trajectory,damage,
    detonation:events[0],botHearing:g.soundEvents.map(e=>e.type),remaining:source.inventory.he,cosmeticSmokeVolumes:g.state.smokes.length};
}
console.log(JSON.stringify({knife:[knife(1.2,false),knife(2.4,false),knife(1.2,true)],
  he:[grenade(false,false),grenade(true,false),grenade(true,true)]},null,2));
