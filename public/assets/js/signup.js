import { sb, TRIBES, $, esc, img, renderNav, getSession, getProfile, toast, friendlyError, processImage, uploadPhoto, topTribe } from './core.js';
import { GOOGLE_LOGIN } from './config.js';

renderNav('public');

const params = new URLSearchParams(location.search);
let mode = params.get('mode') || 'signup';
const next = (params.get('next') || 'app.html').replace(/[^a-zA-Z0-9._?=&#-]/g, '');
const view = $('#view'), ringBox = $('#ringBox'), bars = $('#bars');
const form = { email: '', password: '', name: '', handle: '', city: '' };
let step = 1;

$('#ringSpin').innerHTML = TRIBES.map((t, i) => `<img src="${img(t.img)}" alt="" style="border-color:${t.color};box-shadow:0 0 20px ${t.color}55;transform:rotateY(${i * 60}deg) translateZ(var(--r, 150px))">`).join('');
function ring(small) {
  ringBox.classList.toggle('small', small);
  $('#ringSpin').querySelectorAll('img').forEach((im, i) => { im.style.transform = `rotateY(${i * 60}deg) translateZ(${small ? 90 : 150}px)`; });
}
const quizDna = () => { try { return JSON.parse(localStorage.getItem('fm_dna') || 'null'); } catch { return null; } };
const cleanHandle = (v) => v.toLowerCase().replace(/^@/, '').replace(/[^a-z0-9._]/g, '').slice(0, 24);
const EYE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const RULES = ['Hype people up. No hate about bodies, budgets or style.', 'First meetups happen at hosted Style Circles in public places.', 'Only post photos of yourself, or people who said yes.', 'Report anything off. We review every report.'];
const check = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3FE0C0" stroke-width="2.5" aria-hidden="true" style="flex-shrink:0;margin-top:1px"><path d="M5 12l5 5L20 7"/></svg>';

function setBars(n) { bars.classList.toggle('hidden', !n); [...bars.children].forEach((b, i) => b.classList.toggle('on', i < n)); }
function errBox(msg) { const e = $('#err'); if (e) { e.textContent = msg; e.hidden = !msg; } }
function busy(btn, on, label) { btn.disabled = on; if (label) btn.textContent = on ? 'One sec…' : label; }

function render() {
  if (mode === 'login') return renderLogin();
  if (mode === 'forgot') return renderForgot();
  if (mode === 'newpass') return renderNewPass();
  if (mode === 'finish') return renderFinish();
  if (mode === 'check') return renderCheck();
  renderSignup();
}

// ---------------- SIGN UP (3 steps) ----------------
function renderSignup() {
  ring(step > 1); setBars(step);
  if (step === 1) {
    view.innerHTML = `<form class="step" id="f">
      <h1 class="h2" style="font-size:38px">Find your <span class="serif c-lime">style</span> tribe.</h1>
      <p class="small" style="font-size:15px;color:var(--muted);margin:0">Free to join. ${quizDna() ? 'Your quiz result will be saved to your profile.' : 'You can take the 1-minute quiz after.'}</p>
      ${GOOGLE_LOGIN ? `<button type="button" class="btn ghost" id="google" style="background:var(--text);color:var(--ink)">Continue with Google</button><div class="small" style="text-align:center">or with email</div>` : ''}
      <label class="field">Email<input class="input" type="email" name="email" required autocomplete="email" value="${esc(form.email)}"></label>
      <label class="field">Password
        <span style="position:relative;display:flex"><input class="input" type="password" name="password" required minlength="8" autocomplete="new-password" value="${esc(form.password)}" style="padding-right:56px">
        <button type="button" class="icon-btn" id="eye" aria-label="Show password" style="position:absolute;right:2px;top:2px;border:none;background:transparent">${EYE}</button></span></label>
      <div class="small" style="margin-top:-6px">At least 8 characters.</div>
      <label class="check"><input type="checkbox" name="adult" required>I'm 18 or older. Fashmeet is for adults only.</label>
      <div class="error" id="err" hidden></div>
      <button class="btn lg" type="submit">Continue</button>
      <div class="small" style="text-align:center">Already a member? <a href="signup.html?mode=login">Log in</a></div>
    </form>`;
    $('#eye').onclick = () => { const i = $('input[name=password]'); i.type = i.type === 'password' ? 'text' : 'password'; };
    if ($('#google')) $('#google').onclick = google;
    $('#f').onsubmit = (e) => { e.preventDefault(); const d = new FormData(e.target); form.email = d.get('email').trim(); form.password = d.get('password'); step = 2; render(); };
  } else if (step === 2) {
    view.innerHTML = `<form class="step" id="f">
      <h1 class="h2" style="font-size:34px">Set up your <span class="serif c-pink">profile</span></h1>
      <label class="field">Display name<input class="input" name="name" required maxlength="30" placeholder="What should people call you?" value="${esc(form.name)}"></label>
      <label class="field">Username<input class="input" name="handle" required minlength="3" maxlength="25" placeholder="@yourhandle" value="${form.handle ? '@' + esc(form.handle) : ''}"></label>
      <div class="small" style="margin-top:-6px">Letters, numbers, dots and underscores. If it's taken we'll add a few numbers, and you can change it later.</div>
      <label class="field">City or campus<input class="input" name="city" required maxlength="60" placeholder="So we can find Style Circles near you" value="${esc(form.city)}"></label>
      <div style="display:flex;gap:10px"><button type="button" class="btn ghost" id="back">Back</button><button class="btn pink lg" type="submit" style="flex:1">Continue</button></div>
    </form>`;
    const h = $('input[name=handle]');
    h.oninput = () => { const c = cleanHandle(h.value); h.value = c ? '@' + c : ''; };
    $('#back').onclick = () => { step = 1; render(); };
    $('#f').onsubmit = (e) => {
      e.preventDefault(); const d = new FormData(e.target);
      form.name = d.get('name').trim(); form.handle = cleanHandle(d.get('handle')); form.city = d.get('city').trim();
      if (form.handle.length < 3) { toast('Your username needs at least 3 characters.', true); return; }
      step = 3; render();
    };
  } else {
    view.innerHTML = `<form class="step" id="f">
      <h1 class="h2" style="font-size:34px">The <span class="serif c-teal">house rules</span></h1>
      <div class="stack" style="gap:8px">${RULES.map((r) => `<div class="rule">${check}${r}</div>`).join('')}</div>
      <label class="check"><input type="checkbox" required>I agree to the house rules, <a href="terms.html" target="_blank">Terms</a> and <a href="privacy.html" target="_blank">Privacy Policy</a>.</label>
      <div class="error" id="err" hidden></div>
      <div style="display:flex;gap:10px"><button type="button" class="btn ghost" id="back">Back</button><button class="btn teal lg" id="go" type="submit" style="flex:1">Create my account</button></div>
    </form>`;
    $('#back').onclick = () => { step = 2; render(); };
    $('#f').onsubmit = async (e) => {
      e.preventDefault(); const btn = $('#go'); busy(btn, true, 'Create my account'); errBox('');
      const dna = quizDna();
      const { data, error } = await sb.auth.signUp({
        email: form.email, password: form.password,
        options: {
          emailRedirectTo: new URL('app.html', location.href).href,
          data: { display_name: form.name, handle: form.handle, city: form.city, is_adult: 'true', dna: dna || {}, tribe: dna ? topTribe(dna) : null }
        }
      });
      busy(btn, false, 'Create my account');
      if (error) { errBox(friendlyError(error)); return; }
      if (data.session) { location.href = 'app.html?welcome=1'; return; }
      mode = 'check'; render();
    };
  }
}

function renderCheck() {
  ring(false); setBars(0);
  view.innerHTML = `<div class="step" style="text-align:center;align-items:center">
    <h1 class="h2" style="font-size:38px">Check your <span class="serif c-lime">email.</span></h1>
    <p class="lead" style="margin:0 auto">We sent a link to <b>${esc(form.email)}</b>. Tap it to confirm, and you'll land straight in Fashmeet.</p>
    <p class="small">Not there? Check spam or promotions.</p>
    <button class="btn ghost" id="resend">Send it again</button>
  </div>`;
  $('#resend').onclick = async () => {
    const { error } = await sb.auth.resend({ type: 'signup', email: form.email, options: { emailRedirectTo: new URL('app.html', location.href).href } });
    toast(error ? friendlyError(error) : 'Sent again.', !!error);
  };
}

// ---------------- LOG IN ----------------
function renderLogin() {
  ring(false); setBars(0);
  view.innerHTML = `<form class="step" id="f">
    <h1 class="h2" style="font-size:38px">Welcome <span class="serif c-lime">back.</span></h1>
    ${GOOGLE_LOGIN ? `<button type="button" class="btn ghost" id="google" style="background:var(--text);color:var(--ink)">Continue with Google</button><div class="small" style="text-align:center">or with email</div>` : ''}
    <label class="field">Email<input class="input" type="email" name="email" required autocomplete="email"></label>
    <label class="field">Password<input class="input" type="password" name="password" required autocomplete="current-password"></label>
    <a href="signup.html?mode=forgot" style="font-size:14px;align-self:flex-start">Forgot password?</a>
    <div class="error" id="err" hidden></div>
    <button class="btn lg" id="go" type="submit">Log in</button>
    <div class="small" style="text-align:center">New here? <a href="signup.html">Sign up free</a></div>
  </form>`;
  if ($('#google')) $('#google').onclick = google;
  $('#f').onsubmit = async (e) => {
    e.preventDefault(); const d = new FormData(e.target), btn = $('#go'); busy(btn, true, 'Log in'); errBox('');
    const { error } = await sb.auth.signInWithPassword({ email: d.get('email').trim(), password: d.get('password') });
    busy(btn, false, 'Log in');
    if (error) { errBox(friendlyError(error)); return; }
    location.href = next;
  };
}

function renderForgot() {
  ring(true); setBars(0);
  view.innerHTML = `<form class="step" id="f">
    <h1 class="h2" style="font-size:34px">Reset your password</h1>
    <label class="field">Email<input class="input" type="email" name="email" required autocomplete="email"></label>
    <div class="error" id="err" hidden></div>
    <button class="btn lg" id="go" type="submit">Send reset link</button>
    <a href="signup.html?mode=login" style="font-size:14px">Back to log in</a>
  </form>`;
  $('#f').onsubmit = async (e) => {
    e.preventDefault(); const btn = $('#go'); busy(btn, true, 'Send reset link');
    const { error } = await sb.auth.resetPasswordForEmail(new FormData(e.target).get('email').trim(), { redirectTo: new URL('signup.html?mode=newpass', location.href).href });
    busy(btn, false, 'Send reset link');
    if (error) errBox(friendlyError(error)); else view.innerHTML = '<div class="step"><h1 class="h2" style="font-size:34px">Check your email.</h1><p class="lead">If that email has an account, a reset link is on its way.</p></div>';
  };
}

function renderNewPass() {
  ring(true); setBars(0);
  view.innerHTML = `<form class="step" id="f">
    <h1 class="h2" style="font-size:34px">Choose a new password</h1>
    <label class="field">New password<input class="input" type="password" name="password" required minlength="8" autocomplete="new-password"></label>
    <div class="error" id="err" hidden></div>
    <button class="btn lg" id="go" type="submit">Save password</button>
  </form>`;
  $('#f').onsubmit = async (e) => {
    e.preventDefault(); const btn = $('#go'); busy(btn, true, 'Save password');
    const { error } = await sb.auth.updateUser({ password: new FormData(e.target).get('password') });
    busy(btn, false, 'Save password');
    if (error) errBox(friendlyError(error)); else { toast('Password saved.'); setTimeout(() => { location.href = 'app.html'; }, 900); }
  };
}

// ---------------- FINISH PROFILE (Google sign-ups or incomplete profiles) ----------------
async function renderFinish() {
  ring(true); setBars(0);
  const s = await getSession();
  if (!s) { mode = 'login'; return render(); }
  const p = await getProfile(true);
  if (p && p.onboarded) { location.href = next; return; }
  view.innerHTML = `<form class="step" id="f">
    <h1 class="h2" style="font-size:34px">Finish your <span class="serif c-pink">profile</span></h1>
    <label class="check" style="align-items:center;font-weight:600"><img id="av" class="avatar" src="${esc(p && p.avatar_url || img('thrift-3'))}" alt="" style="width:72px;height:72px;border:3px solid var(--pink)">
      <span>Add a profile photo<br><span class="small">A clear photo of you in a fit you love</span></span>
      <input type="file" accept="image/*" id="photo" class="sr-only"></label>
    <label class="field">Display name<input class="input" name="name" required maxlength="30" value="${esc(p ? p.display_name : '')}"></label>
    <label class="field">Username<input class="input" name="handle" required minlength="3" maxlength="25" value="${p ? '@' + esc(p.handle) : ''}"></label>
    <label class="field">City or campus<input class="input" name="city" required maxlength="60" value="${esc(p && p.city || '')}"></label>
    <div class="stack" style="gap:8px">${RULES.map((r) => `<div class="rule">${check}${r}</div>`).join('')}</div>
    <label class="check"><input type="checkbox" required>I'm 18 or older, and I agree to the house rules, <a href="terms.html" target="_blank">Terms</a> and <a href="privacy.html" target="_blank">Privacy Policy</a>.</label>
    <div class="error" id="err" hidden></div>
    <button class="btn lg" id="go" type="submit">Let me in</button>
  </form>`;
  let photoPath = null;
  const h = $('input[name=handle]'); h.oninput = () => { const c = cleanHandle(h.value); h.value = c ? '@' + c : ''; };
  $('#photo').onchange = async (e) => {
    try { const blob = await processImage(e.target.files[0], 800); photoPath = await uploadPhoto('avatars', s.user.id, blob); $('#av').src = URL.createObjectURL(blob); toast('Photo added.'); }
    catch (err) { toast(friendlyError(err), true); }
  };
  $('#f').onsubmit = async (e) => {
    e.preventDefault(); const d = new FormData(e.target), btn = $('#go'); busy(btn, true, 'Let me in'); errBox('');
    const dna = quizDna();
    const patch = { display_name: d.get('name').trim(), handle: cleanHandle(d.get('handle')), city: d.get('city').trim(), is_adult: true, onboarded: true };
    if (photoPath) patch.avatar_url = sb.storage.from('avatars').getPublicUrl(photoPath).data.publicUrl;
    if (dna && (!p || !p.dna || !Object.keys(p.dna).length)) { patch.dna = dna; patch.tribe = topTribe(dna); }
    const { error } = await sb.from('profiles').update(patch).eq('id', s.user.id);
    busy(btn, false, 'Let me in');
    if (error) { errBox(/duplicate|unique/i.test(error.message) ? 'That username is taken. Try another one.' : friendlyError(error)); return; }
    location.href = 'app.html?welcome=1';
  };
}

async function google() {
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: new URL('app.html', location.href).href } });
  if (error) toast(friendlyError(error), true);
}

sb.auth.onAuthStateChange((event) => { if (event === 'PASSWORD_RECOVERY' && mode !== 'newpass') { mode = 'newpass'; render(); } });
(async () => {
  if (mode === 'signup' || mode === 'login') { const s = await getSession(); if (s) { location.href = next; return; } }
  render();
})();
