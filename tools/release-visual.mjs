// Observe the release's normal Solo menu and deployment with one emulated touch client.
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';
import {CONTRACT} from '../shared/multiplayer/build.mjs';

const origin = process.env.FPS_TEST_ORIGIN;
const output = process.env.CS3_VISUAL_EVIDENCE;
assert(origin && output, 'Set FPS_TEST_ORIGIN to the isolated build and CS3_VISUAL_EVIDENCE to an output directory.');
const base = new URL(origin);
assert(['127.0.0.1','localhost','[::1]'].includes(base.hostname), 'Use an isolated loopback server.');
await mkdir(output,{recursive:true});
const native=process.env.CHROMIUM_PATH,headed=process.env.FPS_NETWORK_HEADED==='1';
const angle=process.env.FPS_NETWORK_ANGLE || (process.platform==='darwin'?'metal':headed?'gl-egl':'swiftshader');
const args=['--use-angle='+angle,'--disable-dev-shm-usage'];
if(process.platform==='linux'&&headed)args.push('--ozone-platform=wayland');
if(angle==='swiftshader')args.push('--enable-unsafe-swiftshader');
const browser=await chromium.launch({executablePath:native,channel:native?undefined:'chromium',headless:!headed,args});
const viewport = {width:932,height:430};
const context = await browser.newContext({viewport, locale:'sv-SE', hasTouch:true, isMobile:true, deviceScaleFactor:1});
const page = await context.newPage();
const report = {
  commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
  started:new Date().toISOString(), build:CONTRACT.buildHash, protocol:CONTRACT.protocolVersion,
  browser:browser.version(), viewport, platform:process.platform, angle, headed, device:'Chromium emulated touch',
  locale:'sv-SE', scenes:[], errors:[]
};
page.setDefaultTimeout(65000);
page.on('pageerror', error => report.errors.push(error.message));
async function photograph(name, locator) {
  const camera=locator.page();
  await locator.waitFor();
  const bytes = await camera.screenshot({type:'jpeg',quality:83,path:join(output,name+'.jpg')});
  report.scenes.push({name,path:name+'.jpg',sha256:createHash('sha256').update(bytes).digest('hex'),
    ms:Math.round(await camera.evaluate(()=>performance.now())),locale:await camera.evaluate(()=>navigator.language),text:(await locator.innerText()).trim().slice(0,1200)});
}
const open = async name => {
  if(name==='outfits'&&!(await page.locator('[data-go=outfits]:visible').count()))
    await page.locator('[data-panel=main] [data-go=classes]').tap();
  await page.locator('[data-go="'+name+'"]:visible').first().tap();
};
const back = async (destination='main') => {
  await page.locator('#route-back').tap();
  await page.locator('#menu[data-screen="'+destination+'"]').waitFor();
};
try {
  const fresh=await browser.newContext({viewport,locale:'fr-FR',hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const french=await fresh.newPage();french.on('pageerror',error=>report.errors.push(error.message));
  await french.goto(base.href,{waitUntil:'domcontentloaded'});
  await french.locator('#lobby-stage.is-ready').waitFor({state:'attached',timeout:120000});
  assert.equal(await french.locator('html').getAttribute('lang'),'en');
  const home=french.locator('[data-panel=main]');
  for(const name of ['Play','Loadout','Options'])await home.getByRole('button',{name,exact:true}).waitFor();
  await photograph('fresh-home',home);
  const originalDocument=await french.evaluateHandle(()=>document);
  let popup=false;french.on('popup',()=>{popup=true;});
  await french.getByRole('button',{name:'Credits',exact:true}).tap();
  const credits=french.locator('#menu[data-screen=credits] [data-panel=credits]');
  await credits.getByRole('heading',{name:'Credits and licenses'}).waitFor();
  await credits.locator('[data-credits-body]').filter({hasText:'Riposte'}).waitFor();
  assert.equal(await french.evaluate(original=>original===document,originalDocument),true);
  await french.locator('#route-back').tap();
  await french.locator('#menu[data-screen=main]').waitFor();
  assert.equal(await french.evaluate(original=>original===document,originalDocument),true);
  assert(!popup);assert.equal(fresh.pages().length,1);
  await originalDocument.dispose();
  await home.getByRole('button',{name:'Play',exact:true}).tap();
  const play=french.locator('[data-panel=play]');
  for(const name of [/Solo/,/With friends/])await play.getByRole('button',{name}).waitFor();
  assert.equal(await play.getByRole('button',{name:/Public matches/}).count(),0);
  await photograph('fresh-play',play);
  await fresh.close();
  await page.goto(base.href,{waitUntil:'domcontentloaded'});
  await page.waitForURL('**/fps/');
  const build = await page.evaluate(async()=> (await import('../shared/multiplayer/build.mjs')).CONTRACT.buildHash);
  assert.equal(build,report.build);
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  await open('classes');
  const slot=id=>page.locator('[data-class-id="'+id+'"]');
  await slot('scout').tap();
  await page.getByRole('button',{name:'Equip preset',exact:true}).tap();
  await page.locator('[data-class-status]').filter({hasText:'Class equipped'}).waitFor();
  await back();await open('outfits');
  const outfit=page.locator('[data-outfit=shotgun]');
  await outfit.tap();
  assert.equal(await outfit.getAttribute('aria-pressed'),'true');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('[data-outfit=shotgun][aria-pressed=true]').waitFor();
  await page.getByRole('button',{name:'Rotate operator right'}).tap();
  await page.locator('#lobby-stage.is-ready').waitFor({state:'attached',timeout:120000});
  await photograph('saved-outfit',page.locator('[data-panel=outfits]'));
  await back();await open('classes');
  await slot('scout').filter({hasText:'Equipped preset'}).waitFor();
  await page.getByRole('button',{name:'Rotate weapon right'}).tap();
  await page.waitForFunction(()=>{
    const canvases=[...document.querySelectorAll('[data-inspect-slot] canvas')];
    return canvases.length===2 && canvases.every(canvas=>{
      const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
      return pixels.some((value,index)=>index%4===3&&value>64);
    });
  },null,{timeout:120000});
  await photograph('saved-class',page.locator('[data-panel=classes]'));
  assert(await slot('custom-5').isHidden());
  await page.locator('#locked-class-slots summary').tap();
  await slot('custom-5').tap();
  assert.match(await page.locator('[data-class-note]').innerText(),/level 20/i);
  await photograph('locked-class',page.locator('[data-panel=classes]'));
  await back();
  await open('news');
  assert.match(await page.locator('[data-news-build]').innerText(),new RegExp(report.build.slice(0,12)));
  await photograph('news',page.locator('[data-panel=news]'));
  await back();
  await open('options');
  const settings = page.locator('#menu-settings');
  const sections = [
    ['sound','audio','volume'], ['display','video','graphics'],
    ['touch','controls','touchMode'], ['look','controls','zoomSensitivity'],
    ['help','controls',null], ['accessibility','accessibility','reducedFlash']
  ];
  for (const [id,category,key] of sections) {
    const active = settings.locator(`[data-options-page=${category}]`);
    if (!await active.isVisible()) {
      const all = settings.locator('[data-options-all]');
      if (await all.isVisible()) await all.tap();
      await settings.locator(`[data-options-category=${category}]`).tap();
    }
    const focus = active.locator(key?`[data-setting=${key}]`:'[data-touch-help]');
    await focus.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await photograph(id,active);
    if (category === 'video') {
      // Exercise the player-visible fallback in browsers that deny clipboard access.
      await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {configurable:true, value:undefined}));
      await active.getByRole('button', {name:'Copy diagnostics'}).tap();
      const text = active.getByRole('textbox', {name:'Graphics diagnostics'});
      await text.waitFor();
      assert((await text.inputValue()).includes(report.build));
      assert(await text.evaluate(el => el.selectionStart === 0 && el.selectionEnd === el.value.length));
      await page.evaluate(() => { delete navigator.clipboard; });
    }
  }
  await back(); await open('play'); await open('solo');
  await page.locator('[data-value="endless"]').tap();
  // Hold one cold map response for an unambiguous photograph. The game still runs its normal loader.
  let deliverMap;
  const gate = new Promise(resolve=>{ deliverMap=resolve; });
  await page.route('**/levels/meltem.json*',async route=>{ await gate; await route.continue(); },{times:1});
  await page.locator('.map-tile').tap(); await page.locator('#choose-meltem').tap();
  await page.waitForURL(url=>url.searchParams.get('level')==='meltem');
  const choice = page.locator('#solo-class');
  await choice.selectOption('shotgun');
  await photograph('solo',page.locator('#setup-title'));
  const load = page.locator('#cs-loading');
  await page.locator('#start').tap();
  await photograph('loading',load);
  assert.equal(await page.locator('#csl-deploy').count(),0);
  assert.equal(await page.locator('#csl-tip').innerText(),'Open the tactical map during play to see your position and plan a route.');
  report.scenes.at(-1).art = await load.evaluate(el=>getComputedStyle(el).backgroundImage);
  assert.match(report.scenes.at(-1).art,/meltem\.webp/);
  await page.locator('#csl-cancel').tap();
  assert(await page.locator('#hud').isHidden());
  assert.equal(await choice.inputValue(),'shotgun');
  deliverMap();
  report.loadControl = 'The driver cancelled before releasing the held Meltem map, then started once from the retained setup.';
  await choice.selectOption('equipped');
  report.confirmedClass = await choice.locator('option:checked').innerText();
  await page.locator('#start').tap();
  await load.waitFor({state:'hidden'});
  await page.locator('#hud').waitFor();
  await page.waitForFunction(()=>/scout rifle/i.test(document.getElementById('weapon-name').textContent));
  report.deployedWeapon = await page.locator('#weapon-name').innerText();
  await photograph('hud',page.locator('#hud'));
  assert.deepEqual(report.errors,[]);
} finally {
  report.finished = new Date().toISOString();
  await writeFile(join(output,'journey.json'),JSON.stringify(report,null,2)+'\n');
  await browser.close();
}
