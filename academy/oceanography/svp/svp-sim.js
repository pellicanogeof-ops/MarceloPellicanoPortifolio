/* Interactive sound velocity profile: Tropic or Pole, with a draggable dot. Plain JS + canvas, no libraries.
   Sound speed from the Mackenzie (1981) nine-term equation, using schematic temperature and salinity profiles. */
(function () {
    'use strict';
    const root = document.getElementById('svp-profile-sim'); if (!root) return;
    root.classList.add('sn-sim', 'sn-wide', 'sn-tight');
    // schematic profiles (typical values, general knowledge): depth m, temperature C, salinity
    const DEP = [0, 50, 100, 150, 200, 300, 400, 500, 700, 1000, 1500, 2000, 3000, 4000];
    const REG = {
        tropic: { name: 'Tropic', col: '#e8590c', T: [28, 27.6, 24.5, 20, 16.5, 12.5, 10, 8.5, 6.2, 4.5, 3.4, 2.6, 1.9, 1.6], S: [35, 35.1, 35.2, 35.2, 35.1, 34.9, 34.8, 34.7, 34.6, 34.6, 34.7, 34.75, 34.8, 34.8],
            layers: [[0, 70, 'Mixed layer'], [70, 900, 'Thermocline'], [900, 4000, 'Deep layer']] },
        pole: { name: 'Pole', col: '#0056b3', T: [-1.7, -1.7, -1.6, -1.2, -0.2, 0.7, 0.6, 0.4, 0.2, -0.3, -0.7, -0.8, -0.85, -0.85], S: [32, 33, 34, 34.4, 34.6, 34.85, 34.9, 34.9, 34.9, 34.93, 34.95, 34.95, 34.95, 34.95],
            layers: [[0, 70, 'Cold mixed layer'], [70, 800, 'Halocline and warm layer'], [800, 4000, 'Deep layer']] }
    };
    // monotone cubic interpolation (Fritsch-Carlson)
    function mono(xs, ys) {
        const n = xs.length, d = [], m = [];
        for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
        m[0] = d[0]; m[n - 1] = d[n - 2];
        for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
        for (let i = 0; i < n - 1; i++) { if (d[i] === 0) { m[i] = m[i + 1] = 0; } else { const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b; if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; } } }
        return z => { let i = n - 2; for (let k = 0; k < n - 1; k++) if (z <= xs[k + 1]) { i = k; break; } const h = xs[i + 1] - xs[i], t = Math.min(1, Math.max(0, (z - xs[i]) / h)), t2 = t * t, t3 = t2 * t;
            return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1]; };
    }
    const mack = (T, S, D) => 1448.96 + 4.591 * T - 5.304e-2 * T * T + 2.374e-4 * T ** 3 + 1.340 * (S - 35) + 1.630e-2 * D + 1.675e-7 * D * D - 1.025e-2 * T * (S - 35) - 7.139e-13 * T * D ** 3;
    Object.values(REG).forEach(r => { r.fT = mono(DEP, r.T); r.fS = mono(DEP, r.S); r.at = z => { const T = r.fT(z), S = r.fS(z); return { T, S, c: mack(T, S, z) }; }; });
    const slider = (id, label, min, max, step, val) => `<div class="sn-ctl"><label class="sn-label" for="${id}">${label}<b data-v="${id}"></b></label><input class="sn-slider" id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${val}"></div>`;
    const card = (k, label) => `<div class="sn-card" data-c="${k}"><small>${label}</small><strong>–</strong></div>`;
    root.innerHTML = `<div class="sn-panel">
        <div class="sn-ctl"><span class="sn-label">Place</span><div class="sn-seg" data-seg="reg"><button type="button" class="sn-segbtn" data-v="tropic" aria-pressed="true">Tropic</button><button type="button" class="sn-segbtn" data-v="pole" aria-pressed="false">Pole</button></div></div>
        <div class="sn-ctl"><span class="sn-label">Depth range</span><div class="sn-seg" data-seg="zoom"><button type="button" class="sn-segbtn" data-v="1000" aria-pressed="false">0–1000 m</button><button type="button" class="sn-segbtn" data-v="4000" aria-pressed="true">0–4000 m</button></div></div>
        ${slider('v-d', 'Depth of the dot', 0, 4000, 5, 600)}
        <label class="sn-chip"><input type="checkbox" id="v-cmp"><span>Show the other place</span></label>
    </div>
    <div class="svp-two"><div class="sn-stage"><canvas tabindex="0" class="sn-click" role="slider" aria-label="Depth of the dot on the sound velocity profile; use the up and down arrow keys"></canvas></div>
    <div class="sn-out svp-cards">${card('layer', 'Layer')}${card('d', 'Depth')}${card('c', 'Sound velocity')}${card('T', 'Temperature')}${card('S', 'Salinity')}${card('diff', 'Vs 1500 m/s')}${card('t', 'Two-way, 1 km')}</div></div>
    <p class="sn-note" data-el="note"></p>`;
    const cv = root.querySelector('canvas'), q = id => root.querySelector('#' + id), out = k => root.querySelector(`[data-c=${k}]`);
    let reg = 'tropic', maxD = 4000, W = 760, H = 460, depth = 600, drag = false;
    const X0 = 64, XR = () => W - 20, TOP = 28, BOT = () => H - 44, CMIN = 1430, CMAX = 1550;
    const xs = c => X0 + (c - CMIN) / (CMAX - CMIN) * (XR() - X0), ys = d => TOP + d / maxD * (BOT() - TOP), dOf = y => (y - TOP) / (BOT() - TOP) * maxD;
    function curve(g, r, col, w, dash, alpha) {
        g.strokeStyle = col; g.lineWidth = w; g.globalAlpha = alpha; g.setLineDash(dash || []); g.beginPath();
        for (let z = 0; z <= maxD; z += maxD / 200) { const c = r.at(z).c; z ? g.lineTo(xs(c), ys(z)) : g.moveTo(xs(c), ys(z)); } g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    }
    function draw() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2); cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
        const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
        const R = REG[reg], O = REG[reg === 'tropic' ? 'pole' : 'tropic']; depth = Math.min(depth, maxD);
        // layer bands
        R.layers.forEach(([a, b, name], i) => { if (a >= maxD) return; const y1 = ys(a), y2 = ys(Math.min(b, maxD)); g.fillStyle = i === 1 ? 'rgba(0,180,216,.10)' : i === 0 ? 'rgba(232,89,12,.06)' : 'rgba(0,86,179,.05)'; g.fillRect(X0, y1, XR() - X0, y2 - y1);
            g.fillStyle = '#6b7885'; g.font = '12px Roboto, Arial, sans-serif'; g.textAlign = 'right'; if (y2 - y1 > 16) g.fillText(name, XR() - 8, y1 + 16); });
        // grid
        g.strokeStyle = '#e6ebf0'; g.fillStyle = '#555'; g.font = '12px Roboto, Arial, sans-serif'; g.lineWidth = 1;
        g.textAlign = 'center'; for (let c = CMIN; c <= CMAX; c += 20) { g.beginPath(); g.moveTo(xs(c), TOP); g.lineTo(xs(c), BOT()); g.stroke(); g.fillText(c, xs(c), BOT() + 16); }
        g.textAlign = 'right'; const st = maxD <= 1000 ? 200 : 500; for (let z = 0; z <= maxD; z += st) { g.beginPath(); g.moveTo(X0, ys(z)); g.lineTo(XR(), ys(z)); g.stroke(); g.fillText(z, X0 - 8, ys(z) + 4); }
        g.fillStyle = '#333'; g.textAlign = 'center'; g.fillText('Sound velocity (m/s)', (X0 + XR()) / 2, H - 8);
        g.save(); g.translate(14, (TOP + BOT()) / 2); g.rotate(-Math.PI / 2); g.fillText('Depth (m)', 0, 0); g.restore();
        g.strokeStyle = '#8a97a6'; g.beginPath(); g.moveTo(X0, TOP); g.lineTo(X0, BOT()); g.lineTo(XR(), BOT()); g.stroke();
        // curves
        if (q('v-cmp').checked) curve(g, O, O.col, 2, [6, 4], 0.55);
        curve(g, R, R.col, 3.2, null, 1);
        // minimum velocity marker
        let zm = 0, cm = 1e9; for (let z = 0; z <= maxD; z += 5) { const c = R.at(z).c; if (c < cm) { cm = c; zm = z; } }
        g.fillStyle = '#fff'; g.strokeStyle = R.col; g.lineWidth = 2; g.beginPath(); g.moveTo(xs(cm), ys(zm) - 7); g.lineTo(xs(cm) + 7, ys(zm)); g.lineTo(xs(cm), ys(zm) + 7); g.lineTo(xs(cm) - 7, ys(zm)); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = R.col; g.textAlign = 'left'; g.font = '12px Roboto, Arial, sans-serif'; if (Math.abs(ys(zm) - ys(depth)) > 26) g.fillText('min ' + cm.toFixed(0) + ' m/s', xs(cm) + 12, ys(zm) + 4);
        // dot
        const p = R.at(depth), px = xs(p.c), py = ys(depth);
        g.setLineDash([4, 3]); g.strokeStyle = '#555'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(X0, py); g.lineTo(px, py); g.lineTo(px, BOT()); g.stroke(); g.setLineDash([]);
        g.fillStyle = '#fff'; g.strokeStyle = '#222'; g.lineWidth = 3; g.beginPath(); g.arc(px, py, 9, 0, 7); g.fill(); g.stroke(); g.fillStyle = R.col; g.beginPath(); g.arc(px, py, 5, 0, 7); g.fill();
        g.fillStyle = '#222'; g.font = 'bold 12px Roboto, Arial, sans-serif'; g.textAlign = 'left'; g.fillText(depth.toFixed(0) + ' m', X0 + 8, py - 7);
        g.textAlign = px > XR() - 90 ? 'right' : 'left'; g.fillText(p.c.toFixed(1) + ' m/s', px > XR() - 90 ? px - 14 : px + 14, py - 12);
        g.fillStyle = '#6b7885'; g.font = '12px Roboto, Arial, sans-serif'; g.textAlign = 'left'; g.fillText('Drag the dot up and down', X0 + 8, BOT() - 10);
        // read-outs
        const lay = R.layers.find(l => depth >= l[0] && depth < l[1]) || R.layers[2], set = (k, t) => out(k).querySelector('strong').textContent = t;
        set('layer', lay[2]); set('d', depth.toFixed(0) + ' m'); set('c', p.c.toFixed(1) + ' m/s'); set('T', p.T.toFixed(1) + ' °C'); set('S', p.S.toFixed(2));
        set('diff', (p.c - 1500 >= 0 ? '+' : '−') + Math.abs(p.c - 1500).toFixed(1) + ' m/s'); set('t', (2000 / p.c * 1000).toFixed(1) + ' ms');
        root.querySelector('[data-v=v-d]').textContent = depth.toFixed(0) + ' m'; q('v-d').value = depth; q('v-d').max = maxD;
        root.querySelectorAll('[data-seg=reg] .sn-segbtn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === reg)));
        root.querySelectorAll('[data-seg=zoom] .sn-segbtn').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.v === maxD)));
        root.querySelector('[data-el=note]').textContent = (reg === 'tropic'
            ? 'Warm surface water makes the velocity high at the top; it falls through the thermocline to a minimum, and then rises again because of the increasing pressure.'
            : 'The surface water is cold, so the velocity is lowest at the surface and mostly increases with depth. A warmer layer below the surface changes the shape.')
            + ' Profiles are schematic: typical temperature and salinity values with the Mackenzie (1981) equation, not a real cast.';
    }
    const ro = () => { W = Math.max(300, root.querySelector('.sn-stage').clientWidth); H = W < 520 ? 340 : 330; draw(); };
    const yPos = e => { const r = cv.getBoundingClientRect(); return e.clientY - r.top; };
    cv.addEventListener('pointerdown', e => { drag = true; cv.setPointerCapture(e.pointerId); depth = Math.max(0, Math.min(maxD, dOf(yPos(e)))); draw(); });
    cv.addEventListener('pointermove', e => { if (!drag) return; depth = Math.max(0, Math.min(maxD, dOf(yPos(e)))); draw(); });
    cv.addEventListener('pointerup', () => { drag = false; }); cv.style.touchAction = 'none';
    cv.addEventListener('keydown', e => { const s = e.shiftKey ? 50 : 10; if (e.key === 'ArrowDown') { depth = Math.min(maxD, depth + s); draw(); e.preventDefault(); } if (e.key === 'ArrowUp') { depth = Math.max(0, depth - s); draw(); e.preventDefault(); } });
    q('v-d').addEventListener('input', () => { depth = +q('v-d').value; draw(); }); q('v-cmp').addEventListener('input', draw);
    root.querySelectorAll('[data-seg=reg] .sn-segbtn').forEach(b => b.addEventListener('click', () => { reg = b.dataset.v; draw(); }));
    root.querySelectorAll('[data-seg=zoom] .sn-segbtn').forEach(b => b.addEventListener('click', () => { maxD = +b.dataset.v; depth = Math.min(depth, maxD); draw(); }));
    if (window.ResizeObserver) new ResizeObserver(ro).observe(root.querySelector('.sn-stage')); else window.addEventListener('resize', ro);
    ro();
})();
