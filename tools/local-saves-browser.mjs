// Run serially with the other Pi browser checks. Both public host names resolve
// to the same disposable TLS fixture, but have independent browser storage.
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, readFile, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';
import {startPilotFixture} from './network-pilot-fixture.mjs';
import {exportPrivateFixtureBytes} from './appearance-export-fixture.mjs';

const pages = 'https://capstere.github.io/Cartridge-strike2/fps/';
const canonical = 'https://cs2.capstere.com/play/fps/';
const fixture = await startPilotFixture({familyRoom:true, host:'cs2.capstere.com', mirrorPages:true});
const dir = await mkdtemp(join(tmpdir(),'cs3-local-saves-'));
let browser;
try {
  const executablePath = process.env.CHROMIUM_PATH;
  browser = await chromium.launch({channel:executablePath ? undefined : 'chromium', executablePath,
    args:[...fixture.args, ...(process.env.FPS_NETWORK_ANGLE ? ['--use-angle='+process.env.FPS_NETWORK_ANGLE] : [])]});
  const context = await browser.newContext({acceptDownloads:true});
  await context.addInitScript(() => {
    if (location.hostname === 'cs2.capstere.com' && !localStorage.getItem('cartridge-settings')) {
      localStorage.setItem('cartridge-settings',JSON.stringify({graphics:'low',sensitivity:0.0032}));
    }
  });
  const errors = [], external = [], privatePosts = [];
  context.on('request',req=>{
    const url = new URL(req.url());
    if (url.protocol==='https:' && ![new URL(pages).origin,new URL(canonical).origin].includes(url.origin)) external.push(url.origin);
    if (req.method()==='POST' && req.postDataBuffer()?.includes(Buffer.from('Local transfer operator'))) privatePosts.push(url.pathname);
  });
  const p = await context.newPage(); p.setDefaultTimeout(75000);
  p.on('pageerror',err=>errors.push(err.message));
  // Use the same fitted shoes, mesh colors, skeleton and animations as the
  // playable private-character acceptance. The bare base mesh is insufficient.
  const maker=await browser.newPage();
  const exporterUrl=new URL('../vendor/three/addons/exporters/GLTFExporter.js',canonical).href;
  const exporter=await readFile(new URL('../vendor/three/addons/exporters/GLTFExporter.js',import.meta.url));
  await maker.route(exporterUrl,route=>route.fulfill({contentType:'text/javascript',body:exporter}));
  await maker.goto(canonical);
  const design=Buffer.from(await maker.evaluate(exportPrivateFixtureBytes)).toString('base64');
  await maker.close();
  await p.goto(pages+'?level=meltem&return=https://example.invalid');
  await p.locator('#open-full-game').waitFor();
  assert.equal(new URL(p.url()).pathname,'/Cartridge-strike2/fps/move.html');
  assert.equal(await p.locator('#open-full-game').getAttribute('href'),canonical+'?level=meltem');
  const seed = await p.evaluate(async encoded=>{
    const store = await import('../src/fps/private-character-store.mjs');
    const original = await (await fetch('../assets/fps/models/quaternius-operator-male.glb')).arrayBuffer();
    const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)).buffer;
    const sha = await store.characterHash(bytes), sourceHash=await store.characterHash(original);
    const id = await store.savePrivateCharacter({bytes,name:'Local transfer operator',sourceHash});
    const unsupported=crypto.randomUUID();
    await new Promise((ok,fail)=>{
      const r=indexedDB.open('cartridge-private-characters',store.CHARACTER_DATABASE_VERSION);
      r.onerror=()=>fail(r.error);
      r.onsuccess=()=>{
        const db=r.result,tx=db.transaction('drafts','readwrite');
        tx.objectStore('drafts').put({id:unsupported,schema:0,name:'Older design'});
        tx.oncomplete=()=>{db.close();ok();}; tx.onerror=()=>fail(tx.error);
      };
    });
    localStorage.setItem('cartridge-settings',JSON.stringify({sensitivity:0.0015,graphics:'low'}));
    localStorage.setItem('cartridge-selected-character',id);
    localStorage.setItem('cs-lobby-music','off');
    localStorage.setItem('unrelated-project','kept only at source');
    return {sha,id,unsupported};
  },design);
  const [download] = await Promise.all([p.waitForEvent('download'),p.locator('#download-local-saves').click()]);
  const archive = join(dir,'local.cs3save'); await download.saveAs(archive);
  assert.equal(download.suggestedFilename(),'cartridge-strike-local.cs3save');
  assert.match(await p.locator('#move-status').innerText(),/Skipped 1 .*Older design/);
  await p.locator('#open-full-game').click();
  const dialog = p.locator('#save-import');
  await dialog.waitFor();
  assert.equal(new URL(p.url()).origin+new URL(p.url()).pathname,canonical);
  assert.equal(context.pages().length,1);
  const build=await p.evaluate(async()=>(await import('../shared/multiplayer/build.mjs')).CONTRACT.buildHash);
  // Give an already-saved character the incoming UUID with different content.
  await p.evaluate(async id=>{
    const s = await import('../src/fps/private-character-store.mjs');
    const bytes = await (await fetch('../assets/fps/models/quaternius-operator-female.glb')).arrayBuffer();
    const sha = await s.characterHash(bytes);
    await s.restorePrivateCharacters([{id,schema:s.PRIVATE_CHARACTER_SCHEMA,name:'Existing operator',bytes,sha256:sha,
      sourceHash:sha,created:1,updated:1,projectId:null}]);
  },seed.id);
  const restore = async overwrite=>{
    await dialog.locator('input[type=file]').setInputFiles(archive);
    if (overwrite) await dialog.locator('input[type=checkbox]').check();
    await dialog.getByRole('button',{name:'Import',exact:true}).click();
    await dialog.getByRole('button',{name:'Continue'}).waitFor();
  };
  await restore(false);
  async function recovered() {
    return p.evaluate(async incoming=>{
      const s = await import('../src/fps/private-character-store.mjs');
      const preferred = localStorage.getItem('cartridge-selected-character');
      const rows = await s.listPrivateCharacters(), restored = await s.loadPrivateCharacter(preferred);
      assertLocal(rows.length===2 && preferred!==incoming && restored.name==='Local transfer operator');
      assertLocal((await s.loadPrivateCharacter(incoming)).name==='Existing operator');
      return {id:preferred,sha:restored.sha256,sensitivity:JSON.parse(localStorage.getItem('cartridge-settings')).sensitivity,
        music:localStorage.getItem('cs-lobby-music'),unrelated:localStorage.getItem('unrelated-project')};
      function assertLocal(value){if (!value) throw Error('Expected both distinct private operators and the restored selection.');}
    },seed.id);
  }
  const first = await recovered();
  assert.equal(first.sensitivity,0.0032); assert.equal(first.sha,seed.sha); assert.equal(first.music,'off'); assert.equal(first.unrelated,null);
  await Promise.all([p.waitForNavigation({waitUntil:'domcontentloaded'}),dialog.getByRole('button',{name:'Continue'}).click()]);
  await p.locator('#menu[data-screen=solo]').waitFor();
  await p.waitForFunction(()=>document.querySelector('#character-status')?.textContent.includes('Local transfer operator') ||
      document.querySelector('#character-status')?.textContent.includes('Choose the default') ||
      document.querySelector('#fatal:not([hidden])') || document.querySelector('#loading')?.hidden);
  const loaded=await p.evaluate(()=>({status:document.querySelector('#character-status')?.textContent,
    stored:localStorage.getItem('cartridge-selected-character'),selection:document.querySelector('#player-character')?.value,
    fatal:document.querySelector('#fatal:not([hidden])')?.textContent}));
  assert.match(loaded.status,/Local transfer operator.*Saved locally/,JSON.stringify(loaded));
  assert.equal(await p.locator('#player-character').inputValue(),first.id);
  for(const screen of ['play','main']){
    await p.locator('#route-back').click();
    await p.locator('#menu[data-screen="'+screen+'"]').waitFor();
  }
  const mainOptions = p.locator('.home-nav [data-go=options]');
  await mainOptions.waitFor(); await mainOptions.click();
  await p.locator('#menu[data-screen=options]').waitFor();
  const panel = p.locator('#menu-settings');
  const transfer = panel.getByRole('button',{name:'Import local saves'});
  if (!await transfer.isVisible()) {
    const categories = panel.locator('[data-options-all]');
    if (await categories.isVisible()) await categories.click();
    await panel.locator('[data-options-category=game]').click();
  }
  await transfer.click();
  await restore(true);
  const repeated = await recovered();
  assert.equal(repeated.sensitivity,0.0015); assert.equal(repeated.id,first.id);
  // A truncated archive cannot mutate either store.
  assert(await p.evaluate(async()=>{
    const {exportLocalSaves,importLocalSaves} = await import('../ui/local-saves.mjs');
    const {file:blob} = await exportLocalSaves();
    try { await importLocalSaves(blob.slice(0,blob.size-1)); return false; } catch { return true; }
  }));
  assert.deepEqual(await recovered(),repeated);
  await p.goto(pages); await p.locator('#open-full-game').waitFor();
  assert.equal(await p.evaluate(()=>localStorage.getItem('cartridge-selected-character')),seed.id);
  assert(await p.evaluate(async()=> {
    const s=await import('../src/fps/private-character-store.mjs');
    return (await s.loadPrivateCharacter(localStorage.getItem('cartridge-selected-character'))).name==='Local transfer operator';
  }));
  const missingPreference=await p.evaluate(async unsupported=>{
    const {exportLocalSaves}=await import('../ui/local-saves.mjs');
    localStorage.setItem('cartridge-selected-character',unsupported);
    const {file,skipped}=await exportLocalSaves();
    const n=new DataView(await file.slice(0,12).arrayBuffer()).getUint32(8,true);
    const meta=JSON.parse(await file.slice(12,12+n).text());
    return {preferred:meta.settings['cartridge-selected-character']??null,skipped:skipped.length};
  },seed.unsupported);
  assert.deepEqual(missingPreference,{preferred:null,skipped:1});
  await context.close();
  // On a fresh canonical installation, merely opening the app must leave
  // device defaults available to receive the old preferences without opting in.
  const pristine=await browser.newContext();
  const clean=await pristine.newPage();
  await clean.goto(canonical+'?import=saves');
  const cleanDialog=clean.locator('#save-import');
  await cleanDialog.waitFor();
  await clean.waitForFunction(()=>document.querySelector('#loading')?.hidden);
  assert.equal(await clean.evaluate(()=>localStorage.getItem('cartridge-settings')),null);
  await cleanDialog.locator('input[type=file]').setInputFiles(archive);
  await cleanDialog.getByRole('button',{name:'Import',exact:true}).click();
  await cleanDialog.getByRole('button',{name:'Continue'}).waitFor();
  assert.equal(await clean.evaluate(()=>JSON.parse(localStorage.getItem('cartridge-settings')).sensitivity),0.0015);
  assert.equal(await clean.evaluate(()=>localStorage.getItem('cartridge-selected-character')),seed.id);
  await pristine.close();
  const legacy = await browser.newContext();
  await legacy.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true,configurable:true}));
  const installed = await legacy.newPage();
  await installed.goto(pages+'?network=internet&family=JESPERS-ROOM');
  await installed.locator('#copy-game-address').waitFor();
  assert.equal(await installed.locator('#move-address').inputValue(),canonical+'?screen=family');
  assert.equal(await installed.locator('#open-full-game').getAttribute('href'),null);
  assert(await installed.locator('#open-full-game').isHidden());
  assert.equal(legacy.pages().length,1);
  assert.deepEqual(errors,[]); assert.deepEqual(external,[]); assert.deepEqual(privatePosts,[]);
  await legacy.close();
  const report={status:'PASS',build,browser:browser.version(),transport:'Two local TLS origins, canonical production paths',
    savedBytes:'Fitted operator export loaded and selected in Solo, distinct conflicting operator preserved, SHA-256 verified',preferredIdRemapped:true,
    defaultPreservedConflicts:true,pristineDefaultsImported:true,skippedUnusableCopy:true,explicitOverwriteWorked:true,repeatedImportIdempotent:true,
    truncatedFileRejected:true,originalStillPresent:true,sameTab:true,privateDataUploaded:false,
    installedLegacyBranch:'Simulated navigator.standalone; no out-of-scope link exposed'};
  if(process.env.CS3_SAVE_EVIDENCE){await mkdir(process.env.CS3_SAVE_EVIDENCE,{recursive:true});await writeFile(join(process.env.CS3_SAVE_EVIDENCE,'local-saves.json'),JSON.stringify(report,null,2)+'\n');}
  console.log(JSON.stringify(report));
} finally { await browser?.close(); await fixture.close(); await rm(dir,{recursive:true,force:true}); }
