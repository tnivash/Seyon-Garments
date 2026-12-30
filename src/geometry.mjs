// Drafts the garments, grades them to each person, drapes the cloth with a physics simulation, and writes site/geo/*.js
// All parts: node src/geometry.mjs      Some parts: node src/geometry.mjs tee hoodie
import fs from 'node:fs';
import os from 'node:os';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { MeshoptEncoder } from "meshoptimizer";
import { stand, solid, grade } from './human.mjs';
const { sin, cos, abs, max, min, hypot, PI, atan2, floor, sqrt, sign, round } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k / 4; }, smax = (a, b, k) => -smin(-a, -b, k);
const ell = (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2]; return (hypot(x, y, z) - 1) * min(r[0], r[1], r[2]); };
function cone(p, a, b, ra, rb) {
  const d0 = b[0] - a[0], d1 = b[1] - a[1], d2 = b[2] - a[2], q0 = p[0] - a[0], q1 = p[1] - a[1], q2 = p[2] - a[2], t = clamp((q0 * d0 + q1 * d1 + q2 * d2) / (d0 * d0 + d1 * d1 + d2 * d2));
  return hypot(q0 - d0 * t, q1 - d1 * t, q2 - d2 * t) - mix(ra, rb, t);
}
function prof(T, y) { // smooth lookup of [y, halfWidth, halfDepth, zOffset]
  const L = T.length - 1; if (y <= T[0][0]) return T[0]; if (y >= T[L][0]) return T[L];
  let i = 0; while (y > T[i + 1][0]) i++;
  const h = T[i + 1][0] - T[i][0], t = (y - T[i][0]) / h, t2 = t * t, t3 = t2 * t;
  const tan = (j, k) => j === 0 || j === L ? 0 : (T[j + 1][k] - T[j - 1][k]) / (T[j + 1][0] - T[j - 1][0]);
  return [y, 1, 2, 3].map((v, k) => k ? (2 * t3 - 3 * t2 + 1) * T[i][k] + (t3 - 2 * t2 + t) * h * tan(i, k) + (3 * t2 - 2 * t3) * T[i + 1][k] + (t3 - t2) * h * tan(i + 1, k) : v);
}
const slab = (p, w, d, z, y0, y1) => { const q = (hypot(p[0] / w, (p[2] - z) / d) - 1) * min(w, d) * 1.15, v = max(y0 - p[1], p[1] - y1); return v > 0 ? hypot(max(q, 0), v) : max(q, v); };
const m = p => [abs(p[0]), p[1], p[2]];

/* ---------- drafting figures: the measurements every garment is first cut to ---------- */
const man = {
  torso: [[.84, .15, .105, -.005], [.94, .166, .116, -.01], [1.07, .143, .1, 0], [1.24, .17, .119, .006], [1.34, .172, .11, .002], [1.41, .125, .08, -.008], [1.47, .06, .06, -.01]],
  sh: [.174, 1.378, -.008], L1: .28, L2: .245, ra: [.056, .041, .027], hand: 1.02,
  hip: [.088, .87, 0], kn: [.104, .485, .012], an: [.114, .085, -.02], rl: [.09, .055, .036], neck: .053, bust: 0, hs: 1,
};
const woman = {
  torso: [[.84, .15, .105, -.008], [.93, .17, .116, -.014], [1.08, .115, .083, 0], [1.24, .142, .1, .004], [1.33, .143, .092, 0], [1.4, .105, .068, -.008], [1.46, .047, .05, -.01]],
  sh: [.147, 1.362, -.008], L1: .269, L2: .231, ra: [.043, .033, .022], hand: .9,
  hip: [.085, .87, 0], kn: [.085, .485, .012], an: [.088, .085, -.02], rl: [.09, .05, .031], neck: .042, bust: .056, hs: .95, soft: 1,
};
const LOWER = .44, DIR = [.6429, -.7660]; // arms are modelled raised, then lowered by this angle
const rot2 = (x, y, a) => { const c = cos(a), s = sin(a); return [x * c + y * s, y * c - x * s]; };
const frame = (f, p, th = 0) => { const [dx, dy] = rot2(DIR[0], DIR[1], th), x = p[0] - f.sh[0], y = p[1] - f.sh[1]; return [x * dx + y * dy, y * dx - x * dy, p[2] - f.sh[2]]; }; // [along arm, outward, forward]
function shoe(f, p) { // plain low sneaker
  const x = p[0] - f.an[0] - .002 - .09 * p[2], y = p[1], z = p[2], k = f === woman ? .9 : 1, Z = (z - .046) / (.134 * k), w = mix(.034, .045, ss(-.05, .08, z)) * k;
  const out = (s, g) => (((abs(x) / (w * s + g)) ** 2.4 + abs(Z * (1 - g * 6)) ** 3) ** (1 / 2.6) - 1) * .04;
  const sole = smax(out(1, .003), abs(y - .0135) - .0135, .008), top = z < .03 ? mix(.108, .096, ss(-.07, .03, z)) : mix(.096, .044, ss(.03, .15, z));
  const up = smax(out(sqrt(max(.05, 1 - .66 * clamp(y / top, 0, 1.15) ** 2.4)), 0), y - top, .024), base = max(up, .004 - y);
  return smin(smin(sole, base, .006), ell([x, y, z], [0, .102, -.02], [.045 * k, .011, .049 * k]), .012);
}
const slope = (f, p, e) => cone(p, [.012, 1.468, -.014], [f.sh[0] - .012, f.sh[1] + .008, -.01], .034 + e, f.ra[0] * .86 + e); // neck-to-shoulder line

/* ---------- the people who wear them ---------- */
export const PEOPLE = {
  man: { cut: man, male: 1, muscle: .55, weight: .45 }, woman: { cut: woman, male: 0, muscle: .45, weight: .45, height: .52 }, kid: { cut: man, male: 1, age: .15, muscle: .5, weight: .5 },
};
const made = {};
export function person(name) {
  if (made[name]) return made[name]; const { cut: f, ...spec } = PEOPLE[name], b = stand(spec), g = grade(b, { ...f, prof: y => prof(f.torso, y), sideTop: slopeTop(f) }), s = solid(b, new URL(`../node_modules/.cache/seyon/${name}-${createHash('md5').update(JSON.stringify(spec)).digest('hex').slice(0, 10)}.bin`, import.meta.url).pathname), J = b.J, k = g.k;
  // where the arm begins, looked up quickly anywhere near the shoulder
  const h = .02 * k, o = [J.sho[0] - .15 * k, J.sho[1] - .30 * k, -.17 * k], n = [24, 22, 19], S = new Float32Array(n[0] * n[1] * n[2]); for (let c = 0, q = 0; c < n[2]; c++) for (let b2 = 0; b2 < n[1]; b2++) for (let a = 0; a < n[0]; a++) S[q++] = g.side(g.back([o[0] + a * h, o[1] + b2 * h, o[2] + c * h]));
  const side = p => { const X = clamp((abs(p[0]) - o[0]) / h, 0, n[0] - 1.001), Y = clamp((p[1] - o[1]) / h, 0, n[1] - 1.001), Z = clamp((p[2] - o[2]) / h, 0, n[2] - 1.001), i = floor(X), j = floor(Y), l = floor(Z), u = X - i, v = Y - j, w = Z - l, c = i + n[0] * (j + n[1] * l), y = n[0], z = n[0] * n[1]; return mix(mix(mix(S[c], S[c + 1], u), mix(S[c + y], S[c + y + 1], u), v), mix(mix(S[c + z], S[c + z + 1], u), mix(S[c + z + y], S[c + z + y + 1], u), v), w) + max(0, o[0] - abs(p[0])) * -.9 + max(0, abs(p[0]) - o[0] - (n[0] - 1) * h) * .9; };
  const skin = p => { const t = ss(J.hip[1] - .13 * k, J.hip[1] - .05 * k, p[1]) * ss(J.sho[1] + .03 * k, J.sho[1] - .03 * k, p[1]) * ss(J.sho[0], J.sho[0] - .04 * k, abs(p[0])), r = s.raw(p); return t > 0 ? min(r, mix(r, s.soft(p), t)) : r; }; // the torso is taken smooth, but never inside the real skin // the torso is taken smooth
  const w = p => ss(-.05, .10, side(p)), turnBy = (p, a) => { const [x, y] = rot2(abs(p[0]) - J.sho[0], p[1] - J.sho[1], a); return [x + J.sho[0], y + J.sho[1], p[2]]; };
  // distance to the body with its arms lowered by th; start on the torso (0) or on the arm (1)
  const posed = (p, th, start, field = skin) => { let r = start ? turnBy(p, -th) : [abs(p[0]), p[1], p[2]], q; for (let t = 0; t < 4; t++) { q = turnBy(p, -th * w(r)); if (abs(q[0] - r[0]) + abs(q[1] - r[1]) < .0008) { r = q; break; } r = [mix(r[0], q[0], .8), mix(r[1], q[1], .8), q[2]]; } return hypot(q[0] - r[0], q[1] - r[1]) > .012 ? 9 : field(r); };
  const ft = b.X.slice(0, 13380).filter(p => p[0] > 0 && p[1] < .07 * k + .01), z0 = min(...ft.map(p => p[2])), z1 = max(...ft.map(p => p[2])), fs = (z1 - z0 + .022) / .268, sz = (z0 + z1) / 2 - .046 * fs + .002, sx = J.ank[0], foot = p => shoe(man, [(abs(p[0]) - sx) / fs + man.an[0], p[1] / fs, (p[2] - sz) / fs]) * fs;
  return made[name] = { ...g, name, under: name === 'kid' ? ['kid-shorts', 'kid-joggers'] : ['shorts', 'joggers'], b, J, f, skin, side, posed, foot, soft: s.soft, raw: s.raw };
}
const slopeTop = f => { const x = f.neck + .035; let y = 1.6; while (slope(f, [x, y, -.012], 0) > 0) y -= .001; return y; };

/* ---------- garments ---------- */
const ax = x => sqrt(x * x + .0016);
const crease = p => sin(ax(p[0]) * 19 + p[1] * 25 + 2.2 * sin(p[1] * 9 + p[2] * 11 + p[0] * 7)) * .6 + sin(p[1] * 39 - p[0] * 15 + 2 * sin(p[2] * 17 + p[0] * 8)) * .4;
const hips = f => { const g = pants(f, { ease: .032, knee: .06, ankle: .05, cut: .5, plain: 1 }); return p => p[1] > 1.06 ? 9 : max(g(p), p[1] - 1.01) - .009; };
const neckCut = (o, p) => p[1] > 1.55 || p[1] < 1.3 ? -1 : o.neck - hypot(p[0], min(0, p[1] - 1.462) * (o.scoop || 1), p[2] - .012);
function top(f, o) {
  const chest = prof(f.torso, 1.27), hip = hips(f), A = f.L1, B = A + f.L2, r0 = f.ra[0] + .009, r1 = f.ra[1] + o.sleeve, r2 = f.ra[2] + o.cuff;
  return p0 => {
    const p = m(p0), [, w, d, z] = prof(f.torso, p[1]), low = ss(1.32, 1.05, p[1]); let W = w + o.ease, D = d + o.ease * 1.05;
    W = mix(W, max(W, chest[1] + o.ease * o.hang), low); D = mix(D, max(D, chest[2] + o.ease * o.hang * .9), low);
    let r = slab(p, W, D, z + (f.bust ? .012 * low : 0), o.hem - .06, 1.47);
    if (f.bust) r = smin(r, hypot(p[0] - .06, p[1] - 1.235, p[2] - .055) - f.bust - o.ease * .75, .08); else r = smin(r, ell(p, [.07, 1.30, .064], [.08, .06, .06]) - o.ease * .7, .06);
    if (!o.noHip) r = smin(r, max(hip(p), o.hem - .06 - p[1]), .03);
    const q = frame(f, p), a = o.long ? smin(cone(q, [0, 0, 0], [A, 0, 0], r0, r1), cone(q, [A, 0, 0], [B * 1.03, 0, 0], r1, r2), .03) : cone(q, [0, 0, 0], [A * (o.cut + .12), 0, 0], r0, r1);
    r = smin(r, a + crease(p0) * .002, .045) + crease(p0) * .0022 * ss(1.36, 1.2, p[1]); r = smin(r, slope(f, p, .009), .045);
    if (o.hood) {
      const u = [p[0], p[1] - 1.462, p[2] + .02], ring = hypot(hypot(u[0] / 1.1, u[2]) - .092, (u[1] + u[2] * .36) * .82) - .029;
      r = smin(r, ring, .024); r = smin(r, ell(p, [0, 1.395, -.13], [.112, .108, .046]), .04); r += .003 * sin(p0[0] * 60 + p0[1] * 30) * ss(-.09, -.13, p[2]) * ss(1.3, 1.36, p[1]);
    } else r = smin(r, cone(p, [0, 1.42, -.012], [0, 1.5, 0], f.neck + .02, f.neck + .014), .05);
    return r;
  };
}
const armhole = p => (abs(p[0]) - .185) * .927 + (p[1] - 1.262) * .375; // positive on the sleeve
const topClips = (f, o) => [ // [hems, neckline]; inside is negative
  p0 => { const p = m(p0), sl = armhole(p) + (.172 - f.sh[0]) * .927 > -.003 && p[1] > .8 ? frame(f, p)[0] - (o.long ? f.L1 + f.L2 + .004 : f.L1 * o.cut) : -1; return max(o.hem - p[1], sl); },
  p0 => o.hood ? (p0[1] > 1.4 ? .066 - hypot(p0[0], min(0, p0[1] - 1.47) * .8, p0[2] - .004) : -1) : max(neckCut(o, m(p0)), p0[1] - 1.535),
];
function pants(f, o) {
  return p0 => {
    const p = m(p0), [, w, d, z] = prof(f.torso, max(p[1], .93)); let r = slab(p, w + .016, d + .018, z, .86, 1.1);
    const leg = smin(cone(p, [f.hip[0] + .004, f.hip[1], f.hip[2]], f.kn, f.rl[0] + o.ease, f.rl[1] + o.knee), cone(p, f.kn, [f.an[0], f.an[1] - .06, f.an[2]], f.rl[1] + o.knee, f.rl[2] + o.ankle), .04);
    r = smin(r, ell(p, [.075, .9, -.055], [.075, .085, .07]) - .016, .06); r = smin(r, leg, .07); if (o.plain) return r;
    r = max(r, min(.008 + .05 * (.8 - p[1]), .03) - p[0] - max(0, p[1] - .79) * 3); // keep the two legs apart
    return r + crease(p0) * .0022 * ss(.95, .8, p[1]);
  };
}
const pantsClips = o => [p => o.cut - p[1], p => p[1] - 1.0];
function dress(f) {
  const t = top(f, D);
  return p0 => {
    const a = atan2(p0[2], p0[0]), sw = clamp((1.1 - p0[1]) / .65) ** .85, g = ss(1.06, .5, p0[1]);
    const W = mix(.132, .285, sw), Z = mix(.1, .225, sw), pl = (sin(a * 11 + .8 * sin(a * 3)) * .6 + sin(a * 17 + 1.3) * .3) * .017 * g;
    return smin(t(p0), slab(p0, W + pl, Z + pl, -.002, .3, 1.13), .035);
  };
}
const D = { ease: .013, hang: .2, hem: .95, sleeve: .026, cuff: .02, neck: .096, scoop: .8, cut: .64, noHip: 1 };
const T = { ease: .025, hang: 1.05, hem: .83, sleeve: .026, cuff: .02, neck: .086, cut: .80 };
const H = { ease: .036, hang: 1.1, hem: .83, sleeve: .031, cuff: .015, long: 1, hood: 1 };
const L = { ease: .022, hang: 1.25, hem: .80, sleeve: .024, cuff: .024, long: 1, neck: .086 };
const J = { ease: .022, knee: .031, ankle: .02, cut: .108 }, S = { ease: .03, knee: .05, ankle: .05, cut: .53 }, P = { ease: .02, knee: .034, ankle: .036, cut: .098 };
const legRib = p => p[1] < .165 ? .8 : 1, topRib = p => p[1] < .89 && armhole(p) < 0 ? .84 : armhole(p) > .2 && frame(man, m(p))[0] > man.L1 + man.L2 - .055 ? .8 : 1;

/* ---------- meshing ---------- */
function mesh(f, clip, { h, lo, hi, analytic, snap = 1 }) { // surface nets, snapped to the surface, then trimmed
  const o = lo, n = [0, 1, 2].map(a => floor((hi[a] - lo[a]) / h) + 1), id = (i, j, k) => i + n[0] * (j + n[1] * k), g = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) g[id(i, j, k)] = f([o[0] + i * h, o[1] + j * h, o[2] + k * h]);
  const grad = p => { const e = min(.0025, h * .3), r = [0, 1, 2].map(a => { const u = [...p], v = [...p]; u[a] += e; v[a] -= e; return f(u) - f(v); }), l = hypot(...r) || 1; return [r.map(x => x / l), l / (2 * e)]; };
  const V = [], cell = new Int32Array(g.length).fill(-1), c8 = new Float64Array(8);
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let neg = 0; for (let b = 0; b < 8; b++) { c8[b] = g[id(i + (b & 1), j + (b >> 1 & 1), k + (b >> 2))]; if (c8[b] < 0) neg++; } if (!neg || neg === 8) continue;
    let c = 0; const s = [0, 0, 0];
    for (let a = 0; a < 8; a++) for (const e of [1, 2, 4]) if (!(a & e)) { const u = c8[a], v = c8[a | e]; if (u < 0 !== v < 0) { const t = u / (u - v); c++; s[0] += (a & 1) + (e === 1 ? t : 0); s[1] += (a >> 1 & 1) + (e === 2 ? t : 0); s[2] += (a >> 2) + (e === 4 ? t : 0); } }
    let p = [i, j, k].map((v, a) => o[a] + (v + s[a] / c) * h);
    for (let r = 0; r < 2; r++) { const [N, G] = grad(p), d = clamp(f(p) / max(G, .3), -h * .6, h * .6); p = p.map((v, a) => v - N[a] * d); }
    cell[id(i, j, k)] = V.length; V.push(p);
  }
  const F = [], st = [1, n[0], n[0] * n[1]];
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) for (let a = 0; a < 3; a++) {
    const x = id(i, j, k), A = g[x] < 0; if (A === g[x + st[a]] < 0) continue; const b = st[(a + 1) % 3], c = st[(a + 2) % 3], Q = [cell[x], cell[x - b], cell[x - b - c], cell[x - c]];
    if (Q[0] < 0 || Q[1] < 0 || Q[2] < 0 || Q[3] < 0) continue; if (!A) Q.reverse(); F.push([Q[0], Q[1], Q[2]], [Q[0], Q[2], Q[3]]);
  }
  let r = clip ? cut(V, F, clip, snap ? h * .3 : 0) : { V, F };
  r = biggest(r.V, r.F); return { P: r.V, I: r.F, N: analytic ? r.V.map(p => grad(p)[0]) : null };
}
function cut(V0, F, clip, snap, extra) { // keep the part where clip < 0, with a clean edge
  const V = V0.map(p => [...p]), C = V.map(clip), X = extra?.map(e => [...e]);
  if (snap) V.forEach((p, i) => { if (abs(C[i]) < snap) { const e = 1e-4, G = [0, 1, 2].map(a => { const q = [...p]; q[a] += e; return (clip(q) - C[i]) / e; }), l = G.reduce((s, v) => s + v * v, 0); if (l > .2 && l < 3) { V[i] = p.map((v, a) => v - G[a] * C[i] / l); C[i] = 0; } } });
  const made = new Map(), E = (a, b) => { if (C[a] === 0) return a; if (C[b] === 0) return b; const k = a < b ? a * 1e6 + b : b * 1e6 + a; if (!made.has(k)) { const t = C[a] / (C[a] - C[b]); made.set(k, V.length); V.push(V[a].map((v, i) => mix(v, V[b][i], t))); X?.push(X[a].map((v, i) => mix(v, X[b][i], t))); C.push(0); } return made.get(k); };
  const out = []; for (const t of F) { let ins = 0; for (const v of t) if (C[v] < 0) ins++; if (ins === 3) out.push(t); else if (ins) { const q = []; for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3]; if (C[a] < 0) q.push(a); if (C[a] < 0 !== C[b] < 0) q.push(E(a, b)); } for (let i = 1; i < q.length - 1; i++) out.push([q[0], q[i], q[i + 1]]); } }
  return { V, F: out, X };
}
function compact(V, F, ...more) { const map = new Int32Array(V.length).fill(-1), P = [], M = more.map(() => []); const I = F.map(t => t.map(v => { if (map[v] < 0) { map[v] = P.length; P.push(V[v]); more.forEach((a, i) => M[i].push(a[v])); } return map[v]; })).filter(t => t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]); return [P, I, ...M]; }
function biggest(V, F) {
  const par = V.map((_, i) => i), find = x => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; }; for (const t of F) { par[find(t[0])] = find(t[1]); par[find(t[1])] = find(t[2]); }
  const cnt = new Map(); for (const t of F) { const r = find(t[0]); cnt.set(r, (cnt.get(r) || 0) + 1); } const big = [...cnt].sort((a, b) => b[1] - a[1])[0][0]; const [P, I] = compact(V, F.filter(t => find(t[0]) === big)); return { V: P, F: I };
}
const mirror = g => { const n = g.P.length, fx = v => [-v[0], v[1], v[2]]; return { P: [...g.P, ...g.P.map(fx)], N: g.N && [...g.N, ...g.N.map(fx)], I: [...g.I, ...g.I.map(t => [t[0] + n, t[2] + n, t[1] + n])] }; };
function normals(P, I) {
  const N = P.map(() => [0, 0, 0]);
  for (const [a, b, c] of I) { const A = P[a], u0 = P[b][0] - A[0], u1 = P[b][1] - A[1], u2 = P[b][2] - A[2], v0 = P[c][0] - A[0], v1 = P[c][1] - A[1], v2 = P[c][2] - A[2], x = u1 * v2 - u2 * v1, y = u2 * v0 - u0 * v2, z = u0 * v1 - u1 * v0; for (const q of [a, b, c]) { N[q][0] += x; N[q][1] += y; N[q][2] += z; } }
  return N.map(v => { const l = hypot(...v) || 1; return v.map(x => x / l); });
}
const neighbours = (P, I) => { const nb = P.map(() => new Set()); for (const [a, b, c] of I) { nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); } return nb.map(s => [...s]); };
const rimEdges = I => { const e = new Map(); for (const t of I) for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3]; if (!e.delete(b * 1e6 + a)) e.set(a * 1e6 + b, [a, b]); } return [...e.values()]; };

/* ---------- cloth simulation ---------- */
function garment(f, clips, B, dr, sdfH = .0088) {
  const g = mesh(f, p => max(clips[0](p), clips[1](p)), { h: sdfH, lo: dr.legs ? [-.3, .02, -.26] : dr.wide ? [-.56, .36, -.3] : [-.62, .7, -.26], hi: dr.legs ? [.3, 1.08, .26] : [dr.wide ? .56 : .62, 1.6, dr.wide ? .3 : .24] });
  const rest = g.P.map(p => [...p]), edge = rest.map(p => clips.map(c => clamp(-c(p) / .08))), k = B.k; g.P = rest.map(p => B.to(p, dr.legs ? 1 : dr.wide ? 2 : 0));
  drape(g.P, g.I, rest, B, dr, clips); const N = normals(g.P, g.I), nb = neighbours(g.P, g.I);
  let off = rest.map((r, i) => r.map((v, a) => v - g.P[i][a])); for (let q = 0; q < 5; q++) off = off.map((d, i) => d.map((v, a) => mix(v, nb[i].reduce((s, j) => s + off[j][a], 0) / nb[i].length, .7))); off.forEach((d, i) => rest[i] = d.map((v, a) => v + g.P[i][a]));
  let A = g.P, C; for (let i = 0; i < 24; i++) { A = A.map((p, j) => { let x = 0, y = 0, z = 0; for (const q of nb[j]) { x += A[q][0]; y += A[q][1]; z += A[q][2]; } const m = nb[j].length; return [mix(p[0], x / m, .7), mix(p[1], y / m, .7), mix(p[2], z / m, .7)]; }); if (i === 4) C = A; }
  const cav = g.P.map((p, i) => { const d = Q => (Q[i][0] - p[0]) * N[i][0] + (Q[i][1] - p[1]) * N[i][1] + (Q[i][2] - p[2]) * N[i][2]; return [clamp((d(C) * 230 + d(A) * 90) / k, -1, 1)]; }); // folds: positive in valleys
  const out = { P: g.P, N, I: g.I, rest, edge, cav }; hem(out, .0045 * sqrt(k)); return out;
}
function hem(g, t = .0045) { // turn the edge in so the cloth has visible thickness
  const map = new Map(), dup = v => { if (!map.has(v)) { map.set(v, g.P.length); g.P.push(g.P[v].map((x, i) => x - g.N[v][i] * t)); g.N.push(g.N[v]); for (const k of ['rest', 'edge', 'cav', 'flat', 'seam']) g[k]?.push(g[k][v]); } return map.get(v); };
  for (const [a, b] of rimEdges(g.I)) { const c = dup(a), d = dup(b); g.I.push([b, a, c], [b, c, d]); }
}
const wrapFile = n => new URL(`../node_modules/.cache/seyon/wrap-${n}.json`, import.meta.url), BINS = 36;
function outline(B, g, name) { // farthest the trousers reach, every centimetre of height and ten degrees around
  const T = {}; for (const p of g.P) { const z = p[2] - B.J.hip[2], y = round(p[1] * 100), a = floor((atan2(p[0], z) / (2 * PI) + 1) * BINS) % BINS, r = hypot(p[0], z); (T[y] ??= new Array(BINS).fill(0))[a] = max(T[y][a], r); } fs.mkdirSync(new URL('.', wrapFile(name)), { recursive: true }); fs.writeFileSync(wrapFile(name), JSON.stringify(T)); return g;
}
function wrapOf(B, names) { // distance outside those trousers
  const all = names.map(n => JSON.parse(fs.readFileSync(wrapFile(n)))), at = (y, a) => max(0, ...all.map(T => T[y]?.[(a + BINS) % BINS] || 0)); return p => { const z = p[2] - B.J.hip[2], q = (atan2(p[0], z) / (2 * PI) + 1) * BINS - .5, a = floor(q), t = q - a, y = floor(p[1] * 100), v = p[1] * 100 - y, R = mix(mix(at(y, a), at(y, a + 1), t), mix(at(y + 1, a), at(y + 1, a + 1), t), v); return hypot(p[0], z) - R; };
}
function drape(P, I, R, B, dr, clips) { // cloth cut slightly larger than the body, dropped onto it while the arms come down
  const { J, k, L1, L2 } = B, nV = P.length, legs = !!dr.legs, w = new Float64Array(nV).fill(1), side = R.map(p => sign(p[0]) || 1), low = R.map(p => p[1] < .8), hole = R.map(p => legs ? -1 : B.side(p)), cy = [], yi = y => { let a = 0, b = 1.7; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (B.Y(m) < y) a = m; else b = m; } return a; }; for (let i = 0; i <= 200; i++) cy.push(yi(i * .009)); const canon = y => { const q = clamp(y / .009, 0, 199.99), i = floor(q); return mix(cy[i], cy[i + 1], q - i); };
  const over = dr.over && wrapOf(B, dr.over), gap = p => (.0065 + (dr.wide ? .024 * ss(.95, .7, canon(p[1])) : 0) + (B.f.bust && !legs ? .006 * ss(1.12, 1.2, canon(p[1])) * ss(1.36, 1.3, canon(p[1])) : 0)) * mix(1, k, .5), grad = (f, p) => { const e = .003, v = [0, 1, 2].map(a => { const u = [...p], q = [...p]; u[a] += e; q[a] -= e; return f(u) - f(q); }), l = hypot(...v) || 1; return v.map(x => x / l); };
  P.forEach((p, i) => { const nk = -clips[1](R[i]), fixed = nk < (legs ? .03 : .014) || (dr.hood && (R[i][1] > 1.435 || (R[i][2] < -.095 && R[i][1] > 1.3))); if (fixed) w[i] = 0; const d = B.skin(p), t = fixed && legs ? .006 * mix(1, k, .5) : -9; if (d < .005 || t > 0) { const n = grad(B.skin, p), m = max(.005, t > 0 ? t : d) - d; P[i] = p.map((v, a) => v + n[a] * clamp(m, -.045, .045)); } });
  const nb = neighbours(P, I), hoops = P.map((_, i) => !w[i]); for (let r = 0; r < 10; r++) { const Q = P.map((p, i) => { const L = hoops[i] ? nb[i].filter(j => hoops[j]) : nb[i]; return L.length < 2 ? p : p.map((v, a) => mix(v, L.reduce((s, j) => s + P[j][a], 0) / L.length, .5)); }); Q.forEach((p, i) => { P[i] = p; }); } // relax the graded draft
  P.forEach((p, i) => { const d = B.skin(p); if (d < .0045) { const n = grad(B.skin, p); P[i] = p.map((v, a) => v + n[a] * (.0045 - d)); } });
  const X = new Float64Array(nV * 3), Q = new Float64Array(nV * 3), al = P.map(p => (abs(p[0]) - J.sho[0]) * DIR[0] + (p[1] - J.sho[1]) * DIR[1]); P.forEach((p, i) => X.set(p, i * 3)); Q.set(X);
  const C = [], opp = new Map(), rib = dr.rib || (() => 1), N = normals(P, I), add = (a, b, r, q) => C.push(a, b, r, q);
  const len = (a, b) => { const e = P[a].map((v, j) => v - P[b][j]), l = hypot(...e), sx = side[a], mid = R[a].map((v, j) => (v + R[b][j]) / 2), arm = hole[a] > .02, lng = l ? (arm ? abs(e[0] * sx * DIR[0] + e[1] * DIR[1]) / l : abs(e[1]) / l) : 0, rb = rib(mid), calm = legs ? 1 : ss(0, .15, -clips[1](mid)); return l * mix(mix(.995, dr.x, calm) * rb, rb < 1 ? 1 : (arm && dr.ys) || dr.y, lng ** 2); };
  for (const t of I) for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3], c = t[(i + 2) % 3], key = a < b ? a * 1e6 + b : b * 1e6 + a; if (opp.has(key)) { const d = opp.get(key); add(c, d, hypot(...P[c].map((v, j) => v - P[d][j])) * 1.02, dr.bend || .2); } else { opp.set(key, c); add(a, b, len(a, b), .95); } }
  const far = []; for (let i = 0; i < nV; i++) { // long threads: stop the cloth from stretching like rubber
    const reach = n => { let ring = [i]; const got = new Set(ring); for (let r = 0; r < n; r++) { const nx = []; for (const v of ring) for (const u of nb[v]) if (!got.has(u)) { got.add(u); nx.push(u); } ring = nx; } return ring; }, ring = reach(6);
    const e1 = hole[i] > .02 ? [DIR[0] * side[i], DIR[1], 0] : [0, 1, 0], v = N[i], e2 = [v[1] * e1[2] - v[2] * e1[1], v[2] * e1[0] - v[0] * e1[2], v[0] * e1[1] - v[1] * e1[0]];
    const best = (L, e) => { let b = -1, bd = 0; for (const u of L) { const d = (P[u][0] - P[i][0]) * e[0] + (P[u][1] - P[i][1]) * e[1] + (P[u][2] - P[i][2]) * e[2]; if (d > bd) { bd = d; b = u; } } return b; };
    if (i % 2 === 0) { const r3 = reach(3); for (const e of [e1, e2]) { const b = best(r3, e); if (b >= 0) add(i, b, len(i, b), dr.body || .10); } } for (const e of [e1, e2]) { const b = best(ring, e); if (b >= 0) far.push(i, b, len(i, b) * 1.005); }
  }
  const cn = Float64Array.from(C), fr = Float64Array.from(far), steps = dr.steps || 230, it = 10, sleeveEnd = dr.long ? L1 + L2 : L1 * (dr.cut || .7) + .02;
  // which parts of the body each point can touch
  const zone = P.map((p, i) => legs ? 0 : hole[i] > .12 ? 2 : hole[i] > -.10 || p[1] > J.sho[1] - .05 * k ? 3 : 1), thick = mix(1, k, .5);
  for (let s = 0; s < steps; s++) {
    const damp = s > steps - 40 ? .86 : .982, th = LOWER * ss(0, .5, s / steps);
    for (let i = 0; i < nV; i++) if (w[i]) for (let a = 0; a < 3; a++) { const q = i * 3 + a, v = (X[q] - Q[q]) * damp; Q[q] = X[q]; X[q] += v - (a === 1 ? .00012 * k : 0); }
    for (let r = 0; r < it; r++) {
      for (let c = 0; c < fr.length; c += 3) { const i = fr[c], j = fr[c + 1], wa = w[i], wb = w[j], W = wa + wb; if (!W) continue; const a = i * 3, b = j * 3, x = X[b] - X[a], y = X[b + 1] - X[a + 1], z = X[b + 2] - X[a + 2], l2 = x * x + y * y + z * z, L = fr[c + 2]; if (l2 <= L * L) continue; const l = sqrt(l2), d = (l - L) / l * .8 / W; X[a] += x * d * wa; X[a + 1] += y * d * wa; X[a + 2] += z * d * wa; X[b] -= x * d * wb; X[b + 1] -= y * d * wb; X[b + 2] -= z * d * wb; }
      for (let m0 = 0; m0 < cn.length; m0 += 4) {
        const c = r & 1 ? cn.length - 4 - m0 : m0, a = cn[c] * 3, b = cn[c + 1] * 3, wa = w[cn[c]], wb = w[cn[c + 1]], W = wa + wb; if (!W) continue;
        const x = X[b] - X[a], y = X[b + 1] - X[a + 1], z = X[b + 2] - X[a + 2], l = sqrt(x * x + y * y + z * z) || 1e-9, d = (l - cn[c + 2]) / l * cn[c + 3] / W; X[a] += x * d * wa; X[a + 1] += y * d * wa; X[a + 2] += z * d * wa; X[b] -= x * d * wb; X[b + 1] -= y * d * wb; X[b + 2] -= z * d * wb;
      }
    }
    for (let i = 0; i < nV; i++) {
      if (!w[i]) continue; const q = i * 3, p = [X[q], X[q + 1], X[q + 2]]; let hit = 0; if (legs && low[i] && p[0] * side[i] < .004) { p[0] = .004 * side[i]; hit = 1; }
      const push = (f, lim) => { const d = f(p) - lim; if (d < 0) { const n = grad(f, p), m = min(-d, .02); for (let a = 0; a < 3; a++) p[a] += n[a] * m; hit = 1; } };
      if (zone[i] === 0 || zone[i] === 1) { const lim = gap(p); push(B.skin, lim); if (legs && p[1] < .15) push(B.foot, .004); if (over && p[1] < J.hip[1] + .16 * k) push(over, .004 * thick); }
      if (zone[i] === 1 && p[1] < J.sho[1] - .02 && abs(p[0]) > J.sho[0] - .07 * k) { const c = cos(th), sn = sin(th), x = abs(p[0]) - J.sho[0], y = p[1] - J.sho[1], a = x * (DIR[0] * c + DIR[1] * sn) + y * (DIR[1] * c - DIR[0] * sn); if (a > .10 * k && a < L1 + L2 + .12 * k) push(u => B.posed(u, th, 1), (a < sleeveEnd ? .017 : .004) * thick); } // the arm beside the body
      if (zone[i] === 3) { push(u => B.posed(u, th, 0), .0075 * thick); push(u => B.posed(u, th, 1), .0075 * thick); }
      if (zone[i] === 2) { push(u => B.posed(u, th, 1), (al[i] > L1 ? .0105 : .0075) * thick); if (al[i] < .4 * k + .1) push(u => B.posed(u, th, 0), .0075 * thick + .012 * ss(.05, .12, al[i])); }
      if (hit) for (let a = 0; a < 3; a++) { X[q + a] = p[a]; Q[q + a] += (X[q + a] - Q[q + a]) * .5; } // friction
    }
  }
  const rim = new Set(rimEdges(I).flat()); let Y = P.map((_, i) => [X[i * 3], X[i * 3 + 1], X[i * 3 + 2]]);
  for (const q of [.45, -.4, .45, -.4]) Y = Y.map((p, i) => { const L = rim.has(i) ? nb[i].filter(j => rim.has(j)) : nb[i]; return p.map((v, a) => v + q * (L.reduce((s, j) => s + Y[j][a], 0) / L.length - v)); });
  for (const q of [.5, -.44, .5, -.44, .5, -.44]) Y = Y.map((p, i) => zone[i] !== 3 || rim.has(i) ? p : p.map((v, a) => v + q * (nb[i].reduce((s, j) => s + Y[j][a], 0) / nb[i].length - v)));
  if (over) for (let r = 0; r < 3; r++) Y = Y.map(p => { const d = p[1] < J.hip[1] + .16 * k ? .004 * thick - over(p) : 0; if (d <= 0) return p; const n = grad(over, p); return p.map((v, a) => v + n[a] * d); });
  const solid = p => legs ? B.raw(p) : min(B.posed(p, LOWER, 0, B.raw), B.posed(p, LOWER, 1, B.raw)); for (let r = 0; r < 3; r++) Y = Y.map((p, i) => { const d = solid(p) - (w[i] ? .0035 : .0045) * thick; if (d >= 0 || (legs && p[1] > J.hip[1] + .02)) return p; const n = grad(solid, p); return p.map((v, a) => v + n[a] * min(-d, .02)); });
  Y.forEach((p, i) => P[i] = p);
}

/* ---------- small trims ---------- */
function join(a, b) { const n = a.P.length; a.P.push(...b.P); a.N.push(...b.N); a.I.push(...b.I.map(t => t.map(v => v + n))); for (const k of ['rest', 'edge', 'cav', 'mat']) if (a[k]) a[k].push(...b[k]); return a; }
function sheet(nu, nv, at, closed) { const P = [], I = []; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) P.push(at(i / (nu - (closed ? 0 : 1)), j / (nv - 1))); for (let i = 0; i < nu - (closed ? 0 : 1); i++) for (let j = 0; j < nv - 1; j++) { const a = i * nv + j, b = ((i + 1) % nu) * nv + j; I.push([a, b, a + 1], [b, b + 1, a + 1]); } return { P, I }; }
const trim = (g, mat) => ({ ...g, N: normals(g.P, g.I), rest: g.P.map(p => [...p]), edge: g.P.map(() => [1, 1]), cav: g.P.map(() => [0]), mat: g.P.map(() => [mat]) });
const near = (g, c, front) => { const L = []; g.rest.forEach((r, i) => { if (front && r[2] < 0) return; const d = (r[0] - c[0]) ** 2 + (r[1] - c[1]) ** 2 + (front ? 0 : (r[2] - c[2]) ** 2); if (L.length < 6) { L.push([d, i]); if (L.length === 6) L.sort((a, b) => a[0] - b[0]); } else if (d < L[5][0]) { L[5] = [d, i]; L.sort((a, b) => a[0] - b[0]); } }); let s = 0; const w = L.map(([d]) => { const v = 1 / (d + 1e-6); s += v; return v; }); return L.map(([, i], q) => [i, w[q] / s]); };
function cord(g, pts, r, mat) { // round cord lying on the front of a draped garment
  const path = pts.map(([x, y]) => { const q = [0, 0, 0]; for (const [i, w] of near(g, [x, y], 1)) for (let a = 0; a < 3; a++) q[a] += (g.P[i][a] + g.N[i][a] * r * .9) * w; return q; });
  for (let k = 0; k < 6; k++) for (let i = 1; i < path.length - 1; i++) path[i][2] = max(path[i][2], (path[i - 1][2] + path[i + 1][2]) / 2);
  const s = sheet(path.length, 9, (u, v) => { const i = round(u * (path.length - 1)), c = path[i], end = i === path.length - 1 ? .2 : i > path.length - 5 ? 1.5 : 1, a = -v * 2 * PI; return [c[0] + cos(a) * r * end, c[1], c[2] + sin(a) * r * end]; }), t = trim(s, mat); t.rest = t.P.map((_, i) => { const [x, y] = pts[floor(i / 9)]; return [x, y, .15]; }); return t;
}
function collar(B, tee) { // folded polo collar, resting on the T-shirt's shoulders
  const t = top(man, T), g = sheet(120, 17, (u, v) => {
    const a = mix(.12, 2 * PI - .12, u), front = ss(1.15, .2, min(a, 2 * PI - a)), prof = [[.086, 1.452], [.085, 1.474], [.088, 1.492], [.094, 1.494], [.104, 1.478], [.117 + .012 * front, 1.452 - .026 * front]], k = v * 5, i = min(4, floor(k)), e = k - i;
    const r = mix(prof[i][0], prof[i + 1][0], e), y = mix(prof[i][1], prof[i + 1][1], e) - .024 * front * (.4 + .6 * v) - .006 * cos(a), spread = v > .5 ? (v - .5) * .30 * ss(.6, .12, min(a, 2 * PI - a)) : 0, A = a < PI ? a + spread : a - spread;
    return [sin(A) * r, y, cos(A) * r * 1.02 + .010];
  });
  for (let k = 0; k < 8; k++) g.P = g.P.map((p, i) => { const v = (i % 17) / 16, d = t(p) - .004 - .003 * v; if (v < .35 || d >= 0) return p; const e = .002, G = [0, 1, 2].map(a => { const q = [...p], w = [...p]; q[a] += e; w[a] -= e; return t(q) - t(w); }), l = hypot(...G) || 1; return p.map((x, a) => x - G[a] / l * d * .7); });
  const rest = g.P, shift = tee.rest.map((r, i) => { const q = B.to(r); return tee.P[i].map((v, a) => v - q[a]); }); g.P = rest.map(c => { const q = B.to(c); for (const [i, w] of near(tee, c)) for (let a = 0; a < 3; a++) q[a] += shift[i][a] * w; return q; }); // carried onto the wearer with the shirt
  for (let k = 0; k < 6; k++) g.P = g.P.map((p, i) => { const d = B.skin(p) - .006 - .006 * (i % 17) / 16; if (d >= 0) return p; const e = .003, G = [0, 1, 2].map(a => { const q = [...p], w = [...p]; q[a] += e; w[a] -= e; return B.skin(q) - B.skin(w); }), l = hypot(...G) || 1; return p.map((x, a) => x - G[a] / l * d); });
  const o = trim(g, 0); o.rest = rest; o.edge = o.P.map((_, i) => [1, clamp((16 - i % 17) / 16)]); if (o.N[60 * 17 + 14][2] > 0) { o.I = o.I.map(([a, b, c]) => [a, c, b]); o.N = o.N.map(v => v.map(x => -x)); } hem(o, .004); o.mat = o.P.map(() => [0]); return o;
}
function patterns(g) { // the T-shirt cut into front, back and sleeves, each with its flat pattern shape
  const seam = p => { const u = p[1] - 1.262, x = abs(p[0]) - .182; return u > 0 ? x + u * .05 : x * .927 + u * .375; }, out = { P: [], N: [], I: [], rest: [], edge: [], cav: [], flat: [], seam: [] }, all = g.P.map((p, i) => [...p, ...g.N[i], ...g.edge[i], ...g.cav[i]]);
  for (const zs of [1, -1]) for (const part of [0, 1, -1]) {
    const fz = p => -zs * (p[2] + .006), fa = p => part ? max(-seam(p), -part * p[0]) : seam(p), c1 = cut(g.rest, g.I, fz, .0025, all), c2 = cut(c1.V, c1.F, fa, .0025, c1.X), [R, I, X] = compact(c2.V, c2.F, c2.X), n = out.P.length;
    R.forEach((r, i) => {
      const x = X[i], a = frame(man, m(r)); let u, v; if (part) { u = atan2(a[2], a[1]) * .078 * part; v = .11 - a[0]; } else { u = mix(atan2(r[0] / .2, abs(r[2] + .006) / .135) * .17, r[0] * 1.06, ss(1.22, 1.38, r[1])) * zs; v = r[1] - 1.16; }
      const l = hypot(x[3], x[4], x[5]) || 1; out.P.push(x.slice(0, 3)); out.N.push([x[3] / l, x[4] / l, x[5] / l]); out.rest.push(r); out.edge.push([x[6], x[7]]); out.cav.push([x[8]]); out.flat.push([u, v, part ? (part > 0 ? 2 : 3) : zs > 0 ? 0 : 1]);
      const under = part ? (a[1] < 0 ? abs(r[2] + .006) : 1) : abs(r[2] + .006); out.seam.push([clamp(min(abs(seam(r)), under) / .05)]);
    }); out.I.push(...I.map(t => t.map(k => k + n)));
  }
  return out;
}

/* ---------- parts ---------- */
const flat0 = g => { g.mat = g.P.map(() => [0]); return g; };
const hoodie = B => { const g = flat0(garment(top(man, H), topClips(man, H), B, { x: 1.04, y: 1.1, ys: 1.13, rib: topRib, bend: .34, body: .2, long: 1, hood: 1, over: B.under })); for (const s of [1, -1]) join(g, cord(g, Array.from({ length: 34 }, (_, i) => [s * (.036 + .006 * sin(i * .16)), 1.436 - i * (s > 0 ? .0052 : .0047)]), .0034 * sqrt(B.k), 1)); return g; };
const joggers = B => { const g = flat0(garment(pants(man, J), pantsClips(J), B, { x: 1.04, y: 1.085, rib: legRib, legs: 1, bend: .28, body: .15 })); for (const s of [1, -1]) join(g, cord(g, Array.from({ length: 22 }, (_, i) => [s * (.012 + i * .0011), .978 - i * .0058]), .003 * sqrt(B.k), 1)); return g; };
const shorts = B => garment(pants(man, S), pantsClips(S), B, { x: 1.03, y: 1.03, legs: 1, bend: .28, body: .16 });
const tee = B => garment(top(man, T), topClips(man, T), B, { x: 1.035, y: 1.05, ys: 1.05, cut: T.cut, over: B.under });
const parts = {
  tee: () => { const B = person('man'), g = tee(B); return { tee: g, pieces: patterns(g), collar: collar(B, g) }; },
  hoodie: () => ({ hoodie: hoodie(person('man')) }), joggers: () => { const B = person('man'); return { joggers: outline(B, joggers(B), 'joggers') }; }, shorts: () => { const B = person('man'); return { shorts: outline(B, shorts(B), 'shorts') }; },
  'kid-tee': () => ({ 'kid-tee': tee(person('kid')) }), 'kid-hoodie': () => ({ 'kid-hoodie': hoodie(person('kid')) }), 'kid-joggers': () => { const B = person('kid'); return { 'kid-joggers': outline(B, joggers(B), 'kid-joggers') }; }, 'kid-shorts': () => { const B = person('kid'); return { 'kid-shorts': outline(B, shorts(B), 'kid-shorts') }; },
  longtop: () => ({ longtop: garment(top(woman, L), topClips(woman, L), person('woman'), { x: 1.035, y: 1.05, ys: 1.09, long: 1, over: ['pyjama'] }) }),
  pyjama: () => { const B = person('woman'); return { pyjama: outline(B, garment(pants(woman, P), pantsClips(P), B, { x: 1.04, y: 1.05, legs: 1, bend: .2 }), 'pyjama') }; },
  dress: () => ({ dress: garment(dress(woman), topClips(woman, { ...D, hem: .43 }), person('woman'), { x: 1.05, y: 1.02, bend: .14, body: .05, noHip: 1, wide: 1, cut: D.cut }, .0095) }),
};

export { parts, garment, top, topClips, pants, pantsClips, T, H, L, J, S, P, D, man, woman, normals, mesh, LOWER, rot2, neighbours, hem, join, ss, mix, clamp };

/* ---------- compact files: reordered, differenced, deflated ---------- */
async function pack(name, g) {
  await MeshoptEncoder.ready; const nv = g.P.length; if (nv > 65535) throw Error(name + ' too large: ' + nv);
  const [map] = MeshoptEncoder.reorderMesh(Uint32Array.from(g.I.flat()), true, true); // also remaps the triangles below
  const tri = Uint32Array.from(g.I.flat()); { const again = Uint32Array.from(tri); MeshoptEncoder.reorderMesh(again, true, true); tri.set(again); }
  const inv = new Uint32Array(nv); map.forEach((to, from) => { if (to !== 0xffffffff) inv[to] = from; });
  const oct = n => { const s = abs(n[0]) + abs(n[1]) + abs(n[2]), x = n[0] / s, y = n[1] / s; return n[2] >= 0 ? [x, y] : [(1 - abs(y)) * (x >= 0 ? 1 : -1), (1 - abs(x)) * (y >= 0 ? 1 : -1)]; };
  const cols = [], head = []; const put = (key, rows, scale) => { const w = rows[0].length; head.push([key, w, scale]); for (let a = 0; a < w; a++) { let last = 0; const c = new Uint16Array(nv); for (let i = 0; i < nv; i++) { const v = round(rows[inv[i]][a] * scale); c[i] = ((v - last) << 1 ^ (v - last) >> 31) & 65535; last = v; } cols.push(c); } };
  put('p', g.P, 5000); put('n', g.N.map(oct), g.rest ? 250 : 1000); if (g.rest) put('r', g.rest.map((r, i) => r.map((v, a) => v - g.P[i][a])), 2500); for (const [k, s] of [['edge', 200], ['cav', 40], ['mat', 60], ['flat', 2500], ['seam', 200]]) if (g[k]) put(k, g[k], s);
  let hw = 0; const ix = new Uint16Array(tri.length); tri.forEach((v, i) => { ix[i] = hw - v & 65535; if (v === hw) hw++; }); cols.push(ix);
  const raw = Buffer.concat(cols.flatMap(c => [Buffer.from(Uint8Array.from(c, v => v & 255)), Buffer.from(Uint8Array.from(c, v => v >> 8))])), z = zlib.deflateRawSync(raw, { level: 9 }), ys = (g.rest || g.P).map(p => p[1]);
  return { js: `SEYON_GEO(${JSON.stringify(name)},${JSON.stringify({ v: nv, t: tri.length, a: head, y: [min(...ys), max(...ys)].map(v => +v.toFixed(4)) })},"${z.toString('base64')}")`, info: `${name}: ${nv} verts, ${tri.length / 3} tris, ${(z.length / 1024).toFixed(0)} KB, y ${min(...g.P.map(p => p[1])).toFixed(3)}..${max(...g.P.map(p => p[1])).toFixed(3)}` };
}
if (isMainThread && process.argv[1]?.endsWith('geometry.mjs')) {
  const want = process.argv.slice(2), names = Object.keys(parts).filter(k => !want.length || want.includes(k)), t0 = Date.now(), dir = new URL('../site/geo/', import.meta.url); fs.mkdirSync(dir, { recursive: true });
  const first = names.filter(n => /joggers|shorts|pyjama/.test(n)), then = names.filter(n => !first.includes(n)), slow = ['dress', 'hoodie', 'longtop', 'tee', 'kid-hoodie', 'kid-tee']; then.sort((a, b) => slow.indexOf(a) - slow.indexOf(b));
  const run = async list => { while (list.length) { const k = list.shift(), out = await new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: k }).on('message', ok).on('error', no)); for (const [n, o] of Object.entries(out)) { fs.writeFileSync(new URL(n + '.js', dir), o.js); console.log(o.info, `(${((Date.now() - t0) / 1000).toFixed(1)}s)`); } } };
  for (const list of [first, then]) await Promise.all(Array.from({ length: max(2, min(8, os.cpus().length - 3)) }, () => run(list)));
} else if (!isMainThread && typeof workerData === 'string') { const out = {}; for (const [k, g] of Object.entries(parts[workerData]())) out[k] = await pack(k, g); parentPort.postMessage(out); }
