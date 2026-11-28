import { sb, $, esc, img, renderNav, getSession, getProfile, toast, friendlyError, fmtDate } from './core.js';

const COLORS = ['#FFB23F', '#FF4F8B', '#C8F53A', '#B8A1FF', '#3FE0C0'];
const FALLBACK = ['pair-4', 'pair-6', 'pair-3', 'pair-5', 'pair-1'];
let session = null, profile = null, events = [], going = {}, mine = new Set();

(async () => {
  session = await getSession();
  profile = session ? await getProfile() : null;
  renderNav(session ? 'app' : 'public', session ? 'Circles' : 'Style Circles');
  await load();
})();

async function load() {
  const { data, error } = await sb.from('events').select('*').gte('starts_at', new Date(Date.now() - 3 * 3600e3).toISOString()).order('starts_at').limit(20);
  if (error) { $('#list').innerHTML = `<div class="card pad">${esc(friendlyError(error))}</div>`; return; }
  events = data || [];
  if (!events.length) {
    $('#list').innerHTML = `<div class="card pad stack" style="gap:12px;max-width:620px"><div class="h3">The launch Circle is coming.</div><p class="lead" style="margin:0">${session ? 'You’ll see it here the moment the date drops.' : 'Sign up now. Founding members get first spots and the invite first.'}</p>${session ? '' : '<a class="btn" style="align-self:flex-start" href="signup.html?next=circles.html">Get my founding spot</a>'}</div>`;
    return;
  }
  const ids = events.map((e) => e.id);
  const { data: g } = await sb.rpc('event_going', { ids });
  going = Object.fromEntries((g || []).map((r) => [r.event_id, +r.going]));
  if (session) {
    const { data: r } = await sb.from('rsvps').select('event_id').eq('user_id', session.user.id).in('event_id', ids);
    mine = new Set((r || []).map((x) => x.event_id));
  }
  render();
  const hash = location.hash.replace('#', '');
  if (hash) { const el = document.getElementById(hash); if (el) { el.classList.add('target'); el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }
}

function render() {
  $('#list').innerHTML = events.map((e, i) => {
    const c = COLORS[i % COLORS.length], cap = e.capacity, n = going[e.id] || 0, left = cap ? Math.max(0, cap - n) : null;
    const isGoing = mine.has(e.id), started = new Date(e.starts_at) < new Date();
    const src = e.image_url && /^https:\/\//.test(e.image_url) ? esc(e.image_url) : img(FALLBACK[i % FALLBACK.length]);
    const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.venue + (e.city ? ', ' + e.city : ''))}`;
    let action;
    if (started) action = '<span class="tag" style="background:var(--line-2);color:var(--text)">Happening now</span>';
    else if (isGoing) action = `<span class="tag" style="background:${c};font-size:14px;padding:10px 14px">You're going ✓</span><button class="btn ghost sm" data-cancel="${e.id}">Can't make it</button>`;
    else if (left === 0) action = '<span class="tag" style="background:var(--pink)">Full</span>';
    else action = `<button class="btn" data-rsvp="${e.id}" style="background:${c}">${session ? 'RSVP' : 'Sign up to RSVP'}</button>`;
    return `<article class="ev" id="e-${e.id}">
      <img src="${src}" alt="" loading="lazy">
      <div class="stack" style="padding:24px;gap:12px">
        ${e.dress_code ? `<span class="tag" style="background:${c};align-self:flex-start;font-size:13px">Dress code: ${esc(e.dress_code)}</span>` : ''}
        <h2 class="h3" style="font-size:30px">${esc(e.title)}</h2>
        ${e.description ? `<p style="margin:0;color:var(--muted);line-height:1.55">${esc(e.description)}</p>` : ''}
        <div style="display:flex;flex-direction:column;gap:4px;font-size:15px">
          <span><b>${esc(fmtDate(e.starts_at))}</b></span>
          <a href="${maps}" target="_blank" rel="noopener" style="color:var(--text)">${esc(e.venue)}${e.city ? ', ' + esc(e.city) : ''} ↗</a>
          ${left !== null ? `<span style="color:${left ? c : 'var(--pink)'};font-weight:600">${left ? `${left} of ${cap} spots left` : 'Full'}</span>` : `<span class="small">${n} going</span>`}
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:auto">${action}
          <button class="btn ghost sm" data-ics="${i}">Add to calendar</button>
          ${isGoing ? `<button class="btn ghost sm" data-share="${i}">Share my plans</button>` : ''}
        </div>
      </div></article>`;
  }).join('');
}

$('#list').addEventListener('click', async (ev) => {
  const t = ev.target.closest('button'); if (!t) return;
  if (t.dataset.rsvp) {
    if (!session) { location.href = 'signup.html?next=' + encodeURIComponent('circles.html#e-' + t.dataset.rsvp); return; }
    if (profile && !profile.onboarded) { location.href = 'signup.html?mode=finish'; return; }
    if (!localStorage.getItem('fm_circle_rules')) { rules(() => rsvp(t.dataset.rsvp, t)); return; }
    rsvp(t.dataset.rsvp, t);
  }
  if (t.dataset.cancel) {
    const { error } = await sb.from('rsvps').delete().eq('event_id', t.dataset.cancel).eq('user_id', session.user.id);
    if (error) { toast(friendlyError(error), true); return; }
    mine.delete(t.dataset.cancel); going[t.dataset.cancel] = Math.max(0, (going[t.dataset.cancel] || 1) - 1); render(); toast('Spot released. Thanks for letting us know.');
  }
  if (t.dataset.ics) ics(events[+t.dataset.ics]);
  if (t.dataset.share) share(events[+t.dataset.share]);
});

async function rsvp(id, btn) {
  btn.disabled = true;
  const { error } = await sb.from('rsvps').insert({ event_id: id, user_id: session.user.id });
  btn.disabled = false;
  if (error) { toast(/full/i.test(error.message) ? 'Sorry, it just filled up.' : /already happened/i.test(error.message) ? 'This Circle already happened.' : /duplicate/i.test(error.message) ? 'You’re already going.' : friendlyError(error), true); return load(); }
  mine.add(id); going[id] = (going[id] || 0) + 1; render(); toast('You’re going! See you there.');
}

function rules(then) {
  const m = $('#rulesModal');
  m.innerHTML = `<form class="modal-card stack" id="rf" style="gap:12px">
    <div class="h3">Before your first Circle</div>
    ${['Circles happen in public places, with hosts on site.', 'Come with a friend if you like. Groups only, no pressure.', 'Ask before taking photos of anyone.', 'Feel off about someone? Tell a host or report them in the app.', 'Tap “Share my plans” to send a friend where you’ll be.'].map((r) => `<div class="card" style="padding:10px 12px;font-size:14px">${r}</div>`).join('')}
    <label class="check"><input type="checkbox" required>Got it. I'll follow the house rules.</label>
    <div style="display:flex;gap:10px"><button type="button" class="btn ghost" data-close>Not now</button><button class="btn" type="submit" style="flex:1">RSVP</button></div>
  </form>`;
  m.classList.remove('hidden');
  m.onclick = (e) => { if (e.target === m || e.target.closest('[data-close]')) m.classList.add('hidden'); };
  $('#rf').onsubmit = (e) => { e.preventDefault(); localStorage.setItem('fm_circle_rules', '1'); m.classList.add('hidden'); then(); };
}

function ics(e) {
  const f = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const end = new Date(new Date(e.starts_at).getTime() + 3 * 3600e3);
  const clean = (s) => String(s || '').replace(/[\n,;]/g, ' ');
  const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Fashmeet//Circles//EN', 'BEGIN:VEVENT', `UID:${e.id}@fashmeet`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(e.starts_at)}`, `DTEND:${f(end)}`,
    `SUMMARY:${clean(e.title)} (Fashmeet Style Circle)`, `LOCATION:${clean(e.venue)} ${clean(e.city)}`, `DESCRIPTION:${e.dress_code ? 'Dress code: ' + clean(e.dress_code) : 'Fashmeet Style Circle'}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([body], { type: 'text/calendar' }));
  a.download = 'fashmeet-circle.ics'; a.click();
}

async function share(e) {
  const text = `I'm going to ${e.title} (a Fashmeet Style Circle) at ${e.venue}${e.city ? ', ' + e.city : ''} on ${fmtDate(e.starts_at)}. I'll text you when I'm home.`;
  try {
    if (navigator.share) await navigator.share({ title: 'My plans', text });
    else location.href = `https://wa.me/?text=${encodeURIComponent(text)}`;
  } catch { /* cancelled */ }
}
