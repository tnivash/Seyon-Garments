import { Stage, THREE, LOGO } from './stage.js';
import { Maker } from './maker.js';
import { Parade } from './parade.js';
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)], calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, RAD = Math.PI / 180;
const runway = $('#runway'), pin = $('.pin'), process = $('#process'), ppin = $('.ppin'), slot = $('.finaleStage'), canvas = $('#stage'), looks = $$('.look'), psteps = $$('.pstep'), words = $$('.words b'), wipe = $('.wipe');
const C = { marigold: '#e0a02c', navy: '#1b3f5e', brick: '#b9432f', sky: '#8fb3cd', sage: '#7f9a86', bone: '#e9e5da', grey: '#9aa3ab' }, FIELD = ['#dde4e8', '#e3b04e', '#9fc0d6', '#b6cdbb', '#e6eaec'];

/* ---------- fitting room choices ---------- */
const ROOM = { man: { top: { tee: 'T-shirt', polo: 'Polo', hoodie: 'Hoodie' }, low: { shorts: 'Shorts', joggers: 'Joggers' } }, woman: { top: { dress: 'Dress', longtop: 'Pyjama set' } }, kid: { top: { tee: 'T-shirt', hoodie: 'Hoodie' }, low: { shorts: 'Shorts', joggers: 'Joggers' } } };
const pick = { fig: 'man', top: 'polo', low: 'joggers', color: 'sky', stripe: false, brand: '', image: null }; let brandTex = null;
const chosen = () => { const under = ['navy'].includes(pick.color) ? C.grey : C.navy, t = { item: pick.top, color: C[pick.color], stripe: pick.stripe, logo: brandTex }; if (pick.top === 'dress') return [t]; if (pick.top === 'longtop') return [{ ...t, item: 'pyjama' }, t]; return [{ item: pick.low, color: under }, t]; };
const LOOKS = [
  { fig: 'man', turn: -.3, wear: () => [{ item: 'shorts', color: C.navy }, { item: 'tee', color: C.marigold }] }, { fig: 'man', turn: .3, wear: () => [{ item: 'joggers', color: C.bone }, { item: 'hoodie', color: C.navy }] },
  { fig: 'woman', turn: .36, wear: () => [{ item: 'dress', color: C.brick }] }, { fig: 'kid', turn: -.25, wear: () => [{ item: 'shorts', color: C.navy }, { item: 'tee', color: C.brick, stripe: true }] }, { get fig() { return pick.fig; }, turn: -.25, wear: chosen },
];

/* ---------- stage ---------- */
let stage, maker, parade, root, figs = {}, mode = '', look = -1, current = null, turn = 0, spin = 0, visible = false, view = null, T = 0, size = [0, 0, true];
const fail = () => document.documentElement.classList.add('no3d');
try { if (!('DecompressionStream' in window)) throw 0; stage = new Stage(canvas); root = new THREE.Group(); stage.s.add(root); } catch { fail(); }
const figure = k => figs[k] ??= (() => { const f = stage.figure(k, root); f.g.visible = false; f.ready.catch(fail); return f; })();
function frame() { const box = canvas.parentElement.getBoundingClientRect(), w = Math.round(box.width), h = Math.round(box.height); if (!w || !h) return; size = [w, h, w > 860]; stage.size(w, h); view = null; }
// Fit a scene of a given real height between two lines on the page, whatever the screen shape.
function fit(dt, { y = .93, tall, top, foot, x = 0, down = .05 }) {
  const [w, h] = size, s = (foot - top) / tall, want = [h / s, x * w, h / 2 - (top + foot) / 2, y, down]; if (!view) view = want; else { const k = 1 - Math.exp(-dt * 6); view = view.map((v, i) => v + (want[i] - v) * k); }
  const d = view[0] / 2 / Math.tan(12 * RAD); stage.cam.setViewOffset(w, h, view[1], view[2], w, h); stage.cam.position.set(stage.x, view[3] + view[4] * d, d); stage.cam.lookAt(stage.x, view[3], 0);
}
function walkIn(f, ms, from) { stage.tween(calm ? 0 : ms, 0, t => { const e = 1 - (1 - t) ** 2; f.g.position.z = from * (1 - e); f.stride = Math.min(1, (1 - t) * 3); f.phase = e * -from * 5.06 / f.scale; f.pose(f.stride, f.phase); }); }
function show(i) {
  if (i === look || !stage) return; const L = LOOKS[i], f = figure(L.fig), changed = f !== current, first = look < 0, back = i < look; look = i; paint(i, first, back); const id = show.id = (show.id || 0) + 1;
  f.ready.then(() => {
    if (id !== show.id) return; clearTimeout(show.t); const target = L.turn; if (!changed) { stage.tween(calm ? 0 : 900, 0, (a => t => { turn = a + (target - a) * ease(t); })(turn)); spin = calm ? 0 : 1; f.dress(L.wear(), calm); return; }
    const prev = current; current = f; turn = target; f.g.visible = true; f.g.position.set(0, 0, 0); if (prev) { const x = back ? 1 : -1; stage.tween(calm ? 0 : 520, 0, t => { prev.g.position.x = x * 3.4 * t * t; }, () => { if (prev !== current) prev.g.visible = false; prev.g.position.x = 0; }); f.dress([], true); }
    walkIn(f, first ? 1500 : 1150, first ? -2.4 : -1.7); show.t = setTimeout(() => f.dress(LOOKS[look].wear(), calm), calm ? 0 : first ? 1050 : 760);
  });
}
function paint(i, first, back) { // the backdrop rolls up like a bolt of cloth, and the big word is set letter by letter
  pin.dataset.look = i; words.forEach((w, n) => w.classList.toggle('on', n === i)); if (first || calm) { pin.style.background = FIELD[i]; return; }
  wipe.style.background = FIELD[i]; const a = wipe.animate([{ clipPath: back ? 'inset(0 0 100% 0)' : 'inset(100% 0 0 0)' }, { clipPath: 'inset(0)' }], { duration: 850, easing: 'cubic-bezier(.76,0,.2,1)', fill: 'forwards' }); a.onfinish = () => { pin.style.background = FIELD[look]; a.cancel(); };
}
function setMode(m) {
  if (m === mode || !stage) return; mode = m; clearTimeout(show.t); stage.settle(); root.visible = m === 'runway'; if (maker) maker.g.visible = m === 'process'; if (parade) parade.g.visible = m === 'finale'; stage.cam.clearViewOffset(); stage.x = 0; stage.z = 0;
  const fog = stage.s.fog; fog.near = m === 'finale' ? 7.5 : 500; fog.far = m === 'finale' ? 15.5 : 900; stage.floor.material.opacity = m === 'finale' ? .5 : .3;
  if (m === 'runway') { pin.insertBefore(canvas, $('.look')); if (current) { current.g.visible = false; current = null; } look = -1; show(step()); }
  if (m === 'process') { ppin.prepend(canvas); maker ??= new Maker(stage); maker.g.visible = true; }
  if (m === 'finale') { slot.append(canvas); parade ??= new Parade(stage); parade.g.visible = true; } frame();
}
const step = () => clamp(Math.round((scrollY - runway.offsetTop) / innerHeight), 0, LOOKS.length - 1);
let drag = null; pin.addEventListener('pointerdown', e => { if (e.target === canvas) { drag = e.clientX; pin.setPointerCapture(e.pointerId); } }); pin.addEventListener('pointermove', e => { if (drag !== null) { turn += (e.clientX - drag) * .011; drag = e.clientX; } }); for (const n of ['pointerup', 'pointercancel']) pin.addEventListener(n, () => { drag = null; });

let last = 0, shownT = 0;
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(50, now - last) / 1000; last = now; if (!stage || !visible) return; const [w, h, wide] = size, time = calm ? 1.2 : now / 1000;
  if (mode === 'runway' && current) {
    if (spin > 0) spin = Math.max(0, spin - dt / 1.15); const text = looks[Math.max(0, look)], small = current.kind === 'kid', room = look === 4;
    fit(dt, { y: small ? .62 : .93, tall: small ? (wide ? 1.46 : 1.3) : 1.88, top: wide ? 76 : 72, foot: wide ? h - 30 : Math.max(230, text.offsetTop - 14), x: wide && room ? -.19 : 0 });
    current.g.rotation.y = turn + (calm ? 0 : Math.sin(now / 1900) * .06) + (spin > 0 ? ease(1 - spin) * Math.PI * 2 : 0); if (!(current.stride > 0)) current.pose(0, 0, calm ? 0 : Math.sin(now / 1300));
  }
  if (mode === 'process' && maker) {
    shownT += (T - shownT) * (calm ? 1 : 1 - Math.exp(-dt * 9)); maker.set(shownT); const [y, tall, down] = maker.view(shownT), text = psteps[clamp(Math.floor(T), 0, 4)];
    fit(1, { y, tall, down, top: wide ? 90 : 76, foot: wide ? h - 60 : Math.max(240, text.offsetTop - 18), x: wide ? -.17 : 0 });
  }
  if (mode === 'finale' && parade) { parade.step(time); stage.z = 1.2; const a = w / h, d = a > 1.5 ? 7.2 : 8.6; stage.cam.position.set(a > 1.2 ? .35 : 0, 1.0, d); stage.cam.lookAt(0, a > 1.2 ? .98 : .9, 0); }
  stage.render(now);
}

/* ---------- page scroll ---------- */
const statement = $('.statement p'); statement.innerHTML = statement.textContent.trim().split(/\s+/).map(w => `<span>${w}</span>`).join(' ');
const spans = $$('span', statement), rows = $$('.machine'), top = $('header'), darks = $$('[data-dark]'), needle = $('.thread'); let ticking = false;
function onScroll() {
  ticking = false; const vh = innerHeight, r = runway.getBoundingClientRect(), p = process.getBoundingClientRect(), f = slot.getBoundingClientRect(), inside = b => b.bottom > 0 && b.top < vh; visible = inside(r) || inside(p) || inside(f);
  setMode(inside(r) ? 'runway' : inside(p) ? 'process' : inside(f) ? 'finale' : mode || 'runway');
  const s = step(); looks.forEach((el, i) => { el.classList.toggle('on', i === s); el.inert = i !== s; }); if (mode === 'runway') show(s);
  const done = clamp(-p.top / Math.max(1, p.height - vh)) * 5.7; T = done < 4 ? done : 4 + (done - 4) / 1.6; T = Math.min(5, T); const k = clamp(Math.floor(T), 0, 4); psteps.forEach((el, i) => { el.classList.toggle('on', i === k); el.inert = i !== k && !document.documentElement.classList.contains('no3d'); }); needle.style.setProperty('--p', T / 5);
  const sb = statement.getBoundingClientRect(), q = calm ? 1 : clamp((vh * .85 - sb.top) / (vh * .3 + sb.height)); spans.forEach((w, i) => w.classList.toggle('lit', i / spans.length < q));
  for (const m of rows) m.style.setProperty('--p', calm ? 1 : clamp((vh * .92 - m.getBoundingClientRect().top) / (vh * .5)));
  top.classList.toggle('inv', darks.some(d => { const b = d.getBoundingClientRect(); return b.top < 40 && b.bottom > 40; })); top.classList.toggle('solid', r.bottom < vh - 4 && !(p.top <= 0 && p.bottom > vh * .9));
}
function setWords() { const W = pin.clientWidth, H = pin.clientHeight, tall = W < H; for (const w of words) { w.style.fontStretch = tall ? '75%' : '125%'; w.style.fontSize = '100px'; const s = Math.min((W * (tall ? .96 : .975)) / w.scrollWidth * 100, H * (tall ? .42 : .92)); w.style.fontSize = s + 'px'; } }
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
addEventListener('resize', () => { setWords(); if (stage) frame(); onScroll(); }); setWords(); document.fonts?.ready.then(setWords);

/* ---------- fitting room ---------- */
const room = $('#room form'), chips = (box, name, list) => { box.innerHTML = Object.entries(list).map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}"${pick[name] === v ? ' checked' : ''}><span>${t}</span></label>`).join(''); };
function options() { const o = ROOM[pick.fig]; if (!o.top[pick.top]) pick.top = Object.keys(o.top)[0]; if (o.low && !o.low[pick.low]) pick.low = 'shorts'; chips($('.tops', room), 'top', o.top); $('.lowrow', room).hidden = !o.low; if (o.low) chips($('.lows', room), 'low', o.low); }
const wear = () => { if (stage && mode === 'runway' && look === 4) figure(pick.fig).dress(chosen(), calm); };
function brand() { // draw the visitor's name or logo onto a transparent label; nothing leaves the browser
  if (!pick.brand && !pick.image) { brandTex = null; wear(); return; } const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d');
  if (pick.image) { const k = Math.min(1000 / pick.image.width, 500 / pick.image.height); x.drawImage(pick.image, 512 - pick.image.width * k / 2, 256 - pick.image.height * k / 2, pick.image.width * k, pick.image.height * k); }
  else { x.fillStyle = ['navy', 'brick'].includes(pick.color) ? '#f4f0e6' : '#143350'; x.textAlign = 'center'; x.textBaseline = 'middle'; let s = 300; const font = () => { x.font = `800 ${s}px Archivo, sans-serif`; if ('fontStretch' in x) x.fontStretch = 'expanded'; }; font(); s = Math.min(300, s * 980 / x.measureText(pick.brand).width); font(); x.fillText(pick.brand, 512, 262); }
  brandTex = new THREE.CanvasTexture(c); brandTex.colorSpace = THREE.SRGBColorSpace; brandTex.anisotropy = 8; wear();
}
options(); room.addEventListener('submit', e => e.preventDefault());
room.addEventListener('input', e => { if (e.target.name === 'brand') { pick.brand = e.target.value.trim(); pick.image = null; clearTimeout(brand.t); brand.t = setTimeout(brand, 160); } });
room.addEventListener('change', async e => {
  const { name, value, checked, files } = e.target; if (name === 'brand') return;
  if (name === 'logo') { if (!files[0]) return; try { pick.image = await createImageBitmap(files[0]); room.brand.value = ''; pick.brand = ''; $('.note', room).textContent = ''; brand(); } catch { $('.note', room).textContent = 'That file could not be read as a picture. Try a PNG or JPG.'; } e.target.value = ''; return; }
  if (name === 'stripe') pick.stripe = checked; else pick[name] = value; if (name === 'fig') { options(); look = 3.5; show(4); return; } if (name === 'color' && brandTex) brand(); else wear();
});
$('.save', room).addEventListener('click', async () => { // picture of the chosen outfit, to send on or keep
  if (!stage) return; stage.render(); const [w, h, wide] = size, src = canvas.width / w, cw = Math.min(w, h * .8), cx = (wide ? .5 + .19 : .5) * w - cw / 2, bottom = wide ? h : looks[4].offsetTop, c = document.createElement('canvas'), H = 1350, W = Math.round(H * .8); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = FIELD[4]; x.fillRect(0, 0, W, H);
  const y0 = 64, sh = bottom - y0, k = Math.min(W / cw, 1130 / sh); x.drawImage(canvas, cx * src, y0 * src, cw * src, sh * src, W / 2 - cw * k / 2, 20, cw * k, sh * k); const t = ROOM[pick.fig].top[pick.top], tone = $('input[name=color]:checked', room).getAttribute('aria-label'); x.fillStyle = '#143350'; x.font = '700 44px Archivo, sans-serif'; x.fillText(`${t}, ${tone.toLowerCase()}${pick.stripe ? ' stripes' : ''}`, 56, 1222); x.font = '500 28px Archivo, sans-serif'; x.fillText('Seyon Garments, Avinashi', 56, 1268); x.fillText(document.body.dataset.phones, 56, 1306);
  c.toBlob(async b => { const file = new File([b], 'seyon-outfit.jpg', { type: 'image/jpeg' }); if (matchMedia('(hover: none)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch { } return; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); $('.note', room).textContent = 'Picture saved.'; }, 'image/jpeg', .92);
});
if (matchMedia('(hover: none)').matches) { const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('worn', e.isIntersecting)), { rootMargin: '-38% 0px -38% 0px' }); $$('.goods figure').forEach(f => io.observe(f)); }
const menu = $('.menu'); menu.addEventListener('click', () => menu.setAttribute('aria-expanded', top.classList.toggle('open'))); $('header nav').addEventListener('click', () => { top.classList.remove('open'); menu.setAttribute('aria-expanded', false); });
onScroll(); requestAnimationFrame(loop);
if (stage) figure('man').ready.then(() => setTimeout(() => { figure('woman'); figure('kid'); }, 1500)); // fetch the next figures once the first is on stage
if (location.hash === '#debug') window.seyon = { pick, get stage() { return stage; }, get maker() { return maker; }, get parade() { return parade; }, get look() { return look; }, get current() { return current; }, get mode() { return mode; }, get T() { return shownT; } };
