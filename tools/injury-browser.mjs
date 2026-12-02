// Fixed Floor 5 sightline. The real Solo damage, health and respawn rules
// produce the inputs to the game's renderer and HUD on both builds.
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';

const origin=process.env.FPS_TEST_ORIGIN||'http://127.0.0.1:18871';
const output=process.env.CS3_INJURY_OUTPUT||'test-results/injury';
const baseline=process.env.CS3_INJURY_BASELINE==='1';
const framesOnly=process.env.CS3_INJURY_FRAMES_ONLY==='1';
const surfaces={desktop:[1120,630,'standard'], landscape:[844,390,'low'], short:[667,320,'low'], portrait:[390,844,'low'], classic:[896,504,'standard']};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
  args:['--ozone-platform=headless','--use-gl=angle','--use-angle='+(process.env.FPS_NETWORK_ANGLE||'gl-egl'),
    '--enable-gpu','--disable-software-rasterizer','--disable-background-timer-throttling']});
await mkdir(output,{recursive:true});
const report={browser:browser.version(),baseline,surfaces:[]};
try{
  for(const name of (process.env.CS3_INJURY_SURFACES||(baseline?'desktop,landscape,portrait':'desktop,landscape,portrait,classic')).split(',')){
    const [width,height,graphics]=surfaces[name],touch=graphics==='low',viewport={width,height};
    const page=await browser.newPage({viewport,screen:viewport,deviceScaleFactor:1,isMobile:touch,hasTouch:touch});
    const result={name,viewport,graphics,touch,frames:[],errors:[]};report.surfaces.push(result);
    page.on('pageerror',err=>result.errors.push(err.message));
    page.on('console',m=>{if(/GL_INVALID|WebGL: INVALID|shader error/i.test(m.text()))result.errors.push(m.text());});
    await page.addInitScript(graphics=>localStorage.setItem('cartridge-settings',JSON.stringify({graphics,
      dynamicResolution:false,blood:'standard',reducedFlash:false,reducedMotion:false,hudMode:'clean',
      volume:0,fieldOfView:76,autoReload:false,mobileAutoFire:false})),graphics);
    await page.goto(origin+'/fps/?test&screen=solo&level='+(name==='classic'?'classic-floor5':'floor5-prepared')+'&seed=42',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__fps||!document.querySelector('#fatal').hidden,null,{timeout:150000});
    assert(await page.locator('#fatal').isHidden(),await page.locator('#fatal pre').textContent());
    Object.assign(result,await page.evaluate(async()=>{
      const f=__fps;f.stopFrameLoop();f.start('analysts',{mode:'endless',firefight:true,loadout:'smg',wanderers:false,botFire:false});
      const g=f.game,p=g.player;g.state.phase='active';g.warmupRemaining=0;g.state.time=10;
      const {direction}=await import(new URL('../src/fps/game.mjs',location.href));
      const {CONTRACT}=await import(new URL('../shared/multiplayer/build.mjs',location.href));
      const enemy=g.actors.find(a=>a.team!==p.team);
      for(const a of g.actors){a.bot=null;a.armor=0;a.spawnProtectedUntil=0;if(a!==enemy&&a!==p){a.x+=1000;a.z+=1000;}}
      enemy.controllerType='human';
      let sight=null;
      const origins=f.renderer.neutralLighting?[[20,-5.4],[p.x,p.z],[0,0]]:[[p.x,p.z],[0,0],[20,-5.4]];
      for(const [x,z] of origins){
        Object.assign(p,{x,z,y:0});
        for(let i=0;i<48;i++){
          const yaw=-2.36+i*Math.PI/24, d=direction(yaw), pitch=-.034;
          Object.assign(enemy,{x:x+8*d.x,y:0,z:z+8*d.z,yaw:yaw+Math.PI,height:p.height,hp:100,alive:true});
          Object.assign(p,{yaw,pitch});
          if(g.reticleTarget(p,yaw,pitch)?.id===enemy.id){sight={x,z,yaw,pitch,metres:8};break;}
        }
        if(sight)break;
      }
      if(!sight)throw Error('Floor 5 actor sightline missing');
      const gl=f.renderer.renderer.getContext(), gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
      window.injuryFixture={f,g,p,enemy,sight};
      return {build:CONTRACT.buildHash,gpu,sight,map:f.world.project?.name||'Classic facility',
        neutralLighting:f.renderer.neutralLighting,depthSupported:f.renderer.visualDepth?.supported??false,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
    }));
    if(process.env.CS3_INJURY_EXPECT)assert.equal(result.build,process.env.CS3_INJURY_EXPECT);
    for(const action of ['healthy','hit','critical','settled','reduced-blood','off','reduced-flash','reduced-motion','os-motion','arc-fading','flash','recovering','recovered','dead','respawn']){
      if(baseline&&['reduced-blood','off','reduced-flash','reduced-motion','os-motion','arc-fading','flash'].includes(action))continue;
      if(action==='os-motion')await page.emulateMedia({reducedMotion:'reduce'});
      if(action==='arc-fading'||action==='recovering')await page.emulateMedia({reducedMotion:'no-preference'});
      const frame=await page.evaluate(action=>{
        const {f,g,p,enemy,sight}=injuryFixture, t=g.state;
        Object.assign(f.settings,{blood:'standard',reducedMotion:false,reducedFlash:false});
        const hit=n=>{
          if(!g.damage(p,n,enemy,'smg'))
            throw Error('Expected accepted damage');
        };
        if(action==='healthy'){t.time+=.1;}
        if(action==='hit'){t.time+=.12;hit(34);}
        if(action==='critical'){t.time+=.21;hit(51);}
        if(action==='settled')t.time+=.5;
        if(action==='reduced-blood')f.settings.blood='reduced';
        if(action==='off')f.settings.blood='off';
        if(action==='reduced-flash')f.settings.reducedFlash=true;
        if(action==='reduced-motion')f.settings.reducedMotion=true;
        if(action==='arc-fading')t.time+=.88;
        if(action==='flash'){
          const forward={x:-Math.sin(sight.yaw),z:-Math.cos(sight.yaw)};
          g.detonateGrenade({type:'flash',ownerId:enemy.id,x:p.x+forward.x,y:p.y+p.height-1,z:p.z+forward.z});
        }
        if(action==='recovering'||action==='recovered'){
          const ticks=action==='recovering'?62:75;
          if(action==='recovering')t.time=p.hurtTime+4.5;
          for(let i=0;i<ticks;i++){
            t.time+=1/60;
            g.stepActors(new Map(g.actors.map(actor=>[actor.id,{}])));
            if(i%5===0)f.renderer.injury?.frame(g,p);
          }
          if(action==='recovered')t.time+=4;
        }
        if(action==='dead'){t.time+=.08;hit(500);}
        if(action==='respawn'){t.time=p.respawnAt;g.pause(false);}
        f.step({yaw:sight.yaw,pitch:sight.pitch},action==='respawn'?1/60:0);
        f.focusHud.update();
        const {injury,injuryComposite}=f.renderer;
        return {action,time:t.time,hp:p.hp,alive:p.alive,life:p.lifeId,
          targetInSight:g.reticleTarget(p,p.yaw,p.pitch)?.id===enemy.id,weapon:p.weapon,
          blood:f.settings.blood,reducedMotion:f.settings.reducedMotion,reducedFlash:f.settings.reducedFlash,
          systemMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,
          injury:injury?{hurt:injury.hurt,shock:injury.shock,blood:injuryComposite.uniforms.bloodLevel.value,
            pulse:injuryComposite.uniforms.pulseAmount.value,transient:injuryComposite.uniforms.shock.value}:null,
          arcs:[...document.querySelector('#damage-direction').children].filter(n=>!n.hidden)
            .map(n=>({opacity:n.style.opacity,transform:n.style.transform})),
          displayedHP:document.querySelector('#health').textContent,
          flashOpacity:Number(document.querySelector('#flash-overlay').style.opacity),depthPasses:f.renderer.visualDepth?.renderCount||0,drawCalls:f.renderer.stats.drawCalls};
      },action);
      if(name==='portrait' && action==='healthy'){
        const rotate=page.getByRole('button',{name:'Continue in portrait',exact:true});
        if(await rotate.isVisible()){await rotate.tap();result.continuedInPortrait=true;}
        await page.locator('.cs-rotate').waitFor({state:'hidden'});
      }
      if(!baseline && (name==='landscape'||name==='short') && ['hit','reduced-motion','os-motion'].includes(action)){
        frame.arcLayout=await page.evaluate(action=>{
          const arc=document.querySelector('#damage-direction i:not([hidden])'),card=document.querySelector('#control-card');
          if(!arc || card.hidden)throw Error('Expected the centered zone card and a front-facing arc');
          const r=arc.getBoundingClientRect(),cardBottom=card.getBoundingClientRect().bottom;
          const donorDiameter=Math.min(innerWidth*.8,Math.min(313.6,Math.max(184.8,Math.min(innerWidth,innerHeight)*.56)));
          const transform=new DOMMatrix(getComputedStyle(arc).transform);
          let withoutCard;
          try{card.hidden=true;withoutCard=parseFloat(getComputedStyle(arc).width);}finally{card.hidden=false;}
          let freshReduced;
          if(action==='hit'){
            const {f,sight}=injuryFixture;
            try{
              f.settings.reducedMotion=true;f.step(sight,0);
              const reduced=new DOMMatrix(getComputedStyle(arc).transform);
              freshReduced={scale:Math.hypot(reduced.a,reduced.b),clearance:arc.getBoundingClientRect().top-cardBottom};
            }finally{f.settings.reducedMotion=false;f.step(sight,0);}
          }
          return {center:[r.x+r.width/2,r.y+r.height/2],clearance:r.top-cardBottom,cardBottom,
            outerDiameter:r.width,scale:Math.hypot(transform.a,transform.b),withoutCard,donorDiameter,freshReduced};
        },action);
        const layout=frame.arcLayout;
        assert(layout.clearance>=3.9,'The expanded front arc must clear the live objective card');
        assert(Math.abs(layout.center[0]-width/2)<.1&&Math.abs(layout.center[1]-height/2)<.1,'Arc is centered at the reticle');
        assert(Math.abs(layout.withoutCard-layout.donorDiameter)<.1,'Away from a zone the original donor diameter is restored');
        assert(Math.abs(layout.scale-(action==='hit'?1.3:1))<.001,'Full and reduced motion use their intended initial arc scale');
        if(action==='hit')assert(layout.freshReduced.scale===1&&layout.freshReduced.clearance>=3.9,'Reduced motion suppresses the initial expansion');
      }
      result.frames.push(frame);
      await page.screenshot({path:join(output,name+'-'+action+'.jpg'),type:'jpeg',quality:90});
      if(!baseline && action==='dead'){
        const skip=page.locator('#replay-skip');
        if(await skip.isVisible())await skip.click();
        result.spectating=await page.evaluate(()=>{
          const {f,g,p,sight}=injuryFixture;
          const observer=g.actors.find(a=>a.alive&&a.team===p.team);
          Object.assign(observer,{x:sight.x,y:p.y,z:sight.z,yaw:sight.yaw,pitch:sight.pitch});
          f.step({},0);
          return {spectating:!document.querySelector('#spectate').hidden,
            hurt:f.renderer.injury.hurt,shock:f.renderer.injury.shock,view:f.renderer.viewActorId,local:p.id};
        });
        assert(result.spectating.spectating&&result.spectating.view!==result.spectating.local);
        assert.equal(result.spectating.hurt,0);assert.equal(result.spectating.shock,0);
        await page.screenshot({path:join(output,name+'-spectating.jpg'),type:'jpeg',quality:90});
      }
      if(!baseline && !framesOnly && action==='settled'){
        result.pixels=await page.evaluate(()=>{
          const {f,g,p}=injuryFixture,r=f.renderer,pass=r.injuryComposite,gpu=r.renderer,gl=gpu.getContext();
          const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
          const read=()=>{const out=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,out);return out;};
          const draw=pass.render;
          let world,subject,clear,injured;
          try{
            pass.render=()=>{};
            r.viewScene.visible=false;r.render(g,p,0);world=read();
            r.viewScene.visible=true;r.render(g,p,0);subject=read();
            draw.call(pass,{hurt:0,shock:0},g.state.time,f.settings);clear=read();
            draw.call(pass,r.injury,g.state.time,f.settings);injured=read();
          }finally{r.viewScene.visible=true;pass.render=draw;}
          const zones={weapon:{n:0,changed:0,delta:0},worldEdge:{n:0,changed:0,delta:0},aim:{n:0,changed:0,delta:0}};
          let neutralMax=0;
          for(let y=0;y<h;y++)for(let x=0;x<w;x++){
            const i=4*(y*w+x);let gun=0,d=0;
            for(let c=0;c<3;c++){
              gun=Math.max(gun,Math.abs(subject[i+c]-world[i+c]));
              d+=Math.abs(subject[i+c]-injured[i+c])/3;
              neutralMax=Math.max(neutralMax,Math.abs(subject[i+c]-clear[i+c]));
            }
            const u=x/w,v=y/h;
            const key=gun>16&&v<.48?'weapon':(u<.1||u>.9||v<.08||v>.92)&&gun<3?'worldEdge':
              Math.abs(u-.5)<.065&&Math.abs(v-.5)<.09?'aim':null;
            if(key){const z=zones[key];z.n++;z.delta+=d;if(d>3)z.changed++;}
          }
          for(const zone of Object.values(zones)){zone.meanDelta=zone.delta/Math.max(1,zone.n);delete zone.delta;}
          return {neutralMax,zones};
        });
        result.frameCost=await page.evaluate(async()=>{
          const {f,g,p}=injuryFixture,r=f.renderer,pass=r.injuryComposite,draw=pass.render;
          const gl=r.renderer.getContext(), samples={direct:[],injured:[]};
          const pixel=new Uint8Array(4);
          const completed=()=>gl.readPixels(gl.drawingBufferWidth-1,gl.drawingBufferHeight-1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
          // The same critical-HP scene and weapon are frozen. Only the completed
          // framebuffer copy and injury draw vary. Wait for GPU completion in
          // both cases with a one-pixel CPU readback. A browser can defer
          // commands submitted by finish(); ordinary play reads no pixels.
          try{
            for(let pair=0;pair<10;pair++){
              for(const mode of (pair%2?['injured','direct']:['direct','injured'])){
                pass.render=mode==='injured'?draw:()=>{};
                completed();const start=performance.now();r.render(g,p,0);completed();
                if(pair>1)samples[mode].push(performance.now()-start);
              }
            }
            // Query just the additional pass where the driver exposes GPU timing.
            // Batched wall time also resolves a small pass above timer precision.
            const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
            const query=ext&&gl.createQuery();
            completed();const start=performance.now(),repeats=12;
            if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
            for(let i=0;i<repeats;i++)draw.call(pass,r.injury,g.state.time,f.settings);
            if(query)gl.endQuery(ext.TIME_ELAPSED_EXT);
            completed();samples.isolatedPassWallMs=(performance.now()-start)/repeats;
            samples.isolatedPassGpuMs=null;
            if(query){
              for(let i=0;i<100&&!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE);i++)
                await new Promise(resolve=>setTimeout(resolve,5));
              if(gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)&&!gl.getParameter(ext.GPU_DISJOINT_EXT))
                samples.isolatedPassGpuMs=gl.getQueryParameter(query,gl.QUERY_RESULT)/(1e6*repeats);
              gl.deleteQuery(query);
            }
          }finally{pass.render=draw;}
          return samples;
        });
        assert(result.pixels.neutralMax<=1,'Identity pass changed a display color');
        const {weapon,worldEdge,aim}=result.pixels.zones;
        assert(weapon.n>300&&weapon.changed>weapon.n*.45,'Held weapon pixels must receive injury');
        assert(worldEdge.changed>worldEdge.n*.7&&worldEdge.meanDelta>aim.meanDelta,'Strong edge, readable center');
      }
    }
    const by=Object.fromEntries(result.frames.map(row=>[row.action,row]));
    assert.equal(by.healthy.hp,100);assert.equal(by.hit.hp,66);assert.equal(by.critical.hp,15);
    assert(by.recovering.hp>by.critical.hp&&by.recovering.hp<100);assert.equal(by.recovered.hp,100);
    assert.equal(by.dead.alive,false);assert.equal(by.respawn.alive,true);assert(by.respawn.life>by.dead.life);
    if(!baseline){
      assert.equal(by.healthy.injury.hurt,0);assert(by.hit.injury.shock>0);
      assert(by.critical.injury.hurt>by.hit.injury.hurt);
      assert.equal(by['reduced-motion'].injury.pulse,0);assert.equal(by['os-motion'].injury.pulse,0);
      assert.equal(by['arc-fading'].arcs.length,1);
      assert(Number(by['arc-fading'].arcs[0].opacity)>.15&&Number(by['arc-fading'].arcs[0].opacity)<.4);
      assert(by.flash.flashOpacity>.75 && by.flash.hp===15 && by.recovering.flashOpacity===0);
      assert.equal(by['reduced-flash'].injury.pulse,0);assert.equal(by.off.injury.blood,0);
      assert.equal(by.dead.injury.shock,0);assert.equal(by.respawn.injury.hurt,0);
    }
    if(name==='classic')assert(!result.neutralLighting && result.depthSupported && by.settled.depthPasses>0,
      'The retained classic map must also exercise visual depth and the separately drawn weapon');
    assert.deepEqual(result.errors,[]);await page.close();
    console.log(name+' completed');
  }
}finally{await writeFile(join(output,'measurements.json'),JSON.stringify(report,null,2)+'\n');await browser.close();}
