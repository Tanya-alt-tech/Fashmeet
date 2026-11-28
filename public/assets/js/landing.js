import { sb, TRIBES, tribe, EXAMPLE_FITS, $, esc, img, isMobile, renderNav, fmtDate, piecesHtml, getSession } from './core.js';

renderNav('public');

// ---------------- HERO 3D RING ----------------
const ring = $('#heroRing'), chips = $('#tribeChips'), heroWord = $('#heroWord');
let sel = 0, hold = false;
ring.innerHTML = TRIBES.map((t, i) => `
  <div class="ring-card" data-i="${i}" style="border-color:${t.color};background:${t.color};transform:rotateY(${i * 60}deg) translateZ(320px)">
    <img src="${img(t.img)}" alt="" loading="${i < 2 ? 'eager' : 'lazy'}">
    <div class="hero-label" style="background:${t.tex}, ${t.color}">
      <div style="font-size:11px;letter-spacing:.16em;text-transform:uppercase;opacity:.75">Tribe 0${i + 1}</div>
      <div style="font-size:22px;line-height:1;font-weight:800;letter-spacing:-.03em">${t.name}</div>
    </div>
  </div>`).join('');
chips.innerHTML = TRIBES.map((t, i) => `<button class="chip" data-i="${i}" style="color:${t.color}">${t.name}</button>`).join('');
function setTribe(i) {
  sel = (i + 6) % 6;
  const t = TRIBES[sel];
  ring.style.transform = `rotateY(${-sel * 60}deg)`;
  heroWord.style.color = t.color;
  [...ring.children].forEach((c, k) => { c.style.boxShadow = k === sel ? `0 0 70px ${t.color}` : '0 20px 40px rgba(0,0,0,.45)'; });
  [...chips.children].forEach((c, k) => { const on = k === sel; c.classList.toggle('on', on); c.style.background = on ? TRIBES[k].color : 'transparent'; });
  galaxyHighlight(sel);
}
chips.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; hold = true; setTribe(+b.dataset.i); });

// mouse tilt (desktop)
const tilt = $('#heroTilt'), stage = $('#heroStage');
let tiltRaf = 0;
stage.addEventListener('mousemove', (e) => {
  if (isMobile() || tiltRaf) return;
  tiltRaf = requestAnimationFrame(() => {
    tiltRaf = 0;
    const r = stage.getBoundingClientRect();
    tilt.style.transform = `rotateX(${-((e.clientY - r.top) / r.height - 0.5) * 12}deg) rotateY(${((e.clientX - r.left) / r.width - 0.5) * 18}deg)`;
  });
});
stage.addEventListener('mouseleave', () => { tilt.style.transform = ''; });

// marquee
const mq = TRIBES.map((t) => `<span style="color:${t.color}">${t.name} ✦</span>`).join('');
$('#marquee').innerHTML = mq + mq;

// ---------------- HOW IT WORKS ----------------
const STEPS = [
  ['#C8F53A', 'Take the quiz', 'One minute of swiping looks, colours and textures. You get your Style DNA and your tribe.'],
  ['#B8A1FF', 'Find your style twins', 'People whose Style DNA is closest to yours. See their fits and say hi in your tribe room.'],
  ['#3FE0C0', 'Hang out in tribe rooms', 'Group chats for every tribe. Talk fits, swap tips, or talk about anything else.'],
  ['#FFB23F', 'Meet at a Style Circle', 'Hosted meetups in public places, always in groups. Our photographer shoots your fits on the night.']
];
$('#steps').innerHTML = STEPS.map(([c, t, d], i) => `
  <div class="card pad stack" style="gap:12px;border-top:4px solid ${c}">
    <span style="width:44px;height:44px;border-radius:50%;background:${c};color:var(--ink);font-weight:800;font-size:18px;display:flex;align-items:center;justify-content:center">${i + 1}</span>
    <div class="h3" style="font-size:22px">${t}</div>
    <div style="font-size:15px;line-height:1.55;color:var(--muted)">${d}</div>
  </div>`).join('');

// ---------------- FIT WALL PREVIEW ----------------
const PW = EXAMPLE_FITS.slice(0, 12), pwRing = $('#pwallRing'), pwStep = 360 / PW.length;
const pwRadius = Math.max(340, Math.round(130 / Math.tan(Math.PI / PW.length)));
pwRing.parentElement.style.transform = `translateZ(${-pwRadius + 80}px) rotateX(-4deg)`;
pwRing.innerHTML = PW.map((p, i) => `<div class="ring-card" style="transform:rotateY(${i * pwStep}deg) translateZ(${pwRadius}px)"><img src="${img(p.img)}" alt="" loading="lazy"></div>`).join('');
let pw = 0;
function pwShow() {
  const i = ((pw % PW.length) + PW.length) % PW.length, p = PW[i], t = tribe(p.tribe);
  pwRing.style.transform = `rotateY(${-pw * pwStep}deg)`;
  [...pwRing.children].forEach((c, k) => { const on = k === i, col = tribe(PW[k].tribe).color; c.style.borderColor = on ? col : 'var(--line)'; c.style.boxShadow = on ? `0 0 60px ${col}` : 'none'; });
  $('#pfront').innerHTML = `<div><span class="tag" style="background:${t.color}">${t.name}</span></div>
    <div class="h3" style="font-size:28px">${esc(p.caption)}</div>
    <div class="card" style="padding:12px 14px"><div style="font-size:14px;font-weight:800;margin-bottom:2px">Steal the look</div>${piecesHtml(p.pieces)}</div>
    <div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn lg" href="signup.html">Post your fit</a><a class="btn ghost lg" href="quiz.html">Find my tribe</a></div>`;
}
pwShow();

// ---------------- INSIDE THE APP (flip cards) ----------------
const INSIDE = [
  ['The Fit Wall', 'Post your fits, get reactions that mean something, and steal the look.', '#C8F53A', 'street-2'],
  ['Tribe rooms', 'Live group chats for every tribe. Plan who’s going to the next Circle.', '#B8A1FF', 'pair-3'],
  ['Style twins + Connect', 'Your closest Style DNA matches. Connect, and once you both say yes, chat 1-on-1.', '#FF4F8B', 'afro-1'],
  ['Fit of the Day', 'Vote every day. The most-voted fit wears the crown tomorrow.', '#FFB23F', 'gold-3'],
  ['Twin Fits Challenge', 'Match fits with a friend, name your team, win head-to-head votes and a free shoot.', '#B8A1FF', 'pair-1'],
  ['Campus vs Campus', 'Every fit scores for your campus. Top campus each month takes the crown.', '#3FE0C0', 'street-5'],
  ['Founding badge', 'The first 100 members keep it for life. It shows on your profile.', '#FFB23F', 'gold-1']
];
$('#inside-grid').innerHTML = INSIDE.map(([t, d, c, im]) => `
  <div class="flip" tabindex="0">
    <div class="flip-in">
      <div class="face pad stack" style="background:${c};color:var(--ink);gap:12px">
        <div class="h3" style="font-size:28px">${t}</div>
        <p style="margin:0;font-size:16px;line-height:1.5">${d}</p>
        <div style="margin-top:auto;font-size:13px;font-weight:600;opacity:.7">Hover or tap to flip</div>
      </div>
      <div class="face back" style="border:3px solid ${c}">
        <img src="${img(im)}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover;object-position:center 25%">
        <span class="tag" style="position:absolute;left:14px;bottom:14px;background:${c};font-size:14px;padding:8px 14px">${t}</span>
      </div>
    </div>
  </div>`).join('');

// ---------------- CONSTELLATION ----------------
const gal = $('#gal'), cam = $('#galCam'), spin = $('#galSpin');
const mob = isMobile();
let seed = 11;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const field = (n, spread, tint) => Array.from({ length: n }, () => `${Math.round((rnd() - .5) * spread)}px ${Math.round((rnd() - .5) * spread)}px 0 ${rnd() < .1 ? 1 : 0}px rgba(${rnd() < .15 ? tint : '255,255,255'},${(.3 + rnd() * .7).toFixed(2)})`).join(',');
const LOOKS = Object.fromEntries(Object.entries(EXAMPLE_FITS.reduce((m, f) => (m[f.tribe] ||= f.pieces.map((p) => [p.piece, p.source, p.kind]), m), {})));
const FLOAT_IMGS = { street: ['street-3', 'street-5', 'street-10'], y2k: ['y2k-2', 'y2k-3', 'y2k-5'], old: ['old-2', 'old-6', 'old-8'], afro: ['afro-1', 'afro-3', 'afro-4'], thrift: ['thrift-2', 'thrift-3', 'thrift-4'], gold: ['gold-1', 'gold-3', 'gold-5'] };
let html = `<div style="position:absolute;width:1px;height:1px;border-radius:50%;transform:translateZ(-1100px);box-shadow:${field(mob ? 110 : 260, 3400, '184,161,255')}"></div>
<div style="position:absolute;width:2px;height:2px;border-radius:50%;transform:translateZ(-500px);box-shadow:${field(mob ? 50 : 120, 2000, '63,224,192')}"></div>`;
let dust = '';
for (let i = 0; i < (mob ? 12 : 30); i++) {
  const s = (1 + rnd() * 2.5).toFixed(1);
  dust += `<div class="dust" style="position:absolute;width:${s}px;height:${s}px;border-radius:50%;background:#F3E7D3;--x:${Math.round((rnd() - .5) * 900)}px;--y:${Math.round((rnd() - .5) * 700)}px;--o:${(.4 + rnd() * .5).toFixed(2)};animation:drift ${(9 + rnd() * 10).toFixed(1)}s linear ${(-rnd() * 18).toFixed(1)}s infinite"></div>`;
}
let galaxy = '';
TRIBES.forEach((t, k) => {
  const a = k * Math.PI / 3, cx = Math.cos(a) * 230, cz = Math.sin(a) * 230, cy = (rnd() - .5) * 90;
  galaxy += `<div class="halo" data-k="${k}" style="position:absolute;width:320px;height:320px;margin:-160px;border-radius:50%;pointer-events:none;background:radial-gradient(circle, ${t.color}26 0%, transparent 65%);transform:translate3d(${cx.toFixed(0)}px,${cy.toFixed(0)}px,${cz.toFixed(0)}px)"></div>`;
  for (let j = 0; j < (mob ? 7 : 14); j++) {
    const s = Math.round(2 + Math.pow(rnd(), 2) * 10), x = cx + (rnd() - .5) * 140, y = cy + (rnd() - .5) * 170, z = cz + (rnd() - .5) * 140;
    const core = s > 6 ? '#FFFFFF' : t.color;
    galaxy += `<div class="star twinkle" data-k="${k}" data-s="${s}" style="width:${s}px;height:${s}px;margin:-${s / 2}px;background:radial-gradient(circle, ${core} 0 35%, ${t.color} 70%);transform:translate3d(${x.toFixed(0)}px,${y.toFixed(0)}px,${z.toFixed(0)}px);animation:twinkle ${(1.5 + rnd() * 3.5).toFixed(1)}s ease-in-out ${(rnd() * 3).toFixed(1)}s infinite"></div>`;
  }
  galaxy += `<button class="gal-label" data-k="${k}" style="color:${t.color};transform:translate3d(${(cx - 60).toFixed(0)}px,${(cy - 130).toFixed(0)}px,${cz.toFixed(0)}px)">${t.name}</button>`;
  [[-70, 10, 20], [0, -40, -30], [70, 20, 10]].forEach(([dx, dy, dz], j) => {
    galaxy += `<button class="floater off" data-k="${k}" data-j="${j}" aria-label="View a ${t.name} fit" style="border:2px solid ${t.color};box-shadow:0 0 24px ${t.color};transform:translate3d(${(cx + dx).toFixed(0)}px,${(cy + dy).toFixed(0)}px,${(cz + dz).toFixed(0)}px)"><img src="${img(FLOAT_IMGS[t.id][j])}" alt="" loading="lazy" draggable="false"></button>`;
  });
});
cam.insertAdjacentHTML('afterbegin', html + dust);
spin.innerHTML = galaxy + '<div style="position:absolute;width:22px;height:22px;margin:-11px;border-radius:50%;background:#F3E7D3;box-shadow:0 0 0 8px rgba(243,231,211,.15),0 0 40px #F3E7D3"></div>';

let zoom = 0, rx = 0, ry = 0, galSel = 0;
const kScale = () => (isMobile() ? Math.max(.55, Math.min(1, (window.innerWidth - 30) / 560)) : 1);
function applyCam() { cam.style.transform = `scale(${kScale()}) translateZ(${Math.round(zoom * 470)}px) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg)`; $('#zSlide').value = Math.round(zoom * 100); showFloaters(); }
function showFloaters() { spin.querySelectorAll('.floater').forEach((f) => f.classList.toggle('off', !(+f.dataset.k === galSel || zoom > .35))); }
function galaxyHighlight(k) {
  galSel = k;
  const t = TRIBES[k];
  $('#galTribe').textContent = t.name; $('#galTribe').style.color = t.color;
  spin.querySelectorAll('.star').forEach((s) => { const on = +s.dataset.k === k, sz = +s.dataset.s; s.style.opacity = on ? 1 : .5; s.style.boxShadow = `0 0 ${on ? (mob ? 6 + sz : 10 + sz * 3) : 3 + sz}px ${TRIBES[+s.dataset.k].color}`; });
  spin.querySelectorAll('.halo').forEach((h) => { h.style.opacity = +h.dataset.k === k ? 1 : .45; });
  spin.querySelectorAll('.gal-label').forEach((l) => { l.style.opacity = +l.dataset.k === k ? 1 : .6; });
  showFloaters();
}
const clamp = (z) => Math.max(0, Math.min(1, z));
$('#zIn').onclick = () => { zoom = clamp(zoom + .2); applyCam(); };
$('#zOut').onclick = () => { zoom = clamp(zoom - .2); applyCam(); };
$('#zSlide').oninput = (e) => { zoom = clamp(e.target.value / 100); applyCam(); };
$('#zReset').onclick = () => { zoom = 0; rx = 0; ry = 0; applyCam(); };
gal.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); zoom = clamp(zoom - e.deltaY * .004); applyCam(); }, { passive: false });

const ptrs = new Map(); let pinch0 = 0, z0 = 0, raf = 0;
gal.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, input')) return;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); z0 = zoom; }
});
gal.addEventListener('pointermove', (e) => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; zoom = clamp(z0 + (Math.hypot(a.x - b.x, a.y - b.y) - pinch0) / 300); }
  else { ry += (e.clientX - p.x) * .35; rx = Math.max(-35, Math.min(35, rx - (e.clientY - p.y) * .25)); spin.style.animationPlayState = 'paused'; }
  if (!raf) raf = requestAnimationFrame(() => { raf = 0; applyCam(); });
});
const up = (e) => { ptrs.delete(e.pointerId); if (!ptrs.size) spin.style.animationPlayState = ''; };
['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => gal.addEventListener(ev, up));

spin.addEventListener('click', (e) => {
  const l = e.target.closest('.gal-label');
  if (l) { hold = true; setTribe(+l.dataset.k); zoom = Math.max(zoom, .6); applyCam(); return; }
  const f = e.target.closest('.floater');
  if (f) openFit(+f.dataset.k, +f.dataset.j);
});

const modal = $('#fitModal');
function openFit(k, j) {
  const t = TRIBES[k];
  modal.innerHTML = `<div class="modal-card" style="border-color:${t.color};max-width:620px">
    <button class="icon-btn modal-close" data-close aria-label="Close"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    <div style="display:flex;flex-wrap:wrap;gap:18px">
      <img src="${img(FLOAT_IMGS[t.id][j])}" alt="${esc(t.name)} fit" style="flex:1 1 200px;min-width:0;height:380px;object-fit:cover;object-position:center 25%;border-radius:20px">
      <div class="stack" style="flex:1 1 220px;min-width:0;gap:12px">
        <span class="tag" style="background:${t.color};align-self:flex-start;font-size:13px">${t.name}</span>
        <div class="h3">Spotted in the ${t.name} cluster</div>
        <div style="font-size:13px;font-weight:800">Steal the look</div>
        <div>${piecesHtml(LOOKS[t.id].map(([piece, source, kind]) => ({ piece, source, kind })))}</div>
        <a class="btn" href="quiz.html" style="margin-top:auto;background:${t.color}">Is this your tribe? Take the quiz</a>
      </div>
    </div>
  </div>`;
  modal.classList.remove('hidden');
  modal.querySelector('[data-close]').focus();
}
modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('[data-close]')) modal.classList.add('hidden'); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') modal.classList.add('hidden'); });

// pause the galaxy when it's off screen (saves battery)
const visible = {};
const io = new IntersectionObserver((es) => es.forEach((en) => {
  visible[en.target.id] = en.isIntersecting;
  if (en.target === gal) spin.style.animationPlayState = en.isIntersecting ? '' : 'paused';
}), { rootMargin: '120px' });
io.observe(gal); io.observe(stage); io.observe($('#pwall'));

// ---------------- STYLE CIRCLES (live from the database) ----------------
const cover = $('#cover'), coverCtl = $('#coverCtl');
const COLORS = ['#FFB23F', '#FF4F8B', '#C8F53A', '#B8A1FF', '#3FE0C0'];
const FALLBACK = ['pair-4', 'pair-6', 'pair-3', 'pair-5', 'pair-1'];
let events = [], ev = 0, evHold = false;
async function loadCircles() {
  const { data, error } = await sb.from('events').select('*').gte('starts_at', new Date().toISOString()).order('starts_at').limit(8);
  events = error ? [] : (data || []);
  if (!events.length) {
    cover.style.height = 'auto';
    cover.innerHTML = `<div style="max-width:560px;margin:0 auto;text-align:center;padding:40px 24px;border-radius:28px;background:var(--ink);color:var(--text)" class="stack">
      <div class="h3">The launch Circle is coming.</div>
      <p class="lead" style="margin:0 auto">Sign up now. Founding members get first spots and the invite the moment the date drops.</p>
      <a class="btn" style="align-self:center" href="signup.html">Get my founding spot</a></div>`;
    return;
  }
  const ids = events.map((e) => e.id);
  const { data: going } = await sb.rpc('event_going', { ids });
  const g = Object.fromEntries((going || []).map((r) => [r.event_id, +r.going]));
  cover.innerHTML = events.map((e, i) => {
    const c = COLORS[i % COLORS.length], left = e.capacity ? Math.max(0, e.capacity - (g[e.id] || 0)) : null;
    const src = e.image_url && /^https:\/\//.test(e.image_url) ? esc(e.image_url) : img(FALLBACK[i % FALLBACK.length]);
    return `<article class="cover-card" data-i="${i}">
      <img src="${src}" alt="" loading="lazy" draggable="false">
      <div class="stack" style="padding:22px;gap:12px;flex:1">
        ${e.dress_code ? `<span class="tag" style="background:${c};align-self:flex-start;font-size:13px">Dress code: ${esc(e.dress_code)}</span>` : ''}
        <div class="h3" style="font-size:28px">${esc(e.title)}</div>
        ${e.description ? `<p style="margin:0;font-size:15px;line-height:1.5;color:var(--muted)">${esc(e.description)}</p>` : ''}
        <div style="font-size:14px;display:flex;flex-direction:column;gap:4px;margin-top:auto"><span>${esc(fmtDate(e.starts_at))}</span><span>${esc(e.venue)}${e.city ? ', ' + esc(e.city) : ''}</span>
        ${left !== null ? `<span style="color:${left ? c : 'var(--pink)'};font-weight:600">${left ? left + ' spots left' : 'Full · join the waitlist at the door'}</span>` : ''}</div>
        <a class="btn" style="align-self:flex-start;background:transparent;color:${c};border-color:${c}" href="circles.html#e-${e.id}">RSVP</a>
      </div></article>`;
  }).join('');
  coverCtl.innerHTML = events.length > 1 ? `<button class="icon-btn" id="evPrev" aria-label="Previous Circle" style="background:transparent;color:var(--ink);border-color:var(--ink)"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>
    ${events.map((e, i) => `<button class="dot" data-i="${i}" aria-label="Show ${esc(e.title)}" style="height:12px;border-radius:999px;border:none;padding:0;cursor:pointer;transition:width .3s"></button>`).join('')}
    <button class="icon-btn" id="evNext" aria-label="Next Circle" style="background:transparent;color:var(--ink);border-color:var(--ink)"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg></button>` : '';
  layoutCover();
  if ($('#evPrev')) {
    $('#evPrev').onclick = () => { evHold = true; ev = (ev - 1 + events.length) % events.length; layoutCover(); };
    $('#evNext').onclick = () => { evHold = true; ev = (ev + 1) % events.length; layoutCover(); };
    coverCtl.addEventListener('click', (e) => { const d = e.target.closest('.dot'); if (d) { evHold = true; ev = +d.dataset.i; layoutCover(); } });
  }
  let x0 = null;
  cover.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
  cover.addEventListener('pointerup', (e) => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 30 && events.length > 1) { evHold = true; ev = (ev + (dx < 0 ? 1 : -1) + events.length) % events.length; layoutCover(); } });
  io.observe(cover);
}
function layoutCover() {
  const n = events.length, w = window.innerWidth, m = isMobile();
  [...cover.children].forEach((card, i) => {
    let d = i - ev; if (d > n / 2) d -= n; if (d < -n / 2) d += n;
    const ad = Math.abs(d), c = COLORS[i % COLORS.length];
    card.style.transform = `translateX(${d * (m ? w * .62 : 300)}px) translateZ(${-ad * 240}px) rotateY(${-d * 34}deg)`;
    card.style.opacity = ad === 0 ? 1 : ad === 1 ? .75 : 0;
    card.style.zIndex = 10 - ad;
    card.style.pointerEvents = d === 0 ? 'auto' : 'none';
    card.style.borderColor = d === 0 ? c : 'transparent';
  });
  coverCtl.querySelectorAll('.dot').forEach((d, i) => { d.style.width = i === ev ? '32px' : '12px'; d.style.background = i === ev ? 'var(--ink)' : '#BFAFA0'; });
}
$('#safety').innerHTML = ['Public venues only', 'Verified 18+ members', 'Group meetups', 'Share my plans with a friend', 'Report anything, anytime']
  .map((s) => `<span style="border:1.5px solid var(--ink);border-radius:999px;padding:10px 18px;font-size:14px;font-weight:600">${s}</span>`).join('');

// ---------------- FOUNDING COUNTER ----------------
async function founding() {
  const { data, error } = await sb.rpc('founding_spots_left');
  if (!error && typeof data === 'number') $('#foundingLeft').textContent = data > 0 ? ` ${data} spots left.` : ' All 100 spots are taken. Thank you!';
}

// ---------------- AUTOPLAY (only what's on screen) ----------------
setTribe(0);
applyCam();
setInterval(() => {
  if (document.hidden) return;
  if (visible.heroStage && !hold) setTribe(sel + 1);
  if (visible.pwall) { pw++; pwShow(); }
  if (visible.cover && !evHold && events.length > 1) { ev = (ev + 1) % events.length; layoutCover(); }
}, 3200);
window.addEventListener('resize', () => { applyCam(); if (events.length) layoutCover(); });
loadCircles(); founding();
getSession();
