import { sb, $, esc, img, renderNav, getSession, getProfile, toast, friendlyError, fmtDate } from './core.js';
import { WHATSAPP_NUMBER } from './config.js';

renderNav('public', 'Studio');

const PK = [
  { id: 'solo', name: 'Solo Fit Shoot', badge: 'Student price', color: '#FFB23F', img: 'old-8', price: '₹249', unit: 'that’s under ₹50 a photo', desc: 'One look, one photographer, a city spot that matches your vibe.', incl: ['20 minute shoot', '5 edited photos', 'Ready-to-post crops', 'Gold Studio badge on the Fit Wall'] },
  { id: 'twin', name: 'Twin Fits Shoot', badge: 'Best value', color: '#B8A1FF', img: 'pair-4', price: '₹399', unit: 'under ₹200 each when you split it', desc: 'You and your bestie, sibling or partner. Matching fits, shot properly.', incl: ['30 minute shoot', '8 edited photos', 'Matching-fit styling tips', 'Gold Studio badge on the Fit Wall'] },
  { id: 'circle', name: 'Circle Snaps', badge: 'All-in pass', color: '#3FE0C0', img: 'street-5', price: '₹499', unit: 'up to 15 photos, about ₹33 each', desc: 'Our photographer shoots you all night at a Style Circle. Pick your favourite 15.', incl: ['No booking slot needed', 'Up to 15 edited photos', 'Edits delivered in 48 hours', 'Gold Studio badge on the Fit Wall'] }
];
const tick = (c) => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.5" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>`;
const mid = 1;
$('#pkgs').innerHTML = PK.map((k, i) => `
  <article class="pkg" style="border:${i === mid ? 3 : 2}px solid ${i === mid ? k.color : 'var(--line)'};transform:rotateY(${[12, 0, -12][i]}deg) translateZ(${i === mid ? 40 : 0}px) scale(${i === mid ? 1.04 : .97});${i === mid ? `box-shadow:0 0 70px ${k.color}66,0 30px 60px rgba(0,0,0,.45)` : ''}">
    <div class="photo"><img src="${img(k.img)}" alt="" loading="lazy"><span class="tag" style="position:absolute;top:14px;left:14px;background:${k.color}">${k.badge}</span></div>
    <div class="stack" style="padding:22px;gap:12px;flex:1">
      <div class="h3">${k.name}</div>
      <div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap"><span class="price" style="color:${k.color}">${k.price}</span><span style="font-size:14px;font-weight:600">${k.unit}</span></div>
      <p style="margin:0;font-size:15px;line-height:1.5;color:var(--muted)">${k.desc}</p>
      <div class="stack" style="gap:6px">${k.incl.map((x) => `<div style="display:flex;gap:8px;align-items:center;font-size:14px">${tick(k.color)}${x}</div>`).join('')}</div>
      <button class="btn" data-pkg="${k.id}" style="margin-top:auto;align-self:flex-start;background:${k.color}">Book this shoot</button>
    </div>
  </article>`).join('');

let session = null, profile = null;
$('#pkgs').addEventListener('click', (e) => { const b = e.target.closest('[data-pkg]'); if (b) openBooking(b.dataset.pkg); });

function openBooking(id) {
  const k = PK.find((x) => x.id === id), box = $('#booking');
  if (!session) {
    box.innerHTML = `<div class="card pad stack" style="border:2px solid ${k.color};gap:12px;animation:zoomIn .4s both">
      <div class="h3">Log in to book ${k.name}</div>
      <p class="lead" style="margin:0">It's free to join, and your booking lands on your profile.</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn" style="background:${k.color}" href="signup.html?next=studio.html">Sign up free</a><a class="btn ghost" href="signup.html?mode=login&next=studio.html">Log in</a></div></div>`;
    box.scrollIntoView({ behavior: 'smooth', block: 'center' }); return;
  }
  const today = new Date().toISOString().slice(0, 10);
  box.innerHTML = `<form class="card pad stack" id="bf" style="border:2px solid ${k.color};gap:16px;animation:zoomIn .4s both">
    <div class="between" style="align-items:center"><div class="h3">Book: ${k.name} · ${k.price}</div><button type="button" class="btn ghost sm" id="cancel">Cancel</button></div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px">
      <label class="field">Your name<input class="input" name="name" required maxlength="60" value="${esc(profile ? profile.display_name : '')}"></label>
      <label class="field">WhatsApp number or email<input class="input" name="contact" required minlength="5" maxlength="80"></label>
      ${id === 'circle' ? '' : `<label class="field">Preferred date<input class="input" type="date" name="date" min="${today}" required></label>`}
      <label class="field">Where<select class="input" name="location">${id === 'circle' ? '<option value="circle">At a Style Circle</option>' : '<option value="street">Street / city spot</option><option value="studio">Studio</option>'}</select></label>
    </div>
    <label class="field">Anything we should know? (optional)<textarea class="input" name="notes" maxlength="300" placeholder="Your vibe, outfit ideas, who you're twinning with…"></textarea></label>
    <div class="error" id="err" hidden></div>
    <button class="btn lg" id="go" type="submit" style="align-self:flex-start;background:${k.color}">Send booking request</button>
    <p class="small" style="margin:0">We'll confirm your slot and photographer on WhatsApp. You pay by UPI after it's confirmed.</p>
  </form>`;
  $('#cancel').onclick = () => { box.innerHTML = ''; };
  $('#bf').onsubmit = async (e) => {
    e.preventDefault();
    const d = new FormData(e.target), btn = $('#go'); btn.disabled = true;
    const row = { user_id: session.user.id, package: id, name: d.get('name').trim(), contact: d.get('contact').trim(), preferred_date: d.get('date') || null, location: d.get('location'), notes: (d.get('notes') || '').trim() || null };
    const { error } = await sb.from('bookings').insert(row);
    btn.disabled = false;
    if (error) { const el = $('#err'); el.textContent = friendlyError(error); el.hidden = false; return; }
    const msg = `Hi Fashmeet Studio! I just requested a ${k.name} (${k.price}).\nName: ${row.name}\n${row.preferred_date ? 'Date: ' + row.preferred_date + '\n' : ''}Where: ${row.location}\n${row.notes ? 'Notes: ' + row.notes : ''}`;
    const wa = /^\d{8,15}$/.test(WHATSAPP_NUMBER) ? `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}` : '';
    box.innerHTML = `<div class="card pad stack" style="border:2px solid ${k.color};gap:12px;animation:zoomIn .4s both">
      <div class="h3">Request sent for ${k.name}.</div>
      <p class="lead" style="margin:0">We'll confirm your slot by message. ${wa ? 'Tap below to send us a quick WhatsApp so we can reply faster.' : ''}</p>
      ${wa ? `<a class="btn" style="align-self:flex-start;background:${k.color}" href="${wa}" target="_blank" rel="noopener">Message us on WhatsApp</a>` : ''}</div>`;
    loadMine();
  };
  box.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

const STATUS = { requested: ['Requested', '#FFB23F'], confirmed: ['Confirmed', '#3FE0C0'], done: ['Done', '#C8F53A'], cancelled: ['Cancelled', '#FF4F8B'] };
async function loadMine() {
  if (!session) return;
  const { data } = await sb.from('bookings').select('*').eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(10);
  if (!data || !data.length) { $('#mine').innerHTML = ''; return; }
  $('#mine').innerHTML = `<div class="stack" style="gap:10px"><div class="h3" style="font-size:20px">Your bookings</div>${data.map((b) => {
    const k = PK.find((x) => x.id === b.package), [label, c] = STATUS[b.status] || STATUS.requested;
    return `<div class="card" style="padding:14px 18px;display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center">
      <div><b>${esc(k ? k.name : b.package)}</b> <span class="small">· requested ${esc(fmtDate(b.created_at, { day: 'numeric', month: 'short' }))}${b.preferred_date ? ' · for ' + esc(b.preferred_date) : ''}</span></div>
      <span class="tag" style="background:${c}">${label}</span></div>`;
  }).join('')}</div>`;
}

(async () => {
  session = await getSession();
  if (session) { profile = await getProfile(); renderNav('app', 'Studio'); loadMine(); }
})();
