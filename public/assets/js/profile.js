import { istWeek, sb, TRIBES, tribe, $, esc, renderNav, requireMember, toast, friendlyError, publicUrl, avatarSrc, similarity, processImage, uploadPhoto, piecesHtml, report, logout, fmtDate } from './core.js';

let me;

async function start() {
  renderNav('app', 'Profile');
  const handle = (new URLSearchParams(location.search).get('u') || '').toLowerCase();
  let p = me;
  if (handle && handle !== me.handle) {
    const { data } = await sb.from('profiles').select('*').eq('handle', handle).maybeSingle();
    if (!data || data.banned) { $('#page').innerHTML = '<div class="section"><h1 class="h2">Profile not found.</h1><p class="lead">They may have changed their username.</p><a class="btn" href="app.html">Back home</a></div>'; return; }
    p = data;
  }
  const own = p.id === me.id;
  let q = sb.from('posts').select('id, image_path, tribe, caption, pieces, is_studio, status, created_at').eq('user_id', p.id).neq('status', 'rejected').order('created_at', { ascending: false }).limit(40);
  if (!own) q = q.eq('status', 'approved');
  const { data: posts } = await q;
  // game badges: Fit of the Day crowns, Twin Fits, Campus MVP, and your connection with them
  const [wins, mvp, twinsIn, champ, conn] = await Promise.all([
    sb.rpc('fotd_wins', { uid: p.id }).then((r) => r.data || 0),
    sb.rpc('campus_mvp', { uid: p.id }).then((r) => !!r.data),
    sb.from('twin_entries').select('id', { count: 'exact', head: true }).eq('user_id', p.id).eq('status', 'approved').then((r) => r.count || 0),
    lastWeekChamp(p.id),
    own ? null : sb.from('connections').select('id, status, requester').or(`and(requester.eq.${me.id},addressee.eq.${p.id}),and(requester.eq.${p.id},addressee.eq.${me.id})`).maybeSingle().then((r) => r.data)
  ]);
  render(p, own, posts || [], { wins, mvp, twinsIn, champ, conn });
}

async function lastWeekChamp(uid) {
  const d = new Date(istWeek() + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 7);
  const { data } = await sb.rpc('twin_leaderboard', { wk: d.toISOString().slice(0, 10) });
  const top = (data || []).sort((a, b) => b.wins - a.wins)[0];
  if (!top || !+top.wins) return false;
  const { data: e } = await sb.from('twin_entries').select('user_id').eq('id', top.entry_id).maybeSingle();
  return !!e && e.user_id === uid;
}
// how many weeks in a row (up to this one or last) they've had a fit approved
function weekStreak(posts) {
  const wk = (d) => { const x = new Date(new Date(d).getTime() + 5.5 * 3600e3); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); };
  const weeks = new Set(posts.map((x) => wk(x.created_at)));
  let cur = new Date(istWeek() + 'T00:00:00Z'), n = 0;
  if (!weeks.has(cur.toISOString().slice(0, 10))) cur.setUTCDate(cur.getUTCDate() - 7);
  while (weeks.has(cur.toISOString().slice(0, 10))) { n++; cur.setUTCDate(cur.getUTCDate() - 7); }
  return n;
}

const ICONS = {
  crown: 'M3 18L4 7l5 5 3-7 3 7 5-5 1 11z',
  twins: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-3 3-5 6-5s6 2 6 5M10 20c0-3 3-5 6-5s6 2 6 5',
  campus: 'M3 10l9-6 9 6M5 10v9h14v-9M9 19v-5h6v5',
  streak: 'M13 2L4 14h7l-1 8 9-12h-7z',
  founding: 'M3 8l4 4 5-7 5 7 4-4-2 11H5z',
  fit: 'M4 8h16l-2 12H6zM9 8V6a3 3 0 0 1 6 0v2',
  regular: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-9z',
  studio: 'M4 8h4l2-3h4l2 3h4v11H4zM12 11a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  dna: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12l3 3 5-6'
};

function render(p, own, posts, g = {}) {
  const t = tribe(p.tribe);
  const dna = p.dna || {};
  const hasDna = Object.keys(dna).length > 0;
  const total = TRIBES.reduce((s, x) => s + (+dna[x.id] || 0), 0) || 1;
  const bars = TRIBES.map((x) => ({ ...x, pct: Math.round(((+dna[x.id] || 0) / total) * 100) })).filter((x) => x.pct > 0).sort((a, b) => b.pct - a.pct);
  const approved = posts.filter((x) => x.status === 'approved');
  const badges = [];
  if (p.founding_number) badges.push(['Founding #' + p.founding_number, '#FFB23F', ICONS.founding]);
  if (hasDna) badges.push(['Style DNA', '#3FE0C0', ICONS.dna]);
  if (approved.length >= 1) badges.push(['First fit', '#FF4F8B', ICONS.fit]);
  if (approved.length >= 5) badges.push(['Fit regular', '#C8F53A', ICONS.regular]);
  if (approved.some((x) => x.is_studio)) badges.push(['Shot by Studio', '#B8A1FF', ICONS.studio]);
  if (g.wins) badges.push([g.wins > 1 ? `Fit of the Day ×${g.wins}` : 'Fit of the Day', '#FFB23F', ICONS.crown]);
  if (g.champ) badges.push(['Twin Fits champ', '#FF4F8B', ICONS.twins]);
  else if (g.twinsIn) badges.push(['Twin Fits finalist', '#FF4F8B', ICONS.twins]);
  if (g.mvp) badges.push(['Campus MVP', '#3FE0C0', ICONS.campus]);
  const streak = weekStreak(approved);
  if (streak >= 2) badges.push([`${streak}-week streak`, '#C8F53A', ICONS.streak]);
  const pct = !own && hasDna && me.dna && Object.keys(me.dna).length ? similarity(me.dna, dna) : null;

  $('#page').innerHTML = `
  <section class="stack" style="gap:22px;padding-top:16px">
    <div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap">
      <img class="avatar" src="${esc(avatarSrc(p))}" alt="${esc(p.display_name)}" style="width:108px;height:108px;border:3px solid ${t.color};box-shadow:0 0 30px ${t.color}66">
      <div class="stack" style="gap:6px;flex:1;min-width:200px">
        <h1 class="h2" style="font-size:40px">${esc(p.display_name)}</h1>
        <div style="color:var(--muted)">@${esc(p.handle)}${p.city ? ' · ' + esc(p.city) : ''} · joined ${esc(fmtDate(p.created_at, { month: 'short', year: 'numeric' }))}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">${p.tribe ? `<span class="tag" style="background:${t.color}">${t.name}</span>` : ''}${p.campus ? `<span class="tag" style="background:transparent;border:1px solid var(--teal);color:var(--teal)">Reps ${esc(p.campus)}</span>` : ''}${pct !== null ? `<span class="tag" style="background:transparent;border:1px solid var(--lime);color:var(--lime)">${pct}% same Style DNA as you</span>` : ''}</div>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        ${own ? '<button class="btn" id="editBtn">Edit profile</button><a class="btn ghost" href="quiz.html">Retake quiz</a><button class="btn ghost" id="logoutBtn">Log out</button>'
              : `${connBtn(p, g.conn, t)}<a class="btn ghost" href="rooms.html?room=${p.tribe || 'street'}">${esc(t.name)} room</a><button class="btn ghost" id="repBtn">Report</button>`}
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;text-align:center;max-width:480px">
      <div class="card" style="padding:12px 6px"><div style="font-size:24px;font-weight:800">${approved.length}</div><div class="small">Fits posted</div></div>
      <div class="card" style="padding:12px 6px"><div style="font-size:24px;font-weight:800">${badges.length}</div><div class="small">Badges</div></div>
      <div class="card" style="padding:12px 6px"><div style="font-size:24px;font-weight:800;color:var(--gold)">${p.founding_number ? '#' + p.founding_number : '—'}</div><div class="small">Founding</div></div>
    </div>

    <div class="stack" style="gap:10px">
      <div class="between" style="align-items:baseline"><div class="h3" style="font-size:22px">The closet</div>${own ? '<a href="app.html#fitwall" class="small" style="color:var(--lime)">Post a new fit →</a>' : ''}</div>
      ${posts.length ? `<div class="closet" id="closet">${posts.map((x, i) => `<button data-i="${i}" aria-label="Show fit ${i + 1}"><img src="${esc(publicUrl('fits', x.image_path))}" alt="" loading="lazy"></button>`).join('')}</div>
      <div class="card pad stack" id="look" style="gap:8px"></div>` : `<div class="card pad small">${own ? 'Your closet is empty. Post your first fit on the Fit Wall.' : 'No fits posted yet.'}</div>`}
    </div>

    <div class="row" style="gap:20px;align-items:flex-start">
      <div class="card pad stack grow" style="gap:10px">
        <div class="h3" style="font-size:22px">Style DNA</div>
        ${hasDna ? bars.map((x, i) => `<div class="stack" style="gap:4px"><div style="display:flex;justify-content:space-between;font-size:13px;font-weight:600"><span>${x.name}</span><span>${x.pct}%</span></div><div class="bar"><div style="width:${x.pct}%;background:${x.color};box-shadow:0 0 12px ${x.color};animation-delay:${i * .1}s"></div></div></div>`).join('')
                 : `<p class="small" style="margin:0">${own ? 'You haven’t taken the quiz yet.' : 'They haven’t taken the quiz yet.'}</p>${own ? '<a class="btn pink sm" style="align-self:flex-start" href="quiz.html">Take the quiz</a>' : ''}`}
      </div>
      <div class="card pad stack grow" style="gap:12px">
        <div class="h3" style="font-size:22px">Badges</div>
        ${badges.length ? `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(90px,1fr));gap:12px;perspective:600px">${badges.map(([n, c, ic], i) => `<div class="stack" style="align-items:center;gap:6px;text-align:center"><div class="coin" style="background:${c};box-shadow:0 0 22px ${c}88,inset 0 -5px 0 rgba(0,0,0,.2);animation-delay:${i * .9}s"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#120A1C" stroke-width="2.2" aria-hidden="true"><path d="${ic}"/></svg></div><div style="font-size:12px;font-weight:600">${esc(n)}</div></div>`).join('')}</div>`
                        : '<p class="small" style="margin:0">Badges unlock as you post fits, win Fit of the Day, battle in Twin Fits and rep your campus.</p>'}
      </div>
    </div>
  </section>`;

  if (posts.length) {
    const show = (i) => {
      const x = posts[i], c = tribe(x.tribe).color;
      [...$('#closet').children].forEach((b, k) => { const on = k === i; b.style.borderColor = on ? c : 'var(--line)'; b.style.boxShadow = on ? `0 0 24px ${c}88` : 'none'; b.style.transform = on ? 'translateY(-4px)' : 'none'; });
      $('#look').innerHTML = `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><span class="tag" style="background:${c}">${tribe(x.tribe).name}</span>${x.status === 'pending' ? '<span class="tag" style="background:var(--gold)">In review</span>' : ''}${x.is_studio ? '<span class="tag" style="background:var(--gold)">Shot by Fashmeet Studio</span>' : ''}</div>
        ${x.caption ? `<div style="font-size:18px;font-weight:800">${esc(x.caption)}</div>` : ''}
        <div style="font-size:14px;font-weight:800">Steal the look</div>${piecesHtml(x.pieces || [])}
        ${own ? `<button class="btn ghost sm" data-del="${i}" style="align-self:flex-start;margin-top:6px">Delete this fit</button>` : ''}`;
    };
    $('#closet').onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) show(+b.dataset.i); };
    $('#look').onclick = async (e) => {
      const d = e.target.closest('[data-del]'); if (!d || !confirm('Delete this fit? This can’t be undone.')) return;
      const x = posts[+d.dataset.del];
      const { error } = await sb.from('posts').delete().eq('id', x.id);
      if (error) { toast(friendlyError(error), true); return; }
      await sb.storage.from('fits').remove([x.image_path]);
      posts.splice(+d.dataset.del, 1); toast("Deleted."); render(p, own, posts, g);
    };
    show(0);
  }
  if (own) { $('#editBtn').onclick = () => openEdit(p); $('#logoutBtn').onclick = logout; }
  else $('#repBtn').onclick = () => report('profile', p.id);
}

function connBtn(p, c, t) {
  const href = `connect.html?with=${encodeURIComponent(p.handle)}`;
  if (c && c.status === 'accepted') return `<a class="btn" style="background:${t.color}" href="${href}">Message</a>`;
  if (c && c.requester === me.id) return `<a class="btn ghost" href="${href}">Request sent</a>`;
  if (c && c.status === 'pending') return `<a class="btn pink" href="${href}">Accept request</a>`;
  return `<a class="btn" style="background:${t.color}" href="${href}">Connect</a>`;
}

function openEdit(p) {
  const m = $('#editModal');
  m.innerHTML = `<form class="modal-card stack" id="ef" style="gap:14px">
    <button type="button" class="icon-btn modal-close" data-close aria-label="Close"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    <div class="h3">Edit profile</div>
    <label class="check" style="align-items:center;font-weight:600"><img id="av" class="avatar" src="${esc(avatarSrc(p))}" alt="" style="width:72px;height:72px;border:3px solid var(--pink)"><span>Change photo</span><input type="file" accept="image/*" id="photo" class="sr-only"></label>
    <label class="field">Display name<input class="input" name="name" required maxlength="30" value="${esc(p.display_name)}"></label>
    <label class="field">Username<input class="input" name="handle" required minlength="3" maxlength="24" value="${esc(p.handle)}"></label>
    <label class="field">City<input class="input" name="city" maxlength="60" value="${esc(p.city || '')}"></label>
    <label class="field">Campus you rep (Campus vs Campus)<input class="input" name="campus" maxlength="60" value="${esc(p.campus || '')}"></label>
    <label class="field">Main tribe<select class="input" name="tribe">${TRIBES.map((t) => `<option value="${t.id}" ${t.id === p.tribe ? 'selected' : ''}>${t.name}</option>`).join('')}</select></label>
    <div class="error" id="err" hidden></div>
    <button class="btn lg" id="go" type="submit">Save</button>
    <p class="small" style="margin:0">Want your account deleted? Message the Fashmeet team and we'll remove everything.</p>
  </form>`;
  m.classList.remove('hidden');
  let avatar = null;
  $('#photo').onchange = async (e) => {
    try { const blob = await processImage(e.target.files[0], 800); const path = await uploadPhoto('avatars', p.id, blob); avatar = publicUrl('avatars', path); $('#av').src = URL.createObjectURL(blob); }
    catch (err) { toast(friendlyError(err), true); }
  };
  m.onclick = (e) => { if (e.target === m || e.target.closest('[data-close]')) m.classList.add('hidden'); };
  $('#ef').onsubmit = async (e) => {
    e.preventDefault(); const d = new FormData(e.target), btn = $('#go'); btn.disabled = true;
    const patch = { display_name: d.get('name').trim(), handle: d.get('handle').toLowerCase().replace(/[^a-z0-9._]/g, ''), city: d.get('city').trim() || null, campus: d.get('campus').trim() || null, tribe: d.get('tribe') };
    if (avatar) patch.avatar_url = avatar;
    const { error } = await sb.from('profiles').update(patch).eq('id', p.id);
    btn.disabled = false;
    if (error) { const el = $('#err'); el.textContent = /duplicate|unique/i.test(error.message) ? 'That username is taken.' : friendlyError(error); el.hidden = false; return; }
    toast('Saved.'); location.href = 'profile.html';
  };
}

// ---------------- boot ----------------
me = await requireMember();
if (me) start();
