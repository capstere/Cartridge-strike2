// Confirm that a newly available action never inherits a pre-existing, real touch.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';
const origin=process.env.FPS_TEST_ORIGIN||'http://127.0.0.1:8765';
const out=process.env.CS3_HUD_OUTPUT||'test-results/icon-gestures';
await mkdir(out,{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
  args:['--ozone-platform=headless','--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--disable-software-rasterizer']});
const report={browser:b.version(),modes:{},errors:[]};
try{
 const page=await b.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 page.setDefaultTimeout(75000);page.on('pageerror',e=>report.errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem('cartridge-settings',JSON.stringify({graphics:'low',dynamicResolution:false,volume:0})));
 await page.goto(origin+'/fps/?test&screen=solo&level=floor5-prepared&seed=99',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__fps||!document.querySelector('#fatal').hidden);
 assert(await page.locator('#fatal').isHidden());
 const c=await page.context().newCDPSession(page);
 const touch=(type,points=[])=>c.send('Input.dispatchTouchEvent',{type,touchPoints:points});
 const control=id=>page.locator('#mobile-controls [data-mobile-action="'+id+'"]');
 const center=async el=>{const box=await el.boundingBox();assert(box);return {x:Math.round(box.x+box.width/2),y:Math.round(box.y+box.height/2),id:1};};
 const frames=n=>page.evaluate(n=>{for(let i=0;i<n;i++)__fps.step(null,1/60);},n);
 const useDrop=()=>page.evaluate(()=>{
   const f=__fps,g=f.game,p=g.player;g.state.drops.length=0;g.dropItem(p,g.weaponItem('rifle'));f.render();return g.state.drops[0].id;
 });
 const stock=n=>page.evaluate(n=>{const f=__fps,p=f.game.player;p.inventory.he=n;p.inventory.flash=0;p.inventory.smoke=0;f.render();},n);
 const roll=i=>page.evaluate(async i=>{
   const f=__fps,p=f.game.player;const {createBonusState,earnBonusKill}=await import('../src/fps/bonuses.mjs');
   p.bonus=createBonusState();for(let j=0;j<i;j++)earnBonusKill(p.bonus);f.render();
 },i);
 const state=()=>page.evaluate(()=>{
   const f=__fps,g=f.game,p=g.player;return {look:f.mobile.lookId,held:f.mobile.state.interact,grenades:p.inventory.he,
     events:window.iconHudEvents.slice(),drops:g.state.drops.map(d=>d.id),weapon:p.weapon,ammo:p.inventory.primary.ammo,
     active:p.bonus.active?.id||null,charges:p.bonus.charges.uav,fire:f.mobile.state.fire,owners:f.mobile.buttonPointers.size};
 });
 report.build=await page.evaluate(async()=>{
   __fps.stopFrameLoop();return (await import('../shared/multiplayer/build.mjs')).CONTRACT.buildHash;
 });assert.equal(report.build,process.env.CS3_HUD_BUILD);
 for(const mode of ['clean','full']){
   await page.evaluate(mode=>{
     const f=__fps;f.settings.hudMode=mode;f.start('analysts',{mode:'endless',firefight:false,loadout:'smg',wanderers:false,botFire:false});
     const g=f.game,p=g.player;g.warmupRemaining=0;g.state.phase='active';g.state.time=10;
     Object.assign(p,{x:36.9236,z:14.27635,y:0,yaw:0,pitch:0,onGround:true,vy:0,spawnProtectedUntil:0});
     for(const a of g.actors){a.bot=null;a.controllerType='human';}
     p.inventory.primary.ammo=18;f.step({yaw:0,pitch:0},1/60);f.render();
     window.iconHudEvents=[];const drain=g.drainEvents.bind(g);
     g.drainEvents=()=>{const es=drain();for(const e of es)if(e.actorId===p.id||e.ownerId===p.id)iconHudEvents.push(e.type);return es;};
   },mode);
   const area=report.modes[mode]={};
   await useDrop();const use=control('interact');const pos=await center(use);
   const adjacent=await center(control('jump'));
   await page.evaluate(()=>{__fps.game.state.drops.length=0;__fps.render();});
   assert(await use.isHidden());
   await touch('touchStart',[pos]);assert.notEqual((await state()).look,null);
   const drop=await useDrop();assert(await use.isVisible());assert.deepEqual(await center(control('jump')),adjacent);
   await touch('touchMove',[{...pos,x:pos.x+3}]);await frames(3);await touch('touchEnd');await frames(2);
   assert((await state()).drops.includes(drop));assert(!(await state()).held);
   await touch('touchStart',[pos]);await frames(2);await touch('touchEnd');await frames(1);
   assert(!(await state()).drops.includes(drop));assert.equal((await state()).weapon,'rifle');
   area.use={newDropNeededFreshPress:true,jumpKeptItsPosition:true,label:await use.getAttribute('aria-label')};
   const grenade=control('grenade');await stock(0);const gp=await center(grenade);assert.equal(await grenade.getAttribute('aria-disabled'),'true');
   await touch('touchStart',[gp]);assert.notEqual((await state()).look,null);await stock(1);await touch('touchMove',[{...gp,x:gp.x-9}]);await frames(5);await touch('touchEnd');await frames(35);
   const prior=await state();assert.equal(prior.grenades,1);const released=prior.events.filter(n=>n==='throw').length;
   await touch('touchStart',[gp]);await frames(12);await touch('touchMove',[{...gp,x:gp.x-65,y:gp.y+12}]);await frames(8);
   await touch('touchEnd');await frames(60);const after=await state();
   assert.equal(after.grenades,0);assert.equal(after.events.filter(n=>n==='throw').length,released+1);
   assert.equal(after.events.filter(n=>n==='shot').length,prior.events.filter(n=>n==='shot').length);assert.equal(after.ammo,prior.ammo);
   area.grenade={newStockNeededFreshPress:true,validDragReleasedOnce:true,firearmAmmoPreserved:true};
   await roll(0);const bonus=page.locator('#bonus-controls button').first();const bp=await center(bonus);
   await touch('touchStart',[bp]);assert.notEqual((await state()).look,null);await roll(3);
   await touch('touchMove',[{...bp,y:bp.y+2}]);await touch('touchEnd');await frames(2);
   assert.equal((await state()).charges,1);assert.equal((await state()).active,null);
   await bonus.tap();await frames(2);assert.equal((await state()).active,'uav');
   area.bonus={newChargeNeededFreshPress:true,validFreshTapActivated:true};
 }
 assert.deepEqual(report.errors,[]);report.status='PASS';
} finally {
 await writeFile(join(out,'fresh-press.json'),JSON.stringify(report,null,2)+'\n');await b.close();
}
