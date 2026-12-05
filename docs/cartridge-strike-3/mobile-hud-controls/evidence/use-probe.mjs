// Run this probe from either checkout with --import ./server/register-shared.mjs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root = pathToFileURL(resolve(process.argv[2] || '.') + '/');
const html=readFileSync(new URL('fps/index.html',root),'utf8');
const originalName=html.match(/<button[^>]*data-mobile-action="interact"[^>]*aria-label="([^"]+)"/)[1];
const {Game} = await import(new URL('src/fps/game.mjs',root));
const {createWorld} = await import(new URL('src/fps/world.mjs',root));
const {FocusHud} = await import(new URL('src/fps/focus-hud.mjs',root));
const {NETWORK_CONFIG} = await import(new URL('shared/multiplayer/rules.mjs',root));

// Exercise the real HUD updater with only its DOM surface substituted.
function node() {
  const attributes = new Map();
  return {hidden:false,dataset:{},classList:{toggle(){}},
    toggleAttribute(name,value){if(value)attributes.set(name,'');else attributes.delete(name);},
    setAttribute(name,value){attributes.set(name,String(value));},
    getAttribute(name){return attributes.get(name) ?? null;},
    hasAttribute(name){return attributes.has(name);}};
}
const element = node();
globalThis.document = {documentElement:element,querySelectorAll:()=>[],getElementById:()=>element};
function hudState(game, mode) {
  const use=node();use.setAttribute('aria-label',originalName);
  const hud=Object.assign(Object.create(FocusHud.prototype),{
    settings:{hudMode:mode},mode,getGame:()=>game,getModal:()=>null,
    mobile:{enabled:true,state:{interact:false},buttonPointers:new Map(),setInteractionTarget(){}},
    more:node(),buttons:new Map([['interact',use]]),updateTouchUtilities(){}
  });
  hud.update();
  return {visible:!use.hidden && !(mode==='clean' && use.hasAttribute('data-focus-hidden')),
    label:use.hidden ? null : use.getAttribute('aria-label')};
}
const samples=[];
for(const online of [false,true]) {
  const world=createWorld({fresh:true});
  const game=new Game(world,{seed:99,controllers:{'analysts-0':'human','counterAnalysts-0':'human'},localPlayerId:'analysts-0',
    config:{...(online ? NETWORK_CONFIG : {}),mode:'endless',zombies:false,wanderers:false,firefight:false}}).start();
  const player=game.player;
  game.warmupRemaining=0;game.state.phase='active';
  const door=world.doors.doors.find(d=>world.canOccupy(d.x+d.nx,d.z+d.nz,player.radius,player.height));
  assert(door);
  Object.assign(player,{x:door.x+door.nx,y:0,z:door.z+door.nz});
  assert.equal(world.doors.nearest(player),door);
  const controls=Object.fromEntries(['clean','full'].map(mode=>[mode,hudState(game,mode)]));
  const prompt=game.prompt(player), before=door.target;
  game.interact(player,{interact:true});
  const response=door.target;
  world.doors.update(1,1/60,[player]);
  assert.equal(prompt,'');assert.equal(before,0);assert.equal(response,0);assert(door.angle>0);
  samples.push({mode:online?'online simulation':'Solo',door:door.id,controls,prompt,
    manualPressRequestedDoor:response>0,automaticDoorOpened:true});
}
console.log(JSON.stringify(samples,null,2));
