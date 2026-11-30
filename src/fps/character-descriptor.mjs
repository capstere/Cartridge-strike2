// Visual adapters map asset names to the roles used by the existing actor renderer.
const locomotion = Object.freeze({
 Idle_Loop:'Idle_Loop', Walk_Loop:'Walk_Loop', Jog_Fwd_Loop:'Jog_Fwd_Loop',
 Sprint_Loop:'Sprint_Loop', Crouch_Idle_Loop:'Crouch_Idle_Loop', Crouch_Fwd_Loop:'Crouch_Fwd_Loop',
 Jump_Loop:'Jump_Loop', Death01:'Death01'
});
const operatorClips = Object.freeze({
 ...locomotion, Pistol_Idle_Loop:'Pistol_Idle_Loop', Pistol_Reload:'Pistol_Reload', Pistol_Shoot:'Pistol_Shoot'
});
const operatorAnchors = Object.freeze({
 root:'root', pelvis:'pelvis', spine_03:'spine_03', Head:'Head',
 upperarm_l:'upperarm_l', lowerarm_l:'lowerarm_l', hand_l:'hand_l', hand_r:'hand_r',
 thigh_l:'thigh_l', calf_l:'calf_l', foot_l:'foot_l',
 thigh_r:'thigh_r', calf_r:'calf_r', foot_r:'foot_r'
});
export const OPERATOR_VIEW_MATERIALS=Object.freeze({shirt:'jacket-fabric',glove:'gloves-leather',skin:'face-skin'});
const operatorView=Object.freeze({shortSleeves:false,materials:OPERATOR_VIEW_MATERIALS});
const OPERATOR_PALETTES = Object.freeze({
 analysts:Object.freeze({shirt:0x22435e,vest:0x132d42,trim:0x5aa8cf}),
 counters:Object.freeze({shirt:0x9b967c,vest:0x505b42,trim:0xc9ad65}),
 hostage:Object.freeze({shirt:0xe0e7e2,vest:0xe4e7df,trim:0x468e8c})
});
const axes = Object.freeze({up:'+Y',front:'+Z',presentationYaw:Math.PI});
const operator = gender => Object.freeze({
 id:'quaternius-operator-'+gender,
 source:new URL('../../assets/fps/models/quaternius-operator-'+gender+'.glb',import.meta.url).href,
 axes,visualHeight:1.69,clips:operatorClips,anchors:operatorAnchors,view:operatorView,palettes:OPERATOR_PALETTES,
 upperTracks:/^(clavicle_|upperarm_|lowerarm_|hand_|thumb_|index_|middle_|ring_|pinky_)/,
 headshot:Object.freeze({
  source:new URL('../../assets/animations/headshot-'+gender+'.animation.glb',import.meta.url).href,
  clip:'Headshot_KnockDown_Pilot', pelvisTrack:'pelvis.position'
 })
});
export const OPERATORS=Object.freeze({male:operator('male'),female:operator('female')});

// Saved Studio designs keep their exact source checksum, clips and authored scale.
export const LEGACY_PRIVATE_CHARACTER=Object.freeze({
 ...OPERATORS.male,visualHeight:null,view:Object.freeze({...operatorView,shortSleeves:true})
});
export const BUSINESS_HOSTAGE_FILE='Business_Man_Quaternius_Anims.glb';
export const BUSINESS_HOSTAGE=Object.freeze({
 id:'business-hostage',source:new URL('../../'+BUSINESS_HOSTAGE_FILE,import.meta.url).href,
 axes,visualHeight:1.69,clips:locomotion,
 anchors:Object.freeze({pelvis:'Hips',spine_03:'Chest',Head:'Head',foot_l:'Foot_L',foot_r:'Foot_R'})
});

export function characterAnchors(bones,descriptor){
 for(const [role,joint] of Object.entries(descriptor.anchors)){
  if(role!==joint&&bones.has(joint))bones.set(role,bones.get(joint));
 }
 return bones;
}

export function characterClips(animations,descriptor){
 const clips=new Map(animations.map(clip=>[clip.name,clip]));
 for(const [role,name] of Object.entries(descriptor.clips)){
  const clip=clips.get(name);
  if(!clip)throw Error('Missing character clip: '+name);
  clips.set(role,clip);
 }
 return clips;
}
