/** Quiet local feedback, never a new AI sound/perception event. */
import {AudioSystem as ActionAudio} from './action-audio.mjs';
export class AudioSystem extends ActionAudio{
 play(e){
  if(e.type==='hit')return; // Combat-hit is the authoritative hostile-only confirmation.
  if(e.type==='combat-medal'){
   if(e.actorId!==this.game?.player?.id || this.settings.combatSounds===false ||
      ['capture','kill'].includes(e.kind))return;
   this.tone({...e,audioBus:'personal'},440,.10,.05,'sine',880);
   return;
  }
  super.play(e);
 }
}
