import test from 'node:test';
import assert from 'node:assert/strict';
import {accessText} from '../../shared/multiplayer/access-english.mjs';
import {CombatHUD} from './combat-hud.mjs';
import {rankPlayers,leadingPlayer,zoneCaption} from './match-presentation.mjs';

test('FFA ties use authoritative points in both play and the results table',()=>{
  const actors=[{id:'a',kills:2,deaths:1,combat:{points:10}},{id:'z',kills:2,deaths:1,combat:{points:30}}];
  const results=actors.map(({combat,...actor})=>({...actor,points:combat.points}));
  for(const rows of [actors,results]){
    assert.equal(leadingPlayer(rows).id,'z');
    assert.deepEqual(rankPlayers(rows).map(a=>a.id),['z','a']);
  }
  assert.equal(accessText.winner('Coast',true),'Coast wins');
  assert.equal(accessText.winner('Analysts'),'Analysts win');
  assert.equal(zoneCaption({owner:'analysts',contested:true},'analysts'),'Contested');
});

test('a private reward or predicted shot cannot suppress a confirmed local hit',()=>{
  const player={id:'local',team:'analysts',controllerType:'human',alive:true,lifeId:2,controlEpoch:1};
  const game={player,state:{mode:'ffa',round:1,time:10},team:player.team,actors:[player,{...player,id:'other'}],hostages:[]};
  const hits=[],rewards=[];
  const hud=Object.assign(Object.create(CombatHUD.prototype),{
    game,scope:'1/local/2/1',lastSerial:0,lastReward:0,root:{ownerDocument:{hidden:false}},
    hit:e=>hits.push(e),reward:e=>rewards.push(e)
  });
  const hit={type:'combat-hit',actorId:'local',serial:29,time:10,lifeId:2,controlEpoch:1,lethal:true};
  const reward={...hit,type:'reward',serial:31,kind:'kill',xp:10};
  hud.events([reward,{type:'shot',actorId:'local'},
    {type:'damage',sourceId:'local',actorId:'other',team:'analysts',serial:27,time:10},hit],game);
  assert.deepEqual(hits,[hit]);assert.deepEqual(rewards,[reward]);assert.equal(hud.warnUntil,undefined);
  hud.events([reward,hit,{...hit,serial:32,lifeId:1},{...reward,serial:33,time:8}],game);
  assert.equal(hits.length,1);assert.equal(rewards.length,1);
  hud.root.ownerDocument.hidden=true;
  hud.events([{...hit,serial:34}],game);
  hud.root.ownerDocument.hidden=false;
  hud.events([{...hit,serial:34}],game);
  assert.equal(hits.length,1,'background confirmations are consumed quietly');
});
