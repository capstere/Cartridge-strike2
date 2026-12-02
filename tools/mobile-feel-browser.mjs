// A repeatable Floor 5 scene for the incumbent and candidate touch layouts.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';

const origin=process.env.FPS_TEST_ORIGIN||'http://127.0.0.1:8765';
const prefix=process.env.FPS_TEST_PATH||'/fps/';
const output=process.env.CS3_MOBILE_EVIDENCE||'test-results/mobile-feel';
const baseline=process.env.CS3_MOBILE_BASELINE==='1';
const sections=new Set((process.env.CS3_MOBILE_SECTIONS||'grenades,profile,insets').split(','));
const surfaces=(process.env.CS3_MOBILE_SURFACES||'short-landscape,portrait').split(',');
const angle=process.env.FPS_NETWORK_ANGLE||'gl-egl';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
  args:['--ozone-platform=headless','--use-gl=angle','--use-angle='+angle,'--enable-gpu',
    ...(angle==='swiftshader'?['--enable-unsafe-swiftshader']:['--disable-software-rasterizer'])]});

await mkdir(output,{recursive:true});
const failures=[];
const report={browser:browser.version(),baseline,revision:process.env.CS3_MOBILE_REVISION,method:'Real Solo renderer, emulated touch and controlled Floor 5 inventory.',surfaces:[]};
const save=()=>writeFile(join(output,'measurements.json'),JSON.stringify(report,null,2)+'\n');
async function center(page,selector){
 const rect=await page.locator(selector).boundingBox();assert(rect,selector);
 return {x:rect.x+rect.width/2,y:rect.y+rect.height/2};
}
async function advance(page,n=1){
 await page.evaluate(n=>{
  for(let i=0;i<n;i++)__fps.step(null,1/60);
  __fps.focusHud.update();
 },n);
}
async function grenadeState(page){
 return page.evaluate(()=>{
  const f=__fps,g=f.game,p=g.player;
  return {weapon:p.weapon,ammo:p.inventory.primary.ammo,time:g.state.time,x:p.x,z:p.z,yaw:p.yaw,paused:g.state.paused,phase:g.state.phase,alive:p.alive,
   movement:{forward:f.mobile.state.forward,strafe:f.mobile.state.strafe,moving:p.moving,lookX:f.mobile.lookX,lookY:f.mobile.lookY},
   stock:Object.fromEntries(['he','smoke','flash'].map(id=>[id,p.inventory[id]])),
   armed:p.cartridge?.type??null,deadline:p.cartridge?.deadline??null,directPointer:f.mobile.grenadePointer,
   fire:f.mobile.state.fire,stick:f.mobile.stickId,look:f.mobile.lookId,
   projectiles:g.state.grenades.filter(v=>v.ownerId===p.id).map(v=>({id:v.id,type:v.type,vx:v.vx,vy:v.vy,vz:v.vz,deadline:v.deadline}))};
 });
}
async function directThrows(page,ctx,result,image){
 const cd=await ctx.newCDPSession(page),points=new Map();
 const dispatch=(type,contacts=[...points.values()])=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:contacts});
 const flush=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const down=async(id,p)=>{points.set(id,{...p,id});await dispatch('touchStart');};
 const up=async id=>{const contact=points.get(id);points.delete(id);await dispatch('touchEnd',[contact]);};
 const move=async(id,dx,dy)=>{const p=points.get(id);p.x+=dx;p.y+=dy;await dispatch('touchMove');};
 const cancel=async()=>{points.clear();await dispatch('touchCancel');};
 const chosen=async id=>{
  for(let i=0;i<3;i++){
   if((await page.locator('.grenade-stock').innerText()).startsWith(id.toUpperCase()+' ×'))return;
   await page.locator('[data-mobile-action=grenadeType]').tap();await advance(page);
  }
  assert.fail('Could not select '+id);
 };
 const direct=()=>center(page,'[data-mobile-action=grenade]');
 const checkThrow=(before,after,id)=>{
  assert.equal(after.stock[id],before.stock[id]-1);
  const prior=new Set(before.projectiles.map(v=>v.id));
  assert.deepEqual(after.projectiles.filter(v=>!prior.has(v.id)).map(v=>v.type),[id]);
  assert.equal(after.weapon,before.weapon);
  assert.equal(after.ammo,before.ammo,'Direct utility did not shoot the starting firearm');
 };
 result.throws=[];
 try{
  for(const type of ['smoke','flash','he']){
   await chosen(type);const before=await grenadeState(page);
   const label=await page.locator('.grenade-stock').evaluate(el=>{
    const range=document.createRange();range.selectNodeContents(el);
    const text=range.getBoundingClientRect(),button=el.parentElement.getBoundingClientRect();
    return {text:el.textContent,width:button.width,leftSpace:text.left-button.left,rightSpace:button.right-text.right};
   });
   const record={type,gesture:type==='flash'?'tap before any simulation tick':'hold',before,label};
   assert(label.leftSpace>=2&&label.rightSpace>=2,'Full grenade type and stock fit '+JSON.stringify(label));
   result.throws.push(record);
   if(type==='smoke'){
    const zone=await page.locator('[data-mobile-stick-zone]').boundingBox();
    await down(1,{x:zone.x+zone.width*.33,y:zone.y+zone.height*.65});
    await move(1,0,-28);await down(2,{x:result.width*.58,y:result.height*.42});
   }
   await down(3,await direct());
   let held=null;
   if(type!=='flash'){
    if(type==='smoke'){await move(2,22,-4);await flush();}
    await advance(page,25);
    held=record.held=await grenadeState(page);
    assert.equal(held.armed,type);assert.equal(held.stock[type],before.stock[type]);assert.equal(held.fire,false);
    if(type==='smoke'){
     assert(held.stick!==null&&held.look!==null&&held.directPointer!==null);
     const moved=Math.hypot(held.x-before.x,held.z-before.z),turned=Math.abs(held.yaw-before.yaw);
     assert(moved>.03&&turned>.003,JSON.stringify({moved,turned,held}));
     assert(await page.locator('[data-mobile-action=fire]').isHidden());
     if(result.surface==='portrait'){
      const guide=await page.locator('#grenade-preview-note').evaluate(el=>{
       const bounds=source=>{
        const {left,right,top,bottom}=source.getBoundingClientRect();
        return {left,right,top,bottom};
       };
       const note=bounds(el),heading=el.querySelector('strong'),range=document.createRange();
       range.selectNodeContents(heading);
       const controls={};
       for(const action of ['grenade','grenadeType']){
        const box=bounds(document.querySelector('[data-mobile-action='+action+']'));
        const gap=Math.max(box.left-note.right,note.left-box.right,box.top-note.bottom,note.top-box.bottom);
        controls[action]={box,gap};
       }
       return {text:heading.textContent,note,textBox:bounds(range),controls};
      });
      record.trajectory=guide;assert.match(guide.text,/smoke.*[0-9]/i);
      assert(guide.note.left>=0&&guide.note.right<=result.width&&guide.note.top>0&&guide.note.bottom<=result.height);
      assert(guide.textBox.left>=guide.note.left&&guide.textBox.right<=guide.note.right);
      for(const {gap} of Object.values(guide.controls))assert(gap>=4,'Portrait guide clears both grenade controls '+JSON.stringify(guide));
     }
     await image('moving-look-grenade');
    }
   }
   await up(3);await advance(page,type==='flash'?58:40);
   const after=record.after=await grenadeState(page);checkThrow(before,after,type);
   if(type==='smoke'){
    assert(after.stick!==null&&after.look!==null);
    await up(2);await up(1);
   }
   await save();console.log(result.surface,type,record.gesture,'passed');
  }
  assert.match(await page.locator('.grenade-stock').innerText(),/×0$/);
  assert(await page.locator('[data-mobile-action=grenadeType]').isHidden());
  const empty=await grenadeState(page);
  await down(3,await direct());await advance(page,2);await up(3);await advance(page,2);
  const end=await grenadeState(page);
  assert.deepEqual(end.stock,empty.stock);assert.equal(end.ammo,empty.ammo);assert.equal(end.weapon,empty.weapon);
  const oldIds=new Set(empty.projectiles.map(p=>p.id));assert(end.projectiles.every(p=>oldIds.has(p.id)));
  result.empty={stock:end.stock,weapon:end.weapon,ammo:end.ammo};

  // Supply one cartridge to exercise both cancellation boundaries in the same scene.
  await page.evaluate(()=>{__fps.game.player.inventory.he=1;__fps.focusHud.update();});
  const count=async()=>{const s=await grenadeState(page);return s.projectiles.filter(p=>p.type==='he').length;};
  const existingHE=await count();
  await down(3,await direct());await cancel();await advance(page,26);
  const unarmed=await grenadeState(page);
  assert.equal(unarmed.armed,null);assert.equal(unarmed.stock.he,1);assert.equal(await count(),existingHE);
  await down(3,await direct());await advance(page,48);
  const armed=await grenadeState(page);assert(armed.deadline>armed.time);
  await cancel();const dropped=await grenadeState(page);
  assert.equal(dropped.stock.he,0);
  const matches=dropped.projectiles.filter(p=>p.type==='he'&&p.deadline===armed.deadline);
  assert.equal(matches.length,1);const [drop]=matches;assert.deepEqual([drop.vx,drop.vy,drop.vz],[0,0,0]);
  result.cancel={unarmedStock:unarmed.stock.he,unarmedProjectilesAdded:0,armedDeadline:armed.deadline,dropped:drop};
  await save();console.log(result.surface,'empty stock, unarmed and armed cancellation passed');
 }finally{await cd.detach();}
}

async function safeInsets(page,ctx,result){
 const cd=await ctx.newCDPSession(page);
 const insets={top:14,left:26,bottom:15,right:24};
 try{
  await cd.send('Emulation.setSafeAreaInsetsOverride',{insets});
  result.safeArea=await page.evaluate(()=>{
   const box=el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};};
   return {map:box(document.querySelector('#hud .map-panel')),pause:box(document.querySelector('[data-mobile-action=pause]')),
    grenade:box(document.querySelector('[data-mobile-action=grenade]'))};
  });
  assert(result.safeArea.map.left>=insets.left&&result.safeArea.map.top>=insets.top);
  assert(result.safeArea.pause.right<=result.width-insets.right&&result.safeArea.grenade.right<=result.width-insets.right);
  result.safeArea.emulatedInsets=insets;
 }finally{await cd.detach();}
}
async function savedControls(page,ctx,result,image){
 await page.locator('[data-mobile-action=pause]').tap();
 await page.locator('#pause-options').tap();
 const panel=page.locator('#pause-settings');
 const all=panel.locator('[data-options-all]');
 if(await all.isVisible())await all.tap();
 await panel.locator('[data-options-category=controls]').tap();
 await panel.locator('[data-layout-edit]').tap();
 const editor=page.getByRole('dialog',{name:'Edit touch layout'});
 const layout={run:{x:.27,y:.62,size:49,opacity:.7},reload:{x:.71,y:.90,size:46,opacity:.8}};
 const old={version:1,settings:{touchRun:'button',touchStick:'floating',mobileAutoFire:true},layout};
 await editor.locator('summary').tap();await editor.locator('textarea').fill(JSON.stringify(old));
 await editor.locator('[data-import]').tap();
 assert.match(await editor.locator('[role=status]').innerText(),/imported/i);
 await editor.locator('[data-save]').tap();
 for(const key of ['touchSneak','touchDrop','touchInspect']){
  const toggle=panel.locator('[data-setting='+key+']');await toggle.tap();assert(await toggle.isChecked());
 }
 await page.locator('#pause-options-back').tap();await page.locator('#resume').tap();await advance(page);
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('cartridge-settings')).touchLayout),layout);
 const custom=await page.locator('[data-mobile-action=run]').evaluate(el=>({width:el.getBoundingClientRect().width,opacity:getComputedStyle(el).opacity,position:el.style.getPropertyValue('--touch-x')}));
 result.profile={importedVersion:1,layout,observedRun:custom};await save();
 assert.equal(custom.width,49);assert.equal(custom.opacity,'0.7');assert.equal(parseFloat(custom.position),27);
 for(const id of ['sneak','drop','inspect'])assert(await page.locator('[data-mobile-action='+id+']').isVisible());
 await image('optional-controls');
 const cd=await ctx.newCDPSession(page);
 const touch=(type,touchPoints)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints});
 await page.locator('[data-mobile-action=run]').tap();
 const zone=await page.locator('[data-mobile-stick-zone]').boundingBox();
 let stick={id:1,x:zone.x+zone.width*.36,y:zone.y+zone.height*.68};
 await touch('touchStart',[stick]);stick={...stick,y:stick.y-42};await touch('touchMove',[stick]);
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 await advance(page,14);
 const run=await page.evaluate(()=>({sprint:__fps.mobile.state.sprint,rushWeight:__fps.game.player.rushWeight,forward:__fps.mobile.state.forward}));
 assert(run.sprint&&run.rushWeight>.2,JSON.stringify(run));Object.assign(result.profile,{run});await save();
 console.log(result.surface,'custom v1 layout, optional controls and Run passed');
 await touch('touchEnd',[]);await advance(page);
 await page.evaluate(()=>{
  const f=__fps;f.start('analysts',{mode:'endless',firefight:false,loadout:'sniper',arsenalClass:null,wanderers:false,botFire:false});
  f.game.warmupRemaining=0;f.game.state.phase='active';f.game.state.time=10;f.step(null,1/60);
 });
 await page.locator('[data-tactical-aim]').tap();await advance(page,45);
 const control=page.locator('[data-mobile-action=run]');assert.equal(await control.innerText(),'STEADY');
 await touch('touchStart',[{id:2,...await center(page,'[data-mobile-action=run]')}]);await advance(page,12);
 const breath=await page.evaluate(()=>({steady:__fps.mobile.state.steady,breath:__fps.tactical.breath}));assert(breath.steady&&breath.breath<1);
 await image('scope-steady');await touch('touchEnd',[]);await advance(page);await cd.detach();
 assert.equal(await page.evaluate(()=>__fps.mobile.state.steady),false);
 Object.assign(result.profile,{optional:['sneak','drop','inspect'],scopedHold:breath});await save();

 await page.evaluate(()=>{
  const f=__fps;f.settings.touchDrop=false;
  f.start('counterAnalysts',{mode:'classic',buyTime:0,wanderers:false,botFire:false});const g=f.game;
  g.warmupRemaining=0;g.state.phase='active';g.state.time=10;
  Object.assign(g.bomb,{status:'carried',carrierId:g.player.id});
  f.step(null,1/60);f.focusHud.update();
 });
 const drop=page.locator('[data-mobile-action=drop]');assert.equal(await drop.innerText(),'DROP BOMB');
 const firearm=await page.evaluate(()=>__fps.game.player.weapon);assert(firearm&&firearm!=='bomb');
 await drop.tap();await advance(page);
 assert(await drop.isHidden());const bomb=await page.evaluate(()=>[__fps.game.bomb.status,__fps.game.player.weapon]);
 assert.equal(bomb[0],'dropped');assert.equal(bomb[1],firearm);result.bombDrop={status:bomb[0],preservedFirearm:firearm};
}
try{
 for(const [surface,width,height] of [['portrait',390,844],['short-landscape',844,328]]){
  if(!surfaces.includes(surface))continue;
  const ctx=await browser.newContext({viewport:{width,height},screen:{width,height},deviceScaleFactor:1,hasTouch:true,isMobile:true});
  const page=await ctx.newPage(),result={surface,width,height,errors:[],views:{}};
  report.surfaces.push(result);page.on('pageerror',e=>result.errors.push(e.message));
  try{
  page.setDefaultTimeout(75000);
  await page.addInitScript(()=>localStorage.setItem('cartridge-settings',JSON.stringify({graphics:'low',dynamicResolution:false,volume:0,loadout:'smg'})));
  await page.goto(origin+prefix+'?test&screen=solo&seed=42',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__fps||!document.querySelector('#fatal').hidden,null,{timeout:120000});
  assert(await page.locator('#fatal').isHidden(),'Game boot failed');
  result.game=await page.evaluate(async()=>{
    const f=__fps;f.stopFrameLoop();
    f.start('analysts',{mode:'endless',firefight:false,loadout:'smg',wanderers:false,botFire:false});
    const g=f.game,a=g.player;g.warmupRemaining=0;g.state.phase='active';g.state.time=10;
    Object.assign(a.inventory,{he:1,flash:1,smoke:1});
    Object.assign(a,{x:36.9236,y:0,z:14.27635,onGround:true,vy:0,spawnProtectedUntil:0});
    f.step({yaw:Math.PI,pitch:.02},1/60);f.focusHud.update();
    const gl=f.renderer.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const {CONTRACT}=await import(new URL('../shared/multiplayer/build.mjs',location.href));
    return {build:CONTRACT.buildHash,gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
      weapon:a.weapon,inventory:['he','flash','smoke'].map(id=>[id,a.inventory[id]]),hud:document.documentElement.dataset.hud};
  });
  if(process.env.CS3_MOBILE_EXPECT)assert.equal(result.game.build,process.env.CS3_MOBILE_EXPECT);
  const portrait=page.getByRole('button',{name:'Continue in portrait'});
  if(await portrait.isVisible())await portrait.tap();
  const image=async label=>{
   await page.screenshot({path:join(output,surface+'-'+label+'.jpg'),type:'jpeg',quality:86});await save();
  };
  const observe=async label=>{
   const layout=await page.evaluate(()=>{
    const box=el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>Math.round(v*10)/10);};
    const visible=el=>el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden';
    const map=document.querySelector('#hud .map-panel'),canvas=document.querySelector('#minimap'),drawer=document.querySelector('#mobile-utilities');
    return {controls:Object.fromEntries([...document.querySelectorAll('#mobile-controls button')].filter(visible).map(el=>
      [el.dataset.mobileAction||el.dataset.utility||el.id||'aim',{text:el.innerText,box:box(el)}])),
      drawer:[...drawer.querySelectorAll('button')].filter(visible).map(el=>el.innerText),
      map:{visible:!!visible(map),panel:box(map),canvas:box(canvas),size:[canvas.width,canvas.height],location:document.querySelector('#location').textContent},
      roundLabel:{text:document.querySelector('#round-label').textContent,client:document.querySelector('#round-label').clientWidth,content:document.querySelector('#round-label').scrollWidth},
      expanded:document.documentElement.classList.contains('hud-map-open')};
   });
   result.views[label]=layout;await image(label);return layout;
  };
  const clean=await observe('hud');
  console.log(surface,JSON.stringify(result.game));
  await page.locator('#mobile-more').tap();const drawer=await observe('more');
  await page.locator('[data-utility=karta]').tap();await page.evaluate(()=>__fps.render());
  const expanded=await observe('map');
  assert(expanded.expanded&&expanded.map.visible);
  if(!baseline){
   assert(clean.map.visible&&clean.map.location);assert(clean.roundLabel.content<=clean.roundLabel.client+1);
   assert.deepEqual(drawer.drawer,['BUY','MAP','STATS']);
   assert(clean.controls.grenade&&clean.controls.grenadeType);
   assert(expanded.map.canvas[2]>clean.map.canvas[2]+10);
   assert(Math.abs(clean.map.canvas[2]/clean.map.canvas[3] - clean.map.size[0]/clean.map.size[1])<.015);
   await page.locator('#mobile-more').tap();await page.locator('[data-utility=karta]').tap();await advance(page);
   if(sections.has('grenades'))await directThrows(page,ctx,result,image);
   if(sections.has('profile')&&surface==='short-landscape')await savedControls(page,ctx,result,image);
   if(sections.has('insets'))await safeInsets(page,ctx,result);
  }
  assert.deepEqual(result.errors,[]);
  }catch(error){result.failure=error.message;failures.push(error);console.error(surface,error);}
  finally{await ctx.close();await save();}
 }
}finally{
 await save();await browser.close();
}
if(failures.length)throw new AggregateError(failures,'Mobile controls verification');
console.log('Captured '+report.surfaces.map(s=>s.surface).join(' and '));
