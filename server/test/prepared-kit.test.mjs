import test from 'node:test';
import assert from 'node:assert/strict';
import {Client} from '@colyseus/sdk';
import {createLocalServer} from '../local-server.mjs';
import {MAP_CONTRACTS} from '../../shared/multiplayer/build.mjs';
import {defaultArsenal} from '../../src/fps/arsenal.mjs';
import {own,options,until} from './helpers.mjs';

test('admission and lobby Ready use the server-confirmed mode, team, class and loadout', {timeout:30000},async t=>{
  const local=await createLocalServer({port:0,testMatch:{countdownSeconds:.1}});
  t.after(()=>local.close());
  const client=new Client(local.url,{headers:{Origin:local.url}});
  const r=await client.create('private-fps',{...options,mode:'tdm',team:'analysts',fillBots:true});r.reconnection.enabled=false;
  const offers=new Map(),notices=[],retries=[];
  r.onMessage('seat-kit',message=>offers.set(message.serial,message.kit));
  r.onMessage('prepare-again',message=>retries.push(message));
  r.onMessage('notice',message=>notices.push(message));
  for(const name of ['events','class-choice','bonusState'])r.onMessage(name,()=>{});
  r.onMessage('clock-probe',token=>r.send('clock-echo',token));
  await until(()=>r.state.worldRevision&&own(r),'reserved');
  let serial=0;
  async function offer(options={}){
    const n=++serial;r.send('prepare-seat',{serial:n,worldRevision:r.state.worldRevision,...options});
    await until(()=>offers.has(n),'server confirmed requested kit');return offers.get(n);
  }
  const admit=profile=>r.send('ready',{...MAP_CONTRACTS[r.state.mapId],worldRevision:r.state.worldRevision,preparedSerial:serial,arsenalProfile:profile});
  const match=(kind,extra={})=>r.send('match',{kind,controlEpoch:own(r).controlEpoch,matchId:r.state.matchId,...extra});
  const ready=()=>match('ready',{ready:true,preparedSerial:serial});
  const assault={...defaultArsenal(),selected:'assault'},scout={...defaultArsenal(),selected:'scout'};
  const issued=await offer();assert.equal(issued.weapon,'smg');
  admit(scout);await until(()=>retries.length>0,'stale loadout refused');assert.equal(own(r).ready,false);
  const initial=await offer({arsenalProfile:assault});assert.equal(initial.weapon,'ar47');
  admit(assault);await until(()=>own(r).ready,'admitted');assert.equal(own(r).weapon,initial.weapon);
  await offer();ready();await until(()=>own(r).playerReady,'initial player ready');
  match('class',{profile:scout});await until(()=>!own(r).playerReady&&own(r).loadout==='sniper','class change invalidates Ready');
  ready();await until(()=>notices.some(msg=>/loadout changed/i.test(msg)),'stale lobby readiness rejected');assert.equal(own(r).playerReady,false);
  assert.equal((await offer()).primary.id,'sniper');
  match('team',{team:'counterAnalysts'});await until(()=>own(r)?.team==='counterAnalysts','new team');
  const moved=await offer();assert.equal(moved.pistol.id,'p12');assert.notEqual(moved.epoch,initial.epoch);
  match('loadout',{primary:'shotgun'});await until(()=>own(r).loadout==='shotgun','manual primary');
  const raw=await offer();assert.equal(raw.weapon,'shotgun');assert.equal(raw.classId,null);
  match('settings',{mode:'classic'});await until(()=>r.state.mode==='classic','Classic lobby');
  const classic=await offer();assert.equal(classic.weapon,'p12');assert.equal(classic.primary,null);
  match('settings',{mode:'tdm'});await until(()=>r.state.mode==='tdm','TDM lobby');
  const selected=await offer();assert.equal(selected.weapon,'shotgun');ready();await until(()=>own(r).playerReady,'prepared selected kit');
  match('start',{preparedSerial:serial});await until(()=>r.state.phase==='active','start with the prepared kit');
  assert.equal(own(r).weapon,selected.weapon);assert.equal(own(r).pistol,selected.pistol.id);
  await r.leave();
});
