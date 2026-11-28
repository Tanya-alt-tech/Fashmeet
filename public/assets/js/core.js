// Shared code for every Fashmeet page
import { createClient } from './vendor/supabase.js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});

export const TRIBES = [
  { id: 'street', name: 'Streetwear',      color: '#C8F53A', img: 'street-1', tex: 'repeating-linear-gradient(45deg, rgba(18,10,28,.16) 0 2px, transparent 2px 9px)' },
  { id: 'y2k',    name: 'Y2K',             color: '#B8A1FF', img: 'y2k-1',    tex: 'radial-gradient(circle, rgba(255,255,255,.6) 0 2px, transparent 3px) 0 0/14px 14px' },
  { id: 'old',    name: 'Old Money',       color: '#F3E7D3', img: 'old-1',    tex: 'repeating-linear-gradient(90deg, rgba(18,10,28,.09) 0 1px, transparent 1px 12px)' },
  { id: 'afro',   name: 'Afro-futurist',   color: '#3FE0C0', img: 'afro-2',   tex: 'repeating-linear-gradient(60deg, rgba(18,10,28,.2) 0 3px, transparent 3px 16px), repeating-linear-gradient(-60deg, rgba(18,10,28,.2) 0 3px, transparent 3px 16px)' },
  { id: 'thrift', name: 'Thrift Queens',   color: '#FF4F8B', img: 'thrift-1', tex: 'radial-gradient(rgba(18,10,28,.25) 1.5px, transparent 2px) 0 0/8px 8px' },
  { id: 'gold',   name: 'Gold Maximalist', color: '#FFB23F', img: 'gold-2',   tex: 'repeating-linear-gradient(135deg, rgba(18,10,28,.14) 0 1px, transparent 1px 7px)' }
];
export const tribe = (id) => TRIBES.find((t) => t.id === id) || TRIBES[0];
export const REACTIONS = ['Hard fit', 'Need the details', 'Inspired'];
export const KIND_COLORS = { thrift: '#FF4F8B', local: '#3FE0C0', online: '#FFB23F' };
export const KIND_LABELS = { thrift: 'Thrift find', local: 'Local maker / designer', online: 'Online store' };

// ---------- example content: fills empty spots until real members post ----------
// Real posts always come first; examples only top the wall up to EXAMPLE_TARGET.
export const EXAMPLE_TARGET = 12;
export const TRIBE_LOOKS = {
  street: [['Oversized hoodie', 'Online store', 'online'], ['Cargo pants', 'Thrift stall', 'thrift'], ['Chunky sneakers', 'Online store', 'online']],
  y2k: [['Baby tee', 'Thrift stall', 'thrift'], ['Low-rise wide jeans', 'Online store', 'online'], ['Studded belt', 'Local maker', 'local']],
  old: [['Cable knit', 'Thrift stall', 'thrift'], ['Pleated trousers', 'Local tailor', 'local'], ['Penny loafers', 'Online store', 'online']],
  afro: [['Print shirt', 'Local designer', 'local'], ['Wide trousers', 'Local tailor', 'local'], ['Wooden bangle', 'Local maker', 'local']],
  thrift: [['Vintage leather jacket', 'Thrift stall', 'thrift'], ['Headscarf', 'Thrift stall', 'thrift'], ['Crochet bag', 'Local maker', 'local']],
  gold: [['Layered chains', 'Local maker', 'local'], ['Coin belt', 'Thrift stall', 'thrift'], ['Leopard denim', 'Online store', 'online']]
};
const EX = [
  ['street-2', 'street', 'Oversized knit, wide cargos'], ['thrift-3', 'thrift', 'Leather weather'], ['afro-2', 'afro', 'Print on print'],
  ['y2k-1', 'y2k', 'Cyber fairy era'], ['old-6', 'old', 'Knit over the shoulders'], ['gold-2', 'gold', 'More is more'],
  ['street-5', 'street', 'Coffee run fit'], ['afro-4', 'afro', 'Mudcloth Monday'], ['thrift-1', 'thrift', 'Star-patch jeans, market find'],
  ['y2k-5', 'y2k', 'Plaid and balloon jeans'], ['old-8', 'old', 'Café stripes'], ['gold-3', 'gold', 'Stacked crosses'],
  ['street-10', 'street', 'Red boots, no notes'], ['afro-1', 'afro', 'Patchwork gown'], ['thrift-2', 'thrift', 'Keychain chaos'],
  ['y2k-2', 'y2k', 'Low rise is back'], ['old-2', 'old', 'Quiet luxury'], ['afro-5', 'afro', 'Deer shirt, pleated trousers']
];
export const EXAMPLE_FITS = EX.map(([im, t, caption], i) => ({
  id: 'ex-' + i, example: true, img: im, tribe: t, caption, status: 'approved', reactions: [],
  pieces: TRIBE_LOOKS[t].map(([piece, source, kind]) => ({ piece, source, kind, url: '' })),
  author: { display_name: 'Fashmeet', handle: '', tribe: t }
}));
export const EXAMPLE_TWINS = [
  { name: 'Zara', tribe: 'thrift', img: 'thrift-3', dna: { thrift: 62, y2k: 18, gold: 12, street: 8 } },
  { name: 'Kudzi', tribe: 'afro', img: 'afro-4', dna: { afro: 70, street: 20, gold: 10 } },
  { name: 'Leo', tribe: 'old', img: 'old-6', dna: { old: 75, street: 15, thrift: 10 } },
  { name: 'Amara', tribe: 'gold', img: 'gold-2', dna: { gold: 60, thrift: 25, afro: 15 } },
  { name: 'Ren', tribe: 'street', img: 'street-2', dna: { street: 80, y2k: 20 } },
  { name: 'Nia', tribe: 'y2k', img: 'y2k-5', dna: { y2k: 55, thrift: 30, street: 15 } }
];
export function fitSrc(p, small) { return p.example ? (small ? thumb(p.img) : img(p.img)) : publicUrl('fits', p.image_path); }
// example Twin Fits teams, shown until two real teams are approved this week
export const EXAMPLE_TEAMS = [
  { id: 'xt-0', example: true, team_name: 'Drip Diplomats', img: 'pair-1' }, { id: 'xt-1', example: true, team_name: 'Thrift Twins', img: 'pair-2' },
  { id: 'xt-2', example: true, team_name: 'Gold Rush', img: 'pair-3' }, { id: 'xt-3', example: true, team_name: 'Denim Duo', img: 'pair-4' },
  { id: 'xt-4', example: true, team_name: 'Kente Kids', img: 'pair-5' }, { id: 'xt-5', example: true, team_name: 'Main Characters', img: 'pair-6' }
];
export function teamSrc(t) { return t.example ? img(t.img) : publicUrl('fits', t.image_path); }

// ---------- India time (Fit of the Day resets at midnight IST, Twin Fits weeks start Monday) ----------
const istNow = () => new Date(Date.now() + 5.5 * 3600e3);
export const istDate = () => istNow().toISOString().slice(0, 10);
export const istWeek = () => { const d = istNow(); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
export const msToIstMidnight = () => 86400e3 - (istNow().getTime() % 86400e3);
export const msToIstMonday = () => { const d = istNow(); const dow = (d.getUTCDay() + 6) % 7; return (7 - dow) * 86400e3 - (d.getTime() % 86400e3); };
export const fmtLeft = (ms) => { const h = Math.floor(ms / 3600e3), m = Math.floor((ms % 3600e3) / 60e3); return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${h}h ${m}m`; };

// ---------- tiny DOM helpers ----------
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const safeUrl = (u) => { try { const x = new URL(u); return x.protocol === 'https:' ? x.href : ''; } catch { return ''; } };
export const img = (name) => `assets/img/${name}.webp`;
export const thumb = (name) => `assets/img/t/${name}.webp`; // small copies for galaxies, rings and cards
export const isMobile = () => window.matchMedia('(max-width: 760px)').matches;
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let toastTimer;
export function toast(msg, bad = false) {
  let el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.className = 'toast' + (bad ? ' bad' : '');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3800);
}

export function fmtDate(d, opts = { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) {
  return new Date(d).toLocaleString('en-IN', opts);
}

export function friendlyError(e) {
  const m = (e && (e.message || e.error_description)) || String(e);
  if (/Invalid login/i.test(m)) return 'That email and password don’t match.';
  if (/already registered|already been registered/i.test(m)) return 'That email already has an account. Try logging in.';
  if (/Email not confirmed/i.test(m)) return 'Confirm your email first. Check your inbox (and spam).';
  if (/rate limit/i.test(m)) return 'Too many tries. Wait a minute and try again.';
  if (/row-level security|violates/i.test(m)) return 'You can’t do that yet. Finish your profile first.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'No connection. Check your internet and try again.';
  return m.replace(/^.*?:\s*/, '') || 'Something went wrong.';
}

// ---------- auth & profile ----------
let profileCache;
export async function getSession() { const { data } = await sb.auth.getSession(); return data.session; }
export async function getProfile(force = false) {
  if (profileCache && !force) return profileCache;
  const s = await getSession();
  if (!s) return (profileCache = null);
  const { data } = await sb.from('profiles').select('*').eq('id', s.user.id).maybeSingle();
  return (profileCache = data);
}
// Sends people to sign-up if they're logged out, or to finish onboarding if their profile is incomplete
export async function requireMember() {
  const s = await getSession();
  if (!s) { location.href = 'signup.html?mode=login&next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search); return null; }
  const p = await getProfile(true);
  if (!p) { location.href = 'signup.html?mode=finish'; return null; }
  if (p.banned) { document.body.innerHTML = '<div class="wrap section"><h1 class="h2">This account is suspended.</h1><p class="lead">If you think this is a mistake, message the Fashmeet team.</p></div>'; return null; }
  if (!p.onboarded) { location.href = 'signup.html?mode=finish'; return null; }
  return p;
}
export async function logout() { await sb.auth.signOut(); profileCache = null; location.href = 'index.html'; }
export function publicUrl(bucket, path) { return path ? sb.storage.from(bucket).getPublicUrl(path).data.publicUrl : ''; }
export function avatarSrc(p) { return (p && p.avatar_url) || img(tribe(p && p.tribe).img); }

// ---------- Style DNA ----------
// dna = { street: 40, y2k: 10, ... } percentages
export function similarity(a = {}, b = {}) {
  const ids = TRIBES.map((t) => t.id);
  const sa = ids.reduce((s, k) => s + (+a[k] || 0), 0), sbb = ids.reduce((s, k) => s + (+b[k] || 0), 0);
  if (!sa || !sbb) return 0;
  const diff = ids.reduce((s, k) => s + Math.abs((+a[k] || 0) / sa - (+b[k] || 0) / sbb), 0);
  return Math.round((1 - diff / 2) * 100);
}
export function topTribe(dna = {}) {
  let best = null, v = -1;
  for (const t of TRIBES) if ((+dna[t.id] || 0) > v) { v = +dna[t.id] || 0; best = t.id; }
  return v > 0 ? best : null;
}

// ---------- photos: resize, re-encode (this strips GPS/EXIF location data) ----------
export async function processImage(file, max = 1280, quality = 0.82) {
  if (!file || !file.type.startsWith('image/')) throw new Error('Pick a photo file.');
  if (file.size > 25 * 1024 * 1024) throw new Error('That photo is too big (max 25 MB).');
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null);
  const src = bmp || await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Couldn’t read that photo.')); i.src = URL.createObjectURL(file); });
  const w = src.width, h = src.height, k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, 'image/webp', quality)) || await new Promise((r) => c.toBlob(r, 'image/jpeg', quality));
  if (!blob) throw new Error('Couldn’t process that photo.');
  return blob;
}
export async function uploadPhoto(bucket, userId, blob) {
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await sb.storage.from(bucket).upload(path, blob, { contentType: blob.type, cacheControl: '31536000' });
  if (error) throw error;
  return path;
}

// ---------- reporting ----------
export async function report(type, id) {
  const reason = prompt('What’s wrong? (Our team reviews every report.)');
  if (!reason || !reason.trim()) return;
  const { error } = await sb.from('reports').insert({ target_type: type, target_id: String(id), reason: reason.trim().slice(0, 300) });
  if (error) toast(friendlyError(error), true); else toast('Thanks. We’ll take a look.');
}

// ---------- navigation ----------
const ICON_MENU = 'M4 7h16M4 12h16M4 17h16', ICON_X = 'M6 6l12 12M18 6L6 18';
// ---------- notifications (the bell) ----------
const BELL = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 20a1.9 1.9 0 0 0 3.4 0"/></svg>';
const ROOM_NAMES = { street: 'Streetwear', y2k: 'Y2K', old: 'Old Money', afro: 'Afro-futurist', thrift: 'Thrift Queens', gold: 'Gold Maximalist' };
let notifUser = null, notifList = [], notifChannel = null;
function describe(nt) {
  const a = nt.actor || {}, who = `<b>${esc(a.display_name || 'Someone')}</b>`, more = nt.n - 1, room = ROOM_NAMES[nt.ref] || 'your tribe';
  const h = encodeURIComponent(a.handle || '');
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  switch (nt.kind) {
    case 'reaction': return [more ? `${who} and ${plural(more, 'other')} reacted to your fit` : `${who} reacted to your fit`, 'profile.html', '#FF4F8B'];
    case 'connect': return [`${who} wants to connect with you`, `connect.html?with=${h}`, '#FF4F8B'];
    case 'accepted': return [`${who} accepted your request. Say hi!`, `connect.html?with=${h}`, '#C8F53A'];
    case 'dm': return [more ? `${plural(nt.n, 'new message')} from ${who}` : `${who}: ${esc(nt.preview || '')}`, `connect.html?with=${h}`, '#C8F53A'];
    case 'room': return [more ? `${plural(nt.n, 'new message')} in the <b>${room}</b> room` : `<b>${room}</b> room · ${who}: ${esc(nt.preview || '')}`, `rooms.html?room=${encodeURIComponent(nt.ref)}`, '#B8A1FF'];
    case 'fit_live': return ['Your fit is live on the Fit Wall 🎉', 'app.html#fitwall', '#C8F53A'];
    case 'fit_rejected': return ['Your fit wasn\u2019t approved this time. Try another photo.', 'app.html#fitwall', '#FFB23F'];
    case 'twin_live': return ['Your Twin Fits team is in the matchups. Get voting!', 'compete.html#twins', '#FF4F8B'];
    case 'admin_fits': return [`<b>${plural(nt.n, 'fit')}</b> waiting for review`, 'admin.html?tab=fits', '#FFB23F'];
    case 'admin_twins': return [`<b>${plural(nt.n, 'Twin Fits team')}</b> waiting for review`, 'admin.html?tab=twins', '#FFB23F'];
    case 'admin_reports': return [`<b>${plural(nt.n, 'new report')}</b> to check`, 'admin.html?tab=reports', '#FF4F8B'];
    case 'admin_bookings': return [`<b>${plural(nt.n, 'new Studio booking')}</b>`, 'admin.html?tab=bookings', '#3FE0C0'];
    default: return ['Something new on Fashmeet', 'app.html', '#C8F53A'];
  }
}
const ago = (d) => { const m = Math.round((Date.now() - new Date(d)) / 60e3); return m < 1 ? 'now' : m < 60 ? m + 'm' : m < 1440 ? Math.round(m / 60) + 'h' : Math.round(m / 1440) + 'd'; };
async function loadNotifs() {
  const { data } = await sb.from('notifications').select('id, kind, ref, n, preview, read_at, created_at, actor:profiles!notifications_actor_fkey(handle, display_name, avatar_url, tribe)').order('created_at', { ascending: false }).limit(40);
  notifList = data || [];
  const unread = notifList.filter((x) => !x.read_at).length;
  document.querySelectorAll('[data-bell-count]').forEach((b) => { b.textContent = unread > 9 ? '9+' : unread; b.hidden = !unread; });
  const panel = $('#notifPanel'); if (panel && !panel.classList.contains('hidden')) renderNotifs();
}
function renderNotifs() {
  const panel = $('#notifPanel'); if (!panel) return;
  const muted = notifUser && notifUser.notify_rooms === false;
  panel.innerHTML = `<div class="between" style="padding:4px 4px 10px"><b style="font-size:18px">Notifications</b>${notifList.some((x) => !x.read_at) ? '<button class="small" data-allread style="background:none;border:none;color:var(--lime);cursor:pointer;font-weight:600">Mark all read</button>' : ''}</div>
    <div class="stack" style="gap:4px;overflow-y:auto;max-height:min(60vh,480px)">${notifList.length ? notifList.map((nt) => {
      const [text, link, color] = describe(nt), a = nt.actor;
      return `<a href="${link}" data-n="${nt.id}" class="notif ${nt.read_at ? '' : 'unread'}" style="--c:${color}">
        ${a ? `<img class="avatar" src="${esc(avatarSrc(a))}" alt="" style="width:40px;height:40px;border:2px solid ${color}">` : `<span class="notif-dot" style="background:${color}">${nt.kind.startsWith('admin') ? '!' : '★'}</span>`}
        <span style="flex:1;min-width:0;line-height:1.35">${text}</span><span class="small" style="white-space:nowrap">${ago(nt.created_at)}</span></a>`;
    }).join('') : '<div class="small" style="padding:22px 6px;text-align:center">Nothing yet. Reactions, connect requests, messages and room chat show up here.</div>'}</div>
    <label class="check small" style="padding:12px 4px 0;border-top:1px solid var(--line);margin-top:8px"><input type="checkbox" data-rooms ${muted ? '' : 'checked'}> Alerts for my tribe room chat</label>`;
}
// clear alerts for whatever you're looking at right now (a room, a chat, an admin queue)
export async function markRead(kind, ref = '') {
  const s = await getSession(); if (!s) return;
  let q = sb.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', s.user.id).is('read_at', null).eq('kind', kind);
  if (ref !== null) q = q.eq('ref', String(ref));
  await q; if (notifUser) loadNotifs();
}
function setupBell(profile) {
  notifUser = profile;
  const panel = document.createElement('div');
  panel.id = 'notifPanel'; panel.className = 'notif-panel hidden'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Notifications');
  $('#nav').appendChild(panel);
  document.querySelectorAll('[data-bell]').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = panel.classList.toggle('hidden') === false;
    document.querySelectorAll('[data-bell]').forEach((x) => x.setAttribute('aria-expanded', open));
    if (open) { renderNotifs(); $('#menuPanel')?.classList.add('hidden'); }
  }));
  document.addEventListener('click', (e) => { if (!panel.contains(e.target)) panel.classList.add('hidden'); });
  panel.addEventListener('click', async (e) => {
    if (e.target.closest('[data-allread]')) {
      await sb.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', profile.id).is('read_at', null);
      loadNotifs(); return;
    }
    const n = e.target.closest('[data-n]');
    if (n) { e.preventDefault(); await sb.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', n.dataset.n); location.href = n.getAttribute('href'); }
  });
  panel.addEventListener('change', async (e) => {
    const c = e.target.closest('[data-rooms]'); if (!c) return;
    const { error } = await sb.from('profiles').update({ notify_rooms: c.checked }).eq('id', profile.id);
    if (error) { toast(friendlyError(error), true); c.checked = !c.checked; return; }
    profile.notify_rooms = c.checked; toast(c.checked ? 'Room alerts on.' : 'Room alerts off. Reactions, requests and messages still come through.');
  });
  loadNotifs();
  if (notifChannel) sb.removeChannel(notifChannel);
  notifChannel = sb.channel('notif-' + profile.id)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${profile.id}` }, ({ new: nt, eventType }) => {
      loadNotifs();
      if (eventType !== 'DELETE' && nt && !nt.read_at && !document.hidden) {
        const msg = { reaction: 'Someone reacted to your fit', connect: 'New connect request', accepted: 'Your connect request was accepted', dm: 'New message', room: 'New message in your tribe room', fit_live: 'Your fit is live!', twin_live: 'Your Twin Fits team is in!', admin_fits: 'A fit is waiting for review', admin_twins: 'A Twin Fits team is waiting', admin_reports: 'New report', admin_bookings: 'New Studio booking' }[nt.kind];
        // don't ping about the chat you're already looking at
        const here = (nt.kind === 'room' && location.pathname.endsWith('rooms.html') && new URLSearchParams(location.search).get('room') === nt.ref) || (nt.kind === 'dm' && location.pathname.endsWith('connect.html'));
        if (here) markRead(nt.kind, nt.ref); else if (msg) toast('🔔 ' + msg);
      }
    }).subscribe();
}

// ---------- smooth drag / pinch for the 3D galaxies ----------
// st holds { zoom, rx, ry }. apply() redraws the camera. One finger turns, two fingers zoom.
export function attachOrbit(el, spin, st, apply) {
  const ptrs = new Map(); let pinch0 = 0, z0 = 0, raf = 0, pinching = false;
  const clamp = (z) => Math.max(0, Math.min(1, z));
  const frame = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; apply(); }); };
  el.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, input')) return;
    try { el.setPointerCapture(e.pointerId); } catch { /* old browsers */ }
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    el.classList.add('dragging'); spin.style.animationPlayState = 'paused';
    if (ptrs.size === 2) { pinching = true; const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y) || 1; z0 = st.zoom; }
  });
  el.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const nx = e.clientX, ny = e.clientY;
    if (pinching) {
      ptrs.set(e.pointerId, { x: nx, y: ny });
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; st.zoom = clamp(z0 + (Math.hypot(a.x - b.x, a.y - b.y) - pinch0) / 260); frame(); }
      return; // after a pinch, ignore the leftover finger until everything lifts (stops the jump)
    }
    st.ry += (nx - p.x) * .32;
    st.rx = Math.max(-35, Math.min(35, st.rx - (ny - p.y) * .22));
    ptrs.set(e.pointerId, { x: nx, y: ny });
    frame();
  });
  const up = (e) => {
    if (!ptrs.delete(e.pointerId)) return;
    if (!ptrs.size) { pinching = false; el.classList.remove('dragging'); spin.style.animationPlayState = ''; }
  };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => el.addEventListener(ev, up));
  el.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); st.zoom = clamp(st.zoom - e.deltaY * .004); frame(); }, { passive: false });
}

// ---------- install as an app (home screen) ----------
let installEvt = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; document.querySelectorAll('[data-install]').forEach((x) => x.classList.remove('hidden')); });
addEventListener('appinstalled', () => { installEvt = null; document.querySelectorAll('[data-install], #installBar').forEach((x) => x.remove()); toast('Fashmeet is on your home screen.'); });
export async function installApp() {
  if (installEvt) { installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; return; }
  let m = $('#installModal');
  if (!m) { m = document.createElement('div'); m.id = 'installModal'; m.className = 'modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); document.body.appendChild(m); }
  const step = (n, t) => `<div style="display:flex;gap:12px;align-items:center"><span class="tag" style="background:var(--lime);min-width:28px;justify-content:center">${n}</span><span>${t}</span></div>`;
  const SHARE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:-3px" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4M5 12v8h14v-8"/></svg>';
  const ios = isIOS(), inApp = /instagram|fban|fbav|snapchat|tiktok|line\//i.test(navigator.userAgent);
  m.innerHTML = `<div class="modal-card stack" style="gap:16px;max-width:420px">
    <button type="button" class="icon-btn modal-close" data-close aria-label="Close"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    <div style="display:flex;gap:14px;align-items:center"><img src="assets/img/icon-192.png" alt="" width="64" height="64" style="border-radius:16px"><div><div class="h3" style="font-size:24px">Get the app</div><div class="small">Free. No app store needed.</div></div></div>
    ${inApp ? step(1, 'Open this page in <b>' + (ios ? 'Safari' : 'Chrome') + '</b> first (tap ⋯ → Open in browser)') + step(2, ios ? `Tap Share ${SHARE}` : 'Tap the ⋮ menu') + step(3, ios ? '<b>Add to Home Screen</b>' : '<b>Install app</b> or <b>Add to Home screen</b>')
      : ios ? step(1, `Tap the Share button ${SHARE} at the bottom of Safari`) + step(2, 'Scroll down and tap <b>Add to Home Screen</b>') + step(3, 'Tap <b>Add</b>. Fashmeet appears with your apps.')
      : step(1, 'Tap the <b>⋮</b> menu in your browser') + step(2, 'Tap <b>Install app</b> or <b>Add to Home screen</b>') + step(3, 'Tap <b>Install</b>. Fashmeet appears with your apps.')}
  </div>`;
  m.classList.remove('hidden');
  m.onclick = (e) => { if (e.target === m || e.target.closest('[data-close]')) m.classList.add('hidden'); };
}
function installBar() {
  if (standalone() || !isMobile() || $('#installBar')) return;
  try { if (localStorage.getItem('fm_install_hide')) return; } catch { /* private mode */ }
  const bar = document.createElement('div');
  bar.id = 'installBar';
  bar.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:80;display:flex;gap:12px;align-items:center;padding:10px 12px;border-radius:20px;background:var(--ink-2);border:1px solid var(--line-2);box-shadow:0 20px 50px rgba(0,0,0,.55);animation:rise .5s ease-out both';
  bar.innerHTML = `<img src="assets/img/icon-192.png" alt="" width="44" height="44" style="border-radius:12px"><div style="flex:1;min-width:0;line-height:1.25"><b>Get the Fashmeet app</b><br><span class="small">Opens full screen from your home screen</span></div><button class="btn sm" data-go>Add</button><button class="icon-btn" data-x aria-label="Not now" style="width:34px;height:34px"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
  document.body.appendChild(bar);
  bar.onclick = (e) => {
    if (e.target.closest('[data-go]')) installApp();
    if (e.target.closest('[data-x]')) { bar.remove(); try { localStorage.setItem('fm_install_hide', '1'); } catch { /* ignore */ } }
  };
}

export async function renderNav(mode = 'public', active = '') {
  const host = $('#nav'); if (!host) return;
  const session = await getSession();
  const profile = session ? await getProfile() : null;
  const pub = [['index.html#how', 'How it works'], ['index.html#constellation', 'Constellation'], ['circles.html', 'Style Circles'], ['studio.html', 'Studio']];
  const app = [['app.html', 'Home'], ['compete.html', 'Compete'], ['connect.html', 'Connect'], ['rooms.html', 'Tribe rooms'], ['circles.html', 'Circles'], ['studio.html', 'Studio'], ['profile.html', 'Profile']];
  const links = mode === 'app' && session ? app.slice() : pub.slice();
  if (profile && profile.is_admin) links.push(['admin.html', 'Admin']);
  const cta = session ? (mode === 'app' ? ['studio.html', 'Book a shoot'] : ['app.html', 'Open app']) : ['signup.html', 'Sign up'];
  const login = !session ? `<a href="signup.html?mode=login">Log in</a>` : '';
  host.className = 'nav';
  // little dot on Connect when someone wants to connect with you
  let asks = 0;
  if (mode === 'app' && profile) { const r = await sb.from('connections').select('id', { count: 'exact', head: true }).eq('addressee', profile.id).eq('status', 'pending'); asks = r.count || 0; }
  const label = (t) => t === 'Connect' && asks ? `Connect <span class="tag" style="background:var(--pink);padding:2px 7px;font-size:11px">${asks}</span>` : t;
  host.innerHTML = `<div class="wrap">
    <a class="logo" href="${session ? 'app.html' : 'index.html'}">fash<span>meet</span></a>
    <nav class="nav-links" aria-label="Main">${session && profile ? `<button class="icon-btn bell" data-bell aria-label="Notifications" aria-expanded="false">${BELL}<span class="bell-count" data-bell-count hidden></span></button>` : ''}${links.map(([h, t]) => `<a href="${h}" class="${active === t ? 'active' : ''}">${label(t)}</a>`).join('')}${login}<a href="#" data-install data-install-open class="${installEvt && !standalone() ? '' : 'hidden'}">Get the app</a><a class="btn sm" href="${cta[0]}">${cta[1]}</a></nav>
    <div class="nav-mobile">${session && profile ? `<button class="icon-btn bell" data-bell aria-label="Notifications" aria-expanded="false">${BELL}<span class="bell-count" data-bell-count hidden></span></button>` : ''}<a class="btn sm" href="${cta[0]}">${cta[1]}</a>
      <button class="icon-btn" id="menuBtn" aria-label="Menu" aria-expanded="false"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="${ICON_MENU}"/></svg></button></div>
  </div>
  <div class="menu-panel hidden" id="menuPanel">${links.map(([h, t]) => `<a href="${h}">${label(t)}</a>`).join('')}${standalone() ? '' : '<a href="#" data-install-open style="color:var(--lime)">Get the app</a>'}${!session ? '<a href="signup.html?mode=login">Log in</a>' : '<a href="#" id="logoutLink">Log out</a>'}</div>`;
  const btn = $('#menuBtn'), panel = $('#menuPanel');
  btn.addEventListener('click', () => {
    const open = panel.classList.toggle('hidden') === false;
    btn.setAttribute('aria-expanded', open);
    btn.querySelector('path').setAttribute('d', open ? ICON_X : ICON_MENU);
  });
  panel.addEventListener('click', (e) => { if (e.target.tagName === 'A') { panel.classList.add('hidden'); btn.setAttribute('aria-expanded', 'false'); btn.querySelector('path').setAttribute('d', ICON_MENU); } });
  const lo = $('#logoutLink'); if (lo) lo.addEventListener('click', (e) => { e.preventDefault(); logout(); });
  host.querySelectorAll('[data-install-open]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); installApp(); }));
  if (session) setTimeout(installBar, 2500);
  if (session && profile) setupBell(profile);
}

// Pieces list for "Steal the look"
export function piecesHtml(pieces = []) {
  if (!pieces.length) return '<div class="small">No pieces tagged yet.</div>';
  return pieces.map((p) => {
    const url = p.kind === 'online' ? safeUrl(p.url) : '';
    const c = KIND_COLORS[p.kind] || '#C9BFD8';
    return `<div class="piece"><span class="dot" style="background:${c};box-shadow:0 0 10px ${c}"></span>
      <div style="flex:1;min-width:0"><div class="name">${esc(p.piece)}</div><div class="src">${esc(p.source || KIND_LABELS[p.kind] || '')}</div></div>
      ${url ? `<a class="tag" style="background:var(--gold);text-decoration:none" href="${esc(url)}" target="_blank" rel="nofollow sponsored noopener">Shop</a>` : ''}</div>`;
  }).join('') + '<div class="small" style="font-size:11px;margin-top:4px">Shop links may earn Fashmeet a small commission. It never changes your price.</div>';
}
