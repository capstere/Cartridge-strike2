// Timeline adapter for the donor's keyframed view rig. The reenactment samples
// the current action at absolute simulation time, including on reconnect.
import * as T from '../../vendor/three/three.module.js';
import {ACTION_TRACKS as tracks} from './riposte-action-tracks.mjs';
import {poseViewHands,poseActionFingers} from './presentation-hands.mjs';
import {reloadPhase,reloadIsEmpty} from './strike-kit-timing.mjs';
import {WEAPONS} from './config.mjs';

const hip={rifle:[.13,-.15,-.28,.07,.12,-.04],smg:[.13,-.14,-.28,.06,.12,-.04],
  sniper:[.14,-.16,-.26,.015,.08,-.02],shotgun:[.13,-.144,-.27,.02,.09,-.03],pistol:[.1,-.088,-.38,.03,.06,-.02]};
const actionHip={rifle:[.12,-.117,-.36],smg:[.12,-.112,-.35],sniper:[.13,-.124,-.32],shotgun:[.12,-.12,-.33]};
const magazinePalm=new T.Quaternion(), temp=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),inv=new T.Matrix4();
const palmOffset=new T.Vector3(0,.012,-.032),shellOffset=new T.Vector3(.0305,.0331,-.032);
const clamp=T.MathUtils.clamp;
function interval(keys,t){
  let i=0;while(i+1<keys.length&&keys[i+1][0]<=t)i++;
  const left=keys[i],right=keys[Math.min(i+1,keys.length-1)];
  const f=clamp((t-left[0])/(right[0]-left[0]||1),0,1);
  return [left,right,f*f*(3-2*f)];
}
function frame(keys,t,output){
  const [a,b,f]=interval(keys,t);
  for(let i=0;i<output.length;i++)output[i]=T.MathUtils.lerp(a[i+1],b[i+1],f);
}
function actionSample(d,actor,t,shotAt){
  const reload=actor.reloadUntil>t;
  const empty=typeof actor.reloadEmpty==='boolean'?actor.reloadEmpty:reloadIsEmpty(actor,d.id);
  if(reload){
    if(d.kind==='shotgun'){
      const phase=actor.reloadPhase||'shell';
      const track=tracks.shotgun?.[phase==='shellEnd'&&!empty?'shellEndQuick':phase];
      if(!track)return null;
      const progress=clamp((t-(actor.reloadPhaseAt??actor.reloadStartedAt??t))/(actor.reloadPhaseDuration||track.duration),0,1);
      return {track,time:progress*track.duration,reload};
    }
    const table=tracks[d.kind==='smg'?'rifle':d.kind];
    const track=table?.[empty?'empty':'norm'];
    if(!track)return null;
    const progress=reloadPhase(actor,d.id,t,WEAPONS[d.id].reload);
    const insert=track.ev.find(e=>e[1]==='insert')[0];
    const time=progress<.6 ? progress/.6*insert : insert+(progress-.6)/.4*(track.duration-insert);
    return {track,time,reload};
  }
  if(d.kind==='sniper'){
    const start=Number.isFinite(actor.boltUntil)?actor.boltUntil-1.05:shotAt;
    const time=t-start-.12,track=tracks.boltAction?.cycle;
    if(track&&time>=0&&time<=track.duration)return {track,time,reload};
  }
  return null;
}
function handAnchor(out,row,d){
  out.set(row[1],row[2],row[3]);
  if(row[4]===1)out.add(d.magazineHome).add(d.magazineGrip);
  if(row[4]===2)out.applyMatrix4(inv);
  if(row[4]===3)out.add(d.support);
  if(row[4]===5&&d.slide){d.slide.updateMatrix();out.add(temp.set(.058,-.012,0).applyMatrix4(d.slide.matrix));}
  return out;
}
function handTrack(model,track,t,right){
  const d=model.userData;
  const [leftRow,rightRow,f]=interval(track,t);
  handAnchor(a,leftRow,d);handAnchor(b,rightRow,d);
  a.lerp(b,f);
  const contactTarget=a;
  const hand=right?d.rightHand:d.leftHand;
  if(hand){
    const target=d.handPose.magazine?.rotation||hand.quaternion;
    const grip=d.handPose.grips[right?0:1];
    magazinePalm.copy(grip.rotation).slerp(target,T.MathUtils.lerp(leftRow[5],rightRow[5],f));
    hand.quaternion.copy(magazinePalm);
    const palm=leftRow[7]&&d.kind==='shotgun'&&!right?shellOffset:palmOffset;
    hand.position.copy(a).sub(temp.copy(palm).applyQuaternion(magazinePalm));
    poseActionFingers(hand,leftRow[6],grip,right);
  }
  return {carry:leftRow[7],contactTarget};
}
export function animateDonorWeapon(model,actor,t,options={},world=false){
  const d=model.userData,p=hip[d.kind], shotAt=options.shotAt??-Infinity,age=t-shotAt;
  const sample=actionSample(d,actor,t,shotAt),shot=age>=0&&age<.2?Math.exp(-age*30):0;
  if(world)inv.makeTranslation(0,.15,.28);
  if(!world){
    const swap=clamp((actor.equipUntil||0)-t,0,.44)/.44||clamp(1-(t-(options.switchAt??-Infinity))/.26,0,1);
    model.position.set(p[0],p[1]-swap*.18,p[2]+shot*.015);
    model.rotation.set(p[3]-shot*.045+swap*.44,p[4],p[5]-swap*.23);
    if(sample?.reload&&actionHip[d.kind]){
      const far=actionHip[d.kind],start=actor.reloadStartedAt??t;
      const lowering=d.kind==='shotgun'&&actor.reloadPhase!=='shellEnd'?1:T.MathUtils.smoothstep(actor.reloadUntil-t,0,.5);
      const weight=T.MathUtils.smoothstep(t-start,0,.18)*lowering;
      model.position.x+=(far[0]-p[0])*weight;model.position.y+=(far[1]-p[1])*weight;model.position.z+=(far[2]-p[2])*weight;
    }
    if(actor.action){model.position.y-=.12;model.rotation.x-=.25;}
    if(sample){
      const offset=d.actionPose??=new Float32Array(6);frame(sample.track.gun,sample.time,offset);
      model.position.x+=offset[0];model.position.y+=offset[1];model.position.z+=offset[2];
      model.rotation.x+=offset[3];model.rotation.y+=offset[4];model.rotation.z+=offset[5];
    }
    model.updateMatrix();inv.copy(model.matrix).invert();
  }
  d.magazine.position.copy(d.magazineHome);d.magazine.rotation.set(0,0,0);
  d.magazine.visible=d.kind!=='shotgun';
  if(d.slide){
    d.slide.position.copy(d.slideHome);d.slide.rotation.z=0;
    if(sample?.track.bolt){
      const bolt=d.boltPose??=new Float32Array(2);frame(sample.track.bolt,sample.time,bolt);
      d.slide.rotation.z=bolt[0];d.slide.position.z+=bolt[1];
    }else{
      const locked=sample?.track.slideHoldUntil>sample?.time;
      let travel=locked?1:shot;
      if(sample?.reload&&['rifle','smg'].includes(d.kind)){
        const caught=sample.track.ev.find(e=>e[1]==='catch');
        if(caught)travel=Math.max(travel,1-T.MathUtils.smoothstep(Math.abs(sample.time-caught[0]),0,.13));
      }
      if(d.kind==='shotgun'&&sample?.track===tracks.shotgun.shellEnd){
        const phase=sample.time/sample.track.duration;
        travel=Math.sin(Math.PI*clamp((phase-.12)/.76,0,1));
      }
      d.slide.position.z+=d.slideTravel*travel;
    }
  }
  if(d.handPose)poseViewHands(model,0,0,shot);
  if(sample){
    const {track,time}=sample;
    const meshCentered=track.ev.find(e=>e[1]==='insert'||e[1]==='shellin');
    if(track.lh){
      const hand=handTrack(model,track.lh,time,false);
      if(hand.carry&&(!meshCentered||time<meshCentered[0])){
        d.magazine.visible=true;d.magazine.position.copy(hand.contactTarget).sub(d.magazineGrip);
      }else if(d.kind!=='shotgun'){
        const removed=track.ev.find(e=>e[1]==='drop');
        if(removed&&time>=removed[0]&&time<meshCentered[0])d.magazine.visible=false;
      }
    }
    if(track.rh)handTrack(model,track.rh,time,true);
  }
  return {muzzle:d.muzzle,reloading:!!sample?.reload,pitchKick:-shot*.045,shot,reach:sample?.reload?Math.sin(Math.PI*(t-actor.reloadStartedAt)/(actor.reloadDuration||1)):0};
}
