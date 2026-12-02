// A repeatable scene using the Solo authority and the normal HUD, audio and render paths.
// The fixture supplies damage and positions. It does not create presentation events or edit the DOM.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';

const origin=process.env.FPS_TEST_ORIGIN||'http://127.0.0.1:18871';
const base=process.env.FPS_TEST_PATH||'/fps/';
const output=process.env.CS3_FEEDBACK_EVIDENCE||'test-results/combat-feedback';
const baseline=process.env.CS3_FEEDBACK_BASELINE==='1';
const angle=process.env.FPS_NETWORK_ANGLE||'gl-egl';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
  args:['--ozone-platform=headless','--use-gl=angle','--use-angle='+angle,'--enable-gpu',
    ...(angle==='swiftshader'?['--enable-unsafe-swiftshader']:['--disable-software-rasterizer'])]});
await mkdir(output,{recursive:true});
const report={browser:browser.version(),angle,baseline,surfaces:[]};
try {
  for(const [surface,width,height,touch] of [['desktop',1120,630,false],['landscape',844,390,true]]){
    const page=await browser.newPage({viewport:{width,height},screen:{width,height},deviceScaleFactor:1,hasTouch:touch,isMobile:touch});
    const result={surface,width,height,touch,errors:[],frames:[]};report.surfaces.push(result);
    page.on('pageerror',e=>result.errors.push(e.message));
    await page.addInitScript(t=>localStorage.setItem('cartridge-settings',JSON.stringify({graphics:'low',dynamicResolution:false,
      hudMode:'clean',fieldOfView:78,autoReload:false,mobileAutoFire:false,volume:0,reducedMotion:t,reducedFlash:t})),touch);
    await page.goto(origin+base+'?test&screen=solo&seed=42',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__fps||!document.querySelector('#fatal').hidden,null,{timeout:120000});
    assert(await page.locator('#fatal').isHidden(),await page.locator('#fatal pre').textContent());
    const info=await page.evaluate(async()=>{
      const f=__fps;f.stopFrameLoop();f.start('analysts',{mode:'endless',firefight:true,loadout:'smg'});
      const g=f.game,p=g.player; g.warmupRemaining=0;g.state.phase='active';g.state.time=10;
      for(const actor of g.actors){actor.spawnProtectedUntil=0;actor.armor=0;}
      p.armor=45;g.item(p).ammo=3;
      f.step({},0);f.focusHud.update();
      const module=await import(new URL('../shared/multiplayer/build.mjs',location.href));
      const gl=f.renderer.renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
      return {build:module.CONTRACT.buildHash,gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
        canvas:[gl.drawingBufferWidth,gl.drawingBufferHeight],mode:g.state.mode,weapon:p.weapon};
    });Object.assign(result,info);
    for (const action of ['body','head','combined','assist','turn','recover','death']) {
      const state=await page.evaluate(action=>{
        const f=__fps,g=f.game,p=g.player,time=g.state.time+=.08;
        const prey=g.actors.filter(a=>a.team!==p.team),ally=g.actors.find(a=>a.team===p.team&&a!==p);
        const hit=(target,n,source,head=false,dir={x:0,y:0,z:1})=>g.damage(target,n,source,'smg',{head,direction:dir});
        if(action==='body')hit(prey[0],8,p);
        if(action==='head')hit(prey[0],8,p,true);
        if(action==='combined'){
          // Earn the first real streak on three independent, unprotected enemies.
          for(const who of prey.slice(0,3))hit(who,160,p,true);
          hit(p,95,prey[3],false,{x:1,y:0,z:0});hit(p,95,prey[4]);
        }
        if(action==='assist'){hit(prey[3],35,p);hit(prey[3],200,ally);}
        if(action==='turn')p.yaw+=Math.PI/2;
        if(action==='recover'){
          g.state.time=p.hurtTime+4.6;
          for(let i=0;i<6;i++)g.stepActors(new Map(g.actors.map(a=>[a.id,{}])));
        }
        if(action==='death')hit(p,500,prey[4]);
        f.step({},0);f.focusHud.update();
        const q=id=>document.getElementById(id),marker=q('hitmarker'),feed=q('killfeed');
        return {action,time,hp:p.hp,armor:p.armor,points:p.combat.points,assists:p.combat.assists,
          marker:marker.dataset.kind||'',markerColor:getComputedStyle(marker).color,strokes:marker.querySelectorAll('i').length,
          visibleArcs:[...q('damage-direction').children].filter(e=>!e.hidden).map(e=>e.style.transform),
          label:q('combat-hit-label').textContent,feed:[...feed.children].map(e=>e.textContent),
          rewards:[...(q('combat-rewards')?.children||[])].map(e=>e.textContent),
          lowAmmo:q('reload-text').textContent,ready:[...q('bonus-controls').children].filter(e=>e.dataset.state==='ready').map(e=>e.textContent),
          objective:!q('control-card').hidden,recap:q('death-cause').textContent,next:q('respawn-status').textContent};
      },action);
      result.frames.push(state);
      if(!baseline && touch && action==='combined'){
        const clear=await page.evaluate(()=>{
          const prompt=document.querySelector('#reload-text').getBoundingClientRect();
          return [...document.querySelector('#combat-rewards').children].every(row=>{
            const reward=row.getBoundingClientRect();
            return prompt.right<=reward.left || prompt.left>=reward.right || prompt.top>=reward.bottom || prompt.bottom<=reward.top;
          });
        });
        assert(clear,'touch reload instruction stays clear of all three reward rows');
      }
      if(['head','combined','death'].includes(action))await page.screenshot({path:join(output,`${surface}-${action}.jpg`),type:'jpeg',quality:86});
    }
    const replaySkip=page.locator('#replay-skip');
    if(await replaySkip.isVisible())await replaySkip.click();
    result.spectating=await page.evaluate(()=>{
      const f=__fps;f.step({},0);
      return {visible:!document.querySelector('#spectate').hidden,killer:document.querySelector('#death-cause').textContent,
        next:document.querySelector('#respawn-status').textContent,life:f.game.player.lifeId};
    });
    if(!baseline && touch){
      const restart=page.locator('[data-mobile-action=restart]');
      assert(await restart.isHidden(),'automatic respawn leaves the countdown clear');
      await restart.dispatchEvent('pointerdown',{pointerId:8,pointerType:'touch'});
      assert(await page.evaluate(()=>!__fps.game.player.alive),'a stale touch cannot restart the current match');
    }
    await page.screenshot({path:join(output,surface+'-spectate.jpg'),type:'jpeg',quality:86});
    result.respawn=await page.evaluate(()=>{
      const f=__fps,g=f.game,p=g.player;
      g.state.time=p.respawnAt;
      g.pause(false);
      f.step({},1/60);
      return {alive:p.alive,life:p.lifeId,hp:p.hp,spectatorHidden:document.querySelector('#spectate').hidden,
        markerHidden:document.querySelector('#hitmarker').hidden,rewards:document.querySelector('#combat-rewards')?.childElementCount||0};
    });
    assert.deepEqual(result.errors,[]);
    if(!baseline){
      const [body,head,combined,assist,turn,recover,death]=result.frames;
      assert.equal(body.marker,'body');assert.equal(head.marker,'head');assert.equal(head.strokes,4);
      assert.notEqual(body.markerColor,head.markerColor);assert.notEqual(head.markerColor,combined.markerColor);
      assert.equal(combined.marker,'kill');assert.equal(combined.visibleArcs.length,2);
      assert(combined.hp>0 && combined.hp<=30);assert.equal(combined.points,300);assert.equal(combined.feed.length,3);assert.equal(combined.ready.length,1);
      assert(combined.objective && combined.feed.every(row=>row.includes('Head')));
      assert(combined.rewards.every(row=>row.includes('100Session points')));
      assert.equal(assist.assists,1);assert.equal(assist.points,335);assert(assist.rewards.at(-1).includes('35Session points'));
      assert.notDeepEqual(assist.visibleArcs,turn.visibleArcs);assert.equal(recover.visibleArcs.length,0);
      assert(recover.hp>turn.hp);assert.equal(death.hp,0);assert(death.recap && death.next);
      assert(result.spectating.visible && result.spectating.killer && result.spectating.next.includes('RESPAWN'));
      assert(result.respawn.alive && result.respawn.spectatorHidden && result.respawn.life>result.spectating.life);
      assert.equal(result.respawn.hp,100);assert.equal(result.respawn.rewards,0);
      assert.equal(body.lowAmmo,touch?'Tap Reload':'R · Reload');
    }
    await page.close();
  }
} finally {await writeFile(join(output,'feedback.json'),JSON.stringify(report,null,2)+'\n');await browser.close();}
