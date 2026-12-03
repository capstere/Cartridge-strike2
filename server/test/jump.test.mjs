import test from 'node:test';
import assert from 'node:assert/strict';
import {Client} from '@colyseus/sdk';
import {copyPose} from '../../shared/multiplayer/rules.mjs';
import {resetJump} from '../../src/fps/movement.mjs';
import {validateNetworkInput} from '../../shared/multiplayer/protocol.mjs';
import {createLocalServer} from '../local-server.mjs';
import {options,ready,send,until} from './helpers.mjs';
import {predictedSeat} from './prediction-fixture.mjs';

test('a released crouch-jump replays from a still-buffered authoritative snapshot',async t=>{
  const {game,actor,schema,state,session}=await predictedSeat(t);
  const predicted=session.prediction.world.actor;
  Object.assign(actor,{y:.19,vy:-1.6,onGround:false});
  copyPose(schema,actor);session.prediction.reset();
  function step(controls){
    session.advanceFrame(performance.now(),controls);
    const input=session.input.at(session.input.sentCount);
    game.stepActors(new Map([[actor.id,validateNetworkInput(input,actor,state.tick)]]));
    for(const key of ['y','vy','height','onGround','crouching','jumpHeld','jumpBufferUntil','edgeGraceUntil']){
      assert.equal(predicted[key],actor[key],key);
    }
    return input;
  }
  // The press and release happen before a fixed client tick is due.
  session.predict.tick=()=>0;
  session.advanceFrame(performance.now(),{jump:true,jumpEdge:true,crouch:true});
  assert.equal(session.input.sentCount,0);
  session.predict.tick=()=>1;
  const frame=step({jump:false,crouch:true});
  assert.equal(frame.jumpEdge,true);assert.equal(frame.jump,false);
  assert(actor.jumpBufferUntil>game.state.time);assert(!actor.onGround);
  copyPose(schema,actor);state.time=game.state.time;
  assert.equal(schema.handling.jumpBufferUntil,actor.jumpBufferUntil);
  for(let i=0;i<12;i++)assert.equal(step({crouch:true}).jumpEdge,false);
  assert(actor.y>0 && actor.vy>0);assert(actor.crouching);assert.equal(actor.jumpBufferUntil,0);
  session.input.lastProcessed=1;
  session.prediction.tick(performance.now());
  assert.equal(session.metrics.replays,12);
  for(const key of ['y','vy','height','onGround','jumpBufferUntil'])assert.equal(predicted[key],actor[key],key);
  assert.equal(game.drainEvents().filter(e=>e.type==='jump'&&e.actorId===actor.id).length,1);
});

for(const fresh of [false,true])test('a late pre-pause acknowledgement with '+(fresh?'a new resume press':'neutral resume input'),async t=>{
  const {game,actor,schema,state,session}=await predictedSeat(t);
  const predicted=session.prediction.world.actor;
  const snapshot=()=>{copyPose(schema,actor);state.time=game.state.time;};
  const step=controls=>{
    session.advanceFrame(performance.now(),controls);
    const frame=session.input.at(session.input.sentCount);
    game.stepActors(new Map([[actor.id,validateNetworkInput(frame,actor,state.tick)]]));
  };
  const samePose=()=>{
    for(const key of ['jumpBufferUntil','edgeGraceUntil','jumpHeld','y','vy','onGround'])assert.equal(predicted[key],actor[key],key);
  };
  Object.assign(actor,{y:.09,vy:-2,onGround:false});snapshot();session.prediction.reset();
  step({jump:true,jumpEdge:true});snapshot();samePose();
  assert(schema.handling.jumpBufferUntil>0);
  // Controls messages reach the authority. Its earlier snapshot and acknowledgement
  // are still in flight; the SDK input counter does not reset when opening Options.
  session.room.send=type=>{assert.equal(type,'controls');resetJump(actor);};
  session.setInputEnabled(false);session.setInputEnabled(true);samePose();
  assert.equal(actor.jumpBufferUntil,0);
  step({jump:false,jumpEdge:fresh});
  session.input.lastProcessed=1;session.prediction.tick(performance.now());samePose();
  assert.equal(actor.jumpBufferUntil>0,fresh);
  // The next acknowledgement belongs to a post-resume frame. Its real buffer
  // must be restored even though the SDK no longer replays that input.
  snapshot();session.input.lastProcessed=2;session.prediction.tick(performance.now());samePose();
  for(let i=0;i<5;i++){step({jump:false,jumpEdge:false});samePose();}
  assert.equal(actor.onGround,!fresh);
  assert.equal(game.drainEvents().filter(e=>e.type==='jump'&&e.actorId===actor.id).length,Number(fresh));
});

test('both seats see the same crouched landing jump after a coalesced press/release and quiet ticks',{timeout:15000},async t=>{
  const local=await createLocalServer({testMatch:{continuous:true},port:0}),peers=[];
  t.after(async()=>{await Promise.allSettled(peers.map(peer=>peer.leave()));await local.close();});
  const sdk=new Client(local.url,{headers:{Origin:local.url}});
  const host=await ready(await sdk.create('private-fps',options));peers.push(host);
  const guest=await ready(await sdk.joinById(host.roomId,options));peers.push(guest);
  const room=[...local.rooms][0],seat=room.seats.get(host.sessionId),actor=seat.actor,game=room.sim.game;
  const steps=room.fixedTick.bind(room),queue=room.inputs.get(host.sessionId),jumps=[[],[]];
  const poses=()=>peers.map(p=>p.state.actors.get(actor.id));
  peers.forEach((p,i)=>p.onMessage('events',events=>jumps[i].push(...events.filter(e=>e.type==='jump'&&e.actorId===actor.id))));
  // Pause only the test room's tick clock; the sockets, queue, projection, patch and simulation are real.
  room.fixedTick=()=>{};
  Object.assign(actor,{x:20,z:-18,y:.20,vy:-1.5,onGround:false});
  Object.assign(room.seats.get(guest.sessionId).actor,{x:18,z:-18,y:0,onGround:true});
  send(host,{jump:true,crouch:true});send(host,{jump:false,crouch:true});
  await until(()=>queue.size===2,'SDK press and release reached the same server tick');
  steps();assert.equal(actor.jumpHeld,false);assert(actor.crouching);assert(actor.jumpBufferUntil>game.state.time);
  await until(()=>poses().every(a=>a.handling.jumpBufferUntil===actor.jumpBufferUntil),'both replicas received the pending press');
  for(let i=0;i<15 && actor.vy<=0;i++)steps();
  assert(actor.vy>0 && actor.crouching);assert.equal(actor.jumpBufferUntil,0);
  await until(()=>poses().every(a=>a.crouching && a.height===game.config.crouchingHeight && a.vy>0 && !a.handling.jumpBufferUntil)&&
    jumps.every(events=>events.length===1),'both clients saw one crouched launch');
  assert.deepEqual(jumps[0],jumps[1]);
  // One new mid-air edge is pending when the player opens Options.
  send(host,{jump:true,crouch:true});await until(()=>queue.size===1,'airborne press');steps();
  assert(actor.jumpBufferUntil>game.state.time);
  host.send('controls',{enabled:false,lifeId:actor.lifeId,controlEpoch:seat.epoch});
  await until(()=>!seat.enabled,'server disabled the seat');steps();
  await until(()=>poses().every(a=>!a.handling.jumpBufferUntil && !a.handling.edgeGraceUntil),'cleared deadlines on both replicas');
  host.send('controls',{enabled:true,lifeId:actor.lifeId,controlEpoch:seat.epoch});
  await until(()=>seat.enabled,'same-life resume');for(let i=0;i<70;i++)steps();
  assert(actor.onGround);assert.equal(actor.jumpBufferUntil,0);
  await until(()=>poses().every(a=>a.onGround),'both clients saw the landing');
  assert(jumps.every(events=>events.length===1));
  assert.equal(room.metrics.invalid,0);

  const oldEpoch=seat.epoch;
  Object.assign(actor,{y:.4,vy:-.3,onGround:false});
  send(host,{jump:true,jumpEdge:true});await until(()=>queue.size===1,'new airborne edge before reconnect');steps();
  assert(actor.jumpBufferUntil>game.state.time);
  Object.assign(host.reconnection,{enabled:true,minUptime:0,minDelay:60,maxDelay:120});
  seat.client.ref.terminate();
  await until(()=>seat.epoch>oldEpoch && poses().every(a=>a.controlEpoch===seat.epoch),'both replicas adopted the reconnect epoch');
  assert.equal(actor.jumpBufferUntil,0);assert(poses().every(a=>!a.handling.jumpBufferUntil));
  host.send('controls',{enabled:true,lifeId:actor.lifeId,controlEpoch:seat.epoch});
  await until(()=>seat.enabled,'resumed new epoch');
  send(host,{jump:true,jumpEdge:true,controlEpoch:oldEpoch});
  await until(()=>room.inputs.get(host.sessionId).size===1,'old-epoch press arrived');steps();
  assert.equal(room.metrics.invalid,1);assert.equal(actor.jumpBufferUntil,0);
  assert(jumps.every(events=>events.length===1));
});
