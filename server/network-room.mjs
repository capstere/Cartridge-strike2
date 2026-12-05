import {RoomReplays} from './room-replays.mjs';
import {receiveBonus,flushBonuses} from './bonus-channel.mjs';
import {movementSoundRange,resetJump} from '../src/fps/movement.mjs';
import {queueShot,interruptRush} from '../src/fps/rush.mjs';
import {Room,ServerError} from '@colyseus/core';
import {createHash,timingSafeEqual,randomBytes} from 'node:crypto';
import {MAP_LOAD_MS,ROOM_SEATS as seats,installRoomSimulation,prepareRoomSimulation} from './room-world.mjs';
import {DEFAULT_MAP_ID,networkMap} from '../shared/multiplayer/maps.mjs';
import {BASE_ENTITLEMENTS,equipmentKey,resolveClass} from '../src/fps/arsenal.mjs';
import {copyWeaponHandling} from '../src/fps/weapon-actions.mjs';
import {WEAPONS} from '../src/fps/config.mjs';
import {interactionKey} from '../shared/multiplayer/input.mjs';
import {clearFlash} from '../src/fps/flash.mjs';
import {equipEndless,onlinePrimaries,respawnActor,respawnPoint} from '../src/fps/action-rules.mjs';
import {zombiePosition} from '../src/fps/zombie-poses.mjs';
import {projectClassic} from './classic-round.mjs';
import {DEFAULT_NETWORK_BOT_DIFFICULTY,ROOM_CAPACITY,RECONNECT_SECONDS,copyPose,safeName} from '../shared/multiplayer/rules.mjs';
import {SPECTATOR_LISTENER_TYPE,DIRECT_GRENADE_TYPE,actorCommandScope,sameActorCommandScope,checkContract,TEAM_COMMS_TYPE,validateNetworkInput,wireInput} from '../shared/multiplayer/protocol.mjs';
import {CONTRACT,MAP_CONTRACTS} from '../shared/multiplayer/build.mjs';
import {publicOutfitId} from '../src/fps/operator-outfits.mjs';
import {NetworkInput,ActorState,ZoneState,HandlingState,RoomState,DropState,SmokeState,GrenadeState,ResidentState,RocketState} from './network-schema.mjs';

import {DOOR_FIELDS} from '../shared/multiplayer/world.mjs';

const hashCode=code=>createHash('sha256').update(code).digest();
const MAX_PATCH_EVENTS=64;
function eventsForPatch(batch){
  const events=batch.filter(e=>e.type!=='bonus-activated');
  if(events.length<=MAX_PATCH_EVENTS)return events;
  // Damage may emit several events for each victim. Keep the projectile sound
  // and effect even when several explosions land in the same tick.
  const selected=new Set(events.filter(e=>e.type==='rocket-launch'||e.type==='rocket-explosion'));
  for(let i=events.length-1;i>=0&&selected.size<MAX_PATCH_EVENTS;i--)selected.add(events[i]);
  return events.filter(e=>selected.has(e));
}
const validCode=code=>typeof code==='string'&&/^[A-Za-z0-9-]{6,64}$/.test(code);
const teams=['analysts','counterAnalysts'];
export const MAX_BUFFERED_BYTES=256*1024;
import {LagCompensation, recordRtt} from './lag-compensation.mjs';
import {MatchLifecycle} from './match-lifecycle.mjs';
import {matchPreferences} from './match-preferences.mjs';
import {TeamComms} from './team-comms.mjs';
export class NetworkRoom extends Room {
  async onCreate(options) {
    if(!this.familyRoom&&!validCode(options.code))throw new ServerError(400,'Use a private code of 6–64 letters, digits or hyphens.');
    try {checkContract(options.contract,CONTRACT);}catch(e){throw new ServerError(409,e.message);}
    if(!this.familyRoom)this.codeHash=hashCode(options.code);
    this.maxClients=ROOM_CAPACITY;this.maxMessagesPerSecond=120;this.patchRate=50;
    await this.setPrivate(true);
    this.bots=new Map();this.seats=new Map();this.lives=new Map();this.metrics={invalid:0,maxQueue:0,coalesced:0,ticks:0,events:0,reconnects:0,drops:0,backpressure:0};
    const settings={mapId:DEFAULT_MAP_ID,...(this.familyRoom?.settings??{
      mapId:options.mapId===undefined?DEFAULT_MAP_ID:options.mapId,
      mode:options.mode===undefined?'tdm':options.mode,
      zombiesEnabled:options.zombies===true,dancemanEnabled:options.danceman===true,
      friendlyFire:false,botDifficulty:DEFAULT_NETWORK_BOT_DIFFICULTY,
    })};
    const preferences=matchPreferences(this.familyRoom?settings:options);
    if(!preferences)throw new ServerError(400,'Invalid match settings.');
    Object.assign(settings,preferences);
    const map=networkMap(settings.mapId);
    if(!map)throw new ServerError(400,'Unknown multiplayer map.');
    if(!map.modes.includes(settings.mode)||(!map.residents&&(settings.zombiesEnabled||settings.dancemanEnabled))){
      throw new ServerError(400,'This map does not support those match settings.');
    }
    const sim=await prepareRoomSimulation(settings);
    this.clock.tick();
    this.state=new RoomState({...settings,round:0,worldRevision:1,elevatorOpenAt:-1});
    this.residentLife=0;
    installRoomSimulation(this,sim);
    this.project();
    this.lag=new LagCompensation(this);this.lag.recordTick();
    this.replays=new RoomReplays(this);
    this.match=new MatchLifecycle(this,this.matchOptions);
    this.teamComms=new TeamComms(this);
    this.onMessage('match',async(client,m)=>{try{await this.match.command(client,m);}catch(e){client.send('notice',e.message);}});
    this.onMessage(TEAM_COMMS_TYPE,(client,message)=>this.teamComms.receive(client,message));
    // Reliable WS input has its own monotonic wire sequence. Do not introduce a
    // second sequence/ack counter; dropping a queued frame still advances its ack.
    this.inputs=this.defineInput(NetworkInput,{bufferMaxSize:12});
    this.onMessage('prepare-seat',(client,message)=>{
      const seat=this.seats.get(client.sessionId);
      if(!seat?.connected||seat.client!==client||(seat.ready&&this.state.phase!=='waiting')||
          message?.worldRevision!==this.state.worldRevision||!Number.isSafeInteger(message.serial)||message.serial<=0||message.serial<=(seat.preparationSerial||0))return;
      seat.preparationSerial=message.serial;
      const kit=this.spawnKit(seat,message);
      seat.offeredKit={serial:message.serial,key:JSON.stringify(kit)};
      // The client alone receives its provisional camera. The authoritative spawn
      // still rechecks occupancy after asynchronous presentation work.
      const actor=seat.actor||this.templates.get(seat.id),home=this.sim.game.world.anchors[actor.team][actor.index];
      const preview=this.classic?home:(respawnPoint(this.sim.game,actor)||home);
      const spawn={x:preview.x,y:preview.y??0,z:preview.z,yaw:preview.yaw??home.yaw??0};
      client.send('seat-kit',{serial:message.serial,kit,spawn});
    });
    this.onMessage('ready',(client,message)=>{
      const seat=this.seats.get(client.sessionId);if(!seat||seat.ready||!seat.connected||seat.client!==client)return;
      // A slow previous load can finish after the room adopted another map.
      if((message?.worldRevision??1)!==this.state.worldRevision)return;
      try{checkContract(message,MAP_CONTRACTS[this.state.mapId]);}catch(e){client.send('problem',e.message);client.leave(4009);return;}
      if(seat.offeredKit&&!this.validPreparedKit(seat,message)){
        client.send('prepare-again',{worldRevision:this.state.worldRevision});return;
      }
      const selected=this.admissionSelection(seat,message);
      seat.outfitId=selected.outfitId;
      if(seat.pending&&['waiting','countdown'].includes(this.state.phase)){
        // A new Classic seat may finish loading before the first live tick.
        // Keep its bot until this acknowledgement or the next round boundary.
        this.removeBot(seat.id);
        this.state.actors.delete(seat.waitId);
        seat.pending=false;seat.waitId=seat.id;
        this.state.actors.set(seat.id,new ActorState({id:seat.id,sessionId:client.sessionId,name:seat.name,team:seat.id.split('-')[0]}));
      }
      const {actor,draft,notice}=selected;
      if(Object.hasOwn(draft,'arsenalProfile'))seat.arsenalProfile=draft.arsenalProfile;
      if(draft.loadout)seat.loadout=draft.loadout;
      if(notice)client.send('notice',notice);
      if(seat.pending)actor.id=seat.waitId;
      else this.sim.game.actors.push(actor);
      if(this.classic)this.prepareClassicActor(actor,!seat.pending);
      else if(!respawnActor(this.sim.game,actor)){this.sim.game.state.actors.pop();client.send('problem','No safe spawn is available.');client.leave(4008);return;}
      if(this.sim.game.world.networkDynamics.elevatorOpenAt<0)this.sim.game.world.networkDynamics.elevatorOpenAt=this.sim.game.state.time;
      seat.admitted=true;seat.ready=true;seat.enabled=true;seat.actor=actor;seat.deadline=Infinity;
      this.sendClass(seat);
      this.accountMatch?.admit(seat);
      seat.lifeStartedAt=this.clock.elapsedTime;seat.diedAtMs=0;
      if(!seat.pending)this.sim.controllers.bind(client.sessionId,actor.id);
      if(this.familyRoom)this.match.ownership();
      this.project();
    });
    this.onMessage('bonus',(client,message)=>receiveBonus(this,client,message));
    this.onMessage('controls',(client,message)=>{
      const seat=this.seats.get(client.sessionId);
      if(!seat?.ready||!seat.connected||seat.client!==client||message?.lifeId!==seat.actor.lifeId||
        (message.controlEpoch??0)!==seat.epoch||typeof message.enabled!=='boolean')return;
      if(seat.enabled===message.enabled)return;
      seat.actor.bonusRequest=null;this.sim.game.interruptCartridge(seat.actor);seat.holdThrow=false;seat.actor.waitTriggerRelease=false;interruptRush(seat.actor,this.sim.game.state.time);resetJump(seat.actor);seat.enabled=message.enabled;seat.interactUntil=0;seat.actor.action=null;seat.aim=false;seat.trigger=false;seat.actor.aimAmount=0;this.inputs.get(client.sessionId).clear();
      if(!seat.enabled)this.teamComms.prune();
    });
    this.onMessage(SPECTATOR_LISTENER_TYPE,(client,message)=>{
      const seat=this.seats.get(client.sessionId), actor=seat?.actor;
      if(!seat?.ready || !seat.connected || seat.client!==client || !actor || actor.alive ||
          this.state.phase!=='active' || this.state.mode==='ffa' ||
          !sameActorCommandScope(message,actorCommandScope(this.state,actor)))return;
      const subject=this.sim.game.actors.find(a=>a.id===message.subject && a.alive && a.team===actor.team);
      seat.audioSubject=subject ? {id:subject.id,scope:actorCommandScope(this.state,actor)} : null;
    });
    this.onMessage(DIRECT_GRENADE_TYPE,(client,message)=>this.directGrenade(client,message));
    this.onMessage('select',(client,m)=>{
      const s=this.seats.get(client.sessionId);
      if(!s?.enabled||!s.ready||!s.connected||s.client!==client||!s.actor.alive||this.state.phase!=='active'||
        m?.lifeId!==s.actor.lifeId||m.controlEpoch!==s.epoch||!Number.isSafeInteger(m.serial)||m.serial<=(s.lastSelect||0)||
        !['primary','pistol','knife','he','flash','smoke','last',...(this.classic?['bomb']:[])].includes(m.slot))return;
      s.lastSelect=m.serial;
      this.inputs.get(client.sessionId).clear();
      const previous=s.actor.weapon;
      if(this.sim.game.select(m.slot,s.actor)){
        s.aim=false;s.actor.aimAmount=0;
        if(this.classic&&previous!==s.actor.weapon&&s.actor.action){
          s.actor.action=null;s.interactUntil=0;s.releaseInteract=true;
        }
      }
    });
    this.onMessage('classic',(client,m)=>{
      const s=this.seats.get(client.sessionId),g=this.sim.game;
      if((!this.classic&&m?.kind!=='drop')||!s?.ready||!s.connected||s.client!==client||this.state.phase!=='active'||
        !m||m.matchId!==this.state.matchId||m.round!==(this.classic?g.state.round:this.state.round)||m.lifeId!==s.actor.lifeId||
        m.controlEpoch!==s.epoch||!Number.isSafeInteger(m.serial)||m.serial<=(s.lastClassic||0))return;
      s.lastClassic=m.serial;
      if(m.kind==='buy'&&typeof m.item==='string'){
        const result=g.buy(m.item,s.actor);
        client.send('purchase', {
          matchId: this.state.matchId, round: g.state.round, lifeId: s.actor.lifeId,
          controlEpoch: s.epoch, serial: m.serial, item: m.item,
          outcome: result.ok ? 'accepted' : 'denied', reasonId: result.reasonId || '',
        });
      }else if(m.kind==='drop'&&s.enabled&&s.actor.alive&&g.phase==='active')g.drop(s.actor);
    });
    this.onMessage('clock-echo',(client,message)=>{
      const seat=this.seats.get(client.sessionId);
      if(!seat?.probe||seat.client!==client||message!==seat.probe.token)return;
      const rtt=this.clock.elapsedTime-seat.probe.at;seat.probe=null;
      recordRtt(seat,rtt,this.clock.elapsedTime);
    });
    this.clock.setInterval(()=>{
      for(const c of this.clients){const seat=this.seats.get(c.sessionId);if(!seat?.ready)continue;
        seat.probe={token:randomBytes(12).toString('hex'),at:this.clock.elapsedTime};c.send('clock-probe',seat.probe.token);}
    },1000);
    this.setFixedTimestep(()=>this.fixedTick(),60);
  }
  acceptsCode(code) {
    if(this.familyRoom)return this.familyRoom.acceptsCode(code);
    return validCode(code) && timingSafeEqual(hashCode(code), this.codeHash);
  }
  onAuth(client,options) {
    try{checkContract(options.contract,CONTRACT);}catch(e){throw new ServerError(409,e.message);}
    if(!this.acceptsCode(options.code))throw new ServerError(403,this.familyRoom?'Incorrect family room password.':'Incorrect private room code.');
    this.chooseSeat(options.team);
    return true;
  }
  chooseSeat(team='auto',exclude){
    if(!['auto',...teams].includes(team))throw new ServerError(400,'Invalid team.');
    const used=new Set([...this.seats.values()].filter(s=>s!==exclude).map(s=>s.id));
    const order=team==='auto'?[...teams].sort((a,b)=>[...used].filter(id=>id.startsWith(a+'-')).length-[...used].filter(id=>id.startsWith(b+'-')).length):[team];
    const id=order.flatMap(t=>seats.filter(id=>id.startsWith(t+'-'))).find(id=>!used.has(id));
    if(!id)throw new ServerError(409,team==='auto'?'This private room is full.':'This team is full (5 players).');
    return id;
  }
  onJoin(client,options) {
    const id=this.chooseSeat(options.team);
    const waiting=this.classic&&['countdown','active'].includes(this.state.phase);
    if(!waiting)this.removeBot(id);
    const waitId=waiting?id+'-waiting':id;
    const seat={id,waitId,pending:waiting,name:safeName(options.name),ready:false,playerReady:false,enabled:false,lastFire:0,lastReload:0,lastSampleTick:0,lastShotStamp:0,epoch:0,connected:true,client,rtts:[],deadline:this.clock.elapsedTime+MAP_LOAD_MS};
    client.ref.once('error',()=>{if(seat.client===client)seat.revoked=true;});
    this.seats.set(client.sessionId,seat);this.match.ownership();
    this.state.actors.set(waitId,new ActorState({id:waitId,sessionId:client.sessionId,name:seat.name,team:id.split('-')[0],controlEpoch:seat.epoch,connected:true}));
    this.fillVacancies();this.project();
  }
  *participants(){yield* this.seats.values();yield* this.bots.values();}
  removeActor(actor){
    if(!actor)return;
    this.lives.set(actor.id,actor.lifeId);
    this.sim.game.interruptCartridge(actor,false);
    actor.alive=false;
    const g=this.sim.game;
    this.releaseObjectives(actor,true);
    for(const other of g.actors){
      const ai=other.bot;
      if(ai?.memory.hasRecord(actor))ai.memory.deleteRecord(actor);
      if(ai?.target?.entity===actor){ai.target=null;ai.command={};ai.aimGoal=null;}
      if(ai?.investigation?.entity===actor)ai.investigation=null;
      if(other.combat?.incoming)delete other.combat.incoming[actor.id];
    }
    g.state.actors=g.actors.filter(a=>a!==actor);
    this.state.actors.delete(actor.id);
    this.lag.shots.delete(actor.id);
  }
  removeBot(id){
    const bot=this.bots.get(id);
    if(bot){this.removeActor(bot.actor);this.bots.delete(id);}
  }
  releaseObjectives(actor,dropBomb){
    const g=this.sim.game;
    if(!this.classic||!actor)return;
    actor.action=null;
    if(dropBomb&&g.bomb.carrierId===actor.id)Object.assign(g.bomb,{status:'dropped',carrierId:null,x:actor.x,y:actor.y,z:actor.z});
    for(const h of g.hostages)if(h.escortId===actor.id){h.escortId=null;h.path=[];}
  }
  admissionSelection(seat,message){
    const actor=structuredClone(this.templates.get(seat.id)),draft={...seat};
    Object.assign(actor,{name:seat.name,alive:false,lifeId:this.lives.get(seat.id)||0,controlEpoch:seat.epoch,respawnAt:null});
    if(onlinePrimaries(actor.team).includes(seat.loadout))actor.loadout=seat.loadout;
    const profile=Object.hasOwn(seat,'arsenalProfile')?seat.arsenalProfile:(message.arsenalProfile??this.savedArsenal?.(seat));
    let notice;
    if(profile)try{this.applySeatClass(draft,actor,profile);}catch(error){notice=error.message;}
    return {actor,draft,notice,outfitId:publicOutfitId(message.outfitId,this.outfitRights?.(seat))};
  }
  spawnKit(seat,message){
    const selection=seat.ready&&seat.actor?{actor:seat.actor,outfitId:seat.outfitId}:this.admissionSelection(seat,message);
    // Equip a detached actor with the same routines as the impending spawn.
    // Classic round starts issue a sidearm even when a primary class is saved.
    const actor={...selection.actor};
    if(this.classic)this.prepareClassicActor(actor,true);
    else equipEndless(this.sim.game,actor);
    const item=value=>value?{id:value.id,fittings:equipmentKey(value)}:null;
    return {worldRevision:this.state.worldRevision,matchId:this.state.matchId,epoch:seat.epoch,team:actor.team,mode:this.state.mode,
      classId:actor.arsenalClass?.id??null,outfitId:selection.outfitId||'issued',weapon:actor.weapon,
      primary:item(actor.inventory.primary),pistol:item(actor.inventory.pistol)};
  }
  validPreparedKit(seat,message){
    return !!seat.offeredKit&&seat.offeredKit.serial===message.preparedSerial&&seat.offeredKit.key===JSON.stringify(this.spawnKit(seat,message));
  }
  applySeatClass(seat,actor,profile){
    const rights=this.arsenalRights?.(seat)??BASE_ENTITLEMENTS;
    const kit=resolveClass(profile,actor.team,rights);
    actor.arsenalClass=kit;actor.loadout=kit.primary.id;
    seat.arsenalProfile=profile;seat.loadout=actor.loadout;
  }
  sendClass(seat){
    if(!Object.hasOwn(seat,'arsenalProfile'))return;
    seat.client.send('class-choice',{team:seat.actor.team,profile:seat.arsenalProfile,kit:seat.actor.arsenalClass||null});
  }
  prepareClassicActor(a,alive){
    const g=this.sim.game,p=g.world.anchors[a.team][a.index];
    Object.assign(a,{x:p.x,y:p.y||0,z:p.z,yaw:p.yaw||0,alive,lifeId:(a.lifeId||0)+1,money:g.config.startMoney,inventory:g.startInventory(a.team),
      armor:0,hp:g.config.health,weapon:a.team==='analysts'?'p9':'p12',lastWeapon:'knife',bot:null,action:null,
      aimAmount:0,aiming:false,respawnAt:null,spawnProtectedUntil:0,hurtTime:-Infinity,hurtDirection:null});
    clearFlash(a);resetJump(a);
  }
  fillVacancies(roundBoundary=false){
    if(this.classic&&['countdown','active'].includes(this.state.phase)&&!roundBoundary)return;
    const reserved=new Set([...this.seats.values()].map(s=>s.id));
    for(const team of teams){
      const limit=reserved.size?this.state[team+'Bots']:0;
      const teamSeats=seats.filter(id=>id.startsWith(team+'-'));
      const current=teamSeats.filter(id=>this.bots.has(id));
      for(const id of current.slice(limit))this.removeBot(id);
      let count=Math.min(current.length,limit);
      for(const id of teamSeats){
        if(count>=limit)break;
        if(reserved.has(id)||this.bots.has(id))continue;
        const a=structuredClone(this.templates.get(id));
        Object.assign(a,{controllerType:'bot',name:'BOT '+a.name,lifeId:this.lives.get(id)||0,
          loadout:onlinePrimaries(team)[a.index%4],alive:false});
        if(this.classic)this.prepareClassicActor(a,true);
        else if(!respawnActor(this.sim.game,a))continue;
        this.sim.game.actors.push(a);
        this.bots.set(id,{id,actor:a,ready:true,connected:true,playerReady:true,epoch:0,lifeStartedAt:this.clock.elapsedTime,diedAtMs:0});
        this.state.actors.set(id,new ActorState({id,team,name:a.name,bot:true}));
        count++;
      }
    }
  }
  changeTeam(client,team){
    const seat=this.seats.get(client.sessionId);
    const id=this.chooseSeat(team,seat);if(id===seat.id)return;
    this.removeBot(id);
    const old=seat.actor,actor=structuredClone(this.templates.get(id));
    if(seat.arsenalProfile)try{this.applySeatClass(seat,actor,seat.arsenalProfile);}catch(error){client.send('notice',error.message);}
    this.lives.set(old.id,old.lifeId);
    Object.assign(actor,{name:seat.name,alive:false,lifeId:Math.max(old.lifeId,this.lives.get(id)||0),controlEpoch:seat.epoch+1,kills:0,deaths:0});
    this.sim.game.state.actors=this.sim.game.actors.filter(a=>a!==old);
    if(this.classic)this.prepareClassicActor(actor,true);
    else {
      if(!actor.arsenalClass&&onlinePrimaries(team).includes(old.loadout))actor.loadout=old.loadout;
      if(!respawnActor(this.sim.game,actor)){this.sim.game.actors.push(old);this.fillVacancies();throw Error('No safe spawn is available.');}
    }
    this.state.actors.delete(seat.id);seat.id=id;seat.actor=actor;seat.epoch++;seat.playerReady=false;this.sendClass(seat);
    seat.lifeStartedAt=this.clock.elapsedTime;seat.diedAtMs=0;seat.lastSelect=seat.lastFire=seat.lastReload=seat.lastSampleTick=seat.lastShotStamp=0;
    this.inputs.get(client.sessionId).clear();this.sim.game.actors.push(actor);this.sim.controllers.unbind(client.sessionId);this.sim.controllers.bind(client.sessionId,id);
    this.state.actors.set(id,new ActorState({id,sessionId:client.sessionId,name:seat.name,team:actor.team}));this.fillVacancies();
  }
  fixedTick() {
    // Colyseus can retain the room briefly for an outstanding reservation.
    // Only actual seats (including the ordinary reconnect grace) keep its game ticking.
    if(this.familyRoom&&!this.seats.size)return;
    this.match.beforeTick();
    let releasedTouchActors;
    const frames=new Map();this.tickActions=new Map();this.lag.shots.clear();
    // Only this authority admits timestamps and binds the pending shot to a seat.
    this.sim.game.authorizeShot ??= (actor,shot)=>{
      const seat=this.seats.get(shot.sessionId);
      if(!seat?.connected || !seat.enabled || seat.actor!==actor || shot.lifeId!==actor.lifeId || shot.epoch!==seat.epoch)return false;
      if(!WEAPONS[actor.weapon].projectile && WEAPONS[actor.weapon].slot!=='grenade')this.lag.useAdmittedShot(actor.id,shot.rewindStamp);
      this.tickActions.set(actor.id,`${actor.id}:${actor.lifeId}:${seat.epoch}:${shot.fireId}`);
      return true;
    };
    for(const client of this.clients){
      const seat=this.seats.get(client.sessionId),buffer=this.inputs.get(client.sessionId);
      // ws buffers writes when a peer stops reading. Bound that transport queue
      // too, rather than retaining an unlimited stream of snapshots/events.
      if(client.ref.readyState===1&&client.ref.bufferedAmount>MAX_BUFFERED_BYTES){
        if(seat){seat.enabled=false;seat.revoked=true;if(seat.actor)seat.actor.bonusRequest=null;}buffer.clear();
        this.metrics.backpressure++;client.ref.terminate();continue;
      }
      this.metrics.maxQueue=Math.max(this.metrics.maxQueue,buffer.size);
      if(this.state.phase!=='active'||!seat?.ready||!seat.enabled||!seat.connected||seat.client!==client){buffer.clear();if(seat&&this.clock.elapsedTime>seat.deadline)client.leave(4008);continue;}
      if(!seat.actor.alive){buffer.clear();continue;}
      // Consume ordered arrivals once per authority tick. Replaying one queued
      // frame per tick accumulated ~200 ms of avoidable input delay when a
      // renderer sent catch-up frames faster than the server timer could drain.
      // Coalesce controls, never simulation time. Preserve a short fire press
      // with ITS orientation/tick/stamp even if a release follows in this batch.
      let pressedTouchTarget, releasedUse=false, useDown=!!seat.actor.interactHeld;
      let latest,shot,jumpEdge=false,crouchEdge=false,shellStop=false,reload=false,consumed=0;
      for(let f;(f=buffer.next());){
        consumed++;
        try{
          const input=validateNetworkInput(wireInput(f),seat.actor,this.sim.tickNumber);
          if(f.sampleTick<seat.lastSampleTick)throw Error('Regressed input tick');
          seat.lastSampleTick=f.sampleTick;
          latest={input,frame:f,stamp:buffer.renderTime};
          jumpEdge ||= !!input.jumpEdge;
          crouchEdge ||= !!input.crouchEdge;
          shellStop ||= seat.actor.reloadPhase === 'shell' && input.fire;
          const freshPress=f.fireEdge && f.fireId>seat.lastFire;
          // On a restored firearm, its ordinary fire level still represents
          // the same finger. Only a release or a new physical edge clears the
          // cartridge interlock, including between ordered SDK patches.
          if(seat.actor.waitTriggerRelease && f.fire)input.holdThrow=true;
          if(!input.holdThrow || freshPress)seat.actor.waitTriggerRelease=false;
          if(!seat.actor.waitTriggerRelease && f.fire && f.fireId>seat.lastFire && (WEAPONS[seat.actor.weapon].automatic || !seat.trigger || f.fireEdge)){
            shot ??= {yaw:f.fireEdge?f.shotYaw:f.yaw,pitch:f.fireEdge?f.shotPitch:f.pitch,sampleTick:f.sampleTick,
              stamp:latest.stamp,fireId:f.fireId,lifeId:f.lifeId,epoch:f.controlEpoch,sessionId:client.sessionId};
          }
          seat.holdThrow=!!input.holdThrow;seat.trigger=f.fire;seat.aim=!!input.aim;
          if(!input.interact){seat.releaseInteract=false;releasedUse=true;}
          input.interact=!!input.interact&&!seat.releaseInteract;
          if (input.interact && !useDown && input.touchUseTarget) pressedTouchTarget=input.touchUseTarget;
          useDown=input.interact;
          seat.interactUntil=this.classic&&input.interact?this.clock.elapsedTime+180:0;
          seat.useLeaseTarget=input.touchUseTarget;
          reload ||= f.reloadId>seat.lastReload;
          seat.lastFire=Math.max(seat.lastFire,f.fireId);seat.lastReload=Math.max(seat.lastReload,f.reloadId);
        }catch{this.metrics.invalid++;}
      }
      this.metrics.coalesced+=Math.max(0,consumed-1);
      if(!latest){
        const interact=this.classic && seat.interactUntil>this.clock.elapsedTime && (!seat.useLeaseTarget || !!seat.actor.action);
        // A missing movement sample stops travel. Stance persists until release
        // and a held level cannot turn into a second physical jump press.
        if(seat.aim || interact || seat.actor.crouchHeld || seat.actor.jumpHeld || (seat.holdThrow && (seat.actor.cartridge || seat.actor.waitTriggerRelease || seat.actor.pendingShot))){
          frames.set(client.sessionId,{aim:!!seat.aim,interact,touchUseTarget:seat.useLeaseTarget,holdThrow:!!seat.holdThrow,
            crouch:!!seat.actor.crouchHeld,crouchEdge:false,jump:!!seat.actor.jumpHeld,jumpEdge:false});
        }
        continue;
      } // no cached held movement/fire on silence
      const input=latest.input;
      if (releasedUse && pressedTouchTarget) {
        // Compress a complete touch tap, preserving its original target across movement.
        // A hold whose last sample was released must stay released.
        if (!input.interact) {
          const action=this.sim.game.availableInteraction(seat.actor);
          if (action && !action.duration && interactionKey(action)===pressedTouchTarget) {
            input.interact=true;input.touchUseTarget=pressedTouchTarget;
            (releasedTouchActors ??= []).push(seat.actor);
          }
        }
        if (input.interact && input.touchUseTarget===pressedTouchTarget) seat.actor.interactHeld=false;
      }
      if(shot && !seat.actor.pendingShot && this.sim.game.phase==='active' && !reload && !seat.actor.reloadUntil && !seat.actor.action){
        const rewindStamp=(WEAPONS[seat.actor.weapon].projectile || WEAPONS[seat.actor.weapon].slot==='grenade') ? 0 : this.lag.admit(seat,shot,shot.stamp);
        if(rewindStamp!==null)queueShot(seat.actor,{...shot,rewindStamp},this.sim.game.state.time);
      }
      if (shellStop) input.fire=true;
      input.jumpEdge=jumpEdge;input.crouchEdge=crouchEdge;input.reload=reload;
      frames.set(client.sessionId,input);
    }
    this.teamComms.prune();
    const oldLives=new Map(this.sim.game.actors.map(a=>[a.id,a.lifeId]));
    const events=this.sim.tick(frames);
    if (releasedTouchActors) for (const actor of releasedTouchActors) actor.interactHeld=false;
    this.accountMatch?.observe?.(this,events);
    this.match.afterTick();
    for(const seat of this.participants())if(!this.classic&&seat.ready&&oldLives.get(seat.id)!==seat.actor.lifeId){
      const sid=seat.client?.sessionId;if(sid)this.inputs.get(sid).clear();seat.lastFire=seat.lastReload=seat.lastSelect=0;seat.holdThrow=seat.trigger=seat.aim=false;
      seat.lifeStartedAt=this.clock.elapsedTime;seat.diedAtMs=0;
      // New schema identity drops old-life interpolation and rewind histories.
      this.state.actors.set(seat.id,new ActorState({id:seat.id,sessionId:sid||'',name:seat.actor.name,team:seat.actor.team}));
    }
    this.project();this.lag.recordTick();this.replays.capture(events);
    if(events.length){
      const wire=eventsForPatch(events).map(e=>{
        const actor=this.state.actors.get(e.actorId)||this.state.residents.get(e.actorId);
        const source=this.state.actors.get(e.sourceId)||this.state.residents.get(e.sourceId);
        return {...e,round:this.state.round,matchId:this.state.matchId,worldRevision:this.state.worldRevision,eventId:e.serial,tick:this.sim.tickNumber,lifeId:e.lifeId??actor?.lifeId??0,sourceLifeId:e.sourceLifeId??source?.lifeId??0,controlEpoch:e.controlEpoch??actor?.controlEpoch??0,sourceControlEpoch:e.sourceControlEpoch??source?.controlEpoch??0,
          actionId:e.actionId||this.tickActions.get(e.sourceId||e.actorId)||''};
      });
      this.metrics.events+=wire.length;this.sendGameEvents(wire);
    }
    if(this.metrics.ticks%60===0&&this.state.actors.size<ROOM_CAPACITY)this.fillVacancies();
    this.metrics.ticks++;
  }
  sendGameEvents(events) {
    if (!events.some(event=>movementSoundRange(event.type))) {
      this.broadcast('events',events,{afterNextPatch:true});
      return;
    }
    for (const client of this.clients) {
      const seat=this.seats.get(client.sessionId), actor=seat?.actor;
      let listener=actor;
      if (actor && !actor.alive && this.state.mode!=='ffa' && seat.audioSubject &&
          sameActorCommandScope(seat.audioSubject.scope,actorCommandScope(this.state,actor))) {
        listener=this.sim.game.actors.find(a=>a.id===seat.audioSubject.id && a.alive && a.team===actor.team) || actor;
      }
      const audible=events.filter(event=>{
        const range=movementSoundRange(event.type);
        if (!range) return true;
        if (!seat?.ready || !seat.connected || !listener) return false;
        if (event.actorId===listener.id) return true;
        const dy=event.y-(listener.y+listener.height-.12);
        return (event.x-listener.x)**2 + dy**2 + (event.z-listener.z)**2 <= range**2;
      });
      if(audible.length)client.send('events',audible,{afterNextPatch:true});
    }
  }
  directGrenade(client, message) {
    const seat=this.seats.get(client.sessionId), actor=seat?.actor;
    if (!seat?.connected || seat.client!==client || !actor || !message ||
        !Number.isSafeInteger(message.serial) || message.serial<1 || message.serial>0xffffffff ||
        !['he','smoke','flash'].includes(message.type) ||
        !sameActorCommandScope(message,actorCommandScope(this.state,actor))) return;
    const {phase,type,serial}=message;
    if (phase!=='press') {
      if (phase==='release' || phase==='cancel') this.sim.game.directGrenadeCommand(phase,type,serial,actor);
      return;
    }
    if (sameActorCommandScope(seat.lastGrenadeCommand,message) && serial<=seat.lastGrenadeCommand.serial) return;
    const command={...actorCommandScope(this.state,actor),type,serial};
    seat.lastGrenadeCommand=command;
    const accepted=seat.ready && seat.enabled && !seat.pending && actor.alive &&
      this.state.phase==='active' && (!this.classic || this.state.roundPhase==='active') &&
      this.sim.game.directGrenadeCommand('press',type,serial,actor);
    if (accepted) {
      this.inputs.get(client.sessionId).clear();
      seat.trigger=seat.holdThrow=seat.aim=false;
      seat.directGrenadeReply=command;
    }
    client.send(DIRECT_GRENADE_TYPE,{...command,status:accepted?'selected':'rejected'});
  }
  broadcastPatch(){
    const patched=super.broadcastPatch();
    this.replays?.flush();
    // A private signal needs the recipient's latest schema and the original socket.
    this.teamComms?.flush();
    if(this.seats){
      flushBonuses(this);
      for(const seat of this.seats.values()){
        const command=seat.directGrenadeReply;
        if(!command || seat.actor?.directGrenade?.serial===command.serial)continue;
        seat.directGrenadeReply=null;
        if(seat.connected && seat.client)seat.client.send(DIRECT_GRENADE_TYPE,{...command,status:'finished'});
      }
    }
    return patched;
  }
  project() {
    const g=this.sim.game;
    if(this.classic)projectClassic(this);
    const zones=this.state.zones;
    if(!g.state.zones?.length&&zones.size)zones.clear();
    for(const z of g.state.zones||[]){
      if(!zones.has(z.id))zones.set(z.id,new ZoneState(z));
      else Object.assign(zones.get(z.id),{owner:z.owner,progress:z.progress,contested:z.contested});
    }
    this.teamComms?.prune();
    const residents=this.state.residents;
    for(const id of residents.keys())if(!g.state.zombies.some(z=>z.id===id))residents.delete(id);
    for(const z of g.state.zombies){
      let state=residents.get(z.id);
      if(state?.lifeId!==z.lifeId){
        state=new ResidentState({id:z.id,model:z.model,name:z.name,lifeId:z.lifeId,radius:z.radius,lifeStartedAt:z.lifeStartedAt});
        residents.set(z.id,state);
      }
      if(!z.alive&&!state.diedAtMs)state.diedAtMs=this.clock.elapsedTime;
      Object.assign(state,zombiePosition(z,g.state.time),{height:z.height,yaw:z.yaw,alive:z.alive,hp:z.hp,
        behavior:z.behavior,clip:z.clip,poseAt:z.poseAt,rate:z.rate,offset:z.offset,loop:z.loop});
    }
    for(const d of g.world.doors.doors){const s=this.state.doors.get(d.id);for(const key of DOOR_FIELDS)s[key]=d[key];s.poseAngle=d.angle*d.sign;}
    this.state.elevatorProgress=g.world.doors.elevators.progress;
    this.state.elevatorOpenAt=g.world.networkDynamics.elevatorOpenAt;
    for(const seat of this.participants())if(seat.ready){
      const a=seat.actor,s=this.state.actors.get(a.id);
      s.handling??=new HandlingState();copyPose(s,a);copyWeaponHandling(s.handling,a);
      const effect=a.bonus?.active;
      const visible=effect?.id==='rage' || effect?.id==='immortal';
      Object.assign(s.handling,{primaryKit:equipmentKey(a.inventory.primary),pistolKit:equipmentKey(a.inventory.pistol),
        smoke:a.inventory.smoke||0,flashCount:a.inventory.flash||0,flashStart:a.flashStart||0,flashUntil:a.flashUntil||0,flashStrength:a.flashStrength||0,
        outfitId:seat.outfitId || 'issued',reloadStartedAt:a.reloadStartedAt||0,reloadDuration:a.reloadDuration||0,bonusId:visible?effect.id:'',bonusStart:visible?effect.startTick:0,bonusEnd:visible?effect.endTick:0,cartridgeStart:a.cartridge?.started||0,cartridgeRelease:a.cartridge?.releaseAt||0,
        cartridgeFuse:a.cartridge?.deadline||0,waitTriggerRelease:!!a.waitTriggerRelease});
      if(!a.alive&&!seat.diedAtMs)seat.diedAtMs=this.clock.elapsedTime;
      s.playerReady=seat.playerReady;s.connected=seat.connected;s.controlEpoch=seat.epoch;s.lifeStartedAt=seat.lifeStartedAt;s.diedAtMs=seat.diedAtMs;
      s.handling.points=a.combat?.points??0;
      for(const k of ['lifeId','alive','hp','armor','kills','deaths','reloadUntil','nextShot','spawnProtectedUntil','recoil'])s[k]=a[k]??0;
      const {primary,pistol,he}=a.inventory;
      Object.assign(s,{ready:true,pending:!!seat.pending,bot:a.controllerType==='bot',money:a.money||0,actionType:a.action?.type||'',actionStart:a.action?.start||0,actionDuration:a.action?.duration||0,weapon:a.weapon,lastWeapon:a.lastWeapon,loadout:a.loadout||'smg',
        aimAmount:a.aimAmount||0,aiming:!!a.aiming,primary:primary?.id||'',primaryAmmo:primary?.ammo||0,primaryReserve:primary?.reserve||0,
        pistol:pistol.id,pistolAmmo:pistol.ammo,pistolReserve:pistol.reserve,he});
      const item=g.item(a);s.ammo=Number.isFinite(item?.ammo)?item.ammo:0;s.reserve=item?.reserve||0;
      s.respawnAt=a.respawnAt??0;s.deathAt=a.deathAt??0;s.hurtTime=Number.isFinite(a.hurtTime)?a.hurtTime:-100;
      s.deathSource=a.deathCause?.sourceName||'';s.deathWeapon=a.deathCause?.weapon||'';s.deathVariant=a.deathVariant||'';
    }
    const active=new Set();
    const drops=new Set();
    for(const {id,x,y,z,createdAt,item} of g.state.drops){
      drops.add(id);
      if(!this.state.drops.has(id))this.state.drops.set(id,new DropState({id,x,y,z,createdAt,weapon:item.id,
        ammo:item.ammo,reserve:item.reserve,equipment:equipmentKey(item)}));
    }
    for(const id of this.state.drops.keys())if(!drops.has(id))this.state.drops.delete(id);
    const clouds=new Set();
    for(const smoke of g.state.smokes){
      clouds.add(smoke.id);
      if(!this.state.smokes.has(smoke.id))this.state.smokes.set(smoke.id,new SmokeState(smoke));
    }
    for(const id of this.state.smokes.keys())if(!clouds.has(id))this.state.smokes.delete(id);
    for(const grenade of g.state.grenades){
      const {id,type,ownerId,team,ownerLifeId,deadline,x,y,z}=grenade;
      active.add(id);
      if(!this.state.grenades.has(id))this.state.grenades.set(id,new GrenadeState({id,type,ownerId,team,ownerLifeId,deadline}));
      Object.assign(this.state.grenades.get(id),{x,y,z});
    }
    for(const id of this.state.grenades.keys())if(!active.has(id))this.state.grenades.delete(id);
    const rockets=this.state.projectiles;
    active.clear();
    for(const {id,ownerId,ownerName,ownerLifeId,team,born,until,x,y,z,vx,vy,vz} of g.state.projectiles){
      active.add(id);
      if(!rockets.has(id))rockets.set(id,new RocketState({id,ownerId,ownerName,ownerLifeId,team,born,until,vx,vy,vz}));
      Object.assign(rockets.get(id),{x,y,z});
    }
    for(const id of rockets.keys())if(!active.has(id))rockets.delete(id);
    this.state.tick=this.sim.tickNumber;this.state.time=g.state.time;
    this.state.analysts=g.state.score.analysts;this.state.counterAnalysts=g.state.score.counterAnalysts;
  }
  onDrop(client,code){
    const seat=this.seats.get(client.sessionId);if(!seat||seat.client!==client)return;
    if(!seat.ready)this.state.actors.get(seat.waitId).connected=false;
    this.releaseObjectives(seat.actor,false);seat.interactUntil=0;
    seat.enabled=false;seat.aim=seat.trigger=false;if(seat.actor){seat.actor.disconnected=true;seat.actor.bonusRequest=null;this.sim.game.interruptCartridge(seat.actor);seat.holdThrow=false;seat.actor.waitTriggerRelease=false;seat.actor.aimAmount=0;interruptRush(seat.actor,this.sim.game.state.time);resetJump(seat.actor);}seat.connected=false;seat.playerReady=false;this.inputs.get(client.sessionId).clear();
    this.sim.controllers.unbind(client.sessionId);this.metrics.drops++;this.project();
    // Protocol violations, payload limits and server shutdown never reserve a seat.
    if(seat.admitted&&!seat.revoked&&[1000,1001,1005,1006].includes(code))this.allowReconnection(client,RECONNECT_SECONDS).catch(()=>{});
  }
  onReconnect(client){
    const seat=this.seats.get(client.sessionId);if(!seat?.admitted||seat.connected)throw new ServerError(409,'Expired player session.');
    seat.client=client;seat.revoked=false;client.ref.once('error',()=>{if(seat.client===client)seat.revoked=true;});seat.connected=true;seat.enabled=false;seat.epoch++;
    if(seat.actor){seat.actor.disconnected=false;seat.actor.controlEpoch=seat.epoch;}
    else {
      seat.deadline=this.clock.elapsedTime+MAP_LOAD_MS;
      if(this.classic&&this.state.phase==='active'){
        this.state.actors.delete(seat.id);
        seat.pending=true;seat.waitId=seat.id+'-waiting';
        this.state.actors.set(seat.waitId,new ActorState({id:seat.waitId,sessionId:client.sessionId,name:seat.name,team:seat.id.split('-')[0]}));
      }
      Object.assign(this.state.actors.get(seat.waitId),{connected:true,controlEpoch:seat.epoch});
    }
    seat.lastSelect=seat.lastFire=seat.lastReload=seat.lastSampleTick=seat.lastShotStamp=0;seat.probe=null;seat.rtts=[];delete seat.rtt;delete seat.rttAt;
    this.inputs.get(client.sessionId).clear();if(seat.ready&&!seat.pending)this.sim.controllers.bind(client.sessionId,seat.id);
    if(this.familyRoom)this.match.ownership();
    if(seat.ready&&seat.actor)this.sendClass(seat);
    this.metrics.reconnects++;this.project();
  }
  onLeave(client) {
    const seat=this.seats.get(client.sessionId);if(!seat||seat.client!==client)return;
    this.sim.controllers.unbind(client.sessionId);this.inputs.get(client.sessionId).clear();
    if(!seat.pending)this.removeActor(seat.actor);
    this.state.actors.delete(seat.actor?.id||seat.waitId);this.seats.delete(client.sessionId);this.match.ownership();this.fillVacancies();this.project();
  }
  onDispose(){this.disposed=true;this.replays?.reset();this.teamComms?.dispose();this.lag?.dispose();this.sim?.controllers.clear();this.seats?.clear();this.templates?.clear();this.lives?.clear();}
}
