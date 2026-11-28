import { sb, TRIBES, $, esc, img, renderNav, getSession, getProfile, toast, topTribe } from './core.js';

renderNav('public');

const LOOKS = [
  { id: 'street', img: 'street-2', look: 'Oversized knit hoodie, wide cargos, chunky sneakers' },
  { id: 'y2k', img: 'y2k-5', look: 'Cropped plaid, tube top, balloon jeans' },
  { id: 'old', img: 'old-6', look: 'Knit over the shoulders, pleated cream trousers' },
  { id: 'afro', img: 'afro-4', look: 'Mudcloth print shirt, wide black trousers' },
  { id: 'thrift', img: 'thrift-3', look: 'Worn-in leather jacket, headscarf, crochet bag' },
  { id: 'gold', img: 'gold-3', look: 'Stacked gold crosses, pearls, leopard denim' }
];
const root = $('#quiz');
let step = 0, scores = {};

function render() {
  if (step < LOOKS.length) {
    const L = LOOKS[step], t = TRIBES.find((x) => x.id === L.id);
    root.innerHTML = `
      <div style="height:6px;border-radius:999px;background:var(--line);overflow:hidden"><div style="height:100%;width:${(step / LOOKS.length) * 100}%;background:var(--lime);border-radius:999px;transition:width .4s"></div></div>
      <div><div class="eyebrow">Style DNA · ${step + 1} of ${LOOKS.length}</div>
      <h1 class="h2" style="font-size:34px;margin-top:6px">Would you <span class="serif c-pink">wear</span> this?</h1></div>
      <div class="look" style="border-color:${t.color};box-shadow:0 24px 60px rgba(0,0,0,.45),0 0 50px ${t.color}55">
        <img src="${img(L.img)}" alt="${esc(L.look)}">
        <div class="look-label" style="background:${t.tex}, ${t.color}">
          <div style="font-size:11px;letter-spacing:.16em;text-transform:uppercase;opacity:.75">Look 0${step + 1}</div>
          <div style="font-size:19px;font-weight:800;line-height:1.1">${esc(L.look)}</div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px">
        <button class="btn ghost" data-v="0">Nope</button>
        <button class="btn ghost" data-v="1" style="background:var(--line)">Kind of</button>
        <button class="btn" data-v="2">That's me</button>
      </div>`;
    if (step + 1 < LOOKS.length) { const pre = new Image(); pre.src = img(LOOKS[step + 1].img); }
    return;
  }
  // results
  const total = Object.values(scores).reduce((a, b) => a + b, 0);
  const dna = {};
  TRIBES.forEach((t) => { dna[t.id] = total ? Math.round(((scores[t.id] || 0) / total) * 100) : Math.round(100 / 6); });
  const order = TRIBES.map((t) => ({ ...t, pct: dna[t.id] })).sort((a, b) => b.pct - a.pct);
  const top = order[0];
  localStorage.setItem('fm_dna', JSON.stringify(dna));
  localStorage.setItem('fm_tribe', top.id);
  root.innerHTML = `
    <div class="eyebrow c-teal">Your Style DNA</div>
    <h1 class="h2" style="font-size:44px">You're <span class="serif" style="color:${top.color}">${top.name}</span></h1>
    <div class="stack" style="gap:12px">${order.map((t) => `
      <div class="stack" style="gap:5px"><div style="display:flex;justify-content:space-between;font-size:14px;font-weight:600"><span>${t.name}</span><span>${t.pct}%</span></div>
      <div class="bar"><div style="width:${t.pct}%;background:${t.color};box-shadow:0 0 12px ${t.color}"></div></div></div>`).join('')}</div>
    <p id="saveNote" style="margin:0;font-size:15px;line-height:1.5;color:var(--muted)">Save your Style DNA to meet your style twins and see the next Style Circle for your tribe. The first 100 members get a Founding badge for life.</p>
    <div class="stack" style="gap:10px;margin-top:auto">
      <a class="btn pink lg" id="saveBtn" href="signup.html">Save my results · sign up free</a>
      <button class="btn ghost" id="shareBtn">Share my result</button>
      <button class="btn ghost" id="again" style="border-color:transparent">Retake quiz</button>
    </div>`;
  $('#again').onclick = () => { step = 0; scores = {}; render(); };
  $('#shareBtn').onclick = async () => {
    const url = new URL('quiz.html', location.href).href;
    const text = `I'm ${top.pct}% ${top.name} on Fashmeet. What's your Style DNA?`;
    try {
      if (navigator.share) await navigator.share({ title: 'My Style DNA', text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); toast('Copied. Paste it in your story or group chat.'); }
    } catch { /* user cancelled */ }
  };
  saveIfLoggedIn(dna, top);
}

async function saveIfLoggedIn(dna, top) {
  const s = await getSession(); if (!s) return;
  const p = await getProfile(); if (!p) return;
  const { error } = await sb.from('profiles').update({ dna, tribe: topTribe(dna) || top.id }).eq('id', p.id);
  if (!error) {
    $('#saveNote').textContent = 'Saved to your profile. Your style twins are updated.';
    const b = $('#saveBtn'); b.textContent = 'See my style twins'; b.href = 'app.html';
  }
}

root.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-v]'); if (!b) return;
  const L = LOOKS[step];
  scores[L.id] = (scores[L.id] || 0) + +b.dataset.v;
  step++; render(); window.scrollTo({ top: 0 });
});
render();
