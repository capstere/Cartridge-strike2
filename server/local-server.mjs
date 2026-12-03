import http from 'node:http';
import {basename,dirname} from 'node:path';
import {randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
import express from 'express';
import {matchMaker,Server,ServerError} from '@colyseus/core';
import {WebSocketTransport} from '@colyseus/ws-transport';
import {NetworkRoom} from './network-room.mjs';
import {MatchCredits} from './match-credits.mjs';
import {ROOM_TYPE} from '../shared/multiplayer/rules.mjs';
import {CONTRACT} from '../shared/multiplayer/build.mjs';
import {checkContract} from '../shared/multiplayer/protocol.mjs';
import {FAMILY_ROOM_ALIAS,FAMILY_ROOM_PATH,roomMenuPath} from '../shared/multiplayer/family-room.mjs';
import {hostingConfig,configFromEnv,accessPolicy,admissionLimiter,readAdmission,rejectHttp} from './access.mjs';
import {pilotAccess,localMonitor,redirectLobby,showInvite,inviteFailure} from './pilot-access.mjs';
import {openFamilyRoom} from './family-room.mjs';

const admissionRoute = /^\/matchmake\/(?:create\/private-fps|joinById\/([A-Za-z0-9_-]{1,32}))$/;
const familyAdmission = '/matchmake/joinOrCreate/' + FAMILY_ROOM_ALIAS;
const roomSocket = /^\/[\w-]{1,64}\/[\w-]{1,32}\?[^#\s]{1,512}$/;
const readMethod = method => method === 'GET' || method === 'HEAD';

// Compatibility entry points are GET-only, with all destinations staying in the
// installed app's scope. Browsers preserve a shared invitation fragment across
// this redirect without sending that secret to the server.
function appEntry(path, url, familyEnabled) {
  const app = '/play/fps/';
  if (path === '/profile' || path === '/fps/account.html' || path === '/play/fps/account.html') return app+'?screen=profile';
  if (path === '/join') return app+'?screen=join';
  if (path === FAMILY_ROOM_PATH && familyEnabled) return app+'?screen=family';
  const legacy = path === '/' || path === '/fps/' || path === '/fps/index.html' || path === app+'index.html';
  if (!legacy && path !== app) return null;
  const query = new URL(url,'http://local').searchParams;
  if (!legacy && !query.has('network')) return null;
  if (query.get('network') === 'internet' || query.has('family') || query.has('room') || query.get('intent') === 'create') {
    const route = new URLSearchParams();
    if (familyEnabled && query.get('family') === FAMILY_ROOM_ALIAS) route.set('screen','family');
    else if (query.has('room')) {
      route.set('screen','join');
      const room = query.get('room');
      if (/^[A-Za-z0-9_-]{1,32}$/.test(room)) route.set('room',room);
    } else route.set('screen','create');
    for (const flag of ['test','realtime']) if (query.has(flag)) route.set(flag,'1');
    return app+'?'+route.toString();
  }
  query.delete('return');
  query.delete('network');
  return app + (query.size ? '?'+query.toString() : '');
}

// The pilot only listens on loopback behind an explicitly configured HTTPS origin.
export async function createLocalServer(options={}) {
  const config=hostingConfig(options),{host,port,lan}=config,testMatch=options.testMatch;
  const pilot=config.pilotInvite ? pilotAccess(config, admissionLimiter()) : null;
  const family=openFamilyRoom(config);
  let familyInstance, familyCreation, shuttingDown=false;
  const active=new Set(),root=fileURLToPath(new URL('../',import.meta.url));
  // A staged release has an immutable releases/<git SHA> directory. Expose only its SHA.
  const releaseSha = basename(root);
  const stagedRelease = basename(dirname(root)) === 'releases' && /^[a-f0-9]{40}$/.test(releaseSha);
  const accounts=config.accountDb?(await import('./account-access.mjs')).accountAccess(config,active):null;
  const manifest=JSON.parse(await readFile(new URL('../build-info.json',import.meta.url)));
  const publicFiles=new Set(manifest.files.map(f=>'/'+f.path));

  class LocalRoom extends NetworkRoom {
    async onCreate(options){
      if(!this.familyRoom && active.size-Number(!!familyInstance)>=2)throw new ServerError(429,'Local server room limit reached.');
      active.add(this);
      if(accounts)this.rememberedProof=randomBytes(32).toString('hex');
      // Trusted in-process fixtures only; never read match overrides from matchmaking.
      this.matchOptions=testMatch;
      try{await super.onCreate(options);}catch(e){active.delete(this);throw e;}
    }
    acceptsCode(code){return !!this.rememberedProof&&code===this.rememberedProof||super.acceptsCode(code);}
    onAuth(client,options){
      if(options.credential?.publicEpoch||accounts?.directory?.publication(this)){
        if(!accounts?.directory?.canJoin(this,options.credential))throw new ServerError(403,'Public room access has expired.');
      }else if(accounts&&options.credential&&!options.credential.legacy&&!accounts.store.rooms(options.credential.device).includes(this.familyRoom?FAMILY_ROOM_ALIAS:this.roomId)){
        throw new ServerError(403,'Room access has expired.');
      }
      return super.onAuth(client,options);
    }
    onJoin(client,options){
      if(options.credential?.publicEpoch||accounts?.directory?.publication(this))accounts.directory.enter(this,options.credential);
      super.onJoin(client,options);
      if(!accounts||!options.credential)return;
      this.seats.get(client.sessionId).credential=options.credential;
      if(options.credential.legacy)accounts.store.remember(options.credential.device,this.familyRoom?FAMILY_ROOM_ALIAS:this.roomId);
    }
    arsenalRights(seat){
      return testMatch?.arsenalEntitlements ?? (accounts&&accounts.store.arsenalEntitlements(seat.credential?.user));
    }
    outfitRights(seat){
      const {user,session}=seat.credential??{};
      return user&&accounts?.store.validScoringSession(user,session)?accounts.store.unlockedOutfits(user):[];
    }
    savedArsenal(seat){
      const user=seat.credential?.user;
      return user&&accounts?.store.arsenalFor(user);
    }
    beginAccountMatch(){
      this.accountMatch=new MatchCredits(this.seats.values());
      this.sim.game.onProgressEvent=event=>this.accountMatch?.event(this,event);
    }
    onDrop(client,code){
      super.onDrop(client,code);
      accounts?.directory?.publication(this);
    }
    canResume(seat){
      if(!seat||seat.revoked)return false;
      const credential=seat.credential;
      if(!credential)return true;
      if(credential.publicEpoch)return !!accounts?.directory?.canJoin(this,credential);
      return accounts.store.rooms(credential.device).includes(this.familyRoom?FAMILY_ROOM_ALIAS:this.roomId);
    }
    onReconnect(client){
      const seat=this.seats.get(client.sessionId);
      if(!this.canResume(seat)){
        if(seat&&!seat.connected)this.onLeave(seat.client);
        throw new ServerError(403,'Room access has expired.');
      }
      super.onReconnect(client);
    }
    onLeave(client){
      const seat=this.seats.get(client.sessionId);
      if(seat&&seat.client===client)this.accountMatch?.leave(seat);
      super.onLeave(client);
      if(this.accountMatch)for(const remaining of this.seats.values())this.accountMatch.admit(remaining);
      accounts?.directory?.publication(this);
    }
    finishAccountMatch(winner){
      if(!this.accountMatch)return;
      const tracker=this.accountMatch;
      const results=tracker.finish(winner,this);
      const entries=results.filter(p=>p.user).map(({user,segments})=>({user,segments}));
      const validated=accounts?.recordMatch(tracker.id,this.state.mode,this.state.mapId,entries)??[];
      for(const {user,seat,segments} of results){
        if(!seat)continue;
        const current=segments.filter(p=>p.session===seat.credential?.session);
        const verified=validated.find(p=>p.user===user);
        const credit=verified&&accounts.store.validScoringSession(user,seat.credential.session)?verified:null;
        tracker.present(this,seat,credit?[credit]:current,!!credit);
      }
      this.sim.game.onProgressEvent=null;
      this.accountMatch=null;
    }
    onDispose(){
      if(!shuttingDown)accounts?.directory?.revoke(this);
      super.onDispose();active.delete(this);
      if(accounts&&!this.familyRoom&&!shuttingDown)accounts.store.removeScope(this.roomId);
    }
  }
  class LocalFamilyRoom extends LocalRoom {
    async onCreate(options) {
      this.familyRoom=family;
      familyInstance=this;
      try { await super.onCreate(options); }
      catch (error) {
        if(familyInstance===this)familyInstance=undefined;
        throw error;
      }
    }
    onDispose() {
      super.onDispose();
      if(familyInstance===this)familyInstance=undefined;
    }
  }
  const httpServer=http.createServer({requestTimeout:10000,headersTimeout:10000,maxHeaderSize:16384});
  httpServer.maxConnections=128;
  let policy;
  const transport=new WebSocketTransport({server:httpServer,maxPayload:4096});
  const server=new Server({greet:false,gracefullyShutdown:false,transport,
    express:async app=>{
      app.get('/health',(_req,res)=>res.set('Cache-Control','no-store').json({status:'ok',localOnly:!lan&&!pilot,lan,pilot:!!pilot,host,
        matches:[...active].map(r=>({phase:r.state?.phase??'loading',mapId:r.state?.mapId,matchId:r.state?.matchId,tick:r.state?.tick,players:r.clients.length})),rooms:active.size,players:[...active].reduce((n,r)=>n+r.clients.length,0),contract:CONTRACT}));
      app.use(express.static(root,{dotfiles:'deny',index:'index.html'}));
    },
  });
  server.define(ROOM_TYPE,LocalRoom);
  if(family)server.define(FAMILY_ROOM_ALIAS,LocalFamilyRoom);
  await server.serverless();

  // The pinned matchmaker's joinOrCreate opens another room when the first
  // is locked. Keep one creation in flight and explicitly reserve on its ID.
  function getFamilyInstance() {
    if(familyCreation) return familyCreation;
    if(familyInstance) return familyInstance;
    familyCreation=matchMaker.createRoom(FAMILY_ROOM_ALIAS,{contract:CONTRACT}).finally(()=>{familyCreation=undefined;});
    return familyCreation;
  }
  async function joinFamily(body, directId) {
    const options=family.reserveOptions(body);
    if(body.credential)options.credential=body.credential;
    for(let attempt=0;attempt<2;attempt++){
      if(matchMaker.state===matchMaker.MatchMakerState.SHUTTING_DOWN)break;
      const roomId=directId || (await getFamilyInstance()).roomId;
      try { return await matchMaker.joinById(roomId,options); }
      catch (error) {
        if(familyInstance?.roomId===roomId){
          if(familyInstance.locked || /already full/i.test(error.message))throw new ServerError(409,'The family room is full.');
          throw error;
        }
        if(directId)throw new ServerError(404,'The family room instance has closed.');
      }
    }
    throw new ServerError(503,'The family room is temporarily unavailable.');
  }

  async function inspect(req, sensitive) {
    if(pilot)return pilot.inspect(req,sensitive);
    return {denied:policy.check({headers:req.headers,remoteAddress:req.socket.remoteAddress},sensitive)};
  }

  // Check the actual socket before handing the request to Colyseus. Its
  // AuthContext.ip may be derived from X-Forwarded-For or X-Real-IP.
  const upgrades=httpServer.listeners('upgrade');httpServer.removeAllListeners('upgrade');
  httpServer.on('upgrade',async(req,socket,head)=>{
    const onError=()=>socket.destroy();socket.once('error',onError);
    try{
      const access=await inspect(req,true);
      const id=req.url.split('?')[0].split('/')[2],room=id&&accounts?.roomFor(id);
      const ctx=!access.denied&&room?accounts.context(req,access.origin):null;
      const scoped=ctx?.rooms.includes(room.familyRoom?FAMILY_ROOM_ALIAS:room.roomId);
      const query=new URLSearchParams(req.url.split('?')[1]);
      const seat=query.has('reconnectionToken')&&room?.seats?.get(query.get('sessionId'));
      // Existing CS2 SDKs may retain only their original pilot cookie. Its
      // server-verified fingerprint still belongs to that original admission.
      const credential=seat?.credential;
      const sameDevice=credential&&(credential.device===ctx?.device||credential.pilotSession&&credential.pilotSession===access.session);
      const deniedResume=seat&&(!room.canResume(seat)||credential&&!sameDevice);
      const status=access.denied?.[0] || (pilot&&!access.authenticated&&!scoped?401:0) || (deniedResume?403:0) ||
        (pilot&&(!roomSocket.test(req.url)||!query.has('sessionId'))?404:0) ||
        (transport.wss.clients.size>=32?429:0);
      if(socket.destroyed)return;
      if(status){
        socket.end('HTTP/1.1 '+status+' '+http.STATUS_CODES[status]+'\r\nConnection: close\r\nCache-Control: no-store\r\nContent-Length: 0\r\n\r\n');
        return;
      }
      socket.off('error',onError);
      for(const upgrade of upgrades)upgrade.call(httpServer,req,socket,head);
    }catch{socket.destroy();}
  });

  const handlers=httpServer.listeners('request');httpServer.removeAllListeners('request');
  httpServer.on('request',async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');res.setHeader('X-Frame-Options','DENY');
    if(pilot)res.setHeader('Cache-Control','private, no-store');
    try{
      const path=req.url.split('?')[0];
      if(stagedRelease && ['/play/fps/', '/play/fps/index.html', '/fps/', '/fps/index.html'].includes(path)){
        res.setHeader('Server-Timing','cs3-release;desc="'+releaseSha+'"');
      }
      const admission=path.startsWith('/matchmake/');
      const playPath=accounts&&path.startsWith('/play/')?path.slice('/play'.length):null;
      const localHealth=pilot&&localMonitor(req,httpServer.address().port);
      let ctx,pilotAuthorized=false;
      if(!localHealth){
        const access=await inspect(req,admission||!readMethod(req.method));
        if(access.denied){
          if(pilot && path==='/pilot/session' && access.denied[0]===429){
            return inviteFailure(res,req.url,!!family,access.denied);
          }
          return rejectHttp(res,...access.denied);
        }
        if(pilot){
          pilotAuthorized=access.authenticated;
          if (accounts && readMethod(req.method)) {
            const route = appEntry(path, req.url, !!family);
            if (route) { res.writeHead(303, {Location:route}); res.end(); return; }
          }
          if (accounts && path === '/api/pilot/session') {
            if (req.method === 'GET') {
              const {rooms} = accounts.context(req,access.origin);
              res.writeHead(200, {'Content-Type':'application/json', 'Cache-Control':'private, no-store'});
              res.end(JSON.stringify({authenticated:pilotAuthorized,rooms}));
            } else if (req.method === 'POST') {
              const denied = await pilot.login(req,res,access.origin,!!family,true);
              if (denied) rejectHttp(res,...denied);
            } else rejectHttp(res,405,'Method not allowed.');
            return;
          }
          if(accounts&&(admission||path==='/profile'||path==='/join'||path==='/fps/account.css'||path==='/src/fps/account-profile.mjs'||path.startsWith('/api/')||!pilotAuthorized)){
            ctx=accounts.context(req,access.origin);
            ctx.pilotSession=access.session;
            if(await accounts.handle(req,res,path,ctx))return;
          }
          if(req.method==='POST'&&path==='/pilot/session'){
            const denied=await pilot.login(req,res,access.origin,!!family);
            if(denied)inviteFailure(res,req.url,!!family,denied);
            return;
          }
          if(!accounts&&path==='/play/fps/'&&readMethod(req.method)){
            // Older pilot-only installations have no public Solo alias.
            res.writeHead(303,{Location:roomMenuPath('pages')});res.end();return;
          }
          if(playPath){
            if(!readMethod(req.method))return rejectHttp(res,405,'Method not allowed.');
            if(req.headers['transfer-encoding']||Number(req.headers['content-length'])>0)return rejectHttp(res,400,'Unexpected request body.');
            const file=playPath.endsWith('/')?playPath+'index.html':playPath;
            if(!publicFiles.has(file))return rejectHttp(res,404,'Unknown route.');
            // Only the existing public distribution is available under this alias.
            // The private entry, API routes, reservations and sockets keep their own gates.
            const original=req.url;
            req.url=req.url.slice('/play'.length);
            try{for(const handler of handlers)handler.call(httpServer,req,res);}
            finally{req.url=original;}
            return;
          }
          const familyLink=!!family&&path===FAMILY_ROOM_PATH;
          const entry=familyLink||path==='/'||path==='/fps/'||path==='/fps/index.html';
          const redirect=path==='/'||familyLink;
          const scoped=!!ctx?.rooms.length;
          if(entry&&readMethod(req.method)&&(!access.authenticated&&!scoped||redirect)){
            const query=new URL(req.url,'http://local').searchParams;
            const familyEntry=familyLink||!!family&&query.get('family')===FAMILY_ROOM_ALIAS;
            const room=query.get('room'),creating=query.get('intent')==='create';
            const fromPages=query.get('return')==='pages';
            if(!access.authenticated&&!scoped)return showInvite(res,false,room,familyEntry,creating,fromPages);
            if(!access.authenticated&&scoped&&!room&&!familyEntry)return redirectLobby(res,ctx.rooms[0],ctx.rooms[0]===FAMILY_ROOM_ALIAS,false,fromPages);
            return redirectLobby(res,room,familyEntry,creating,fromPages);
          }
          if(!access.authenticated&&!scoped)return rejectHttp(res,401,'Pilot invite required.');
          if(path==='/health')return rejectHttp(res,404,'Unknown route.');
        }
      }
      if(admission){
        const route=admissionRoute.exec(req.url);
        const viaAlias=!!family&&req.url===familyAdmission;
        if(req.method!=='POST'||!route&&!viaAlias)return rejectHttp(res,404,'Unknown matchmaking route.');
        req.body=await readAdmission(req);
        const room=route?.[1]&&[...active].find(r=>r.roomId===route[1]);
        if(route?.[1]&&!room)return rejectHttp(res,404,'Private room not found.');
        const scope=viaAlias||room?.familyRoom?FAMILY_ROOM_ALIAS:room?.roomId;
        const published=accounts?.directory?.publication(room);
        if(published&&!ctx?.publicScopes.includes(scope))return rejectHttp(res,403,'Use authenticated public room admission.');
        if(published&&!accounts.directory.visible(room,accounts.store.userFor(ctx.token,ctx.origin)?.id))return rejectHttp(res,409,'That public room is currently unavailable.');
        const remembered=ctx?.rooms.includes(scope)&&req.body.code==='';
        if(ctx&&!pilotAuthorized&&!ctx.rooms.includes(scope))return rejectHttp(res,403,'This device has no access to that room.');
        if(viaAlias||room?.familyRoom){
          if(!remembered&&!family.acceptsPassword(req.body.code))return rejectHttp(res,403,'Incorrect family room password.');
          try{checkContract(req.body.contract,CONTRACT);}
          catch(error){return rejectHttp(res,409,error.message);}
          if(ctx)req.body.credential=accounts.bind(ctx,res,!remembered);
          let reservation;
          try{reservation=await joinFamily(req.body,room?.roomId);}
          catch(error){
            if(error.code===409||error.code===404)return rejectHttp(res,error.code,error.message);
            return rejectHttp(res,503,'The family room is temporarily unavailable.');
          }
          const body=JSON.stringify(reservation);
          res.writeHead(200,{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)});
          return res.end(body);
        }
        // Colyseus normally checks the room code after reserving a seat, at WS
        // JOIN. Check it here too to avoid spending seats on invalid invites.
        if(!remembered&&room&&!room.acceptsCode(req.body.code))return rejectHttp(res,403,'Incorrect private room code.');
        if(ctx){
          req.body.credential=accounts.bind(ctx,res,!remembered);
          if(published){
            req.body.credential.legacy=false;req.body.credential.publicEpoch=published.epoch;
            req.body.code=room.rememberedProof;
          }else if(remembered)req.body.code=room.rememberedProof;
        }
      }else{
        if(!readMethod(req.method))return rejectHttp(res,405,'Method not allowed.');
        if(req.headers['transfer-encoding']||Number(req.headers['content-length'])>0)return rejectHttp(res,400,'Unexpected request body.');
        const file=path.endsWith('/')?path+'index.html':path;
        if(path!=='/health'&&!publicFiles.has(file))return rejectHttp(res,404,'Unknown route.');
      }
      for(const handler of handlers)handler.call(httpServer,req,res);
    }catch(e){
      if(!res.destroyed&&!res.headersSent)rejectHttp(res,e.status||400,e.status?e.message:'Invalid request.');
    }
  });
  await new Promise((resolve,reject)=>{
    httpServer.once('error',reject);
    httpServer.listen(port,host,()=>{policy=accessPolicy(config,httpServer.address().port);httpServer.off('error',reject);resolve();});
  });
  return {server,httpServer,transport,rooms:active,config,url:`http://${host}:${httpServer.address().port}`,
    close:async()=>{shuttingDown=true;await server.gracefullyShutdown(false);httpServer.closeIdleConnections();accounts?.close();}};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const local=await createLocalServer(configFromEnv(process.env));
  const mode=local.config.pilotInvite?'Invite-only HTTPS pilot':local.config.lan?'Trusted LAN':'Localhost only';
  console.log(`${mode} · up to 10 players (5v5), listening at ${local.url}`);
  let stopping=false;
  for(const signal of ['SIGINT','SIGTERM'])process.on(signal,async()=>{if(stopping)return;stopping=true;await local.close();});
}
