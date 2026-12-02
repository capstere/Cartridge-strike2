// Replay the captured desktop event schedule through the eligible donor functions.
// Riposte's own tools/dev/audio.js uses the same offline Web Audio clock technique.
import assert from 'node:assert/strict';
import {access, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {parse} from '../frontline/source/tools/dev/node_modules/acorn/dist/acorn.mjs';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';
const [rootArg, outputArg] = process.argv.slice(2);
assert(rootArg && outputArg, 'Usage: node tools/movement-audio-reference.mjs <checkout> <output-with-after-take>');
const root = resolve(rootArg),
  output = resolve(outputArg);
const sourceDir = join(root, 'frontline/source/src'),
  assetDir = join(root, 'frontline/source/assets/sfx');
async function read(path) {
  return readFile(path, 'utf8');
}
const program = [];
const source = {};
const upstream =
  process.env.DONOR_SOURCE_DIR ||
  (await access(join(output, 'upstream-src')).then(
    () => join(output, 'upstream-src'),
    () => null
  ));
function declarations(body, names) {
  const nodes = parse(body, {ecmaVersion: 'latest'}).body;
  return names
    .map((name) => {
      const node = nodes.find(
        (node) => node.id?.name === name || node.declarations?.some((declaration) => declaration.id.name === name)
      );
      assert(node, `Reference declaration ${name} is missing`);
      return body.slice(node.start, node.end);
    })
    .join('\n');
}
const groups = {
  '01-core.js': ['clamp', 'rand'],
  '05-audio.js': [
    'AU',
    'AU_CAP',
    'auAfford',
    'initAudio',
    'auOut',
    'STEP_SURF',
    'STEP_K',
    'softGround',
    'sfxStep',
    'sfxJump',
    'sfxLand',
    'sfxSlide',
  ],
  '05a-sfx.js': ['SFX', 'sfxReady', 'sfxLead', 'sfxHas', 'sfxPick', 'sfxPlay', 'sfxIR', 'sfxVerbSetup', 'sfxTick'],
};
for (const [file, names] of Object.entries(groups)) {
  const s = declarations(await read(join(sourceDir, file)), names);
  program.push(s);
  if (upstream)
    assert.equal(
      s,
      declarations(await read(join(upstream, file)), names),
      'Selected declarations differ from the pinned Riposte source: ' + file
    );
  source[file] = {declarations: names, pinnedMatch: !!upstream, sha256: createHash('sha256').update(s).digest('hex')};
}
const assets = [];
for (const bank of ['foley', 'armes']) {
  const dir = join(assetDir, bank),
    meta = JSON.parse(await read(join(dir, 'meta.json')));
  for (const [name, [length, peak]] of Object.entries(meta.s)) {
    if (!(bank === 'foley' ? name.startsWith('s_') : ['ir_in', 'ir_out'].includes(name))) continue;
    assets.push({
      name,
      rate: meta.rate,
      length,
      peak,
      mp3: (await readFile(join(dir, name + '.mp3'))).toString('base64'),
    });
  }
}
assert.equal(assets.length, 52);
const take = JSON.parse(await read(join(output, 'after/solo-desktop-carpet.json')));
const events = take.events
  .filter((e) => e.own)
  .map((e) => ({
    type: e.type,
    mode: e.mode,
    surface: e.surface === 'carpet' ? 'dirt' : e.surface,
    time: e.clock - take.start,
    impact: e.impact,
  }));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--disable-gpu'],
});
try {
  const page = await browser.newPage();
  await page.addScriptTag({
    content:
      'const COARSE=false, Settings={volume:.55}, PL={sprinting:false}, VM={sky:0}, MATCH={state:"playing"};function gpuLog(){} function hitSampleBuild(){} function rankUpPrepare(){} function sfxBoot(){} function annTick(){} function ambTick(){}\n' +
      program.join('\n'),
  });
  const result = await page.evaluate(
    async ({assets, events, duration}) => {
      const ctx = new OfflineAudioContext(2, Math.ceil(duration * 48000), 48000);
      window.AudioContext = function () {
        return ctx;
      };
      let seed = 184702;
      Math.random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      initAudio();
      for (const a of assets) {
        const bytes = Uint8Array.from(atob(a.mp3), (c) => c.charCodeAt(0)),
          sample = await ctx.decodeAudioData(bytes.buffer),
          group = a.name.replace(/-\d+$/, '');
        if (!SFX.bank.has(group)) SFX.bank.set(group, []);
        SFX.bank
          .get(group)
          .push({
            b: sample,
            o: sfxLead(sample, a.length, a.peak, a.rate),
            d: a.length / 48000,
            pk: a.peak / 48000,
            name: a.name,
          });
      }
      sfxVerbSetup();
      if (!AU.verbReal || !AU.convIn) throw Error('Missing reference reverb');
      AU.verbT = -1000;
      sfxTick(1);
      let now = 0;
      Object.defineProperty(ctx, 'currentTime', {get: () => now});
      const voices = [];
      const emit = sfxPlay;
      sfxPlay = function (id, dest, t, opt) {
        const v = emit(id, dest, t, opt);
        voices.push({name: v.e.name, seconds: t, gain: opt?.gain || 1, rate: opt?.rate || 1});
        return v;
      };
      for (const event of events) {
        now = 0.05 + event.time;
        PL.sprinting = event.mode === 'rush';
        if (event.type === 'step') sfxStep(null, PL.sprinting ? 0.3 : 0.18, event.surface);
        if (event.type === 'jump') sfxJump(event.surface);
        if (event.type === 'land') sfxLand(event.surface, clamp(event.impact * 0.08, 0.3, 1.3));
        if (event.type === 'slide') sfxSlide();
      }
      const buffer = await ctx.startRendering(),
        count = buffer.length,
        L = buffer.getChannelData(0),
        R = buffer.getChannelData(1),
        pcm = new Int16Array(count * 2);
      let sum = 0,
        diff = 0,
        peak = 0;
      for (let i = 0; i < count; i++) {
        sum += L[i] ** 2 + R[i] ** 2;
        diff += (L[i] - R[i]) ** 2;
        peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
        pcm[2 * i] = Math.round(32767 * Math.max(-1, Math.min(1, L[i])));
        pcm[2 * i + 1] = Math.round(32767 * Math.max(-1, Math.min(1, R[i])));
      }
      const bytes = new Uint8Array(pcm.buffer);
      let binary = '';
      for (let i = 0; i < bytes.length; i += 16000) binary += String.fromCharCode(...bytes.slice(i, i + 16000));
      return {
        pcm: btoa(binary),
        peak,
        rms: Math.sqrt(sum / (count * 2)),
        stereoDifference: Math.sqrt(diff / count),
        channels: 2,
        sampleRate: buffer.sampleRate,
        duration: buffer.duration,
        voices,
      };
    },
    {assets, events, duration: take.duration + 0.12}
  );
  execFileSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      's16le',
      '-ac',
      '2',
      '-ar',
      '48000',
      '-i',
      '-',
      '-c:a',
      'libopus',
      '-b:a',
      '80k',
      join(output, 'donor-floor5.ogg'),
    ],
    {input: Buffer.from(result.pcm, 'base64')}
  );
  delete result.pcm;
  await writeFile(
    join(output, 'donor-floor5.json'),
    JSON.stringify(
      {
        revision: '31ca050d8ce59f4885c01a3237f68cdf186c9b60',
        source,
        settings: {
          volume: 0.55,
          sky: 0,
          ambient: false,
          softSurface: 'dirt',
          randomSeed: 184702,
          convolution: 'ir_in + ir_out',
        },
        events,
        ...result,
      },
      null,
      2
    )
  );
  console.log(
    JSON.stringify({voices: result.voices.length, peak: result.peak, rms: result.rms, stereo: result.stereoDifference})
  );
} finally {
  await browser.close();
}
