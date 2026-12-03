import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {Game} from './game.mjs';
import {createWorld} from './world.mjs';
import {moveActor,movementSoundRange} from './movement.mjs';
import {AudioSystem} from './riposte-audio.mjs';
import {movementBanks,stepSurface} from './riposte-cues.mjs';

const dt=1/60;
function lane(){
  const level=JSON.parse(readFileSync(new URL('../../levels/synthetic-demo.json',import.meta.url)));
  const world=createWorld({fresh:true,levelProject:level});
  const game=new Game(world,{localPlayerId:'analysts-0',controllers:{'analysts-0':'human','counterAnalysts-0':'human'},
    config:{networkSlice:true,mode:'classic',buyTime:0,zombies:false,wanderers:false}}).start();
  game.state.phase='active';
  const actor=game.player;
  game.actors.filter(a=>a!==actor).forEach(a=>{a.alive=false;});
  Object.assign(actor,{x:0,y:0,z:0,yaw:0,onGround:true,lastStep:-1});
  world.move=(a,dx,dy,dz)=>{
    a.x+=dx;a.z+=dz;a.y=Math.max(0,a.y+dy);
    if(a.y===0 && a.vy<0)a.vy=0; // Floor 5's collision sweep consumes pre-impact velocity.
    return {onGround:a.y===0};
  };
  return {game,actor};
}

test('accepted travel determines audible strides while AI hearing keeps its original clock',()=>{
  function exercise(forward,sprint){
    const {game,actor}=lane(),strikes=[],hearing=[],expectedHearing=[];
    let legacyLast=actor.lastStep;
    for(let i=0;i<180;i++){
      game.state.time+=dt;
      if(game.state.time-legacyLast>(sprint?.29:.36)){legacyLast=game.state.time;expectedHearing.push(legacyLast);}
      moveActor(game,actor,{forward,sprint},dt);
      for(const e of game.drainEvents())if(e.type==='step')strikes.push({mode:e.mode,d:actor.distanceWalked});
      hearing.push(...game.soundEvents.splice(0).filter(e=>e.type==='step').map(e=>e.time));
    }
    assert.deepEqual(hearing,expectedHearing);
    const length=sprint?2.7:2.1;
    assert.equal(strikes.length,Math.floor(.25+actor.distanceWalked/length));
    strikes.forEach((s,i)=>{
      assert.equal(s.mode,sprint?'rush':'run');
      assert(Math.abs(s.d-(i+.75)*length)<=actor.moving*dt+1e-8);
    });
    return strikes.length;
  }
  assert(exercise(.35,false)<exercise(1,false));
  assert(exercise(1,true)>0);
});

test('stationary, airborne and sliding locomotion create no walking cues',()=>{
  for(const kind of ['stationary','air','slide']){
    const {game,actor}=lane(),events=[];
    for(let i=0;i<60;i++){
      game.state.time+=dt;
      if(kind==='air'){actor.y=2;actor.vy=0;actor.onGround=false;}
      if(kind==='slide'){actor.slideUntil=game.state.time+.4;actor.slideSpeed=6;actor.travelDirZ=-1;}
      moveActor(game,actor,{forward:kind==='stationary'?0:1},dt);
      events.push(...game.drainEvents());
    }
    assert(!events.some(e=>e.type==='step'),kind);
  }
  const {game,actor}=lane();
  Object.assign(actor,{y:.005,vy:-9,onGround:false});
  moveActor(game,actor,{},dt);
  const hits=game.drainEvents().filter(e=>e.type==='land');
  assert.equal(hits.length,1);assert(hits[0].impactSpeed>9);assert.equal(actor.vy,0);
});

test('the prepared bank contains all 50 donor movement takes with per-bank anti-repeat, gain and pitch',()=>{
  assert.equal(Object.values(movementBanks).flat().length,50);
  assert.equal(stepSurface('carpet'),'dirt');
  const audio=new AudioSystem(null,{}),played=[];
  audio.listener={x:0,y:0,z:0};audio.listenerId='self';
  for(const key of Object.values(movementBanks).flat())audio.reuseBuffers.set(key,{});
  audio.playTake=(name,e,gain,delay,rate)=>{played.push({name,gain,delay,rate});return true;};
  const event={type:'step',actorId:'self',mode:'rush',surface:'carpet',x:0,y:0,z:0};
  for(let i=0;i<24;i++)audio.play(event);
  const steps=played.filter(x=>x.name.includes('s_dirt')),gear=played.filter(x=>x.name.includes('s_gear'));
  assert.equal(steps.length,24);assert.equal(gear.length,24);
  for(const [entries,gain,delay] of [[steps,.30,0],[gear,.30*.55,.015]]){
    assert(entries.every((e,i)=>e.gain===gain&&e.delay===delay&&e.rate>=.94&&e.rate<=1.06&&(!i||e.name!==entries[i-1].name)));
  }
  played.length=0;audio.play({...event,mode:'run'});audio.play({...event,actorId:'remote'});
  assert.equal(played.length,2);assert.equal(played[0].gain,.18);assert.equal(played[1].gain,.34);
  audio.play({...event,mode:'crouch'});assert.equal(played.length,2);
  audio.play({...event,actorId:'remote',mode:'crouch'});assert.equal(played.at(-1).gain,.12);
  played.length=0;audio.play({...event,actorId:'remote',x:32});assert.equal(played.length,0);
  for(const [impact,level] of [[2,.21],[12.5,.42],[32,.546]]){
    played.length=0;audio.play({...event,type:'land',impactSpeed:impact,mode:'run'});
    assert.equal(played[0].name,'foley/s_land_soft.mp3');assert(Math.abs(played[0].gain-level)<1e-8);
    assert(played[0].rate>=.95&&played[0].rate<=1.05);assert.equal(played[1].gain,.2);
  }
});

test('authority and spatial output share an inclusive, three-dimensional movement radius',()=>{
  const audio=new AudioSystem(null,{});audio.listener={x:0,y:0,z:0};audio.listenerId='self';
  const voices=[];audio.movementTake=(name,e)=>{voices.push(e.type);return true;};
  for(const [type,range] of [['step',28],['jump',28],['land',28],['slide',30]]){
    assert.equal(movementSoundRange(type),range);
    const e={type,actorId:'other',x:0,y:range,z:0,mode:'run',surface:'wood'};
    voices.length=0;audio.play(e);assert(voices.length>0);
    voices.length=0;audio.play({...e,y:range+.001});assert.equal(voices.length,0);
  }
  assert.equal(movementSoundRange('shot'),0);
});
