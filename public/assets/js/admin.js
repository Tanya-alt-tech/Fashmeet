import { sb, tribe, $, esc, renderNav, requireMember, toast, friendlyError, publicUrl, fmtDate, piecesHtml, markRead } from './core.js';

let me;

const TABS = [['fits', 'Fits to review'], ['twins', 'Twin Fits'], ['reports', 'Reports'], ['bookings', 'Studio bookings'], ['circles', 'Circles'], ['members', 'Members']];
let tab = 'fits';

function start() {
  renderNav('app', 'Admin');
  $('#tabs').innerHTML = TABS.map(([id, n]) => `<button class="chip" data-t="${id}" style="color:var(--lime)">${n}<span class="tab-count" data-count="${id}" hidden></span></button>`).join('');
  $('#tabs').onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) show(b.dataset.t); };
  const want = new URLSearchParams(location.search).get('tab');
  stats(); show(TABS.some(([id]) => id === want) ? want : 'fits');
}
async function stats() {
  const [{ count: members }, { count: pending }, { count: reports }, left, { count: tw }] = await Promise.all([
    sb.from('profiles').select('id', { count: 'exact', head: true }),
    sb.from('posts').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    sb.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'open'),
    sb.rpc('founding_spots_left'),
    sb.from('twin_entries').select('id', { count: 'exact', head: true }).eq('status', 'pending')
  ]);
  const { count: bk } = await sb.from('bookings').select('id', { count: 'exact', head: true }).eq('status', 'requested');
  const counts = { fits: pending, twins: tw, reports, bookings: bk };
  document.querySelectorAll('[data-count]').forEach((el) => { const n = counts[el.dataset.count] || 0; el.textContent = n; el.hidden = !n; });
  $('#stats').innerHTML = `<b>${members ?? 0}</b> members · <b>${left.data ?? '?'}</b> founding spots left · <b>${pending ?? 0}</b> fits waiting · <b>${tw ?? 0}</b> Twin Fits waiting · <b>${reports ?? 0}</b> open reports`;
}
function show(id) {
  tab = id;
  if (['fits', 'twins', 'reports', 'bookings'].includes(id)) markRead('admin_' + id);
  history.replaceState(null, '', 'admin.html?tab=' + id);
  [...$('#tabs').children].forEach((b) => { const on = b.dataset.t === id; b.classList.toggle('on', on); b.style.background = on ? 'var(--lime)' : 'transparent'; });
  $('#panel').innerHTML = '<div class="small">Loading…</div>';
  ({ fits, twins, reports, bookings, circles, members })[id]();
}
const err = (e) => { $('#panel').innerHTML = `<div class="card pad">${esc(friendlyError(e))}</div>`; };

// ---------- fits to review ----------
async function fits() {
  const { data, error } = await sb.from('posts').select('*, author:profiles!posts_user_id_fkey(handle, display_name)').eq('status', 'pending').order('created_at').limit(50);
  if (error) return err(error);
  if (!data.length) { $('#panel').innerHTML = '<div class="card pad">All caught up. No fits waiting.</div>'; return; }
  $('#panel').innerHTML = `<div class="q">${data.map((p) => `<div class="card stack" style="padding:12px;gap:10px" data-id="${p.id}">
    <img src="${esc(publicUrl('fits', p.image_path))}" alt="">
    <div><b>${esc(p.author?.display_name || '')}</b> <span class="small">@${esc(p.author?.handle || '')} · ${esc(fmtDate(p.created_at))}</span></div>
    <div><span class="tag" style="background:${tribe(p.tribe).color}">${tribe(p.tribe).name}</span> ${p.campus ? `<span class="small">${esc(p.campus)}</span>` : ''}</div>
    ${p.caption ? `<div>${esc(p.caption)}</div>` : ''}
    <div>${piecesHtml(p.pieces || [])}</div>
    <label class="check"><input type="checkbox" data-studio>Shot by Fashmeet Studio</label>
    <div style="display:flex;gap:8px"><button class="btn sm" data-ok>Approve</button><button class="btn ghost sm" data-no>Reject</button></div>
  </div>`).join('')}</div>`;
  $('#panel').onclick = async (e) => {
    const card = e.target.closest('[data-id]'); if (!card) return;
    let status = null;
    if (e.target.closest('[data-ok]')) status = 'approved'; else if (e.target.closest('[data-no]')) status = 'rejected'; else return;
    const { error: er } = await sb.from('posts').update({ status, is_studio: card.querySelector('[data-studio]').checked }).eq('id', card.dataset.id);
    if (er) { toast(friendlyError(er), true); return; }
    card.remove(); toast(status === 'approved' ? 'Approved. It’s on the wall.' : 'Rejected.'); stats();
  };
}

// ---------- Twin Fits entries ----------
async function twins() {
  const { data, error } = await sb.from('twin_entries').select('*, owner:profiles!twin_entries_user_id_fkey(handle, display_name)').order('created_at', { ascending: false }).limit(60);
  if (error) return err(error);
  const pend = data.filter((e) => e.status === 'pending'), live = data.filter((e) => e.status === 'approved');
  const { data: lb } = await sb.rpc('twin_leaderboard');
  const score = Object.fromEntries((lb || []).map((r) => [r.entry_id, r]));
  const card = (e, actions) => `<div class="card stack" style="padding:12px;gap:8px" data-id="${e.id}">
    <img src="${esc(publicUrl('fits', e.image_path))}" alt="">
    <div><b>${esc(e.team_name)}</b> <span class="small">week of ${esc(e.week)}</span></div>
    <div class="small">@${esc(e.owner?.handle || '')}${e.partner_handle ? ' + @' + esc(e.partner_handle) : ' (no partner username)'}</div>
    ${score[e.id] ? `<div class="small">${score[e.id].wins} wins of ${score[e.id].battles}</div>` : ''}
    <div style="display:flex;gap:8px">${actions}</div></div>`;
  $('#panel').innerHTML = `<div class="stack" style="gap:18px">
    <div class="h3" style="font-size:22px">Waiting for review</div>
    ${pend.length ? `<div class="q">${pend.map((e) => card(e, '<button class="btn sm" data-ok>Approve</button><button class="btn ghost sm" data-no>Reject</button>')).join('')}</div>` : '<div class="card pad">No teams waiting.</div>'}
    <div class="h3" style="font-size:22px">Live teams</div>
    ${live.length ? `<div class="q">${live.map((e) => card(e, '<button class="btn ghost sm" data-no>Take down</button>')).join('')}</div>` : '<div class="card pad small">None yet.</div>'}
    <p class="small">The week ends Sunday midnight India time. The top team on the Compete page wins the free Twin shoot: message them and book it in Studio bookings.</p></div>`;
  $('#panel').onclick = async (e) => {
    const c = e.target.closest('[data-id]'); if (!c) return;
    const status = e.target.closest('[data-ok]') ? 'approved' : e.target.closest('[data-no]') ? 'rejected' : null; if (!status) return;
    const { error: er } = await sb.from('twin_entries').update({ status }).eq('id', c.dataset.id);
    if (er) return toast(friendlyError(er), true);
    toast(status === 'approved' ? 'Approved. They\u2019re in the matchups.' : 'Done.'); stats(); twins();
  };
}

// ---------- reports ----------
async function reports() {
  const { data, error } = await sb.from('reports').select('*, reporter_p:profiles!reports_reporter_fkey(handle)').eq('status', 'open').order('created_at').limit(50);
  if (error) return err(error);
  if (!data.length) { $('#panel').innerHTML = '<div class="card pad">No open reports.</div>'; return; }
  const rows = await Promise.all(data.map(async (r) => {
    let what = '', owner = null;
    if (r.target_type === 'post') { const { data: p } = await sb.from('posts').select('id, image_path, user_id, caption').eq('id', r.target_id).maybeSingle(); if (p) { owner = p.user_id; what = `<img src="${esc(publicUrl('fits', p.image_path))}" alt="" style="width:90px;height:120px;object-fit:cover;border-radius:10px">${p.caption ? `<div>${esc(p.caption)}</div>` : ''}`; } }
    if (r.target_type === 'message') { const { data: m } = await sb.from('messages').select('id, body, user_id, room').eq('id', r.target_id).maybeSingle(); if (m) { owner = m.user_id; what = `<div class="card" style="padding:8px 12px">“${esc(m.body)}”</div><span class="small">in ${esc(tribe(m.room).name)} room</span>`; } }
    if (r.target_type === 'dm') { const { data: m } = await sb.from('dms').select('id, body, sender').eq('id', r.target_id).maybeSingle(); if (m) { owner = m.sender; what = `<div class="card" style="padding:8px 12px">“${esc(m.body)}”</div><span class="small">private message (only the reported message is visible to admins)</span>`; } }
    if (r.target_type === 'twin') { const { data: t } = await sb.from('twin_entries').select('id, image_path, user_id, team_name').eq('id', r.target_id).maybeSingle(); if (t) { owner = t.user_id; what = `<img src="${esc(publicUrl('fits', t.image_path))}" alt="" style="width:90px;height:120px;object-fit:cover;border-radius:10px"><div>Team ${esc(t.team_name)}</div>`; } }
    if (r.target_type === 'profile') owner = r.target_id;
    let who = '';
    if (owner) { const { data: o } = await sb.from('profiles').select('handle, banned').eq('id', owner).maybeSingle(); if (o) who = `<a href="profile.html?u=${encodeURIComponent(o.handle)}">@${esc(o.handle)}</a>${o.banned ? ' <span class="tag" style="background:var(--pink)">banned</span>' : ''}`; }
    return `<div class="card stack" style="padding:16px;gap:10px" data-r="${r.id}" data-type="${r.target_type}" data-target="${esc(r.target_id)}" data-owner="${owner || ''}">
      <div><span class="tag" style="background:var(--pink)">${esc(r.target_type)}</span> <span class="small">reported by @${esc(r.reporter_p?.handle || '?')} · ${esc(fmtDate(r.created_at))}</span></div>
      <div><b>Reason:</b> ${esc(r.reason)}</div>
      ${what || (r.target_type !== 'profile' ? '<div class="small">Already removed.</div>' : '')}
      ${who ? `<div>Posted by ${who}</div>` : ''}
      <div style="display:flex;gap:8px;flex-wrap:wrap">${r.target_type !== 'profile' && what ? '<button class="btn pink sm" data-remove>Remove it</button>' : ''}${owner ? '<button class="btn ghost sm" data-ban>Ban this member</button>' : ''}<button class="btn ghost sm" data-close>Close report</button></div>
    </div>`;
  }));
  $('#panel').innerHTML = `<div class="stack" style="gap:14px">${rows.join('')}</div>`;
  $('#panel').onclick = async (e) => {
    const c = e.target.closest('[data-r]'); if (!c) return;
    if (e.target.closest('[data-remove]')) {
      const table = { post: 'posts', message: 'messages', dm: 'dms', twin: 'twin_entries' }[c.dataset.type];
      if (!confirm('Remove this for everyone?')) return;
      const { error: er } = await sb.from(table).delete().eq('id', c.dataset.target);
      if (er) return toast(friendlyError(er), true);
      toast('Removed.');
    }
    if (e.target.closest('[data-ban]')) {
      if (!confirm('Ban this member? They won’t be able to post, chat or RSVP.')) return;
      const { error: er } = await sb.from('profiles').update({ banned: true }).eq('id', c.dataset.owner);
      if (er) return toast(friendlyError(er), true);
      toast('Banned.');
    }
    if (e.target.closest('[data-remove], [data-ban], [data-close]')) {
      await sb.from('reports').update({ status: 'closed' }).eq('id', c.dataset.r);
      c.remove(); stats();
    }
  };
}

// ---------- bookings ----------
const PK = { solo: 'Solo ₹249', twin: 'Twin ₹399', circle: 'Circle Snaps ₹499' };
async function bookings() {
  const { data, error } = await sb.from('bookings').select('*, who:profiles!bookings_user_id_fkey(handle)').order('created_at', { ascending: false }).limit(100);
  if (error) return err(error);
  if (!data.length) { $('#panel').innerHTML = '<div class="card pad">No bookings yet.</div>'; return; }
  $('#panel').innerHTML = `<div class="card scroll"><table><thead><tr><th>When</th><th>Package</th><th>Name</th><th>Contact</th><th>Date / where</th><th>Notes</th><th>Status</th></tr></thead><tbody>
    ${data.map((b) => { const digits = b.contact.replace(/\D/g, ''); return `<tr data-b="${b.id}">
      <td>${esc(fmtDate(b.created_at, { day: 'numeric', month: 'short' }))}</td><td>${PK[b.package] || esc(b.package)}</td>
      <td>${esc(b.name)}<br><span class="small">@${esc(b.who?.handle || '')}</span></td>
      <td>${esc(b.contact)}${digits.length >= 10 ? `<br><a href="https://wa.me/${digits.length === 10 ? '91' + digits : digits}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</td>
      <td>${esc(b.preferred_date || '—')}<br><span class="small">${esc(b.location || '')}</span></td><td>${esc(b.notes || '')}</td>
      <td><select class="input" style="min-height:38px">${['requested', 'confirmed', 'done', 'cancelled'].map((s) => `<option ${s === b.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td></tr>`; }).join('')}
  </tbody></table></div>`;
  $('#panel').onchange = async (e) => {
    const row = e.target.closest('[data-b]'); if (!row) return;
    const { error: er } = await sb.from('bookings').update({ status: e.target.value }).eq('id', row.dataset.b);
    toast(er ? friendlyError(er) : 'Updated.', !!er);
  };
}

// ---------- circles ----------
async function circles() {
  const { data, error } = await sb.from('events').select('*').order('starts_at', { ascending: false }).limit(30);
  if (error) return err(error);
  const ids = data.map((e) => e.id);
  const { data: g } = ids.length ? await sb.rpc('event_going', { ids }) : { data: [] };
  const going = Object.fromEntries((g || []).map((r) => [r.event_id, +r.going]));
  $('#panel').innerHTML = `<div class="row" style="align-items:flex-start;gap:24px">
    <form class="card pad stack grow" id="cf" style="gap:12px">
      <div class="h3" style="font-size:22px">New Style Circle</div>
      <label class="field">Title<input class="input" name="title" required maxlength="80" placeholder="Fashmeet Launch Circle"></label>
      <label class="field">Dress code<input class="input" name="dress_code" maxlength="60" placeholder="Your best fit"></label>
      <label class="field">Description<textarea class="input" name="description" maxlength="400"></textarea></label>
      <label class="field">Date and time<input class="input" type="datetime-local" name="starts_at" required></label>
      <label class="field">Venue (a public place)<input class="input" name="venue" required maxlength="100"></label>
      <label class="field">City<input class="input" name="city" maxlength="60"></label>
      <label class="field">Capacity<input class="input" type="number" name="capacity" min="1" max="2000" value="40"></label>
      <label class="field">Image link (optional, https://…)<input class="input" name="image_url" maxlength="300"></label>
      <button class="btn" type="submit">Publish Circle</button>
    </form>
    <div class="stack grow" style="gap:12px">${data.length ? data.map((e) => `<div class="card" style="padding:14px 16px" data-e="${e.id}">
      <div class="between" style="align-items:center"><b>${esc(e.title)}</b><span class="small">${going[e.id] || 0}${e.capacity ? ' / ' + e.capacity : ''} going</span></div>
      <div class="small">${esc(fmtDate(e.starts_at))} · ${esc(e.venue)}</div>
      <div style="display:flex;gap:8px;margin-top:8px"><button class="btn ghost sm" data-guests>Guest list</button><button class="btn ghost sm" data-del>Delete</button></div>
      <div data-list></div></div>`).join('') : '<div class="card pad small">No Circles yet. Publish the launch Circle first.</div>'}</div></div>`;
  $('#cf').onsubmit = async (e) => {
    e.preventDefault(); const d = new FormData(e.target);
    const img = (d.get('image_url') || '').trim();
    const row = { title: d.get('title').trim(), dress_code: d.get('dress_code').trim() || null, description: d.get('description').trim() || null, starts_at: new Date(d.get('starts_at')).toISOString(), venue: d.get('venue').trim(), city: d.get('city').trim() || null, capacity: +d.get('capacity') || null, image_url: /^https:\/\//.test(img) ? img : null };
    const { error: er } = await sb.from('events').insert(row);
    if (er) return toast(friendlyError(er), true);
    toast('Published. It’s live on the site.'); circles();
  };
  $('#panel').onclick = async (e) => {
    const c = e.target.closest('[data-e]'); if (!c) return;
    if (e.target.closest('[data-del]')) {
      if (!confirm('Delete this Circle and its RSVPs?')) return;
      const { error: er } = await sb.from('events').delete().eq('id', c.dataset.e);
      if (er) return toast(friendlyError(er), true);
      c.remove(); toast('Deleted.');
    }
    if (e.target.closest('[data-guests]')) {
      const { data: r } = await sb.from('rsvps').select('created_at, who:profiles!rsvps_user_id_fkey(handle, display_name)').eq('event_id', c.dataset.e).order('created_at');
      c.querySelector('[data-list]').innerHTML = r && r.length ? `<ol style="margin:10px 0 0;padding-left:20px;font-size:14px">${r.map((x) => `<li>${esc(x.who?.display_name || '')} <span class="small">@${esc(x.who?.handle || '')}</span></li>`).join('')}</ol>` : '<div class="small" style="margin-top:8px">Nobody yet.</div>';
    }
  };
}

// ---------- members ----------
async function members() {
  const { data, error } = await sb.from('profiles').select('handle, display_name, city, tribe, founding_number, banned, onboarded, created_at').order('created_at', { ascending: false }).limit(100);
  if (error) return err(error);
  $('#panel').innerHTML = `<div class="card scroll"><table><thead><tr><th>Joined</th><th>Name</th><th>City / campus</th><th>Tribe</th><th>Founding</th><th>Status</th></tr></thead><tbody>
    ${data.map((p) => `<tr><td>${esc(fmtDate(p.created_at, { day: 'numeric', month: 'short' }))}</td><td><a href="profile.html?u=${encodeURIComponent(p.handle)}">${esc(p.display_name)}</a><br><span class="small">@${esc(p.handle)}</span></td><td>${esc(p.city || '')}</td><td>${p.tribe ? tribe(p.tribe).name : '—'}</td><td>${p.founding_number ? '#' + p.founding_number : ''}</td><td>${p.banned ? '<span class="tag" style="background:var(--pink)">banned</span>' : p.onboarded ? 'active' : 'unfinished'}</td></tr>`).join('')}
  </tbody></table></div>`;
}

// ---------------- boot ----------------
me = await requireMember();
if (me && !me.is_admin) { document.querySelector('main').innerHTML = '<div class="section"><h1 class="h2">Admins only.</h1><a class="btn" href="app.html">Back home</a></div>'; }
else if (me) start();
