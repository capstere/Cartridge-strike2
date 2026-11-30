// Native or hosted Chromium against an isolated authority and test accounts.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {request} from 'node:http';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';
import {CONTRACT} from '../shared/multiplayer/build.mjs';
import {defaultArsenal} from '../src/fps/arsenal.mjs';
import {startPilotFixture} from './network-pilot-fixture.mjs';

const fixture=await startPilotFixture({familyRoom:true,host:'cs2.capstere.com',standardHttpsPort:true});
const output=process.env.CS3_POLISH_EVIDENCE || 'test-results/menu-account-polish';
const native=process.env.CHROMIUM_PATH;
const angle=process.env.FPS_NETWORK_ANGLE || (process.platform==='darwin'?'metal':'swiftshader');
const args=[...fixture.args,'--use-angle='+angle];
if(angle==='swiftshader')args.push('--enable-unsafe-swiftshader');
const browser=await chromium.launch({channel:native?undefined:'chromium',executablePath:native,args});
const report={build:CONTRACT.buildHash,browser:browser.version(),platform:process.platform,errors:[],journeys:[]};
const socketCounts=new WeakMap();
const baseline=process.env.CS3_POLISH_BASELINE;
const signInData={username:'polish_'+randomBytes(4).toString('hex'),displayName:'Avery Scout',password:randomBytes(24).toString('base64url')};
const profile='[data-panel=profile] [data-account-profile]';
const waitScreen=(page,screen)=>page.locator(`#menu:not([hidden])[data-screen="${screen}"]`).waitFor();
const ready=page=>page.locator('#loading').waitFor({state:'hidden'});
const click=(page,selector,mobile)=>page.locator(selector).first()[mobile?'tap':'click']();
const route=(page,name,mobile)=>click(page,`[data-go="${name}"]:visible`,mobile);
const screenshot=(page,name)=>page.screenshot({path:join(output,name+'.jpg'),type:'jpeg',quality:80});
// Mirror the fixture edge's Host and HTTPS forwarding without contacting live sites.
function fixtureRequest(path,{method='GET',headers={},body}={}){
  return new Promise((resolve,reject)=>{
    const req=request(fixture.authority.url+path,{method,headers:{...headers,
      host:new URL(fixture.origin).host,'x-forwarded-proto':'https','cf-connecting-ip':'127.0.0.1'}},response=>{
      const chunks=[];
      response.on('data',chunk=>chunks.push(chunk));
      response.on('end',()=>resolve({status:response.statusCode,headers:response.headers,body:Buffer.concat(chunks)}));
      response.on('error',reject);
    });
    req.on('error',reject);req.end(body);
  });
}
async function account(page,action,body){
  return page.evaluate(async({action,body})=>{
    const response=await fetch('/api/account'+(action?'/'+action:''),body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    if(!response.ok)throw Error(`Account endpoint returned ${response.status}`);
    return response.json();
  },{action,body});
}
async function newPage(mobile){
  const viewport=mobile?{width:390,height:844}:{width:1280,height:720};
  const context=await browser.newContext({viewport,screen:viewport,hasTouch:mobile,isMobile:mobile,locale:mobile?'sv-SE':'en-US'});
  await context.route(url=>['http:','https:'].includes(url.protocol)&&url.origin!==fixture.origin,route=>{
    report.errors.push('A fixture link attempted an external request');
    return route.abort();
  });
  await context.addInitScript(()=>{if(!localStorage.getItem('cartridge-settings'))localStorage.setItem('cartridge-settings',JSON.stringify({graphics:'low',volume:.25}));});
  const page=await context.newPage();
  socketCounts.set(page,0);
  page.on('websocket',()=>socketCounts.set(page,socketCounts.get(page)+1));
  page.setDefaultTimeout(65000);
  page.on('pageerror',error=>report.errors.push(error.message));
  return page;
}
async function confirmPlay(page){
  const runtime=await page.evaluate(async()=> (await import(new URL('../shared/multiplayer/build.mjs',location.href))).CONTRACT.buildHash);
  assert.equal(runtime,CONTRACT.buildHash);
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
}
async function selectCategory(page,root,id,mobile){
  if(await page.locator(`${root} [data-options-all]`).isVisible())await click(page,`${root} [data-options-all]`,mobile);
  await click(page,`${root} [data-options-category="${id}"]`,mobile);
  assert.equal(await page.locator(`${root} [data-options-page]:visible`).count(),1);
}
async function testOptions(page,mobile,label){
  await route(page,'options',mobile);await waitScreen(page,'options');
  await click(page,'#account-sign-in',mobile);await waitScreen(page,'profile');
  await page.locator(profile).getByRole('button',{name:'Cancel'})[mobile?'tap':'click']();
  await waitScreen(page,'options');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'account-sign-in');
  const panel='#menu-settings';
  if(mobile){
    assert.equal(await page.locator(`${panel} [data-options-page]:visible`).count(),0);
    await screenshot(page,label+'-categories');
  }
  await selectCategory(page,panel,'controls',mobile);
  await page.locator(`${panel} [data-setting=sensitivity]`).waitFor();
  assert.equal(await page.locator(`${panel} legend`).first().innerText(),mobile?'Touch':'Mouse & keyboard');
  assert.equal(await page.locator(`${panel} [data-setting=volume]`).isVisible(),false);
  await screenshot(page,label+'-controls');
  await selectCategory(page,panel,'audio',mobile);
  const music=page.locator('#menu-music-controls button');
  const beforeMusic=await music.getAttribute('aria-pressed');
  await music[mobile?'tap':'click']();
  assert.notEqual(await music.getAttribute('aria-pressed'),beforeMusic);
  await music[mobile?'tap':'click']();
  await page.locator(`${panel} [data-setting=volume]`).fill('0.35');
  await click(page,'#route-back',mobile);await waitScreen(page,'main');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('cartridge-settings')).volume),.35);
}
async function guestToSolo(page,mobile,label){
  const base=fixture.origin+'/play/fps/';
  if(baseline){
    await page.goto(baseline+'?screen=main');await ready(page);await screenshot(page,label+'-before-main');
    await page.goto(baseline+'?screen=options');await ready(page);await screenshot(page,label+'-before-options');
  }
  await page.goto(base+'?screen=main');await ready(page);await confirmPlay(page);
  await page.locator('#guest-account').getByRole('button',{name:'Sign in'}).waitFor();
  await screenshot(page,label+'-main');
  await click(page,'#account-sign-in',mobile);await waitScreen(page,'profile');
  const box=page.locator(profile);
  await checkRegistration(page,box,mobile);
  await box.getByRole('button',{name:'Recover account',exact:true}).waitFor();
  await screenshot(page,label+'-sign-in');
  await click(page,'#route-back',mobile);await waitScreen(page,'main');
  await testOptions(page,mobile,label);
  console.log(label,'Options and contextual Cancel');
  await route(page,'play',mobile);await route(page,'solo',mobile);await waitScreen(page,'solo');
  if(mobile){
    await page.evaluate(async()=>{
      await document.fonts.ready;
      await Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})));
    });
    report.soloPortrait=await page.locator('#solo-class,#start').evaluateAll(nodes=>nodes.map(el=>{
      const r=el.getBoundingClientRect();
      return {id:el.id,top:r.top,bottom:r.bottom,visible:r.top>=0 && r.bottom<=innerHeight};
    }));
    assert(report.soloPortrait.every(row=>row.visible),'Class and Start fit the initial Solo portrait view');
    await screenshot(page,'solo-after');
  }
  await click(page,'#lb-mode-seg [data-value=endless]',mobile);
  await click(page,'.team-option[data-team=counterAnalysts]',mobile);
  await page.locator('#solo-class').selectOption('scout');
  if(process.env.CS3_POLISH_CHARACTER){
    await page.evaluate(()=>{const input=document.createElement('input');input.type='file';input.id='test-avatar';document.body.append(input);});
    await page.locator('#test-avatar').setInputFiles(process.env.CS3_POLISH_CHARACTER);
    const id=await page.evaluate(async()=>{
      const store=await import(new URL('../src/fps/private-character-store.mjs',location.href));
      const {LEGACY_PRIVATE_CHARACTER}=await import(new URL('../src/fps/character-descriptor.mjs',location.href));
      const rig=await fetch(LEGACY_PRIVATE_CHARACTER.source);
      if(!rig.ok)throw Error(`Could not open the fixture rig (${rig.status})`);
      const bytes=await document.getElementById('test-avatar').files[0].arrayBuffer();
      const sourceHash=await store.characterHash(await rig.arrayBuffer());
      return store.savePrivateCharacter({name:'Saved test operator',bytes,sourceHash});
    });
    await page.reload();await ready(page);
    await page.locator('#player-character').selectOption(id);
    await page.waitForFunction(id=>new URL(location.href).searchParams.get('avatar')===id,id);
    await ready(page);await page.locator('#character-status').filter({hasText:'Saved test operator'}).waitFor();
    report.savedCharacter=true;
  }
  await click(page,'#account-sign-in',mobile);await waitScreen(page,'profile');
  await box.getByRole('button',{name:'Cancel'}).click();await waitScreen(page,'solo');
  assert.equal(await page.locator('#solo-class').inputValue(),'scout');
  await click(page,'#account-sign-in',mobile);await waitScreen(page,'profile');
  const form=box.locator('form:visible');
  await form.getByLabel('Username').fill(signInData.username);
  await form.getByLabel('Password').fill(signInData.password);
  await form.getByRole('button',{name:'Sign in',exact:true})[mobile?'tap':'click']();
  await waitScreen(page,'solo');
  await page.locator('#account-summary').getByText(signInData.displayName).waitFor();
  assert.equal(await page.locator('#solo-class').inputValue(),'scout');
  assert.equal(await page.locator('.team-option.selected').getAttribute('data-team'),'counterAnalysts');
  await screenshot(page,label+'-signed-solo');
  const avatar=await page.locator('#player-character').inputValue();
  await page.reload();await ready(page);await waitScreen(page,'solo');
  await page.locator('#account-summary').getByText(signInData.displayName).waitFor();
  assert.equal(await page.locator('#player-character').inputValue(),avatar);
  assert.equal(await page.locator('#solo-class').inputValue(),'scout');
  assert.equal(await page.locator('.team-option.selected').getAttribute('data-team'),'counterAnalysts');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('cartridge-settings')).volume),.35);
  await page.locator('#solo-class').selectOption('equipped');
  await page.locator('#solo-class option:checked').filter({hasText:'Assault'}).waitFor({state:'attached'});
  console.log(label,'Solo sign in and reload');
  report.journeys.push({label,viewport:page.viewportSize(),account:true,cancel:true,back:true,reload:true,storedCharacter:!!avatar,accountArsenal:'Assault'});
  if(!mobile){
    await click(page,'#start',false);
    await page.locator('#hud').waitFor({timeout:90000});
    await page.locator('#deployment-countdown').waitFor({state:'hidden'});
    await page.locator('#weapon-name').filter({hasText:'Pulse Carbine'}).waitFor();
    await page.keyboard.press('Escape');
    await click(page,'#pause-options',false);
    await selectCategory(page,'#pause-settings','audio',false);
    assert.equal(await page.locator('#pause-settings [data-setting=volume]').inputValue(),'0.35');
    await click(page,'#pause-options-back',false);
    await page.locator('#resume').waitFor();
    Object.assign(report.journeys.at(-1),{signedRifle:'Pulse Carbine',pausedOptions:true});
  }
}
async function checkRegistration(page,box,mobile){
  const button=box.getByRole('button',{name:'Create account',exact:true});
  await button.waitFor();
  assert(await button.isDisabled());
  await box.getByText('New account creation is paused.',{exact:true}).waitFor();
  const bounds=await button.boundingBox();
  const point=[bounds.x+bounds.width/2,bounds.y+bounds.height/2];
  if(mobile)await page.touchscreen.tap(...point);
  else await page.mouse.click(...point);
  await box.locator('[data-action=login]').focus();
  await page.keyboard.press('Tab');
  assert(await box.locator('[data-action=recover]').evaluate(el=>el===document.activeElement));
  assert.equal(await box.locator('input[name=displayName]').count(),0);
  assert.equal(await box.locator('form button[type=submit]').innerText(),'Sign in');
}
async function atMenu(page){
  await waitScreen(page,'main');
  assert.equal(new URL(page.url()).origin+new URL(page.url()).pathname,fixture.origin+'/play/fps/');
  assert(!new URL(page.url()).searchParams.has('network'));
}
async function openFamily(page,mobile){
  await page.getByRole('link',{name:'Family play',exact:true})[mobile?'tap':'click']();
}
async function familyGates(page,mobile){
  const press=locator=>locator[mobile?'tap':'click']();
  const back=()=>press(page.getByRole('link',{name:/Back to menu/i}).or(page.getByRole('button',{name:/Back to menu/i})).filter({visible:true}));
  // Start at Main even if the previous Solo scenario ended inside a match.
  await coldMenu(page,fixture.origin+'/play/fps/');await atMenu(page);
  await openFamily(page,mobile);await page.locator('[name=invite]').waitFor();
  await back();await atMenu(page);
  await openFamily(page,mobile);await page.locator('[name=invite]').fill('invalid-test-code');
  await press(page.locator('button[type=submit]'));
  await page.getByRole('alert').waitFor();
  await screenshot(page,(mobile?'mobile':'desktop')+'-invite-error');
  await back();await atMenu(page);
  await openFamily(page,mobile);
  await page.locator('[name=invite]').fill(fixture.invite);
  await press(page.locator('button[type=submit]'));
  await page.locator('#network-name').fill('Returning player');
  await page.locator('#network-code').fill('incorrect-family-password');
  await press(page.locator('[data-create=false]'));
  await page.locator('#network-status[data-error-id]').waitFor();
  await back();await atMenu(page);
  await openFamily(page,mobile);
  await page.locator('#network-name').fill('Offline player');
  await page.locator('#network-code').fill(fixture.familyPassword);
  const match='**/matchmake/joinOrCreate/**';
  await page.route(match,route=>route.abort('connectionfailed'),{times:1});
  await press(page.locator('[data-create=false]'));
  await page.locator('#network-status[data-error-id]').waitFor();
  await back();await atMenu(page);

  // Release a delayed reservation response after Cancel has reached Main.
  await openFamily(page,mobile);
  await page.locator('#network-name').fill('Cancelled player');
  await page.locator('#network-code').fill(fixture.familyPassword);
  let hold;
  const released=new Promise(resolve=>{hold=resolve;});
  let responseStatus;
  await page.route(match,async route=>{
    const req=route.request(),headers=await req.allHeaders();
    const response=await fixtureRequest(new URL(req.url()).pathname,{method:'POST',headers,body:req.postData()});
    const body=response.body;
    responseStatus=response.status;
    await released;
    await route.fulfill({status:response.status,contentType:'application/json',body}).catch(()=>{});
  });
  const count=socketCounts.get(page);
  try {
    await Promise.all([page.waitForRequest(match),press(page.locator('[data-create=false]'))]);
    await press(page.locator('#network-cancel'));
    await atMenu(page);
  } finally {hold();await page.unrouteAll({behavior:'wait'});}
  assert.equal(responseStatus,200,'A valid authority reservation was delayed past Cancel');
  assert.equal(socketCounts.get(page),count,'Cancelled reservation opened no WebSocket');
  await atMenu(page);
  assert.equal([...fixture.authority.rooms].reduce((n,r)=>n+r.clients.length,0),0);
  assert.equal((await account(page,'')).user.displayName,signInData.displayName);
}
async function coldMenu(page,url){
  // Hold the origin-dependent module until after the static Main is painted.
  const module='**/src/fps/menu-navigation.mjs*';
  let release;
  const held=new Promise(resolve=>{release=resolve;});
  const delayed=async route=>{await held;await route.fallback();};
  await page.route(module,delayed);
  try{
    await page.goto(url,{waitUntil:'commit'});
    await page.locator('#home-title').waitFor();
    assert.equal(await page.locator('[data-family-link][href]').count(),0);
    assert(await page.locator('.main-family-link').isHidden());
  }finally{release();}
  await page.getByRole('link',{name:'Family play',exact:true}).waitFor();await ready(page);
  await page.unroute(module,delayed);
}
async function pagesReturn(){
  const pages='https://capstere.github.io/Cartridge-strike2/';
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1024,height:720}});
  try{
    await context.route(url=>['http:','https:'].includes(url.protocol)&&url.origin!==fixture.origin&&!url.href.startsWith(pages),route=>{
      report.errors.push('Unexpected request outside the isolated Pages and Pi pair');
      return route.abort();
    });
    // Serve candidate files at the Pages URL. Chromium resolves the canonical Pi
    // host exclusively to the fixture's TLS port, including the first popup request.
    await context.route(pages+'**',async route=>{
      const relative=route.request().url().slice(pages.length);
      const response=await fixtureRequest('/play/'+relative);
      await route.fulfill({status:response.status,contentType:response.headers['content-type']||'application/octet-stream',body:response.body});
    });
    const main=await context.newPage();
    await coldMenu(main,pages+'fps/');await waitScreen(main,'main');
    const [separate]=await Promise.all([context.waitForEvent('page'),
      main.getByRole('link',{name:'Family play',exact:true}).click({modifiers:['ControlOrMeta']})]);
    await separate.locator('[name=invite]').waitFor();
    assert.equal(new URL(separate.url()).origin,fixture.origin);
    assert.equal(new URL(separate.url()).searchParams.get('return'),'pages');
    await separate.locator('[name=invite]').fill(fixture.invite);
    await separate.locator('button[type=submit]').click();
    await separate.locator('#network-code').waitFor();
    assert.equal(new URL(separate.url()).searchParams.get('return'),'pages');
    await separate.getByRole('button',{name:/Back to menu/}).click();
    await waitScreen(separate,'main');await waitScreen(main,'main');
    assert.equal(new URL(separate.url()).origin+new URL(separate.url()).pathname,pages+'fps/');
    await separate.close();
    report.pages={candidateMirroredAtPagesPath:true,openInNewTab:true,originTabRetained:true,backAfterInvite:true};
  }finally{await context.close();}
}
async function enterFamily(page,name,mobile){
  await openFamily(page,mobile);
  await page.locator('#network-name').fill(name);
  await page.locator('#network-code').fill(fixture.familyPassword);
  await click(page,'[data-create=false]',mobile);
  await page.locator('#room-ready').waitFor();
}
async function lobbyOptions(page,mobile,label){
  await screenshot(page,label+'-lobby');
  const waiting=page.locator('#room-roster');
  const roster=await waiting.innerText();
  const host=await page.locator('#room-start').isVisible();
  const selected=await page.locator('#room-class').inputValue();
  const connections=socketCounts.get(page);
  assert(connections>0);
  await click(page,'#room-local-options',mobile);
  const panel='#room-local-settings';
  await selectCategory(page,panel,'audio',mobile);
  await click(page,'#room-options-back',mobile);
  assert.equal(await waiting.innerText(),roster);
  assert.equal(await page.locator('#room-start').isVisible(),host);
  assert.equal(await page.locator('#room-class').inputValue(),selected);
  assert.equal(socketCounts.get(page),connections);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'room-local-options');
  report.journeys.at(-1)[label+'Lobby']={host,retainedRoster:true,retainedClass:true,restoredFocus:true};
}
try{
  await mkdir(output,{recursive:true});
  const seeder=await newPage(false);
  await seeder.goto(fixture.origin+'/profile');
  await checkRegistration(seeder,seeder.locator('[data-standalone]'),false);
  await fixture.seedAccount(signInData);
  await account(seeder,'login',{username:signInData.username,password:signInData.password});
  await account(seeder,'arsenal',{profile:defaultArsenal()});
  await seeder.context().close();
  const desktop=await newPage(false);
  const mobile=await newPage(true);
  await guestToSolo(desktop,false,'desktop');
  await guestToSolo(mobile,true,'mobile');
  await familyGates(desktop,false);await familyGates(mobile,true);
  await enterFamily(desktop,'Test host',false);
  await enterFamily(mobile,'Test guest',true);
  await desktop.locator('#room-roster').getByText('Test guest',{exact:false}).waitFor();
  await mobile.locator('#room-roster').getByText('Test host',{exact:false}).waitFor();
  await lobbyOptions(desktop,false,'desktop');
  await lobbyOptions(mobile,true,'mobile');
  await click(mobile,'#room-leave',true);
  await click(desktop,'#room-leave',false);
  for(const p of [desktop,mobile]){
    await atMenu(p);
    assert.equal((await account(p,'')).user.displayName,signInData.displayName);
  }
  const deadline=Date.now()+15000;
  while(fixture.authority.rooms.size && Date.now()<deadline)await new Promise(r=>setTimeout(r,75));
  assert.equal(fixture.authority.rooms.size,0,'Leave released both clients and removed the room');
  await pagesReturn();
  report.family={surfaces:['desktop','emulated portrait touch'],backFromInvite:true,backFromInvalidInvite:true,backFromInvalidPassword:true,backFromTransportFailure:true,cancelPendingReservation:true,signedInAfterLeave:true,remainingRooms:0};
  assert.deepEqual(report.errors,[]);
  report.status='PASS';
}catch(error){report.failure=error.message;throw error;}
finally{
  await writeFile(join(output,'receipt.json'),JSON.stringify(report,null,2)+'\n');
  await browser.close();
  await fixture.close();
}
