// One live Control Zone match, measured while resizing its real touch HUD.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';

const origin=process.env.FPS_TEST_ORIGIN||'http://127.0.0.1:8765';
const out=process.env.CS3_ZONE_OUTPUT||'test-results/mobile-zone-controls';
const old=process.env.CS3_ZONE_BASELINE==='1',css=process.env.CS3_ZONE_STYLE;
const surfaces=[[568,320],[640,320],[667,320],[839,320],[840,320],[841,320],[844,328],[667,360],[667,361],[759,320],[760,320],[761,320]];
const notches={flat:{top:0,right:0,bottom:0,left:0},notch:{top:14,right:24,bottom:15,left:26},
  wide:{top:14,right:44,bottom:15,left:44}};
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
  args:['--ozone-platform=headless','--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--disable-software-rasterizer']});
const report={browser:browser.version(),revision:process.env.CS3_ZONE_REVISION,styleOverride:!!css,baseline:old,cases:[],errors:[]};

function compare(a,b){
  // Positive separation along either axis means that the two hit rectangles are disjoint.
  return Math.max(a.left-b.right,b.left-a.right,a.top-b.bottom,b.top-a.bottom);
}

try{
 const page=await browser.newPage({viewport:{width:667,height:320},screen:{width:667,height:320},
   isMobile:true,hasTouch:true,deviceScaleFactor:1});
 page.on('pageerror',err=>report.errors.push(err.message));
 if(css){
   const content=await readFile(css,'utf8');
   await page.route('**/focus-hud.css*',route=>route.fulfill({body:content,contentType:'text/css'}));
 }
 await page.addInitScript(()=>localStorage.setItem('cartridge-settings',JSON.stringify({graphics:'low',dynamicResolution:false,
   mobileAutoFire:false,volume:0,hudMode:'clean'})));
 await page.goto(origin+'/fps/?test&screen=solo&level=floor5-prepared&seed=42',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__fps||!document.querySelector('#fatal').hidden,null,{timeout:150000});
 assert(await page.locator('#fatal').isHidden());
 Object.assign(report,await page.evaluate(async()=>{
   const f=__fps;f.stopFrameLoop();f.start('analysts',{mode:'endless',firefight:true,loadout:'smg',wanderers:false,botFire:false});
   const g=f.game;g.warmupRemaining=0;g.state.phase='active';g.state.time=10;
   Object.assign(g.player.inventory,{he:1,smoke:1,flash:1});
   // The reviewed short-screen capture looks into Sector H from this Floor 5 location.
   Object.assign(g.player,{x:20,y:0,z:-5.4,onGround:true,vy:0});
   f.step({yaw:-.527404285405954,pitch:-.034},1/60);
   document.addEventListener('pointerdown',e=>{
     window.zoneContact={trusted:e.isTrusted,device:e.pointerType,action:e.target.closest('[data-mobile-action]')?.dataset.mobileAction};
   },{capture:true});
   const {CONTRACT}=await import(new URL('../shared/multiplayer/build.mjs',location.href));
   const gl=f.renderer.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
   return {build:CONTRACT.buildHash,gpu:gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER)};
 }));
 if(process.env.CS3_ZONE_EXPECT)assert.equal(report.build,process.env.CS3_ZONE_EXPECT);
 const cd=await page.context().newCDPSession(page);
 for(const [width,height] of surfaces){
   await page.setViewportSize({width,height});
   for(const [insetName,insets] of Object.entries(notches)){
     const headerEdge=width>=759&&width<=761;
     if(headerEdge&&insetName!=='wide')continue;
     await cd.send('Emulation.setSafeAreaInsetsOverride',{insets});
     await page.evaluate(()=>new Promise(done=>requestAnimationFrame(done)));
     if(await page.locator('#resume').isVisible())await page.locator('#resume').tap();
     for(const autoFire of headerEdge?[false]:[false,true]){
       await page.evaluate(auto=>{
         const f=__fps;f.settings.mobileAutoFire=auto;f.mobile.setAutoFire(auto);f.step(null,1/60);
       },autoFire);
       const row=await page.evaluate(()=>{
         const box=el=>{const {left,top,right,bottom}=el.getBoundingClientRect();return {left,top,right,bottom};};
         const card=document.querySelector('#control-card'),score=document.querySelector('#control-score');
         const controls={};
         for(const el of document.querySelectorAll('#mobile-controls button')){
           if(!el.getClientRects().length)continue;
           const id=el.dataset.mobileAction||el.id||(el.hasAttribute('data-tactical-aim')?'aim':null);
           if(!id)continue;
           const r=box(el),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);
           controls[id]={...r,hittable:el.contains(hit)};
         }
         const strip=document.querySelector('#hud .top-hud');
         const titles={};
         for(const id of ['score-a','alive-a','round-label','timer','score-ca','alive-ca']){
           const el=document.getElementById(id),range=document.createRange();range.selectNodeContents(el);
           titles[id]={text:el.textContent,glyphs:box(range),slot:box(el),cell:box(el.closest('.score,.round-clock'))};
         }
         const zoneText={};
         for(const id of ['control-name','control-state','control-clock','control-score']){
           const el=document.getElementById(id),range=document.createRange();range.selectNodeContents(el);
           zoneText[id]={text:el.textContent,glyphs:box(range)};
         }
         return {viewport:[innerWidth,innerHeight],card:box(card),zoneText,score:box(score),scoreText:score.textContent,
           strip:box(strip),titles,map:box(document.querySelector('#hud .map-panel')),
           reticle:box(document.querySelector('#crosshair')),controls,
           stock:document.querySelector('.grenade-stock').textContent,weapon:__fps.game.player.weapon};
       });
       Object.assign(row,{width,height,autoFire,insetName,insets});
       report.cases.push(row);
       assert.deepEqual(row.viewport,[width,height]);
       assert(row.card.right>row.card.left&&row.scoreText.includes('CA')&&row.controls.grenade&&row.controls.aim);
       assert.equal(!!row.controls.fire,old ? !autoFire : true);
       const type=row.controls.grenadeType;
       row.clearance={card:compare(type,row.card),score:compare(type,row.score)};
       for(const [id,bounds] of Object.entries(row.controls)){
         assert(bounds.hittable,id+' center hit '+JSON.stringify({width,height,autoFire,insetName}));
         if(id!=='grenadeType')row.clearance[id]=compare(type,bounds);
       }
       row.headerClearance={more:compare(row.strip,row.controls['mobile-more']),pause:compare(row.strip,row.controls.pause),
         firstScoreToMore:compare(row.titles['score-a'].glyphs,row.controls['mobile-more'])};
       const pairs=Object.entries(row.controls);
       const separations=[];
       for(let i=0;i<pairs.length;i++){
         const [id,button]=pairs[i];
         for(const [name,box] of [['score strip',row.strip],['zone',row.card],['map',row.map],['reticle',row.reticle],...pairs.slice(i+1)]){
           separations.push({id,name,gap:compare(button,box)});
         }
       }
       const regions=Object.entries({card:row.card,strip:row.strip,map:row.map,reticle:row.reticle});
       row.regionClearance={};
       for(let i=0;i<regions.length;i++)for(const [name,box] of regions.slice(i+1)){
         const [id,other]=regions[i];row.regionClearance[id+'/'+name]=compare(other,box);
       }
       row.closest=separations.sort((a,b)=>a.gap-b.gap)[0];
       if(!old){
         assert(row.closest.gap>=3.9,'HUD clearance '+JSON.stringify({width,height,insetName,autoFire,...row.closest}));
         for(const [name,gap] of Object.entries(row.regionClearance))assert(gap>=3.9,'HUD regions '+JSON.stringify({name,gap,width,height,insetName}));
         const zoneLines=Object.values(row.zoneText);
         for(let i=0;i<zoneLines.length;i++){
           const {text,glyphs}=zoneLines[i];
           assert(text&&glyphs.left>=row.card.left&&glyphs.right<=row.card.right&&glyphs.top>=row.card.top&&glyphs.bottom<=row.card.bottom,'Full zone text: '+text);
           for(const other of zoneLines.slice(i+1))assert(compare(glyphs,other.glyphs)>=0,'Separate zone labels '+text+' / '+other.text);
         }
         assert.match(row.titles['round-label'].text,/ENDLESS ACTION/);
         for(const [id,{glyphs,slot,cell}] of Object.entries(row.titles)){
           assert(glyphs.right>glyphs.left&&glyphs.bottom>glyphs.top,id+' glyphs visible');
           for(const bound of [slot,cell,row.strip])assert(glyphs.left>=bound.left-.5&&glyphs.right<=bound.right+.5,
             'Full '+id+' text fits '+JSON.stringify({width,height,insetName,glyphs,bound}));
           assert(glyphs.top>=cell.top-.5&&glyphs.bottom<=cell.bottom+.5,id+' fits the height of its cell');
           for(const [name,button] of pairs)assert(compare(glyphs,button)>=3.9,id+' visible around '+name);
         }
       }
       assert(type.left>=insets.left&&type.right<=width-insets.right&&type.top>=insets.top);
       await page.touchscreen.tap((type.left+type.right)/2,(type.top+type.bottom)/2);
       row.tap=await page.evaluate(()=>{
         __fps.step(null,1/60);return {contact:window.zoneContact,stock:document.querySelector('.grenade-stock').textContent,weapon:__fps.game.player.weapon};
       });
       assert.deepEqual(row.tap.contact,{trusted:true,device:'touch',action:'grenadeType'});
       assert.notEqual(row.tap.stock,row.stock);assert.equal(row.tap.weapon,row.weapon);
       if(!old)for(const [id,gap] of Object.entries(row.clearance))assert(gap>=3.9,id+' clearance '+JSON.stringify({width,height,autoFire,insetName,gap}));
       if(!autoFire&&((width===667&&height===320&&insetName==='flat')||(width===568&&insetName!=='flat'))){
         await page.screenshot({path:join(out,'zone-'+width+'x'+height+'-'+insetName+'.jpg'),type:'jpeg',quality:90});
       }
     }
   }
 }
 // Verify a legacy-sized custom control through the existing saved-layout renderer.
 await page.setViewportSize({width:667,height:320});
 await cd.send('Emulation.setSafeAreaInsetsOverride',{insets:notches.flat});
 if(await page.locator('#resume').isVisible())await page.locator('#resume').tap();
 report.custom=await page.evaluate(async()=>{
   const f=__fps,layout={grenadeType:{x:.81,y:.23,size:50,opacity:.75}};
   const {applyTouchLayout}=await import(new URL('../src/fps/mobile-layout.mjs',location.href));
   f.settings.touchLayout=layout;applyTouchLayout(f.mobile.root,layout);
   f.settings.mobileAutoFire=false;f.mobile.setAutoFire(false);f.step(null,1/60);
   const el=document.querySelector('[data-mobile-action=grenadeType]'),r=el.getBoundingClientRect();
   return {saved:layout.grenadeType,center:[r.x+r.width/2,r.y+r.height/2],size:[r.width,r.height],opacity:getComputedStyle(el).opacity};
 });
 assert(Math.abs(report.custom.center[0]-667*.81)<.1&&Math.abs(report.custom.center[1]-320*.23)<.1);
 assert.deepEqual(report.custom.size,[50,50]);assert.equal(report.custom.opacity,'0.75');
 await page.touchscreen.tap(...report.custom.center);
 assert.deepEqual(await page.evaluate(()=>window.zoneContact),{trusted:true,device:'touch',action:'grenadeType'});
 // The adjacent controls still affect the ordinary rifle through their real inputs.
 const aim=page.locator('[data-tactical-aim]'),fire=page.locator('[data-mobile-action=fire]');
 await aim.tap();assert(await page.evaluate(()=>__fps.tactical.wanted));
 await aim.tap();assert(!(await page.evaluate(()=>__fps.tactical.wanted)));
 const before=await page.evaluate(()=>__fps.game.item().ammo);
 await fire.tap();const after=await page.evaluate(()=>{__fps.step(null,1/60);return __fps.game.item().ammo;});
 assert.equal(after,before-1);report.neighbors={aimToggled:true,manualFire:{before,after}};
 await cd.detach();
 if(old){
   assert(report.cases.some(row=>row.width===667&&row.height===320&&row.clearance.score<0),'Reproduced TYPE over the sector score');
   assert(report.cases.some(row=>row.width===568&&row.headerClearance.firstScoreToMore<0),'Reproduced MORE over the Analysts score');
 }
 assert.deepEqual(report.errors,[]);
 console.log(report.cases.length+' real TYPE presses, scoped to Control Zone HUD geometry.');
}finally{
 await writeFile(join(out,'measurements.json'),JSON.stringify(report,null,2)+'\n');
 await browser.close();
}
