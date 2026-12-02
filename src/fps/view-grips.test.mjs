import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from '../../vendor/three/three.module.js';
import {WEAPONS} from './config.mjs';
import {beginReload,advanceReload,cancelReload} from './weapon-actions.mjs';
import {makeWeapon, animateWeapon, disposeWeaponResources} from './models.mjs';

function sample(model, progress, options = {}) {
  const id = model.userData.id, duration = WEAPONS[id].reload;
  const actor = {id: 'local', weapon: id, moving: 0, reloadUntil: 10 + duration, inventory: {item: {id, ammo: 0}}};
  animateWeapon(model, actor, 10 + progress * duration, 1 / 60, options);
}
function relativeTo(part, hand) {
  return part.matrixWorld.clone().invert().multiply(hand.matrixWorld);
}
function assertMatrix(actual, expected, note) {
  actual.elements.forEach((v, i) => assert.ok(Math.abs(v - expected.elements[i]) < 1e-6, note));
}

const palm=new T.Vector3(0,.012,-.032),shellPinch=new T.Vector3(.0305,.0331,-.032);
function assertContact(d,point,label){
  const grip=d.magazine.localToWorld(d.magazineGrip.clone());
  const hand=d.leftHand.localToWorld(point.clone());
  assert.ok(grip.distanceTo(hand)<1e-6,label+' hand misses the moving socket');
}
function actorFixture(id,empty=false){
  const w=WEAPONS[id],item={id,ammo:empty?0:w.magazine-1,reserve:20};
  const actor={id:'local',weapon:id,alive:true,onGround:true,inventory:{[w.slot]:item}};
  assert.ok(beginReload(actor,w,item,10,1));
  return {actor,w,item};
}
test('all magazine-fed families withdraw their old magazine and carry the replacement into its accepted socket',()=>{
  for(const id of ['p9','p12','ar47','smg','cr4','sniper'])for(const empty of [false,true]){
    const model=makeWeapon(id),d=model.userData,{actor,w,item}=actorFixture(id,empty),duration=actor.reloadDuration;
    function pose(fraction){const time=10+duration*fraction;advanceReload(actor,w,item,time);animateWeapon(model,actor,time,1/60);}
    for(const phase of [.42,.47,.52,.57]){
      pose(phase);assert(d.magazine.visible);assertContact(d,palm,id);
      if(phase===.42)assert(d.magazine.position.distanceTo(d.magazineHome)>.08,id+' magazine stayed seated');
    }
    pose(.61);assert(d.magazine.position.equals(d.magazineHome));assert.equal(item.ammo,w.magazine);
    pose(1);assert(d.leftHand.position.distanceTo(d.handPose.grips[1].position)<1e-8);
    assert.equal(d.leftHand.parent,d.arms);assert.equal(d.leftArm.parent,d.arms);
    disposeWeaponResources(model);
  }
});
test('the launcher retains its own moving rocket attachment',()=>{
  const model=makeWeapon('bazooka'),d=model.userData;sample(model,.28);
  const held=relativeTo(d.magazine,d.leftHand),first=d.magazine.position.clone();
  for(const phase of [.34,.40,.48,.53,.59,.63,.68]){sample(model,phase);assertMatrix(relativeTo(d.magazine,d.leftHand),held,'launcher');}
  assert(d.magazine.position.distanceTo(first)>.03);disposeWeaponResources(model);
});
test('the shotgun carries one visible shell per accepted insertion and cycles automatically when fired',()=>{
  const model=makeWeapon('shotgun'),d=model.userData,{actor,w,item}=actorFixture('shotgun',true);
  const frame=(t,options)=>{advanceReload(actor,w,item,t);animateWeapon(model,actor,t,1/60,options);};
  frame(10.2);assert.equal(actor.reloadPhase,'shellStart');assert.equal(d.magazine.visible,false);
  for(const shell of [0,1,2]){
    const at=10.32+shell*.46;
    for(const t of [.22,.29,.35]){frame(at+t);assert.equal(actor.reloadPhase,'shell');assert(d.magazine.visible);assertContact(d,shellPinch,'shell '+shell);}
    frame(at+.425);assert.equal(d.magazine.visible,false);assert.equal(item.ammo,shell);
    frame(at+.465);assert.equal(item.ammo,shell+1);
  }
  cancelReload(actor);const shotAt=12;
  frame(shotAt,{shotAt});assert(d.slide.position.distanceTo(d.slideHome)>.02);
  frame(shotAt+.42,{shotAt});assert(d.slide.position.equals(d.slideHome));assert.equal(d.pump,undefined);
  assert(d.leftHand.position.equals(d.handPose.grips[1].position));disposeWeaponResources(model);
});
test('empty and tactical variants sample different moving mechanisms, then release on interruption',()=>{
  for(const id of ['p9','p12','cr4','ar47','smg','sniper']){
    const model=makeWeapon(id),d=model.userData,peak=[];
    for(const empty of [false,true]){
      const {actor,w,item}=actorFixture(id,empty);let travel=0;
      for(let f=.62;f<.98;f+=.007){const t=10+actor.reloadDuration*f;advanceReload(actor,w,item,t);animateWeapon(model,actor,t,1/60);
        travel=Math.max(travel,d.slide.position.distanceTo(d.slideHome),Math.abs(d.slide.rotation.z));}
      peak.push(travel);cancelReload(actor);animateWeapon(model,actor,15,1/60);
      assert(d.slide.position.equals(d.slideHome));assert.equal(d.slide.rotation.z,0);
      assert(d.rightHand.position.equals(d.handPose.grips[0].position));
    }
    assert(peak[0]<1e-6&&peak[1]>.02,id+' loaded/empty travel '+peak);disposeWeaponResources(model);
  }
});
test('Scout bolt follows its replicated interval and stays locked after the final round',()=>{
  const model=makeWeapon('sniper'),d=model.userData,actor={id:'peer',weapon:'sniper',boltUntil:11.05};
  animateWeapon(model,actor,10.06,1/60);assert.equal(d.slide.rotation.z,0);
  let previous;
  for(const age of [.37,.56,.64,.72,.81]){
    animateWeapon(model,actor,10+age,1/60);assert(Math.abs(d.slide.rotation.z-1.2)<1e-5);
    const hand=d.rightHand.localToWorld(palm.clone()),knob=d.slide.localToWorld(new T.Vector3(.058,-.012,0));
    assert(hand.distanceTo(knob)<.018);if(age===.56)previous=d.slide.position.z;
    if(age===.72)assert(previous-d.slide.position.z>.085);
  }
  actor.boltUntil=0;animateWeapon(model,actor,10.5,1/60,{shotAt:10});assert.equal(d.slide.rotation.z,0);
  disposeWeaponResources(model);
});
test('running and turning during inspection keeps the end of the support arm below the screen', async () => {
  const {Game} = await import('./game.mjs');
  const {createWorld} = await import('./world.mjs');
  const {Renderer} = await import('./render.mjs');
  const levelProject = JSON.parse(readFileSync(new URL('../../levels/floor5-prepared.json', import.meta.url)));
  const game = new Game(createWorld({fresh: true, levelProject}), {seed: 42, config: {botFire: false, wanderers: false}});
  game.start('analysts', {mode: 'endless', firefight: false});
  game.state.phase = 'active';
  const player = game.player, dt = 1 / 60, screen = new T.Vector3();
  for (const actor of game.actors) if (actor !== player) actor.bot = null;
  const camera = new T.PerspectiveCamera(60, 16 / 9, .01, 5);
  for (const id of ['shotgun', 'ar47']) {
    Object.assign(player, {x: 20, y: 0, z: -5.4, yaw: 0, pitch: 0});
    player.inventory.primary = game.weaponItem(id);
    assert.ok(game.select(id));
    const model = makeWeapon(id), arm = model.userData.leftArm;
    const view = {presentationGame: game, weaponModel: model, settings: {reducedMotion: false}};
    assert.ok(Renderer.prototype.requestInspect.call(view, game));
    for (let i = 0; i < 60; i++) {
      // 23/15 mouse counts per frame at the default .0022 rad/count.
      game.step(dt, {forward: 1, yaw: player.yaw - 3 * dt, pitch: player.pitch + 2 * dt});
      animateWeapon(model, player, game.state.time, dt);
      Renderer.prototype.applyInspection.call(view);
      const {segments, rings} = arm.userData;
      for (let j = 0; j < segments; j++) {
        screen.fromBufferAttribute(arm.geometry.attributes.position, (rings - 1) * (segments + 1) + j);
        screen.applyMatrix4(arm.matrixWorld).project(camera);
        assert.ok(screen.y < -1, id + ' shoulder edge visible during inspection');
      }
    }
    assert.ok(player.moving > 4, 'full running input reached the presentation');
  }
});
test('the authored sights converge on the reticle in ADS and the off hand stays visible through a pistol Rush', () => {
  for (const aspect of [16/9, 19.5/9]) {
    const camera=new T.PerspectiveCamera(60,aspect,.01,5);
    for (const [id,y,depth] of [
      ['p9',.063,.4169],['p12',.06376,.431288],['cr4',.1036,.2474],['ar47',.109,.012],
      ['smg',.088,.105],['shotgun',.07005,.087076],['sniper',.0946,.13]
    ]) {
      const model=makeWeapon(id),actor={id:'local',weapon:id,alive:true,onGround:true,aimAmount:1};
      animateWeapon(model,actor,1,1/60);
      assert(Math.abs(model.position.z+depth)<.0001,id+' reference eye relief');
      for(const z of [-.24,-.58]){
        const projected=model.localToWorld(new T.Vector3(0,y,z)).project(camera);
        assert(Math.hypot(projected.x,projected.y)<.001,id+' optical axis missed the reticle');
      }
      if(id!=='p9')continue;
      Object.assign(actor,{aimAmount:0,moving:6,rushWeight:1});
      for(let i=0;i<24;i++){
        actor.distanceWalked=i*Math.PI/12/4.4;
        animateWeapon(model,actor,1+i/60,1/60);
        const wrist=model.userData.leftHand.getWorldPosition(new T.Vector3()).project(camera);
        assert.ok(wrist.x>-.85 && wrist.x<-.19 && wrist.y>-.95 && wrist.y<-.53,'left wrist must be visible in the lower-left quarter');
      }
    }
  }
});
test('the complete held-item set leaves the reticle clear at ready and through a Rush stride', () => {
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,-1),.01,5);
  const items=Object.values(WEAPONS).filter(w=>w.slot!=='armor');
  assert.equal(items.length,13);
  for(const weapon of items){
    const m=makeWeapon(weapon.id),a={id:'local',weapon:weapon.id,alive:true,onGround:true,reloadUntil:0};
    for(const [t,weight,travel] of [[1,0,0],[2,1,0],[2.05,1,.35],[2.10,1,.7],[2.15,1,1.05],[2.20,1,1.4]]){
      Object.assign(a,{rushWeight:weight,moving:6.5*weight,distanceWalked:travel});
      animateWeapon(m,a,t,1/60);
      assert.equal(ray.intersectObject(m,true).length,0,weapon.id+' obscures the central view at '+t);
    }
  }
});
test('inspection shows both flanks of the selected family and returns to ready in Reduced Motion',async()=>{
  const {inspectPose,inspectDuration}=await import('./view-surface.mjs');
  for(const weapon of ['p9','cr4','ar47','he','knife','bomb']){
    const options={weapon,reducedMotion:true},left=inspectPose(.7,options),right=inspectPose(2,options);
    assert(left.rotation[2]>0 && right.rotation[2]<0,weapon);
    assert.deepEqual(inspectPose(inspectDuration(weapon),options).rotation,[0,0,0]);
  }
});
test.after(disposeWeaponResources);
