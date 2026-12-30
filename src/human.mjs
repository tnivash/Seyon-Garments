// People for the garments: MakeHuman base mesh and shape targets (CC0), stood in the pose the garments are cut for, measured, and turned into a solid the cloth can rest on.
import fs from 'node:fs';
const { abs, max, min, hypot, floor, atan2, sin, cos, sqrt, sign, round } = Math;
export const RAW = process.env.MAKEHUMAN || '/private/tmp/claude-501/s/607605060374/scratchpad/mh/', PACK = RAW + 'un/makehuman_system_assets/';
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], norm = a => { const l = hypot(...a) || 1; return a.map(v => v / l); };
export const DIR = [.6429, -.7660], SOLE = .022;

/* ---------- reading ---------- */
export function obj(file) {
  const V = [], T = [], F = []; let g = '';
  for (const l of fs.readFileSync(file, 'utf8').split('\n')) {
    if (l.startsWith('v ')) V.push(l.slice(2).trim().split(/\s+/).slice(0, 3).map(Number)); else if (l.startsWith('vt ')) T.push(l.slice(3).trim().split(/\s+/).slice(0, 2).map(Number)); else if (l.startsWith('g ')) g = l.slice(2).trim();
    else if (l.startsWith('f ')) F.push({ g, v: l.slice(2).trim().split(/\s+/).map(q => q.split('/').map(x => +x - 1)) });
  }
  return { V, T, F };
}
const seen = {}, target = name => seen[name] ??= fs.readFileSync(`${RAW}data/targets/${name}.target`, 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => l.trim().split(/\s+/).map(Number));
export const base = obj(RAW + 'data/3dobjs/base.obj'); export const SKIN = 13380; // points of the body itself; the rest are helpers
const rig = JSON.parse(fs.readFileSync(RAW + 'data/rigs/default.mhskel')), weights = JSON.parse(fs.readFileSync(RAW + 'data/rigs/default_weights.mhw')).weights;

/* ---------- shape ---------- */
const RACE = { caucasian: .6, asian: .15, african: .25 }; // a South Asian average
function shape({ male, age = .5, muscle = .5, weight = .5, height = .5, detail = {}, smile = .3 }) {
  const young = age < .5 ? max(0, (age - .1875) * 3.2) : 1 - max(0, age * 2 - 1), old = max(0, age * 2 - 1), baby = age < .5 ? max(0, 1 - age * 5.333) : 0, child = age < .5 ? max(0, min(1, 5.333 * age) - young) : 0;
  const tri = (v, a, b, c) => ({ [a]: max(0, 1 - 2 * v), [b]: 1 - abs(2 * v - 1), [c]: max(0, 2 * v - 1) }), G = { male, female: 1 - male }, A = { baby, child, young, old }, M = tri(muscle, 'minmuscle', 'averagemuscle', 'maxmuscle'), W = tri(weight, 'minweight', 'averageweight', 'maxweight'), H = tri(height, 'minheight', '', 'maxheight');
  const X = base.V.map(v => [...v]), add = (n, k) => { if (abs(k) < 1e-4) return; for (const [i, x, y, z] of target(n)) { X[i][0] += x * k; X[i][1] += y * k; X[i][2] += z * k; } };
  for (const g in G) for (const a in A) { const ga = G[g] * A[a]; if (ga < 1e-4) continue; for (const r in RACE) add(`macrodetails/${r}-${g}-${a}`, ga * RACE[r]); for (const m in M) for (const w in W) { const k = ga * M[m] * W[w]; if (k < 1e-4) continue; add(`macrodetails/universal-${g}-${a}-${m}-${w}`, k); for (const h in H) if (h && H[h]) add(`macrodetails/height/${g}-${a}-${m}-${w}-${h}`, k * H[h]); } }
  for (const [n, k] of Object.entries(detail)) for (const s of n.includes('*') ? ['l', 'r'] : ['']) add(n.replace('*', s), k);
  for (const r in RACE) { add(`expression/units/${r}/mouth-corner-puller`, smile * RACE[r]); for (const s of ['left', 'right']) add(`expression/units/${r}/eye-${s}-slit`, smile * .25 * RACE[r]); } return X;
}

/* ---------- stance ---------- */
const mat = (u, a) => { const [x, y, z] = norm(u), c = cos(a), s = sin(a), t = 1 - c; return [[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]]; };
const mul = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])), app = (M, p) => M.R.map((r, i) => dot(r, p) + M.t[i]);
const kids = {}; for (const [k, b] of Object.entries(rig.bones)) (kids[b.parent] ??= []).push(k); const tree = b => [b, ...(kids[b] || []).flatMap(tree)];
export function stand(spec) {
  const X0 = shape(spec), M = {}; for (const b in rig.bones) M[b] = { R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], t: [0, 0, 0] };
  const mean = L => { const c = [0, 0, 0]; for (const i of L) for (let a = 0; a < 3; a++) c[a] += X0[i][a] / L.length; return c; }, at = (b, end = 'head') => app(M[b], mean(rig.joints[`${b}____${end}`]));
  const turn = (b, axis, ang) => { const R = mat(axis, ang), p = at(b), o = sub(p, R.map(r => dot(r, p))); for (const k of tree(b)) M[k] = { R: mul(R, M[k].R), t: app({ R, t: o }, M[k].t) }; };
  const aim = (b, from, to) => { const u = norm(from), v = norm(to), c = cross(u, v), s = hypot(...c); if (s > 1e-5) turn(b, c, atan2(s, dot(u, v))); };
  for (const [s, L] of [[1, '.L'], [-1, '.R']]) {
    const D = [DIR[0] * s, DIR[1], 0]; aim('upperarm01' + L, sub(at('lowerarm01' + L), at('upperarm01' + L)), D); aim('lowerarm01' + L, sub(at('wrist' + L), at('lowerarm01' + L)), D);
    const palm = () => norm(cross(norm(sub(at('finger3-1' + L), at('wrist' + L))), norm(sub(at('finger2-1' + L), at('finger5-1' + L))))).map(v => v * s), flat = v => norm(sub(v, D.map(d => d * dot(v, D)))), a = flat(palm()), b = flat([-.766 * s * .9, -.6429 * .9, -.44]), tw = atan2(dot(cross(a, b), D), dot(a, b));
    turn('lowerarm01' + L, D, tw * .3); turn('lowerarm02' + L, D, tw * .4); turn('wrist' + L, D, tw * .3); aim('wrist' + L, sub(at('finger3-1' + L), at('wrist' + L)), norm([D[0] - .10 * s, D[1], .06]));
    const n = palm(), len = norm(sub(at('finger3-1' + L), at('wrist' + L))), curl = [0, 0, [.34, .42, .22], [.40, .48, .26], [.47, .52, .3], [.54, .54, .32]]; // fingers half closed, as they hang
    for (let f = 2; f <= 5; f++) { const d = norm(sub(at(`finger${f}-2${L}`), at(`finger${f}-1${L}`))), e = norm(sub(d, n.map(v => v * dot(d, n)))); turn(`finger${f}-1${L}`, n, atan2(dot(cross(e, len), n), dot(e, len)) * .8); for (let k = 1; k <= 3; k++) turn(`finger${f}-${k}${L}`, cross(norm(sub(at(`finger${f}-${k}${L}`, 'tail'), at(`finger${f}-${k}${L}`))), n), curl[f][k - 1]); }
    { const d = norm(sub(at('finger1-3' + L), at('finger1-1' + L))); aim('finger1-1' + L, d, norm([0, 1, 2].map(i => d[i] * .55 + len[i] * .6 + n[i] * .22))); const e = norm(sub(at('finger1-3' + L, 'tail'), at('finger1-2' + L))); turn('finger1-2' + L, cross(e, len), .22); turn('finger1-3' + L, cross(e, len), .2); }
    const h = at('upperleg01' + L), k = at('foot' + L), ang = atan2((k[0] - h[0]) * s, h[1] - k[1]) - .02; turn('upperleg01' + L, [0, 0, 1], -ang * s); turn('foot' + L, [0, 0, 1], ang * s);
  }
  const wt = X0.map(() => []); for (const b in weights) for (const [i, w] of weights[b]) wt[i].push([b, w]);
  let lo = 1e9; const raw = X0.map((p, i) => { let s = 0; const o = [0, 0, 0]; for (const [b, w] of wt[i]) { const q = app(M[b], p); s += w; for (let a = 0; a < 3; a++) o[a] += q[a] * w; } return s > 1e-6 ? o.map(v => v / s) : p; });
  for (let i = 0; i < SKIN; i++) lo = min(lo, raw[i][1]); const fin = p => [p[0] / 10, (p[1] - lo) / 10 + SOLE, p[2] / 10], X = raw.map(fin), J = {};
  for (const [n, b, e] of [['sho', 'upperarm01.L'], ['elb', 'lowerarm01.L'], ['wri', 'wrist.L'], ['hip', 'upperleg01.L'], ['knee', 'lowerleg01.L'], ['ank', 'foot.L'], ['neck', 'neck01'], ['head', 'head'], ['eye', 'eye.L']]) J[n] = fin(at(b, e));
  const lid = {}; for (const r in RACE) for (const sd of ['left', 'right']) for (const [i, ...d] of target(`expression/units/${r}/eye-${sd}-closure`)) { const o = lid[i] ??= [0, 0, 0]; d.forEach((v, a) => { o[a] += v * RACE[r]; }); }
  const share = re => X.map((_, i) => wt[i].reduce((s, [b, w]) => s + (re.test(b) ? w : 0), 0));
  return { X, X0, J, lid, fin, arm: share(/^(upperarm|lowerarm|wrist|metacarpal|finger)/), height: X.slice(0, SKIN).reduce((m, p) => max(m, p[1]), 0) };
}
// hair, brows, lashes and eyes: every point follows three points of the body
export function proxy(file, X) {
  const dir = file.replace(/[^/]+$/, ''), R = [], o = { dir }, sc = [1, 1, 1]; let on = false;
  for (const l of fs.readFileSync(file, 'utf8').split('\n')) { const w = l.trim().split(/\s+/); if (!w[0] || w[0][0] === '#') continue; if (w[0] === 'verts') { on = true; continue; } if (w[0] === 'weights' || w[0] === 'delete_verts') on = false;
    if (on && /^-?\d/.test(w[0])) { const n = w.map(Number); R.push(n.length < 6 ? [[n[0], n[0], n[0]], [1, 0, 0], [0, 0, 0]] : [n.slice(0, 3), n.slice(3, 6), n.length > 6 ? n.slice(6, 9) : [0, 0, 0]]); continue; }
    const i = ['x_scale', 'y_scale', 'z_scale'].indexOf(w[0]); if (i >= 0) sc[i] = abs(X[+w[1]][i] - X[+w[2]][i]) / +w[3]; else if (w[0] === 'obj_file') o.obj = dir + w[1]; }
  const m = obj(o.obj); return { V: R.map(([v, w, d]) => [0, 1, 2].map(a => w[0] * X[v[0]][a] + w[1] * X[v[1]][a] + w[2] * X[v[2]][a] + d[a] * sc[a])), T: m.T, F: m.F };
}

/* ---------- the body as a solid ---------- */
export function solid(b, file, h = .008) { // signed distance on a grid, right half only: people here are symmetrical
  const top = b.J.head[1] + .03, o = [-.016, -.012, -.27], n = [floor(.68 / h), floor((top + .05) / h), floor(.60 / h)], done = file && fs.existsSync(file), G = done ? new Float32Array(new Uint8Array(fs.readFileSync(file)).buffer) : new Float32Array(n[0] * n[1] * n[2]).fill(9), id = (i, j, k) => i + n[0] * (j + n[1] * k), X = b.X, hits = Array.from({ length: n[1] * n[2] }, () => []), pad = 5 * h;
  if (!done) for (const f of base.F) { if (f.g !== 'body') continue; for (let q = 1; q < f.v.length - 1; q++) {
    const A = X[f.v[0][0]], B = X[f.v[q][0]], C = X[f.v[q + 1][0]]; if (max(A[0], B[0], C[0]) < -.06 || min(A[1], B[1], C[1]) > top + .05) continue;
    const lo = [0, 1, 2].map(a => min(A[a], B[a], C[a])), hi = [0, 1, 2].map(a => max(A[a], B[a], C[a])), r = [0, 1, 2].map(a => [max(0, floor((lo[a] - pad - o[a]) / h)), min(n[a] - 1, floor((hi[a] + pad - o[a]) / h) + 1)]);
    const ab = sub(B, A), ac = sub(C, A), d00 = dot(ab, ab), d01 = dot(ab, ac), d11 = dot(ac, ac), den = d00 * d11 - d01 * d01;
    for (let k = r[2][0]; k <= r[2][1]; k++) for (let j = r[1][0]; j <= r[1][1]; j++) for (let i = r[0][0]; i <= r[0][1]; i++) {
      const p = [o[0] + i * h, o[1] + j * h, o[2] + k * h], ap = sub(p, A), d20 = dot(ap, ab), d21 = dot(ap, ac); let v = den > 1e-18 ? (d11 * d20 - d01 * d21) / den : -1, w = den > 1e-18 ? (d00 * d21 - d01 * d20) / den : -1, d;
      if (v >= 0 && w >= 0 && v + w <= 1) d = hypot(ap[0] - ab[0] * v - ac[0] * w, ap[1] - ab[1] * v - ac[1] * w, ap[2] - ab[2] * v - ac[2] * w);
      else { const seg = (P, Q) => { const e = sub(Q, P), t = clamp(dot(sub(p, P), e) / (dot(e, e) || 1)); return hypot(p[0] - P[0] - e[0] * t, p[1] - P[1] - e[1] * t, p[2] - P[2] - e[2] * t); }; d = min(seg(A, B), seg(B, C), seg(C, A)); }
      const c = id(i, j, k); if (d < G[c]) G[c] = d; }
    // where a line along x crosses this triangle: tells inside from outside
    const e = 1.7e-6, a2 = (B[1] - A[1]) * (C[2] - A[2]) - (C[1] - A[1]) * (B[2] - A[2]); if (abs(a2) < 1e-14) continue;
    for (let k = max(0, floor((lo[2] - o[2]) / h)); k <= min(n[2] - 1, floor((hi[2] - o[2]) / h) + 1); k++) for (let j = max(0, floor((lo[1] - o[1]) / h)); j <= min(n[1] - 1, floor((hi[1] - o[1]) / h) + 1); j++) { const y = o[1] + j * h + e, z = o[2] + k * h + e * 1.3, v = ((y - A[1]) * (C[2] - A[2]) - (C[1] - A[1]) * (z - A[2])) / a2, w = ((B[1] - A[1]) * (z - A[2]) - (y - A[1]) * (B[2] - A[2])) / a2; if (v >= 0 && w >= 0 && v + w <= 1) hits[j + n[1] * k].push(A[0] + (B[0] - A[0]) * v + (C[0] - A[0]) * w); }
  } }
  if (!done) for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) { const L = hits[j + n[1] * k]; if (!L.length) continue; for (let i = 0; i < n[0]; i++) { const x = o[0] + i * h; let c = 0; for (const v of L) if (v > x) c++; if (c & 1) G[id(i, j, k)] *= -1; } }
  const st = [1, n[0], n[0] * n[1]], far = pad * .98; // carry distances outward beyond the exact band
  if (!done) for (let pass = 0; pass < 6; pass++) { const f = pass & 1; for (let q = 0; q < G.length; q++) { const c = f ? G.length - 1 - q : q; if (abs(G[c]) < far) continue; let m = abs(G[c]); for (const s of st) for (const e of [c - s, c + s]) if (e >= 0 && e < G.length) m = min(m, abs(G[e]) + h); G[c] = m * sign(G[c]); } }
  if (file && !done) { fs.mkdirSync(file.replace(/[^/]+$/, ''), { recursive: true }); fs.writeFileSync(file + process.pid, Buffer.from(G.buffer)); fs.renameSync(file + process.pid, file); }
  const at = G => p => { const X = clamp((abs(p[0]) - o[0]) / h, 0, n[0] - 1.001), Y = clamp((p[1] - o[1]) / h, 0, n[1] - 1.001), Z = clamp((p[2] - o[2]) / h, 0, n[2] - 1.001), i = floor(X), j = floor(Y), k = floor(Z), u = X - i, v = Y - j, w = Z - k, c = id(i, j, k), y = st[1], z = st[2]; return mix(mix(mix(G[c], G[c + 1], u), mix(G[c + y], G[c + y + 1], u), v), mix(mix(G[c + z], G[c + z + 1], u), mix(G[c + z + y], G[c + z + y + 1], u), v), w); };
  const blur = (G, times) => { let A = G; for (let t = 0; t < times; t++) for (const s of st) { const B = new Float32Array(A); for (let c = s; c < A.length - s; c++) B[c] = (A[c - s] + 2 * A[c] + A[c + s]) / 4; A = B; } const B = new Float32Array(A); for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < 2; i++) B[id(i, j, k)] = A[id(4 - i, j, k)]; return B; }; // the grid starts two cells past the middle
  return { raw: at(G), soft: at(blur(G, 5)), h };
}

/* ---------- grading: from the pattern maker's figure to this person ---------- */
const spline = T => { const n = T.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((T[i + 1][1] - T[i][1]) / (T[i + 1][0] - T[i][0])); for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i])); return x => { if (x <= T[0][0]) return T[0][1] + (x - T[0][0]) * m[0]; if (x >= T[n - 1][0]) return T[n - 1][1] + (x - T[n - 1][0]) * m[n - 1]; let i = 0; while (x > T[i + 1][0]) i++; const h = T[i + 1][0] - T[i][0], t = (x - T[i][0]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * T[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * T[i + 1][1] + (t3 - t2) * h * m[i + 1]; }; };
export function grade(b, c) { // c: measurements of the drafting figure
  const J = b.J, V = b.X.slice(0, SKIN), tor = V.filter((p, i) => p[0] > -.005 && b.arm[i] < .3), H = J.hip[1], k = b.height / 1.79;
  const span = (y, L, d = .013 * k) => { const r = [9, -9, 9, -9]; for (const p of L) if (abs(p[1] - y) < d) { r[0] = min(r[0], p[0]); r[1] = max(r[1], p[0]); r[2] = min(r[2], p[2]); r[3] = max(r[3], p[2]); } return r; };
  const pit = V.map((p, i) => [p, b.arm[i]]).filter(([p, a]) => a > .35 && a < .65 && p[0] > 0).reduce((m, [p]) => p[1] < m[1] ? p : m, [0, 9, 0]), ring0 = c.neck + .033, neckAt = V.reduce((m, p, i) => abs(p[1] - J.neck[1] - .012 * k) < .012 * k && b.arm[i] < .02 && p[0] < .09 * k ? max(m, p[0]) : m, 0), ring1 = neckAt + .031 * k, topAt = x => V.reduce((m, p) => abs(p[0] - x) < .01 && p[1] < J.neck[1] + .06 ? max(m, p[1]) : m, 0);
  const ys = []; for (let y = H - .05; y < pit[1]; y += .01) ys.push([y, span(y, tor)[1]]); const waist = ys.filter(q => q[0] > H + .06).reduce((m, q) => q[1] < m[1] ? q : m, [0, 9])[0];
  const Y = spline([[0, 0], [.085, J.ank[1]], [.485, J.knee[1]], [.88, H], [1.07, waist], [1.262, pit[1]], [c.sh[1], J.sho[1]], [c.sideTop, topAt(ring1)], [1.6, topAt(ring1) + .12 * k]]);
  // body outline every 2 cm of height, lightly smoothed
  const rows = []; for (let y = .05; y < 1.5; y += .02) { const by = Y(y), low = by < J.ank[1] + .04, T = span(by, tor), S = span(by, tor.filter(p => p[1] < H - .02)); rows.push({ y, w: T[1], d: (T[3] - T[2]) / 2, z: (T[3] + T[2]) / 2, lx: (S[0] + S[1]) / 2, lz: (S[2] + S[3]) / 2, lr: (S[1] - S[0]) / 2, ld: (S[3] - S[2]) / 2, low }); }
  const smooth = key => { let A = rows.map(r => Number.isFinite(r[key]) && abs(r[key]) < 5 ? r[key] : null); for (let i = 0; i < A.length; i++) A[i] ??= A[i - 1] ?? 0; for (let t = 0; t < 3; t++) A = A.map((v, i) => (A[max(0, i - 1)] + 2 * v + A[min(A.length - 1, i + 1)]) / 4); return y => { const q = clamp((y - .05) / .02, 0, A.length - 1.001), i = floor(q); return mix(A[i], A[i + 1], q - i); }; }, P = Object.fromEntries(['w', 'd', 'z', 'lx', 'lz', 'lr', 'ld'].map(k => [k, smooth(k)]));
  const L1 = hypot(J.elb[0] - J.sho[0], J.elb[1] - J.sho[1]), L2 = hypot(J.wri[0] - J.elb[0], J.wri[1] - J.elb[1]), arm = V.filter((p, i) => p[0] > 0 && b.arm[i] > .85).map(p => { const x = p[0] - J.sho[0], y = p[1] - J.sho[1]; return [x * DIR[0] + y * DIR[1], y * DIR[0] - x * DIR[1], p[2] - J.sho[2]]; }), ring = a => { const r = arm.filter(q => abs(q[0] - a) < .016 * k); if (r.length < 5) return null; const s = i => [r.reduce((m, q) => min(m, q[i]), 9), r.reduce((m, q) => max(m, q[i]), -9)], o = s(1), z = s(2); return [(o[1] - o[0]) / 2, (o[1] + o[0]) / 2, (z[1] - z[0]) / 2, (z[1] + z[0]) / 2]; };
  const tab = []; for (let i = 0; i <= 12; i++) tab.push(ring((L1 + L2) * mix(.18, .97, i / 12)) || tab[tab.length - 1]); const R = (a, k) => { const q = clamp((a / (L1 + L2) - .18) / .79 * 12, 0, 11.999), i = floor(q); return mix(tab[i][k], tab[i + 1][k], q - i); };
  const E = .02 * k, side = p => (abs(p[0]) - c.sh[0] - .011) * .927 + (p[1] - 1.262) * .375, along = a => a < c.L1 ? a * L1 / c.L1 : L1 + (a - c.L1) * L2 / c.L2, cr = a => a < c.L1 ? mix(c.ra[0], c.ra[1], clamp(a / c.L1)) : mix(c.ra[1], c.ra[2], clamp((a - c.L1) / c.L2));
  const to = (p, legs) => {
    const s = p[0] < 0 ? -1 : 1, x = abs(p[0]), y = p[1], by = Y(y), q = c.prof(y), yy = legs === 2 ? max(y, .93) : y, wq = c.prof(yy); let X = x * mix((P.w(yy) + E) / (wq[1] + .02), (x < ring0 ? x * ring1 / ring0 : ring1 + (x - ring0) * (J.sho[0] - ring1) / (c.sh[0] - ring0)) / (x || 1), ss(1.28, 1.37, y)), Z = P.z(yy) + (p[2] - wq[3]) * (P.d(yy) + E) / (wq[2] + .02);
    if (legs === 1 && y < .96) { const t = clamp((y - c.kn[1]) / (c.hip[1] - c.kn[1])), u = clamp((y - c.an[1]) / (c.kn[1] - c.an[1])), ax = y > c.kn[1] ? mix(c.kn[0], c.hip[0], t) : mix(c.an[0], c.kn[0], u), az = y > c.kn[1] ? mix(c.kn[2], c.hip[2], t) : mix(c.an[2], c.kn[2], u), ar = y > c.kn[1] ? mix(c.rl[1], c.rl[0], t) : mix(c.rl[2], c.rl[1], u), m = ss(.96, .78, y); X = mix(X, P.lx(y) + (x - ax) * (P.lr(y) + E) / (ar + .02), m); Z = mix(Z, P.lz(y) + (p[2] - az) * (P.ld(y) + E) / (ar + .02), m); }
    let o = [X, by, Z]; const wa = legs === 1 ? 0 : ss(-.045, .06, side(p)) * (y > .7 ? 1 : 0);
    if (wa > 0) { const dx = x - c.sh[0], dy = y - c.sh[1], a = dx * DIR[0] + dy * DIR[1], u = dy * DIR[0] - dx * DIR[1], A = along(a), g = (R(A, 0) + E * .6) / (cr(a) + .012), gz = (R(A, 2) + E * .6) / (cr(a) + .012), U = R(A, 1) + u * g, z = J.sho[2] + R(A, 3) + (p[2] - c.sh[2]) * gz, on = [J.sho[0] + A * DIR[0] - U * DIR[1], J.sho[1] + A * DIR[1] + U * DIR[0], z]; o = o.map((v, i) => mix(v, on[i], wa)); }
    return [o[0] * s, o[1], o[2]];
  };
  const back = (p, legs) => { // the drafting figure's point that lands here
    let g = [p[0] / k, p[1] / k, p[2] / k]; for (let i = 0; i < 24; i++) { const e = sub(p, to(g, legs)); if (hypot(...e) < 2e-5) break; const h = 1e-3, C = [0, 1, 2].map(a => { const q = [...g]; q[a] += h; return sub(to(q, legs), to(g, legs)).map(v => v / h); }), det = dot(C[0], cross(C[1], C[2])); if (abs(det) < .02) { g = g.map((v, a) => v + e[a] * .5 / k); continue; } const d = [dot(e, cross(C[1], C[2])) / det, dot(C[0], cross(e, C[2])) / det, dot(C[0], cross(C[1], e)) / det], l = hypot(...d), m = min(1, .06 / (l || 1)); g = g.map((v, a) => v + d[a] * m); } return g; };
  return { to, back, side, L1, L2, k, Y, pit, waist, neckAt, ring1 };
}
