// Capture a matched, explicitly clocked Floor 5 Solo HUD. Serve the selected checkout locally.
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';

const origin = process.env.FPS_TEST_ORIGIN || 'http://127.0.0.1:8765';
const entry = new URL(process.env.FPS_TEST_PATH || '/fps/', origin);
entry.search = 'test&screen=solo&level=floor5-prepared&seed=96';
const output = process.env.CS3_HUD_OUTPUT || 'test-results/mobile-clean';
const revision = process.env.CS3_HUD_REVISION;
assert.match(revision || '', /^[a-f0-9]{40}$/);
const expectedBuild = process.env.CS3_HUD_BUILD;
assert.match(expectedBuild || '', /^[a-f0-9]{64}$/);
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium', args:[
  '--ozone-platform=headless', '--use-gl=angle', '--use-angle=gl-egl', '--enable-gpu', '--disable-software-rasterizer'
]});
const report = {revision, browser:browser.version(), images:{}, errors:[]};
await mkdir(output, {recursive:true});

async function gamePage(width, height, touch) {
  const context = await browser.newContext({viewport:{width,height}, screen:{width,height},
    isMobile:touch, hasTouch:touch, deviceScaleFactor:touch ? 2 : 1});
  const page = await context.newPage();
  page.on('pageerror', e => report.errors.push(e.message));
  // Use the ordinary graphics, FOV, HUD and floating-stick defaults, holding render scale constant.
  await page.addInitScript(() => {
    localStorage.setItem('cartridge-settings', JSON.stringify({dynamicResolution:false, volume:0}));
  });
  await page.goto(entry.href, {waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => window.__fps || !document.querySelector('#fatal').hidden, null, {timeout:140000});
  assert(await page.locator('#fatal').isHidden());
  const identity = await page.evaluate(async () => {
    const f = __fps;
    f.stopFrameLoop();
    f.start('analysts', {mode:'endless', firefight:true, loadout:'smg', wanderers:false, botFire:false});
    const g = f.game, p = g.player;
    g.warmupRemaining = 0;
    g.state.phase = 'active';
    g.state.time = 224;
    Object.assign(g.state.score, {analysts:81, counterAnalysts:11});
    Object.assign(p.inventory, {he:1, flash:1, smoke:1});
    Object.assign(p.inventory.primary, {ammo:18, reserve:150});
    Object.assign(p, {hp:100, armor:42, spawnProtectedUntil:0, onGround:true, vy:0});
    const zone = g.state.combatFlow;
    Object.assign(zone, {index:zone.zones.findIndex(z => z.id === 'I12'), owner:g.team, rotateAt:241});
    Object.assign(zone.scores, {analysts:140, counterAnalysts:16});
    const {earnBonusKill} = await import(new URL('../src/fps/bonuses.mjs',location.href));
    earnBonusKill(p.bonus); earnBonusKill(p.bonus);
    Object.assign(p, {x:42, y:0, z:6.3, yaw:-Math.PI / 2, pitch:0});
    const source = g.actors.find(a => a.team === p.team && !a.isPlayer);
    const target = g.actors.find(a => a.team !== p.team);
    // Two controlled events run through the shipping killfeed. They leave the score fixture intact.
    for (const [killer, victim, weapon] of [[source,target,'cr4'],[target,source,'smg']]) {
      g.emit('kill', victim, {sourceId:killer.id, sourceName:killer.name, targetName:victim.name, weapon});
    }
    f.step({yaw:p.yaw,pitch:p.pitch},1/60);
    f.focusHud.inventoryUntil=0;
    f.render();
    await document.fonts.ready;
    // Pin the position inside the finite killfeed fade while the simulation clock is stopped.
    for (const row of document.querySelectorAll('#killfeed > div')) for (const animation of row.getAnimations()) {
      animation.pause(); animation.currentTime=1000;
    }
    const {CONTRACT} = await import(new URL('../shared/multiplayer/build.mjs',location.href));
    const gl=f.renderer.renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
    return {build:CONTRACT.buildHash,protocol:CONTRACT.protocolVersion,gpu:gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL || gl.RENDERER),
      mode:document.documentElement.dataset.hud,stick:f.settings.touchStick,customLayout:f.settings.touchLayout || {},
      graphics:f.settings.graphics,fov:f.settings.fieldOfView,team:g.team,actors:g.actors.length,seed:document.querySelector('#seed').value};
  });
  assert.equal(identity.build, expectedBuild);
  assert.equal(identity.protocol, 26);
  assert.equal(identity.mode, 'clean');
  return {page,context,cd:await context.newCDPSession(page),identity};
}

const nextFrame = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const screenshot = (page, name) => page.screenshot({path:join(output,name+'.png'),type:'png',timeout:45000});

async function appearance(page, name, image = true) {
  await nextFrame(page);
  if (image) await screenshot(page, name);
  report.images[name] = await page.evaluate(() => {
    const f=__fps, g=f.game, p=g.player;
    const box = el => {const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(n=>Number(n.toFixed(2)));};
    const rects = Object.fromEntries(Object.entries({match:'.top-hud',zone:'#control-card',map:'#minimap',location:'#location',
      hp:'.vitals',ammo:'.ammo',bonuses:'#bonus-controls',stick:'[data-mobile-stick]'}).map(([k,s])=>[k,box(document.querySelector(s))]));
    const buttons = Object.fromEntries([...document.querySelectorAll('#mobile-controls button')].filter(el=>el.getClientRects().length).map(el=>[
      el.dataset.mobileAction || (el.hasAttribute('data-tactical-aim')?'aim':el.id || el.textContent),box(el)]));
    const nodes = [...document.querySelectorAll('#control-name,#control-state,#control-clock,#control-score,#round-label,#timer,#score-a,#score-ca,#alive-a,#alive-ca')];
    const fields = Object.fromEntries(nodes.map(el=>[el.id,el.innerText]));
    const glyphs = nodes.filter(el=>el.getClientRects().length).map(el=>{
      const range=document.createRange();range.selectNodeContents(el);
      return {id:el.id,box:box(range),clip:box(el.closest('#control-card,.score,.round-clock'))};
    });
    const bonuses=[...document.querySelectorAll('#bonus-controls button')].map(button=>({text:button.innerText,state:button.dataset.state,
      enabled:!button.disabled,bounds:box(button),progress:button.style.getPropertyValue('--bonus-progress'),field:box(button.querySelector('.bonus-field') || button)}));
    const stick=document.querySelector('[data-mobile-stick]'),puck=document.querySelector('[data-mobile-nub]');
    const envCheck=document.createElement('div');
    envCheck.style.cssText='position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.append(envCheck);const safePadding=getComputedStyle(envCheck).padding;envCheck.remove();
    const killfeed=[...document.querySelectorAll('#killfeed > div')].filter(el=>el.getClientRects().length).map(el=>({box:box(el),text:el.innerText}));
    const note=document.querySelector('#grenade-preview-note');
    const trajectory=note.hidden ? null : {box:box(note),title:note.querySelector('strong').innerText};
    const gl=f.renderer.renderer.getContext();
    return {trajectory,killfeed,safePadding,stickPaint:{classes:stick.className,rim:getComputedStyle(stick).borderTopColor,puck:getComputedStyle(puck).backgroundColor},viewport:[innerWidth,innerHeight],buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],dpr:devicePixelRatio,
      mode:document.documentElement.dataset.hud,position:[p.x,p.y,p.z,p.yaw,p.pitch],time:g.state.time,
      location:document.querySelector('#location').innerText,armor:p.armor,hp:p.hp,weapon:p.weapon,magazine:g.item()?.ammo,
      aim:document.querySelector('[data-tactical-aim]')?.getAttribute('aria-pressed'),held:p.cartridge?.type??null,
      rects,buttons,bonuses,fields,glyphs,zone:{owner:g.state.combatFlow.owner,occupants:g.state.combatFlow.occupants.length,contested:g.state.combatFlow.contested}};
  });
}

async function mattePair(page) {
  // The actual scene images above use no override. Black and white canvas mattes isolate the
  // compositor's effective alpha, including text, rounded edges and the rendered minimap.
  const canvas=page.locator('#game');
  for(const [name,filter] of [['black','brightness(0)'],['white','brightness(0) invert(1)']]) {
    await canvas.evaluate((el,value)=>el.style.filter=value,filter);
    await nextFrame(page); await screenshot(page,'matte-'+name);
  }
  await canvas.evaluate(el=>el.style.removeProperty('filter'));
  const rest=await page.addStyleTag({content:'body > :not(#game), body > :not(#game) * {visibility:hidden!important}'});
  await nextFrame(page); await screenshot(page,'bare-world'); await rest.evaluate(el=>el.remove());
}

async function sampleText(page, name) {
  const selectors={zone:'#control-state',zoneClock:'#control-clock',zoneScore:'#control-score',alive:'#alive-a',
    mapLocation:'#location',hp:'#health',reserve:'#ammo span',aim:'[data-tactical-aim]',jump:'[data-mobile-action=jump]',
    grenadeStock:'.grenade-stock',bonus:'#bonus-controls strong',bonusStatus:'#bonus-controls button:first-child span:not(.bonus-field)'};
  report.images[name].textSamples=await page.evaluate(selectors=>Object.fromEntries(Object.entries(selectors).map(([id,selector])=>{
    const el=document.querySelector(selector),range=document.createRange();range.selectNodeContents(el);
    const {x,y,width,height}=range.getBoundingClientRect();return [id,[x,y,width,height]];
  })),selectors);
  // Retain every text shadow and the complete background. Suppress only the glyph fill, so the
  // difference from the normally rendered picture measures glyphs against their local surround.
  const style=await page.addStyleTag({content:Object.values(selectors).join(',')+' {-webkit-text-fill-color:transparent!important}'});
  await nextFrame(page); await screenshot(page,'text-surround-'+name); await style.evaluate(el=>el.remove());
}

async function advance(page, ticks=1) {
  await page.evaluate(ticks=>{for(let i=0;i<ticks;i++)__fps.step(null,1/60);},ticks);
}

try {
  const {page,context,cd,identity}=await gamePage(844,390,true);
  Object.assign(report, {identity, insets:{left:47,right:47,top:0,bottom:21}});
  await cd.send('Emulation.setSafeAreaInsetsOverride',{insets:report.insets});
  await nextFrame(page);
  const touch=(type,touchPoints)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints});
  await touch('touchStart',[{x:190,y:280,id:1}]);
  await touch('touchMove',[{x:190,y:192,id:1}]);
  assert(await page.locator('[data-mobile-stick].rushing').count());
  await page.locator('[data-mobile-stick]').evaluate(el=>el.getAnimations({subtree:true}).forEach(animation=>animation.finish()));
  await appearance(page,'bright');
  assert.deepEqual(report.images.bright.bonuses.map(b=>b.state),['locked','locked','locked']);
  assert.equal(report.images.bright.fields['score-a'],'81');
  assert.match(report.images.bright.fields['control-score'],/140.*16/);
  await sampleText(page,'bright');
  await mattePair(page);
  await touch('touchEnd',[]);
  await page.evaluate(()=>{__fps.settings.hudMode='full';__fps.focusHud.update();__fps.render();});
  await page.locator('[data-mobile-stick]').evaluate(el=>el.getAnimations({subtree:true}).forEach(animation=>animation.finish()));
  await appearance(page,'full');
  await page.evaluate(()=>{__fps.settings.hudMode='clean';__fps.focusHud.update();__fps.render();});
  await page.evaluate(()=>{
    const f=__fps,g=f.game,p=g.player;
    p.hp=26; p.armor=8;
    Object.assign(p,{x:-20.541,z:-30.03999,y:0,yaw:Math.PI,pitch:-.27,onGround:true});
    f.settings.mobileAutoFire=false;f.mobile.setAutoFire(false);
    const zone=g.state.combatFlow.zones[g.state.combatFlow.index];
    for(const a of [g.actors.find(a=>!a.isPlayer&&a.team===p.team),g.actors.find(a=>a.team!==p.team)]) {
      Object.assign(a,{x:zone.x,z:zone.z,y:0,vy:0,onGround:true,spawnProtectedUntil:0});
    }
    f.step({yaw:p.yaw,pitch:p.pitch},1/60);
  });
  await page.evaluate(async()=>{
    const {earnBonusKill}=await import(new URL('../src/fps/bonuses.mjs',location.href));
    earnBonusKill(__fps.game.player.bonus);__fps.render();
  });
  await page.locator('[data-tactical-aim]').tap();
  await advance(page,12);
  await appearance(page,'dark-aim');
  await sampleText(page,'dark-aim');
  const dark=report.images['dark-aim']; assert.equal(dark.aim,'true');assert(dark.buttons.fire);assert(dark.zone.contested);assert.equal(dark.bonuses[0].state,'ready');
  await page.locator('[data-tactical-aim]').tap();await advance(page,10);
  await page.locator('#bonus-controls button').first().tap();await advance(page,2);
  const grenade=await page.locator('[data-mobile-action=grenade]').boundingBox();
  await touch('touchStart',[{id:7,x:grenade.x+grenade.width/2,y:grenade.y+grenade.height/2}]);
  await advance(page,26);
  await appearance(page,'grenade');
  assert.equal(report.images.grenade.bonuses[0].state,'active');assert(report.images.grenade.held);
  const note=report.images.grenade.trajectory;
  assert.match(note.title,/Trajectory/i);
  if (process.env.CS3_HUD_BASELINE !== '1') {
    assert(note.box[1]+note.box[3]<=report.images.grenade.rects.bonuses[1]-3.9,'Trajectory caption clears all bonus targets');
  }
  await touch('touchCancel',[]);await advance(page);

  await page.setViewportSize({width:667,height:320});
  await cd.send('Emulation.setSafeAreaInsetsOverride',{insets:{left:26,right:24,top:14,bottom:15}});
  await nextFrame(page);
  if(await page.locator('#resume').isVisible())await page.locator('#resume').tap();
  await advance(page);
  await appearance(page,'short',false);
  // Fixed-pixel HUD typography needs an explicit glyph enlargement stress test in this browser.
  // Apply it to visible text only so physical hit boxes, world resolution and browser zoom stay fixed.
  const enlarged=await page.evaluate(()=>{
    const roots=document.querySelectorAll('#hud,#bonus-controls,#mobile-controls');
    const labels=[...roots].flatMap(root=>[...root.querySelectorAll('*')]).filter(el=>el.getClientRects().length&&[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()));
    const sizes=labels.map(el=>[el,parseFloat(getComputedStyle(el).fontSize)]);
    for(const [el,size] of sizes)el.style.setProperty('font-size',size*1.25+'px','important');
    return labels.length;
  });
  report.enlargedLabels=enlarged;
  await appearance(page,'large-text');
  if (process.env.CS3_HUD_BASELINE !== '1') {
    for (const name of ['short','large-text']) {
      const sample=report.images[name];assert.equal(sample.killfeed.length,2);
      for (const {box:[x,y,w,h]} of sample.killfeed) for (const [region,[left,top,width,height]] of Object.entries({
        zone:sample.rects.zone, TYPE:sample.buttons.grenadeType, FIRE:sample.buttons.fire
      })) {
        const gap=Math.max(left-x-w,x-left-width,top-y-h,y-top-height);
        assert(gap>=3.9,`${name} killfeed / ${region} clearance ${gap}px`);
      }
    }
  }
  await context.close();
  const desktop=await gamePage(1280,720,false);
  await appearance(desktop.page,'desktop');
  assert.deepEqual(report.images.desktop.buttons,{});
  await desktop.context.close();
  assert.deepEqual(report.errors,[]);
}finally {
  await writeFile(join(output,'measurements.json'),JSON.stringify(report,null,2)+'\n');
  await browser.close();
}
