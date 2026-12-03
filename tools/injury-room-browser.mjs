// One ordinary browser victim and one independent SDK player in a real
// loopback room. Only the sightline and initial armor are positioned by the fixture.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';
const root=resolve(process.env.CS3_INJURY_CHECKOUT||'.'),resource=p=>pathToFileURL(join(root,p));
await import(resource('server/register-shared.mjs'));
const {createLocalServer}=await import(resource('server/local-server.mjs'));
const {CONTRACT}=await import(resource('shared/multiplayer/build.mjs'));
const {Client}=createRequire(resource('server/package.json'))('@colyseus/sdk');
const {ready,own,send,delay,until}=await import(resource('server/test/helpers.mjs'));
const output=process.env.CS3_INJURY_OUTPUT||'test-results/injury-room';
await mkdir(output,{recursive:true});
const local=await createLocalServer({port:0,testMatch:{countdownSeconds:.1}});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
  args:['--ozone-platform=headless','--use-gl=angle','--use-angle='+(process.env.FPS_NETWORK_ANGLE||'gl-egl'),
    '--enable-gpu','--disable-software-rasterizer','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
const report={build:CONTRACT.buildHash,browser:browser.version(),viewport:{width:844,height:390},
  surface:'Raspberry Pi Chromium, emulated landscape touch',errors:[],phase:'mount'};
let peer;
try{
  const page=await browser.newPage({viewport:report.viewport,screen:report.viewport,deviceScaleFactor:1,hasTouch:true,isMobile:true});
  page.setDefaultTimeout(75000);page.on('pageerror',e=>report.errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('cartridge-settings',JSON.stringify({graphics:'low',dynamicResolution:false,
    fieldOfView:76,blood:'standard',reducedMotion:false,reducedFlash:false,volume:0})));
  await page.goto(local.url+'/fps/?network=local');
  await page.locator('#network-code').fill('injury-room-test');
  await page.locator('#network-team').selectOption('analysts');
  await page.locator('#network-map').selectOption('compact-arena');
  await page.locator('#network-mode').selectOption('tdm');
  await page.locator('#network-fill-bots').uncheck();
  await page.locator('[data-create=true]').tap();
  await page.locator('#room-ready:enabled').waitFor();
  report.phase='joining and preparing';
  const room=[...local.rooms][0],g=room.sim.game;
  const sdk=new Client(local.url,{headers:{Origin:local.url}});
  peer=await ready(await sdk.joinById(room.roomId,{code:'injury-room-test',team:'counterAnalysts',name:'SDK attacker',contract:CONTRACT}));
  const observed=[];
  peer.onMessage('bonusState',()=>{});peer.onMessage('events',events=>observed.push(...events));
  const command=(kind,extra)=>peer.send('match',{kind,matchId:peer.state.matchId,controlEpoch:own(peer).controlEpoch,...extra});
  command('ready',{ready:true});
  await page.locator('#room-ready').tap();await page.locator('#room-start:enabled').tap();
  await until(()=>g.state.phase==='active','authoritative start',110000);
  await page.locator('#hud:visible').waitFor({timeout:110000});
  if(await page.locator('#resume').isVisible())await page.locator('#resume').tap();
  const cdp=await page.context().newCDPSession(page);
  const proto=await cdp.send('Runtime.evaluate',{awaitPromise:true,expression:`(async()=>{
    const imports=JSON.parse(document.querySelector('script[type=importmap]').textContent).imports;
    return (await import(new URL(Object.values(imports).find(v=>v.includes('/src/fps/render.mjs')),location.href))).Renderer.prototype;
  })()`});
  const instances=await cdp.send('Runtime.queryObjects',{prototypeObjectId:proto.result.objectId});
  const bound=await cdp.send('Runtime.callFunctionOn',{objectId:instances.objects.objectId,returnByValue:true,functionDeclaration:`function(){
    window.injuryVictim=Array.from(this).find(r=>r.renderer?.domElement===document.querySelector('#game')&&r.presentationGame?.player);
    return !!window.injuryVictim;
  }`});assert(bound.result.value,'Find the normal game renderer');await cdp.detach();
  const shooter=room.seats.get(peer.sessionId).actor,victim=[...room.seats.values()].find(s=>s.actor!==shooter).actor;
  assert.equal(room.clients.length,2);assert.equal(room.bots.size,0);
  shooter.spawnProtectedUntil=victim.spawnProtectedUntil=0;victim.armor=0;
  let aim;
  for(let i=0;i<32&&!aim;i++){
    const angle=i*Math.PI/16;
    Object.assign(shooter,{x:victim.x+2.7*Math.sin(angle),y:victim.y,z:victim.z+2.7*Math.cos(angle)});
    const yaw=Math.atan2(shooter.x-victim.x,shooter.z-victim.z);
    const pitch=Math.atan2(victim.y+victim.height*.63-(shooter.y+shooter.height-.12),2.7);
    if(g.reticleTarget(shooter,yaw,pitch)?.id===victim.id)aim={yaw,pitch};
  }
  assert(aim,'Actor line of sight');await delay(400);
  const sample=()=>page.evaluate(()=>{
    const r=injuryVictim,p=r.presentationGame.player,u=r.injuryComposite.uniforms;
    return {hp:p.hp,life:p.lifeId,epoch:p.controlEpoch,hurt:r.injury.hurt,shock:r.injury.shock,
      drawHurt:u.hurt.value,blood:u.bloodLevel.value,visibleArcs:[...document.querySelector('#damage-direction').children].filter(n=>!n.hidden).length};
  });
  report.healthy=await sample();assert.equal(report.healthy.hp,100);
  await page.screenshot({path:join(output,'victim-healthy.jpg'),quality:90,type:'jpeg'});
  report.phase='SDK fires into browser victim';
  peer.send('controls',{enabled:true,lifeId:shooter.lifeId,controlEpoch:shooter.controlEpoch});
  send(peer,aim);await delay(120);
  send(peer,{...aim,fire:true,fireId:1});
  await until(()=>victim.hp<100,'server confirms shot',3500);
  send(peer,aim);
  await page.waitForFunction(()=>injuryVictim.injury.hurt>.025&&injuryVictim.injury.shock>0);
  report.hit=await sample();await page.screenshot({path:join(output,'victim-hit.jpg'),quality:90,type:'jpeg'});
  const reflected=peer.state.actors.get(victim.id),hp=reflected.hp;
  assert.equal(hp,victim.hp);assert.equal(report.hit.hp,hp);
  const hits=observed.filter(e=>e.type==='damage'&&e.actorId===victim.id);
  assert.equal(hits.length,1);report.damageEvent={eventId:hits[0].eventId,life:hits[0].lifeId,
    controlEpoch:hits[0].controlEpoch,amount:hits[0].amount,time:hits[0].time};
  assert(report.hit.shock>0&&report.hit.shock<=hits[0].amount/90+.001);
  assert(report.hit.visibleArcs>0);
  await page.waitForFunction(()=>injuryVictim.presentationGame.player.hp===100&&injuryVictim.injury.hurt===0,null,{timeout:16000});
  report.recovered=await sample();await page.screenshot({path:join(output,'victim-recovered.jpg'),quality:87,type:'jpeg'});
  assert.equal(report.recovered.shock,0);assert.equal(report.recovered.visibleArcs,0);
  assert.equal(peer.state.actors.get(victim.id).hp,100);
  assert.deepEqual(report.errors,[]);report.phase='complete';report.status='PASS';
}finally{
  await peer?.leave();await browser.close();await local.close();
  await writeFile(join(output,'measurements.json'),JSON.stringify(report,null,2)+'\n');
}
