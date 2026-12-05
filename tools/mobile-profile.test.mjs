import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeTouchProfile,TOUCH_DEFAULTS} from '../src/fps/mobile-profile.mjs';
import {applyTouchLayout,exportTouchProfile,importTouchProfile,validateLayout} from '../src/fps/mobile-layout.mjs';

test('original saved settings acquire input defaults and retain unrelated player data',()=>{
  const settings={loadout:'rifle',mobileAutoFire:false,volume:.3};
  assert.equal(normalizeTouchProfile(settings),settings);
  assert.deepEqual(settings,{loadout:'rifle',mobileAutoFire:false,volume:.3,...TOUCH_DEFAULTS});
  Object.assign(settings,{touchMode:'stale',touchLookSensitivity:9,fieldOfView:null,touchQuickShot:'false'});
  normalizeTouchProfile(settings);
  assert.equal(settings.touchMode,'auto');assert.equal(settings.touchLookSensitivity,2);
  assert.equal(settings.fieldOfView,76);assert.equal(settings.touchQuickShot,false);
});

test('a portable profile retains only approved settings and control positions',()=>{
  const settings=normalizeTouchProfile({touchQuickShot:true,touchMode:'on',touchStick:'fixed',touchRun:'button',mobileAutoFire:false,privateCharacter:'private data'});
  const layout={fire:{x:.8,y:.6,size:56,opacity:.7},bonuses:{x:.3,y:.2,size:48,opacity:1}};
  const text=exportTouchProfile(settings,layout),result=importTouchProfile(text);
  assert(!text.includes('private'));assert.deepEqual(result.layout,layout);
  assert.equal(result.settings.touchRun,'button');assert.equal(result.settings.mobileAutoFire,false);
  assert.throws(()=>importTouchProfile('x'.repeat(8200)));
  for(const value of [null,[],{version:0,settings:{},layout:{}},{version:1,settings:{secret:true},layout:{}},{version:1,settings:{touchQuickShot:'yes'},layout:{}}])
    assert.throws(()=>importTouchProfile(JSON.stringify(value)));
  for(const bad of [{fire:{...layout.fire,size:10}},{fire:{...layout.fire,x:-1}},{fire:{...layout.fire,opacity:0}},{unknown:layout.fire},JSON.parse('{"__proto__":{}}')])assert.throws(()=>validateLayout(bad));
});

test('30 FPS limits scene submission and retains ordinary frame deltas when disabled',async()=>{
 const {PresentationPacer}=await import('../src/fps/mobile-profile.mjs');
 const clock=new PresentationPacer(),ticks=Array.from({length:121},(_,i)=>i*1000/60);
 assert.equal(ticks.filter(t=>clock.sample(t,true,1/60)!==null).length,61);
 assert.equal(clock.skipped,60);
 for(const t of ticks)assert.equal(clock.sample(t,false,1/60),1/60);
 assert.equal(clock.sample(15,false,.05),.05);assert.equal(clock.sample(16,true,.01),.01);
});

test('dynamic resolution can restore native scale and use a 30 FPS frame-time target',async()=>{
 const {AdaptiveResolution}=await import('../src/fps/adaptive-resolution.mjs');
 const res=new AdaptiveResolution();res.targetMs=1000/30;
 assert.equal(res.update(10,33,60),false);assert.equal(res.scale,1);
 assert(res.update(13,55,60));assert.equal(res.scale,.9);
 res.enabled=false;assert(res.update(14,55,60));assert.equal(res.scale,1);
 assert.equal(res.update(20,55,60),false);
});

test('controller navigation skips unsupported Solo modes and disabled option groups',async()=>{
 const {changePadOption}=await import('../src/fps/gamepad-controls.mjs');
 const make=(disabled=false,group=false)=>({disabled,closest:()=>group?{}:null});
 const select={options:[make(true),make(),make(false,true),make()],selectedIndex:1};
 assert(changePadOption(select,1,false));assert.equal(select.selectedIndex,3);
 assert(!changePadOption(select,1,false));assert(changePadOption(select,1,true));assert.equal(select.selectedIndex,1);
 select.options[3].disabled=true;assert(!changePadOption(select,1,true));
});

test('legacy v1 anchors survive importing and editing the new optional controls',()=>{
  const existing={fire:{x:.83,y:.52,size:62,opacity:.65},stick:{x:.23,y:.79,size:92,opacity:.9}};
  const old=importTouchProfile(JSON.stringify({version:1,settings:{touchRun:'button',touchQuickShot:true},layout:existing}));
  assert.deepEqual(old.layout,existing);
  assert.deepEqual([old.settings.touchSneak,old.settings.touchDrop,old.settings.touchInspect],[false,false,false]);
  const additions=Object.fromEntries(['grenade','grenadeType','sneak','drop','inspect'].map((key,i)=>
    [key,{x:.38+i*.1,y:.3,size:48+i,opacity:.5}]));
  const exported=exportTouchProfile({...old.settings,touchSneak:true,touchInspect:true},{...old.layout,...additions});
  const result=importTouchProfile(exported);
  assert.deepEqual(result.layout,{...existing,...additions});assert(result.settings.touchQuickShot&&result.settings.touchInspect&&result.settings.touchSneak);
});

function layoutControl() {
  const classes=new Set(),vars=new Map(),button={
    classList:{toggle:(key,enabled)=>enabled?classes.add(key):classes.delete(key)},
    style:{setProperty:(key,value)=>vars.set(key,value),removeProperty:key=>vars.delete(key)}
  };
  return {classes,vars,button};
}

test('old partial layouts retain original default positions until the player saves an explicit reset',()=>{
  const {classes,vars,button}=layoutControl();
  const html={dataset:{}},root={ownerDocument:{documentElement:html,getElementById:()=>null},
    querySelector:selector=>selector==='[data-mobile-action="fire"]'?button:null};
  const custom={fire:{x:.83,y:.52,size:62,opacity:.65}}, serialized=JSON.stringify(custom);
  applyTouchLayout(root,undefined);assert.equal(html.dataset.touchLayout,'icons');
  applyTouchLayout(root,custom);assert.equal(html.dataset.touchLayout,'legacy');
  assert(classes.has('touch-custom'));assert.equal(vars.get('--touch-x'),'83%');
  assert.equal(vars.get('--touch-size'),'62px');assert.equal(vars.get('--touch-opacity'),'0.65');
  assert.equal(JSON.stringify(custom),serialized);
  const legacy=importTouchProfile(JSON.stringify({version:1,layout:custom,settings:{mobileAutoFire:true}}));
  assert.equal(legacy.settings.touchLayoutVersion,1);assert.equal(legacy.settings.mobileAutoFire,true);
  assert.deepEqual(importTouchProfile(exportTouchProfile(legacy.settings,legacy.layout)),legacy);
  applyTouchLayout(root,{},2);assert.equal(html.dataset.touchLayout,'icons');
  assert(!classes.has('touch-custom'));assert.equal(vars.size,0);
  const updated=exportTouchProfile({...legacy.settings,touchLayoutVersion:2},{});
  const profile=importTouchProfile(updated);assert.equal(profile.settings.touchLayoutVersion,2);
  assert.equal(profile.settings.mobileAutoFire,true);assert.deepEqual(profile.layout,{});
  applyTouchLayout(root,JSON.parse(serialized));assert.equal(html.dataset.touchLayout,'legacy');
  assert.equal(vars.get('--touch-size'),'62px');
});

test('icon layout profiles round-trip only edited fields and retain responsive anchors',()=>{
  const settings={touchLayoutVersion:2,mobileAutoFire:true};
  const layout={aim:{opacity:.65},fire:{x:.83,y:.52},grenade:{size:52},bonuses:{size:48,opacity:.8}};
  const profile=importTouchProfile(exportTouchProfile(settings,layout));
  assert.deepEqual(profile.layout,layout);
  assert.deepEqual(importTouchProfile(exportTouchProfile(profile.settings,profile.layout)),profile);
  for (const invalid of [{},{x:.4},{y:.8,opacity:.65},{opacity:.2},{size:113}]) {
    assert.throws(()=>importTouchProfile(JSON.stringify({version:2,settings:{},layout:{aim:invalid}})));
  }
  assert.throws(()=>importTouchProfile(JSON.stringify({version:1,settings:{},layout:{aim:{opacity:.65}}})));
  const aim=layoutControl(),fire=layoutControl(),grenade=layoutControl(),bonuses=layoutControl();
  const root={ownerDocument:{documentElement:{dataset:{}},getElementById:()=>bonuses.button},
    querySelector:selector=>({'[data-tactical-aim]':aim.button,'[data-mobile-action="fire"]':fire.button,'[data-mobile-action="grenade"]':grenade.button})[selector]};
  applyTouchLayout(root,profile.layout,2);
  assert.deepEqual([...aim.classes],['touch-opacity']);
  assert.deepEqual([...aim.vars],[['--touch-opacity','0.65']]);
  assert.deepEqual([...fire.classes],['touch-custom']);
  assert.deepEqual([...fire.vars],[['--touch-x','83%'],['--touch-y','52%']]);
  assert.deepEqual([...grenade.classes],['touch-sized']);
  assert.deepEqual([...bonuses.classes],['touch-sized','touch-opacity']);
  applyTouchLayout(root,{aim:{x:.8,y:.7,size:60,opacity:.75}},2);
  assert.deepEqual([...aim.classes],['touch-custom']);assert.equal(aim.vars.get('--touch-size'),'60px');
  applyTouchLayout(root,profile.layout,2);
  assert.deepEqual([...aim.classes],['touch-opacity']);
  assert.deepEqual([...aim.vars],[['--touch-opacity','0.65']]);
  applyTouchLayout(root,{},2);
  for (const control of [aim,fire,grenade,bonuses]) {
    assert.equal(control.vars.size,0);assert.equal(control.classes.size,0);
  }
});
