// hero.js – interactive hero for razmuspalsson.com
//
// 1. Site-wide ciphertext background: a static faint pattern (rendered once
//    to an image) plus a live canvas that brightens the text under the cursor
//    (a "flashlight") and reveals security principles hidden in empty space.
// 2. A simulated security dashboard: vitals, a threat-level meter, a
//    defense-in-depth traffic pipeline where visitors can stop attacks, and
//    an event log.
//
// Everything is simulated. IPs come from documentation ranges (RFC 5737) and
// never point to real hosts. Log text is set with textContent (no HTML
// injection). Animation stops for visitors who prefer reduced motion.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DPR = Math.min(devicePixelRatio || 1, 2);
  const $ = id => document.getElementById(id);
  let pointer = null, lastMove = 0;
  addEventListener('pointermove', e => { pointer = {x: e.clientX, y: e.clientY}; lastMove = performance.now(); }, {passive: true});
  document.addEventListener('pointerleave', () => pointer = null);
  const fit = (cv, scale = DPR) => { const w = cv.clientWidth, h = cv.clientHeight, ctx = cv.getContext('2d');
    cv.width = w * scale; cv.height = h * scale; ctx.setTransform(scale, 0, 0, scale, 0, 0); return {w, h, ctx}; };

  /* ===== 1. Site-wide cipher: static tile (CSS) + live flashlight canvas ===== */
  const CX = 10, CY = 18, TC = 64, TR = 40, R = 170, HEX = '0123456789abcdef';
  const ch = (q, r) => { let h = (Math.imul((q % TC + TC) % TC, 374761393) + Math.imul((r % TR + TR) % TR, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return HEX[(h >>> 0) % 16]; };
  function buildTile() {
    const c = document.createElement('canvas'), w = TC * CX, h = TR * CY, x = c.getContext('2d');
    c.width = w * DPR; c.height = h * DPR; x.scale(DPR, DPR);
    x.font = '14px "JetBrains Mono"'; x.textBaseline = 'top'; x.fillStyle = 'rgba(148,163,184,0.055)';
    for (let r = 0; r < TR; r++) for (let q = 0; q < TC; q++) x.fillText(ch(q, r), q * CX + 2, r * CY + 2);
    const el = $('cipher-tile');
    el.style.backgroundImage = `url(${c.toDataURL()})`; el.style.backgroundSize = `${w}px ${h}px`;
    el.style.height = document.documentElement.scrollHeight + 'px';
  }
  const PHRASES = ['LEAST PRIVILEGE','DEFENSE IN DEPTH','ZERO TRUST','CIA TRIAD','SANDBOXED','RISK ANALYSIS','THREAT MODEL',
    'AUDIT LOG','ENCRYPT AT REST','VALIDATE INPUT','NO SECRETS IN CODE','SELF-HOSTED','TEST EVERYTHING','PATCH EARLY',
    'MFA EVERYWHERE','LOG, THEN ALERT','FAIL SECURELY','KEEP IT SIMPLE'];
  let words = [], found = new Set(), FX;
  function placeWords() {
    const sy = scrollY, rects = [...document.querySelectorAll('header, .hero-text, .soc-wrap, .fstrip, .page-section, footer')].map(el => { const b = el.getBoundingClientRect();
      return {x0: b.left - 20, x1: b.right + 20, y0: b.top + sy - 14, y1: b.bottom + sy + 14}; });
    const W = document.documentElement.clientWidth, H = document.documentElement.scrollHeight;
    const target = Math.max(8, Math.round(W * H / 220000)); words = [];
    for (let n = 0, tries = 0; n < target && tries < 4000; tries++) {
      const text = PHRASES[n % PHRASES.length], q = (Math.random() * (W / CX - text.length)) | 0, r = 3 + ((Math.random() * (H / CY - 4)) | 0);
      const x0 = q * CX, x1 = (q + text.length) * CX, y = r * CY;
      if (rects.some(z => x1 > z.x0 && x0 < z.x1 && y + CY > z.y0 && y < z.y1)) continue;
      if (words.some(w => Math.abs(w.r - r) < 2 && x1 > w.q * CX - 30 && x0 < (w.q + w.text.length) * CX + 30)) continue;
      words.push({q, r, text, id: n % PHRASES.length, seen: new Float32Array(text.length)}); n++;
    }
  }
  let tt = 0;
  function drawFX() {
    tt += 1 / 30; const ctx = FX.ctx, W = FX.w, H = FX.h, sy = scrollY;
    const s = pointer && performance.now() - lastMove < 3000 ? pointer
      : {x: W * (0.5 + 0.46 * Math.sin(tt * 0.29)), y: H * (0.5 + 0.42 * Math.sin(tt * 0.41 + 1))};
    ctx.clearRect(0, 0, W, H);
    const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, R * 1.3);
    g.addColorStop(0, 'rgba(56,189,248,0.10)'); g.addColorStop(1, 'rgba(56,189,248,0)'); ctx.fillStyle = g; ctx.fillRect(s.x - R * 1.3, s.y - R * 1.3, R * 2.6, R * 2.6);
    ctx.font = '14px "JetBrains Mono"'; ctx.textBaseline = 'top';
    // Brighten cipher under the flashlight (same glyphs as the tile, so they line up)
    const q0 = Math.max(0, ((s.x - R) / CX) | 0), q1 = ((s.x + R) / CX) | 0, r0 = Math.max(0, ((s.y + sy - R) / CY) | 0), r1 = ((s.y + sy + R) / CY) | 0;
    for (let r = r0; r <= r1; r++) for (let q = q0; q <= q1; q++) {
      const x = q * CX + 2, y = r * CY + 2 - sy, d = Math.hypot(x - s.x, y - s.y); if (d > R) continue;
      ctx.fillStyle = `rgba(167,139,250,${(1 - d / R) * 0.32})`; ctx.fillText(Math.random() < 0.03 ? HEX[(Math.random() * 16) | 0] : ch(q, r), x, y);
    }
    // Keywords: revealed by the light, then fade slowly
    for (const w of words) {
      const y = w.r * CY + 2 - sy; if (y < -CY || y > H + CY) { for (let k = 0; k < w.seen.length; k++) w.seen[k] *= 0.996; continue; }
      let any = 0;
      for (let k = 0; k < w.text.length; k++) {
        const x = (w.q + k) * CX + 2, d = Math.hypot(x - s.x, y - s.y), near = d < R ? 1 - d / R : 0;
        w.seen[k] = near ? Math.max(w.seen[k], near) : w.seen[k] * 0.996;
        if (w.seen[k] > 0.08) { any = 1; ctx.fillStyle = `rgba(125,211,252,${Math.min(1, 0.15 + w.seen[k])})`; ctx.fillText(w.text[k], x, y); }
      }
      if (any && !found.has(w.id) && Math.max(...w.seen) > 0.6) { found.add(w.id); $('cipher-found').textContent = `decrypted ${found.size}/${PHRASES.length} principles`; }
    }
  }

  /* ===== 2. Dashboard ===== */
  const soc = $('soc'), pipe = $('soc-pipe'); let P, S, socVisible = true;
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { socVisible = es[0].isIntersecting; }).observe(soc);
  const LAYERS = [{k: 'internet', x: .05}, {k: 'firewall', x: .3, col: '56,189,248'}, {k: 'waf', x: .52, col: '56,189,248'},
                  {k: 'sandbox', x: .74, col: '167,139,250'}, {k: 'core', x: .94, col: '34,197,94'}];
  const ATTACKS = [{n: 'port scan', at: 1}, {n: 'ssh brute force', at: 1}, {n: 'credential stuffing', at: 1}, {n: 'sql injection', at: 2},
                   {n: 'xss payload', at: 2}, {n: 'path traversal', at: 2}, {n: 'malicious binary', at: 3}, {n: 'reverse shell', at: 3}];
  const LANES = 6; let packets = [], sparks = [], flash = [0, 0, 0, 0, 0], coreAlert = 0, mp = null, scan = 0, breachTimes = [];
  const stats = {blocked: 0, you: 0, breach: 0};
  const aim = e => { const b = pipe.getBoundingClientRect(); mp = {x: e.clientX - b.left, y: e.clientY - b.top}; };
  pipe.addEventListener('pointermove', aim); pipe.addEventListener('pointerdown', aim);
  pipe.addEventListener('pointerleave', () => mp = null);
  const ip = () => (Math.random() < .5 ? '203.0.113.' : '198.51.100.') + (1 + (Math.random() * 253 | 0));
  function spawn(forced) {
    const bad = forced || Math.random() < 0.3, a = forced || (bad ? ATTACKS[(Math.random() * ATTACKS.length) | 0] : null);
    packets.push({x: forced ? -Math.random() * 120 : 0, lane: (Math.random() * LANES) | 0, sp: 1 + Math.random() * 1.3, bad: !!bad, a, src: ip(), evade: bad && Math.random() < (forced ? 0.25 : 0.12)});
  }
  function log(cls, txt) {
    const li = document.createElement('li');
    li.innerHTML = `<span class="t">${new Date().toTimeString().slice(0, 8)}</span><span class="${cls}"></span>`;
    li.lastChild.textContent = txt;                          // textContent: no HTML injection
    const ul = $('soc-log'); ul.prepend(li); while (ul.children.length > 7) ul.lastChild.remove();
  }
  function pop(id, v) { const el = $(id); el.textContent = v; el.classList.add('pop'); setTimeout(() => el.classList.remove('pop'), 180); }
  function burst(x, y, col, n = 12) { for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = .5 + Math.random() * 1.8; sparks.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, col}); } }
  function wave() {
    const a = ATTACKS[(Math.random() * ATTACKS.length) | 0], b = $('soc-banner');
    b.textContent = `⚠ incoming wave: ${a.n}`; b.classList.add('show'); soc.classList.add('wave');
    log('warn', `WARN spike in ${a.n} traffic — ${a.n === 'reverse shell' || a.n === 'malicious binary' ? 'sandbox' : LAYERS[a.at].k} on alert`);
    for (let i = 0; i < 9; i++) setTimeout(() => spawn(a), i * 220);
    setTimeout(() => { b.classList.remove('show'); soc.classList.remove('wave'); }, 3200);
  }
  function threat() {
    const now = performance.now(); breachTimes = breachTimes.filter(t => now - t < 20000);
    const reds = packets.filter(p => p.bad).length, score = Math.min(100, reds * 7 + breachTimes.length * 25);
    $('soc-tbar').style.width = (100 - Math.max(8, score)) + '%';
    const [lab, col] = score < 25 ? ['low', '#86efac'] : score < 50 ? ['guarded', '#facc15'] : score < 75 ? ['elevated', '#fb923c'] : ['high', '#f87171'];
    $('soc-tlabel').textContent = lab; $('soc-tlabel').style.color = col;
  }
  function drawPipe() {
    const ctx = P.ctx, w = P.w, h = P.h, top = 22, laneH = (h - top - 6) / LANES;
    ctx.clearRect(0, 0, w, h);
    if (Math.random() < 0.06) spawn();
    // scanning line
    scan = (scan + 2.2) % (w + 200); const sg = ctx.createLinearGradient(scan - 80, 0, scan, 0);
    sg.addColorStop(0, 'rgba(56,189,248,0)'); sg.addColorStop(1, 'rgba(56,189,248,0.09)'); ctx.fillStyle = sg; ctx.fillRect(scan - 80, top, 80, h - top);
    for (let l = 0; l < LANES; l++) { ctx.strokeStyle = 'rgba(148,163,184,0.06)'; ctx.beginPath(); const y = top + laneH * (l + .5); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    ctx.font = '10.5px "JetBrains Mono"';
    LAYERS.forEach((L, i) => {
      const x = L.x * w, f = flash[i], wide = i === 4;
      if (i > 0) { const col = wide && coreAlert > .05 ? '245,158,11' : L.col, bw = wide ? 32 : 6, pulse = 0.08 + 0.04 * Math.sin(tt * 3 + i);
        ctx.fillStyle = `rgba(${col},${pulse + f * 0.35})`; ctx.fillRect(x - bw / 2, top, bw, h - top - 4);
        ctx.strokeStyle = `rgba(${col},${0.45 + f * 0.5})`; ctx.strokeRect(x - bw / 2, top, bw, h - top - 4); ctx.fillStyle = `rgba(${col},0.9)`;
      } else ctx.fillStyle = 'rgba(148,163,184,0.7)';
      const label = wide && coreAlert > .05 ? 'ALERT' : L.k, lw = ctx.measureText(label).width;
      ctx.fillText(label, Math.min(w - lw - 2, Math.max(2, x - lw / 2)), 12); flash[i] *= 0.9;
    });
    coreAlert *= 0.985;
    for (const p of packets) {
      p.x += p.sp; const y = top + laneH * (p.lane + .5), X = p.x; if (X < 0) continue;
      if (p.bad && mp && Math.hypot(X - mp.x, y - mp.y) < 18) { p.dead = 1; stats.you++; burst(X, y, '134,239,172', 18); log('you', `CAUGHT ${p.a.n} from ${p.src} — nice catch`); pop('soc-you', stats.you); continue; }
      if (p.bad && !p.evade && X >= LAYERS[p.a.at].x * w) { p.dead = 1; stats.blocked++; flash[p.a.at] = 1; burst(X, y, LAYERS[p.a.at].col);
        log(p.a.at === 3 ? 'sb' : 'blk', `BLOCK ${p.a.n} from ${p.src} at ${LAYERS[p.a.at].k}`); pop('soc-blocked', stats.blocked); continue; }
      if (X >= LAYERS[4].x * w - 16) { p.dead = 1;
        if (p.bad) { stats.breach++; breachTimes.push(performance.now()); coreAlert = 1; flash[4] = 1; burst(X, y, '245,158,11', 20);
          log('alr', `ALERT ${p.a.n} from ${p.src} reached core — investigate`); pop('soc-breach', stats.breach); $('soc-breach').className = 'bad'; }
        continue; }
      ctx.strokeStyle = p.bad ? 'rgba(248,113,113,0.45)' : 'rgba(125,211,252,0.3)'; ctx.beginPath(); ctx.moveTo(X, y); ctx.lineTo(X - 18, y); ctx.stroke();
      ctx.fillStyle = p.bad ? '#f87171' : '#7dd3fc'; ctx.beginPath(); ctx.arc(X, y, p.bad ? 3.4 : 2.2, 0, 7); ctx.fill();
      if (p.bad) { ctx.fillStyle = 'rgba(248,113,113,0.15)'; ctx.beginPath(); ctx.arc(X, y, 7 + Math.sin(tt * 8) * 1.5, 0, 7); ctx.fill(); }
    }
    packets = packets.filter(p => !p.dead);
    for (const s of sparks) { s.x += s.vx; s.y += s.vy; s.l -= .035; ctx.fillStyle = `rgba(${s.col},${Math.max(0, s.l)})`; ctx.fillRect(s.x, s.y, 2, 2); }
    sparks = sparks.filter(s => s.l > 0);
    if (mp) { ctx.strokeStyle = 'rgba(134,239,172,0.7)'; ctx.beginPath(); ctx.arc(mp.x, mp.y, 18, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(mp.x - 24, mp.y); ctx.lineTo(mp.x - 12, mp.y); ctx.moveTo(mp.x + 12, mp.y); ctx.lineTo(mp.x + 24, mp.y); ctx.stroke(); }
  }
  let lat = Array.from({length: 30}, () => 20 + Math.random() * 10);
  function drawSpark() {
    const v = Math.max(12, Math.min(80, lat[lat.length - 1] + (Math.random() - .5) * 6 + (coreAlert > .5 ? 14 : 0) - (lat[lat.length - 1] > 40 ? 3 : 0)));
    lat.push(v); lat.shift(); $('soc-lat').textContent = Math.round(v) + ' ms';
    const ctx = S.ctx; ctx.clearRect(0, 0, S.w, S.h); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5; ctx.beginPath();
    lat.forEach((p, i) => { const x = i / (lat.length - 1) * S.w, y = S.h - (p - 10) / 70 * S.h; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
    $('soc-clock').textContent = new Date().toTimeString().slice(0, 8); threat();
  }
  // Subtle 3D tilt toward the cursor
  if (!reduce) {
    soc.addEventListener('pointermove', e => { const b = soc.getBoundingClientRect(), dx = (e.clientX - b.left) / b.width - .5, dy = (e.clientY - b.top) / b.height - .5;
      soc.style.transform = `rotateY(${dx * 5}deg) rotateX(${-dy * 4}deg)`; });
    soc.addEventListener('pointerleave', () => soc.style.transform = '');
  }

  function build() { FX = fit($('cipher-fx'), 1); P = fit(pipe); S = fit($('soc-spark')); buildTile(); placeWords(); }
  let rt; const rebuild = () => { clearTimeout(rt); rt = setTimeout(build, 150); };
  addEventListener('resize', rebuild);
  addEventListener('load', rebuild);
  if ('ResizeObserver' in window) { let lastH = 0; new ResizeObserver(() => { const h = document.documentElement.scrollHeight; if (Math.abs(h - lastH) > 40) { lastH = h; rebuild(); } }).observe(document.body); }
  document.fonts.load('14px "JetBrains Mono"').then(() => {
    build(); log('blk', 'monitoring started · all layers healthy'); threat();
    if (reduce) { drawFX(); for (let i = 0; i < 300; i++) drawPipe(); drawSpark(); return; }
    let last = 0; (function loop(ts) {
      const active = pointer && performance.now() - lastMove < 3000;      // 30 fps while the cursor moves, 15 fps idle
      if (ts - last > (active ? 33 : 66)) { drawFX(); last = ts; }
      if (socVisible) drawPipe();
      requestAnimationFrame(loop);
    })(0);
    setInterval(() => { if (socVisible && !document.hidden) drawSpark(); }, 600);
    setTimeout(wave, 5000); setInterval(() => { if (socVisible && !document.hidden) wave(); }, 16000);
  });
})();


// Contact buttons: build the address only when it is needed.
(() => {
  const mail = document.getElementById('contact-mail'), copy = document.getElementById('contact-copy');
  if (!mail) return;
  const address = () => `${mail.dataset.user}@${mail.dataset.domain}`;
  mail.addEventListener('click', e => { e.preventDefault(); window.location.href = 'mailto:' + address(); });
  if (copy) copy.addEventListener('click', async () => {
    const label = copy.textContent;
    try { await navigator.clipboard.writeText(address()); copy.textContent = 'Copied ✓'; }
    catch { copy.textContent = address(); }            // clipboard blocked: show the address instead
    setTimeout(() => { copy.textContent = label; }, 2500);
  });
})();
