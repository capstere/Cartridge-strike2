import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const root=pathToFileURL(resolve(process.argv[2])+'/');
const {Game,WEAPONS}=await import(new URL('src/fps/game.mjs',root)),{createWorld}=await import(new URL('src/fps/world.mjs',root));
const project=JSON.parse(readFileSync(new URL('levels/synthetic-demo.json',root)));
function scenario(mode){
 const g=new Game(createWorld({fresh:true,levelProject:project}), {seed:98,controllers:{'analysts-0':'human','counterAnalysts-0':'human',...(mode==='body'?{'analysts-1':'human'}:{})},localPlayerId:'analysts-0',config:{mode:'classic',networkSlice:true,buyTime:0,zombies:false,wanderers:false,friendlyFire:false}}).start();
 g.state.phase='active';g.warmupRemaining=0;
 const p=g.player,q=g.actors.find(a=>a.team!==p.team),dt=g.config.fixedStep;
 const blocked=mode==='wall';Object.assign(p,{x:blocked?5.4:2,y:0,z:blocked?2:4,yaw:blocked?-Math.PI/2:0,pitch:-.31});
 Object.assign(q,{x:blocked?6.6:2,y:0,z:blocked?2:mode==='out-of-range'?1.5:2.72,armor:mode==='armor'?60:0});
 if(mode==='body')Object.assign(g.actors.find(a=>a!==p&&a.team===p.team),{x:2,y:0,z:3.34});
 p.inventory.primary=g.weaponItem('cr4');g.select('primary');g.select('pistol');g.select('knife');
 const magazine=p.inventory.pistol.ammo,primary=p.inventory.primary.ammo,selection=g.drainEvents().filter(e=>e.type==='switch').map(e=>e.weapon);
 const accepted=[],hits=[],surfaces=[];let firstTargetable;
 for(let tick=1;tick<=80;tick++){
   if(tick===14)firstTargetable=!!g.reticleTarget(p,p.yaw,p.pitch);
   const input={yaw:p.yaw,pitch:p.pitch,fire:tick>=14&&(tick-14)%2===0};g.stepActors(new Map([[p.id,input]]));
   for(const e of g.drainEvents()){
    if(e.actorId===p.id&&e.type==='shot')accepted.push([tick,+e.time.toFixed(5),e.weapon]);
    if(e.sourceId===p.id&&e.type==='hit')hits.push([tick,+e.time.toFixed(5),e.zone,+e.amount.toFixed(3)]);
    if(e.sourceId===p.id&&e.type==='impact')surfaces.push([tick,e.surfaceId]);
   }
 }
 assert.equal(p.weapon,'knife');assert.equal(p.inventory.primary.ammo,primary);assert.equal(p.inventory.pistol.ammo,magazine);assert.equal(p.inventory.knife.ammo,Infinity);
 return {selection,accepted,hits,surfaces,firstTargetable,remainingHP:+q.hp.toFixed(3),remainingArmor:+q.armor.toFixed(3),primary,pistol:magazine,knifeAmmoUnlimited:true};
}
const result=Object.fromEntries(['near','armor','out-of-range','wall','body'].map(mode=>[mode,scenario(mode)]));
assert.deepEqual(result.near.accepted.map(e=>e[0]),[14,50]);assert.deepEqual(result.near.hits.map(e=>[e[0],e[3]]),[[14,45],[50,45]]);
assert.equal(result.armor.hits[0][3],30.6);assert.deepEqual(result.wall.surfaces.map(e=>e[1]),['BYGG-V-0004-1','BYGG-V-0004-1']);
assert(['wall','body','out-of-range'].every(k=>result[k].hits.length===0));
console.log(JSON.stringify({passed:true,source:'Game.stepActors, fixed seed 98, 60 Hz Classic, synthetic-demo level',defaults:{damage:WEAPONS.knife.damage,range:WEAPONS.knife.range,cadence:WEAPONS.knife.interval},scenarios:result}));
