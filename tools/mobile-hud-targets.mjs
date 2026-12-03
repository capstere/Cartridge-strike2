// Probe the shipped DOM and native pointer routing in a controlled Solo match.
// Record the incumbent with --baseline; set CS3_HUD_BASELINE to compare its receipt.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {chromium} from '../frontline/source/tools/dev/node_modules/playwright-core/index.mjs';

const origin=process.env.FPS_TEST_ORIGIN||'http://127.0.0.1:8765';
const out=process.env.CS3_HUD_TARGETS||join(process.env.CS3_MOBILE_EVIDENCE||'test-results','mobile-hud-targets.json');
const baseline=process.argv.includes('--baseline');
const custom={
  grenade:{x:.65,y:.45,size:62,opacity:.8},
  reload:{x:.72,y:.9,size:46,opacity:.7},
  bonuses:{x:.49,y:.9,size:48,opacity:.75}
};
const profiles=[
  {name:'landscape',width:844,height:390},
  {name:'short',width:667,height:320,insets:{top:14,left:26,bottom:15,right:24}},
  {name:'saved',width:932,height:430,insets:{top:8,left:44,bottom:21,right:44},touchLayout:custom}
];

async function prepare(page,profile){
  await page.addInitScript(layout=>{
    localStorage.setItem('cartridge-settings',JSON.stringify({graphics:'low',dynamicResolution:false,
      volume:0,hudMode:'clean',touchLayout:layout,mobileAutoFire:true}));
    HTMLElement.prototype.requestFullscreen=undefined;
  },profile.touchLayout||{});
  await page.goto(origin+'/fps/?test&screen=solo&seed=42',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__fps||!document.querySelector('#fatal').hidden,null,{timeout:150000});
  assert(await page.locator('#fatal').isHidden());
  return page.evaluate(async()=>{
    const f=__fps;f.stopFrameLoop();
    await document.fonts.ready;
    f.start('analysts',{mode:'endless',firefight:false,loadout:'smg',wanderers:false,botFire:false});
    const g=f.game;g.warmupRemaining=0;g.state.phase='active';g.state.time=10;
    Object.assign(g.player.inventory,{he:1,smoke:1});
    g.item().ammo--;
    f.step(null,1/60);
    const {CONTRACT}=await import(new URL('../shared/multiplayer/build.mjs',location.href));
    return {build:CONTRACT.buildHash,protocol:CONTRACT.protocolVersion};
  });
}

function setState({mode,auto,bonus}){
  const f=__fps,g=f.game,b=g.player.bonus;
  f.settings.hudMode=mode;f.settings.mobileAutoFire=auto;
  f.mobile.setAutoFire(auto);f.tactical.update(0);
  b.progress=bonus==='locked'?2:8;
  b.earnedMask=bonus==='locked'?0:7;
  b.charges={uav:0,rage:0,immortal:0};b.active=null;
  if(bonus==='ready')b.charges={uav:1,rage:1,immortal:1};
  if(bonus==='active'){
    const tick=Math.round(g.state.time*60);
    b.active={id:'uav',startTick:tick,endTick:tick+900};b.charges.immortal=1;
  }
  f.render();
}

function probe(){
  const group=document.getElementById('bonus-controls');
  const buttons=[...document.querySelectorAll('#mobile-controls button,#bonus-controls button')]
    .filter(b=>b.getClientRects().length&&getComputedStyle(b).visibility!=='hidden');
  const name=b=>group.contains(b)?'bonus-'+b.querySelector('strong').textContent:
    b.dataset.mobileAction||b.dataset.utility||b.id||'aim';
  const targets={};
  for(const button of buttons){
    const {left,top,width,height}=button.getBoundingClientRect();
    const x=left+width/2,y=top+height/2;
    const points=[[x,y],[left+1,y],[left+width-1,y],[x,top+1],[x,top+height-1],
      ...[.25,.75].flatMap(a=>[.25,.75].map(b=>[left+a*width,top+b*height]))];
    targets[name(button)]={rect:[left,top,width,height],disabled:button.disabled,
      opacity:getComputedStyle(button).opacity,
      corners:[.6,width-.6].flatMap(dx=>[.6,height-.6].map(dy=>button.contains(document.elementFromPoint(left+dx,top+dy)))),
      hits:points.filter(([px,py])=>button.contains(document.elementFromPoint(px,py))).length};
  }

  // Distinguish the old disabled plates from the effective target beneath them.
  // Removing passive backing may recover camera/stick space; every enabled
  // control and every other routed position must keep its original owner.
  function owner(el){
    const b=el?.closest('button');
    if(b&&buttons.includes(b))return name(b);
    if(el?.closest('[data-mobile-look]'))return 'look';
    if(el?.closest('[data-mobile-stick-zone]'))return 'move';
    return 'world';
  }
  const route=[],counts={passive:0,total:0};
  for(let y=2;y<innerHeight;y+=8)for(let x=2;x<innerWidth;x+=8){
    let el=document.elementFromPoint(x,y);
    if(group.contains(el)&&!el.closest('button:not(:disabled)')){
      counts.passive++;
      el=document.elementsFromPoint(x,y).find(node=>!group.contains(node));
    }
    route.push(owner(el));counts.total++;
  }
  return {targets,counts,route:route.join('|')};
}

async function bonusGesture(page,cd){
  await page.evaluate(setState,{mode:'clean',auto:true,bonus:'locked'});
  const bonus=page.locator('#bonus-controls button').first();
  const box=await bonus.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
  const touch=(type,points)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  const watch=()=>page.evaluate(()=>({look:__fps.mobile.lookId,charge:__fps.game.player.bonus.charges.uav,
    active:__fps.game.player.bonus.active?.id||null,yaw:__fps.input().yaw}));
  await page.evaluate(setState,{mode:'clean',auto:true,bonus:'ready'});
  await touch('touchStart',[{x,y,id:1}]);await touch('touchCancel',[]);
  await page.evaluate(()=>__fps.step(null,1/60));assert.equal((await watch()).charge,1);
  let dragYaw=0;
  for(const drag of [false,true]){
    await page.evaluate(setState,{mode:'clean',auto:true,bonus:'locked'});
    await touch('touchStart',[{x,y,id:1}]);
    const down=await watch();assert.notEqual(down.look,null,'A locked status accepts an ordinary camera contact');
    await page.evaluate(setState,{mode:'clean',auto:true,bonus:'ready'});
    if(drag){
      await touch('touchMove',[{x:x+16,y:y-3,id:1}]);
      await page.waitForFunction(first=>Math.abs(__fps.input().yaw-first)>.001,down.yaw);
      const moved=await watch();assert.equal(moved.look,down.look);
      dragYaw=Math.abs(moved.yaw-down.yaw);
    }
    await touch('touchEnd',[]);await page.evaluate(()=>__fps.step(null,1/60));
    const released=await watch();assert.equal(released.look,null);assert.equal(released.charge,1);assert.equal(released.active,null);
  }
  await bonus.tap();await page.evaluate(()=>__fps.step(null,1/60));
  const fresh=await watch();assert.equal(fresh.active,'uav');assert.equal(fresh.charge,0);
  await page.evaluate(setState,{mode:'clean',auto:true,bonus:'ready'});
  await bonus.focus();await bonus.press('Enter');await page.evaluate(()=>__fps.step(null,1/60));
  assert.equal((await watch()).active,'uav');
  return {cancelRetainedCharge:true,stationaryAndMovingRelease:true,dragYaw,chargeOnRelease:1,freshTap:fresh.active,keyboardEnter:true};
}

async function combatGestures(page,cd){
  const button=id=>page.locator('[data-mobile-action="'+id+'"]');
  async function point(control,id){
    const b=await control.boundingBox();assert(b);
    return {x:b.x+b.width/2,y:b.y+b.height/2,id};
  }
  const touch=(type,touchPoints)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints});
  const aim=page.locator('[data-tactical-aim]'),finger=await point(aim,4);
  const oldYaw=await page.evaluate(()=>__fps.input().yaw);
  await touch('touchStart',[finger]);assert.equal(await aim.getAttribute('aria-pressed'),'true');
  await touch('touchMove',[{...finger,x:finger.x-19,y:finger.y+5}]);
  await page.waitForFunction(yaw=>Math.abs(__fps.input().yaw-yaw)>.001,oldYaw);
  // A held AIM releases; a later short tap latches and the following tap clears it.
  await new Promise(resolve=>setTimeout(resolve,370));
  await touch('touchEnd',[]);assert.equal(await aim.getAttribute('aria-pressed'),'false');
  await aim.tap();assert.equal(await aim.getAttribute('aria-pressed'),'true');
  await aim.tap();assert.equal(await aim.getAttribute('aria-pressed'),'false');

  const crouch=await point(button('crouch'),1),jump=await point(button('jump'),2);
  await touch('touchStart',[crouch]);await touch('touchStart',[crouch,jump]);
  const arc=await page.evaluate(()=>{
    const f=__fps,p=f.game.player,start=p.y;let peak=start,takeoffs=0,ground=p.onGround;
    for(let i=0;i<60;i++){
      f.step(null,1/60);
      if(ground&&!p.onGround&&p.vy>0)takeoffs++;
      ground=p.onGround;peak=Math.max(peak,p.y);
    }
    return {takeoffs,rise:peak-start,landed:p.onGround,crouched:p.crouching};
  });
  assert.equal(arc.takeoffs,1);assert(arc.rise>.5&&arc.landed&&arc.crouched,JSON.stringify(arc));
  await touch('touchEnd',[]);
  // An unconsumed jump edge and held controls must be neutral on return.
  await touch('touchStart',[jump]);await touch('touchStart',[jump,await point(button('pause'),3)]);
  await page.locator('#pause').waitFor();
  await touch('touchEnd',[]);await page.locator('#resume').tap();
  const afterPause=await page.evaluate(()=>{
    const input=__fps.input();__fps.step(null,1/60);
    return {jump:input.jump,edge:input.jumpEdge,fire:input.fire,ground:__fps.game.player.onGround};
  });
  assert.deepEqual(afterPause,{jump:false,edge:false,fire:false,ground:true});

  const magazine=await page.evaluate(()=>__fps.game.item().ammo);
  await button('reload').tap();
  const reloaded=await page.evaluate(()=>{
    const f=__fps,g=f.game,deadline=g.player.reloadUntil;
    if(deadline<=g.state.time)return null;
    // The timer is owned by Game. Only the touch press and resulting HUD need a render here.
    for(let i=0;i<300&&g.state.time<=deadline;i++)g.update(1/60,{});
    f.step(null,1/60);return {ammo:g.item().ammo,weapon:g.player.weapon};
  });
  assert(reloaded&&reloaded.ammo>magazine,'Manual reload failed: '+JSON.stringify({magazine,reloaded}));
  const grenade=await point(button('grenade'),7);
  const grenadeBefore=await page.evaluate(()=>({weapon:__fps.game.player.weapon,ammo:__fps.game.item().ammo,
    stock:__fps.game.player.inventory.he,yaw:__fps.input().yaw}));
  await touch('touchStart',[grenade]);await touch('touchMove',[{...grenade,x:grenade.x+21}]);
  await page.waitForFunction(yaw=>Math.abs(__fps.input().yaw-yaw)>.001,grenadeBefore.yaw);
  await page.evaluate(()=>{for(let i=0;i<32;i++)__fps.step(null,1/60);});
  assert.equal(await page.evaluate(()=>__fps.game.player.cartridge?.type),'he');
  await touch('touchEnd',[]);await page.evaluate(()=>{for(let i=0;i<35;i++)__fps.step(null,1/60);});
  const thrown=await page.evaluate(()=>({weapon:__fps.game.player.weapon,ammo:__fps.game.item().ammo,
    stock:__fps.game.player.inventory.he,
    projectiles:__fps.game.state.grenades.filter(v=>v.type==='he'&&v.ownerId===__fps.game.player.id).length}));
  assert.deepEqual(thrown,{weapon:grenadeBefore.weapon,ammo:grenadeBefore.ammo,stock:grenadeBefore.stock-1,projectiles:1});

  await page.evaluate(()=>{
    const f=__fps,g=f.game;
    for(let i=0;i<60&&g.player.equipUntil>g.state.time;i++)f.step(null,1/60);
  });
  await button('weapon').tap();await page.evaluate(()=>__fps.step(null,1/60));
  const next=await page.evaluate(()=>__fps.game.player.weapon);assert.notEqual(next,reloaded.weapon);
  // The Scout's release trigger stays available with global auto-fire enabled.
  const scopedAmmo=await page.evaluate(()=>{
    const f=__fps;f.settings.touchQuickShot=true;
    f.start('analysts',{mode:'endless',loadout:'sniper',arsenalClass:null,wanderers:false,botFire:false});
    const g=f.game;g.warmupRemaining=0;g.state.phase='active';g.state.time=10;
    f.step(null,1/60);return g.item().ammo;
  });
  const trigger=button('fire');assert.equal(await trigger.innerText(),'FIRE');
  await touch('touchStart',[await point(trigger,5)]);
  assert(await page.evaluate(()=>!!__fps.tactical.scopeHold));
  await touch('touchEnd',[]);await page.evaluate(()=>__fps.step(null,1/60));
  const fired=await page.evaluate(()=>__fps.game.item().ammo);assert.equal(fired,scopedAmmo-1);
  return {scopeAutoFireRelease:[scopedAmmo,fired],aimDragHoldAndToggle:true,grenadeDragAndThrow:thrown,crouchJump:arc,afterPause,reload:[magazine,reloaded.ammo],weapon:[reloaded.weapon,next]};
}

const native=process.env.CHROMIUM_PATH;
const browser=await chromium.launch({
  executablePath:native,channel:native?undefined:'chromium',
  args:native?['--ozone-platform=headless','--use-gl=angle','--use-angle='+(process.env.FPS_NETWORK_ANGLE||'gl-egl'),'--enable-gpu']:
    ['--enable-unsafe-swiftshader']
});
const report={status:'RUNNING',browser:browser.version(),source:process.env.CS3_HUD_REVISION||null,profiles:[],errors:[]};
const previous=process.env.CS3_HUD_BASELINE?JSON.parse(await readFile(process.env.CS3_HUD_BASELINE,'utf8')):null;
try{
  for(const profile of profiles){
    const {width,height}=profile,ctx=await browser.newContext({viewport:{width,height},screen:{width,height},
      hasTouch:true,isMobile:true,deviceScaleFactor:1});
    const page=await ctx.newPage(),cd=await ctx.newCDPSession(page);
    page.on('pageerror',err=>report.errors.push(err.message));
    if(profile.insets)await cd.send('Emulation.setSafeAreaInsetsOverride',{insets:profile.insets});
    const identity=await prepare(page,profile);
    if(report.build)assert.equal(identity.build,report.build,'All profiles must use the same build');
    if(process.env.CS3_HUD_EXPECT)assert.equal(identity.build,process.env.CS3_HUD_EXPECT);
    Object.assign(report,identity);
    const row={...profile,cases:[]};report.profiles.push(row);
    assert.deepEqual(await page.evaluate(()=>__fps.settings.touchLayout||{}),profile.touchLayout||{});
    if(profile.touchLayout){
      const opacity=await page.locator('#bonus-controls').evaluate(el=>getComputedStyle(el).opacity);
      assert.equal(Number(opacity),profile.touchLayout.bonuses.opacity);
    }
    for(const mode of ['clean','full'])for(const [auto,bonus] of [[true,'locked'],[false,'ready'],[true,'active']]){
      await page.evaluate(setState,{mode,auto,bonus});
      const {targets,counts,route}=await page.evaluate(probe);
      assert.equal(!!targets.fire,!auto);assert(targets.grenadeType&&targets.reload&&targets.aim);
      for(const [name,target] of Object.entries(targets)){
        const [x,y,w,h]=target.rect;
        assert(x>=0&&y>=0&&x+w<=width+.01&&y+h<=height+.01&&w>=44&&h>=44,name+' target '+target.rect);
        if(!target.disabled)assert.equal(target.hits,9,name+' hit-test samples');
      }
      const enabled=Object.values(targets).filter(t=>!t.disabled).map(t=>t.rect);
      for(const [i,[x,y,w,h]] of enabled.entries())for(const [x2,y2,w2,h2] of enabled.slice(i+1)){
        assert(Math.max(x-x2-w2,x2-x-w,y-y2-h2,y2-y-h)>=0,'Enabled touch rectangles overlap');
      }
      if(!baseline&&mode==='clean')assert.equal(counts.passive,0,'Disabled bonus status must pass through');
      const routingHash=createHash('sha256').update(route).digest('hex');
      const current={mode,auto,bonus,counts,routingHash,targets};row.cases.push(current);
      if(previous){
        const old=previous.profiles.find(v=>v.name===profile.name).cases.find(v=>v.mode===mode&&v.bonus===bonus);
        if(mode==='full')assert.deepEqual(counts,old.counts,'Full retains its original pointer routing');
        for(const [id,target] of Object.entries(old.targets)){
          if(id.startsWith('bonus-')&&mode==='clean'&&target.disabled)continue;
          assert.deepEqual(targets[id].rect,target.rect,[profile.name,mode,bonus,id,'bounds'].join(' '));
          assert.equal(targets[id].opacity,target.opacity,'Preserve saved control opacity');
          assert.deepEqual(targets[id].corners,target.corners,id+' keeps its corner hit shape');
          assert.equal(targets[id].hits,target.hits,id+' keeps its edge and centre hits');
        }
        assert.equal(routingHash,old.routingHash,[profile.name,mode,bonus,'routing'].join(' '));
      }
    }
    if(!baseline){
      const clean=row.cases.filter(c=>c.mode==='clean');
      const ready=clean.find(c=>c.bonus==='ready').targets;
      for(const id of Object.keys(ready).filter(id=>id.startsWith('bonus-')))for(const state of clean){
        assert.deepEqual(state.targets[id].rect,ready[id].rect,id+' anchor and size stay fixed in every state');
      }
    }
    if(profile.name==='landscape'){
      if(!baseline)row.bonusGesture=await bonusGesture(page,cd);
      await page.evaluate(setState,{mode:'clean',auto:true,bonus:'locked'});
      row.combatGestures=await combatGestures(page,cd);
    }
    await ctx.close();
  }
  assert.deepEqual(report.errors,[]);
  report.status='PASS';
  console.log('Passed '+report.profiles.length+' touch profiles on '+report.build);
}catch(error){
  report.status='FAIL';report.failure=error.message;throw error;
}finally{
  await browser.close();await mkdir(dirname(out),{recursive:true});await writeFile(out,JSON.stringify(report,null,2)+'\n');
}
