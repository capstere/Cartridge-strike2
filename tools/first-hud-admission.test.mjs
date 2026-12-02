import test from 'node:test';
import assert from 'node:assert/strict';
import {Renderer} from '../src/fps/render.mjs';
import {createReplayHitMarker,replayLighting} from '../src/fps/replay-render.mjs';
import {Group, PointLight, SpotLight, HemisphereLight, DirectionalLight, Scene, PerspectiveCamera, Mesh, SkinnedMesh, BoxGeometry, MeshBasicMaterial, MeshPhysicalMaterial, DoubleSide, Texture, Vector4} from '../vendor/three/three.module.js';

function fixture(t,{fail=false}={}){
  const events=new EventTarget();
  const oldRaf=globalThis.requestAnimationFrame,oldCancel=globalThis.cancelAnimationFrame,oldDocument=globalThis.document;
  globalThis.requestAnimationFrame=callback=>setTimeout(callback,1);
  globalThis.cancelAnimationFrame=clearTimeout;globalThis.document=events;
  t.after(()=>{globalThis.requestAnimationFrame=oldRaf;globalThis.cancelAnimationFrame=oldCancel;globalThis.document=oldDocument;});
  let target=null,enabled=false,deleted=0,probes=0;
  const vp=new Vector4(0,0,800,400),scope=new Vector4(4,8,620,310),visible=[],actors=[];
  const gl={isContextLost:()=>false,fenceSync:()=>({}),flush(){},clientWaitSync:()=>++probes<2?3:1,
    WAIT_FAILED:2,TIMEOUT_EXPIRED:3,deleteSync(){deleted++;}};
  const gpu={getContext:()=>gl,info:{programs:[]},getRenderTarget:()=>target,
    getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,setRenderTarget:value=>target=value,
    getViewport:out=>out.copy(vp),setViewport:value=>vp.copy(value),
    getScissor:out=>out.copy(scope),setScissor:value=>scope.copy(value),
    getScissorTest:()=>enabled,setScissorTest:value=>enabled=value};
  const owner={renderer:gpu,settings:{graphics:'low',mobile:true},scene:new Scene(),viewScene:new Scene(),camera:new PerspectiveCamera(),
    viewCamera:new PerspectiveCamera(),muzzle:{visible:false},contextRevision:0,actorModel:actor=>actors.push(actor.id),
    nativeRender(scene){visible.push(scene===this.scene?'world':scene.name||'weapons');gpu.setRenderTarget('during-draw');if(fail)throw Error('GPU error');},
    render(game){this.nativeRender(this.scene,this.camera);this.nativeRender(this.viewScene,this.viewCamera);}};
  const player={id:'analysts-0',team:'analysts',weapon:'smg',inventory:{pistol:{id:'p9'},primary:{id:'smg'}}};
  const game={state:{mode:'endless'},player,actors:[player]};
  return {owner,visible,actors,scope,prepare:(signal,stage)=>Renderer.prototype.prepareSpawnFrame.call(owner,game,signal,stage),
    get target(){return target;},get deleted(){return deleted;}};
}

test('selected kit, sidearm and world are drawn before readiness, then the matching generation is reusable',async t=>{
  const f=fixture(t),stages=[];
  await f.prepare(undefined,stage=>stages.push(stage));
  assert.deepEqual(stages,['characters','weapons','visuals']);
  assert.deepEqual(f.visible,['weapons','weapons','world','weapons']);
  assert.deepEqual(f.actors,['analysts-0']);assert.equal(f.target,null);assert.equal(f.deleted,1);
  assert(f.owner.spawnFramePrepared);await f.prepare();assert.equal(f.visible.length,4);
  f.owner.contextRevision++;await f.prepare();assert.equal(f.visible.length,8);
});

test('a material outside the proposed spawn frustum is submitted and restored on a map without glass',async t=>{
  const f=fixture(t),scene=f.owner.scene;
  const mesh=new Mesh(new BoxGeometry(),new MeshBasicMaterial());
  mesh.visible=false;mesh.position.set(200,2,200);mesh.layers.set(4);scene.add(mesh);
  const children=mesh.children,mask=mesh.layers.mask;let staged=0;
  f.owner.renderer.compile=()=>{};
  const draw=f.owner.nativeRender;
  f.owner.nativeRender=function(view,camera){
    if(view!==this.scene&&view.children.includes(mesh)){
      assert(mesh.visible&&!mesh.frustumCulled&&mesh.layers.test(camera.layers));staged++;
    }
    return draw.call(this,view,camera);
  };
  await f.prepare();
  assert.equal(staged,1);assert.equal(mesh.visible,false);assert.equal(mesh.frustumCulled,true);
  assert.equal(mesh.parent,scene);assert.equal(mesh.layers.mask,mask);assert.equal(mesh.children,children);
  assert.equal(f.owner.spawnPreparation.stagedMaterials,1);assert.equal(f.owner.spawnPreparation.glass,false);
  mesh.geometry.dispose();mesh.material.dispose();
});

test('a software driver draws the real spawn transmission, issued skin, firearm and sidearm ahead of control',async t=>{
  const f=fixture(t),world=f.owner.scene,gpu=f.owner.renderer,gl=gpu.getContext();
  gl.getExtension=()=>({UNMASKED_RENDERER_WEBGL:1});gl.getParameter=()=>'ANGLE (Google, Vulkan SwiftShader Device)';
  const texture=new Texture(),geometry=new BoxGeometry(),solid=new MeshBasicMaterial({map:texture});
  const glass=new MeshPhysicalMaterial({transmission:.9,side:DoubleSide});
  const operator=new SkinnedMesh(geometry,solid),sourcePane=new Mesh(geometry,glass);
  operator.visible=false;world.add(operator,sourcePane);
  const uploaded=[];gpu.initTexture=map=>uploaded.push(map);gpu.properties={get:()=>({currentProgram:{id:4}})};
  gpu.compile=()=>assert.fail('precompiling unrelated world combinations exhausts software room reservations');
  const draw=f.owner.nativeRender;let preparedSkin=0,transmission=0;
  f.owner.nativeRender=function(view,camera){
    if(view!==world&&view.children.includes(operator))preparedSkin++;
    if(view===world&&view.children.length===3){
      const forced=view.children.at(-1);
      assert.equal(forced.geometry,geometry);assert.equal(forced.material,glass);assert.equal(camera,this.camera);
      assert.equal(forced.frustumCulled,false);transmission++;
    }
    return draw.call(this,view,camera);
  };
  await f.prepare();
  assert.equal(preparedSkin,1);assert.equal(transmission,1);assert.deepEqual(uploaded,[texture]);
  assert.deepEqual(world.children,[operator,sourcePane]);assert.equal(operator.visible,false);
  assert.deepEqual(f.visible,['weapons','world','weapons','weapons','world','weapons']);
  assert.equal(f.deleted,1);assert(f.owner.spawnFramePrepared);
  await f.prepare();assert.equal(transmission,1);
  texture.dispose();geometry.dispose();solid.dispose();glass.dispose();
});

test('finishing an aborted lobby preparation reports its own loading generation and suppresses Ready',async()=>{
  const {NetworkSession}=await import('../src/fps/network/session.mjs');
  const sent=[],completed=[];
  const owner={world:{},room:{send:(...m)=>sent.push(m)},onPrepared:signal=>completed.push(signal),
    prepareConfirmedKit:async(world,signal)=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason)))};
  const pending=NetworkSession.prototype.prepareLobbyCommand.call(owner,'ready',{ready:true});
  const old=owner.lobbyPreparation;old.abort();const next=new AbortController();owner.lobbyPreparation=next;
  await pending;assert.deepEqual(sent,[]);assert.deepEqual(completed,[old.signal]);assert.equal(owner.lobbyPreparation,next);
});

test('abort during a yielded stage leaves no published readiness or late draw',async t=>{
  const f=fixture(t),abort=new AbortController();
  await assert.rejects(f.prepare(abort.signal,stage=>{if(stage==='weapons')abort.abort();}),{name:'AbortError'});
  assert.equal(f.owner.spawnFramePrepared,false);assert.equal(f.visible.length,0);
});

test('a graphics failure restores the draw target and flash state and leaves a retryable generation',async t=>{
  const f=fixture(t,{fail:true});
  await assert.rejects(f.prepare(),/GPU error/);
  assert.equal(f.target,null);assert.equal(f.owner.muzzle.visible,false);assert.equal(f.owner.spawnFramePrepared,false);
});

test('a cancelled reservation cannot publish its prepared world or enable admission',async()=>{
  const {NetworkSession}=await import('../src/fps/network/session.mjs');
  const actor={id:'analysts-0',sessionId:'reserved',team:'analysts',ready:false};
  const state={mapId:'compact-arena',worldRevision:1,actors:new Map([[actor.id,actor]]),mode:'tdm',time:4};
  let publish=0,resume,started;
  const rendezvous=new Promise(resolve=>started=resolve);
  const owner={worldRevision:0,room:{state,sessionId:actor.sessionId},view:{config:{}},
    resetWorldBindings(){},onLoading(){},loadWorld:async()=>({anchors:{analysts:[{x:2,y:0,z:1}]}}),
    requestKit:async()=>({serial:1,spawn:{x:2,y:0,z:1,yaw:0},kit:{worldRevision:1,epoch:0,team:'analysts',mode:'tdm',outfitId:'issued',weapon:'smg',primary:{id:'smg',fittings:''},pistol:{id:'p9',fittings:''}}}),
    prepareConfirmedKit:NetworkSession.prototype.prepareConfirmedKit,snapshot(){publish++;},
    async prepareSeat(display,signal){
      assert.equal(display.worldRevision,1);assert.equal(display.player.weapon,'smg');assert.equal(display.player.x,2);
      started();await new Promise(resolve=>resume=resolve);assert(signal.aborted);
    },disconnect(error){assert.fail(error.message);}};
  NetworkSession.prototype.prepareRoomWorld.call(owner,state);
  await rendezvous;assert.equal(owner.worldRevision,0);assert.equal(publish,0);
  owner.mapAbort.abort();state.worldRevision=2;resume();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(publish,0);assert.equal(owner.worldRevision,0);assert.equal(actor.ready,false);
});

test('a reserved seat requests the next map kit again when the private reply is lost on the old connection',async()=>{
  const {NetworkSession}=await import('../src/fps/network/session.mjs');
  const state={mapId:'compact-arena',worldRevision:2,phase:'waiting',mode:'tdm'};
  const requests=[],published=[],world={};
  const session=new NetworkSession(null,{loadWorld:async()=>world,prepareSeat(){}});
  session.room={state,send:(type,message)=>requests.push([type,message.serial])};session.worldRevision=1;
  session.resetWorldBindings=()=>{};session.snapshot=()=>published.push(session.worldRevision);
  session.prepareConfirmedKit=async(world,signal)=>session.requestKit(signal);
  session.prepareRoomWorld(state);await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(requests,[['prepare-seat',1]]);const stale=session.pendingKit;
  session.beginReconnect();clearTimeout(session.reconnectTimer);
  stale.resolve({serial:1,kit:{}});await new Promise(resolve=>setImmediate(resolve));
  session.prepareRoomWorld(state);assert.equal(session.worldRevision,1);assert.deepEqual(published,[]);
  assert.equal(requests.length,1);
  session.awaitingSnapshot=true;
  session.prepareRoomWorld(state);await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(requests,[['prepare-seat',1],['prepare-seat',2]]);
  session.pendingKit.resolve({serial:2,kit:{}});await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(published,[2]);assert.equal(session.admissionKit.serial,2);
});

test('a replacement room world waits for the matching local camera actor or a closed seat',async()=>{
  const {NetworkSession}=await import('../src/fps/network/session.mjs');
  const actor={id:'analysts-0',ready:true};
  const session={worldRevision:1,room:{state:{worldRevision:2,actors:new Map([[actor.id,actor]])}},localPlayerId:actor.id,view:{player:null}};
  let completed=false;
  const ready=NetworkSession.prototype.waitForSpawn.call(session).then(()=>{completed=true;});
  session.worldRevision=2;
  await new Promise(resolve=>setTimeout(resolve,25));
  assert.equal(completed,false);
  session.view.player=actor;await ready;
  session.room.state.worldRevision=3;session.closed=true;
  await assert.rejects(NetworkSession.prototype.waitForSpawn.call(session),/closed before spawn/i);
});


test('historical light variants match authored daylight and omit live occupants, flashes and moving fixture lights',()=>{
  const source=new Scene(),occupant=new Group(),flash=new PointLight(0xff0000,5);
  flash.position.set(140,12,38);occupant.add(flash);source.add(occupant,new SpotLight());
  const sky=new HemisphereLight(),sun=new DirectionalLight();sun.position.set(2,4,8);
  sun.add(new Mesh());source.add(sky,sun);source.environmentIntensity=.72;
  const scene=replayLighting(source,{effectPoint:true});
  assert.deepEqual(scene.children.filter(n=>n.isLight).map(n=>n.type).sort(),['DirectionalLight','HemisphereLight','PointLight']);
  assert.equal(scene.environmentIntensity,.72);
  const copy=scene.children.find(n=>n.isDirectionalLight),muted=scene.children.find(n=>n.isPointLight);
  assert.notEqual(copy,sun);assert.deepEqual(copy.position.toArray(),[2,4,8]);assert.equal(copy.children.length,0);
  assert.equal(muted.intensity,0);assert.deepEqual(muted.position.toArray(),[0,0,0]);
  assert.equal(scene.getObjectById(occupant.id),undefined);
  const view=new Scene();view.add(new HemisphereLight(),new DirectionalLight(),new DirectionalLight());
  assert.deepEqual(replayLighting(view).children.filter(n=>n.isLight).map(n=>n.type),['HemisphereLight','DirectionalLight','DirectionalLight']);
});

test('the historical screen-space marker shares the bounded admission pass before first use',async t=>{
  const f=fixture(t);f.owner.replayHitMarker=createReplayHitMarker();await f.prepare();
  assert.deepEqual(f.visible,['weapons','weapons','historical-hit','world','weapons']);
  f.owner.replayHitMarker.geometry.dispose();f.owner.replayHitMarker.material.dispose();
});
