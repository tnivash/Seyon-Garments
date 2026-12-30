import { THREE, load } from './stage.js';
import { rig, CLOTH, CLOTH_HEAD, blank } from './cloth.js';
// One T-shirt from sketch to packed carton, driven by a single number (0 to 5) from the page scroll.
const MAKE = `
uniform float uFlat, uFlatten; uniform vec3 uFold; uniform vec2 uPos[4];
attribute vec3 aRest, aFlat; attribute vec2 aEdge; attribute float aCav, aMat, aSeam; varying vec3 vRest; varying vec2 vEdge; varying float vCav, vMat, vWorldY, vSeam;
vec2 turn(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(v.x * c + v.y * s, v.y * c - v.x * s); }
void place(inout vec3 p, inout vec3 n) {
  vec3 r = aRest; int id = int(aFlat.z + .5); float face = id == 0 ? 1. : id == 1 ? -1. : (r.z + .006 > 0. ? 1. : -1.), s = r.x < 0. ? -1. : 1.;
  vec3 q = vec3(abs(r.x), r.y - 1.16, face * .004 + aCav * .0015), m = normalize(vec3(n.x * s * .12, n.y * .12, face));
  if (q.x > .2) { float a = uFold.x * 3.1416; q.xz = turn(q.xz - vec2(.2, -.006), a) + vec2(.2, -.006); m.xz = turn(m.xz, a); }      // sleeves behind
  if (q.x > .118) { float a = uFold.y * 3.1416; q.xz = turn(q.xz - vec2(.118, -.013), a) + vec2(.118, -.013); m.xz = turn(m.xz, a); } // sides in
  if (q.y < 0.) { float a = uFold.z * 3.1416; vec2 t = turn(vec2(-q.y, q.z + .021), a), k = turn(vec2(-m.y, m.z), a); q.yz = vec2(-t.x, t.y - .021); m.yz = vec2(-k.x, k.y); } // hem up
  q.x *= s; m.x *= s; p = mix(p - vec3(0., 1.16, 0.), q, uFlatten); n = normalize(mix(n, m, uFlatten));
  vec3 f = vec3(aFlat.xy + uPos[id], aCav * .003); p = mix(p, f, uFlat); p.z += sin(uFlat * 3.1416) * (id == 0 ? .22 : id == 1 ? -.12 : .06); n = normalize(mix(n, vec3(n.xy * .1, 1.), uFlat));
  vRest = r; vEdge = aEdge; vCav = aCav * (1. - .7 * max(uFlat, uFlatten)); vMat = aMat; vSeam = aSeam; vWorldY = 1.;
}`;
const EXTRA = `
  float yn = (R.y - .78) / .72, edgeD = min(min(hem, nk), vSeam * .05), dash = step(fract((abs(R.x) > .2 ? along : R.y + R.x) / .021), .58);
  if (uSketch > .5) {
    float sil = smoothstep(.70, .82, 1. - abs(dot(normalize(vNormal), normalize(vViewPosition)))), ln = max(max(sil, dark), LINE(edgeD, .0016)); bool filled = yn < uFill;
    if (!filled) { if (1. - yn > uDraw || ln < .4) discard; diffuseColor.rgb = vec3(.02, .06, .11); height = 0.; }
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.75, .45, .10), LINE(yn - uFill, .006) * step(.001, uFill) * step(uFill, .999));
  }
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), uChalk * dash * LINE(edgeD - .006, .0013));
  float sew = step(yn, uStitch) * LINE(vSeam * .05 - .002, .0021) * uGold; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .47, .10), sew * step(fract(R.y / .013), .68)); height += sew * .0008;`;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
export class Maker {
  constructor(stage) {
    this.stage = stage; const g = this.g = new THREE.Group(); g.visible = false; stage.s.add(g); this.tees = []; this.colors = ['#e0a02c', '#b9432f', '#8fb3cd', '#e9e5da', '#7f9a86'].map(c => new THREE.Color(c)); this.calico = new THREE.Color('#e6dcc6');
    this.fig = stage.figure('man', g); this.fig.pose(); this.fig.u.uArm.value.set(.44, 0, 0, .12); this.fig.u.uTwist.value = 0; this.fig.g.visible = false;
    this.ready = Promise.all([load('pieces'), this.fig.dress([{ item: 'shorts', color: '#1b3f5e' }], true)]).then(([geo]) => { for (let i = 0; i < 5; i++) this.tees.push(this.tee(geo, i)); this.set(this.t ?? 0); }); this.box(); this.tape();
  }
  tee(geo, i) {
    const v = x => ({ value: x }), u = { uFlat: v(0), uFlatten: v(0), uFold: v(new THREE.Vector3()), uPos: v([[-.29, .20], [.29, .20], [.27, -.40], [-.27, -.40]].map(p => new THREE.Vector2(...p))), uStripe: v(0), uKind: v(1), uFuzz: v(.12), uInk: v(new THREE.Color('#17324d')), uLogo: v(blank), uLogoBox: v(new THREE.Vector4()), uSketch: v(0), uFill: v(0), uDraw: v(0), uChalk: v(0), uStitch: v(0), uGold: v(0) };
    const head = CLOTH_HEAD + 'uniform float uSketch, uFill, uDraw, uChalk, uStitch, uGold; varying float vSeam;', mat = new THREE.MeshPhysicalMaterial({ roughness: .94, side: THREE.DoubleSide, sheen: .35, sheenRoughness: .45 }), dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    rig(mat, u, MAKE, { head, frag: CLOTH + EXTRA, key: 'make' }); const mesh = new THREE.Mesh(geo, mat); mesh.customDepthMaterial = rig(dm, u, MAKE, { head, key: 'make' }); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; const pivot = new THREE.Group(); pivot.add(mesh); this.g.add(pivot); return { mesh, pivot, u, mat };
  }
  label(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
  box() {
    const W = .31, D = .40, H = .22, b = this.carton = new THREE.Group(), kraft = '#b88a57'; b.visible = false; this.g.add(b);
    const paper = (w, h, text) => new THREE.MeshStandardMaterial({ roughness: .92, side: THREE.DoubleSide, map: this.label(512, Math.round(512 * h / w), (x, cw, ch) => { x.fillStyle = kraft; x.fillRect(0, 0, cw, ch); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${i % 2 ? '255,235,200' : '90,55,20'},.07)`; x.fillRect(Math.random() * cw, Math.random() * ch, 30 + Math.random() * 70, 1); } if (text) { x.fillStyle = '#143350'; x.textAlign = 'center'; x.font = '700 74px Archivo, sans-serif'; if ('fontStretch' in x) x.fontStretch = 'expanded'; x.fillText('SEYON', cw / 2, ch * .52, cw * .8); x.font = '500 27px Archivo, sans-serif'; x.fillText('GARMENTS, AVINASHI', cw / 2, ch * .68, cw * .8); } }) });
    const wall = (w, h, x, y, z, ry, text) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .005), paper(w, h, text)); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; b.add(m); };
    wall(W, H, 0, H / 2, D / 2, 0, true); wall(W, H, 0, H / 2, -D / 2, 0); wall(D, H, W / 2, H / 2, 0, Math.PI / 2, true); wall(D, H, -W / 2, H / 2, 0, Math.PI / 2);
    const base = new THREE.Mesh(new THREE.BoxGeometry(W, .005, D), paper(W, D)); base.receiveShadow = true; b.add(base); this.flaps = [];
    for (const [w, d, x, z, axis, sign] of [[W, D * .3, 0, D / 2, 'x', -1], [W, D * .3, 0, -D / 2, 'x', 1], [W / 2, D, W / 2, 0, 'z', -1], [W / 2, D, -W / 2, 0, 'z', 1]]) { const h = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(w, .004, d), paper(w, d)); h.position.set(x, H + (axis === 'z' ? .006 : .001), z); if (axis === 'x') m.position.z = sign * d / 2; else m.position.x = sign * w / 2; m.castShadow = m.receiveShadow = true; h.add(m); b.add(h); this.flaps.push([h, axis, sign]); }
    const strip = this.strip = new THREE.Mesh(new THREE.BoxGeometry(.05, .002, D + .004), new THREE.MeshStandardMaterial({ color: '#e3c48c', roughness: .35, transparent: true, opacity: .9 })); strip.position.y = H + .0105; b.add(strip);
  }
  tape() {
    const t = this.label(2048, 48, (x, w, h) => { x.fillStyle = '#e8b54a'; x.fillRect(0, 0, w, h); x.fillStyle = '#143350'; for (let i = 0; i < 128; i++) x.fillRect(i * 16, 0, 2, i % 5 ? h * .3 : h * .6); }), g = new THREE.CylinderGeometry(1, 1, .017, 96, 1, true);
    this.ring = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: .6 })); this.ring.scale.set(.225, 1, .178); this.ring.castShadow = true; this.ring.visible = false; this.g.add(this.ring);
  }
  set(T) {
    this.t = T; const s = (a, b) => { const t = clamp((T - a) / (b - a)); return t * t * (3 - 2 * t); }; if (!this.tees.length) return;
    const flat = s(2.12, 2.6) * (1 - s(3.0, 3.42)), tilt = s(2.3, 2.7) * (1 - s(2.96, 3.25)), up = s(1.12, 1.62) * (1 - s(1.98, 2.3)), fold = [s(4.34, 4.48), s(4.46, 4.6), s(4.58, 4.72)], lay = s(4.68, 4.82), pack = s(4.5, 4.7);
    this.fig.g.visible = up > .002; this.fig.g.position.y = mix(-2.35, 0, up) + .004; this.ring.visible = T > 1.55 && T < 2.05; const m = s(1.55, 1.68) * (1 - s(1.94, 2.04)); this.ring.position.y = mix(1.30, .98, s(1.66, 1.95)); this.ring.scale.set(mix(.5, .226, m), 1, mix(.45, .176, m)); this.ring.rotation.y = T * 3;
    this.tees.forEach(({ pivot, u, mat }, i) => {
      const drop = s(4.72 + i * .035, 4.82 + i * .035), show = i === 0 || (T > 2.1 && T < 3.3) || (T > 4.7 && drop > 0); pivot.visible = show; if (!show) return;
      u.uFlat.value = flat; u.uFlatten.value = s(4.2, 4.36); u.uFold.value.set(...fold); u.uSketch.value = i === 0 && T < 1.42 ? 1 : 0; u.uDraw.value = .12 + 1.1 * s(-.3, .62); u.uFill.value = s(.98, 1.36) * 1.05; u.uChalk.value = s(2.5, 2.62) * (1 - s(2.98, 3.08)); u.uStitch.value = s(3.32, 3.86) * 1.1; u.uGold.value = T > 3 ? 1 - .0 * s(4, 4.2) : 0; if (T > 4.1) u.uGold.value = 1 - s(4.1, 4.3);
      mat.color.copy(this.calico).lerp(this.colors[i], s(2.0 + i * .02, 2.4)); mat.sheenColor.copy(mat.color).lerp(new THREE.Color('#fff'), .35);
      const spin = -.42 + .42 * s(0, .9) + .5 * s(1.35, 1.95) - .5 * s(1.98, 2.3) + Math.PI * 2 * s(3.92, 4.24), level = .032 + i * .0345;
      if (T < 4.5) { pivot.rotation.set(-1.02 * tilt, spin * (1 - flat), 0); pivot.rotation.z = .16 * tilt; pivot.position.set(0, 1.16 - .1 * tilt, 0); if (i) { const off = s(2.1, 2.62); pivot.position.y -= 2.2 * (1 - off) + 2.6 * s(2.96, 3.2); pivot.translateZ(-.017 * i); pivot.translateX(.006 * i); } }
      else { pivot.rotation.set(-Math.PI / 2 * (i ? 1 : lay), 0, 0); const k = i ? drop : s(4.72, 4.82); pivot.position.set(0, i ? mix(1.3, level, k) : mix(mix(1.16, .62, lay), level, k), mix(0, .165, i ? 1 : lay)); }
    });
    this.carton.visible = pack > .002; this.carton.position.y = mix(-.9, 0, pack); this.carton.scale.setScalar(1); const shut = [s(4.93, 4.96), s(4.955, 4.985)]; this.flaps.forEach(([h, axis, sign], i) => { h.rotation[axis] = sign * (axis === 'x' ? 1 : -1) * mix(-2.05, 0, shut[i > 1 ? 1 : 0]) * (axis === 'x' ? -1 : -1) * -1; }); this.strip.visible = T > 4.985; this.strip.scale.z = Math.max(.001, s(4.985, 5));
    this.g.rotation.y = -.55 * s(4.5, 4.75);
  }
  // camera framing: [centre height, visible height, look-down]
  view(T) { const K = [[0, 1.15, 1.12, .02], [.95, 1.15, 1.1, .02], [1.5, .93, 2.02, .04], [1.95, .93, 2.02, .04], [2.55, 1.04, 1.5, .02], [2.95, 1.04, 1.5, .02], [3.4, 1.15, 1.1, .02], [4.3, 1.15, 1.1, .02], [4.62, .75, 1.35, .22], [4.8, .24, .98, .46], [5, .16, .82, .42]]; let i = 0; while (i < K.length - 2 && T > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], t = clamp((T - a[0]) / (b[0] - a[0])), e = t * t * (3 - 2 * t); return [1, 2, 3].map(k => mix(a[k], b[k], e)); }
}
