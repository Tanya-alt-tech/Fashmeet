// Shared code for every Fashmeet page
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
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

// ---------- tiny DOM helpers ----------
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const safeUrl = (u) => { try { const x = new URL(u); return x.protocol === 'https:' ? x.href : ''; } catch { return ''; } };
export const img = (name) => `assets/img/${name}.webp`;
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
export async function renderNav(mode = 'public', active = '') {
  const host = $('#nav'); if (!host) return;
  const session = await getSession();
  const profile = session ? await getProfile() : null;
  const pub = [['index.html#how', 'How it works'], ['index.html#constellation', 'Constellation'], ['circles.html', 'Style Circles'], ['studio.html', 'Studio']];
  const app = [['app.html', 'Home'], ['app.html#fitwall', 'Fit Wall'], ['rooms.html', 'Tribe rooms'], ['circles.html', 'Circles'], ['studio.html', 'Studio'], ['profile.html', 'Profile']];
  const links = mode === 'app' && session ? app.slice() : pub.slice();
  if (profile && profile.is_admin) links.push(['admin.html', 'Admin']);
  const cta = session ? (mode === 'app' ? ['studio.html', 'Book a shoot'] : ['app.html', 'Open app']) : ['signup.html', 'Sign up'];
  const login = !session ? `<a href="signup.html?mode=login">Log in</a>` : '';
  host.className = 'nav';
  host.innerHTML = `<div class="wrap">
    <a class="logo" href="${session ? 'app.html' : 'index.html'}">fash<span>meet</span></a>
    <nav class="nav-links" aria-label="Main">${links.map(([h, t]) => `<a href="${h}" class="${active === t ? 'active' : ''}">${t}</a>`).join('')}${login}<a class="btn sm" href="${cta[0]}">${cta[1]}</a></nav>
    <div class="nav-mobile"><a class="btn sm" href="${cta[0]}">${cta[1]}</a>
      <button class="icon-btn" id="menuBtn" aria-label="Menu" aria-expanded="false"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="${ICON_MENU}"/></svg></button></div>
  </div>
  <div class="menu-panel hidden" id="menuPanel">${links.map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}${!session ? '<a href="signup.html?mode=login">Log in</a>' : '<a href="#" id="logoutLink">Log out</a>'}</div>`;
  const btn = $('#menuBtn'), panel = $('#menuPanel');
  btn.addEventListener('click', () => {
    const open = panel.classList.toggle('hidden') === false;
    btn.setAttribute('aria-expanded', open);
    btn.querySelector('path').setAttribute('d', open ? ICON_X : ICON_MENU);
  });
  panel.addEventListener('click', (e) => { if (e.target.tagName === 'A') { panel.classList.add('hidden'); btn.setAttribute('aria-expanded', 'false'); btn.querySelector('path').setAttribute('d', ICON_MENU); } });
  const lo = $('#logoutLink'); if (lo) lo.addEventListener('click', (e) => { e.preventDefault(); logout(); });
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
