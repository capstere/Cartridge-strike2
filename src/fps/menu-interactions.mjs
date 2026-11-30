// Adapted from Riposte: Frontline 09e-menus.js and 05-audio.js.
// Copyright 2026 BenDBSS. See licenses/riposte-MIT.txt.
import {menuClickFile,riposteCueUrl} from './riposte-cues.mjs';
import {soundLevels} from './sound-levels.mjs';

const area = '#menu, #pause, #buy, #match-end, #cs-loading, [data-menu-interactions]';
const controls = 'button, a[href], summary, [role="button"], [role="tab"], input:is([type="checkbox"],[type="radio"],[type="submit"])';
const blocked = ':disabled, [aria-disabled="true"], [hidden], [inert]';
const click = new Audio(riposteCueUrl(menuClickFile).href);
click.preload = 'auto';
click.playbackRate = 1;

function readPreferences() {
  try { return JSON.parse(localStorage.getItem('cartridge-settings') || '{}'); }
  catch { return {}; }
}

function syncPreferences(levels) {
  const saved = readPreferences();
  click.volume = .55 * soundLevels(levels ?? saved).master;
  click.muted = click.volume === 0;
  if (click.muted) click.pause();
  document.documentElement.classList.toggle('cs-menu-reduced-motion', saved?.reducedMotion === true);
}

syncPreferences();
window.addEventListener('cs-sound-settings', event => syncPreferences(event.detail));
window.addEventListener('storage', event => {
  if (event.key === 'cartridge-settings' || event.key === null) syncPreferences();
});
window.addEventListener('pageshow', () => syncPreferences());
window.addEventListener('pagehide', () => click.pause());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) click.pause();
});

let activation = 0;

/** For a successful Escape or controller Back. DOM clicks are handled below. */
export function playMenuClick() {
  if (click.muted || document.hidden) return;
  const current = ++activation;
  click.currentTime = 0;
  const started = click.play();
  // Autoplay is requested in the activation itself. Cancel a cold fetch that
  // takes too long rather than sounding a previous screen's interaction.
  const deadline = setTimeout(() => {
    if (activation === current) click.pause();
  }, 160);
  started?.then(() => clearTimeout(deadline), () => clearTimeout(deadline));
}

function activate(control) {
  if (!control?.closest(area) || control.closest(blocked)) return;
  playMenuClick();
}

document.addEventListener('click', event => activate(event.target.closest?.(controls)),true);
document.addEventListener('change', event => {
  if (event.target.matches?.('select')) activate(event.target);
},true);

document.addEventListener('cs-menu-back-sound',playMenuClick);
