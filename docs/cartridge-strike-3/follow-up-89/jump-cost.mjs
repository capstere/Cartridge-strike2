// Run from each checkout with its own ./server/register-shared.mjs loader.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const fromCheckout=path=>import(pathToFileURL(resolve(path)));
const {createPhysics}=await fromCheckout('src/fps/physics.mjs');
const {moveActor}=await fromCheckout('src/fps/movement.mjs');
const {CONFIG}=await fromCheckout('src/fps/config.mjs');
const plan=[[-6,-6],[6,-6],[6,6],[-6,6]],roof=[[-1,-1],[1,-1],[1,1],[-1,1]];
const world=createPhysics({boxes:[],surfaces:[{id:'desk',material:'table',y:1.28,polygon:roof}]},
  {floorPolygons:[plan],rooms:[],excludedRooms:[],obstacles:[]});
world.materialAt=()=>'concrete';
const actor={x:3,y:0,z:0,yaw:0,vy:0,radius:CONFIG.radius,height:CONFIG.standingHeight,alive:true,onGround:true,moving:0,distanceWalked:0};
const game={config:CONFIG,state:{time:1,zombies:[]},world,actors:[actor],hostages:[]};
function sample(run){
  let verdict;
  const repetitions=10000,samples=[];
  for(let batch=0;batch<8;batch++){
    const start=performance.now();
    for(let i=0;i<repetitions;i++)verdict=run();
    if(batch>0)samples.push((performance.now()-start)*1000/repetitions);
  }
  samples.sort((a,b)=>a-b);
  return {medianMicroseconds:+samples[3].toFixed(3),verdict};
}
const standingMovement=sample(()=>{game.state.time+=CONFIG.fixedStep;moveActor(game,actor,{},CONFIG.fixedStep,false);});
actor.height=CONFIG.crouchingHeight;
const openStand=sample(()=>world.canStand(actor,CONFIG.standingHeight));
actor.x=0;const coveredStand=sample(()=>world.canStand(actor,CONFIG.standingHeight));
console.log(JSON.stringify({node:process.version,standingMovement,openStand,coveredStand}));
