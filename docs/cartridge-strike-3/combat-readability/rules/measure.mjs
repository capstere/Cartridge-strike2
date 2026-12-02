// Run from any checkout with two source roots. The second can be the current checkout.
import '../../../../server/register-shared.mjs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';

const [beforeRoot,afterRoot]=process.argv.slice(2);
if (!beforeRoot || !afterRoot) throw Error('Supply before and after checkout directories.');
const farLane={smg:35,p9:35,p12:35,ar47:55,cr4:55,shotgun:25,sniper:125};
const zones={head:.93,body:.64,legs:.26};
const rounded=value=>Math.round(value*1000)/1000;

async function engine(directory) {
  const root=resolve(directory);
  return {...await import(pathToFileURL(join(root,'src/fps/game.mjs'))),
    revision:execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim()};
}

function simulate({Game,WEAPONS,eye},id,range,fraction,armor) {
  const game=new Game({raycast:()=>null},{difficulty:'normal'});
  const w=WEAPONS[id];
  Object.assign(game.state,{mode:'classic',phase:'active',time:1});
  const make=(team,z)=>({id:team+'-0',name:team,team,x:0,y:0,z,onGround:true,height:1.7,radius:.2,
    controllerType:'human',alive:true,hp:100,armor:0,kills:0,deaths:0,money:0,inventory:game.startInventory(team),
    reloadUntil:0,nextShot:0,recoil:0,moving:0,yaw:0,pitch:0});
  const shooter=make('analysts',0),target=make('counterAnalysts',-range-.2);
  target.armor=armor;shooter.weapon=id;shooter.inventory[w.slot]=game.weaponItem(id);
  shooter.pitch=Math.atan2(target.height*fraction-eye(shooter).y,range);
  game.actors.push(shooter,target);
  // Center sample in the square (base) and in the disc (candidate). This
  // isolates damage along a matched sightline through the real collision box.
  game.random=()=>w.donorKey?0:.5;
  let shots=0,raw,firstHpLoss;
  while (target.alive && shots<40) {
    game.pendingDamage=[];
    assert(game.fire(shooter,true));
    assert.equal(game.pendingDamage.length,w.pellets);
    raw??=game.pendingDamage[0].amount;
    for(const hit of game.pendingDamage)game.damage(hit.target,hit.amount,hit.source,hit.kind,hit);
    shots++;firstHpLoss??=100-target.hp;game.state.time+=w.interval+.1;
  }
  assert.equal(target.alive,false);
  return {perPellet:rounded(raw),firstHpLoss:rounded(firstHpLoss),shots};
}

const before=await engine(beforeRoot),after=await engine(afterRoot);
const output={before:before.revision,after:after.revision,health:100,rows:[]};
for(const [id,far] of Object.entries(farLane)) {
  for(const distance of [4,far])for(const [zone,fraction] of Object.entries(zones)){
    const row={id,distance,zone};
    for(const [label,build] of [['before',before],['after',after]]) {
      const bare=simulate(build,id,distance,fraction,0),armored=simulate(build,id,distance,fraction,100);
      row[label]={perPellet:bare.perPellet,shots:bare.shots,armoredHpLoss:armored.firstHpLoss,armoredShots:armored.shots};
    }
    output.rows.push(row);
  }
}
process.stdout.write(JSON.stringify(output,null,2)+'\n');
