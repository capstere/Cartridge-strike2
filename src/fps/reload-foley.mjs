import {reloadDuration,reloadStart} from './strike-kit-timing.mjs';
// Times are fractions of the authoritative reload duration. Start the recording
// early enough for its contact transient to meet the moving part at the socket.
import {WEAPONS} from './config.mjs';

const cue = (at,take,gain,variant='',mechanism=false) => ({
  at,take,gain,emptyOnly:variant==='empty',loadedOnly:variant==='loaded',mechanism
});
// Riposte 06-weapons. Shot cycle markers are in seconds from the visible shot.
// Reload marker fractions preserve the shared authoritative time to refill.
export const SHOT_CYCLES = {
  sniper:cue(.27,'bolt-1',.42,'',true)
};
export const PRIMARY_RELOADS = {
  ar47: [cue(.15,'magout_rifle-2',.55), cue(.60,'magin_rifle-2',.36),cue(.72,'charge_rifle-1',.44,'empty',true)],
  cr4: [cue(.15,'magout_rifle-2',.52), cue(.60,'magin_rifle-1',.51), cue(.72,'charge_rifle-2',.48,'empty',true)],
  smg: [cue(.15,'magout_smg',.52), cue(.60,'magin_smg',.31),cue(.72,'charge_rifle-1',.40,'empty',true)],
  shotgun: [cue(.84,'shell-1',.47),cue(.84,'shell-2',.47),cue(.84,'shell-3',.47),cue(.45,'charge_rifle-1',.38,'empty',true)],
  sniper: [cue(.15,'magout_rifle-1',.56), cue(.60,'magin_rifle-1',.47),cue(.72,'bolt-1',.42,'empty',true)],
  bazooka: [cue(.30,'pickup-2',.44), cue(.756,'stow-2',.50)],
};

export class ReloadFoley {
  constructor() {
    this.buffers = new Map();
    this.voices = new Map();
    this.pending = new Map();
    this.listener = null;
    this.seen = new Set();
  }

  load(audio) {
    const takes = new Set([...Object.values(PRIMARY_RELOADS).flat(),...Object.values(SHOT_CYCLES)].map(cue=>cue.take));
    this.loading ??= Promise.all([...takes].map(async take=>{
      try {
        const url = new URL('../../assets/fps/audio/ffsl-f_'+take+'.mp3',import.meta.url);
        const response = await fetch(url);
        if (!response.ok) throw Error('HTTP '+response.status);
        const buffer = await audio.context.decodeAudioData(await response.arrayBuffer());
        if (!audio.disposed) this.buffers.set(take,buffer);
      } catch (e) {
        if (!audio.disposed) audio.errors.push('Reload '+take+': '+e.message);
      }
    }));
    return this.loading;
  }

  update(audio,previous,time,events=[],listener=null) {
    const game=audio.game,ear=this.listener;
    if(listener && (!ear || ear.id!==listener.id || ear.life!==listener.lifeId ||
        ear.epoch!==listener.controlEpoch || ear.alive!==listener.alive)){
      if(ear){
        for(const voice of this.voices.values())voice.source.stop();
        this.voices.clear();this.pending.clear();previous=time;
      }
      this.listener={id:listener.id,life:listener.lifeId,epoch:listener.controlEpoch,alive:listener.alive};
    }
    const audible=!!game && listener?.alive!==false && audio.volume>0 && audio.context?.state==='running' && !game.state.paused;
    for(const [key,voice] of this.voices){
      const actor=game?.actors.find(a=>a.id===voice.id);
      if(!audible || !actor?.alive || actor.weapon!==voice.weapon || actor.lifeId!==voice.life ||
         actor.controlEpoch!==voice.epoch || actor.reloadUntil!==voice.reloadUntil ||
         voice.round!==game.state.round || time>=voice.until){
        voice.source.stop();this.voices.delete(key);
      }
    }
    if(!audible || !Number.isFinite(previous) || time<previous){
      this.pending.clear();
      return;
    }
    for(const event of events){
      const {type,actorId,weapon}=event;
      if(type==='switch' || type==='death' || type==='reload'){
        this.pending.delete(actorId);
        for(const [key,voice] of this.voices)if(voice.id===actorId){
          voice.source.stop();this.voices.delete(key);
        }
      }
      const marker=SHOT_CYCLES[weapon];
      if(type!=='shot' || !marker || (Number.isFinite(event.time) && (time-event.time>.4 || event.time-time>.1)))continue;
      const key=event.actionId || event.eventId || event.serial;
      if(key!=null){
        if(this.seen.has(key))continue;
        this.seen.add(key);if(this.seen.size>256)this.seen.delete(this.seen.values().next().value);
      }
      const actor=game?.actors.find(a=>a.id===actorId);
      if(actor?.alive && actor.weapon===weapon && !actor.reloadUntil)this.pending.set(actorId,{
        weapon,marker,life:actor.lifeId,epoch:actor.controlEpoch,round:game.state.round,shotTime:event.time??time,at:(event.time??time)+marker.at
      });
    }
    for(const [id,pending] of this.pending){
      const actor=game.actors.find(a=>a.id===id);
      if(!actor?.alive || actor.weapon!==pending.weapon || actor.lifeId!==pending.life || actor.reloadUntil ||
         actor.controlEpoch!==pending.epoch || pending.round!==game.state.round || game.phase!=='active'){
        this.pending.delete(id);
      }else if(time+1e-8>=pending.at){
        this.pending.delete(id);
        if(time-pending.at<=.12&&(!Number.isFinite(actor.boltUntil)||actor.boltUntil>pending.shotTime))this.play(audio,actor,pending.marker,.95);
      }
    }
    if(time===previous)return;
    for (const actor of audio.game?.actors || []) {
      if (!actor.alive || !(actor.reloadUntil>time)) continue;
      const cues = PRIMARY_RELOADS[actor.weapon];
      if (!cues) continue;
      const duration = reloadDuration(actor,WEAPONS[actor.weapon].reload);
      const start = reloadStart(actor,duration);
      if(actor.weapon==='shotgun'){
        // Each shell is an independently accepted interval. Moving between two
        // samples never replays every insert the client missed in the meantime.
        const shell=actor.reloadPhase==='shell',end=actor.reloadPhase==='shellEnd'&&actor.reloadEmpty;
        if(!shell&&!end)continue;
        const phaseDuration=actor.reloadPhaseDuration;
        const index=Math.max(0,Math.round((actor.reloadPhaseAt-start)/phaseDuration-.32/.46))%3;
        const marker=shell?cues[index]:cues[3], at=actor.reloadPhaseAt+phaseDuration*marker.at;
        if(previous<at&&time>=at&&time-at<=.12)this.play(audio,actor,marker,actor.reloadUntil-time);
        continue;
      }
      for (const cue of cues) {
        const at = start+cue.at*duration;
        // Crossing an animation marker owns one sound. Discard missed markers
        // after a stall, mute, tab switch or suspended context.
        if (at<=previous || at>time || time-at>.12) continue;
        const empty=actor.reloadEmpty??(actor.inventory?.primary?.ammo===0);
        if ((cue.emptyOnly && !empty) || (cue.loadedOnly && empty)) continue;
        this.play(audio,actor,cue,actor.reloadUntil-time,(actor.reloadEmpty?WEAPONS[actor.weapon].reloadEmpty??WEAPONS[actor.weapon].reload:WEAPONS[actor.weapon].reload)/duration);
      }
    }
  }

  reset(){
    // AudioSystem.reset stops all tracked Web Audio sources.
    this.voices.clear();this.pending.clear();this.seen.clear();this.listener=null;
  }

  play(audio,actor,cue,remaining,rate=1) {
    const buffer = this.buffers.get(cue.take);
    if (!buffer || audio.active.size>=94) return;
    // Magazine and mechanism recordings overlap briefly at the final contact.
    // Network presentation replaces actor records on every snapshot.
    const key=actor.id+'/'+(cue.mechanism?'action':'magazine');
    const old = this.voices.get(key);
    if (old) old.source.stop();
    const source = audio.context.createBufferSource();
    source.buffer = buffer;source.playbackRate.value=rate;
    const channel = audio.channel({type:'reload',actorId:actor.id,x:actor.x,y:actor.y,z:actor.z},cue.gain);
    source.connect(channel.gain);
    const length = Math.min(buffer.duration/rate,remaining);
    channel.gain.gain.setValueAtTime(channel.gain.gain.value,channel.when+Math.max(0,length-.008));
    channel.gain.gain.linearRampToValueAtTime(0,channel.when+length);
    audio.track(source,channel,length);
    this.voices.set(key,{source,id:actor.id,weapon:actor.weapon,life:actor.lifeId,epoch:actor.controlEpoch,
      round:audio.game.state.round,reloadUntil:actor.reloadUntil,until:audio.game.state.time+remaining});
    const ended = source.onended;
    source.onended = () => {
      if (this.voices.get(key)?.source===source) this.voices.delete(key);
      ended();
    };
    audio.stats.played++;
  }
}
