// Screen history and keyboard focus adapted from Riposte 09e-menus uiGo/uiBack
// and 09ea-liste lmStep. Copyright (c) 2026 BenDBSS. See licenses/riposte-MIT.txt.
import {CONTRACT} from '../../shared/multiplayer/build.mjs';
import {accountChanged, accountGame, accountRequest, mountAccountProfile} from './account-profile.mjs';
import {UI_EN, selectedMapName} from './english-ui.mjs';
import {loadSoloManifest, resolveSoloSelection, soloCatalog, soloMapURL} from './solo-maps.mjs';
import {roomMenuPath} from '../../shared/multiplayer/family-room.mjs';
import {mountPrivateRoomPanel,privateScreens} from './private-room-panel.mjs';
import {createFullscreenController} from './fullscreen.mjs';

const routes = ['main', 'play', 'friends', 'solo', 'maps', 'classes', 'outfits', 'profile', 'options', 'news', 'credits', ...privateScreens];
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
  const unified = location.pathname.startsWith('/play/fps/');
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
  const profileTitle = document.getElementById('profile-title');
  const roomPanel = mountPrivateRoomPanel(document.getElementById('private-room-panel'),{
    leave:previous,openRoom:room=>enterRoom({room,family:room==='JESPERS-ROOM'},true),
  });
  let heldProfile = null;
  function holdRecovery(active) {
    if (active) heldProfile = {url:location.href,state:history.state};
    else heldProfile = null;
    // The account form owns the only copy of the authority's new recovery code.
    menu.querySelector('.lb-bar').inert = active;
    menu.querySelector('.lb-foot').inert = active;
  }
  const profile = mountAccountProfile(menu.querySelector('[data-account-profile]'), {
    cancel:previous, authenticated:previous, identity:displayIdentity, enterRoom, holdRecovery,
  });
  function enterRoom({room,family},replace=false){
    const target=family?'family':'join';
    const url=screenURL(target);
    if(!family)url.searchParams.set('room',room);
    if(replace)history.replaceState({...history.state,csMenu:{...history.state?.csMenu,name:target}},'',url);
    else history.pushState({csMenu:{name:target,parent:screen}},'',url);
    show(target);
  }
  function endRoom(destination){
    const url=screenURL(destination);
    history.replaceState({csMenu:{name:destination}},'',url);show(destination);
  }
  document.addEventListener('cs-leave-unified-room',()=>endRoom('main'));
  document.addEventListener('cs-room-admission',()=>{
    if(privateScreens.includes(screen))roomPanel.resume();
  });
  function displayIdentity(user) {
    guest.hidden = !!user;
    accountMenu.hidden = !user;
    if (!user) accountMenu.open = false;
    const name=user?.displayName||user?.username||'',username=user?.username||'';
    const handle=menu.querySelector('[data-account-username]');
    menu.querySelector('[data-profile-name]').textContent=name;
    handle.hidden=!username||name===username;
    handle.textContent=handle.hidden?'':'@'+username;
    accountSummary.title=handle.hidden?name:name+' · @'+username;
    profileTitle.textContent = user ? 'Player profile' : 'Sign in';
  }
  window.addEventListener('cs-profile-identity',event=>displayIdentity(event.detail.user));
  window.addEventListener('cs-account-changed',event=>displayIdentity(event.detail.user));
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
  const credits=menu.querySelector('[data-credits-body]');
  let creditsRequest;
  async function showCredits(){
    if(creditsRequest)return;
    const source=new URL('../credits.html',location.href);
    credits.textContent='Loading credits…';
    creditsRequest=fetch(source).then(async response=>{
      if(!response.ok)throw Error();
      const page=new DOMParser().parseFromString(await response.text(),'text/html');
      const nodes=page.body.querySelectorAll(':scope > section,:scope > p,:scope > ul,:scope > pre');
      const content=document.createElement('div');
      for(const node of nodes)content.append(document.importNode(node,true));
      for(const link of content.querySelectorAll('a[href]')){
        const href=new URL(link.getAttribute('href'),source);
        if(href.origin!==source.origin){
          link.replaceWith(document.createTextNode(link.textContent+' ('+href.href+')'));continue;
        }
        const details=document.createElement('details'),summary=document.createElement('summary'),text=document.createElement('pre');
        summary.textContent=link.textContent;details.append(summary,text);link.replaceWith(details);
        details.addEventListener('toggle',async()=>{
          if(!details.open||details.dataset.loaded)return;
          details.dataset.loaded='1';text.textContent='Loading…';
          try{
            const license=await fetch(href);if(!license.ok)throw Error();
            text.textContent=await license.text();
          }catch{delete details.dataset.loaded;text.textContent='Unable to load this license. Close and reopen to retry.';}
        });
      }
      credits.replaceChildren(content);
    }).catch(()=>{
      creditsRequest=null;credits.textContent='Unable to load the credits. ';
      const retry=document.createElement('button');retry.type='button';retry.textContent='Retry';retry.onclick=showCredits;credits.append(retry);
    });
  }
  let screen;

  function show(name, focus = true, restore = '') {
    if (privateScreens.includes(screen)) roomPanel.reset();
    if (screen === 'profile' && name !== screen) profile.reset();
    screen = name;
    accountMenu.open = false;
    if (name === 'profile') profile.open();
    if (name === 'credits') void showCredits();
    menu.dataset.screen = name;
    for (const panel of panels) panel.hidden = panel.dataset.panel !== (privateScreens.includes(name)?'private-room':name);
    for (const panel of setup) panel.hidden = name !== 'solo' && name !== 'network';
    document.getElementById('solo-rules').hidden = name !== 'solo';
    back.hidden = name === 'main';
    const origin=history.state?.csMenu?.parent;
    back.textContent = internet && name === 'network' ? '← Back to menu' : privateScreens.includes(name) ?
      origin==='friends'?'← Back to With friends':origin==='profile'?'← Back to profile':'← Back to menu' : '← Back';
    if (['solo','network'].includes(name)) document.getElementById('setup-title').textContent = name === 'network' ? 'Private multiplayer' : 'Solo match';
    if (focus) {
      const restored = document.getElementById(restore);
      const accountOpener = restored?.id === 'account-sign-in' && guest.hidden ? accountSummary :
        restored?.closest('#account-menu') ? accountSummary : restored;
      const target = accountOpener || menu.querySelector('.route-panel:not([hidden]) h1') || document.getElementById('setup-title');
      target?.focus({preventScroll:true});
    }
    if(privateScreens.includes(name))roomPanel.show(name);
    menu.dispatchEvent(new CustomEvent('cs-menu-screen', {detail:{screen:name}}));
  }

  const screenURL = name => {
    const url = new URL(location.href);
    if(unified){url.searchParams.delete('room');url.hash='';}
    if (name === 'network') url.searchParams.delete('screen');
    else url.searchParams.set('screen', name);
    return url;
  };
  function go(name, opener, focusId) {
    if (heldProfile || !routes.includes(name) || name === screen) return;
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
    if (heldProfile || screen === 'main') return;
    if (privateScreens.includes(screen)) {
      roomPanel.reset();
      if(history.state?.csMenu?.parent)history.back();
      else endRoom('main');
      return;
    }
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
  const production = unified || location.hostname === 'cs2.capstere.com' || internet;
  const roomOrigin = production ? location.origin : new URL(accountGame).origin;
  const actions=[['[data-family-link]','family'],['[data-join-code]','join'],['[data-private-link]','create']];
  for(const [selector,name] of actions){
    for(const link of menu.querySelectorAll(selector)){
      link.href=new URL('/play/fps/?screen='+name,roomOrigin);
      link.hidden=false;
      if(unified)link.onclick=event=>{
        if(event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
        event.preventDefault();go(name,link);
      };
    }
  }
  if(unified)menu.querySelector('.lb-brand').onclick=event=>{
    if(event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();endRoom('main');
  };
  menu.querySelector('[data-lan-link]').hidden = !local || production;
  fullscreenButton.hidden = !fullscreen.supported;
  fullscreenButton.onclick = () => fullscreen.toggle();
  document.addEventListener('fullscreenchange', () => {
    fullscreenButton.textContent = fullscreen.active ? 'Exit fullscreen' : 'Fullscreen';
  });
  addEventListener('popstate', () => {
    if (heldProfile) {
      history.pushState(heldProfile.state,'',heldProfile.url);
      return;
    }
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
  addEventListener('pagehide',()=>{profile.reset();roomPanel.reset();});
  addEventListener('pageshow', e => { if(e.persisted && (privateScreens.includes(screen)||screen==='profile'))show(initialScreen(new URL(location.href)),false); });
  const initial = initialScreen(new URL(location.href));
  if (history.state?.csMenu?.name !== initial) history.replaceState({csMenu:{name:initial}},'');
  show(initial, false);
}
if (typeof document !== 'undefined') mountMenu();
