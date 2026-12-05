// Blade cross-section and equipped gesture adapted from Riposte 5.6.0,
// 06c-models.js (knifeBladeGeometry, KNIFE_HELD, KNIFE_STAB).
// Copyright (c) 2026 BenDBSS. See licenses/riposte-MIT.txt.
import * as T from '../../vendor/three/three.module.js';

const duration = .42;

// The network session owns action prediction and confirmation. Retain the
// original simulation timestamp even when an already-rendered action arrives late.
export function rememberKnifeSwing(owner, event, actor, now) {
  if (!actor?.alive || actor.id !== event.actorId || !Number.isFinite(event.time) ||
      now - event.time >= duration || event.time <= (owner.knifeResetAt ?? -Infinity) ||
      (event.lifeId !== undefined && event.lifeId !== (actor.lifeId ?? 0)) ||
      (event.controlEpoch !== undefined && event.controlEpoch !== (actor.controlEpoch ?? 0))) return;
  const key = event.actionId || event.eventId || event.serial;
  const prior = owner.knifeSwing;
  if (prior && prior.actorId === actor.id && prior.lifeId === actor.lifeId && prior.epoch === actor.controlEpoch &&
      ((key !== undefined && key === prior.key) || event.time <= prior.time)) return;
  owner.knifeSwing = {key, time: event.time, actorId: actor.id, lifeId: actor.lifeId, epoch: actor.controlEpoch};
}

export function knifeSwingAt(owner, actor) {
  const swing = owner.knifeSwing;
  if (!swing || !actor.alive || actor.weapon !== 'knife' || swing.actorId !== actor.id ||
      swing.lifeId !== actor.lifeId || swing.epoch !== actor.controlEpoch) return -Infinity;
  return swing.time;
}

export function knifeBladeGeometry() {
  const length = .185, positions = [], indices = [];
  const sections = [0, .009, .014];
  // Each notch has its own return to the spine. The tip has a continuous bevel.
  for (let tooth = 0; tooth < 12; tooth++) {
    const start = .014 + tooth * .006;
    sections.push(start + .0042, start + .006);
  }
  sections.push(.096, .108, .125, .142, .157, .17, .179, length);
  for (const [i, depth] of sections.entries()) {
    const tip = T.MathUtils.clamp((depth - .108) / (length - .108), 0, 1);
    const notch = depth > .014 && depth < .086 && i % 2 === 1 ? .0022 : 0;
    const spine = .0155 - notch - .0171 * tip ** 1.7;
    const edge = -.0185 + .0169 * T.MathUtils.clamp((depth - .095) / (length - .095), 0, 1) ** 2.3;
    const width = .0025 * (1 - tip * tip), bevel = spine + (edge - spine) * .48;
    const ring = [[-width, spine], [width, spine], [width * .92, bevel], [0, edge], [-width * .92, bevel]];
    for (let face = 0; face < ring.length; face++) {
      const a = i * 10 + face * 2;
      positions.push(...ring[face], -depth, ...ring[(face + 1) % ring.length], -depth);
      if (i) indices.push(a - 10, a - 9, a + 1, a - 10, a + 1, a);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Both camera and observer read the same simulation-aged wrist path. The model's
// own contact point, actor pose and appearance are separate for the two rigs.
export function sampleKnifeSweep(age, offset, twist, gain = 1) {
  offset.set(0, 0, 0);
  twist.set(0, 0, 0);
  if (!(age >= 0 && age < duration)) return;
  const phase = age / duration, start = .18, end = .53;
  const cross = T.MathUtils.smoothstep(phase, start, end);
  const raised = T.MathUtils.smoothstep(phase, 0, start) * (1 - cross);
  const follow = cross * (1 - T.MathUtils.smoothstep(phase, end, 1));
  const arc = Math.sin(Math.PI * cross);
  offset.set(-.32 * raised + .105 * follow, .105 * raised - .038 * follow, -.028 * raised - .055 * follow - .075 * arc).multiplyScalar(gain);
  twist.set((.17 * raised - .28 * follow) * gain, (.26 * raised - .48 * follow) * gain, (.90 * raised - 1.08 * follow) * gain);
}
