/* Interactive sonography tools: (1) slant range / altitude / frequency, (2) number of elements and beamwidth.
   Plain JS + canvas, no libraries. Simple geometry and the textbook formulas given in the page. */
(function () {
    'use strict';
    const $el = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstChild; };
    const fmt = (v, d = 1) => (Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(d));
    const slider = (id, label, min, max, step, val) =>
        `<div class="sn-ctl"><label class="sn-label" for="${id}">${label}<b data-v="${id}"></b></label><input class="sn-slider" id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${val}"></div>`;
    const card = (k, label) => `<div class="sn-card" data-c="${k}"><small>${label}</small><strong>–</strong></div>`;
    function setupCanvas(c, w, h) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        c.style.width = w + 'px'; c.style.height = h + 'px'; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
        const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); return g;
    }
    function arrow(g, x1, y1, x2, y2, col) {
        g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        const a = Math.atan2(y2 - y1, x2 - x1);
        [[x2, y2, a], [x1, y1, a + Math.PI]].forEach(([x, y, t]) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x - 7 * Math.cos(t - .4), y - 7 * Math.sin(t - .4)); g.lineTo(x - 7 * Math.cos(t + .4), y - 7 * Math.sin(t + .4)); g.closePath(); g.fill(); });
    }
    const FONT = '12px Roboto, Arial, sans-serif';

    /* ===================== 1. Slant range, altitude and frequency ===================== */
    const r1 = document.getElementById('sonar-geometry-sim');
    if (r1) (function () {
        r1.classList.add('sn-sim', 'sn-wide', 'sn-tight');
        r1.innerHTML = `<div class="sn-panel">
            ${slider('g-f', 'Frequency', 0, 100, 1, 63)}
            <div class="sn-ctl"><span class="sn-label">Range setting (slant range)</span><div class="sn-seg" data-seg="rs"><button type="button" class="sn-segbtn" data-v="75">75 m</button><button type="button" class="sn-segbtn" data-v="150">150 m</button></div></div>
            ${slider('g-h', 'Altitude', 1, 100, 1, 15)}
            <label class="sn-chip"><input type="checkbox" id="g-obj" checked><span>Object on the seabed</span></label>
            ${slider('g-oh', 'Object height', 0.1, 5, 0.1, 1)}
            ${slider('g-or', 'Object range', 5, 140, 5, 50)}
        </div>
        <div class="sn-stage"><canvas></canvas></div>
        <div class="sn-out">${card('class', 'Class')}${card('lam', 'Wavelength')}${card('rg', 'Ground range')}${card('pct', 'Altitude / range')}${card('graz', 'Grazing (far)')}${card('t', 'Two-way time')}${card('pr', 'Max pings/s')}${card('sh', 'Shadow length')}</div>
        <p class="sn-note" data-el="note"></p>`;
        const canvas = r1.querySelector('canvas'); let W = 760, H = 230, Rs = 75;
        const q = id => r1.querySelector('#' + id), out = k => r1.querySelector(`[data-c=${k}]`);
        const freq = v => 10 * Math.pow(100, v / 100);          // 10 kHz ... 1000 kHz (log)
        function draw() {
            const f = freq(+q('g-f').value), h = +q('g-h').value, c = 1500;
            r1.querySelectorAll('[data-seg=rs] .sn-segbtn').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.v === Rs)));
            const showObj = q('g-obj').checked, oh = +q('g-oh').value, orng = +q('g-or').value;
            const lam = c / (f * 1000);
            r1.querySelector('[data-v=g-f]').textContent = fmt(f, 0) + ' kHz';
            r1.querySelector('[data-v=g-h]').textContent = h + ' m';
            r1.querySelector('[data-v=g-oh]').textContent = oh.toFixed(1) + ' m';
            r1.querySelector('[data-v=g-or]').textContent = orng + ' m';
            const valid = h < Rs;
            const Rg = valid ? Math.sqrt(Rs * Rs - h * h) : 0;
            const pct = h / Rs * 100;
            const t = 2 * Rs / c, pr = 1 / t, graz = valid ? Math.asin(h / Rs) * 180 / Math.PI : 90;
            const cls = f >= 250 ? 'Short range' : f >= 50 ? 'Medium range' : 'Long range';
            const typ = f >= 250 ? 250 : f >= 50 ? 1000 : 20000;
            const objOK = showObj && oh < h && orng < Rg;
            const S = objOK ? orng * oh / (h - oh) : 0;          // shadow on the seabed (flat seabed)
            const set = (k, txt, st) => { const e = out(k); e.querySelector('strong').textContent = txt; e.classList.remove('warn', 'ok'); if (st) e.classList.add(st); };
            set('class', cls.replace(' range','') + ' · ' + fmt(f, 0) + ' kHz');
            set('lam', lam >= 0.1 ? (lam * 100).toFixed(1) + ' cm' : (lam * 1000).toFixed(1) + ' mm');
            set('rg', valid ? fmt(Rg) + ' m' : 'h ≥ range!', valid ? '' : 'warn');
            set('pct', pct.toFixed(0) + ' %', pct >= 10 && pct <= 20 ? 'ok' : 'warn');
            set('graz', valid ? graz.toFixed(1) + '°' : '–');
            set('t', (t * 1000).toFixed(0) + ' ms');
            set('pr', pr.toFixed(1));
            set('sh', showObj ? (objOK ? fmt(S, 2) + ' m' : (oh >= h ? 'object taller than the fish' : 'object beyond range')) : 'off', showObj && !objOK ? 'warn' : '');
            let note = pct < 10 ? 'Altitude below 10% of the range: very low grazing angle (long shadows, weaker return).' :
                       pct > 20 ? 'Altitude above 10–20% of the range: the fish is high and the shadows are short.' : 'Altitude inside the usual 10–20% of the range setting.';
            if (Rs > typ) note += ' Range above the typical ' + typ + ' m of this class: the far signal would be too weak.';
            r1.querySelector('[data-el=note]').textContent = note + '';
            // ---- drawing
            const g = setupCanvas(canvas, W, H);
            g.fillStyle = '#dff1fb'; g.fillRect(0, 0, W, H);
            const bottom = H - 30, availH = bottom - 30, half = W / 2 - 34;
            const RgD = Math.max(Rg, 1);
            const sx = half / RgD, hMax = availH * 0.85;
            let hp = h * sx, ex = 1;
            if (hp < hMax * 0.4) { ex = Math.min(25, hMax * 0.4 / hp); hp *= ex; } else if (hp > hMax) { hp = hMax; }
            const k = hp / h; const cx = W / 2, fy = bottom - hp;
            g.fillStyle = '#e2cf9e'; g.fillRect(0, bottom, W, H - bottom);
            g.strokeStyle = '#8a7d5a'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, bottom); g.lineTo(W, bottom); g.stroke();
            // swath edges
            const xs = Rg * sx;
            [-1, 1].forEach(sd => {
                g.fillStyle = 'rgba(0,180,216,.16)'; g.beginPath(); g.moveTo(cx, fy); g.lineTo(cx + sd * xs, bottom); g.lineTo(cx + sd * xs * 0.12, bottom); g.closePath(); g.fill();
                g.strokeStyle = '#0056b3'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx, fy); g.lineTo(cx + sd * xs, bottom); g.stroke();
            });
            // nadir (water column) line
            g.setLineDash([4, 3]); g.strokeStyle = '#555'; g.beginPath(); g.moveTo(cx, fy); g.lineTo(cx, bottom); g.stroke(); g.setLineDash([]);
            g.fillStyle = '#333'; g.font = FONT; g.textAlign = 'left'; g.fillText('h = ' + fmt(h) + ' m', cx + 6, (fy + bottom) / 2 + 4);
            // object and shadow (right side)
            if (objOK) {
                const ox = cx + orng * sx, ohp = oh * k, sh = S * sx;
                g.fillStyle = '#555'; g.fillRect(ox - 6, bottom - ohp, 12, ohp);
                g.strokeStyle = '#c2410c'; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(cx, fy); g.lineTo(ox + 6, bottom - ohp); g.lineTo(ox + 6 + sh, bottom); g.stroke(); g.setLineDash([]);
                g.fillStyle = 'rgba(40,40,40,.55)'; g.fillRect(ox + 6, bottom, Math.max(2, sh), 7);
                g.fillStyle = '#c2410c'; g.fillText('shadow', ox + 6, bottom + 22);
            }
            // fish
            g.fillStyle = '#e8590c'; g.beginPath(); g.ellipse(cx, fy, 14, 6, 0, 0, 2 * Math.PI); g.fill();
            // labels
            const rx = cx + xs * 0.5, ry = (fy + bottom) / 2;
            g.fillStyle = '#0056b3'; g.font = 'bold 12px Roboto, Arial, sans-serif';
            g.save(); g.translate(rx, ry - 6); g.rotate(Math.atan2(bottom - fy, xs)); g.textAlign = 'center'; g.fillText('slant range ' + Rs + ' m', 0, 0); g.restore();
            g.font = FONT; g.fillStyle = '#333'; g.textAlign = 'center'; g.fillText('ground range ' + fmt(Rg) + ' m', cx + xs * 0.5, bottom + 24);
            arrow(g, cx, bottom + 8, cx + xs, bottom + 8, '#333');
            g.textAlign = 'left'; g.fillStyle = '#666'; g.fillText('Port and starboard are symmetrical' + (ex > 1.05 ? ' · vertical scale ×' + ex.toFixed(0) : ''), 10, 18);
        }
        const ro = () => { W = Math.max(300, r1.querySelector('.sn-stage').clientWidth); H = W < 520 ? 190 : 200; draw(); };
        r1.querySelectorAll('[data-seg=rs] .sn-segbtn').forEach(b => b.addEventListener('click', () => { Rs = +b.dataset.v; draw(); }));
        r1.querySelectorAll('input').forEach(i => i.addEventListener('input', draw));
        if (window.ResizeObserver) new ResizeObserver(ro).observe(r1.querySelector('.sn-stage')); else window.addEventListener('resize', ro);
        ro();
    })();

    /* ===================== 2. Number of elements and beamwidth ===================== */
    const r2 = document.getElementById('sonar-beam-sim');
    if (r2) (function () {
        r2.classList.add('sn-sim', 'sn-wide', 'sn-tight');
        r2.innerHTML = `<div class="sn-panel">
            ${slider('b-n', 'Elements (N)', 1, 64, 1, 8)}
            ${slider('b-d', 'Element length (D)', 10, 100, 1, 33)}
            ${slider('b-f', 'Frequency', 50, 1000, 10, 300)}
            ${slider('b-r', 'Range to target (R)', 5, 200, 1, 50)}
        </div>
        <div class="sn-stage"><canvas class="plan"></canvas></div>
        <p class="sn-note">Adding elements narrows the beam only through the total length: double the length and the beam is half as wide. A synthetic aperture reaches the same result with the motion of the vehicle. Beamwidth is the nominal λ / L.</p>`;
        const plan = r2.querySelector('.plan'); let W = 760;
        const q = id => r2.querySelector('#' + id), out = k => r2.querySelector(`[data-c=${k}]`);
        const len = m => m >= 1 ? (m >= 100 ? m.toFixed(0) : m.toFixed(m >= 10 ? 1 : 2)) + ' m' : m >= 0.01 ? (m * 100).toFixed(m >= 0.1 ? 1 : 2) + ' cm' : (m * 1000).toFixed(1) + ' mm';
        const sinc = x => Math.abs(x) < 1e-9 ? 1 : Math.sin(x) / x;
        function draw() {
            const N = +q('b-n').value, D = +q('b-d').value / 1000, f = +q('b-f').value * 1000, R = +q('b-r').value, c = 1500;
            const lam = c / f, L = N * D, bw = lam / L, bwDeg = bw * 180 / Math.PI, fp = R * bw, el = lam / D;
            r2.querySelector('[data-v=b-n]').textContent = N;
            r2.querySelector('[data-v=b-d]').textContent = Math.round(D * 1000) + ' mm';
            r2.querySelector('[data-v=b-f]').textContent = Math.round(f / 1000) + ' kHz';
            r2.querySelector('[data-v=b-r]').textContent = R + ' m';
            // ---- plan view
            const boxH = (W < 520 ? 4 : 2) * 42 + 8, h1 = (W < 520 ? 190 : 210) + boxH, g = setupCanvas(plan, W, h1);
            g.fillStyle = '#eef6fb'; g.fillRect(0, 0, W, h1);
            const ph = h1 - boxH, x0 = 70, x1 = W - 24, cy = ph / 2 + 4, axisY = ph - 24;
            g.fillStyle = '#e8d8ad'; g.fillRect(x1 - 6, 8, 6, ph - 40);
            // axis
            g.strokeStyle = '#999'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, axisY); g.lineTo(x1, axisY); g.stroke();
            g.fillStyle = '#555'; g.font = FONT; g.textAlign = 'center';
            [0, 0.25, 0.5, 0.75, 1].forEach(t => { const x = x0 + t * (x1 - x0); g.beginPath(); g.moveTo(x, axisY); g.lineTo(x, axisY + 4); g.stroke(); g.fillText(Math.round(R * t) + ' m', x, axisY + 17); });
            // beam cone, cross-range exaggerated
            const halfPx = ph / 2 - 34; const arrPx = Math.min(halfPx * 2, 28 + Math.log2(1 + L) * 26);
            let kx = (halfPx * 0.9) / Math.max(fp / 2, 1e-6); const xr = (x1 - x0);
            // scale cross-range so the footprint is visible but never exceeds the canvas
            const exag = Math.min(kx / (xr / R), 4000); const kk = Math.max(1, exag);
            const fpPx = Math.min(halfPx * 1.8, fp * (xr / R) * kk);
            g.fillStyle = 'rgba(0,180,216,.22)'; g.strokeStyle = '#0056b3'; g.lineWidth = 1.3;
            g.beginPath(); g.moveTo(x0, cy - arrPx / 2 * 0.15); g.lineTo(x1, cy - fpPx / 2); g.lineTo(x1, cy + fpPx / 2); g.lineTo(x0, cy + arrPx / 2 * 0.15); g.closePath(); g.fill(); g.stroke();
            // array (drawn larger than scale)
            const ew = Math.max(2, arrPx / N);
            for (let i = 0; i < N; i++) { g.fillStyle = i % 2 ? '#1f6fc5' : '#0056b3'; g.fillRect(x0 - 14, cy - arrPx / 2 + i * arrPx / N, 12, Math.max(1.5, arrPx / N - (ew > 5 ? 1.5 : 0.4))); }
            g.fillStyle = '#222'; g.textAlign = 'right'; g.fillText('Array', x0 - 20, cy - arrPx / 2 - 6);
            g.textAlign = 'left'; g.fillText('N = ' + N + ', L = ' + len(L), 8, cy + arrPx / 2 + 16);
            // footprint bracket
            arrow(g, x1 + 0, cy - fpPx / 2 - 4, x1 + 0, cy + fpPx / 2 + 4, '#c2410c');
            g.fillStyle = '#c2410c'; g.textAlign = 'right'; g.fillText('footprint ' + len(fp) + ' at ' + R + ' m', x1 - 10, Math.max(14, cy - fpPx / 2 - 8));
            g.fillStyle = '#666'; g.textAlign = 'left'; g.fillText('Plan view · cross-range scale exaggerated ×' + (kk >= 10 ? kk.toFixed(0) : kk.toFixed(1)) + ' · array drawn larger than scale', 8, 16);
            // ---- results boxes inside the image
            const items = [['Wavelength λ', len(lam)], ['Array length L = N×D', len(L)], ['Beamwidth ≈ λ/L', (bwDeg >= 10 ? bwDeg.toFixed(0) : bwDeg.toFixed(2)) + '°'], ['Footprint at R', len(fp)],
                ['Single element ≈ λ/D', (el * 180 / Math.PI).toFixed(1) + '°'], ['Synthetic length at R', len(R * lam / D)], ['SAS resolution D/2', len(D / 2)], ['Length needed (D/2 res.)', len(R * lam / (D / 2))]];
            const cols = W < 520 ? 2 : 4, bwid = (W - 16 - (cols - 1) * 6) / cols, bh = 36, rows = Math.ceil(items.length / cols), by = h1 - 6 - rows * (bh + 6) + 6;
            items.forEach((it, i) => { const x = 8 + (i % cols) * (bwid + 6), y = by + Math.floor(i / cols) * (bh + 6);
                g.fillStyle = 'rgba(255,255,255,.94)'; g.fillRect(x, y, bwid, bh); g.fillStyle = '#00b4d8'; g.fillRect(x, y, 3, bh); g.strokeStyle = '#d5dee8'; g.lineWidth = 1; g.strokeRect(x + .5, y + .5, bwid - 1, bh - 1);
                g.textAlign = 'left'; g.fillStyle = '#666'; g.font = '11px Roboto, Arial, sans-serif'; g.fillText(it[0], x + 9, y + 14); g.fillStyle = '#0056b3'; g.font = 'bold 14px Roboto, Arial, sans-serif'; g.fillText(it[1], x + 9, y + 30); });
        }
        const ro = () => { W = Math.max(300, r2.querySelector('.sn-stage').clientWidth); draw(); };
        r2.querySelectorAll('input').forEach(i => i.addEventListener('input', draw));
        if (window.ResizeObserver) new ResizeObserver(ro).observe(r2.querySelector('.sn-stage')); else window.addEventListener('resize', ro);
        ro();
    })();
})();
