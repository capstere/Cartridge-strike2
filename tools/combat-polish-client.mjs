// Run against a local static checkout. PLAYWRIGHT_CORE may point to a shared pinned installation.
// Time complete rendered client frames. Capture explicitly clocked gameplay in a separate pass.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir, writeFile, mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const {chromium} = await import(
  process.env.PLAYWRIGHT_CORE
    ? pathToFileURL(process.env.PLAYWRIGHT_CORE).href
    : '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs'
);
const root = resolve(process.env.CS3_SOURCE_ROOT || '.');
const origin = process.env.FPS_TEST_ORIGIN || 'http://127.0.0.1:8765';
const output = resolve(process.env.CS3_COMBAT_OUTPUT || 'test-results/combat-polish');
const revision = execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], {encoding: 'utf8'}).trim();
const expectedBuild = JSON.parse(
  execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      "import {CONTRACT} from './shared/multiplayer/build.mjs';console.log(JSON.stringify(CONTRACT.buildHash));"
    ],
    {cwd: root, encoding: 'utf8'}
  )
);
const profiles = [
  {name: 'touch-low', touch: true, quality: 'low', width: 844, height: 390},
  {name: 'desktop-standard', touch: false, quality: 'standard', width: 960, height: 540}
];
const report = {
  revision,
  build: expectedBuild,
  utc: new Date().toISOString(),
  hardware: 'Raspberry Pi 5',
  seed: 42,
  mode: 'Solo Endless',
  stepSeconds: 1 / 30,
  profiles: [],
  errors: []
};
await mkdir(output, {recursive: true});
const save = () => writeFile(join(output, 'measurements.json'), JSON.stringify(report, null, 2) + '\n');
function distribution(values) {
  const sorted = [...values].sort((a, b) => a - b),
    q = (f) => Number(sorted[Math.ceil(sorted.length * f) - 1].toFixed(2));
  return {
    n: values.length,
    p50: q(0.5),
    p95: q(0.95),
    p99: q(0.99),
    max: q(1),
    over50: sorted.filter((n) => n > 50).length
  };
}
async function prepare() {
  const f = window.__fps,
    r = f.renderer,
    gpu = r.renderer,
    gl = gpu.getContext();
  f.stopFrameLoop();
  f.start('analysts', {mode: 'endless', firefight: false, wanderers: false, botFire: false, loadout: 'smg'});
  // The test hook serializes a diagnostic game snapshot after every step. Suppress only that copy.
  f.snapshot = () => {};
  const g = f.game,
    p = g.player;
  g.warmupRemaining = 0;
  g.state.phase = 'active';
  for (const a of g.actors) if (a !== p) a.bot = null;
  Object.assign(p, {x: 42, y: 0, z: 6.3, yaw: -Math.PI / 2, pitch: 0, onGround: true, vy: 0});
  const view = {yaw: p.yaw, pitch: p.pitch};
  const stages = [],
    began = performance.now();
  await r.prepareSpawnFrame(g, new AbortController().signal, (stage) =>
    stages.push([stage, +(performance.now() - began).toFixed(1)])
  );
  const readyTime = performance.now(),
    info = gpu.info;
  // Count driver allocations after readiness as well as Three's retained totals.
  // These infrequent calls avoid per-draw instrumentation in the timing loop.
  const allocations = {linkedPrograms: 0, createdBuffers: 0, createdTextures: 0};
  for (const [name, counter] of [
    ['linkProgram', 'linkedPrograms'],
    ['createBuffer', 'createdBuffers'],
    ['createTexture', 'createdTextures']
  ]) {
    const original = gl[name];
    gl[name] = function (...args) {
      allocations[counter]++;
      return original.apply(this, args);
    };
  }
  const events = {};
  const consume = r.events.bind(r);
  r.events = (batch, ...args) => {
    for (const e of batch) {
      const key = e.type === 'shot' ? e.type + '-' + e.weapon : e.type;
      events[key] = (events[key] || 0) + 1;
    }
    return consume(batch, ...args);
  };
  // Aim along the unobstructed eye-height ray, leaving a gap before the wall. Fixed point for both revisions.
  const sight = g.world.raycast({x: p.x, y: 1.55, z: p.z}, {x: 1, y: 0, z: 0}, 12);
  const range = Math.min(7, Math.max(1.3, (sight?.distance ?? 10) - 0.85));
  const pos = {x: p.x + range, y: 1.52, z: p.z};
  function burst(count) {
    for (let i = 0; i < count; i++) {
      const z = pos.z + (count === 1 ? 0 : ((i % 4) - 1.5) * 0.53),
        y = pos.y + (i % 2) * 0.14;
      g.detonateGrenade({id: 'measurement-' + i, type: 'he', ownerId: p.id, x: pos.x, y, z});
    }
  }
  function step(fire = false, dt = 1 / 30) {
    f.step({...view, fire}, dt);
  }
  function equipKnife() {
    if (p.weapon === 'knife') return;
    if (!g.select('1') || !f.tactical.cycleWeapon() || !f.tactical.cycleWeapon() || p.weapon !== 'knife')
      throw Error('WEAPON did not cycle primary → pistol → knife');
  }
  function resources() {
    return {
      draws: info.render.calls,
      triangles: info.render.triangles,
      programs: info.programs.length,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      ...allocations,
      voices: f.audio.active.size,
      legacy: r.effects.length,
      combat: r.combatVisuals.geo.instanceCount,
      heBursts: r.combatVisuals.he?.activeCount ?? 0,
      heInstances: r.combatVisuals.he?.mesh.geometry.instanceCount ?? 0
    };
  }
  window.combatProbe = {f, r, g, p, burst, step, equipKnife, resources, events, pos, view};
  const {CONTRACT} = await import(new URL('../shared/multiplayer/build.mjs', location.href));
  return {
    build: CONTRACT.buildHash,
    protocol: CONTRACT.protocolVersion,
    graphics: f.settings.graphics,
    mobile: f.mobile.enabled,
    autoFire: f.settings.mobileAutoFire,
    reducedFlash: f.settings.reducedFlash,
    viewport: [innerWidth, innerHeight],
    buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
    pixelRatio: gpu.getPixelRatio(),
    fov: r.camera.fov,
    gpu: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
    player: [p.x, p.y, p.z, p.yaw, p.pitch],
    grenade: pos,
    wallDistance: sight?.distance ?? null,
    actors: g.actors.length,
    preparationMs: +(readyTime - began).toFixed(1),
    stages,
    prepared: r.spawnFramePrepared,
    resources: resources()
  };
}
function timedWindow({action, length, dt = 1 / 30}) {
  const {r, p, g, burst, step, resources, events} = combatProbe;
  const idle = resources(),
    peak = {...idle},
    times = [],
    submit = [],
    before = {...events};
  let stamp,
    frame = 0;
  return new Promise((resolve, reject) => {
    function tick(now) {
      try {
        if (stamp !== undefined) times.push(+(now - stamp).toFixed(2));
        if (frame === length) {
          resolve({
            times,
            submit,
            initial: idle,
            peak,
            final: resources(),
            events: Object.fromEntries(
              Object.entries(events)
                .map(([k, v]) => [k, v - (before[k] || 0)])
                .filter(([, v]) => v)
            ),
            hp: p.hp,
            phase: g.phase,
            contextLost: r.renderer.getContext().isContextLost()
          });
          return;
        }
        stamp = now;
        const start = performance.now();
        if (frame === 0 && (action === 'he' || action === 'four' || action === 'saturate'))
          burst(action === 'he' ? 1 : action === 'four' ? 4 : 12);
        step(frame === 0 && action === 'knife', dt);
        submit.push(+(performance.now() - start).toFixed(2));
        for (const [key, value] of Object.entries(resources())) peak[key] = Math.max(peak[key], value);
        frame++;
        requestAnimationFrame(tick);
      } catch (error) {
        reject(error);
      }
    }
    requestAnimationFrame(tick);
  });
}
async function measure(page, row) {
  const sequence = [
    ['idle', 'warmup', 24],
    ['he', 'first', 52]
  ];
  for (let n = 0; n < 4; n++)
    for (const action of ['idle', 'he', 'four']) sequence.push([action, 'warm', 52]);
  sequence.push(['saturate', 'stress', 64], ['saturate', 'stress', 64]);
  const samples = [];
  async function window(action, kind, length) {
    const result = await page.evaluate(timedWindow, {action, length});
    assert(!result.contextLost && result.hp > 0 && result.phase === 'active');
    if (action === 'he' || action === 'four' || action === 'saturate')
      assert.equal(result.events.he, action === 'he' ? 1 : action === 'four' ? 4 : 12);
    if (action === 'knife') assert.equal(result.events['shot-knife'], 1);
    const active = (s) => s.legacy + s.combat + s.heInstances;
    assert.equal(active(result.initial), 0, 'Previous transient leaked into ' + kind + '-' + action);
    if (['he', 'four', 'saturate'].includes(action)) {
      assert(active(result.peak) > 0, 'Confirmed detonation was not admitted');
      // Fixed washout on both versions. Candidate smoke lasts longer than the 52 sampled frames.
      const recovery = await page.evaluate(timedWindow, {action: 'idle', length: 24});
      assert.equal(active(recovery.final), 0, 'Transient survived its recovery window');
      result.recovered = recovery.final;
    }
    samples.push({action, kind, ...result});
  }
  for (const s of sequence) await window(...s);
  await page.evaluate(() => combatProbe.equipKnife());
  await window('idle', 'after-selection', 24);
  await window('knife', 'first', 32);
  for (let n = 0; n < 4; n++) await window('knife', 'warm', 32);
  row.timing = {};
  for (const key of new Set(samples.map((s) => s.kind + '-' + s.action))) {
    const group = samples.filter((s) => s.kind + '-' + s.action === key);
    const max = {...group[0].peak};
    for (const s of group) for (const k of Object.keys(max)) max[k] = Math.max(max[k], s.peak[k]);
    row.timing[key] = {
      frames: distribution(group.flatMap((s) => s.times)),
      cpuSubmit: distribution(group.flatMap((s) => s.submit)),
      peak: max,
      idleAfter: group.at(-1).recovered ?? group.at(-1).final,
      individualP95: group.map((s) => distribution(s.times).p95)
    };
  }
  row.reset = await page.evaluate(() => {
    const h = combatProbe;
    h.r.resetTransient();
    h.f.render();
    return h.resources();
  });
  await writeFile(join(output, row.profile.name + '-samples.json'), JSON.stringify(samples) + '\n');
}
// Match a late smoke frame to the same world draw with only its HE mesh masked.
// This diagnostic runs separately from first-use and warm action measurements.
async function lateSmokeControl() {
  const {f, g, p, r, pos, resources} = combatProbe;
  const gl = r.renderer.getContext(),
    ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const he = r.combatVisuals.he.mesh,
    mask = he.layers.mask;
  g.state.time += 1;
  g.detonateGrenade({type: 'he', id: 'late-smoke-control', ownerId: p.id, ...pos});
  r.events(g.drainEvents(), g);
  g.state.time += 38 / 30;
  f.render();
  if (!r.combatVisuals.he.activeCount) throw Error('Expected live smoke for masked-draw control');
  const next = () => new Promise(requestAnimationFrame),
    runs = [];
  try {
    for (let pair = 0; pair < 4; pair++)
      for (const visible of pair % 2 ? [false, true] : [true, false]) {
        he.layers.mask = visible ? mask : 0;
        for (let warm = 0; warm < 3; warm++) {
          await next();
          f.render();
        }
        let previous = await next();
        const times = [],
          cpu = [],
          queries = [];
        for (let i = 0; i < 16; i++) {
          const query = ext && gl.createQuery();
          if (query) {
            gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
            queries.push(query);
          }
          const began = performance.now();
          f.render();
          cpu.push(+(performance.now() - began).toFixed(2));
          if (query) gl.endQuery(ext.TIME_ELAPSED_EXT);
          const stamp = await next();
          times.push(+(stamp - previous).toFixed(2));
          previous = stamp;
        }
        const gpu = [];
        if (ext) {
          for (const query of queries) {
            for (
              let waits = 0;
              waits < 60 && !gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE);
              waits++
            )
              await next();
            if (
              gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE) &&
              !gl.getParameter(ext.GPU_DISJOINT_EXT)
            )
              gpu.push(+(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6).toFixed(3));
            gl.deleteQuery(query);
          }
        }
        runs.push({pair, visible, frames: times, cpu, gpu, resources: resources()});
      }
  } finally {
    he.layers.mask = mask;
  }
  return {simulationAgeSeconds: 38 / 30, hardwareGpuTimer: !!ext, runs};
}
// Exercise the real Solo restart path after recordings so artifacts are unaffected.
function roundRecovery() {
  const {f, r, pos, resources} = combatProbe;
  const start = () => {
    f.start('analysts', {
      mode: 'endless',
      firefight: false,
      wanderers: false,
      botFire: false,
      loadout: 'smg'
    });
    const g = f.game;
    g.warmupRemaining = 0;
    g.state.phase = 'active';
    for (const actor of g.actors) if (actor !== g.player) actor.bot = null;
    Object.assign(g.player, {x: 42, y: 0, z: 6.3, yaw: -Math.PI / 2, pitch: 0, onGround: true});
    f.step({yaw: g.player.yaw, pitch: 0}, 1 / 30);
    return g;
  };
  const repetitions = [];
  for (let n = 0; n < 3; n++) {
    const g = start();
    const before = resources();
    for (let i = 0; i < 12; i++) g.detonateGrenade({type: 'he', ownerId: g.player.id, id: i, ...pos});
    f.step({yaw: g.player.yaw, pitch: 0}, 1 / 30);
    const peak = resources();
    start();
    const reset = resources();
    repetitions.push({before, peak, reset});
    if (reset.legacy || reset.combat || reset.heBursts || reset.heInstances)
      throw Error('Active particles after restart');
  }
  return repetitions;
}
async function movie(page, row) {
  const dir = await mkdtemp(join(tmpdir(), 'cs3-combat-frames-')),
    fps = 20;
  try {
    await page.evaluate(() => {
      const {g, p, r, step} = combatProbe;
      r.resetTransient();
      g.select('1');
      Object.assign(p, {hp: 100, armor: 0});
      for (let i = 0; i < 12; i++) step();
    });
    const selectors = [],
      marks = [];
    for (let frame = 0; frame < 110; frame++) {
      const state = await page.evaluate(
        ({frame, fps}) => {
          const {p, f, burst, step, resources} = combatProbe;
          if (frame === 9) burst(1);
          if (frame === 55 || frame === 66) f.tactical.cycleWeapon();
          step(frame === 81 || frame === 95, 1 / fps);
          return {weapon: p.weapon, ...resources()};
        },
        {frame, fps}
      );
      if ([0, 55, 66, 79, 81, 89, 109].includes(frame)) selectors.push([frame, state.weapon]);
      if ([9, 13, 21, 39, 51].includes(frame)) marks.push({frame, seconds: (frame - 9) / fps, ...state});
      await page.screenshot({
        path: join(dir, String(frame).padStart(3, '0') + '.png'),
        animations: 'allow',
        timeout: 45000
      });
    }
    assert.equal(selectors.at(-1)[1], 'knife');
    const filename = row.profile.name + '.mp4';
    execFileSync('ffmpeg', [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-framerate',
      String(fps),
      '-i',
      join(dir, '%03d.png'),
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '16',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      join(output, filename)
    ]);
    row.clip = {filename, simulationFrames: 110, captureFps: fps, selection: selectors, heLandmarks: marks};
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
}
for (const profile of profiles.filter(
  (p) => !process.env.CS3_COMBAT_PROFILE || p.name === process.env.CS3_COMBAT_PROFILE
)) {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: [
      '--ozone-platform=headless',
      '--use-gl=angle',
      '--use-angle=gl-egl',
      '--enable-gpu',
      '--disable-software-rasterizer',
      '--autoplay-policy=no-user-gesture-required'
    ]
  });
  try {
    report.browser = browser.version();
    const {touch, width, height, quality} = profile;
    const ctx = await browser.newContext({
      viewport: {width, height},
      screen: {width, height},
      isMobile: touch,
      hasTouch: touch,
      deviceScaleFactor: 1
    });
    const page = await ctx.newPage();
    page.on('pageerror', (err) => report.errors.push(err.message));
    await page.addInitScript(
      (quality) =>
        localStorage.setItem(
          'cartridge-settings',
          JSON.stringify({
            graphics: quality,
            dynamicResolution: false,
            hudMode: 'clean',
            mobileAutoFire: false,
            volume: 0.28,
            radioVoice: false,
            reducedFlash: false
          })
        ),
      quality
    );
    const entry = new URL('/fps/?test&screen=solo&level=floor5-prepared&seed=42', origin);
    await page.goto(entry.href, {waitUntil: 'domcontentloaded'});
    await page.waitForFunction(() => window.__fps || !document.querySelector('#fatal').hidden, null, {
      timeout: 160000
    });
    assert(await page.locator('#fatal').isHidden());
    const row = {
      profile,
      loadMs: await page.evaluate(() => performance.now()),
      ...(await page.evaluate(prepare))
    };
    assert.match(row.gpu, /V3D/);
    assert.equal(row.build, expectedBuild);
    assert.equal(row.graphics, quality);
    assert.equal(row.mobile, touch);
    assert(row.prepared);
    report.profiles.push(row);
    await save();
    console.log(profile.name, JSON.stringify(row));
    await page.evaluate(async () => {
      await __fps.audio.unlock();
    });
    if (process.argv.includes('--late-smoke')) {
      row.counterfactual = await page.evaluate(lateSmokeControl);
      await save();
      await ctx.close();
      continue;
    }
    if (!process.argv.includes('--media-only')) {
      await measure(page, row);
      await save();
      console.log(
        profile.name,
        'timed',
        Object.fromEntries(Object.entries(row.timing).map(([k, s]) => [k, s.frames]))
      );
    }
    if (!process.argv.includes('--timing-only')) {
      await movie(page, row);
      await save();
      console.log(profile.name, 'captured');
    }
    row.roundRecovery = await page.evaluate(roundRecovery);
    await save();
    await ctx.close();
  } finally {
    await save();
    await browser.close();
  }
}
assert.deepEqual(report.errors, []);
