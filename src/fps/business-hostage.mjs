/** Native Quaternius rig: keep its bone/clip names and original shared resources. */
import {BUSINESS_HOSTAGE,characterClips} from './character-descriptor.mjs';
export {BUSINESS_HOSTAGE_FILE} from './character-descriptor.mjs';
export function prepareBusinessHostage(asset){
 characterClips(asset.animations,BUSINESS_HOSTAGE);
 const bones=new Set(),support=new Map();let skins=0;
 asset.scene.traverse(o=>{if(o.isBone)bones.add(o.name);if(!o.isSkinnedMesh)return;skins++;
  const joints=o.geometry.attributes.skinIndex,weights=o.geometry.attributes.skinWeight,indices=[];
  if(!joints||!weights)throw Error('Hostage mesh has no skin weights');
  for(let i=0;i<joints.count;i++){
   let weight=0;for(let k=0;k<4;k++)if(/^(Foot|Toes)_[LR]$/.test(o.skeleton.bones[joints.getComponent(i,k)]?.name))weight+=weights.getComponent(i,k);
   if(weight>.5)indices.push(i);
  }
  if(indices.length)support.set(o.geometry,Uint32Array.from(indices));
  o.frustumCulled=false;
 });
 for(const name of Object.values(BUSINESS_HOSTAGE.anchors))if(!bones.has(name))throw Error('Missing hostage bone: '+name);
 if(!skins||!support.size)throw Error('Incomplete hostage rig');
 return support;
}
