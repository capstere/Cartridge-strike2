import {CONTRACT} from '../../shared/multiplayer/build.mjs';
import {networkMap} from '../../shared/multiplayer/maps.mjs';
import {MODE_NAMES} from './match-presentation.mjs';

const unknown = 'unavailable';
function number(value, digits = 2) {
  return Number.isFinite(value) ? String(Number(value.toFixed(digits))) : unknown;
}
function dimensions(width, height) {
  return Number.isFinite(width) && Number.isFinite(height) ? number(width) + ' × ' + number(height) : unknown;
}
function deviceInfo(nav) {
  // Keep the report independent of URLs, custom user-agent strings and device names.
  const ua = nav.userAgent || '';
  const browsers = [
    ['Edge', /Edg(?:A|iOS)?\/(\d{1,4})/], ['Firefox', /(?:Firefox|FxiOS)\/(\d{1,4})/],
    ['Chrome', /(?:Chrome|CriOS)\/(\d{1,4})/], ['Safari', /Version\/(\d{1,4}).*Safari\//],
  ];
  let browser = unknown;
  for (const [label, pattern] of browsers) {
    const match = ua.match(pattern);
    if (match) { browser = label + ' ' + match[1]; break; }
  }
  const systems = [
    ['iOS/iPadOS', /iPad|iPhone|iPod/], ['Android', /Android/], ['ChromeOS', /CrOS/],
    ['Windows', /Windows/], ['macOS', /Macintosh|Mac OS X/], ['Linux', /Linux/],
  ];
  let system = systems.find(([, pattern]) => pattern.test(ua))?.[0] || unknown;
  if (system === 'macOS' && nav.maxTouchPoints > 1) system = 'iPadOS';
  return browser + ' / ' + system + ' / touch points ' + number(nav.maxTouchPoints, 0);
}
function mapLabel(id) {
  if (id === 'preview') return 'Private level';
  if (id === 'classic-floor5') return 'Original Floor 5';
  if (id === 'synthetic-demo') return 'Training fixture';
  return networkMap(id)?.name ?? unknown;
}

export function videoDiagnostics({renderer, canvas, settings, mapId, mode, view}) {
  const size = canvas?.getBoundingClientRect();
  const gl = renderer?.renderer.getContext();
  const applied = renderer?.viewport;
  const nav = view.performance?.getEntriesByType?.('navigation')?.[0];
  const revision = nav?.serverTiming?.find(entry => entry.name === 'cs3-release')?.description;
  const frames = renderer?.frameTimes;
  let timing = 'no rendered frames';
  if (frames?.count) {
    const samples = frames.samples.slice(0, frames.count).sort();
    const p95 = samples[Math.ceil(samples.length * .95) - 1];
    const count = samples.length === 1 ? '1 frame' : samples.length + ' frames';
    timing = count + ', mean ' + number(frames.mean) + ' ms, p95 ' + number(p95) + ' ms';
  }
  const on = flag => flag ? 'on' : 'off';
  return [
    'Cartridge-Strike graphics diagnostics',
    'Build  ' + CONTRACT.buildHash + ' (protocol ' + CONTRACT.protocolVersion + ')',
    'Git revision  ' + (/^[a-f0-9]{40}$/.test(revision ?? '') ? revision : unknown),
    'Map / mode  ' + mapLabel(mapId) + ' / ' + (Object.hasOwn(MODE_NAMES, mode) ? MODE_NAMES[mode] : unknown),
    'Browser / system  ' + deviceInfo(view.navigator),
    'Layout viewport  ' + dimensions(view.innerWidth, view.innerHeight) + ' CSS px',
    'Visual viewport  ' + dimensions(view.visualViewport?.width, view.visualViewport?.height) + ' CSS px',
    'Canvas CSS  ' + dimensions(size?.width, size?.height) + ' px',
    'Drawing buffer  ' + dimensions(gl?.drawingBufferWidth, gl?.drawingBufferHeight) + ' px',
    'Camera aspect (world / first person)  ' + number(renderer?.camera.aspect, 4) + ' / ' + number(renderer?.viewCamera.aspect, 4),
    'Device pixel ratio  ' + number(view.devicePixelRatio) + '   Adaptive render scale  ' + number(applied?.scale),
    'Buffer pixels per CSS pixel (x / y)  ' + number(gl?.drawingBufferWidth / size?.width, 3) + ' / ' + number(gl?.drawingBufferHeight / size?.height, 3),
    'Graphics  ' + (settings.graphics === 'low' ? 'Low' : 'Standard') + '   Field of view  ' + number(settings.fieldOfView),
    'Dynamic resolution  ' + on(settings.dynamicResolution) + '   Power saving  ' + on(settings.powerSaving) + '   Ambient occlusion  ' + on(settings.ambientOcclusion),
    'Recent frame timing  ' + timing,
  ].join('\n');
}

export function addVideoDiagnostics(section, report) {
  const doc = section.ownerDocument;
  const button = doc.createElement('button');
  button.type = 'button';
  button.textContent = 'Copy diagnostics';
  button.dataset.optionsFocus = 'copy-diagnostics';
  const status = doc.createElement('p');
  status.className = 'setting-note';
  status.setAttribute('role', 'status');
  const fallback = doc.createElement('textarea');
  fallback.className = 'video-diagnostics-text';
  fallback.setAttribute('aria-label', 'Graphics diagnostics');
  fallback.readOnly = true;
  fallback.hidden = true;
  button.addEventListener('click', async () => {
    const text = report();
    try {
      await doc.defaultView.navigator.clipboard.writeText(text);
      fallback.hidden = true;
      status.textContent = 'Diagnostics copied.';
    } catch {
      fallback.value = text;
      fallback.hidden = false;
      status.textContent = 'Select and copy the report below.';
      fallback.focus();
      fallback.select();
    }
  });
  section.append(button, status, fallback);
}
