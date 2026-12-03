// Final injury block from Riposte 5.6.0, src/01-core.js.
// Copyright (c) 2026 BenDBSS. The MIT notice is distributed in licenses/riposte-MIT.txt.
import * as T from '../../vendor/three/three.module.js';

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;
const fragmentShader = `
  uniform sampler2D frame;
  uniform vec2 aspect;
  uniform float hurt, shock, time, bloodLevel, pulseAmount;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noiseAt(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1,0)), f.x),
               mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
  }
  void main() {
    vec3 col = texture2D(frame, vUv).rgb;
    vec2 cd = vUv - 0.5;
    float e = smoothstep(0.18, 0.62, length(cd) * 1.35);
    float ed = length(cd * aspect) * 1.35;
    float nb = noiseAt(vUv * vec2(7.0,5.0)) * 0.6 + noiseAt(vUv * vec2(19.0,13.0)) * 0.4;
    float bloodHurt = hurt * bloodLevel;
    float thr = mix(1.5, 0.22, bloodHurt);
    float blood = smoothstep(thr, thr + 0.3, ed + (nb - 0.5) * 0.5) * smoothstep(0.02, 0.15, bloodHurt);
    float pulse = 1.0 + pulseAmount * 0.1 * sin(time * 7.0) * hurt * hurt;
    col = mix(col, col * vec3(0.6,0.07,0.05) + vec3(0.11,0,0), clamp(blood * pulse * bloodLevel, 0.0, 0.93));
    col *= 1.0 - hurt * 0.32 * smoothstep(0.05, 1.0, ed);
    col = mix(col, vec3(dot(col, vec3(0.3,0.59,0.11))), hurt * 0.4);
    vec3 hitColor = mix(vec3(0.28), vec3(0.5,0.02,0.02), bloodLevel);
    col = mix(col, hitColor, clamp(shock * e * 1.2, 0.0, 0.6));
    gl_FragColor = vec4(col, 1.0);
  }`;

export class InjuryComposite {
  constructor(renderer) {
    this.renderer = renderer;
    this.dimensions = new T.Vector2();
    this.motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.uniforms = {
      frame: {value: null}, aspect: {value: new T.Vector2(1,1)}, hurt: {value: 0},
      shock: {value: 0}, time: {value: 0}, bloodLevel: {value: 1}, pulseAmount: {value: 0},
    };
    this.material = new T.ShaderMaterial({name: 'confirmed-injury', vertexShader, fragmentShader,
      uniforms: this.uniforms, toneMapped: false, blending: T.NoBlending, depthTest: false, depthWrite: false});
    this.geometry = new T.PlaneGeometry(2, 2);
    const quad = new T.Mesh(this.geometry, this.material);
    quad.frustumCulled = false;
    this.scene = new T.Scene();
    this.scene.add(quad);
    this.camera = new T.Camera();
  }

  fit() {
    this.renderer.getDrawingBufferSize(this.dimensions);
    const {x: w, y: h} = this.dimensions;
    if (this.texture?.image.width === w && this.texture.image.height === h) return false;
    this.texture?.dispose();
    this.texture = new T.FramebufferTexture(w, h);
    // Display-space RGBA8 copy of the already tone-mapped world AND weapon.
    // Avoid a second color transform, depth attachment, or full scene re-render.
    this.texture.name = 'completed-weapon-and-world';
    this.uniforms.frame.value = this.texture;
    this.uniforms.aspect.value.set(w / Math.min(w,h), h / Math.min(w,h));
    return true;
  }

  prepare() {
    if (this.fit()) {
      this.uniforms.hurt.value = this.uniforms.shock.value = 0;
      this.draw();
    }
  }

  render(injury, time, settings) {
    if (this.renderer.getRenderTarget()) return;
    this.fit();
    const u = this.uniforms;
    u.hurt.value = injury.hurt;
    u.shock.value = injury.shock * (settings.reducedFlash ? .42 : 1);
    u.bloodLevel.value = settings.blood === 'off' ? 0 : settings.blood === 'reduced' ? .55 : 1;
    u.pulseAmount.value = settings.reducedFlash || settings.reducedMotion || this.motion.matches ? 0 : 1;
    u.time.value = time;
    this.draw();
  }

  draw() {
    const gpu = this.renderer, clear = gpu.autoClear;
    gpu.copyFramebufferToTexture(this.texture);
    try {
      gpu.autoClear = false;
      gpu.render(this.scene, this.camera);
    } finally { gpu.autoClear = clear; }
  }

  reset() {
    this.texture?.dispose();
    this.texture = this.uniforms.frame.value = null;
  }

  dispose() {
    this.reset();
    this.geometry.dispose();
    this.material.dispose();
  }
}
