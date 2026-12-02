import assert from 'node:assert/strict';
import test from 'node:test';
import {SimReconciler} from '@colyseus/sdk';
import {NetworkSession} from '../../src/fps/network/session.mjs';
import {NETWORK_CONFIG,copyPose} from '../../shared/multiplayer/rules.mjs';
import {DIRECT_GRENADE_TYPE,validateNetworkInput} from '../../shared/multiplayer/protocol.mjs';
import {prepareNetworkWorld} from '../../shared/multiplayer/world.mjs';
import {createHeadlessSimulation,loadHeadlessWorld} from '../headless.mjs';

// Keep the reliable inputs pending until the test delivers an acknowledgement.
// The production session still writes the frames and the SDK owns prediction and replay.
function delayedInputs(){
  const frames=[];
  let notify;
  return {data:{},epoch:0,lastProcessed:0,stepMs:1000/60,stepSeconds:1/60,
    get sentCount(){return frames.length;},get pendingCount(){return frames.length-this.lastProcessed;},
    onSend(listener){notify=listener;return ()=>{notify=null;};},
    send(){frames.push({...this.data});notify(frames.length);},
    at(sequence){return frames[sequence-1];},reckonTimeAt(){return 0;}
  };
}

for(const finish of ['release','cancel'])test(`direct HE ${finish} retains its movement state for 400 ms of SDK replay`,async t=>{
  const {game}=await createHeadlessSimulation({mapId:'synthetic-demo',config:NETWORK_CONFIG,controllers:{'analysts-0':'human'}});
  prepareNetworkWorld(game.world);
  const world=prepareNetworkWorld((await loadHeadlessWorld('synthetic-demo')).world),actor=game.actors[0];
  Object.assign(actor,{x:2,y:0,z:3,yaw:-Math.PI/2,lifeId:1,controlEpoch:1});
  actor.inventory.he=1;
  const ammo=actor.inventory.primary.ammo;
  const schema={id:actor.id,sessionId:'runner',team:actor.team,ready:true,connected:true,alive:true,
    lifeId:actor.lifeId,controlEpoch:actor.controlEpoch,weapon:actor.weapon,primary:actor.inventory.primary.id,
    ammo,primaryAmmo:ammo,pistol:actor.inventory.pistol.id,he:1,handling:{}};
  copyPose(schema,actor);
  const state={phase:'active',mode:'tdm',matchId:1,round:1,tick:0,time:game.state.time,worldRevision:1,
    actors:new Map([[actor.id,schema]]),doors:new Map(game.world.doors.doors.map(door=>[door.id,{...door,poseAngle:door.angle*door.sign}])),
    elevatorOpenAt:-1,elevatorProgress:0,brokenGlass:new Map(),grenades:new Map(),residents:new Map(),projectiles:new Map()};
  const session=new NetworkSession(world);
  Object.assign(session,{localPlayerId:actor.id,worldRevision:1,connectionState:'connected',input:delayedInputs(),
    room:{sessionId:schema.sessionId,state,send(type,command){
      assert.equal(type,DIRECT_GRENADE_TYPE);
      assert.equal(game.directGrenadeCommand(command.phase,command.type,command.serial,actor),true);
    }},predict:{sim:options=>new SimReconciler(options),attach(){},value:(source,key)=>source[key],tick:()=>1}});
  session.view.localPlayerId=actor.id;
  session.snapshot();
  t.after(()=>session.prediction.dispose());
  assert.equal(session.view.directGrenadeCommand('press','he',1),true);
  const fixed=game.config.fixedStep;
  // Start from the same authoritative primed-grenade pose in both simulations.
  for(let i=0;i<120&&!actor.cartridge?.deadline;i++)game.stepActors(new Map());
  assert(actor.cartridge?.deadline,'HE is armed before the movement comparison');
  Object.assign(schema,{weapon:actor.weapon,nextShot:actor.nextShot});
  schema.handling.cartridgeStart=actor.cartridge.started;
  copyPose(schema,actor);state.time=game.state.time;
  session.prediction.reset();game.drainEvents();
  const startX=actor.x;
  function step(controls){
    session.advanceFrame(performance.now(),controls);
    const input=session.input.at(session.input.sentCount);
    assert.equal(input.fire,false);assert.equal(input.fireEdge,false);assert.equal(input.fireId,0);
    game.stepActors(new Map([[actor.id,validateNetworkInput(input,actor,state.tick)]]));
  }
  const stick={forward:1,sprint:true,yaw:actor.yaw};
  step({yaw:actor.yaw});
  copyPose(schema,actor);state.time=game.state.time;
  for(let i=0;i<24;i++)step(stick);
  const predicted=session.prediction.world.actor;
  assert(Math.abs(actor.x-startX-24*fixed*game.config.runSpeed)<1e-8,'the authority uses regular speed for the entire hold');
  const travelled=x=>Number((x-startX).toFixed(8));
  const authority=travelled(actor.x),live=travelled(predicted.x);
  assert.equal(session.view.directGrenadeCommand(finish,'he',1),true);
  // The cancel clears current touch intent before the old inputs are replayed.
  session.input.lastProcessed=1;
  session.prediction.tick(performance.now());
  assert.equal(session.metrics.replays,24);
  assert.deepEqual({live,replayed:travelled(predicted.x)},{live:authority,replayed:authority},
    'the held gesture must have the same travel on the authority, live prediction and input replay');
  assert.equal(predicted.rushing,false);
  if(finish==='release'){
    for(let i=0;i<60&&actor.directGrenade;i++)game.stepActors(new Map());
    assert(!actor.directGrenade,'release completed on the authority');
    session.directGrenadeIntent=null; // delivery of this gesture's authoritative finished reply
  }
  for(let i=0;i<20;i++)step(stick);
  assert.equal(predicted.rushing,true,'the stick resumes Rush after the gesture and shoulder delay');
  assert.equal(actor.rushing,true);
  const events=game.drainEvents();
  assert.equal(events.filter(e=>e.type==='throw'&&e.actorId===actor.id).length,1);
  assert.equal(events.filter(e=>e.type==='shot'&&e.actorId===actor.id).length,0);
  assert.equal(actor.inventory.primary.ammo,ammo);
  assert.equal(session.metrics.cosmeticShots,0);
});
