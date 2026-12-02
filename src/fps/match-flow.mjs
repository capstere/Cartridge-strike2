import {enginePreparation,preparationFrame} from './match-readiness.mjs';
import {installLobbyController} from './gamepad-controls.mjs';
import {soundLevels} from './sound-levels.mjs';
import {UI_EN, selectedMapName} from './english-ui.mjs';
import {MODE_GUIDES} from './match-presentation.mjs';
import {createFullscreenController} from './fullscreen.mjs';
// CARTRIDGE-STRIKE // lobby theme + lobby → loading → match flow (presentation layer).
// Lifecycle:  lobby-ready (DOM interactive) → engine-ready (app.mjs hides #loading after
// world, renderer and assets resolve) → match-ready (app.mjs start() ran, #hud shown).
// Start captures the validated setup and user's gesture. A cold world consumes
// that same request when ready; cancellation drops it.
const $ = id => document.getElementById(id);
const html = document.documentElement;
const fullscreen = createFullscreenController(document);
const menu = $('menu'), startBtn = $('start'), engineNote = $('loading'), fatalBox = $('fatal');
const MUSIC_KEY = 'cs-lobby-music';
const mapTip = 'Open the tactical map during play to see your position and plan a route.';

/* A single streaming element belongs to the lobby for the lifetime of this page. */
const track = new Audio();
track.preload = 'none';
track.loop = true;
function setMusicLevel(settings) {
  track.volume = soundLevels(settings).menuMusic;
}
let savedSound;
try { savedSound = JSON.parse(localStorage.getItem('cartridge-settings') || '{}'); } catch {}
setMusicLevel(savedSound);
window.addEventListener('cs-sound-settings', event => setMusicLevel(event.detail));
track.src = '../audio/Preparation.mp3';
const music = {
  track,
  wanted: (() => {
    try { return (localStorage.getItem(MUSIC_KEY) ?? sessionStorage.getItem(MUSIC_KEY)) !== 'off'; }
    catch { return true; }
  })(),
  allowed() { return this.wanted && !menu.hidden && !flow.active && !flow.room && !document.hidden; },
  stop() { track.pause(); },
  sync() {
    if (!this.allowed()) return this.stop();
    if (track.paused) track.play().catch(() => {}); // A later user gesture can retry autoplay.
  },
};

let musicBtn;
function syncButton() {
  if (!musicBtn) return;
  musicBtn.setAttribute('aria-pressed', String(music.wanted));
  musicBtn.setAttribute('aria-label', music.wanted ? UI_EN.musicMute : UI_EN.musicUnmute);
  musicBtn.classList.toggle('is-off', !music.wanted);
  musicBtn.querySelector('span').textContent = music.wanted ? UI_EN.musicOn : UI_EN.musicOff;
}
function addMusicButton() {
  const tools = document.querySelector('.options-display'); if (!tools) return;
  musicBtn = document.createElement('button');
  musicBtn.type = 'button'; musicBtn.className = 'lb-icon cs-music';
  musicBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path class="cs-wave" d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/><path class="cs-x" d="M16 9l5 6M21 9l-5 6"/></svg><span></span>';
  musicBtn.addEventListener('click', () => {
    music.wanted = !music.wanted;
    const preference = music.wanted ? 'on' : 'off';
    try { localStorage.setItem(MUSIC_KEY, preference); } catch {}
    try { sessionStorage.setItem(MUSIC_KEY, preference); } catch {}
    music.sync(); syncButton();
  });
  tools.prepend(musicBtn); syncButton();
}

/* ---------------- Loading screen ---------------- */
const ui = {};
function buildOverlay() {
  const el = document.createElement('section');
  el.id = 'cs-loading'; el.hidden = true; el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'csl-map');
  el.innerHTML = `
    <div class="csl-grade" aria-hidden="true"></div>
    <header class="csl-top"><span class="csl-brand"><i class="csl-mk"><b></b></i>CARTRIDGE<b>//STRIKE</b></span><span class="csl-mode" id="csl-mode"></span></header>
    <div class="csl-main">
      <p class="csl-k">MAP</p>
      <h1 id="csl-map"></h1>
      <p class="csl-team"><span class="csl-shield" id="csl-shield"></span><span><small>TEAM</small><strong id="csl-team"></strong></span></p>
      <p class="csl-brief" id="csl-brief"></p>
    </div>
    <footer class="csl-foot">
      <p class="csl-tip"><b>TIPS</b><span id="csl-tip"></span></p>
      <div class="csl-status" aria-live="polite"><span id="csl-status">Preparing</span><i class="csl-bar" aria-hidden="true"><i></i></i></div>
      <div class="csl-error" id="csl-error" hidden>
        <strong id="csl-err-title">Match loading failed</strong><p id="csl-err-text"></p>
        <div class="csl-actions"><button type="button" class="csl-retry" id="csl-retry">Retry</button><button type="button" class="csl-back" id="csl-back">Return to lobby</button></div>
      </div>
      <button type="button" class="csl-cancel" id="csl-cancel">Cancel · return to lobby</button>
    </footer>`;
  document.body.append(el);
  for (const id of ['map', 'mode', 'team', 'shield', 'brief', 'tip', 'status', 'error', 'err-title', 'err-text', 'retry', 'back', 'cancel']) ui[id.replace(/-(\w)/, (_, c) => c.toUpperCase())] = $('csl-' + id);
  ui.root = el;
  ui.retry.onclick = () => flow.retry();
  ui.back.onclick = ui.cancel.onclick = () => flow.room ? flow.room.cancel() : flow.toLobby();
}

const engineReady = () => enginePreparation.ready;
const engineFailed = () => !fatalBox.hidden;

const phases=['level','characters','weapons','visuals','ready'];
function stageLabel(stage) {
  const index=phases.indexOf(stage);
  setStatus(UI_EN.loading[stage]||UI_EN.loading.level);
  const bar=ui.root.querySelector('.csl-bar');
  if(index<0){bar.removeAttribute('data-step');bar.style.removeProperty('--progress');return;}
  bar.dataset.step=stage;bar.style.setProperty('--progress',index/(phases.length-1));
}

const flow = {
  showRoom({id,name,mode,team,cancel,owner}) {
    if(this.room)this.roomDone();
    const modeId=mode==='tdm'?'endless':mode;
    this.room={cancel,owner};clearTimeout(this.exitTimer);
    ui.root.classList.toggle('csl-floor5',id==='floor5-prepared');ui.root.classList.remove('is-error','is-out');
    ui.team.closest('.csl-team').hidden=modeId==='ffa';ui.team.textContent=team==='counterAnalysts'?'Counter Analysts':'Analysts';
    ui.shield.textContent=team==='counterAnalysts'?'CA':'A';html.dataset.csLoadTeam=team;
    ui.map.textContent=name;ui.mode.textContent=mode==='tdm'?'TEAM DEATHMATCH':(UI_EN.modes[modeId]?.name||modeId).toUpperCase();
    ui.brief.textContent=MODE_GUIDES[modeId]||'';ui.tip.textContent=mapTip;ui.error.hidden=true;
    const admissionCancel=$('network-cancel');
    const existing=admissionCancel&&!admissionCancel.hidden?admissionCancel:(!$('online-room')?.hidden?$('room-leave'):null);
    if(existing&&!existing.hidden){
      this.room.button=existing;this.room.marker=document.createComment('room cancel');
      existing.before(this.room.marker);ui.cancel.before(existing);existing.classList.add('csl-cancel');ui.cancel.hidden=true;
    }else ui.cancel.hidden=false;
    ui.root.hidden=false;html.classList.add('cs-loading-open');menu.inert=true;music.stop();ui.root.focus();
    stageLabel('level');
  },
  roomStage(stage){if(this.room)stageLabel(stage);},
  roomDone(owner){
    if(!this.room || (owner && this.room.owner!==owner))return;
    const {button,marker}=this.room;
    if(button){button.classList.remove('csl-cancel');marker.replaceWith(button);}
    this.room=null;ui.root.hidden=true;menu.inert=false;html.classList.remove('cs-loading-open');
  },
  active: false, failed: false, attempt: 0, slowTimer: 0, hardTimer: 0, exitTimer: 0,
  snapshot() {
    const team = document.querySelector('.team-option.selected')?.dataset.team || menu.dataset.side || 'analysts';
    const modeSel = $('game-mode');
    return {
      team, modeId:modeSel.value, teamName: team === 'counterAnalysts' ? 'Counter Analysts' : 'Analysts',
      mode: UI_EN.modes[modeSel.value]?.name || UI_EN.modes.classic.name,
      map: selectedMapName(new URLSearchParams(location.search), engineNote.dataset.mapName),
      brief: MODE_GUIDES[modeSel.value] || MODE_GUIDES.classic,
    };
  },
  begin(retryChoice) {
    if (this.active) return;                    // duplicate clicks / Enter presses
    clearTimeout(this.exitTimer);
    this.control?.abort();this.control=new AbortController();this.preparing=false;
    this.active = true; this.failed = false; this.attempt++;
    const s = this.snapshot();
    this.request=retryChoice?{retryChoice}:{};
    startBtn.dispatchEvent(new CustomEvent('cs-solo-config',{detail:this.request}));
    html.dataset.csLoadTeam = s.team;
    ui.root.classList.toggle('csl-floor5', ['floor5-prepared','classic-floor5',null].includes(new URLSearchParams(location.search).get('level')));
    ui.map.textContent = s.map; ui.mode.textContent = s.mode.toUpperCase();
    ui.team.closest('.csl-team').hidden = s.modeId === 'ffa';
    ui.team.textContent = s.teamName; ui.shield.textContent = s.team === 'counterAnalysts' ? 'CA' : 'A';
    ui.brief.textContent = s.brief; ui.tip.textContent = mapTip;
    ui.error.hidden = true; ui.cancel.hidden = false; ui.root.classList.remove('is-error', 'is-out');
    ui.root.hidden = false; html.classList.add('cs-loading-open');
    menu.inert = true;
    ui.root.focus();
    music.stop();
    clearTimeout(this.slowTimer);
    const limit = Number(new URLSearchParams(location.search).get('loadTimeout')) || 120;
    this.slowTimer = setTimeout(() => { if (this.active && !engineReady()) setStatus(`${engineText()} · taking longer than usual`); }, Math.min(20, limit / 2) * 1000);
    clearTimeout(this.hardTimer);
    this.hardTimer = setTimeout(() => { if (this.active && !this.failed) this.fail('The map is taking too long to load. Check your connection and retry.'); }, limit * 1000);
    this.status();
  },
  status() {
    if (!this.active || this.failed || this.preparing) return;
    if (engineFailed()) return this.fail();
    if (!engineReady()) {
      ui.map.textContent = this.snapshot().map;
      stageLabel(enginePreparation.stage);
      return;
    }
    if (document.hidden) { setStatus(UI_EN.loading.waiting); return; }
    if (startBtn.disabled) return this.fail($('character-status').textContent);
    clearTimeout(this.slowTimer);
    if (!this.request.kit) startBtn.dispatchEvent(new CustomEvent('cs-solo-config',{detail:this.request}));
    if (!this.request.kit) return this.fail('No class is available for this match.');
    this.preparing=true;
    const signal=this.control.signal,launch=this.request;
    this.deploy(launch,signal).catch(error=>{if(!signal.aborted)this.fail(error.message);});
  },
  async deploy(launch,signal){
    stageLabel('characters');await preparationFrame(signal);
    const task={...launch,signal,stage:stageLabel};
    startBtn.dispatchEvent(new CustomEvent('cs-prepare-match',{detail:task}));
    if(!task.ready)throw Error('The deployment could not be prepared. Try again.');
    const prepared=await task.ready;
    signal.throwIfAborted();stageLabel('ready');await preparationFrame(signal);
    signal.throwIfAborted();this.request=null;
    startBtn.dispatchEvent(new CustomEvent('cs-start-match',{detail:{...launch,prepared,signal}}));
    if(menu.hidden&&!$('hud').hidden)this.done();
    else this.fail('The match could not start. Try again.');
  },
  done() {
    clearTimeout(this.slowTimer); clearTimeout(this.hardTimer);
    ui.root.classList.add('is-out');
    this.exitTimer = setTimeout(() => { ui.root.hidden = true; ui.root.classList.remove('is-out'); html.classList.remove('cs-loading-open'); }, 420);
    menu.inert = false;
    this.active = false;
  },
  fail(msg) {
    clearTimeout(this.slowTimer); clearTimeout(this.hardTimer); this.failed = true;this.control?.abort();this.preparing=false;
    startBtn.dispatchEvent(new Event('cs-start-cancel'));
    const detail = msg || (fatalBox.querySelector('pre')?.textContent || '').split('\n')[0] || 'A game asset could not be loaded.';
    ui.errText.textContent = /WebGL context/i.test(detail)
      ? 'WebGL 2 could not start. Turn on hardware acceleration or try another browser.'
      : detail.slice(0, 220);
    ui.error.hidden = false; ui.cancel.hidden = true; ui.root.classList.add('is-error');
    setStatus('Loading stopped');
    ui.retry.focus();
  },
  retry() {
    if (engineFailed() || !engineReady()) {
      const url = new URL(location.href);
      const {team,modeId}=this.snapshot();
      url.searchParams.set('team',team);
      url.searchParams.set('mode',modeId);
      url.searchParams.set('seed', $('seed').value || '42');
      history.replaceState(history.state, '', url);
      try {
        const choice=this.request?.choice || $('solo-class').value;
        sessionStorage.setItem('cs-autostart',JSON.stringify({choice}));
      } catch {}
      location.reload();
      return;
    }
    startBtn.dispatchEvent(new Event('cs-start-gesture'));
    this.active = false; this.begin();
  },
  toLobby(restoreFocus = true) {
    fullscreen.exit();
    clearTimeout(this.slowTimer); clearTimeout(this.hardTimer);
    this.control?.abort();this.preparing=false;this.active = false; this.failed = false; this.request = null;
    startBtn.dispatchEvent(new Event('cs-start-cancel'));
    ui.root.hidden = true; html.classList.remove('cs-loading-open','cs-deploy-ready');
    menu.inert = false;
    music.sync();
    if (restoreFocus) (startBtn.disabled ? $('player-character') : startBtn).focus();
  },
};
const engineText = () => UI_EN.loading[engineNote.dataset.stage] || UI_EN.loading.level;
const setStatus = t => { if (ui.status) ui.status.textContent = t; };

/* ---------------- Wiring ---------------- */
function intercept(e) {
  if (!e.target.closest || !e.target.closest('#start')) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (!startBtn.disabled && !flow.active) {
    startBtn.dispatchEvent(new Event('cs-start-gesture'));
    flow.begin();
  }
}
function init() {
  const options = [...menu.querySelectorAll('.team-option')];
  const selectTeam = option => {
    for (const item of options) {
      item.classList.toggle('selected', item === option);
      item.setAttribute('aria-pressed', String(item === option));
    }
    menu.dataset.side = option.dataset.team;
    menu.dispatchEvent(new CustomEvent('cs-team-selected', {detail:{team:option.dataset.team}}));
  };
  for (const option of options) option.addEventListener('click', () => selectTeam(option));
  const query = new URLSearchParams(location.search);
  if (!query.has('character') && query.get('team') === 'counterAnalysts') selectTeam(options.find(b => b.dataset.team === 'counterAnalysts'));
  buildOverlay(); installLobbyController(); addMusicButton();
  html.classList.add('cs-flow-ready');
  document.addEventListener('click', intercept, true);
  const kick = e => {
    if (!e.target.closest?.('#start, .cs-music') && music.allowed()) music.sync();
  };
  for (const t of ['pointerdown', 'keydown', 'touchend']) addEventListener(t, kick, { capture: true, passive: true });
  new MutationObserver(() => music.sync()).observe(menu, { attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('visibilitychange', () => { music.sync(); flow.status(); });
  addEventListener('popstate', () => { if (flow.active) flow.toLobby(false); });
  addEventListener('pagehide', () => {
    if (flow.active) flow.toLobby(false);
    music.stop();
  });
  addEventListener('pageshow', e => { if (e.persisted) music.sync(); });
  addEventListener('keydown',e=>{if(flow.room&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();flow.room.cancel();}},true);
  addEventListener('keydown', e => { if (flow.active && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); flow.toLobby(); } }, true);
  const updates = new MutationObserver(() => flow.status());
  updates.observe(engineNote, { attributes: true, attributeFilter: ['hidden','data-stage','data-map-name'], childList: true, subtree: true });
  updates.observe(fatalBox, { attributes: true, attributeFilter: ['hidden'] });
  let launchRequested = startBtn.dataset.launchRequested === '1', retryChoice;
  delete startBtn.dataset.launchRequested;
  try {
    const retry = sessionStorage.getItem('cs-autostart');
    sessionStorage.removeItem('cs-autostart');
    if (retry) {
      launchRequested=true;
      retryChoice=JSON.parse(retry)?.choice;
    }
  } catch {}
  window.__csFlow = { flow, music, fullscreen }; // test hook (read-only use)
  if (launchRequested && !menu.hidden) {
    if (menu.dataset.screen==='solo') flow.begin(retryChoice);
    else {
      const query=new URLSearchParams(location.search);
      const belongsToSolo=query.get('screen')==='solo' || !query.has('screen')&&query.has('level');
      if (belongsToSolo&&!query.has('network')) {
        menu.addEventListener('cs-menu-screen',event=>{
          if(event.detail.screen==='solo'&&!menu.hidden)flow.begin(retryChoice);
        },{once:true});
      }
    }
  }
}
// Loaded after the lobby markup, independently of the engine module graph.
init();
