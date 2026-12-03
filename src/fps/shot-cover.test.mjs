import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group,Raycaster,Vector3} from '../../vendor/three/three.module.js';
import {buildProjectFurniture} from '../../furniture-editor/build/project-visuals.mjs';
import {createWorld} from './world.mjs';
import {Game,eye} from './game.mjs';

const level=JSON.parse(readFileSync(new URL('../../levels/floor5-prepared.json',import.meta.url)));
const world=createWorld({levelProject:level});
const chair='V1-SEAT-1L1',desk='NY-OBJ-0033';
const models=new Group();
await buildProjectFurniture(world.projectScene.items.filter(o=>o.id===chair||o.id===desk),models);
models.updateMatrixWorld(true);
const cases=[
 ['chair leg opening',chair,[1.66,.25,8.65],[-1,0,0],null],
 ['chair seat',chair,[1.66,.45,8.65],[-1,0,0],.16],
 ['upper back above movement box',chair,[1.66,.82,8.65],[-1,0,0],.5188],
 ['chair leg',chair,[1.66,.22,8.8036],[-1,0,0],.2334],
 ['desk leg opening',desk,[-27.3,.4,-10.15],[0,0,-1],null],
 ['desk leg',desk,[-28.004,.4,-10.15],[0,0,-1],.1075],
 ['desktop',desk,[-27.3,.715,-10.15],[0,0,-1],.05],
];
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-5,`${actual} vs ${expected}`);
for(const [label,id,origin,dir,expected] of cases){
 test('Floor 5 shot against the visible '+label,()=>{
  const from=new Vector3(...origin),direction=new Vector3(...dir),limit=.8;
  const visible=new Raycaster(from,direction,0,limit).intersectObject(models,true)[0];
  const hit=world.raycast(from,direction,limit);
  if(expected===null){assert.equal(visible,undefined);assert.equal(hit,null);return;}
  assert.equal(visible.object.userData.editId,id);assert.equal(hit.id,id);
  close(visible.distance,expected);close(hit.distance,visible.distance);
  close(new Vector3().copy(hit.point).distanceTo(visible.point),0);
 });
}

test('open furniture retains its full movement footprint and real cover behind it',()=>{
 for(const id of [chair,desk]){
  const item=world.projectScene.items.find(o=>o.id===id);
  assert.equal(world.canOccupy(item.x,item.z,.20,1.08),false);
 }
 const hit=world.raycast({x:-27.3,y:.4,z:-10.15},{x:0,y:0,z:-1},1);
 assert.equal(hit.id,'BYGG-V-0073-1');close(hit.distance,.882182);
});

test('a crouched shot under the desktop presents its impact and tracer on the wall behind',()=>{
 const game=new Game(world,{seed:89,config:{mode:'endless',loadout:'smg'}}).start();
 game.state.phase='active';game.warmupRemaining=0;
 const actor=game.player;
 Object.assign(actor,{x:-27.3,y:0,z:-9.0,height:game.config.crouchingHeight,crouching:true,yaw:0,pitch:-.32});
 game.random=()=>0; // zero radial spread for a reproducible actual shot
 game.drainEvents();assert.equal(game.fire(actor),true);
 const events=game.drainEvents(),impact=events.find(e=>e.type==='impact'),tracer=events.find(e=>e.type==='tracer');
 assert.ok(impact&&tracer);assert.equal(impact.surfaceId,'BYGG-V-0073-1');
 assert.deepEqual(tracer.from,eye(actor));
 for(const axis of ['x','y','z'])close(tracer.to[axis],impact[axis]);
 const surface=world.raycast(tracer.from,impact.direction,5);
 close(surface.point.y,impact.y);close(surface.point.z,impact.z);
 const ray=new Raycaster(new Vector3().copy(tracer.from),new Vector3().copy(impact.direction),0,surface.distance);
 assert.equal(ray.intersectObject(models,true).length,0);
});

test('a saved table without a catalog asset keeps its original leg layout and open space',async()=>{
 const saved=JSON.parse(readFileSync(new URL('../../levels/synthetic-demo.json',import.meta.url)));
 const custom=createWorld({levelProject:saved});
 const group=new Group();await buildProjectFurniture(custom.projectScene.items,group);group.updateMatrixWorld(true);
 for(const [x,y,expected] of [[3,.4,null],[3,.72,.08],[3.54,.4,.115]]){
  const from=new Vector3(x,y,.87),dir=new Vector3(0,0,1);
  const visible=new Raycaster(from,dir,0,.8).intersectObject(group,true)[0];
  const hit=custom.raycast(from,dir,.8);
  if(expected===null){assert.equal(visible,undefined);assert.equal(hit,null);}
  else{close(visible.distance,expected);close(hit.distance,visible.distance);}
 }
});
