import {reloadPhase} from './strike-kit-timing.mjs';
import {OUTFITS,readOutfit,saveOutfit,publicOutfitId,outfitDefinition} from './operator-outfits.mjs';
import {createDirectionalPose,restoreDirectionalPose,steerStride} from './operator-locomotion.mjs';
import {addOperatorEquipment,uniformSwatch,disposeUniformSwatches} from './operator-equipment.mjs';
import {cloneSkinned} from './skinned-clone.mjs';
import {skinSampler} from './skin-sampler.mjs';
import {getCharacterOverride,loadCharacterOverrides,clearCharacterOverrides} from './character-overrides.mjs?v=6.1.2';
import {createRuntimeViewAppearance} from './view-character-appearance.mjs?v=6.1.2';
import {fitFootwear,mountFootwear} from './character-footwear.mjs?v=6.1.2';
import {OPERATORS,LEGACY_PRIVATE_CHARACTER,BUSINESS_HOSTAGE,characterAnchors,characterClips} from './character-descriptor.mjs';
/** Authored CC0 skinned actors, loaded locally before the Start button enables.
 * Original models: Quaternius. Uniform geometry and rest-space retargeting are
 * reproducible in tools/characters/build_assets.py. This owns no game state.
 */
import {createPrivateViewAppearance} from './view-character-appearance.mjs?v=6.1.2';
import * as T from '../../vendor/three/three.module.js';
import {RoundedBoxGeometry} from '../../vendor/three/addons/geometries/RoundedBoxGeometry.js';
import {WEAPONS} from './config.mjs';
import {GLTFLoader} from '../../vendor/three/addons/loaders/GLTFLoader.js';
import {prepareBusinessHostage} from './business-hostage.mjs';
let templates=null,pending=null,privateCharacter=null,privateViewAppearance=null;
const knockdowns=new Map(),footwearBySource=new Map(),rolePatchSources=new Map();
let hostageTemplate=null,hostagePending=null,hostageSupport=null;
let privateActorIds=new Set(['analysts-0','analysts-1']);
const originalViewProfiles = new Map();
let equippedOutfit;
let unlockedOutfits=[];
export function applyWardrobeEntitlements(ids=[]) {
 unlockedOutfits=Array.isArray(ids)?ids:[];
 equippedOutfit=undefined;
 currentOutfit();
}
export function currentOutfit(){
 if (!equippedOutfit) { try { equippedOutfit=readOutfit(globalThis.localStorage,unlockedOutfits); } catch { equippedOutfit=OUTFITS[0]; } }
 return equippedOutfit;
}
export function equipOutfit(id){
 const selected=outfitDefinition(id);if(!selected||publicOutfitId(id,unlockedOutfits)!==id)return false;
 equippedOutfit=selected;
 try { saveOutfit(id,globalThis.localStorage,unlockedOutfits);return true; } catch { return false; }
}
const networkOutfits = new Map();
export function setNetworkOutfit(id,outfitId) {
 if (!id) return;
 const outfit=outfitDefinition(outfitId);
 networkOutfits.set(id,outfit || OUTFITS[0]);
}
export function clearNetworkOutfits(){networkOutfits.clear();}
function playerOutfit(id){return networkOutfits.get(id) || (privateActorIds.has(id)?currentOutfit():OUTFITS[0]);}
const live=new Set();
export function charactersReady(){return !!templates;}
export function installCharacterTemplates(male,female,banks={}){
 for(const [gender,asset] of Object.entries({male,female})){
  characterClips(asset.animations,OPERATORS[gender]);
  let skins=0;asset.scene.traverse(o=>{if(o.isSkinnedMesh){skins++;o.frustumCulled=false;}});if(skins<5)throw Error('Incomplete dressed skinned character');
 }
 templates={male,female};
 knockdowns.clear();
 for(const gender of ['male','female']){
  const {clip:name,pelvisTrack}=OPERATORS[gender].headshot;
  const clip=banks[gender]?.animations.find(c=>c.name===name);
  if(clip?.duration>0&&clip.tracks.some(t=>t.name===pelvisTrack))knockdowns.set(gender,clip);
 }
}
export async function loadCharacterLibrary(){
 if(pending)return pending;if(templates)return;
 const loader=new GLTFLoader();
 pending=Promise.all(Object.values(OPERATORS).map(async descriptor=>{
  const [model,bank]=await Promise.all([
   loader.loadAsync(descriptor.source),
   loader.loadAsync(descriptor.headshot.source)
    .catch(()=>null) // Optional bank. Death01 is supplied by every compatible model.
  ]);
  return {model,bank};
 })).then(async([male,female])=>{
  installCharacterTemplates(male.model,female.model,{male:male.bank,female:female.bank});
  await loadCharacterOverrides(templates);
 }).catch(e=>{pending=null;templates=null;throw new Error('Character models could not be loaded. '+e.message);});
 return pending;
}
/** Separate from the studio's operator reference rig; fetched once for FPS use. */
export function installDefaultHostageTemplate(asset){
 const support=prepareBusinessHostage(asset);hostageTemplate=asset;hostageSupport=support;
}
export async function loadDefaultHostages(){
 if(hostagePending)return hostagePending;if(hostageTemplate)return;
 hostagePending=new GLTFLoader().loadAsync(BUSINESS_HOSTAGE.source)
  .then(installDefaultHostageTemplate).catch(e=>{hostagePending=null;throw new Error('The hostage model could not be loaded. '+e.message);});
 return hostagePending;
}
const hash=id=>[...String(id)].reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,7);
function fabricTexture(){
 if(typeof document==='undefined')return null;
 const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.fillStyle='#8a8a8a';g.fillRect(0,0,64,64);
 for(let y=0;y<64;y+=2)for(let x=0;x<64;x+=2){g.fillStyle=(x+y)%4?'#858585':'#929292';g.fillRect(x,y,1,2);}
 const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(60,60);t.anisotropy=2;return t;
}
let fabric=null;
// Clips/tracks are immutable templates; mixers own all playback state.
const splitClips=new WeakMap();
function splitClip(clip,upper,upperTracks){
 let splits=splitClips.get(clip);
 if(!splits){splits=new WeakMap();splitClips.set(clip,splits);}
 let pair=splits.get(upperTracks);
 if(!pair){
  pair=[false,true].map(isUpper=>new T.AnimationClip((isUpper?'upper-':'lower-')+clip.name,clip.duration,
   clip.tracks.filter(t=>upperTracks.test(t.name.split('.')[0])===isUpper)));
  splits.set(upperTracks,pair);
 }
 return pair[upper?1:0];
}
function rolePatchTexture(role){
 let texture=rolePatchSources.get(role);
 if(!texture){
  const c=document.createElement('canvas');c.width=512;c.height=256;
  const g=c.getContext('2d');g.fillStyle='#172a37';g.fillRect(0,0,512,256);
  const [accent,label,unit]={
   hostage:['#dbeae5','VISITOR','05 / LAB'],analysts:['#b3d8ec','ANALYSTS','UNIT 05'],
   counters:['#eddfb9','COUNTER','ANALYSTS']
  }[role];
  g.fillStyle=accent;g.fillRect(18,18,8,220);
  g.textAlign='center';g.font='bold 56px Arial';g.fillText(label,272,105);
  g.font='bold 43px Arial';g.fillText(unit,272,174);
  texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
  rolePatchSources.set(role,texture);
 }
 // A duplicate handle shares the pixels and GPU allocation but has its own disposal.
 return texture.clone();
}
export function createAuthoredAvatar(team,id,isHostage=false,options={}){
 if(!options.ignoreOverrides&&privateCharacterApplies(id)&&!isHostage)return createPrivateAvatar(id);
 const entry=!options.ignoreOverrides&&getCharacterOverride(isHostage?'hostage':'player',id);
 if(entry)return createRoleAvatar(entry,id,isHostage);
 if(isHostage&&!options.ignoreOverrides&&hostageTemplate)return createBusinessHostage(id);
 if(!templates)throw Error('Character library must be loaded before actor creation');
 const seed=hash(id),gender=options.gender||(seed%3===0?'female':'male'),asset=templates[gender],root=cloneSkinned(asset.scene),materials=new Map(),ownedGeometry=[],bones=new Map(),meshes=[],shoes=[];
 const descriptor=OPERATORS[gender],role=isHostage?'hostage':team==='analysts'?'analysts':'counters';
 const outfit = !isHostage && (options.previewOutfit || (!options.ignoreOverrides && playerOutfit(id)));
 const palette=descriptor.palettes[role];
 // Share the immutable tile pixels, while each avatar owns its renderer bindings.
 const camo=uniformSwatch(outfit)?.clone();
 fabric??=fabricTexture();
 root.traverse(o=>{
  if(o.isBone)bones.set(o.name,o);
  if(!o.isMesh)return;meshes.push(o);o.castShadow=false;o.receiveShadow=true;o.frustumCulled=false;
  if(!materials.has(o.material)){
   const m=o.material.clone();m.userData.characterOwned=true;
   if(m.name==='jacket-fabric')m.color.setHex(outfit?.shirt ?? palette.shirt);
   // One continuous suit hue avoids jagged triangle-colour borders at hips.
   if(m.name==='trousers-fabric')m.color.setHex(outfit?.shirt ?? palette.shirt);
   if(camo && (m.name==='jacket-fabric' || m.name==='trousers-fabric')) {
    m.map=camo;m.color.setHex(0xffffff);
   }
   if(m.name==='vest-shell')m.color.setHex(outfit?.vest ?? palette.shirt);
   if(m.name==='gloves-leather' && outfit?.glove!=null)m.color.setHex(outfit.glove);
   if(m.name==='hair')m.color.setHex([0x261e19,0x49372a,0x796249,0x151b1c][seed%4]);
   if(m.name==='face-skin')m.color.setHex([0xffffff,0xe8d1b9,0xb18b71,0xc6a486][(seed>>>3)%4]);
   if(/fabric|vest/.test(m.name)&&fabric){m.bumpMap=fabric;m.bumpScale=.0008;}
   materials.set(o.material,m);
  }
  o.material=materials.get(o.material);
  if(o.material.name==='boots-leather'){o.visible=false;o.userData.legacyFootwear=true;}
 });
 characterAnchors(bones,descriptor);
 const standard=(color,roughness=.83,metalness=0)=>{const m=new T.MeshStandardMaterial({color,roughness,metalness});materials.set(m,m);return m;};
 const rubber=standard(0x161e24,.93),leather=standard(0x243039,.72),webbing=standard(outfit?.vest ?? palette.vest,.94),trim=standard(palette.trim);
 // GLB node transforms may store an animation pose; attachments use inverse-bind rest.
 root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.pose();});
 root.updateMatrixWorld(true);
 const restPosition=bone=>bone.getWorldPosition(new T.Vector3());
 function attached(geometry,material,pos,bone,name){
  const mesh=new T.Mesh(geometry,material);ownedGeometry.push(geometry);mesh.name=name;mesh.position.copy(pos);root.add(mesh);root.updateMatrixWorld(true);bone.attach(mesh);mesh.castShadow=false;mesh.receiveShadow=true;meshes.push(mesh);return mesh;
 }
 const box=(size,mat,pos,bone,name)=>attached(new T.BoxGeometry(...size),mat,new T.Vector3(...pos),bone,name);
 const trousers=meshes.find(mesh=>mesh.isSkinnedMesh&&mesh.material?.name==='trousers-fabric');
 let fits=footwearBySource.get(asset);
 if(!fits){
  const left=fitFootwear({root,bones,meshes,side:'l'});
  try {
   fits={l:left,r:fitFootwear({root,bones,meshes,side:'r'})};
   footwearBySource.set(asset,fits);
  } catch(error) {
   left.sole.dispose();left.upper.dispose();throw error;
  }
 }
 for(const side of ['l','r']){
  const {sole,upper}=mountFootwear({root,bones,skin:trousers.skeleton,fit:fits[side],side,
   soleMaterial:rubber,upperMaterial:leather});
  meshes.push(sole,upper);shoes.push(sole);
 }
 const chest=bones.get('spine_03'),head=bones.get('Head');
 if(!isHostage){
  attached(new RoundedBoxGeometry(.255,.285,.045,3,.028),webbing,new T.Vector3(0,1.29,.145),chest,'continuous-chest-rig');
  attached(new RoundedBoxGeometry(.24,.26,.035,3,.023),webbing,new T.Vector3(0,1.285,-.114),chest,'continuous-back-rig');
 }
 for(const side of [-1,1]){
  box([.088,.115,.035],webbing,[side*.073,1.175,.162],chest,'vest-pocket');
  box([.095,.018,.041],trim,[side*.073,1.23,.168],chest,'pocket-flap');
  box([.026,.19,.018],webbing,[side*.135,1.355,.11],chest,'shoulder-webbing');
 }
 if(!isHostage){
  box([.047,.076,.033],rubber,[-.122,1.345,.153],chest,'radio');
  attached(new T.CylinderGeometry(.003,.003,.09,6),rubber,new T.Vector3(-.131,1.423,.153),chest,'radio-aerial');
  const hp=restPosition(head);
  for(const sign of [-1,1]){
   const ear=attached(new T.CylinderGeometry(.028,.028,.018,12),rubber,new T.Vector3(sign*.103,hp.y+.065,.0),head,'headset');
   const desired=new T.Quaternion().setFromEuler(new T.Euler(0,0,Math.PI/2));ear.quaternion.copy(head.getWorldQuaternion(new T.Quaternion()).invert().multiply(desired));
  }
 }
 if(typeof document!=='undefined'){
  const tex=rolePatchTexture(role),m=standard(0xffffff);m.map=tex;m.userData.ownedTexture=tex;
  attached(new T.PlaneGeometry(.205,.103),m,new T.Vector3(0,1.36,.177),chest,'chest-role-patch');
  const back=attached(new T.PlaneGeometry(.22,.11),m,new T.Vector3(0,1.37,-.145),chest,'back-role-patch');back.quaternion.copy(chest.getWorldQuaternion(new T.Quaternion()).invert().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI)));
 }
 const state=finishAvatar({asset,descriptor,root,bones,materials,meshes,shoes,seed,gender,ownedGeometry,isHostage});
 // The kit must not rescale the actor or change existing hand and foot anchors.
 addOperatorEquipment(root,outfit,palette.trim,materials,ownedGeometry);
 state.uniformTexture=camo;state.outfitId=outfit?.id;
 state.visualSignature=outfit?.id && outfit.id!=='issued'?'outfit-'+outfit.id:'original';
 return state;
}
function finishAvatar({asset,descriptor,root,bones,materials,meshes,shoes,footSamples=[],seed,gender,ownedGeometry,isHostage}){
 const mixer=new T.AnimationMixer(root),clips=characterClips(asset.animations,descriptor);
 const base=new Map(),upper=new Map();for(const [name,clip]of clips){base.set(name,mixer.clipAction(isHostage?clip:splitClip(clip,false,descriptor.upperTracks)));if(!isHostage)upper.set(name,mixer.clipAction(splitClip(clip,true,descriptor.upperTracks)));}
 const idle=base.get('Idle_Loop');idle.play();if(!isHostage)upper.get('Pistol_Idle_Loop').play();mixer.update(0);root.updateMatrixWorld(true);root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update();});
 const holder=new T.Group();holder.name='authored-humanoid-'+gender;holder.rotation.y=descriptor.axes.presentationYaw;holder.add(root);
 const bounds=posedBounds(root),scale=descriptor.visualHeight?descriptor.visualHeight/(bounds.max.y-bounds.min.y):1;holder.scale.setScalar(scale);holder.position.y=-bounds.min.y*scale+.004;
 const state={holder,descriptor,root,bones,mixer,base,upper,clips,materials,meshes,shoes,footSamples,scale,seed,gender,ownedGeometry,activeBase:'Idle_Loop',activeUpper:isHostage?null:'Pistol_Idle_Loop',time:null,x:null,z:null,motionSpeed:0,groundOffset:holder.position.y,isHostage,disposed:false,groundInverse:new T.Matrix4(),groundMatrix:new T.Matrix4(),hitBase:new T.Quaternion(),hitRotation:new T.Quaternion(),hitEuler:new T.Euler(),hitApplied:false};
 // The bank is a separate mixer action. Exporters and saved designs retain the original 13 clips.
 const clip=!isHostage&&knockdowns.get(gender),armature=bones.get('root')?.parent;
 if(descriptor.headshot&&clip&&armature&&clip.tracks.every(t=>bones.has(t.name.split('.')[0]))){
  holder.updateMatrixWorld(true);
  const basis=new T.Matrix4().copy(holder.matrixWorld).invert().multiply(armature.matrixWorld).elements;
  state.knockdown={action:mixer.clipAction(clip),yaw:Math.atan2(basis[8],basis[10]),
   size:scale*Math.hypot(basis[8],basis[9],basis[10]),floorOffset:-basis[13]*scale};
 }
 // A cloned rig owns one palette per skin, including equipment sharing that skin.
 const skeletons=new Set();
 root.traverse(node=>{if (node.isSkinnedMesh) skeletons.add(node.skeleton);});
 state.skeletons=[...skeletons];
 state.directional=createDirectionalPose(state);
 live.add(state);return state;
}
function createBusinessHostage(id){
 const asset=hostageTemplate,root=cloneSkinned(asset.scene),bones=new Map(),meshes=[],footSamples=[];
 root.traverse(o=>{if(o.isBone)bones.set(o.name,o);if(!o.isMesh)return;
  meshes.push(o);o.castShadow=false;o.receiveShadow=true;o.frustumCulled=false;
  const indices=hostageSupport.get(o.geometry);if(indices)footSamples.push({mesh:o,indices});
 });
 characterAnchors(bones,BUSINESS_HOSTAGE);
 const state=finishAvatar({asset,descriptor:BUSINESS_HOSTAGE,root,bones,materials:new Map(),meshes,shoes:[],footSamples,
  seed:hash(id),gender:'business',ownedGeometry:[],isHostage:true});
 state.defaultHostage=true;state.visualSignature='original';return state;
}
/** Called only after local hash/source/GLB checks, for a rehearsal or menu selection. */
export function installPrivateCharacter(asset){
 if(!templates)throw Error('Load the original characters first.');
 const original=templates.male.animations,clips=new Map(asset.animations.map(c=>[c.name,c]));
 const sameArray=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const sameClip=(a,b)=>b&&Math.abs(a.duration-b.duration)<1e-5&&a.tracks.length===b.tracks.length&&a.tracks.every(t=>{const u=b.tracks.find(v=>v.name===t.name);return u&&t.getInterpolation()===u.getInterpolation()&&sameArray(t.times,u.times)&&sameArray(t.values,u.values);});
 if(clips.size!==13||original.some(c=>!sameClip(c,clips.get(c.name))))throw Error('The character must include all 13 original animation clips without changes.');
 const bones=new Map();let meshes=0;asset.scene.traverse(o=>{if(o.isBone)bones.set(o.name,o);if(o.isMesh)meshes++;});
 const required=[];templates.male.scene.traverse(o=>{if(o.isBone)required.push(o.name);});
 if(bones.size!==65||required.some(n=>!bones.has(n))||meshes>32||!asset.scene.getObjectByName('boot-sole-l')||!asset.scene.getObjectByName('boot-sole-r'))throw Error('The character has an incompatible skeleton or footwear.');
 asset.scene.traverse(o=>{if(o.isMesh){const p=o.geometry.attributes.position;if(!p||Array.from(p.array).some(v=>!Number.isFinite(v)))throw Error('The character contains invalid geometry.');if(o.isSkinnedMesh&&o.skeleton.bones.some(b=>bones.get(b.name)!==b))throw Error('The character has invalid bone bindings.');}});
 const appearance=createPrivateViewAppearance(asset,LEGACY_PRIVATE_CHARACTER.view);privateViewAppearance?.dispose();privateViewAppearance=appearance;privateCharacter=asset;
}
export function setPrivateCharacterActors(ids){privateActorIds=new Set(ids);}
export function privateCharacterApplies(id){return !!privateCharacter&&privateActorIds.has(id);}
export function privateCharacterAppearance(id,team,profiles=originalViewProfiles){
 if(privateCharacterApplies(id))return privateViewAppearance;
 const entry = getCharacterOverride('player',id);
 if (entry) return entry.viewAppearance ??= createRuntimeViewAppearance(entry.asset,{...OPERATORS[entry.contract.gender].view,...entry.contract.view});
 if (!templates || !team) return null;
 const gender = hash(id)%3 === 0 ? 'female' : 'male', outfit=playerOutfit(id), key = team+'-'+gender+'-'+outfit.id;
 if (!profiles.has(key)) {
  const descriptor=OPERATORS[gender];
  const profile = createRuntimeViewAppearance(templates[gender],descriptor.view);
  profile.sleeve.color.setHex(outfit.shirt ?? descriptor.palettes[team === 'analysts' ? 'analysts' : 'counters'].shirt);
  if(outfit.glove!=null)profile.glove.color.setHex(outfit.glove);
  profile.cloth = profile.sleeve.color.toArray();
  const camo=uniformSwatch(outfit)?.clone();
  if (camo) {
    profile.sleeve.map=camo;profile.sleeve.color.setHex(0xffffff);
    const release=profile.dispose;
    profile.dispose=()=>{camo.dispose();release();};
  }
  profile.useRigFinish = true;
  profiles.set(key,profile);
 }
 return profiles.get(key);
}
export function characterVisualSignature(team,id){
 if(team&&privateCharacterApplies(id))return 'private';
 return getCharacterOverride(team?'player':'hostage',id)?.signature||(team && playerOutfit(id).id!=='issued'?'outfit-'+playerOutfit(id).id:'original');
}
function createRoleAvatar(entry,id,isHostage){
 const asset=entry.asset,root=cloneSkinned(asset.scene),bones=new Map(),materials=new Map(),meshes=[],shoes=[];
 root.traverse(o=>{if(o.isBone)bones.set(o.name,o);if(!o.isMesh)return;meshes.push(o);o.frustumCulled=false;o.receiveShadow=true;
 const own=m=>{if(!materials.has(m)){const c=m.clone();delete c.userData.ownedTexture;materials.set(m,c);}return materials.get(m);};o.material=Array.isArray(o.material)?o.material.map(own):own(o.material);
 if(o.name.startsWith('boot-sole-')){o.geometry.computeBoundingBox();shoes.push(o);}});
 const descriptor={...OPERATORS[entry.contract.gender],visualHeight:null};
 characterAnchors(bones,descriptor);
 const state=finishAvatar({asset,descriptor,root,bones,materials,meshes,shoes,seed:hash(id),gender:entry.contract.gender,
  ownedGeometry:[],isHostage});
 state.overrideSignature=entry.signature;state.visualSignature=entry.signature;state.roleDesign=true;return state;
}
function createPrivateAvatar(id){
 const asset=privateCharacter,root=cloneSkinned(asset.scene),bones=new Map(),materials=new Map(),meshes=[],shoes=[];
 root.traverse(o=>{
  if(o.isBone)bones.set(o.name,o);
  if(!o.isMesh)return;
  meshes.push(o);o.frustumCulled=false;o.castShadow=false;o.receiveShadow=true;
  const clone=m=>{if(!materials.has(m)){const c=m.clone();delete c.userData.ownedTexture;materials.set(m,c);}return materials.get(m);};
  o.material=Array.isArray(o.material)?o.material.map(clone):clone(o.material);
  if(o.name.startsWith('boot-sole-')){o.geometry.computeBoundingBox();shoes.push(o);}
 });
 characterAnchors(bones,LEGACY_PRIVATE_CHARACTER);
 const state=finishAvatar({asset,descriptor:LEGACY_PRIVATE_CHARACTER,root,bones,materials,meshes,shoes,seed:hash(id),
  gender:'male',ownedGeometry:[],isHostage:false});
 state.privateDesign=true;state.visualSignature='private';return state;
}

const v=new T.Vector3(),inv=new T.Matrix4();
/** Actual posed vertices, not the undeformed bind-pose AABB. Used at creation/death only. */
export function posedBounds(root){
 root.updateMatrixWorld(true);inv.copy(root.matrixWorld).invert();const b=new T.Box3();
 root.traverseVisible(o=>{if(!o.isMesh)return;if(o.isSkinnedMesh)o.skeleton.update();
  const sample=skinSampler(o);
  for(let i=0;i<o.geometry.attributes.position.count;i++){sample(i,v).applyMatrix4(o.matrixWorld).applyMatrix4(inv);b.expandByPoint(v);}
 });return b;
}
function play(state,map,name,active,fade=.16){
 if(state[active]===name)return;const next=map.get(name),prev=map.get(state[active]);if(!next)return;
 // Keep the planted/swinging foot at the same point when pace changes; restarting
 // every Walk/Jog threshold made a bot repeatedly put the same foot forward.
 const locomotion=active==='activeBase'&&/^(Walk|Jog|Sprint|Crouch_Fwd)/.test(name)&&/^(Walk|Jog|Sprint|Crouch_Fwd)/.test(state[active]||'');
 const phase=locomotion&&prev?(prev.time/prev.getClip().duration)%1:0;
 next.reset().setEffectiveWeight(1).play();if(locomotion)next.time=phase*next.getClip().duration;
 if(prev)next.crossFadeFrom(prev,fade,false);state[active]=name;
}
/** Time is simulation time. Repeated paused renders cannot advance clips. */
export function animateAuthored(state,actor,time,options={}){
 const elapsed=state.time===null?0:time-state.time,travel=state.x===null?0:Math.hypot(actor.x-state.x,actor.z-state.z),reset=elapsed<0||elapsed>.5||travel>2;
 restoreDirectionalPose(state.directional);
 const spine=state.bones.get('spine_03');
 // Remove last frame's additive reaction before the mixer evaluates. A paused
 // render must never accumulate a new bend in the already-posed skeleton.
 if(state.hitApplied){spine.quaternion.copy(state.hitBase);state.hitApplied=false;}
 if(reset){state.mixer.stopAllAction();state.activeBase=null;state.activeUpper=null;state.motionSpeed=0;state.holder.scale.setScalar(state.scale);state.holder.position.set(0,state.groundOffset,0);state.holder.rotation.set(0,state.descriptor.axes.presentationYaw,0);}
 const crouch=actor.crouching||actor.height<1.3,sliding=actor.slideUntil>time;
 // Hostage state intentionally has no `moving` field. Use its real displacement
 // so escorted visitors walk rather than slide in an idle pose.
 const speed=Math.max(0,Math.min(5,Number.isFinite(actor.moving)?actor.moving:!reset&&elapsed>0?travel/elapsed:state.motionSpeed));
 state.motionSpeed=speed;
 const previous=state.activeBase,walkThreshold=previous==='Idle_Loop'?.16:.08,jogThreshold=previous==='Jog_Fwd_Loop'?1.8:2.15,sprintThreshold=previous==='Sprint_Loop'?3.25:3.6;
 // A crouched capsule stays tucked in flight, even when it carries lateral slide momentum.
 const airborne=actor.onGround===false;
 let name;
 if(airborne || sliding)name=airborne && !crouch?'Jump_Loop':'Crouch_Idle_Loop';
 else if(crouch)name=speed>(previous==='Crouch_Fwd_Loop'?.07:.16)?'Crouch_Fwd_Loop':'Crouch_Idle_Loop';
 else if(actor.rushing || (actor.controllerType!=='human' && speed>sprintThreshold))name='Sprint_Loop';
 else name=speed>jogThreshold?'Jog_Fwd_Loop':speed>walkThreshold?'Walk_Loop':'Idle_Loop';
 // The collision stance changes on one fixed tick. Avoid a tall silhouette
 // through most of a crouch-jump while retaining ordinary locomotion blends.
 const airborneStance=airborne && (crouch || previous?.startsWith('Crouch'));
 play(state,state.base,name,'activeBase',airborneStance?1/60:.16);const action=state.base.get(name);
 action.timeScale=/^(Walk|Jog|Sprint|Crouch_Fwd)/.test(name)?Math.min(1.65,speed/(crouch?1.2:name==='Walk_Loop'?1.4:name==='Jog_Fwd_Loop'?3:4.2)):1;
 if(!state.isHostage){
  const upper=actor.reloadUntil>time?'Pistol_Reload':time-(options.shotAt??-Infinity)<.14?'Pistol_Shoot':/^(knife|bomb|smoke|flash|he)$/.test(actor.weapon)?'Idle_Loop':'Pistol_Idle_Loop';
  play(state,state.upper,upper,'activeUpper',.10);
 }
 const delta=reset?0:Math.max(0,Math.min(.1,elapsed));
 // Presentation follows the true reload timer; it never changes ammunition.
 if(!state.isHostage&&actor.reloadUntil>time){
  const a=state.upper.get('Pistol_Reload'),duration=WEAPONS[actor.weapon]?.reload||1;
  const progress=reloadPhase(actor,actor.weapon,time,duration);
  a.time=progress*Math.max(0,a.getClip().duration-.001);a.timeScale=0;
 }else if(!state.isHostage)state.upper.get('Pistol_Reload').timeScale=1;
 state.mixer.update(delta);
 const hurtAge=time-(actor.hurtTime??-Infinity);
 if(hurtAge>=0&&hurtAge<.30){
  const pulse=Math.sin(Math.PI*Math.min(1,hurtAge/.30))*Math.exp(-hurtAge*5),direction=actor.hurtDirection,yaw=actor.yaw||0;
  const dx=direction?.x||0,dz=direction?.z??-1,side=Math.cos(yaw)*dx-Math.sin(yaw)*dz,forward=Math.sin(yaw)*dx+Math.cos(yaw)*dz;
  state.hitBase.copy(spine.quaternion);state.hitEuler.set(forward*.12*pulse,0,-side*.12*pulse);
  spine.quaternion.multiply(state.hitRotation.setFromEuler(state.hitEuler));state.hitApplied=true;
 }
 const directionalStride=!sliding && actor.onGround!==false && speed>.08 && /^(Walk|Jog|Sprint|Crouch_Fwd)/.test(name);
 steerStride(state,actor,delta,actor.x-(state.x??actor.x),actor.z-(state.z??actor.z),directionalStride,reset,options.distanceSquared);
 state.time=time;state.x=actor.x;state.z=actor.z;
 state.holder.scale.setScalar(state.scale);state.holder.rotation.set(sliding?.18:0,state.descriptor.axes.presentationYaw,sliding?.13:0);state.holder.position.set(0,0,0);
 // updateMatrixWorld also refreshes attached skins' bind inverses before sampling.
 state.holder.updateWorldMatrix(true,false);state.holder.updateMatrixWorld(true);const rootInverse=state.groundInverse;rootInverse.identity();if(state.holder.parent)rootInverse.copy(state.holder.parent.matrixWorld).invert();let bottom=Infinity;
 for(const shoe of state.shoes){
  // Boot bounds are immutable. Transform only their lower support extent, with
  // cached matrices; do not rescan rounded-box vertices every actor/frame.
  const b=shoe.geometry.boundingBox,e=state.groundMatrix.multiplyMatrices(rootInverse,shoe.matrixWorld).elements;
  const centreX=(b.min.x+b.max.x)*.5,centreY=(b.min.y+b.max.y)*.5,centreZ=(b.min.z+b.max.z)*.5;
  const lower=e[1]*centreX+e[5]*centreY+e[9]*centreZ+e[13]-Math.abs(e[1])*(b.max.x-b.min.x)*.5-Math.abs(e[5])*(b.max.y-b.min.y)*.5-Math.abs(e[9])*(b.max.z-b.min.z)*.5;
  bottom=Math.min(bottom,lower);
 }
 // Only the cached, foot-weighted support vertices (243 in the source asset).
 // Both hostages share the index lists, geometry, clips and materials, not bones.
 for(const {mesh,indices}of state.footSamples)for(const i of indices){
  mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld).applyMatrix4(rootInverse);bottom=Math.min(bottom,v.y);
 }
 if(Number.isFinite(bottom))state.holder.position.y=.004-bottom;
 state.holder.updateWorldMatrix(true,false);state.holder.updateMatrixWorld(true);for(const skeleton of state.skeletons)skeleton.update();
}
export function disposeAvatar(state){
 if(!state||state.disposed)return;state.disposed=true;state.mixer.stopAllAction();state.mixer.uncacheRoot(state.root);
 for(const skeleton of state.skeletons)skeleton.dispose();
 state.uniformTexture?.dispose();state.uniformTexture=null;
 for(const m of new Set(state.materials.values())){m.userData.ownedTexture?.dispose();m.dispose();}for(const g of state.ownedGeometry)g.dispose();live.delete(state);
}
export function disposeCharacterLibrary(){
 knockdowns.clear();clearNetworkOutfits();disposeUniformSwatches();
 for(const p of originalViewProfiles.values())p.dispose();originalViewProfiles.clear();
 clearCharacterOverrides();privateViewAppearance?.dispose();privateViewAppearance=null;
 for(const state of [...live])disposeAvatar(state);
 for(const fits of footwearBySource.values())for(const fit of Object.values(fits)){fit.sole.dispose();fit.upper.dispose();}
 footwearBySource.clear();
 for(const texture of rolePatchSources.values())texture.dispose();
 rolePatchSources.clear();
 const geometries=new Set(),materials=new Set(),textures=new Set();
 for(const asset of [...Object.values(templates||{}),privateCharacter,hostageTemplate].filter(Boolean))asset.scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of [o.material].flat().filter(Boolean))materials.add(m);if(o.isSkinnedMesh)o.skeleton.dispose();});
 for(const m of materials){for(const value of Object.values(m))if(value?.isTexture)textures.add(value);m.dispose();}for(const g of geometries)g.dispose();for(const t of textures)t.dispose();fabric?.dispose();fabric=null;templates=null;pending=null;privateCharacter=null;hostageTemplate=null;hostagePending=null;hostageSupport=null;
}
