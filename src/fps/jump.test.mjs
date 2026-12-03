import test from 'node:test';
import assert from 'node:assert/strict';
import {CONFIG,Game,eye} from './game.mjs';
import {readFileSync} from 'node:fs';
import {createWorld} from './world.mjs';
import {respawnActor} from './action-rules.mjs';
import {moveActor,resetJump} from './movement.mjs';
import {createReferenceTerrain} from './reference-terrain.mjs';
import {createPhysics} from './physics.mjs';
import {KeyboardBindings} from './keyboard-bindings.mjs';
import {MobileControls} from './mobile-controls.mjs';
import {GamepadControls} from './gamepad-controls.mjs';

const dt=CONFIG.fixedStep;
const spec={bounds:{x0:-9,x1:9,z0:-9,z1:9},holes:[],ramps:[],solids:[[-7,0,0,2,-4,4,'concrete']]};
function fixture(terrain=createReferenceTerrain(spec)) {
  const actor={id:'player',alive:true,x:4,z:0,y:0,yaw:0,vy:0,radius:CONFIG.radius,height:CONFIG.standingHeight,
    onGround:true,moving:0,distanceWalked:0,lifeId:1,controllerType:'human'};
  resetJump(actor);
  const events=[];
  const game={config:CONFIG,state:{time:1,zombies:[]},world:{...terrain,layeredTerrain:true,materialAt:()=> 'concrete'},
    actors:[actor],hostages:[],emit:type=>events.push(type)};
  const step=(input={})=>{game.state.time+=dt;moveActor(game,actor,input,dt);};
  return {actor,game,events,step};
}
const jumps=events=>events.filter(type=>type==='jump').length;
function inputs(keys) {
  return {jump:keys.held('jump'),jumpEdge:keys.takeJumpEdge(),crouch:keys.crouched,crouchEdge:keys.takeCrouchEdge()};
}
for(const [key,toggle] of [['ControlLeft',false],['KeyC',true]])test('jump with '+key+' keeps the chosen stance in flight and on landing',()=>{
  const keys=new KeyboardBindings({}),{actor,step,events}=fixture();
  keys.down(key);if(toggle)keys.up(key);
  step(inputs(keys));keys.down('Space');step(inputs(keys));
  assert.equal(actor.height,CONFIG.crouchingHeight);
  assert.equal(eye(actor).y,actor.y+CONFIG.crouchingHeight-.12);
  const hitAt=height=>Game.prototype.traceHitscan.call({world:{raycast:()=>null}},
    {id:'observer'},{x:actor.x,y:actor.y+height,z:actor.z+2},{x:0,y:0,z:-1},4,[actor]);
  assert.equal(hitAt(CONFIG.crouchingHeight+.02).victim,null);
  assert.equal(hitAt(CONFIG.crouchingHeight-.05).zone,'head');
  assert.equal(actor.vy,CONFIG.jumpSpeed-CONFIG.gravity*dt);
  for(let i=0;i<60;i++){
    keys.down('Space',true);step(inputs(keys));
    assert(actor.crouching);assert.equal(actor.height,CONFIG.crouchingHeight);
  }
  assert(actor.onGround);assert.equal(jumps(events),1);
  keys.up('Space');if(toggle){keys.down('KeyC');keys.up('KeyC');}else keys.up(key);
  step(inputs(keys));assert(!actor.crouching);
});

test('one jump press can be sampled after its release and crouch can begin in flight',()=>{
  const keys=new KeyboardBindings({}),{actor,step,events}=fixture();
  keys.down('Space');keys.up('Space');
  const tap=inputs(keys);assert(tap.jumpEdge&&!tap.jump);step(tap);
  assert(!actor.onGround);assert(!actor.crouching);
  keys.down('ControlLeft');step(inputs(keys));assert(actor.crouching);assert(actor.y>0);
  assert.equal(jumps(events),1);
});

for (const [lead,accepted] of [[7,true],[8,false]])test('landing '+Math.round(lead*dt*1000)+' ms after a released press',()=>{
  const {actor,step,events}=fixture();
  // Choose the starting height so first contact is precisely lead ticks AFTER the press tick.
  const v=-1, n=lead+1;
  actor.y=-(v*dt*n-CONFIG.gravity*dt*dt*n*(n+1)/2)-.0001;
  Object.assign(actor,{onGround:false,vy:v});
  step({jump:true});
  for(let i=0;i<lead;i++)step();
  assert.equal(events.includes('land'),true);
  assert.equal(jumps(events),Number(accepted));
  assert.equal(actor.onGround,!accepted);
  const result=jumps(events);for(let i=0;i<75;i++)step();
  assert.equal(jumps(events),result);
});

for(const [late,accepted] of [[1,true],[6,true],[7,false]])test('jump '+Math.round(late*dt*1000)+' ms after stepping off a real indexed ledge',()=>{
  const {actor,step,events}=fixture();
  Object.assign(actor,{x:.09,y:2});
  step({strafe:1});assert(!actor.onGround);assert(actor.edgeGraceUntil>0);
  for(let i=1;i<late;i++)step();
  step({jump:true});assert.equal(jumps(events),Number(accepted));
  if(accepted){
    assert.equal(actor.edgeGraceUntil,0);assert.equal(actor.vy,CONFIG.jumpSpeed-CONFIG.gravity*dt);
    step();step({jump:true});assert.equal(jumps(events),1);
    for(let i=0;i<130;i++)step({jump:true});assert.equal(jumps(events),1);
  }
});

test('releasing hold-crouch under table triangles cannot raise the capsule through the underside',()=>{
  const polygon=[[-6,-6],[6,-6],[6,6],[-6,6]],roof=[[-1,-1],[1,-1],[1,1],[-1,1]],height=1.28;
  const terrain=createPhysics({boxes:[],surfaces:[{id:'desk',material:'table',y:height,polygon:roof}]},
    {floorPolygons:[polygon],rooms:[],excludedRooms:[],obstacles:[]});
  const {actor,step,events}=fixture(terrain);
  Object.assign(actor,{x:0,height:CONFIG.crouchingHeight,crouching:true});
  assert.equal(terrain.canStand(actor,CONFIG.standingHeight),false);
  step({crouch:true,jump:true});
  assert(actor.y>0);
  for(let i=0;i<45;i++){step();assert(actor.crouching);assert(actor.y+actor.height<height+.001);}
  assert(actor.onGround);assert.equal(jumps(events),1);
  for(let i=0;i<70;i++)step({strafe:1});
  assert(actor.x>1+actor.radius);assert.equal(actor.height,CONFIG.standingHeight);
});

test('the existing mobile button and gamepad A deliver a single physical edge',()=>{
  const touch=Object.assign(Object.create(MobileControls.prototype),{state:{jump:false},jumpEdge:true});
  assert(touch.input().jumpEdge);assert(!touch.input().jumpEdge);
  const buttons=Array.from({length:17},()=>({pressed:false,value:0})),pad={id:'test',buttons,axes:[0,0,0,0]},input=new GamepadControls();
  input.sample(pad);buttons[0]={pressed:true,value:1};
  assert(input.sample(pad).jumpEdge);assert(!input.sample(pad).jumpEdge);assert(input.sample(pad).jump);
  buttons[0]={pressed:false,value:0};assert(!input.sample(pad).jump);
});

test('Solo latches short render taps once and clears intent on pause, death, respawn, deployment and round changes',()=>{
  const levelProject=JSON.parse(readFileSync(new URL('../../levels/synthetic-demo.json',import.meta.url)));
  const world=createWorld({fresh:true,levelProject});
  const game=new Game(world,{controllers:{'analysts-0':'human','counterAnalysts-0':'human'},localPlayerId:'analysts-0',
    config:{networkSlice:true,mode:'classic',buyTime:0,zombies:false,wanderers:false}}).start();
  const a=game.player;
  game.state.phase='active';game.warmupRemaining=0;
  Object.assign(a,{x:2,y:0,z:3});
  game.drainEvents();
  game.update(dt/4,{jump:true,jumpEdge:true});
  assert(game.jumpEdge && a.onGround);
  game.update(dt*2-dt/4,{jump:false,jumpEdge:false});
  assert.equal(game.drainEvents().filter(e=>e.type==='jump'&&e.actorId===a.id).length,1);
  assert(!a.onGround);
  function pending(){
    game.jumpEdge=true;
    Object.assign(a,{jumpBufferUntil:game.state.time+.12,edgeGraceUntil:game.state.time+.10,jumpHeld:true});
  }
  function cleared(){assert.equal(a.jumpBufferUntil,0);assert.equal(a.edgeGraceUntil,0);assert(!a.jumpHeld);}
  pending();game.pause(true);cleared();assert(!game.jumpEdge);
  game.pause(false);game.update(dt,{jump:false,jumpEdge:false});cleared();
  pending();game.damage(a,250,null);assert(!a.alive);cleared();assert(!game.jumpEdge);
  game.update(dt/4,{jump:true,jumpEdge:true});assert(!game.jumpEdge);
  const oldLife=a.lifeId||0;
  assert(respawnActor(game,a));assert(a.lifeId>oldLife);cleared();
  pending();game.finishRound({winner:'analysts',reason:'elimination'});cleared();assert(!game.jumpEdge);
  game.beginRound();cleared();assert(!game.jumpEdge);
  game.warmupRemaining=.05;
  for(let i=0;i<4;i++)game.update(dt,{jump:true,jumpEdge:i===0});
  assert.equal(game.drainEvents().filter(e=>e.type==='jump'&&e.actorId===a.id).length,0);
  assert.equal(a.jumpBufferUntil,0);
});

test('crouch during a moving sprint jump tucks the body immediately and preserves the landing-slide approach',()=>{
  const {actor,step}=fixture(),rush={sprint:true,forward:1};
  for(let i=0;i<12;i++)step(rush);
  step({...rush,jump:true});
  step({...rush,crouch:true,crouchEdge:true});
  assert(!actor.onGround && actor.crouching && actor.slideBuffer>0);
  assert.equal(actor.height,CONFIG.crouchingHeight);
  assert(actor.moving>CONFIG.crouchSpeed);
});

test('a slide-jump blocked by headroom still needs a fresh press after clearing the obstruction',()=>{
  const {game,actor,step,events}=fixture();
  Object.assign(actor,{height:CONFIG.crouchingHeight,slideUntil:game.state.time+.7,slideSpeed:3,travelDirX:0,travelDirZ:-1});
  game.world.canStand=()=>false;
  step({jump:true});assert(actor.onGround);assert.equal(actor.jumpBufferUntil,0);
  game.world.canStand=()=>true;
  step({jump:true});assert.equal(jumps(events),0);
  step({});step({jump:true});assert.equal(jumps(events),1);
});
