import {decodeEquipment,equippedDefinition} from '../arsenal.mjs';
import {copyWeaponHandling,nextFireTime} from '../weapon-actions.mjs';
import {ReplayPlayback} from '../replay-playback.mjs';
import {bonusSlot} from '../bonuses.mjs';
import {purchaseReasons} from '../game-english.mjs';
import {RUSH,rushReady} from '../rush.mjs';
import {networkEndpoint} from './connection.mjs';
import '../../../vendor/colyseus/colyseus.js';
import {Game,WEAPONS} from '../game.mjs';
import {seededRandom} from '../config.mjs';
import {moveActor,resetJump} from '../movement.mjs';
import {flashImpairment} from '../flash.mjs';
import {multiplayerMapAnchors} from '../minimap-cache.mjs';
import {SPECTATOR_LISTENER_TYPE,DIRECT_GRENADE_TYPE,actorCommandScope,sameActorCommandScope,TEAM_COMMS_TYPE,TEAM_COMMS_COMMANDS,TEAM_COMMS_RATE_MS,TEAM_COMMS_LIFETIME} from '../../../shared/multiplayer/protocol.mjs';
import {CLASSIC_NETWORK_CONFIG,NETWORK_CONFIG,ROOM_TYPE,ROOM_CAPACITY,RECONNECT_SECONDS,reliableRoomInput,INTERPOLATION_MS,copyPose,wrapYaw} from '../../../shared/multiplayer/rules.mjs';
import {CONTRACT,MAP_CONTRACTS} from '../../../shared/multiplayer/build.mjs';
import {FAMILY_ROOM_ALIAS} from '../../../shared/multiplayer/family-room.mjs';

import {applyNetworkWorld,createPredictedWorld} from '../../../shared/multiplayer/world.mjs';

const {Client,Predict}=globalThis.Colyseus;
// Capture the SDK-owned pending room so a timeout/cancel also closes its socket.
class SessionClient extends Client {
  createRoom(...args){
    // A seat response may already be queued when the caller cancels its fetch.
    if(this.owner.joinAbort.signal.aborted)throw Error('Join cancelled.');
    const room=super.createRoom(...args);
    room.reconnection.enabled=false;this.owner.joiningRoom=room;return room;
  }
}
const wait=async(predicate,timeout=15000)=>{
  const end=performance.now()+timeout;
  while(!predicate()){if(performance.now()>end)throw Error('The local server did not become ready.');await new Promise(r=>setTimeout(r,20));}
};
// Match results freeze simulation time. The finishing shot still follows the
// room clock, including on a late client's first snapshot.
function headshotResultTime(room){
  return room.state.time+Math.max(0,room.clock.serverNow()-room.state.resultsAtMs)/1000;
}
function discardMovementRequests(session){
  const predicted=session.prediction?.world?.actor;
  for(const actor of [predicted,session.view?.player])if(actor){actor.slideBuffer=0;resetJump(actor);}
}
function publicBonus(s){
  const handling=s.handling;
  return handling?.bonusId?{id:handling.bonusId,startTick:handling.bonusStart,endTick:handling.bonusEnd}:null;
}
function cartridgeCount(actor,id){
  if(id==='he')return actor.he??0;
  if(id==='smoke')return actor.handling?.smoke??0;
  if(id==='flash')return actor.handling?.flashCount??0;
  return 0;
}
function actorView(s,localId,time){
  const a={outfitId:s.handling?.outfitId || 'issued',reloadStartedAt:s.handling?.reloadStartedAt||0,reloadDuration:s.handling?.reloadDuration||0,bonusEffect:publicBonus(s),id:s.id,name:s.name,team:s.team,index:Number(s.id.split('-').at(-1)),isPlayer:s.id===localId,controllerType:s.bot?'bot':'human',bot:null,
    cartridge:s.handling?.cartridgeStart?{type:s.weapon,started:s.handling.cartridgeStart,releaseAt:s.handling.cartridgeRelease,deadline:s.handling.cartridgeFuse}:null,
    pending:!!s.pending,radius:NETWORK_CONFIG.radius,weapon:s.weapon,lastWeapon:s.lastWeapon,loadout:s.loadout,aimAmount:s.aimAmount,aiming:s.aiming,money:s.money,action:s.actionType?{type:s.actionType,start:s.actionStart,duration:s.actionDuration}:null,
    flashStart:s.handling?.flashStart||0,flashUntil:s.handling?.flashUntil||0,flashStrength:s.handling?.flashStrength||0,
    inventory:{primary:s.primary?{...decodeEquipment(s.handling?.primaryKit),id:s.primary,ammo:s.primaryAmmo,reserve:s.primaryReserve}:null,pistol:{...decodeEquipment(s.handling?.pistolKit),id:s.pistol,ammo:s.pistolAmmo,reserve:s.pistolReserve},knife:{id:'knife',ammo:Infinity,reserve:0},smoke:cartridgeCount(s,'smoke'),flash:cartridgeCount(s,'flash'),he:cartridgeCount(s,'he')}};
  copyPose(a,s);
  copyWeaponHandling(a,s.handling);
  for(const k of ['lifeId','controlEpoch','connected','alive','hp','armor','kills','deaths','reloadUntil','nextShot','respawnAt','spawnProtectedUntil','deathVariant','hurtTime','recoil'])a[k]=s[k];
  a.flash=flashImpairment(a,time);
  a.points=s.handling?.points??0;
  // An unspawned Classic reservation also has alive=false, with no death.
  a.deathAt=s.deathWeapon?s.deathAt:null;
  a.deathCause=s.deathWeapon?{sourceName:s.deathSource,weapon:s.deathWeapon}:null;
  return a;
}

/** A Game-shaped presentation only. Never advances Game combat/rules locally. */
export class NetworkSession {
  constructor(world,{outfitId='issued',arsenalProfile=null,loadWorld,prepareSeat,onLoading=()=>{},onPrepared=()=>{},onCombatAudio,onRocketAudio,onDisconnect=()=>{},onConnection=()=>{},onMatch=()=>{}}={}){
    this.replay=new ReplayPlayback();this.progression=null;this.rewardSerial=0;
    this.loadWorld=loadWorld;this.prepareSeat=prepareSeat;this.preparationSerial=0;this.onPrepared=onPrepared;this.onLoading=onLoading;this.worldRevision=0;
    this.onCombatAudio=onCombatAudio;this.onRocketAudio=onRocketAudio;this.onMatch=onMatch;this.matchId=0;this.matchPhase='';this.world=world;this.onDisconnect=onDisconnect;this.onConnection=onConnection;this.connectionState='connecting';this.controlEpoch=0;this.closed=false;this.enabled=true;
    this.events=[];this.seenEvent=0;this.predictedShots=new Map();this.actionTimes=new Map();this.remote=new Map();this.residents=new Map();this.projectiles=new Map();this.unsub=[];
    this.fireId=0;this.reloadId=0;this.trigger=false;this.nextCosmetic=0;this.lifeId=0;this.lastPatch=0;
    this.metrics={sent:0,replays:0,adopts:0,resets:0,cosmeticShots:0,confirmedShots:0,suppressedShots:0,corrections:[],adoptionDistance:[],shotLatency:[],hitLatency:[],maxPending:0,reconnects:0};
    this.outfitId=outfitId;this.arsenalProfile=arsenalProfile;this.classChoice=null;
    this.view=new Game(world,{config:NETWORK_CONFIG,localPlayerId:null,controllers:{}});
    Object.assign(this.view.state,{mode:'endless',phase:'menu',round:1,projectiles:[],wanderers:[],orders:{}});
    // Presentation recoil gets its own RNG, never the authority's stream.
    this.view.random=seededRandom(81);this.view.network=true;
    this.view.pause=value=>this.setInputEnabled(!value);
    this.view.reload=()=>{
      const a=this.view.player,now=this.view.state.time;
      if(this.closed || !this.enabled || !a?.alive || a.action || a.reloadUntil || a.boltUntil>now || a.equipUntil>now)return false;
      this.reloadId++;return true;
    };
    this.bonusSerial=0;this.privateBonus=null;
    this.view.requestBonus=slot=>{
      const self=this.teamCommsActor(),item=bonusSlot(slot),state=this.room?.state;
      if(!this.enabled || !self || !item || !this.view.player?.bonus?.charges[item.id] || this.view.player.bonus.active)return false;
      this.room.send('bonus',{actorId:self.id,slot,serial:++this.bonusSerial,matchId:state.matchId,round:state.round,
        worldRevision:state.worldRevision,lifeId:self.lifeId,controlEpoch:self.controlEpoch});
      return true;
    };
    this.selectId=0;this.botDifficultySerial=0;
    this.teamAnchors=new Map();
    this.teamCommsSerial=0;
    this.receivedTeamComms=new Map();
    this.nextTeamCommsAt=0;
    this.teamSignal=null;
    this.teamAudioQueued=false;
    this.view.teamPing=null;
    this.view.select=value=>{
      const a=this.view.player;
      if(!this.enabled||!a?.alive||this.closed)return false;
      const grenades=['smoke','flash','he'].filter(id=>a.inventory[id]>0);
      const next=grenades[(grenades.indexOf(a.weapon)+1)%grenades.length];
      const slot=({'grenade':next,'1':'primary','2':'pistol','3':'knife','4':next,'5':'bomb',[a.inventory.primary?.id]:'primary',[a.inventory.pistol.id]:'pistol'})[value]||value;
      if(!['primary','pistol','knife','he','flash','smoke','last','bomb'].includes(slot))return false;
      this.room.send('select',{slot,serial:++this.selectId,lifeId:a.lifeId,controlEpoch:a.controlEpoch});
      return true;
    };
    this.view.directGrenadePending=serial=>this.directGrenadeIntent?.serial===serial;
    this.view.directGrenadeCommand=(phase,type,serial)=>{
      if(phase==='press'){
        const self=this.teamCommsActor();
        if(!this.enabled || !self || this.directGrenadeIntent || !cartridgeCount(self,type))return false;
        this.directGrenadeIntent={...actorCommandScope(this.room.state,self),type,serial};
        this.firePress=null;
        this.pendingCosmetic=null;
      }
      const intent=this.directGrenadeIntent;
      if(!intent || intent.serial!==serial || intent.type!==type || this.closed || this.connectionState!=='connected')return false;
      this.room.send(DIRECT_GRENADE_TYPE,{...intent,phase});
      if(phase==='cancel')this.directGrenadeIntent=null;
      return true;
    };
    this.view.radio=this.view.setDifficulty=()=>false;
    this.classicSerial=0;this.purchase=null;
    this.view.drop=()=>this.classicCommand('drop');
    this.view.buy=id=>this.classicCommand('buy',id)?{ok:true,pending:true}:{ok:false,reasonId:'nextRound',reason:purchaseReasons.nextRound};
    this.view.drainEvents=()=>this.drainEvents();
    this.view.update=()=>{throw Error('NetworkSession owns input; the client cannot step Game.');};
  }
  replayScope(){
    const room=this.room,state=room?.state,self=state?.actors?.get(this.localPlayerId);
    if(this.closed||!self?.ready||self.pending||self.sessionId!==room.sessionId||this.worldRevision!==state.worldRevision)return null;
    return {matchId:state.matchId,round:state.round,worldRevision:state.worldRevision,mapId:state.mapId,
      phase:state.phase,mode:state.mode,roundPhase:state.roundPhase,actorId:self.id,lifeId:self.lifeId,controlEpoch:self.controlEpoch,
      connected:self.connected&&this.connectionState==='connected',alive:self.alive,
      respawnRemaining:self.respawnAt>0?self.respawnAt-state.time:undefined};
  }
  receiveReward(m){
    const s=this.replayScope();
    if(!s?.connected||!m||!['matchId','round','worldRevision','actorId','lifeId','controlEpoch'].every(k=>m[k]===s[k])||
      !Number.isSafeInteger(m.serial)||m.serial<=this.rewardSerial||!['kill','headshot','assist'].includes(m.kind)||
      !Number.isSafeInteger(m.xp)||m.xp<0||!Number.isSafeInteger(m.weaponXp)||m.weaponXp<0)return;
    this.rewardSerial=m.serial;
    if(this.enabled && Number.isFinite(m.time) && this.room.state.time-m.time<=.7)this.events.push({...m,type:'reward'});
  }
  receiveProgression(m){
    const s=this.replayScope();
    if(!s?.connected||!m||!['matchId','worldRevision','actorId'].every(k=>m[k]===s[k])||
      ![m.xp,m.assists,m.headshots].every(n=>Number.isSafeInteger(n)&&n>=0)||!Array.isArray(m.weapons)||
      !Array.isArray(m.challenges)||typeof m.ranked!=='boolean')return;
    this.progression=m;
  }
  applyPrivateBonus(message=this.privateBonus){
    const state=this.room?.state,self=state?.actors.get(this.localPlayerId);
    if(!message || !self?.ready || !self.connected || self.pending || self.sessionId!==this.room.sessionId ||
       message.actorId!==self.id || message.matchId!==state.matchId || message.round!==state.round ||
       message.worldRevision!==state.worldRevision || message.lifeId!==self.lifeId || message.controlEpoch!==self.controlEpoch)return;
    this.privateBonus=message;
    this.bonusSerial=Math.max(this.bonusSerial,message.bonus.lastSerial);
    const player=this.view.player;
    if(player && player.id===self.id && player.lifeId===self.lifeId && player.controlEpoch===self.controlEpoch){
      player.bonus=message.bonus;
      player.uavSamples=message.samples;
    }
  }
  classicCommand(kind,item){
    const a=this.view.player,s=this.room?.state;
    if(!a||!s||(s.mode!=='classic'&&kind!=='drop')||this.connectionState!=='connected')return false;
    this.notice='';
    const command={kind,item,serial:++this.classicSerial,round:s.round,matchId:s.matchId,lifeId:a.lifeId,controlEpoch:a.controlEpoch};
    if(kind==='buy')this.purchase={...command,outcome:'pending'};
    this.room.send('classic', command);
    return true;
  }
  currentPurchase(){
    const p=this.purchase, state=this.room?.state, self=state?.actors.get(this.localPlayerId);
    if(!p || !self || this.closed || this.connectionState!=='connected' || state.phase!=='active' ||
       state.mode!=='classic' || state.roundPhase!=='buy' || !self.alive || !self.connected ||
       p.round!==state.round || p.matchId!==state.matchId || p.lifeId!==self.lifeId || p.controlEpoch!==self.controlEpoch)return null;
    return p;
  }
  receivePurchase(reply){
    const pending=this.currentPurchase();
    if(!pending || pending.outcome!=='pending' || !reply ||
       !['matchId','round','lifeId','controlEpoch','serial','item'].every(key=>reply[key]===pending[key]))return;
    if(reply.outcome!=='accepted' && !(reply.outcome==='denied' && Object.hasOwn(purchaseReasons,reply.reasonId)))return;
    this.purchase={...pending,outcome:reply.outcome,reasonId:reply.reasonId};
  }
  followSpectatorAudio(view) {
    const state=this.room?.state, self=state?.actors.get(this.localPlayerId);
    if (!self || self.alive || this.closed || this.connectionState!=='connected' ||
        state.phase!=='active' || state.mode==='ffa') {this.audioSubject=null;return;}
    const subject=view?.id || self.id;
    const scope=actorCommandScope(state,self);
    if (subject===this.audioSubject?.subject && sameActorCommandScope(scope,this.audioSubject)) return;
    this.audioSubject={...scope,subject};
    this.room.send(SPECTATOR_LISTENER_TYPE,this.audioSubject);
  }
  teamCommsActor(){
    const state=this.room?.state;
    if(this.closed||this.connectionState!=='connected'||state?.phase!=='active'||
      (state.mode==='classic'&&state.roundPhase!=='active'))return null;
    const self=state.actors.get(this.localPlayerId);
    return self?.ready&&self.connected&&self.alive&&!self.pending?self:null;
  }
  canSendTeamComms(){
    return this.room?.state.mode!=='ffa'&&this.enabled&&!!this.teamCommsActor();
  }
  sendTeamComms(kind,anchorId){
    const self=this.teamCommsActor();
    if(this.room?.state.mode==='ffa'||!this.enabled||!self||!TEAM_COMMS_COMMANDS.includes(kind))return false;
    if(kind==='ping'&&!this.teamAnchors.has(anchorId))return false;
    const now=performance.now();
    if(now<this.nextTeamCommsAt)return false;
    const state=this.room.state;
    const message={kind,serial:++this.teamCommsSerial,matchId:state.matchId,round:state.round,
      lifeId:self.lifeId,controlEpoch:self.controlEpoch,tick:state.tick};
    if(kind==='ping')message.anchorId=anchorId;
    this.room.send(TEAM_COMMS_TYPE,message);
    this.nextTeamCommsAt=now+TEAM_COMMS_RATE_MS;
    return true;
  }
  validTeamComms(message){
    const self=this.teamCommsActor();
    if(this.room?.state.mode==='ffa'||!self||!message)return false;
    const state=this.room.state;
    if(message.team!==self.team||message.matchId!==state.matchId||message.round!==state.round||
      message.recipientLifeId!==self.lifeId||message.recipientEpoch!==self.controlEpoch||
      !Number.isFinite(message.expiresAt)||message.expiresAt<=this.view.state.time)return false;
    const sender=state.actors.get(message.senderId);
    return !!sender?.connected&&sender.alive&&!sender.bot&&sender.team===self.team&&
      sender.lifeId===message.senderLifeId&&sender.controlEpoch===message.senderEpoch;
  }
  receiveTeamComms(message){
    if(!this.validTeamComms(message)||!TEAM_COMMS_COMMANDS.includes(message.kind)||
      !Number.isSafeInteger(message.serial)||message.serial<=(this.receivedTeamComms.get(message.team)||0))return;
    const anchor=message.kind==='ping'?this.teamAnchors.get(message.anchorId):null;
    if(message.kind==='ping'&&!anchor)return;
    this.receivedTeamComms.set(message.team,message.serial);
    this.teamSignal={...message,anchor};
    if(anchor)this.view.teamPing=this.teamSignal;
    else if(this.enabled){
      const sender=this.room.state.actors.get(message.senderId);
      // The caption lasts longer than fresh audio. Use the authoritative send time
      // and the same immediate audio path as shots, before the next render can stall.
      const event={type:'radio',teamPrivate:true,teamPacket:message,command:message.kind,
        actorId:sender.id,team:sender.team,x:sender.x,y:sender.y,z:sender.z,
        time:message.expiresAt-TEAM_COMMS_LIFETIME,global:true};
      const now=Math.max(this.room.state.time,this.view.state.time,event.time);
      if(!this.onCombatAudio?.(event,now)){
        this.teamAudioQueued=true;
        this.events.push(event);
      }
    }
  }
  drainEvents(){
    const batch=this.events;
    this.events=[];
    if(!this.teamAudioQueued)return batch;
    this.teamAudioQueued=false;
    return batch.filter(event=>!event.teamPrivate||this.enabled&&this.validTeamComms(event.teamPacket));
  }
  clearTeamComms(){
    this.teamSignal=null;
    this.view.teamPing=null;
    if(this.teamAudioQueued)this.events=this.events.filter(event=>!event.teamPrivate);
    this.teamAudioQueued=false;
  }
  expireTeamComms(){
    if(this.teamSignal&&!this.validTeamComms(this.teamSignal))this.teamSignal=null;
    if(this.view.teamPing&&!this.validTeamComms(this.view.teamPing))this.view.teamPing=null;
  }
  async connect({endpoint,arsenalProfile=this.arsenalProfile,roomId,code,name,family,mapId,team='auto',mode='tdm',fillBots=true,zombies=false,danceman=false,create=false,contract=CONTRACT}){
    this.arsenalProfile=arsenalProfile;
    const url=networkEndpoint(endpoint),client=new SessionClient(url),options={code,name,team,contract,fillBots,mode,zombies,danceman};
    if(create&&mapId)options.mapId=mapId;
    client.owner=this;
    this.joinAbort=new AbortController();client.http.options.signal=this.joinAbort.signal;
    const pending=family===FAMILY_ROOM_ALIAS?client.joinOrCreate(FAMILY_ROOM_ALIAS,{code,name,team,contract}):
      create?client.create(ROOM_TYPE,options):client.joinById(roomId,options);
    let expired=false;
    const timeout=new Promise((_,reject)=>{this.joinTimer=setTimeout(()=>{expired=true;this.joinAbort.abort();this.joiningRoom?.leave().catch(()=>{});reject(Error('Connection timeout.'));},10000);});
    let room;
    try{room=await Promise.race([pending.then(room=>{if(expired||this.closed){room.leave();throw Error('Join cancelled.');}return room;}),timeout]);}
    finally{clearTimeout(this.joinTimer);this.joinTimer=null;}
    if(this.closed){await room.leave();throw Error('Join cancelled.');}
    this.joiningRoom=null;this.room=room;this.familyAlias=room.name===FAMILY_ROOM_ALIAS?FAMILY_ROOM_ALIAS:'';
    Object.assign(room.reconnection,{enabled:true,minUptime:0,minDelay:150,maxDelay:1000,maxRetries:30,maxEnqueuedMessages:0});
    this.unsub.push(room.onMessage(DIRECT_GRENADE_TYPE,reply=>{
      const intent=this.directGrenadeIntent;
      if(sameActorCommandScope(intent,reply) && intent.serial===reply.serial && intent.type===reply.type &&
          (reply.status==='finished' || reply.status==='rejected'))this.directGrenadeIntent=null;
    }));
    this.unsub.push(room.onMessage('problem',message=>{this.problem=String(message);}));
    this.unsub.push(room.onMessage('replay',m=>this.replay.receive(m,this.replayScope())));
    this.unsub.push(room.onMessage('reward',m=>this.receiveReward(m)));
    this.unsub.push(room.onMessage('match-progression',m=>this.receiveProgression(m)));
    this.unsub.push(room.onMessage('bonusState',message=>this.applyPrivateBonus(message)));
    this.unsub.push(room.onMessage('seat-kit',message=>{
      if(this.pendingKit?.serial===message.serial)this.pendingKit.resolve(message);
    }));
    this.unsub.push(room.onMessage('prepare-again',message=>{
      if(this.closed||room.state.worldRevision!==message.worldRevision)return;
      this.worldRevision=0;this.loadingRevision=null;this.sentReadyRevision=null;this.snapshot();
    }));
    this.unsub.push(room.onMessage('class-choice',message=>{
      this.classChoice=message;this.arsenalProfile=message.profile;
      if(this.view.player?.team===message.team)this.view.player.arsenalClass=message.kit;
    }));
    this.unsub.push(room.onMessage('purchase',message=>this.receivePurchase(message)));
    this.unsub.push(room.onMessage('notice',message=>{this.notice=String(message);}));
    this.unsub.push(room.onMessage('events',events=>{if(this.worldRevision===room.state.worldRevision)this.receiveEvents(events);}));
    this.unsub.push(room.onMessage(TEAM_COMMS_TYPE,message=>this.receiveTeamComms(message)));
    this.unsub.push(room.onMessage('clock-probe',token=>{if(!this.closed&&this.connectionState==='connected')room.send('clock-echo',token);}));
    const dropped=()=>this.beginReconnect();
    const reconnected=()=>{if(this.closed)return;this.awaitingSnapshot=true;this.sentReadyRevision=null;};
    room.onDrop(dropped);this.unsub.push(()=>room.onDrop.remove(dropped));
    room.onReconnect(reconnected);this.unsub.push(()=>room.onReconnect.remove(reconnected));
    const left=code=>{
      if(this.closed)return;
      const retry=this.familyAlias?'Reopen the family room using its permanent link.':'Rejoin the room, or create one if the server restarted.';
      const problem=this.problem||`Connection lost (${code}). ${retry}`;
      this.problem=problem;this.dispose(false);this.onDisconnect(problem);
    };
    const changed=()=>this.snapshot();
    // SDK signals return their emitter, whereas onMessage returns a disposer.
    room.onLeave(left);this.unsub.push(()=>room.onLeave.remove(left));
    room.onStateChange(changed);this.unsub.push(()=>room.onStateChange.remove(changed));
    await wait(()=>this.closed||[...(room.state.actors?.values()||[])].some(a=>a.sessionId===room.sessionId));
    if(this.closed)throw Error(this.problem||'Room closed during loading.');
    this.localPlayerId=[...room.state.actors.values()].find(a=>a.sessionId===room.sessionId).id;
    this.view.localPlayerId=this.localPlayerId;this.view.team=this.localPlayerId.split('-')[0];
    this.input=reliableRoomInput(room);
    if(this.input.stepSeconds!==NETWORK_CONFIG.fixedStep)throw Error('Incompatible simulation step.');
    this.predict=Predict.get(room,{mode:'lerp',delay:INTERPOLATION_MS});
    this.snapshot();
    await this.waitForSpawn();
    this.connectionState='connected';this.snapshot();
    this.lastWatchdog=performance.now();this.silenceSince=0;
    this.watchdog=setInterval(()=>this.checkConnection(performance.now()),1000);
    return this;
  }
  async waitForSpawn(){
    const ready=()=>this.worldRevision===this.room.state.worldRevision&&
      this.room.state.actors.get(this.localPlayerId)?.ready&&this.view.player;
    await wait(()=>this.closed||ready(),125000);
    if(this.closed)throw this.problem instanceof Error ? this.problem : Error(this.problem||'Room closed before spawn.');
  }
  resetWorldBindings(){
    this.cancelTouchUse();
    this.replay.reset();this.progression=null;this.rewardSerial=0;
    this.prediction?.dispose();
    this.prediction=null;
    for(const collection of [this.remote,this.residents,this.projectiles]){
      for(const entry of collection.values())this.predict.detach(entry.schema);
      collection.clear();
    }
    if(this.worldSchema)this.predict.detach(this.worldSchema);
    for(const door of this.doorSchemas||[])this.predict.detach(door);
    this.doorSchemas=[];this.worldSchema=null;this.glassCount=undefined;
    this.matchMode=null;this.matchPhase='';this.matchId=0;
    this.privateBonus=null;this.events=[];this.clearTeamComms();this.teamAnchors.clear();this.receivedTeamComms.clear();
    this.predictedShots.clear();this.actionTimes.clear();
    this.view.state.actors=[];
  }
  async requestKit(signal){
    signal.throwIfAborted();
    const serial=++this.preparationSerial,state=this.room.state;
    const waitForReply=new Promise((resolve,reject)=>{
      const finish=(callback,value)=>{clearTimeout(timer);signal.removeEventListener('abort',cancel);callback(value);};
      const cancel=()=>finish(reject,signal.reason);
      const timer=setTimeout(()=>finish(reject,Error('The room did not confirm the loadout in time. Try again.')),10000);
      signal.addEventListener('abort',cancel,{once:true});
      this.pendingKit={serial,resolve:kit=>finish(resolve,kit)};
    });
    try{
      this.room.send('prepare-seat',{serial,worldRevision:state.worldRevision,outfitId:this.outfitId,
        ...(this.arsenalProfile?{arsenalProfile:this.arsenalProfile}:{})});
      const offer=await waitForReply;signal.throwIfAborted();
      return offer;
    }finally{if(this.pendingKit?.serial===serial)this.pendingKit=null;}
  }
  async prepareConfirmedKit(world,signal,lobby){
    const offer=await this.requestKit(signal),{kit}=offer,state=this.room.state;
    signal.throwIfAborted();
    if(kit.worldRevision!==state.worldRevision)throw Error('The room map changed.');
    if(!['x','y','z','yaw'].every(key=>Number.isFinite(offer.spawn?.[key])))throw Error('The deployment position is unavailable.');
    const mine=[...state.actors.values()].find(a=>a.sessionId===this.room.sessionId);
    if(!mine)throw Error('The deployment seat is unavailable.');
    const display=new Game(world,{team:kit.team,config:this.view.config});
    display.network=true;display.worldRevision=kit.worldRevision;
    const actor=actorView(mine,mine.id,state.time);
    const item=spec=>spec?{id:spec.id,...decodeEquipment(spec.fittings)}:null;
    Object.assign(actor,offer.spawn,{team:kit.team,alive:true,pending:false,height:1.72,outfitId:kit.outfitId,weapon:kit.weapon});
    actor.inventory.primary=item(kit.primary);actor.inventory.pistol=item(kit.pistol);
    display.state.actors=[actor,...[...state.actors.values()].filter(a=>a.ready&&!a.pending&&a.id!==mine.id).map(a=>actorView(a,mine.id,state.time))];
    Object.assign(display.state,{mode:kit.mode==='tdm'?'endless':kit.mode,phase:'active',time:state.time});
    await this.prepareSeat(display,signal,lobby);
    signal.throwIfAborted();this.lastPreparedKit=kit;this.lastPreparedSpawn=offer.spawn;
    return offer;
  }
  prepareRoomWorld(state){
    const {mapId,worldRevision}=state;
    if(this.loadingRevision===worldRevision||(this.connectionState==='reconnecting'&&!this.awaitingSnapshot))return;
    const contract=Object.hasOwn(MAP_CONTRACTS,mapId)&&MAP_CONTRACTS[mapId];
    if(!contract||worldRevision<1||(this.worldRevision&&!this.awaitingSnapshot&&state.phase!=='waiting')){
      this.disconnect('Incompatible room world. Reload the game.');return;
    }
    this.lobbyPreparation?.abort();this.admissionKit=null;
    this.loadingRevision=worldRevision;
    this.mapAbort?.abort();this.mapAbort=new AbortController();
    const signal=this.mapAbort.signal;
    this.resetWorldBindings();this.onLoading(mapId,signal);
    this.loadWorld(contract,state.mode,signal).then(async world=>{
      if(signal.aborted||this.closed||worldRevision!==this.room.state.worldRevision)return;
      if(this.prepareSeat)this.admissionKit=await this.prepareConfirmedKit(world,signal,false);
      if(signal.aborted||this.closed||worldRevision!==this.room.state.worldRevision)return;
      this.world=this.view.world=world;
      this.worldRevision=worldRevision;this.loadingRevision=null;
      this.snapshot();
    }).catch(error=>{
      if(!signal.aborted&&!this.closed)this.disconnect(error);
    });
  }
  snapshot(){
    if(this.closed||!this.localPlayerId||!this.predict)return;
    this.lastPatch=performance.now();
    const state=this.room.state;
    if(this.awaitingSnapshot){
      // A reserved seat may have missed a waiting-room map selection.
      clearTimeout(this.reconnectTimer);this.reconnectTimer=null;
    }
    if(this.worldRevision!==state.worldRevision){this.prepareRoomWorld(state);return;}
    const mine=[...state.actors.values()].find(a=>a.sessionId===this.room.sessionId);
    if(mine&&mine.id!==this.localPlayerId){
      this.prediction?.dispose();this.prediction=null;this.localPlayerId=mine.id;
      this.view.localPlayerId=mine.id;this.view.team=mine.team;
    }
    if(!mine?.ready){
      if(mine&&this.sentReadyRevision!==state.worldRevision&&(this.connectionState!=='reconnecting'||this.awaitingSnapshot)){
        this.sentReadyRevision=state.worldRevision;
        this.room.send('ready',{...MAP_CONTRACTS[state.mapId],...(this.admissionKit?{preparedSerial:this.admissionKit.serial}:{}),outfitId:this.outfitId,...(this.arsenalProfile?{arsenalProfile:this.arsenalProfile}:{}),worldRevision:state.worldRevision});
      }
      return;
    }
    if(this.presentedRevision!==state.worldRevision){
      this.presentedRevision=state.worldRevision;this.onPrepared(this.mapAbort?.signal);
    }
    const classic=state.mode==='classic',newRound=classic&&this.view.state.round!==state.round;
    const modeChanged=this.matchMode!==state.mode;
    if(modeChanged){
      this.matchMode=state.mode;
      this.teamAnchors=new Map(multiplayerMapAnchors(this.world,classic).map(anchor=>[anchor.id,anchor]));
    }
    this.view.config=classic?CLASSIC_NETWORK_CONFIG:NETWORK_CONFIG;
    this.view.state.difficulty=state.botDifficulty??this.view.config.difficulty;
    this.view.state.mode=state.mode==='tdm'?'endless':state.mode;
    Object.assign(this.view.state,{scoreTarget:state.scoreTarget,remainingSeconds:state.remainingSeconds,winner:state.winner,
      zones:Array.from(state.zones?.values()??[],({id,x,y,z,radius,owner,progress,contested})=>({id,x,y,z,radius,owner,progress,contested}))});
    const newMatch=this.matchId!==state.matchId,newPhase=this.matchPhase!==state.phase;
    if(newMatch){
      this.replay.reset();this.rewardSerial=0;
      if(this.progression?.matchId!==state.matchId)this.progression=null;
    }
    if(newMatch||newPhase||newRound||modeChanged)this.cancelTouchUse();
    if(newMatch||newRound||modeChanged){
      this.events=[];
      this.clearTeamComms();
    }
    if(newMatch||newPhase||modeChanged){
      this.jumpEdge=false;this.crouchEdge=false;this.firePress=null;this.pendingCosmetic=null;this.confirmedLocalShots?.clear();
      this.matchId=state.matchId;this.matchPhase=state.phase;
      this.resultsAt=state.phase==='results'?this.lastPatch:undefined;
      this.view.state.headshotTime=this.resultsAt!==undefined?headshotResultTime(this.room):undefined;
      this.prediction?.reset();this.keepRocketEffects();this.predictedShots.clear();this.actionTimes.clear();this.nextCosmetic=0;
      if(newMatch){for(const entry of this.remote.values())this.predict.detach(entry.schema);this.remote.clear();}
      this.view.state.round=classic?state.round:state.matchId;
    }
    this.view.state.phase=classic?state.roundPhase:'active';
    if(classic){
      const view=this.view.state;
      Object.assign(view,{round:state.round,buyDeadline:state.buyDeadline,deadline:state.deadline,resultDeadline:state.resultDeadline,
        result:state.roundReason?{reason:state.roundReason,winner:state.roundWinner}:null,
        bomb:{status:state.bombStatus,carrierId:state.carrierId,x:state.bombX,y:state.bombY,z:state.bombZ,deadline:state.bombDeadline},
        hostages:[...state.hostages.values()].map(h=>({id:h.id,name:h.name,kind:'hostage',height:1.6,radius:NETWORK_CONFIG.radius,
          x:h.x,y:h.y,z:h.z,yaw:h.yaw,alive:h.alive,rescued:h.rescued,escortId:h.escortId||null,distanceWalked:h.distanceWalked}))});
    }else if(modeChanged){
      Object.assign(this.view.state,{hostages:[],bomb:{status:'none'},result:null,deadline:Infinity,buyDeadline:0,resultDeadline:0});
    }
    const ready=[...state.actors.values()].filter(a=>a.ready&&(!a.pending||a.id===this.localPlayerId));
    if(this.awaitingSnapshot){
      // onReconnect precedes the full state; only this callback can adopt it.
      this.awaitingSnapshot=false;clearTimeout(this.reconnectTimer);this.reconnectTimer=null;
      this.connectionState='connected';this.metrics.reconnects++;this.adoptedReconnect=true;
      for(const entry of this.remote.values())this.predict.detach(entry.schema);this.remote.clear();
      this.prediction?.reset();this.events=[];this.predictedShots.clear();
      this.onConnection('connected');
    }
    if(this.worldSchema!==state&&state.doors&&this.predict.attach){
      if(this.worldSchema)this.predict.detach(this.worldSchema);
      for(const s of this.doorSchemas||[])this.predict.detach(s);
      this.worldSchema=state;this.doorSchemas=[...state.doors.values()];
      this.predict.attach(state,{elevatorProgress:'lerp'});
      for(const d of this.doorSchemas)this.predict.attach(d,{poseAngle:'lerp'});
    }
    if(newMatch||newRound||modeChanged||this.glassCount===undefined){this.world.glass.reset();this.glassCount=-1;}
    if(this.glassCount!==state.brokenGlass.size){
      for(const id of state.brokenGlass.keys()){
        const pane=this.world.glass.panes.get(id);
        if(pane&&!pane.broken)this.world.glass.breakAt(pane.parts[0]);
      }
      this.glassCount=state.brokenGlass.size;
    }
    this.view.state.grenades=[...state.grenades.values()];
    this.view.state.smokes=Array.from(state.smokes?.values()??[]);
    this.view.state.drops=Array.from(state.drops?.values()??[],d=>({id:d.id,type:'weapon',x:d.x,y:d.y,z:d.z,createdAt:d.createdAt,
      item:{id:d.weapon,ammo:d.ammo,reserve:d.reserve,...decodeEquipment(d.equipment)}}));
    applyNetworkWorld(this.world.doors,state);
    this.view.state.actors=ready.map(s=>actorView(s,this.localPlayerId,state.time));
    if(this.classChoice&&this.view.player?.team===this.classChoice.team)this.view.player.arsenalClass=this.classChoice.kit;
    this.applyPrivateBonus();
    this.view.state.score={analysts:state.analysts,counterAnalysts:state.counterAnalysts};
    this.view.state.time=newMatch?state.time:Math.max(this.view.state.time??0,state.time);
    const self=state.actors.get(this.localPlayerId);
    this.expireTeamComms();
    for(const [id,entry] of this.remote)if(!ready.some(s=>s.id===id&&s===entry.schema&&s.lifeId===entry.lifeId&&s.alive===entry.alive)){
      this.predict.detach(entry.schema);this.remote.delete(id);
    }
    for(const s of ready)if(s.id!==this.localPlayerId&&!this.remote.has(s.id)){
      this.predict.attach(s,{x:'lerp',y:'lerp',z:'lerp',height:'lerp',yaw:{mode:'lerp',angle:true},pitch:{mode:'lerp',angle:true}});
      this.remote.set(s.id,{schema:s,lifeId:s.lifeId,alive:s.alive});
    }
    for(const [id,entry] of this.residents){
      if(state.residents.get(id)===entry.schema&&entry.view.lifeId===entry.schema.lifeId&&!this.adoptedReconnect)continue;
      this.predict.detach(entry.schema);this.residents.delete(id);
    }
    for(const [id,entry] of this.projectiles){
      if(state.projectiles.get(id)===entry.schema&&!this.adoptedReconnect)continue;
      this.predict.detach(entry.schema);this.projectiles.delete(id);
    }
    this.adoptedReconnect=false;
    for(const rocket of state.projectiles.values()){
      if(!this.projectiles.has(rocket.id)){
        this.predict.attach(rocket,{x:'lerp',y:'lerp',z:'lerp'});
        this.projectiles.set(rocket.id,{schema:rocket,view:{id:rocket.id,vx:rocket.vx,vy:rocket.vy,vz:rocket.vz}});
      }
      Object.assign(this.projectiles.get(rocket.id).view,{x:rocket.x,y:rocket.y,z:rocket.z});
    }
    this.view.state.projectiles=[...this.projectiles.values()].map(entry=>entry.view);
    for(const s of state.residents.values()){
      let entry=this.residents.get(s.id);
      if(!entry){
        this.predict.attach(s,{x:'lerp',y:'lerp',z:'lerp',yaw:{mode:'lerp',angle:true}});
        entry={schema:s,view:{}};this.residents.set(s.id,entry);
      }
      const view=entry.view;
      for(const key of ['id','lifeId','name','model','x','y','z','yaw','radius','height','alive','hp','behavior','clip','poseAt','rate','offset','loop'])view[key]=s[key];
      view.kind='zombie';
    }
    this.view.state.zombies=[...this.residents.values()].map(entry=>entry.view);
    if(!self?.ready)return;
    if(!this.prediction){
      const actor=actorView(self,this.localPlayerId,this.room.state.time);
      const game={world:this.world,config:NETWORK_CONFIG,actors:[actor],hostages:[],state:{time:state.time,zombies:[]}};
      const dynamics=createPredictedWorld(this.world);
      // The pinned SDK only populates lastCorrection when diagnostics are
      // enabled. An infinite public warning threshold enables the gauge without
      // flooding the console; the bounded sample ring below owns retention.
      this.prediction=this.predict.sim({input:this.input,world:{game,actor,dynamics},smoothMs:45,warnOnDivergence:Infinity,
        adopt:w=>{
          const s=this.room.state.actors.get(this.localPlayerId);if(!s)return;
          this.metrics.adopts++;const d=Math.hypot(w.actor.x-s.x,w.actor.y-s.y,w.actor.z-s.z);
          this.metrics.adoptionDistance.push(d);if(this.metrics.adoptionDistance.length>512)this.metrics.adoptionDistance.shift();
          w.dynamics.adopt(this.room.state);
          copyPose(w.actor,s);copyWeaponHandling(w.actor,s.handling);w.actor.weapon=s.weapon;w.actor.inventory=this.view.player?.inventory;
          const reset=this.movementResetAt;
          if(!this.enabled || (reset && this.input.epoch===reset.epoch && this.input.lastProcessed<=reset.sequence)){
            w.actor.slideBuffer=0;resetJump(w.actor);
          }
          w.actor.reloadStartedAt=s.handling?.reloadStartedAt||0;w.actor.reloadDuration=s.handling?.reloadDuration||0;
          w.actor.bonusEffect=publicBonus(s);w.actor.reloadUntil=s.reloadUntil;w.actor.cartridge=s.handling?.cartridgeStart || null;w.actor.action=s.actionType?{type:s.actionType}:null;w.actor.alive=s.alive;w.actor.lifeId=s.lifeId;w.game.state.time=this.room.state.time;
          w.game.hostages=this.view.hostages;
          w.game.state.zombies=[...this.residents.values()].map(({schema:s})=>({id:s.id,x:s.x,y:s.y,z:s.z,height:s.height,radius:s.radius,alive:s.alive}));
          w.game.actors=[w.actor,...[...this.room.state.actors.values()].filter(a=>a.ready&&a.id!==s.id).map(a=>actorView(a,null,this.room.state.time))];
        },
        step:(ctx,w,f)=>{
          if(ctx.isReplay)this.metrics.replays++;
          if(!this.enabled||this.room.state.phase!=='active'||this.room.state.mode==='classic'&&this.room.state.roundPhase!=='active'||!w.actor.alive||f.lifeId!==w.actor.lifeId||f.controlEpoch!==this.controlEpoch)return;
          // The gesture travels separately from firearm input. Reuse its original state on each replayed step.
          w.actor.directGrenade=ctx.memo('directGrenade',()=>this.directGrenadeIntent || undefined);
          w.game.state.time+=ctx.dt;
          w.dynamics.step(w.game.state.time,ctx.dt,[...w.game.actors,...w.game.hostages,...w.game.state.zombies],()=>moveActor(w.game,w.actor,f,ctx.dt,false));
        },
        pose:w=>({x:w.actor.x,y:w.actor.y,z:w.actor.z}),
        onReconcile:()=>{if(!this.prediction)return;const c=this.prediction.lastCorrection;
          this.metrics.corrections.push(Math.hypot(c.x||0,c.y||0,c.z||0));if(this.metrics.corrections.length>512)this.metrics.corrections.shift();},
      });
    }
    if(this.cosmeticWeapon!==self.weapon){this.crouchEdge=false;this.firePress=null;this.pendingCosmetic=null;this.nextCosmetic=0;this.cosmeticWeapon=self.weapon;}
    const newLife=self.lifeId!==this.lifeId;
    if(newLife||self.alive!==this.alive||self.controlEpoch!==this.controlEpoch){
      this.cancelTouchUse();
      this.directGrenadeIntent=null;
      const newConnection=self.controlEpoch!==this.controlEpoch;this.controlEpoch=self.controlEpoch;
      this.lifeId=self.lifeId;this.alive=self.alive;this.metrics.resets++;
      // Reset the replay controller, NOT InputHandle's reliable wire counters.
      this.prediction.reset();if(newLife||newConnection){this.predictedShots.clear();this.actionTimes?.clear();}this.nextCosmetic=0;
      this.jumpEdge=false;this.crouchEdge=false;this.firePress=null;this.pendingCosmetic=null;this.confirmedLocalShots?.clear();
      this.fireId=0;this.reloadId=0;this.trigger=false;
      this.keepRocketEffects();
    }
    if(newMatch||newPhase||modeChanged)queueMicrotask(()=>{if(!this.closed)this.onMatch(this.matchPhase);});
  }
  selectClass(profile){
    if(!this.room)this.arsenalProfile=profile;
    else this.matchCommand('class',{profile});
  }
  matchCommand(kind,extra={}){
    const self=this.room?.state.actors.get(this.localPlayerId);if(!self||this.connectionState!=='connected')return;
    if(this.prepareSeat&&(kind==='ready'&&extra.ready||kind==='start')){
      if(!this.lobbyPreparation)void this.prepareLobbyCommand(kind,extra);
      return;
    }
    this.notice='';this.room.send('match',{kind,matchId:this.room.state.matchId,controlEpoch:self.controlEpoch,...extra});
  }
  async prepareLobbyCommand(kind,extra){
    const control=new AbortController();this.lobbyPreparation=control;
    try{
      const {serial,kit}=await this.prepareConfirmedKit(this.world,control.signal,true);
      if(this.room.state.phase!=='waiting'||this.room.state.worldRevision!==kit.worldRevision)return;
      this.notice='';this.room.send('match',{kind,...extra,matchId:kit.matchId,controlEpoch:kit.epoch,preparedSerial:serial});
    }catch(error){if(!control.signal.aborted)this.notice=error.message;}
    finally{
      if(this.lobbyPreparation===control)this.lobbyPreparation=null;
      this.onPrepared(control.signal);
    }
  }
  setBotDifficulty(botDifficulty){
    this.matchCommand('botDifficulty',{botDifficulty,serial:++this.botDifficultySerial});
  }
  keepRocketEffects(){this.events=this.events.filter(event=>event.rocketId);}
  receiveEvents(events){
    if(this.closed||this.connectionState==='reconnecting'||!Array.isArray(events))return;
    for(let event of events.slice(-64)){
      const rocketEffect=!!event.rocketId;
      if(!Number.isSafeInteger(event?.eventId) || (event.worldRevision!==undefined&&event.worldRevision!==this.worldRevision))continue;
      if(event.matchId!==undefined&&event.matchId!==this.room.state.matchId)continue;
      if(event.eventId<=this.seenEvent)continue;this.seenEvent=event.eventId;
      const actor=this.room.state.actors.get(event.actorId)||this.room.state.residents.get(event.actorId);
      if(event.round!==undefined&&this.room.state.mode==='classic'&&event.round!==this.room.state.round)continue;
      if(event.type!=='rocket-launch'&&event.actorId&&!this.room.state.hostages?.has(event.actorId)&&(!actor||event.lifeId&&actor.lifeId!==event.lifeId||event.controlEpoch!==undefined&&(actor.controlEpoch??0)!==event.controlEpoch))continue;
      const source=this.room.state.actors.get(event.sourceId)||this.room.state.residents.get(event.sourceId);
      if(event.sourceId&&(!source||event.sourceLifeId&&source.lifeId!==event.sourceLifeId||event.sourceControlEpoch!==undefined&&(source.controlEpoch??0)!==event.sourceControlEpoch)){
        if(!rocketEffect)continue;
        event={...event,sourceId:undefined};
      }
      if(event.type==='shot'&&event.actorId===this.localPlayerId){
        this.metrics.confirmedShots++;
        this.confirmedLocalShots ??= new Set();
        this.confirmedLocalShots.add(event.actionId);
        if(this.confirmedLocalShots.size>128)this.confirmedLocalShots.delete(this.confirmedLocalShots.values().next().value);
        const sent=this.predictedShots.get(event.actionId);
        if(sent!==undefined&&this.metrics.shotLatency){this.metrics.shotLatency.push(performance.now()-sent);if(this.metrics.shotLatency.length>512)this.metrics.shotLatency.shift();}
        if(this.predictedShots.has(event.actionId)){this.predictedShots.delete(event.actionId);this.metrics.suppressedShots++;continue;}
      }
      if(event.type==='hit'&&event.sourceId===this.localPlayerId){const sent=this.actionTimes?.get(event.actionId);
        if(sent!==undefined){this.metrics.hitLatency.push(performance.now()-sent);if(this.metrics.hitLatency.length>512)this.metrics.hitLatency.shift();}}
      if(this.enabled||rocketEffect&&['active','results'].includes(this.room.state.phase)){
        // Schedule fresh confirmed gunfire and slide starts on receipt. Rendering may resume after
        // the audio freshness window. Muzzle and rocket visuals keep their event.
        const rocketSound=event.type==='rocket-launch'||event.type==='rocket-explosion';
        if(['shot','slide','step','jump','land'].includes(event.type)||rocketSound){
          const present=this.onCombatAudio??(rocketSound?this.onRocketAudio:undefined);
          if(present?.(event,this.room.state.time))event={...event,audioPresented:true};
        }
        this.events.push(event);
      }
    }
    this.events=this.events.slice(-128);
  }
  cancelTouchUse(){
    this.sentTouchUse=null;
    if (this.view.touchUse) this.view.cancelTouchUse();
  }
  advanceFrame(now,controls={}){
    if(this.closed||this.connectionState==='reconnecting'||!this.predict||!this.prediction)return;
    const steps=Math.min(6,this.predict.tick(now)),state=this.room.state,self=state.actors.get(this.localPlayerId);
    if(!self)return;
    if(this.directGrenadeIntent && !sameActorCommandScope(this.directGrenadeIntent,actorCommandScope(state,self)))this.directGrenadeIntent=null;
    const weapon=Object.hasOwn(WEAPONS,self.weapon)?equippedDefinition(this.view.player,self.weapon):null;
    const throwing=weapon?.slot==='grenade';
    const stocked=throwing?cartridgeCount(self,self.weapon)>0:self.ammo>0 || self.weapon==='knife';
    const stale=performance.now()-this.lastPatch>1000;
    if(this.enabled && !stale && self.alive && state.phase==='active' && (state.mode!=='classic'||state.roundPhase==='active')){
      this.jumpEdge ||= controls.jumpEdge ?? (!!controls.jump && !this.jumpDown);
      if(controls.crouchEdge)this.crouchEdge=true;
      if(controls.firePress)this.firePress ??= controls.firePress;
    }else{this.cancelTouchUse();this.jumpEdge=false;this.crouchEdge=false;this.firePress=null;this.pendingCosmetic=null;}
    this.jumpDown=!!controls.jump;
    for(let i=0;i<steps;i++){
      if(state.phase!=='active'||!this.enabled||!self.alive||stale)break;
      const data=this.input.data;
      const actor=this.prediction.world.actor;
      const touch=controls.touchUse;
      // The protocol carries a button level. Put a release on the wire between
      // distinct fingers even if they tapped on consecutive prediction ticks.
      const needsRelease=this.sentTouchUse && this.sentTouchUse!==touch;
      const touchActive=touch?.active && !needsRelease && this.view.sampleTouchUse(touch,{
        ...this.view.player,x:actor.x,y:actor.y,z:actor.z,height:actor.height,onGround:actor.onGround,moving:actor.moving,
      });
      this.sentTouchUse=touchActive ? touch : null;
      Object.assign(data,{lifeId:self.lifeId,controlEpoch:self.controlEpoch,sampleTick:state.tick,fireId:this.fireId,reloadId:this.reloadId,
        forward:controls.forward||0,strafe:controls.strafe||0,yaw:wrapYaw(controls.yaw??self.yaw),pitch:controls.pitch??self.pitch,
        holdThrow:throwing && stocked && !!controls.fire && !controls.autoFire,jump:!!controls.jump,jumpEdge:!!this.jumpEdge,crouch:!!controls.crouch,crouchEdge:!!this.crouchEdge,sneak:!!controls.sneak,sprint:!!controls.sprint,
        fireEdge:!!weapon && !!this.firePress,shotYaw:wrapYaw(this.firePress?.yaw??0),shotPitch:this.firePress?.pitch??0,interact:!!controls.interact || !!touchActive,touchUseTarget:touchActive ? touch.key : '',aim:!!controls.aim,fire:!!weapon && !!controls.fire});
      const time=this.prediction.world.game.state.time;
      const shotReady=!!weapon && (!self.handling?.waitTriggerRelease || data.fireEdge) && !self.handling?.cartridgeStart && (state.mode!=='classic'||state.roundPhase==='active')&&time+1e-8>=Math.max(this.nextCosmetic,self.nextShot)&&
        stocked && !self.reloadUntil && !(self.handling?.boltUntil>time) && !(self.handling?.equipUntil>time);
      const shouldered=rushReady(actor);
      if(data.fireEdge)data.fire=true;
      if(controls.autoFire && !data.fireEdge){
        // Auto-trigger is local input intent, never a new server privilege.
        // Semi-auto weapons need a real release between ordinary fire frames;
        // generate it per fixed input step, including render catch-up batches.
        const eligible=!!weapon && ['primary','pistol','knife'].includes(weapon.slot)&&!weapon.projectile;
        data.fire=data.fire&&eligible&&(weapon.automatic||(!this.trigger&&shotReady));
      }
      const manualPress=data.fireEdge || (!this.trigger && data.fire && !controls.autoFire);
      if(shotReady && !this.pendingCosmetic && data.fire && (weapon.automatic || !this.trigger || data.fireEdge) &&
        (shouldered || manualPress)){
        data.fireId=++this.fireId;
        this.pendingCosmetic={weapon:self.weapon,id:data.fireId,yaw:data.fireEdge?data.shotYaw:data.yaw,
          pitch:data.fireEdge?data.shotPitch:data.pitch,until:time+RUSH.edgeLifetime};
      }
      this.jumpEdge=false;this.crouchEdge=false;this.firePress=null;
      const pending=this.pendingCosmetic;
      if(pending && (pending.weapon!==self.weapon || self.reloadUntil || time>pending.until))this.pendingCosmetic=null;
      else if(pending && shouldered){
        this.pendingCosmetic=null;this.nextCosmetic=nextFireTime(this.nextCosmetic,time,weapon.interval,NETWORK_CONFIG.fixedStep);
        if(!throwing&&!weapon.projectile){
          const actionId=`${self.id}:${self.lifeId}:${self.controlEpoch}:${pending.id}`;
          // A late prediction must not replay a shot already seen from the authority.
          if(!this.confirmedLocalShots?.has(actionId)){
            this.predictedShots.set(actionId,performance.now());this.actionTimes.set(actionId,performance.now());this.metrics.cosmeticShots++;
            this.events.push({type:'shot',actorId:self.id,team:self.team,weapon:self.weapon,...(weapon.silent?{suppressed:true}:{}),time:this.view.state.time,
              x:actor.x,y:actor.y,z:actor.z,yaw:pending.yaw,pitch:pending.pitch,actionId,lifeId:self.lifeId,predicted:true});
          }
        }
      }
      this.trigger=data.fire;
      this.input.send();this.metrics.sent++;
    }
    this.metrics.maxPending=Math.max(this.metrics.maxPending,this.input.pendingCount);
    // A stalled renderer can receive a confirmation long after the effect was
    // shown. Keep a bounded action history until confirmation or a life reset;
    // wall-clock expiry could replay the same muzzle/audio after the stall.
    while(this.predictedShots.size>128)this.predictedShots.delete(this.predictedShots.keys().next().value);
    while(this.actionTimes?.size>128)this.actionTimes.delete(this.actionTimes.keys().next().value);
    this.updateDisplayTime(state,now);
    for(const a of this.view.actors){
      const s=state.actors.get(a.id);if(!s)continue;
      a.flash=flashImpairment(a,this.view.state.time);
      if(a.isPlayer&&a.alive){
        copyPose(a,this.prediction.world.actor);
        for(const key of ['x','y','z'])a[key]=this.prediction.value(key);
        // Free look stays immediate even between fixed input steps.
        if(this.enabled){a.yaw=wrapYaw(controls.yaw??a.yaw);a.pitch=controls.pitch??a.pitch;}
      }else if(a.alive)for(const key of ['x','y','z','height','yaw','pitch'])a[key]=this.predict.value(s,key);
    }
    for(const {schema,view} of this.residents.values()){
      for(const key of ['x','y','z','yaw'])view[key]=this.predict.value(schema,key);
    }
    for(const {schema,view} of this.projectiles.values()){
      for(const key of ['x','y','z'])view[key]=this.predict.value(schema,key);
    }
    // Display doors/shutters at the same snapshot time as remote hitboxes.
    // Local movement uses its separate, authoritative/replayed collision context.
    for(const d of this.world.doors?.doors||[]){const s=state.doors.get(d.id),angle=this.predict.value(s,'poseAngle');
      d.angle=Math.abs(angle);d.sign=Math.sign(angle)||s.sign;this.world.doors.pose(d);}
    if(this.predict.value)this.world.doors.elevators.setProgress(this.predict.value(state,'elevatorProgress'));
    const rtt=Math.round(this.room.clock?.smoothedRtt?.()||0);
    this.status=stale?'Waiting for the connection · controls paused':`${this.room.roomId} · ${this.view.actors.filter(a=>!a.pending).length}/${ROOM_CAPACITY} · ${rtt} ms${rtt>=200?' · High latency':''}`;
  }
  updateDisplayTime(state,now){
    const results=this.resultsAt!==undefined,elapsed=Math.max(0,(now-(this.resultsAt??this.lastPatch))/1000);
    const time=state.time+Math.min(results?2:.1,elapsed);
    this.view.state.time=Math.max(this.view.state.time??0,time);
    if(this.view.state.headshotTime!==undefined){
      this.view.state.headshotTime=Math.max(this.view.state.headshotTime,headshotResultTime(this.room));
    }
  }
  setInputEnabled(enabled){
    if(this.closed)return;
    enabled=!!enabled && this.connectionState!=='reconnecting';
    const generation=[this.localPlayerId,this.matchId,this.matchPhase,this.lifeId,this.controlEpoch].join('/');
    if(this.enabled===enabled && this.lastControlGeneration===generation)return;
    this.cancelTouchUse();
    this.lastControlGeneration=generation;
    if(!enabled)this.directGrenadeIntent=null;
    this.jumpEdge=false;this.crouchEdge=false;this.firePress=null;this.pendingCosmetic=null;
    this.trigger=false;this.enabled=enabled;this.view.state.paused=!enabled;
    this.keepRocketEffects();
    if(this.room&&this.lifeId&&this.connectionState!=='reconnecting')this.room.send('controls',{enabled,lifeId:this.lifeId,controlEpoch:this.controlEpoch});
    // A snapshot acknowledging only pre-menu frames may arrive after resume.
    // The ordered socket puts the next input after the controls command. Its
    // acknowledgement is the first safe source for transient movement intent.
    if(this.input)this.movementResetAt={epoch:this.input.epoch,sequence:this.input.sentCount};
    if(enabled&&this.prediction)this.prediction.reset();
    discardMovementRequests(this);
  }
  checkConnection(now){
    if(this.closed||this.connectionState!=='connected')return;
    const stalled=now-this.lastWatchdog>1500;this.lastWatchdog=now;
    // A blocked renderer/background timer cannot observe network liveness.
    // Allow queued socket callbacks to run after resuming before declaring a
    // silent connection dead. Input already stops after 1 s without a patch.
    if(stalled||now-this.lastPatch<=1000){this.silenceSince=0;return;}
    this.silenceSince ||= now;
    if(now-this.silenceSince>=2000)this.interruptConnection();
  }
  beginReconnect(){
    if(this.closed||this.connectionState==='reconnecting')return;
    this.cancelTouchUse();
    if(this.loadingRevision&&this.pendingKit){
      // A server-confirmed seat can reconnect while loading the host's next
      // map. Its private reply might have been lost with the old transport.
      this.mapAbort.abort();this.loadingRevision=null;
    }
    this.lobbyPreparation?.abort();this.jumpEdge=false;this.crouchEdge=false;this.firePress=null;this.pendingCosmetic=null;
    discardMovementRequests(this);
    this.replay.reset();this.progression=null;
    this.privateBonus=null;
    if(this.view.player){this.view.player.bonus=null;this.view.player.uavSamples=null;}
    this.connectionState='reconnecting';this.purchase=null;this.enabled=false;this.view.state.paused=true;
    this.events=[];this.clearTeamComms();this.status='Reconnecting… Your seat is reserved for 15 seconds. The match continues.';
    this.onConnection('reconnecting');
    this.reconnectTimer=setTimeout(()=>{
      const retry=this.familyAlias?'Reopen the family room using its permanent link.':'Rejoin the room.';
      this.disconnect('Reconnection failed. Your seat expired or the server restarted. '+retry);
    },RECONNECT_SECONDS*1000);
  }
  interruptConnection(){
    if(this.closed||this.connectionState==='reconnecting')return;
    // An unconsented transport close enters the SDK's single retry owner.
    this.beginReconnect();this.room?.connection.close();
  }
  disconnect(message){
    if(this.closed)return;this.problem=message;this.dispose();this.onDisconnect(message);
  }
  dispose(leave=true){
    if(this.closed)return;this.cancelTouchUse();this.closed=true;this.lobbyPreparation?.abort();this.connectionState='disconnected';
    this.replay.reset();this.progression=null;
    clearTimeout(this.reconnectTimer);this.reconnectTimer=null;
    clearInterval(this.watchdog);this.watchdog=null;clearTimeout(this.joinTimer);this.joinTimer=null;this.joinAbort?.abort();this.mapAbort?.abort();
    for(const off of this.unsub)if(typeof off==='function')off();this.unsub=[];
    this.predict?.dispose();this.prediction=null;this.predict=null;this.remote.clear();
    this.privateBonus=null;this.events=[];this.clearTeamComms();this.teamAnchors.clear();this.receivedTeamComms.clear();this.predictedShots.clear();this.actionTimes?.clear();this.view.state.actors=[];this.view.state.phase='menu';
    const room=this.room||this.joiningRoom;this.room=null;this.joiningRoom=null;this.input=null;
    if(leave&&room){room.reconnection.enabled=false;return room.leave().catch(()=>{});}
  }
}
