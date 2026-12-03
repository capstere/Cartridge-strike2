import test from 'node:test';
import assert from 'node:assert/strict';
import {videoDiagnostics} from '../../src/fps/video-diagnostics.mjs';
import {FrameTimeWindow} from '../../src/fps/frame-time-window.mjs';
import {CONTRACT} from '../../shared/multiplayer/build.mjs';

const privateUrl = 'https://private.example.test/room/DO-NOT-COPY';
const revision = 'a'.repeat(40);
function view(description) {
  return {
    innerWidth: 844, innerHeight: 390, devicePixelRatio: 2,
    visualViewport: {width: 830, height: 384},
    navigator: {userAgent: 'Chrome/156.0 Android ' + privateUrl, maxTouchPoints: 5},
    performance: {getEntriesByType: () => [{name: privateUrl, serverTiming: [{name:'cs3-release', description}]}]},
  };
}
const settings = {graphics:'low', fieldOfView:84, dynamicResolution:true, powerSaving:false};

test('report reads both live cameras and the real buffer using the existing bounded frame window', () => {
  const frames = new FrameTimeWindow(3);
  [4000, 10, 12, 14].forEach(ms => frames.push(ms));
  const renderer = {frameTimes:frames, camera:{aspect:2}, viewCamera:{aspect:1.75}, viewport:{scale:.8},
    renderer:{getContext:()=>({drawingBufferWidth:500,drawingBufferHeight:250})}};
  const text = videoDiagnostics({renderer, canvas:{getBoundingClientRect:()=>({width:800,height:400})},
    settings, mapId:'meltem', mode:'dom', view:view(revision)});
  for (const required of [CONTRACT.buildHash,revision,'Meltem / Domination','Chrome 156 / Android',
    '800 × 400','500 × 250','2 / 1.75','Adaptive render scale  0.8','0.625 / 0.625','3 frames, mean 12 ms, p95 14 ms']) assert.ok(text.includes(required),required);
  assert.ok(!text.includes(privateUrl));
});

test('static, uninitialized and private levels produce a selectable-safe report without raw input', () => {
  const text = videoDiagnostics({settings, mapId:'preview', mode:privateUrl, view:view(privateUrl)});
  assert.match(text,/Git revision  unavailable/);
  assert.match(text,/Private level \/ unavailable/);
  assert.match(text,/Drawing buffer  unavailable/);
  assert.match(text,/no rendered frames/);
  assert.ok(!text.includes(privateUrl));
});

test('one frame is reported on browsers without navigation timing', () => {
  const frames = new FrameTimeWindow();
  frames.push(16);
  const browser = {...view(revision), performance: {}};
  const renderer = {frameTimes:frames, camera:{}, viewCamera:{}, renderer:{getContext:()=>null}};
  const text = videoDiagnostics({renderer, settings, view:browser});
  assert.match(text, /Git revision  unavailable/);
  assert.match(text, /1 frame, mean 16 ms, p95 16 ms/);
});
