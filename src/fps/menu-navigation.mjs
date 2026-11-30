// Screen history and keyboard focus adapted from Riposte 09e-menus uiGo/uiBack
// and 09ea-liste lmStep. Copyright (c) 2026 BenDBSS. See licenses/riposte-MIT.txt.
import {CONTRACT} from '../../shared/multiplayer/build.mjs';
import {accountChanged, accountGame, accountRequest, mountAccountProfile} from './account-profile.mjs';
import {UI_EN, selectedMapName} from './english-ui.mjs';
import {loadSoloManifest, resolveSoloSelection, soloCatalog, soloMapURL} from './solo-maps.mjs';
import {FAMILY_ROOM_PATH,roomMenuPath} from '../../shared/multiplayer/family-room.mjs';
import {createFullscreenController} from './fullscreen.mjs';

const routes = ['main', 'play', 'friends', 'solo', 'maps', 'classes', 'outfits', 'profile', 'options', 'news'];
const loadout = name => name === 'classes' || name === 'outfits';
const peers = (a,b) => loadout(a) && loadout(b);
const parentRoute = {play:'main', friends:'play', solo:'play', maps:'solo', classes:'main', outfits:'main', profile:'main', options:'main', news:'main'};

export function initialScreen(url) {
  const query = url.searchParams;
  if (['local', 'lan', 'internet'].includes(query.get('network'))) {
    const screen = query.get('screen');
    return ['options','profile','classes','outfits'].includes(screen) ? screen : 'network';
  }
  if (query.get('screen') === 'loadout') return 'classes';
  if (routes.includes(query.get('screen'))) return query.get('screen');
  if (['level', 'avatar', 'character', 'seed', 'team'].some(key => query.has(key))) return 'solo';
  return 'main';
}

export function parentScreenURL(address, screen) {
  const url = new URL(address);
  url.searchParams.delete('screen');
  const returnTo = url.searchParams.get('return');
  const accountReturn = screen === 'profile' && url.pathname === '/play/fps/' && returnTo !== 'profile' && routes.includes(returnTo);
  if (screen === 'profile' && !url.searchParams.has('network')) url.searchParams.delete('return');
  const dest = initialScreen(url) === 'network' ? 'network' : accountReturn ? returnTo : parentRoute[screen] || 'main';
  if (dest !== 'network') url.searchParams.set('screen', dest);
  return url;
}

function mountMenu() {
  const menu = document.getElementById('menu');
  const query = new URLSearchParams(location.search);
  const setup = menu.querySelectorAll('[data-panel="setup"]');
  const panels = menu.querySelectorAll('.route-panel');
  const back = document.getElementById('route-back');
  const internet = query.get('network') === 'internet';
  const roomMain = roomMenuPath(query.get('return'));
  if (internet) {
    const brand = menu.querySelector('.lb-brand');
    brand.href = roomMain;
    brand.addEventListener('click', event => {
      if (event.button || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
      event.preventDefault(); exitRoom();
    });
    const fatalBack = document.getElementById('fatal-menu-back');
    if (fatalBack) { fatalBack.href = roomMain; fatalBack.hidden = false; }
  }
  function exitRoom() {
    // When the game has mounted, it finishes a consented leave before navigating.
    if (document.dispatchEvent(new Event('cs-exit-private-room', {cancelable:true}))) location.replace(roomMain);
  }
  const fullscreen = createFullscreenController(document);
  const fullscreenButton = document.getElementById('menu-fullscreen');
  const guest = document.getElementById('guest-account');
  const accountMenu = document.getElementById('account-menu');
  const accountSummary = document.getElementById('account-summary');
  const accountExit = document.getElementById('account-sign-out');
  const accountStatus = document.getElementById('account-menu-status');
  const accountLink = document.getElementById('account-server-sign-in');
  const profileTitle = document.getElementById('profile-title');
  const fromPages = location.hostname.endsWith('.github.io');
  const profile = mountAccountProfile(menu.querySelector('[data-account-profile]'), {cancel:previous, authenticated:previous, identity:displayIdentity});
  function displayIdentity(user) {
    guest.hidden = !!user;
    accountMenu.hidden = !user;
    if (!user) accountMenu.open = false;
    menu.querySelector('[data-profile-name]').textContent = user?.displayName || '';
    profileTitle.textContent = user ? 'Player profile' : 'Sign in';
  }
  window.addEventListener('cs-profile-identity',event=>displayIdentity(event.detail.user));
  window.addEventListener('cs-account-changed',event=>displayIdentity(event.detail.user));
  if (fromPages) {
    document.getElementById('account-sign-in').hidden = true;
    accountLink.hidden = false;
    accountLink.href = accountGame+'?screen=profile';
    accountLink.addEventListener('click', () => {
      const url = new URL(accountGame);
      url.searchParams.set('screen','profile');
      url.searchParams.set('return',screen === 'profile' ? 'main' : screen);
      if (screen === 'solo' || screen === 'maps') {
        const level = new URL(location.href).searchParams.get('level');
        if (level && level !== 'preview' && /^[a-z0-9-]{1,48}$/.test(level)) url.searchParams.set('level',level);
        url.searchParams.set('team',menu.dataset.side);
        url.searchParams.set('mode',mode.value);
        url.searchParams.set('seed',document.getElementById('seed').value);
      }
      accountLink.href = url;
    });
  }
  accountExit.onclick = async () => {
    accountExit.disabled = true;
    accountStatus.textContent = '';
    try {
      accountChanged(await accountRequest('/api/account/logout',{}));
      if (screen === 'profile') profile.open();
      else document.getElementById('account-sign-in').focus();
    } catch (error) { accountStatus.textContent = error.message; }
    finally { accountExit.disabled = false; }
  };
  document.addEventListener('click',event=>{
    if (accountMenu.open && !accountMenu.contains(event.target)) accountMenu.open = false;
  });

  menu.querySelector('[data-news-build]').textContent = 'Cartridge-Strike 3 · Build '+CONTRACT.buildHash.slice(0,12);
  let screen;


  function show(name, focus = true, restore = '') {
    if (screen === 'profile' && name !== screen) profile.reset();
    screen = name;
    accountMenu.open = false;
    if (name === 'profile') profile.open();
    menu.dataset.screen = name;
    for (const panel of panels) panel.hidden = panel.dataset.panel !== name;
    for (const panel of setup) panel.hidden = name !== 'solo' && name !== 'network';
    document.getElementById('solo-rules').hidden = name !== 'solo';
    back.hidden = name === 'main';
    back.textContent = internet && name === 'network' ? '← Back to menu' : '← Back';
    if (['solo','network'].includes(name)) document.getElementById('setup-title').textContent = name === 'network' ? 'Private multiplayer' : 'Solo match';
    if (focus) {
      const restored = document.getElementById(restore);
      const accountOpener = restored?.id === 'account-sign-in' && guest.hidden ? accountSummary :
        restored?.closest('#account-menu') ? accountSummary : restored;
      const target = accountOpener || menu.querySelector('.route-panel:not([hidden]) h1') || document.getElementById('setup-title');
      target?.focus({preventScroll:true});
    }
    menu.dispatchEvent(new CustomEvent('cs-menu-screen', {detail:{screen:name}}));
  }

  const screenURL = name => {
    const url = new URL(location.href);
    if (name === 'network') url.searchParams.delete('screen');
    else url.searchParams.set('screen', name);
    return url;
  };
  function go(name, opener, focusId) {
    if (!routes.includes(name) || name === screen) return;
    const state = history.state?.csMenu || {name:screen};
    const leaveNetwork = screen === 'network' && !['options','profile','classes','outfits'].includes(name);
    if (leaveNetwork) {
      const url = new URL(internet ? roomMain : './', location.href);
      url.searchParams.set('screen',name);
      location.assign(url);
      return;
    }
    if (peers(screen,name)) {
      history.replaceState({...history.state,csMenu:{...state,name}}, '', screenURL(name));
    } else {
      if (opener) history.replaceState({...history.state,csMenu:{...state,focus:opener.id}}, '');
      history.pushState({csMenu:{name,parent:screen,opener:opener?.id}}, '', screenURL(name));
    }
    show(name, true, focusId);
  }

  function previous() {
    if (screen === 'main') return;
    if (internet && screen === 'network') { exitRoom(); return; }
    const current = history.state?.csMenu;
    if (current?.name === screen && current.parent) {
      // This entry was created directly from its recorded opener. Tab and peer
      // switches replace it, so the preceding entry is still that parent.
      history.back();
      return;
    }
    if (screen === 'network') { go('friends'); return; }
    const url = parentScreenURL(location.href, screen);
    const next = initialScreen(url);
    history.replaceState({csMenu:{name:next}}, '', url);
    show(next);
  }

  for (const [index, control] of [...menu.querySelectorAll('[data-go]')].entries()) {
    if (!control.id) control.id = 'menu-link-' + index;
  }
  menu.addEventListener('click', event => {
    const opener = event.target.closest('[data-go]');
    if (opener && !opener.disabled) go(opener.dataset.go, opener, opener.dataset.focus);
  });
  back.onclick = previous;
  const mode = document.getElementById('game-mode');
  const loading = document.getElementById('loading');
  const mapList = document.getElementById('solo-map-list');
  const listStatus = document.getElementById('map-list-status');
  const notice = document.getElementById('solo-map-notice');
  const random = document.getElementById('random-map');
  let selection, entries = [];

  function decorate(card, entry) {
    card.classList.toggle('map-art', Boolean(entry?.preview));
    if (entry?.preview) card.style.setProperty('--cs-map-art', `url("../${entry.preview}")`);
    else card.style.removeProperty('--cs-map-art');
  }
  function updateMapLabel() {
    if (screen === 'network') return;
    const display = selection?.id === 'preview' ? loading.dataset.mapName || selection.name : selection?.name || loading.dataset.mapName;
    for (const tile of menu.querySelectorAll('[data-map-name]')) tile.textContent = selectedMapName(new URLSearchParams(location.search), display);
    if (selection) {
      const tile = menu.querySelector('.map-tile');
      tile.classList.remove('image-floor');
      decorate(tile, selection);
    }
  }
  function applySelection(value) {
    selection = value;
    const url = new URL(location.href);
    // A corrected deep link is shareable and the explanation remains visible.
    if (value.notice) {
      url.searchParams.set('level',value.id);
      url.searchParams.set('mode',value.mode);
      history.replaceState(history.state,'',url);
    }
    const html = document.documentElement;
    if (value.preview) html.style.setProperty('--cs-load-art', `url("../${value.preview}")`);
    else html.style.removeProperty('--cs-load-art');
    html.toggleAttribute('data-cs-map-art',Boolean(value.preview));
    notice.textContent = value.notice;
    notice.hidden = !value.notice;
    for (const option of mode.options) option.disabled = !value.modes.includes(option.value);
    updateMapLabel();
  }
  menu.addEventListener('cs-solo-selection', event => applySelection(event.detail));
  new MutationObserver(updateMapLabel).observe(loading, {attributes:true, attributeFilter:['data-map-name']});
  updateMapLabel();

  function choose(entry) {
    const nextMode = entry.modes.includes(mode.value) ? mode.value : entry.modes[0];
    if (selection?.id === entry.id && nextMode === mode.value) return previous();
    const next = soloMapURL(location.href,{id:entry.id,mode:nextMode},{
      team:menu.dataset.side,seed:document.getElementById('seed').value,
    });
    // Return through the existing Solo entry before replacing its map URL.
    // Cancelled map picks leave the selector and its opener intact.
    const prior = history.state?.csMenu;
    if (prior?.name === 'maps' && prior.parent === 'solo') {
      addEventListener('popstate', () => location.replace(next), {once:true});
      history.back();
    } else location.replace(next);
  }
  async function showMaps() {
    try {
      const manifest = await loadSoloManifest();
      if (screen !== 'maps') return;
      let hasPrivate = false;
      try { hasPrivate = Boolean(localStorage.getItem('cartridge-level-preview')); } catch {}
      entries = soloCatalog(manifest, hasPrivate);
      selection ??= resolveSoloSelection(manifest, new URLSearchParams(location.search), mode.value);
      mapList.replaceChildren();
      for (const entry of entries) {
        const card = document.createElement('button'), title = document.createElement('strong'), detail = document.createElement('span');
        card.type = 'button'; card.className = 'route-card'; card.dataset.mapId = entry.id;
        card.id = entry.id === 'floor5-prepared' ? 'choose-floor5' : 'choose-' + entry.id;
        card.setAttribute('aria-pressed',String(entry.id === selection.id));
        title.textContent = entry.name;
        detail.textContent = entry.id === 'preview' ? 'Saved on this device' : entry.modes.map(id => UI_EN.modes[id].name).join(' · ');
        card.append(title,detail);
        decorate(card,entry);
        card.onclick = () => choose(entry);
        mapList.append(card);
      }
      random.hidden = !entries.some(entry => entry.random && entry.modes.includes(mode.value));
      listStatus.hidden = entries.length > 0;
      listStatus.textContent = 'No Solo maps are available.';
    } catch {
      listStatus.hidden = false;
      listStatus.textContent = 'The map list could not be loaded. Return to Solo and reopen Maps to retry.';
    }
  }
  random.onclick = () => {
    const choices = entries.filter(entry => entry.random && entry.modes.includes(mode.value));
    if (choices.length) choose(choices[Math.floor(Math.random() * choices.length)]);
  };
  menu.addEventListener('cs-menu-screen', event => {
    if (event.detail.screen === 'maps') showMaps();
  });
  mode.addEventListener('change', () => {
    const url = new URL(location.href);
    if (url.searchParams.has('mode')) {
      url.searchParams.set('mode', mode.value);
      history.replaceState(history.state,'',url);
    }
  });

  const local = ['localhost','127.0.0.1','[::1]'].includes(location.hostname) ||
    /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(location.hostname) || location.hostname.endsWith('.local');
  const production = location.hostname === 'cs2.capstere.com' || location.pathname.startsWith('/play/fps/') || query.get('network') === 'internet';
  // Set real link targets only once the serving origin is known. A newly
  // painted Pi menu must never send a fast click or a new tab to another host.
  const roomOrigin = production ? location.origin : new URL(accountGame).origin;
  const fromPublicMenu = !production || query.get('return') === 'pages';
  const returnMarker = fromPublicMenu ? '?return=pages' : '';
  for (const link of menu.querySelectorAll('[data-family-link]')) link.href = roomOrigin + FAMILY_ROOM_PATH + returnMarker;
  menu.querySelector('[data-join-code]').href = roomOrigin + '/join' + returnMarker;
  menu.querySelector('[data-private-link]').href = roomOrigin + '/fps/?network=internet&intent=create' + (fromPublicMenu ? '&return=pages' : '');
  for (const link of menu.querySelectorAll('[data-family-link],[data-join-code],[data-private-link]')) link.hidden = false;
  menu.querySelector('[data-lan-link]').hidden = !local || production;
  fullscreenButton.hidden = !fullscreen.supported;
  fullscreenButton.onclick = () => fullscreen.toggle();
  document.addEventListener('fullscreenchange', () => {
    fullscreenButton.textContent = fullscreen.active ? 'Exit fullscreen' : 'Fullscreen';
  });
  addEventListener('popstate', () => {
    show(initialScreen(new URL(location.href)), !menu.hidden, history.state?.csMenu?.focus);
  });
  addEventListener('keydown', event => {
    if (menu.hidden || menu.inert || event.defaultPrevented || event.repeat) return;
    if (event.key === 'Escape' && accountMenu.open) {
      event.preventDefault(); event.stopImmediatePropagation(); accountMenu.open=false; accountSummary.focus();
      return;
    }
    if (event.key === 'Escape' && screen !== 'main' && !document.querySelector('dialog[open]')) {
      event.preventDefault(); event.stopImmediatePropagation(); document.dispatchEvent(new Event('cs-menu-back-sound')); previous();
      return;
    }
    const nav = event.target.closest?.('.home-nav, .route-cards');
    if (!nav || !['ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(event.key)) return;
    const buttons = [...nav.querySelectorAll('button:not(:disabled), a[href]')].filter(el => !el.hidden);
    const i = buttons.indexOf(event.target);
    if (i < 0) return;
    const d = ['ArrowDown','ArrowRight'].includes(event.key) ? 1 : -1;
    event.preventDefault();
    buttons[(i + d + buttons.length) % buttons.length].focus();
  }, true);
  addEventListener('pagehide',profile.reset);
  addEventListener('pageshow', e => { if (e.persisted && screen === 'profile') profile.open(); });
  const initial = initialScreen(new URL(location.href));
  if (history.state?.csMenu?.name !== initial) history.replaceState({csMenu:{name:initial}},'');
  show(initial, false);
}
if (typeof document !== 'undefined') mountMenu();
