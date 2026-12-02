#!/usr/bin/env node
// A real authored opponent, production cameras, HUD, shot ray and input path in Solo.
// Local input uses CDP touch contacts and the browser's standard Gamepad API fixture.
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'../frontline/source/tools/dev/node_modules/playwright-core');
const assert=require('node:assert/strict');
const {mkdir,writeFile}=require('node:fs/promises');
const path=require('node:path');
const origin=process.env.FPS_TEST_ORIGIN||'http://127.0.0.1:18875';
const out=path.resolve(process.env.WEAPON_OUT||'test-results/combat-match');
const baseline=process.env.WEAPON_SOURCE==='before';
async function main(){
 await mkdir(out,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:false,
   args:['--ozone-platform=wayland','--use-angle=gl-egl','--ignore-gpu-blocklist','--disable-dev-shm-usage']});
 const report={browser:browser.version(),baseline,scenes:[]};
 try{
  for(const mobile of [false,true]){
   const viewport=mobile?{width:844,height:390}:{width:1120,height:630};
   const page=await browser.newPage({viewport,screen:viewport,deviceScaleFactor:1,hasTouch:mobile,isMobile:mobile});
   const result={mobile,viewport,ids:[],errors:[]};report.scenes.push(result);page.on('pageerror',e=>result.errors.push(e.message));
   await page.addInitScript(mobile=>{localStorage.setItem('cartridge-settings',JSON.stringify({graphics:'low',dynamicResolution:false,autoReload:false,mobileAutoFire:false,volume:0,fieldOfView:76,reducedMotion:mobile}));},mobile);
   await page.goto(origin+(process.env.FPS_TEST_PATH||'/fps/')+'?test&screen=solo&seed=42',{waitUntil:'domcontentloaded'});
   await Promise.race([page.waitForFunction(()=>window.__fps||!document.querySelector('#fatal').hidden,null,{timeout:90000}),
     page.waitForEvent('pageerror',{timeout:90000}).then(e=>{throw Error(e.stack||e.message);})]);
   assert(await page.locator('#fatal').isHidden());
   const prepareEncounter=()=>page.evaluate(async()=>{
    const f=__fps;f.stopFrameLoop();f.start('analysts',{mode:'endless',firefight:true,loadout:'smg',wanderers:false,botFire:false});
    const g=f.game,p=g.player;g.state.phase='active';g.warmupRemaining=0;g.state.time=10;
    const {WEAPONS}=await import(new URL('../src/fps/config.mjs',location.href)),{direction,eye}=await import(new URL('../src/fps/game.mjs',location.href));
    const enemy=g.actors.find(a=>a.team!==p.team);
    for(const a of g.actors){a.bot=null;a.spawnProtectedUntil=0;if(a!==enemy&&a!==p){a.x+=1000;a.z+=1000;}}
    const points=[[20,-5.4],[p.x,p.z],[0,0]];let encounter;
    for(const [x,z] of points){
      Object.assign(p,{x,z,y:0});
      for(const dist of [8,6,5]){for(const yaw of Array.from({length:48},(_,i)=>-2.36+i*Math.PI/24)){
        const dir=direction(yaw),pitch=-.034;
        Object.assign(enemy,{x:x+dir.x*dist,y:0,z:z+dir.z*dist,yaw:yaw+Math.PI,height:p.height,hp:100,alive:true});
        Object.assign(p,{yaw,pitch});if(g.reticleTarget(p,yaw,pitch)?.id===enemy.id){encounter={x,z,yaw,pitch,dist,enemy:enemy.id};break;}
      }if(encounter)break;}if(encounter)break;
    }
    if(!encounter)throw Error('No clear encounter at the specified positions');
    const gpu=f.renderer.renderer.getContext(),ext=gpu.getExtension('WEBGL_debug_renderer_info');
    window.modelMatch={p,g,f,encounter,enemy,WEAPONS};
    const {CONTRACT}=await import(new URL('../shared/multiplayer/build.mjs',location.href));
    return {build:CONTRACT.buildHash,map:f.world.project.name,encounter,eye:eye(p),gpu:ext?gpu.getParameter(ext.UNMASKED_RENDERER_WEBGL):gpu.getParameter(gpu.RENDERER),buffer:[gpu.drawingBufferWidth,gpu.drawingBufferHeight]};
   });
   for(const id of ['smg','cr4','ar47','p9','p12','shotgun','sniper']){
    const scene=await prepareEncounter();
    if(result.match)assert.deepEqual(scene.encounter,result.match.encounter);
    else result.match=scene;
    const data=await page.evaluate(id=>{
      const {p,g,f,encounter:e,enemy,WEAPONS}=modelMatch,w=WEAPONS[id];
      Object.assign(enemy,{alive:true,hp:100,armor:0,spawnProtectedUntil:0});
      p.inventory[w.slot]=g.weaponItem(id);if(!g.select(id))throw Error('selection '+id);
      g.state.time+=1;Object.assign(p,{yaw:e.yaw,pitch:e.pitch});f.step({yaw:e.yaw,pitch:e.pitch},0);
      f.tactical.update(0);if(!f.tactical.setAim(true))throw Error('no aim in '+f.modal+' '+g.phase);
      for(let i=0;i<42;i++){f.tactical.update(1/30);g.update(1/30,{aim:true,yaw:e.yaw,pitch:e.pitch});}
      f.render();f.render();const target=g.reticleTarget(p,p.yaw,p.pitch);
      const gl=f.renderer.renderer.getContext();gl.finish();
      return {id,target:target?.id,enemy:enemy.id,shown:f.renderer.weaponModel.userData.id,zoom:f.renderer.camera.fov,
        viewFov:f.renderer.viewCamera.fov,gunCentreX:f.renderer.weaponModel.position.x,scope:!f.tactical.scope.hidden,hidden:f.renderer.weaponModel.visible===false};
    },id);assert.equal(data.target,data.enemy);assert.equal(data.shown,id);assert.equal(data.scope,id==='sniper');if(!baseline&&id!=='sniper')assert(Math.abs(data.gunCentreX)<.001,id+' gun off axis '+data.gunCentreX);result.ids.push(data);
    await page.screenshot({path:path.join(out,(mobile?'phone':'desktop')+'-'+id+'.jpg'),quality:90});
    if(id!=='sniper'){
      data.shot=await page.evaluate(()=>{const {p,g,f,encounter:e,enemy}=modelMatch;const hp=enemy.hp,ammo=g.item().ammo;
        f.step({yaw:e.yaw,pitch:e.pitch,aim:true,fire:true},1/60);return {spent:ammo-g.item().ammo,damage:hp-enemy.hp};});
      assert.equal(data.shot.spent,1,id+' fire');assert(data.shot.damage>0,id+' authoritative target not hit');
    }
   }
   if(!baseline){
    if(mobile){
      const b=page.locator('[data-mobile-action="run"]');await b.waitFor({state:'visible',timeout:4000});
      const box=await b.boundingBox(),point={x:box.x+box.width/2,y:box.y+box.height/2,id:4};
      const hit=await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.closest('[data-mobile-action]')?.dataset.mobileAction,point);assert.equal(hit,'run');
      const cdp=await page.context().newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
      const read=()=>page.evaluate(()=>{const f=__fps,i=f.input(.25);return {steady:f.mobile.state.steady,sprint:i.sprint,forward:i.forward,breath:f.tactical.breath,caption:f.tactical.scopeLabel.textContent,aria:f.mobile.runControl.getAttribute('aria-pressed')};});
      const held=await read();assert(held.steady&&held.aria==='true'&&held.caption==='Steady'&&!held.sprint&&held.forward===0&&held.breath<1);
      await page.screenshot({path:path.join(out,'phone-held-scope.jpg'),quality:90});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});const released=await read();assert(!released.steady&&released.breath>held.breath);
      result.touch={hit,held,released};await cdp.detach();
    }else{
      result.pad=await page.evaluate(()=>{
       const f=__fps,pad={id:'Standard test controller',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
       Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});f.input(.01);
       const press=(i,on)=>{pad.buttons[i]={pressed:on,value:on?1:0};};
       press(6,true);press(10,true);const held=f.input(.25),breath=f.tactical.breath,caption=f.tactical.scopeLabel.textContent;
       for(let i=0;i<16;i++)f.input(.25);const blocked=f.tactical.breathBlocked;
       press(10,false);const released=f.input(.25);return {aim:held.aim,sprint:held.sprint,forward:held.forward,breath,caption,blocked,recovered:f.tactical.breath,releaseSprint:released.sprint};
      });assert(result.pad.aim&&!result.pad.sprint&&result.pad.forward===0&&result.pad.caption==='Steady'&&result.pad.blocked&&result.pad.recovered>0&&!result.pad.releaseSprint);
    }
   }
   if(!baseline){
    // Reconcile the scoped ray after the real held control was released.
    result.scopedShot=await page.evaluate(()=>{
      const {p,g,f,enemy}=modelMatch,control=f.input(1/60),old=g.item().ammo,hp=enemy.hp;
      const target=g.reticleTarget(p,control.yaw,control.pitch)?.id;
      f.step({...control,aim:true,fire:true},1/60);
      return {target,enemy:enemy.id,spent:old-g.item().ammo,damage:hp-enemy.hp};
    });assert.equal(result.scopedShot.target,result.scopedShot.enemy);assert.equal(result.scopedShot.spent,1);assert(result.scopedShot.damage>0);
    if(!mobile){
      result.optics=[];
      for(const optic of ['red','holo','acog']){
        const accuracy=await page.evaluate(optic=>{
         const {p,g,f,enemy,encounter:e}=modelMatch;
         p.inventory.primary=g.weaponItem('cr4');p.inventory.primary.attachments=[optic];if(p.weapon!=='cr4')g.select('cr4');
         g.state.time+=1.2;Object.assign(enemy,{alive:true,hp:100,armor:0,spawnProtectedUntil:0});
         const dx=enemy.x-p.x,dz=enemy.z-p.z,forward=Math.atan2(-dx,-dz);f.step({yaw:forward,pitch:e.pitch},0);
         f.tactical.update(0);f.tactical.setAim(true);
         for(let i=0;i<42;i++){f.tactical.update(1/30);g.update(1/30,{yaw:forward,pitch:e.pitch,aim:true});}
         // Move the existing opponent sideways while tracking through the fitted optic.
         enemy.x+=.22;const yaw=Math.atan2(p.x-enemy.x,p.z-enemy.z),target=g.reticleTarget(p,yaw,e.pitch)?.id;
         f.step({yaw,pitch:e.pitch,aim:true},1/60);f.render();const d=f.renderer.weaponModel.userData;
         const mounted=d.arsenalEquipment?.attachments?.includes(optic),overlay=d.ocular?.visible??null;
         f.step({yaw,pitch:e.pitch,aim:true,fire:true},1/60);
         return {optic,target,enemy:enemy.id,mounted,overlay,damage:100-enemy.hp,worldFov:f.renderer.camera.fov,viewFov:f.renderer.viewCamera.fov};
        },optic);assert(accuracy.mounted&&accuracy.target===accuracy.enemy&&accuracy.damage>0,JSON.stringify(accuracy));result.optics.push(accuracy);
      }
      result.wall=await page.evaluate(async()=>{
       const {p,g,enemy}=modelMatch,{eye,direction}=await import(new URL('../src/fps/game.mjs',location.href));
       for(let i=0;i<40;i++){const yaw=i*Math.PI/20,dir=direction(yaw),wall=g.world.raycast(eye(p),dir,7,{vision:false});
        if(!wall||wall.distance<.25)continue;
        Object.assign(enemy,{x:p.x+dir.x*(wall.distance+1.5),z:p.z+dir.z*(wall.distance+1.5),alive:true,hp:100});
        const target=g.reticleTarget(p,yaw,0)?.id??null;g.state.time+=1;Object.assign(p,{yaw,pitch:0});g.fire(p);return {distance:wall.distance,target,enemyHp:enemy.hp};}
       throw Error('Fixture lacks intervening wall');
      });assert.equal(result.wall.target,null);assert.equal(result.wall.enemyHp,100);
    }
   }
   assert.deepEqual(result.errors,[]);await page.close();
  }
 }finally{await writeFile(path.join(out,'match.json'),JSON.stringify(report,null,2)+'\n');await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
