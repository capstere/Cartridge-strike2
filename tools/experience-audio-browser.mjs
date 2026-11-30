// Loopback Chromium proof of the production menu listener/CSS and real Web Audio.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';

const origin=process.env.FPS_TEST_ORIGIN || 'http://127.0.0.1:8796';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
const url=new URL('/__experience-audio',origin).href;
const fixture=`<!DOCTYPE html>
<link rel="stylesheet" href="/fps/menu-interactions.css">
<script type="importmap">{"imports":{"three":"/vendor/three/three.module.js","three/addons/":"/vendor/three/addons/"}}</script>
<script type="module" src="/src/fps/menu-interactions.mjs"></script>
<main id="menu">
  <button id="valid" onclick="panel.hidden=!panel.hidden"><span>Open options</span></button>
  <button disabled>Disabled</button>
  <button id="inert" aria-disabled="true">Inactive</button>
  <select id="native" aria-label="Class"><option>Scout</option><option>Rifle</option></select>
  <div id="panel" data-menu-transition="panel" hidden>Options</div>
</main>`;

async function createPage(options) {
  const page=await browser.newPage(options);
  await page.route(url,route=>route.fulfill({contentType:'text/html',body:fixture}));
  await page.addInitScript(()=>{
    const Original=Audio;
    window.clickSources=[];
    window.audioRequests=[];
    window.audioPlaying=[];
    window.Audio=function (...args) {
      const element=new Original(...args);
      window.clickSources.push(element);
      const play=element.play.bind(element);
      element.play=()=>{
        window.audioRequests.push({rate:element.playbackRate,volume:element.volume,
          activation:navigator.userActivation.isActive,ready:element.readyState});
        return play();
      };
      element.addEventListener('playing',()=>window.audioPlaying.push(element.currentTime));
      return element;
    };
  });
  return page;
}

try {
  const page=await createPage();
  await page.goto(url);
  await page.locator('#valid').hover();
  assert.equal(await page.evaluate(()=>audioRequests.length),0);
  await page.locator('#valid span').click();
  await page.waitForFunction(()=>audioPlaying.length===1);
  const animation=await page.locator('#panel').evaluate(p=>getComputedStyle(p).animationName);
  assert.equal(animation,'cs-panel-enter');
  assert(await page.locator('#panel').isVisible());
  await page.waitForFunction(()=>clickSources[0].ended);
  await page.locator('#valid').press('Enter');
  await page.waitForFunction(()=>audioPlaying.length===2);
  await page.waitForFunction(()=>clickSources[0].ended);
  await page.locator('#inert').click({force:true});
  assert.equal(await page.evaluate(()=>audioRequests.length),2);
  await page.locator('#native').press('ArrowDown');
  await page.waitForFunction(()=>audioPlaying.length===3);
  await page.waitForFunction(()=>clickSources[0].ended);
  await page.evaluate(()=>{
    localStorage.setItem('cartridge-settings',JSON.stringify({volume:0,reducedMotion:true}));
    dispatchEvent(new CustomEvent('cs-sound-settings',{detail:{volume:0}}));
  });
  await page.locator('#valid').click();
  assert.equal(await page.locator('#panel').evaluate(p=>getComputedStyle(p).animationName),'none');
  assert.equal(await page.evaluate(()=>audioRequests.length),3);
  await page.evaluate(()=>{
    localStorage.setItem('cartridge-settings',JSON.stringify({volume:.3,reducedMotion:false}));
    dispatchEvent(new CustomEvent('cs-sound-settings',{detail:{volume:.3}}));
  });
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('#valid').click();
  await page.waitForFunction(()=>audioPlaying.length===4);
  assert.equal(await page.locator('#valid').evaluate(p=>getComputedStyle(p).transitionProperty),'none');
  const ui=await page.evaluate(()=>({sources:clickSources.length,clicks:audioRequests,
    playbackStarts:audioPlaying.length,duration:clickSources[0].duration}));
  assert.equal(ui.sources,1);
  assert.equal(ui.playbackStarts,4);
  assert(ui.clicks.every(mark=>mark.activation&&mark.rate===1));
  assert(Math.abs(ui.clicks.at(-1).volume-.165)<1e-8);

  const stale=await createPage({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
  let release;
  const gate=new Promise(resolve=>{release=resolve;});
  await stale.route('**/riposte-ui_click-1.mp3',async route=>{await gate;await route.continue();});
  await stale.goto(url,{waitUntil:'domcontentloaded'});
  await stale.locator('#valid').tap();
  await stale.waitForTimeout(240);
  release();
  await stale.waitForFunction(()=>clickSources[0].readyState>=2);
  assert.equal(await stale.evaluate(()=>audioPlaying.length),0);
  await stale.locator('#valid').tap();
  await stale.waitForFunction(()=>audioPlaying.length===1);
  const coldTouch=await stale.evaluate(()=>({clicks:audioRequests,playbackStarts:audioPlaying.length}));
  await stale.close();

  const signal=await page.evaluate(async()=>{
    const {AudioSystem}=await import('/src/fps/riposte-audio.mjs');
    const cases={
      suppressedPistol:{type:'shot',weapon:'p9',suppressed:true,actorId:'self'},
      suppressedRifle:{type:'shot',weapon:'cr4',suppressed:true,actorId:'self'},
      suppressedNear:{type:'shot',weapon:'cr4',suppressed:true,actorId:'remote',x:8},
      suppressedFar:{type:'shot',weapon:'cr4',suppressed:true,actorId:'remote',x:48},
      hurt:{type:'damage',actorId:'self',amount:35,hp:65},
      down:{type:'kill',actorId:'self'},
      fall:{type:'kill',actorId:'remote',x:8},
      hit:{type:'combat-hit',actorId:'self',head:false},
      head:{type:'combat-hit',actorId:'self',head:true},
      elimination:{type:'combat-hit',actorId:'self',head:true,lethal:true},
      rush:{type:'step',actorId:'self',mode:'run',surface:'concrete'},
      jump:{type:'jump',actorId:'self'},
      land:{type:'land',actorId:'self',surface:'grass'},
      bounce:{type:'bounce',x:3,surface:'concrete'},
      blast:{type:'he',x:3},
      capture:{type:'control-captured',team:'analysts'},
      muteAnnouncement:{type:'control-captured',team:'analysts'},
      mutePending:{type:'kill',actorId:'remote',x:8},
      resetPending:{type:'kill',actorId:'remote',x:8},
      routeResult:{type:'match',winner:'analysts'},
    };
    async function render(label,event){
      const sampleRate=48000,context=new OfflineAudioContext(2,sampleRate*3,sampleRate);
      const player={id:'self',team:'analysts'};
      const audio=new AudioSystem({segmentClear:()=>true},{volume:.55});
      audio.context=context;audio.master=context.createGain();
      audio.master.gain.value=audio.volume;audio.master.connect(context.destination);
      audio.announcements=context.createGain();audio.announcements.connect(audio.master);
      if(label==='muteAnnouncement')audio.announcements.gain.value=0;
      audio.game={player,actors:[],state:{mode:'classic',round:1}};
      audio.updateListener({...player,lifeId:1,x:0,y:0,z:0});
      const needed={
        suppressedPistol:['armes/g_sup_pistol_pov-1.mp3'],
        suppressedRifle:['armes/g_sup_rifle_pov-1.mp3'],
        suppressedNear:['armes/g_sup_near-1.mp3'],
        suppressedFar:['armes/g_sup_far-1.mp3'],
        hurt:['foley/p_hurt-1.mp3'],
        down:['foley/p_down.mp3'],
        fall:['impacts/b_fall-1.mp3'],
        head:['impacts/h_head-1.mp3'],
        elimination:['impacts/h_head-1.mp3','impacts/h_kill-1.mp3'],
        rush:['foley/s_concrete-1.mp3','foley/s_concrete-2.mp3','foley/s_gear-1.mp3'],
        jump:['foley/s_concrete-1.mp3','foley/s_jump-1.mp3'],
        land:['foley/s_land_soft.mp3','foley/s_grass-1.mp3'],
        bounce:['impacts/n_bounce-1.mp3'],
        blast:['impacts/x_near-2.mp3','impacts/x_debris-1.mp3'],
        capture:['series/st_capture.mp3'],
        muteAnnouncement:['series/st_capture.mp3'],
        mutePending:['impacts/b_fall-1.mp3'],
        resetPending:['impacts/b_fall-1.mp3'],
      };
      for(const name of needed[label]??[])await audio.loadTake(name);
      const taken=[],track=audio.track.bind(audio);
      audio.track=(source,channel,duration,offset)=>{
        const entry=[...audio.reuseBuffers].find(([,buffer])=>buffer===source.buffer);
        taken.push({name:entry?.[0]??'synthesis',at:channel.when,rate:source.playbackRate?.value});
        track(source,channel,duration,offset);
      };
      audio.play({...event,time:9,x:event.x??0,y:0,z:0});
      if(label==='mutePending')audio.setVolume(0);
      if(label==='resetPending')audio.reset();
      const output=await context.startRendering(),data=output.getChannelData(0);
      await audio.extraLoad;
      let peak=0,sumsq=0;
      for(const value of data){peak=Math.max(peak,Math.abs(value));sumsq+=value*value;}
      const onsetMs=peak?data.findIndex(value=>Math.abs(value)>.03*peak)/48:null;
      return {taken,onsetMs,peak,rms:Math.sqrt(sumsq/data.length),active:audio.active.size,errors:audio.errors};
    }
    const output={};
    for(const [label,event] of Object.entries(cases))output[label]=await render(label,event);
    return output;
  });
  const expected={
    suppressedPistol:['armes/g_sup_pistol_pov-1.mp3'],
    suppressedRifle:['armes/g_sup_rifle_pov-1.mp3'],
    suppressedNear:['armes/g_sup_near-1.mp3'],
    suppressedFar:['armes/g_sup_far-1.mp3'],
    hurt:['foley/p_hurt-1.mp3'],down:['foley/p_down.mp3'],fall:['impacts/b_fall-1.mp3'],
    hit:['synthesis'],head:['impacts/h_head-1.mp3','synthesis'],
    elimination:['impacts/h_head-1.mp3','impacts/h_kill-1.mp3','synthesis'],
    rush:['foley/s_concrete-1.mp3','foley/s_gear-1.mp3'],
    jump:['foley/s_jump-1.mp3','foley/s_concrete-1.mp3'],
    land:['foley/s_land_soft.mp3','foley/s_grass-1.mp3'],
    bounce:['impacts/n_bounce-1.mp3'],
    blast:['impacts/x_near-2.mp3','impacts/x_debris-1.mp3','synthesis'],
    capture:['series/st_capture.mp3'],
  };
  for(const [label,names] of Object.entries(expected)){
    assert.deepEqual(signal[label].taken.map(take=>take.name),names,label);
    assert(signal[label].peak>.0001,`${label} peak: ${signal[label].peak}`);
    assert(signal[label].active===0,label);
    assert.deepEqual(signal[label].errors,[],label);
  }
  assert(signal.suppressedPistol.onsetMs<40 && signal.suppressedRifle.onsetMs<40);
  assert(signal.suppressedNear.onsetMs>8/343*1000-1 && signal.suppressedFar.onsetMs>48/343*1000-1);
  assert(signal.down.onsetMs<40 && signal.hurt.onsetMs<40);
  assert(signal.fall.onsetMs>240 && signal.fall.onsetMs<335);
  assert(signal.routeResult.peak>.001);
  for(const label of ['muteAnnouncement','mutePending','resetPending']){
    assert.equal(signal[label].peak,0,label);
    assert.equal(signal[label].active,0,label);
  }
  const receipt={browser:browser.version(),sampleRate:48000,ui,coldTouch,motion:{animation,reduced:'none'},signal};
  if(process.env.CS3X_AUDIO_RESULT)await writeFile(process.env.CS3X_AUDIO_RESULT,JSON.stringify(receipt,null,2)+'\n');
  console.log(JSON.stringify(receipt));
} finally {
  await browser.close();
}
