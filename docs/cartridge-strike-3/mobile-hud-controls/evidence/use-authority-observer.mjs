// Preload alongside server/register-shared.mjs while running the existing room tests.
// Set CS3_USE_OUTPUT to a private scratch directory. Output contains aggregate counts only.
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {Game} from '../../../../src/fps/game.mjs';

const counts = {};
const observe = (mode, outcome) => {
  const row = counts[mode] ??= {};
  row[outcome] = (row[outcome] || 0) + 1;
};
const original = Game.prototype.interact;
Game.prototype.interact = function(actor,input) {
  if (!input.interact || actor.bot || !this.config.networkSlice) return original.call(this,actor,input);
  const mode=this.state.mode, action=this.availableInteraction(actor);
  const before=actor.action?.type, stock=actor.inventory.primary, bomb=this.bomb.status;
  const defuses=this.roundCandidates?.filter(r=>r.reason==='defuse').length || 0;
  original.call(this,actor,input);
  if (!action) observe(mode,'ineligibleInputs');
  const events=[];
  if (actor.action && actor.action.type!==before) events.push([actor.action.type,'started']);
  if (stock!==actor.inventory.primary) events.push(['pickupWeapon','completed']);
  if (this.bomb.status==='planted' && bomb!=='planted') events.push(['plant','completed']);
  if (this.roundCandidates?.filter(r=>r.reason==='defuse').length>defuses) events.push(['defuse','completed']);
  for(const [type,stage] of events) {
    observe(mode, type===action?.type ? type+'-'+stage : 'actionWithoutMatchingAvailability');
  }
};
process.once('exit',()=>{
  if(Object.keys(counts).length && process.env.CS3_USE_OUTPUT)
    writeFileSync(join(process.env.CS3_USE_OUTPUT,'observed-'+process.pid+'.json'),JSON.stringify(counts,null,2)+'\n');
});
