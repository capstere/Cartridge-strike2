import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {experienceCueTiming,impactSurface,menuClickFile,riposteCueUrl,stepSurface} from './riposte-cues.mjs';
import {AudioSystem} from './riposte-audio.mjs';
import {FloorAudio} from './floor-audio.mjs';

const repository=new URL('../../',import.meta.url);
const read=(path)=>readFileSync(new URL(path,repository));

test('every selected donor take is byte-identical and has documented CC0 source rights',()=>{
  const credits=JSON.parse(read('licenses/riposte-sfx-credits.json'));
  const timing=new Map();
  assert.equal(menuClickFile,'ui/ui_click-1.mp3');
  for(const [file,frames] of Object.entries(experienceCueTiming)){
    const [pack,name]=file.split('/'),id=name.slice(0,-4);
    const uses=credits.sons.filter(source=>source.pack===pack&&source.id===id);
    assert.ok(uses.length,file);
    assert.ok(uses.every(use=>credits.sources[use.source].licence==='CC0 1.0'),file);
    assert.deepEqual(readFileSync(riposteCueUrl(file)),read('frontline/source/assets/sfx/'+file),file);
    if(!timing.has(pack))timing.set(pack,JSON.parse(read('frontline/source/assets/sfx/'+pack+'/meta.json')).s);
    assert.deepEqual(frames,timing.get(pack)[id],file);
  }
});

test('world surfaces select the established donor banks',()=>{
  assert.equal(stepSurface('ash'),'dirt');
  assert.equal(stepSurface('panel'),'metal');
  assert.equal(stepSurface('boards'),'wood');
  assert.equal(stepSurface('vinyl'),'concrete');
  assert.equal(impactSurface('frosted-glass'),'glass');
  assert.equal(impactSurface('metal-panel'),'metal');
  assert.equal(impactSurface('ash'),'dirt');
});

test('prediction deduplicates the matching confirmed shot but not its confirmed impact or different action',()=>{
  const audio=new AudioSystem(null,{}),played=[];
  audio.play=event=>played.push(event.type);
  audio.context={state:'running'};
  audio.listener={x:0,y:0,z:0};
  const action={actionId:'p:2:4:18',time:3,matchId:2,serial:6};
  audio.handleEvent({...action,type:'shot',predicted:true,serial:undefined},3);
  audio.handleEvent({...action,type:'shot',eventId:6},3);
  audio.handleEvent({...action,type:'damage',eventId:7},3);
  audio.handleEvent({...action,type:'damage',eventId:7},3);
  audio.handleEvent({...action,type:'impact',eventId:8},3);
  audio.handleEvent({...action,type:'shot',eventId:9,actionId:'p:2:4:19'},3);
  audio.handleEvent({...action,type:'shot',time:2,eventId:10,actionId:'p:2:4:20'},3);
  assert.deepEqual(played,['shot','damage','impact','shot']);
  assert.equal(audio.stats.duplicates,2);
  assert.equal(audio.stats.stale,1);
});

test('a late announcement asset or delayed presentation cannot replay a start event',()=>{
  const floor=new FloorAudio(),played=[];
  const game={phase:'active',player:{},state:{time:1,round:1,zombies:[]}};
  const audio={game,volume:1,context:{state:'running',createBufferSource:()=>({connect(){}})},
    channel:()=>({gain:{}}),track:source=>played.push(source.buffer)};
  floor.update(audio,[{type:'start',time:1}]);
  floor.buffers.set('prepare-to-fight',{duration:1.9});
  floor.update(audio,[]);
  assert.equal(played.length,0);
  game.state.round++;
  floor.update(audio,[{type:'start',time:1}],false);
  game.state.time=1.5;
  floor.update(audio,[]);
  assert.equal(played.length,0);
});


test('a confirmed flash is accepted once and stale or muted flashes cannot restart hearing',()=>{
  const audio=new AudioSystem(null,{}),heard=[];
  audio.flashBang=event=>heard.push(event.eventId);
  audio.context={state:'running'};
  audio.listener={x:0,y:0,z:0};
  const confirm={type:'flash',matchId:2,round:3,time:8,eventId:17};
  audio.handleEvent(confirm,8);
  audio.handleEvent({...confirm},8.04);
  audio.handleEvent({...confirm,eventId:18,time:7},8);
  audio.volume=0;
  audio.handleEvent({...confirm,eventId:19},8);
  audio.volume=.55;
  audio.handleEvent({...confirm,eventId:19},8);
  assert.deepEqual(heard,[17]);
  assert.equal(audio.stats.duplicates,2);
  assert.equal(audio.stats.stale,1);
});
