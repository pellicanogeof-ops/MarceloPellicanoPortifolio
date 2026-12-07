/* Interactive acoustic positioning figures: USBL (range + bearing) and LBL (ranges to seabed transponders). Plain JS, no libraries. */
(function () {
    'use strict';
    const ns = 'http://www.w3.org/2000/svg', TX = '#e8590c', RX = '#0056b3';
    const dpr = () => Math.min(window.devicePixelRatio || 1, 2);
    function setup(c, w, h) { const d = dpr(); c.style.width = w + 'px'; c.style.height = h + 'px'; c.width = Math.round(w * d); c.height = Math.round(h * d); const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return g; }
    const slider = (id, label, min, max, step, val) => `<div class="sn-ctl"><label class="sn-label" for="${id}">${label}<b data-v="${id}"></b></label><input class="sn-slider" id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${val}"></div>`;
    const card = (k, label) => `<div class="sn-card" data-c="${k}"><small>${label}</small><strong>–</strong></div>`;
    const seg = (name, items) => `<div class="sn-seg" data-seg="${name}">${items.map(([v, t]) => `<button type="button" class="sn-segbtn" data-v="${v}" aria-pressed="false">${t}</button>`).join('')}</div>`;
    const m = v => Math.abs(v) >= 1000 ? (v / 1000).toFixed(2) + ' km' : (Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(1)) + ' m';
    const FONT = '12px Roboto, Arial, sans-serif';

    const box = (x, y, w, h, label, val, cls) => `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="rgba(255,255,255,.93)" stroke="#d5dee8"/><rect x="${x}" y="${y}" width="4" height="${h}" rx="2" fill="${cls === 'warn' ? '#e8590c' : cls === 'ok' ? '#2b9348' : '#00b4d8'}"/><text x="${x + 12}" y="${y + 14}" font-size="10.5" fill="#666">${label}</text><text x="${x + 12}" y="${y + h - 8}" font-size="14" font-weight="bold" fill="${cls === 'warn' ? '#c2410c' : '#0056b3'}">${val}</text></g>`;
    const arcPath = (cx, cy, r, a0, a1) => `M${(cx + r * Math.cos(a0)).toFixed(1)},${(cy + r * Math.sin(a0)).toFixed(1)} A${r.toFixed(1)},${r.toFixed(1)} 0 0 1 ${(cx + r * Math.cos(a1)).toFixed(1)},${(cy + r * Math.sin(a1)).toFixed(1)}`;

    /* ====================== USBL ====================== */
    const u = document.getElementById('usbl-sim');
    if (u) (function () {
        u.classList.add('sn-sim', 'sn-wide', 'sn-tight');
        const steps = [
            [2.4, '1. Interrogation: the transceiver under the ship transmits an acoustic pulse towards the transponder.'],
            [2.4, '2. Reply: the transponder (beacon) on the vehicle detects the pulse and answers with its own pulse.'],
            [1.0, '3. Detection: the reply reaches the transducers of the array, each at a slightly different moment.'],
            [1.3, '4. Range: the round-trip time gives the slant range, R = c × t / 2.'],
            [1.3, '5. Bearing: the phase difference between the transducers gives the angle to the transponder.'],
            [1.5, '6. Relative position: range and bearing (with the depth) place the vehicle relative to the ship.']];
        u.innerHTML = `<div class="sn-panel">
            <div class="sn-ctl"><span class="sn-label">Vehicle</span>${seg('veh', [['rov', 'ROV'], ['auv', 'AUV']])}</div>
            ${slider('u-th', 'Bearing angle (from vertical)', 0, 75, 1, 35)}
            ${slider('u-d', 'Depth of the vehicle', 10, 3000, 10, 400)}
            ${slider('u-az', 'Azimuth (from the ship)', 0, 359, 1, 60)}
            ${slider('u-c', 'Sound speed', 1450, 1550, 1, 1500)}
            <div class="sn-actions"><button type="button" class="button button-primary" data-act="play">▶ Start the sequence</button></div>
        </div>
        <div class="sn-stage"><svg class="sn-svg" viewBox="0 0 800 440" role="img" aria-label="Interactive USBL: ship with transceiver, vehicle with transponder, slant range, bearing angle, plan view and results"><g data-el="scene"></g></svg></div>`;
        const g = u.querySelector('[data-el=scene]'), cap = { innerHTML: '' };
        const q = id => u.querySelector('#' + id), out = k => u.querySelector(`[data-c=${k}]`);
        let veh = 'rov', run = null, raf = null, W = 760;
        function geom() {
            const th = +q('u-th').value * Math.PI / 180, D = +q('u-d').value, az = +q('u-az').value * Math.PI / 180, c = +q('u-c').value;
            const H = D * Math.tan(th), R = D / Math.cos(th), t = 2 * R / c;
            const O = { x: 120, y: 127 }, k = Math.min(420 / Math.max(H, 1), 235 / D);
            const V = { x: O.x + H * k, y: O.y + D * k };
            return { th, D, az, c, H, R, t, O, V, k };
        }
        function vehicleSvg(V, hi) {
            const col = hi ? RX : '#222', fill = hi ? '#dbe9f9' : '#fff';
            let s = veh === 'rov'
                ? `<g transform="translate(${V.x},${V.y})"><rect x="-22" y="-10" width="44" height="20" rx="3" fill="#f2b705" stroke="#333" stroke-width="1.5"/><circle cx="-14" cy="14" r="5" fill="#555"/><circle cx="14" cy="14" r="5" fill="#555"/><rect x="-26" y="-4" width="4" height="8" fill="#555"/><rect x="22" y="-4" width="4" height="8" fill="#555"/>`
                : `<g transform="translate(${V.x},${V.y})"><ellipse cx="0" cy="0" rx="32" ry="10" fill="#c8180c" stroke="#7a0c05" stroke-width="1.5"/><polygon points="30,0 40,-7 40,7" fill="#a31309"/><rect x="-6" y="-17" width="2.5" height="8" fill="#444"/>`;
            s += `<circle cx="0" cy="-16" r="6" fill="${fill}" stroke="${col}" stroke-width="${hi ? 3.5 : 2}"/><text x="0" y="-26" font-size="11" font-weight="bold" fill="#333" text-anchor="middle">Transponder</text></g>`;
            return s;
        }
        function render() {
            const G = geom(), { O, V } = G; const i = run ? run.i : 5, pr = run ? Math.min(1, run.t / steps[run.i][0]) : 1;
            const phi = Math.atan2(V.y - O.y, V.x - O.x), L = Math.hypot(V.x - O.x, V.y - O.y);
            let s = `<rect y="90" width="800" height="350" fill="#e6f4fb"/><path d="M0,90 q20,-8 40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0" fill="none" stroke="#00b4d8" stroke-width="2.5"/>
              <rect y="428" width="800" height="12" fill="#cfc4a6"/>`;
            // ship
            s += `<g data-click="tc" style="cursor:pointer"><polygon points="${O.x - 70},68 ${O.x + 70},68 ${O.x + 54},92 ${O.x - 54},92" fill="#fff" stroke="#333" stroke-width="2"/><rect x="${O.x - 20}" y="48" width="34" height="20" fill="#fff" stroke="#333" stroke-width="2"/>
              <line x1="${O.x}" y1="92" x2="${O.x}" y2="122" stroke="#333" stroke-width="3"/>
              <rect x="${O.x - 14}" y="122" width="28" height="10" fill="${(i === 0 && run) ? TX : (i === 2 && run) ? RX : '#fff'}" stroke="${(i === 0 && run) ? TX : (i === 2 && run) ? RX : '#333'}" stroke-width="2.5"/>
              <text x="${O.x - 78}" y="122" font-size="11" font-weight="bold" fill="#333" text-anchor="start">Transceiver</text></g>`;
            // measured geometry
            const showR = i >= 3, showA = i >= 4, showP = i >= 5;
            if (showP) s += `<line x1="${O.x}" y1="${O.y}" x2="${O.x}" y2="${V.y}" stroke="#555" stroke-width="1.5" stroke-dasharray="5 4"/><line x1="${O.x}" y1="${V.y}" x2="${V.x}" y2="${V.y}" stroke="#555" stroke-width="1.5" stroke-dasharray="5 4"/>
               <text x="${O.x + 6}" y="${(O.y + V.y) / 2}" font-size="12" fill="#333">depth ${m(G.D)}</text><text x="${(O.x + V.x) / 2}" y="${V.y + 18}" font-size="12" fill="#333" text-anchor="middle">horizontal ${m(G.H)}</text>`;
            if (showR) { const f = (i === 3 && run) ? pr : 1; s += `<line x1="${O.x}" y1="${O.y}" x2="${O.x + (V.x - O.x) * f}" y2="${O.y + (V.y - O.y) * f}" stroke="${RX}" stroke-width="3"/>`;
                if (f > 0.5) s += `<text x="${(O.x + V.x) / 2 + 12}" y="${(O.y + V.y) / 2 - 8}" font-size="13" font-weight="bold" fill="${RX}" transform="rotate(${(phi * 180 / Math.PI).toFixed(1)} ${(O.x + V.x) / 2 + 12} ${(O.y + V.y) / 2 - 8})">R = c·t/2 = ${m(G.R)}</text>`; }
            if (showA) { const f = (i === 4 && run) ? pr : 1, r = Math.min(70, L * 0.5), a0 = Math.PI / 2, a1 = a0 - (Math.PI / 2 - phi) * f;
                s += `<line x1="${O.x}" y1="${O.y}" x2="${O.x}" y2="${O.y + Math.min(120, L * 0.6)}" stroke="#777" stroke-width="1" stroke-dasharray="3 3"/>`;
                s += `<path d="M${O.x + r * Math.cos(a0)},${O.y + r * Math.sin(a0)} A${r},${r} 0 0 0 ${O.x + r * Math.cos(a1)},${O.y + r * Math.sin(a1)}" fill="none" stroke="${TX}" stroke-width="3"/>`;
                if (f > 0.5) s += `<text x="${O.x + (r + 12) * Math.cos((a0 + a1) / 2)}" y="${O.y + (r + 12) * Math.sin((a0 + a1) / 2) + 4}" font-size="13" font-weight="bold" fill="${TX}">θ = ${(G.th * 180 / Math.PI).toFixed(0)}°</text>`; }
            // pulses
            if (run && i === 0) [0, 1, 2].forEach(n => { const f = pr - n * 0.14; if (f > 0 && f <= 1) s += `<path d="${arcPath(O.x, O.y, 8 + f * (L - 8), phi - 0.16, phi + 0.16)}" fill="none" stroke="${TX}" stroke-width="4" stroke-linecap="round"/>`; });
            if (run && i === 1) [0, 1, 2].forEach(n => { const f = pr - n * 0.14; if (f > 0 && f <= 1) s += `<path d="${arcPath(V.x, V.y - 8, 8 + f * (L - 8), phi + Math.PI - 0.5, phi + Math.PI + 0.5)}" fill="none" stroke="${RX}" stroke-width="4" stroke-linecap="round"/>`; });
            s += `<g data-click="tp" style="cursor:pointer">${vehicleSvg({ x: V.x, y: V.y }, run && i === 1)}</g>`;
            if (showP) s += `<circle cx="${V.x}" cy="${V.y - 16}" r="14" fill="none" stroke="${RX}" stroke-width="2" opacity=".6"/>`;
            // plan view inset (upper right) and results (bottom)
            const E = G.H * Math.sin(G.az), Nn = G.H * Math.cos(G.az);
            const pcx = 700, pcy = 100, Rm = Math.max(G.H, 10) * 1.25, S = 56 / Rm;
            s += `<g><rect x="610" y="8" width="182" height="168" rx="6" fill="rgba(255,255,255,.93)" stroke="#d5dee8"/><text x="618" y="23" font-size="11" font-weight="bold" fill="#666">Plan view</text>`;
            [0.5, 1].forEach(t => { s += `<circle cx="${pcx}" cy="${pcy}" r="${Rm * t * S}" fill="none" stroke="#dde4ec"/>`; });
            s += `<line x1="${pcx - 62}" y1="${pcy}" x2="${pcx + 62}" y2="${pcy}" stroke="#cfd6de"/><line x1="${pcx}" y1="${pcy - 62}" x2="${pcx}" y2="${pcy + 62}" stroke="#cfd6de"/><text x="${pcx}" y="37" font-size="10" text-anchor="middle" fill="#333">N</text><text x="${pcx + 66}" y="${pcy + 4}" font-size="10" fill="#333">E</text>`;
            s += `<circle cx="${pcx}" cy="${pcy}" r="5" fill="${TX}"/>`;
            if (showP) { const px = pcx + E * S, py = pcy - Nn * S; s += `<line x1="${pcx}" y1="${pcy}" x2="${px}" y2="${py}" stroke="${RX}" stroke-width="2"/><circle cx="${px}" cy="${py}" r="6" fill="${RX}"/><text x="700" y="170" font-size="10.5" text-anchor="middle" fill="#333">E ${m(E)} · N ${m(Nn)}</text>`; }
            else s += `<text x="700" y="170" font-size="10" text-anchor="middle" fill="#888">position after the sequence</text>`;
            s += `</g>`;
            const bw = 150, by = 388;
            s += box(8, by, bw, 38, 'Slant range R = D / cos θ', m(G.R)) + box(8 + 160, by, bw, 38, 'Horizontal D · tan θ', m(G.H)) + box(8 + 320, by, bw, 38, 'Two-way time', (G.t * 1000).toFixed(0) + ' ms') + box(8 + 480, by, 150, 38, 'East offset', m(E)) + box(8 + 640, by, 144, 38, 'North offset', m(Nn));
            g.innerHTML = s;
            g.querySelector('[data-click=tc]').addEventListener('click', () => begin(0));
            g.querySelector('[data-click=tp]').addEventListener('click', () => begin(1));
            u.querySelector('[data-v=u-th]').textContent = (G.th * 180 / Math.PI).toFixed(0) + '°'; u.querySelector('[data-v=u-d]').textContent = m(G.D);
            u.querySelector('[data-v=u-az]').textContent = (G.az * 180 / Math.PI).toFixed(0) + '°'; u.querySelector('[data-v=u-c]').textContent = G.c + ' m/s';
            u.querySelectorAll('[data-seg=veh] .sn-segbtn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === veh)));
        }
        function begin(i) { run = { i, t: 0, last: performance.now() }; cap.innerHTML = steps[i][1]; if (!raf) raf = requestAnimationFrame(tick); }
        function tick(ts) {
            raf = null; if (!run) return; run.t += Math.min(0.05, (ts - run.last) / 1000); run.last = ts;
            if (run.t >= steps[run.i][0]) { if (run.i === steps.length - 1) { run = null; cap.innerHTML = steps[5][1] + ' Change the settings to see the effect.'; u.querySelector('[data-act=play]').textContent = '↻ Replay'; render(); return; } run.i++; run.t = 0; cap.innerHTML = steps[run.i][1]; }
            render(); raf = requestAnimationFrame(tick);
        }
        u.querySelector('[data-act=play]').addEventListener('click', () => begin(0));
        u.querySelectorAll('input[type=range]').forEach(i => i.addEventListener('input', () => { if (!run) render(); }));
        u.querySelectorAll('[data-seg=veh] .sn-segbtn').forEach(b => b.addEventListener('click', () => { veh = b.dataset.v; if (!run) render(); }));
        const ro = () => { render(); };
        if (window.ResizeObserver) new ResizeObserver(ro).observe(u.querySelector('.sn-stage')); else window.addEventListener('resize', ro);
        ro();
    })();

    /* ====================== LBL ====================== */
    const l = document.getElementById('lbl-sim');
    if (l) (function () {
        l.classList.add('sn-sim', 'sn-wide', 'sn-tight', 'sn-lbl');
        const COL = ['#d9480f', '#2b8a3e', '#7048e8', '#c2255c', '#0b7285', '#a67c00'];
        const steps = [
            [2.2, '1. Interrogation: the transceiver on the vehicle sends one pulse that reaches every transponder.'],
            [2.6, '2. Replies: each transponder answers with its own code. The far ones answer later, so the replies arrive at different times.'],
            [1.6, '3. Ranges: each two-way time is converted into a range, R = c × t / 2. The differences between the times are caused by the different distances.'],
            [1.8, '4. Position: the ranges are combined (trilateration, with the depth from the pressure sensor) to calculate the vehicle position.']];
        l.innerHTML = `<div class="sn-panel">
            <div class="sn-ctl"><span class="sn-label">Transponders</span>${seg('n', [['3', '3'], ['4', '4'], ['5', '5'], ['6', '6']])}</div>
            ${slider('l-b', 'Array size', 200, 3000, 50, 1000)}
            ${slider('l-w', 'Water depth', 100, 3000, 50, 500)}
            ${slider('l-z', 'Vehicle depth', 10, 2990, 10, 250)}
            ${slider('l-x', 'Vehicle X (east)', -50, 50, 1, 12)}
            ${slider('l-y', 'Vehicle Y (north)', -50, 50, 1, -8)}
            ${slider('l-e', 'Sound speed error', -1.5, 1.5, 0.1, 0)}
            <div class="sn-actions"><button type="button" class="button button-primary" data-act="play">▶ Start the sequence</button></div>
        </div>
        <div class="sn-stage"><svg class="sn-svg" viewBox="0 0 800 420" role="img" aria-label="Interactive LBL: vehicle in mid-water ranging to transponders on the seabed, with ranges, plan view and results"><g data-el="scene"></g></svg></div>`;
        const g = l.querySelector('[data-el=scene]'), cap = { innerHTML: '' };
        const q = id => l.querySelector('#' + id), out = k => l.querySelector(`[data-c=${k}]`);
        const C = 1500; let N = 4, run = null, raf = null, W = 760;
        function model() {
            const B = +q('l-b').value, Wd = +q('l-w').value; let z = Math.min(+q('l-z').value, Wd - 10);
            const x = +q('l-x').value / 100 * B, y = +q('l-y').value / 100 * B, e = +q('l-e').value / 100;
            const T = []; for (let i = 0; i < N; i++) { const a = Math.PI / 4 + i * 2 * Math.PI / N + (N === 4 ? 0 : 0.3); T.push({ x: B / 2 * Math.cos(a), y: B / 2 * Math.sin(a), z: Wd }); }
            const R = T.map(t => Math.sqrt((t.x - x) ** 2 + (t.y - y) ** 2 + (t.z - z) ** 2)), tt = R.map(r => 2 * r / C);
            const Rm = R.map(r => r * (1 + e));                         // ranges calculated with the wrong sound speed
            let ex = 0, ey = 0;                                           // Gauss-Newton, depth known
            for (let it = 0; it < 30; it++) { let a = 0, b = 0, c = 0, d1 = 0, d2 = 0;
                T.forEach((t, i) => { const dz = t.z - z, hr = Math.sqrt(Math.max(Rm[i] ** 2 - dz * dz, 1)), dx = ex - t.x, dy = ey - t.y, r = Math.hypot(dx, dy) || 1e-6, res = r - hr, jx = dx / r, jy = dy / r;
                    a += jx * jx; b += jx * jy; c += jy * jy; d1 += jx * res; d2 += jy * res; });
                const det = a * c - b * b || 1e-9; ex -= (c * d1 - b * d2) / det; ey -= (a * d2 - b * d1) / det; }
            return { B, Wd, z, x, y, e, T, R, tt, Rm, ex, ey };
        }
        function proj(M) {
            const k = 330 / M.B, ky = 190 / M.Wd, cx = 400, top = 62;
            return (p) => ({ x: cx + (p.x - p.y * 0.55) * k, y: top + p.z * ky + 0 + (p.y * 0.30 + 0) * k + 0 });
        }
        function render() {
            const M = model(), P = proj(M), i = run ? run.i : 3, pr = run ? Math.min(1, run.t / steps[run.i][0]) : 1;
            const V = P({ x: M.x, y: M.y, z: M.z }), Ts = M.T.map(t => P(t)), Rmax = Math.max(...M.R);
            let s = `<rect y="30" width="800" height="390" fill="#e6f4fb"/><path d="M0,30 q20,-8 40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0" fill="none" stroke="#00b4d8" stroke-width="2.5"/>`;
            const ex = Ts.map(t => t.x), ey = Ts.map(t => t.y), x0 = Math.min(...ex) - 70, x1 = Math.max(...ex) + 70, y0 = Math.min(...ey) + 18, y1 = Math.max(...ey) + 40;
            s += `<polygon points="${x0},${y1} ${x0 + 30},${y0 + 4} ${x1 - 30},${y0 + 4} ${x1},${y1}" fill="#d9c895" stroke="#8a7d5a" stroke-width="2"/>`;
            // lines
            Ts.forEach((t, n) => { const col = COL[n];
                if (i >= 2) s += `<line x1="${V.x}" y1="${V.y}" x2="${t.x}" y2="${t.y}" stroke="${col}" stroke-width="2.5"/>`;
                else s += `<line x1="${V.x}" y1="${V.y}" x2="${t.x}" y2="${t.y}" stroke="#8aa" stroke-width="1" stroke-dasharray="4 4" opacity=".6"/>`; });
            // pulses
            if (run && (i === 0 || i === 1)) Ts.forEach((t, n) => {
                const f = i === 0 ? Math.min(1, pr * Rmax / M.R[n]) : Math.max(0, 1 - Math.min(1, pr * Rmax / M.R[n])) ; // returning: 1 -> 0 along V->T
                const x = V.x + (t.x - V.x) * f, y = V.y + (t.y - V.y) * f, col = i === 0 ? TX : COL[n];
                s += `<circle cx="${x}" cy="${y}" r="7" fill="${col}" stroke="#fff" stroke-width="2"/>`;
                if (i === 0) s += `<circle cx="${V.x}" cy="${V.y}" r="${10 + pr * 90}" fill="none" stroke="${TX}" stroke-width="2" opacity="${(1 - pr) * 0.6}"/>`; });
            // transponders
            Ts.forEach((t, n) => { const hi = run && ((i === 1 && pr * Rmax >= M.R[n]) || (i === 1 && pr >= 0)) && i === 1 && pr * Rmax >= 0.0; const act = i === 1 && run && (1 - Math.min(1, pr * Rmax / M.R[n])) < 1;
                s += `<g data-click="t${n}" style="cursor:pointer"><rect x="${t.x - 9}" y="${t.y - 22}" width="18" height="22" rx="3" fill="${act ? COL[n] : '#fff'}" stroke="${COL[n]}" stroke-width="3"/><text x="${t.x}" y="${t.y + 14}" font-size="12" font-weight="bold" fill="${COL[n]}" text-anchor="middle">T${n + 1}</text></g>`;
                if (i >= 2) s += `<text x="${(V.x + t.x) / 2 + 8}" y="${(V.y + t.y) / 2}" font-size="12" font-weight="bold" fill="${COL[n]}">R${n + 1} = ${m(M.R[n])}</text>`; });
            // vehicle
            s += `<g data-click="v"><ellipse cx="${V.x}" cy="${V.y}" rx="30" ry="10" fill="#c8180c" stroke="#7a0c05" stroke-width="1.5"/><polygon points="${V.x + 28},${V.y} ${V.x + 38},${V.y - 7} ${V.x + 38},${V.y + 7}" fill="#a31309"/><rect x="${V.x - 10}" y="${V.y - 17}" width="20" height="8" fill="#fff" stroke="${(i === 0 && run) ? TX : '#333'}" stroke-width="${(i === 0 && run) ? 4 : 2}"/><text x="${V.x}" y="${V.y - 24}" font-size="11" font-weight="bold" fill="#333" text-anchor="middle">Transceiver</text></g>`;
            if (i >= 3) s += `<circle cx="${V.x}" cy="${V.y}" r="26" fill="none" stroke="${RX}" stroke-width="2.5" opacity=".7"/>`;
            const err = Math.hypot(M.ex - M.x, M.ey - M.y), done = i >= 3;
            // ranges / times table (top left)
            s += `<g font-size="11"><rect x="8" y="38" width="236" height="${22 + N * 15}" rx="5" fill="rgba(255,255,255,.93)" stroke="#d5dee8"/><text x="28" y="52" font-weight="bold" fill="#666">T</text><text x="54" y="52" font-weight="bold" fill="#666">Range</text><text x="108" y="52" font-weight="bold" fill="#666">t</text><text x="166" y="52" font-weight="bold" fill="#666">Δt from T1</text>`;
            M.R.forEach((r, n) => { const y = 67 + n * 15; s += `<circle cx="18" cy="${y - 4}" r="4" fill="${COL[n]}"/><text x="28" y="${y}" fill="#333">T${n + 1}</text><text x="54" y="${y}" fill="#333">${r.toFixed(0)} m</text><text x="108" y="${y}" fill="#333">${(M.tt[n] * 1000).toFixed(0)} ms</text><text x="166" y="${y}" fill="#333">${n ? (M.tt[n] >= M.tt[0] ? '+' : '−') + Math.abs((M.tt[n] - M.tt[0]) * 1000).toFixed(0) + ' ms' : '–'}</text>`; });
            s += `</g>`;
            // plan view inset (upper right)
            const pcx = 96, pcy = 80, PS = 60 / (M.B * 0.62);
            s += `<rect x="604" y="36" width="188" height="170" rx="6" fill="rgba(255,255,255,.93)" stroke="#d5dee8"/><text x="612" y="51" font-size="11" font-weight="bold" fill="#666">Plan view</text><svg x="604" y="56" width="188" height="150" viewBox="0 0 188 150"><g transform="translate(94,76)">`;
            M.T.forEach((t, n) => { const dz = t.z - M.z, hr = Math.sqrt(Math.max(M.Rm[n] ** 2 - dz * dz, 0));
                if (done) s += `<circle cx="${t.x * PS}" cy="${-t.y * PS}" r="${hr * PS}" fill="none" stroke="${COL[n]}" stroke-width="1.5"/>`;
                s += `<rect x="${t.x * PS - 4}" y="${-t.y * PS - 4}" width="8" height="8" fill="${COL[n]}"/>`; });
            s += `<circle cx="${M.x * PS}" cy="${-M.y * PS}" r="4" fill="#333"/>`;
            if (done) s += `<circle cx="${M.ex * PS}" cy="${-M.ey * PS}" r="3.5" fill="${RX}"/>`;
            s += `</g></svg><text x="698" y="200" font-size="10" text-anchor="middle" fill="#666">● true  ${done ? '<tspan fill="#0056b3">● calculated</tspan>' : ''}</text>`;
            // results (bottom)
            s += box(8, 378, 256, 36, 'Calculated position (X, Y)', done ? `${m(M.ex)} , ${m(M.ey)}` : '–') + box(272, 378, 256, 36, 'Position error', done ? (err < 0.05 ? '< 5 cm' : m(err)) : '–', done ? (err < 1 ? 'ok' : 'warn') : '') + box(536, 378, 256, 36, 'Array geometry', N + ' transponders, ' + m(M.B));
            g.innerHTML = s;
            g.querySelector('[data-click=v]').addEventListener('click', () => begin(0));
            M.T.forEach((_, n) => g.querySelector(`[data-click=t${n}]`).addEventListener('click', () => begin(1)));
            l.querySelectorAll('[data-seg=n] .sn-segbtn').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.v === N)));
            l.querySelector('[data-v=l-b]').textContent = m(M.B); l.querySelector('[data-v=l-w]').textContent = m(M.Wd); l.querySelector('[data-v=l-z]').textContent = m(M.z);
            l.querySelector('[data-v=l-x]').textContent = m(M.x); l.querySelector('[data-v=l-y]').textContent = m(M.y); l.querySelector('[data-v=l-e]').textContent = (M.e * 100 >= 0 ? '+' : '') + (M.e * 100).toFixed(1) + ' %';
        }
        function begin(i) { run = { i, t: 0, last: performance.now() }; cap.innerHTML = steps[i][1]; if (!raf) raf = requestAnimationFrame(tick); }
        function tick(ts) {
            raf = null; if (!run) return; run.t += Math.min(0.05, (ts - run.last) / 1000); run.last = ts;
            if (run.t >= steps[run.i][0]) { if (run.i === steps.length - 1) { run = null; cap.innerHTML = steps[3][1] + ' Change the settings to see the effect.'; l.querySelector('[data-act=play]').textContent = '↻ Replay'; render(); return; } run.i++; run.t = 0; cap.innerHTML = steps[run.i][1]; }
            render(); raf = requestAnimationFrame(tick);
        }
        l.querySelector('[data-act=play]').addEventListener('click', () => begin(0));
        l.querySelectorAll('input[type=range]').forEach(i => i.addEventListener('input', () => { if (!run) render(); }));
        l.querySelectorAll('[data-seg=n] .sn-segbtn').forEach(b => b.addEventListener('click', () => { N = +b.dataset.v; if (!run) render(); }));
        const ro = () => { render(); };
        if (window.ResizeObserver) new ResizeObserver(ro).observe(l.querySelector('.sn-stage')); else window.addEventListener('resize', ro);
        ro();
    })();
})();
