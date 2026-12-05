#!/usr/bin/env node
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require(path.join(__dirname,'../frontline/source/tools/dev/node_modules/playwright-core'));
const origin=process.env.FPS_TEST_ORIGIN||'http://127.0.0.1:8765';
const angle=process.env.FPS_NETWORK_ANGLE||'swiftshader';
const args=['--no-sandbox','--use-gl=angle','--use-angle='+angle,...(angle==='swiftshader'?['--enable-unsafe-swiftshader']:[]),'--ignore-gpu-blocklist'];
// The shipped animation loop synchronizes presentation before rendering every
// frame. This explicit-frame suite must do the same after throws and resize.
const draw=p=>p.evaluate(()=>{__fps.tactical.update(0);__fps.render();});
async function mode(page,value){await page.evaluate(value=>{__fps.settings.hudMode=value;__fps.focusHud.applyMode();__fps.render();},value);}
async function boot(browser,mobile){
 const context=await browser.newContext({viewport:mobile?{width:844,height:390}:{width:1280,height:720},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 await page.addInitScript(()=>{
   localStorage.setItem('cartridge-settings',JSON.stringify({graphics:'low'}));
   // Layout emulation must remain windowed: Chromium cannot resize its OS
   // window while fullscreen. Shipping fullscreen behavior is not modified.
   HTMLElement.prototype.requestFullscreen=undefined;
   HTMLCanvasElement.prototype.requestPointerLock=function(){Object.defineProperty(document,'pointerLockElement',{configurable:true,get:()=>this});return Promise.resolve();};
   document.exitPointerLock=()=>Object.defineProperty(document,'pointerLockElement',{configurable:true,get:()=>null});
 });
 await page.goto(origin+'/fps/?screen=solo&test',{waitUntil:'domcontentloaded',timeout:60000});
 await page.waitForFunction(()=>globalThis.__fps||!document.getElementById('fatal').hidden,null,{timeout:180000});
 assert.equal(await page.locator('#fatal').isVisible(),false);
 await page.evaluate(()=>{
   __fps.stopFrameLoop();
   __fps.start('analysts',{mode:'endless',firefight:false,wanderers:false,botFire:false});
   const g=__fps.game;
   for(const a of g.actors)if(!a.isPlayer){a.alive=false;a.bot=null;}
   g.warmupRemaining=0;g.state.phase='active';
   __fps.step(null,.02);
 });
 return {context,page,errors};
}
async function inspectButtons(page, center=true){
 const data=await page.evaluate(()=>{
   const buttons=[...document.querySelectorAll('#mobile-controls button')].filter(b=>b.getClientRects().length&&getComputedStyle(b).visibility!=='hidden');
   return {w:innerWidth,h:innerHeight,buttons:buttons.map(b=>{const r=b.getBoundingClientRect();return {id:b.id||b.dataset.mobileAction||b.dataset.utility||'aim',x:r.x,y:r.y,w:r.width,h:r.height};})};
 });
 for(const b of data.buttons){
   assert.ok(b.w>=44&&b.h>=44,'Touch target at least 44 CSS px: '+JSON.stringify(b));
   assert.ok(b.x>=0&&b.y>=0&&b.x+b.w<=data.w+.1&&b.y+b.h<=data.h+.1,'Control must remain on screen: '+JSON.stringify(b));
   if(center)assert.ok(!(b.x<data.w*.65&&b.x+b.w>data.w*.35&&b.y<data.h*.62&&b.y+b.h>data.h*.32),'Idle sight corridor is clear: '+JSON.stringify(b));
 }
 for(let i=0;i<data.buttons.length;i++)for(let j=i+1;j<data.buttons.length;j++){
   const a=data.buttons[i],b=data.buttons[j];
   assert.ok(!(a.x<b.x+b.w-.1&&a.x+a.w>b.x+.1&&a.y<b.y+b.h-.1&&a.y+a.h>b.y+.1),'Touch buttons must not overlap: '+JSON.stringify([a,b]));
 }
 return data;
}
(async()=>{
 fs.mkdirSync('test-results',{recursive:true});
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args});
 try{
   const {context,page,errors}=await boot(browser,true);
   assert.equal(await page.evaluate(()=>document.documentElement.dataset.hud),'clean');
   await mode(page,'full');
   await page.screenshot({path:'test-results/hud-mobile-before.png',timeout:60000});
   const fullCount=(await page.locator('#mobile-controls button:visible').all()).length;
   await mode(page,'clean');
   const clean=await inspectButtons(page);
   assert.ok(clean.buttons.length<=9&&clean.buttons.length<fullCount,'Fewer persistent buttons: '+JSON.stringify({fullCount,clean}));
   for(const id of ['health','ammo','timer'])assert.ok(await page.locator('#'+id).isVisible(),id+' remains readable');
   for(const id of ['combat-session','difficulty-label','perf','objectives'])assert.equal(await page.locator('#'+id).isVisible(),false,id+' redundant in free Endless');
   assert.equal(await page.locator('[data-mobile-action=buy]').isVisible(),false);
   assert.equal(await page.locator('[data-mobile-action=reload]').isVisible(),false,'Full magazine needs no reload button');
   await page.screenshot({path:'test-results/hud-mobile-after.png',timeout:60000});
   await page.evaluate(()=>{__fps.game.item().ammo--;__fps.render();});
   assert.equal(await page.locator('[data-mobile-action=reload]').isVisible(),true,'Tactical reload remains accessible');
   await page.evaluate(()=>{__fps.game.item().ammo++;__fps.render();});

   await page.locator('#mobile-more').tap();
   assert.equal(await page.locator('#mobile-more').getAttribute('aria-expanded'),'true');
   assert.deepEqual(await page.locator('#mobile-utilities button:visible').allTextContents(),['BUY','MAP','STATS']);
   await inspectButtons(page,false);
   await page.screenshot({path:'test-results/hud-mobile-utilities.png',timeout:60000});
   const original=await page.evaluate(()=>{window.__buyButton=document.querySelector('[data-mobile-action=buy]');return __fps.game.player.weapon;});
   await page.locator('#mobile-more').tap();
   const cdp=await context.newCDPSession(page),button=page.locator('[data-mobile-action=grenade]');
   const r=await button.boundingBox();
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width/2,y:r.y+r.height/2,id:9}]});
   const held=await page.evaluate(()=>{
     for(let i=0;i<30;i++)__fps.step(null,1/60);
     const p=__fps.game.player;
     return {id:p.weapon,stock:p.inventory[p.weapon],cartridge:p.cartridge?.type};
   });
   assert(['he','flash','smoke'].includes(held.id));assert.equal(held.id,held.cartridge);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   const cast=await page.evaluate(async id=>{
     const {CARTRIDGE}=await import(new URL('../src/fps/grenade-physics.mjs',location.href));
     const g=__fps.game,p=g.player,tick=1/60;
     // An early release still finishes the pull before the throw animation.
     const releaseAt=Math.max(g.state.time+tick,p.cartridge.started+CARTRIDGE.pull)+CARTRIDGE.release;
     const frames=Math.ceil((releaseAt-g.state.time)/tick)+1;
     for(let i=0;i<frames;i++)__fps.step(null,tick);
     return {stock:p.inventory[id],projectiles:g.state.grenades.filter(v=>v.ownerId===p.id&&v.type===id).length,weapon:p.weapon};
   },held.id);
   assert.equal(cast.stock,held.stock-1);assert.equal(cast.projectiles,1);assert.equal(cast.weapon,original);
   assert.equal(await page.locator('[data-mobile-action=fire]').isVisible(),true,'The ordinary attack returns after the throw');

   const compact=await page.locator('#minimap').boundingBox();
   await page.locator('#mobile-more').tap();await page.locator('[data-utility=karta]').tap();await draw(page);
   assert((await page.locator('#minimap').boundingBox()).width>compact.width);
   await page.locator('#mobile-more').tap();await page.locator('[data-utility=karta]').tap();await draw(page);
   assert.equal((await page.locator('#minimap').boundingBox()).width,compact.width);

   await page.evaluate(()=>{__fps.settings.touchSneak=true;__fps.focusHud.update();});
   const sr=await page.locator('[data-mobile-action=sneak]').boundingBox();
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:sr.x+sr.width/2,y:sr.y+sr.height/2,id:12}]});
   assert.equal(await page.evaluate(()=>__fps.mobile.state.sneak),true,'Optional held control retains its listener');
   await page.evaluate(()=>{__fps.focusHud.setExpanded(true);__fps.focusHud.reset();});
   assert.equal(await page.evaluate(()=>__fps.mobile.state.sneak),true,'The drawer does not steal an independent finger');
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   assert.equal(await page.evaluate(()=>__fps.mobile.state.sneak),false);
   await page.evaluate(()=>{__fps.settings.touchSneak=false;__fps.focusHud.update();});

   await page.locator('[data-mobile-action=pause]').tap();await draw(page);
   await page.locator('#pause-options').tap();
   await page.locator('#pause-settings [data-options-category=game]').tap();await draw(page);
   assert.ok(await page.locator('#pause .focus-session-summary').isVisible(),'Statistics remain available in pause Options');
   const selector=page.locator('#pause [data-setting=hudMode]');
   await selector.selectOption('full');
   assert.equal(await page.evaluate(()=>document.querySelector('[data-mobile-action=buy]')===window.__buyButton),true,'Full mode reuses same listener-bearing button');
   assert.equal(await page.evaluate(()=>window.__buyButton.parentElement.id),'mobile-utilities');
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('cartridge-settings')).hudMode),'full');
   await selector.selectOption('clean');
   assert.equal(await page.evaluate(()=>window.__buyButton.parentElement.id),'mobile-utilities');
   await page.locator('#pause-options-back').tap();
   await page.locator('#resume').tap();await draw(page);
   assert.equal(await page.locator('#mobile-utilities').isVisible(),false);

   for(const [w,h] of [[667,375],[390,844],[844,390]]){
     await page.setViewportSize({width:w,height:h});
     // Resize events clear WebGL's drawing buffer. Wait for the production
     // resize listener to settle, then explicitly paint the new viewport.
     await page.waitForFunction(()=>Math.abs(__fps.renderer.camera.aspect-innerWidth/innerHeight)<.0001,null,{polling:50,timeout:10000});
     const rotate=page.getByRole('button',{name:'Continue in portrait'});
     if(await rotate.isVisible())await rotate.tap();
     if(await page.locator('#resume').isVisible())await page.locator('#resume').tap();
     await draw(page);
     await inspectButtons(page);
     for(const id of ['health','ammo'])assert.ok(await page.locator('#'+id).isVisible());
     await page.screenshot({path:`test-results/hud-mobile-${w}x${h}.png`,timeout:60000});
   }
   assert.deepEqual(errors,[]);assert.equal(await page.locator('#fatal').isVisible(),false);
   console.log('FOCUS MOBILE PASS',JSON.stringify({fullCount,cleanCount:clean.buttons.length,viewports:['844x390','667x375','390x844']}));
   await context.close();

   const desktop=await boot(browser,false),d=desktop.page;
   await mode(d,'full');await d.screenshot({path:'test-results/hud-desktop-before.png',timeout:60000});
   await mode(d,'clean');await d.screenshot({path:'test-results/hud-desktop-after.png',timeout:60000});
   assert.equal(await d.locator('#combat-session').isVisible(),false);
   assert.equal(await d.locator('#perf').isVisible(),false);
   assert.equal(await d.locator('.key-hints').isVisible(),false);
   for(const id of ['health','ammo','timer','minimap'])assert.ok(await d.locator('#'+id).isVisible());
   await d.keyboard.press('m');await draw(d);
   assert.equal(await d.evaluate(()=>document.documentElement.classList.contains('hud-map-open')),true);
   await d.keyboard.press('m');await draw(d);
   await d.evaluate(()=>{__fps.start('analysts',{mode:'classic',buyTime:0,wanderers:false,botFire:false});__fps.step(null,.02);});
   assert.ok(await d.locator('#objectives').isVisible(),'Real bomb/hostage objectives are not removed');
   await d.screenshot({path:'test-results/hud-desktop-classic.png',timeout:60000});
   await mode(d,'full');
   assert.ok(await d.locator('#perf').isVisible(),'Full HUD restores diagnostics');
   assert.ok(await d.locator('.key-hints').isVisible(),'Full HUD restores hints');
   // The shared layout can construct touch controls before an input-device change.
   const touchUi=await d.evaluate(()=>{
     const root=document.getElementById('mobile-controls');
     const drawn=[...root.querySelectorAll('button')].some(el=>el.getClientRects().length);
     const points=[[24,24],[innerWidth-24,24],[innerWidth/2,innerHeight/2],[innerWidth-24,innerHeight-24]];
     const hit=points.some(([x,y])=>root.contains(document.elementFromPoint(x,y)));
     return {enabled:__fps.mobile.enabled,drawn,hit};
   });
   assert.deepEqual(touchUi,{enabled:false,drawn:false,hit:false},'Desktop touch controls stay inactive and transparent to input');
   assert.deepEqual(desktop.errors,[]);assert.equal(await d.locator('#fatal').isVisible(),false);
   console.log('FOCUS DESKTOP PASS: clean/full, essentials, map key, objectives, no touch controls');
   await desktop.context.close();
 }finally{await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1;});
