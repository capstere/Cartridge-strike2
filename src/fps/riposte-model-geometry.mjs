// Procedural shape library for the seven licensed in-game model families.
// Adapted from Riposte: Frontline, public 5.6.0. Copyright (c) 2026 BenDBSS.
// MIT license and asset exclusions: licenses/riposte-MIT.txt and licenses/riposte-NOTICE.md.
import * as THREE from '../../vendor/three/three.module.js';
import {RoundedBoxGeometry} from '../../vendor/three/addons/geometries/RoundedBoxGeometry.js';
const V3=THREE.Vector3, TAU=2*Math.PI, hyp=Math.hypot, _v1=new V3();
const RING_REAR = new THREE.TorusGeometry(0.0092, 0.0024, 8, 24);
const G_BOX = new THREE.BoxGeometry(1, 1, 1), G_CYL = new THREE.CylinderGeometry(1, 1, 1, 14), G_CYL_O = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true);
function part(parent, geo, mat, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); parent.add(m); return m;
}
const bx = (p, mat, x, y, z, w, h, d, rx, ry, rz) => part(p, G_BOX, mat, x, y, z, w, h, d, rx, ry, rz);

const cz = (p, mat, x, y, z, r, len, geo = G_CYL) => part(p, geo, mat, x, y, z, r, len, r, Math.PI / 2, 0, 0);
const RBG = new Map();
function rgeo(w, h, d, r) {
  const k = `${w}|${h}|${d}|${r}`;

  if (!RBG.has(k)) { const g = new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)); g.userData.box = [w, h, d]; RBG.set(k, g); }
  return RBG.get(k);
}
const rb = (p, mat, x, y, z, w, h, d, r = 0.004, rx = 0, ry = 0, rz = 0) => part(p, rgeo(w, h, d, r), mat, x, y, z, 1, 1, 1, rx, ry, rz);
const G_CYL12 = new THREE.CylinderGeometry(1, 1, 1, 20), G_CAP = new THREE.CapsuleGeometry(1, 1, 4, 10), G_TOR = new THREE.TorusGeometry(1, 0.18, 8, 20);
const cy = (p, mat, x, y, z, r, len, rx = Math.PI / 2, ry = 0, rz = 0, geo = G_CYL12) => part(p, geo, mat, x, y, z, r, len, r, rx, ry, rz);
function rail(p, M, x, y, z, len, vertical) {

  rb(p, M.dark, x, y, z, vertical ? 0.008 : 0.022, vertical ? 0.022 : 0.008, len, 0.002);
  for (let i = 0; i < Math.floor(len / 0.012); i++) { const zz = z - len / 2 + 0.006 + i * 0.012; if (vertical) bx(p, M.dark, x + Math.sign(x) * 0.005, y, zz, 0.004, 0.024, 0.006); else bx(p, M.dark, x, y + 0.005, zz, 0.024, 0.004, 0.006); }
}
function curvedMag(parent, M, n, len, w, d, curve, mat) {

  const N = Math.max(8, n * 2), pts = [], front = [], rear = [], ds = len / N;
  let y = 0, z = 0;
  for (let i = 0; i <= N; i++) {
    const a = curve * i / N, nz = Math.cos(a), ny = -Math.sin(a), h = d / 2;
    front.push([z - nz * h, y - ny * h]); rear.push([z + nz * h, y + ny * h]);
    if (i < N) { y -= Math.cos(a + curve / N / 2) * ds; z -= Math.sin(a + curve / N / 2) * ds; }
  }
  front[0][1] += 0.012; rear[0][1] += 0.012;
  for (const q of front) pts.push([q[0], q[1], 0]); for (let i = N; i >= 0; i--) pts.push([rear[i][0], rear[i][1], 0]);
  prof(parent, mat || M.poly, pts, w, 0, 0.0035, 0.002);
  const a = curve;
  for (let i = 1; i < n; i += 2) {
    const t = i / n, aa = curve * t, k = Math.round(t * N), q = front[k];
    bx(parent, M.dark, 0, q[1], q[0] - 0.0005, w + 0.002, 0.004, 0.003, aa);
  }
  rb(parent, M.dark, 0, y - 0.006, z, w + 0.004, 0.014, d + 0.008, 0.003, a);
}

const PROF_GEO = new Map();

function profTrace(s, pts, rc) {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const P = pts[(i + n - 1) % n], V = pts[i], N = pts[(i + 1) % n], r0 = V.length > 2 ? V[2] : rc;
    const a = hyp(P[0] - V[0], P[1] - V[1]) || 1e-9, b = hyp(N[0] - V[0], N[1] - V[1]) || 1e-9, r = Math.min(r0, a * 0.5, b * 0.5);
    if (r < 1e-5) { if (i) s.lineTo(V[0], V[1]); else s.moveTo(V[0], V[1]); continue; }
    const sx = V[0] + (P[0] - V[0]) * r / a, sy = V[1] + (P[1] - V[1]) * r / a;
    if (i) s.lineTo(sx, sy); else s.moveTo(sx, sy);
    s.quadraticCurveTo(V[0], V[1], V[0] + (N[0] - V[0]) * r / b, V[1] + (N[1] - V[1]) * r / b);
  }
  s.closePath();
}

function profGeo(pts, w, r, rc, holes) {
  const k = JSON.stringify([pts, w, r, rc, holes]);
  let geo = PROF_GEO.get(k); if (geo) return geo;
  const sh = new THREE.Shape(); profTrace(sh, pts, rc);
  if (holes) for (const h of holes) { const hp = new THREE.Path(); profTrace(hp, h, rc); sh.holes.push(hp); }
  r = Math.min(r, w * 0.45);
  const depth = Math.max(w - 2 * r, 0.0006);
  geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: r > 0.0003, bevelThickness: r, bevelSize: r, bevelOffset: -r, bevelSegments: 1, curveSegments: 3, steps: 1 });
  geo.translate(0, 0, -depth / 2); geo.rotateY(-Math.PI / 2);

  const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv;
  for (let i = 0; i < P.count; i++) {
    const nx = Math.abs(N.getX(i)), ny = Math.abs(N.getY(i)), nz = Math.abs(N.getZ(i));
    if (nx >= ny && nx >= nz) U.setXY(i, P.getZ(i) * 9, P.getY(i) * 9); else if (ny >= nz) U.setXY(i, P.getX(i) * 9, P.getZ(i) * 9); else U.setXY(i, P.getX(i) * 9, P.getY(i) * 9);
  }
  geo.userData.low = { pts, w, rc, holes };
  PROF_GEO.set(k, geo); return geo;
}

function profLow(geo) {
  const L = geo.userData.low, k = 'low' + JSON.stringify(L);
  let g = PROF_GEO.get(k); if (g) return g;
  const sh = new THREE.Shape(); profTrace(sh, L.pts, Math.min(L.rc, 0.004));
  if (L.holes) for (const h of L.holes) { const hp = new THREE.Path(); profTrace(hp, h, 0); sh.holes.push(hp); }
  g = new THREE.ExtrudeGeometry(sh, { depth: L.w, bevelEnabled: false, curveSegments: 1, steps: 1 });
  g.translate(0, 0, -L.w / 2); g.rotateY(-Math.PI / 2);
  PROF_GEO.set(k, g); return g;
}

function prof(p, mat, pts, w, x = 0, r = 0.003, rc = 0.004, holes = null) { return part(p, profGeo(pts, w, r, rc, holes), mat, x, 0, 0, 1, 1, 1); }

function profAbove(pts, rc, y) {
  const sh = new THREE.Shape(); profTrace(sh, pts, rc);
  const P = sh.getPoints(6).filter((q, i, a) => !i || q.distanceTo(a[i - 1]) > 1e-6), out = [];
  if (P.length > 1 && P[0].distanceTo(P[P.length - 1]) < 1e-6) P.pop();
  for (let i = 0; i < P.length; i++) {
    const A = P[i], B = P[(i + 1) % P.length];
    if (A.y >= y) out.push([A.x, A.y, 0]);
    if (A.y >= y !== B.y >= y) out.push([A.x + (B.x - A.x) * (y - A.y) / (B.y - A.y), y, 0]);
  }
  return out;
}

function guard(p, mat, zF, zR, yTop, yBot, th, hTop = 0.006, w = 0.006) {
  const rr = Math.min(0.014, Math.abs(yTop - yBot) * 0.45), ri = Math.max(0.001, rr - th);
  const outer = [[zF, yTop, 0], [zF, yBot, rr], [zR, yBot, rr], [zR, yTop, 0]];
  const hole = [[zF + th, yTop - hTop, 0.001], [zF + th, yBot + th, ri], [zR - th, yBot + th, ri], [zR - th, yTop - hTop, 0.001]];
  return prof(p, mat, outer, w, 0, Math.min(0.0015, w * 0.3), 0.002, [hole]);
}

const CONE_GEO = new Map();
function cone(p, mat, x, y, z, rFront, rRear, len, seg = 20, open = false) {
  const k = rRear + '|' + rFront + '|' + seg + '|' + open;
  let geo = CONE_GEO.get(k); if (!geo) { geo = new THREE.CylinderGeometry(rRear, rFront, 1, seg, 1, open); CONE_GEO.set(k, geo); }
  return part(p, geo, mat, x, y, z, 1, len, 1, Math.PI / 2, 0, 0);
}

const SEC_GEO = new Map();
function zSection(p, mat, pts, z0, z1, r = 0.001, o = {}) {
  const holes = o.holes || null, rc = o.rc != null ? o.rc : 0.0015, seg = o.seg || 3, bev = o.bev || 1;
  const k = JSON.stringify([pts, z1 - z0, r, holes, rc, seg, bev]);
  let geo = SEC_GEO.get(k);
  if (!geo) {
    const sh = new THREE.Shape(); profTrace(sh, pts, rc);
    if (holes) for (const h of holes) { const hp = new THREE.Path(); profTrace(hp, h, rc); sh.holes.push(hp); }
    const depth = Math.max(z1 - z0 - 2 * r, 0.0005);
    geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelOffset: -r, bevelSegments: bev, curveSegments: seg, steps: 1 });
    geo.translate(0, 0, -depth / 2);
    const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv;
    for (let i = 0; i < P.count; i++) {
      const nx = Math.abs(N.getX(i)), ny = Math.abs(N.getY(i)), nz = Math.abs(N.getZ(i));
      if (nx >= ny && nx >= nz) U.setXY(i, P.getZ(i) * 9, P.getY(i) * 9); else if (ny >= nz) U.setXY(i, P.getX(i) * 9, P.getZ(i) * 9); else U.setXY(i, P.getX(i) * 9, P.getY(i) * 9);
    }
    geo.userData.sec = { pts, holes, rc, depth: z1 - z0 };
    SEC_GEO.set(k, geo);
  }
  return part(p, geo, mat, 0, 0, (z0 + z1) / 2, 1, 1, 1);
}

function secLow(geo) {
  const L = geo.userData.sec, k = 'low' + JSON.stringify(L);
  let g = SEC_GEO.get(k); if (g) return g;
  const sh = new THREE.Shape(); profTrace(sh, L.pts, Math.min(L.rc, 0.004));
  if (L.holes) for (const h of L.holes) { const hp = new THREE.Path(); profTrace(hp, h, Math.min(L.rc, 0.004)); sh.holes.push(hp); }
  g = new THREE.ExtrudeGeometry(sh, { depth: L.depth, bevelEnabled: false, curveSegments: 1, steps: 1 });
  g.translate(0, 0, -L.depth / 2);
  SEC_GEO.set(k, g); return g;
}

const RING_GEO = new Map();
function ringGeo(rOut, rIn, z0, z1, y, rr, seg, cut) {
  const k = JSON.stringify([rOut, rIn, z1 - z0, rr, seg, cut, cut ? [z0, y] : 0]);
  let geo = RING_GEO.get(k); if (geo) return geo;
  const h = (z1 - z0) / 2, pts = [];
  const arc = (cr, cz, a0) => { for (let i = 0; i <= (rr > 0 ? 3 : 0); i++) { const a = a0 + i / 3 * Math.PI / 2; pts.push(new THREE.Vector2(cr + Math.cos(a) * rr, cz + Math.sin(a) * rr)); } };
  arc(rIn + rr, -h + rr, Math.PI); arc(rOut - rr, -h + rr, Math.PI * 1.5); arc(rOut - rr, h - rr, 0); arc(rIn + rr, h - rr, Math.PI / 2); pts.push(pts[0].clone());
  geo = new THREE.LatheGeometry(pts, seg); geo.rotateX(Math.PI / 2);
  if (cut) {
    const [ya, za, yb, zb] = cut, s = (za - zb) / (ya - yb), zc = (z0 + z1) / 2, L = hyp(1, s), P = geo.attributes.position, N = geo.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      const z = P.getZ(i), w = (h - z) / (2 * h);
      P.setZ(i, z + w * (za + (P.getY(i) + y - ya) * s - zc + h));
      const nz = N.getZ(i);
      if (nz < 0) { const v = _v1.set(N.getX(i), N.getY(i) - nz * s / L, nz / L).normalize(); N.setXYZ(i, v.x, v.y, v.z); }
    }
    geo.computeBoundingBox(); geo.computeBoundingSphere();
  }
  geo.userData.ring = [rOut, rIn, z0, z1, y, 0, 12, cut];
  RING_GEO.set(k, geo); return geo;
}
function zRing(p, mat, rOut, rIn, z0, z1, y, o = {}) { return part(p, ringGeo(rOut, rIn, z0, z1, y, o.rr || 0, o.seg || 32, o.cut || null), mat, 0, y, (z0 + z1) / 2, 1, 1, 1); }

const IRON = { ring: 0.0075, foot: 0.035, wing: 0.009, post: 0.0045, ear: 0.0034, hole: { rifle: 0.095, smg: 0.13 } };
const IRON_K = 2 * Math.tan(THREE.MathUtils.degToRad(22));

function ironW(c, z, f) { return f * IRON_K * (c.info.adsZ - z); }

const IRON_GEO = new Map();
function ironRingGeo(r, t, dep) {
  const k = [r, t, dep].map((v) => v.toFixed(5)).join('|');
  let geo = IRON_GEO.get(k); if (geo) return geo;
  const h = dep / 2, R = r + t, f = r + Math.min(t * 0.8, dep * 0.3);
  const P = [[R, -h], [R, h], [R, h], [r, h], [r, h], [f, -h], [f, -h], [R, -h]].map((q) => new THREE.Vector2(q[0], q[1]));
  geo = new THREE.LatheGeometry(P, 40); geo.rotateX(Math.PI / 2);
  IRON_GEO.set(k, geo); return geo;
}

function ironRing(c, z, hole) {
  const t = ironW(c, z, IRON.ring), r = ironW(c, z, hole) / 2;
  part(c.g, ironRingGeo(r, t, 0.0025), c.M.sight, 0, c.info.sightY, z, 1, 1, 1);
  return c.info.sightY - r - t * 0.4;
}

function ironFoot(c, mat, z, y0, y1, dep) { return bx(c.g, mat, 0, (y0 + y1) / 2, z, ironW(c, z, IRON.foot), y1 - y0, dep); }

function gripProf(p, mat, zT, yT, zB, yB, d, w = 0.032, bulge = 0.003) {
  const dz = zB - zT, dy = yB - yT, L = hyp(dz, dy), ux = dz / L, uy = dy / L, nx = -uy, ny = ux, h = d / 2;
  const P = (t, off) => [zT + ux * t * L + nx * off, yT + uy * t * L + ny * off];
  return prof(p, mat, [P(0, -h), P(0, h), P(0.4, h + bulge), P(0.88, h + bulge * 0.4), P(1, h + 0.002, 0.004), P(1, -h - 0.001, 0.004), P(0.7, -h - bulge * 0.2), P(0.3, -h + bulge * 0.4)], w, 0, 0.003, 0.006);
}

let _lowGeo = new WeakMap();

function lowPolyGeometry(g) {
  if (_lowGeo.has(g)) return _lowGeo.get(g);
  const P = g.parameters || {}; let r = g;
  if (g.userData.box) r = new THREE.BoxGeometry(...g.userData.box);
  else if (g.userData.low) r = profLow(g);
  else if (g.userData.sec) r = secLow(g);
  else if (g.userData.ring) r = ringGeo(...g.userData.ring);
  else if (g.type === 'CylinderGeometry' && P.radialSegments > 8) r = new THREE.CylinderGeometry(P.radiusTop, P.radiusBottom, P.height, 8, 1, P.openEnded, P.thetaStart, P.thetaLength);
  else if (g.type === 'SphereGeometry' && P.widthSegments > 8) r = new THREE.SphereGeometry(P.radius, 8, 6, P.phiStart, P.phiLength, P.thetaStart, P.thetaLength);
  else if (g.type === 'TorusGeometry' && P.tubularSegments > 10) r = new THREE.TorusGeometry(P.radius, P.tube, 4, 10, P.arc);
  else if (g.type === 'CapsuleGeometry' && P.radialSegments > 6) r = new THREE.CapsuleGeometry(P.radius, P.length, 2, 6);
  _lowGeo.set(g, r); return r;
}

function mergeGunParts(parts) {
  if (!parts.length) return null;
  let nv = 0, ni = 0;
  for (const p of parts) { nv += p.geo.attributes.position.count; ni += p.geo.index ? p.geo.index.count : p.geo.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  const uv = new Float32Array(nv * 2);
  const v = new V3(), nm = new THREE.Matrix3();
  let vo = 0, io = 0;
  for (const p of parts) {
    const P = p.geo.attributes.position, N = p.geo.attributes.normal, n = P.count;
    nm.getNormalMatrix(p.m);
    if(p.geo.attributes.uv)uv.set(p.geo.attributes.uv.array,vo*2);
    for (let k = 0; k < n; k++) {
      v.fromBufferAttribute(P, k).applyMatrix4(p.m); v.toArray(pos, (vo + k) * 3);
      v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); v.toArray(nor, (vo + k) * 3);
    }
    if (p.geo.index) { const I = p.geo.index.array; for (let k = 0; k < I.length; k++) idx[io + k] = I[k] + vo; io += I.length; }
    else { for (let k = 0; k < n; k++) idx[io + k] = vo + k; io += n; }
    vo += n;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  return geo;
}

// These CPU templates are never attached to a live renderer. A complete teardown
// drops their references. Batched view/world buffers have independent ownership.
export function clearDonorShapeCaches(){
  for(const cache of [RBG,PROF_GEO,CONE_GEO,SEC_GEO,RING_GEO,IRON_GEO]){
    for (const shape of cache.values()) shape.dispose();
    cache.clear();
  }
  _lowGeo=new WeakMap();
}
export {THREE,V3,TAU,G_CYL_O,G_CYL,G_CYL12,G_BOX,G_CAP,G_TOR,RING_REAR,part,bx,cz,cy,rb,rail,curvedMag,prof,guard,cone,profTrace,profAbove,zSection,zRing,gripProf,IRON,ironW,ironRing,ironFoot,mergeGunParts,lowPolyGeometry};
