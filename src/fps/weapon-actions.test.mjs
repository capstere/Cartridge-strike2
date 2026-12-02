import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,WEAPONS,direction,eye} from './game.mjs';
import {weaponDefinition} from './arsenal.mjs';
import {advanceAim,firearmDamage,shotSpread,spreadDirection} from './tactical-rules.mjs';
import {copyWeaponHandling,stopShellReload} from './weapon-actions.mjs';

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+' vs '+expected);

function fixture(id,networkSlice=false) {
  const game=new Game({raycast:()=>null},{difficulty:'normal',config:{networkSlice}});
  Object.assign(game.state,{mode:'classic',phase:'active',time:1});
  const actor={id:'analysts-0',name:'Player',team:'analysts',controllerType:'human',isPlayer:!networkSlice,
    x:0,y:0,z:0,height:1.7,onGround:true,radius:.2,yaw:0,pitch:0,moving:0,recoil:0,
    alive:true,hp:100,armor:0,kills:0,deaths:0,money:0,inventory:game.startInventory('analysts'),weapon:id,nextShot:0};
  actor.inventory[WEAPONS[id].slot]=game.weaponItem(id);
  game.actors.push(actor);
  game.pendingDamage=[];
  return {game,actor,item:game.item(actor),at(time){
    game.state.time=time;game.completeReloadIfDue(actor);
  }};
}

for(const network of [false,true]) {
  const mode=network?'authority':'Solo';
  for(const [id,tactical,empty] of [['smg',1.9,2.3],['p9',1.45,1.75],['p12',1.5,1.8],['cr4',2.1,2.6],['ar47',2.5,3],['sniper',3,3.4]]){
    test(mode+' '+id+' tactical/empty insert, interruption and fire release',()=>{
      for(const loaded of [0,2])for(const interrupt of ['before','after','finish']){
        const {game,actor,item,at}=fixture(id,network);
        item.ammo=loaded;item.reserve=7;
        assert(game.reload(actor));
        const total=loaded?tactical:empty,start=game.state.time;
        near(actor.reloadDuration,total);
        assert.equal(actor.reloadEmpty,!loaded);
        at(start+total*.6-.0001);
        assert.deepEqual([item.ammo,item.reserve],[loaded,7]);
        if(interrupt==='before'){
          assert(game.select('knife',actor));
          at(start+total+1);
          assert.deepEqual([item.ammo,item.reserve],[loaded,7]);
          continue;
        }
        at(start+total*.6);
        const filled=Math.min(WEAPONS[id].magazine,loaded+7);
        assert.deepEqual([item.ammo,item.ammo+item.reserve],[filled,loaded+7]);
        const snapshot={};
        copyWeaponHandling(snapshot,actor);
        assert.equal(snapshot.reloadPhase,'seated');
        assert.equal(snapshot.reloadEmpty,!loaded);
        assert.equal(game.fire(actor,true),false);
        if(interrupt==='after'){
          assert(game.select('knife',actor));
          at(start+total+1);
          assert.equal(item.ammo,filled);
          assert.equal(actor.reloadPhase,'');
          continue;
        }
        at(start+total-.0001);assert.equal(game.fire(actor,true),false);
        at(start+total);assert.equal(game.fire(actor,true),true);
        assert.equal(item.ammo,filled-1);
        assert.equal(actor.reloadPhase,'');
      }
    });
  }
  test(mode+' tube ammo transfers, interrupt after current shell and final press',()=>{
    const {game,actor,item,at}=fixture('shotgun',network);
    item.ammo=0;item.reserve=3;
    assert(game.reload(actor));
    at(1+.32);assert.equal(actor.reloadPhase,'shell');assert.equal(item.ammo,0);
    stopShellReload(actor,item);assert.equal(actor.stopShells,false);
    at(1+.32+.46);assert.deepEqual([item.ammo,item.reserve],[1,2]);
    stopShellReload(actor,item);
    near(actor.reloadUntil,1+.32+2*.46+.3);
    at(1+.32+2*.46);assert.equal(actor.reloadPhase,'shellEnd');
    assert.deepEqual([item.ammo,item.reserve],[2,1]);assert.equal(game.fire(actor,true),false);
    at(actor.reloadUntil);assert.equal(game.fire(actor,false),false);
    assert(game.fire(actor,true));assert.equal(item.ammo,1);
    game.state.time+=.26;assert(!game.fire(actor,false),'held trigger does not repeat semi-automatic fire');
  });

  test(mode+' bolt persists through the uninterruptible cycle and clears on slot change',()=>{
    const {game,actor,item,at}=fixture('sniper',network);
    assert(game.fire(actor,true));
    near(actor.boltUntil,2.05);
    at(2.049);assert(!game.reload(actor));assert(!game.fire(actor,true));
    at(2.05);assert(!game.fire(actor,true),'regular shot interval still applies');
    assert(game.reload(actor));
    assert(game.select('pistol',actor));assert.equal(actor.boltUntil,0);assert.equal(actor.reloadPhase,'');
    assert(game.select('primary',actor));
    at(actor.nextShot);item.ammo=1;assert(game.fire(actor,true));
    assert.equal(actor.boltUntil,0,'empty sniper can begin an empty magazine reload');
    assert(game.reload(actor));near(actor.reloadDuration,3.4);
  });
}

test('reticle radius uses the donor cone, one attachment application and a normalized ray',()=>{
  const moving={onGround:true,moving:4.75,shotBloom:.01,aimAmount:1};
  near(shotSpread(moving,'smg'),.0025+.012*.3+.01*.4);
  near(shotSpread({...moving,aimAmount:0},'smg'),.024+.012+.01);
  const fitted=weaponDefinition('smg',['laser','red','sil']);
  near(fitted.damage,28*.97);near(fitted.farDamage,15*.97);
  near(fitted.falloffStart,10*.86);near(fitted.spread,.024*.68);
  near(fitted.adsSpread,.0025*.95);near(fitted.adsTime,.17*1.03);
  near(firearmDamage(fitted,(10+28)*.86/2,'head'),(28+15)/2*.97*1.5);
  near(advanceAim(0,true,.05,fitted),1-Math.exp(-.05*2.2/(.17*1.03)));
  near(shotSpread({...moving,aimAmount:.5},'shotgun'),(.075+.058)/2);
  const slug=weaponDefinition('shotgun',['slug','choke']);
  assert.equal(slug.pellets,1);
  near(firearmDamage(slug,4,'head'),86*1.5);
  near(firearmDamage(slug,90,'legs'),46*.85);
  near(slug.falloffEnd,52*1.12);near(slug.adsSpread,.004*.75);
  const forward=direction(.6,1.48),spread=.086;
  for(const angle of [0,.25,.5,.75]){
    const values=[angle,1],ray=spreadDirection(forward,spread,()=>values.shift());
    near(Math.hypot(ray.x,ray.y,ray.z),1);
    const dot=ray.x*forward.x+ray.y*forward.y+ray.z*forward.z;
    near(Math.tan(Math.acos(dot)),spread);
  }
  assert.equal(shotSpread({...moving,moving:0,shotBloom:0},'sniper'),0);
});

test('historic body height drives damage when the current actor already changed pose',()=>{
  const {game,actor}=fixture('smg',true);
  const target={team:'counterAnalysts',id:'counterAnalysts-0',x:0,y:0,z:-5,radius:.2,height:1.7,alive:true};
  const rewound={...target,height:1.08,entity:target};
  game.actors.push(target);game.random=()=>0;
  game.hitscanQuery=(source,origin,dir,range)=>game.traceHitscan(source,origin,dir,range,[rewound]);
  actor.pitch=Math.atan2(1-eye(actor).y,4.8);
  assert(game.fire(actor,true));
  assert.equal(game.pendingDamage[0].target,target);
  assert.equal(game.pendingDamage[0].amount,42);
  assert.equal(game.pendingDamage[0].head,true);
  actor.nextShot=0;
  actor.pitch=Math.atan2(.45-eye(actor).y,4.8);
  assert(game.fire(actor,true));near(game.pendingDamage[1].amount,28*.85);
  game.world.raycast=()=>({distance:.5});actor.nextShot=0;
  assert(game.fire(actor,true));assert.equal(game.pendingDamage.length,2,'a wall blocks the later ray');
});

test('fixed-tick full-auto cadence keeps fractional intervals without a catch-up burst',()=>{
  for(const [id,rpm] of [['smg',900],['cr4',780],['ar47',600]]) {
    const {game,actor,item,at}=fixture(id);
    for(let i=0;i<60;i++){at(1+i/60);game.fire(actor,false);}
    assert.equal(30-item.ammo,rpm/60,id+' rounds in one simulated second');
    at(15);const before=item.ammo;
    assert(game.fire(actor,false));assert(!game.fire(actor,false));
    assert.equal(before-item.ammo,1);
    near(actor.nextShot,15+60/rpm);
  }
});
