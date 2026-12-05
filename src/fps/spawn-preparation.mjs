import * as T from '../../vendor/three/three.module.js';
import {preparationFrame} from './match-readiness.mjs';

function withDrawState(gpu,submit){
  const target=gpu.getRenderTarget(),face=gpu.getActiveCubeFace(),mip=gpu.getActiveMipmapLevel();
  const viewport=gpu.getViewport(new T.Vector4()),scissor=gpu.getScissor(new T.Vector4());
  const enabled=gpu.getScissorTest(),autoClear=gpu.autoClear,tone=gpu.toneMapping;
  try{return submit();}
  finally{
    gpu.setRenderTarget(target,face,mip);gpu.setViewport(viewport);gpu.setScissor(scissor);
    gpu.setScissorTest(enabled);gpu.autoClear=autoClear;gpu.toneMapping=tone;
  }
}

// A TDM safe spawn can move while this client prepares. Submit each distinct
// world material and geometry variant once even outside the proposed frustum.
function drawRepresentatives(owner,nodes,lights){
  if(!nodes.length)return;
  const {scene,camera,renderer:gpu}=owner,stage=new T.Scene();
  stage.matrixWorldAutoUpdate=false;stage.fog=scene.fog;
  stage.environment=scene.environment;stage.environmentIntensity=scene.environmentIntensity;
  stage.environmentRotation.copy(scene.environmentRotation);
  const sources=[...lights,...nodes],saved=[],shadow=gpu.shadowMap;
  const autoShadow=shadow?.autoUpdate,pendingShadow=shadow?.needsUpdate;
  try{
    if(shadow){shadow.autoUpdate=false;shadow.needsUpdate=false;}
    // Borrow live buffers, skeletons and instance attributes synchronously.
    // No original parent or ownership changes. Each representative draws once.
    for(const node of sources){
      saved.push([node,node.children,node.visible,node.frustumCulled,node.layers.mask]);
      node.children=[];node.visible=true;node.frustumCulled=false;node.layers.mask=camera.layers.mask;
    }
    stage.children=sources;
    withDrawState(gpu,()=>{
      gpu.setViewport(0,0,8,8);gpu.setScissor(0,0,8,8);gpu.setScissorTest(true);
      owner.nativeRender(stage,camera);
    });
  }finally{
    for(const [node,children,visible,culled,mask] of saved){
      node.children=children;node.visible=visible;node.frustumCulled=culled;node.layers.mask=mask;
    }
    if(shadow){shadow.autoUpdate=autoShadow;shadow.needsUpdate=pendingShadow;}
  }
}

function drawSpawnGlass(owner,panes){
  const {scene,camera,renderer:gpu}=owner;
  const source=panes[0],pane=new T.Mesh(source.geometry,source.material);
  pane.frustumCulled=false;pane.scale.setScalar(.03);
  pane.position.copy(camera.position).addScaledVector(camera.getWorldDirection(new T.Vector3()),.3);
  const sides=new Map(),cameraViewport=camera.viewport;
  for(const node of panes)for(const m of [].concat(node.material))sides.set(m,m.side);
  scene.add(pane);
  try{withDrawState(gpu,()=>owner.nativeRender(scene,camera));}
  finally{
    pane.removeFromParent();camera.viewport=cameraViewport;
    for(const [material,side] of sides)if(material.side!==side){material.side=side;material.needsUpdate=true;}
  }
}

const softwareContexts=new WeakMap();
function softwareGraphics(gl){
  if(!softwareContexts.has(gl)){
    const info=gl.getExtension?.('WEBGL_debug_renderer_info');
    const renderer=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'';
    softwareContexts.set(gl,/swiftshader|llvmpipe|softpipe|(?:^|\W)warp(?:$|\W)|microsoft basic render driver/i.test(renderer));
  }
  return softwareContexts.get(gl);
}

// The map loader already compiles the scene and prepares network operators.
// A CPU rasterizer must draw the real foreground, shared glass background and
// issued skinned kit before admission. Submitting every unseen object to both
// framebuffer formats exhausts the room's reservation on these drivers.
async function prepareSoftwareWorld(owner,check,yieldWork){
  const {scene,camera,renderer:gpu}=owner,panes=[],lights=[],maps=new Set(),variants=new Map();
  scene.traverseVisible(node=>{if(node.isLight&&node.layers.test(camera.layers))lights.push(node);});
  function addTexture(value){if(value?.isTexture&&!value.isRenderTargetTexture)maps.add(value);}
  scene.traverse(node=>{
    const materials=[].concat(node.material||[]);
    if(materials.some(material=>material.transmission>0))panes.push(node);
    for(const material of materials){
      for(const value of Object.values(material))addTexture(value);
      for(const uniform of Object.values(material.uniforms||{})){
        if(Array.isArray(uniform.value))uniform.value.forEach(addTexture);else addTexture(uniform.value);
      }
      if(!node.isSkinnedMesh)continue;
      const program=gpu.properties.get(material).currentProgram;
      const key=[program?.id??material.uuid,material.side,material.transparent,material.vertexColors,
        Object.keys(node.geometry.attributes).sort().join(','),node.skeleton?.uuid].join('/');
      if(!variants.has(key))variants.set(key,node);
    }
  });
  let count=0;
  for(const map of maps){
    check();gpu.initTexture(map);
    if(++count%32===0)await yieldWork();
  }
  const models=[...new Set(variants.values())];
  for(let i=0;i<models.length;i+=16){
    check();drawRepresentatives(owner,models.slice(i,i+16),lights);await yieldWork();
  }
  if(panes.length){check();drawSpawnGlass(owner,panes);}
  return {glass:!!panes.length,stagedMaterials:models.length,textures:maps.size};
}

// Three r180 draws opaque and skinned geometry again into a linear, multisample
// target when a pane first enters the frustum. Thick panes also have a back pass.
async function prepareWorldMaterials(owner,check,yieldBatch){
  const {scene,camera,renderer:gpu}=owner;
  const nodes=[],panes=[],lights=[],seen=new Set();
  scene.traverseVisible(node=>{if(node.isLight&&node.layers.test(camera.layers))lights.push(node);});
  function visit(node){
    if(node===owner.worldWeaponWarmup)return;
    const mats=[].concat(node.material||[]);
    if(mats.length){
      const shape=[node.type,!!node.isSkinnedMesh,!!node.isInstancedMesh,!!node.instanceColor,
        Object.keys(node.geometry?.attributes||{}).join(','),...mats.map(m=>m.id)].join('/');
      if(!seen.has(shape)){seen.add(shape);nodes.push(node);if(mats.some(m=>m.transmission>0))panes.push(node);}
    }
    for(const child of node.children)visit(child);
  }
  visit(scene);
  const target=panes.length?new T.WebGLRenderTarget(1,1,{colorSpace:T.LinearSRGBColorSpace}):null;
  const group=new T.Group();
  function compile(batch,linear,side){
    const materials=new Map();
    group.traverse=visitor=>batch.forEach(visitor);
    withDrawState(gpu,()=>{
      if(linear){gpu.setRenderTarget(target);gpu.toneMapping=T.NoToneMapping;}
      try{
        if(side!==undefined)for(const mesh of batch)for(const material of [].concat(mesh.material)){
          if(material.transmission>0 && material.side===T.DoubleSide){materials.set(material,material.side);material.side=side;}
        }
        gpu.compile(group,camera,scene);
      }finally{for(const [material,original] of materials)material.side=original;}
    });
  }
  try{
    for(let i=0;i<nodes.length;i+=48){
      check();const batch=nodes.slice(i,i+48);
      compile(batch,false);if(target)compile(batch,true);
      if(i+48<nodes.length)await yieldBatch();
    }
    if(target)for(const side of [T.BackSide,T.FrontSide]){compile(panes,true,side);compile(panes,false,side);}
    let count=0;
    for(const program of gpu.info.programs){
      check();while(!program.isReady()){await yieldBatch();check();}
      program.getUniforms();
      if(++count%12===0)await yieldBatch();
    }
    const opaque=nodes.filter(node=>!panes.includes(node));
    // Include all actual material textures; a shader link alone skips uploads.
    for(let i=0;i<opaque.length;i+=48){
      check();drawRepresentatives(owner,opaque.slice(i,i+48),lights);await yieldBatch();
    }
    if(panes.length)drawSpawnGlass(owner,panes);
    return {glass:!!target,stagedMaterials:nodes.length};
  }finally{target?.dispose();}
}

function equipmentKey(actor){
  return [actor.weapon,actor.inventory?.primary,actor.inventory?.pistol].map(item=>
    typeof item==='object'&&item?[item.id,item.camo,...(item.attachments||[])]:item);
}

function materialProfile(owner,game){
  const player=game.player;
  return JSON.stringify([owner.contextRevision,game.worldRevision,owner.settings.graphics,owner.settings.mobile,
    owner.settings.ambientOcclusion,owner.viewport?.buffer,player.team,game.state.mode,equipmentKey(player),
    game.actors.map(actor=>[actor.id,actor.outfitId]),owner.privateAppearanceKey]);
}

function spawnProfile(owner,game){
  const {x,y,z,yaw}=game.player;
  return JSON.stringify([materialProfile(owner,game),x,y,z,yaw]);
}

export function matchesPreparedSpawn(owner,game){
  return !!game.player && !owner.presentationDisposed && !owner.renderer.getContext().isContextLost() &&
    owner.spawnFramePrepared && owner.preparedSpawnKey===spawnProfile(owner,game);
}

export async function prepareMatchFrames(owner,game,signal,onStage=()=>{}){
  const {renderer:gpu}=owner,gl=gpu.getContext(),player=game.player;
  if(!player)throw Error('The deployment seat is unavailable.');
  const context=owner.contextRevision,deadline=performance.now()+115000;
  function check(){
    signal?.throwIfAborted();
    if(owner.presentationDisposed || owner.contextRevision!==context || gl.isContextLost())throw Error('The graphics context changed. Return to the game and retry.');
    if(performance.now()>deadline)throw Error('Preparing visuals took too long. Return to the game and retry.');
  }
  const yieldBatch=async()=>{await preparationFrame(signal);check();};
  check();const software=softwareGraphics(gl);
  // The named stages still paint. A slow compositor need not repaint twice
  // for every driver poll while the visible stage stays the same.
  const yieldWork=software?async()=>{
    if(!document.hidden)await new Promise(resolve=>setTimeout(resolve,8));
    if(document.hidden)await preparationFrame(signal);
    check();
  }:yieldBatch;
  const key=spawnProfile(owner,game);
  onStage('characters');
  await yieldBatch();
  for(const actor of game.actors)owner.actorModel(actor);
  onStage('weapons');
  await yieldBatch();
  // Pose the selected kit and fittings with the same camera and actor as play.
  const pose=actor=>{
    const draw=owner.nativeRender;
    owner.nativeRender=()=>{};
    try{withDrawState(gpu,()=>owner.render(game,actor,0));}
    finally{owner.nativeRender=draw;}
  };
  pose(player);
  onStage('visuals');
  await yieldBatch();
  if(owner.preparedSpawnKey!==key){
    const started=performance.now();
    const variants=software?key:materialProfile(owner,game);
    const prepare=software?prepareSoftwareWorld:prepareWorldMaterials;
    const materials=variants===owner.preparedMaterialProfile?owner.spawnPreparation:await prepare(owner,check,yieldWork);
    check();
    // Submit the real HE instance buffers, texture and program before play.
    // An empty slot clips in the vertex shader. No blast event is synthesized.
    const he = owner.combatVisuals?.he.mesh;
    if (he) {
      const count = he.geometry.instanceCount;
      try {
        he.geometry.instanceCount = Math.max(1, count);
        withDrawState(gpu, () => {
          for (const target of [null, ...(owner.visualDepth?.target ? [owner.visualDepth.target] : [])]) {
            gpu.setRenderTarget(target);
            drawRepresentatives(owner, [he], []);
          }
        });
      } finally { he.geometry.instanceCount = count; }
    }
    // The view scene, equipped attachments and sidearm use the actual texture
    // upload and draw paths. Keep the flash program ready without firing a shot.
    const muzzle=owner.muzzle;
    for(const weapon of new Set([player.inventory?.pistol?.id,player.inventory?.primary?.id,player.inventory?.knife?.id,player.weapon].filter(Boolean))){
      pose({...player,weapon});
      const old=muzzle.visible, restoreCulling=[];
      try{
        // Equip starts below the screen. Submit the real handle and grip rings
        // now so raising the knife cannot introduce buffers or a polymer shader.
        if(weapon==='knife')owner.weaponModel.userData.weapon.traverseVisible(node=>{
          if(node.isMesh&&node.frustumCulled){restoreCulling.push(node);node.frustumCulled=false;}
        });
        muzzle.visible=true;
        withDrawState(gpu,()=>owner.nativeRender(owner.viewScene,owner.viewCamera));
      }finally{
        for(const node of restoreCulling)node.frustumCulled=true;
        muzzle.visible=old;
      }
      await yieldWork();
    }
    if(owner.replayHitMarker)withDrawState(gpu,()=>owner.nativeRender(owner.replayHitMarker.scene,owner.replayHitMarker.camera));
    let drawnProfile;
    do{
      owner.surface?.measure('deployment');
      drawnProfile=spawnProfile(owner,game);
      withDrawState(gpu,()=>{
        owner.render(game,player,0);
        owner.injuryComposite?.prepare();
      });
      // Complete actual uploads/targets before the readiness acknowledgement.
      let fence;
      try{fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);}catch{check();}
      if(fence){
        try{
          gl.flush();
          let state;
          do{await yieldWork();state=gl.clientWaitSync(fence,0,0);}while(state===gl.TIMEOUT_EXPIRED);
          if(state===gl.WAIT_FAILED){check();gl.finish();}
        }finally{gl.deleteSync(fence);}
      }else{check();gl.finish();}
      check();
    }while(drawnProfile!==spawnProfile(owner,game));
    owner.preparedSpawnKey=drawnProfile;
    owner.preparedMaterialProfile=variants;
    owner.spawnPreparation={...(software?{software:true,textures:materials.textures}:{}),milliseconds:performance.now()-started,glass:materials.glass,stagedMaterials:materials.stagedMaterials,
      programs:gpu.info.programs.length,spawn:{x:player.x,y:player.y,z:player.z,yaw:player.yaw}};
  }
  check();owner.spawnFramePrepared=true;
}
