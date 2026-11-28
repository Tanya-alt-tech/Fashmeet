// Home: "Your galaxy". A live 3D constellation of real members and their fits, clustered by tribe.
// Every glowing dot with a face is a real member. Your style twins orbit brighter, and you're in there too.
import { sb, TRIBES, tribe, EXAMPLE_FITS, $, esc, isMobile, fitSrc, avatarSrc, similarity, topTribe, piecesHtml } from './core.js';

const FIT_COLS = 'id, user_id, image_path, tribe, caption, pieces, campus, created_at, author:profiles!posts_user_id_fkey(handle, display_name, avatar_url, tribe)';
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const field = (n, spread, tint) => Array.from({ length: n }, () => `${Math.round((rnd() - .5) * spread)}px ${Math.round((rnd() - .5) * spread)}px 0 ${rnd() < .1 ? 1 : 0}px rgba(${rnd() < .15 ? tint : '255,255,255'},${(.3 + rnd() * .7).toFixed(2)})`).join(',');
const pos = (x, y, z) => `translate3d(${x.toFixed(0)}px,${y.toFixed(0)}px,${z.toFixed(0)}px)`;

export async function mountGalaxy(me) {
  const gal = $('#hgal'), cam = $('#hgalCam'), spin = $('#hgalSpin'), modal = $('#galModal');
  if (!gal) return;
  const mob = isMobile();
  const [{ data: posts }, { data: people }] = await Promise.all([
    sb.from('posts').select(FIT_COLS).eq('status', 'approved').order('created_at', { ascending: false }).limit(150),
    sb.from('profiles').select('id, handle, display_name, avatar_url, tribe, dna').eq('onboarded', true).eq('banned', false).order('created_at', { ascending: false }).limit(500)
  ]);
  const fits = posts || [], folks = (people || []).filter((p) => p.id !== me.id);
  const myTribe = me.tribe || topTribe(me.dna) || 'street';
  const twins = me.dna ? folks.filter((p) => p.dna).map((p) => ({ ...p, pct: similarity(me.dna, p.dna) })).sort((a, b) => b.pct - a.pct).slice(0, 5) : [];
  const twinIds = new Set(twins.map((t) => t.id));
  const items = {}; // what each floater / orb opens
  let realFits = 0;

  // deep space behind everything
  let back = `<div style="position:absolute;width:1px;height:1px;border-radius:50%;transform:translateZ(-1100px);box-shadow:${field(mob ? 110 : 260, 3400, '184,161,255')}"></div>
    <div style="position:absolute;width:2px;height:2px;border-radius:50%;transform:translateZ(-500px);box-shadow:${field(mob ? 50 : 120, 2000, '63,224,192')}"></div>`;
  for (let i = 0; i < (mob ? 12 : 28); i++) {
    const s = (1 + rnd() * 2.5).toFixed(1);
    back += `<div class="dust" style="position:absolute;width:${s}px;height:${s}px;border-radius:50%;background:#F3E7D3;--x:${Math.round((rnd() - .5) * 900)}px;--y:${Math.round((rnd() - .5) * 700)}px;--o:${(.4 + rnd() * .5).toFixed(2)};animation:drift ${(9 + rnd() * 10).toFixed(1)}s linear ${(-rnd() * 18).toFixed(1)}s infinite"></div>`;
  }

  let g = '';
  TRIBES.forEach((t, k) => {
    const a = k * Math.PI / 3, cx = Math.cos(a) * 240, cz = Math.sin(a) * 240, cy = (rnd() - .5) * 90;
    const members = folks.filter((p) => p.tribe === t.id);
    const count = members.length + (myTribe === t.id ? 1 : 0);
    g += `<div class="halo" data-k="${k}" style="position:absolute;width:340px;height:340px;margin:-170px;border-radius:50%;pointer-events:none;background:radial-gradient(circle, ${t.color}2e 0%, transparent 65%);transform:${pos(cx, cy, cz)}"></div>`;
    // ambient stars
    for (let j = 0; j < (mob ? 6 : 12); j++) {
      const s = Math.round(2 + Math.pow(rnd(), 2) * 8);
      g += `<div class="star twinkle" data-k="${k}" data-s="${s}" style="width:${s}px;height:${s}px;margin:-${s / 2}px;background:radial-gradient(circle, ${s > 6 ? '#fff' : t.color} 0 35%, ${t.color} 70%);transform:${pos(cx + (rnd() - .5) * 150, cy + (rnd() - .5) * 180, cz + (rnd() - .5) * 150)};animation:twinkle ${(1.5 + rnd() * 3.5).toFixed(1)}s ease-in-out ${(rnd() * 3).toFixed(1)}s infinite"></div>`;
    }
    // every real member is a little face-star (twins get their own big orbs below)
    members.filter((p) => !twinIds.has(p.id)).slice(0, mob ? 8 : 16).forEach((p) => {
      const id = 'p-' + p.id; items[id] = { person: p };
      g += `<button class="pstar" data-k="${k}" data-open="${id}" aria-label="${esc(p.display_name)}" style="border-color:${t.color};box-shadow:0 0 12px ${t.color};transform:${pos(cx + (rnd() - .5) * 170, cy + (rnd() - .5) * 190, cz + (rnd() - .5) * 170)}"><img src="${esc(avatarSrc(p))}" alt="" loading="lazy" draggable="false"></button>`;
    });
    // fits orbiting the cluster: real ones first, examples fill the gaps
    const mine = fits.filter((f) => f.tribe === t.id).slice(0, mob ? 5 : 8);
    realFits += mine.length;
    const show = mine.concat(EXAMPLE_FITS.filter((f) => f.tribe === t.id).slice(0, Math.max(0, 3 - mine.length)));
    show.forEach((f, j) => {
      const ang = (j / show.length) * Math.PI * 2 + rnd(), r = 85 + rnd() * 30;
      const id = 'f-' + f.id; items[id] = { fit: f };
      g += `<button class="floater off" data-k="${k}" data-open="${id}" aria-label="View a ${t.name} fit" style="border:2px solid ${t.color};box-shadow:0 0 24px ${t.color};transform:${pos(cx + Math.cos(ang) * r, cy + (rnd() - .5) * 90, cz + Math.sin(ang) * r)}"><img src="${esc(fitSrc(f))}" alt="" loading="lazy" draggable="false">${f.example ? '' : '<span class="live"></span>'}</button>`;
    });
    // you
    if (myTribe === t.id) {
      items.me = { person: me, self: true };
      g += `<button class="orb me" data-k="${k}" data-open="me" aria-label="You" style="transform:${pos(cx, cy - 10, cz)}"><img src="${esc(avatarSrc(me))}" alt="" draggable="false"><span class="orb-tag" style="background:var(--lime)">You</span></button>`;
    }
    // your style twins
    twins.filter((p) => p.tribe === t.id).forEach((p) => {
      const id = 'p-' + p.id; items[id] = { person: p };
      g += `<button class="orb" data-k="${k}" data-open="${id}" aria-label="${esc(p.display_name)}, ${p.pct}% style twin" style="border-color:${t.color};box-shadow:0 0 0 4px ${t.color}44,0 0 34px ${t.color};transform:${pos(cx + (rnd() - .5) * 150, cy + (rnd() - .5) * 140, cz + (rnd() - .5) * 150)}"><img src="${esc(avatarSrc(p))}" alt="" loading="lazy" draggable="false"><span class="orb-tag" style="background:${t.color}">${p.pct}%</span></button>`;
    });
    g += `<button class="gal-label" data-k="${k}" style="color:${t.color};transform:${pos(cx - 70, cy - 150, cz)}">${t.name} <span style="opacity:.7">· ${count}</span></button>`;
  });
  cam.querySelectorAll('.bg').forEach((x) => x.remove());
  cam.insertAdjacentHTML('afterbegin', `<div class="bg">${back}</div>`);
  spin.innerHTML = g + '<div style="position:absolute;width:22px;height:22px;margin:-11px;border-radius:50%;background:#F3E7D3;box-shadow:0 0 0 8px rgba(243,231,211,.15),0 0 40px #F3E7D3"></div>';

  // side panel numbers
  const total = folks.length + 1;
  $('#galStats').innerHTML = `<div class="gstat"><b>${total}</b><span>member${total === 1 ? '' : 's'} in the galaxy</span></div>
    <div class="gstat"><b>${realFits}</b><span>real fit${realFits === 1 ? '' : 's'} orbiting</span></div>
    <div class="gstat"><b>${twins.length}</b><span>style twin${twins.length === 1 ? '' : 's'} glowing</span></div>`;
  $('#galChips').innerHTML = TRIBES.map((t, k) => `<button class="chip" data-k="${k}" style="color:${t.color}">${t.name}</button>`).join('');

  // camera
  let zoom = 0, rx = 0, ry = 0, sel = Math.max(0, TRIBES.findIndex((t) => t.id === myTribe));
  const kScale = () => (isMobile() ? Math.max(.55, Math.min(1, (window.innerWidth - 30) / 560)) : 1);
  const clamp = (z) => Math.max(0, Math.min(1, z));
  function applyCam() { cam.style.transform = `scale(${kScale()}) translateZ(${Math.round(zoom * 470)}px) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg)`; $('#hzSlide').value = Math.round(zoom * 100); showFloaters(); }
  function showFloaters() { spin.querySelectorAll('.floater').forEach((f) => f.classList.toggle('off', !(+f.dataset.k === sel || zoom > .35))); }
  function highlight(k) {
    sel = k; const t = TRIBES[k];
    $('#galNow').textContent = t.name; $('#galNow').style.color = t.color;
    spin.querySelectorAll('.star').forEach((s) => { const on = +s.dataset.k === k, sz = +s.dataset.s; s.style.opacity = on ? 1 : .5; s.style.boxShadow = `0 0 ${on ? (mob ? 6 + sz : 10 + sz * 3) : 3 + sz}px ${TRIBES[+s.dataset.k].color}`; });
    spin.querySelectorAll('.halo').forEach((h) => { h.style.opacity = +h.dataset.k === k ? 1 : .45; });
    spin.querySelectorAll('.gal-label, .pstar').forEach((l) => { l.style.opacity = +l.dataset.k === k ? 1 : .55; });
    [...$('#galChips').children].forEach((c, i) => { const on = i === k; c.classList.toggle('on', on); c.style.background = on ? TRIBES[i].color : 'transparent'; });
    showFloaters();
  }
  $('#hzIn').onclick = () => { zoom = clamp(zoom + .2); applyCam(); };
  $('#hzOut').onclick = () => { zoom = clamp(zoom - .2); applyCam(); };
  $('#hzSlide').oninput = (e) => { zoom = clamp(e.target.value / 100); applyCam(); };
  $('#hzReset').onclick = () => { zoom = 0; rx = 0; ry = 0; applyCam(); };
  $('#galChips').onclick = (e) => { const c = e.target.closest('[data-k]'); if (c) { highlight(+c.dataset.k); zoom = Math.max(zoom, .5); applyCam(); } };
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

  spin.onclick = (e) => {
    const l = e.target.closest('.gal-label');
    if (l) { highlight(+l.dataset.k); zoom = Math.max(zoom, .6); applyCam(); return; }
    const o = e.target.closest('[data-open]');
    if (o && items[o.dataset.open]) open(items[o.dataset.open]);
  };

  // tap a photo or a face: it opens up close with space blurred behind
  function open(it) {
    const close = `<button class="icon-btn modal-close" data-close aria-label="Close"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
    if (it.fit) {
      const f = it.fit, t = tribe(f.tribe), a = f.author || {}, mineFit = f.user_id === me.id;
      modal.innerHTML = `<div class="modal-card" style="border-color:${t.color};max-width:640px">${close}
        <div style="display:flex;flex-wrap:wrap;gap:18px">
          <img src="${esc(fitSrc(f))}" alt="${esc(t.name)} fit" style="flex:1 1 220px;min-width:0;height:400px;object-fit:cover;object-position:center 25%;border-radius:20px">
          <div class="stack" style="flex:1 1 220px;min-width:0;gap:12px">
            <div style="display:flex;gap:8px;flex-wrap:wrap"><span class="tag" style="background:${t.color}">${t.name}</span>${f.example ? '<span class="tag" style="background:transparent;border:1px solid var(--line-2);color:var(--text)">Example</span>' : ''}${f.campus ? `<span class="tag" style="background:transparent;border:1px solid var(--line-2);color:var(--text)">${esc(f.campus)}</span>` : ''}</div>
            ${f.example ? `<div class="h3">${esc(f.caption || '')}</div><p class="small" style="margin:0">An example fit holding this spot until a member posts one in ${t.name}.</p>`
              : `<a href="profile.html?u=${encodeURIComponent(a.handle || '')}" style="display:flex;gap:10px;align-items:center;text-decoration:none;color:var(--text)"><img class="avatar" src="${esc(avatarSrc(a))}" alt="" style="width:46px;height:46px;border:2px solid ${t.color}"><span><b>${esc(a.display_name || 'Member')}</b><br><span class="small">@${esc(a.handle || '')}</span></span></a>${f.caption ? `<div style="font-size:20px;font-weight:800;line-height:1.15">${esc(f.caption)}</div>` : ''}`}
            <div style="font-size:13px;font-weight:800">Steal the look</div>
            <div>${piecesHtml(f.pieces || [])}</div>
            <div style="margin-top:auto;display:flex;gap:10px;flex-wrap:wrap">${f.example ? `<a class="btn" style="background:${t.color}" href="app.html#fitwall" data-close>Post yours</a>`
              : mineFit ? '<span class="small">This is your fit.</span>'
              : `<a class="btn" style="background:${t.color}" href="connect.html?with=${encodeURIComponent(a.handle || '')}">Connect</a><a class="btn ghost" href="profile.html?u=${encodeURIComponent(a.handle || '')}">Profile</a>`}</div>
          </div></div></div>`;
    } else {
      const p = it.person, t = tribe(p.tribe), pct = !it.self && me.dna && p.dna ? similarity(me.dna, p.dna) : 0;
      modal.innerHTML = `<div class="modal-card stack" style="border-color:${t.color};max-width:400px;align-items:center;text-align:center;gap:12px">${close}
        <img class="avatar" src="${esc(avatarSrc(p))}" alt="" style="width:130px;height:130px;border:4px solid ${t.color};box-shadow:0 0 50px ${t.color}88;margin-top:10px;animation:float 5s ease-in-out infinite">
        <div class="h3">${it.self ? 'You' : esc(p.display_name)}</div>
        <div class="small">@${esc(p.handle)} · <span style="color:${t.color}">${t.name}</span></div>
        ${it.self ? '<p class="small" style="margin:0">This is where you sit in the galaxy. Your style twins are the big glowing faces near you.</p>'
          : pct ? `<div class="tag" style="background:${t.color}">${pct}% same Style DNA</div>` : ''}
        ${it.self ? '<a class="btn" href="profile.html">My profile</a>'
          : `<div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center"><a class="btn" style="background:${t.color}" href="connect.html?with=${encodeURIComponent(p.handle)}">Connect</a><a class="btn ghost" href="profile.html?u=${encodeURIComponent(p.handle)}">Profile</a></div>`}</div>`;
    }
    modal.classList.remove('hidden');
    modal.querySelector('[data-close]').focus();
  }
  modal.onclick = (e) => { if (e.target === modal || e.target.closest('[data-close]')) modal.classList.add('hidden'); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') modal.classList.add('hidden'); });

  // only spin while it's on screen (saves battery)
  new IntersectionObserver((es) => es.forEach((en) => { spin.style.animationPlayState = en.isIntersecting ? '' : 'paused'; }), { rootMargin: '120px' }).observe(gal);
  highlight(sel); applyCam();
}
