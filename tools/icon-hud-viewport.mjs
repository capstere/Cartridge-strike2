// The same live match follows browser-chrome-sized layout changes and a portrait interruption.
// Set CS3_HUD_ENGINE=webkit to run the real WebKit engine. Native iPhone chrome is a separate check.
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium,webkit} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';
const webkitMode=process.env.CS3_HUD_ENGINE==='webkit';
const type=webkitMode?webkit:chromium;
const options=webkitMode?{}:{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
  args:['--ozone-platform=headless','--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--disable-software-rasterizer']};
const browser=await type.launch(options);
const out=process.env.CS3_HUD_OUTPUT||'test-results/icon-viewport',origin=process.env.FPS_TEST_ORIGIN||'http://127.0.0.1:8765';
const report={engine:type.name(),version:browser.version(),physicalPhone:false,frames:[],errors:[],violations:[]};
await mkdir(out,{recursive:true});
try{
  const ctx=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await ctx.addInitScript(()=>{
    localStorage.setItem('cartridge-settings',JSON.stringify({graphics:'low',dynamicResolution:false,touchMode:'on',volume:0}));
    HTMLElement.prototype.requestFullscreen=undefined;
  });
  const page=await ctx.newPage();page.setDefaultTimeout(90000);
  page.on('pageerror',err=>report.errors.push(err.message));
  await page.goto(origin+'/fps/?test&screen=solo&level=floor5-prepared&seed=99',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__fps||!document.querySelector('#fatal').hidden);
  assert(await page.locator('#fatal').isHidden());
  report.build=await page.evaluate(async()=>{
    const f=__fps;f.stopFrameLoop();f.start('analysts',{mode:'endless',firefight:true,loadout:'smg',wanderers:false,botFire:false});
    const g=f.game;g.warmupRemaining=0;g.state.phase='active';g.state.time=10;g.item().ammo--;
    Object.assign(g.player.inventory,{he:1,smoke:1});
    f.step({yaw:g.player.yaw,pitch:g.player.pitch},1/60);
    return (await import('../shared/multiplayer/build.mjs')).CONTRACT.buildHash;
  });
  assert.equal(report.build,process.env.CS3_HUD_BUILD);
  const cdp=webkitMode?null:await ctx.newCDPSession(page);
  for(const [width,height,side,top,bottom] of [[844,390,44,0,21],[844,320,44,0,21],[667,320,24,14,15],[568,320,26,10,15],[390,844,0,0,0],[844,390,44,0,21]]){
    if(width<height && cdp){
      const button=await page.locator('[data-mobile-action=fire]').boundingBox();assert(button);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:button.x+button.width/2,y:button.y+button.height/2,id:1}]});
      assert(await page.evaluate(()=>__fps.mobile.state.fire&&__fps.mobile.buttonPointers.size===1));
      report.ownedFingerBeforeRotation=true;
    }
    await page.setViewportSize({width,height});
    if(cdp)await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{left:side,right:side,top,bottom}});
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    if(width<height){
      await page.waitForFunction(()=>__fps.modal==='pause');
      const stuck=await page.evaluate(()=>__fps.mobile.state.fire||__fps.mobile.state.interact||__fps.mobile.buttonPointers.size>0);
      assert(!stuck,'Portrait transition clears held input');report.frames.push({width,height,portrait:true,paused:true,stuck});
      if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      continue;
    }
    if(report.frames.at(-1)?.portrait){
      await page.locator('#resume:visible').tap();await page.waitForFunction(()=>__fps.modal===null);
      report.resumedAfterRotation=true;
    }
    const row=await page.evaluate(()=>{
      const sample=document.createElement('div');sample.style.cssText='position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';document.body.append(sample);
      const s=getComputedStyle(sample);const insets=[s.paddingLeft,s.paddingTop,s.paddingRight,s.paddingBottom].map(parseFloat);sample.remove();
      const targets={};
      const selectors=['#mobile-controls button','#bonus-controls button'];
      for(const el of document.querySelectorAll(selectors.join(','))){
        const r=el.getBoundingClientRect();
        if(!r.width||!r.height)continue;
        const id=el.dataset.mobileAction||el.dataset.tacticalAim||el.dataset.bonusName||el.id||'aim';
        targets[id]={x:r.x,y:r.y,w:r.width,h:r.height,disabled:el.disabled||el.getAttribute('aria-disabled')==='true',
          hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
      }
      return {viewport:[innerWidth,innerHeight],visual:[visualViewport.width,visualViewport.height,visualViewport.offsetTop],
        insets,targets,stuck:__fps.mobile.state.fire||__fps.mobile.state.interact||__fps.mobile.buttonPointers.size>0};
    });
    row.width=width;row.height=height;report.frames.push(row);
    assert.deepEqual(row.viewport,[width,height]);
    if(cdp)assert.deepEqual(row.insets,[side,top,side,bottom]);
    assert(!row.stuck);
    const [left,t,right,b]=row.insets;
    const slop=.6;
    const check=(passes,message)=>{if(!passes)report.violations.push(message);};
    for(const [id,r] of Object.entries(row.targets)){
      check(r.w>=44-slop&&r.h>=44-slop,id+' target under 44 CSS px at '+width+'x'+height);
      check(r.x>=left-slop&&r.y>=t-slop&&r.x+r.w<=width-right+slop&&r.y+r.h<=height-b+slop,id+' outside safe viewport at '+width+'x'+height);
      if(!r.disabled) check(r.hit,id+' missed its own center at '+width+'x'+height);
    }
    for(const id of ['fire','weapon','jump','crouch','grenade'])check(row.targets[id],id+' expected in ordinary active play');
    const active=Object.entries(row.targets).filter(([,r])=>!r.disabled);
    for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){
      const [a,x]=active[i],[c,y]=active[j];
      const gap=Math.max(x.x-y.x-y.w,y.x-x.x-x.w,x.y-y.y-y.h,y.y-x.y-x.h);
      check(gap>=-slop,a+' overlaps '+c+' at '+width+'x'+height+' by '+(-gap).toFixed(1)+' CSS px');
    }
  }
  assert.deepEqual(report.errors,[]);assert.deepEqual(report.violations,[]);report.status='PASS';
} finally {
  await writeFile(join(out,type.name()+'-viewport.json'),JSON.stringify(report,null,2)+'\n');
  await browser.close();
}
