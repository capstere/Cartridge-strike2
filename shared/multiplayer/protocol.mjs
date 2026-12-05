import {validateInput} from './input.mjs';
import {REWIND_MS} from './rules.mjs';
export const SPECTATOR_LISTENER_TYPE='spectator-listener';
export const DIRECT_GRENADE_TYPE='direct-grenade';
const ACTOR_SCOPE_FIELDS=['actorId','lifeId','controlEpoch','matchId','round','worldRevision'];
export function actorCommandScope(state,actor) {
  return {actorId:actor.id, lifeId:actor.lifeId ?? 0, controlEpoch:actor.controlEpoch ?? 0,
    matchId:state.matchId, round:state.round, worldRevision:state.worldRevision};
}
export function sameActorCommandScope(a,b) {
  return !!a && !!b && ACTOR_SCOPE_FIELDS.every(key=>a[key]===b[key]);
}
export const TEAM_COMMS_TYPE='team-comms';
export const TEAM_COMMS_COMMANDS=Object.freeze(['together','backup','ping']);
export const TEAM_COMMS_RATE_MS=2000;
export const TEAM_COMMS_LIFETIME=8;
export const INPUT_FIELDS=['lifeId','controlEpoch','sampleTick','fireId','reloadId','forward','strafe','yaw','pitch','jump','jumpEdge','crouch','crouchEdge','holdThrow','sneak','sprint','aim','fire','interact','touchUseTarget','fireEdge','shotYaw','shotPitch'];
export function wireInput(frame) {return Object.fromEntries(INPUT_FIELDS.map(key=>[key,frame[key]]));}
export function validateNetworkInput(frame, actor, tick) {
  if(!frame||Object.getPrototypeOf(frame)!==Object.prototype||Reflect.ownKeys(frame).some(k=>!INPUT_FIELDS.includes(k)))throw Error('Unknown input field');
  for(const key of ['lifeId','controlEpoch','sampleTick','fireId','reloadId'])
    if(!Number.isSafeInteger(frame[key])||frame[key]<0||frame[key]>0xffffffff)throw Error('Invalid input counter');
  if(frame.lifeId!==actor.lifeId)throw Error('Old life input');
  if(frame.controlEpoch!==(actor.controlEpoch||0))throw Error('Old connection input');
  if(frame.sampleTick>tick||frame.sampleTick<tick-Math.ceil(REWIND_MS*60/1000))throw Error('Stale input tick');
  if(frame.fireEdge!==undefined && typeof frame.fireEdge!=='boolean')throw Error('Invalid fire edge');
  if(frame.fireEdge)validateInput({yaw:frame.shotYaw,pitch:frame.shotPitch});
  return validateInput(Object.fromEntries(['forward','strafe','yaw','pitch','jump','jumpEdge','crouch','crouchEdge','holdThrow','sneak','sprint','aim','fire','interact','touchUseTarget'].map(k=>[k,frame[k]])));
}
export function checkContract(actual, expected) {
  for(const key of ['protocolVersion','protocolHash','buildHash','mapId','mapHash','collisionHash','configHash'])
    if(actual?.[key]!==expected[key])throw Error(`Incompatible ${key}. Reload the matching local client/server build.`);
}
