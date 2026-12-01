// Exercise the published UI on an isolated HTTPS authority or a disposable preview.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';
import {startPilotFixture} from './network-pilot-fixture.mjs';
import {resumeDesktop} from './network-browser-resume.mjs';

const output=process.env.CS3_APP_EVIDENCE||'test-results/unified-app';
const surfaces=(process.env.CS3_APP_SURFACES||'desktop,portrait,landscape').split(',');
const publicPreview=process.env.CS3_APP_PREVIEW;
const idleMs=Number(process.env.CS3_APP_LOBBY_IDLE_MS || 0);
assert(Number.isInteger(idleMs)&&idleMs>=0&&idleMs<=30000,'Use a lobby idle duration of 0–30000 ms');
const target=publicPreview?JSON.parse(await readFile(publicPreview,'utf8')):
  await startPilotFixture({familyRoom:true,host:'cs2.capstere.com',mirrorPages:true});
if (publicPreview) assert(/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(target.origin),'Use a disposable project preview for the account journey');
const entry=new URL('/play/fps/',target.origin).href;
const root=await mkdtemp(join(tmpdir(),'cs3-app-journey-'));
const evidence={entry,results:[],errors:[]};
await mkdir(output,{recursive:true});
const installed=surfaces.includes('installed');
assert(!installed||surfaces.length===1,'Run the installed profile separately');
const foreground=['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'];
const launch={executablePath:process.env.CHROMIUM_PATH||undefined,channel:process.env.CHROMIUM_PATH?undefined:'chromium',
  args:[...(target.args||[]),...(!installed?foreground:[]),...(process.env.WAYLAND_DISPLAY&&installed?['--ozone-platform=wayland']:[]),
    '--use-angle='+(process.env.FPS_NETWORK_ANGLE||(process.platform==='darwin'?'metal':'swiftshader'))]};
let browser,persistent;
async function profileWindow(){
  persistent=await chromium.launchPersistentContext(join(root,'profile'),{...launch,headless:false,viewport:null,
    env:{...process.env,XDG_DATA_HOME:join(root,'desktop-data'),XDG_CONFIG_HOME:join(root,'desktop-config')}});
  browser=persistent.browser();const initial=persistent.pages()[0];await initial.goto(entry);
  const tab=await persistent.newCDPSession(initial),cdp=await browser.newBrowserCDPSession();
  const {manifest}=await tab.send('Page.getAppManifest');assert.equal(manifest.scope,entry);assert.equal(manifest.startUrl,entry);
  const params={manifestId:manifest.id};await cdp.send('PWA.install',{...params,installUrlOrBundleUrl:entry});
  await cdp.send('PWA.changeAppUserSettings',{...params,displayMode:'standalone'});
  const [app,launched]=await Promise.all([persistent.waitForEvent('page'),cdp.send('PWA.launch',params)]);
  const originalWindow=(await tab.send('Browser.getWindowForTarget')).windowId;
  const appWindow=(await cdp.send('Browser.getWindowForTarget',launched)).windowId;
  assert.notEqual(originalWindow,appWindow,'Installed game must own its own window');
  await app.waitForFunction(()=>matchMedia('(display-mode:standalone)').matches);
  await initial.close();evidence.install={manifestId:manifest.id,scope:manifest.scope,ownWindow:true,standalone:true};
  return {page:app,uninstall:()=>cdp.send('PWA.uninstall',params)};
}
// Observe the browser close event without persisting an address or payload.
function observeNativeSockets(){
  const stats=window.__journeyNativeSockets=[];
  const now=()=>Math.round(performance.now());
  window.WebSocket=new Proxy(window.WebSocket,{
    construct(target,args,newTarget){
      const socket=Reflect.construct(target,args,newTarget);
      const item={createdAt:now(),visibilityAtCreation:document.visibilityState,received:0,maxDispatchGapMs:0};
      stats.push(item);
      socket.addEventListener('open',()=>{item.openedAt=now();});
      socket.addEventListener('message',()=>{
        const at=now();item.received++;
        item.maxDispatchGapMs=Math.max(item.maxDispatchGapMs,at-(item.lastMessageAt??item.openedAt));
        item.lastMessageAt=at;
      });
      socket.addEventListener('close',event=>{
        item.closedAt=now();item.closeCode=event.code;item.wasClean=event.wasClean;
        item.visibilityAtClose=document.visibilityState;
      });
      return socket;
    }
  });
}
async function run(surface,installedPage){
  const touch=surface==='portrait'||surface==='landscape';
  const viewport=surface==='portrait'?{width:390,height:844}:surface==='landscape'?{width:844,height:390}:{width:1280,height:720};
  const record=!!process.env.CS3_APP_RECORD&&surface==='desktop';
  const context=installedPage?.context()||await browser.newContext({viewport,screen:viewport,hasTouch:touch,isMobile:touch,deviceScaleFactor:1,
    ...(record?{recordVideo:{dir:output,size:viewport}}:{})});
  if(installedPage)await installedPage.evaluate(observeNativeSockets);
  else await context.addInitScript(observeNativeSockets);
  const verifyMatches=surface==='desktop' && !publicPreview && !!process.env.CS3_APP_VERIFY_MATCHES;
  if(verifyMatches)await context.addInitScript(()=>{
    window.__journeyDraws=0;
    for(const prototype of [WebGLRenderingContext.prototype,WebGL2RenderingContext.prototype]){
      const draw=prototype.drawElements;
      prototype.drawElements=function(...args){
        if(this.canvas.id==='game')window.__journeyDraws++;
        return draw.apply(this,args);
      };
    }
  });
  const page=installedPage||await context.newPage();page.setDefaultTimeout(45000);
  const result={surface,viewport,steps:[],extraPages:0,topLevelDepartures:0};evidence.results.push(result);
  const step=name=>{result.steps.push(name);console.log(surface,name);};
  context.on('page',()=>{result.extraPages++;});
  page.on('pageerror',err=>evidence.errors.push(err.name+': '+err.message));
  const sockets=[],network=result.network={admissions:[],sockets:[],lobby:[],idleMs};
  const started=performance.now(),at=()=>Math.round(performance.now()-started);
  function authority(){
    if(!target.authority)return undefined;
    return [...target.authority.rooms].map(room=>({phase:room.state.phase,tick:room.state.tick,
      peers:room.clients.length,seats:room.seats.size,acknowledged:[...room.seats.values()].filter(s=>s.ready&&s.connected).length,
      drops:room.metrics.drops,reconnects:room.metrics.reconnects,backpressure:room.metrics.backpressure}));
  }
  page.on('request',req=>{
    if(req.method()!=='POST')return;
    const method=/^\/matchmake\/(create|joinById|joinOrCreate)\//.exec(new URL(req.url()).pathname)?.[1];
    if(method)network.admissions.push({at:at(),method});
  });
  page.on('websocket',socket=>{
    sockets.push(socket);
    const stats={openedAt:at(),reconnect:new URL(socket.url()).searchParams.has('reconnectionToken'),
      incoming:0,statePatches:0,outgoing:0,maxIncomingGapMs:0};
    network.sockets.push(stats);
    socket.on('framereceived',({payload})=>{
      const now=at();stats.incoming++;
      stats.maxIncomingGapMs=Math.max(stats.maxIncomingGapMs,now-(stats.lastIncomingAt??stats.openedAt));
      stats.lastIncomingAt=now;
      // Colyseus encodes ROOM_STATE_PATCH as 15 in the low five protocol bits.
      if(Buffer.isBuffer(payload)&&(payload[0]&31)===15)stats.statePatches++;
    });
    socket.on('framesent',()=>stats.outgoing++);
    socket.on('close',()=>{stats.closedAt=at();stats.authorityAtClose=authority();});
  });
  function checkpoint(label){
    const active=network.sockets.at(-1);
    network.lobby.push({label,at:at(),admissions:network.admissions.length,sockets:sockets.length,
      incoming:active?.incoming,statePatches:active?.statePatches,authority:authority()});
  }
  let monitorDocument=false;
  page.on('framenavigated',frame=>{if(monitorDocument&&frame===page.mainFrame()&&!frame.url().startsWith(entry))result.topLevelDepartures++;});
  const press=async loc=>{if(touch)await loc.tap();else await loc.click();if(record)await page.waitForTimeout(340);};
  const hit=selector=>press(page.locator(selector+':visible').first());
  const main=()=>page.locator('#menu:not([hidden])[data-screen=main] #home-title').waitFor();
  const profile=page.locator('[data-panel=profile] [data-account-profile]');
  const form=profile.locator('form:visible');
  const username='u_'+randomBytes(6).toString('hex'),password=randomBytes(18).toString('base64url'),display='Cartridge Scout';
  async function signed(){
    await main();
    await page.locator('#account-summary').getByText(display,{exact:true}).waitFor();
    assert.equal(await page.locator('[data-account-username]').innerText(),'@'+username);
  }
  async function friends(){await hit('[data-go=play]');await hit('[data-go=friends]');}
  async function chooseFamily(){await hit('.main-family-link');}
  async function submitGate(){const gate=page.locator('[data-pilot-form]:visible');await gate.getByLabel('Server invite code',{exact:true}).fill(target.invite);await press(gate.locator('button[type=submit]'));}
  async function enterRoom(create=false){await page.locator('#network-name').fill('Cartridge Scout');const code=page.locator('#network-code');if(await code.isVisible())await code.fill(create?'studio-roster-604':target.familyPassword);
    await hit(create?'[data-create=true]':'[data-create=false]');await page.locator('#room-ready:enabled').waitFor();}
  async function checkLobby(){
    const roster=page.locator('#room-roster');
    const before=await roster.innerText(),klass=await page.locator('#room-class').inputValue(),role=await page.locator('#room-start').isVisible();
    assert.match(before,/\byou\b/i);
    const count=sockets.length,admissions=network.admissions.length;
    checkpoint('before Options');
    await hit('#room-local-options');await page.locator('#room-local-settings').waitFor();
    checkpoint('Options visible');
    if(idleMs)await page.waitForTimeout(idleMs);
    checkpoint('before Back');
    await hit('#room-options-back');
    checkpoint('after Back');
    assert.equal(await roster.innerText(),before);assert.equal(await page.locator('#room-class').inputValue(),klass);
    assert.equal(await page.locator('#room-start').isVisible(),role);assert.equal(sockets.length,count);
    assert.equal(network.admissions.length,admissions,'Options preserves the original room admission');
  }
  async function leave(){const active=sockets.at(-1);assert(active&&!active.isClosed());await hit('#room-leave');await signed();assert(active.isClosed());}
  async function observeMatch(label){
    const sample=()=>page.evaluate(()=>({draws:window.__journeyDraws,clock:document.querySelector('#timer').textContent}));
    const first=await sample();
    await page.waitForFunction(old=>document.querySelector('#pause').hidden && window.__journeyDraws>old.draws &&
      document.querySelector('#timer').textContent!==old.clock,first);
    (result.renderedMatches??={})[label]={before:first,after:await sample()};
  }
  async function postLeaveMatches(){
    step('Play Solo after leaving the third room');
    await hit('[data-go=play]');await hit('[data-go=solo]');await hit('#start:enabled');
    await page.locator('#hud').waitFor();
    await page.locator('#deployment-countdown').waitFor({state:'hidden',timeout:90000});
    if(await page.locator('#resume').isVisible())await resumeDesktop(page);
    await observeMatch('solo');
    await page.keyboard.press('Escape');await hit('#restart');await hit('.lb-brand');await signed();
    step('Play another online match in the same game');
    await friends();await hit('[data-private-link]');
    await page.locator('#network-map').selectOption('compact-arena');
    await enterRoom(true);await hit('#room-ready');await hit('#room-start:enabled');
    await page.locator('#hud[data-match-phase=active]').waitFor({timeout:90000});
    if(!await page.evaluate(()=>document.pointerLockElement?.id==='game'))await resumeDesktop(page);
    await observeMatch('online');
    await page.keyboard.press('Escape');await hit('#restart');
    await page.locator('#menu:not([hidden])').waitFor();await hit('.lb-brand');await signed();
  }
  const video=page.video();
  try{
    if(!installedPage)await page.goto(entry,{waitUntil:'domcontentloaded'});await main();await page.locator('#loading').waitFor({state:'hidden'});
    result.viewport=await page.evaluate(()=>({width:innerWidth,height:innerHeight}));
    const identity=randomBytes(12).toString('hex');await page.evaluate(id=>window.__journeyDocument=id,identity);monitorDocument=true;
    result.build=await page.evaluate(async()=>(await import(new URL('../shared/multiplayer/build.mjs',location.href))).CONTRACT.buildHash);
    step('Create account and return to Main');await hit('#account-sign-in');await press(profile.locator('[data-action=register]'));
    await press(form.getByRole('button',{name:'Create account',exact:true}));
    await profile.getByRole('status').filter({hasText:/enter your username/i}).waitFor();
    await form.getByLabel('Username',{exact:true}).fill(username);await form.getByLabel('Display name',{exact:true}).fill(display);await form.locator('input[name=password]').fill(password);
    await press(form.getByRole('button',{name:'Create account',exact:true}));await profile.getByRole('heading',{name:'Save your recovery code'}).waitFor();const recovery=await profile.getByLabel('Your recovery code').inputValue();
    await press(profile.getByRole('button',{name:'I saved my code'}));await signed();
    step('Recover the account inside the app');
    await hit('#account-summary');await hit('#account-sign-out');await hit('#account-sign-in');
    await press(profile.locator('[data-action=recover]'));await press(profile.getByRole('button',{name:'Cancel'}));await main();
    await hit('#account-sign-in');await press(profile.locator('[data-action=recover]'));
    await form.locator('[name=username]').fill(username);await form.locator('[name=recoveryCode]').fill(recovery);
    const recoveredPassword=randomBytes(18).toString('base64url');
    await form.locator('[name=newPassword]').fill(recoveredPassword);
    await press(form.getByRole('button',{name:'Recover account',exact:true}));
    await profile.getByRole('heading',{name:'Save your recovery code'}).waitFor();
    assert.notEqual(await profile.getByLabel('Your recovery code').inputValue(),recovery);
    await press(profile.getByRole('button',{name:'I saved my code'}));await signed();
    step('Sign out and sign in to the existing account');await hit('#account-summary');await hit('#account-sign-out');await hit('#account-sign-in');
    await form.getByLabel('Username',{exact:true}).fill(username);await form.locator('input[name=password]').fill(password+'invalid');await press(form.getByRole('button',{name:'Sign in',exact:true}));await profile.getByRole('status').filter({hasText:/could not be verified/i}).waitFor();
    await form.locator('input[name=password]').fill(recoveredPassword);await press(form.getByRole('button',{name:'Sign in',exact:true}));await signed();
    step('Family play, invalid invitation and Back');await chooseFamily();const gate=page.locator('[data-pilot-form]');await gate.locator('[name=invite]').fill('invalid-test-code');await press(gate.locator('button[type=submit]'));await page.locator('[data-room-notice]').filter({hasText:/did not match|invalid|not accepted|incorrect|wrong|rejected|forbidden/i}).waitFor();await hit('#route-back');await signed();
    step('Enter Family play and return from lobby Options');await chooseFamily();await submitGate();await enterRoom();await checkLobby();
    // The permanent family alias accepts an issued single-use invite after the host leaves.
    await hit('#room-invite-tools > summary');await hit('#room-invite');await hit('[data-invite-create]');await page.locator('#room-invitation canvas').waitFor();
    const invite=await page.locator('#room-invitation strong').innerText();assert(invite.length>=6);await leave();
    step('Create a private room and leave');await friends();await hit('[data-private-link]');await enterRoom(true);await checkLobby();await leave();
    step('Join by invitation and leave');await friends();await hit('[data-join-code]');const exchange=page.locator('[data-exchange-form]');await exchange.locator('input').fill(invite);await press(exchange.locator('button'));await enterRoom();await checkLobby();await leave();
    if(verifyMatches)await postLeaveMatches();
    step('Final signed-in Main');assert.equal(await page.evaluate(()=>window.__journeyDocument),identity,'Each journey must retain the original app document');
    assert.equal(result.extraPages,0);assert.equal(result.topLevelDepartures,0);assert.equal(context.pages().length,1);assert(sockets.length>=3&&sockets.every(s=>s.isClosed()));
    if(installedPage)assert(await page.evaluate(()=>matchMedia('(display-mode: standalone)').matches));
    result.socketsClosed=sockets.length;result.sameDocument=true;result.status='PASS';
    await page.screenshot({path:join(output,surface+'-main.jpg'),type:'jpeg'});
  }catch(error){await page.screenshot({path:join(output,surface+'-failure.jpg'),type:'jpeg'}).catch(()=>{});throw error;}
  finally{
    network.native=await page.evaluate(()=>window.__journeyNativeSockets).catch(()=>null);
    if(!installedPage){await context.close();if(video){await video.saveAs(join(output,'journey.webm'));await video.delete();}}
  }
}
try{
  if(installed){const {page,uninstall}=await profileWindow();try{await run('installed',page);}finally{await uninstall();}}
  else{browser=await chromium.launch(launch);for(const surface of surfaces)await run(surface);}
  evidence.browser=browser.version();assert.deepEqual(evidence.errors,[]);evidence.status='PASS';
}finally{
  await writeFile(join(output,'journey.json'),JSON.stringify(evidence,null,2)+'\n');
  await persistent?.close();if(!persistent)await browser?.close();await target.close?.();await rm(root,{recursive:true,force:true});
}
