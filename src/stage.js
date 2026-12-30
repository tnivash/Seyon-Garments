import * as THREE from 'three';
import { load } from './geo.js';
import { ITEMS, BOTTOMS, LOGO, blank, cloth, flesh } from './cloth.js';
export { THREE, load, LOGO };
const JOINT = { man: [.174, 1.378, .28, .116], woman: [.147, 1.362, .269, .09] };
function studio(renderer) { // softboxes: one broad from above, a tall one each side, a low warm bounce
  const s = new THREE.Scene(), add = (w, h, x, y, z, v, c = '#ffffff') => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(v), side: THREE.DoubleSide })); p.position.set(x, y, z); p.lookAt(0, 0, 0); s.add(p); };
  s.background = new THREE.Color('#6d757d'); add(7, 5, 0, 6, 1.5, 5.5); add(3, 7, -6, 1.5, 3, 5, '#fff3e4'); add(2, 7, 6.5, 1, -1, 4.2, '#e2edff'); add(10, 4, 0, -5, 2, .9, '#fff0e0');
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, .03).texture; pm.dispose(); return t;
}
export class Figure {
  constructor(stage, kind) {
    const sex = kind === 'woman' ? 'woman' : 'man', [x, y, l, foot] = JOINT[sex]; this.stage = stage; this.kind = kind; this.g = new THREE.Group(); if (kind === 'kid') this.g.scale.set(.68, .62, .68); this.scale = this.g.scale.y;
    this.u = { uLeg: { value: new THREE.Vector4() }, uArm: { value: new THREE.Vector4() }, uTwist: { value: 0 }, uJoint: { value: new THREE.Vector3(x, y, l) }, uFoot: { value: new THREE.Vector3(foot, 0, 0) } }; this.worn = {}; this.on = {}; this.turn = 0; this.pose();
    this.ready = Promise.all([load(sex), kind === 'kid' && load('kidhead')]).then(([b, h]) => { this.g.add(flesh(b, this.u, !!h)); if (h) this.g.add(flesh(h, this.u)); return this; });
  }
  // amount 0 = relaxed stand, 1 = full stride; phase runs the walk cycle
  pose(amount = 0, phase = 0, breath = 0) {
    const mix = (a, b) => a + (b - a) * amount, s = Math.sin(phase), c = Math.cos(phase), flex = v => -(.07 + .85 * Math.max(0, v) ** 1.4), leg = [mix(.10, .36 * s), mix(-.05, -.36 * s), mix(-.13, flex(c)), mix(-.02, flex(-c))];
    this.u.uLeg.value.set(...leg); this.u.uArm.value.set(mix(.45, .47) - breath * .012, mix(-.05, -.32 * s), mix(.06, .32 * s), mix(.24, .36)); this.u.uTwist.value = mix(.03, .1 * s) + breath * .008;
    const foot = (a, b) => .88 - .395 * Math.cos(a) - .4 * Math.cos(a + b); this.g.position.y = (.085 - Math.min(foot(leg[0], leg[2]), foot(leg[1], leg[3]))) * this.scale; // the lower foot stays on the floor
  }
  async dress(outfit, instant) { // outfit: [{ item, color, stripe, logo }]
    const turn = ++this.turn; await Promise.all([this.ready, ...outfit.flatMap(o => ITEMS[o.item].map(p => load(p[0])))]); if (turn !== this.turn) return;
    const next = new Set(outfit.map(o => o.item)); let wait = 0; for (const k in this.on) if (!next.has(k) && this.on[k]) { this.on[k] = 0; this.move(k, 0, 0, instant); wait = instant ? 0 : 430; }
    let i = 0; for (const o of outfit) {
      const w = this.worn[o.item] ??= await this.make(o.item), { u, mats } = w, color = new THREE.Color(o.color), from = mats[0].color.clone(), hsl = color.getHSL({}), was = this.on[o.item]; if (turn !== this.turn) return;
      u.uInk.value.set(o.ink || (hsl.l > .56 ? '#17324d' : '#f1efe9')); u.uFuzz.value = o.fuzz ?? (o.item === 'joggers' || o.item === 'hoodie' ? .5 : .12); this.logo(o.item, o.logo);
      const paint = (c, s) => { for (const m of mats) { m.color.copy(c); m.sheenColor.copy(c).lerp(new THREE.Color('#fff'), .35); } u.uStripe.value = s; }, s0 = u.uStripe.value, s1 = o.stripe ? 1 : 0;
      if (was && !instant) this.stage.tween(420, 0, t => paint(from.clone().lerp(color, t), s0 + (s1 - s0) * t)); else paint(color, s1);
      if (!was) { this.on[o.item] = 1; this.move(o.item, 1, wait + i * 240, instant); } i++;
    }
  }
  logo(item, tex) { const w = this.worn[item]; if (!w) return; w.u.uLogo.value = tex || blank; w.u.uLogoBox.value.set(...(tex && LOGO[item] || [0, 0, 0, 0])); }
  async make(item) {
    const low = BOTTOMS.includes(item), geos = await Promise.all(ITEMS[item].map(p => load(p[0]))), g = new THREE.Group();
    const u = { uP: { value: 0 }, uT: { value: 0 }, uTuck: { value: 0 }, uWind: { value: item === 'dress' ? 1.6 : .3 }, uY: { value: new THREE.Vector2(...geos[0].userData.y) }, uBottom: { value: low ? 1 : 0 }, uBind: { value: low ? 0 : .44 }, uSplit: { value: low ? .035 : item === 'dress' ? .1 : .2 }, uStripe: { value: 0 }, uFuzz: { value: 0 }, uInk: { value: new THREE.Color() }, uLogo: { value: blank }, uLogoBox: { value: new THREE.Vector4() } };
    ITEMS[item].forEach(([, kind], i) => g.add(cloth(geos[i], kind, this.u, u))); g.visible = false; this.g.add(g); return { g, u, mats: g.children.map(m => m.material), low };
  }
  move(k, to, delay, instant) {
    const w = this.worn[k]; if (w.tw) this.stage.tweens.delete(w.tw); if (instant) { w.u.uP.value = to; w.g.visible = !!to; return; }
    const from = w.u.uP.value; w.tw = this.stage.tween(to ? 1300 : 480, delay, t => { w.g.visible = true; w.u.uP.value = from + (to - from) * (to ? t : t * t); }, () => { w.g.visible = !!to; });
  }
  tick(time) { let over = 0; for (const k in this.worn) if (!this.worn[k].low) over = Math.max(over, this.worn[k].u.uP.value); const tuck = Math.min(1, Math.max(0, (over - .72) / .2)); for (const k in this.worn) { this.worn[k].u.uT.value = time; this.worn[k].u.uTuck.value = tuck; } }
}
export class Stage {
  constructor(canvas, { still = false } = {}) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: still, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.02;
    const s = this.s = new THREE.Scene(); s.environment = studio(r); s.environmentIntensity = .62; s.fog = new THREE.Fog('#143350', 500, 900); this.cam = new THREE.PerspectiveCamera(24, 1, .1, 60);
    const key = this.key = new THREE.DirectionalLight('#fff4e6', 2.35), size = Math.min(innerWidth, innerHeight) < 600 && !still ? 1024 : 2048; key.castShadow = true; key.shadow.mapSize.set(size, size); key.shadow.radius = 6; key.shadow.bias = -.0004; key.shadow.normalBias = .01;
    Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 2.2, bottom: -1.1, near: .5, far: 10 }); const rim = this.rim = new THREE.DirectionalLight('#dbe8ff', 1.25); s.add(key, key.target, rim, rim.target);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: '#0d2236', opacity: .3 })); this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true; s.add(this.floor);
    this.tweens = new Set(); this.x = 0; this.z = 0; this.figures = [];
  }
  figure(kind, parent = this.s) { const f = new Figure(this, kind); parent.add(f.g); this.figures.push(f); return f; }
  tween(ms, delay, fn, done) { if (!ms) { fn(1); done?.(); return; } const t = { t0: performance.now() + delay, ms, fn, done }; this.tweens.add(t); return t; }
  settle() { const all = [...this.tweens]; this.tweens.clear(); for (const t of all) { t.fn(1); t.done?.(); } }
  size(w, h) { this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  render(now = performance.now()) {
    for (const t of [...this.tweens]) { const v = (now - t.t0) / t.ms; if (v < 0) continue; t.fn(Math.min(1, v)); if (v >= 1) { this.tweens.delete(t); t.done?.(); } }
    for (const f of this.figures) if (f.g.visible) f.tick(now / 1000);
    this.key.position.set(this.x - 2.1, 3.8, this.z + 3.0); this.key.target.position.set(this.x, .8, this.z); this.rim.position.set(this.x + 2.4, 2.3, this.z - 2.4); this.rim.target.position.set(this.x, 1, this.z); this.r.render(this.s, this.cam);
  }
}
