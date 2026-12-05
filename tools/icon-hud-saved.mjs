// Exercise a real pre-preview profile and the supported editor import/export/save/reset paths.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';
const baseline=process.argv.includes('--baseline'),origin=process.env.FPS_TEST_ORIGIN||'http://127.0.0.1:8765';
const out=process.env.CS3_HUD_OUTPUT||'test-results/icon-layout';
const layout={fire:{x:.83,y:.52,size:62,opacity:.75},weapon:{x:.84,y:.88,size:48,opacity:.8},reload:{x:.66,y:.82,size:46,opacity:.65}};
const prefs={touchStick:'fixed',mobileAutoFire:true,touchMode:'on',touchDoubleAim:false,graphics:'low',dynamicResolution:false,volume:0};
const fixture={version:1,layout,settings:{mobileAutoFire:true,touchStick:'fixed',touchMode:'on',touchDoubleAim:false}};
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
  args:['--ozone-platform=headless','--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--disable-software-rasterizer']});
const report={baseline,fixture,errors:[]};await mkdir(out,{recursive:true});
try{
 const page=await b.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 page.setDefaultTimeout(75000);page.on('pageerror',e=>report.errors.push(e.message));
 await page.addInitScript(({prefs,layout})=>{if(!localStorage.getItem('cartridge-settings'))localStorage.setItem('cartridge-settings',JSON.stringify({...prefs,touchLayout:layout}));},{prefs,layout});
 const entry=origin+'/fps/?test&screen=solo&level=floor5-prepared&seed=99';
 await page.goto(entry,{waitUntil:'domcontentloaded'});
 const ready=async()=>{await page.waitForFunction(()=>window.__fps||!document.querySelector('#fatal').hidden);assert(await page.locator('#fatal').isHidden());};
 await ready();
 report.build=await page.evaluate(async()=>(await import('../shared/multiplayer/build.mjs')).CONTRACT.buildHash);
 assert.equal(report.build,process.env.CS3_HUD_BUILD);
 const geometry=()=>page.evaluate(()=>{
   const f=__fps;f.stopFrameLoop();f.start('analysts',{mode:'endless',firefight:false,loadout:'smg',wanderers:false,botFire:false});
   const g=f.game;g.warmupRemaining=0;g.state.phase='active';g.state.time=10;g.item().ammo--;
   const auto=f.settings.mobileAutoFire;f.settings.mobileAutoFire=false;f.mobile.setAutoFire(false);f.tactical.syncTrigger();f.step({yaw:g.player.yaw,pitch:g.player.pitch},1/60);
   const result={};for(const id of ['fire','weapon','reload','jump','crouch']){
     const el=document.querySelector('[data-mobile-action="'+id+'"]'),r=el.getBoundingClientRect();
     result[id]=[r.x,r.y,r.width,r.height,Number(getComputedStyle(el).opacity)].map(n=>Number(n.toFixed(2)));
   }
   f.settings.mobileAutoFire=auto;f.mobile.setAutoFire(auto);f.tactical.syncTrigger();f.render();return result;
 });
 report.oldGeometry=await geometry();
 if(!baseline){
   assert.equal(await page.evaluate(()=>document.documentElement.dataset.touchLayout),'legacy');
   const previous=JSON.parse(await readFile(process.env.CS3_HUD_SAVED_BEFORE,'utf8'));assert.deepEqual(report.oldGeometry,previous.oldGeometry);
   const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('cartridge-settings')));
   const menu=async()=>{await page.goto(origin+'/fps/?test&screen=options',{waitUntil:'domcontentloaded'});await ready();const controls=page.locator('#menu-settings [data-options-category=controls]');if(await controls.isVisible())await controls.tap();await page.locator('#menu-settings [data-layout-edit]:visible').tap();return page.getByRole('dialog',{name:'Edit touch layout'});};
   let editor=await menu();await editor.locator('summary').tap();await editor.locator('[data-export]').tap();
   const exported=JSON.parse(await editor.locator('textarea').inputValue());
   assert.equal(exported.version,1);assert.deepEqual(exported.layout,layout);assert.equal(exported.settings.mobileAutoFire,true);
   await editor.locator('textarea').fill(JSON.stringify(fixture));await editor.locator('[data-import]').tap();await editor.locator('[data-save]').tap();
   let data=await saved();assert.equal(data.mobileAutoFire,true);assert.equal(data.touchStick,'fixed');assert.deepEqual(data.touchLayout,layout);
   await page.reload();await ready();assert.deepEqual(await geometry(),report.oldGeometry);
   editor=await menu();await editor.locator('[data-defaults]').tap();await editor.locator('[data-cancel]').tap();
   assert.deepEqual((await saved()).touchLayout,layout);
   editor=await menu();await editor.locator('[data-defaults]').tap();await editor.locator('[data-save]').tap();
   data=await saved();assert.deepEqual(data.touchLayout,{});assert.equal(data.touchLayoutVersion,2);assert.equal(data.mobileAutoFire,true);
   await page.reload();await ready();assert.equal(await page.evaluate(()=>document.documentElement.dataset.touchLayout),'icons');
   report.resetGeometry=await geometry();assert.notDeepEqual(report.resetGeometry,report.oldGeometry);
   editor=await menu();await editor.locator('summary').tap();await editor.locator('[data-export]').tap();
   const modern=JSON.parse(await editor.locator('textarea').inputValue());assert.equal(modern.version,2);assert.deepEqual(modern.layout,{});
   assert.equal(modern.settings.mobileAutoFire,true);await editor.locator('[data-cancel]').tap();
   const cdp=await page.context().newCDPSession(page);
   const screenSizes=[[844,390,44,21],[667,320,26,15]];
   const defaultTargets=async()=>{
     const result=[];
     for(const [width,height,side,bottom] of screenSizes){
       await page.setViewportSize({width,height});
       await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{left:side,right:side,top:0,bottom}});
       await geometry();
       const aim=page.locator('#mobile-controls [data-tactical-aim]');
       result.push({width,height,aim:await aim.boundingBox(),
         fire:await page.locator('#mobile-controls [data-mobile-action=fire]').boundingBox(),
         opacity:Number(await aim.evaluate(el=>getComputedStyle(el).opacity))});
     }
     return result;
   };
   const adaptiveBefore=await defaultTargets();
   editor=await menu();await editor.locator('[data-control]').selectOption('aim');
   const slider=editor.locator('[data-field=opacity]');await slider.focus();await slider.press('End');
   for(let i=0;i<4;i++)await slider.press('ArrowLeft');
   assert.equal(Number(await slider.inputValue()),.8);
   await editor.locator('[data-save]').tap();await page.reload();await ready();
   const adaptiveAfter=await defaultTargets();
   function verifyAdaptive(measured){
     for(const [i,row] of measured.entries()){
       assert.deepEqual(row.aim,adaptiveBefore[i].aim,'Editing only AIM opacity preserves its responsive anchor and size');
       assert.deepEqual(row.fire,adaptiveBefore[i].fire,'FIRE keeps its responsive anchor and size');
       assert.equal(row.opacity,.8);
     }
   }
   verifyAdaptive(adaptiveAfter);
   editor=await menu();await editor.locator('summary').tap();await editor.locator('[data-export]').tap();
   const edited=JSON.parse(await editor.locator('textarea').inputValue());assert.equal(edited.version,2);
   await editor.locator('[data-import]').tap();await editor.locator('[data-save]').tap();
   await page.reload();await ready();verifyAdaptive(await defaultTargets());
   report.opacityOnly={before:adaptiveBefore,after:adaptiveAfter,v2ExportImportedAndReloaded:true};
   report.behavior={matchedOldHitAreas:true,v1RoundTrip:true,prefsPersisted:true,cancelPreservedOld:true,explicitResetToV2:true,newDefaultPersisted:true};
 }
 assert.deepEqual(report.errors,[]);report.status='PASS';
}finally{
 await writeFile(join(out,'saved-layout.json'),JSON.stringify(report,null,2)+'\n');await b.close();
}
