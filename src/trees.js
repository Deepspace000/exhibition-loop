// Trees, built the way the trees of the Moreton Island simulator are (moreton/src/features.js): a trunk that leans and sways up to a fork,
// limbs that sweep out from it, twigs off the limbs, and a clump of leaves at every limb and twig end. Close up the clumps are drawn as
// single leaves with sky between them; the bark is streaked and blotched. Here every tree is a fixed model (a few of each kind), in a
// measure where the tree's height is 1, so one model serves trees of any size.
import * as THREE from 'three';
import { rng } from './world.js';

// fork: how far up the trunk divides; spread: how far the limbs reach; top0..top1: the heights of the limb ends; arch, kink: how the limbs bow;
// lean, wig: how crooked the trunk is; tr: trunk radius; rb: clump size; sc: clump shape; twig: twig length; hang: how far the leaves droop
// below their twig; por: how open the foliage is; K clumps on B limbs. leaf: [length, breadth, size, turn]; needles: she-oak and pine.
export const KINDS = {
  // from the island
  gum: { forms: [{ fork: 0.46, spread: 0.24, top0: 0.76, arch: 0.12, kink: 0.09, lean: 0.16, wig: 0.07 }, { fork: 0.22, spread: 0.4, top0: 0.62, arch: 0.24, kink: 0.13, lean: 0.14, wig: 0.09 }, { fork: 0.34, spread: 0.3, top0: 0.66, arch: 0.15, kink: 0.14, lean: 0.38, wig: 0.13 }],
    tr: 0.0165, por: 0.67, rb: 0.115, sc: [1, 1.05, 1], twig: 0.2, hang: 0.2, bark: [0.5, 0.47, 0.41], mott: 1, tint: [0.9, 1, 0.86], K: 11, B: 4, wide: 0.5 },
  bloodwood: { forms: [{ fork: 0.4, spread: 0.28, top0: 0.72, arch: 0.14, kink: 0.1, lean: 0.14, wig: 0.08 }, { fork: 0.26, spread: 0.38, top0: 0.62, arch: 0.22, kink: 0.13, lean: 0.2, wig: 0.1 }],
    tr: 0.018, por: 0.62, rb: 0.125, sc: [1, 1.05, 1], twig: 0.2, hang: 0.2, bark: [0.29, 0.23, 0.18], mott: 0.3, tint: [0.86, 0.98, 0.8], K: 11, B: 4, wide: 0.5 },
  sheoak: { forms: [{ fork: 0.12, spread: 0.2, top0: 0.26, top1: 1, arch: 0.07, kink: 0.07, lean: 0.1, wig: 0.05 }, { fork: 0.2, spread: 0.22, top0: 0.3, top1: 1, arch: 0.08, kink: 0.07, lean: 0.14, wig: 0.05 }],
    tr: 0.013, por: 0.66, rb: 0.085, sc: [0.9, 1.3, 0.9], twig: 0.12, hang: -0.45, bark: [0.2, 0.17, 0.15], mott: 0.3, tint: [0.82, 0.98, 0.78], K: 12, B: 4, needles: 1, wide: 0.42 },
  paperbark: { forms: [{ fork: 0.14, spread: 0.18, top0: 0.8, arch: 0.04, kink: 0.05, lean: 0.12, wig: 0.05 }, { fork: 0.34, spread: 0.2, top0: 0.78, arch: 0.05, kink: 0.05, lean: 0.1, wig: 0.05 }],
    tr: 0.021, por: 0.6, rb: 0.13, sc: [1, 1.15, 1], twig: 0.09, hang: 0.2, bark: [0.7, 0.68, 0.62], mott: 1, tint: [0.92, 1, 0.84], K: 11, B: 4, wide: 0.42 },
  banksia: { forms: [{ fork: 0.2, spread: 0.42, top0: 0.55, arch: 0.08, kink: 0.14, lean: 0.2, wig: 0.06 }, { fork: 0.3, spread: 0.38, top0: 0.6, arch: 0.08, kink: 0.16, lean: 0.34, wig: 0.08 }],      // coast banksia: low, gnarled, dark
    tr: 0.029, por: 0.58, rb: 0.2, sc: [1, 0.8, 1], twig: 0.24, hang: 0.1, bark: [0.19, 0.15, 0.12], mott: 0.3, tint: [0.72, 0.88, 0.66], K: 10, B: 4, wide: 0.8 },
  mangrove: { forms: [{ fork: 0.18, spread: 0.42, top0: 0.6, arch: 0.08, kink: 0.06, lean: 0.1, wig: 0.04 }, { fork: 0.12, spread: 0.46, top0: 0.56, arch: 0.1, kink: 0.08, lean: 0.14, wig: 0.05 }],
    tr: 0.026, por: 0.48, rb: 0.27, sc: [1, 0.75, 1], twig: 0.18, hang: 0.1, bark: [0.24, 0.21, 0.17], mott: 0.3, tint: [0.95, 1.22, 0.62], K: 8, B: 3, wide: 0.9 },
  bush: { forms: [{ fork: 0.1, spread: 0.5, top0: 0.5, arch: 0.08, kink: 0.1, lean: 0.1, wig: 0.04 }, { fork: 0.08, spread: 0.6, top0: 0.4, arch: 0.1, kink: 0.1, lean: 0.2, wig: 0.04 }],      // the bushes under the trees
    tr: 0.02, por: 0.6, rb: 0.32, sc: [1.1, 0.75, 1.1], twig: 0.24, hang: 0, bark: [0.24, 0.19, 0.15], mott: 0.3, tint: [0.95, 1, 0.75], K: 6, B: 3, leaf: [4.2, 1.1, 5.0, 3.0], wide: 1.1 },
  // Brisbane street and park trees
  lemon: { forms: [{ fork: 0.6, spread: 0.2, top0: 0.82, arch: 0.1, kink: 0.08, lean: 0.08, wig: 0.04 }, { fork: 0.52, spread: 0.24, top0: 0.8, arch: 0.12, kink: 0.1, lean: 0.12, wig: 0.05 }],      // lemon-scented gum: a tall bare powder-white trunk, a light crown far up
    tr: 0.0125, por: 0.7, rb: 0.085, sc: [1, 1.1, 1], twig: 0.15, hang: 0.3, bark: [0.82, 0.78, 0.72], mott: 0.5, tint: [0.9, 1, 0.86], K: 11, B: 4, wide: 0.32 },
  tuckeroo: { forms: [{ fork: 0.3, spread: 0.34, top0: 0.58, arch: 0.12, kink: 0.08, lean: 0.06, wig: 0.03 }, { fork: 0.36, spread: 0.3, top0: 0.62, arch: 0.1, kink: 0.08, lean: 0.1, wig: 0.04 }],      // tuckeroo: the round, dense, glossy street tree
    tr: 0.026, por: 0.5, rb: 0.2, sc: [1, 0.9, 1], twig: 0.17, hang: 0, bark: [0.36, 0.33, 0.29], mott: 0.6, tint: [0.8, 1, 0.74], K: 12, B: 4, leaf: [2.6, 1.3, 2.4, 2.4], wide: 0.7 },
  leopard: { forms: [{ fork: 0.42, spread: 0.26, top0: 0.72, arch: 0.16, kink: 0.1, lean: 0.12, wig: 0.06 }, { fork: 0.34, spread: 0.3, top0: 0.7, arch: 0.2, kink: 0.12, lean: 0.2, wig: 0.08 }],      // leopard tree: slender spotted trunk, a fine open crown
    tr: 0.016, por: 0.7, rb: 0.13, sc: [1.1, 0.8, 1.1], twig: 0.2, hang: 0.1, bark: [0.62, 0.6, 0.52], mott: 1.6, tint: [0.95, 1.08, 0.7], K: 11, B: 4, leaf: [3.4, 3.2, 5.5, 6.28], wide: 0.6 },
  fig: { forms: [{ fork: 0.24, spread: 0.46, top0: 0.56, arch: 0.14, kink: 0.1, lean: 0.06, wig: 0.04 }, { fork: 0.2, spread: 0.5, top0: 0.52, arch: 0.18, kink: 0.12, lean: 0.1, wig: 0.05 }],      // weeping fig: a broad dense dome on a short grey trunk
    tr: 0.04, por: 0.47, rb: 0.2, sc: [1.1, 0.85, 1.1], twig: 0.2, hang: -0.25, bark: [0.4, 0.38, 0.35], mott: 0.4, tint: [0.72, 0.95, 0.66], K: 14, B: 5, leaf: [2.4, 1.25, 2.6, 2.6], wide: 1.0 },
  mbf: { forms: [{ fork: 0.16, spread: 0.7, top0: 0.5, arch: 0.2, kink: 0.1, lean: 0.04, wig: 0.03 }, { fork: 0.2, spread: 0.64, top0: 0.54, arch: 0.22, kink: 0.12, lean: 0.06, wig: 0.03 }],      // Moreton Bay fig: enormous limbs, a very wide dark dome
    tr: 0.055, por: 0.45, rb: 0.22, sc: [1.15, 0.8, 1.15], twig: 0.24, hang: -0.2, bark: [0.4, 0.37, 0.33], mott: 0.4, tint: [0.62, 0.86, 0.58], K: 16, B: 6, leaf: [2.0, 1.05, 1.7, 2.2], wide: 1.6 },
  jac: { forms: [{ fork: 0.3, spread: 0.46, top0: 0.66, arch: 0.22, kink: 0.14, lean: 0.14, wig: 0.07 }, { fork: 0.36, spread: 0.42, top0: 0.7, arch: 0.2, kink: 0.14, lean: 0.2, wig: 0.08 }],      // jacaranda: wide and airy, feathery leaves, a mass of flower in spring
    tr: 0.024, por: 0.63, rb: 0.17, sc: [1.15, 0.75, 1.15], twig: 0.22, hang: 0.05, bark: [0.3, 0.27, 0.24], mott: 0.3, tint: [1, 1, 1], K: 13, B: 5, leaf: [3.2, 3.0, 5.0, 6.28], wide: 1.0 },
  poin: { forms: [{ fork: 0.5, spread: 0.85, top0: 0.84, top1: 0.96, arch: 0.1, kink: 0.12, lean: 0.1, wig: 0.06 }, { fork: 0.44, spread: 0.8, top0: 0.82, top1: 0.96, arch: 0.12, kink: 0.14, lean: 0.16, wig: 0.07 }],      // poinciana: a flat umbrella much wider than it is tall
    tr: 0.04, por: 0.62, rb: 0.26, sc: [1.25, 0.42, 1.25], twig: 0.3, hang: 0, bark: [0.42, 0.38, 0.33], mott: 0.5, tint: [1, 1, 1], K: 14, B: 5, leaf: [3.2, 3.0, 5.0, 6.28], wide: 1.7 },
  wattle: { forms: [{ fork: 0.22, spread: 0.36, top0: 0.6, arch: 0.14, kink: 0.12, lean: 0.2, wig: 0.08 }, { fork: 0.16, spread: 0.4, top0: 0.56, arch: 0.16, kink: 0.14, lean: 0.3, wig: 0.1 }],
    tr: 0.024, por: 0.6, rb: 0.18, sc: [1, 0.85, 1], twig: 0.2, hang: 0, bark: [0.2, 0.17, 0.14], mott: 0.3, tint: [1, 1, 1], K: 10, B: 3, leaf: [4.2, 1.1, 3.4, 2.0], wide: 0.8 },
  bottle: { forms: [{ fork: 0.56, spread: 0.3, top0: 0.8, arch: 0.1, kink: 0.08, lean: 0.03, wig: 0.02 }, { fork: 0.6, spread: 0.28, top0: 0.82, arch: 0.1, kink: 0.08, lean: 0.04, wig: 0.02 }],
    tr: 0.03, por: 0.58, rb: 0.15, sc: [1, 0.9, 1], twig: 0.16, hang: 0.1, bark: [0.5, 0.46, 0.4], mott: 0.6, tint: [0.86, 1, 0.76], K: 11, B: 4, wide: 0.6 },
  // hoop pine: one straight stem to the tip, limbs in rings up it, the needles in tufts at the ends
  hoop: { forms: [{ fork: 0.97, spread: 0.2, top0: 0.3, arch: 0.25, kink: 0.03, lean: 0.03, wig: 0.012, whorl: 1 }, { fork: 0.97, spread: 0.17, top0: 0.36, arch: 0.3, kink: 0.03, lean: 0.04, wig: 0.012, whorl: 1 }],
    tr: 0.017, por: 0.5, rb: 0.085, sc: [1.2, 0.7, 1.2], twig: 0.07, hang: 0, bark: [0.3, 0.27, 0.25], mott: 0.3, tint: [0.62, 0.84, 0.6], K: 22, B: 11, needles: 1, wide: 0.34 },
  // Norfolk Island pine: a dead straight stem, level limbs in even rings, a narrow spire; the tree of the Redcliffe foreshore
  norfolk: { forms: [{ fork: 0.98, spread: 0.2, top0: 0.3, arch: 0.12, kink: 0.02, lean: 0.015, wig: 0.006, whorl: 1 }, { fork: 0.98, spread: 0.18, top0: 0.32, arch: 0.14, kink: 0.02, lean: 0.02, wig: 0.006, whorl: 1 }],
    tr: 0.015, por: 0.47, rb: 0.075, sc: [1.5, 0.5, 1.5], twig: 0.06, hang: 0, bark: [0.3, 0.26, 0.23], mott: 0.3, tint: [0.56, 0.8, 0.56], K: 30, B: 15, needles: 1, wide: 0.3 },
  // palm: a slim grey trunk, bare to the top, and a head of long fronds that arch out and droop
  palm: { forms: [{ fork: 0.86, spread: 0.36, top0: 0.8, top1: 1, arch: 0.5, kink: 0.03, lean: 0.1, wig: 0.02 }, { fork: 0.88, spread: 0.32, top0: 0.78, top1: 1, arch: 0.55, kink: 0.03, lean: 0.18, wig: 0.03 }],
    tr: 0.014, por: 0.6, rb: 0.085, sc: [1.25, 0.4, 1.25], twig: 0.1, hang: 0.5, bark: [0.5, 0.47, 0.42], mott: 0.5, tint: [0.8, 1, 0.66], K: 27, B: 9, leaf: [5.5, 0.7, 2.6, 0.2], wide: 0.6 },
  // Illawarra flame tree: a cone, leaves broad; bare and scarlet with flower on some
  flame: { forms: [{ fork: 0.95, spread: 0.26, top0: 0.3, arch: 0.3, kink: 0.05, lean: 0.03, wig: 0.02, whorl: 1 }, { fork: 0.95, spread: 0.3, top0: 0.34, arch: 0.3, kink: 0.06, lean: 0.05, wig: 0.02, whorl: 1 }],
    tr: 0.02, por: 0.56, rb: 0.13, sc: [1.1, 0.9, 1.1], twig: 0.1, hang: 0, bark: [0.36, 0.33, 0.3], mott: 0.5, tint: [1, 1, 1], K: 18, B: 9, leaf: [2.2, 1.6, 2.2, 3.0], wide: 0.5 },
};

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], len = a => Math.hypot(a[0], a[1], a[2]), nor = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const ICO = (() => { const g = new THREE.IcosahedronGeometry(1, 0).attributes.position, o = []; for (let i = 0; i < g.count; i++) o.push([g.getX(i), g.getY(i), g.getZ(i)]); return o; })();
const ICO1 = (() => { const g = new THREE.IcosahedronGeometry(1, 1).attributes.position, o = []; for (let i = 0; i < g.count; i++) o.push([g.getX(i), g.getY(i), g.getZ(i)]); return o; })();

// One tree of a kind. `near`: the model for close up (rounder clumps, rounder wood).
export function treeGeo(kind, seed, near = true) {
  const S = KINDS[kind], F = S.forms[seed % S.forms.length], R = rng(seed * 7919 + 13), h1 = R(), h2 = R(), h3 = R(), pos = [], nrm = [], obj = [], pa = [];      // pa: part (0 leaves, 1 wood), clump size, shade, clump number
  const { fork, spread, top0, arch, kink, lean, wig } = F, top1 = F.top1 || 0.98, tr = S.tr, sc = S.sc, B = S.B, K = S.K, wph = h1 * 6.2832, ld = [Math.cos(h2 * 6.2832) * lean * (0.4 + 0.6 * h3), Math.sin(h2 * 6.2832) * lean * (0.4 + 0.6 * h3)];
  const TR = t => [ld[0] * t * t * fork + (Math.sin(t * 2.4 + wph) + 0.16 * Math.sin(t * 5.5 + wph * 1.7)) * wig * t, t * fork, ld[1] * t * t * fork + (Math.cos(t * 2.0 + wph) + 0.16 * Math.cos(t * 4.9 + wph * 2.3)) * wig * t];
  const limbAt = (P, E, u) => {
    const d = add(E, P, -1), l = len(d), v = 1 - u, side = nor([-d[2] + 0.001, 0, d[0]]), C = [P[0] + d[0] * 0.12, P[1] + d[1] * 0.6, P[2] + d[2] * 0.12], s1 = Math.sin(3.1416 * u), kk = s1 * kink * ((l * 37) % 1 > 0.5 ? 1 : -1) * l;
    return [v * v * P[0] + 2 * u * v * C[0] + u * u * E[0] + side[0] * kk, v * v * P[1] + 2 * u * v * C[1] + u * u * E[1] + s1 * arch * l * 0.6, v * v * P[2] + 2 * u * v * C[2] + u * u * E[2] + side[2] * kk];
  };
  const tube = (at, rad, rings, sides) => {      // a bent tube of wood
    const row = [];
    for (let k = 0; k <= rings; k++) {
      const u = k / rings, c = at(u), dir = nor(add(at(Math.min(1, u + 0.06)), at(Math.max(0, u - 0.06)), -1)); let ax = cross(dir, [0.31, 0, 0.95]); if (len(ax) < 0.05) ax = cross(dir, [1, 0, 0]); ax = nor(ax); const ay = cross(dir, ax), r = rad(u), ring = [];
      for (let i = 0; i < sides; i++) { const a = i / sides * 6.2832, n = add([ax[0] * Math.cos(a), ax[1] * Math.cos(a), ax[2] * Math.cos(a)], ay, Math.sin(a)); ring.push([add(c, n, r), n, [Math.cos(a) * 2.6, u * 2.6, Math.sin(a) * 2.6], 0.5 + 0.4 * u]); }
      row.push(ring);
    }
    for (let k = 0; k < rings; k++) for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; for (const q of [row[k][i], row[k][j], row[k + 1][i], row[k][j], row[k + 1][j], row[k + 1][i]]) { pos.push(...q[0]); nrm.push(...q[1]); obj.push(...q[2]); pa.push(1, 0, q[3], 0); } }
  };
  // trunk: wide at the foot where the roots start
  tube(t => TR(t), t => tr * (1 - 0.48 * t) * (1 + 0.3 * (1 - t) ** 3 + 0.9 * Math.max(0, 1 - t * 14) ** 2), near ? 8 : 4, near ? 7 : 4);
  const P1 = TR(1), limbs = [];
  for (let i = 0; i < B; i++) {
    const hb = R(), hb2 = R(), la = 6.2832 * (i / B + 0.3 * hb + h1); let P = P1, E, rad = 0.62;
    if (F.whorl) { const t = 0.2 + 0.74 * (i + 0.6 * hb) / B, reach = spread * (1.12 - t) * (0.75 + 0.4 * hb2) * 2.2; P = TR(t); E = [P[0] + Math.cos(la * 2.4) * reach, P[1] + reach * (top0 - 0.3) + 0.012, P[2] + Math.sin(la * 2.4) * reach]; rad = 0.42 * (1.15 - t); }
    else { const reach = spread * (0.55 + 0.6 * hb); E = [P1[0] + Math.cos(la) * reach, top0 + (top1 - top0) * hb2, P1[2] + Math.sin(la) * reach]; E[0] += ld[0] * (E[1] - fork); E[2] += ld[1] * (E[1] - fork); }
    limbs.push({ P, E, la: F.whorl ? la * 2.4 : la }); tube(u => limbAt(P, E, u), u => tr * rad * (1 - 0.68 * u), near ? 5 : 3, near ? 5 : 3);
  }
  if (F.whorl) limbs.push({ P: TR(0.9), E: add(TR(1), [0, 0.03, 0]), la: 0, tip: 1 });
  const V = near ? ICO1 : ICO, NK = K + (F.whorl ? 1 : 0);
  for (let k = 0; k < NK; k++) {
    const tip = k === K, L = tip ? limbs[B] : limbs[k % B], sec = k >= B && !tip ? 1 : 0, hk = R(), hk2 = R(), hk3 = R(), Q = limbAt(L.P, L.E, 1 - sec * (0.25 + 0.5 * hk));
    const twl = S.twig * (0.6 + 0.8 * hk3), tw = nor([Math.cos(hk * 6.2832 + L.la), 0.35 + 1.1 * (hk2 - 0.35), Math.sin(hk * 6.2832 + L.la)]).map(v => v * twl), bc = add(Q, tw, sec);
    if (sec) { const sd = nor([-tw[2], 0, tw[0] + 0.0001]); tube(u => { const s1 = Math.sin(3.1416 * u); return [Q[0] + tw[0] * u + sd[0] * s1 * (hk - 0.5) * 0.24 * twl, Q[1] + tw[1] * u + s1 * 0.16 * twl, Q[2] + tw[2] * u + sd[2] * s1 * (hk - 0.5) * 0.24 * twl]; }, u => tr * (0.3 - 0.23 * u), 3, 3); }
    const rb = S.rb * 1.22 * (0.8 + 0.45 * hk2) * (1 - 0.15 * sec) * (sec && hk3 < 0.12 ? 0 : 1) * (F.whorl ? 1.25 - 0.6 * bc[1] : 1); if (!rb) continue;      // some twigs have lost their leaves
    bc[1] += rb * sc[1] * S.hang; const ph = R() * 6.28;
    for (const q of V) {
      const bil = 1 + 0.36 * Math.sin(q[0] * 3.3 + ph) * Math.sin(q[1] * 2.9 + ph * 1.7) * Math.sin(q[2] * 3.1 + ph * 0.6) + 0.14 * Math.sin(q[0] * 7.1 + q[2] * 6.3 + ph), p = [bc[0] + q[0] * sc[0] * rb * bil, bc[1] + q[1] * sc[1] * rb * bil, bc[2] + q[2] * sc[2] * rb * bil];
      const out = nor([p[0] - P1[0] * 0.5, (p[1] - (top0 + fork) * 0.5) * 0.6, p[2] - P1[2] * 0.5]), n = nor(add([q[0] * 0.72, q[1] * 0.72, q[2] * 0.72], out, 0.28));      // lit partly as one crown
      pos.push(...p); nrm.push(...n); obj.push((q[0] + (k + 1) * 0.9) * 2.6, (q[1] + (k + 1) * 0.4) * 2.6, (q[2] + (k + 1) * 0.7) * 2.6);
      pa.push(0, rb, 0.58 + 0.42 * THREE.MathUtils.smoothstep(q[1] + (p[1] - 0.75) * 1.6, -0.9, 0.9), hk2);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('aObj', new THREE.Float32BufferAttribute(obj, 3)); g.setAttribute('aPa', new THREE.Float32BufferAttribute(pa, 4));
  g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}

// The same tree for far away: one billowing mass of leaves on a plain stem.
const ICO0 = (() => { const g = new THREE.IcosahedronGeometry(1, 0).attributes.position, o = []; for (let i = 0; i < g.count; i++) o.push([g.getX(i), g.getY(i), g.getZ(i)]); return o; })();
// far = true: the shape for trees a long way off, 20 triangles and no stem
export function treeLow(G, far = false) {
  const p = G.attributes.position, a = G.attributes.aPa, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], pos = [], nrm = [], obj = [], pa = [];
  for (let i = 0; i < p.count; i++) if (a.getX(i) < 0.5) { const v = [p.getX(i), p.getY(i), p.getZ(i)]; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); } }
  const c = [0, 1, 2].map(k => (lo[k] + hi[k]) / 2), e = [0, 1, 2].map(k => (hi[k] - lo[k]) / 2 * (far ? 0.82 : 0.94));
  for (const q of far ? ICO0 : ICO1) { const bil = 1 + 0.2 * Math.sin(q[0] * 4.3 + c[1] * 9) * Math.sin(q[1] * 3.9) * Math.sin(q[2] * 4.1 + 1) + 0.1 * Math.sin(q[0] * 8.1 + q[2] * 7.3 + q[1] * 5); pos.push(c[0] + q[0] * e[0] * bil, c[1] + q[1] * e[1] * bil, c[2] + q[2] * e[2] * bil); if (far) { const l = Math.hypot(q[0] * 0.45, q[1] * 0.45 + 1, q[2] * 0.45); nrm.push(q[0] * 0.45 / l, (q[1] * 0.45 + 1) / l, q[2] * 0.45 / l); } else nrm.push(...q); obj.push(q[0] * 7, q[1] * 7, q[2] * 7); pa.push(0.25, e[1], 0.62 + 0.38 * THREE.MathUtils.smoothstep(q[1], -0.9, 0.7), 0.5); }
  const r = 0.02, T = [[0, 0, 0], [c[0], c[1] - e[1] * 0.3, c[2]]];
  if (!far) for (let i = 0; i < 4; i++) { const A = k => [Math.cos(k * 1.5708), Math.sin(k * 1.5708)], a0 = A(i), a1 = A(i + 1); for (const [t, an] of [[0, a0], [0, a1], [1, a0], [0, a1], [1, a1], [1, a0]]) { pos.push(T[t][0] + an[0] * r * (1.3 - 0.5 * t), T[t][1], T[t][2] + an[1] * r * (1.3 - 0.5 * t)); nrm.push(an[0], 0, an[1]); obj.push(an[0] * 2.6, T[t][1] * 2.6, an[1] * 2.6); pa.push(1, 0, 0.75, 0); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('aObj', new THREE.Float32BufferAttribute(obj, 3)); g.setAttribute('aPa', new THREE.Float32BufferAttribute(pa, 4)); return g;
}

let NOISE = null;
const noise = () => NOISE || (NOISE = (() => { const t = new THREE.TextureLoader().load('moreton/assets/noise.png'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t; })());

const HEAD = `uniform sampler2D uNoise; uniform vec4 uLeafS; uniform vec3 uBark, uTreeK; varying vec3 vObj, vNo; varying vec4 vPa; varying float vLs;
  float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  vec3 leafLayer(vec2 p, float seed, vec2 slim, float dens, float turn, float m, float o){
    if(turn < 0.3) p.y += fract(sin(floor(p.x) * 12.9898 + seed) * 43758.5453);
    vec2 id = floor(p), f = fract(p) - 0.5; float h = hash12(id + seed), h2 = fract(h * 13.7);
    float sh = hash12(floor((id + 0.5 - o) / m / vec2(3.4, 3.0)) + 7.7), a = (fract(sh * 7.3) - 0.5) * turn * 0.9 + (h - 0.5) * turn * 0.45;
    dens *= mix(0.14, 1.0, step(0.3, sh));
    f += (vec2(h2, fract(h * 31.1)) - 0.5) * vec2(turn < 0.3 ? 0.6 : 0.34, 0.34);
    vec2 q = vec2(f.x * cos(a) - f.y * sin(a), f.x * sin(a) + f.y * cos(a));
    q.x += q.y * q.y * (h2 - 0.5) * 2.2;
    float d = length(q * slim), w = fwidth(d) * 0.8 + 0.006;
    return vec3((1.0 - smoothstep(0.5 - w, 0.5 + w, d)) * step(fract(h * 5.3), dens), h2, q.x * slim.x);
  }
  // how much of this point of a clump is leaf (0 sky .. 1 leaf), and the shade of the leaf there
  vec2 foliage(vec3 nView, vec3 toEye, float dist){
    vec3 tw = abs(normalize(vNo)); tw *= tw; tw /= tw.x + tw.y + tw.z; bool oak = uLeafS.w < 0.3;
    vec3 vO = oak ? vObj * vec3(2.6, 0.45, 2.6) : vObj;
    float n = (texture2D(uNoise, vO.zy * 0.2).g * tw.x + texture2D(uNoise, vO.xz * 0.2).g * tw.y + texture2D(uNoise, vO.xy * 0.2).g * tw.z) * 0.66
            + (texture2D(uNoise, vO.zy * 0.47 + 0.21).r * tw.x + texture2D(uNoise, vO.xz * 0.47 + 0.21).r * tw.y + texture2D(uNoise, vO.xy * 0.47 + 0.21).r * tw.z) * 0.34, n2 = texture2D(uNoise, vO.xy * 1.3 + 0.3).b;
    float rim = 1.0 - abs(dot(nView, toEye)), por = uTreeK.x - step(0.1, vPa.x) * 0.14, v = n - rim * 0.55 + (n2 - 0.5) * 0.36;
    float clump = smoothstep(por - 0.07, por + 0.07, v), alpha = clump, shade = 1.0;
    vec3 an = abs(normalize(vNo)); vec2 lp = an.y > 0.75 ? vObj.xz : an.x > an.z ? vObj.zy : vObj.xy;
    vec2 slim = uLeafS.xy, lsc = (oak ? vec2(20.0, 1.45) : vec2(uLeafS.z)) * vLs; float turn = an.y > 0.75 ? 6.28 : uLeafS.w, lw = oak ? fwidth(lp.x * lsc.x * 0.4) + fwidth(lp.y * lsc.y * 3.0) : fwidth(lp.x * lsc.x) + fwidth(lp.y * lsc.y);
    float nearL = 1.0 - smoothstep(0.18, 0.6, lw), dens = clamp(clump * 1.1, 0.0, 1.0); if(oak) dens = clamp(dens * 1.5 + 0.15 * clump, 0.0, 1.0);
    if(nearL > 0.0){
      vec3 l1 = leafLayer(lp * lsc, 1.0, slim, dens, turn, 1.0, 0.0), l2 = leafLayer(lp * lsc * 1.37 + 3.7, 7.0, slim, dens, turn, 1.37, 3.7), l3 = leafLayer(lp * lsc * 0.83 + 9.2, 13.0, slim, dens * 0.8, turn, 0.83, 9.2);
      vec3 lf = l1.x > 0.5 ? l1 : l2.x > 0.5 ? l2 : l3;
      float la = max(l1.x, max(l2.x, l3.x)) * smoothstep(0.1, 0.35, clump) * (1.0 - smoothstep(0.66, 0.9, rim)), core = smoothstep(por + 0.05, por + 0.2, v) * (oak ? 0.42 : 0.94);
      alpha = mix(clump, max(la, core), nearL);
      shade *= mix(1.0, mix(0.5, (0.78 + 0.6 * lf.y) * (1.0 + 0.18 * smoothstep(0.12, 0.0, abs(lf.z))), la), nearL);
    }
    shade *= mix(0.5 + 1.0 * n * n + 0.4 * (n2 - 0.5), 0.9 + 0.3 * n, nearL) * (0.78 + 0.34 * smoothstep(por, por + 0.22, n));
    return vec2(alpha, shade);
  }
`;
const VERT = `#include <begin_vertex>
  vObj = aObj; vNo = normal; vPa = aPa; vLs = 1.0;
  #ifdef USE_INSTANCING
  vObj += fract(vec3(instanceMatrix[3].x, instanceMatrix[3].z, instanceMatrix[3].x + instanceMatrix[3].z) * 0.137) * 9.0;
  vLs = max(aPa.y * length(instanceMatrix[1].xyz), 0.5);
  #endif`;

// The material of one kind of tree. Leaves take the tree's own colour (per tree); wood takes the kind's bark.
export function treeMat(kind) {
  const S = KINDS[kind], lf = S.needles ? [1.9, 1.0, 20, 0.16] : S.leaf || [4.7, 1.06, 2.96, 1.25];
  const U = { uNoise: { value: noise() }, uLeafS: { value: new THREE.Vector4(...lf) }, uBark: { value: new THREE.Vector3(...S.bark) }, uTreeK: { value: new THREE.Vector3(S.por - 0.1, S.mott, 0) } };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide }); m.alphaToCoverage = true;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute vec3 aObj; attribute vec4 aPa; varying vec3 vObj, vNo; varying vec4 vPa; varying float vLs;\n' + sh.vertexShader.replace('#include <begin_vertex>', VERT);
    sh.fragmentShader = HEAD + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float tAlpha = 1.0;
      if (vPa.x > 0.5) {              // bark: blotched and streaked, creamy patches where it has shed
        float b1 = texture2D(uNoise, vObj.xy * vec2(0.13, 0.5)).r, b2 = texture2D(uNoise, vObj.zy * vec2(0.3, 0.8) + 0.4).b; vec3 bk = uBark * (0.5 + 0.5 * b1);
        bk = mix(bk, bk * vec3(1.3, 1.16, 0.82), smoothstep(0.5, 0.7, b2) * min(uTreeK.y, 1.0)); bk = mix(bk, bk * vec3(0.62, 0.64, 0.7), smoothstep(0.62, 0.8, b1) * min(uTreeK.y, 1.0));
        bk = mix(bk, bk * 0.5, max(uTreeK.y - 1.0, 0.0) * smoothstep(0.55, 0.6, texture2D(uNoise, vObj.xy * vec2(0.9, 1.6)).g));      // (a leopard tree's dark spots)
        diffuseColor.rgb = bk * vPa.z;
      } else {
        vec3 fn = normalize(vNormal); vec2 fo = foliage(fn, normalize(vViewPosition), length(vViewPosition)); tAlpha = fo.x;
        if (tAlpha < 0.3) discard;
        diffuseColor.rgb *= 1.7 * fo.y * vPa.z * mix(vec3(0.84, 0.94, 1.0), vec3(1.2, 1.1, 0.86), vPa.w);          // each clump its own green
        if (!gl_FrontFacing) diffuseColor.rgb *= 0.62;                                                              // the shaded inside of the crown seen through the gaps
        diffuseColor.rgb = max(diffuseColor.rgb, vec3(0.012, 0.02, 0.008));
      }
      diffuseColor.a = tAlpha;`);
  };
  // shadows keep the gaps between the clumps
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  d.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute vec3 aObj; attribute vec4 aPa; varying vec3 vObj, vNo; varying vec4 vPa; varying float vLs;\n' + sh.vertexShader.replace('#include <begin_vertex>', VERT);
    sh.fragmentShader = 'uniform sampler2D uNoise; uniform vec3 uTreeK; varying vec3 vObj, vNo; varying vec4 vPa; varying float vLs;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if (vPa.x < 0.5) { vec3 tw = abs(normalize(vNo)); tw *= tw; tw /= tw.x + tw.y + tw.z; float n = texture2D(uNoise, vObj.zy * 0.2).g * tw.x + texture2D(uNoise, vObj.xz * 0.2).g * tw.y + texture2D(uNoise, vObj.xy * 0.2).g * tw.z; if (n < uTreeK.x - 0.12) discard; }`);
  };
  m.userData.depth = d; return m;
}
