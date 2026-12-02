// Model-specific optics and fittings, 06p-accessoires.
// Adapted from Riposte: Frontline, public 5.6.0. Copyright (c) 2026 BenDBSS.
// MIT license and asset exclusions: licenses/riposte-MIT.txt and licenses/riposte-NOTICE.md.
import {THREE, V3, G_TOR, part, bx, cz, cy, rb, prof, cone, profTrace, profAbove, zSection, zRing, ironW, mergeGunParts} from './riposte-model-geometry.mjs';
const AGRIP_RAKE=.5, hyp=Math.hypot;
const ATT_BUILD = {};

function optLens(p, M, x, y, z, w, h) { const l = rb(p, M.lens, x, y, z, w, h, 0.002, 0.0005); l.renderOrder = 5; return l; }

const OPT_GLASS = new Map();
function optGlass(p, mat, pts, x, y, z, front = false) {
  const k = JSON.stringify(pts);
  let geo = OPT_GLASS.get(k);
  if (!geo) { const sh = new THREE.Shape(); profTrace(sh, pts, 0.0012); geo = new THREE.ShapeGeometry(sh, 6); OPT_GLASS.set(k, geo); }
  const l = part(p, geo, mat, x, y, z, 1, 1, 1, 0, front ? Math.PI : 0, 0); l.renderOrder = 5; return l;
}

function optReticle(c, mesh) { c.info.keep.push(mesh); return mesh; }

function optMarks(c, p, marks, y, z, mat = c.M.dot) {
  const geo = mergeGunParts(marks.map(([gm, x, yy]) => ({ geo: gm, m: new THREE.Matrix4().makeTranslation(x, yy, 0) })));
  for (const [gm] of marks) gm.dispose();
  return optReticle(c, part(p, geo, mat, 0, y, z, 1, 1, 1));
}

function optSight(c, centerY, zRear, k = 1) { c.info.sightY = centerY; c.info.adsZ = c.info.mount.optic.D * k + zRear; }
const G_TRI = new THREE.CylinderGeometry(1, 1, 1, 3);

ATT_BUILD.red = (c) => {
  const { g, M, info } = c, o = info.mount.optic, p = o.slide || g, small = !!o.slide, s = small ? 0.75 : 1.15, y0 = o.y, S = M.sight, K = M.rubber;
  const z0 = small ? o.z : o.z + 0.02;
  const hb = small ? 0.0015 : 0.0075, yB = y0 + hb - 0.0004;
  const L = 0.054 * s, zR = z0 + L / 2, zF = z0 - L / 2, wb = 0.027 * s, dH = 0.012 * s;
  const a = 0.014 * s, h = 0.02 * s, t = 0.003 * s, ch = 0.0035 * s;
  const yb = yB + 0.0094 * s, yc = yb + h * 0.47, ym = yb + h * 0.62, A = a + t;

  const win = [[-a * 0.88 + ch, yb], [a * 0.88 - ch, yb], [a * 0.9, yb + ch], [a, ym], [a - ch * 1.8, yb + h], [-a + ch * 1.8, yb + h], [-a, ym], [-a * 0.9, yb + ch]];
  const hood = [[-A * 0.9, yB, 0.001 * s], [A * 0.9, yB, 0.001 * s], [A, ym + t * 0.45], [A - ch * 1.8 + t * 0.45, yb + h + t], [-A + ch * 1.8 - t * 0.45, yb + h + t], [-A, ym + t * 0.45]];
  zSection(p, S, hood, zF, zF + dH, 0.0008 * s, { holes: [win], rc: 0.0013 * s, seg: 5, bev: 2 });
  const yw = yb + h / 2, zL = zF + dH * 0.55, lens = win.map(([x, y]) => [x * (1 + 0.0007 / a), (y - yw) * (1 + 0.0014 / h)]);
  optGlass(p, M.lens, lens, 0, yw, zL); optGlass(p, M.lensR, lens, 0, yw, zL - 0.0004, true);

  prof(p, S, [[zF + 0.003 * s, yB, 0], [zF + 0.003 * s, yb - 0.0003, 0], [zR, yb - 0.0003, 0.0045 * s], [zR, yB, 0.0012 * s]], wb, 0, 0.0014 * s, 0.001 * s);
  rb(p, S, 0, yb + 0.0008 * s, zR - 0.0065 * s, 0.0062 * s, 0.0024 * s, 0.005 * s, 0.0009 * s);
  bx(p, K, 0, yb + 0.001 * s, zR - 0.009 * s, 0.0036 * s, 0.0012 * s, 0.001 * s);
  const xd = 0.0062 * s, zd = zR - 0.019 * s;
  cy(p, M.metal, xd, yb + 0.0006 * s, zd, 0.0058 * s, 0.0016 * s, 0); cy(p, S, xd, yb + 0.0016 * s, zd, 0.0049 * s, 0.0012 * s, 0); cy(p, K, xd, yb + 0.0023 * s, zd, 0.0014 * s, 0.0004 * s, 0);

  const yk = yB + 0.0047 * s, xk = -wb / 2;
  rb(p, S, xk, yk, zR - 0.025 * s, 0.0014 * s, 0.0058 * s, 0.017 * s, 0.0006 * s);
  for (const [dz, plus] of [[0.0295, true], [0.0205, false]]) {
    cy(p, K, xk - 0.0007 * s, yk, zR - dz * s, 0.0021 * s, 0.0012 * s, 0, 0, Math.PI / 2);
    bx(p, M.metal, xk - 0.0013 * s, yk, zR - dz * s, 0.0003, 0.0004 * s, 0.0022 * s);
    if (plus) bx(p, M.metal, xk - 0.0013 * s, yk, zR - dz * s, 0.0003, 0.0022 * s, 0.0004 * s);
  }
  if (small) rb(p, S, 0, y0 + hb / 2 - 0.0002, z0, wb, hb + 0.0004, L - 0.004, 0.0005);
  else {

    const bw = wb + 0.002;
    rb(p, S, 0, y0 + hb / 2 - 0.0002, z0 + 0.003, bw, hb, L * 0.82, 0.0012);
    for (const sx of [-1, 1]) rb(p, S, sx * 0.0137, y0 - 0.0012, z0 + 0.003, 0.0034, 0.0075, L * 0.5, 0.0008);
    rb(p, M.metal, -bw / 2 - 0.0007, y0 + 0.0002, z0 + 0.003, 0.0016, 0.0082, 0.026, 0.0007);
    cy(p, M.metal, -bw / 2 - 0.0018, y0 + 0.001, z0 + 0.012, 0.0023, 0.0012, 0, 0, Math.PI / 2);
    cy(p, M.metal, bw / 2 + 0.0005, y0 - 0.001, z0 + 0.003, 0.0022, 0.0012, 0, 0, Math.PI / 2);
  }
  optSight(c, yc, o.z + (small ? 0.016 : 0.0325));
  const zD = zL + 0.0005;
  info.dot = optMarks(c, p, [[new THREE.CircleGeometry(ironW(c, zD, 0.0055) / 2, 20), 0, 0]], yc, zD);
};

ATT_BUILD.holo = (c) => {
  const { g, M, info } = c, o = info.mount.optic, p = o.slide || g, y0 = o.y, z0 = o.z, S = M.sight, K = M.rubber;
  const W = 0.046, hw = W / 2, zR = z0 + 0.048, zF = zR - 0.1, zH = zR - 0.058, zc = (zR + zF) / 2;
  const yc = y0 + 0.034, yT = y0 + 0.0525, yB = y0 + 0.0195, ww = 0.034, wh = 0.025;
  const win = (w, h, r) => [[-w / 2, yc - h / 2, r], [w / 2, yc - h / 2, r], [w / 2, yc + h / 2, r], [-w / 2, yc + h / 2, r]];

  rb(p, S, 0, y0 + 0.003, zc, 0.032, 0.006, 0.094, 0.0015);
  for (const sx of [-1, 1]) rb(p, S, sx * 0.0137, y0 - 0.0012, zc + 0.006, 0.0034, 0.0075, 0.034, 0.0008);
  cy(p, M.metal, -0.0182, y0 - 0.0008, zc + 0.006, 0.0058, 0.0056, 0, 0, Math.PI / 2);
  cy(p, M.metal, 0.0158, y0 - 0.0008, zc + 0.006, 0.0026, 0.0014, 0, 0, Math.PI / 2);

  prof(p, S, [[zF, y0 + 0.005, 0], [zF, yB, 0.007], [zR - 0.004, yB, 0.001], [zR - 0.004, y0 + 0.005, 0]], W - 0.001, 0, 0.0015, 0.002);
  rb(p, S, 0, y0 + 0.011, zF - 0.0005, W - 0.012, 0.008, 0.0016, 0.0012);
  for (const sx of [-1, 1]) for (const z of [zR - 0.012, zF + 0.012]) cy(p, M.metal, sx * (hw - 0.0004), y0 + 0.0105, z, 0.0016, 0.001, 0, 0, Math.PI / 2);

  const side = [[zH - 0.012, yB - 0.001, 0.002], [zH - 0.002, yT - 0.012, 0.004], [zH + 0.006, yT - 0.0025, 0.004], [zH + 0.016, yT, 0.004], [zR - 0.004, yT, 0.002], [zR - 0.004, yB - 0.001, 0]];
  for (const sx of [-1, 1]) prof(p, S, side, 0.004, sx * (hw - 0.002), 0.0012, 0.002);
  prof(p, S, profAbove(side, 0.002, yT - 0.0045), W - 0.006, 0, 0.0012, 0);

  zSection(p, S, [[-hw - 0.0008, y0 + 0.0045, 0.0015], [hw + 0.0008, y0 + 0.0045, 0.0015], [hw + 0.0008, yT + 0.0008, 0.009], [-hw - 0.0008, yT + 0.0008, 0.009]], zR - 0.0055, zR + 0.001, 0.0012, { holes: [win(ww, wh, 0.0035)], seg: 6, bev: 2 });
  const zG = zR - 0.009;
  zSection(p, S, win(ww + 0.003, wh + 0.003, 0.004), zG - 0.0016, zR - 0.005, 0.0006, { holes: [win(ww - 0.003, wh - 0.003, 0.0025)], seg: 6 });
  optLens(p, M, 0, yc, zG, ww - 0.001, wh - 0.001);

  const yp = y0 + 0.0135, zp = zR + 0.001;
  rb(p, S, 0, yp, zp + 0.0009, 0.036, 0.013, 0.0022, 0.001);
  for (const sx of [-1, 1]) {
    rb(p, K, sx * 0.0088, yp - 0.0016, zp + 0.0024, 0.0088, 0.0062, 0.0018, 0.0008);
    part(p, G_TRI, K, sx * 0.0088, yp - 0.0016, zp + 0.0034, 0.0019, 0.0008, 0.0019, Math.PI / 2, sx > 0 ? Math.PI : 0, 0);
    for (const dy of [-0.0045, 0.0045]) cy(p, M.metal, sx * 0.0155, yp + dy, zp + 0.0022, 0.0012, 0.0009);
  }
  cy(p, K, 0, yp + 0.0035, zp + 0.0024, 0.0026, 0.0018);

  for (const [dz, ang] of [[0.017, 0.5], [0.034, -0.4]]) {
    const z = zR - dz, y = yc - 0.002;
    part(p, G_TOR, S, hw, y, z, 0.0052, 0.0052, 0.0052, 0, Math.PI / 2, 0);
    cy(p, K, hw - 0.0002, y, z, 0.0047, 0.001, 0, 0, Math.PI / 2);
    cy(p, M.metal, hw + 0.0002, y, z, 0.0028, 0.001, 0, 0, Math.PI / 2);
    bx(p, K, hw + 0.0007, y, z, 0.0004, 0.0048, 0.0007, ang, 0, 0);
  }
  optSight(c, yc, z0 + 0.025, 0.97);
  const zr = zG + 0.0013, f = (k) => ironW(c, zr, k), R = f(0.03) / 2, lw = f(0.003), tk = f(0.008), d = R - lw * 1.5 + tk / 2;
  const tick = (w, h, x, y) => [new THREE.PlaneGeometry(w, h), x, y];
  info.dot = optMarks(c, p, [[new THREE.RingGeometry(R - lw, R, 64), 0, 0], [new THREE.CircleGeometry(f(0.004) / 2, 16), 0, 0],
    tick(lw, tk, 0, d), tick(lw, tk, 0, -d), tick(tk, lw, d, 0), tick(tk, lw, -d, 0)], yc, zr);
};

ATT_BUILD.acog = (c) => {
  const { g, M, info } = c, o = info.mount.optic, p = o.slide || g, y0 = o.y, z0 = o.z, S = M.sight, K = M.rubber, k = 0.000607;
  const yA = y0 + 0.0367;
  const P = (x, y, r) => { const q = [z0 + (x - 262.5) * k, yA - (y - 148) * k]; if (r !== undefined) q.push(r); return q; };
  const Pz = (x) => z0 + (x - 262.5) * k, Py = (y) => yA - (y - 148) * k, len = (a, b) => Math.abs(b - a) * k;

  prof(p, S, [P(128.3, 193.3, 0.002), P(285, 193.3, 0.002), P(285, 211.7, 0.001), P(128.3, 211.7, 0.001)], 0.032, 0, 0.0015, 0.002);
  for (const sx of [-1, 1]) rb(p, S, sx * 0.0137, y0 - 0.0045, Pz(206), 0.0034, 0.006, len(140, 275), 0.0008);
  prof(p, S, [P(168.3, 193.6, 0), P(190, 186.5, 0.002), P(208.3, 179.5, 0.003), P(271.7, 173, 0.002), P(272, 172, 0.001), P(291.7, 172, 0.002), P(291.7, 193.6, 0)], 0.022, 0, 0.0015, 0.002);
  for (const x of [151.7, 261.7]) {
    cy(p, M.metal, -0.0185, Py(203.3), Pz(x), 0.006, 0.005, 0, 0, Math.PI / 2);
    bx(p, K, -0.0211, Py(203.3), Pz(x), 0.0006, 0.0085, 0.0013);
    cy(p, M.metal, 0.0165, Py(203.3), Pz(x), 0.0032, 0.0012, 0, 0, Math.PI / 2);
  }

  const RB = 0.0205;
  zRing(p, S, RB, 0.0176, Pz(139.5), Pz(205), yA, { rr: 0.0012, seg: 48, cut: [yA + RB, Pz(139.5), yA - RB, Pz(168.3)] });
  cy(p, S, 0, yA, Pz(201), 0.0178, len(196, 206));
  zRing(p, S, 0.0178, 0.0158, Pz(193.5), Pz(196.5), yA);
  part(p, new THREE.CircleGeometry(0.0162, 32), M.glass, 0, yA, Pz(195.5), 1, 1, 1, 0, Math.PI, 0);
  prof(p, S, [P(147, 116), P(147, 96, 0.001), P(150, 93.3, 0.001), P(160, 93.3, 0.001), P(163.3, 96, 0.001), P(163.3, 116)], 0.004, 0, 0.0008, 0.001);

  cone(p, S, 0, yA, (Pz(203) + Pz(271.7)) / 2, 0.0198, 0.0154, len(203, 271.7), 32);
  cy(p, S, 0, yA, (Pz(271) + Pz(316)) / 2, 0.0154, len(271, 316));
  cy(p, S, 0, yA + 0.0165, Pz(284), 0.0095, 0.005, 0); cy(p, S, 0, Py(115), Pz(284), 0.0086, 0.01, 0); cy(p, K, 0, Py(112.5), Pz(284), 0.0088, 0.0012, 0);
  cy(p, S, 0.0165, yA, Pz(285), 0.0075, 0.005, 0, 0, Math.PI / 2); cy(p, S, 0.0215, yA, Pz(285), 0.0062, 0.008, 0, 0, Math.PI / 2);
  cy(p, S, -0.0158, yA - 0.0005, Pz(285), 0.006, 0.004, 0, 0, Math.PI / 2);

  cy(p, S, 0, yA, (Pz(315) + Pz(345)) / 2, 0.0172, len(315, 345)); cy(p, M.metal, 0, yA, Pz(333), 0.0185, 0.003);
  for (const sy of [1, -1]) { rb(p, S, 0, yA + sy * 0.0176, Pz(326), 0.008, 0.0045, len(315, 337), 0.0012); cz(p, M.metal, 0, yA + sy * 0.0186, Pz(328.5), 0.0022, len(315, 342)); }
  cy(p, M.metal, 0.0188, yA, Pz(347), 0.003, 0.004, 0, 0, Math.PI / 2);

  cy(p, S, 0, yA, (Pz(344) + Pz(369)) / 2, 0.017, len(344, 369));
  zRing(p, K, 0.0172, 0.0136, Pz(368), Pz(383.3), yA, { rr: 0.0018, seg: 48 });
  prof(p, S, [P(362, 121), P(362, 103, 0.001), P(366, 95, 0.001), P(369.5, 95, 0.001), P(373.3, 103, 0.001), P(373.3, 121)], 0.0022, 0, 0.0006, 0.001);
  optSight(c, yA, z0 + 0.073, 0.72);

  const tanH = 0.0175 / (info.adsZ - Pz(383.3));
  info.vmFov = Math.atan(tanH) * 360 / Math.PI;

  const zl = Pz(369) + 0.0005, rl = 0.0137, H = 2 * tanH * (info.adsZ - zl), f = (q) => q * H;
  const mask = optReticle(c, part(p, new THREE.CircleGeometry(rl, 32), M.ocMask, 0, yA, zl, 1, 1, 1)); mask.renderOrder = -10; mask.visible = false; info.ocular = mask;
  optReticle(c, part(p, new THREE.CircleGeometry(rl, 32), M.ocTint, 0, yA, zl + 0.0002, 1, 1, 1)).renderOrder = 5;
  optMarks(c, p, Array.from({ length: 12 }, (_, i) => [new THREE.RingGeometry(rl * (0.64 + i * 0.03), rl, 48), 0, 0]), yA, zl + 0.0003, M.ocShade).renderOrder = 6;

  const ch = f(0.05), cw = f(0.036), t = f(0.005), al = hyp(cw / 2, ch), ang = Math.atan2(cw / 2, ch);
  const arm = (s) => { const gm = new THREE.PlaneGeometry(t, al); gm.rotateZ(s * ang); return [gm, s * cw / 4, -ch / 2]; };
  info.dot = optMarks(c, p, [arm(1), arm(-1)], yA, zl + 0.0004);
  const lw = f(0.0035), bl = f(0.15), el = rl * 0.18;
  optMarks(c, p, [[new THREE.PlaneGeometry(lw, bl), 0, -ch * 1.08 - bl / 2], [new THREE.PlaneGeometry(el, lw), rl - el / 2, 0], [new THREE.PlaneGeometry(el, lw), -rl + el / 2, 0]], yA, zl + 0.0004, M.ink);
};

const SIL_LEN = { rifle: 0.17, smg: 0.16, sniper: 0.21, shotgun: 0.18, pistol: 0.115 };
ATT_BUILD.sil = (c) => {
  const { g, M, info } = c, mz = info.mount.muzzle, len = SIL_LEN[info.kind], r = Math.max(mz.r * 1.9, info.kind === 'pistol' ? 0.0125 : 0.0185);
  cy(g, M.dark, 0, mz.y, mz.z - len / 2 + 0.01, r, len);
  cy(g, M.metal, 0, mz.y, mz.z + 0.004, r * 0.92, 0.014);
  cy(g, M.metal, 0, mz.y, mz.z - len + 0.012, r * 0.96, 0.008);
  for (let i = 1; i < 4; i++) part(g, G_TOR, M.metal, 0, mz.y, mz.z - len * i / 4, r * 1.02, r * 1.02, r * 0.35);
  info.muzzle.position.z = mz.z - len - 0.008;
};
ATT_BUILD.comp = (c) => {
  const { g, M, info } = c, mz = info.mount.muzzle, r = Math.max(mz.r * 1.55, 0.0125), len = info.kind === 'pistol' ? 0.034 : 0.052;
  cy(g, M.metal, 0, mz.y, mz.z - len / 2 + 0.004, r, len);
  cy(g, M.dark, 0, mz.y, mz.z - len + 0.004, r * 0.7, 0.004);
  for (let i = 0; i < 3; i++) bx(g, M.dark, 0, mz.y + r * 0.96, mz.z - 0.01 - i * len / 4, r * 0.9, 0.003, len / 8);
  for (let i = 0; i < 2; i++) for (const sx of [-1, 1]) bx(g, M.dark, sx * r * 0.98, mz.y + r * 0.2, mz.z - 0.014 - i * len / 3, 0.003, r * 0.55, len / 9);
  info.muzzle.position.z = mz.z - len - 0.006;
};
ATT_BUILD.brake = (c) => {
  const { g, M, info } = c, mz = info.mount.muzzle, r = Math.max(mz.r * 1.9, 0.016), len = info.kind === 'sniper' ? 0.085 : 0.064;
  cy(g, M.dark, 0, mz.y, mz.z - len / 2 + 0.004, r, len);
  for (let i = 0; i < 3; i++) cy(g, M.metal, 0, mz.y, mz.z - 0.012 - i * (len - 0.02) / 3, r * 1.18, 0.004);
  for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) bx(g, M.poly, sx * r * 0.99, mz.y, mz.z - 0.022 - i * (len - 0.03) / 2, 0.003, r * 0.9, 0.012);
  info.muzzle.position.z = mz.z - len - 0.008;
};
ATT_BUILD.choke = (c) => {
  const { g, M, info } = c, mz = info.mount.muzzle, r = mz.r * 1.32, len = 0.05;
  cy(g, M.dark, 0, mz.y, mz.z - len / 2 + 0.005, r, len);
  for (let i = 0; i < 3; i++) part(g, G_TOR, M.metal, 0, mz.y, mz.z - 0.008 - i * 0.015, r * 1.02, r * 1.02, r * 0.3);
  cy(g, M.metal, 0, mz.y, mz.z - len + 0.007, r * 0.78, 0.004);
  info.muzzle.position.z = mz.z - len - 0.006;
};

function underGrip(c, shape, frame) {
  const { info } = c;
  info.gripDef.L = info.gripDef.L.concat([shape]);
  if (frame) { info.gripL.set(...shape.c); info.lFrame = frame; }
}
ATT_BUILD.vgrip = (c) => {
  const { g, M, info } = c, u = info.mount.under;
  rb(g, M.dark, 0, u.y - 0.006, u.z, 0.032, 0.012, 0.046, 0.003);
  rb(g, M.poly, 0, u.y - 0.047, u.z, 0.024, 0.075, 0.028, 0.009);
  for (let i = 0; i < 3; i++) rb(g, M.dark, 0, u.y - 0.034 - i * 0.016, u.z - 0.0138, 0.02, 0.006, 0.003, 0.001);
  rb(g, M.dark, 0, u.y - 0.088, u.z, 0.028, 0.006, 0.032, 0.003);
  underGrip(c, { c: [0, u.y - 0.047, u.z], h: [0.012, 0.0375, 0.014], r: 0.009 }, 'Lv');
};
ATT_BUILD.agrip = (c) => {

  const { g, M, info } = c, u = info.mount.under, A = AGRIP_RAKE, L = 0.066, y0 = u.y - 0.011;
  const d = [Math.sin(A), -Math.cos(A)], p = [Math.cos(A), Math.sin(A)];
  const at = (t, k) => [u.z + d[0] * t + p[0] * k, y0 + d[1] * t + p[1] * k];
  const hw = (t) => 0.0155 - 0.003 * t / L;
  rb(g, M.dark, 0, u.y - 0.006, u.z, 0.032, 0.012, 0.056, 0.003);
  const front = [-0.004, 0.012, 0.02, 0.028, 0.036, 0.044, 0.052].map((t, i) => [...at(t, -hw(t) + (i > 1 && i % 2 === 0 ? 0.0022 : 0)), i > 1 ? 0.006 : 0.004]);
  const pts = [...front, [...at(L, -hw(L) - 0.002), 0.008], [...at(L + 0.004, 0), 0.01], [...at(L, hw(L) + 0.002), 0.008], [...at(-0.004, hw(0)), 0.004]];
  prof(g, M.poly, pts, 0.027, 0, 0.005, 0.004);
  rb(g, M.dark, 0, ...[at(L + 0.001, 0)[1], at(L + 0.001, 0)[0]], 0.028, 0.008, 0.03, 0.003, -A);
  const ce = at(L * 0.5, 0);
  underGrip(c, { c: [0, ce[1], ce[0]], h: [0.0135, L / 2 + 0.004, 0.015], r: 0.009, rx: -A }, 'La');
};
ATT_BUILD.bipod = (c) => {
  const { g, M, info } = c, u = info.mount.under, y = u.y - 0.003;
  rb(g, M.metal, 0, y - 0.004, u.z, 0.04, 0.012, 0.034, 0.003);

  for (const sx of [-1, 1]) {
    rb(g, M.dark, sx * 0.014, y - 0.014, u.z - 0.05, 0.007, 0.01, 0.13, 0.002);
    cy(g, M.metal, sx * 0.014, y - 0.011, u.z + 0.012, 0.0055, 0.014, 0, 0, Math.PI / 2);
    rb(g, M.rubber, sx * 0.014, y - 0.014, u.z - 0.119, 0.008, 0.011, 0.012, 0.003);
  }

  if (info.gripDef) info.gripDef.L = info.gripDef.L.concat([{ c: [0, y - 0.01, u.z - 0.045], h: [0.02, 0.01, 0.083], r: 0.003 }]);
};

ATT_BUILD.laser = (c) => {
  const { g, M, info } = c, s = info.mount.side;
  if (s.under) {
    rb(g, M.dark, 0, s.y - 0.011, s.z, 0.016, 0.018, 0.038, 0.002);
    optReticle(c, cz(g, M.dot, 0, s.y - 0.011, s.z - 0.0205, 0.003, 0.003));
    info.laser = new V3(0, s.y - 0.011, s.z - 0.024);
    return;
  }
  const x = s.x - 0.0095;
  rb(g, M.metal, s.x - 0.002, s.y, s.z, 0.008, 0.008, 0.022, 0.0015);
  rb(g, M.dark, x, s.y, s.z - 0.004, 0.011, 0.022, 0.048, 0.0025);
  rb(g, M.metal, x - 0.0062, s.y + 0.004, s.z - 0.004, 0.0016, 0.006, 0.01, 0.0006);
  optReticle(c, cz(g, M.dot, x, s.y + 0.003, s.z - 0.0295, 0.003, 0.003));
  info.laser = new V3(x, s.y + 0.003, s.z - 0.032);
};

ATT_BUILD.xmag = (c) => { c.info.magExt = c.info.tubeFed ? 1 : 1.35; };
ATT_BUILD.fmag = (c) => {
  const { M, info } = c, raw = info.buildMag;
  if (!raw) return;
  info.buildMag = (parent, ext) => {
    raw(parent, ext);

    const b = new THREE.Box3().setFromObject(parent), w = b.max.x - b.min.x; let low = null;
    parent.traverse((o) => { if (o.isMesh) { const bb = new THREE.Box3().setFromObject(o); if (!low || bb.min.y < low.min.y) low = bb; } });
    rb(parent, M.dotW, 0, low.min.y + 0.002, low.max.z - 0.006, Math.min(0.02, w * 0.8), 0.014, 0.006, 0.001);
    rb(parent, M.dark, 0, low.min.y + 0.026, (low.min.z + low.max.z) / 2, w + 0.002, 0.006, (low.max.z - low.min.z) - 0.006, 0.001);
  };
};
export {ATT_BUILD};
export function clearOpticShapes(){for(const geometry of OPT_GLASS.values())geometry.dispose();OPT_GLASS.clear();}
