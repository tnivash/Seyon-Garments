import * as THREE from 'three';
// Each model is its own small file, fetched only when a scene needs it. Script tags are used so the site also opens straight from a folder.
const jobs = {};
window.SEYON_GEO = (name, meta, data) => unpack(meta, data).then(jobs[name].ok, jobs[name].no);
export function load(name) {
  if (jobs[name]) return jobs[name].p; const job = jobs[name] = {}; job.p = new Promise((ok, no) => { job.ok = ok; job.no = no; });
  const s = document.createElement('script'), inline = window.SEYON_INLINE?.[name]; if (inline) s.textContent = inline; else { s.src = (window.SEYON_BASE || '') + `geo/${name}.js`; s.onerror = () => job.no(Error('missing ' + name)); }
  document.head.append(s); return job.p;
}
async function unpack({ v, t, a, y }, data) {
  const z = Uint8Array.from(atob(data), c => c.charCodeAt(0)), raw = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); let at = 0;
  const cols = {}; for (const [key, w, k] of a) { const o = new Float32Array(v * w); for (let c = 0; c < w; c++) { let last = 0; for (let i = 0; i < v; i++) { const q = raw[at + i] | raw[at + v + i] << 8; last += q >> 1 ^ -(q & 1); o[i * w + c] = last / k; } at += v * 2; } cols[key] = [o, w]; }
  const ix = new Uint16Array(t); let hw = 0; for (let i = 0; i < t; i++) { const q = raw[at + i] | raw[at + t + i] << 8; ix[i] = hw - q; if (!q) hw++; }
  const n = new Float32Array(v * 3), e = cols.n[0]; for (let i = 0; i < v; i++) { let X = e[i * 2], Y = e[i * 2 + 1]; const Z = 1 - Math.abs(X) - Math.abs(Y); if (Z < 0) { const x = X; X = (1 - Math.abs(Y)) * (x >= 0 ? 1 : -1); Y = (1 - Math.abs(x)) * (Y >= 0 ? 1 : -1); } const l = Math.hypot(X, Y, Z); n.set([X / l, Y / l, Z / l], i * 3); }
  const g = new THREE.BufferGeometry(), set = (k, o, w) => g.setAttribute(k, new THREE.BufferAttribute(o, w)); set('position', cols.p[0], 3); set('normal', n, 3);
  if (cols.r) { const r = cols.r[0]; for (let i = 0; i < r.length; i++) r[i] += cols.p[0][i]; set('aRest', r, 3); }
  for (const [k, name] of [['edge', 'aEdge'], ['cav', 'aCav'], ['mat', 'aMat'], ['flat', 'aFlat'], ['seam', 'aSeam']]) if (cols[k]) set(name, ...cols[k]); else if (k === 'mat') set(name, new Float32Array(v), 1);
  g.setIndex(new THREE.BufferAttribute(ix, 1)); g.userData.y = y; return g;
}
