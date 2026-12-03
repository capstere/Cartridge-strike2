// Combat feedback adapted from Riposte 5.6.0, 09-game and shell.html.
// Copyright (c) 2026 BenDBSS. See licenses/riposte-MIT.txt.
import {combatOpponents} from './bonuses.mjs';
import {WEAPONS} from './config.mjs';
import {activeControl} from './combat-flow.mjs';
import {equippedDefinition} from './arsenal.mjs';
import {isLowAmmo} from './focus-hud.mjs';

const $ = id => document.getElementById(id);
const hitDurations = {body: .5, head: .5, kill: .7};
const weaponName = id => WEAPONS[id]?.name || id || 'Environment';
const setText = (node,value) => { if (node.textContent !== String(value)) node.textContent = String(value); };
const belongsTo = (e,p) => e.actorId === p.id && (e.lifeId ?? 0) === (p.lifeId ?? 0) &&
  (e.controlEpoch ?? 0) === (p.controlEpoch ?? 0);

// A shell or blast can cause multiple legitimate damage records in one tick.
// Keep those records for simulation and scoring. Present one confirmed accent per action.
export function presentationBatch(events, player, time) {
  if (!events.some(e => e.type === 'combat-hit')) return events;
  const best = new Map();
  for (const e of events) {
    if (e.type !== 'combat-hit' || !player?.alive || !belongsTo(e,player) || time - e.time > .6) continue;
    const key = e.actionId || `${e.actorId}/${e.time}`;
    const previous = best.get(key);
    const priority = Number(!!e.lethal)*2 + Number(!!e.head);
    if (!previous || priority > previous.priority) best.set(key,{event:e,priority});
  }
  const accents = new Set(Array.from(best.values(), hit => hit.event));
  return events.filter(e => e.type !== 'combat-hit' || accents.has(e));
}

export function reloadCaption(actor, item, time, controls) {
  if (actor.reloadUntil > time) {
    const action = {shellStart:'Opening',shell:'Loading shell',shellEnd:'Closing',seated:'Magazine seated'}[actor.reloadPhase] || 'Reloading';
    return `${action} · ${(actor.reloadUntil-time).toFixed(1)} s`;
  }
  if (actor.boltUntil > time) return 'Cycling';
  if (!isLowAmmo(equippedDefinition(actor),item)) return '';
  if (!item.reserve) return 'No reserve';
  return controls.pad ? 'X / □ · Reload' : controls.touch ? 'Tap Reload' : `${controls.keyboard.label('reload')} · Reload`;
}

function appendEntry(host, entry, expires, limit) {
  entry.dataset.expires = expires;
  host.append(entry);
  while (host.childElementCount > limit) host.firstElementChild.remove();
}
function expire(host,time) {
  while (host.firstElementChild && Number(host.firstElementChild.dataset.expires) <= time) host.firstElementChild.remove();
}
function span(tag,text,className) {
  const el=document.createElement(tag);
  el.textContent=text;
  if(className) el.className=className;
  return el;
}

function controlStatus(flow, team, inside, distance, compact) {
  if (flow.contested) return compact ? 'Contested' : 'CONTESTED · BOTH TEAMS PRESENT';
  const percent = Math.round(flow.progress * 100);
  if (flow.capturing === team) return compact ? `Capturing ${percent}%` : `CAPTURING ${percent} %`;
  if (compact && flow.capturing) return `Enemy taking ${percent}%`;
  if (flow.owner === team) {
    if (compact) return inside ? 'Holding' : 'Held';
    return inside ? 'HOLD THE ZONE · CONTROL POINTS' : 'YOUR TEAM CONTROLS THE ZONE';
  }
  if (flow.owner) return compact ? 'Enemy held' : 'ENEMY CONTROL';
  return compact ? 'Capture' : `CAPTURE · ${distance} m`;
}

export class CombatHUD {
  constructor(settings) {
    this.settings=settings;
    this.root=document.createElement('div');
    this.root.id='combat-feedback';
    this.root.innerHTML=`<section id="control-card" hidden><small>CONTROL ZONE · ENDLESS</small><strong id="control-name"></strong><span id="control-state"></span><div class="control-progress"><i></i></div><footer><span id="control-clock"></span><span id="control-score"></span></footer></section>
      <section id="combat-session"><span>SESSION</span><b>0</b><small></small></section>
      <div id="combat-rewards" role="status" aria-live="polite"></div>
      <div id="combat-hit-label" hidden></div><div id="combat-warning" hidden></div>`;
    $('hud').append(this.root);
    this.nodes=Object.fromEntries(Array.from(this.root.querySelectorAll('[id]'), n=>[n.id,n]));
    this.marker=$('hitmarker'); this.feed=$('killfeed'); this.rewards=$('combat-rewards');
    this.directionsRoot=$('damage-direction');
    this.motion=matchMedia('(prefers-reduced-motion: reduce)');
    this.arcs=Array.from(this.directionsRoot.children, node=>({node,at:-Infinity,x:0,z:0}));
    this.reset();
  }
  reset() {
    if(this.game){this.directionCutoff={game:this.game,scope:this.scope};}
    // Replay exit can reset twice without a live world frame in between.
    if(this.directionCutoff)this.directionCutoff.time=this.directionCutoff.game.state.time;
    this.scope=null; this.game=null; this.lastSerial=0; this.lastReward=0;
    this.hitUntil=this.warnUntil=this.recoveryUntil=0; this.lastHp=null;
    this.marker.getAnimations().forEach(a=>a.cancel());
    this.marker.hidden=true; delete this.marker.dataset.kind;
    this.nodes['combat-hit-label'].hidden=this.nodes['combat-warning'].hidden=true;
    this.feed.replaceChildren(); this.rewards.replaceChildren();
    for (const arc of this.arcs) { arc.at=-Infinity; arc.node.hidden=true; }
  }
  sync(g) {
    const p=g.player;
    const scope=[g.state.round,p.id,p.lifeId,p.controlEpoch].join('/');
    if (this.game===g && this.scope===scope) return;
    if(this.game)this.reset();
    this.game=g; this.scope=scope;
    if(this.directionCutoff?.game!==g || this.directionCutoff.scope!==scope ||
       g.state.time<this.directionCutoff.time) this.directionCutoff=null;
  }
  hit(e) {
    const kind=e.lethal?'kill':e.head?'head':'body',duration=hitDurations[kind];
    this.hitUntil=e.time+duration;
    const marker=this.marker, label=this.nodes['combat-hit-label'];
    marker.dataset.kind=label.dataset.kind=kind;
    marker.toggleAttribute('data-head',!!e.head);
    setText(label,e.lethal?'ELIMINATED':e.head?'HEADSHOT':'HIT');
    marker.hidden=label.hidden=false;
    const reduced=this.settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
    marker.getAnimations().forEach(a=>a.cancel());
    const keyframes=reduced?[{opacity:1,offset:.72},{opacity:0}]:[
      {opacity:1,transform:'scale(1.4)'},{opacity:1,transform:'scale(1)',offset:.15},
      {opacity:1,transform:'scale(1)',offset:.7},{opacity:0,transform:'scale(1.05)'}];
    marker.animate(keyframes,{duration:duration*1000,fill:'forwards'});
    const ring=marker.lastElementChild;
    ring.getAnimations().forEach(a=>a.cancel());
    if(e.lethal && !reduced)ring.animate([{opacity:1,transform:'scale(.55)'},{opacity:0,transform:'scale(1.5)'}],{duration:380});
  }
  reward(e,now) {
    const xp=e.type==='reward', amount=xp?e.xp:e.points;
    if (!Number.isSafeInteger(amount) || amount<=0) return;
    const row=document.createElement('div'); row.dataset.kind=xp?'xp':e.kind;
    const title=xp?({assist:'Assist',headshot:'Headshot',kill:'Elimination'}[e.kind]):e.title;
    row.append(span('b',`+${amount}`),span('span',xp?'Match XP':'Session points'),span('small',title||''));
    appendEntry(this.rewards,row,now+2.2,3);
  }
  kill(e,g) {
    const source=g.actors.find(a=>a.id===e.sourceId), victim=g.actors.find(a=>a.id===e.actorId);
    const row=document.createElement('div');
    row.dataset.local=e.sourceId===g.player.id?'source':e.actorId===g.player.id?'victim':'';
    if(e.sourceId!==e.actorId)row.append(span('span',e.sourceName||source?.name||'Environment',source?.team));
    row.append(span('i',weaponName(e.weapon)));
    if(e.head && WEAPONS[e.weapon]?.magazine)row.append(span('small','Head','feed-head'));
    row.append(span('span',e.targetName||victim?.name||'Unknown',victim?.team));
    appendEntry(this.feed,row,e.time+6.2,5);
  }
  damage(e) {
    if(this.directionCutoff && e.time<=this.directionCutoff.time)return;
    const {x,z}=e.direction||{};
    const length=Math.hypot(x,z);
    if (!(length>.001) || !Number.isFinite(length) || e.sourceId===e.actorId) return;
    // Direction is the public incoming vector on this hit. Never read a hidden actor position.
    let arc=this.arcs.find(a=>e.time-a.at<1.6 && (a.x*x+a.z*z)/length>.94);
    arc??=this.arcs.reduce((oldest,next)=>next.at<oldest.at?next:oldest);
    Object.assign(arc,{at:e.time,x:x/length,z:z/length});
  }
  directions(actor,time,yaw) {
    const steady=this.settings.reducedMotion||this.motion.matches;
    const blood=this.settings.blood||'standard';
    if(this.directionsRoot.dataset.blood!==blood)this.directionsRoot.dataset.blood=blood;
    for(const arc of this.arcs){
      const age=time-arc.at;
      const remaining=1.6-age;
      const visible=!!actor?.alive && age>=0 && remaining>0;
      arc.node.hidden=!visible;
      if(!visible)continue;
      arc.node.style.opacity=String(Math.min(1,remaining*1.3)*(this.settings.reducedFlash?.65:1));
      const scale=steady?1:1+Math.max(0,remaining-1.4)*1.5;
      arc.node.style.transform=`translate(-50%, -50%) rotate(${yaw-Math.atan2(arc.x,arc.z)}rad) scale(${scale})`;
    }
  }
  events(events,g) {
    if (!g.player) return;
    this.sync(g);
    const now=g.state.time, local=g.player;
    for (const e of events) {
      if(!['combat-hit','combat-medal','reward','kill','damage'].includes(e.type))continue;
      const serial=e.eventId??e.serial, channel=e.type==='reward'?'lastReward':'lastSerial';
      if(!Number.isSafeInteger(serial)||serial<=this[channel]) continue;
      this[channel]=serial;
      if(this.root.ownerDocument.hidden||!Number.isFinite(e.time)||now-e.time>.7)continue;
      if(e.type==='kill'){
        if(e.actorId!==local.id || belongsTo(e,local))this.kill(e,g);
        continue;
      }
      if(e.type==='damage'){
        if(belongsTo(e,local))this.damage(e);
        if(e.sourceId!==local.id || e.actorId===local.id)continue;
        let warning='';
        if(g.hostages.some(h=>h.id===e.actorId))warning='HOSTAGE HIT · NO AWARD';
        else if(e.team===local.team && !combatOpponents(local,g.actors.find(a=>a.id===e.actorId),g.state.mode))warning='FRIENDLY FIRE · TEAMMATE';
        if(warning){this.warnUntil=e.time+1.5;setText(this.nodes['combat-warning'],warning);}
      }else if(belongsTo(e,local)){
        if(e.type==='combat-hit'&&local.alive)this.hit(e);
        else if(e.type!=='combat-hit')this.reward(e,e.time);
      }
    }
  }
  update(g,view=g.player) {
    const p=g.player; if (!p || !view) return;
    this.sync(g);
    const t=g.state.time, f=g.state.combatFlow, z=activeControl(g), card=this.nodes['control-card'];
    card.hidden=!z; $('objectives').hidden=!!z;
    $('spawn-protection').style.top=z?(innerWidth<=900?'162px':'180px'):'';
  if(z){
   setText(card.querySelector('small'),`CONTROL ZONE · FF ${g.config.friendlyFire?'ON':'OFF'}`);
   setText(this.nodes['control-name'],z.name);
   const inside=f.occupants.includes(p.id),distance=Math.round(Math.hypot(p.x-z.x,p.z-z.z));
   const compact=this.settings.hudMode==='clean' && document.documentElement.classList.contains('touch-fps');
   setText(this.nodes['control-state'],controlStatus(f,g.team,inside,distance,compact));
   card.dataset.state=f.contested?'contested':f.owner===g.team?'owned':'neutral';card.querySelector('i').style.width=`${f.capturing?f.progress*100:f.owner?100:0}%`;
   const bearing=Math.atan2(-(z.x-p.x),-(z.z-p.z))-p.yaw,relative=Math.atan2(Math.sin(bearing),Math.cos(bearing));
   setText(this.nodes['control-clock'],`${distance<3?'●':Math.abs(relative)<.55?'↑':relative>0?'←':'→'} ${distance} m · moves in ${Math.max(0,Math.ceil(f.rotateAt-t))} s`);
   setText(this.nodes['control-score'],`${compact?'Zone ':''}A ${f.scores.analysts} · CA ${f.scores.counterAnalysts}`);
  }
    const c=p.combat, session=this.nodes['combat-session'];
    session.hidden=!c;
    if(c){setText(session.querySelector('b'),c.points);setText(session.querySelector('small'),`${p.kills} K · ${c.assists} A · ${p.deaths} D / best streak ${c.bestStreak}`);}
    this.marker.hidden=this.nodes['combat-hit-label'].hidden=t>=this.hitUntil || !p.alive;
    this.nodes['combat-warning'].hidden=t>=this.warnUntil || !p.alive;
    expire(this.feed,t); expire(this.rewards,t);
    const item=g.item(view), definition=equippedDefinition(view), cap=definition?.magazine;
    const pips=$('ammo-pips'); pips.hidden=!(cap>0) || !item;
    if(!pips.hidden){
      pips.style.setProperty('--segments',String(Math.min(cap,10)));
      pips.style.setProperty('--remaining',`${Math.min(100,100*item.ammo/cap)}%`);
    }
    const hp=Math.max(0,Math.ceil(view.hp));
    if(view===p && this.lastHp!=null && hp>this.lastHp && hp<100)this.recoveryUntil=t+.4;
    this.lastHp=view===p?hp:null;
    const recovering=p.alive && view===p && hp<100 && t<this.recoveryUntil;
    $('health-meter').value=hp;
    $('armor-meter').value=Math.max(0,Math.ceil(view.armor||0));
    $('health-meter').toggleAttribute('data-recovering',recovering);
    setText($('health-caption'),recovering?'Recovering':'Health');
    const recap=c?.recap, detail=$('encounter-detail');
    detail.hidden=p.alive || !recap;
    if(!detail.hidden)setText(detail,`${recap.hits} hits · ${recap.damage} health lost${recap.distance==null?'':` · ${recap.distance} m`}`);
  }
}
