import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium, webkit} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';
import {CONTRACT} from '../shared/multiplayer/build.mjs';

// Retargeting can give the synthesized click a different pointer ID in WebKit.
// Use the shipping presenter and trusted input, without loading the game world.
const files = new Map();
for (const name of ['bonus-hud.mjs', 'bonuses.mjs']) {
  files.set('/' + name, await readFile(new URL('../src/fps/' + name, import.meta.url), 'utf8'));
}
const entry = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  #look { position:fixed; inset:0 }
  #bonus-controls { position:relative; pointer-events:none }
  button { width:80px; height:48px; pointer-events:auto }
  button:disabled { pointer-events:none }
</style>
<div id="look"></div><div id="bonus-controls"></div>
<script type="module">
  import {BonusHud} from './bonus-hud.mjs';
  const root = document.querySelector('#bonus-controls');
  window.uses = [];
  const presenter = new BonusHud(root, {hudMode:'clean'}, slot => uses.push(slot));
  const game = {phase:'active', state:{time:1}, player:{alive:true, bonus:{charges:{uav:1}, progress:3}}};
  window.ready = value => {
    game.player.bonus.charges.uav = Number(value);
    presenter.update(game, false, 'touch');
  };
  document.querySelector('#look').addEventListener('pointerdown', () => ready(true));
  ready(true);
</script>`;

async function open(page) {
  await page.route('**/*', route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/') return route.fulfill({contentType:'text/html', body:entry});
    if (files.has(path)) return route.fulfill({contentType:'text/javascript', body:files.get(path)});
    return route.abort();
  });
  await page.goto('http://hud.test/');
  return page.getByRole('button', {name:/^UAV/, includeHidden:true});
}

for (const [name, engine, executablePath] of [
  ['WebKit', webkit, process.env.WEBKIT_PATH],
  ['Chromium', chromium, process.env.CHROMIUM_PATH]
]) {
  const browser = await engine.launch({executablePath});
  try {
    const touch = await browser.newPage({hasTouch:true, isMobile:true, viewport:{width:844, height:390}});
    const uav = await open(touch);
    await uav.tap();
    assert.deepEqual(await touch.evaluate(() => uses), [1], name + ' fresh tap');
    await touch.evaluate(() => ready(false));
    const box = await uav.boundingBox();
    // The disabled slot passes this contact to look, which makes the slot ready.
    await touch.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    assert(await uav.isEnabled());
    assert.deepEqual(await touch.evaluate(() => uses), [1], name + ' stale contact');
    await uav.tap();
    assert.deepEqual(await touch.evaluate(() => uses), [1, 1], name + ' fresh tap after rearming');
    await touch.close();

    const desktop = await browser.newPage();
    const button = await open(desktop);
    await button.click();
    await button.press('Enter');
    await button.press('Space');
    assert.deepEqual(await desktop.evaluate(() => uses), [1, 1, 1], name + ' mouse and keyboard');
    console.log(JSON.stringify({browser:name, version:browser.version(), build:CONTRACT.buildHash,
      freshTouch:true, staleLookContactIgnored:true, freshTouchAfterRearming:true, mouse:true, enter:true, space:true}));
  } finally {
    await browser.close();
  }
}
