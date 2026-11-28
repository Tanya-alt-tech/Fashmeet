// Starmap: the 3D galaxy, drawn on one <canvas> instead of hundreds of 3D-transformed elements.
// Phones handle this far better: no flicker, no layers fighting each other, smooth drag and pinch.
import { attachOrbit } from './core.js';

if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); };
}
const P = 900;                    // perspective distance, same feel as the old CSS version
const TILT = 16 * Math.PI / 180;  // the galaxy's built-in tilt
const SPEED = (2 * Math.PI) / 60; // one full turn a minute

// glow sprites are drawn once per colour, then stamped every frame (cheap)
const sprites = {};
function glow(color, kind) {
  const key = kind + color; if (sprites[key]) return sprites[key];
  const c = document.createElement('canvas'), n = kind === 'halo' ? 128 : 64; c.width = c.height = n;
  const g = c.getContext('2d'), r = n / 2, grad = g.createRadialGradient(r, r, 0, r, r, r);
  if (kind === 'halo') { grad.addColorStop(0, color + '40'); grad.addColorStop(.65, color + '00'); }
  else { grad.addColorStop(0, '#ffffff'); grad.addColorStop(.18, color); grad.addColorStop(.42, color + '66'); grad.addColorStop(1, color + '00'); }
  g.fillStyle = grad; g.fillRect(0, 0, n, n);
  return (sprites[key] = c);
}
// photos and faces are cropped, framed and glowed once when they load
function frameImage(im, it) {
  const pad = 14, iw = it.w, ih = it.h, c = document.createElement('canvas');
  c.width = (iw + pad * 2) * 2; c.height = (ih + pad * 2) * 2;
  const g = c.getContext('2d'); g.scale(2, 2);
  const nw = im.naturalWidth || im.width, nh = im.naturalHeight || im.height;
  const s = Math.max(iw / nw, ih / nh), sw = iw / s, sh = ih / s, sx = (nw - sw) / 2, sy = it.round ? (nh - sh) / 2 : Math.max(0, (nh - sh) * .25);
  g.save();
  g.shadowColor = it.color; g.shadowBlur = it.round ? 10 : 14;
  g.beginPath();
  if (it.round) g.arc(pad + iw / 2, pad + ih / 2, iw / 2, 0, Math.PI * 2); else g.roundRect(pad, pad, iw, ih, 10);
  g.fillStyle = '#120A1C'; g.fill();
  g.restore(); g.save(); g.clip();
  g.drawImage(im, sx, sy, sw, sh, pad, pad, iw, ih);
  g.restore();
  g.lineWidth = it.round ? (it.me ? 4 : 3) : 2; g.strokeStyle = it.color;
  g.beginPath(); if (it.round) g.arc(pad + iw / 2, pad + ih / 2, iw / 2 - 1, 0, Math.PI * 2); else g.roundRect(pad + 1, pad + 1, iw - 2, ih - 2, 9); g.stroke();
  if (it.live) { g.fillStyle = '#C8F53A'; g.shadowColor = '#C8F53A'; g.shadowBlur = 6; g.beginPath(); g.arc(pad + iw - 8, pad + 8, 4, 0, Math.PI * 2); g.fill(); }
  return c;
}

export function createStarmap(host, { items, mobile, onTap, onSelect, zoomSlider }) {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  host.insertBefore(canvas, host.firstChild.nextSibling);
  const ctx = canvas.getContext('2d');
  const dprMax = mobile ? 1.75 : 2;
  let W = 0, H = 0, dpr = 1;
  const resize = () => { dpr = Math.min(window.devicePixelRatio || 1, dprMax); W = host.clientWidth; H = host.clientHeight; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); };
  resize(); new ResizeObserver(resize).observe(host);

  // deep background stars (flat, drift sideways as you turn)
  let seed = 3; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const deep = Array.from({ length: mobile ? 120 : 240 }, () => ({ x: rnd(), y: rnd(), r: rnd() < .1 ? 1.3 : .7, a: .25 + rnd() * .6, d: rnd() < .5 ? .3 : .6, tint: rnd() < .15 }));
  const dust = Array.from({ length: mobile ? 10 : 24 }, () => ({ x: (rnd() - .5) * 900, y: (rnd() - .5) * 700, z: -900 + rnd() * 1460, a: .4 + rnd() * .5, r: .8 + rnd() * 1.2 }));

  // load photos
  for (const it of items) {
    if (it.t !== 'img' && it.t !== 'avatar') continue;
    if (it.t === 'avatar') { it.w = it.h = it.r * 2; it.round = true; }
    const im = new Image(); im.decoding = 'async';
    im.onload = () => { it.sprite = frameImage(im, it); };
    im.src = it.src;
  }
  items.forEach((it) => { it.alpha = 1; });

  const st = { zoom: 0, rx: 0, ry: 0 }; // where your fingers want the camera
  const cam = { zoom: 0, rx: 0, ry: 0 }; // where it is (eases toward st, so everything glides)
  let sel = 0, spin = 0, last = performance.now(), visible = true, hits = [];
  const spinner = { style: {} };
  attachOrbit(host, spinner, st, () => {});

  // tap (not drag) opens whatever is under your finger
  let down = null;
  host.addEventListener('pointerdown', (e) => { if (!e.target.closest('button, input')) down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  host.addEventListener('pointerup', (e) => {
    if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), quick = performance.now() - down.t < 450; down = null;
    if (moved > 8 || !quick) return;
    const r = canvas.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    for (let i = hits.length - 1; i >= 0; i--) {
      const h = hits[i];
      if (px >= h.x - 6 && px <= h.x + h.w + 6 && py >= h.y - 6 && py <= h.y + h.h + 6) {
        if (h.it.t === 'label') { select(h.it.k); st.zoom = Math.max(st.zoom, .6); onSelect && onSelect(h.it.k); }
        else onTap && onTap(h.it);
        return;
      }
    }
  });

  new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) last = performance.now(); }, { rootMargin: '80px' }).observe(host);

  function select(k) { sel = k; }
  const order = items.map((it, i) => i), zs = new Float32Array(items.length), sx = new Float32Array(items.length), sy = new Float32Array(items.length), ss = new Float32Array(items.length);

  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible || document.hidden) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    const dragging = host.classList.contains('dragging');
    if (!dragging) spin += SPEED * dt;
    const ease = 1 - Math.pow(.0001, dt); // frame-rate independent smoothing
    cam.zoom += (st.zoom - cam.zoom) * Math.min(1, ease * 1.4);
    cam.rx += (st.rx - cam.rx) * Math.min(1, ease * 2);
    cam.ry += (st.ry - cam.ry) * Math.min(1, ease * 2);
    if (zoomSlider && document.activeElement !== zoomSlider) zoomSlider.value = Math.round(st.zoom * 100);

    const K = mobile ? Math.max(.55, Math.min(1, (W - 30) / 560)) : 1;
    const A = spin + cam.ry * Math.PI / 180, B = TILT + cam.rx * Math.PI / 180;
    const cA = Math.cos(A), sA = Math.sin(A), cB = Math.cos(B), sB = Math.sin(B), Z = cam.zoom * 470;
    const cx = W / 2, cy = H * .56;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // deep space
    const shift = (A / (2 * Math.PI));
    for (const s of deep) {
      let x = (s.x - shift * s.d) % 1; if (x < 0) x += 1;
      ctx.globalAlpha = s.a; ctx.fillStyle = s.tint ? '#B8A1FF' : '#ffffff';
      ctx.fillRect(x * W, s.y * H, s.r, s.r);
    }
    // dust flying past
    for (const d of dust) {
      d.z += dt * 70; if (d.z > 560) d.z = -900;
      const zz = d.z + Z * .4; if (P - zz < 40) continue; const p = P / (P - zz);
      const fade = d.z < -700 ? (d.z + 900) / 200 : d.z > 400 ? (560 - d.z) / 160 : 1;
      ctx.globalAlpha = d.a * Math.max(0, fade); ctx.fillStyle = '#F3E7D3';
      ctx.beginPath(); ctx.arc(cx + d.x * p * K, cy + d.y * p * K, d.r * Math.min(p, 3), 0, 6.283); ctx.fill();
    }

    // project everything
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const x1 = it.x * cA + it.z * sA, z1 = -it.x * sA + it.z * cA;
      const y2 = it.y * cB - z1 * sB, z2 = it.y * sB + z1 * cB + Z;
      zs[i] = z2;
      const den = P - z2;
      if (den < 60) { ss[i] = 0; continue; }
      const p = P / den; ss[i] = p * K; sx[i] = cx + x1 * p * K; sy[i] = cy + y2 * p * K;
    }
    order.sort((a, b) => zs[a] - zs[b]);
    hits = [];
    const zoomedIn = cam.zoom > .35;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const i of order) {
      const it = items[i], s = ss[i]; if (!s) continue;
      const on = it.k === sel || it.k === undefined;
      let target = 1;
      if (it.t === 'img') target = on || zoomedIn ? 1 : 0;
      else if (it.t === 'star') target = on ? 1 : .5;
      else if (it.t === 'halo') target = on ? 1 : .45;
      else if (it.t === 'label') target = on ? 1 : .6;
      else if (it.t === 'avatar' && it.dim) target = on ? 1 : .55;
      it.alpha += (target - it.alpha) * Math.min(1, ease * 1.5);
      // fade things that get very close to the camera so they don't fill the screen
      const near = zs[i] > P - 260 ? Math.max(0, (P - 60 - zs[i]) / 200) : 1;
      const a = it.alpha * near; if (a < .02) continue;
      const X = sx[i], Y = sy[i];
      ctx.globalAlpha = a;
      if (it.t === 'halo' || it.t === 'star') {
        let tw = 1;
        if (it.t === 'star') tw = .55 + .45 * (.5 + .5 * Math.sin(now / 1000 * it.tw + it.ph));
        const size = (it.t === 'halo' ? it.r * 2 : it.r * (on && !mobile ? 7 : 5)) * s;
        ctx.globalAlpha = a * tw;
        ctx.drawImage(glow(it.color, it.t), X - size / 2, Y - size / 2, size, size);
      } else if (it.t === 'core') {
        const size = 70 * s; ctx.drawImage(glow('#F3E7D3', 'star'), X - size / 2, Y - size / 2, size, size);
      } else if (it.t === 'label') {
        const fs = Math.max(9, 13 * s);
        ctx.font = `600 ${fs}px "Bricolage Grotesque", system-ui, sans-serif`;
        ctx.fillStyle = it.color;
        const txt = it.text.toUpperCase().split('').join(String.fromCharCode(8202));
        ctx.fillText(txt, X, Y);
        const w = ctx.measureText(txt).width; hits.push({ x: X - w / 2, y: Y - fs, w, h: fs * 2, it });
      } else if (it.sprite) {
        const pad = 14, w = (it.w + pad * 2) * s, h = (it.h + pad * 2) * s;
        ctx.drawImage(it.sprite, X - w / 2, Y - h / 2, w, h);
        if (it.ring) { // soft pulse ring around style twins and you
          const ph = ((now / 2600) + it.ph) % 1, rr = (it.w / 2 + 6 + ph * 14) * s;
          ctx.globalAlpha = a * (1 - ph) * .8; ctx.strokeStyle = it.color; ctx.lineWidth = 2 * s;
          ctx.beginPath(); ctx.arc(X, Y, rr, 0, 6.283); ctx.stroke(); ctx.globalAlpha = a;
        }
        if (it.tag) {
          const fs = Math.max(8, 11 * s); ctx.font = `800 ${fs}px "Bricolage Grotesque", system-ui, sans-serif`;
          const tw = ctx.measureText(it.tag).width + fs * 1.4, th = fs * 1.7, ty = Y + (it.h / 2 + 6) * s;
          ctx.fillStyle = it.tagColor || it.color; ctx.beginPath(); ctx.roundRect(X - tw / 2, ty, tw, th, th / 2); ctx.fill();
          ctx.fillStyle = '#120A1C'; ctx.fillText(it.tag, X, ty + th / 2 + .5);
        }
        if (it.id && a > .3) hits.push({ x: X - (it.w / 2) * s, y: Y - (it.h / 2) * s, w: it.w * s, h: it.h * s, it });
      }
    }
    ctx.globalAlpha = 1;
  }
  requestAnimationFrame(frame);

  return {
    st,
    select,
    zoomBy(d) { st.zoom = Math.max(0, Math.min(1, st.zoom + d)); },
    setZoom(z) { st.zoom = Math.max(0, Math.min(1, z)); },
    reset() { st.zoom = 0; st.rx = 0; st.ry = 0; }
  };
}
