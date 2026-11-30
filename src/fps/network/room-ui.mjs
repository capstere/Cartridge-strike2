import {PRESETS,defaultArsenal} from '../arsenal.mjs';
import {localArsenalProfile} from '../arsenal-menu.mjs';
import {MODE_NAMES,MODE_GUIDES,rankPlayers,matchWinnerName} from '../match-presentation.mjs';
import {roomModeration} from './room-moderation.mjs';
import {roomInvitation} from './room-invitation.mjs';
import {accessText as en} from '../../../shared/multiplayer/access-english.mjs';
import {NETWORK_MAPS,networkMap} from '../../../shared/multiplayer/maps.mjs';
import {defaultOnlineCartridge,onlinePrimaries} from '../action-rules.mjs';
import {DIFFICULTIES,WEAPONS} from '../config.mjs';
import {FAMILY_ROOM_PATH} from '../../../shared/multiplayer/family-room.mjs';
import {BOT_COUNTS,CLASSIC_WINS,TDM_KILLS,TDM_MINUTES} from '../../../shared/multiplayer/rules.mjs';
const labels={analysts:'Analysts',counterAnalysts:'Counter Analysts',draw:en.draw};
const matchFields=[
  ['room-tdm-minutes','tdmMinutes',TDM_MINUTES],
  ['room-tdm-kills','tdmKills',TDM_KILLS],
  ['room-classic-wins','classicWins',CLASSIC_WINS],
  ['room-analysts-bots','analystsBots',BOT_COUNTS],
  ['room-counter-analysts-bots','counterAnalystsBots',BOT_COUNTS],
];
const residentFields=[['zombies','zombiesEnabled'],['danceman','dancemanEnabled']];
export function roomUi({leave,resume,activate,settings}){
  const style=document.createElement('style');style.textContent=`
  #online-room{position:fixed;inset:0;z-index:75;background:#0c1523f2;overflow:auto;padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom));color:#edf2e8;font:16px var(--lb-body,system-ui)}
  #online-room[hidden]{display:none}#online-room .room-card{max-width:850px;margin:auto;padding:20px;border:1px solid #426180;background:#132235}
  #online-room [hidden]{display:none!important}
  #online-room h2{font-size:clamp(24px,5vw,38px);margin:8px 0}#online-room .room-actions{display:flex;gap:10px;flex-wrap:wrap;margin:16px 0}
  #online-room .room-header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0 12px}
  #online-room .room-header .room-actions{margin:6px 0}
  #online-room #room-identity{margin:0;font-size:14px}
  #online-room .room-map-card > div{min-width:0}
  #online-room #room-map-label{display:grid;gap:4px;font-size:14px}
  #online-room #room-map{box-sizing:border-box;width:100%;min-width:0}
  #online-room button,#online-room select,#online-room input{font:inherit;padding:12px;min-height:44px;color:inherit;background:#21374f;border:1px solid #6d8ca9;border-radius:3px}
  #online-room button.primary{background:#83c1ff;color:#14201d;font-weight:700}#online-room button:disabled{opacity:.45}
  #online-room table{width:100%;border-collapse:collapse}#online-room td,#online-room th{text-align:left;padding:9px 5px;border-bottom:1px solid #3a526b;font-size:14px}
  #online-room .room-roster{overflow-x:auto}#online-room input{width:100%;box-sizing:border-box}#online-room .muted{color:#bfd0e2}
  #online-room .room-settings{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:14px 0}
  #online-room .room-settings fieldset{margin:0;padding:10px 12px 12px;min-width:0;border:1px solid #426180}
  #online-room .room-settings legend{padding:0 5px;font-size:13px;font-weight:700;letter-spacing:.06em;color:#83c1ff}
  #online-room .room-controls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 12px}
  #online-room .room-controls label{display:flex;min-width:0;flex-direction:column;align-items:stretch;justify-content:end;gap:4px;font-size:13px}
  #online-room .room-controls select{box-sizing:border-box;width:100%;min-width:0;padding:8px;font-size:16px}
  #online-room .room-controls select:disabled{opacity:1;color:#edf2e8;background:#132235;border-color:#426180}
  #online-room .room-controls .room-wide{grid-column:1/-1}
  #online-room .room-settings p{margin:8px 0 0;font-size:13px;line-height:1.35}
  #online-room[data-phase=results] :is(#room-rules,.room-map-card,#room-identity,#room-help){display:none}
  #online-room[data-phase=results] .room-card{display:flex;flex-direction:column}
  #online-room[data-phase=results] .room-header{display:contents}
  #online-room[data-phase=results] .room-header .room-actions{order:3}
  #online-room[data-phase=results] .room-settings{order:4}
  #online-room[data-phase=results] .room-options{order:5}
  #online-room[data-phase=results] #room-title{margin:0 0 6px}
  #online-room[data-phase=results] :is(#room-earned,#room-result-summary){margin:4px 0 8px}
  #online-room[data-phase=results] #room-notice:empty{display:none}
  #online-room[data-phase=results] .room-roster{order:1}
  #online-room[data-phase=results] .room-card>.room-actions{order:2}
  #online-room .room-options{display:flex;align-items:center;flex-wrap:wrap;gap:8px 16px;margin:12px 0;font-size:14px}
  #online-room .room-options p{margin:0;color:#bfd0e2}
  #online-room .room-residents{display:flex;flex-wrap:wrap;gap:8px 16px}
  @media(max-width:680px){
    #online-room .room-card{padding:12px}
    #online-room .room-settings{grid-template-columns:1fr}
  }
  #online-room .notice{color:#bedaff;min-height:1.3em}#online-room .room-eyebrow{letter-spacing:.15em;color:#83c1ff;font-size:12px}
  `;document.head.append(style);
  const root=document.createElement('section');root.id='online-room';root.hidden=true;root.dataset.menuInteractions='';
  root.innerHTML=`<div class="room-card" data-menu-transition>
    <div class="room-eyebrow">${en.privateRoom}</div>
    <header class="room-header">
      <h2 id="room-title">${en.lobby}</h2>
      <div class="room-actions"><button type="button" id="room-public-tools" hidden>Public match controls</button><button type="button" id="room-invite" hidden aria-expanded="false" aria-controls="room-invitation">Invite a friend</button><button id="room-share">${en.shareLink}</button><button type="button" id="room-local-options">Options</button><button id="room-leave">${en.leave}</button></div>
    </header>
    <section class="room-invitation" id="room-invitation" hidden aria-label="Private invitation">
      <h3>Invite a friend</h3><p>Create one invitation for each player. A new invitation replaces the previous unused one.</p>
      <button type="button" data-invite-create>Create invitation</button>
      <div data-invite-output hidden><p>Invitation code <strong></strong> · Expires at <time></time></p>
        <label>Invitation link <input type="text" readonly autocomplete="off"></label>
        <button type="button" data-invite-share>Share or copy link</button></div>
      <p role="status"></p><button type="button" data-invite-revoke>Revoke shared access</button>
      <div data-invite-confirm hidden><p>Disconnect invited players and remove remembered invitation access for this room?</p>
        <button type="button" data-cancel>Keep access</button><button type="button" data-confirm>Revoke access</button></div>
    </section>
    <input id="room-link" readonly aria-label="${en.roomLink}" hidden>
    <p id="room-share-help" class="muted" hidden>${en.shareHelp}</p>
    <p id="room-identity" class="muted"></p>
    <p id="room-result-summary" hidden></p><p id="room-earned" hidden></p>
    <p id="room-rules"></p>
    <div class="room-options">
      <label id="room-friendly-fire-label" hidden>Friendly fire <select id="room-friendly-fire"><option value="off">${en.off}</option><option value="on">${en.on}</option></select></label>
      <p id="room-friendly-fire-status"></p>
      <label id="room-bot-difficulty-label" hidden>${en.botDifficulty} <select id="room-bot-difficulty"></select></label>
      <p id="room-bot-difficulty-status"></p>
      <div class="room-residents" id="room-residents" hidden>
        <label>Zombies <select id="room-zombies"><option value="off">${en.off}</option><option value="on">${en.on}</option></select></label>
        <label>${en.danceman} <select id="room-danceman"><option value="off">${en.off}</option><option value="on">${en.on}</option></select></label>
      </div>
      <p id="room-residents-status"></p>
    </div>
    <div class="room-actions">
      <label id="room-class-label">Class <select id="room-class"><option value="">Server loadout</option></select><small id="room-class-note"></small></label>
      <label id="room-equipment-label">${en.equipment} <select id="room-primary"></select><small id="room-kit"></small></label>
      <label id="room-team-label">${en.yourTeam} <select id="room-team"><option value="analysts">Analysts</option><option value="counterAnalysts">Counter Analysts</option></select></label>
      <button id="room-ready" class="primary">${en.ready}</button><button id="room-start" class="primary">${en.startMatch}</button>
      <button id="room-rematch" class="primary">${en.rematch}</button><button id="room-resume" class="primary">${en.resume}</button>
    </div>
    <p id="room-help"></p><p id="room-notice" class="notice" role="status"></p>
    <div class="room-roster">
      <table><thead><tr><th>${en.player}</th><th>${en.team}</th><th>Status</th><th>K</th><th>D</th><th id="room-captures-head" hidden>Captures</th><th id="room-points-head" hidden>Points</th></tr></thead><tbody id="room-roster"></tbody></table>
    </div>
  </div>`;
  document.body.append(root);const $=id=>root.querySelector('#'+id);let session,key='';
  const card=root.querySelector('.room-card');
  const localOptions=document.createElement('section');
  localOptions.className='room-card';
  localOptions.id='room-options-view';
  localOptions.hidden=true;
  localOptions.innerHTML='<button type="button" id="room-options-back">← Back</button><h2>Options</h2><div id="room-local-settings"></div>';
  root.append(localOptions);
  function showOptions(open,focus=true){
    if(open)settings?.('room-local-settings');
    localOptions.hidden=!open;
    card.hidden=open;
    root.scrollTop=0;
    if(focus) $(open?'room-options-back':'room-local-options').focus({preventScroll:true});
  }
  $('room-local-options').onclick=()=>showOptions(true);
  $('room-options-back').onclick=()=>showOptions(false);
  root.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!localOptions.hidden&&!event.repeat){
      event.preventDefault();event.stopPropagation();showOptions(false);
    }
  });
  $('room-rules').insertAdjacentHTML('afterend',`<div class="room-settings">
    <fieldset><legend>${en.matchRules}</legend>
      <div class="room-controls">
        <label class="room-wide" hidden>${en.mode}<select id="room-mode"></select></label>
        <label>${en.matchLength}<select id="room-tdm-minutes"></select></label>
        <label>${en.targetKills}<select id="room-tdm-kills"></select></label>
        <label>${en.targetRounds}<select id="room-classic-wins"></select></label>
      </div>
    </fieldset>
    <fieldset><legend>${en.teamBots}</legend>
      <div class="room-controls">
        <label>Analysts<select id="room-analysts-bots"></select></label>
        <label>Counter Analysts<select id="room-counter-analysts-bots"></select></label>
      </div>
      <p class="muted">${en.botHelp}</p>
    </fieldset>
  </div>`);
  $('room-rules').insertAdjacentHTML('beforebegin',`<section class="room-map-card" aria-label="${en.matchMap}">
    <img id="room-map-preview" alt="" width="256" height="128">
    <div><h3 id="room-map-name"></h3><p id="room-map-modes"></p>
    <label id="room-map-label" hidden>${en.map} <select id="room-map"></select></label></div>
  </section>`);
  $('room-map').replaceChildren(...NETWORK_MAPS.map(map=>new Option(map.name,map.id)));
  $('room-map').onchange=()=>session.matchCommand('settings',{mapId:$('room-map').value});
  const modeLabels=MODE_NAMES;
  const shareHelp=$('room-share-help'),normalShareHelp=shareHelp.textContent;
  let shareContext='';
  const invitation=roomInvitation(root),moderation=roomModeration(root);
  const privateAccess=new URLSearchParams(location.search).get('network')==='internet';
  $('room-leave').onclick=()=>{localOptions.hidden=true;card.hidden=false;moderation.update(null);invitation.update('');root.hidden=true;session=null;leave();};
  $('room-ready').onclick=()=>{activate();const a=session.room.state.actors.get(session.localPlayerId);session.matchCommand('ready',{ready:!a.playerReady});};
  $('room-start').onclick=()=>{activate();session.matchCommand('start');};
  const rematch=$('room-rematch');
  let rematchPointer=null;
  rematch.addEventListener('pointerdown',event=>{
    if(event.button===0)rematchPointer=event.pointerId;
  });
  rematch.addEventListener('pointercancel',()=>{rematchPointer=null;});
  rematch.onclick=event=>{
    // A held gameplay touch can end after the result panel has appeared.
    // A pointer activation must have begun on this button.
    const pressed=rematchPointer!==null&&(!('pointerId' in event)||event.pointerId===rematchPointer);
    rematchPointer=null;
    if((event.detail!==0||event.pointerType)&&!pressed)return;
    if(session?.room?.state.phase!=='results')return;
    activate();
    session.matchCommand('rematch');
  };
  const classPicker=$('room-class');
  classPicker.append(...PRESETS.map(preset=>new Option(preset.name,preset.id)),new Option('Equipped class','equipped'));
  classPicker.onchange=()=>{
    const value=classPicker.value;
    if(value==='equipped'){
      const profile=localArsenalProfile();
      if(profile)session.selectClass(profile);
    }else if(PRESETS.some(preset=>preset.id===value)){
      session.selectClass({...defaultArsenal(),selected:value});
    }
  };
  $('room-primary').onchange=()=>session.matchCommand('loadout',{primary:$('room-primary').value});
  $('room-friendly-fire').onchange=()=>session.matchCommand('friendlyFire',{friendlyFire:$('room-friendly-fire').value==='on'});
  $('room-bot-difficulty').replaceChildren(...Object.values(DIFFICULTIES).map(({id,name})=>new Option(name,id)));
  $('room-bot-difficulty').onchange=()=>session.setBotDifficulty($('room-bot-difficulty').value);
  $('room-team').onchange=()=>session.matchCommand('team',{team:$('room-team').value});
  $('room-mode').onchange=()=>session.matchCommand('settings',{mode:$('room-mode').value});
  $('room-resume').onclick=()=>{root.hidden=true;resume();};
  for(const [id,field,choices] of matchFields){
    const select=$(id);
    select.replaceChildren(...choices.map(value=>new Option(String(value),String(value))));
    select.onchange=()=>{
      const value=Number(select.value);
      select.value=String(session.room.state[field]);
      session.matchCommand('settings',{[field]:value});
    };
  }
  for(const [name,field] of residentFields){
    const select=$('room-'+name);
    select.onchange=()=>{
      const value=select.value==='on';
      select.value=session.room.state[field]?'on':'off';
      session.matchCommand('residents',{[name]:value});
    };
  }
  $('room-share').onclick=async()=>{
    const current=session;if(!current?.room)return;
    shareHelp.hidden=false;
    const publicRoom=moderation.isPublished();
    const link=new URL(publicRoom?'/profile':current.familyAlias?FAMILY_ROOM_PATH:location.pathname,location.origin);
    if(publicRoom) link.hash='public-matches/'+encodeURIComponent(current.room.roomId);
    else if(!current.familyAlias){
      link.searchParams.set('network',new URLSearchParams(location.search).get('network')||'internet');
      link.searchParams.set('room',current.room.roomId);
    }
    try{if(navigator.share){await navigator.share({title:en.gameTitle,url:link.href});return;}
      await navigator.clipboard.writeText(link.href);if(session===current&&!current.closed)current.notice=en.linkCopied;
    }catch{if(session!==current||current.closed)return;$('room-link').hidden=false;$('room-link').value=link.href;$('room-link').focus();$('room-link').select();current.notice=en.copySelection;}
  };
  return {hide(){showOptions(false,false);moderation.update(null);invitation.update('');root.hidden=true;session=null;rematchPointer=null;key='';$('room-link').hidden=true;shareHelp.hidden=true;},update(s){
    if(!s?.room)return;moderation.update(s);session=s;const state=s.room.state,self=state.actors.get(s.localPlayerId),waiting=state.phase==='waiting',result=state.phase==='results';
    const enteringResult=result&&root.dataset.phase!==state.phase;
    root.dataset.phase=state.phase;
    if(!result)rematchPointer=null;
    if(!waiting&&!localOptions.hidden)showOptions(false,false);
    root.hidden=state.phase==='active'||state.phase==='countdown';if(root.hidden){invitation.update('');return;}
    if(enteringResult){root.scrollTop=0;root.querySelector('.room-card').scrollTop=0;}
    root.querySelector('.room-eyebrow').textContent=result?'Match complete':en.privateRoom;
    $('room-title').textContent=result?(state.winner==='draw'?en.draw:en.winner(matchWinnerName(state.winner,state.actors.values(),labels),state.mode==='ffa')):en.lobby;
    const classic=state.mode==='classic';
    $('room-rules').textContent=classic?en.classicRules:MODE_GUIDES[state.mode]||en.tdmRules;
    const map=networkMap(state.mapId);
    if(!map)return;
    const loading=s.worldRevision!==state.worldRevision||!self?.ready;
    const host=state.ownerId===s.room.sessionId,canEdit=waiting&&host&&!loading&&s.connectionState==='connected';
    invitation.update(privateAccess&&canEdit&&moderation.allowsPrivateInvites()?s.room.roomId:'');
    if($('room-map-preview').dataset.map!==map.id){
      $('room-map-preview').dataset.map=map.id;
      $('room-map-preview').src='../'+map.preview;
      $('room-map-preview').alt=en.preview(map.name);
      $('room-map-name').textContent=map.name;
      $('room-map-modes').textContent=map.modes.map(id=>modeLabels[id]).join(' · ');
      $('room-mode').replaceChildren(...map.modes.map(id=>new Option(modeLabels[id],id)));
    }
    $('room-map').value=map.id;$('room-map-label').hidden=!canEdit;
    $('room-mode').parentElement.hidden=!canEdit||map.modes.length<2;
    $('room-map').disabled=$('room-mode').disabled=!canEdit;
    const published=moderation.isPublished();
    const nextShareContext=s.room.roomId+(published?'/public':'/private');
    if(shareContext!==nextShareContext){
      shareContext=nextShareContext;shareHelp.hidden=true;$('room-link').hidden=true;$('room-link').value='';
    }
    root.querySelector('.room-eyebrow').textContent=published?'Public match':s.familyAlias?en.familyRoom:en.privateRoom;
    $('room-share').textContent=published?'Share public match':en.shareLink;
    $('room-identity').textContent=s.familyAlias||en.roomIdentity(s.room.roomId,state.matchId);
    shareHelp.textContent=published?'Share this link with a friend. Sign in to join while a seat is available.':s.familyAlias?en.familyShareHelp:normalShareHelp;
    if($('room-mode').value!==state.mode)$('room-mode').value=state.mode;
    $('room-tdm-minutes').parentElement.hidden=classic;
    $('room-tdm-kills').parentElement.hidden=classic||state.mode==='dom';
    $('room-classic-wins').parentElement.hidden=!classic;
    for(const [id,field] of matchFields){
      const select=$(id),confirmed=String(state[field]);
      if(select.value!==confirmed)select.value=confirmed;
      select.disabled=!canEdit;
    }
    $('room-friendly-fire-label').hidden=!canEdit||state.mode==='ffa';
    $('room-friendly-fire').disabled=!canEdit;
    $('room-friendly-fire').value=state.friendlyFire?'on':'off';
    $('room-friendly-fire-status').hidden=canEdit||state.mode==='ffa';
    $('room-friendly-fire-status').textContent=en.friendlyFire+' · '+(state.friendlyFire?en.on:en.off);
    const canSetDifficulty=canEdit;
    $('room-bot-difficulty-label').hidden=!canSetDifficulty;
    $('room-bot-difficulty').value=state.botDifficulty;
    $('room-bot-difficulty-status').hidden=canSetDifficulty;
    $('room-bot-difficulty-status').textContent=en.botDifficulty+' · '+DIFFICULTIES[state.botDifficulty].name;
    $('room-residents').hidden=!map.residents||!canEdit;
    $('room-residents-status').hidden=!map.residents||canEdit;
    for(const [name,field] of residentFields){
      const select=$('room-'+name);
      const confirmed=state[field]?'on':'off';
      if(select.value!==confirmed)select.value=confirmed;
      select.disabled=!canEdit||!map.residents;
    }
    $('room-residents-status').textContent=`Zombies ${state.zombiesEnabled?en.on:en.off} · ${en.danceman} ${state.dancemanEnabled?en.on:en.off}`;
    $('room-equipment-label').hidden=!waiting||state.mode==='classic';
    $('room-class-label').hidden=!waiting;
    classPicker.disabled=loading||s.connectionState!=='connected';
    classPicker.options[0].disabled=true;
    classPicker.options[classPicker.options.length-1].disabled=!localArsenalProfile();
    $('room-class-note').textContent=classic?'Purchase class equipment during the buy phase.':'Your chosen class is issued on deployment.';
    if(self?.ready&&waiting){
      if($('room-primary').dataset.team!==self.team){
        $('room-primary').dataset.team=self.team;
        $('room-primary').replaceChildren(...onlinePrimaries(self.team).map(id=>new Option(WEAPONS[id].name,id)));
      }
      const kit=s.classChoice?.team===self.team?s.classChoice.kit:null;
      const classValue=kit?(PRESETS.some(preset=>preset.id===kit.id)?kit.id:'equipped'):'';
      if(classPicker.value!==classValue)classPicker.value=classValue;
      $('room-primary').value=kit?.primary.id??self.loadout;
      $('room-kit').textContent=en.deploymentKit(kit?.name,WEAPONS[kit?.secondary.id??self.pistol].name,
        WEAPONS[kit?.equipment??defaultOnlineCartridge].name);
    }
    $('room-team-label').hidden=!waiting||state.mode==='ffa';$('room-team').value=self?.team||'analysts';
    $('room-ready').hidden=!waiting;$('room-ready').textContent=self?.playerReady?en.notReady:en.ready;
    const connected=[...state.actors.values()].filter(a=>a.connected);
    const canStart=connected.every(a=>a.ready&&a.playerReady)&&(state.mode==='ffa'?connected.length>=2:['analysts','counterAnalysts'].every(t=>connected.some(a=>a.team===t)));
    $('room-start').hidden=!waiting||!host;$('room-start').disabled=!canEdit||!canStart;
    $('room-ready').disabled=loading||s.connectionState!=='connected';$('room-rematch').hidden=!result;$('room-resume').hidden=true;
    $('room-result-summary').hidden=!result;
    if(result){
      const reasons={rounds:en.roundsWon(state.scoreTarget),score:en.scoreLimit,forfeit:en.forfeit,time:en.timeLimit};
      $('room-result-summary').textContent=`${state.mode==='ffa'?MODE_NAMES.ffa:state.analysts+' – '+state.counterAnalysts} · ${reasons[state.reason]||''}`;
    }
    const credit=result?s.progression:null;
    $('room-earned').hidden=!credit;
    if(credit){
      const weapons=(credit.weapons||[]).map(w=>(WEAPONS[w.id]?.name||'Weapon')+' +'+w.xp+' XP');
      $('room-earned').textContent=[credit.ranked?'Account rewards':'Unranked match',credit.xp+' XP',credit.assists+' assists',credit.headshots+' headshots',...weapons].join(' · ');
    }
    $('room-help').textContent=result?en.rematchHelp:waiting?en.readyHelp:en.startHelp;
    $('room-notice').textContent=loading?en.loadingMap(map.name):s.notice|| (s.connectionState==='reconnecting'?en.reconnectingHelp:'');
    let rows=[...state.actors.values()];if(result)try{rows=JSON.parse(state.results).players;}catch{}
    const showCaptures=result&&state.mode==='dom',showPoints=result&&['dom','ffa'].includes(state.mode);
    $('room-captures-head').hidden=!showCaptures;$('room-points-head').hidden=!showPoints;
    const next=JSON.stringify([state.mode,state.phase,state.ownerId,rows.map(a=>[a.id,a.name,a.team,a.ready,a.playerReady,a.connected,a.kills,a.deaths,a.handling?.points??a.points,a.captures])]);
    if(next===key)return;key=next;$('room-roster').replaceChildren();
    for(const a of (!result&&state.mode==='ffa'?rankPlayers(rows):rows)){const tr=document.createElement('tr');for(const value of [a.name+(a.id===s.localPlayerId?en.you:'')+(a.sessionId===state.ownerId?en.host:''),state.mode==='ffa'?'Individual':labels[a.team],result?en.result:!a.connected?en.reconnecting:!a.ready?en.loading:a.playerReady?en.ready:en.waiting,a.kills||0,a.deaths||0,...(showCaptures?[a.captures||0]:[]),...(showPoints?[a.points||0]:[])]){const td=document.createElement('td');td.textContent=String(value);tr.append(td);}$('room-roster').append(tr);}
  }};
}
