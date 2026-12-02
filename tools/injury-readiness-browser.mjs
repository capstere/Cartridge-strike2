// One cold, ordinary menu-to-Solo route per release. The compositor timer
// records only CPU submission; the game's existing GPU fence still owns admission.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';
const origin=process.env.FPS_TEST_ORIGIN||'http://127.0.0.1:18871', baseline=process.env.CS3_INJURY_BASELINE==='1';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
  args:['--ozone-platform=headless','--use-gl=angle','--use-angle='+(process.env.FPS_NETWORK_ANGLE||'gl-egl'),'--enable-gpu','--disable-software-rasterizer']});
const page=await browser.newPage({viewport:{width:1120,height:630},screen:{width:1120,height:630}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(120000);
try{
  await page.addInitScript(()=>localStorage.setItem('cartridge-settings',JSON.stringify({graphics:'standard',
    reducedMotion:false,reducedFlash:false,blood:'standard',dynamicResolution:false,volume:0})));
  await page.addInitScript(()=>{
    window.addEventListener('click',e=>{if(e.target.closest?.('#start'))window.injuryDeploymentStart=performance.now();},{capture:true});
  });
  await page.goto(origin+'/fps/?screen=solo&seed=42',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#loading').hidden);
  await page.evaluate(async baseline=>{
    const report=window.injuryReadiness={build:(await import(new URL('../shared/multiplayer/build.mjs',location.href))).CONTRACT.buildHash,
      prepare:[],shaderPreparations:[],injuredDraws:0};
    const imports=JSON.parse(document.querySelector('script[type=importmap]').textContent).imports;
    const {Renderer}=await import(new URL(Object.values(imports).find(v=>v.includes('/src/fps/render.mjs')),location.href));
    const original=Renderer.prototype.prepareSpawnFrame;
    Renderer.prototype.prepareSpawnFrame=async function(...args){
      const start=performance.now();try{return await original.apply(this,args);}
      finally{report.prepare.push(performance.now()-start);window.injuryReadRenderer=this;}
    };
    if(!baseline){
      const {InjuryComposite}=await import(new URL('../src/fps/injury-composite.mjs',location.href));
      const prepare=InjuryComposite.prototype.prepare,draw=InjuryComposite.prototype.render;
      InjuryComposite.prototype.prepare=function(...args){
        const start=performance.now();
        try{return prepare.apply(this,args);}finally{report.shaderPreparations.push(performance.now()-start);}
      };
      InjuryComposite.prototype.render=function(...args){report.injuredDraws++;return draw.apply(this,args);};
    }
  },baseline);
  await page.locator('#lb-mode-seg [data-value=endless]').click();await page.locator('#solo-class').selectOption('assault');
  await page.locator('#start').click();
  await page.waitForFunction(()=>!document.querySelector('#hud').hidden&&document.querySelector('#cs-loading').hidden);
  if(!await page.evaluate(()=>document.pointerLockElement?.id==='game')){
    const button=page.locator('#countdown-look');
    if(await button.isVisible())await button.click();else await page.locator('#game').click({position:{x:300,y:200}});
  }
  await page.waitForFunction(()=>document.querySelector('#pause').hidden&&document.querySelector('#deployment-countdown').hidden&&document.pointerLockElement?.id==='game');
  const data=await page.evaluate(()=>{
    const r=injuryReadRenderer,g=r.presentationGame,s=injuryReadiness,gl=r.renderer.getContext();
    return {build:s.build,msToControl:performance.now()-window.injuryDeploymentStart,spawnPreparationMs:s.prepare,shaderCpuSubmitMs:s.shaderPreparations,
      injuredDrawsAtControl:s.injuredDraws,hpAtControl:g.player.hp,round:g.state.round,map:r.world.project.name,
      matchingPrograms:r.renderer.info.programs.filter(p=>p.name==='confirmed-injury').length,
      gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER)};
  });
  assert(Number.isFinite(data.msToControl)&&data.msToControl>0,'Deployment click timestamp is required');
  assert(data.spawnPreparationMs.length>0&&data.hpAtControl===100);
  if(!baseline){assert(data.matchingPrograms>0);assert(data.shaderCpuSubmitMs.length>0);assert.equal(data.injuredDrawsAtControl,0);}
  assert.deepEqual(errors,[]);
  await writeFile(process.env.CS3_INJURY_RECEIPT,JSON.stringify({...data,browser:browser.version(),viewport:{width:1120,height:630},baseline,errors},null,2)+'\n');
  console.log(JSON.stringify({msToControl:data.msToControl,shaderCpuSubmitMs:data.shaderCpuSubmitMs}));
}finally{await browser.close();}
