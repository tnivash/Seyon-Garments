// Writes site/index.html. Company facts live here; run "npm run build" after editing.
import fs from 'node:fs';
const co = {
  name: 'Seyon Garments', place: 'Pazhankarai, Avinashi', area: '2,000',
  people: [['Vasudevan', '93449 19247'], ['Muthusamy', '99657 63304']],
  machines: [['Overlock', 11, 'Joins the seam, trims the edge and wraps it in thread in one pass.', 'over'], ['Flatlock', 7, 'Flat seams and hems that stretch with the fabric, used on T-shirts and sleepwear.', 'flat'], ['Singer', 12, 'Straight stitching for plackets, pockets, labels and closing details.', 'line']],
};
const total = co.machines.reduce((s, m) => s + m[1], 0), tel = n => 'tel:+91' + n.replace(/\D/g, '');
const mark = '<svg class="mark" viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round"><path d="M34 5 7 35" stroke-width="2.6"/><path d="m32.6 6.6-3.4 3.7" stroke="var(--eye)" stroke-width="1.2"/><path class="thread" d="M31 8.500C22 1 10 6 14 14s18 6 16 15-14 8-18 2" stroke-width="1.7"/></svg>';
const cone = x => `<path d="M${x} 13l2-9h2.500l2 9z"/>`;
const machine = { // three silhouettes, one per kind of machine
  over: `<svg viewBox="0 0 64 46" aria-hidden="true"><g fill="currentColor">${[16, 25, 34, 43].map(cone).join('')}<path d="M12 40V21q0-5 5-5h31q8 0 8 8v16zM4 33h12v7H4zM2 41h60v4H2z"/></g><path class="needle" d="M10 24v8" stroke="var(--gold)" stroke-width="2"/></svg>`,
  flat: `<svg viewBox="0 0 64 46" aria-hidden="true"><g fill="currentColor">${[27, 37, 47].map(cone).join('')}<path d="M8 21q0-5 5-5h37q8 0 8 8v16H42V27H8zM4 34h32v5H4zM2 41h60v4H2z"/></g><path class="needle" d="M12 27v6M16 27v6M20 27v6" stroke="var(--gold)" stroke-width="1.7"/></svg>`,
  line: `<svg viewBox="0 0 64 46" aria-hidden="true"><g fill="currentColor"><path d="M34 4h7v6h-7zM8 14q0-5 5-5h38q5 0 5 5v22H44V21H20v5H8zM4 35h54v5H4zM2 41h60v4H2z"/><circle cx="58" cy="17" r="5"/></g><path class="needle" d="M14 26v8" stroke="var(--gold)" stroke-width="2"/></svg>`,
};
const stitch = {
  over: '<path d="M0 5h24M0 5c3 0 2 14 6 14S9 5 12 5s2 14 6 14S21 5 24 5"/>',
  flat: '<path d="M0 6h9M12 6h9M0 18h9M12 18h9" /><path d="m0 18 6-12 6 12 6-12 6 12" opacity=".55"/>',
  line: '<path d="M2 12h14"/>',
};
const strip = k => `<svg class="stitch" aria-hidden="true"><defs><pattern id="s-${k}" width="24" height="24" patternUnits="userSpaceOnUse"><g fill="none" stroke="var(--gold)" stroke-width="1.8" stroke-linecap="round">${stitch[k]}</g></pattern></defs><rect width="100%" height="24" fill="url(#s-${k})"/></svg>`;
const goods = [['tee', 'T-shirts', 'Men'], ['dress', 'Dresses', 'Women'], ['polo', 'Polos', 'Men'], ['set', 'Pyjama sets', 'Women'], ['hoodie', 'Hoodies', 'Men'], ['kidtee', 'Kids’ T-shirts', 'Kids'], ['joggers', 'Joggers', 'Men'], ['shorts', 'Shorts', 'Men']];
const range = { Men: ['Shirts', 'Sleepwear', 'Jam pants', 'Boxers', 'Bath robes'], Women: ['Tunics', 'Pyjama sets', 'Nightwear'], Boys: ['Shirts', 'Sets', 'Trousers', 'Uniforms'], Girls: ['Dresses', 'Nightwear', 'Uniforms'], Babies: ['Shirts', 'Sets', 'Trousers', 'Rompers'], Accessories: ['Shopping bags', 'Muslin wraps'] };
const process = [['Share your design', 'A sketch, a photo or a sample garment is enough to begin.'], ['Approve a sample', 'We make one first. You check the fit, fabric and finish before the full order starts.'], ['Cutting', 'Fabric is laid in layers, marked and cut to your size set.'], ['Stitching', 'Overlock joins the seams, flatlock finishes the hems, Singer closes the details.'], ['Checking and packing', 'Each piece is checked against your approved sample, folded and packed.']];
const swatches = [['sky', 'Sky blue', '#8fb3cd'], ['marigold', 'Marigold', '#e0a02c'], ['brick', 'Brick red', '#b9432f'], ['navy', 'Navy', '#1b3f5e'], ['sage', 'Sage green', '#7f9a86'], ['bone', 'Off-white', '#e9e5da']];
const desc = `${co.name} is a garment manufacturing unit in ${co.place}, with ${total} sewing machines. Clothing for men, women and kids, made to order.`;
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${co.name} | Garment manufacturer in Avinashi</title>
<meta name="description" content="${desc}">
<meta property="og:title" content="${co.name}, Avinashi"><meta property="og:description" content="${desc}"><meta property="og:image" content="img/dress-on.jpg">
<meta name="theme-color" content="#dde4e8">
<link rel="icon" href="img/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="font.css">
<link rel="stylesheet" href="style.css">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'LocalBusiness', name: co.name, description: desc, telephone: co.people.map(p => '+91' + p[1].replace(/\D/g, '')), address: { '@type': 'PostalAddress', streetAddress: 'Pazhankarai', addressLocality: 'Avinashi', addressRegion: 'Tamil Nadu', addressCountry: 'IN' } })}</script>
</head>
<body data-phones="${co.people.map(p => p.join(' ')).join('   ')}">
<a class="skip" href="#products">Skip to products</a>
<header>
  <a class="brand" href="#runway">${mark}<span>${co.name}</span></a>
  <button class="menu" aria-expanded="false" aria-controls="nav">Menu</button>
  <nav id="nav" aria-label="Main"><a href="#fitting">Fitting room</a><a href="#factory">Factory</a><a href="#process">How it’s made</a><a href="#products">Products</a><a href="#contact">Contact</a></nav>
</header>
<main>
<section id="runway" aria-label="Our clothing">
  <div class="pin" data-look="0">
    <div class="wipe"></div>
    <div class="words" aria-hidden="true">${['SEYON', 'MEN', 'WOMEN', 'KIDS'].map((w, i) => `<b${i ? '' : ' class="on"'}>${[...w].map((c, n) => `<i style="--n:${n}">${c}</i>`).join('')}</b>`).join('')}</div>
    <canvas id="stage" aria-label="A mannequin putting on each outfit" role="img"></canvas>
    <img class="fallback" src="img/dress-on.jpg" alt="Red dress on a mannequin">
    <div class="look on"><h1>Clothing stitched in Avinashi</h1><div><p>Clothes for men, women and kids, made at our ${total}-machine unit in Pazhankarai.</p><a class="btn" href="#contact">Talk to us</a></div></div>
    <div class="look"><h2 class="big">T-shirts, polos, hoodies, joggers and shorts<span class="sr"> for men</span></h2><div><a class="link" href="#products">See products</a></div></div>
    <div class="look"><h2 class="big">Dresses, tunics and pyjama sets<span class="sr"> for women</span></h2><div><a class="link" href="#products">See products</a></div></div>
    <div class="look"><h2 class="big">Everyday sets, nightwear and uniforms<span class="sr"> for kids</span></h2><div><a class="link" href="#products">See products</a></div></div>
    <div class="look room" id="room"><h2>Fitting room</h2><p>Pick an outfit, add your own brand and watch it go on. Drag to turn.</p>
      <form>
        <div class="row" role="group" aria-label="Who"><span>Who</span><div class="chips">${[['man', 'Man'], ['woman', 'Woman'], ['kid', 'Kid']].map(([v, t], i) => `<label><input type="radio" name="fig" value="${v}"${i ? '' : ' checked'}><span>${t}</span></label>`).join('')}</div></div>
        <div class="row" role="group" aria-label="Top"><span>Top</span><div class="chips tops"></div></div>
        <div class="row lowrow" role="group" aria-label="Bottom"><span>Bottom</span><div class="chips lows"></div></div>
        <div class="row" role="group" aria-label="Colour"><span>Colour</span><div class="swatches">${swatches.map(([v, t, h], i) => `<label title="${t}"><input type="radio" name="color" value="${v}" aria-label="${t}"${i ? '' : ' checked'}><span style="background:${h}"></span></label>`).join('')}<label class="switch"><input type="checkbox" name="stripe"><span>Stripes</span></label></div></div>
        <div class="row"><label for="brand">Brand</label><div class="brandrow"><input id="brand" name="brand" type="text" maxlength="16" placeholder="Your brand name" autocomplete="off"><label class="file"><input type="file" name="logo" accept="image/*"><span>Add logo</span></label></div></div>
        <div class="row"><span></span><div><button type="button" class="btn save">Save picture</button><p class="note" role="status"></p></div></div>
      </form></div>
  </div>
  <div id="fitting" class="anchor"></div>
</section>
<section class="statement"><p>You approve the sample first. Then every piece in your order is cut, stitched and checked to match it.</p></section>
<section id="factory" data-dark>
  <div class="wrap">
    <div class="intro"><h2>${total} machines under one roof</h2><p>Our unit covers ${co.area} sq. ft. in ${co.place}. Three kinds of machine share the work, each with its own stitch.</p></div>
    ${co.machines.map(([n, q, d, k]) => `<article class="machine"><div class="count">${q}</div><div><h3>${n}</h3><p>${d}</p></div><div class="fleet" aria-hidden="true">${machine[k].repeat(q)}</div>${strip(k)}</article>`).join('\n    ')}
  </div>
</section>
<section id="process" aria-label="How your order is made">
  <div class="ppin">
    <div class="thread" aria-hidden="true"></div>
    ${process.map(([t, d], i) => `<div class="pstep${i ? '' : ' on'}"><h2>${t}</h2><p>${d}</p></div>`).join('\n    ')}
  </div>
</section>
<section id="products">
  <div class="wrap">
    <div class="intro"><h2>What we make</h2><p>Every style can be made in your fabric, colour, size set and label.</p></div>
    <div class="goods">${goods.map(([k, t, w]) => `<figure tabindex="0"><div class="shot"><img src="img/${k}.jpg" alt="${t}" width="720" height="960" loading="lazy"><img class="on" src="img/${k}-on.jpg" alt="" width="720" height="960" loading="lazy"></div><figcaption><b>${t}</b><span>${w}</span></figcaption></figure>`).join('')}</div>
    <div class="range">${Object.entries(range).map(([t, l]) => `<div><h3>${t}</h3><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul></div>`).join('')}</div>
  </div>
</section>
<section id="contact" data-dark>
  <div class="finaleStage" aria-hidden="true"></div>
  <div class="wrap contact"><h2>Tell us what you want to make</h2>
    <div class="people">${co.people.map(([n, p]) => `<a href="${tel(p)}"><span>${n}</span><b>${p}</b></a>`).join('')}</div>
    <p>${co.name}, ${co.place}, Tamil Nadu. <a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(co.name + ' ' + co.place)}" rel="noopener">Find us on Google Maps</a></p></div>
</section>
</main>
<footer data-dark><div class="wrap"><span>© ${new Date().getFullYear()} ${co.name}</span><a href="#runway">Back to top</a></div></footer>
<script src="app.js" defer></script>
</body></html>`;
fs.writeFileSync(new URL('../site/index.html', import.meta.url), html);
fs.writeFileSync(new URL('../site/img/icon.svg', import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" fill="none" stroke-linecap="round"><rect width="40" height="40" fill="#143350"/><path d="M34 5 7 35" stroke="#fff" stroke-width="2.8"/><path d="M31 8.500C22 1 10 6 14 14s18 6 16 15-14 8-18 2" stroke="#d8b064" stroke-width="2.2"/></svg>`);
