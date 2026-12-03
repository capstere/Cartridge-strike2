import {SimReconciler} from '@colyseus/sdk';
import {NetworkSession} from '../../src/fps/network/session.mjs';
import {NETWORK_CONFIG,copyPose} from '../../shared/multiplayer/rules.mjs';
import {prepareNetworkWorld} from '../../shared/multiplayer/world.mjs';
import {createHeadlessSimulation,loadHeadlessWorld} from '../headless.mjs';

// Keep the reliable inputs pending until the test delivers an acknowledgement.
// The production session still writes the frames and the SDK owns prediction and replay.
function delayedInputs(){
  const frames=[];
  let notify;
  return {data:{},epoch:0,lastProcessed:0,stepMs:1000/60,stepSeconds:1/60,
    get sentCount(){return frames.length;},get pendingCount(){return frames.length-this.lastProcessed;},
    onSend(listener){notify=listener;return ()=>{notify=null;};},
    send(){frames.push({...this.data});notify(frames.length);},
    at(sequence){return frames[sequence-1];},reckonTimeAt(){return 0;}
  };
}

export async function predictedSeat(t){
  const {game}=await createHeadlessSimulation({mapId:'synthetic-demo',config:NETWORK_CONFIG,controllers:{'analysts-0':'human'}});
  prepareNetworkWorld(game.world);
  const world=prepareNetworkWorld((await loadHeadlessWorld('synthetic-demo')).world),actor=game.actors[0];
  Object.assign(actor,{x:2,y:0,z:3,yaw:-Math.PI/2,lifeId:1,controlEpoch:1});
  actor.inventory.he=1;
  const ammo=actor.inventory.primary.ammo;
  const schema={id:actor.id,sessionId:'runner',team:actor.team,ready:true,connected:true,alive:true,
    lifeId:actor.lifeId,controlEpoch:actor.controlEpoch,weapon:actor.weapon,primary:actor.inventory.primary.id,
    ammo,primaryAmmo:ammo,pistol:actor.inventory.pistol.id,he:1,handling:{}};
  copyPose(schema,actor);
  const state={phase:'active',mode:'tdm',matchId:1,round:1,tick:0,time:game.state.time,worldRevision:1,
    actors:new Map([[actor.id,schema]]),doors:new Map(game.world.doors.doors.map(door=>[door.id,{...door,poseAngle:door.angle*door.sign}])),
    elevatorOpenAt:-1,elevatorProgress:0,brokenGlass:new Map(),grenades:new Map(),residents:new Map(),projectiles:new Map()};
  const session=new NetworkSession(world);
  Object.assign(session,{localPlayerId:actor.id,worldRevision:1,connectionState:'connected',input:delayedInputs(),
    room:{sessionId:schema.sessionId,state},predict:{sim:options=>new SimReconciler(options),attach(){},value:(source,key)=>source[key],tick:()=>1}});
  session.view.localPlayerId=actor.id;
  session.snapshot();
  t.after(()=>session.prediction.dispose());
  return {game,actor,ammo,schema,state,session};
}
