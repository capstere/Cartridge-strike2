// Record the normal gameplay Web Audio output. The private fixture chooses a clear lane
// and aligned listener and logs events without replacing physics, inputs or playback.
import assert from 'node:assert/strict';
import {writeFile, mkdir} from 'node:fs/promises';
import {execFile, execFileSync} from 'node:child_process';
import {promisify} from 'node:util';
const command = promisify(execFile);
import {resolve, join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';
const [rootArg, outputArg, scenario] = process.argv.slice(2);
assert(
  rootArg && outputArg && ['desktop', 'touch', 'online'].includes(scenario),
  'Usage: node tools/movement-audio-capture.mjs <checkout> <output> desktop|touch|online'
);
const root = resolve(rootArg),
  out = resolve(outputArg);
await mkdir(out, {recursive: true});
const online = scenario === 'online',
  mobile = scenario === 'touch',
  map = mobile ? 'embruns' : 'floor5-prepared';
const {startPilotFixture} = await import(pathToFileURL(join(root, 'tools/network-pilot-fixture.mjs')));
const {enterTouchMatch, resumeDesktop} = await import(pathToFileURL(join(root, 'tools/network-browser-resume.mjs')));
const fixture = await startPilotFixture({familyRoom: true, host: '127.0.0.1', testMatch: {countdownSeconds: 1}});
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: [
    '--use-angle=gl-egl',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--disable-background-timer-throttling',
    '--autoplay-policy=no-user-gesture-required',
    ...fixture.args,
  ],
});
const report = {
  scenario,
  rootRevision: execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], {encoding: 'utf8'}).trim(),
  browser: browser.version(),
  utc: new Date().toISOString(),
  errors: [],
  takes: [],
};
const carpet = {x: 36.9236, y: 0, z: 9.12464, yaw: 0, surface: 'carpet'};
const concrete = {x: -25.5, y: 0, z: -47.5, yaw: Math.PI, surface: 'concrete'};
const metal = {x: -25.5, y: 0.4, z: 8.5, yaw: 0, surface: 'metal'};
const mark = (label) => console.log(new Date().toISOString(), label);
async function player(isTouch, roomName) {
  const ctx = await browser.newContext({
    viewport: isTouch ? {width: 844, height: 390} : {width: 960, height: 540},
    isMobile: isTouch,
    hasTouch: isTouch,
    deviceScaleFactor: 1,
    ignoreHTTPSErrors: true,
  });
  await ctx.addInitScript(() => {
    localStorage.setItem(
      'cartridge-settings',
      JSON.stringify({
        graphics: 'low',
        ambient: false,
        volume: 0.55,
        menuMusicVolume: 0,
        announcementVolume: 0,
        touchStick: 'floating',
        touchRun: 'stick',
        mode: 'endless',
      })
    );
    const orig = AudioNode.prototype.connect;
    const taps = new WeakMap();
    window.movementRecord = {taps, events: [], dispatch: [], stages: [], chunks: [], phase: 'setup'};
    AudioNode.prototype.connect = function (destination, ...args) {
      const result = orig.call(this, destination, ...args);
      if (destination === this.context.destination && !taps.has(this.context)) {
        const tap = this.context.createMediaStreamDestination();
        tap.channelCount = 2;
        orig.call(this, tap);
        taps.set(this.context, tap);
      }
      return result;
    };
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(110000);
  page.on('pageerror', (err) => report.errors.push(err.message));
  if (online) {
    await page.goto(fixture.origin + '/play/fps/?screen=family&test&realtime');
    await page.getByLabel('Server invite code', {exact: true}).fill(fixture.invite);
    await page.locator('[data-pilot-form] button[type=submit]').click();
    await page.locator('#network-name').fill(roomName);
    await page.locator('#network-code').fill(fixture.familyPassword);
    await page.waitForFunction(() => window.__fps?.renderer);
    await page.locator('#network-name').locator('xpath=ancestor::form').locator('button[type=submit]:visible').click();
    await page.locator('#room-ready:enabled').waitFor();
  } else {
    await page.goto(fixture.origin + '/play/fps/?screen=solo&test&realtime&seed=42&mode=endless&level=' + map);
    await page.waitForFunction(() => window.__fps?.renderer);
    const endless = page.locator('#lb-mode-seg [data-value=endless]');
    if (await endless.isVisible()) await endless.click();
    await page.locator('#start:enabled').click();
    await page.locator('#hud').waitFor();
    await page.waitForFunction(
      () => window.__fps.game.phase === 'active' && document.getElementById('deployment-countdown').hidden
    );
  }
  return page;
}
async function prepare(page, isTouch) {
  if (isTouch) {
    if (await page.locator('#resume').isVisible()) await page.locator('#resume').tap();
    await page.locator('#mobile-controls:visible').waitFor();
  } else if (await page.locator('#resume').isVisible()) await resumeDesktop(page);
  await page.evaluate(async () => {
    await __fps.audio.unlock();
    const a = __fps.audio,
      m = movementRecord;
    if (a.context.state !== 'running') throw Error('Audio context did not start');
    if (!m.taps.has(a.context)) throw Error('Missing final mix monitor');
    m.initialFallback = a.reuseStats.fallback;
    m.wire = [];
    __fps.network?.room.onMessage('events', (items) => {
      for (const e of items)
        if ((m.recording || m.auditWire) && ['step', 'jump', 'land', 'slide'].includes(e.type)) {
          m.wire.push({
            id: e.eventId,
            type: e.type,
            actor: e.actorId,
            epoch: e.controlEpoch,
            life: e.lifeId,
            tick: e.tick,
          });
          if (e.actorId === __fps.game.player.id) m.lastOwn = e;
        }
    });

    const play = a.play.bind(a),
      handle = a.handleEvent.bind(a),
      track = a.track.bind(a);
    a.handleEvent = function (e, t) {
      if (m.recording && ['step', 'jump', 'land', 'slide'].includes(e.type))
        m.dispatch.push([e.type, e.actorId, e.eventId ?? e.serial, m.phase]);
      return handle(e, t);
    };
    a.play = function (e) {
      let ev = null;
      if (m.recording && ['step', 'jump', 'land', 'slide'].includes(e.type)) {
        const g = __fps.game,
          p = g.player;
        ev = {
          type: e.type,
          actor: e.actorId,
          own: e.actorId === p.id,
          id: e.eventId ?? e.serial,
          time: e.time,
          clock: a.context.currentTime,
          phase: m.phase,
          mode: e.mode ?? null,
          surface: e.surface ?? g.world?.materialAt(e.x, e.z, e.y),
          impact: e.impactSpeed ?? null,
          x: e.x,
          y: e.y,
          z: e.z,
          life: e.lifeId ?? null,
          epoch: e.controlEpoch ?? null,
          predicted: !!e.predicted,
          voices: [],
        };
        m.events.push(ev);
      }
      m.event = ev;
      try {
        return play(e);
      } finally {
        m.event = null;
      }
    };
    a.track = function (source, channel, duration, offset) {
      if (m.event) {
        const file = [...a.reuseBuffers, ...a.buffers].find(([, v]) => v === source.buffer)?.[0] ?? 'synthesis';
        m.event.voices.push({
          file,
          gain: channel.gain.gain.value,
          rate: source.playbackRate?.value ?? null,
          at: channel.when,
          delay: channel.when - a.context.currentTime,
        });
      }
      return track(source, channel, duration, offset);
    };
    if (__fps.network) {
      // Two full clients share the same Pi GPU. Keep real 3D images, network, DOM input
      // and Web Audio live, spacing just the expensive 3D draws for this sound recording.
      const renderer = __fps.renderer,
        render = renderer.render.bind(renderer);
      renderer.renderer.setPixelRatio(0.5);
      let last = -Infinity;
      renderer.render = (...args) => {
        const now = performance.now();
        if (now - last >= 120) {
          last = now;
          return render(...args);
        }
      };
    }
    if (!__fps.network) {
      const g = __fps.game;
      g.config.botFire = false;
      g.state.zombies.length = 0;
      for (const actor of g.actors) if (actor !== g.player) actor.bot = null;
    }
    Object.defineProperty(__fps, 'liveControls', {
      configurable: true,
      get() {
        return {...__fps.input(1 / 60), yaw: m.yaw ?? __fps.game.player.yaw};
      },
    });
  });
  return page.evaluate(async () => {
    const a = __fps.audio,
      gl = __fps.renderer.renderer.getContext(),
      r = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      renderer: gl.getParameter(r.UNMASKED_RENDERER_WEBGL),
      build: (await import(new URL('../shared/multiplayer/build.mjs', location.href))).CONTRACT.buildHash,
      bank: a.reuseBuffers.size,
      movementTakes: [...a.reuseBuffers.keys()].filter((k) => k.startsWith('foley/s_')).length,
      errors: a.errors,
      master: a.master.gain.value,
      id: __fps.game.player.id,
    };
  });
}
async function begin(page) {
  await page.evaluate(() => {
    const a = __fps.audio,
      m = movementRecord;
    m.events = [];
    m.dispatch = [];
    m.wire = [];
    m.stages = [];
    m.chunks = [];
    m.start = a.context.currentTime;
    m.phase = 'ready';
    m.recording = true;
    const rec = (m.recorder = new MediaRecorder(m.taps.get(a.context).stream, {
      mimeType: 'audio/webm;codecs=opus',
      audioBitsPerSecond: 80000,
    }));
    m.end = new Promise((resolve) => {
      rec.onstop = resolve;
    });
    rec.ondataavailable = (e) => m.chunks.push(e.data);
    rec.start(200);
  });
}
async function end(page, label) {
  const d = await page.evaluate(async () => {
    const a = __fps.audio,
      m = movementRecord;
    m.recording = false;
    m.recorder.stop();
    await m.end;
    const data = new Uint8Array(await new Blob(m.chunks).arrayBuffer());
    let str = '';
    for (let i = 0; i < data.length; i += 16000) str += String.fromCharCode(...data.slice(i, i + 16000));
    return {
      b64: btoa(str),
      events: m.events,
      dispatch: m.dispatch,
      wire: m.wire,
      stages: m.stages,
      start: m.start,
      duration: a.context.currentTime - m.start,
      fallback: a.reuseStats.fallback - m.initialFallback,
    };
  });
  const file = join(out, label + '.webm');
  await writeFile(file, Buffer.from(d.b64, 'base64'));
  delete d.b64;
  const ogg = join(out, label + '.ogg');
  await command('ffmpeg', ['-loglevel', 'error', '-y', '-i', file, '-c:a', 'copy', ogg]);
  const info = JSON.parse(
    (
      await command('ffprobe', [
        '-v',
        'error',
        '-select_streams',
        'a:0',
        '-show_entries',
        'stream=channels,channel_layout,sample_rate,codec_name',
        '-of',
        'json',
        ogg,
      ])
    ).stdout
  );
  assert.equal(info.streams[0].channels, 2);
  const {stdout: pcm} = await command(
    'ffmpeg',
    ['-loglevel', 'error', '-i', ogg, '-ac', '2', '-ar', '24000', '-f', 'f32le', '-'],
    {encoding: 'buffer', maxBuffer: 24e6}
  );
  const f = new Float32Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.length / 4));
  let energy = 0,
    stereo = 0,
    peak = 0;
  for (let i = 0; i < f.length; i += 2) {
    energy += f[i] ** 2 + f[i + 1] ** 2;
    stereo += (f[i] - f[i + 1]) ** 2;
    peak = Math.max(peak, Math.abs(f[i]), Math.abs(f[i + 1]));
  }
  assert(peak > 0.005, 'recorded audiostream is silent');
  d.file = label + '.ogg';
  d.stream = {
    ...info.streams[0],
    rms: Math.sqrt(energy / f.length),
    stereoDifference: Math.sqrt(stereo / (f.length / 2)),
    peak,
  };
  await writeFile(join(out, label + '.json'), JSON.stringify(d, null, 2));
  report.takes.push({label, events: d.events.length, file: d.file, ...d.stream});
  return d;
}
async function stage(page, name, others = []) {
  await Promise.all(
    [page, ...others].map((p) =>
      p.evaluate((label) => {
        const m = movementRecord,
          g = __fps.game;
        m.phase = label;
        m.stages.push({
          label,
          at: __fps.audio.context.currentTime,
          time: g.state.time,
          x: g.player.x,
          y: g.player.y,
          z: g.player.z,
          alive: g.player.alive,
        });
      }, name)
    )
  );
}
async function waitSim(page, seconds) {
  const now = await page.evaluate(() => __fps.game.state.time);
  await page.waitForFunction((t) => __fps.game.state.time >= t, now + seconds, {timeout: 15000});
}
async function place(page, point, room, seat) {
  if (room) {
    Object.assign(seat.actor, {x: point.x, y: point.y, z: point.z, yaw: point.yaw, vy: 0, onGround: true});
  }
  await page.evaluate(
    ({point, online}) => {
      const g = __fps.game,
        m = movementRecord;
      m.yaw = point.yaw;
      if (!online) Object.assign(g.player, {x: point.x, y: point.y, z: point.z, yaw: point.yaw, vy: 0, onGround: true});
    },
    {point, online: !!room}
  );
  await page.waitForFunction(
    (p) => __fps.game?.player && Math.hypot(__fps.game.player.x - p.x, __fps.game.player.z - p.z) < 0.4,
    point,
    {timeout: 10000}
  );
}
async function inputDriver(page, isTouch) {
  if (!isTouch)
    return {
      move: async (value) => {
        if (value) {
          await page.keyboard.down('w');
          if (value > 1) await page.keyboard.down('Shift');
          else await page.keyboard.up('Shift');
        } else {
          await page.keyboard.up('Shift');
          await page.keyboard.up('w');
        }
      },
      action: async (key, down) => page.keyboard[down ? 'down' : 'up'](key === 'jump' ? 'Space' : 'Control'),
    };
  const cdp = await page.context().newCDPSession(page);
  const info = await page.evaluate(() => {
    const z = __fps.mobile.stickZone,
      r = z.getBoundingClientRect();
    return {
      x: r.x + r.width * 0.5,
      y: r.y + r.height * 0.66,
      radius: Math.max(38, Math.min(60, z.clientHeight * 0.25)),
    };
  });
  const all = new Map();
  const touch = async (type, id, v) => {
    if (v) all.set(id, {...v, id, radiusX: 2, radiusY: 2});
    else all.delete(id);
    await cdp.send('Input.dispatchTouchEvent', {type, touchPoints: [...all.values()]});
  };
  return {
    move: async (value) => {
      if (value) {
        if (!all.has(1)) await touch('touchStart', 1, {x: info.x, y: info.y});
        await touch('touchMove', 1, {x: info.x, y: info.y - info.radius * value});
      } else if (all.has(1)) await touch('touchEnd', 1, null);
    },
    action: async (key, down) => {
      if (down) {
        const b = await page
          .locator('[data-mobile-action="' + key + '"]:visible')
          .first()
          .boundingBox();
        assert(b, key);
        await touch('touchStart', 2, {x: b.x + b.width / 2, y: b.y + b.height / 2});
      } else await touch('touchEnd', 2, null);
    },
  };
}
async function accepted(distance, seat, start) {
  const end = Date.now() + 10000;
  while (seat.actor.distanceWalked - start < distance && Date.now() < end) await new Promise((r) => setTimeout(r, 15));
  assert(seat.actor.distanceWalked - start >= distance, `authority accepted less than ${distance} m`);
}
async function waitRush(seat) {
  const end = Date.now() + 2000;
  while (!(seat.actor.onGround && seat.actor.rushing && seat.actor.moving > 4.5) && Date.now() < end)
    await new Promise((r) => setTimeout(r, 4));
  assert(seat.actor.onGround && seat.actor.rushing && seat.actor.moving > 4.5, 'no physically ready slide window');
}
async function route(page, isTouch, name, point, room, seat, others = []) {
  const controls = await inputDriver(page, isTouch);
  await place(page, point, room, seat);
  await waitSim(page, 0.3);
  await Promise.all([page, ...others].map(begin));
  await stage(page, 'settled', others);
  await waitSim(page, 0.25);
  if (isTouch) {
    await stage(page, 'slow stick', others);
    await controls.move(0.38);
    await waitSim(page, 2.4);
  }
  await stage(page, 'walk', others);
  const walkStart = seat?.actor.distanceWalked;
  await controls.move(isTouch ? 0.86 : 1);
  if (room) await accepted(4, seat, walkStart);
  else await waitSim(page, 1.35);
  if (point.surface === 'metal') await page.evaluate((y) => (movementRecord.yaw = y), point.yaw + Math.PI);
  await stage(page, 'rush', others);
  const runStart = seat?.actor.distanceWalked;
  await controls.move(1.34);
  if (room) await accepted(4.5, seat, runStart);
  else await waitSim(page, 1.1);
  await controls.move(0);
  await stage(page, 'stop', others);
  await waitSim(page, 0.55);
  await stage(page, 'jump and land', others);
  await controls.action('jump', true);
  await waitSim(page, 0.12);
  await controls.action('jump', false);
  await waitSim(page, 1.15);
  await stage(page, 'rush return', others);
  await page.evaluate((y) => (movementRecord.yaw = y), point.yaw + (point.surface === 'metal' ? 0 : Math.PI));
  await controls.move(1.34);
  await waitSim(page, 0.85);
  await stage(page, 'slide', others);
  for (let tap = 0; tap < (online ? 8 : 1); tap++) {
    if (room) await waitRush(seat);
    await controls.action('crouch', true);
    await waitSim(page, 0.14);
    await controls.action('crouch', false);
    await waitSim(page, 0.25);
    if (
      !online ||
      (await page.evaluate(() =>
        movementRecord.wire.some((e) => e.type === 'slide' && e.actor === __fps.game.player.id)
      ))
    )
      break;
    await waitSim(page, 0.26);
  }
  await controls.move(0);
  await stage(page, 'settled after slide', others);
  await waitSim(page, 1.0);
  const d = await end(page, name);
  for (let i = 0; i < others.length; i++) await end(others[i], name + '-observer');
  const own = d.events.filter((e) => e.own);
  console.log(name, own.map((e) => e.type + '/' + e.mode + '/' + e.surface).join(' '));
  for (const type of ['step', 'jump', 'land', 'slide'])
    assert(
      own.some((e) => e.type === type),
      name + ': missing ' + type
    );
  assert(
    own.some((e) => e.type === 'step' && e.mode === 'rush'),
    name + ': missing rush'
  );
  assert(
    own.some((e) => e.type === 'step' && e.surface === point.surface),
    name + ': missing floor'
  );
}
try {
  if (!online) {
    const pg = await player(mobile);
    mark('Entered Solo ' + scenario);
    report.identity = await prepare(pg, mobile);
    await route(pg, mobile, 'solo-' + scenario + '-' + (mobile ? 'concrete' : 'carpet'), mobile ? concrete : carpet);
    if (mobile) await route(pg, true, 'solo-touch-metal', metal);
  } else {
    const host = await player(false, 'Runner'),
      guest = await player(true, 'Listener');
    mark('Both players entered family');
    const room = [...fixture.authority.rooms][0],
      seat = [...room.seats.values()].find((s) => s.actor.name === 'Runner') ?? [...room.seats.values()][0],
      guestSeat = [...room.seats.values()].find((s) => s !== seat);
    await host.locator('#room-mode').selectOption('tdm');
    await Promise.all([host.locator('#room-ready').click(), guest.locator('#room-ready').tap()]);
    await host.locator('#room-start').click();
    await Promise.all([host, guest].map((p) => p.locator('#hud[data-match-phase="active"]').waitFor()));
    await enterTouchMatch(guest);
    report.seats = await Promise.all([prepare(host, false), prepare(guest, true)]);
    const g = room.sim.game;
    g.config.botFire = false;
    for (const a of g.actors) if (a !== seat.actor && a !== guestSeat.actor) a.bot = null;
    const far = g.world.navigation.nodes.find(
      (n) => Math.hypot(n.x - carpet.x, n.z - carpet.z) > 50 && g.world.canOccupy(n.x, n.z, 0.26, 1.7, n.y ?? 0)
    );
    assert(far);
    await place(host, carpet, room, seat);
    await place(guest, {x: far.x, y: far.y ?? 0, z: far.z, yaw: 0}, room, guestSeat);
    await waitSim(host, 0.5);
    for (const p of [host, guest])
      await p.evaluate(() => {
        movementRecord.wire = [];
        movementRecord.auditWire = true;
      });
    for (const p of [host, guest])
      await p.evaluate(() => {
        movementRecord.fence = false;
        __fps.network.room.onMessage('movement-audit-end', () => {
          movementRecord.fence = true;
        });
      });
    const ctl = await inputDriver(host, false),
      startDistance = seat.actor.distanceWalked;
    await ctl.move(1.34);
    await accepted(4.5, seat, startDistance);
    await ctl.move(0);
    await waitSim(host, 0.5);
    room.broadcast('movement-audit-end', {}, {afterNextPatch: true});
    await Promise.all([host, guest].map((p) => p.waitForFunction(() => movementRecord.fence)));
    const getWire = (p) =>
      p.evaluate(() => {
        movementRecord.auditWire = false;
        return movementRecord.wire;
      });
    const ownWire = (await getWire(host)).filter((e) => e.actor === seat.actor.id),
      farWire = (await getWire(guest)).filter((e) => e.actor === seat.actor.id);
    assert(
      ownWire.some((e) => e.type === 'step'),
      'no local wire strides'
    );
    const farDistance = Math.hypot(guestSeat.actor.x - seat.actor.x, guestSeat.actor.z - seat.actor.z);
    mark('Distance probe: ' + JSON.stringify({farDistance, own: ownWire.length, far: farWire.length}));
    await place(guest, {x: carpet.x - 1.6, y: 0, z: carpet.z - 5, yaw: 0}, room, guestSeat);
    await route(host, false, 'online-desktop-carpet', carpet, room, seat, [guest]);
    const playback = await host.evaluate(() => {
      const m = movementRecord,
        a = __fps.audio,
        s = __fps.network,
        base = m.lastOwn;
      const probe = (e) => {
        const before = a.reuseStats.played;
        s.receiveEvents([e]);
        return a.reuseStats.played - before;
      };
      const result = {repeatedId: base.eventId, repeatVoices: probe(base)};
      if ([...a.reuseBuffers.keys()].filter((k) => k.startsWith('foley/s_')).length === 50) {
        const seen = s.seenEvent,
          stale = a.stats.stale;
        result.oldLifeVoices = probe({...base, eventId: seen + 1, lifeId: base.lifeId - 1});
        result.oldEpochVoices = probe({...base, eventId: seen + 2, controlEpoch: base.controlEpoch - 1});
        result.delayedVoices = probe({...base, eventId: seen + 3, time: s.room.state.time - 1});
        result.delayedDiscarded = a.stats.stale - stale;
      }
      return result;
    });
    assert.equal(playback.repeatVoices, 0);
    if (report.seats[0].movementTakes === 50)
      assert.deepEqual(
        [playback.oldLifeVoices, playback.oldEpochVoices, playback.delayedVoices, playback.delayedDiscarded],
        [0, 0, 0, 1]
      );
    report.transport = {
      nearRecording: 'online-desktop-carpet-observer',
      farDistance,
      localMovementPackets: ownWire.length,
      farMovementPackets: farWire.length,
      playback,
    };
    if (report.seats[0].movementTakes === 50) assert.equal(farWire.length, 0, 'far client learned remote movement');
  }
  assert.deepEqual(report.errors, []);
  report.pass = true;
} catch (e) {
  console.error(e.stack);
  process.exitCode = 1;
  report.error = String(e);
} finally {
  await writeFile(join(out, scenario + '-run.json'), JSON.stringify(report, null, 2));
  await browser.close();
  await fixture.close();
}
