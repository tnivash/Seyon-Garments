import { Stage } from './stage.js';
// still.html#figure|showBody|turn|yCenter|height|item:color:stripe,...|stride|phase|worn|background
const [fig, body, turn, y, h, items, amount = 0, phase = 0, worn = 1, bg = 'e8ecee'] = decodeURIComponent(location.hash.slice(1)).split('|'), s = new Stage(document.querySelector('canvas'), { still: true }), f = s.figure(fig);
document.body.style.background = '#' + bg; s.floor.visible = body === '1'; f.g.rotation.y = +turn; f.pose(+amount, +phase); s.size(innerWidth, innerHeight);
const d = +h / 2 / Math.tan(12 * Math.PI / 180); s.cam.position.set(0, +y + .12, d); s.cam.lookAt(0, +y, 0);
f.dress(items ? items.split(',').map(i => { const [item, color, st] = i.split(':'); return { item, color: '#' + color, stripe: +st }; }) : [], true).then(() => { if (body !== '1') f.g.children.forEach(c => { if (c.isMesh) c.visible = false; }); for (const k in f.worn) f.worn[k].u.uP.value = +worn; s.render(); document.title = 'ready'; }, e => console.error(e));
