// Run this probe from the checkout being measured. The browser origin must
// serve that same checkout. Test-only state access is provided by ?test.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
const root=pathToFileURL(resolve('.')+'/');
const [kind,mapId,origin]=process.argv.slice(2);
const floor5=mapId==='floor5-prepared';
if(!floor5&&mapId!=='meltem')throw Error('Use floor5-prepared or meltem.');
const fixtures=floor5?[
 [1.66,.25,8.65,-1,0,0],[1.66,.45,8.65,-1,0,0],[1.66,.82,8.65,-1,0,0],
 [1.66,.22,8.8036,-1,0,0],[-27.3,.4,-10.15,0,0,-1],[-28.004,.4,-10.15,0,0,-1],[-27.3,.715,-10.15,0,0,-1],
]:[
 [-35.47018,.63,.95,0,0,1],[-35.41,.7,0,0,-1,0],[-37,1.55,0,-1,0,0],
 [-37,1.55,1.25,-1,0,0],[-37,1.55,1.04,-1,0,0],[-37,1.55,-1.04,-1,0,0],[-37,1.55,-.9,-1,0,0],
];
const rays=fixtures.map(([x,y,z,dx,dy,dz])=>[{x,y,z},{x:dx,y:dy,z:dz}]);
function summarize(values){
 const sorted=[...values].sort((a,b)=>a-b);
 return {p50:sorted[Math.floor(sorted.length*.5)],p95:sorted[Math.floor(sorted.length*.95)],max:sorted.at(-1)};
}
if(kind==='server'){
 const {createHeadlessSimulation}=await import(new URL('server/headless.mjs',root));
 const sim=await createHeadlessSimulation({mapId,controllers:{'analysts-0':'human','counterAnalysts-0':'human'},seed:89,config:{networkSlice:true,mode:'endless',wanderers:false}});
 if(floor5){const {prepareNetworkWorld}=await import(new URL('shared/multiplayer/world.mjs',root));prepareNetworkWorld(sim.game.world);}
 const game=sim.game,inputs=new Map(),rayUs=[],stepMs=[],withShotsMs=[];let checksum=0;
 for(let tick=0;tick<800;tick++){
  const start=performance.now();
  for(let i=0;i<128;i++){const [p,d]=rays[(tick+i)%rays.length];checksum+=game.world.raycast(p,d,35)?.distance||0;}
  const cost=(performance.now()-start)*1000/128,stepStart=performance.now();
  sim.tick(inputs);const step=performance.now()-stepStart,shotStart=performance.now();
  for(const [p,d]of rays)checksum+=game.traceHitscan(game.actors[0],p,d,35).nearest;
  const total=step+(performance.now()-shotStart);
  if(tick>=160){rayUs.push(cost);stepMs.push(step);withShotsMs.push(total);}
 }
 console.log(JSON.stringify({mapId,actors:game.actors.length,rayUs:summarize(rayUs),stepMs:summarize(stepMs),withShotsMs:summarize(withShotsMs),stepsOverBudget:withShotsMs.filter(t=>t>1000/60).length,checksum}));
}else if(kind==='browser'){
 if(!origin)throw Error('Supply the local checkout HTTP origin.');
 const require=createRequire(new URL('frontline/source/tools/dev/package.json',root));
 const {chromium}=require('playwright-core');
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-angle='+(process.env.FPS_NETWORK_ANGLE||'gl-egl'),'--disable-background-timer-throttling','--disable-renderer-backgrounding']});
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:1});
  await page.addInitScript(()=>localStorage.setItem('cartridge-settings',JSON.stringify({graphics:'low',dynamicResolution:false,firefight:false,wanderers:false})));
  await page.goto(origin+'/fps/?test&screen=solo&level='+mapId+'&seed=89');
  await page.waitForFunction(()=>window.__fps?.renderer,null,{timeout:150000});
  const result=await page.evaluate(async({rays,floor5})=>{
   __fps.stopFrameLoop();__fps.start('analysts',{mode:'endless',loadout:'smg'});__fps.render();
   const game=__fps.game,renderer=__fps.renderer;
   Object.assign(game.player,{x:floor5?2.1:-36.4,z:floor5?8.65:.5,y:0,yaw:Math.PI/2,pitch:floor5?-.65:0});__fps.render();
   const intervals=[],frameWork=[],rayUs=[];let previous,checksum=0;
   for(let frame=0;frame<180;frame++){
    const stamp=await new Promise(requestAnimationFrame),start=performance.now();
    for(let i=0;i<112;i++){const [p,d]=rays[(frame+i)%rays.length];checksum+=game.world.raycast(p,d,35)?.distance||0;}
    const rayTime=performance.now()-start;__fps.render();const work=performance.now()-start;
    if(frame>=40){intervals.push(stamp-previous);frameWork.push(work);rayUs.push(rayTime*1000/112);}
    previous=stamp;
   }
   const gl=renderer.renderer.getContext(),extension=gl.getExtension('WEBGL_debug_renderer_info');
   return {intervals,frameWork,rayUs,checksum,actors:game.actors.length,canvas:[gl.drawingBufferWidth,gl.drawingBufferHeight],renderer:gl.getParameter(extension.UNMASKED_RENDERER_WEBGL)};
  },{rays,floor5});
  const {intervals,frameWork,rayUs,...machine}=result;
  console.log(JSON.stringify({mapId,...machine,intervalMs:summarize(intervals),frameWorkMs:summarize(frameWork),rayUs:summarize(rayUs),intervalsOverTwoFrames:intervals.filter(t=>t>1000/30).length}));
 }finally{await browser.close();}
}else throw Error('Use server or browser.');
