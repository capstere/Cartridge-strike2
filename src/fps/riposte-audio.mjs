/** Riposte recordings on the existing positional/occlusion channel. The game
 * owns combat timing. A late decode is available to subsequent events only. */
import {AudioSystem as ExistingAudio} from './strike-kit-audio.mjs';
import {firstShotTakes, shotSound, decoderLead} from './shot-audio.mjs';
import {movementSoundRange} from './movement.mjs';
import {shotTiming} from './shot-timing.mjs';
import {experienceCueTiming,impactSurface,menuClickFile,movementBanks,riposteCueUrl,softSurface,stepSurface} from './riposte-cues.mjs';

const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const personal=event=>({...event,audioBus:'personal'});
const announcement=event=>({...event,audioBus:'announcement'});

const localStepGain=Object.freeze({run:.18,rush:.30,sneak:.075});
const remoteStepGain=Object.freeze({run:.26,rush:.34,crouch:.12,sneak:.075});

const deployClips={tick:'ui/ui_tick.mp3',beep:'series/r_beep-1.mp3',go:'series/st_start.mp3'};
export const RIPOSTE_AUDIO_FILES = Object.freeze([
  ...Object.values(deployClips),
  ...firstShotTakes.map(take => 'armes/'+take+'.mp3'),
  ...Object.keys(experienceCueTiming).filter(name=>name.startsWith('armes/')&&name.endsWith('-1.mp3')),
  ...['flesh','metal','concrete','glass','wood'].map(s => `impacts/i_${s}-1.mp3`),
  'foley/f_pin.mp3',
  ...['dry','draw','knife','knife_hit','throw','pickup'].map(s => `foley/f_${s}-1.mp3`),
  ...Object.keys(experienceCueTiming).filter(name=>name!==menuClickFile&&!name.startsWith('armes/')),
]);

export class AudioSystem extends ExistingAudio {
  constructor(world,settings) {
    super(world,settings);
    this.reuseBuffers=new Map();
    this.reuseOffsets=new Map();
    this.lastTake=new Map();
    this.extraTakes=new Set();
    this.extraLoad=Promise.resolve();
    this.reuseLoad=null;
    this.cueRequests=null;
    this.reuseStats={played:0,loaded:0,fallback:0};
  }
  async loadTake(name,requests=this.cueRequests) {
    const signal=requests?.signal;
    if(this.disposed||signal?.aborted)return;
    const filename=name.split('/').at(-1);
    let response,bytes;
    try {
      response=await fetch(riposteCueUrl(name),{signal});
      if(response.ok)bytes=await response.arrayBuffer();
    } catch(error) {
      if(this.disposed||signal?.aborted)return;
      this.errors.push('Riposte '+name+' · '+error.message);
      return 'transport-error';
    }
    try {
      if(!response.ok)throw Error('HTTP '+response.status);
      if(this.disposed||signal?.aborted)return;
      const buffer=await this.context.decodeAudioData(bytes);
      if(this.disposed||signal?.aborted)return;
      const timing=shotTiming[filename.slice(0,-4)] ?? experienceCueTiming[name];
      if(timing)this.reuseOffsets.set(name,decoderLead(buffer,timing));
      this.reuseBuffers.set(name,buffer);
      this.reuseStats.loaded++;
    } catch(error) {
      if(!this.disposed)this.errors.push('Riposte '+name+' · '+error.message);
    }
  }
  prepareRiposteAudio() {
    if ((this.reuseLoad && !this.cueRequests.signal.aborted) || !this.initializeContext()) return;
    // A resumed document keeps decoded clips and restarts only the unfinished work.
    const requests=this.cueRequests=new AbortController();
    const requested=new Set([...RIPOSTE_AUDIO_FILES,...this.extraTakes]);
    const names=Array.from(requested).filter(name=>!this.reuseBuffers.has(name));
    const queue=names.values(),retried=new Set();
    let pendingNavigation=null;
    const waitForNavigation=()=>new Promise(resolve=>{
      const finish=()=>{
        clearTimeout(timer);
        requests.signal.removeEventListener('abort',finish);
        pendingNavigation=null;
        resolve();
      };
      const timer=setTimeout(()=>{
        if(globalThis.document?.hidden || globalThis.navigator?.onLine===false)requests.abort();
        else finish();
      },250);
      requests.signal.addEventListener('abort',finish,{once:true});
    });
    const worker=async()=>{
      for(const name of queue){
        if(pendingNavigation)await pendingNavigation;
        if(requests.signal.aborted)break;
        if(await this.loadTake(name,requests)!=='transport-error'||requests.signal.aborted)continue;
        // A live page can lose one transfer. Finish the other takes first and
        // retry this one at most once. WebKit also cancels transfers before
        // pagehide, so all three workers yield before starting another fetch.
        if(!retried.has(name)){retried.add(name);names.push(name);}
        pendingNavigation??=waitForNavigation();
      }
    };
    this.reuseLoad=Promise.all([worker(),worker(),worker()]);
  }
  suspendCueLoads() { this.cueRequests?.abort(); }
  resumeCueLoads() { if(this.cueRequests?.signal.aborted)this.prepareRiposteAudio(); }
  prepareFloorAudio() {
    this.prepareRiposteAudio();
    return super.prepareFloorAudio();
  }
  async unlock() {
    this.prepareRiposteAudio();
    if(!await super.unlock() || this.disposed)return false;
    await this.reuseLoad;
    return !this.disposed&&this.context.state==='running';
  }
 deploymentCue(mark){
  if(!this.context||this.context.state!=='running'||!this.volume||this.active.size>=94)return;
  const type=mark==='go'?'go':mark<=3?'beep':'tick';
  const buffer=this.reuseBuffers.get(deployClips[type]);
  const event={type:'round'};
  if(buffer){
   const source=this.context.createBufferSource(), channel=this.channel(event,{tick:.62,beep:.42,go:.38}[type]);
   source.buffer=buffer;source.playbackRate.value=type==='tick'?.82:1;
   source.connect(channel.gain);this.track(source,channel,buffer.duration/source.playbackRate.value+.005);
   this.reuseStats.played++;
  }else{
   // Cold audio can still mark the current beat. Decoding never replays it later.
   this.tone(event,type==='tick'?900:type==='beep'?1000:660,type==='go'?.16:.07,.1,'sine',type==='go'?990:undefined);
   this.reuseStats.fallback++;
  }
  this.stats.played++;
 }
  shotTake(bank) {
    const first='armes/'+bank+'-1.mp3', second='armes/'+bank+'-2.mp3';
    if(this.reuseBuffers.has(first)&&!this.extraTakes.has(second)) {
      this.extraTakes.add(second);
      const requests=this.cueRequests;
      this.extraLoad=this.extraLoad.then(()=>this.loadTake(second,requests));
    }
    const chosen=this.lastTake.get(bank)===first&&this.reuseBuffers.has(second)?second:first;
    if(this.reuseBuffers.has(chosen))this.lastTake.set(bank,chosen);
    return chosen;
  }
  playTake(name,event,gain,delay=0,rate=1) {
    const buffer=this.reuseBuffers.get(name);
    if(!buffer){this.reuseStats.fallback++;return false;}
    if(this.active.size>=94){this.stats.dropped++;return true;}
    const source=this.context.createBufferSource(),channel=this.channel(event,gain,delay);
    const offset=this.reuseOffsets.get(name)||0;
    source.buffer=buffer;source.playbackRate.value=rate;
    source.connect(channel.gain);
    this.track(source,channel,(buffer.duration-offset)/rate+.005,offset);
    this.reuseStats.played++;this.stats.played++;
    return true;
  }
  distance(event) {
    const position=event.position || event;
    return Math.hypot((position.x||0)-this.listener.x,(position.y||0)-this.listener.y,(position.z||0)-this.listener.z);
  }
  movementTake(bank,event,gain,delay=0,pitch=.06) {
    const names=movementBanks[bank];
    const available=names.filter(name=>this.reuseBuffers.has(name));
    const previous=this.lastTake.get(bank);
    const choices=available.length>1 ? available.filter(name=>name!==previous) : available;
    const name=choices[Math.floor(Math.random()*choices.length)] ?? names[0];
    const rate=1+(2*Math.random()-1)*pitch;
    if(!this.playTake(name,event,gain,delay,rate))return false;
    this.lastTake.set(bank,name);
    return true;
  }
  step(event,surface,gain,gear) {
    if(!this.movementTake(surface,event,gain)){
      this.noise(event,.09,.5*gain,surface==='metal'?1400:800);
    }
    if(gear)this.movementTake('gear',event,gain*.55,.015);
  }
  movement(event) {
    const own=event.actorId===this.listenerId;
    if(!own && this.distance(event)>movementSoundRange(event.type))return;
    if(event.type==='slide'){
      if(!this.movementTake('slide_soft',event,.5,0,.05))this.noise(event,.65,.22,1100);
      return;
    }
    const floor=event.surface || this.world?.materialAt?.(event.x,event.z,event.y);
    const surface=stepSurface(floor),rush=event.mode==='rush';
    if(event.type==='jump'){
      this.movementTake('jump',event,.5,0,.05);
      this.step(event,surface,.16,own && rush);
    }else if(event.type==='land'){
      // Riposte's landing strength is based on downward speed immediately before contact.
      const k=clamp((event.impactSpeed??12.5)*.08,.3,1.3);
      this.movementTake(softSurface(surface)?'land_soft':'land',event,.42*Math.max(.5,k),0,.05);
      this.step(event,surface,.20,own && rush);
    }else{
      if(own && event.mode==='crouch')return;
      // The viewpoint and a remote soldier have separate mix levels in Riposte.
      // Keep Cartridge's independent Sneak action quiet on both paths.
      const level=own?localStepGain:remoteStepGain;
      this.step(event,surface,level[event.mode]??level.run,own && rush);
    }
  }
  damage(event,rate) {
    if(event.actorId===this.game?.player?.id){
      if(event.hp<=0)return; // The down event alone owns the lethal POV cue.
      const own=personal(event),level=clamp((event.amount??30)/40,.6,1.5);
      if(!this.playTake('foley/p_hurt-1.mp3',own,.75*level,0,rate)){
        this.noise(own,.13,.38*level,500);
        this.tone(own,100,.17,.35*level,'sine',45);
      }
      if(!this.flashVoice){
        const cutoff=this.worldOutput().frequency,time=this.context.currentTime;
        const previous=cutoff.value;
        cutoff.cancelScheduledValues(time);
        cutoff.setValueAtTime(previous,time);
        cutoff.linearRampToValueAtTime(1400,time+.015);
        cutoff.exponentialRampToValueAtTime(20000,time+.45);
      }
      return;
    }
    const distance=this.distance(event),mine=event.sourceId===this.game?.player?.id;
    if(distance>45&&!mine)return;
    const delay=mine?0:Math.min(distance/343,.4);
    const heard=mine?personal(event):event;
    const gain=mine?.45/(1+distance/35):.45;
    const take=event.weapon==='knife'?'foley/f_knife_hit-1.mp3':'impacts/i_flesh-1.mp3';
    if(!this.playTake(take,heard,gain,delay,rate))this.noise(heard,.06,gain*.5,1100,delay);
    if(event.head)this.playTake('impacts/i_head-1.mp3',heard,gain*.75,delay,rate);
  }
  down(event,rate) {
    if(event.actorId===this.game?.player?.id){
      const own=personal(event);
      if(!this.playTake('foley/p_down.mp3',own,.9)){
        this.tone(own,110,.30,.60,'sine',32);
        this.noise(own,.12,.38,700);
      }
      return;
    }
    const actor=this.game?.actors?.find(item=>item.id===event.actorId);
    const body={...event,position:actor ? {x:actor.x,y:actor.y+.2,z:actor.z} : event.position};
    const distance=this.distance(body);
    if(distance>40)return;
    const delay=.24+Math.min(distance/343,.12);
    if(!this.playTake('impacts/b_fall-1.mp3',body,.8,delay,rate)){
      this.tone(body,88,.18,.45,'sine',36,delay);
      this.noise(body,.10,.36,520,delay);
    }
  }
  confirm(event) {
    if(event.actorId!==this.game?.player?.id || this.settings.combatSounds===false)return;
    if(!event.lethal && event.time-(this.lastConfirm??-Infinity)<.065)return;
    this.lastConfirm=event.time;
    const own=personal(event);
    this.duckFirstPerson(event.lethal?.25:.10,event.lethal?.30:.50);
    // The donor's FlashKit hit waveform has separate terms. Use an original
    // short low feedback on body hits and the donor's documented CC0 accents.
    if(event.head)this.playTake('impacts/h_head-1.mp3',own,event.lethal?.38:.55);
    if(event.lethal){
      if(!this.playTake('impacts/h_kill-1.mp3',own,.78))this.tone(own,115,.24,.43,'sine',38);
      this.tone(own,208,.07,.19,'triangle',84);
    } else {
      this.tone(own,event.head?680:470,.046,.18,'triangle',event.head?300:180);
    }
  }
  explosion(event,scale=1) {
    const distance=this.distance(event),near=clamp(1-distance/40,0,1);
    const delay=Math.min(distance/450,.2);
    if(!this.playTake(distance<35?'impacts/x_near-2.mp3':'impacts/x_far-2.mp3',event,
      (distance<35?.95:1.1)*scale,delay)){
      this.noise(event,.50,.65*scale,1800,delay);
    }
    if(distance<28)this.playTake('impacts/x_debris-1.mp3',event,(.35+.3*near)*scale,delay+.35);
    if(near>0)this.tone(event,62,.65,.52*near*scale,'sine',24,delay);
  }
  flashBang(event) {
    // Riposte 07-bots.js offsets the burst above the resting grenade.
    // Its explosion plays on the weapons bus before the ear filters the world.
    const origin=event.position||event;
    const flash={...event,position:{x:origin.x,y:(origin.y||0)+.15,z:origin.z}};
    const scale=this.settings.reducedFlash!==false?.40:1;
    this.explosion({...flash,audioBus:'spatial-blast'},.4*scale);
    this.noise(flash,.14,.42*scale,3200,0,{type:'highpass',endCutoff:2200});
    this.tone(flash,900,.25,.12*scale,'square',200);
    this.flashHearing(flash);
  }
  result(event) {
    if(event.reason==='detonation' && this.game?.bomb)this.explosion({...this.game.bomb,type:'he'});
    if(event.type==='result'&&this.game?.phase==='match')return;
    const own=announcement(event);
    const player=this.game?.player;
    const winner=event.winner;
    const win=!!winner&&(winner===player?.id || (this.game?.state.mode!=='ffa'&&winner===player?.team));
    const finish=winner&&winner!=='draw' ? (win?[196,294,392,494]:[165,131,110]) : [220,330];
    this.noise(own,.28,.13,1800,.03);
    this.tone(own,88,.72,.31,'sine',27,.36);
    for(const [index,note] of finish.entries()){
      this.tone(own,note,win?.94:.62,.07,'triangle',win?note:note*.84,.36+index*.036);
    }
  }
  play(e) {
    let name,gain=.45,delay=0;
    const shot=e.type==='shot'&&shotSound(e,this.listener,this.listenerId);
    if(shot) {
      name=this.shotTake(shot.bank);gain=shot.gain;delay=shot.delay;
    } else {
      this.serial++;
      const rate=1+((this.serial%7)-3)*.015;
      switch(e.type){
        case 'step': case 'jump': case 'land': case 'slide':
          this.movement(e);return;
        case 'damage':
          this.damage(e,rate);return;
        case 'kill':
          this.kitReloads.delete(e.actorId);
          this.down(e,rate);return;
        case 'combat-hit':
          this.confirm(e);return;
        case 'he': case 'rocket-explosion':
          this.explosion(e);return;
        case 'flash':
          this.flashBang(e);return;
        case 'result': case 'match':
          this.result(e);return;
        case 'control-captured':
          if(this.settings.combatSounds!==false)this.playTake(e.team===this.game?.player?.team ?
            'series/st_capture.mp3':'series/st_lost.mp3',announcement(e),.42);
          return;
        case 'round':
          this.playTake('series/st_ready.mp3',e,.33);return;
        case 'shot':
          if(e.weapon==='knife'){name='foley/f_knife-1.mp3';gain=.35;}
          break;
        case 'impact':
          if(this.distance(e)>60)return;
          name=`impacts/i_${impactSurface(e.surface)}-1.mp3`;gain=.28;
          delay=Math.min(this.distance(e)/343,.4);
          break;
        case 'glass-break':
          if(this.distance(e)<=60)this.playTake('impacts/o_break_glass-1.mp3',e,.42,
            Math.min(this.distance(e)/343,.4),rate);
          return;
        case 'bounce': {
          const floor=e.surface || this.world?.materialAt?.(e.x,e.z,e.y);
          name=softSurface(stepSurface(floor))||floor==='carpet' ?
            'impacts/n_bounce_soft-1.mp3':'impacts/n_bounce-1.mp3';
          gain=.55*clamp(e.energy??.65,.3,1.2);
          break;
        }
        case 'smoke':
          this.noise(e,.08,.28,900);
          this.noise(e,2.6,.19,3200,.04);
          return;
        case 'empty': name='foley/f_dry-1.mp3';gain=.4;break;
        case 'switch': name='foley/f_draw-1.mp3';gain=.3;break;
        case 'cartridge-latch': name='foley/f_pin.mp3';gain=.28;break;
        case 'throw':
          if(e.dropped)return;
          name='foley/f_throw-1.mp3';gain=.35;break;
        case 'pickup': name='foley/f_pickup-1.mp3';gain=.35;break;
      }
    }
    if(!name)return super.play(e);
    const event=shot&&e.actorId===this.listenerId ? {...e,audioBus:'first-person'} : e;
    if(!this.playTake(name,event,gain,delay)){
      if(shot){
        if(!e.suppressed)return super.play(e); // Existing authored firearm cold fallback.
        this.noise(e,.075,gain*.50,1150,delay);
        this.tone(e,112,.08,gain*.42,'triangle',44,delay);
        return;
      }
      this.noise(e,.08,gain*.32,1500,delay); // Same event, no stale replay.
      return;
    }
    if(shot&&['p9','p12','cr4'].includes(e.weapon))this.kitStats.shots++;
  }
  reset() {
    super.reset();
    this.lastConfirm=-Infinity;
  }
  async dispose() {
    this.suspendCueLoads();
    const closing=super.dispose();
    this.reuseBuffers.clear();this.reuseOffsets.clear();this.lastTake.clear();this.extraTakes.clear();
    await closing;
  }
}
