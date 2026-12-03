// Print a deterministic movement/hearing trace digest for direct comparison across checkouts.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

assert(process.argv[2], 'Usage: node tools/movement-hearing-trace.mjs <checkout>');
const root = resolve(process.argv[2]);
await import(pathToFileURL(join(root, 'server/register-shared.mjs')));
const [{Game}, {createWorld}, {moveActor}] = await Promise.all(
  ['game', 'world', 'movement'].map((name) => import(pathToFileURL(join(root, 'src/fps', name + '.mjs'))))
);
const digest = (rows) => createHash('sha256').update(JSON.stringify(rows)).digest('hex');

function trace(controller) {
  const game = new Game(createWorld(), {
    seed: 331,
    localPlayerId: 'analysts-0',
    config: {
      mode: 'classic',
      buyTime: 0,
      zombies: false,
      wanderers: false,
    },
  }).start();
  game.state.phase = 'active';
  const actor = controller === 'human' ? game.player : game.actors.find((a) => a.id === 'counterAnalysts-0');
  assert.equal(actor.controllerType, controller);
  for (const other of game.actors) if (other !== actor) other.alive = false;
  Object.assign(actor, {x: 36.9236, y: 0, z: 9.12464, yaw: 0, onGround: true, lastStep: -1});
  game.soundEvents.length = 0;
  game.drainEvents();
  const physical = [],
    heard = [],
    logicalEvents = {};
  for (let tick = 0; tick < 330; tick++) {
    const dt = 1 / 60;
    const forward = tick < 42 ? 0.38 : tick < 159 ? 1 : tick < 230 ? 0 : tick < 291 ? 1 : 0;
    const sprint = (tick >= 100 && tick < 159) || (tick >= 230 && tick < 291);
    game.state.time += dt;
    moveActor(
      game,
      actor,
      {
        forward,
        sprint,
        jump: tick === 177,
        crouch: tick === 278,
        crouchEdge: tick === 278,
        yaw: tick >= 230 ? Math.PI : 0,
      },
      dt
    );
    physical.push([
      actor.x,
      actor.y,
      actor.z,
      actor.vy,
      actor.onGround,
      actor.height,
      actor.rushing,
      actor.slideUntil,
      actor.distanceWalked,
    ]);
    for (const cue of game.soundEvents.splice(0)) {
      logicalEvents[cue.type] = (logicalEvents[cue.type] || 0) + 1;
      const mode = cue.type === 'step' || cue.type === 'rustle' ? cue.mode : null;
      heard.push([tick, cue.type, mode, cue.actorId, cue.team, cue.x, cue.y, cue.z, cue.time]);
    }
    game.drainEvents();
  }
  return {
    type: controller,
    steps: physical.length,
    physicsSHA256: digest(physical),
    hearingSHA256: digest(heard),
    logicalEvents,
    nextGameplayRandom: game.random(),
  };
}
console.log(JSON.stringify(['human', 'bot'].map(trace)));
