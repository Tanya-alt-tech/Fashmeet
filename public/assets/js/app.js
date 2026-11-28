import { EXAMPLE_FITS, EXAMPLE_TWINS, EXAMPLE_TARGET, fitSrc, istWeek, img, sb, TRIBES, tribe, REACTIONS, KIND_LABELS, $, esc, reducedMotion, renderNav, requireMember, toast, friendlyError, fmtDate, publicUrl, avatarSrc, similarity, processImage, uploadPhoto, piecesHtml, report } from './core.js';
import { HOME_CAMPUS } from './config.js';
import { mountGalaxy } from './galaxy.js';

let me;

async function start() {
  renderNav('app', 'Home');
  banners();
  loadTwins();
  buildFilters();
  loadWall();
  nextCircle();
  competeTeaser();
  mountGalaxy(me);
  $('#roomChips').innerHTML = TRIBES.map((t) => `<a class="chip" style="color:${t.color};text-decoration:none" href="rooms.html?room=${t.id}">${t.name}</a>`).join('');
  $('#postBtn').onclick = openPost;
}

// ---------------- banners ----------------
function banners() {
  const b = [], welcome = new URLSearchParams(location.search).get('welcome');
  if (me.founding_number) $('#foundingTag').innerHTML = `<span class="tag" style="background:transparent;border:1px dashed var(--gold);color:var(--gold);font-size:13px">Founding member #${me.founding_number}</span>`;
  if (welcome) b.push(`<div class="card" style="padding:10px 14px;font-size:14px;border-color:var(--lime)"><b>Welcome to Fashmeet, ${esc(me.display_name.split(' ')[0])}!</b> ${me.founding_number ? `You're founding member #${me.founding_number}. That badge is yours for life.` : ''}</div>`);
  if (!me.dna || !Object.keys(me.dna).length) b.push(`<div class="card" style="padding:10px 14px;font-size:14px;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between"><span>Take the 1-minute Style DNA quiz so we can find your style twins.</span><a class="btn pink sm" href="quiz.html">Take the quiz</a></div>`);
  if (!me.avatar_url) b.push(`<label class="card" style="padding:10px 14px;font-size:14px;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;cursor:pointer"><span>Add a profile photo so your style twins recognise you at Circles.</span><span class="btn sm">Add photo</span><input type="file" accept="image/*" class="sr-only" id="avatarIn"></label>`);
  $('#banners').innerHTML = b.join('');
  const a = $('#avatarIn');
  if (a) a.onchange = async (e) => {
    try {
      const blob = await processImage(e.target.files[0], 800);
      const path = await uploadPhoto('avatars', me.id, blob);
      const { error } = await sb.from('profiles').update({ avatar_url: publicUrl('avatars', path) }).eq('id', me.id);
      if (error) throw error;
      toast('Looking good. Photo added.'); a.closest('label').remove();
    } catch (err) { toast(friendlyError(err), true); }
  };
}

// ---------------- style twins ----------------
async function loadTwins() {
  const box = $('#twins');
  const { data, error } = await sb.from('profiles').select('id, handle, display_name, avatar_url, tribe, dna, city').eq('onboarded', true).eq('banned', false).neq('id', me.id).order('created_at', { ascending: false }).limit(300);
  if (error) { box.innerHTML = `<p class="small">${esc(friendlyError(error))}</p>`; return; }
  const hasDna = me.dna && Object.keys(me.dna).length;
  let list = (data || []).map((p) => ({ ...p, pct: hasDna ? similarity(me.dna, p.dna) : 0 }));
  list = hasDna ? list.filter((p) => p.pct > 0).sort((a, b) => b.pct - a.pct) : list.filter((p) => p.tribe && p.tribe === me.tribe).concat(list.filter((p) => p.tribe !== me.tribe));
  list = list.slice(0, 12);
  // top up with clearly labelled examples until real members fill the row
  const ex = list.length < 6 ? EXAMPLE_TWINS.map((x) => ({ ...x, pct: hasDna ? similarity(me.dna, x.dna) : 0 })).sort((a, b) => b.pct - a.pct).slice(0, 6 - list.length) : [];
  const exHtml = ex.map((x) => {
    const t = tribe(x.tribe);
    return `<div class="twin" style="border-color:${t.color}33;opacity:.92">
      <div style="position:relative"><img src="${img(x.img)}" alt="" loading="lazy" style="width:100%;height:260px;object-fit:cover;object-position:center 22%;display:block"><span class="tag" style="position:absolute;top:10px;left:10px;background:rgba(18,10,28,.85);color:var(--text);border:1px solid var(--line-2)">Example</span></div>
      <div class="stack" style="padding:14px;gap:8px;flex:1">
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><span style="font-size:20px;font-weight:800">${x.name}</span><span class="tag" style="background:${t.color};font-size:11px">${t.name}</span></div>
        <div class="small">${hasDna ? `${x.pct}% same Style DNA · ` : ''}real twins replace examples as people join</div>
        <a class="btn sm" style="margin-top:auto;background:${t.color}" href="rooms.html?room=${x.tribe}">Find people like ${x.name}</a>
      </div></div>`;
  }).join('');
  box.innerHTML = list.map((p) => {
    const t = tribe(p.tribe);
    return `<div class="twin" style="border-color:${t.color}55">
      <img src="${esc(avatarSrc(p))}" alt="${esc(p.display_name)}" loading="lazy">
      <div class="stack" style="padding:14px;gap:8px;flex:1">
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><span style="font-size:20px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.display_name)}</span>${p.tribe ? `<span class="tag" style="background:${t.color};font-size:11px">${t.name}</span>` : ''}</div>
        <div class="small">${hasDna ? `${p.pct}% same Style DNA` : '@' + esc(p.handle)}${p.city ? ' · ' + esc(p.city) : ''}</div>
        <div style="display:flex;gap:8px;margin-top:auto">
          <a class="btn ghost sm" style="flex:1" href="profile.html?u=${encodeURIComponent(p.handle)}">Profile</a>
          <a class="btn sm" style="flex:1;background:${t.color}" href="connect.html?with=${encodeURIComponent(p.handle)}">Connect</a>
        </div>
      </div></div>`;
  }).join('') + exHtml;
}

// ---------------- FIT WALL ----------------
let filter = 'all', posts = [], idx = 0, wallHold = false;
function buildFilters() {
  const all = [{ id: 'all', name: 'All tribes', color: '#F3E7D3' }, ...TRIBES];
  $('#filters').innerHTML = all.map((f) => `<button class="chip" data-f="${f.id}" data-c="${f.color}" style="color:${f.color}">${f.name}</button>`).join('');
  $('#filters').onclick = (e) => { const b = e.target.closest('[data-f]'); if (!b) return; filter = b.dataset.f; idx = 0; wallHold = false; loadWall(); };
}
function paintFilters() {
  [...$('#filters').children].forEach((b) => { const on = b.dataset.f === filter; b.classList.toggle('on', on); b.style.background = on ? b.dataset.c : 'transparent'; });
}
async function loadWall() {
  paintFilters();
  let q = sb.from('posts').select('id, user_id, image_path, tribe, caption, pieces, campus, is_studio, status, created_at, author:profiles!posts_user_id_fkey(handle, display_name, avatar_url, tribe), reactions(kind, user_id)')
    .or(`status.eq.approved,user_id.eq.${me.id}`).neq('status', 'rejected').order('created_at', { ascending: false }).limit(30);
  if (filter !== 'all') q = q.eq('tribe', filter);
  const { data, error } = await q;
  if (error) { $('#wall').innerHTML = `<div class="pad small">${esc(friendlyError(error))}</div>`; $('#front').innerHTML = ''; return; }
  posts = data || [];
  const realApproved = posts.filter((p) => p.status === 'approved').length;
  if (realApproved < EXAMPLE_TARGET) {
    const ex = EXAMPLE_FITS.filter((x) => filter === 'all' || x.tribe === filter);
    posts = posts.concat(ex.slice(0, Math.max(0, EXAMPLE_TARGET - posts.length)));
  }
  renderWall();
}
function renderWall() {
  const wall = $('#wall'), n = posts.length;
  if (!n) {
    wall.style.height = 'auto';
    wall.innerHTML = `<div class="pad stack" style="gap:12px;text-align:center;align-items:center;padding:60px 24px"><div class="h3">No fits here yet.</div><p style="margin:0;color:var(--muted)">Be the first to post${filter !== 'all' ? ' in ' + tribe(filter).name : ''}. Your fit goes up after a quick review.</p><button class="btn" id="emptyPost">Post your fit</button></div>`;
    $('#emptyPost').onclick = openPost; $('#front').innerHTML = ''; return;
  }
  wall.style.height = '';
  if (n < 4) {
    wall.innerHTML = `<div class="wall-grid">${posts.map((p, i) => `<button data-i="${i}" style="border-color:${i === idx ? tribe(p.tribe).color : 'var(--line)'}"><img src="${esc(fitSrc(p))}" alt="${esc(tribe(p.tribe).name)} fit" loading="lazy"></button>`).join('')}</div>`;
    wall.onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) { idx = +b.dataset.i; wallHold = true; renderWall(); } };
    renderFront(); return;
  }
  const step = 360 / n, radius = Math.max(340, Math.round(130 / Math.tan(Math.PI / n)));
  wall.innerHTML = `<div class="wall-scale"><div class="wall-cam" style="transform:translateZ(${-radius + 80}px) rotateX(-4deg)"><div class="ring" id="wallRing" style="left:0;top:0">
    ${posts.map((p, i) => `<div class="ring-card" data-i="${i}" style="transform:rotateY(${i * step}deg) translateZ(${radius}px)"><img src="${esc(fitSrc(p))}" alt="" loading="lazy" draggable="false">${p.status === 'pending' ? '<span class="tag" style="position:absolute;top:10px;left:10px;background:var(--gold)">In review</span>' : ''}${p.is_studio ? '<span class="tag" style="position:absolute;bottom:10px;left:10px;background:var(--gold)">Shot by Fashmeet Studio</span>' : ''}</div>`).join('')}
  </div></div></div>
  <div style="position:absolute;right:16px;bottom:16px;display:flex;gap:8px">
    <button class="icon-btn" id="wPrev" aria-label="Previous fit"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>
    <button class="icon-btn" id="wNext" aria-label="Next fit"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg></button>
  </div>
  <div class="small" style="position:absolute;left:16px;bottom:16px;background:rgba(18,10,28,.8);padding:8px 14px;border-radius:999px">Swipe or drag to spin</div>`;
  $('#wPrev').onclick = () => go(-1);
  $('#wNext').onclick = () => go(1);
  let x0 = null;
  wall.onpointerdown = (e) => { if (!e.target.closest('button')) x0 = e.clientX; };
  wall.onpointerup = (e) => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 30) go(dx < 0 ? 1 : -1); };
  wall.onclick = null;
  spinTo();
}
let turns = 0;
function go(d) { wallHold = true; turns += d; idx = ((turns % posts.length) + posts.length) % posts.length; spinTo(); }
function spinTo() {
  const r = $('#wallRing'); const n = posts.length;
  if (r) {
    r.style.transform = `rotateY(${-turns * (360 / n)}deg)`;
    [...r.children].forEach((c, i) => { const on = i === idx, col = tribe(posts[i].tribe).color; c.style.borderColor = on ? col : 'var(--line)'; c.style.boxShadow = on ? `0 0 60px ${col}` : 'none'; c.style.opacity = on ? 1 : .8; });
  }
  renderFront();
}
function renderFront() {
  const p = posts[idx]; if (!p) return;
  const t = tribe(p.tribe), mine = p.user_id === me.id, a = p.author || {};
  const counts = [0, 0, 0]; let my = -1;
  (p.reactions || []).forEach((r) => { counts[r.kind]++; if (r.user_id === me.id) my = r.kind; });
  if (p.example) {
    const lk = (globalThis.__fmLocal ||= {});
    $('#front').innerHTML = `
      <div style="display:flex;gap:10px;align-items:center"><img class="avatar" src="assets/img/favicon.svg" alt="" style="width:44px;height:44px;border:2px solid ${t.color}"><span><b>Example fit</b><br><span class="small">Real member fits take these spots as people post</span></span></div>
      <div><span class="tag" style="background:${t.color}">${t.name}</span></div>
      <div style="font-size:22px;font-weight:800;line-height:1.15">${esc(p.caption)}</div>
      <div style="display:flex;flex-wrap:wrap;gap:8px">${REACTIONS.map((r, i) => `<button class="react" data-lr="${i}" style="${lk[p.id] === i ? `background:${t.color};color:var(--ink);border-color:${t.color}` : ''}">${r}</button>`).join('')}</div>
      <div class="card" style="padding:12px 14px"><div style="font-size:14px;font-weight:800;margin-bottom:2px">Steal the look</div>${piecesHtml(p.pieces || [])}</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn sm" id="takeSpot">Post yours and take this spot</button><a href="studio.html" class="c-gold" style="align-self:center;font-weight:600;font-size:13px">Want it to look pro? Book a shoot →</a></div>`;
    $('#front').onclick = (e) => {
      const b = e.target.closest('[data-lr]'); if (b) { const k = +b.dataset.lr; lk[p.id] = lk[p.id] === k ? -1 : k; renderFront(); }
      if (e.target.id === 'takeSpot') openPost();
    };
    return;
  }
  $('#front').innerHTML = `
    <a href="profile.html?u=${encodeURIComponent(a.handle || '')}" style="display:flex;gap:10px;align-items:center;text-decoration:none;color:var(--text)">
      <img class="avatar" src="${esc(avatarSrc(a))}" alt="" style="width:44px;height:44px;border:2px solid ${t.color}">
      <span><b>${esc(a.display_name || 'Member')}</b><br><span class="small">@${esc(a.handle || '')} · ${esc(fmtDate(p.created_at, { day: 'numeric', month: 'short' }))}</span></span></a>
    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><span class="tag" style="background:${t.color}">${t.name}</span>${p.campus ? `<span class="tag" style="background:transparent;border:1px solid var(--line-2);color:var(--text)">${esc(p.campus)}</span>` : ''}${p.status === 'pending' ? '<span class="tag" style="background:var(--gold)">In review · only you can see this</span>' : ''}</div>
    ${p.caption ? `<div style="font-size:22px;font-weight:800;line-height:1.15">${esc(p.caption)}</div>` : ''}
    <div style="display:flex;flex-wrap:wrap;gap:8px">${REACTIONS.map((r, i) => `<button class="react" data-r="${i}" style="${my === i ? `background:${t.color};color:var(--ink);border-color:${t.color}` : ''}">${r}${counts[i] ? ` · ${counts[i]}` : ''}</button>`).join('')}</div>
    <div class="card" style="padding:12px 14px"><div style="font-size:14px;font-weight:800;margin-bottom:2px">Steal the look</div>${piecesHtml(p.pieces || [])}</div>
    <div style="display:flex;gap:14px;flex-wrap:wrap;font-size:13px">${mine ? '<button class="btn ghost sm" id="delPost">Delete my post</button>' : '<button class="btn ghost sm" id="repPost">Report</button>'}<a href="studio.html" class="c-gold" style="align-self:center;font-weight:600">Want it to look pro? Book a shoot →</a></div>`;
  $('#front').onclick = async (e) => {
    const b = e.target.closest('[data-r]');
    if (b) {
      if (p.status !== 'approved') { toast('You can react once it’s approved.'); return; }
      const k = +b.dataset.r;
      const res = my === k ? await sb.from('reactions').delete().eq('post_id', p.id).eq('user_id', me.id)
        : await sb.from('reactions').upsert({ post_id: p.id, user_id: me.id, kind: k });
      if (res.error) { toast(friendlyError(res.error), true); return; }
      p.reactions = (p.reactions || []).filter((r) => r.user_id !== me.id);
      if (my !== k) p.reactions.push({ kind: k, user_id: me.id });
      renderFront();
    }
    if (e.target.id === 'repPost') report('post', p.id);
    if (e.target.id === 'delPost' && confirm('Delete this post? This can’t be undone.')) {
      const { error } = await sb.from('posts').delete().eq('id', p.id);
      if (error) toast(friendlyError(error), true);
      else { await sb.storage.from('fits').remove([p.image_path]); toast('Deleted.'); idx = 0; turns = 0; loadWall(); }
    }
  };
}

// ---------------- post a fit ----------------
function openPost() {
  const m = $('#postModal');
  m.innerHTML = `<form class="modal-card stack" id="pf" style="gap:14px">
    <button type="button" class="icon-btn modal-close" data-close aria-label="Close"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    <div class="h3">Post your fit</div>
    <label style="cursor:pointer;display:flex;align-items:center;gap:14px;padding:12px;border-radius:18px;border:1.5px dashed var(--lime)">
      <img id="pv" alt="" style="width:80px;height:106px;object-fit:cover;border-radius:12px;background:var(--ink-2)" class="hidden">
      <span><b id="pvLabel">Choose your photo</b><br><span class="small">Only photos of you, or people who said yes. Location data is removed.</span></span>
      <input type="file" accept="image/*" id="pfile" class="sr-only" required></label>
    <label class="field">Tribe<select class="input" name="tribe">${TRIBES.map((t) => `<option value="${t.id}" ${t.id === (me.tribe || 'street') ? 'selected' : ''}>${t.name}</option>`).join('')}</select></label>
    <label class="field">Caption (optional)<input class="input" name="caption" maxlength="200" placeholder="Thrifted the jacket for ₹300 😮"></label>
    <label class="field">Campus (for Campus vs Campus, optional)<input class="input" name="campus" maxlength="60" value="${esc(me.campus || HOME_CAMPUS)}"></label>
    <div class="stack" style="gap:8px"><div style="font-size:14px;font-weight:600">Steal the look (optional)</div><div id="pieces" class="stack" style="gap:10px"></div>
      <button type="button" class="btn ghost sm" id="addPiece" style="align-self:flex-start">+ Add a piece</button></div>
    <div class="error" id="err" hidden></div>
    <button class="btn lg" id="go" type="submit">Post for review</button>
    <p class="small" style="margin:0">Every fit gets a quick check before it goes on the wall. Usually within a day.</p>
  </form>`;
  m.classList.remove('hidden');
  let blob = null;
  const addPiece = () => {
    const box = $('#pieces'); if (box.children.length >= 5) return;
    box.insertAdjacentHTML('beforeend', `<div class="stack" style="gap:6px"><div class="piece-row">
      <input class="input" data-k="piece" maxlength="40" placeholder="Piece, e.g. Leather jacket">
      <input class="input" data-k="source" maxlength="40" placeholder="Where from">
      <select class="input" data-k="kind">${Object.entries(KIND_LABELS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
      <input class="input hidden" data-k="url" maxlength="300" placeholder="Link to the item (https://…)"></div>`);
  };
  addPiece();
  $('#addPiece').onclick = addPiece;
  $('#pieces').onchange = (e) => { if (e.target.dataset.k === 'kind') e.target.closest('.stack').querySelector('[data-k=url]').classList.toggle('hidden', e.target.value !== 'online'); };
  $('#pfile').onchange = async (e) => {
    try { blob = await processImage(e.target.files[0]); const pv = $('#pv'); pv.src = URL.createObjectURL(blob); pv.classList.remove('hidden'); $('#pvLabel').textContent = 'Change photo'; }
    catch (err) { blob = null; toast(friendlyError(err), true); }
  };
  m.onclick = (e) => { if (e.target === m || e.target.closest('[data-close]')) m.classList.add('hidden'); };
  $('#pf').onsubmit = async (e) => {
    e.preventDefault();
    if (!blob) { toast('Choose a photo first.', true); return; }
    const d = new FormData(e.target), btn = $('#go'); btn.disabled = true; btn.textContent = 'Uploading…';
    const pieces = [...$('#pieces').children].map((row) => {
      const g = (k) => (row.querySelector(`[data-k=${k}]`).value || '').trim();
      const kind = g('kind'), url = kind === 'online' && /^https:\/\//.test(g('url')) ? g('url') : '';
      return { piece: g('piece'), source: g('source'), kind, url };
    }).filter((p) => p.piece);
    try {
      const path = await uploadPhoto('fits', me.id, blob);
      const { data: made, error } = await sb.from('posts').insert({ user_id: me.id, image_path: path, tribe: d.get('tribe'), caption: (d.get('caption') || '').trim() || null, campus: (d.get('campus') || '').trim() || null, pieces }).select('status').single();
      if (error) { await sb.storage.from('fits').remove([path]); throw error; }
      m.classList.add('hidden'); toast(made && made.status === 'approved' ? 'Posted! You\u2019re trusted, so it went straight on the wall.' : 'Sent for review. You\u2019ll get a notification when it\u2019s live.');
      filter = 'all'; idx = 0; turns = 0; loadWall();
    } catch (err) { const el = $('#err'); el.textContent = friendlyError(err); el.hidden = false; btn.disabled = false; btn.textContent = 'Post for review'; }
  };
}

// ---------------- compete teaser: three tilted 3D cards ----------------
async function competeTeaser() {
  const [{ data: crown }, { count: teams }] = await Promise.all([
    sb.rpc('fotd_crown'),
    sb.from('twin_entries').select('id', { count: 'exact', head: true }).eq('status', 'approved').eq('week', istWeek())
  ]);
  let crownImg = img(EXAMPLE_FITS[Math.floor(Date.now() / 86400e3) % EXAMPLE_FITS.length].img), crownLine = 'Vote for tomorrow\u2019s crown';
  const cid = crown && crown[0] && crown[0].post_id;
  if (cid) { const { data: p } = await sb.from('posts').select('image_path, author:profiles!posts_user_id_fkey(display_name)').eq('id', cid).maybeSingle(); if (p) { crownImg = publicUrl('fits', p.image_path); crownLine = `${esc(p.author?.display_name || 'A member')} wears today\u2019s crown`; } }
  const cards = [
    ['compete.html#fotd', 'Fit of the Day', crownLine, crownImg, 'var(--gold)', -10],
    ['compete.html#twins', 'Twin Fits Challenge', teams ? `${teams} team${teams === 1 ? '' : 's'} battling this week` : 'Enter with your twin. Win a free shoot', img('pair-3'), 'var(--pink)', 0],
    ['compete.html#campus', 'Campus vs Campus', `Rep ${esc(me.campus || HOME_CAMPUS)}`, img('street-5'), 'var(--teal)', 10]
  ];
  $('#compete').innerHTML = cards.map(([h, t, line, src, c, r]) => `<a class="tease" href="${h}" style="--r:${r}deg;--c:${c}">
    <img src="${esc(src)}" alt="" loading="lazy"><span class="tease-txt"><span class="eyebrow" style="color:${c}">${t}</span><b>${line}</b></span></a>`).join('');
}

// ---------------- next Circle ----------------
async function nextCircle() {
  const box = $('#nextCircle');
  const { data } = await sb.from('events').select('*').gte('starts_at', new Date().toISOString()).order('starts_at').limit(1);
  const e = data && data[0];
  if (!e) { box.innerHTML = `<div class="h3">Next Style Circle</div><p style="margin:0;color:var(--muted)">The launch Circle is being planned. You'll see it here first.</p>`; return; }
  const { data: mine } = await sb.from('rsvps').select('event_id').eq('event_id', e.id).eq('user_id', me.id);
  box.innerHTML = `<div class="eyebrow c-gold">Next Style Circle</div><div class="h3">${esc(e.title)}</div>
    <div style="color:var(--muted)">${esc(fmtDate(e.starts_at))} · ${esc(e.venue)}${e.city ? ', ' + esc(e.city) : ''}</div>
    ${e.dress_code ? `<div><span class="tag" style="background:var(--gold)">Dress code: ${esc(e.dress_code)}</span></div>` : ''}
    <a class="btn ${mine && mine.length ? 'ghost' : 'gold'}" style="align-self:flex-start" href="circles.html#e-${e.id}">${mine && mine.length ? 'You’re going ✓' : 'RSVP'}</a>`;
}

// autoplay the wall only while it's on screen
let wallVisible = false;
new IntersectionObserver((es) => { wallVisible = es[0].isIntersecting; }, { rootMargin: '100px' }).observe($('#wall'));
setInterval(() => { if (wallVisible && !wallHold && !document.hidden && posts.length >= 4) { turns++; idx = ((turns % posts.length) + posts.length) % posts.length; spinTo(); } }, 3600);
window.addEventListener('resize', () => { if (posts.length >= 4) spinTo(); });

// ---------------- boot ----------------
me = await requireMember();
if (me) start();
