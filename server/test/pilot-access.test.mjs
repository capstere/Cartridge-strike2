import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {mkdtemp, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {WebSocket} from 'ws';
import {configFromEnv, admissionLimiter} from '../access.mjs';
import {createLocalServer} from '../local-server.mjs';
import {options} from './helpers.mjs';

const origin = 'https://pilot.example.test';
const forwarded = {Host: new URL(origin).host, 'X-Forwarded-Proto': 'https'};
const invite = randomBytes(32).toString('base64url');

function request(url, method, headers, body) {
  return new Promise((resolve, reject) => {
    const req = http.request(url, {method, headers}, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => resolve({status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString()}));
    });
    req.on('error', reject);
    req.end(body);
  });
}

function upgradeStatus(url, headers) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url.replace('http:', 'ws:') + '/process/room?sessionId=player', {headers});
    ws.on('unexpected-response', (_req, res) => { res.resume(); ws.terminate(); resolve(res.statusCode); });
    ws.on('error', () => {});
    ws.once('open', () => { ws.close(); reject(Error('Unexpected upgrade')); });
  });
}

test('a throttled peer cannot spend the remaining shared admission budget', () => {
  const limiter = admissionLimiter({now: () => 0});
  for (let i=0;i<30;i++) assert(limiter.allow('first'));
  for (let i=0;i<60;i++) assert.equal(limiter.allow('first'),false);
  for (let i=0;i<30;i++) assert(limiter.allow('second'));
  assert.equal(limiter.allow('third'),false);
});

test('pilot configuration requires a loopback server, HTTPS origin and generated invite', () => {
  const env = {CS2_PUBLIC_ORIGIN: origin, CS2_PILOT_INVITE: invite};
  assert.equal(configFromEnv(env).host, '127.0.0.1');
  for (const overrides of [
    {CS2_LAN: '1', CS2_LAN_HOST: '192.168.1.1'}, {CS2_LAN_HOST: '0.0.0.0'},
    {CS2_PUBLIC_ORIGIN: 'http://pilot.example.test'}, {CS2_PUBLIC_ORIGIN: origin + '/anything'},
    {CS2_PUBLIC_ORIGIN_FILE: '/run/test'}, {CS2_PILOT_INVITE: ''}, {CS2_PILOT_INVITE: undefined},
    {CS2_PUBLIC_ORIGIN: undefined}, {CS2_PUBLIC_ORIGIN: undefined, CS2_PUBLIC_ORIGIN_FILE: 'relative'},
  ]) assert.throws(() => configFromEnv({...env, ...overrides}));
});

test('pilot login, protected assets, room admission and upgrades follow the active HTTPS origin', {timeout:20000}, async t => {
  const dir = await mkdtemp(join(tmpdir(), 'cs2-pilot-test-'));
  const file = join(dir, 'origin');
  t.after(() => rm(dir, {recursive:true, force:true}));
  const local = await createLocalServer({port:0, publicOriginFile:file, pilotInvite:invite});
  t.after(() => local.close());
  const get = (path, headers=forwarded) => request(local.url + path, 'GET', headers);
  const form = {...forwarded, Origin:origin, 'Content-Type':'application/x-www-form-urlencoded'};
  const login = (value, h=form) => request(local.url + '/pilot/session', 'POST', h, new URLSearchParams({invite:value}).toString());
  const matchmaking = (path, headers, data=options) => request(local.url + '/matchmake/' + path, 'POST',
    {...headers, 'Content-Type':'application/json'}, JSON.stringify(data));

  assert.equal((await get('/')).status,503);
  assert.equal((await get('/health', {})).status,200);
  await writeFile(file, origin);
  assert.equal((await get('/play/fps/')).headers.location,'https://capstere.github.io/Cartridge-strike2/fps/');
  const entry = await get('/fps/');
  assert.equal(entry.status,200);
  assert.match(entry.body,/name="invite"/);
  assert.match(entry.body,/<html lang="en">/);
  assert.match(entry.body,/>Server invite code<input/);
  const nonce = entry.body.match(/<script nonce="([A-Za-z0-9+/=]+)">/)?.[1];
  assert(nonce);
  assert(entry.headers['content-security-policy'].includes("script-src 'nonce-"+nonce+"'"));
  assert(!entry.body.includes(invite), 'The invite must never be embedded in the login page');
  assert.equal((await get('/', {...forwarded, Host:'unknown.example.test'})).status,403);
  assert.equal((await get('/', {...forwarded, 'X-Forwarded-Proto':'http'})).status,403);

  const asset = '/src/fps/app.mjs';
  assert.equal((await get(asset)).status,401);
  assert.equal((await matchmaking('create/private-fps',{...forwarded,Origin:origin})).status,401);
  assert.equal(await upgradeStatus(local.url,{...forwarded,Origin:origin}),401);
  assert.equal((await login(invite,{...form, Origin:'https://other.example.test'})).status,403);
  assert.equal((await login('incorrect')).status,403);
  for (const padded of [' '+invite+' ', '\t'+invite+'\r\n', '\u00a0'+invite+'\u00a0']) {
    assert.equal((await login(padded)).status,303,'Clipboard edge whitespace must not invalidate the code');
  }
  for (const invalid of [' \n ', invite.slice(0,8)+' '+invite.slice(8), invite+'x', 'Inbjudningskod: '+invite]) {
    const denied = await login(invalid);
    assert.equal(denied.status,403,'Only surrounding whitespace may be ignored');
    assert.equal(denied.headers['set-cookie'],undefined);
    assert.match(denied.body,/<p role="alert">That server invite code did not match/);
    assert(!denied.body.includes(invite),'Do not echo submitted credentials');
  }
  assert.equal(local.rooms.size,0);
  const accepted = await login(invite);
  assert.equal(accepted.status,303);
  assert.equal(accepted.headers.location,'/fps/?network=internet');
  const [cookie] = accepted.headers['set-cookie'];
  for (const value of ['__Host-cs2_pilot=', 'Secure', 'HttpOnly', 'SameSite=Strict', 'Path=/']) assert(cookie.includes(value));
  const authorized = {...forwarded, Origin:origin, Cookie:cookie.split(';')[0]};
  assert.equal((await get('/',authorized)).status,303);
  const script = await get(asset,authorized);
  assert.equal(script.status,200);
  assert.match(script.headers['cache-control'],/private, no-store/);
  const installAssets = [
    ['/fps/app.webmanifest', /^application\/manifest\+json\b/],
    ['/fps/sw.js', /^(?:text|application)\/javascript\b/],
    ['/fps/offline.html', /^text\/html\b/],
    ['/fps/icon-192.png', /^image\/png\b/],
    ['/fps/icon-512.png', /^image\/png\b/],
  ];
  for (const [path, type] of installAssets) {
    assert.equal((await get(path)).status, 401, path);
    const file = await get(path, authorized);
    assert.equal(file.status, 200, path);
    assert.match(file.headers['content-type'], type, path);
    assert.match(file.headers['cache-control'], /private, no-store/, path);
  }
  assert.equal((await get('/health',authorized)).status,404);
  assert.equal((await get('/__healthcheck',authorized)).status,404);
  assert.equal((await get('/server/package.json',authorized)).status,404);
  assert.equal(await upgradeStatus(local.url,{...authorized,Origin:'https://other.example.test'}),403);

  const reservation = await matchmaking('create/private-fps',authorized);
  assert.equal(reservation.status,200);
  const roomId = JSON.parse(reservation.body).roomId;
  const denied = await matchmaking('joinById/'+roomId,authorized,{...options,code:'incorrect'});
  assert.equal(denied.status,403);
  assert.equal(local.rooms.size,1);
  await writeFile(file,'https://replacement.example.test');
  assert.equal((await get(asset,authorized)).status,403);
  assert.equal((await get(asset,{...authorized, Host:'replacement.example.test',Origin:'https://replacement.example.test'})).status,401);
  await rm(file);
  assert.equal((await get('/',authorized)).status,503);
});

test('private entry carries only a fixed public menu through failed and successful admission', async t=>{
  const dir=await mkdtemp(join(tmpdir(),'cs3-menu-return-'));
  const server=await createLocalServer({port:0,publicOrigin:origin,pilotInvite:invite,
    familyPassword:randomBytes(24).toString('hex'),familyStateFile:join(dir,'family.json')});
  t.after(async()=>{await server.close();await rm(dir,{recursive:true,force:true});});
  const path='/room/JESPERS-ROOM',pages='https://capstere.github.io/Cartridge-strike2/fps/';
  const get=path=>request(server.url+path,'GET',forwarded);
  const post=(fields,action,peer='127.0.0.1')=>request(server.url+action,'POST',
    {...forwarded,Origin:origin,'CF-Connecting-IP':peer,'Content-Type':'application/x-www-form-urlencoded'},new URLSearchParams(fields).toString());
  function action(page){return page.body.match(/method="post" action="([^"]+)"/)[1].replaceAll('&amp;','&');}
  function back(page){return page.body.match(/id="pilot-menu-back" href="([^"]+)"/)?.[1];}
  assert.equal(back(await get(path)),'/play/fps/');
  assert.equal(back(await get(path+'?return=https://example.invalid/')),'/play/fps/');
  const fromPages=await get(path+'?return=pages');
  assert.equal(back(fromPages),pages);
  assert.equal(action(fromPages),'/pilot/session?family=JESPERS-ROOM&return=pages');
  assert.match((await get('/join?return=pages')).body,/class="account-back" href="https:\/\/capstere.github.io\/Cartridge-strike2\/fps\/"/);
  const fields={invite:'incorrect',family:'JESPERS-ROOM',return:'pages'};
  const rejected=await post(fields,action(fromPages));
  assert.equal(rejected.status,403);assert.equal(back(rejected),pages);
  assert.match(rejected.body,/name="return" value="pages"/);
  let throttled;
  for(let i=0;i<32;i++){
    throttled=await post(fields,action(fromPages));
    if(throttled.status===429)break;
  }
  assert.equal(throttled.status,429);assert.equal(back(throttled),pages);
  assert.equal(action(throttled),action(fromPages));
  assert.match(throttled.body,/name="family" value="JESPERS-ROOM"/);
  assert.match(throttled.body,/name="return" value="pages"/);
  const retry=Object.fromEntries([...throttled.body.matchAll(/type="hidden" name="([^"]+)" value="([^"]+)"/g)].map(([,name,value])=>[name,value]));
  const admitted=await post({...retry,invite},action(throttled),'192.0.2.1');
  assert.equal(admitted.headers.location,'/fps/?network=internet&family=JESPERS-ROOM&return=pages');
  const cookie=admitted.headers['set-cookie'][0].split(';')[0];
  const remembered=await request(server.url+path+'?return=pages','GET',{...forwarded,Cookie:cookie});
  assert.equal(remembered.headers.location,admitted.headers.location);
  assert.equal((await get('/play/fps/')).status,200);
});

test('shared room survives login, and a restarted or revoked authority rejects old cookies', async t=>{
  const config={port:0,publicOrigin:origin,pilotInvite:invite};
  let local=await createLocalServer(config);t.after(()=>local.close());
  const form={...forwarded,Origin:origin,'Content-Type':'application/x-www-form-urlencoded'};
  const entry=await request(local.url+'/fps/?network=internet&room=room_123','GET',forwarded);
  assert.match(entry.body,/name="room" value="room_123"/);
  const login=await request(local.url+'/pilot/session','POST',form,new URLSearchParams({invite,room:'room_123'}).toString());
  assert.equal(login.status,303);assert.equal(login.headers.location,'/fps/?network=internet&room=room_123');
  const Cookie=login.headers['set-cookie'][0].split(';')[0];
  const bad=await request(local.url+'/pilot/session','POST',form,new URLSearchParams({invite,room:'https://elsewhere.invalid'}).toString());
  assert.equal(bad.headers.location,'/fps/?network=internet','no open redirect');
  await local.close();local=await createLocalServer({...config,pilotInvite:randomBytes(32).toString('base64url')});
  assert.equal((await request(local.url+'/src/fps/app.mjs','GET',{...forwarded,Cookie})).status,401);
  assert.equal((await request(local.url+'/pilot/session','POST',form,new URLSearchParams({invite}).toString())).status,403,'revoked invite rejected');
  assert.equal((await request(local.url+'/fps/?network=internet&room=room_123','GET',{...forwarded,Cookie})).status,200,'recoverable login page');
});
