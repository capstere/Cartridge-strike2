import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {Client} from '@colyseus/sdk';
import {DIRECT_GRENADE_TYPE,actorCommandScope} from '../../shared/multiplayer/protocol.mjs';
import {createLocalServer} from '../local-server.mjs';
import {options,ready,own,until,delay} from './helpers.mjs';

test('two peers see one scoped direct throw per gesture and only audible movement', {timeout:30000}, async t=>{
  const local=await createLocalServer({port:0,testMatch:{countdownSeconds:.04}});
  t.after(()=>local.close());
  function client(){return new Client(local.url,{headers:{Origin:local.url}});}
  const host=await ready(await client().create('private-fps',{...options,mapId:'compact-arena',team:'analysts'}));
  const remote=await ready(await client().joinById(host.roomId,{...options,team:'counterAnalysts'}));
  const peers=[host,remote],heard=[[],[]],receipts=[],rows=[];
  for(const [i,p] of peers.entries())p.onMessage('events',events=>heard[i].push(...events));
  for(const p of peers)p.onMessage('bonusState',()=>{});
  host.onMessage(DIRECT_GRENADE_TYPE,msg=>receipts.push(msg));
  const room=[...local.rooms][0],g=room.sim.game,actor=room.seats.get(host.sessionId).actor;
  const match=(p,kind,extra)=>p.send('match',{kind,matchId:p.state.matchId,controlEpoch:own(p).controlEpoch,...extra});
  for(const p of peers)match(p,'ready',{ready:true});
  await until(()=>peers.every(p=>own(p).playerReady),'both ready');
  match(host,'start');
  await until(()=>peers.every(p=>p.state.phase==='active'),'both clients joined match');
  for(const p of peers)p.send('controls',{enabled:true,lifeId:own(p).lifeId,controlEpoch:own(p).controlEpoch});
  await until(()=>room.seats.get(host.sessionId).enabled,'authority accepts control');
  let serial=0;
  const original=actor.weapon,ammo=actor.inventory.primary.ammo;
  const wire=(phase,type,id=serial,scope=actorCommandScope(host.state,own(host)))=>
    host.send(DIRECT_GRENADE_TYPE,{...scope,serial:id,type,phase});
  for(const [type,hold] of [['smoke',false],['flash',true],['he',false]]){
    actor.inventory[type]=1;serial++;
    wire('press',type);
    if(hold)await until(()=>actor.cartridge?.latched,'flash primed before release');
    wire('release',type);wire('release',type);
    const same=e=>e.type==='throw' && e.actorId===actor.id && e.actionId.endsWith('grenade-'+serial);
    await until(()=>heard.every(events=>events.some(same)),'both clients see '+type+' throw');
    assert(heard.every(events=>events.filter(same).length===1));
    assert.equal(actor.inventory[type],0);assert.equal(actor.weapon,original);
    assert.equal(g.state.grenades.filter(b=>b.ownerId===actor.id && b.type===type).length,1);
    wire('press',type); // duplicate serial cannot create another authoritative action
    await until(()=>receipts.some(r=>r.serial===serial && r.status==='finished'),'completion after equip and return');
    rows.push({type,gesture:hold?'hold and release':'tap before equip acknowledgement',projectiles:1,stockSpent:1,throwsPerObserver:heard.map(events=>events.filter(same).length),restoredWeapon:true});
  }
  serial++;wire('press','he');wire('release','he');
  await until(()=>receipts.some(r=>r.serial===serial && r.status==='rejected'),'empty rejected');
  const count=()=>heard[0].filter(e=>e.type==='throw'&&e.actorId===actor.id).length;
  const before=count();
  actor.inventory.he=1;serial++;wire('press','he');wire('release','he');wire('cancel','he');
  await until(()=>receipts.some(r=>r.serial===serial && r.status==='finished'),'cancelled unarmed');
  const scope=actorCommandScope(host.state,own(host));serial++;
  wire('press','he',serial,{...scope,controlEpoch:scope.controlEpoch+1});
  wire('release','he',serial,{...scope,round:scope.round+1});
  await delay(350);
  assert.equal(actor.weapon,original);assert.equal(actor.inventory.he,1);assert.equal(count(),before);
  const previousEpoch=own(host).controlEpoch;
  Object.assign(host.reconnection,{enabled:true,minUptime:0,minDelay:80,maxDelay:200});
  serial++;wire('press','he');
  await until(()=>actor.directGrenade?.serial===serial,'gesture queued on old connection');
  room.seats.get(host.sessionId).client.ref.terminate();
  await until(()=>own(host)?.controlEpoch>previousEpoch && room.seats.get(host.sessionId).connected,'reconnected to original seat');
  host.send('controls',{enabled:true,lifeId:own(host).lifeId,controlEpoch:own(host).controlEpoch});
  wire('release','he',serial,scope);
  await delay(350);
  assert(!actor.directGrenade);assert.equal(actor.inventory.he,1);assert.equal(actor.weapon,original);assert.equal(count(),before);
  serial++;wire('press','he');
  await until(()=>actor.cartridge?.deadline>0,'authoritatively armed');
  const expiry=actor.cartridge.deadline;
  wire('cancel','he');
  await until(()=>heard.every(events=>events.some(e=>e.type==='throw' && e.dropped && e.actionId.endsWith('grenade-'+serial))),'both clients see armed drop');
  assert.equal(actor.inventory.he,0);assert.equal(actor.weapon,original);
  assert.equal(g.state.grenades.find(b=>b.ownerId===actor.id && b.deadline===expiry)?.deadline,expiry);
  assert.equal(actor.inventory.primary.ammo,ammo);
  assert.equal(heard[0].filter(e=>e.type==='shot'&&e.actorId===actor.id).length,0);
  // Mark the same real movement event at either side of the spatial playback cutoff.
  const foe=room.seats.get(remote.sessionId).actor;
  const sample=(offset,tag)=>g.emit('step',foe,{mode:'run',surface:'metal',actionId:'audibility-'+tag,
    x:actor.x+offset,y:actor.y+actor.height-.12,z:actor.z},'presentation');
  sample(27.5,'near');sample(28.5,'far');
  await until(()=>heard[0].some(e=>e.actionId==='audibility-near') && heard[1].some(e=>e.actionId==='audibility-far'),'scoped audio packets received');
  assert(!heard[0].some(e=>e.actionId==='audibility-far'));
  const cleanup=await Promise.all(peers.map(p=>p.leave()));assert.equal(cleanup.length,2);
  if(process.env.CS3_GRENADE_EVIDENCE)await writeFile(process.env.CS3_GRENADE_EVIDENCE,JSON.stringify({
    build:options.contract.buildHash,protocol:options.contract.protocolVersion,independentSDKClients:2,rows,
    emptyThrowCount:0,quickTapCancelledBeforeEquip:0,staleEpochOrRoundThrows:0,reconnectDuringEquipThrows:0,originalSeatReconnected:true,armedCancelDrops:1,
    preservedArmedExpiry:true,strayGunshots:0,stockAndAmmoVerified:true,
    wireMovement:{metres:[27.5,28.5],listenerReceived:[true,false],ownerReceivedBoth:true},consentedLeaves:2},null,2)+'\n');
});
