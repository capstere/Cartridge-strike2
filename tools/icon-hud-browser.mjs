// Capture identical game states and exercise real pointer ownership on the rendered touch HUD.
// Run against a static game checkout. Use --baseline to record the old availability behavior.
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';

const baseline = process.argv.includes('--baseline');
const origin = process.env.FPS_TEST_ORIGIN || 'http://127.0.0.1:8765';
const out = process.env.CS3_HUD_OUTPUT || 'test-results/icon-hud';
const revision = process.env.CS3_HUD_REVISION;
assert.match(revision || '', /^[a-f0-9]{40}$/);
const report = {revision, baseline, photos:{}, errors:[]};
await mkdir(out, {recursive:true});
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args:['--ozone-platform=headless','--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--disable-software-rasterizer']});

try {
  const size = {width:844,height:390};
  const page = await browser.newPage({viewport:size,screen:size,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  page.setDefaultTimeout(75000);
  page.on('pageerror', e => report.errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem('cartridge-settings',
    JSON.stringify({graphics:'low',dynamicResolution:false,volume:0})));
  await page.goto(origin+'/fps/?test&screen=solo&level=floor5-prepared&seed=99',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__fps || !document.querySelector('#fatal').hidden);
  assert(await page.locator('#fatal').isHidden());
  const cd = await page.context().newCDPSession(page);
  await cd.send('Emulation.setSafeAreaInsetsOverride',{insets:{left:44,right:44,bottom:21,top:0}});
  const action = id => page.locator('[data-mobile-action="'+id+'"]').first();
  const center = async el => {const r=await el.boundingBox(); assert(r);return {x:r.x+r.width/2,y:r.y+r.height/2};};
  const touch = (type,points) => cd.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  const advance = n => page.evaluate(count=>{
    const f=__fps;for(let i=0;i<count;i++) f.step(null,1/60);
  },n);
  report.game = await page.evaluate(async () => {
    const f=__fps; f.stopFrameLoop();
    f.start('analysts',{mode:'endless',firefight:true,loadout:'smg',wanderers:false,botFire:false});
    const g=f.game,p=g.player; g.warmupRemaining=0;g.state.phase='active';g.state.time=224;
    for(const a of g.actors){a.bot=null;a.controllerType='human';}
    Object.assign(p,{x:42,z:6.3,y:0,yaw:-Math.PI/2,pitch:0,hp:100,armor:42,vy:0,onGround:true,spawnProtectedUntil:0});
    Object.assign(p.inventory.primary,{ammo:18,reserve:150});Object.assign(p.inventory,{he:1,flash:1,smoke:1});
    Object.assign(g.state.score,{analysts:81,counterAnalysts:11});
    const zone=g.state.combatFlow;Object.assign(zone,{index:zone.zones.findIndex(z=>z.id==='I12'),owner:g.team,rotateAt:241});
    const {earnBonusKill}=await import('../src/fps/bonuses.mjs');
    earnBonusKill(p.bonus);earnBonusKill(p.bonus);
    f.step({yaw:p.yaw,pitch:p.pitch},1/60);f.focusHud.inventoryUntil=0;f.render();await document.fonts.ready;
    const {CONTRACT}=await import('../shared/multiplayer/build.mjs');
    const gl=f.renderer.renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
    return {build:CONTRACT.buildHash,protocol:CONTRACT.protocolVersion,defaultAuto:f.settings.mobileAutoFire,
      gpu:gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER),fov:f.renderer.camera.fov,seed:99};
  });
  assert.equal(report.game.build,process.env.CS3_HUD_BUILD);
  assert.equal(report.game.defaultAuto,baseline);
  const onScreen = async (label) => {
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const stats=await page.evaluate(()=>{
      const f=__fps,p=f.game.player;
      function box(el){const b=el.getBoundingClientRect();return [b.x,b.y,b.width,b.height].map(n=>Number(n.toFixed(2)));}
      const h=document.querySelector('#hud');
      const elements=[...document.querySelectorAll('#mobile-controls [data-mobile-action],#mobile-controls [data-tactical-aim],#bonus-controls button')];
      const buttons={};
      for(const el of elements){
        const id=el.dataset.mobileAction||el.dataset.bonusName||'aim', r=box(el);if(r[2]&&r[3])buttons[id]={box:r,
          disabled:el.disabled||el.getAttribute('aria-disabled')==='true',label:el.getAttribute('aria-label')||el.textContent.trim(),
          state:el.dataset.state||el.dataset.bonusState||null,hit:el.contains(document.elementFromPoint(r[0]+r[2]/2,r[1]+r[3]/2))};
      }
      const fields={};for(const sel of ['#health','#armor','#ammo','#weapon-name','#crosshair','.vitals','#bonus-controls','#aim-reticle']){
        const el=document.querySelector(sel);if(el)fields[sel]=box(el);
      }
      return {viewport:[innerWidth,innerHeight],buffer:[f.renderer.renderer.domElement.width,f.renderer.renderer.domElement.height],
        position:[p.x,p.y,p.z,p.yaw,p.pitch],weapon:p.weapon,buttons,fields,mode:document.documentElement.dataset.hud,
        armor:p.armor,hp:p.hp,time:f.game.state.time,root:h.id,filter:getComputedStyle(document.querySelector('#game')).filter};
    });
    report.photos[label]=stats;
    await page.screenshot({path:join(out,label+'.png')});
    // A matched composited frame with just glyph ink removed supports image-space contrast measurement.
    const rule='html.touch-fps #mobile-controls button::before,html.touch-fps #bonus-controls button::before{visibility:hidden!important}'+
      'html.touch-fps #mobile-controls button,html.touch-fps #mobile-controls button *,html.touch-fps #bonus-controls button *,html.touch-fps #health,html.touch-fps #armor,html.touch-fps #ammo,html.touch-fps #weapon-name{color:transparent!important;text-shadow:none!important}';
    const style=await page.addStyleTag({content:rule});await page.screenshot({path:join(out,label+'-surround.png')});await style.evaluate(e=>e.remove());
  };
  await onScreen('bright');
  // Manual on both releases provides comparable icon/status and pointer screenshots.
  await page.evaluate(()=>{const f=__fps;f.settings.mobileAutoFire=false;f.mobile.setAutoFire(false);f.tactical.syncTrigger();f.render();});
  const fire=action('fire'), initial=await center(fire);
  const stick={x:170,y:275,id:1}, gun={...initial,id:2};
  await touch('touchStart',[stick,gun]);
  await touch('touchMove',[{...stick,y:205},{...gun,x:initial.x-15,y:initial.y-7}]);
  await advance(6);
  await onScreen('pressed');
  await touch('touchMove',[{...stick,y:205},{id:2,x:Math.floor(size.width*.54),y:Math.floor(size.height*.54)}]);
  report.fireDrag=await page.evaluate(()=>{
    const f=__fps,input=f.input(1/60),p=f.game.player;
    return {fire:f.mobile.state.fire,move:Math.hypot(input.forward,input.strafe),yaw:input.yaw,
      ammo:p.inventory.primary.ammo,selected:p.weapon};
  });
  await advance(12);await touch('touchEnd',[]);await advance(12);
  report.release=await page.evaluate(()=>({fire:__fps.mobile.state.fire,owners:__fps.mobile.buttonPointers.size,move:__fps.mobile.state.forward}));
  assert(report.fireDrag.fire&&report.fireDrag.move>.1&&!report.release.fire&&!report.release.owners);
  await page.evaluate(async ()=>{
    const f=__fps,g=f.game,p=g.player;
    Object.assign(p,{x:-20.541,z:-30.03999,y:0,yaw:Math.PI,pitch:-.27,hp:26,armor:8,onGround:true});
    const {earnBonusKill}=await import('../src/fps/bonuses.mjs');earnBonusKill(p.bonus);
    f.step({yaw:p.yaw,pitch:p.pitch},1/60);f.render();
  });
  await onScreen('dark-ready');
  await page.evaluate(()=>{
    const f=__fps,g=f.game,p=g.player;g.requestBonus(1,p);
    g.select('knife',p);p.inventory.he=p.inventory.flash=p.inventory.smoke=0;
    for(let i=0;i<36;i++)f.step({yaw:p.yaw,pitch:p.pitch},1/60);
  });
  await onScreen('knife-active');
  await page.evaluate(()=>{__fps.settings.hudMode='full';__fps.focusHud.update();__fps.render();});
  await onScreen('full');
  assert.deepEqual(report.errors,[]);report.status='PASS';
} finally {
  await writeFile(join(out,'measurement.json'),JSON.stringify(report,null,2)+'\n');
  await browser.close();
}
