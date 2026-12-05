import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {interactionKey} from '../shared/multiplayer/input.mjs';
import '../server/register-shared.mjs';
const {Game}=await import('../src/fps/game.mjs');
const {createWorld}=await import('../src/fps/world.mjs');
import {MobileControls} from '../src/fps/mobile-controls.mjs';
import {TacticalControls} from '../src/fps/tactical-controls.mjs';
function fixture({coarse=true,points=5,onModeChange,...overrides}={}){
 const saved=Object.fromEntries(['window','document','navigator'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 class Element extends EventTarget{constructor(action){super();this.dataset={mobileAction:action};this.classes=new Set();this.classList={add:k=>this.classes.add(k),remove:k=>this.classes.delete(k),toggle:()=>{}};this.style={};this.clientHeight=200;this.captured=new Set();}setPointerCapture(id){this.captured.add(id);}hasPointerCapture(id){return this.captured.has(id);}releasePointerCapture(id){this.captured.delete(id);}getAttribute(name){return this[name]??null;}setAttribute(name,value){this[name]=value;}getBoundingClientRect(){return {left:0,right:250,top:0,bottom:200};}}
 const zone=new Element(),stick=new Element(),nub=new Element(),look=new Element(),fire=new Element('fire'),interact=new Element('interact'),run=new Element('run'),grenade=new Element('grenade'),selector=new Element('grenadeType'),root=new Element();
 const nodes={'[data-mobile-stick-zone]':zone,'[data-mobile-stick]':stick,'[data-mobile-nub]':nub,'[data-mobile-look]':look,'[data-mobile-action="fire"]':fire};root.querySelector=k=>nodes[k];root.querySelectorAll=()=>[fire,interact,run,grenade,selector];root.contains=node=>node===root||node===fire;
 Object.defineProperty(globalThis,'window',{configurable:true,value:Object.assign(new EventTarget(),{matchMedia:()=>({matches:coarse})})});
 Object.defineProperty(globalThis,'document',{configurable:true,value:Object.assign(new EventTarget(),{documentElement:new Element()})});
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{maxTouchPoints:points}});
 const mobile=new MobileControls({root,beginTouchUse:(key,hold)=>({key,hold,active:true}),onLook(){},onAction(){},onModeChange,...overrides});mobile.show(true);
 const send=(node,type,id,x=100,y=100)=>{const e=new Event(type,{cancelable:true});Object.assign(e,{pointerId:id,pointerType:'touch',clientX:x,clientY:y});node.dispatchEvent(e);};
 return {mobile,zone,fire,interact,look,run,grenade,selector,send,restore(){for(const [k,d]of Object.entries(saved)){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];}}};
}
test('one finger cancellation keeps another owner firing until its final release',()=>{
 const f=fixture();try{for(const type of ['pointerup','pointercancel','lostpointercapture']){
 f.send(f.fire,'pointerdown',1);f.send(f.fire,'pointerdown',2);f.send(f.fire,type,1);assert.equal(f.mobile.state.fire,true);assert(f.fire.classes.has('pressed'));
 f.send(f.fire,type,2);assert.equal(f.mobile.state.fire,false);assert(!f.fire.classes.has('pressed'));
 }}finally{f.restore();}
});
test('weapon action reset preserves active movement/look but full reset releases them',()=>{
 const f=fixture();try{f.send(f.zone,'pointerdown',1);f.send(f.zone,'pointermove',1,100,60);f.send(f.look,'pointerdown',2);f.send(f.fire,'pointerdown',3);
 f.mobile.clearActions();assert(f.mobile.state.forward>.2);assert.equal(f.mobile.stickId,1);assert.equal(f.mobile.lookId,2);assert.equal(f.mobile.state.fire,false);
 f.mobile.clear();assert.equal(f.mobile.state.forward,0);assert.equal(f.mobile.stickId,null);assert.equal(f.mobile.lookId,null);f.send(f.fire,'pointerup',3);assert.equal(f.mobile.state.fire,false);
 }finally{f.restore();}
});

test('a fine-primary touchscreen activates on its first touch and returns to mouse on an outside click',()=>{
 const changes=[];
 const f=fixture({coarse:false,onModeChange:touch=>changes.push(touch)});
 try{
  assert(f.mobile.touchCapable);
  assert.equal(f.mobile.enabled,false);
  f.send(document,'pointerdown',1);
  assert(f.mobile.enabled);
  f.mobile.show(true);
  f.send(f.fire,'pointerdown',2);
  assert(f.mobile.input().fire);
  document.dispatchEvent(Object.assign(new Event('pointerdown'),{pointerType:'mouse'}));
  assert.equal(f.mobile.enabled,false);
  assert.equal(f.mobile.input().fire,false);
  assert.equal(f.mobile.root.hidden,true);
  assert.deepEqual(changes,[true,false]);
 }finally{f.restore();}
});

test('desktop without a digitizer keeps its normal input',()=>{
 const f=fixture({coarse:false,points:0});
 try{
  assert.equal(f.mobile.touchCapable,false);
  assert.equal(f.mobile.enabled,false);
 }finally{f.restore();}
});

test('fixed stick and selected Run button require forward travel, release and can run again',()=>{
 const f=fixture({settings:{touchRun:'button',touchStick:'fixed'}});
 try {
  f.send(f.zone,'pointerdown',1,0,0);assert.equal(f.mobile.stickId,null);
  f.send(f.zone,'pointerdown',1,125,110);f.send(f.zone,'pointermove',1,125,30);
  assert.equal(f.mobile.input().sprint,false);f.send(f.run,'pointerdown',3);assert.equal(f.mobile.input().sprint,true);
  f.send(f.run,'pointerup',3);f.send(f.zone,'pointercancel',1);assert.equal(f.mobile.input().sprint,false);
  f.send(f.zone,'pointerdown',1,125,110);f.send(f.zone,'pointermove',1,125,25);assert.equal(f.mobile.input().sprint,false);
 }finally{f.restore();}
});

test('dragging Fire aims while the movement and ordinary look owners stay independent',()=>{
 const look=[];const f=fixture({onLook:(x,y)=>look.push([x,y])});
 try{
  f.send(f.zone,'pointerdown',1);f.send(f.zone,'pointermove',1,100,30);
  f.send(f.look,'pointerdown',2);f.send(f.fire,'pointerdown',3);f.send(f.fire,'pointermove',3,113,97);
  f.send(f.look,'pointermove',2,94,107);
  assert.deepEqual(look,[[13,-3],[-6,7]]);assert(f.mobile.input().fire&&f.mobile.input().sprint);
  f.send(f.fire,'pointercancel',3);assert(!f.mobile.input().fire&&f.mobile.input().sprint);assert.equal(f.mobile.lookId,2);
 }finally{f.restore();}
});

test('a held scoped trigger emits one shot on release and cancels across a lost pointer or weapon change',()=>{
 let shots=0;const phases=[],f=fixture({scopeTrigger(p){phases.push(p);return p!=='cancel';},onFirePress(){shots++;}});
 try{
  f.send(f.fire,'pointerdown',1);f.send(f.fire,'pointerdown',2);assert(!f.mobile.input().fire);
  f.send(f.fire,'pointerup',2);assert.equal(shots,0);f.send(f.fire,'pointerup',1);
  assert.equal(shots,1);assert(f.mobile.input().fire);assert(!f.mobile.input().fire);
  f.send(f.fire,'pointerdown',3);f.send(f.fire,'lostpointercapture',3);
  f.send(f.fire,'pointerdown',4);f.mobile.clearActions();f.send(f.fire,'pointerup',4);
  assert.equal(shots,1);assert.deepEqual(phases,['press','release','press','cancel','press','cancel']);
 }finally{f.restore();}
});

test('saved touch On and Off override automatic pointer detection on the same page',()=>{
 const f=fixture({coarse:false,points:0,settings:{touchMode:'on'}});
 try{
  assert(f.mobile.enabled);f.send(f.fire,'pointerdown',1);f.mobile.settings.touchMode='off';f.mobile.applyProfile();
  assert(!f.mobile.enabled);assert(!f.mobile.input().fire);f.send(document,'pointerdown',3);assert(!f.mobile.enabled);
  f.mobile.settings.touchMode='on';f.mobile.applyProfile();assert(f.mobile.enabled);
 }finally{f.restore();}
});

test('a direct throw keeps a single finger through equip while independent move and look persist',()=>{
 const phases=[],looks=[];
 const f=fixture({onGrenade:phase=>phases.push(phase),onLook:(dx,dy)=>looks.push([dx,dy])});
 try{
  f.send(f.zone,'pointerdown',1);f.send(f.zone,'pointermove',1,100,60);
  f.send(f.look,'pointerdown',2);f.send(f.grenade,'pointerdown',3);f.send(f.grenade,'pointerdown',4);
  f.mobile.clearActions({preserveGrenade:true});
  f.send(f.grenade,'pointerup',4);f.send(f.look,'pointermove',2,104,101);f.send(f.grenade,'pointermove',3,103,106);
  assert.deepEqual(phases,['press']);assert.deepEqual(looks,[[4,1],[3,6]]);
  assert.equal(f.mobile.stickId,1);assert(f.mobile.state.forward>.2);assert.equal(f.mobile.state.fire,false);
  f.send(f.grenade,'pointerup',3);f.send(f.grenade,'lostpointercapture',3);
  assert.deepEqual(phases,['press','release']);assert.equal(f.mobile.lookId,2);
  f.send(f.selector,'pointerdown',7);f.send(f.selector,'pointerup',7);
  assert.deepEqual(phases,['press','release','cycle']);
 }finally{f.restore();}
});
test('touch cancellation and lifecycle resets invalidate direct throws including released quick taps',()=>{
 const phases=[],f=fixture({onGrenade:phase=>phases.push(phase)});
 try{
  for(const end of ['pointercancel','lostpointercapture']){
   f.send(f.grenade,'pointerdown',1);f.send(f.grenade,end,1);f.send(f.grenade,'pointerup',1);
  }
  f.send(f.grenade,'pointerdown',2);f.send(f.grenade,'pointerup',2);window.dispatchEvent(new Event('blur'));
  f.send(f.grenade,'pointerdown',3);window.dispatchEvent(new Event('orientationchange'));f.send(f.grenade,'pointerup',3);
  assert.deepEqual(phases,['press','cancel','press','cancel','press','release','cancel','press','cancel']);
  f.grenade.setAttribute('aria-disabled','true');f.send(f.grenade,'pointerdown',4);f.send(f.grenade,'pointerup',4);
  assert.deepEqual(phases.slice(9),[]);assert.equal(f.mobile.state.fire,false);assert.equal(f.mobile.buttonPointers.size,0);
 }finally{f.restore();}
});

test('one visible trigger serves both firing preferences and equipped weapons',()=>{
 let weapon='smg',direct=false,shots=0;const look=[];
 const f=fixture({onFirePress:()=>shots++,onLook:(x,y)=>look.push([x,y])});
 const tactical=Object.assign(Object.create(TacticalControls.prototype),{mobile:f.mobile,
   getGame:()=>({player:{weapon}}),directGrenadeActive:()=>direct});
 try{
  for(const auto of [false,true]){
   f.mobile.setAutoFire(auto);tactical.syncTrigger();
   assert.equal(f.fire.hidden,false);assert.equal(f.fire.dataset.attack,'fire');
   f.send(f.fire,'pointerdown',4);f.send(f.fire,'pointermove',4,-200,25);
   assert(f.mobile.input().fire);f.send(f.fire,'pointerup',4);
   assert(!f.mobile.input().fire);assert.equal(f.mobile.buttonPointers.size,0);
  }
  assert.equal(shots,2);assert.deepEqual(look,[[-300,-75],[-300,-75]]);
  weapon='knife';tactical.syncTrigger();assert.equal(f.fire.dataset.attack,'knife');
  assert.equal(f.fire.getAttribute('aria-label'),'Swing equipped knife');
  f.send(f.fire,'pointerdown',2);f.send(f.fire,'pointerup',2);assert.equal(shots,3);
  direct=true;tactical.syncTrigger();assert.equal(f.fire.hidden,true);
  direct=false;tactical.syncTrigger();assert.equal(f.fire.hidden,false);
 }finally{f.restore();}
});

test('a newly available or changed USE target needs a new press, including between HUD updates',()=>{
 let target=null;const f=fixture({getInteractionTarget:()=>target});
 try{
  const b=f.interact;b.dataset.useGesture='tap';b.hidden=true;
  f.send(f.look,'pointerdown',1);
  target='pickup:7';f.mobile.setInteractionTarget(target);b.hidden=false;
  f.send(b,'pointermove',1);f.send(b,'pointerup',1);
  assert.equal(f.mobile.input().touchUse,null);assert.equal(f.mobile.lookId,1);
  f.send(b,'pointerdown',2);f.send(b,'pointerup',2);
  const tap=f.mobile.input().touchUse;assert(tap.active);assert.equal(f.mobile.input().touchUse,tap);
  f.send(b,'pointerdown',3);f.send(b,'pointercancel',3);
  assert.equal(f.mobile.input().touchUse,null);
  b.dataset.useGesture='hold';target='plant';f.mobile.setInteractionTarget(target);
  f.send(b,'pointerdown',4);assert(f.mobile.input().touchUse?.hold);
  target='defuse';assert(!f.mobile.input().touchUse);
  assert(!f.mobile.buttonPointers.has(4));assert(!b.hasPointerCapture(4));
  f.mobile.setInteractionTarget(target);f.send(b,'pointermove',4);f.send(b,'pointerup',4);
  assert(!f.mobile.input().touchUse);
  f.send(b,'pointerdown',5);assert(f.mobile.input().touchUse?.hold);
  target=null;f.mobile.setInteractionTarget(null);assert(!b.hasPointerCapture(5));
  assert(!f.mobile.input().touchUse);assert.equal(f.mobile.lookId,1);
 }finally{f.restore();}
});

const testLevel=JSON.parse(readFileSync(new URL('../levels/synthetic-demo.json',import.meta.url)));
function gestureMatch(mode='endless') {
 const game=new Game(createWorld({fresh:true,levelProject:structuredClone(testLevel)}),{
   controllers:{'counterAnalysts-0':'human','analysts-0':'human'},localPlayerId:'counterAnalysts-0',
   config:{mode,zombies:false,wanderers:false},
 }).start();
 game.warmupRemaining=0;game.state.phase='active';
 const hud=fixture({getInteractionTarget:()=>interactionKey(game.availableInteraction()),
   beginTouchUse:(key,hold)=>game.beginTouchUse(key,hold)});
 const show=()=>{
   const action=game.availableInteraction();
   hud.mobile.setInteractionTarget(interactionKey(action));
   hud.interact.dataset.useGesture=action?.duration?'hold':'tap';hud.interact.hidden=!action;
 };
 return {...hud,game,show};
}
test('released USE survives a 120 Hz render, applies once on the fixed tick, and a fresh tap can apply on the next tick',()=>{
 const f=gestureMatch(),g=f.game;
 try {
  Object.assign(g.player,{x:3,z:.4,y:0,moving:0,onGround:true});
  g.dropItem({x:3.35,z:.4,y:0},g.weaponItem('shotgun'));f.show();
  f.send(f.interact,'pointerdown',2);f.send(f.interact,'pointerup',2);
  g.update(1/120,f.mobile.input());assert.equal(g.player.weapon,'cr4');
  g.update(1/120,f.mobile.input());assert.equal(g.player.weapon,'shotgun');
  f.show();f.send(f.interact,'pointerdown',3);f.send(f.interact,'pointerup',3);
  g.update(1/60,f.mobile.input());assert.equal(g.player.weapon,'cr4');
  g.update(1/30,f.mobile.input());assert.equal(g.player.weapon,'cr4');
 } finally {f.restore();}
});
test('subtick taps cancel on a changed target, control owner, pause, or input reset',()=>{
 const f=gestureMatch(),g=f.game;
 try {
  Object.assign(g.player,{x:3,z:.4,y:0,moving:0,onGround:true});
  const drop=()=>g.dropItem({x:3.35,z:.4,y:0},g.weaponItem('shotgun'));
  const stopped=[
   ()=>{g.state.drops.length=0;drop();},
   ()=>{g.player.lifeId=(g.player.lifeId||0)+1;},
   ()=>{g.player.controlEpoch=(g.player.controlEpoch||0)+1;},
   ()=>{g.pause(true);g.pause(false);},
   ()=>f.mobile.clearActions(),
   ()=>f.mobile.clear(),
  ];
  for (const cancel of stopped) {
   g.state.drops.length=0;drop();f.show();f.send(f.interact,'pointerdown',2);f.send(f.interact,'pointerup',2);
   const sampled=f.mobile.input();g.update(1/120,sampled);cancel();
   // A previous render's sampled object cannot resurrect a cancelled press.
   g.update(1/60,sampled);assert.equal(g.player.weapon,'cr4');
   g.update(1/60,f.mobile.input());assert.equal(g.player.weapon,'cr4');
   g.accumulator=0;
  }
 } finally {f.restore();}
});
test('a held bomb pickup does not start a plant during catch-up; a separate stationary hold does',()=>{
 const f=gestureMatch('classic'),g=f.game;
 try {
  const {x,z}=g.world.anchors.bomb;
  Object.assign(g.player,{x,z,y:0,moving:0,onGround:true});
  Object.assign(g.bomb,{status:'dropped',carrierId:null,x,y:0,z});
  f.show();assert.equal(f.interact.dataset.useGesture,'tap');f.send(f.interact,'pointerdown',7);
  g.update(1/30,f.mobile.input());assert.equal(g.bomb.carrierId,g.player.id);assert.equal(g.player.action,null);
  f.show();g.update(1/30,f.mobile.input());assert.equal(g.player.action,null);
  f.send(f.interact,'pointerup',7);f.send(f.interact,'pointerdown',8);
  assert.equal(f.interact.dataset.useGesture,'hold');
  g.update(1/30,f.mobile.input());assert.equal(g.player.action?.type,'plant');
  f.send(f.interact,'pointerup',8);g.update(1/60,f.mobile.input());assert.equal(g.player.action,null);
 } finally {f.restore();}
});

test('an empty grenade cannot take an existing pointer and a valid direct throw owns both edges',()=>{
 let stocked=false,shots=0;const phases=[];
 const f=fixture({onGrenade:phase=>{if(phase==='press'&&!stocked)return false;phases.push(phase);return true;},onFirePress:()=>shots++});
 try{
  f.send(f.look,'pointerdown',1);f.grenade.setAttribute('aria-disabled','true');
  f.send(f.grenade,'pointerdown',2);assert.equal(f.mobile.grenadePointer,null);
  f.grenade.setAttribute('aria-disabled','false');stocked=true;
  f.send(f.grenade,'pointermove',2);f.send(f.grenade,'pointerup',2);
  assert.deepEqual(phases,[]);assert.equal(f.mobile.lookId,1);
  f.send(f.fire,'pointerdown',3);f.send(f.grenade,'pointerdown',4);
  assert(!f.mobile.input().fire);assert(!f.fire.hasPointerCapture(3));
  f.send(f.fire,'pointerdown',5);f.send(f.grenade,'pointermove',4,161,96);
  f.send(f.grenade,'pointerup',4);f.send(f.fire,'pointerup',3);f.send(f.fire,'pointerup',5);
  assert.deepEqual(phases,['press','release']);assert.equal(shots,1);
  assert(!f.mobile.input().fire);
 }finally{f.restore();}
});
