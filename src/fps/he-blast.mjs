// HE phase recipe and procedural puff adapted from Riposte 5.6.0, 04-fx.js
// and 01-core.js. Copyright (c) 2026 BenDBSS. See licenses/riposte-MIT.txt.
import * as T from '../../vendor/three/three.module.js';

const bursts = 4;
const particlesPerBurst = 16;
const tau = Math.PI * 2;

// A small asymmetric cluster of soft lobes. Red carries the silhouette and
// green the density inside it. Fire and smoke share this immutable texture.
function puffTexture() {
  const side = 64, pixels = new Uint8Array(side * side * 4);
  const lobes = [[0, 0, .63], [-.36, -.16, .43], [.34, -.22, .39],
    [-.18, .42, .38], [.39, .24, .33], [-.47, .24, .27], [.02, -.48, .29]];
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const u = (x + .5) * 2 / side - 1, v = (y + .5) * 2 / side - 1;
    let peak = 0, sum = 0;
    for (const [cx, cy, radius] of lobes) {
      const inside = Math.max(0, 1 - ((u - cx) ** 2 + (v - cy) ** 2) / (radius * radius));
      peak = Math.max(peak, inside);
      sum += inside * inside;
    }
    const i = (y * side + x) * 4;
    pixels[i] = Math.round(255 * Math.min(1, peak * 1.6));
    pixels[i + 1] = Math.round(255 * Math.min(1, sum * .65));
    pixels[i + 3] = 255;
  }
  const map = new T.DataTexture(pixels, side, side);
  map.name = 'HE puff';
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

const vertexShader = `
  attribute vec3 origin, travel;
  attribute vec4 life;
  attribute vec2 variation;
  uniform float clock, fullFlash;
  varying vec2 vUv;
  varying float kind, phase, opacity, shade;
  void main() {
    vUv = uv;
    float age = clock - life.x;
    if (life.y <= 0. || age < 0. || age >= life.y) {
      gl_Position = vec4(2.,2.,2.,1.);
      return;
    }
    phase = age / life.y;
    kind = life.w;
    shade = variation.y;
    float progress, width;
    if (kind < .5) {
      // Smoke appears around the expanding fire, then drifts apart and rises.
      progress = mix(.13, 1., phase);
      width = life.z * mix(.57, 1., phase);
      opacity = .46 * smoothstep(0., .14, phase) * (1. - smoothstep(.47, 1., phase));
    } else if (kind < 1.5) {
      progress = 1. - (1. - phase) * (1. - phase);
      width = life.z * mix(.27, 1., smoothstep(0., .38, phase));
      opacity = (1. - smoothstep(.46, 1., phase)) * .96;
    } else {
      progress = 0.;
      width = life.z * mix(.68, 1., phase);
      opacity = fullFlash * (1. - phase) * (1. - phase);
    }
    vec4 center = viewMatrix * vec4(origin + travel * progress, 1.);
    // Projection supplies the live drawing-buffer aspect and FOV. Cap each
    // near-camera billboard's screen coverage and fade at the near plane.
    width = min(width, max(0., -center.z) * .52 / projectionMatrix[1][1]);
    opacity *= smoothstep(.10, 1.25, -center.z);
    float angle = variation.x + (shade - .5) * phase * .55;
    float c = cos(angle), s = sin(angle);
    center.xy += mat2(c,s,-s,c) * position.xy * width;
    gl_Position = projectionMatrix * center;
  }`;

const fragmentShader = `
  uniform sampler2D puff;
  varying vec2 vUv;
  varying float kind, phase, opacity, shade;
  void main() {
    vec2 samplePuff = texture2D(puff, vUv).rg;
    float alpha = samplePuff.r * opacity;
    if (alpha < .008) discard;
    vec3 color;
    if (kind < .5) {
      float grey = .023 + shade * .043 + samplePuff.g * .042;
      color = vec3(grey * 1.12, grey, grey * .90);
    } else if (kind < 1.5) {
      float heat = clamp(samplePuff.g * 1.15 + shade * .24 - phase * .65, 0., 1.);
      color = mix(vec3(.64,.064,.007), vec3(2.6,.68,.045), heat);
      color += vec3(.55,.65,.16) * smoothstep(.62, 1., heat);
    } else {
      color = mix(vec3(2.,.49,.045), vec3(5.,3.8,1.9), samplePuff.g);
    }
    gl_FragColor = vec4(color, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class HeBlastBatch {
  constructor(parent, world, settings) {
    this.world = world;
    this.settings = settings;
    this.seen = new Set();
    this.cutoff = -Infinity;
    this.ends = new Float64Array(bursts);
    this.counts = new Uint8Array(bursts);
    this.direction = new T.Vector3();
    this.texture = puffTexture();
    const plane = new T.PlaneGeometry(1, 1);
    const geometry = new T.InstancedBufferGeometry().copy(plane);
    plane.dispose();
    for (const [name, size] of [['origin',3], ['travel',3], ['life',4], ['variation',2]]) {
      const data = new Float32Array(bursts * particlesPerBurst * size);
      geometry.setAttribute(name, new T.InstancedBufferAttribute(data, size).setUsage(T.DynamicDrawUsage));
    }
    const material = new T.ShaderMaterial({transparent:true, depthTest:true, depthWrite:false,
      uniforms:{clock:{value:0}, fullFlash:{value:0}, puff:{value:this.texture}}, vertexShader, fragmentShader});
    this.mesh = new T.Mesh(geometry, material);
    this.mesh.name = 'HE fire and smoke';
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
    this.clear();
  }

  accept(event, game, scope, visible) {
    const match = scope.matchId, revision = scope.worldRevision ?? game.worldRevision;
    if (this.state !== game.state || this.match !== match || this.revision !== revision || this.round !== scope.round) {
      this.clear();
      this.seen.clear();
      this.cutoff = -Infinity;
      this.lastSerial = this.cutoffSerial = -Infinity;
      this.game = game;
      this.state = game.state;
      this.viewRound = game.state.round;
      this.match = match;
      this.revision = revision;
      this.round = scope.round;
    }
    const id = event.eventId ?? event.serial;
    if (event.predicted || !Number.isSafeInteger(id) || (game.network && !Number.isSafeInteger(event.eventId)) ||
        (event.matchId != null && match != null && event.matchId !== match) ||
        (event.worldRevision != null && revision != null && event.worldRevision !== revision) ||
        (event.round != null && event.round !== scope.round) || this.seen.has(id)) return false;
    this.lastSerial = Math.max(this.lastSerial, id);
    this.seen.add(id);
    if (this.seen.size > 128) this.seen.delete(this.seen.values().next().value);
    const age = game.state.time - event.time;
    // The audio owner consumes old / muted events without queuing a later take.
    // Use its freshness window here too. Both consumers get this same event.
    if (!visible || !Number.isFinite(age) || age < -.1 || age > .4 || event.time < this.cutoff || id <= this.cutoffSerial ||
        !Number.isFinite(event.x) || !Number.isFinite(event.y) || !Number.isFinite(event.z)) return false;
    this.spawn(event, id);
    return true;
  }

  spawn(event, seed) {
    let slot = 0;
    for (let i = 0; i < bursts; i++) {
      if (this.ends[i] <= event.time) { slot = i; break; }
      if (this.ends[i] < this.ends[slot]) slot = i;
    }
    // Recycle the burst with the shortest remaining tail under saturation.
    const first = slot * particlesPerBurst, attrs = this.mesh.geometry.attributes;
    let next = first, end = event.time;
    let sequence = ((seed >>> 0) ^ 0x961f17d) >>> 0;
    const random = () => {
      sequence = (Math.imul(sequence, 1664525) + 1013904223) >>> 0;
      return sequence / 0x100000000;
    };
    const write = (kind, delay, duration, size, dx, dy, dz) => {
      const distance = this.direction.set(dx, dy, dz).length();
      if (distance > 0) {
        const hit = this.world.raycast(event, this.direction.multiplyScalar(1 / distance), distance);
        if (hit) {
          const fraction = Math.max(0, hit.distance - size * .29) / distance;
          dx *= fraction; dy *= fraction; dz *= fraction;
        }
      }
      attrs.origin.setXYZ(next, event.x, event.y, event.z);
      attrs.travel.setXYZ(next, dx, dy, dz);
      attrs.life.setXYZW(next, event.time + delay, duration, size, kind);
      attrs.variation.setXY(next, random() * tau, random());
      next++;
      end = Math.max(end, event.time + delay + duration);
    };
    const low = this.settings.graphics === 'low', smoke = low ? 4 : 7, fire = low ? 4 : 8;
    const angle = random() * tau;
    // Draw the smoke first so the hot lobes remain visible during their overlap.
    for (let i = 0; i < smoke; i++) {
      const a = angle + (i + random() * .55) * tau / smoke, reach = .65 + random() * .93;
      write(0, .095 + random() * .19, 1.45 + random() * .46, .92 + random() * .63,
        Math.cos(a) * reach, .85 + random() * 1.42, Math.sin(a) * reach);
    }
    for (let i = 0; i < fire; i++) {
      const a = angle + (i + random() * .56) * tau / fire, reach = .28 + random() * .85;
      write(1, i === 0 ? 0 : random() * .075, .38 + random() * .29, 1.05 + random() * .52,
        Math.cos(a) * reach, .28 + random() * .95, Math.sin(a) * reach);
    }
    if (!this.settings.reducedFlash) write(2, 0, .14, 1.9, 0, 0, 0);
    this.counts[slot] = next - first;
    this.ends[slot] = end;
    // A Low burst can reuse a fuller slot. Invalidate those old billboards.
    for (; next < first + particlesPerBurst; next++) attrs.life.setY(next, 0);
    for (const attr of [attrs.origin, attrs.travel, attrs.life, attrs.variation]) attr.needsUpdate = true;
  }

  update(game) {
    const time = game.state.time;
    if (this.activeCount && (this.state !== game.state || this.viewRound !== game.state.round || time < this.lastTime)) {
      this.clear();
    }
    this.lastTime = time;
    let instances = 0, active = 0;
    for (let slot = 0; slot < bursts; slot++) {
      if (time >= this.ends[slot]) this.ends[slot] = -Infinity;
      else {
        instances = slot * particlesPerBurst + this.counts[slot];
        active++;
      }
    }
    this.activeCount = active;
    this.mesh.visible = active > 0;
    this.mesh.geometry.instanceCount = instances;
    this.mesh.material.uniforms.clock.value = time;
    this.mesh.material.uniforms.fullFlash.value = this.settings.reducedFlash ? 0 : 1;
  }

  clear() {
    this.ends.fill(-Infinity);
    this.counts.fill(0);
    this.activeCount = 0;
    this.mesh.visible = false;
    this.mesh.geometry.instanceCount = 0;
    const life = this.mesh.geometry.attributes.life;
    life.array.fill(0);
    life.needsUpdate = true;
    if (this.state) {
      this.cutoff = this.state.time;
      // Fixed simulation ticks can produce more than one detonation. Retire
      // only serials already issued at reset. Solo owns its full event counter;
      // the network receiver independently rejects replayed wire serials.
      const issued = this.game.network ? this.lastSerial : this.game.eventSerial;
      this.cutoffSerial = Number.isSafeInteger(issued) ? Math.max(this.lastSerial, issued) : this.lastSerial;
    }
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
    this.seen.clear();
  }
}
