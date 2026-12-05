import {interactionKey} from '../../shared/multiplayer/input.mjs';
import {FFA,finiteActionMode,respawnMode,resetModeObjectives,soloSideSize,tickMatchMode} from './match-modes.mjs';
import {BONUSES,activeBonus,bonusTick,bonusOrigin,eligibleBonusKill,earnBonusKill,ordinaryCombatDamage,createBonusState,clearActorBonus,stepActorBonuses,requestActorBonus,visibleUav} from './bonuses.mjs';
import {applyClassPurchase,equippedDefinition,quoteClass} from './arsenal.mjs';
import {purchaseReasons} from './game-english.mjs';
import {resetRush,interruptRush,rushReady,queueShot,takeReadyShot} from './rush.mjs';
import {moveActor,moveBody,resetJump} from './movement.mjs';
import {rejoinNavigation} from './body-recovery.mjs';
import {populateZombies,tickZombies,tickDance,reactZombie} from './zombies.mjs';
import {zombieRay,zombiePosition} from './zombie-poses.mjs';
import {missionRoomName} from './player-names.mjs';
import {GRENADE_TYPES} from './direct-grenade.mjs';
import { CARTRIDGE, grenadeLaunch, advanceGrenade } from './grenade-physics.mjs';
import { advanceAim, canAim, firearmDamage, shotSpread, spreadDirection } from './tactical-rules.mjs';
import {advanceReload, beginReload, nextFireTime, resetWeaponHandling, stopShellReload} from './weapon-actions.mjs';
import {initializeCombat,tickCombat,combatEvent} from './combat-flow.mjs';
import { CONFIG, TEAMS, WEAPONS, PRIORITY, seededRandom, DIFFICULTIES, DEFAULT_DIFFICULTY, TEAMMATE_DIFFICULTY } from './config.mjs';
import { BotController } from './bots.mjs';
import {SquadTactics} from './bot-tactics.mjs';
import {prepareActionRound,tickActionState,recordActionDeath,sendRadio,launchRocket,updateRockets,isEndless} from './action-rules.mjs';
import {regenerateHealth} from './health.mjs';
import {applyFlash,clearFlash,FLASH_HEIGHT_OFFSET,flashExposure,flashImpairment} from './flash.mjs';
export { CONFIG, TEAMS, WEAPONS, DIFFICULTIES, DEFAULT_DIFFICULTY };

export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const eye = actor => {
  const p=actor.kind==='zombie'?zombiePosition(actor,actor.bodyTime):actor;
  return {x:p.x,y:p.y+actor.height-.12,z:p.z};
};
export const direction = (yaw, pitch = 0) => ({ x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) });
const point = a => ({ x: a.x, y: a.y ?? 0, z: a.z });
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const EPS = 1e-8;
const holdInterrupted = actor => actor.moving > .15 || !actor.onGround;
const inHeadRegion = (body, hitY) => Number.isFinite(hitY) && hitY >= body.y + body.height * .83;

/** One resolver owns the complete hybrid rule table. Candidates carry simulation
 * timestamps; render order cannot change priority at equal timestamps. */
export function resolveRound(state, candidates = []) {
  if (respawnMode(state.mode) || state.phase !== 'active' || state.result) return null;
  const list = candidates.filter(e => e.at <= state.time + EPS);
  const planted = state.bomb.status === 'planted';
  if (planted && state.time + EPS >= state.bomb.deadline) list.push({ reason: 'detonation', winner: 'counterAnalysts', at: state.bomb.deadline });
  if (state.hostages.length && state.hostages.every(h => h.alive!==false && h.rescued)) list.push({ reason: 'rescue', winner: 'counterAnalysts', at: Math.max(...state.hostages.map(h => h.rescuedAt ?? state.time)) });
  const analysts = state.actors.filter(a => a.team === 'analysts' && a.alive).length;
  const counters = state.actors.filter(a => a.team === 'counterAnalysts' && a.alive).length;
  if (!analysts && counters) list.push({ reason: 'elimination', winner: 'counterAnalysts', at: state.time });
  if (!counters && analysts && !planted) list.push({ reason: 'elimination', winner: 'analysts', at: state.time });
  if (!counters && !analysts && !planted) list.push({ reason: 'draw', winner: null, at: state.time });
  if (!planted && state.time + EPS >= state.deadline) list.push({ reason: 'timeout', winner: 'analysts', at: state.deadline });
  return list.filter(e => e.reason !== 'defuse' || e.at < state.bomb.deadline - EPS)
    .sort((a, b) => Math.abs(a.at - b.at) < EPS ? PRIORITY[a.reason] - PRIORITY[b.reason] : a.at - b.at)[0] ?? null;
}

function rayActor(origin, dir, actor, limit) {
  if(actor.kind==='zombie')return zombieRay(origin,dir,actor,limit,rayBox);
  return rayBox(origin,dir,actor,limit);
}
function rayBox(origin, dir, actor, limit, depth=actor.radius) {
  const min = { x: actor.x - actor.radius, y: actor.y + .04, z: actor.z - depth };
  const max = { x: actor.x + actor.radius, y: actor.y + actor.height, z: actor.z + depth };
  let near = 0, far = limit;
  for (const axis of ['x', 'y', 'z']) {
    if (Math.abs(dir[axis]) < EPS) { if (origin[axis] < min[axis] || origin[axis] > max[axis]) return null; }
    else {
      let a = (min[axis] - origin[axis]) / dir[axis], b = (max[axis] - origin[axis]) / dir[axis];
      if (a > b) [a, b] = [b, a]; near = Math.max(near, a); far = Math.min(far, b);
      if (near > far) return null;
    }
  }
  return near <= limit ? near : null;
}

export class Game {
  constructor(world, { seed = 1, team = 'analysts', config = {}, autoplay = false, difficulty = config.difficulty ?? DEFAULT_DIFFICULTY, controllers = null, localPlayerId } = {}) {
    // Controller assignment is server/local-session configuration, never wire input.
    this.controllers = controllers === null ? null : new Map(Object.entries(controllers));
    for (const [id, type] of this.controllers || []) if (!/^(analysts|counterAnalysts)-[0-4]$/.test(id) || !['human','bot','unoccupied'].includes(type)) throw new Error('Invalid controller assignment');
    if (localPlayerId !== undefined && localPlayerId !== null && !/^(analysts|counterAnalysts)-[0-4]$/.test(localPlayerId)) throw new Error('Invalid local player');
    this.localPlayerId = localPlayerId;
    this.world = world; this.config = { ...CONFIG, ...config }; this.seed = seed;
    this.random = seededRandom(seed); this.team = team; this.autoplay = autoplay;
    this.events = []; this.soundEvents = []; this.eventSerial = 0; this.accumulator = 0;
    this.state = { phase: 'menu', time: 0, round: 0, difficulty: DIFFICULTIES[difficulty] ? difficulty : DEFAULT_DIFFICULTY, pendingDifficulty: null, score: { analysts: 0, counterAnalysts: 0 }, lossStreak: { analysts: 0, counterAnalysts: 0 }, actors: [], hostages: [], zombies: [], bomb: { status: 'none' }, grenades: [], smokes: [], drops: [], result: null, deadline: Infinity, paused: false, history: [] };
    this.config.difficulty = this.state.difficulty;
  }
  get actors() { return this.state.actors; }
  get hostages() { return this.state.hostages; }
  get player() { return this.actors.find(a => a.isPlayer); }
  get phase() { return this.state.phase; }
  get bomb() { return this.state.bomb; }
  get difficulty() { return this.state.difficulty; }
  difficultyProfileFor(actor) { return this.config.mode!==FFA && !this.config.networkSlice && actor.team === this.team ? TEAMMATE_DIFFICULTY : DIFFICULTIES[this.state.difficulty]; }
  setDifficulty(id) {
    if (!DIFFICULTIES[id]) return false;
    if (this.phase === 'menu') { this.state.difficulty = id; this.config.difficulty = id; this.state.pendingDifficulty = null; }
    else this.state.pendingDifficulty = id === this.state.difficulty ? null : id;
    return true;
  }
  setNetworkBotDifficulty(id) {
    if (!this.config.networkSlice || !this.state.paused || typeof id !== 'string' || !Object.hasOwn(DIFFICULTIES, id)) return false;
    this.state.difficulty = this.config.difficulty = id;
    this.state.pendingDifficulty = null;
    for (const actor of this.actors) {
      if (actor.bot) actor.bot.profile = this.difficultyProfileFor(actor);
    }
    return true;
  }
  get spectator() { return this.player?.alive || this.state.mode===FFA ? this.player : this.actors.find(a => a.alive && a.team === this.team) ?? this.actors.find(a => a.alive) ?? this.player; }
  start(team = this.team) {
    if (!TEAMS[team]) throw new Error('Unknown team');
    this.team = team; this.tacticalContacts = []; this.random = seededRandom(this.seed); this.events = []; this.soundEvents = []; this.accumulator = 0; this.eventSerial = 0;
    Object.assign(this.state, { phase: 'buy', matchId:(this.state.matchId||0)+1, time: 0, round: 0, score: { analysts: 0, counterAnalysts: 0 }, lossStreak: { analysts: 0, counterAnalysts: 0 }, actors: [], history: [], paused: false });
    const sideSize = this.config.networkSlice ? 5 : soloSideSize(this.config.mode);
    for (const side of Object.keys(TEAMS)) for (let i = 0; i < sideSize; i++) {
      const id = `${side}-${i}`, isPlayer = this.localPlayerId === undefined ? side === team && i === 0 : id === this.localPlayerId;
      const controllerType = this.controllers ? this.controllers.get(id) ?? 'unoccupied' : isPlayer && !this.autoplay ? 'human' : 'bot';
      if (this.config.networkSlice && controllerType !== 'human') continue;
      this.actors.push({ id: `${side}-${i}`, name: isPlayer ? 'You' : `${side === 'analysts' ? 'A' : 'C'}-${String(i + 1).padStart(2, '0')}`, team: side, index: i, isPlayer, controllerType,
        arsenalClass:isPlayer&&!this.config.networkSlice?this.config.arsenalClass:null, bonus:createBonusState(), money: this.config.startMoney, kills: 0, deaths: 0, alive: false, x: 0, y: 0, z: 0, radius: this.config.radius, height: this.config.standingHeight });
    }
    this.warmupRemaining=0;
    this.beginRound();
    this.warmupRemaining=this.config.deploymentSeconds || 0;
    return this;
  }
  beginRound() {
    this.cancelTouchUse();
    this.beforeBeginRound?.();
    this.jumpEdge=false;
    this.world.glass?.reset();
    const s = this.state;
    if (s.pendingDifficulty) { s.difficulty = s.pendingDifficulty; s.pendingDifficulty = null; }
    this.config.difficulty = s.difficulty;
    s.round++; s.phase = 'buy'; s.result = null; s.buyDeadline = s.time + this.config.buyTime; s.roundStartedAt = s.buyDeadline;
    s.deadline = s.buyDeadline + this.config.roundTime; s.grenades = []; s.smokes = []; s.drops = [];
    this.soundEvents = []; this.tacticalContacts=[]; this.roundCandidates = []; this.pendingDamage = [];
    s.combatFlow=null;
    for (const actor of this.actors) {
      clearActorBonus(actor,!actor.alive);
      if(!this.config.networkSlice && !actor.alive)actor.lifeId=(actor.lifeId||0)+1;
      if (!actor.alive) { actor.inventory = this.startInventory(actor.team); actor.armor = 0; }
      const spawn = this.world.anchors[actor.team][actor.index];
      Object.assign(actor, { ...point(spawn), yaw: spawn.yaw ?? 0, pitch: 0, hp: this.config.health, alive: true,
        height: this.config.standingHeight, vy: 0, onGround: true, crouching: false, reloadUntil: 0, reloadStartedAt:0, reloadDuration:0,
        nextShot: s.time, action: null, moving: 0, distanceWalked: 0, recoil: 0,
        lastStep: s.time, fireHeld: false, interactHeld: false, lastWeapon: 'knife', hurtTime: -Infinity, hurtDirection: null, deathAt: null, deathCause: null, deathVariant: '',
        weapon: actor.inventory.primary?.id ?? actor.inventory.pistol?.id ?? 'knife',
      });
      actor.directGrenade=null;actor.cartridge=null;actor.waitTriggerRelease=false;resetRush(actor);resetJump(actor);resetWeaponHandling(actor);clearFlash(actor);
      actor.bot = actor.controllerType === 'bot' ? new BotController(this, actor) : null;
    }
    s.hostages = (finiteActionMode(this.config.mode)||this.config.networkSlice && this.config.mode !== 'classic' ? [] : this.world.anchors.hostages).map((p, i) => ({ ...point(p), id: `hostage-${i}`, name: `Hostage ${i + 1}`, height: 1.6, radius: this.config.radius, vy: 0, onGround: true, rescued: false, escortId: null, path: [], pathAt: 0, distanceWalked: 0 }));
    const carrier = this.actors.find(a => a.team === 'counterAnalysts');
    const bombLocation = carrier ?? this.world.anchors.bomb ?? (respawnMode(this.config.mode) ? this.world.anchors.counterAnalysts[0] : null);
    s.bomb = { status: carrier?'carried':'dropped', carrierId: carrier?.id??null, ...point(bombLocation), deadline: Infinity, nextBeep: Infinity };
    for (const actor of this.actors) if (actor.bot) actor.bot.shop();
    prepareActionRound(this);
    this.world.setElevatorProgress?.(s.phase==='buy'?0:1);
    initializeCombat(this);
    resetModeObjectives(this);
    if (!this.config.networkSlice || this.config.zombies || this.config.danceman) populateZombies(this);
    else s.zombies=[];
    this.squadTactics=new SquadTactics(this);
    this.afterBeginRound?.();
    this.emit('round', null, { round: s.round });
  }
  requestBonus(slot,actor=this.player,serial=(actor?.bonus?.lastSerial||0)+1) {
    return requestActorBonus(this,actor,slot,serial);
  }
  uavBlips() {
    const actor=this.player,tick=bonusTick(this.state.time);
    return actor?.alive && activeBonus(actor,tick)==='uav' ? visibleUav(actor.uavSamples,tick) : [];
  }
  radio(id, actor=this.player) { if(this.config.networkSlice||this.warmupRemaining)return false; return sendRadio(this,id,actor); }
  startInventory(team) {
    const id = team === 'analysts' ? 'p9' : 'p12';
    return { primary: null, pistol: this.weaponItem(id), knife: { id: 'knife', ammo: Infinity, reserve: 0 }, smoke: 0, flash: 0, he: 0 };
  }
  weaponItem(id) { const w = WEAPONS[id]; return { id, ammo: w.magazine, reserve: w.reserve }; }
  item(actor = this.player) { const w = equippedDefinition(actor); return actor.inventory[w?.slot] ?? null; }
  pause(value = true) { this.cancelTouchUse(); this.state.paused = Boolean(value); this.accumulator = 0; this.firePress = null; this.crouchEdge=false;this.jumpEdge=false; for (const a of this.actors) { a.bonusRequest=null;this.interruptCartridge(a);interruptRush(a,this.state.time);a.waitTriggerRelease=false; a.fireHeld = false; a.interactHeld = false; resetJump(a); a.action = null; } }
  advanceWarmup(dt,input) {
    if(!this.warmupRemaining)return false;
    if(Number.isFinite(input.yaw))this.player.yaw=input.yaw;
    if(Number.isFinite(input.pitch))this.player.pitch=clamp(input.pitch,-1.49,1.49);
    this.jumpDown=!!input.jump;this.jumpEdge=false;
    this.warmupRemaining=Math.max(0,this.warmupRemaining-Math.max(0,dt));
    if(this.warmupRemaining<EPS)this.warmupRemaining=0;
    this.firePress=null;this.crouchEdge=false;
    return true;
  }
  update(dt, input = {}) {
    if (this.state.paused || ['menu', 'match'].includes(this.phase)) {this.jumpDown=!!input.jump;return;}
    if(this.advanceWarmup(dt, input))return;
    const active=this.phase==='active';
    if (active && this.player?.alive) this.jumpEdge ||= input.jumpEdge ?? (!!input.jump && !this.jumpDown);
    this.jumpDown=!!input.jump;
    if (active && input.crouchEdge) this.crouchEdge=true;
    if (active && input.firePress) this.firePress ??= input.firePress;
    this.accumulator += Math.min(Math.max(0, dt), this.config.maxCatchUp);
    if(this.accumulator + EPS < this.config.fixedStep)return;
    const sampled={...input,firePress:this.firePress,jumpEdge:!!this.jumpEdge};
    if(this.crouchEdge)sampled.crouchEdge=true;
    this.firePress=null;this.crouchEdge=false;this.jumpEdge=false;
    while (this.accumulator + EPS >= this.config.fixedStep) {
      this.step(this.config.fixedStep,sampled);
      sampled.firePress=null;sampled.jumpEdge=false;
      if(sampled.crouchEdge)sampled.crouchEdge=false;
      this.accumulator -= this.config.fixedStep;
    }
  }
  /** One externally clocked authoritative tick; never enters update's accumulator. */
  stepActors(inputsByActor = new Map()) { this.step(this.config.fixedStep, {}, inputsByActor); }
  step(dt, input = {}, inputsByActor = null) {
    const s = this.state;
    if (s.paused || ['menu', 'match'].includes(s.phase)) return;
    if(this.advanceWarmup(dt,input))return;
    s.time += dt;
    if (s.phase === 'result') { if (s.time + EPS >= s.resultDeadline) this.beginRound(); return; }
    tickDance(this);
    if (s.phase === 'buy') {
      const remaining=s.buyDeadline-s.time;
      this.world.setElevatorProgress?.(remaining<=EPS?1:1-remaining/1.5);
      for (const actor of this.actors) {
        if(inputsByActor?.get(actor.id)?.reload)this.reload(actor);
        if (actor.alive) this.completeReloadIfDue(actor);
        const controls = inputsByActor ? (actor.controllerType === 'human' ? inputsByActor.get(actor.id) : null) : actor.isPlayer ? input : null;
        if (Number.isFinite(controls?.yaw)) actor.yaw = controls.yaw;
        if (Number.isFinite(controls?.pitch)) actor.pitch = clamp(controls.pitch, -1.49, 1.49);
      }
      if (s.time + EPS < s.buyDeadline) return;
      s.phase = 'active'; this.emit('start', null);
    }
    this.roundCandidates = []; this.pendingDamage = [];
    if (this.config.networkSlice) {
      const residents=s.zombies.filter(z=>z.alive).map(z=>z.seat?{...z,...zombiePosition(z,s.time)}:z);
      this.world.advanceNetworkWorld?.(s.time,dt,[...this.actors,...this.hostages,...residents]);
    }
    else this.world.doors?.update(s.time,dt,[...this.actors,...this.hostages,...s.zombies,...(this.config.wanderers?s.wanderers||[]:[])]);
    stepActorBonuses(this);
    tickActionState(this,dt);
    for (const actor of this.actors) {
      if (!actor.alive) continue;
      if(inputsByActor?.get(actor.id)?.reload)this.reload(actor);
      actor.recoil *= Math.exp(-8 * dt);
      actor.shotBloom = Math.max(0, (actor.shotBloom || 0) - dt * .05);
      if (actor.boltUntil && s.time + EPS >= actor.boltUntil) actor.boltUntil=0;
      actor.flash = flashImpairment(actor, s.time);
      this.completeReloadIfDue(actor);
      const controls = actor.bot ? actor.bot.update(dt) : actor.controllerType === 'human' ? (inputsByActor?.get(actor.id) ?? (actor.isPlayer && !inputsByActor ? input : {})) : {};
      if (controls.fire || controls.firePress) stopShellReload(actor, this.item(actor));
      const direct=actor.directGrenade;
      const held=direct ? !direct.released : (controls.holdThrow ?? (!!controls.fire && !controls.autoFire));
      if(!held || controls.firePress)actor.waitTriggerRelease=false;
      const press=!direct && (controls.firePress || (controls.fire && !actor.fireHeld && !controls.autoFire));
      if(!actor.waitTriggerRelease && !this.authorizeShot && press && !actor.reloadUntil && !actor.action && (controls.firePress || !rushReady(actor))) {
        queueShot(actor,{yaw:press.yaw??controls.yaw??actor.yaw,pitch:press.pitch??controls.pitch??actor.pitch},s.time);
      }
      this.moveActor(actor, controls, dt);
      actor.aiming = !!controls.aim && canAim(actor.weapon) && rushReady(actor) &&
        !(actor.equipUntil > s.time + EPS) && !actor.reloadUntil && !actor.action;
      actor.aimAmount = advanceAim(actor.aimAmount || 0, actor.aiming, dt, equippedDefinition(actor));
      const shot=takeReadyShot(actor,s.time);
      if(!actor.bot && WEAPONS[actor.weapon]?.slot==='grenade'){
        const admitted=shot && (!this.authorizeShot || this.authorizeShot(actor,shot));
        if(!actor.cartridge && !actor.waitTriggerRelease && (direct || !controls.autoFire) &&
           (direct || admitted || (!this.authorizeShot && press)) && rushReady(actor) &&
           !actor.action && !actor.reloadUntil && s.time+EPS>=actor.nextShot && actor.inventory[actor.weapon]){
          const actionId=direct ? direct.actionId : shot?.fireId ? [actor.id,actor.lifeId,actor.controlEpoch,shot.fireId].join(':') : '';
          actor.cartridge={type:actor.weapon,started:s.time,releaseAt:0,deadline:0,actionId};
        }
        this.updateCartridge(actor,held);
      }else if(!actor.waitTriggerRelease){
        if(shot) {
          if(!this.authorizeShot || this.authorizeShot(actor,shot)) this.fire(actor,true,shot);
        } else if(controls.fire && (!this.authorizeShot || actor.bot) && rushReady(actor)) {
          this.fire(actor, !!controls.autoFire || !actor.fireHeld);
        }
      }
      actor.fireHeld = !!controls.fire;
      // A render can span zero or several fixed steps. Resolve the original
      // physical press against the target after this step's movement.
      const touchUse = controls.touchUse;
      const touchActive = touchUse && this.sampleTouchUse(touchUse, actor);
      if (touchActive && !touchUse.hold) actor.interactHeld=false;
      this.interact(actor, touchActive ? {...controls,interact:true} : controls);
      actor.interactHeld = !!controls.interact || !!(touchActive && touchUse.hold);
    }
    tickZombies(this,dt);
    this.updateGrenades(dt);
    updateRockets(this,dt,rayActor);
    for (const hit of this.pendingDamage) this.damage(hit.target, hit.amount, hit.source, hit.kind, hit);
    regenerateHealth(this.actors, s.time, dt, this.config.health);
    tickCombat(this,dt);
    tickMatchMode(this,dt);
    this.updateHostages(dt);
    this.updateBomb();
    s.smokes = s.smokes.filter(smoke => smoke.until > s.time);
    this.soundEvents = this.soundEvents.filter(event => s.time - event.time < 2);
    const result = resolveRound(s, this.roundCandidates);
    if (result) this.finishRound(result);
  }
  moveActor(actor, input, dt) { return moveActor(this, actor, input, dt); }
  moveBody(actor, dx, dy, dz) { return moveBody(this, actor, dx, dy, dz); }
  inBuyZone(actor = this.player) { return this.world.anchors[actor.team].some(p => distance(actor, p) <= this.config.buyRadius); }
  buy(id, actor = this.player) {
    const reject = reasonId => ({ ok: false, reasonId, reason: purchaseReasons[reasonId] });
    if (this.config.networkSlice && (this.config.mode!=='classic' || !['smg','ar47','cr4','shotgun','sniper','bazooka','armor','he','class'].includes(id))) return reject('unavailableInMode');
    if(this.warmupRemaining)return reject('buyTime');
    const quote=id==='class'&&actor?.arsenalClass?quoteClass(actor):null;
    const w=quote?{slot:'class',cost:quote.cost}:WEAPONS[id];
    if (!w || (!quote && !w.cost)) return reject('unavailable');
    if(this.config.networkSlice&&!actor?.alive)return reject('nextRound');
    if (!actor?.alive || (this.phase !== 'buy' && !(isEndless(this)&&this.phase==='active'))) return reject('buyTime');
    if (!isEndless(this)&&!this.inBuyZone(actor)) return reject('buyZone');
    if(quote&&!quote.items.length)return reject('alreadyOwned');
    if (w.team && w.team !== actor.team) return reject('wrongTeam');
    if (!isEndless(this)&&actor.money < w.cost) return reject('credits');
    if (w.slot === 'grenade' && actor.inventory[id] >= w.limit) return reject('grenadeFull');
    if (w.slot === 'armor' && actor.armor >= 100) return reject('armorFull');
    if (w.slot === 'primary' && actor.inventory.primary?.id === id) return reject('alreadyOwned');
    if(!isEndless(this))actor.money -= w.cost;
    if (quote)applyClassPurchase(this,actor,quote);
    else if (w.slot === 'grenade') actor.inventory[id]++;
    else if (w.slot === 'armor') actor.armor = 100;
    else { if (actor.inventory.primary) this.dropItem(actor, actor.inventory.primary); actor.inventory.primary = this.weaponItem(id); actor.loadout=id; this.select(id, actor); }
    this.emit('buy', actor, { item: id }); return { ok: true };
  }
  select(slot, actor = this.player) {
    if(this.warmupRemaining)return false;
    if (!actor?.alive) return false;
    const inventory = actor.inventory; let id = slot;
    if (slot === 1 || slot === '1' || slot === 'primary') id = inventory.primary?.id;
    if (slot === 2 || slot === '2' || slot === 'pistol') id = inventory.pistol?.id;
    if (slot === 3 || slot === '3') id = 'knife';
    if (slot === 5 || slot === '5') id = 'bomb';
    if (slot === 'last' || slot === 'q') id = actor.lastWeapon;
    if (slot === 4 || slot === '4' || slot === 'grenade') {
      const ids = ['smoke', 'flash', 'he'].filter(g => inventory[g] > 0);
      id = ids[(ids.indexOf(actor.weapon) + 1) % ids.length];
    }
    const w = WEAPONS[id]; if (!w) return false;
    if (w.slot === 'bomb' && this.bomb.carrierId !== actor.id) return false;
    if (w.slot === 'grenade' && !inventory[id]) return false;
    if (['primary', 'pistol', 'knife'].includes(w.slot) && inventory[w.slot]?.id !== id) return false;
    if (actor.weapon === id) return true;
    this.interruptCartridge(actor,false);
    const spent=WEAPONS[actor.weapon]?.slot==='grenade' && !inventory[actor.weapon];
    actor.pendingShot=null;
    actor.lastWeapon=spent ? [inventory.primary?.id,inventory.pistol?.id,'knife'].find(item=>item && item!==id) : actor.weapon;
    const fireCooldown = actor.nextShot === actor.equipUntil ? 0 : actor.nextShot;
    resetWeaponHandling(actor);
    actor.weapon = id; actor.slideBuffer=0; actor.aiming=false; actor.aimAmount=0;
    actor.equipUntil = this.state.time + (w.donorKey ? .44 : .22);
    actor.nextShot = Math.max(fireCooldown, actor.equipUntil);
    this.emit('switch', actor, { weapon: id }); return true;
  }
  reload(actor = this.player) {
    if(this.warmupRemaining)return false;
    if (!actor?.alive || actor.reloadUntil || !['buy', 'active'].includes(this.phase)) return false;
    const item = this.item(actor), w = equippedDefinition(actor);
    const scale=activeBonus(actor,bonusTick(this.state.time))==='rage'?BONUSES[1].reloadScale:1;
    if (!beginReload(actor,w,item,this.state.time,scale)) return false;
    this.emit('reload', actor, { weapon: actor.weapon, duration: actor.reloadDuration, empty: actor.reloadEmpty });
    return true;
  }
  completeReloadIfDue(actor) {
    if (actor.reloadUntil) advanceReload(actor, equippedDefinition(actor), this.item(actor), this.state.time);
  }
  dropItem(actor, item) { this.state.drops.push({ ...point(actor), id: `drop-${++this.eventSerial}`, type: 'weapon', createdAt:this.state.time, item: { ...item } }); }
  drop(actor = this.player) {
    if(this.warmupRemaining)return false;
    if(this.config.networkSlice && this.bomb.carrierId!==actor?.id && WEAPONS[actor?.weapon]?.slot!=='primary')return false;
    if (!actor?.alive || !['buy', 'active'].includes(this.phase)) return false;
    if ((actor.weapon === 'bomb'||(this.config.networkSlice&&!isEndless(this))) && this.bomb.carrierId === actor.id) {
      Object.assign(this.bomb, { status: 'dropped', carrierId: null, ...point(actor) }); this.select(actor.inventory.primary?.id ?? actor.inventory.pistol?.id ?? 'knife', actor); actor.action = null; this.emit('drop', actor, { item: 'bomb' }); return true;
    }
    const w = equippedDefinition(actor);
    if (w.slot !== 'primary' && w.slot !== 'pistol') return false;
    this.dropItem(actor, this.item(actor)); actor.inventory[w.slot] = null;
    this.select(actor.inventory.pistol ? 'pistol' : 'knife', actor); return true;
  }
  /**
   * Mobile auto-trigger uses the EXACT shot ray / bounding-box / solid-world
   * occlusion logic of fire(), not a nearest-enemy cone or a wallhack.
   * It will not auto-fire into a teammate, hostage, smoke, wall or empty space.
   */
  reticleTarget(actor = this.player, yaw = actor?.yaw, pitch = actor?.pitch) {
    if (!actor?.alive || this.phase !== 'active' || this.state.paused ||
        actor.action || actor.reloadUntil || actor.flash >= .8) return null;
    const w = equippedDefinition(actor), item = this.item(actor);
    if (!w || !['primary', 'pistol', 'knife'].includes(w.slot) ||
        w.projectile || (w.slot !== 'knife' && (!item || item.ammo <= 0))) return null;
    if (!Number.isFinite(yaw) || !Number.isFinite(pitch)) return null;

    const from = eye(actor), dir = direction(yaw, pitch);
    const wall = this.world.raycast(from, dir, w.range, { vision: false });
    let nearest = wall?.distance ?? w.range, target = null;
    // Like fire(), allies and neutral bodies occupy the ray even when
    // friendly fire is disabled. We must not shoot *through* them.
    for (const other of [...this.actors,
      ...(this.config.hostageDamage ? this.hostages : []),
      ...(this.state.zombies||[]), ...(this.config.wanderers ? this.state.wanderers || [] : [])]) {
      if (other === actor || !other.alive || other.rescued) continue;
      const hit = rayActor(from, dir, other, nearest);
      if (hit !== null && hit < nearest) { nearest = hit; target = other; }
    }
    if (!target || this.state.mode!==FFA && target.team === actor.team || (!target.team && target.kind!=='zombie')) return null;
    // Residents still block the shot ray. Online, only a pursuing/attacking
    // zombie is an automatic target; never shoot the dancer or a passive NPC.
    if (this.network && target.kind==='zombie' &&
        (target.model==='danceman' || !['pursuing','attack'].includes(target.behavior))) return null;
    const endpoint = {
      x: from.x + dir.x * nearest, y: from.y + dir.y * nearest, z: from.z + dir.z * nearest,
    };
    if (this.smokeBlocks(from, endpoint)) return null;
    return target;
  }

  fire(actor = this.player, pressed = true, shot = actor) {
    if(this.warmupRemaining)return false;
    const w = equippedDefinition(actor);
    if (this.phase !== 'active' || !actor.alive || !rushReady(actor) || actor.reloadUntil ||
        this.state.time + EPS < actor.nextShot || actor.boltUntil > this.state.time + EPS || actor.action) return false;
    if (!w || w.slot === 'bomb' || (!w.automatic && !pressed && !actor.bot)) return false;
    actor.nextShot = nextFireTime(actor.nextShot, this.state.time, w.interval, this.config.fixedStep);
    if (w.slot === 'grenade') return this.throwGrenade(actor, actor.weapon);
    const item = this.item(actor);
    if (w.slot !== 'knife' && (!item || item.ammo <= 0)) { this.emit('empty', actor); return false; }
    if (w.slot !== 'knife') item.ammo--;
    const origin = eye(actor), spread = shotSpread(actor, w);
    if (w.boltTime) actor.boltUntil = item.ammo > 0 ? this.state.time + w.boltTime : 0;
    if (w.donorKey && w.automatic) actor.shotBloom = Math.min(.03, (actor.shotBloom || 0) + .003);
    actor.recoil += w.recoil*(w.bipod&&actor.crouching&&actor.moving<.1 ? .35 : 1);
    this.emit('shot', actor, { weapon: actor.weapon, ...(w.silent?{suppressed:true}:{}), yaw: shot.yaw, pitch: shot.pitch, targetId: actor.bot?.target?.entity?.id,
      detectedAt: actor.bot?.target?.detectedAt, reactionAt: actor.bot?.target?.reactionAt });
    actor.spawnProtectedUntil=0;
    if (actor.bot) actor.bot.onShot();
    if(w.projectile){launchRocket(this,actor,direction(shot.yaw,shot.pitch));return true;}
    const forward = direction(shot.yaw, shot.pitch);
    for (let i = 0; i < w.pellets; i++) {
      const dir = w.donorKey ? spreadDirection(forward, spread, this.random)
        : direction(shot.yaw + (this.random() - .5) * spread, shot.pitch + (this.random() - .5) * spread);
      // The room may supply read-only historical hitboxes/collision context.
      // Weapon cadence, RNG, ammunition and deferred damage stay in this Game.
      const {wall,point:hitPoint,victim,head,zone,nearest} = this.hitscanQuery
        ? this.hitscanQuery(actor,origin,dir,w.range) : this.traceHitscan(actor,origin,dir,w.range);
      if (victim) {
        if (this.state.mode===FFA || victim.team !== actor.team || this.config.friendlyFire) {
          const amount = firearmDamage(w, nearest, zone ?? (head ? 'head' : 'body'));
          this.pendingDamage.push({ target: victim, amount, source: actor, kind: actor.weapon, head, zone, point: hitPoint, direction: dir, sourcePosition: origin });
        }
      } else if (wall) {
        this.emit('impact', null, { ...hitPoint, sourceId: actor.id, surface: wall.material ?? 'wall', surfaceId: wall.id, normal: wall.normal, direction: dir });
        const shattered=this.world.glass?.breakAt(wall);if(shattered){this.onGlassBreak?.(shattered.paneId);this.emit('glass-break',null,{...shattered,sourceId:actor.id});}
      }
      if(!w.silent)this.emit('tracer', actor, { from: origin, to: hitPoint, weapon: actor.weapon });
    }
    return true;
  }
  traceHitscan(actor,origin,dir,range,targets=[...this.actors,...(this.state.zombies||[]),...(this.config.hostageDamage?this.hostages:[]),...(this.config.wanderers?this.state.wanderers||[]:[])],rayOptions={vision:false}) {
    const wall=this.world.raycast(origin,dir,range,rayOptions);
    let nearest=wall?.distance??range,body=null;
    for(const target of targets){
      if(!target.alive||target.rescued||target.id===actor.id)continue;
      const hit=rayActor(origin,dir,target,nearest);
      if(hit!==null&&hit<nearest){nearest=hit;body=target;}
    }
    const point = { x: origin.x + dir.x * nearest, y: origin.y + dir.y * nearest, z: origin.z + dir.z * nearest };
    // A rewind body belongs to the collision instant. Its entity receives the
    // damage later and can already be standing, crouching or on another floor.
    const head = !!body && inHeadRegion(body, point.y);
    const zone = head ? 'head' : body && point.y < body.y + body.height * .5 ? 'legs' : 'body';
    return {wall, nearest, point, victim:body?.entity ?? body, head, zone};
  }
  damage(target, amount, source, kind = 'shot', context = {}) {
    if (this.phase !== 'active' || !target?.alive || !Number.isFinite(amount) || amount <= 0) return false;
    const owner = context.projectileOwner;
    const sourceTeam = owner?.team ?? source?.team, sourceName = owner?.ownerName ?? source?.name;
    const opponent=source && source!==target && (sourceTeam!==target.team || this.state.mode===FFA&&source.id!==target.id);
    if (!opponent && sourceTeam && sourceTeam === target.team && !this.config.friendlyFire && !(source === target && (kind === 'bazooka' || (kind==='he' && context.inHand)))) return false;
    if(target.spawnProtectedUntil>this.state.time)return false;
    if(kind==='stomp' && (!source?.alive || source.behavior!=='attack'))return false;
    if(target.kind==='hostage'&&!this.config.hostageDamage)return false;
    if(target.kind==='dwarf'&&!this.config.wanderers)return false;
    if (this.config.networkSlice) {
      // A launched rocket or HE keeps its original shooter across seat reuse.
      if (source?.controllerType === 'bot' && target.controllerType === 'human' &&
        Object.hasOwn(TEAMS, sourceTeam) && Object.hasOwn(TEAMS, target.team) && opponent) {
        amount *= DIFFICULTIES[this.state.difficulty].humanDamage;
      }
    } else if ((target.isPlayer || target.controllerType === 'human') && source && !source.isPlayer && source.controllerType !== 'human' && opponent) amount *= DIFFICULTIES[this.state.difficulty].humanDamage;
    // The room resolves sourceId against the current roster. A projectile can
    // still credit its original owner after that actor's generation changes.
    const sameGeneration = !owner || (source && source.id === owner.ownerId && (source.lifeId ?? 0) === owner.ownerLifeId && (source.controlEpoch ?? 0) === owner.ownerControlEpoch);
    const currentSource = sameGeneration && (!this.config.networkSlice || this.actors.includes(source) || this.state.zombies.includes(source));
    const sourceId = currentSource ? source?.id : undefined;
    if(activeBonus(target,bonusTick(this.state.time))==='immortal' && ordinaryCombatDamage(kind)){
      this.emit('immune',target,{sourceId,weapon:kind});return false;
    }
    const armor = target.armor || 0, hp = target.hp;
    const absorbed = Math.min(armor, amount * .32);
    const dealt = Math.min(hp, amount - absorbed);
    const remainingArmor = Math.max(0, armor - absorbed), remainingHp = Math.max(0, hp - dealt);
    if (remainingHp === hp && remainingArmor === armor) return false;
    target.armor = remainingArmor; target.hp = remainingHp;
    const hitPoint = context.point ?? { x: target.x, y: target.y + target.height * .6, z: target.z };
    const sourcePosition = context.sourcePosition ?? (source ? eye(source) : { ...hitPoint });
    const length = Math.hypot(hitPoint.x - sourcePosition.x, hitPoint.y - sourcePosition.y, hitPoint.z - sourcePosition.z) || 1;
    const incoming = context.direction ?? { x: (hitPoint.x - sourcePosition.x) / length, y: (hitPoint.y - sourcePosition.y) / length, z: (hitPoint.z - sourcePosition.z) / length };
    target.hurtTime = this.state.time; target.hurtDirection = { ...incoming };
    const head = context.head ?? inHeadRegion(target, hitPoint.y);
    const detail = { ...(context.rocketId?{rocketId:context.rocketId}:{}), sourceId, sourceName, sourceLifeId:source?.lifeId??0, sourceControlEpoch:source?.controlEpoch??0, targetName: target.name, weapon: kind, amount: target.hp < hp ? dealt : 0, hp: target.hp, head, zone:context.zone,
      point: { ...hitPoint }, direction: { ...incoming }, sourcePosition: { ...sourcePosition }, ...hitPoint };
    this.emit('damage', target, detail); this.emit('hit', target, detail);
    if(target.kind==='zombie')reactZombie(this,target,kind,detail,owner&&!currentSource?undefined:source);
    if (target.hp > 0) return true;
    if(target.controllerType){
      if(target===this.player)this.jumpEdge=false;
      this.interruptCartridge(target);target.waitTriggerRelease=false;resetRush(target);resetJump(target);
      clearActorBonus(target,true);
    }
    target.alive = false; target.deaths++; target.action = null; resetWeaponHandling(target); target.deathAt = this.state.time;
    clearFlash(target);
    target.deathVariant = context.head && canAim(kind) && Object.hasOwn(TEAMS,target.team) ? 'headshot' : '';
    target.deathCause = { sourceId, sourceName, weapon: kind, point: { ...hitPoint }, direction: { ...incoming } };
    if (opponent && sourceTeam && target.team) { source.kills++; source.money = Math.min(this.config.maxMoney, source.money + this.config.killMoney); }
    if(currentSource && source?.bonus && ordinaryCombatDamage(kind) && eligibleBonusKill(this,source,target,context.bonusOrigin))earnBonusKill(source.bonus);
    if (target.inventory?.primary) this.dropItem(target, target.inventory.primary);
    if(target.kind==='hostage'){target.escortId=null;target.path=[];}
    if(target.kind!=='zombie')recordActionDeath(this,target,source,sourceTeam);
    if (this.bomb.carrierId === target.id) Object.assign(this.bomb, { status: 'dropped', carrierId: null, ...point(target) });
    for (const hostage of this.hostages) if (hostage.escortId === target.id) { hostage.escortId = null; hostage.path = []; }
    this.emit('kill', target, { ...detail, deathAt: target.deathAt }); return true;
  }
  canSee(a, b, smoke = true) {
    if (!this.world.segmentClear(a, b, { vision: true })) return false;
    return !smoke || !this.smokeBlocks(a, b);
  }
  smokeBlocks(from, to) {
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, length2 = dx * dx + dy * dy + dz * dz;
    for (const smoke of this.state.smokes) {
      const t = clamp(((smoke.x - from.x) * dx + (smoke.y - from.y) * dy + (smoke.z - from.z) * dz) / (length2 || 1), 0, 1);
      const near = { x: from.x + t * dx, y: from.y + t * dy, z: from.z + t * dz };
      if (Math.hypot(near.x - smoke.x, near.y - smoke.y, near.z - smoke.z) < smoke.radius && this.world.segmentClear(smoke, near, { vision: false })) return true;
    }
    return false;
  }
  directGrenadePending(serial) {
    return this.player?.directGrenade?.serial === serial;
  }
  directGrenadeCommand(phase, type, serial, actor = this.player) {
    if (!actor || !GRENADE_TYPES.includes(type) || !Number.isSafeInteger(serial) || serial < 1) return false;
    const current = actor.directGrenade;
    if (phase !== 'press') {
      if (!current || current.serial !== serial || current.type !== type) return false;
      if (phase === 'cancel') this.interruptCartridge(actor);
      else if (phase === 'release') current.released = true;
      else return false;
      return true;
    }
    if (this.phase !== 'active' || this.state.paused || this.warmupRemaining || !actor.alive ||
        current || actor.cartridge || actor.action || !actor.inventory[type]) return false;
    const previous = GRENADE_TYPES.includes(actor.weapon) ? actor.lastWeapon : actor.weapon;
    if (!this.select(type, actor)) return false;
    actor.lastWeapon = previous;
    actor.pendingShot = null;
    actor.waitTriggerRelease = false;
    actor.directGrenade = {serial, type, previous, released:false,
      actionId:[actor.id, actor.lifeId ?? 0, actor.controlEpoch ?? 0, 'grenade-' + serial].join(':')};
    return true;
  }
  updateCartridge(actor,held) {
    const c=actor.cartridge;if(!c)return;
    const now=this.state.time,armed=c.started+CARTRIDGE.pull;
    if(!c.latched && now+EPS>=c.started+CARTRIDGE.pin){c.latched=true;this.emit('cartridge-latch',actor,{grenade:c.type,lifeId:actor.lifeId,controlEpoch:actor.controlEpoch,actionId:c.actionId});}
    if(!held && !c.releaseAt)c.releaseAt=Math.max(now,armed)+CARTRIDGE.release;
    if(!c.releaseAt && !c.deadline && c.type==='he' && now+EPS>=armed)c.deadline=armed+this.config.grenadeFuse;
    const expired=c.deadline && now+EPS>=c.deadline;
    if(expired || (c.releaseAt && now+EPS>=c.releaseAt)){
      actor.waitTriggerRelease=!!held;
      this.throwGrenade(actor,c.type,{held:c,drop:!!expired,inHand:!!expired});
    }
  }
  interruptCartridge(actor,restore=true){
    const direct=actor.directGrenade, c=actor.cartridge;
    if(c && !c.releaseAt)actor.waitTriggerRelease=true;
    // The drop consumes the same gesture as a release, including its original equipment.
    if(c?.deadline && this.throwGrenade(actor,c.type,{held:c,drop:true,restore}))return;
    actor.directGrenade=null;actor.cartridge=null;
    if(direct && restore && actor.weapon===direct.type && !this.select(direct.previous,actor))
      this.select(actor.inventory.primary?.id ?? actor.inventory.pistol?.id ?? 'knife',actor);
  }
  throwGrenade(actor, type, {held=null,drop=false,restore=true,inHand=false}={}) {
    if (this.phase !== 'active' || !actor.alive || !actor.inventory[type]) return false;
    const direct=actor.directGrenade;
    actor.directGrenade=null;actor.cartridge=null;actor.inventory[type]--;
    if(this.config.networkSlice)actor.spawnProtectedUntil=0;
    const grenade={bonusOrigin:bonusOrigin(this,actor),...grenadeLaunch(actor,this.config,this.state.time,type),
      ...(this.config.networkSlice?{owner:actor,team:actor.team,ownerLifeId:actor.lifeId??0,ownerName:actor.name,ownerControlEpoch:actor.controlEpoch??0}:{}),id:`grenade-${++this.eventSerial}`};
    if(inHand)grenade.inHand=true;
    if(held?.deadline)grenade.deadline=held.deadline;
    if(drop)Object.assign(grenade,{vx:0,vy:0,vz:0,y:actor.y+actor.height*.55});
    this.state.grenades.push(grenade);
    this.emit('throw',actor,{grenade:type,dropped:drop,lifeId:actor.lifeId,controlEpoch:actor.controlEpoch,actionId:held?.actionId||''});
    if(restore){
      const previous=direct?.previous ?? actor.lastWeapon;
      if((!direct && !['primary','pistol','knife'].includes(WEAPONS[previous]?.slot)) || !this.select(previous,actor))
        this.select(actor.inventory.primary?.id ?? actor.inventory.pistol?.id ?? 'knife',actor);
    }
    actor.nextShot=Math.max(actor.nextShot,this.state.time+CARTRIDGE.return-CARTRIDGE.release);
    return true;
  }
  updateGrenades(dt) {
    const remaining = [];
    for (const grenade of this.state.grenades) {
      const hit = !grenade.inHand && advanceGrenade(grenade, this.world, this.config.gravity, dt);
      if (hit && this.state.time - grenade.lastBounce > .12) {
        this.emit('bounce', null, { ...point(grenade), grenade: grenade.type }); grenade.lastBounce = this.state.time;
      }
      if (this.state.time + EPS >= grenade.deadline) this.detonateGrenade(grenade); else remaining.push(grenade);
    }
    this.state.grenades = remaining;
  }
  detonateGrenade(grenade) {
    const c = this.config; this.emit(grenade.type, null, { ...point(grenade), grenade: grenade.type, ownerId: grenade.ownerId, ...(grenade.owner?{team:grenade.team,ownerLifeId:grenade.ownerLifeId}:{}) });
    if (grenade.type === 'smoke') {
      this.state.smokes.push({ ...point(grenade), y: grenade.y + 1, id: grenade.id, radius: c.smokeRadius, until: this.state.time + c.smokeDuration }); return;
    }
    const owner = c.networkSlice ? grenade.owner : this.actors.find(a => a.id === grenade.ownerId);
    const origin = { ...point(grenade), y: grenade.y + (grenade.type === 'flash' ? FLASH_HEIGHT_OFFSET : .08) };
    for (const actor of [...this.actors,...(this.state.zombies||[]),...(this.config.hostageDamage?this.hostages:[]),...(this.config.wanderers?this.state.wanderers||[]:[])]) {
      if (!actor.alive||actor.rescued) continue;
      const target = eye(actor), d = Math.hypot(target.x - origin.x, target.y - origin.y, target.z - origin.z);
      if (grenade.type === 'he') {
        // Solid glass is cover for blast; clear glass only permits vision/flash.
        if (d < c.heRadius && ((grenade.inHand && actor===owner) || this.world.segmentClear(origin, { ...target, y: actor.y + actor.height * .55 }, { vision: false }))) this.pendingDamage.push({ target: actor, amount: 105 * (1 - d / c.heRadius), source: owner, bonusOrigin:grenade.bonusOrigin, projectileOwner: c.networkSlice ? grenade : undefined, kind: 'he', inHand:!!grenade.inHand, point: { ...target, y: actor.y + actor.height * .55 }, sourcePosition: origin });
      } else if (d < c.flashRadius && this.world.segmentClear(target, origin, { vision: true }) && !this.smokeBlocks(target, origin)) {
        const view = direction(actor.yaw ?? 0, actor.pitch), dot = ((origin.x - target.x) * view.x + (origin.y - target.y) * view.y + (origin.z - target.z) * view.z) / (d || 1);
        applyFlash(actor, flashExposure(d, dot, c.flashRadius), this.state.time, c.flashDuration);
      }
    }
  }
  interaction(actor = this.player, targetId = null) {
    if (!actor?.alive || this.phase !== 'active') return null;
    const b = this.bomb, range = this.config.interactDistance;
    const reaches = target => distance(actor, target) < range && this.world.segmentClear(eye(actor), { ...point(target), y: (target.y ?? 0) + .4 }, { vision: false });
    if(isEndless(this))return this.pickupNear(actor);
    if (actor.team === 'analysts' && b.status === 'planted' && reaches(b)) return { type: 'defuse', target: b, duration: this.config.defuseTime };
    if (actor.team === 'counterAnalysts') {
      if (b.carrierId === actor.id && distance(actor, this.world.anchors.bomb) <= this.world.anchors.bomb.radius && actor.onGround && (!this.config.networkSlice || this.world.segmentClear(eye(actor),{...point(this.world.anchors.bomb),y:.4},{vision:false}))) return { type: 'plant', target: b, duration: this.config.plantTime };
      if (b.status === 'dropped' && reaches(b)) return { type: 'pickupBomb', target: b };
      const hostage = this.hostages.filter(h => h.alive!==false && !h.rescued && (!h.escortId || h.escortId === actor.id) && (!targetId || h.id === targetId))
        .sort((a, c) => distance(actor, a) - distance(actor, c)).find(reaches);
      if (hostage) return { type: 'escort', target: hostage };
    }
    return this.pickupNear(actor);
  }
  pickupNear(actor){
    const drop=this.state.drops.find(item=>
      Math.hypot(item.x-actor.x,(item.y??0)-actor.y,item.z-actor.z)<this.config.interactDistance &&
      this.world.segmentClear(eye(actor),{x:item.x,y:(item.y??0)+.4,z:item.z},{vision:false}));
    return drop ? { type: 'pickupWeapon', target: drop } : null;
  }
  // Bots may query a destination while approaching it. A player's actual
  // interaction also has to pass the network reload and hold-position rules.
  interactionForInput(actor, targetId) {
    if (this.config.networkSlice && actor?.reloadUntil) return null;
    return this.interaction(actor, targetId);
  }
  availableInteraction(actor = this.player) {
    if (this.state.paused || this.warmupRemaining || actor?.pending || actor?.connected === false) return null;
    const action = this.interactionForInput(actor);
    return action?.duration && holdInterrupted(actor) ? null : action;
  }
  beginTouchUse(key, hold) {
    this.cancelTouchUse();
    const actor=this.player;
    if (!key || !actor) return null;
    return this.touchUse={key,hold,active:true,actorId:actor.id,life:actor.lifeId,epoch:actor.controlEpoch,round:this.state.round};
  }
  cancelTouchUse() {
    if (this.touchUse) this.touchUse.active=false;
    this.touchUse=null;
  }
  sampleTouchUse(press, actor=this.player) {
    if (press!==this.touchUse || !press.active) return false;
    const action=this.availableInteraction(actor);
    const valid=actor?.id===press.actorId && actor.lifeId===press.life && actor.controlEpoch===press.epoch &&
      this.state.round===press.round && interactionKey(action)===press.key && !!action?.duration===press.hold;
    if (!valid || !press.hold) this.cancelTouchUse();
    return valid;
  }
  interactionPrompt(action, touch = false) {
    if (!action) return '';
    const hold = !!action.duration;
    const control = touch ? (hold ? 'Hold' : 'Tap') : (hold ? 'Hold E' : 'E');
    let task;
    switch (action.type) {
      case 'plant': task = 'Plant in ' + missionRoomName(this.world); break;
      case 'defuse': task = 'Defuse'; break;
      case 'pickupBomb': task = 'Pick up bomb'; break;
      case 'escort': task = action.target.escortId ? 'Stop escort' : 'Start escort'; break;
      case 'pickupWeapon': {
        const {id, ammo, reserve} = action.target.item;
        task = `Pick up ${WEAPONS[id].name} · ${ammo}/${reserve}`;
        break;
      }
      default: return '';
    }
    return control + ' · ' + task;
  }
  prompt(actor = this.player) {
    if(this.config.networkSlice && this.config.mode!=='classic'&&!this.state.drops.length)return '';
    if (!actor?.alive) return 'Eliminated · spectate a surviving teammate';
    if (this.phase === 'buy') return 'B · Buy equipment';
    return this.interactionPrompt(this.availableInteraction(actor));
  }
  interact(actor, input) {
    if(isEndless(this)&&!this.state.drops.length)return;
    const interaction = input.interact ? this.interactionForInput(actor, input.interactTarget) : null;
    if (input.touchUseTarget && interactionKey(interaction)!==input.touchUseTarget) {
      actor.action=null;
      return;
    }
    if (!interaction) { actor.action = null;if(input.interact&&(!this.config.networkSlice||!isEndless(this))){const door=this.world.doors?.nearest(actor);if(door)this.world.doors.request(door,this.state.time,actor);} return; }
    if (interaction.duration) {
      if (holdInterrupted(actor)) { actor.action = null; return; }
      if (!actor.action || actor.action.type !== interaction.type) {
        actor.action = { type: interaction.type, start: this.state.time, duration: interaction.duration, x: actor.x, z: actor.z };
        this.emit(interaction.type, actor, { duration: interaction.duration });
      }
      if (distance(actor.action, actor) > .12) { actor.action = null; return; }
      const at = actor.action.start + actor.action.duration;
      if (this.state.time + EPS >= at) {
        if (interaction.type === 'plant' && at < this.state.deadline - EPS && this.bomb.status === 'carried' && this.bomb.carrierId === actor.id) {
          Object.assign(this.bomb, { status: 'planted', carrierId: null, ...point(actor), plantedAt: at, deadline: at + this.config.bombTime, nextBeep: at });
          this.emit('planted', actor, { deadline: this.bomb.deadline });
          if (actor.weapon === 'bomb') this.select(actor.inventory.primary?.id ?? actor.inventory.pistol?.id ?? 'knife', actor);
        } else if (interaction.type === 'defuse' && at < this.bomb.deadline - EPS) this.roundCandidates.push({ winner: 'analysts', reason: 'defuse', at });
        actor.action = null;
      }
      return;
    }
    actor.action = null;
    if (actor.interactHeld) return;
    if (interaction.type === 'pickupBomb') { Object.assign(this.bomb, { status: 'carried', carrierId: actor.id }); this.emit('pickup', actor, { item: 'bomb' }); }
    if (interaction.type === 'escort') { interaction.target.escortId = interaction.target.escortId ? null : actor.id; interaction.target.path = []; this.emit('hostage', interaction.target, { escortId: interaction.target.escortId }); }
    if (interaction.type === 'pickupWeapon') {
      const { item } = interaction.target, slot = WEAPONS[item.id].slot;
      if (actor.inventory[slot]) this.dropItem(actor, actor.inventory[slot]);
      actor.inventory[slot] = item; this.state.drops = this.state.drops.filter(d => d !== interaction.target); this.select(item.id, actor); this.emit('pickup', actor, { item: item.id });
    }
  }
  updateHostages(dt) {
    for (const hostage of this.hostages) {
      if (hostage.rescued||hostage.alive===false) continue;
      const escort = this.actors.find(a => a.id === hostage.escortId && a.alive);
      if (!escort) { hostage.escortId = null; hostage.path = []; continue; }
      const rescue = this.world.anchors.rescue;
      const target = distance(escort, rescue) < rescue.radius + 1 ? rescue : escort;
      if (this.state.time >= hostage.pathAt && (distance(hostage, target) > .85 || distance(hostage, rescue) < rescue.radius + 2)) {
        hostage.path = this.world.findPath(hostage, target);
        if(!hostage.path.length)hostage.path=rejoinNavigation(this,hostage);
        hostage.pathAt = this.state.time + .65;
      }
      while (hostage.path.length && distance(hostage, hostage.path[0]) < .07) hostage.path.shift();
      const next = hostage.path[0];
      if (next && (distance(hostage, target) > .85 || target === rescue)) {
        const d = distance(hostage, next), step = Math.min(d, this.config.hostageSpeed * dt), before = point(hostage);
        this.moveBody(hostage, (next.x - hostage.x) / d * step, -.05, (next.z - hostage.z) / d * step);
        hostage.distanceWalked += distance(before, hostage);
        hostage.yaw = Math.atan2(-(next.x - before.x), -(next.z - before.z));
      }
      if (distance(hostage, rescue) <= rescue.radius && this.world.segmentClear({ ...point(hostage), y: .8 }, { ...point(rescue), y: .8 }, { vision: false })) {
        hostage.rescued = true; hostage.rescuedAt = this.state.time; hostage.escortId = null; hostage.path = [];
        this.emit('rescued', hostage);
      }
    }
  }
  updateBomb() {
    if (this.bomb.status === 'carried') {
      const carrier = this.actors.find(a => a.id === this.bomb.carrierId); if (carrier) Object.assign(this.bomb, point(carrier));
    }
    if (this.bomb.status === 'planted' && this.state.time >= this.bomb.nextBeep) {
      const remaining = this.bomb.deadline - this.state.time;
      this.emit('beep', null, { ...point(this.bomb), remaining }); this.bomb.nextBeep = this.state.time + clamp(remaining / 30, .12, 1);
    }
  }
  finishRound(result) {
    const s = this.state; if (isEndless(this)||s.result || s.phase !== 'active') return false;
    this.jumpEdge=false;
    s.result = { ...result, round: s.round }; s.history.push(s.result); s.phase = 'result'; s.resultDeadline = s.time + this.config.resultTime;
    if (result.winner) s.score[result.winner]++;
    for (const team of Object.keys(TEAMS)) {
      let reward = this.config.lossMoney;
      if (result.winner === team) { reward = this.config.winMoney; s.lossStreak[team] = 0; }
      else if (result.winner) { reward = Math.min(this.config.maxLossMoney, this.config.lossMoney + this.config.lossIncrement * s.lossStreak[team]); s.lossStreak[team]++; }
      for (const a of this.actors.filter(actor => actor.team === team)) a.money = Math.min(this.config.maxMoney, a.money + reward);
    }
    for (const a of this.actors) { clearActorBonus(a);a.directGrenade=null;a.cartridge=null;a.waitTriggerRelease=false;resetRush(a);resetJump(a);clearFlash(a);a.action = null; resetWeaponHandling(a); }
    s.grenades = []; s.smokes = []; this.soundEvents = [];
    if (this.config.networkSlice) s.projectiles = [];
    s.bomb.status = result.reason === 'detonation' ? 'detonated' : result.reason === 'defuse' ? 'defused' : 'inactive';
    s.bomb.carrierId = null; s.bomb.deadline = Infinity; s.bomb.nextBeep = Infinity;
    this.emit('result', null, { ...result });
    if (result.winner && s.score[result.winner] >= this.config.matchWins) { s.phase = 'match'; this.emit('match', null, { winner: result.winner }); }
    return true;
  }
  emit(type, actor, extra = {}, audience = 'both') {
    const event = { type, time: this.state.time, serial: ++this.eventSerial, ...(actor ? { ...point(actor), actorId: actor.id, team: actor.team, lifeId:actor.lifeId??0, controlEpoch:actor.controlEpoch??0 } : {}), ...extra };
    if (audience !== 'hearing') {
      this.events.push(event);
      this.onProgressEvent?.(event,actor);
      combatEvent(this,event);
      if (this.events.length > 2500) this.events.splice(0, this.events.length - 2500);
    }
    if (audience !== 'presentation' && ['shot', 'step', 'jump', 'land', 'reload', 'throw', 'bounce', 'he', 'plant', 'defuse', 'rustle'].includes(type)) this.soundEvents.push(event);
    return event;
  }
  drainEvents() { const events = this.events; this.events = []; return events; }
}
