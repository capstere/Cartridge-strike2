import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
const origin=process.env.FPS_TEST_ORIGIN||'http://127.0.0.1:18871';
const out=process.env.CS3_JOURNEY_EVIDENCE||'/tmp/cs3-combat-journey';
const frames=await mkdtemp(join(tmpdir(),'cs3-screen-'));
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
  args:['--ozone-platform=headless','--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--disable-software-rasterizer']});
const page=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
let cdp;const samples=[],pending=[],steps=[];
try {
  const mark=async step=>steps.push([step,await page.evaluate(()=>performance.now())]);
  await page.addInitScript(()=>localStorage.setItem('cartridge-settings',JSON.stringify({graphics:'low',autoReload:false,firefight:false,wanderers:false})));
  await page.goto(origin+(process.env.FPS_TEST_PATH||'/fps/')+'?screen=solo&mode=endless&seed=42',{waitUntil:'domcontentloaded'});
  await page.locator('#lb-mode-seg [data-value=endless]').click();
  await page.locator('#solo-class').selectOption('assault');
  cdp=await page.context().newCDPSession(page);await cdp.send('Page.enable');
  cdp.on('Page.screencastFrame',({data,metadata,sessionId})=>{
    if(!metadata.timestamp)return;
    const filename=String(samples.length).padStart(6,'0')+'.jpg';
    samples.push({filename,stamp:metadata.timestamp});pending.push(writeFile(join(frames,filename),Buffer.from(data,'base64')));
    cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
  });
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:74,maxWidth:960,maxHeight:540,everyNthFrame:2});
  await mark('Start');await page.locator('#start').click();
  await page.locator('#cs-loading').waitFor();
  await page.screenshot({path:join(out,'loading.jpg'),type:'jpeg',quality:85});
  await page.locator('#cs-loading').waitFor({state:'hidden',timeout:150000});
  if(!await page.evaluate(()=>document.pointerLockElement?.id==='game')){
    const button=page.locator('#countdown-look');if(await button.isVisible())await button.click();else await page.locator('#game').click();
  }
  await page.waitForFunction(()=>document.querySelector('#pause').hidden&&document.querySelector('#deployment-countdown').hidden);
  await mark('Playable');await page.keyboard.down('w');await page.waitForTimeout(600);await page.keyboard.up('w');
  await page.mouse.down({button:'right'});await page.waitForTimeout(500);await mark('ADS');
  await page.screenshot({path:join(out,'aim.jpg'),type:'jpeg',quality:85});
  await page.mouse.down();await page.waitForTimeout(60);await page.mouse.up();await mark('Fire');
  await page.mouse.up({button:'right'});await page.keyboard.press('r');await mark('Reload');
  await page.waitForTimeout(3200);await page.keyboard.press('2');await mark('Switch');await page.waitForTimeout(650);
  await cdp.send('Page.stopScreencast');await Promise.all(pending);await cdp.detach();cdp=null;
  const manifest=samples.map((f,i)=>"file '"+f.filename+"'\nduration "+Math.max(.016,(samples[i+1]?.stamp||f.stamp+.1)-f.stamp).toFixed(3)).join('\n');
  await writeFile(join(frames,'frames.txt'),manifest+"\nfile '"+samples.at(-1).filename+"'\n");
  execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','concat','-safe','1','-i','frames.txt','-vf','fps=20,format=yuv420p','-an','-c:v','libx264','-preset','veryfast','-crf','25','-threads','2','-movflags','+faststart',join(out,'journey.mp4')],{cwd:frames});
  await writeFile(join(out,'journey.json'),JSON.stringify({steps,frames:samples.length,recording:true,
    wallSeconds:samples.at(-1).stamp-samples[0].stamp,build:await page.evaluate(async()=>(await import(new URL('../shared/multiplayer/build.mjs',location.href))).CONTRACT.buildHash)},null,2)+'\n');
}finally{await cdp?.detach().catch(()=>{});await browser.close();await rm(frames,{recursive:true,force:true});}
