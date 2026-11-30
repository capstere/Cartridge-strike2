// Run the same rendered Floor 5 fixture against two isolated static roots.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';

const {MODEL_BASE_ORIGIN,MODEL_CANDIDATE_ORIGIN,MODEL_EVIDENCE_DIR,CHROMIUM_PATH}=process.env;
assert(MODEL_BASE_ORIGIN && MODEL_CANDIDATE_ORIGIN && MODEL_EVIDENCE_DIR && CHROMIUM_PATH);
await mkdir(MODEL_EVIDENCE_DIR,{recursive:true});
const ordered=['baseline','candidate','candidate','baseline','baseline','candidate'];
const output=join(MODEL_EVIDENCE_DIR,'comparison.json');
const runs=process.env.MODEL_RESUME==='1'?JSON.parse(await readFile(output,'utf8')):[];
assert(runs.length<=ordered.length && runs.every((run,index)=>run.build===ordered[index]));
for(const [index,build] of ordered.entries()){
 if(index<runs.length)continue;
 const root=build==='baseline'?MODEL_BASE_ORIGIN:MODEL_CANDIDATE_ORIGIN;
 const headed=process.env.FPS_NETWORK_HEADED==='1';
 const browser=await chromium.launch({executablePath:CHROMIUM_PATH,headless:!headed,
  args:[headed?'--ozone-platform=wayland':'--ozone-platform=headless','--use-gl=angle','--use-angle=gl-egl',
   '--enable-gpu','--disable-software-rasterizer','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage({viewport:{width:1000,height:660},deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
  page.setDefaultTimeout(90000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
   performance.setResourceTimingBufferSize(2000);
   localStorage.setItem('cartridge-settings',JSON.stringify({mode:'ffa',graphics:'low',volume:0,reducedMotion:true,
    wanderers:false,firefight:false,mobileAutoFire:false,dynamicResolution:false}));
  });
  await page.goto(root+'/fps/?screen=main&test=1&seed=42',{waitUntil:'domcontentloaded'});
  await page.locator('#lobby-stage.is-ready').waitFor();
  const lobbyReadyMs=await page.evaluate(()=>performance.now());
  if(index<2) await page.screenshot({path:join(MODEL_EVIDENCE_DIR,build+'-menu.png')});
  await page.locator('[data-go=play]:visible').click();
  await page.locator('[data-go=solo]:visible').click();
  assert.equal(await page.locator('#game-mode').inputValue(),'ffa');
  await page.locator('#start').click();
  if(await page.locator('#csl-deploy').count()) await page.locator('#csl-deploy').click();
  await page.waitForFunction(()=>window.__fps?.game.player && document.querySelector('#cs-loading').hidden);
  const result=await page.evaluate(async()=>{
   const fps=window.__fps,{game,renderer,world}=fps,gpu=renderer.renderer;
   fps.stopFrameLoop();
   const {createAuthoredAvatar,disposeAvatar} = await import('../src/fps/character-library.mjs?v=6.1.2');
   const requests=performance.getEntriesByType('resource').filter(e=>/\.glb(?:\.gz)?(?:\?|$)/.test(e.name))
    .map(e=>({file:new URL(e.name).pathname,bytes:e.encodedBodySize,transfer:e.transferSize}));
   const gl=gpu.getContext(),gpuInfo=gl.getExtension('WEBGL_debug_renderer_info');
   const avatarModels=[...renderer.actors.values()].map(m=>m.userData.avatar);
   const activeOperators=avatarModels.filter(a=>!a.isHostage);
   const rolePatches=new Set(),shoeGeometry=new Set(),operatorMaterials=new Set();
   for(const a of activeOperators){
    for(const shoe of a.shoes)shoeGeometry.add(shoe.geometry);
    for(const mesh of a.meshes)if(mesh.name.startsWith('shoe-upper-'))shoeGeometry.add(mesh.geometry);
    const patch=a.root.getObjectByName('chest-role-patch');
    rolePatches.add(patch.material.map.source);
    for(const m of a.materials.values())operatorMaterials.add(m);
   }
   const avatarBatches=[];
   for(let repeat=0;repeat<5;repeat++){
    const start=performance.now(),avatars=[];
    for(let i=0;i<10;i++) avatars.push(createAuthoredAvatar(i<5?'analysts':'counterAnalysts','fixture-'+i,false,
     {gender:i%3===0?'female':'male',ignoreOverrides:true}));
    avatarBatches.push(performance.now()-start);
    avatars.forEach(disposeAvatar);
   }

   // Put the mounted roster in one ordinary Floor 5 sightline. The camera,
   // world and weapons are real and every repeat uses the same actor positions.
   game.pause(false);game.state.phase='active';game.state.zombies=[];game.state.wanderers=[];
   const player=game.player,actors=game.actors.filter(a=>a!==player).slice(0,9);
   const starts=[{x:36.9236,z:14.27635},{x:player.x,z:player.z}];
   for(const room of [...(world.data.rooms||[]),...(world.data.corridors||[])]){
    if(!room.polygon?.length)continue;
    const centre=room.polygon.reduce((p,v)=>({x:p.x+v[0],z:p.z+v[1]}),{x:0,z:0});
    starts.push({x:centre.x/room.polygon.length,z:centre.z/room.polygon.length});
   }
   const grid=actors.map((_,i)=>[i%3-1,Math.floor(i/3)]);
   let fixture;
   search:for(const start of starts)for(let i=0;i<16;i++){
    const yaw=i*Math.PI/8,sin=Math.sin(yaw),cos=Math.cos(yaw);
    const slots=grid.map(([side,row])=>({x:start.x+side*.59*cos-(2.75+row*.67)*sin,
     z:start.z-side*.59*sin-(2.75+row*.67)*cos}));
    if(!world.canOccupy(start.x,start.z,.22,1.7)||!slots.every(p=>world.canOccupy(p.x,p.z,.21,1.7)
     &&world.segmentClear({...start,y:1.45},{...p,y:1.3},{vision:false})))continue;
    fixture={start,yaw,slots};
    break search;
   }
   if(!fixture)throw Error('No visible Floor 5 roster layout');
   Object.assign(player,{...fixture.start,y:0,yaw:fixture.yaw,pitch:-.12,weapon:'smg'});
   actors.forEach((actor,index)=>Object.assign(actor,{...fixture.slots[index],y:0,yaw:fixture.yaw+Math.PI,
    moving:0,alive:true,crouching:index>2,weapon:index%2?'ar47':'smg'}));
   const samples=[];
   for(let i=0;i<109;i++){
    const frameAt=await new Promise(requestAnimationFrame);
    const start=performance.now();
    game.state.time+=1/60;
    renderer.render(game,player,1/60);
    const submitMs=performance.now()-start;
    samples.push({frameAt,submitMs,calls:gpu.info.render.calls,triangles:gpu.info.render.triangles,
     posedActors:renderer.stats.posedActors});
   }
   const capture=gpu.domElement.toDataURL('image/png');
   return {requests,avatarBatches,roster:{operators:activeOperators.length,shoeGeometries:shoeGeometry.size,
    patchSources:rolePatches.size,materials:operatorMaterials.size},gpuObjects:{...gpu.info.memory},fixture,
    frames:samples.slice(19).map((s,i)=>({...s,frameMs:s.frameAt-samples[i+18].frameAt})),
    gpu:gl.getParameter(gpuInfo?.UNMASKED_RENDERER_WEBGL||gl.RENDERER),browser:navigator.userAgent,capture};
  });
  assert.deepEqual(errors,[]);
  assert(result.frames.every(frame=>frame.posedActors>=6),JSON.stringify(result.frames[0]));
  const {capture,...reported}=result;
  if(index<2) await writeFile(join(MODEL_EVIDENCE_DIR,build+'-floor5.png'),Buffer.from(capture.split(',')[1],'base64'));
  runs.push({build,lobbyReadyMs,...reported});
  await writeFile(output,JSON.stringify(runs,null,2)+'\n');
  console.log(JSON.stringify({build,lobbyReadyMs,avatarBatches:result.avatarBatches,roster:result.roster,gpu:result.gpu}));
 }finally{await browser.close();}
}
