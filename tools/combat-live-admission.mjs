import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';
const root=process.env.CS3_SOURCE_ROOT;
const fixtureModule=root?pathToFileURL(resolve(root,'tools/network-pilot-fixture.mjs')).href:'./network-pilot-fixture.mjs';
const {startPilotFixture}=await import(fixtureModule);

const out=process.env.CS3_LATE_EVIDENCE||'/tmp/cs3-combat-family';
await mkdir(out,{recursive:true});
const fixture=await startPilotFixture({familyRoom:true,host:'127.0.0.1',testMatch:{countdownSeconds:1}});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
  args:['--ozone-platform=headless','--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--disable-software-rasterizer',
    '--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--disable-background-timer-throttling',...fixture.args]});
const evidence={revision:execFileSync('git',['-C',root||'.','rev-parse','HEAD'],{encoding:'utf8'}).trim(),browser:browser.version(),clients:[],errors:[]};
async function family(name){
  const ctx=await browser.newContext({viewport:{width:720,height:405},isMobile:true,hasTouch:true,deviceScaleFactor:1,ignoreHTTPSErrors:true});
  await ctx.addInitScript(joiner=>{
    localStorage.setItem('cartridge-settings',JSON.stringify({graphics:'low',volume:0}));
    if(joiner)localStorage.setItem('cartridge-arsenal-v1',JSON.stringify({version:1,selected:'scout',slots:[null,null,null,null,null]}));
  },name==='Joiner');
  const page=await ctx.newPage();page.setDefaultTimeout(125000);
  page.on('pageerror',err=>evidence.errors.push(err.name));
  await page.goto(fixture.origin+'/play/fps/?screen=family&test&realtime');
  const field=page.getByLabel('Server invite code',{exact:true});
  await field.fill(fixture.invite);await page.locator('[data-pilot-form] button[type=submit]').tap();
  await page.locator('#network-name').fill(name);await page.locator('#network-code').fill(fixture.familyPassword);
  await page.waitForFunction(()=>window.__fps?.renderer || !document.querySelector('#fatal')?.hidden);
  assert(await page.locator('#fatal').isHidden(),await page.locator('#fatal pre').textContent());
  await page.evaluate(()=>window.initialDoc=document);
  return page;
}
const submit=page=>page.locator('#network-name').locator('xpath=ancestor::form').locator('button[type=submit]:visible').tap();
async function until(test,message){
  const end=Date.now()+15000;
  while(Date.now()<end){if(test())return;await delay(60);}
  throw Error(message);
}
function timing(values,threshold){
  const sorted=[...values].sort((a,b)=>a-b);
  const percentile=p=>sorted[Math.ceil(p*sorted.length)-1];
  return {count:sorted.length,p50Ms:percentile(.5),p95Ms:percentile(.95),maxMs:sorted.at(-1),overThreshold:sorted.filter(ms=>ms>threshold).length,thresholdMs:threshold};
}
try{
  const host=await family('Host');await submit(host);await host.locator('#room-ready').waitFor();
  await host.locator('#room-class').selectOption('scout');
  await host.waitForFunction(()=>__fps.network.classChoice?.kit?.id==='scout');
  const room=[...fixture.authority.rooms][0],hostSeat=[...room.seats.values()].find(s=>s.name==='Host');
  const originalHostId=hostSeat.id;
  await host.evaluate(()=>{
    const renderer=__fps.renderer,prepare=renderer.prepareSpawnFrame;
    renderer.prepareSpawnFrame=async function(game,signal,...args){
      if(__fps.network?.lobbyPreparation&&!window.lobbyGateEntered){
        window.lobbyGateEntered=true;
        await new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
      }
      return prepare.call(this,game,signal,...args);
    };
  });
  await host.locator('#room-ready').tap();
  await host.waitForFunction(()=>window.lobbyGateEntered&&!document.getElementById('cs-loading').hidden);
  assert(!hostSeat.playerReady);
  hostSeat.client.ref.terminate();
  await host.waitForFunction(()=>__fps.network?.metrics.reconnects>0&&__fps.network?.connectionState==='connected'&&
    !__fps.network.lobbyPreparation&&document.getElementById('cs-loading').hidden);
  assert.equal(hostSeat.id,originalHostId);assert(hostSeat.connected&&!hostSeat.playerReady);
  await host.locator('#room-ready').tap();await host.getByRole('button',{name:'Unready',exact:true}).waitFor();
  const classOffer=await host.evaluate(()=>__fps.network.lastPreparedKit);
  assert.equal(classOffer.primary.id,'sniper');
  await host.locator('#room-primary').selectOption('shotgun');
  await host.waitForFunction(()=>!__fps.network.view.player?.playerReady&&__fps.network.classChoice?.kit===null);
  await host.locator('#room-mode').selectOption('classic');
  await host.waitForFunction(()=>__fps.network.room.state.mode==='classic');
  await host.locator('#room-ready').tap();await host.getByRole('button',{name:'Unready',exact:true}).waitFor();
  const classicOffer=await host.evaluate(()=>__fps.network.lastPreparedKit);
  assert.equal(classicOffer.mode,'classic');assert.equal(classicOffer.primary,null);
  const preparedClassicSpawn=await host.evaluate(()=>__fps.network.lastPreparedSpawn);
  const classicAnchor=room.sim.game.world.anchors[hostSeat.actor.team][hostSeat.actor.index];
  assert.equal(preparedClassicSpawn.x,classicAnchor.x);assert.equal(preparedClassicSpawn.z,classicAnchor.z);
  evidence.lobby={classOffer,classicOffer,preparedClassicSpawn,reconnectedBeforeReady:true,sameSeat:hostSeat.id===originalHostId};
  // Drop the reply itself before the previously admitted host can prepare the
  // new revision. The reconnected transport must request a fresh private offer.
  const oldClient=hostSeat.client,send=oldClient.send;
  let lostOffer;
  oldClient.send=function(type,message,...args){
    if(type==='seat-kit'&&message.kit.worldRevision>1&&!lostOffer){lostOffer=message.serial;return;}
    return send.call(this,type,message,...args);
  };
  await host.locator('#room-map').selectOption('compact-arena');
  await until(()=>lostOffer,'new-map offer was not requested');oldClient.send=send;
  oldClient.ref.terminate();
  await host.waitForFunction(()=>__fps.network?.worldRevision===__fps.network?.room.state.worldRevision&&__fps.network?.room.state.mapId==='compact-arena'&&document.getElementById('cs-loading').hidden);
  assert.equal(hostSeat.id,originalHostId);
  assert(hostSeat.preparationSerial>lostOffer&&hostSeat.ready);
  evidence.lobby.mapOfferReconnect={lostSerial:lostOffer,freshSerial:hostSeat.preparationSerial,worldRevision:room.state.worldRevision};
  await host.locator('#room-mode').selectOption('tdm');
  await host.waitForFunction(()=>__fps.network.room.state.mode==='tdm');await host.locator('#room-ready').tap();
  await host.getByRole('button',{name:'Unready',exact:true}).waitFor();await host.locator('#room-start').tap();
  await host.locator('#hud[data-match-phase=active]').waitFor();
  const matchId=room.state.matchId;
  const guest=await family('Joiner');
  await guest.evaluate(()=>{
    const p=__fps.renderer.constructor.prototype,original=p.prepareSpawnFrame;
    p.prepareSpawnFrame=async function(game,signal,...rest){
      if(game.network&&!window.guestGate){
        window.guestGate=true;
        await new Promise((resolve,reject)=>{
          const abort=()=>reject(signal.reason);
          signal.addEventListener('abort',abort,{once:true});
          window.releaseGuest=()=>{signal.removeEventListener('abort',abort);resolve();};
        });
      }
      return original.call(this,game,signal,...rest);
    };
  });
  const pending=submit(guest);await guest.waitForFunction(()=>window.guestGate);
  const seat=[...room.seats.values()].find(s=>s.name==='Joiner');
  const inspect=()=>({tick:room.sim.tickNumber,phase:room.state.phase,matchId:room.state.matchId,
    ready:seat.ready,enabled:seat.enabled,ownsActiveActor:room.sim.game.actors.some(a=>a.id===seat.id&&!a.bot?.controlled&&a===seat.actor)});
  const first=inspect();
  assert(first.phase==='active'&&!first.ready&&!first.enabled&&!first.ownsActiveActor);
  const frames=()=>host.evaluate(()=>__fps.renderer.renderer.info.render.frame);
  const before=await frames();await delay(1200);const after=await frames(),last=inspect();
  assert(after>before&&last.tick-first.tick>=20&&last.matchId===matchId&&!last.ready&&!last.enabled&&!last.ownsActiveActor);
  await guest.screenshot({path:join(out,'guest-preparing.jpg'),type:'jpeg',quality:81});
  await host.screenshot({path:join(out,'host-playing.jpg'),type:'jpeg',quality:81});
  const durations=[],intervals=[],fixedTick=room.fixedTick;
  let previousTick;
  room.fixedTick=function(...args){
    const stamp=performance.now();if(previousTick!==undefined)intervals.push(stamp-previousTick);previousTick=stamp;
    try{return fixedTick.apply(this,args);}finally{durations.push(performance.now()-stamp);}
  };
  await host.evaluate(()=>{
    let previous,raf;const samples=[];
    const frame=stamp=>{if(previous!==undefined)samples.push(stamp-previous);previous=stamp;raf=requestAnimationFrame(frame);};
    raf=requestAnimationFrame(frame);window.finishFrames=()=>{cancelAnimationFrame(raf);return samples;};
  });
  const began=performance.now(),tickBefore=room.sim.tickNumber;
  await guest.evaluate(()=>releaseGuest());await pending;
  await guest.locator('#hud[data-match-phase=active]').waitFor();
  await until(()=>seat.ready&&seat.enabled,'Authority did not admit the prepared seat');
  const accepted=inspect();assert.equal(accepted.matchId,matchId);assert(accepted.ownsActiveActor);
  const frameSamples=await host.evaluate(()=>finishFrames());
  room.fixedTick=fixedTick;
  evidence.actualPreparation={wallMs:performance.now()-began,ticks:room.sim.tickNumber-tickBefore,
    hostClientFrames:timing(frameSamples,250),serverTick:timing(durations,1000/60),serverTickInterval:timing(intervals,25),
    latestHostRttMs:hostSeat.rtt??null};
  assert(evidence.actualPreparation.ticks>0&&frameSamples.length>0);
  const offered=await guest.evaluate(()=>__fps.network.lastPreparedKit);
  assert.equal(offered.weapon,'sniper');assert.equal(seat.actor.weapon,offered.weapon);
  assert.equal(seat.actor.inventory.pistol.id,offered.pistol.id);
  const renderPreparation=await guest.evaluate(()=>({spawn:__fps.network.lastPreparedSpawn,draw:__fps.renderer.spawnPreparation}));
  assert.deepEqual(renderPreparation.spawn,renderPreparation.draw.spawn);assert(renderPreparation.draw.stagedMaterials>0);
  evidence.actualKit={offered,issuedWeapon:seat.actor.weapon,issuedPistol:seat.actor.inventory.pistol.id,renderPreparation,
    issuedSpawn:{x:seat.actor.x,y:seat.actor.y,z:seat.actor.z,yaw:seat.actor.yaw}};
  await guest.screenshot({path:join(out,'guest-playing.jpg'),type:'jpeg',quality:81});
  evidence.preparing={first,last,hostRenderedFrames:after-before};evidence.admitted=accepted;
  evidence.build=await guest.evaluate(async()=>(await import(new URL('../shared/multiplayer/build.mjs',location.href))).CONTRACT.buildHash);
  const oldSeat=seat.id,oldWorld=room.state.worldRevision;
  seat.client.ref.terminate();
  await guest.waitForFunction(()=>__fps.network?.metrics.reconnects>0&&__fps.network?.connectionState==='connected');
  assert.equal(guest.context().pages().length,1);assert.equal(host.context().pages().length,1);
  const resumed=[...room.seats.values()].find(s=>s.name==='Joiner');
  assert.equal(resumed.id,oldSeat);assert(resumed.connected&&resumed.ready);
  assert.equal(room.state.matchId,matchId);assert.equal(room.state.worldRevision,oldWorld);
  evidence.reconnect={sameSeat:resumed.id===oldSeat,ready:resumed.ready,sameMatch:room.state.matchId===matchId,
    ticksSinceAdmission:room.sim.tickNumber-accepted.tick};
  for(const p of [host,guest])evidence.clients.push(await p.evaluate(()=>({sameDocument:document===initialDoc,
    worldRevision:__fps.network.worldRevision,active:__fps.network.room.state.phase,viewport:__fps.renderer.viewport})));
  for(const p of [guest,host])await p.evaluate(()=>__fps.network.dispose());
  await until(()=>fixture.authority.rooms.size===0,'Family room did not close after both clients left');
  evidence.roomsAfter=fixture.authority.rooms.size;assert.deepEqual(evidence.errors,[]);
  console.log(JSON.stringify({preparing:evidence.preparing,admitted:accepted,roomsAfter:evidence.roomsAfter}));
}finally{await writeFile(join(out,'late-admission.json'),JSON.stringify(evidence,null,2)+'\n');await browser.close();await fixture.close();}
