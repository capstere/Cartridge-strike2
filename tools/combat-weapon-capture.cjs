#!/usr/bin/env node
// A matched visibility target is rendered twice, with and without the real
// viewmodel. Geometry, optics, arms, projection and action poses run in WebGL.
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE || '../frontline/source/tools/dev/node_modules/playwright-core');
const root=path.resolve(process.env.WEAPON_ROOT||'.');
const out=path.resolve(process.env.WEAPON_OUT||'test-results/combat-models');
const mode=process.env.WEAPON_SOURCE||'candidate';
const families={smg:'mp5',cr4:'m4',ar47:'ak47',p9:'m9',p12:'usp',shotgun:'m1014',sniper:'l96'};
const ids=(process.env.WEAPON_IDS||Object.keys(families).join(',')).split(',');
const size=(process.env.WEAPON_SIZE||'768x432').split('x').map(Number);
const scale=Number(process.env.WEAPON_SCALE||1);
const distance=Number(process.env.WEAPON_DISTANCE||8);
const states=(process.env.WEAPON_STATES||'hip,transition,ads,reload').split(',');
const fixture='<!doctype html><meta charset=utf-8><link rel=stylesheet href=/fps/style.css><script type=importmap>{"imports":{"three":"/vendor/three/three.module.js"}}</script>';
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css'};
async function main(){
 const server=http.createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://127.0.0.1'),file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
   if(file===root+'/fixture'){res.writeHead(200,{'Content-Type':'text/html'}).end(fixture);return;}
   if(!file.startsWith(root+'/')){res.writeHead(404).end();return;}
   const b=await fs.readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(b);
  }catch{res.writeHead(404).end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:process.env.WEAPON_SOFTWARE==='1',
  args:['--use-angle=gl-egl','--ozone-platform=wayland','--ignore-gpu-blocklist','--disable-dev-shm-usage']});
 try{
  await fs.mkdir(out,{recursive:true});
  const page=await browser.newPage({viewport:{width:size[0],height:size[1]},bypassCSP:true});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
  await page.addInitScript(()=>{localStorage.setItem('dc_settings',JSON.stringify({quality:'medium',sv:7,dynres:false,eco:false}));});
  await page.goto(origin+(mode==='donor'?'/frontline/index.html':'/fixture'));
  if(mode==='donor')await page.waitForFunction(()=>typeof MATCH!=='undefined'&&MATCH.state==='menu',null,{timeout:100000});
  const metadata=await page.evaluate(async({mode,size,scale,distance})=>{
   const T=mode==='donor'?THREE:await import('/vendor/three/three.module.js');
   const modelApi=mode==='donor'?null:await import('/src/fps/models.mjs');
   let scope;
   if(mode==='donor'){
     window.requestAnimationFrame=()=>0;
     scope=document.getElementById('scope');document.body.append(scope);
   }else{
     const {TacticalControls}=await import('/src/fps/tactical-controls.mjs');
     scope=new TacticalControls({mobile:{},settings:{},getGame:()=>null,getModal:()=>null}).scope;
   }
   scope.style.zIndex='2147483642';
   const specs=mode==='donor'?{}:(await import('/src/fps/config.mjs')).WEAPONS;
   const gpu=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
   gpu.setPixelRatio(scale);gpu.setSize(...size);gpu.autoClear=false;
   gpu.domElement.style.cssText='position:fixed;inset:0;z-index:2147483641;width:100%;height:100%';
   document.body.append(gpu.domElement);
   const env=new T.Scene(),cameraWorld=new T.PerspectiveCamera(54,size[0]/size[1],.01,70);
   env.background=new T.Color(0x84939e);
   function box(w,h,d,x,y,z,color){
    const object=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color}));
    object.position.set(x,y,z);env.add(object);return object;
   }
   box(25,1,25,0,-1.55,-6,0x59666e);
   for(let i=-5;i<=5;i++)box(.012,6,.01,i,1,-distance-.1,0x627783);
   for(let i=-2;i<=4;i++)box(15,.012,.01,0,i,-distance-.1,0x627783);
   const firstTarget=env.children.length;
   box(.22,.25,.19,0,.03,-distance,0xf4c757);box(.45,.55,.18,0,-.38,-distance,0xf4c757);
   for(const side of [-1,1]){box(.12,.48,.16,side*.28,-.38,-distance,0xf4c757);box(.15,.55,.17,side*.13,-.90,-distance,0xf4c757);}
   const target=env.children.slice(firstTarget);
   const vm=mode==='donor'?vmScene:new T.Scene();
   const cam=mode==='donor'?vmCamera:new T.PerspectiveCamera(60,size[0]/size[1],.01,6);
   // Replicate the shipped CS3 view pass's lighting on the inspection bench.
   if(mode!=='donor'){vm.add(new T.HemisphereLight(0xe2eff7,0x6c665b,1.45));const l=new T.DirectionalLight(0xffe7c8,2.1);l.position.set(-1,2,1);vm.add(l);}
   const gl=gpu.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
   const rgba=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
   const withoutTarget=new Uint8Array(rgba.length),withTarget=new Uint8Array(rgba.length);
   const read=pixels=>gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   function changed(first,second,index){
     return Math.max(Math.abs(first[index]-second[index]),Math.abs(first[index+1]-second[index+1]),Math.abs(first[index+2]-second[index+2]));
   }
   let model=null,previous=null;
   window.capture=({id,donor,state})=>{
    const amount=state==='ads'||['red','holo','acog'].includes(state)?1:state==='transition'?.55:0;
    const attachments=['red','holo','acog'].includes(state)?[state]:[];
    const reloading=['reload','empty','shell','shellStart','shellEnd'].includes(state), shot=state==='shot'||state==='bolt', key=id+attachments;
    const action=id==='shotgun'&&reloading?(['shellStart','shellEnd'].includes(state)?state:'shell'):'reload';
    const fraction=action==='shell'?.79:state==='empty'?.76:.43;
    const scoped=id==='sniper'&&state==='ads';scope.hidden=!scoped;scope.style.display=scoped?'block':'none';
    let buildMs=0,newModel=false;
    const w=specs[id]||{},duration=action==='shell'?.46:action==='shellStart'?.32:action==='shellEnd'?.3:state==='empty'?w.reloadEmpty||2:w.reload||2,start=4,at=start+(reloading?fraction*duration:1);
    cameraWorld.fov=74+(54-74)*amount;cameraWorld.updateProjectionMatrix();cam.aspect=size[0]/size[1];
    if(mode==='donor'){
      MATCH.state="capture";VM.root.visible=true;VM.knifeRig.visible=false;VM.nadeRig.visible=false;
      const d=weaponDef(donor,attachments,null);vmEquip(d);VM.holder.visible=true;VM.lower=VM.lowerTarget=VM.sling=0;VM.action=null;VM.actFade=false;VM.actK=0;VM.farK=0;VM.lastAct='';
      VM.popO.fill(0);VM.popV.fill(0);VM.chocO.fill(0);VM.chocV.fill(0);for(const k in VM.rec)VM.rec[k]=0;
      cam.position.set(0,0,0);cam.rotation.set(0,0,0);
      const s={ads:amount===1,sprint:false,speed:0,grounded:true,crouch:false,empty:state==='empty',lat:0,fwd:0,fire:false,wall:0,slide:0};
      for(let i=0;i<55;i++)updateViewmodel(1/30,s);
      if(reloading||state==='bolt'){
        const name=state==='bolt'?'bolt':action,seconds=state==='bolt'?.93:action==='reload'?(state==='empty'?d.reloadEmpty||d.reload:d.reload):duration;
        vmStartAction(name,seconds,{empty:state==='empty'||name==='shellEnd'});VM.farK=1;
        VM.actionT=(name==='bolt'?.44:seconds*fraction)-.0006;
      }
      if(state==='shot')vmKick(d,false);
      s.ads=amount>.5;VM.ads=amount;updateViewmodel(.0005,s);
      VM.popO.fill(0);VM.popV.fill(0);VM.chocO.fill(0);VM.chocV.fill(0);updateViewmodel(.0005,s);
      cam.fov=vmFovAt(VM.fovHip,amount);
    }else{
      if(previous!==key){if(model){modelApi.releaseWeaponFittings(model);vm.remove(model);}const t=performance.now();model=modelApi.makeWeapon(id,{attachments});buildMs=performance.now()-t;newModel=true;vm.add(model);previous=key;}
      const item={id,ammo:state==='empty'?0:4,reserve:20,attachments};
      const phase=reloading?(action==='reload'?(fraction<.60?'magazine':'seated'):action):'';
      const a={id:'probe',weapon:id,isPlayer:true,alive:true,onGround:true,aimAmount:amount,moving:0,distanceWalked:0,inventory:{[specs[id].slot]:item},
       reloadUntil:reloading?(action==='shell'?start+duration+.76:start+duration):0,reloadStartedAt:action==='shell'?start-.32:start,
       reloadDuration:action==='shell'?duration+.76+.32:duration,reloadEmpty:state==='empty'||action==='shellEnd',
       reloadPhase:phase,reloadPhaseAt:start,reloadPhaseDuration:action==='reload'?duration*.6:duration};
      const age=state==='bolt'?.56:.04;a.boltUntil=state==='bolt'?at-age+1.05:0;
      for(let i=0;i<2;i++)modelApi.animateWeapon(model,a,at+i*.00001,.016,{shotAt:shot?at-age:-Infinity});
      cam.fov=model.userData.donorKey?58+((model.userData.aimViewFov||44)-58)*amount:60;
      model.visible=!(id==='sniper'&&amount>.92);
    }
    cam.updateProjectionMatrix();
    gpu.info.autoReset=false;gpu.info.reset();
    for(const node of target)node.visible=false;gpu.clear();gpu.render(env,cameraWorld);read(withoutTarget);
    for(const node of target)node.visible=true;gpu.clear();gpu.render(env,cameraWorld);read(withTarget);
    const calls=gpu.info.render.calls,tris=gpu.info.render.triangles;
    gpu.clearDepth();gpu.render(vm,cam);read(rgba);
    let total=0,visible=0;
    for(let i=0;i<rgba.length;i+=4){
      if(changed(withTarget,withoutTarget,i)<8)continue;
      total++;if(changed(withTarget,rgba,i)<=2)visible++;
    }
    return {state,action:reloading?action:null,visible:scoped?null:visible,target:total,fraction:scoped?null:visible/total,
      draws:gpu.info.render.calls-calls,triangles:gpu.info.render.triangles-tris,
      buildMs:newModel?buildMs:null,depth:model?.userData.adsDepth,viewFov:cam.fov,jpeg:gpu.domElement.toDataURL('image/jpeg',.91).split(',')[1]};
   };
   return {engine:T.REVISION,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
  },{mode,size,scale,distance});
  const report={source:mode,size,scale,distance,metadata,browser:browser.version(),poses:[]};
  for(const id of ids)for(const state of states){
   if(['red','holo','acog'].includes(state)&&((['p9','p12'].includes(id)&&state!=='red')||(id==='shotgun'&&state==='acog')||id==='sniper'))continue;
   if(state==='bolt'&&id!=='sniper'||['shellStart','shell','shellEnd'].includes(state)&&id!=='shotgun')continue;
   const {jpeg,...result}=await page.evaluate(args=>window.capture(args),{id,donor:families[id],state});
   assert(result.target>0&&result.visible<=result.target);if(state!=="ads"||id!=="sniper")assert(result.draws>0,id+" missing "+state+" geometry");const frameFile=path.join(out,id+'-'+state+'.jpg');
   if(id==='sniper'&&state==='ads')await page.screenshot({path:frameFile,quality:90});
   else await fs.writeFile(frameFile,Buffer.from(jpeg,'base64'));
   report.poses.push({id,...result});
  }
  report.errors=errors;await fs.writeFile(path.join(out,'observations.json'),JSON.stringify(report,null,2)+'\n');
  console.log(mode,metadata,report.poses.length,errors);
 }finally{await browser.close();await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
