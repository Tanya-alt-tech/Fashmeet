import { sb, tribe, $, esc, renderNav, requireMember, toast, friendlyError, avatarSrc, similarity, fmtDate, report, img, isMobile, markRead } from './core.js';

let me, conns = [], current = null, channel = null;
const PCOLS = 'id, handle, display_name, avatar_url, tribe, dna, city';
const other = (c) => (c.requester.id === me.id ? c.addressee : c.requester);

async function start() {
  renderNav('app', 'Connect');
  await load();
  const want = (new URLSearchParams(location.search).get('with') || '').toLowerCase().replace(/^@/, '');
  if (want && want !== me.handle) {
    const c = conns.find((x) => other(x).handle === want);
    if (c && c.status === 'accepted') openChat(c.id);
    else if (c) showPending(c);
    else invite(want);
  } else {
    const first = conns.find((c) => c.status === 'accepted');
    if (first && !isMobile()) openChat(first.id); else emptyRoom();
  }
  // live updates when someone accepts or sends you a request
  sb.channel('conn-' + me.id)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'connections' }, async () => { await load(); if (current) markOn(); })
    .subscribe();
}

async function load() {
  const { data, error } = await sb.from('connections')
    .select(`id, status, created_at, requester:profiles!connections_requester_fkey(${PCOLS}), addressee:profiles!connections_addressee_fkey(${PCOLS})`)
    .order('created_at', { ascending: false });
  if (error) { $('#side').innerHTML = `<div class="card pad small">${esc(friendlyError(error))}</div>`; return; }
  conns = (data || []).filter((c) => c.requester && c.addressee);
  renderSide();
}

function personBtn(c, extra = '') {
  const p = other(c), t = tribe(p.tribe);
  const pct = me.dna && p.dna ? similarity(me.dna, p.dna) : 0;
  return `<button class="person ${current === c.id ? 'on' : ''}" data-c="${c.id}">
    <img class="avatar" src="${esc(avatarSrc(p))}" alt="" style="width:46px;height:46px;border:2px solid ${t.color}">
    <span style="flex:1;min-width:0"><span class="nm" style="display:block">${esc(p.display_name)}</span><span class="small">@${esc(p.handle)}${pct ? ` · ${pct}% twin` : ''}</span></span>${extra}</button>`;
}
function renderSide() {
  const incoming = conns.filter((c) => c.status === 'pending' && c.addressee.id === me.id);
  const chats = conns.filter((c) => c.status === 'accepted');
  const sent = conns.filter((c) => c.requester.id === me.id && c.status !== 'accepted');
  $('#side').innerHTML = `
    <div class="stack" style="gap:6px;padding-top:6px"><h1 class="h3" style="font-size:30px">Connect</h1><p class="small" style="margin:0">Private 1-on-1 chats with people you’ve both said yes to. Meet up at Style Circles, in public.</p></div>
    ${incoming.length ? `<div class="stack" style="gap:8px"><div class="eyebrow c-pink">Wants to connect · ${incoming.length}</div>${incoming.map((c) => `<div class="stack" style="gap:6px">${personBtn(c)}<div style="display:flex;gap:8px"><button class="btn sm" style="flex:1" data-accept="${c.id}">Accept</button><button class="btn ghost sm" style="flex:1" data-decline="${c.id}">Not now</button></div></div>`).join('')}</div>` : ''}
    <div class="stack" style="gap:8px"><div class="eyebrow">Chats</div>${chats.length ? chats.map((c) => personBtn(c)).join('') : '<div class="small">No chats yet. Connect with a style twin to start one.</div>'}</div>
    ${sent.length ? `<div class="stack" style="gap:8px"><div class="eyebrow" style="color:var(--faint)">Requests you sent</div>${sent.map((c) => personBtn(c, '<span class="tag" style="background:var(--line-2);color:var(--text)">Sent</span>')).join('')}</div>` : ''}
    <a class="btn ghost sm" href="app.html#twinsSec" style="align-self:flex-start">Find style twins</a>`;
  $('#side').onclick = async (e) => {
    const a = e.target.closest('[data-accept]'), d = e.target.closest('[data-decline]'), p = e.target.closest('[data-c]');
    if (a || d) {
      const id = (a || d).dataset.accept || (a || d).dataset.decline;
      const { error } = await sb.from('connections').update({ status: a ? 'accepted' : 'declined' }).eq('id', id);
      if (error) return toast(friendlyError(error), true);
      await load(); renderNav('app', 'Connect');
      if (a) { toast('Connected. Say hi!'); openChat(id); } else { toast('Done. They won’t be told.'); emptyRoom(); }
      return;
    }
    if (p) { const c = conns.find((x) => x.id === p.dataset.c); if (!c) return; if (c.status === 'accepted') openChat(c.id); else showPending(c); }
  };
}
function markOn() { [...document.querySelectorAll('.person')].forEach((b) => b.classList.toggle('on', b.dataset.c === current)); }
function back() { $('#cx').classList.remove('chatting'); }
const BACK = `<button class="icon-btn" id="backBtn" aria-label="Back to list"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>`;

function emptyRoom() {
  current = null; closeChannel(); markOn(); back();
  const pics = ['street-2', 'afro-4', 'y2k-5', 'old-6', 'thrift-3', 'gold-2'];
  $('#room').innerHTML = `<div class="stack" style="flex:1;align-items:center;justify-content:center;text-align:center;gap:16px;padding:30px 10px">
    <div class="orbit"><div class="orbit-in">${pics.map((p, i) => `<img src="${img(p)}" alt="" style="transform:rotateY(${i * 60}deg) translateZ(110px)">`).join('')}</div></div>
    <div class="h3">Your people are out there.</div>
    <p class="small" style="margin:0;max-width:380px">Tap Connect on a style twin or a profile. When they say yes, your private chat opens here.</p>
    <a class="btn" href="app.html#twinsSec">See my style twins</a></div>`;
}

async function invite(handle) {
  current = null; closeChannel(); markOn(); $('#cx').classList.add('chatting');
  const { data: p } = await sb.from('profiles').select(PCOLS + ', banned, onboarded').eq('handle', handle).maybeSingle();
  if (!p || p.banned || !p.onboarded) { $('#room').innerHTML = `<div class="pad stack" style="gap:10px"><div class="h3">We couldn’t find @${esc(handle)}.</div><a class="btn sm" href="app.html" style="align-self:flex-start">Back home</a></div>`; return; }
  const t = tribe(p.tribe), pct = me.dna && p.dna ? similarity(me.dna, p.dna) : 0;
  $('#room').innerHTML = `<div class="head">${BACK}<b>New connection</b></div>
    <div class="stack" style="flex:1;align-items:center;justify-content:center;text-align:center;gap:14px;padding:24px 8px;perspective:800px">
      <img class="avatar" src="${esc(avatarSrc(p))}" alt="" style="width:130px;height:130px;border:4px solid ${t.color};box-shadow:0 0 50px ${t.color}88;animation:float 5s ease-in-out infinite">
      <div class="h3">${esc(p.display_name)}</div>
      <div class="small">@${esc(p.handle)}${p.city ? ' · ' + esc(p.city) : ''}${pct ? ` · ${pct}% same Style DNA` : ''}</div>
      <p class="small" style="margin:0;max-width:360px">They’ll get a request. If they accept, a private chat opens for you both. You can block or report anytime.</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center"><button class="btn" id="askBtn" style="background:${t.color}">Send connect request</button><a class="btn ghost" href="profile.html?u=${encodeURIComponent(p.handle)}">View profile</a></div></div>`;
  $('#backBtn').onclick = emptyRoom;
  $('#askBtn').onclick = async () => {
    const { error } = await sb.from('connections').insert({ requester: me.id, addressee: p.id });
    if (error) return toast(/duplicate|unique/i.test(error.message) ? 'You already have a request with them.' : friendlyError(error), true);
    toast('Request sent.'); await load(); const c = conns.find((x) => other(x).id === p.id); if (c) showPending(c);
  };
}

function showPending(c) {
  current = c.id; closeChannel(); markOn(); $('#cx').classList.add('chatting');
  const p = other(c), incoming = c.addressee.id === me.id;
  if (incoming) markRead('connect', c.id);
  $('#room').innerHTML = `<div class="head">${BACK}<img class="avatar" src="${esc(avatarSrc(p))}" alt="" style="width:40px;height:40px"><b>${esc(p.display_name)}</b></div>
    <div class="stack" style="flex:1;align-items:center;justify-content:center;text-align:center;gap:12px;padding:24px">
      <div class="h3">${incoming ? `${esc(p.display_name)} wants to connect` : 'Request sent'}</div>
      <p class="small" style="margin:0;max-width:340px">${incoming ? 'Accept to open a private chat. Or tap Not now; they won’t be told.' : 'Your chat opens here as soon as they accept.'}</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center">${incoming ? `<button class="btn" data-a>Accept</button><button class="btn ghost" data-d>Not now</button>` : '<button class="btn ghost" data-x>Cancel request</button>'}<a class="btn ghost" href="profile.html?u=${encodeURIComponent(p.handle)}">Profile</a></div></div>`;
  $('#backBtn').onclick = emptyRoom;
  $('#room').onclick = async (e) => {
    if (e.target.closest('[data-a]') || e.target.closest('[data-d]')) {
      const ok = !!e.target.closest('[data-a]');
      const { error } = await sb.from('connections').update({ status: ok ? 'accepted' : 'declined' }).eq('id', c.id);
      if (error) return toast(friendlyError(error), true);
      await load(); renderNav('app', 'Connect'); if (ok) openChat(c.id); else emptyRoom();
    }
    if (e.target.closest('[data-x]')) {
      const { error } = await sb.from('connections').delete().eq('id', c.id);
      if (error) return toast(friendlyError(error), true);
      toast('Request cancelled.'); await load(); emptyRoom();
    }
  };
}

function closeChannel() { if (channel) { sb.removeChannel(channel); channel = null; } }
function bubble(m) {
  return `<div class="msg ${m.sender === me.id ? 'me' : ''}" data-m="${m.id}">${esc(m.body)}<span class="t">${esc(fmtDate(m.created_at, { hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' }))}</span></div>`;
}
async function openChat(cid) {
  const c = conns.find((x) => x.id === cid); if (!c) return emptyRoom();
  current = cid; closeChannel(); markOn(); $('#cx').classList.add('chatting');
  markRead('dm', cid); markRead('accepted', cid);
  const p = other(c), t = tribe(p.tribe);
  $('#room').innerHTML = `<div class="head">${BACK}
      <a href="profile.html?u=${encodeURIComponent(p.handle)}" style="display:flex;gap:10px;align-items:center;flex:1;min-width:0;text-decoration:none;color:var(--text)"><img class="avatar" src="${esc(avatarSrc(p))}" alt="" style="width:42px;height:42px;border:2px solid ${t.color}"><span style="min-width:0"><b>${esc(p.display_name)}</b><br><span class="small">@${esc(p.handle)}</span></span></a>
      <div class="menu"><button class="icon-btn" id="moreBtn" aria-label="More options" aria-expanded="false"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg></button>
        <div class="menu-list hidden" id="moreList"><button data-act="report">Report ${esc(p.display_name.split(' ')[0])}</button><button data-act="remove">Remove connection</button><button data-act="block" style="color:var(--pink)">Block</button></div></div></div>
    <div class="msgs" id="dms" aria-live="polite"><div class="small" style="text-align:center">Loading…</div></div>
    <form class="composer" id="dmForm"><label style="flex:1;display:flex"><span class="sr-only">Message</span><input class="input" id="dmIn" maxlength="1000" autocomplete="off" placeholder="Message ${esc(p.display_name.split(' ')[0])}…" style="border-radius:999px"></label>
      <button class="icon-btn" type="submit" aria-label="Send" style="background:var(--lime);color:var(--ink);border:none;width:48px;height:48px"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M4 12l16-8-6 16-2-7z"/></svg></button></form>`;
  $('#backBtn').onclick = emptyRoom;
  const { data, error } = await sb.from('dms').select('id, sender, body, created_at').eq('connection_id', cid).order('created_at', { ascending: false }).limit(200);
  if (current !== cid) return;
  const box = $('#dms');
  const list = (data || []).reverse();
  box.innerHTML = error ? `<div class="small">${esc(friendlyError(error))}</div>`
    : list.length ? list.map(bubble).join('')
    : `<div class="stack" style="align-items:center;text-align:center;gap:10px;margin:auto"><div class="h3" style="font-size:22px">You’re connected!</div><p class="small" style="margin:0">Break the ice:</p><div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">${['Where did you get that fit?', 'Going to the next Circle?', 'Thrift spots you swear by?'].map((q) => `<button class="chip" style="color:${t.color}" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div></div>`;
  box.scrollTop = box.scrollHeight;
  box.onclick = (e) => { const q = e.target.closest('[data-q]'); if (q) { $('#dmIn').value = q.dataset.q; $('#dmIn').focus(); } };
  channel = sb.channel('dm-' + cid)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'dms', filter: `connection_id=eq.${cid}` }, ({ new: m }) => {
      if (current !== cid || box.querySelector(`[data-m="${m.id}"]`)) return;
      if (!box.querySelector('.msg')) box.innerHTML = '';
      box.insertAdjacentHTML('beforeend', bubble(m)); box.scrollTop = box.scrollHeight;
    })
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'dms' }, ({ old }) => { box.querySelector(`[data-m="${old.id}"]`)?.remove(); })
    .subscribe();
  $('#dmForm').onsubmit = async (e) => {
    e.preventDefault();
    const inp = $('#dmIn'), body = inp.value.trim(); if (!body) return;
    inp.value = '';
    const { data: m, error: er } = await sb.from('dms').insert({ connection_id: cid, sender: me.id, body }).select('id, sender, body, created_at').single();
    if (er) { inp.value = body; toast(friendlyError(er), true); return; }
    if (!box.querySelector('.msg')) box.innerHTML = '';
    if (!box.querySelector(`[data-m="${m.id}"]`)) { box.insertAdjacentHTML('beforeend', bubble(m)); box.scrollTop = box.scrollHeight; }
  };
  // tap a message: delete it if it's yours, report it if it isn't
  box.addEventListener('click', async (e) => {
    const act = e.target.closest('[data-del], [data-rep]');
    if (act) {
      const id = act.closest('[data-m]').dataset.m;
      if (act.dataset.del !== undefined) { const { error: er } = await sb.from('dms').delete().eq('id', id); if (er) toast(friendlyError(er), true); else act.closest('[data-m]').remove(); }
      else report('dm', id);
      return;
    }
    const b = e.target.closest('[data-m]'); if (!b) return;
    const had = b.querySelector('.acts'); box.querySelectorAll('.acts').forEach((x) => x.remove()); if (had) return;
    b.insertAdjacentHTML('beforeend', `<span class="acts" style="display:flex;gap:10px;margin-top:6px">${b.classList.contains('me') ? '<button type="button" data-del style="background:none;border:none;color:inherit;text-decoration:underline;cursor:pointer;font-size:12px;padding:2px 0">Delete</button>' : '<button type="button" data-rep style="background:none;border:none;color:inherit;text-decoration:underline;cursor:pointer;font-size:12px;padding:2px 0">Report</button>'}</span>`);
  });
  const btn = $('#moreBtn'), ml = $('#moreList');
  btn.onclick = () => { const open = ml.classList.toggle('hidden') === false; btn.setAttribute('aria-expanded', open); };
  ml.onclick = async (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act; if (!act) return;
    ml.classList.add('hidden');
    if (act === 'report') report('profile', p.id);
    if (act === 'remove' && confirm(`Remove your connection with ${p.display_name}? The chat will be deleted for you both.`)) {
      const { error: er } = await sb.from('connections').delete().eq('id', cid);
      if (er) return toast(friendlyError(er), true);
      toast('Connection removed.'); await load(); emptyRoom();
    }
    if (act === 'block' && confirm(`Block ${p.display_name}? They won’t be able to message or connect with you. They aren’t told.`)) {
      const { error: er } = await sb.from('blocks').insert({ blocker: me.id, blocked: p.id });
      if (er && !/duplicate/i.test(er.message)) return toast(friendlyError(er), true);
      toast('Blocked.'); await load(); emptyRoom();
    }
  };
}

// ---------------- boot ----------------
me = await requireMember();
if (me) start();
