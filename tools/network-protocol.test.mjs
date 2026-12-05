import test from 'node:test';
import assert from 'node:assert/strict';
import {validateNetworkInput,checkContract} from '../shared/multiplayer/protocol.mjs';
import {safeName,NETWORK_CONFIG} from '../shared/multiplayer/rules.mjs';
import {prepareNetworkWorld,createPredictedWorld} from '../shared/multiplayer/world.mjs';
import {CONTRACT} from '../shared/multiplayer/build.mjs';
import {createHeadlessSimulation} from '../server/headless.mjs';
import {moveActor} from '../src/fps/movement.mjs';
const frame={lifeId:2,controlEpoch:0,sampleTick:120,fireId:1,reloadId:1,forward:0,strafe:1,yaw:0,pitch:0,jump:false,crouch:false,sneak:false,fire:true};
test('network boundary rejects spoofing, invalid numbers, old lives and future/stale ticks',()=>{
 assert.equal(validateNetworkInput(frame,{lifeId:2},120).strafe,1);
 for(const extra of [{actorId:'counterAnalysts-0'},{position:{x:100}},{damage:1000},{dt:1},{moveWorld:{x:20}},{forward:NaN},{yaw:Infinity},{pitch:4},{strafe:2},{lifeId:1},{sampleTick:10},{sampleTick:999},{fireId:-1},{reloadId:.5}])assert.throws(()=>validateNetworkInput({...frame,...extra},{lifeId:2},120));
 for(const key of ['protocolVersion','protocolHash','mapId','mapHash','collisionHash','configHash','buildHash'])assert.throws(()=>checkContract({...CONTRACT,[key]:'wrong'},CONTRACT),new RegExp(key));
 assert.equal(safeName('  A\u0000B\u202e '),'AB');assert.equal(safeName('a'.repeat(50)).length,24);
});
test('touch interaction keys are optional and can only constrain a valid button press',()=>{
 const accept=extra=>validateNetworkInput({...frame,...extra},{lifeId:2},120);
 assert.equal(accept({interact:true}).touchUseTarget,undefined);
 assert.equal(accept({interact:false,touchUseTarget:'plant:bomb:'}).touchUseTarget,undefined);
 for (const key of ['plant:bomb:','defuse:bomb:','pickupBomb:bomb:','pickupWeapon:drop-57:','escort:hostage-2:','escort:hostage-2:counterAnalysts-1'])
   assert.equal(accept({interact:true,touchUseTarget:key}).touchUseTarget,key);
 for (const invalid of [{},'door:1:','pickupWeapon:drop-1:other','plant:bomb:extra','x'.repeat(81)])
   assert.throws(()=>accept({interact:true,touchUseTarget:invalid}),/Invalid touch interaction target/);
});
test('shared prediction matches authoritative movement through authoritative doors, corners, jumps and crouch',{timeout:15000},async()=>{
 const create=()=>createHeadlessSimulation({mapId:'synthetic-demo',controllers:{'analysts-0':'human','counterAnalysts-0':'human'},config:NETWORK_CONFIG});
 const [a,b]=await Promise.all([create(),create()]);
 for(const sim of [a,b]){prepareNetworkWorld(sim.game.world);sim.game.actors[1].alive=false;sim.game.actors[1].respawnAt=null;Object.assign(sim.game.actors[0],{x:2,z:3,y:0,yaw:-Math.PI/2});}
 const predicted=createPredictedWorld(b.game.world),before=b.game.eventSerial;
 predicted.adopt({doors:new Map(a.game.world.doors.doors.map(d=>[d.id,d])),elevatorProgress:0,elevatorOpenAt:-1});
 for(let tick=0;tick<600;tick++){
  const input={forward:tick<160?1:tick<270?-1:0,strafe:tick>=270?1:0,yaw:-Math.PI/2,jump:tick===30||tick===370,crouch:tick>160&&tick<230};
  a.game.stepActors(new Map([['analysts-0',input]]));b.game.state.time+=1/60;predicted.step(b.game.state.time,1/60,b.game.actors,()=>moveActor(b.game,b.game.actors[0],input,1/60,false));
  for(const key of ['x','y','z','vy','height'])assert(Math.abs(a.game.actors[0][key]-b.game.actors[0][key])<1e-9,key+' tick '+tick);
 }
 assert.equal(b.game.eventSerial,before,'prediction never produces combat/audio side effects');
 assert.equal(a.game.actors[0].inventory.primary.ammo,30);
});
test('online bullets use the existing body hitbox and solid walls; a bullet breaks the struck glass pane',async()=>{
 const sim=await createHeadlessSimulation({mapId:'synthetic-demo',controllers:{'analysts-0':'human','counterAnalysts-0':'human'},config:NETWORK_CONFIG});
 const g=sim.game,[a,b]=g.actors;prepareNetworkWorld(g.world);
 Object.assign(a,{x:2,z:2,yaw:-Math.PI/2,spawnProtectedUntil:0});Object.assign(b,{x:12,z:2,spawnProtectedUntil:0});
 const shoot=()=>{a.nextShot=0;a.recoil=0;g.stepActors(new Map([[a.id,{yaw:a.yaw,fire:true}]]));};
 shoot();assert.equal(b.hp,100,'wall outside doorway blocks hit');
 a.z=3;b.z=3.5;b.x=4;shoot();assert.equal(b.hp,100,'half-meter miss cannot hit a prototype sphere');
 b.z=3;shoot();assert.equal(b.hp,58,'the shared eye-height ray intersects the 28 × 1.5 point MP5 head zone');
 a.yaw=Math.PI;shoot();assert.equal(g.world.glass.brokenCount,1,'one pane breaks');
 for(const box of g.world.staticBoxes.filter(b=>b.glassId))assert.equal(box.disabled,g.world.glass.panes.get(box.glassId).broken);
 for(let i=0;i<120;i++)g.stepActors(new Map([[a.id,{interact:true}]]));
 assert(g.world.doors.doors.some(d=>d.angle>0),'real doors react to approaching humans');
 assert.equal(g.actors.length,2);assert.equal(g.state.drops.length,0);
});
