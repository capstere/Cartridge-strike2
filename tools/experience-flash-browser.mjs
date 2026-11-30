// Record real compositor frames from ordinary running Solo and a two-client
// private room. The fixture positions the real grenade in clear view so a
// full, reproducible exposure can be compared across both paths.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';
import '../server/register-shared.mjs';
import {CONTRACT} from '../shared/multiplayer/build.mjs';
const {createLocalServer}=await import('../server/local-server.mjs');

const server=await createLocalServer({port:0,testMatch:{continuous:true,countdownSeconds:.15}});
const evidence=process.env.CS3X_FLASH_EVIDENCE||'test-results/experience-flash';
await mkdir(evidence,{recursive:true});
const executablePath=process.env.CHROMIUM_PATH;
const angle=process.env.FPS_NETWORK_ANGLE||(process.platform==='darwin'?'metal':'swiftshader');
const launch={executablePath,channel:executablePath?undefined:'chromium',
  args:['--use-angle='+angle,'--disable-renderer-backgrounding','--disable-background-timer-throttling',
    ...(angle==='swiftshader'?['--enable-unsafe-swiftshader']:[])]};
const browsers=[],report={build:CONTRACT.buildHash,protocol:CONTRACT.protocolVersion,platform:process.platform,cases:[]};

const positionFlash = (game,thrower,victim) => {
  const eye={x:victim.x,y:victim.y+victim.height-.12,z:victim.z};
  const viewY=Math.sin(victim.pitch||0),cos=Math.cos(victim.pitch||0);
  const line={x:-Math.sin(victim.yaw)*cos,y:viewY,z:-Math.cos(victim.yaw)*cos};
  let point;
  for (const d of [2,1.5,1,.5]) {
    const end={x:eye.x+d*line.x,y:eye.y+d*line.y,z:eye.z+d*line.z};
    if (game.world.segmentClear(eye,end,{vision:true})) {point=end;break;}
  }
  if (!point) throw Error('The intended test throw is occluded.');
  if (!game.throwGrenade(thrower,'flash',{drop:true,inHand:true})) throw Error('Raider had no live flash grenade.');
  const grenade=game.state.grenades.at(-1);
  Object.assign(grenade,{...point,y:point.y-.08,deadline:game.state.time+.3});
};

async function client(touch,reduced,label,network=false){
  const browser=await chromium.launch(launch);browsers.push(browser);
  const page=await browser.newPage({viewport:touch?{width:844,height:390}:{width:960,height:540},
    deviceScaleFactor:.75,hasTouch:touch,isMobile:touch});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000);
  await page.addInitScript(value=>localStorage.setItem('cartridge-settings',JSON.stringify({
    graphics:'low',volume:.12,reducedFlash:value,mobileAutoFire:false,firefight:false,
  })),reduced);
  await page.goto(server.url+'/fps/?test&realtime'+(network?'&network=local':'&screen=solo'),{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__fps||!document.querySelector('#fatal').hidden);
  assert(await page.locator('#fatal').isHidden(),await page.locator('#fatal pre').textContent());
  return {browser,page,touch,reduced,label,errors};
}
async function waitForGame(page){
  await page.waitForFunction(()=>window.__fps?.game.player?.alive&&__fps.game.phase==='active');
  if(await page.locator('#cs-loading').count()) await page.locator('#cs-loading').waitFor({state:'hidden'});
}
async function startAudioCapture(page){
  await page.evaluate(async()=>{
    const system=__fps.audio;
    const {context,master}=system;
    if(context?.state!=='running')throw Error('The ordinary match audio graph must already be active');
    const mix=context.createMediaStreamDestination();
    master.connect(mix);
    const now=()=>performance.timeOrigin+performance.now();
    const overlay=document.querySelector('#flash-overlay');
    const receipt={visual:[],bursts:[],ring:[]};
    const observer=new MutationObserver(()=>receipt.visual.push({ms:now(),opacity:Number(overlay.style.opacity)}));
    observer.observe(overlay,{attributeFilter:['style']});
    const wrap=(method,events)=>{
      const original=system[method];
      system[method]=function(event){
        const at={ms:now(),contextTime:context.currentTime,sim:__fps.game.state.time};
        const result=original.call(this,event);
        events.push({...at,voiceActive:!!system.flashVoice});
        return result;
      };
      return()=>{system[method]=original;};
    };
    const restoreBang=wrap('flashBang',receipt.bursts);
    const restoreHearing=wrap('flashHearing',receipt.ring);
    const recorder=new MediaRecorder(mix.stream,{mimeType:'audio/webm;codecs=opus'});
    const chunks=[];
    recorder.ondataavailable=event=>chunks.push(event.data);
    const started=new Promise(resolve=>recorder.onstart=()=>{receipt.audioStartedMs=now();resolve();});
    const stopped=new Promise(resolve=>recorder.onstop=()=>{
      receipt.audioStoppedMs=now();
      const reader=new FileReader();
      reader.onload=()=>resolve(String(reader.result).split(',')[1]);
      reader.readAsDataURL(new Blob(chunks,{type:recorder.mimeType}));
    });
    window.endFlashRecording=async()=>{
      observer.disconnect();restoreHearing();restoreBang();recorder.stop();
      const audio=await stopped;
      master.disconnect(mix);
      return {receipt,audio};
    };
    recorder.start();
    await started;
  });
}
async function record(target,trigger,bystander){
  const {page,label,reduced,touch,errors}=target;
  const root=join(evidence,label);await mkdir(root,{recursive:true});
  const cdp=await page.context().newCDPSession(page);
  const frames=[],writes=[];
  cdp.on('Page.screencastFrame',({data,metadata,sessionId})=>{
    void cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
    if(frames.length>=360)return;
    const file='frame-'+String(frames.length).padStart(4,'0')+'.png';
    frames.push({file,at:metadata.timestamp});
    writes.push(writeFile(join(root,file),Buffer.from(data,'base64')));
  });
  const count=process.hrtime.bigint();
  const result={label,touch,reduced,frames,errors};
  report.cases.push(result);
  await page.screenshot({path:join(root,'before.png')});
  await cdp.send('Page.startScreencast',{format:'png',maxWidth:640,maxHeight:360,everyNthFrame:1});
  const captureAudio=process.env.CS3X_FLASH_CAPTURE_AUDIO==='1';
  if(captureAudio)await startAudioCapture(page);
  await page.waitForTimeout(captureAudio?400:250);
  await trigger();
  const peak=reduced?.45:1;
  await page.waitForFunction(expect=>Math.abs(Number(document.querySelector('#flash-overlay').style.opacity)-expect)<.0001,peak);
  result.peak=await page.locator('#flash-overlay').evaluate(el=>({
    opacity:getComputedStyle(el).opacity,background:getComputedStyle(el).backgroundColor,position:getComputedStyle(el).position,
    bounds:el.getBoundingClientRect().toJSON(),screen:[innerWidth,innerHeight]
  }));
  assert.equal(result.peak.background,'rgb(255, 255, 255)');
  assert.equal(Number(result.peak.opacity),peak);
  const {left,top,right,bottom}=result.peak.bounds;
  assert(left<=0&&top<=0&&right>=result.peak.screen[0]&&bottom>=result.peak.screen[1]);
  await page.screenshot({path:join(root,'peak.png')});
  if(bystander){
    result.bystander=await bystander.locator('#flash-overlay').evaluate(el=>Number(el.style.opacity));
    assert(result.bystander<.5,'the rear/far peer must retain vision');
  }
  await page.evaluate(()=>new Promise(resolve=>{
    const sequence=[];
    function sample(now){
      const el=document.querySelector('#flash-overlay');
      sequence.push({ms:now,sim:__fps.game.state.time,opacity:Number(el.style.opacity)});
      if(sequence.at(-1).opacity===0 && sequence.length>8)resolve(sequence);
      else requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  })).then(seq=>{result.recovery=seq;});
  assert(result.recovery.some(row=>row.opacity>0&&row.opacity<peak),'rendered recovery must include a partial frame');
  assert(result.recovery.every((row,i,all)=>i===0||row.opacity<=all[i-1].opacity+.0001),'recovery must not ramp back up');
  await page.screenshot({path:join(root,'recovered.png')});
  await cdp.send('Page.stopScreencast');await Promise.all(writes);
  if(captureAudio){
    const {audio,receipt}=await page.evaluate(()=>endFlashRecording());
    assert.equal(receipt.bursts.length,1,'The real rendered player hears the flash exactly once');
    assert.equal(receipt.ring.length,1,'The real rendered player enters the hearing path exactly once');
    assert(receipt.ring[0].voiceActive,'The live flash starts the ringing voice');
    const first=receipt.visual.find(frame=>frame.opacity>0);
    assert(first,'Rendered whiteout onset was observed');
    result.audio={...receipt,visual:receipt.visual.filter((frame,index,all)=>index===0||frame.opacity!==all[index-1].opacity),
      firstVisualMinusBurstMs:first.ms-receipt.bursts[0].ms};
    await writeFile(join(root,'mix.webm'),Buffer.from(audio,'base64'));
  }
  result.seconds=Number(process.hrtime.bigint()-count)/1e9;
  assert(frames.length>=12);
  assert.deepEqual(errors,[]);
}
try {
  if(!process.env.CS3X_FLASH_NETWORK_ONLY)for(const [touch,reduced,label] of [[false,false,'solo-desktop'],[true,true,'solo-touch-reduced']]){
    const t=await client(touch,reduced,label);
    await t.page.locator('#lb-mode-seg [data-value=endless]').click();
    await t.page.locator('#solo-class').selectOption('raider');
    await t.page.locator('#start').click();
    await waitForGame(t.page);
    await record(t,()=>t.page.evaluate(code=>{
      const place=Function('return ('+code+')')(),game=__fps.game;
      place(game,game.player,game.player);
    },positionFlash.toString()));
    await t.browser.close();
  }
  const desktop=await client(false,false,'online-desktop',true);
  const touch=await client(true,false,'online-touch',true);
  await desktop.page.locator('#network-team').selectOption('analysts');
  await touch.page.locator('#network-team').selectOption('counterAnalysts');
  for(const {page} of [desktop,touch])await page.locator('#network-code').fill('flash-fixture');
  await desktop.page.locator('#network-fill-bots').uncheck();
  await desktop.page.locator('[data-create=true]').click();
  await desktop.page.waitForFunction(()=>__fps.network?.room?.roomId);
  const room=[...server.rooms][0];
  assert(room,'isolated private authority is active');
  await touch.page.locator('#network-room').fill(room.roomId);
  await touch.page.locator('[data-create=false]').tap();
  await waitForGame(desktop.page);await waitForGame(touch.page);
  for(const [subject,peer] of [[touch,desktop],[desktop,touch]]){
    const victimSeat=[...room.seats.values()].find(seat=>seat.actor.team===(subject.touch?'counterAnalysts':'analysts'));
    const throwerSeat=[...room.seats.values()].find(seat=>seat!==victimSeat);
    const g=room.sim.game;
    await record(subject,()=>{
      // Set a test-fixture magazine on the isolated authority. Detonation,
      // cover, game time, replication and both compositor paths remain live.
      throwerSeat.actor.inventory.flash=1;
      positionFlash(g,throwerSeat.actor,victimSeat.actor);
    },peer.page);
  }
  report.status='PASS';
} finally {
  await writeFile(join(evidence,'flash.json'),JSON.stringify(report,null,2)+'\n');
  await Promise.allSettled(browsers.map(b=>b.close()));await server.close();
}
