import assert from 'node:assert/strict';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
const origin=process.env.FPS_TEST_ORIGIN||'http://127.0.0.1:18871';
const out=process.env.CS3_VIEWPORT_EVIDENCE||'/tmp/cs3-combat-calibration';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
  args:['--ozone-platform=headless','--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--disable-software-rasterizer']});
const context=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:2});
const page=await context.newPage();
const report={revision:execFileSync('git',['-C',process.env.CS3_SOURCE_ROOT||'.','rev-parse','HEAD'],{encoding:'utf8'}).trim(),
  date:new Date().toISOString(),browser:browser.version(),viewport:[],clarity:[],errors:[]};
page.on('pageerror',e=>report.errors.push(e.message));
function verifyQualitySurface(sample,scale){
  assert.deepEqual(sample.inner,[844,390]);assert.deepEqual(sample.visual,[844,390,1]);
  assert.deepEqual(sample.rect,[844,390]);assert.equal(sample.dpr,2);
  assert.equal(sample.scale,scale);assert(Math.abs(sample.ratio-.78*scale)<1e-8);
  assert.deepEqual(sample.buffer,[Math.floor(844*.78*scale),Math.floor(390*.78*scale)]);
  assert(sample.cameras.every(aspect=>Math.abs(aspect-844/390)<1e-8));
}
try{
  await page.addInitScript(()=>localStorage.setItem('cartridge-settings',JSON.stringify({graphics:'low',dynamicResolution:true,firefight:false,wanderers:false})));
  await page.goto(origin+(process.env.FPS_TEST_PATH||'/fps/')+'?test&screen=solo&level=floor5-prepared&seed=42');
  await page.waitForFunction(()=>window.__fps?.renderer,null,{timeout:150000});
  report.build=await page.evaluate(async()=>(await import(new URL('../shared/multiplayer/build.mjs',location.href))).CONTRACT.buildHash);
  await page.evaluate(async()=>{
    __fps.stopFrameLoop();__fps.start('analysts',{mode:'endless',loadout:'smg'});__fps.render();
    const r=__fps.renderer,c=document.getElementById('game'),gl=r.renderer.getContext();
    const T=await import(new URL('../vendor/three/three.module.js',location.href));
    const s=new T.Scene();s.background=new T.Color(0x102034);
    const disc=new T.Mesh(new T.CircleGeometry(.65,128),new T.MeshBasicMaterial({color:0xff00ff,toneMapped:false}));
    s.add(disc);disc.position.set(0,0,-1.7);
    const projection=r.camera.clone();projection.position.set(0,0,0);projection.rotation.set(0,0,0);
    window.calibrate=()=>{disc.scale.setScalar(r.camera.aspect<1?.65:1);projection.projectionMatrix.copy(r.camera.projectionMatrix);r.nativeRender(s,projection);};
    window.viewSample=()=>{
      const rect=c.getBoundingClientRect();
      return {inner:[innerWidth,innerHeight],visual:[visualViewport.width,visualViewport.height,visualViewport.scale],
        rect:[rect.width,rect.height],buffer:[c.width,c.height],cameras:[r.camera.aspect,r.viewCamera.aspect],
        fullscreen:!!document.fullscreenElement,quality:__fps.settings.graphics,scale:r.resScale,
        ratio:r.renderer.getPixelRatio(),dpr:devicePixelRatio,renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)};
    };
    window.surfaceEvents=[];for(const event of ['pageshow','resize','orientationchange','visibilitychange','fullscreenchange'])
      (event==='fullscreenchange'||event==='visibilitychange'?document:window).addEventListener(event,()=>surfaceEvents.push([event,document.visibilityState]));
    for(const event of ['freeze','resume'])document.addEventListener(event,()=>surfaceEvents.push([event,document.visibilityState]));
    visualViewport.addEventListener('resize',()=>surfaceEvents.push(['visualViewport.resize',document.visibilityState]));
  });
  const clean=await page.addStyleTag({content:'body > :not(#game){visibility:hidden!important}'});
  async function capture(label){
    await page.evaluate(()=>new Promise(resolve=>{
      let frames=0;
      const paint=()=>{
        calibrate();if(++frames===3)resolve();
        window.calibrationCapture=requestAnimationFrame(paint);
      };
      window.calibrationCapture=requestAnimationFrame(paint);
    }));
    const row=await page.evaluate(()=>viewSample());row.label=label;
    const filename=join(out,label+'.png');
    try{await page.screenshot({path:filename,scale:'css'});}
    finally{await page.evaluate(()=>cancelAnimationFrame(window.calibrationCapture));}
    Object.assign(row,JSON.parse(execFileSync('python3',['-c',`
from PIL import Image,ImageChops
from math import hypot,sqrt
import sys,json
red,green,blue=Image.open(sys.argv[1]).convert('RGB').split()
mask=ImageChops.multiply(ImageChops.multiply(red.point(lambda x:255 if x>195 else 0),blue.point(lambda x:255 if x>195 else 0)),green.point(lambda x:255 if x<80 else 0))
box=mask.getbbox()
assert box, "calibration disc missing"
left,top,right,bottom=box
cx,cy=(left+right)/2,(top+bottom)/2
radius=(right-left+bottom-top)/4
observations=[]
for y in range(top,bottom):
    if abs(y+.5-cy)>.72*radius:
        continue
    l,_,r,_=mask.crop((0,y,mask.width,y+1)).getbbox()
    observations.extend(hypot(x-cx,y+.5-cy) for x in (l,r))
mean=sum(observations)/len(observations)
print(json.dumps({'disc':[right-left,bottom-top],
    'edgeRmsPx':round(sqrt(sum((v-mean)**2 for v in observations)/len(observations)),3)}))
`,filename],{encoding:'utf8'})));
    if(label.startsWith('density-')){const scale=Number(label.slice(8))/100;verifyQualitySurface(row,scale);verifyQualitySurface(await page.evaluate(()=>viewSample()),scale);}
    report.viewport.push(row);
  }
  const cdp=await page.context().newCDPSession(page);
  async function orient(width,height,type,angle){
    await page.setViewportSize({width,height});
    await cdp.send('Emulation.setDeviceMetricsOverride',{width,height,mobile:true,deviceScaleFactor:2,
      screenWidth:width,screenHeight:height,screenOrientation:{type,angle}});
  }
  await orient(844,390,'landscapePrimary',90);await capture('landscape');
  // Simulate a display-surface reflow independent of layout-viewport rotation.
  // This is a controlled mismatch challenge, separately labelled from real mobile chrome.
  await page.evaluate(()=>document.getElementById('game').style.height='84%');await capture('surface-reflow');
  await page.evaluate(()=>document.getElementById('game').style.height='');
  await orient(390,844,'portraitPrimary',0);await capture('portrait');
  await orient(844,390,'landscapePrimary',90);await capture('landscape-return');
  await page.evaluate(()=>document.documentElement.requestFullscreen().catch(()=>{}));await capture('fullscreen');
  await page.evaluate(()=>document.fullscreenElement&&document.exitFullscreen());
  const other=await page.context().newPage();await other.bringToFront();
  report.backgroundTabHidden=await page.evaluate(()=>document.hidden);
  await page.bringToFront();await other.close();
  await cdp.send('Page.setWebLifecycleState',{state:'frozen'});await cdp.send('Page.setWebLifecycleState',{state:'active'});
  await capture('resume');
  report.events=await page.evaluate(()=>surfaceEvents);
  for(const scale of [.55,.7,1,.7,.55]){
    const sample=await page.evaluate(async scale=>{
      const r=__fps.renderer,g=__fps.game;coldFrame();
      function coldFrame(){
        r.resScale=r.adaptiveResolution.scale=scale;r.adaptiveResolution.lastCheck=Infinity;
        r.renderer.setPixelRatio(.78*scale);r.resize();r.render(g,g.player,1/60);
      }
      const initialSurface=viewSample(),frames=[];let previous=0;
      for(let i=0;i<50;i++){
        const stamp=await new Promise(requestAnimationFrame);r.render(g,g.player,1/60);
        if(i>8)frames.push(stamp-previous);previous=stamp;
      }
      return {...viewSample(),initialSurface,frames,drawCalls:r.stats.drawCalls,triangles:r.stats.triangles};
    },scale);
    verifyQualitySurface(sample.initialSurface,scale);verifyQualitySurface(sample,scale);
    report.clarity.push(sample);
    if(!report.clarity.slice(0,-1).some(previous=>previous.scale===scale)){
      const filename=join(out,'floor5-low-'+Math.round(scale*100)+'.jpg');
      // Chromium may discard a one-off WebGL canvas frame after compositing.
      // Keep presenting the fixed world pose through the actual screenshot.
      await page.evaluate(()=>{
        const draw=()=>{__fps.renderer.render(__fps.game,__fps.game.player,1/60);window.qualityCapture=requestAnimationFrame(draw);};
        draw();
      });
      try{
        verifyQualitySurface(await page.evaluate(()=>viewSample()),scale);
        await page.screenshot({path:filename,type:'jpeg',quality:90,scale:'css'});
        verifyQualitySurface(await page.evaluate(()=>viewSample()),scale);
        execFileSync('python3',['-c',
          'from PIL import Image,ImageStat; import sys; assert ImageStat.Stat(Image.open(sys.argv[1])).stddev[0]>12, "world image missing"',filename]);
      }finally{await page.evaluate(()=>cancelAnimationFrame(window.qualityCapture));}
      await capture('density-'+Math.round(scale*100));
    }
  }
  await clean.evaluate(node=>node.remove());
  if(process.env.CS3_CONTEXT_RECOVERY==='1'){
    const context=await page.evaluate(async()=>{
      const r=__fps.renderer,c=document.getElementById('game'),gl=r.renderer.getContext(),ext=gl.getExtension('WEBGL_lose_context');
      if(!ext)throw Error('Context recovery extension unavailable');
      await r.prepareSpawnFrame(__fps.game,new AbortController().signal);
      const old=r.contextRevision,preparedBefore=r.readyForSpawn(__fps.game);
      if(!preparedBefore)throw Error('Missing prepared generation before simulated context loss');
      const restore=new Promise(resolve=>c.addEventListener('webglcontextrestored',resolve,{once:true}));
      await new Promise(resolve=>{c.addEventListener('webglcontextlost',resolve,{once:true});ext.loseContext();});
      const invalidated=!r.spawnFramePrepared && !r.preparedSpawnKey;
      await new Promise(resolve=>setTimeout(resolve,200));ext.restoreContext();await restore;
      return {old,preparedBefore,invalidated};
    });
    await page.waitForFunction(()=>__fps.renderer.spawnFramePrepared&&!__fps.renderer.renderer.getContext().isContextLost(),null,{timeout:115000});
    report.recovery={...context,...await page.evaluate(()=>({generation:__fps.renderer.contextRevision,prepared:!!__fps.renderer.preparedSpawnKey}))};
  }
  await cdp.detach();
}finally{
  await writeFile(join(out,'viewport.json'),JSON.stringify(report)+'\n');await browser.close();
}
