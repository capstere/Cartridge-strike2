import test from 'node:test';
import assert from 'node:assert/strict';
import {Client} from '@colyseus/sdk';
import {createLocalServer} from '../local-server.mjs';
import {options,ready,own,send,until,delay} from './helpers.mjs';
import {glassCrossing} from '../../tools/network-glass-fixture.mjs';

const command=(p,kind,extra={})=>p.send('match',{kind,matchId:p.state.matchId,controlEpoch:own(p).controlEpoch,...extra});
const resume=p=>p.send('controls',{enabled:true,lifeId:own(p).lifeId,controlEpoch:own(p).controlEpoch});
const at=(actor,p)=>Object.assign(actor,{x:p.x,y:0,z:p.z,onGround:true,moving:0});
async function hold(p,condition,label){
 const timer=setInterval(()=>send(p,{interact:true}),35);
 try{await until(condition,label);}finally{clearInterval(timer);send(p,{interact:false});}
}
test('Classic economy, timed objectives, new lives, reserved seats and rematch',{timeout:40000},async t=>{
 const local=await createLocalServer({port:0,testMatch:{countdownSeconds:.05}});t.after(()=>local.close());
 const client=new Client(local.url,{headers:{Origin:local.url}});
 const opts={...options,mode:'classic'};
 const host=await ready(await client.create('private-fps',{...opts,team:'counterAnalysts'}));
 const defender=await ready(await client.joinById(host.roomId,{...opts,team:'analysts'}));
 const r=[...local.rooms][0],g=r.sim.game,a=r.seats.get(host.sessionId).actor,b=r.seats.get(defender.sessionId).actor;
 assert.deepEqual([g.config.buyTime,g.config.roundTime,g.config.bombTime,g.config.plantTime,g.config.defuseTime,g.config.matchWins],[15,120,40,3,5,5]);
 // Compress real time for this scenario. Game still arbitrates every tick and deadline.
 Object.assign(g.config,{plantTime:.6,defuseTime:.4,resultTime:.45,matchWins:2});
 const tdm=await ready(await client.create('private-fps',options));assert.equal(tdm.state.mode,'tdm');assert.equal(own(tdm).primary,'smg');await tdm.leave();
 command(host,'ready',{ready:true});command(defender,'ready',{ready:true});await until(()=>own(host).playerReady&&own(defender).playerReady,'ready');
 command(host,'start');await until(()=>host.state.phase==='active'&&host.state.roundPhase==='buy','round one');
 assert.equal(host.state.round,1);assert.equal(host.state.carrierId,a.id);assert.equal(own(host).primary,'');assert.equal(a.money,800);
 let serial=0;
 const purchase=(item)=>({kind:'buy',item,round:r.state.round,matchId:r.state.matchId,lifeId:a.lifeId,controlEpoch:a.controlEpoch,serial:++serial});
 const receipts=[],otherReceipts=[];
 host.onMessage('purchase',m=>receipts.push(m));defender.onMessage('purchase',m=>otherReceipts.push(m));
 async function reject(item,reasonId){
   const request=purchase(item),balance=a.money;
   host.send('classic',request);
   await until(()=>receipts.at(-1)?.serial===request.serial,reasonId);
   const {kind,...scope}=request;
   assert.deepEqual(receipts.at(-1),{...scope,outcome:'denied',reasonId});
   assert.equal(a.money,balance);
 }
 await reject('ar47','wrongTeam');await reject('cr4','credits');await reject('smoke','unavailableInMode');
 at(a,g.world.anchors.bomb);await reject('he','buyZone');at(a,g.world.anchors[a.team][0]);
 const old=purchase('he');host.send('classic',old);host.send('classic',old);
 await until(()=>own(host).he===1,'one purchase');assert.equal(a.money,500);await reject('he','grenadeFull');
 assert.equal(receipts.filter(r=>r.serial===old.serial&&r.outcome==='accepted').length,1);
 assert.equal(otherReceipts.length,0);
 g.state.buyDeadline=g.state.time;await until(()=>host.state.roundPhase==='active','live');
 await reject('armor','buyTime');resume(host);resume(defender);
 at(a,g.world.anchors.bomb);
 const dropBomb=()=>Object.assign(g.bomb,{status:'dropped',carrierId:null,x:a.x,y:a.y,z:a.z});
 dropBomb();send(host,{interact:true,touchUseTarget:'pickupBomb:bomb:'});await until(()=>g.bomb.carrierId===a.id,'single pickup input');
 const pickupTick=r.sim.tickNumber;
 await until(()=>r.sim.tickNumber>=pickupTick+4,'short gap after pickup');
 assert.equal(a.action,null,'lost next packet cannot turn a pickup into a plant');
 send(host,{interact:false});await until(()=>!r.seats.get(host.sessionId).interactUntil,'pickup release');
 dropBomb();
 const hostBuffer=r.inputs.get(host.sessionId),tickBeforeBatch=r.fixedTick;
 let bothArrived=false;
 const collectBoth=t.mock.method(r,'fixedTick',function(){
   if(!bothArrived && hostBuffer.size<2)return;
   bothArrived=true;
   return tickBeforeBatch.call(this);
 });
 try {
   send(host,{interact:true,touchUseTarget:'pickupBomb:bomb:'});send(host,{interact:false});
   await until(()=>bothArrived && g.bomb.carrierId===a.id,'both tap edges in one authority tick');
 } finally {collectBoth.mock.restore();}
 assert.equal(a.action,null);assert.equal(r.seats.get(host.sessionId).interactUntil,0);
 send(host,{interact:true,touchUseTarget:'pickupBomb:bomb:'});
 await until(()=>r.seats.get(host.sessionId).interactUntil>0,'delayed pickup reaches the changed objective');
 assert.equal(a.action,null,'a pickup which raced with another pickup cannot start a plant');
 send(host,{interact:false});await until(()=>!r.seats.get(host.sessionId).interactUntil,'stale target release');
 send(host,{interact:true,touchUseTarget:'plant:bomb:'});await until(()=>a.action?.type==='plant','plant begins');
 await until(()=>!a.action,'input silence cancels hold');assert.equal(g.bomb.status,'carried');
 await hold(host,()=>host.state.bombStatus==='planted','plant from a held control');
 const deadline=g.bomb.deadline;
 const late=await ready(await client.joinById(host.roomId,{...opts,team:'analysts'}));
 assert.equal(late.state.bombDeadline,deadline);assert.equal(own(late).alive,false);assert.equal(g.actors.length,2);
 Object.assign(defender.reconnection,{enabled:true,minUptime:0,minDelay:50,maxDelay:150});
 const epoch=b.controlEpoch;r.seats.get(defender.sessionId).client.ref.terminate();
 await until(()=>own(defender).controlEpoch>epoch,'reconnected');assert.equal(defender.state.bombDeadline,deadline);resume(defender);
 assert(g.damage(a,200,b));assert(!a.alive);
 Object.assign(host.reconnection,{enabled:true,minUptime:0,minDelay:50,maxDelay:150});
 const deadEpoch=a.controlEpoch,deadLife=a.lifeId;r.seats.get(host.sessionId).client.ref.terminate();
 await until(()=>own(host).controlEpoch>deadEpoch,'dead player reconnects');
 assert.equal(own(host).alive,false);assert.equal(a.lifeId,deadLife);assert.equal(a.money,500);
 assert.equal(g.phase,'active');assert.equal(g.bomb.status,'planted');
 const starts=[[],[]];
 for(const [index,peer] of [host,defender].entries()){
   peer.onMessage('events',batch=>{
     for(const event of batch){
       if(event.type==='defuse' && event.round===1 && event.actorId===b.id)starts[index].push(event.eventId);
     }
   });
 }
 // Observe each real SDK frame on its authority tick. Polling the action alone
 // cannot distinguish an immediate release from a lease that expired later.
 const seat=r.seats.get(defender.sessionId),buffer=r.inputs.get(defender.sessionId);
 const admissions=[],fixedTick=r.fixedTick;
 const observer=t.mock.method(r,'fixedTick',function(){
   const frame=buffer.size ? buffer.peek().at(-1) : null;
   const now=this.clock.elapsedTime,previousDeadline=seat.interactUntil,invalid=this.metrics.invalid;
   const result=fixedTick.call(this);
   if(frame && buffer.size===0 && this.metrics.invalid===invalid && seat.lastSampleTick===frame.sampleTick){
     admissions.push({held:frame.interact,now,previousDeadline,deadline:seat.interactUntil,action:b.action?.type});
   }
   return result;
 });
 at(b,g.bomb);send(defender,{interact:true,touchUseTarget:'defuse:bomb:'});
 await until(()=>admissions.length===1,'first held input accepted');
 const first=admissions[0];
 assert.equal(first.held,true);assert.equal(first.action,'defuse');
 assert.equal(first.deadline,first.now+180);
 await until(()=>!b.action,'silent defender loses defuse authority');
 assert(r.clock.elapsedTime>=first.deadline);
 assert.equal(g.bomb.status,'planted');assert.equal(g.phase,'active');
 send(defender,{interact:true});await until(()=>admissions.length===2,'fresh held input accepted');
 const renewed=admissions[1];
 assert.equal(renewed.held,true);assert.equal(renewed.action,'defuse');
 assert.equal(renewed.deadline,renewed.now+180);
 send(defender,{interact:false});await until(()=>admissions.length===3,'release input accepted');
 observer.mock.restore();
 const release=admissions[2];
 assert.equal(release.held,false);assert.equal(release.previousDeadline,renewed.deadline);
 assert(release.now<release.previousDeadline,'release arrives before passive expiry');
 assert.equal(release.deadline,0);assert.equal(release.action,undefined);
 assert.equal(g.bomb.status,'planted');assert.equal(g.phase,'active');
 await hold(defender,()=>host.state.roundReason==='defuse','uninterrupted defuse completes');
 await until(()=>starts.every(received=>received.length>=3),'both peers observe all three starts');
 assert.deepEqual(starts[0],starts[1]);
 assert.equal(starts[0].length,3,'each distinct gesture or renewed authorization starts only once');
 assert.equal(new Set(starts[0]).size,3);
 const prior=a.lifeId;await until(()=>host.state.round===2&&host.state.roundPhase==='buy','next round');
 assert(a.alive&&a.lifeId>prior);assert.equal(own(late).alive,true);assert.equal(g.actors.length,3);
 assert.equal(a.money,1900);assert.equal(a.inventory.he,0);host.send('classic',old);await delay(70);assert.equal(a.money,1900);
 host.send('classic',purchase('smg'));await until(()=>own(host).primary==='smg','earned weapon');
 const crossing=glassCrossing(g.world);g.world.glass.breakAt(crossing.pane.parts[0]);g.onGlassBreak(crossing.pane.id);
 g.state.buyDeadline=g.state.time;g.config.bombTime=1.5;await until(()=>host.state.roundPhase==='active','round two live');
 at(a,g.world.anchors.bomb);resume(host);await hold(host,()=>host.state.bombStatus==='planted','plant again');
 at(b,g.bomb);resume(defender);
 const competing=setInterval(()=>send(defender,{interact:true}),35);
 try{
   await until(()=>b.action?.type==='defuse','competing defuse begins');
   b.action.start=g.bomb.deadline-g.config.defuseTime;
   await until(()=>host.state.roundReason==='detonation','detonation wins tied timestamp');
 }finally{clearInterval(competing);send(defender,{interact:false});}
await until(()=>host.state.round===3,'round three');
 assert.equal(a.inventory.primary.id,'smg');assert.equal(own(host).primaryAmmo,30);assert.equal(host.state.brokenGlass.size,0);assert.equal(g.world.glass.brokenCount,0);
 g.state.buyDeadline=g.state.time;await until(()=>g.phase==='active','round three live');
 // Only positions are arranged. The human acquires each escort, which must move
 // on the Floor 5 graph and enter the rescue zone to count.
 for(const h of g.hostages){
   const rescue=g.world.anchors.rescue;
   const node=g.world.navigation.nodes.find(n=>Math.hypot(n.x-rescue.x,n.z-rescue.z)>rescue.radius+.6&&Math.hypot(n.x-rescue.x,n.z-rescue.z)<rescue.radius+1.3&&g.world.segmentClear({...n,y:.9},{...rescue,y:.9},{vision:false}));
   assert(node);at(h,node);at(a,node);a.x+=.4;
   await hold(host,()=>h.escortId===a.id,'human attaches escort');
   if(h===g.hostages[0]){
     const previous=a.controlEpoch;r.seats.get(host.sessionId).client.ref.terminate();
     await until(()=>own(host).controlEpoch>previous,'escort reconnects');
     assert.equal(host.state.hostages.get(h.id).escortId,'');assert.equal(g.hostages.length,host.state.hostages.size);
     resume(host);await hold(host,()=>h.escortId===a.id,'same hostage can be escorted again');
   }
   at(a,rescue);
   await until(()=>h.rescued,'follower physically reaches zone');assert(h.distanceWalked>.3);
 }
 await until(()=>host.state.phase==='results','match won');assert.equal(host.state.winner,'counterAnalysts');
 command(host,'rematch');await until(()=>host.state.phase==='waiting','rematch');assert.equal(g.state.score.counterAnalysts,0);assert.equal(g.hostages.some(h=>h.rescued),false);
 await Promise.all([host.leave(),defender.leave(),late.leave()]);await until(()=>!local.rooms.size,'room disposed');
});

test('server BotControllers pick up, plant, defuse and lead a physical hostage',{timeout:35000},async t=>{
 const local=await createLocalServer({port:0,testMatch:{countdownSeconds:.05}});t.after(()=>local.close());
 const client=new Client(local.url,{headers:{Origin:local.url}});
 const opts={...options,mode:'classic',fillBots:true};
 const host=await ready(await client.create('private-fps',opts));
 const r=[...local.rooms][0],g=r.sim.game;
 Object.assign(g.config,{buyTime:.3,plantTime:.35,defuseTime:.35,resultTime:.5,botFire:false});
 command(host,'ready',{ready:true});command(host,'start');await until(()=>host.state.phase==='active'&&host.state.roundPhase==='active','solo Classic');
 assert.equal(r.bots.size,9);assert(g.actors.every(a=>!a.inventory.smoke&&!a.inventory.flash));
 const carrier=g.actors.find(a=>a.id===g.bomb.carrierId);
 assert(carrier.bot);const site=g.world.anchors.bomb;
 at(carrier,site);g.select('bomb',carrier);assert(g.drop(carrier));assert.equal(g.bomb.status,'dropped');
 at(carrier,g.world.anchors.counterAnalysts[1]);
 const picker=g.actors.find(a=>a.bot&&a.team===carrier.team&&a!==carrier);
 at(picker,site);await until(()=>g.bomb.carrierId===picker.id,'bot picked up dropped bomb');
 await until(()=>g.bomb.status==='planted','bot completed plant');at(picker,g.world.anchors.counterAnalysts[2]);
 const defender=g.actors.find(a=>a.bot&&a.team==='analysts');
 at(defender,site);await until(()=>host.state.roundReason==='defuse','bot completed defuse');
 await until(()=>host.state.round===2&&host.state.roundPhase==='active','bots entered second round');
 assert(g.actors.some(a=>a.bot&&a.inventory.primary));assert(g.actors.every(a=>!a.inventory.smoke&&!a.inventory.flash));
 const path=g.world.navigation.nodes.filter(n=>{
   const rescue=g.world.anchors.rescue,d=Math.hypot(n.x-rescue.x,n.z-rescue.z);
   return d>rescue.radius+.9&&d<rescue.radius+1.4&&g.world.findPath(n,rescue).length===1;
 });
 assert(path.length);const h=g.hostages[0],escort=g.actors.find(a=>a.bot?.task?.hostageId===h.id);
 assert(escort);
 const start=path.find(n=>g.actors.every(a=>Math.hypot(a.x-n.x,a.z-n.z)>2)&&g.world.canOccupy(n.x,n.z,.25,1.7));
 assert(start);
 const lead=g.world.navigation.nodes.find(n=>Math.hypot(start.x-n.x,start.z-n.z)>.6&&Math.hypot(start.x-n.x,start.z-n.z)<1.2&&
   Math.hypot(n.x-g.world.anchors.rescue.x,n.z-g.world.anchors.rescue.z)<Math.hypot(start.x-g.world.anchors.rescue.x,start.z-g.world.anchors.rescue.z)&&
   g.world.canOccupy(n.x,n.z,.25,1.7)&&g.world.segmentClear({...n,y:1.58},{...start,y:.4},{vision:false}));
 assert(lead);at(h,start);at(escort,lead);
 await until(()=>h.escortId===escort.id,'bot selected and acquired its assigned hostage');
 const late=await ready(await client.joinById(host.roomId,{...opts,team:escort.team}));
 assert.equal(own(late).pending,true);assert.equal(late.state.hostages.get(h.id).escortId,escort.id);
 assert.equal(g.actors.length,10);assert.equal(r.bots.size,9);
 await until(()=>h.rescued,'bot and follower reached rescue',10000);assert(h.distanceWalked>.5);
 g.state.deadline=g.state.time;await until(()=>host.state.round===3&&own(late).alive,'waiting human starts at round boundary');
 assert.equal(r.bots.size,8);assert.equal(g.actors.length,10);assert.equal(own(late).kills,0);assert.equal(own(late).money,800);
 // Asset loading straddles match end and rematch. A subsequent lobby team
 // change must leave one actor per seat and preserve every other bot.
 const loading=await client.joinById(host.roomId,{...opts,team:'analysts'});
 const reserved=r.seats.get(loading.sessionId);
 assert(reserved.pending&&!reserved.ready&&r.bots.has(reserved.id));
 r.match.finish('rounds','analysts');
 await until(()=>host.state.phase==='results','completed match');
 command(host,'rematch');await until(()=>host.state.phase==='waiting','back in lobby');
 await ready(loading);assert(!reserved.pending);
 command(loading,'team',{team:'counterAnalysts'});
 await until(()=>own(loading)?.team==='counterAnalysts','change team after loading');
 assert.equal(g.actors.length,10);assert.equal(r.state.actors.size,10);assert.equal(r.bots.size,7);
 assert(g.actors.every(actor=>r.state.actors.has(actor.id)));
 await loading.leave();await host.leave();await late.leave();await until(()=>!local.rooms.size,'no lingering AI room');
});
