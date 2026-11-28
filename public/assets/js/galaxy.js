// Home: "Your galaxy". A live 3D constellation of real members and their fits, clustered by tribe.
// Every glowing dot with a face is a real member. Your style twins orbit brighter, and you're in there too.
import { sb, TRIBES, tribe, EXAMPLE_FITS, $, esc, isMobile, fitSrc, avatarSrc, similarity, topTribe, piecesHtml } from './core.js';
import { createStarmap } from './starmap.js';

const FIT_COLS = 'id, user_id, image_path, tribe, caption, pieces, campus, created_at, author:profiles!posts_user_id_fkey(handle, display_name, avatar_url, tribe)';
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

export async function mountGalaxy(me) {
  const gal = $('#hgal'), modal = $('#galModal');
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
  let realFits = 0;

  // build the galaxy: every tribe is a cluster of stars, faces and fits
  const items = [];
  TRIBES.forEach((t, k) => {
    const a = k * Math.PI / 3, cx = Math.cos(a) * 240, cz = Math.sin(a) * 240, cy = (rnd() - .5) * 90;
    const members = folks.filter((p) => p.tribe === t.id);
    const count = members.length + (myTribe === t.id ? 1 : 0);
    items.push({ t: 'halo', k, x: cx, y: cy, z: cz, r: 170, color: t.color });
    for (let j = 0; j < (mob ? 7 : 12); j++) items.push({ t: 'star', k, x: cx + (rnd() - .5) * 150, y: cy + (rnd() - .5) * 180, z: cz + (rnd() - .5) * 150, r: 2 + Math.pow(rnd(), 2) * 6, color: t.color, tw: 1.5 + rnd() * 2.5, ph: rnd() * 6 });
    // every real member is a little face-star (twins get bigger glowing faces below)
    members.filter((p) => !twinIds.has(p.id)).slice(0, mob ? 8 : 16).forEach((p) => {
      items.push({ t: 'avatar', k, dim: true, id: 'p-' + p.id, person: p, src: avatarSrc(p), r: 11, color: t.color, x: cx + (rnd() - .5) * 170, y: cy + (rnd() - .5) * 190, z: cz + (rnd() - .5) * 170 });
    });
    // fits orbiting the cluster: real ones first, examples fill the gaps
    const mine = fits.filter((f) => f.tribe === t.id).slice(0, mob ? 5 : 8);
    realFits += mine.length;
    const show = mine.concat(EXAMPLE_FITS.filter((f) => f.tribe === t.id).slice(0, Math.max(0, 3 - mine.length)));
    show.forEach((f, j) => {
      const ang = (j / show.length) * Math.PI * 2 + rnd(), r = 85 + rnd() * 30;
      items.push({ t: 'img', k, id: 'f-' + f.id, fit: f, src: fitSrc(f, true), w: 64, h: 86, color: t.color, live: !f.example, x: cx + Math.cos(ang) * r, y: cy + (rnd() - .5) * 90, z: cz + Math.sin(ang) * r });
    });
    if (myTribe === t.id) items.push({ t: 'avatar', k, id: 'me', person: me, self: true, src: avatarSrc(me), r: 29, me: true, ring: true, ph: 0, color: '#C8F53A', tag: 'You', x: cx, y: cy - 10, z: cz });
    twins.filter((p) => p.tribe === t.id).forEach((p) => {
      items.push({ t: 'avatar', k, id: 'p-' + p.id, person: p, src: avatarSrc(p), r: 23, ring: true, ph: rnd(), color: t.color, tag: p.pct + '%', x: cx + (rnd() - .5) * 150, y: cy + (rnd() - .5) * 140, z: cz + (rnd() - .5) * 150 });
    });
    items.push({ t: 'label', k, text: `${t.name} · ${count}`, color: t.color, x: cx, y: cy - 150, z: cz });
  });
  items.push({ t: 'core', x: 0, y: 0, z: 0 });

  // side panel numbers
  const total = folks.length + 1;
  $('#galStats').innerHTML = `<div class="gstat"><b>${total}</b><span>member${total === 1 ? '' : 's'} in the galaxy</span></div>
    <div class="gstat"><b>${realFits}</b><span>real fit${realFits === 1 ? '' : 's'} orbiting</span></div>
    <div class="gstat"><b>${twins.length}</b><span>style twin${twins.length === 1 ? '' : 's'} glowing</span></div>`;
  $('#galChips').innerHTML = TRIBES.map((t, k) => `<button class="chip" data-k="${k}" style="color:${t.color}">${t.name}</button>`).join('');

  // camera + drawing
  let sel = Math.max(0, TRIBES.findIndex((t) => t.id === myTribe));
  const map = createStarmap(gal, {
    items, mobile: mob, zoomSlider: $('#hzSlide'),
    onTap: (it) => open(it.fit ? { fit: it.fit } : { person: it.person, self: it.self }),
    onSelect: (k) => highlight(k)
  });
  function highlight(k) {
    sel = k; map.select(k); const t = TRIBES[k];
    $('#galNow').textContent = t.name; $('#galNow').style.color = t.color;
    [...$('#galChips').children].forEach((c, i) => { const on = i === k; c.classList.toggle('on', on); c.style.background = on ? TRIBES[i].color : 'transparent'; });
  }
  $('#hzIn').onclick = () => map.zoomBy(.2);
  $('#hzOut').onclick = () => map.zoomBy(-.2);
  $('#hzSlide').oninput = (e) => map.setZoom(e.target.value / 100);
  $('#hzReset').onclick = () => map.reset();
  $('#galChips').onclick = (e) => { const c = e.target.closest('[data-k]'); if (c) { highlight(+c.dataset.k); map.setZoom(Math.max(map.st.zoom, .5)); } };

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

  highlight(sel);
}
