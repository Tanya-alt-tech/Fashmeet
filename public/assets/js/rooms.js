import { sb, TRIBES, tribe, $, esc, renderNav, requireMember, toast, friendlyError, avatarSrc, report, fmtDate, markRead } from './core.js';

let me;

let room, channel, people = {}, lastSend = 0;

async function start() {
  renderNav('app', 'Tribe rooms');
  const q = new URLSearchParams(location.search).get('room');
  room = TRIBES.some((t) => t.id === q) ? q : (me.tribe || 'street');
  people[me.id] = me;
  $('#rooms').innerHTML = TRIBES.map((t) => `<button class="chip" role="tab" data-r="${t.id}" data-c="${t.color}" style="color:${t.color}">${t.name}</button>`).join('');
  $('#rooms').onclick = (e) => { const b = e.target.closest('[data-r]'); if (b && b.dataset.r !== room) open(b.dataset.r); };
  $('#send').onsubmit = send;
  $('#msgs').onclick = onMsgClick;
  open(room);
  pinCircle();
}

async function open(id) {
  room = id;
  history.replaceState(null, '', `rooms.html?room=${id}`);
  markRead('room', id);
  [...$('#rooms').children].forEach((b) => { const on = b.dataset.r === id; b.classList.toggle('on', on); b.style.background = on ? b.dataset.c : 'transparent'; b.setAttribute('aria-selected', on); });
  $('#body').placeholder = `Message the ${tribe(id).name} room…`;
  const box = $('#msgs');
  box.innerHTML = '<div class="small" style="text-align:center">Loading…</div>';
  if (channel) { await sb.removeChannel(channel); channel = null; }
  const { data, error } = await sb.from('messages').select('id, user_id, body, created_at, author:profiles!messages_user_id_fkey(id, handle, display_name, avatar_url, tribe)').eq('room', id).order('created_at', { ascending: false }).limit(60);
  if (error) { box.innerHTML = `<div class="small">${esc(friendlyError(error))}</div>`; return; }
  (data || []).forEach((m) => { if (m.author) people[m.user_id] = m.author; });
  const list = (data || []).reverse();
  box.innerHTML = list.length ? list.map(msgHtml).join('') : `<div class="small card pad stack" style="margin:auto;gap:10px;text-align:center;max-width:440px;color:var(--text)">
    <div class="h3" style="font-size:22px">Welcome to the ${esc(tribe(id).name)} room</div>
    <div style="color:var(--muted)">You're one of the first here. Start it off:</div>
    <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center">${['Show me your favourite fit this week', 'Best place to thrift near campus?', 'Who\'s coming to the launch Circle?'].map((q) => `<button class="chip" data-q="${esc(q)}" style="color:${tribe(id).color}">${esc(q)}</button>`).join('')}</div></div>`;
  box.scrollTop = box.scrollHeight;
  channel = sb.channel('room-' + id)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `room=eq.${id}` }, async ({ new: m }) => {
      if (m.room !== room || $(`[data-id="${m.id}"]`)) return;
      if (!people[m.user_id]) {
        const { data: p } = await sb.from('profiles').select('id, handle, display_name, avatar_url, tribe').eq('id', m.user_id).maybeSingle();
        if (p) people[m.user_id] = p;
      }
      append(m);
    })
    .subscribe();
}

function msgHtml(m) {
  const p = people[m.user_id] || {}, mine = m.user_id === me.id, c = tribe(p.tribe).color;
  return `<div class="msg ${mine ? 'me' : ''}" data-id="${m.id}">
    ${mine ? '' : `<a href="profile.html?u=${encodeURIComponent(p.handle || '')}"><img class="avatar" src="${esc(avatarSrc(p))}" alt="" style="width:34px;height:34px;border:2px solid ${c}"></a>`}
    <div>${mine ? '' : `<div class="who" style="color:${c}">${esc(p.display_name || 'Member')}</div>`}
      <div class="bubble">${esc(m.body)}</div>
      <div class="meta" style="${mine ? 'justify-content:flex-end' : ''}"><span>${esc(fmtDate(m.created_at, { hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' }))}</span>${mine || me.is_admin ? `<button data-del="${m.id}">Delete</button>` : ''}${mine ? '' : `<button data-rep="${m.id}">Report</button>`}</div>
    </div></div>`;
}
function append(m) {
  const box = $('#msgs'), near = box.scrollHeight - box.scrollTop - box.clientHeight < 140;
  const empty = box.querySelector('.small'); if (empty && !box.querySelector('.msg')) empty.remove();
  box.insertAdjacentHTML('beforeend', msgHtml(m));
  if (near || m.user_id === me.id) box.scrollTop = box.scrollHeight;
}

async function send(e) {
  e.preventDefault();
  const input = $('#body'), body = input.value.trim();
  if (!body) return;
  if (Date.now() - lastSend < 1500) { toast('Slow down a little.'); return; }
  lastSend = Date.now();
  input.value = '';
  const { data, error } = await sb.from('messages').insert({ room, user_id: me.id, body }).select('id, user_id, body, created_at').single();
  if (error) { toast(friendlyError(error), true); input.value = body; return; }
  if (!$(`[data-id="${data.id}"]`)) append(data);
}

async function onMsgClick(e) {
  const q = e.target.closest('[data-q]'); if (q) { $('#body').value = q.dataset.q; $('#body').focus(); return; }
  const del = e.target.closest('[data-del]'), rep = e.target.closest('[data-rep]');
  if (rep) report('message', rep.dataset.rep);
  if (del && confirm('Delete this message?')) {
    const { error } = await sb.from('messages').delete().eq('id', del.dataset.del);
    if (error) toast(friendlyError(error), true); else del.closest('.msg').remove();
  }
}

async function pinCircle() {
  const { data } = await sb.from('events').select('id, title, starts_at, venue').gte('starts_at', new Date().toISOString()).order('starts_at').limit(1);
  const e = data && data[0];
  if (e) $('#pin').innerHTML = `Next up: <a href="circles.html#e-${e.id}" style="font-weight:600">${esc(e.title)}</a> · ${esc(fmtDate(e.starts_at))} · ${esc(e.venue)}. Plans to meet happen at hosted Circles, in public places.`;
}

// ---------------- boot ----------------
me = await requireMember();
if (me) start();
