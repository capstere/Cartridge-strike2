// Adapted from Riposte 06j-modeles and 06-weapons. Copyright (c) 2026 BenDBSS, MIT.
// This adapter only constructs Three objects. Game actions belong to the simulation.
import * as T from '../../vendor/three/three.module.js';
import {mergeGunParts, lowPolyGeometry, clearDonorShapeCaches} from './riposte-model-geometry.mjs';
import {buildPulse,buildCarbine,buildRifle,buildShotgun,buildScout,buildServicePistol,buildHeavyPistol} from './riposte-model-families.mjs';
import {ATT_BUILD, clearOpticShapes} from './riposte-model-fittings.mjs';

export const donorWeapons=Object.freeze({
  p9: ['m9','pistol',buildServicePistol],
  p12: ['usp','pistol',buildHeavyPistol],
  smg: ['mp5','smg',buildPulse],
  cr4: ['m4','rifle',buildCarbine],
  ar47: ['ak47','rifle',buildRifle],
  shotgun: ['m1014','shotgun',buildShotgun],
  sniper: ['l96','sniper',buildScout]
});

let palette;
function materials(){
  if(palette)return palette;
  const metal=(color,roughness,metalness=0,paint=false)=>{
    const m=new T.MeshStandardMaterial({color,roughness,metalness});
    m.userData.camoPaint=paint;
    return m;
  };
  const tinted=(color,opacity)=>new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false});
  palette={
    dark:metal(0x25282c,.55,.44,true),metal:metal(0x43484d,.44,.58,true),
    poly:metal(0x303337,.77,.04,true),polyM:metal(0x222326,.67,.05,true),
    woodR:metal(0x633626,.56,.05,true),taupe:metal(0x57534a,.70,.05,true),
    gray:metal(0x454954,.55,.35,true),blued:metal(0x30353b,.4,.55,true),
    shell:metal(0x9c2a1c,.5),brass:metal(0xb78a40,.36,.52),steel:metal(0x9ca7b1,.34,.72,true),
    rubber:metal(0x17191c,.92),grip:metal(0x181a1b,.84),sight:metal(0x21242a,.64,.24),
    glass:metal(0x456880,.17,.55),glint:tinted(0xdee5ee,.38),
    lens:tinted(0x829cac,.12),lensR:tinted(0xc3835e,.32),
    dot:new T.MeshBasicMaterial({color:0xff6048,toneMapped:false}),dotW:new T.MeshBasicMaterial({color:0xf7eed4}),
    ink:new T.MeshBasicMaterial({color:0x101212}),ocMask:new T.MeshBasicMaterial({colorWrite:false}),
    ocShade:tinted(0x050709,.065),ocTint:tinted(0x769083,.09)
  };
  palette.tube=palette.dark.clone();palette.tube.side=T.DoubleSide;palette.tube.userData.camoPaint=false;
  for(const [name,material] of Object.entries(palette)){
    material.name='riposte-'+name;
    material.userData.sharedWeapon=true;
  }
  return palette;
}

function group(name,parent){
  const node=new T.Group();node.name=name;parent?.add(node);return node;
}

// Keep one draw per material and per moving part. Dynamic reticles and the depth
// mask have their own order, retained even on low resolution or world instances.
function batch(node,low){
  const batches=new Map();
  for(const child of [...node.children]){
    if(!child.isMesh){batch(child,low);continue;}
    if(child.userData.separate)continue;
    const key=child.material.uuid+'/'+child.renderOrder;
    let entry=batches.get(key);
    if(!entry){entry={parts:[],material:child.material,order:child.renderOrder};batches.set(key,entry);}
    child.updateMatrix();
    entry.parts.push({geo:low?lowPolyGeometry(child.geometry):child.geometry,m:child.matrix});
    node.remove(child);
  }
  for(const {parts,material,order} of batches.values()){
    const mesh=new T.Mesh(mergeGunParts(parts),material);
    mesh.renderOrder=order;mesh.castShadow=low&&!material.transparent;mesh.receiveShadow=low;
    mesh.updateMatrix();mesh.matrixAutoUpdate=false;node.add(mesh);
  }
}

function attachmentSlots(ids){
  const bySlot={};
  for(const id of ids){
    if(['red','holo','acog'].includes(id))bySlot.optic=id;
    if(['sil','comp','brake','choke'].includes(id))bySlot.muzzle=id;
    if(['long','short'].includes(id))bySlot.barrel=id;
    if(['vgrip','agrip','bipod'].includes(id))bySlot.under=id;
    if(['xmag','fmag'].includes(id))bySlot.mag=id;
    if(id==='laser')bySlot.side=id;
    if(id==='hstock'||id==='nostock')bySlot.stock=id==='hstock'?'heavy':'none';
  }
  return bySlot;
}

export function buildDonorParts(weapon,id,viewmodel,attachments=[]){
  const [donorKey,kind,build]=donorWeapons[id];
  const receiver=group('receiver',weapon);
  const magazine=group('magazine',weapon);
  const info={
    group:receiver,mag:magazine,magHome:new T.Vector3(),gripR:new T.Vector3(),gripL:new T.Vector3(),
    muzzle:new T.Object3D(),eject:new T.Object3D(),sightY:.1,adsZ:.26,keep:[],kind,
    mount:{},magExt:1,tubeFed:false,model:donorKey
  };
  const A=attachmentSlots(attachments);
  const context={g:receiver,M:materials(),info,A,bl:A.barrel==='long'?.07:A.barrel==='short'?-.07:0,stock:A.stock,optic:!!A.optic};
  build(context);
  for(const slot of ['optic','muzzle','under','side','mag']){
    const fit=A[slot];if(!fit)continue;
    const mount=info.mount.optic;
    const fitted=group('fitting-'+fit,slot==='optic'&&mount?.slide?mount.slide:receiver);
    const previous=mount?.slide;
    if(slot==='optic'&&previous)mount.slide=fitted;
    ATT_BUILD[fit]({...context,g:fitted});
    if(previous)mount.slide=previous;
  }
  info.buildMag?.(magazine,info.magExt);
  magazine.position.copy(info.magHome);
  for(const node of info.keep){
    node.userData.separate=true;node.geometry=node.geometry.clone();
  }
  // Parent mobile mechanisms directly under weapon so hand sockets and actors
  // use the same local transform as the world, inspection and workshop views.
  const slide=info.slide||info.bolt;
  if(slide){weapon.add(slide);slide.name='action';}
  batch(weapon,!viewmodel);
  const muzzle=info.muzzle.position.clone();
  const sight=info.sightY;
  return {donorKey,kind,weapon,grip:info.gripR,support:info.gripL,muzzle,eject:info.eject.position.clone(),
    magazine,magazineHome:info.magHome,magazineGrip:info.magGrip||new T.Vector3(),
    slide,slideHome:slide?.position.clone(),slideTravel:info.slideTravel||.04,
    sightY:sight,adsDepth:info.adsZ,aimViewFov:info.vmFov||44,ocular:info.ocular,laserEmitter:info.laser,
    opticSight:A.optic?[sight,-info.adsZ,sight,0]:null};
}

export function disposeDonorPalette(){
  if(palette)for(const m of Object.values(palette))m.dispose();
  palette=null;clearOpticShapes();clearDonorShapeCaches();
}

export function disposeFittedParts(weapon){
  const geometries=new Set();
  weapon.traverse(node=>{if(node.isMesh)geometries.add(node.geometry);});
  for(const g of geometries)g.dispose();
}
