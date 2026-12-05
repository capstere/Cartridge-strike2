// Render the shipped world both with and without its transient HE meshes at the
// exact same simulation time. Read pixels only in this separate visual pass.
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const {chromium} = await import(
  process.env.PLAYWRIGHT_CORE
    ? pathToFileURL(process.env.PLAYWRIGHT_CORE).href
    : '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs'
);
const origin = process.env.FPS_TEST_ORIGIN || 'http://127.0.0.1:8765';
const out = resolve(process.env.CS3_COMBAT_OUTPUT || 'test-results/combat-polish');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: [
    '--ozone-platform=headless',
    '--use-gl=angle',
    '--use-angle=gl-egl',
    '--enable-gpu',
    '--disable-software-rasterizer'
  ]
});
const report = {
  method:
    'Same-time paired world framebuffer readback, changing only HE mesh layer masks. Coverage counts visible changed pixels and does not count occluded fragment work.',
  profiles: [],
  errors: []
};
const scenarios = [
  {name: 'office', camera: [42, 0, 6.3, -Math.PI / 2, 0], distance: 4.2},
  {name: 'near', camera: [42, 0, 6.3, -Math.PI / 2, 0], distance: 1.55},
  {name: 'cargo-lift', camera: [-20.541, 0, -30.03999, Math.PI, -0.1], distance: 4.4},
  {name: 'reduced-flash-motion', camera: [42, 0, 6.3, -Math.PI / 2, 0], distance: 4.2, reduced: true},
  {name: 'behind-cover', camera: [-20.541, 0, -30.03999, Math.PI / 2, 0], behind: true},
  {name: 'tavern-roof', camera: [-19.5, 3.4, 18.5, 0, -0.16], distance: 4.0, above: true},
  {name: 'below-tavern-roof', camera: [-19.5, 0, 18.5, 0, 0.62], below: true}
];
async function setup() {
  const f = __fps;
  f.stopFrameLoop();
  f.start('analysts', {mode: 'endless', firefight: false, wanderers: false, botFire: false, loadout: 'smg'});
  const g = f.game,
    r = f.renderer,
    p = g.player;
  g.warmupRemaining = 0;
  g.state.phase = 'active';
  for (const a of g.actors) if (a !== p) a.bot = null;
  r.adaptiveResolution.update = () => false;
  const gl = r.renderer.getContext(),
    buffer = [gl.drawingBufferWidth, gl.drawingBufferHeight];
  const frames = Array.from({length: 3}, () => new Uint8Array(buffer[0] * buffer[1] * 4));
  function read(into) {
    // Freeze transforms, water and scenery uniforms once per simulation phase.
    // Re-running the whole Meltem scene update would introduce unrelated motion.
    const gpu = r.renderer,
      previous = gpu.autoClear;
    try {
      gpu.autoClear = true;
      r.nativeRender(r.scene, r.camera);
      gl.readPixels(0, 0, ...buffer, gl.RGBA, gl.UNSIGNED_BYTE, into);
    } finally {
      gpu.autoClear = previous;
    }
  }
  window.landmark = {f, g, p, r, gl, buffer, frames, read};
  const {CONTRACT} = await import(new URL('../shared/multiplayer/build.mjs', location.href));
  return {
    build: CONTRACT.buildHash,
    protocol: CONTRACT.protocolVersion,
    buffer,
    quality: f.settings.graphics,
    level: f.world.project.name,
    gpu: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
  };
}
function stage(scenario) {
  const {f, g, p, r} = landmark,
    [x, y, z, yaw, pitch] = scenario.camera;
  g.state.time += 4;
  r.resetTransient();
  g.update(1 / 60, {yaw, pitch});
  g.drainEvents();
  Object.assign(p, {x, y, z, yaw, pitch});
  f.settings.reducedFlash = !!scenario.reduced;
  f.settings.reducedMotion = !!scenario.reduced;
  f.render();
  const head = {x, y: y + 1.55, z},
    forward = {x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw)};
  const hit = g.world.raycast(head, forward, 25),
    dist = scenario.behind ? (hit?.distance ?? NaN) + 2.4 : scenario.distance;
  const pos = scenario.below
    ? {x, y: 3.72, z: z - 0.85}
    : {x: x + forward.x * dist, y: y + (scenario.above ? 0.38 : 1.49), z: z + forward.z * dist};
  if (!Number.isFinite(pos.x)) throw Error('Missing cover for ' + scenario.name);
  landmark.origin = g.state.time;
  landmark.pos = pos;
  g.detonateGrenade({type: 'he', ownerId: p.id, id: scenario.name, ...pos});
  const accepted = g.drainEvents().filter((e) => e.type === 'he');
  if (accepted.length !== 1) throw Error('Expected one accepted detonation');
  r.events(accepted, g);
  r.render(g, p, 0);
  const admittedInstances =
    r.combatVisuals.he?.mesh.geometry.instanceCount ?? r.combatVisuals.geo.instanceCount;
  if (!admittedInstances) throw Error('HE missing from presenter in ' + scenario.name);
  return {
    acceptedSerial: accepted[0].serial,
    admittedInstances,
    camera: scenario.camera,
    source: pos,
    wall: hit ? {id: hit.id, distance: hit.distance, material: hit.material} : null,
    groundedAt: g.world.groundHeight?.(x, z, y),
    reducedFlash: f.settings.reducedFlash,
    reducedMotion: f.settings.reducedMotion
  };
}
function diff(time) {
  const {g, r, p, frames, read, buffer, origin} = landmark;
  g.state.time = origin + time;
  r.render(g, p, 0);
  r.render(g, p, 0);
  const models = [
    r.combatVisuals.mesh,
    r.combatVisuals.he?.mesh,
    ...r.effects.filter((e) => e.billboard).map((e) => e.mesh)
  ].filter(Boolean);
  const masks = models.map((m) => m.layers.mask);
  try {
    for (const node of models) node.layers.mask = 0;
    read(frames[0]);
    read(frames[2]);
  } finally {
    models.forEach((node, i) => {
      node.layers.mask = masks[i];
    });
  }
  read(frames[1]);
  r.render(g, p, 0); // Restore the complete player frame for the screenshot.
  if (frames[0].some((value, i) => value !== frames[2][i]))
    throw Error('World changed during hidden/hidden control');
  const [a, b] = frames,
    n = a.length / 4;
  let visible = 0,
    strong = 0,
    bright = 0,
    dark = 0,
    delta = 0;
  for (let i = 0; i < a.length; i += 4) {
    const d = [b[i] - a[i], b[i + 1] - a[i + 1], b[i + 2] - a[i + 2]],
      abs = Math.max(...d.map(Math.abs)),
      lum = 0.2126 * d[0] + 0.7152 * d[1] + 0.0722 * d[2];
    if (abs > 8) visible++;
    if (abs > 32) strong++;
    if (lum > 12) bright++;
    if (lum < -12) dark++;
    delta += Math.abs(lum);
  }
  return {
    age: time,
    activeInstances: r.combatVisuals.he?.mesh.geometry.instanceCount ?? r.combatVisuals.geo.instanceCount,
    hiddenControlDifferentPixels: 0,
    buffer,
    changedOver8: visible,
    changedOver32: strong,
    brighter: bright,
    darker: dark,
    meanAbsLumaDelta: +(delta / n).toFixed(3),
    visibleFraction: +(visible / n).toFixed(5)
  };
}
try {
  await mkdir(out, {recursive: true});
  for (const map of ['floor5-prepared', 'meltem']) {
    const ctx = await browser.newContext({
      viewport: {width: 844, height: 390},
      screen: {width: 844, height: 390},
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 1
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => report.errors.push(e.message));
    await page.addInitScript(() =>
      localStorage.setItem(
        'cartridge-settings',
        JSON.stringify({
          graphics: 'low',
          dynamicResolution: false,
          mobileAutoFire: false,
          volume: 0,
          hudMode: 'clean'
        })
      )
    );
    await page.goto(origin + '/fps/?test&screen=solo&seed=42&level=' + map, {waitUntil: 'domcontentloaded'});
    await page.waitForFunction(() => window.__fps || !document.querySelector('#fatal').hidden, null, {
      timeout: 160000
    });
    assert(await page.locator('#fatal').isHidden());
    const row = {map, ...(await page.evaluate(setup)), scenes: []};
    report.profiles.push(row);
    assert.match(row.gpu, /V3D/);
    for (const s of scenarios.filter((s) => (map === 'meltem' ? s.above || s.below : !s.above && !s.below))) {
      const entry = {name: s.name, ...(await page.evaluate(stage, s)), phases: []};
      row.scenes.push(entry);
      for (const time of [0, 0.2, 0.6, 1.5, 2.4]) {
        entry.phases.push(await page.evaluate(diff, time));
        if (time === 0.2 || time === 0.6)
          await page.screenshot({path: join(out, s.name + '-' + Math.round(time * 1000) + '.png')});
      }
      assert.equal(entry.phases.at(-1).activeInstances, 0, 'Transient instances after fade in ' + s.name);
      assert.equal(entry.phases.at(-1).changedOver8, 0, 'Transient visible after fade in ' + s.name);
      if (!s.below && !s.behind)
        assert(
          entry.phases.some((p) => p.changedOver8 > 0),
          'HE not visible in ' + s.name
        );
    }
    await ctx.close();
  }
  assert.deepEqual(report.errors, []);
} finally {
  await writeFile(join(out, 'landmarks.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
}
