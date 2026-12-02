import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';

const origin=process.env.FPS_TEST_ORIGIN||'http://127.0.0.1:18871';
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
  args:['--ozone-platform=headless','--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--disable-software-rasterizer']
});
const page=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:.75});
const report={revision:execFileSync('git',['-C',process.env.CS3_SOURCE_ROOT||'.','rev-parse','HEAD'],{encoding:'utf8'}).trim(),
  date:new Date().toISOString(),url:origin+(process.env.FPS_TEST_PATH||'/fps/')+'?screen=solo&seed=42',browser:browser.version(),
  settings:{level:'floor5-prepared',mode:'endless',seed:42,choice:'assault',graphics:'low',viewport:[960,540],dpr:.75},
  pageErrors:[],httpErrors:[],runs:[]};
page.on('pageerror',err=>report.pageErrors.push(err.message));
page.on('response',response=>{if(response.status()>=400)report.httpErrors.push([response.status(),response.url()]);});
try {
  await page.addInitScript(()=>{
    localStorage.setItem('cartridge-settings',JSON.stringify({graphics:'low',volume:.38,firefight:false,wanderers:false,autoReload:false}));
    window.beginReadinessSample=()=>{
      const frames=[],stages=[],marks={};let raf,stage,previous;
      const start=performance.now();
      function tick(now){
        const q=id=>document.getElementById(id);
        const overlay=q('cs-loading'),hud=q('hud'),countdown=q('deployment-countdown');
        const status=q('csl-status')?.textContent;
        const loading=overlay&&!overlay.hidden,visible=hud&&!hud.hidden;
        if(loading && status!==stage){stage=status;stages.push([Math.round(now-start),status]);}
        if(loading && marks.paintMs===undefined && Number(getComputedStyle(overlay).opacity)>0){
          if(marks.firstOverlayFrameMs===undefined)marks.firstOverlayFrameMs=now-start;
          else marks.paintMs=now-start;
        }
        if(visible && marks.hudMs===undefined)marks.hudMs=now-start;
        if(visible && !loading && countdown.hidden && marks.controlMs===undefined)marks.controlMs=now-start;
        const game=window.auditRead?.renderer?.presentationGame;
        if(previous!==undefined)frames.push([+(now-start).toFixed(1),+(now-previous).toFixed(1),game?+game.state.time.toFixed(3):null]);
        previous=now;raf=requestAnimationFrame(tick);
      }
      raf=requestAnimationFrame(tick);
      window.endReadinessSample=()=>{cancelAnimationFrame(raf);return {marks,stages,frames};};
    };
    addEventListener('click',e=>{if(e.target.closest('#start'))beginReadinessSample();},{capture:true});
  });
  await page.goto(report.url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#loading').hidden,null,{timeout:150000});
  report.navigationToMenuReadyMs=await page.evaluate(()=>performance.now());
  report.build=await page.evaluate(async()=>(await import(new URL('../shared/multiplayer/build.mjs',location.href))).CONTRACT.buildHash);
  // A read-only CDP lookup exposes regular play without the test mode's skipped countdown.
  const cdp=await page.context().newCDPSession(page);
  const {result:proto}=await cdp.send('Runtime.evaluate',{awaitPromise:true,expression:`(async()=>{
    const imports=JSON.parse(document.querySelector('script[type=importmap]').textContent).imports;
    return (await import(new URL(Object.values(imports).find(v=>v.includes('/src/fps/render.mjs')),location.href))).Renderer.prototype;
  })()`});
  const {objects}=await cdp.send('Runtime.queryObjects',{prototypeObjectId:proto.objectId});
  const {result}=await cdp.send('Runtime.callFunctionOn',{objectId:objects.objectId,returnByValue:true,functionDeclaration:`function(){
    const renderer=Array.from(this).find(item=>item.renderer?.domElement===document.getElementById('game'));
    if(!renderer)return false;
    window.auditRead={renderer};return true;
  }`});
  assert(result.value);await cdp.detach();
  report.renderer=await page.evaluate(()=>{const gl=auditRead.renderer.renderer.getContext();return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);});
  assert.match(report.renderer,/V3D/);
  for(let i=0;i<2;i++){
    await page.locator('#lb-mode-seg [data-value=endless]').click();
    await page.locator('#solo-class').selectOption('assault');
    await page.locator('#start').click();
    await page.waitForFunction(()=>!document.querySelector('#hud').hidden&&document.querySelector('#cs-loading').hidden,null,{timeout:150000});
    if(!await page.evaluate(()=>document.pointerLockElement?.id==='game')){
      const button=page.locator('#countdown-look');
      if(await button.isVisible())await button.click();else await page.locator('#game').click({position:{x:300,y:200}});
    }
    await page.waitForFunction(()=>document.querySelector('#pause').hidden&&document.querySelector('#deployment-countdown').hidden&&document.pointerLockElement?.id==='game',null,{timeout:90000});
    const ammo=()=>page.evaluate(()=>{const g=auditRead.renderer.presentationGame;return g.item(g.player)?.ammo;});
    const ammunition=[await ammo()];
    await page.waitForTimeout(300);
    await page.keyboard.down('w');await page.waitForTimeout(300);await page.keyboard.up('w');await page.waitForTimeout(200);
    await page.keyboard.down('w');await page.keyboard.down('Shift');await page.waitForTimeout(550);
    await page.keyboard.press('Control');await page.keyboard.up('Shift');await page.keyboard.up('w');await page.waitForTimeout(1000);
    await page.mouse.down({button:'right'});await page.waitForTimeout(500);
    await page.mouse.down();await page.waitForTimeout(50);await page.mouse.up();await page.mouse.up({button:'right'});
    await page.waitForTimeout(250);ammunition.push(await ammo());
    await page.keyboard.press('r');await page.waitForTimeout(3500);ammunition.push(await ammo());
    await page.keyboard.press('2');await page.waitForTimeout(300);await page.keyboard.press('1');await page.waitForTimeout(400);
    const sample=await page.evaluate(()=>endReadinessSample());
    const post=sample.frames.filter(([at,dt])=>at-dt>=sample.marks.controlMs-1).map(([,dt])=>dt).sort((a,b)=>a-b);
    const summary={maxMs:post.at(-1),p95Ms:post[Math.ceil(post.length*.95)-1],over250:post.filter(t=>t>250).length};
    report.runs.push({temperature:i?'warm':'fresh process',ammunition,...sample,postControl:summary});
    console.log(JSON.stringify({i,ammunition,marks:sample.marks,summary}));
    if(!i){
      await page.keyboard.press('Escape');
      await page.locator('#restart').click();
      await page.locator('#menu').waitFor();
      if(!await page.locator('#solo-class').isVisible()){await page.locator('[data-go=solo]:visible').click();}
    }
  }
} finally {
  await writeFile(process.env.CS3_READINESS_EVIDENCE||'/tmp/cs3-combat-baseline.json',JSON.stringify(report)+'\n');
  await browser.close();
}
