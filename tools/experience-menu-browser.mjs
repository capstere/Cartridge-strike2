import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';
import '../server/register-shared.mjs';
import {CONTRACT} from '../shared/multiplayer/build.mjs';
const {createLocalServer}=await import('../server/local-server.mjs');

const local=await createLocalServer({port:0});
const output=process.env.CS3X_BROWSER_OUTPUT||'test-results/experience-menu';
await mkdir(output,{recursive:true});
const angle=process.env.FPS_NETWORK_ANGLE||(process.platform==='darwin'?'metal':'swiftshader');
const native=process.env.CHROMIUM_PATH;
const browser=await chromium.launch({executablePath:native,channel:native?undefined:'chromium',
  args:['--use-angle='+angle,'--disable-renderer-backgrounding','--disable-background-timer-throttling',
    ...(angle==='swiftshader'?['--enable-unsafe-swiftshader']:[])]});
const report={build:CONTRACT.buildHash,protocol:CONTRACT.protocolVersion,browser:browser.version(),platform:process.platform,
  viewport:{width:1366,height:768},errors:[],observations:[]};
const page=await browser.newPage({viewport:report.viewport,deviceScaleFactor:.75,locale:'sv-SE'});
page.on('pageerror',error=>report.errors.push(error.message));
page.setDefaultTimeout(60000);
const screen=name=>page.locator('[data-panel='+name+']');
const back=page.locator('#route-back');
try{
  await page.goto(local.url+'/',{waitUntil:'domcontentloaded'});
  await screen('main').waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  assert.equal(await screen('main').locator('.home-nav button').count(),3);
  for(let i=0;i<30;i++){
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
    await screen('profile').waitFor();
    await page.keyboard.press('Escape');
    await screen('main').waitFor();
    await screen('main').getByRole('button',{name:'Options',exact:true}).click();
    await page.locator('#mm-settings').waitFor();
    await back.click();
    await screen('main').waitFor();
  }
  report.observations.push('Thirty Sign in and Options cycles returned to one semantic parent.');
  await screen('main').getByRole('button',{name:'Loadout',exact:true}).click();
  await screen('classes').getByRole('button',{name:'Outfits',exact:true}).click();
  await screen('outfits').getByRole('button',{name:'Classes',exact:true}).click();
  assert(await page.locator('#locked-class-slots [data-class-id=custom-5]').isHidden());
  await back.click();await screen('main').waitFor();
  await screen('main').getByRole('button',{name:'Play',exact:true}).click();
  await screen('play').getByRole('button',{name:/With friends/}).click();
  await screen('friends').waitFor();
  assert.match(await screen('friends').locator('.route-card').first().innerText(),/^Family room/);
  assert.equal(await page.getByText('Public matches',{exact:true}).count(),0);
  await back.click();
  await screen('play').getByRole('button',{name:/Solo/}).click();
  const mode=page.locator('#game-mode');
  for(const [id,format,objective] of [['classic',/5 vs 5/,/bomb/],['ffa',/7 opponents/,/point per elimination/],
    ['dom',/5 vs 5/,/capture/],['classic',/5 vs 5/,/bomb/],['endless',/5 vs 5/,/respawn/i]]){
    await mode.selectOption(id,{force:true});
    assert.match(await page.locator('#solo-format').textContent(),format);
    assert.match(await page.locator('#lb-objective').textContent(),objective);
    assert.equal(await page.locator('.solo-roster').isHidden(),id==='ffa');
  }
  await page.locator('.map-tile').click();
  await screen('maps').waitFor();await back.click();
  await page.locator('#setup-title').waitFor();
  assert.equal(await mode.inputValue(),'endless');
  assert.equal(await page.evaluate(()=>document.activeElement.classList.contains('map-tile')),true);
  await page.locator('#solo-class').selectOption('scout');
  // Observe the actual GPU step through ordinary menu deployment. A healthy
  // spawn prepares the shader but never composites an injury over the image.
  await page.evaluate(async () => {
    const {InjuryComposite} = await import(new URL('../src/fps/injury-composite.mjs', location.href));
    window.injuryDraws = {prepare: 0, render: 0};
    for (const method of ['prepare', 'render']) {
      const original = InjuryComposite.prototype[method];
      InjuryComposite.prototype[method] = function (...args) {
        window.injuryDraws[method]++;
        return original.apply(this, args);
      };
    }
  });
  await page.locator('#start').click();
  await page.locator('#cs-loading').waitFor({state:'hidden',timeout:120000});
  const injury = await page.evaluate(() => window.injuryDraws);
  assert(injury.prepare > 0, 'The deployment must prepare the injury shader.');
  assert.equal(injury.render, 0, 'A full-health spawn must use direct color output.');
  await page.waitForFunction(()=>/scout rifle/i.test(document.querySelector('#weapon-name').textContent)&&
    document.pointerLockElement===document.querySelector('#game'),null,{timeout:60000});
  assert(await page.locator('#pause').isHidden());
  assert.equal(await page.locator('#csl-deploy').count(),0);
  await page.waitForFunction(()=>document.querySelector('#deployment-countdown').hidden);
  await page.screenshot({path:join(output,'solo.jpg'),type:'jpeg',quality:79});
  await page.keyboard.press('Escape');
  await page.locator('#pause-main').waitFor();
  assert.equal(await page.locator('#pause-main button').count(),3);
  await page.locator('#pause-options').click();
  await page.keyboard.press('Escape');
  await page.locator('#pause-main').waitFor();
  report.observations.push('Loadout, mode summary, map focus, single Start with Scout and pointer lock, and Pause Options returned through mounted routes.');
  assert.deepEqual(report.errors,[]);
  report.status='PASS';
} finally{
  await writeFile(join(output,'browser.json'),JSON.stringify(report,null,2)+'\n');
  await browser.close();
  await local.close();
}
