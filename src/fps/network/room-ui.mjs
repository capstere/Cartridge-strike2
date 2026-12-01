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
  const root=document.createElement('section');root.id='online-room';root.hidden=true;root.dataset.menuInteractions='';
  root.innerHTML=`<div class="room-card" data-menu-transition>
    <header class="room-header">
      <div>
        <p class="room-eyebrow">${en.privateRoom}</p>
        <h2 id="room-title">${en.lobby}</h2>
        <p id="room-identity" class="muted"></p>
      </div>
      <div class="room-actions" role="group" aria-label="Room actions">
        <button type="button" id="room-public-tools" hidden>Public match controls</button>
        <button type="button" id="room-local-options">Options</button>
        <button type="button" id="room-leave">${en.leave}</button>
      </div>
    </header>
    <p id="room-result-summary" hidden></p><p id="room-earned" hidden></p>
    <div class="room-action-bar">
      <p id="room-help"></p>
      <div class="room-actions">
        <button type="button" id="room-ready" class="primary">${en.ready}</button>
        <button type="button" id="room-start">${en.startMatch}</button>
        <button type="button" id="room-rematch" class="primary">${en.rematch}</button>
        <button type="button" id="room-resume" class="primary">${en.resume}</button>
      </div>
    </div>
    <p id="room-notice" class="notice" role="status"></p>
    <div class="room-overview">
      <section class="room-map-card" aria-label="${en.matchMap}">
        <img id="room-map-preview" alt="" width="256" height="128">
        <div class="room-map-details">
          <h3 id="room-map-name"></h3>
          <p id="room-current-mode"></p>
          <div class="room-controls">
            <label id="room-map-label" hidden>${en.map} <select id="room-map"></select></label>
            <label id="room-mode-label" hidden>${en.mode} <select id="room-mode"></select></label>
          </div>
        </div>
      </section>
      <section class="room-setup" aria-labelledby="room-setup-title">
        <h3 id="room-setup-title">Your loadout</h3>
        <div class="room-controls">
          <label id="room-class-label">Class <select id="room-class"><option value="">Server loadout</option></select></label>
          <label id="room-team-label">${en.yourTeam} <select id="room-team"><option value="analysts">Analysts</option><option value="counterAnalysts">Counter Analysts</option></select></label>
          <label id="room-equipment-label" class="room-wide">${en.equipment} <select id="room-primary"></select></label>
        </div>
        <p id="room-kit" class="muted"></p>
        <p id="room-class-note" class="muted"></p>
      </section>
    </div>
    <div class="room-drawers">
      <details id="room-match-settings" class="room-drawer">
        <summary>Match settings</summary>
        <div class="room-drawer-content">
          <p id="room-rules" class="muted"></p>
          <p id="room-map-modes" class="muted" hidden></p>
          <div class="room-settings">
            <fieldset><legend>${en.matchRules}</legend>
              <div class="room-controls">
                <label>${en.matchLength}<select id="room-tdm-minutes"></select></label>
                <label>${en.targetKills}<select id="room-tdm-kills"></select></label>
                <label>${en.targetRounds}<select id="room-classic-wins"></select></label>
                <label id="room-friendly-fire-label" hidden>Friendly fire <select id="room-friendly-fire"><option value="off">${en.off}</option><option value="on">${en.on}</option></select></label>
              </div>
              <p id="room-friendly-fire-status" class="muted"></p>
            </fieldset>
            <fieldset><legend>${en.teamBots}</legend>
              <div class="room-controls">
                <label>Analysts<select id="room-analysts-bots"></select></label>
                <label>Counter Analysts<select id="room-counter-analysts-bots"></select></label>
                <label id="room-bot-difficulty-label" class="room-wide" hidden>${en.botDifficulty} <select id="room-bot-difficulty"></select></label>
              </div>
              <p id="room-bot-difficulty-status" class="muted"></p>
              <p class="muted">${en.botHelp}</p>
            </fieldset>
            <fieldset id="room-residents-settings"><legend>Map residents</legend>
              <div class="room-controls" id="room-residents" hidden>
                <label>Zombies <select id="room-zombies"><option value="off">${en.off}</option><option value="on">${en.on}</option></select></label>
                <label>${en.danceman} <select id="room-danceman"><option value="off">${en.off}</option><option value="on">${en.on}</option></select></label>
              </div>
              <p id="room-residents-status" class="muted"></p>
            </fieldset>
          </div>
        </div>
      </details>
      <details id="room-invite-tools" class="room-drawer">
        <summary>Invite</summary>
        <div class="room-drawer-content">
          <div class="room-actions">
            <button type="button" id="room-share">${en.shareLink}</button>
            <button type="button" id="room-invite" hidden aria-expanded="false" aria-controls="room-invitation">Create a private invitation</button>
          </div>
          <p id="room-share-help" class="muted">${en.shareHelp}</p>
          <input id="room-link" readonly aria-label="${en.roomLink}" hidden>
          <section class="room-invitation" id="room-invitation" hidden aria-labelledby="room-invitation-title">
            <h3 id="room-invitation-title">Private invitation</h3><p>Create one invitation for each player. A new invitation replaces the previous unused one.</p>
            <button type="button" data-invite-create>Create invitation</button>
            <div data-invite-output hidden><p>Invitation code <strong></strong> · Expires at <time></time></p>
              <label>Invitation link <input type="text" readonly autocomplete="off"></label>
              <button type="button" data-invite-share>Share or copy link</button></div>
            <p role="status"></p><button type="button" data-invite-revoke>Revoke shared access</button>
            <div data-invite-confirm hidden><p>Disconnect invited players and remove remembered invitation access for this room?</p>
              <button type="button" data-cancel>Keep access</button><button type="button" data-confirm>Revoke access</button></div>
          </section>
        </div>
      </details>
    </div>
    <section class="room-roster" aria-labelledby="room-roster-title">
      <h3 id="room-roster-title">Players</h3>
      <table><thead><tr><th scope="col">${en.player}</th><th scope="col" id="room-team-head">${en.team}</th><th scope="col">Status</th><th scope="col" data-score-column title="Kills">K</th><th scope="col" data-score-column title="Deaths">D</th><th scope="col" id="room-captures-head" hidden>Captures</th><th scope="col" id="room-points-head" hidden>Points</th></tr></thead><tbody id="room-roster"></tbody></table>
    </section>
  </div>`;
  document.body.append(root);const $=id=>root.querySelector('#'+id);let session,key='';
  const card=root.querySelector('.room-card'),overview=card.querySelector('.room-overview');
  const inviteTools=$('room-invite-tools'),matchSettings=$('room-match-settings');
  const scoreHeads=card.querySelectorAll('th[data-score-column]');
  const localOptions=document.createElement('section');
  localOptions.className='room-card';
  localOptions.id='room-options-view';
  localOptions.hidden=true;
  localOptions.innerHTML='<button type="button" id="room-options-back">← Back</button><h2>Options</h2><div id="room-local-settings"></div>';
  root.append(localOptions);
  let lobbyScrollTop=0;
  function showOptions(open,focus=true){
    if(open){
      lobbyScrollTop=root.scrollTop;
      settings?.('room-local-settings');
    }
    localOptions.hidden=!open;
    card.hidden=open;
    root.scrollTop=open?0:lobbyScrollTop;
    if(focus) $(open?'room-options-back':'room-local-options').focus({preventScroll:true});
  }
  $('room-local-options').onclick=()=>showOptions(true);
  $('room-options-back').onclick=()=>showOptions(false);
  root.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!localOptions.hidden&&!event.repeat){
      event.preventDefault();event.stopPropagation();showOptions(false);
    }
  });
  $('room-map').replaceChildren(...NETWORK_MAPS.map(map=>new Option(map.name,map.id)));
  $('room-map').onchange=()=>session.matchCommand('settings',{mapId:$('room-map').value});
  const modeLabels=MODE_NAMES;
  const shareHelp=$('room-share-help'),normalShareHelp=shareHelp.textContent;
  let shareContext='';
  const invitation=roomInvitation(root),moderation=roomModeration(root);
  const inApp=location.pathname.startsWith('/play/fps/');
  const privateAccess=inApp||new URLSearchParams(location.search).get('network')==='internet';
  function close(){
    showOptions(false,false);
    moderation.update(null);invitation.update('');
    root.hidden=true;session=null;rematchPointer=null;key='';
    lobbyScrollTop=0;root.scrollTop=0;inviteTools.open=matchSettings.open=false;
    $('room-link').hidden=true;$('room-link').value='';
  }
  $('room-leave').onclick=()=>{close();leave();};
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
    const publicRoom=moderation.isPublished();
    const link=new URL(inApp?'/play/fps/':publicRoom?'/profile':current.familyAlias?FAMILY_ROOM_PATH:location.pathname,location.origin);
    if(inApp){
      link.searchParams.set('screen',publicRoom?'profile':current.familyAlias?'family':'join');
      if(!publicRoom&&!current.familyAlias)link.searchParams.set('room',current.room.roomId);
    }
    if(publicRoom) link.hash='public-matches/'+encodeURIComponent(current.room.roomId);
    else if(!inApp&&!current.familyAlias){
      link.searchParams.set('network',new URLSearchParams(location.search).get('network')||'internet');
      link.searchParams.set('room',current.room.roomId);
    }
    try{if(navigator.share){await navigator.share({title:en.gameTitle,url:link.href});return;}
      await navigator.clipboard.writeText(link.href);if(session===current&&!current.closed)current.notice=en.linkCopied;
    }catch{
      if(session!==current||current.closed)return;
      const copy=$('room-link');
      copy.hidden=false;copy.value=link.href;
      if(inviteTools.open&&!card.hidden){copy.focus();copy.select();}
      current.notice=en.copySelection;
    }
  };
  return {hide:close,update(s){
    if(!s?.room)return;moderation.update(s);session=s;const state=s.room.state,self=state.actors.get(s.localPlayerId),waiting=state.phase==='waiting',result=state.phase==='results';
    const enteringResult=result&&root.dataset.phase!==state.phase;
    root.dataset.phase=state.phase;
    if(!result)rematchPointer=null;
    root.hidden=state.phase==='active'||state.phase==='countdown';
    if(root.hidden){
      if(!localOptions.hidden)showOptions(false,false);
      invitation.update('');return;
    }
    if(enteringResult&&!localOptions.hidden)showOptions(false,false);
    if(enteringResult){root.scrollTop=0;card.scrollTop=0;matchSettings.open=inviteTools.open=false;}
    overview.hidden=!waiting;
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
      const available=$('room-map-modes');
      available.hidden=map.modes.length<2;
      available.textContent=en.availableModes+' · '+map.modes.map(id=>modeLabels[id]).join(' · ');
      $('room-mode').replaceChildren(...map.modes.map(id=>new Option(modeLabels[id],id)));
    }
    $('room-map').value=map.id;$('room-map-label').hidden=!canEdit;
    $('room-mode-label').hidden=!canEdit||map.modes.length<2;
    $('room-current-mode').textContent=modeLabels[state.mode]||state.mode;
    $('room-map').disabled=$('room-mode').disabled=!canEdit;
    const published=moderation.isPublished();
    const nextShareContext=s.room.roomId+(published?'/public':'/private');
    if(shareContext!==nextShareContext){
      shareContext=nextShareContext;$('room-link').hidden=true;$('room-link').value='';
    }
    root.querySelector('.room-eyebrow').textContent=result?'Match complete':published?'Public match':s.familyAlias?en.familyRoom:en.privateRoom;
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
    $('room-residents-settings').hidden=!map.residents;
    $('room-residents').hidden=!canEdit;
    $('room-residents-status').hidden=!map.residents||canEdit;
    for(const [name,field] of residentFields){
      const select=$('room-'+name);
      const confirmed=state[field]?'on':'off';
      if(select.value!==confirmed)select.value=confirmed;
      select.disabled=!canEdit||!map.residents;
    }
    $('room-residents-status').textContent=`Zombies ${state.zombiesEnabled?en.on:en.off} · ${en.danceman} ${state.dancemanEnabled?en.on:en.off}`;
    $('room-equipment-label').hidden=!waiting||classic;
    $('room-kit').hidden=!waiting||classic||!self?.ready;
    $('room-class-label').hidden=!waiting;
    classPicker.disabled=loading||s.connectionState!=='connected';
    classPicker.options[0].disabled=true;
    classPicker.options[classPicker.options.length-1].disabled=!localArsenalProfile();
    $('room-class-note').textContent=classic?'Purchase class equipment during the buy phase.':'';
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
    const filled=state.mode==='ffa'?connected.length>=2:['analysts','counterAnalysts'].every(t=>connected.some(a=>a.team===t));
    const canStart=filled&&connected.every(a=>a.ready&&a.playerReady);
    $('room-ready').classList.toggle('primary',!self?.playerReady);
    $('room-start').classList.toggle('primary',Boolean(self?.playerReady));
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
    if(result)$('room-help').textContent=en.rematchHelp;
    else if(!self?.playerReady)$('room-help').textContent='Select Ready when you are set to play.';
    else if(!host)$('room-help').textContent='You are ready. The host starts the match.';
    else if(canStart)$('room-help').textContent='Everyone is ready.';
    else if(!filled)$('room-help').textContent=state.mode==='ffa'?'At least two players are needed to start.':'Both teams need a player to start.';
    else $('room-help').textContent='Waiting for the other players to be ready.';
    $('room-notice').textContent=loading?en.loadingMap(map.name):s.notice|| (s.connectionState==='reconnecting'?en.reconnectingHelp:'');
    let rows=[...state.actors.values()];if(result)try{rows=JSON.parse(state.results).players;}catch{}
    const showCaptures=result&&state.mode==='dom',showPoints=result&&['dom','ffa'].includes(state.mode);
    $('room-captures-head').hidden=!showCaptures;$('room-points-head').hidden=!showPoints;
    $('room-team-head').hidden=state.mode==='ffa';
    for(const head of scoreHeads)head.hidden=!result;
    const next=JSON.stringify([state.mode,state.phase,state.ownerId,rows.map(a=>[a.id,a.name,a.team,a.ready,a.playerReady,a.connected,a.bot,a.kills,a.deaths,a.handling?.points??a.points,a.captures])]);
    if(next===key)return;key=next;$('room-roster').replaceChildren();
    for(const a of (!result&&state.mode==='ffa'?rankPlayers(rows):rows)){
      const tr=document.createElement('tr');
      const player=a.name+(a.id===s.localPlayerId?en.you:'')+(a.sessionId===state.ownerId?en.host:'');
      const status=result?en.result:!a.connected?en.reconnecting:!a.ready?en.loading:a.bot?'Bot':a.playerReady?en.ready:en.waiting;
      const values=[player,...(state.mode==='ffa'?[]:[labels[a.team]]),status,
        ...(result?[a.kills||0,a.deaths||0]:[]),...(showCaptures?[a.captures||0]:[]),...(showPoints?[a.points||0]:[])];
      for(const [index,value] of values.entries()){
        const td=document.createElement('td');
        if(index===1&&state.mode!=='ffa')td.className='room-team '+a.team;
        td.textContent=String(value);tr.append(td);
      }
      $('room-roster').append(tr);
    }
  }};
}
