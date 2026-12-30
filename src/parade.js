import { THREE } from './stage.js';
// An endless catwalk: each figure walks out of the dark, past the camera, and joins again at the back.
const CAST = [
  ['man', [['joggers', '#e9e5da'], ['hoodie', '#e0a02c']]], ['woman', [['dress', '#b9432f']]], ['kid', [['shorts', '#8fb3cd'], ['tee', '#b9432f', 1]]], ['man', [['joggers', '#9aa3ab'], ['polo', '#e9e5da']]],
  ['woman', [['pyjama', '#8fb3cd', 1], ['longtop', '#8fb3cd', 1]]], ['man', [['shorts', '#7f9a86'], ['tee', '#e9e5da']]], ['kid', [['joggers', '#9aa3ab'], ['hoodie', '#b9432f']]], ['woman', [['dress', '#8fb3cd']]],
];
const GAP = 1.75, LEN = CAST.length * GAP, NEAR = 4.4, SPEED = 1.0;
export class Parade {
  constructor(stage) {
    this.g = new THREE.Group(); this.g.visible = false; stage.s.add(this.g); this.stage = stage;
    this.cast = CAST.map(([kind, wear], i) => { const f = stage.figure(kind, this.g); f.g.visible = false; f.dress(wear.map(([item, color, stripe]) => ({ item, color, stripe })), true).then(() => { f.go = true; }); return { f, lane: i % 2 ? .52 : -.52, at: i * GAP, off: i * 1.7 }; });
    this.lines = Array.from({ length: 16 }, () => { const l = new THREE.Mesh(new THREE.PlaneGeometry(2.7, .010), new THREE.MeshBasicMaterial({ color: '#d8b064' })); l.rotation.x = -Math.PI / 2; l.position.y = .001; this.g.add(l); return l; });
    for (const x of [-1.35, 1.35]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(.012, 30), new THREE.MeshBasicMaterial({ color: '#d8b064' })); e.rotation.x = -Math.PI / 2; e.position.set(x, .001, -9); this.g.add(e); }
  }
  step(time) {
    for (const { f, lane, at, off } of this.cast) { const d = (time * SPEED + at) % LEN, z = NEAR - LEN + d; f.g.visible = !!f.go; f.g.position.x = lane * (f.kind === 'kid' ? .8 : 1); f.g.position.z = z; f.pose(.95, (time * SPEED * 5.06) / (f.kind === 'kid' ? .66 : 1) + off, 0); }
    this.lines.forEach((l, i) => { l.position.z = 3.5 - i * 1.1; });
  }
}
