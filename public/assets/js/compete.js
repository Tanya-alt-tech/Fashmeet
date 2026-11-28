import { sb, tribe, $, esc, renderNav, requireMember, toast, friendlyError, fitSrc, teamSrc, avatarSrc, EXAMPLE_FITS, EXAMPLE_TEAMS, istDate, istWeek, msToIstMidnight, msToIstMonday, fmtLeft, processImage, uploadPhoto, report, isMobile } from './core.js';
import { HOME_CAMPUS } from './config.js';

let me;
const CROWN = `<svg class="crown" width="68" height="52" viewBox="0 0 34 26" aria-hidden="true"><path d="M2 22 L4 6 L11 13 L17 2 L23 13 L30 6 L32 22 Z" fill="#FFB23F" stroke="#120A1C" stroke-width="1.6" stroke-linejoin="round"/><circle cx="17" cy="16" r="2.4" fill="#FF4F8B"/><rect x="2" y="21" width="30" height="4" rx="1.5" fill="#FFB23F" stroke="#120A1C" stroke-width="1.4"/></svg>`;
const FIT_COLS = 'id, user_id, image_path, tribe, caption, campus, created_at, author:profiles!posts_user_id_fkey(handle, display_name, avatar_url, tribe)';

async function start() {
  renderNav('app', 'Compete');
  clocks(); setInterval(clocks, 30e3);
  fotd(); twinFits(); campus();
  if (location.hash) setTimeout(() => document.querySelector(location.hash)?.scrollIntoView(), 300);
}
function clocks() {
  $('#crownClock').textContent = `New crown in ${fmtLeft(msToIstMidnight())} (midnight India time)`;
  $('#twinClock').textContent = `This week's challenge ends in ${fmtLeft(msToIstMonday())}`;
  $('#campusMonth').textContent = new Date().toLocaleString('en-IN', { month: 'long', year: 'numeric' }) + ' standings';
}

// =================== FIT OF THE DAY ===================
let cands = [], fIdx = 0, myVote = null, exampleMode = false;
async function fotd() {
  const [{ data: crown }, { data: recent }, { data: mine }] = await Promise.all([
    sb.rpc('fotd_crown'),
    sb.from('posts').select(FIT_COLS).eq('status', 'approved').gte('created_at', new Date(Date.now() - 4 * 86400e3).toISOString()).order('created_at', { ascending: false }).limit(24),
    sb.from('fotd_votes').select('post_id, vote_date').order('vote_date', { ascending: false }).limit(1)
  ]);
  myVote = mine && mine[0] && mine[0].vote_date === istDate() ? mine[0].post_id : null;
  let king = null;
  const cid = crown && crown[0] && crown[0].post_id;
  if (cid) {
    const { data } = await sb.from('posts').select(FIT_COLS).eq('id', cid).maybeSingle();
    if (data) king = { ...data, votes: +crown[0].votes };
  }
  if (!king) {
    const day = Math.floor(Date.now() / 86400e3);
    king = { ...EXAMPLE_FITS[day % EXAMPLE_FITS.length], votes: 0 };
  }
  renderCrown(king);

  cands = (recent || []).filter((p) => !king || p.id !== king.id);
  exampleMode = cands.length < 2;
  if (exampleMode) cands = cands.concat(EXAMPLE_FITS.filter((x) => x.id !== king.id).slice(0, 8 - cands.length));
  const at = cands.findIndex((p) => p.id === myVote);
  fIdx = at >= 0 ? at : Math.min(2, cands.length - 1);
  renderFlow();
}
function renderCrown(k) {
  const t = tribe(k.tribe), a = k.author || {};
  $('#crownStage').innerHTML = `<div class="plinth"><div class="base"></div>${CROWN}<div class="card3d"><img src="${esc(fitSrc(k))}" alt="Today's Fit of the Day"></div></div>`;
  $('#crownInfo').innerHTML = k.example
    ? `<span class="tag" style="background:transparent;border:1px solid var(--line-2);color:var(--text);align-self:flex-start">Example crown</span>
       <div style="font-size:32px;font-weight:800;line-height:1.05">${esc(k.caption)}</div>
       <div><span class="tag" style="background:${t.color}">${t.name}</span></div>
       <p class="lead">The first real crown goes up the morning after people start voting. Post a fit today and it could be you up here tomorrow.</p>
       <a class="btn gold lg" style="align-self:flex-start" href="app.html#fitwall">Post a fit</a>`
    : `<div class="eyebrow c-gold">Crowned ${k.votes ? `with ${k.votes} vote${k.votes === 1 ? '' : 's'}` : 'as the most-loved fit this week'}</div>
       <a href="profile.html?u=${encodeURIComponent(a.handle || '')}" style="display:flex;gap:12px;align-items:center;text-decoration:none;color:var(--text)">
         <img class="avatar" src="${esc(avatarSrc(a))}" alt="" style="width:56px;height:56px;border:3px solid var(--gold)">
         <span><span style="font-size:26px;font-weight:800">${esc(a.display_name || 'Member')}</span><br><span class="small">@${esc(a.handle || '')}</span></span></a>
       ${k.caption ? `<div style="font-size:24px;font-weight:800;line-height:1.1">${esc(k.caption)}</div>` : ''}
       <div style="display:flex;gap:8px;flex-wrap:wrap"><span class="tag" style="background:${t.color}">${t.name}</span>${k.campus ? `<span class="tag" style="background:transparent;border:1px solid var(--line-2);color:var(--text)">${esc(k.campus)}</span>` : ''}</div>
       <p class="small" style="margin:0">Fit of the Day winners get the gold crown badge on their profile for good.</p>`;
}
function renderFlow() {
  const box = $('#flow'), n = cands.length;
  if (!n) { box.innerHTML = '<div class="pad small">No fits to vote on yet.</div>'; return; }
  const spread = isMobile() ? 120 : 190;
  box.innerHTML = cands.map((p, i) => {
    const off = i - fIdx, ab = Math.abs(off), t = tribe(p.tribe), on = off === 0;
    const tr = `translateX(${off * spread}px) translateZ(${-ab * 140}px) rotateY(${-Math.sign(off) * Math.min(ab, 2) * 28}deg)`;
    return `<button class="flow-card" data-i="${i}" style="transform:${tr};opacity:${ab > 3 ? 0 : 1 - ab * .18};z-index:${50 - ab};border-color:${on ? t.color : 'var(--line)'};box-shadow:${on ? `0 0 50px ${t.color}` : 'none'}" aria-label="Fit ${i + 1}">
      <img src="${esc(fitSrc(p))}" alt="" loading="lazy" draggable="false">${myVote === p.id ? '<span class="tag voted" style="background:var(--gold)">Your vote</span>' : ''}${p.example ? '<span class="tag" style="position:absolute;bottom:10px;left:10px;background:rgba(18,10,28,.85);color:var(--text)">Example</span>' : ''}</button>`;
  }).join('') + `<div style="position:absolute;right:14px;bottom:14px;display:flex;gap:8px;z-index:60">
    <button class="icon-btn" data-step="-1" aria-label="Previous"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>
    <button class="icon-btn" data-step="1" aria-label="Next"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg></button></div>`;
  const p = cands[fIdx], a = p.author || {}, mineFit = p.user_id === me.id;
  $('#flowInfo').innerHTML = `<div style="font-weight:800;font-size:18px">${p.example ? esc(p.caption) : esc(a.display_name || 'Member') + (p.caption ? ' · ' + esc(p.caption) : '')}</div>
    ${p.example ? `<div class="small">Example fit. Voting opens once at least two real fits are on the wall this week.</div><a class="btn sm" href="app.html#fitwall">Post yours</a>`
      : mineFit ? '<div class="small">That’s your fit. Get your friends to vote for it!</div>'
      : `<button class="btn gold" id="voteBtn">${myVote === p.id ? 'Voted ✓ (tap to undo)' : myVote ? 'Move my vote here' : 'Vote for this fit'}</button>`}`;
  box.onclick = (e) => {
    const s = e.target.closest('[data-step]'); if (s) { fIdx = (fIdx + +s.dataset.step + n) % n; renderFlow(); return; }
    const c = e.target.closest('[data-i]'); if (c) { fIdx = +c.dataset.i; renderFlow(); }
  };
  let x0 = null;
  box.onpointerdown = (e) => { x0 = e.clientX; };
  box.onpointerup = (e) => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 40) { fIdx = Math.max(0, Math.min(n - 1, fIdx + (dx < 0 ? 1 : -1))); renderFlow(); } };
  const vb = $('#voteBtn');
  if (vb) vb.onclick = async () => {
    vb.disabled = true;
    const undo = myVote === p.id;
    const res = undo ? await sb.from('fotd_votes').delete().eq('voter', me.id).eq('vote_date', istDate())
      : await sb.from('fotd_votes').upsert({ voter: me.id, vote_date: istDate(), post_id: p.id }, { onConflict: 'voter,vote_date' });
    if (res.error) { toast(friendlyError(res.error), true); vb.disabled = false; return; }
    myVote = undo ? null : p.id; toast(undo ? 'Vote removed.' : 'Voted. Winner is crowned at midnight.'); renderFlow();
  };
}

// =================== TWIN FITS CHALLENGE ===================
let entries = [], board = {}, voted = new Set(), mineEntry = null, pair = null, twinExample = false, localVotes = new Set();
const key = (a, b) => [a, b].sort().join('|');
async function twinFits() {
  $('#enterBtn').onclick = openEnter;
  const wk = istWeek();
  const [{ data: es }, { data: lb }, { data: vs }, { data: mine }] = await Promise.all([
    sb.from('twin_entries').select('id, user_id, team_name, partner_handle, image_path, status, week, created_at, owner:profiles!twin_entries_user_id_fkey(handle, display_name)').eq('week', wk).eq('status', 'approved').limit(200),
    sb.rpc('twin_leaderboard'),
    sb.from('twin_votes').select('winner, loser'),
    sb.from('twin_entries').select('id, team_name, partner_handle, image_path, status').eq('user_id', me.id).eq('week', wk).maybeSingle()
  ]);
  entries = es || [];
  board = Object.fromEntries((lb || []).map((r) => [r.entry_id, { wins: +r.wins, battles: +r.battles }]));
  voted = new Set((vs || []).map((v) => key(v.winner, v.loser)));
  mineEntry = mine || null;
  twinExample = entries.length < 2;
  if (twinExample) entries = entries.concat(EXAMPLE_TEAMS.slice(0, 6 - entries.length));
  renderMine(); nextPair(); renderBoard();
}
function renderMine() {
  const m = mineEntry;
  $('#myEntry').innerHTML = !m ? '' : `<div class="card" style="padding:12px 14px;display:flex;gap:14px;align-items:center;flex-wrap:wrap">
    <img src="${esc(teamSrc(m))}" alt="" style="width:54px;height:68px;object-fit:cover;border-radius:10px">
    <div style="flex:1;min-width:180px"><b>Your team: ${esc(m.team_name)}</b>${m.partner_handle ? ` <span class="small">with @${esc(m.partner_handle)}</span>` : ''}<br>
      <span class="small">${m.status === 'pending' ? 'In review. It joins the matchups once approved.' : m.status === 'approved' ? 'You’re in! Share the page so friends vote for you.' : 'Not approved this time. Try another photo next week.'}</span></div>
    <button class="btn ghost sm" id="shareTeam">Share</button><button class="btn ghost sm" id="delTeam">Withdraw</button></div>`;
  if (!m) { $('#enterBtn').disabled = false; $('#enterBtn').textContent = 'Enter with your twin'; return; }
  $('#enterBtn').disabled = true; $('#enterBtn').textContent = 'You’re entered this week';
  $('#shareTeam').onclick = () => { const url = location.origin + location.pathname.replace(/[^/]*$/, '') + 'compete.html#twins'; const text = `Vote for ${m.team_name} in the Fashmeet Twin Fits Challenge!`; if (navigator.share) navigator.share({ title: 'Fashmeet', text, url }).catch(() => {}); else { navigator.clipboard?.writeText(text + ' ' + url); toast('Link copied.'); } };
  $('#delTeam').onclick = async () => {
    if (!confirm('Withdraw your team from this week? Votes for it will be lost.')) return;
    const { error } = await sb.from('twin_entries').delete().eq('id', m.id);
    if (error) return toast(friendlyError(error), true);
    await sb.storage.from('fits').remove([m.image_path]); toast('Withdrawn.'); twinFits();
  };
}
function nextPair() {
  const pool = entries.filter((e) => e.user_id !== me.id && e.partner_handle !== me.handle);
  const seen = twinExample ? localVotes : voted;
  const options = [];
  for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) if (!seen.has(key(pool[i].id, pool[j].id))) options.push([pool[i], pool[j]]);
  // prefer teams with fewer battles so everyone gets seen
  options.sort((x, y) => ((board[x[0].id]?.battles || 0) + (board[x[1].id]?.battles || 0)) - ((board[y[0].id]?.battles || 0) + (board[y[1].id]?.battles || 0)) || Math.random() - .5);
  pair = options[0] || null;
  renderVersus();
}
function renderVersus() {
  const box = $('#versus');
  if (!pair) {
    box.innerHTML = `<div class="stack" style="align-items:center;text-align:center;gap:10px;padding:24px"><div class="h3">You’ve voted on every matchup.</div><p class="small" style="margin:0">New teams get added as they’re approved. Check back later, or enter your own team.</p></div>`;
    $('#vsNote').textContent = ''; return;
  }
  const [a, b] = pair;
  const card = (t, cls) => `<button class="vs-card ${cls}" data-pick="${t.id}" aria-label="Vote for ${esc(t.team_name)}"><img src="${esc(teamSrc(t))}" alt="" draggable="false">${t.example ? '<span class="tag" style="position:absolute;top:10px;left:10px;background:rgba(18,10,28,.85);color:var(--text)">Example</span>' : ''}<div class="nm">${esc(t.team_name)}${t.partner_handle ? `<div class="small" style="font-weight:600">@${esc(t.owner?.handle || '')} + @${esc(t.partner_handle)}</div>` : ''}</div></button>`;
  box.innerHTML = card(a, 'vs-a') + '<div class="vs-badge">VS</div>' + card(b, 'vs-b');
  $('#vsNote').textContent = twinExample ? 'Example teams. Real matchups start when two teams are approved this week. Tap one to try it.' : 'Tap the team that went harder.';
  box.onclick = async (e) => {
    const c = e.target.closest('[data-pick]'); if (!c || box.dataset.busy) return;
    const win = pair.find((t) => t.id === c.dataset.pick), lose = pair.find((t) => t.id !== c.dataset.pick);
    box.dataset.busy = '1';
    if (!win.example) {
      const { error } = await sb.from('twin_votes').insert({ voter: me.id, winner: win.id, loser: lose.id });
      if (error) { delete box.dataset.busy; toast(friendlyError(error), true); return; }
      voted.add(key(win.id, lose.id));
      const bw = (board[win.id] ||= { wins: 0, battles: 0 }), bl = (board[lose.id] ||= { wins: 0, battles: 0 }); bw.wins++; bw.battles++; bl.battles++;
    } else localVotes.add(key(win.id, lose.id));
    c.classList.add('win'); box.querySelector(`[data-pick="${lose.id}"]`).classList.add('lose');
    box.querySelector('.vs-badge').style.opacity = 0;
    renderBoard();
    setTimeout(() => { delete box.dataset.busy; nextPair(); }, 1100);
  };
}
function renderBoard() {
  const real = entries.filter((e) => !e.example);
  if (!real.length) {
    $('#board').innerHTML = `<div class="card pad stack" style="gap:8px"><b>No teams yet this week.</b><span class="small">Be the first team on the board. Entries close Sunday at midnight.</span></div>`; return;
  }
  const rows = real.map((e) => ({ ...e, ...(board[e.id] || { wins: 0, battles: 0 }) })).sort((x, y) => y.wins - x.wins || (y.wins / (y.battles || 1)) - (x.wins / (x.battles || 1)));
  $('#board').innerHTML = rows.slice(0, 10).map((e, i) => `<div class="board-row" style="${i === 0 ? 'border-color:var(--gold);box-shadow:0 0 30px rgba(255,178,63,.25)' : ''}">
    <div style="font-size:22px;font-weight:800;color:${['var(--gold)', 'var(--text)', 'var(--pink)'][i] || 'var(--faint)'}">${i + 1}</div>
    <img src="${esc(teamSrc(e))}" alt="" loading="lazy">
    <div style="min-width:0"><div style="font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(e.team_name)}</div><div class="small">@${esc(e.owner?.handle || '')}${e.partner_handle ? ' + @' + esc(e.partner_handle) : ''}</div></div>
    <div style="text-align:right"><div style="font-weight:800">${e.wins} win${e.wins === 1 ? '' : 's'}</div><div class="small">${e.battles ? Math.round((e.wins / e.battles) * 100) + '%' : '—'}</div>${e.user_id !== me.id ? `<button class="small" data-rep="${e.id}" style="background:none;border:none;color:var(--faint);text-decoration:underline;cursor:pointer;padding:2px 0">Report</button>` : ''}</div></div>`).join('');
  $('#board').onclick = (e) => { const r = e.target.closest('[data-rep]'); if (r) report('twin', r.dataset.rep); };
}
function openEnter() {
  const m = $('#enterModal');
  m.innerHTML = `<form class="modal-card stack" id="tf" style="gap:14px">
    <button type="button" class="icon-btn modal-close" data-close aria-label="Close"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    <div class="h3">Enter Twin Fits</div>
    <label class="field">Team name<input class="input" name="team" required minlength="2" maxlength="24" placeholder="Drip Diplomats"></label>
    <label class="field">Your twin's Fashmeet username (optional)<input class="input" name="partner" maxlength="25" placeholder="@username"></label>
    <label style="cursor:pointer;display:flex;align-items:center;gap:14px;padding:12px;border-radius:18px;border:1.5px dashed var(--pink)">
      <img id="tpv" alt="" style="width:80px;height:106px;object-fit:cover;border-radius:12px" class="hidden">
      <span><b id="tpl">Choose a photo of you both</b><br><span class="small">Both of you in your matching fits. Your twin must be okay with it being posted. Location data is removed.</span></span>
      <input type="file" accept="image/*" id="tfile" class="sr-only"></label>
    <label class="check"><input type="checkbox" required> My twin agreed to this photo going up.</label>
    <div class="error" id="terr" hidden></div>
    <button class="btn pink lg" id="tgo" type="submit">Send for review</button>
    <p class="small" style="margin:0">One team per person each week. Matchups start once your entry is approved.</p>
  </form>`;
  m.classList.remove('hidden');
  let blob = null;
  $('#tfile').onchange = async (e) => {
    try { blob = await processImage(e.target.files[0]); const pv = $('#tpv'); pv.src = URL.createObjectURL(blob); pv.classList.remove('hidden'); $('#tpl').textContent = 'Change photo'; }
    catch (err) { blob = null; toast(friendlyError(err), true); }
  };
  m.onclick = (e) => { if (e.target === m || e.target.closest('[data-close]')) m.classList.add('hidden'); };
  $('#tf').onsubmit = async (e) => {
    e.preventDefault();
    if (!blob) { toast('Choose a photo first.', true); return; }
    const d = new FormData(e.target), btn = $('#tgo'), el = $('#terr');
    const partner = (d.get('partner') || '').trim().replace(/^@/, '').toLowerCase();
    if (partner && !/^[a-z0-9._]{3,24}$/.test(partner)) { el.textContent = 'That username doesn’t look right.'; el.hidden = false; return; }
    if (partner === me.handle) { el.textContent = 'Your twin has to be someone else.'; el.hidden = false; return; }
    btn.disabled = true; btn.textContent = 'Uploading…';
    try {
      const path = await uploadPhoto('fits', me.id, blob);
      const { error } = await sb.from('twin_entries').insert({ user_id: me.id, team_name: d.get('team').trim(), partner_handle: partner || null, image_path: path });
      if (error) { await sb.storage.from('fits').remove([path]); throw /duplicate|unique/i.test(error.message) ? new Error('You already have a team this week.') : error; }
      m.classList.add('hidden'); toast('Sent for review. You’ll be in the matchups once approved.'); twinFits();
    } catch (err) { el.textContent = friendlyError(err); el.hidden = false; btn.disabled = false; btn.textContent = 'Send for review'; }
  };
}

// =================== CAMPUS VS CAMPUS ===================
const PILLAR = ['#FFB23F', '#B8A1FF', '#3FE0C0'];
async function campus() {
  $('#repIn').value = me.campus || '';
  $('#repIn').placeholder = 'e.g. ' + HOME_CAMPUS;
  const [{ data }, { data: mvp }] = await Promise.all([sb.rpc('campus_scores'), sb.rpc('campus_mvp', { uid: me.id })]);
  const rows = data || [];
  if (mvp) $('#mvpNote').innerHTML = `<span class="tag" style="background:var(--teal)">You’re this month’s Campus MVP</span>`;
  const top = [rows[1], rows[0], rows[2]]; // silver, gold, bronze order on screen
  const max = Math.max(1, ...rows.map((r) => +r.score));
  const hs = isMobile() ? [140, 200, 110] : [190, 260, 150];
  $('#podium').innerHTML = `<div class="pod-scene">${top.map((r, i) => {
    const place = [2, 1, 3][i], c = PILLAR[place - 1];
    const h = r ? Math.max(100, Math.round(hs[i] * (0.55 + 0.45 * (+r.score / max)))) : Math.max(100, hs[i] * .7);
    return `<div class="pillar" style="height:${h}px">
      <div class="label">${r ? esc(r.campus) : '<span style="color:var(--faint)">Up for grabs</span>'}</div>
      <div class="top" style="background:${c}"></div><div class="side" style="background:${c}"></div>
      <div class="front grow-in" style="background:${c};animation-delay:${i * .15}s"><span style="font-size:34px">${place}</span><span style="font-size:13px">${r ? r.score + ' pts' : '0 pts'}</span></div></div>`;
  }).join('')}</div>`;
  $('#campusList').innerHTML = rows.length ? rows.map((r, i) => `<div class="board-row" style="grid-template-columns:34px 1fr auto">
      <div style="font-size:20px;font-weight:800;color:${PILLAR[i] || 'var(--faint)'}">${i + 1}</div>
      <div style="min-width:0"><div style="font-weight:800">${esc(r.campus)}</div><div class="small">${r.fits} fit${+r.fits === 1 ? '' : 's'} · ${r.reactions} reaction${+r.reactions === 1 ? '' : 's'}</div></div>
      <div style="font-weight:800">${r.score}</div></div>`).join('')
    : `<div class="card pad small">No campus has scored yet this month. Post a fit with your campus tagged and put yours on the board first.</div>`;
  $('#repForm').onsubmit = async (e) => {
    e.preventDefault();
    const v = $('#repIn').value.trim() || null;
    const { error } = await sb.from('profiles').update({ campus: v }).eq('id', me.id);
    if (error) return toast(friendlyError(error), true);
    me.campus = v; toast(v ? `Repping ${v}.` : 'Campus cleared.');
  };
}

// ---------------- boot ----------------
me = await requireMember();
if (me) start();
