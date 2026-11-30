// Native or hosted Chromium against an isolated authority and test accounts.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';
import {CONTRACT} from '../shared/multiplayer/build.mjs';
import {defaultArsenal} from '../src/fps/arsenal.mjs';
import {startPilotFixture} from './network-pilot-fixture.mjs';

const fixture=await startPilotFixture({familyRoom:true});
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
  await box.getByRole('button',{name:'Create account',exact:true}).waitFor();
  await box.getByRole('button',{name:'Recover account',exact:true}).waitFor();
  await screenshot(page,label+'-sign-in');
  await click(page,'#route-back',mobile);await waitScreen(page,'main');
  await testOptions(page,mobile,label);
  console.log(label,'Options and contextual Cancel');
  await route(page,'play',mobile);await route(page,'solo',mobile);await waitScreen(page,'solo');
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
async function enterFamily(page,name,mobile){
  await page.goto(fixture.origin+'/room/JESPERS-ROOM');
  await page.locator('input[name=invite]').fill(fixture.invite);
  await click(page,'button[type=submit]',mobile);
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
  await account(seeder,'register',signInData);
  await account(seeder,'arsenal',{profile:defaultArsenal()});
  await seeder.context().close();
  const desktop=await newPage(false);
  const mobile=await newPage(true);
  await guestToSolo(desktop,false,'desktop');
  await guestToSolo(mobile,true,'mobile');
  await enterFamily(desktop,'Test host',false);
  await enterFamily(mobile,'Test guest',true);
  await desktop.locator('#room-roster').getByText('Test guest',{exact:false}).waitFor();
  await mobile.locator('#room-roster').getByText('Test host',{exact:false}).waitFor();
  await lobbyOptions(desktop,false,'desktop');
  await lobbyOptions(mobile,true,'mobile');
  await click(mobile,'#room-leave',true);
  await click(desktop,'#room-leave',false);
  assert.deepEqual(report.errors,[]);
  report.status='PASS';
}catch(error){report.failure=error.message;throw error;}
finally{
  await writeFile(join(output,'receipt.json'),JSON.stringify(report,null,2)+'\n');
  await browser.close();
  await fixture.close();
}
