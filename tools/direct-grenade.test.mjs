import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../src/fps/game.mjs';
import {createWorld} from '../src/fps/world.mjs';
import {DirectGrenadeButton, GRENADE_TYPES} from '../src/fps/direct-grenade.mjs';
import {CARTRIDGE} from '../src/fps/grenade-physics.mjs';

const level=JSON.parse(readFileSync(new URL('../levels/synthetic-demo.json',import.meta.url)));
function match(localPlayerId='analysts-0'){
  const game=new Game(createWorld({fresh:true,levelProject:level}),{seed:42,localPlayerId,
    controllers:{'analysts-0':'human','counterAnalysts-0':'human'},
    config:{mode:'classic',buyTime:0,deploymentSeconds:0,botFire:false,wanderers:false,zombies:false}}).start();
  game.state.phase='active';
  const player=game.player;
  Object.assign(player.inventory,{he:1,flash:1,smoke:1});
  game.select('2');
  const step=(seconds,inputs={})=>{
    for(let i=0;i<Math.ceil(seconds/game.config.fixedStep);i++)game.update(game.config.fixedStep,inputs);
  };
  step(.5);game.drainEvents();
  return {game,player,step,button:new DirectGrenadeButton(()=>game,()=>true)};
}

for(const type of GRENADE_TYPES)test('direct '+type+' tap survives equip and returns to the previous pistol once',()=>{
  const {game,player,step,button}=match(),pistol=player.weapon,ammo=game.item(player).ammo;
  while(button.type!==type)button.handle('cycle');
  button.handle('press');button.handle('release');button.handle('release');
  assert.equal(player.weapon,type);
  assert(!player.cartridge,'pin cannot start before equip');
  step(.12);assert(!player.cartridge);
  step(.8,{forward:.4,yaw:.3});
  const events=game.drainEvents(),throws=events.filter(e=>e.type==='throw');
  assert.equal(throws.length,1);assert.equal(throws[0].grenade,type);
  assert.equal(events.filter(e=>e.type==='shot').length,0);
  assert.equal(game.state.grenades.filter(g=>g.ownerId===player.id).length,1);
  assert.equal(player.inventory[type],0);assert.equal(player.weapon,pistol);assert.equal(game.item(player).ammo,ammo);
  assert.equal(button.blocksFire(),false);
});

test('direct cancellation erases queued and unarmed releases, including a tap already lifted',()=>{
  for(const wait of [0,.28]){
    const {game,player,step,button}=match(),weapon=player.weapon;
    button.handle('press');button.handle('release');step(wait);button.handle('cancel');step(1);
    assert.equal(player.inventory.he,1);assert.equal(player.weapon,weapon);
    assert.equal(game.state.grenades.length,0);assert(!player.cartridge);
    assert(!game.drainEvents().some(e=>e.type==='shot'||e.type==='throw'));
  }
});

test('an armed interruption drops the original HE with its existing expiry',()=>{
  const {game,player,step,button}=match(),weapon=player.weapon;
  button.handle('press');step(.25+CARTRIDGE.pull);const deadline=player.cartridge.deadline;
  assert(deadline>game.state.time);button.handle('cancel');button.handle('release');step(.04);
  const event=game.drainEvents().filter(e=>e.type==='throw');
  assert.equal(event.length,1);assert.equal(event[0].dropped,true);
  assert.equal(game.state.grenades[0].deadline,deadline);
  assert.equal(player.inventory.he,0);assert.equal(player.weapon,weapon);
});

test('empty holds suppress generic fire, and loss of life never resumes a queued tap',()=>{
  const {game,player,step,button}=match(),weapon=player.weapon;
  Object.assign(player.inventory,{he:0,flash:0,smoke:0});
  button.handle('press');assert(button.blocksFire());button.handle('release');assert(!button.blocksFire());
  assert.equal(player.weapon,weapon);
  player.inventory.he=1;button.handle('press');button.handle('release');player.lifeId=(player.lifeId||0)+1;
  assert(!button.blocksFire());step(1);assert.equal(player.inventory.he,1);
  assert.equal(game.state.grenades.length,0);
});


test('an armed direct throw restores the carried bomb or an available weapon if the bomb was lost',()=>{
  for(const phase of ['release','cancel'])for(const stillCarrier of [true,false]){
    const {game,player,step,button}=match('counterAnalysts-0');
    game.bomb.carrierId=player.id;
    assert(game.select('bomb',player));step(.5);
    button.handle('press');step(.28+CARTRIDGE.pull);
    const deadline=player.cartridge.deadline;
    assert(deadline>game.state.time);
    if(!stillCarrier)game.bomb.carrierId=null;
    button.handle(phase);step(.4);
    const grenades=game.state.grenades.filter(g=>g.ownerId===player.id);
    assert.equal(grenades.length,1);assert.equal(grenades[0].deadline,deadline);
    assert.equal(player.inventory.he,0);
    const fallback=player.inventory.primary?.id ?? player.inventory.pistol?.id ?? 'knife';
    assert.equal(player.weapon,stillCarrier?'bomb':fallback);
    assert.equal(game.drainEvents().filter(e=>e.type==='throw' && !!e.dropped===(phase==='cancel')).length,1);
  }
});
