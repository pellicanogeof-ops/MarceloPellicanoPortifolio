/* Interactive bathymetry figures: (1) biosonar, (3) ping cycle, (5) frequency, depth and swath. Plain JS, no libraries. */
(function () {
    'use strict';
    const dpr = () => Math.min(window.devicePixelRatio || 1, 2);
    function setup(c, w, h) { const d = dpr(); c.style.width = w + 'px'; c.style.height = h + 'px'; c.width = Math.round(w * d); c.height = Math.round(h * d); const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return g; }
    const slider = (id, label, min, max, step, val) => `<div class="sn-ctl"><label class="sn-label" for="${id}">${label}<b data-v="${id}"></b></label><input class="sn-slider" id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${val}"></div>`;
    const card = (k, label) => `<div class="sn-card" data-c="${k}"><small>${label}</small><strong>–</strong></div>`;
    const FONT = '12px Roboto, Arial, sans-serif';

    /* ============ Figure 1 – biosonar: dolphin and fish ============ */
    const r1 = document.getElementById('biosonar-sim');
    if (r1) (function () {
        r1.classList.add('sn-sim', 'sn-narrow');
        r1.innerHTML = `<div class="sn-stage"><canvas class="sn-click" tabindex="0" role="button" aria-label="Dolphin biosonar. Press Enter to send a click"></canvas></div>`;
        const cv = r1.querySelector('canvas');
        const PXM = 28, C = 1500;                              // 28 px per metre, sound speed
        let W = 620, H = 250, fish = { x: 440, y: 120 }, dolph = { x: 112, y: 135 }, st = { phase: 'idle', t: 0 }, drag = false, last = 0, hint = true, result = null;
        const melon = () => ({ x: dolph.x + 82, y: dolph.y - 14 });
        const minGap = () => Math.min(100, Math.max(40, W - melon().x - 50));
        const dist = () => Math.hypot(fish.x - melon().x, fish.y - melon().y) - 12;
        function layout() { W = Math.max(280, r1.clientWidth); H = W < 480 ? 220 : 250; dolph = { x: 112, y: H * 0.54 }; fish.x = Math.min(Math.max(fish.x, melon().x + minGap()), W - 36); fish.y = Math.min(Math.max(fish.y, 40), H - 60); draw(); }
        function body(g) {
            g.save(); g.translate(dolph.x, dolph.y); g.scale(0.76, 0.76);
            g.fillStyle = '#4f6f8c';
            g.beginPath(); g.moveTo(-100, 10); g.bezierCurveTo(-80, -20, -40, -40, 10, -42); g.bezierCurveTo(50, -46, 80, -34, 94, -16); g.bezierCurveTo(100, -12, 112, -14, 128, -6); g.bezierCurveTo(130, 0, 120, 6, 98, 8); g.bezierCurveTo(70, 26, 30, 40, -20, 34); g.bezierCurveTo(-50, 30, -75, 22, -100, 10); g.closePath(); g.fill();
            g.fillStyle = '#c9dbe8'; g.beginPath(); g.moveTo(-60, 26); g.bezierCurveTo(-20, 36, 40, 34, 96, 8); g.bezierCurveTo(70, 18, 20, 24, -60, 26); g.closePath(); g.fill();
            g.fillStyle = '#41607b'; g.beginPath(); g.moveTo(-100, 10); g.lineTo(-132, -14); g.lineTo(-120, 6); g.lineTo(-134, 26); g.closePath(); g.fill();
            g.beginPath(); g.moveTo(-8, -42); g.bezierCurveTo(0, -74, 22, -66, 32, -44); g.closePath(); g.fill();
            g.beginPath(); g.moveTo(34, 26); g.bezierCurveTo(24, 52, 8, 60, -6, 54); g.bezierCurveTo(6, 44, 14, 36, 24, 28); g.closePath(); g.fill();
            g.fillStyle = '#111'; g.beginPath(); g.arc(76, -10, 2.6, 0, 7); g.fill();
            g.restore();
        }
        function fishDraw(g, flash) {
            g.save(); g.translate(fish.x, fish.y); g.scale(0.8, 0.8);
            g.fillStyle = flash ? '#ffb347' : '#f0a030'; g.beginPath(); g.ellipse(0, 0, 24, 13, 0, 0, 7); g.fill();
            g.beginPath(); g.moveTo(22, 0); g.lineTo(42, -12); g.lineTo(42, 12); g.closePath(); g.fill();
            g.fillStyle = '#222'; g.beginPath(); g.arc(-12, -3, 2.2, 0, 7); g.fill();
            if (flash) { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, 32 + 6 * flash, 20 + 6 * flash, 0, 0, 7); g.stroke(); }
            g.restore();
        }
        function arcs(g, cx, cy, ang, half, r0, n, gap, col, lw) {
            for (let i = 0; i < n; i++) { const r = r0 - i * gap; if (r < 6) continue; g.strokeStyle = col; g.globalAlpha = Math.max(0, 1 - i / n); g.lineWidth = lw * (1 - i * 0.12); g.beginPath(); g.arc(cx, cy, r, ang - half, ang + half); g.stroke(); }
            g.globalAlpha = 1;
        }
        function draw() {
            const g = setup(cv, W, H);
            const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#9fd3ea'); gr.addColorStop(1, '#4f8fb0'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
            g.fillStyle = '#d9c895'; g.beginPath(); g.moveTo(0, H); g.lineTo(0, H - 24); g.bezierCurveTo(W * .25, H - 38, W * .5, H - 14, W * .75, H - 30); g.lineTo(W, H - 22); g.lineTo(W, H); g.fill();
            g.strokeStyle = '#3d7a52'; g.lineWidth = 3; [[W * .08, H - 28], [W * .88, H - 30]].forEach(([x, y]) => { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - 8, y - 22, x + 2, y - 44); g.stroke(); });
            body(g);
            const m = melon(), ang = Math.atan2(fish.y - m.y, fish.x - m.x), D = dist(); let flash = 0;
            if (st.phase === 'out') arcs(g, m.x, m.y, ang, 0.55, Math.min(st.t * 200, D), 4, 16, '#f5c400', 4);
            if (st.phase === 'back') { flash = Math.max(0, 1 - st.t * 3); const fx = fish.x - 12 * Math.cos(ang), fy = fish.y - 12 * Math.sin(ang); arcs(g, fx, fy, ang + Math.PI, 0.75, Math.min(st.t * 200, D), 4, 14, '#e03131', 3.5); }
            if (st.phase === 'done') { const e = Math.min(1, st.t * 1.5); g.strokeStyle = `rgba(224,49,49,${1 - e})`; g.lineWidth = 3; g.beginPath(); g.arc(dolph.x + 70, dolph.y + 4, 8 + e * 22, 0, 7); g.stroke(); }
            fishDraw(g, flash);
            g.font = '12px Roboto, Arial, sans-serif'; g.textAlign = 'left'; g.fillStyle = '#fff';
            g.fillText('Drag the fish to change the distance', 10, 18);
            if (result) {                                         // revealed only after the echo is back
                g.setLineDash([5, 4]); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(fish.x - 22, fish.y); g.stroke(); g.setLineDash([]);
                const tx = Math.min(Math.max((m.x + fish.x) / 2, 120), W - 120), ty = Math.max(54, Math.min(m.y, fish.y) - 62);
                g.fillStyle = 'rgba(255,255,255,.92)'; g.fillRect(tx - 112, ty - 28, 224, 44); g.strokeStyle = '#0056b3'; g.lineWidth = 1.5; g.strokeRect(tx - 112, ty - 28, 224, 44);
                g.fillStyle = '#0056b3'; g.textAlign = 'center'; g.font = 'bold 13px Roboto, Arial, sans-serif'; g.fillText('Distance = c × t / 2 = ' + result.d.toFixed(1) + ' m', tx, ty - 8);
                g.fillStyle = '#333'; g.font = '12px Roboto, Arial, sans-serif'; g.fillText('echo delay t = ' + result.t.toFixed(1) + ' ms', tx, ty + 10);
            }
            if (hint && st.phase === 'idle') { const p = (performance.now() % 1400) / 1400; g.strokeStyle = `rgba(255,255,255,${1 - p})`; g.lineWidth = 2; g.beginPath(); g.arc(m.x, m.y, 8 + p * 22, 0, 7); g.stroke(); g.fillStyle = '#fff'; g.font = 'bold 13px Roboto, Arial, sans-serif'; g.textAlign = 'left'; g.fillText('Click the dolphin', dolph.x - 40, dolph.y - 64); }
        }
        function fire() { hint = false; result = null; st = { phase: 'out', t: 0 }; }
        function loop(ts) {
            const dt = Math.min(0.05, (ts - last) / 1000); last = ts;
            if (st.phase !== 'idle') {
                st.t += dt; const D = dist();
                if (st.phase === 'out' && st.t * 200 >= D) st = { phase: 'back', t: 0 };
                else if (st.phase === 'back' && st.t * 200 >= D) { const t = 2 * D / PXM / C; result = { d: C * t / 2, t: t * 1000 }; st = { phase: 'done', t: 0 }; }
                else if (st.phase === 'done' && st.t > 0.8) st = { phase: 'idle', t: 0 };
            }
            draw(); requestAnimationFrame(loop);
        }
        const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
        cv.addEventListener('pointerdown', e => {
            const p = pos(e);
            if (Math.hypot(p.x - fish.x, p.y - fish.y) < 34) { drag = true; cv.setPointerCapture(e.pointerId); st = { phase: 'idle', t: 0 }; result = null; }
            else if (p.x > dolph.x - 110 && p.x < dolph.x + 110 && Math.abs(p.y - dolph.y) < 60) fire();
        });
        cv.addEventListener('pointermove', e => { if (!drag) return; const p = pos(e); fish.x = Math.min(Math.max(p.x, melon().x + minGap()), W - 36); fish.y = Math.min(Math.max(p.y, 40), H - 60); });
        cv.addEventListener('pointerup', () => { drag = false; });
        cv.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fire(); } });
        cv.style.touchAction = 'none';
        if (window.ResizeObserver) new ResizeObserver(layout).observe(r1); else window.addEventListener('resize', layout);
        layout(); requestAnimationFrame(loop);
    })();

    /* ============ Figure 3 – ping cycle ============ */
    const r3 = document.getElementById('ping-cycle-sim');
    if (r3) (function () {
        r3.classList.add('sn-sim', 'sn-narrow');
        const TX = '#e8590c', RX = '#0056b3';
        const arrows = ['M300,60 Q110,50 110,128', 'M110,172 Q130,225 328,228', 'M472,228 Q670,225 690,172', 'M690,128 Q690,50 502,60'];
        const boxes = [
            { id: 'cd', x: 300, y: 30, w: 200, h: 60, lines: [['CONTROL', 58], ['& DISPLAY', 78]], fs: 15 },
            { id: 'tx', x: 40, y: 130, w: 140, h: 40, lines: [['TRANSMITTER', 156]], fs: 14 },
            { id: 'rx', x: 620, y: 130, w: 140, h: 40, lines: [['RECEIVER', 156]], fs: 14 },
            { id: 'td', x: 330, y: 205, w: 140, h: 40, lines: [['TRANSDUCER', 231]], fs: 14 }];
        // timeline: [duration, caption, box, arrow, wave]
        const steps = [
            [1.1, '1. Control &amp; Display starts the ping cycle and sends the command to the transmitter.', 'cd', 0, null, TX],
            [1.1, '2. The transmitter generates the electrical signal and sends it to the transducer.', 'tx', 1, null, TX],
            [0.8, '3. The transducer converts the electrical signal into a sound wave.', 'td', null, null, TX],
            [2.4, '4. The transmitted ping (front wave) travels down through the water to the sea floor.', null, null, 'down', TX],
            [2.4, '5. The sea floor reflects the sound: the bottom echo travels back up to the transducer.', null, null, 'up', RX],
            [1.1, '6. The transducer converts the echo into an electrical signal and sends it to the receiver.', 'td', 2, null, RX],
            [1.1, '7. The receiver amplifies and registers the signal and passes it to Control &amp; Display.', 'rx', 3, null, RX],
            [1.1, '8. Control &amp; Display shows the echo and the time between ping and echo, which gives the depth.', 'cd', null, null, RX]];
        const startOf = { cd: 0, tx: 1, td: 2, rx: 6 };
        r3.innerHTML = `<div class="sn-caption" data-el="cap" aria-live="polite">Click on “Control &amp; Display” (or on any box) to follow one ping through the system.</div>
          <div class="sn-stage"><svg class="sn-svg" viewBox="0 0 800 650" role="img" aria-label="Interactive ping cycle: control and display, transmitter, transducer, receiver, transmitted pings and bottom echoes">
            <defs><marker id="pc-ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 Z" fill="#333"/></marker>
            <clipPath id="pc-clip"><rect x="0" y="272" width="800" height="348"/></clipPath></defs>
            <rect y="270" width="800" height="380" fill="#e6f4fb"/>
            <path d="M0,270 q20,-10 40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0" fill="none" stroke="#00b4d8" stroke-width="2.5"/>
            <text x="790" y="262" font-size="13" fill="#333" text-anchor="end" font-weight="bold">WATER SURFACE</text>
            <line x1="400" y1="245" x2="400" y2="270" stroke="#333" stroke-width="2"/>
            <path d="M0,620 L800,620 L800,650 L0,650 Z" fill="#ccc"/><path d="M310,620 A90,90 0 0 1 490,620 Z" fill="#888"/>
            <text x="400" y="642" font-size="14" fill="#333" text-anchor="middle" font-weight="bold">SEA FLOOR</text>
            <text x="560" y="50" font-size="13" fill="#333" font-weight="bold">PING CYCLE</text>
            ${arrows.map((d, i) => `<path d="${d}" fill="none" stroke="#333" stroke-width="2" stroke-dasharray="6 4" marker-end="url(#pc-ah)"/><path data-arrow="${i}" d="${d}" fill="none" stroke="#999" stroke-width="4" stroke-linecap="round" opacity="0"/>`).join('')}
            <g clip-path="url(#pc-clip)"><g data-el="waves"></g></g>
            <text x="100" y="440" font-size="13" font-weight="bold" fill="#333">TRANSMITTED</text><text x="100" y="458" font-size="13" font-weight="bold" fill="#333">PINGS</text>
            <text x="600" y="520" font-size="13" font-weight="bold" fill="#333">BOTTOM ECHOES</text>
            ${boxes.map(b => `<g class="box" data-box="${b.id}" tabindex="0" role="button" aria-label="${b.lines.map(l => l[0]).join(' ')}"><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="#fff" stroke="#333" stroke-width="2"/>${b.lines.map(l => `<text x="${b.x + b.w / 2}" y="${l[1]}" font-size="${b.fs}" fill="#333" text-anchor="middle" font-weight="bold" pointer-events="none">${l[0].replace('&', '&amp;')}</text>`).join('')}</g>`).join('')}
          </svg></div>`;
        const svg = r3.querySelector('svg'), cap = r3.querySelector('[data-el=cap]'), waves = r3.querySelector('[data-el=waves]');
        const ns = 'http://www.w3.org/2000/svg';
        const boxEl = {}; r3.querySelectorAll('[data-box]').forEach(g => boxEl[g.dataset.box] = g);
        const arrEl = [...r3.querySelectorAll('[data-arrow]')]; arrEl.forEach(p => { p.dataset.len = p.getTotalLength(); });
        const CX = 400, CY = 270, RMAX = 350;
        let run = null;                                  // {i, t, done:Set}
        function paintBox(id, col, level) {              // level: 0 none, 1 done, 2 active
            const r = boxEl[id].querySelector('rect');
            r.setAttribute('fill', level === 2 ? col : level === 1 ? '#fdf0e6' : '#fff');
            if (level === 1 && col === RX) r.setAttribute('fill', '#e3effb');
            r.setAttribute('stroke', level ? col : '#333'); r.setAttribute('stroke-width', level === 2 ? 4 : 2);
            boxEl[id].querySelectorAll('text').forEach(t => t.setAttribute('fill', level === 2 ? '#fff' : '#333'));
        }
        function ring(r, col, dash, op, up) {
            // transmitted pings: lower half-circles around the transducer; echoes: the same arcs flipped (upper half-circles around the sea floor)
            const cy = up ? 620 : CY, x1 = CX - r, x2 = CX + r, p = document.createElementNS(ns, 'path');
            p.setAttribute('d', up ? `M${x1},${cy} A${r},${r} 0 0 1 ${x2},${cy}` : `M${x1},${cy} A${r},${r} 0 0 0 ${x2},${cy}`);
            p.setAttribute('fill', 'none'); p.setAttribute('stroke', col); p.setAttribute('stroke-width', 4); p.setAttribute('opacity', op);
            if (dash) p.setAttribute('stroke-dasharray', '9 6'); waves.appendChild(p);
        }
        function render() {
            ['cd', 'tx', 'td', 'rx'].forEach(id => paintBox(id, '#333', 0));
            arrEl.forEach(p => p.setAttribute('opacity', 0)); waves.innerHTML = '';
            if (!run) return;
            const stp = steps[run.i], col = stp[5], pr = Math.min(1, run.t / stp[0]);
            run.done.forEach(([bx, c]) => paintBox(bx, c, 1));
            run.doneArrows.forEach(([a, c]) => { arrEl[a].setAttribute('stroke', c); arrEl[a].setAttribute('opacity', 0.35); arrEl[a].style.strokeDasharray = 'none'; });
            if (stp[2]) paintBox(stp[2], col, 2);
            if (stp[3] !== null) { const p = arrEl[stp[3]], L = +p.dataset.len; p.setAttribute('stroke', col); p.setAttribute('opacity', 1); p.style.strokeDasharray = L; p.style.strokeDashoffset = L * (1 - pr); }
            if (run.i >= 4 || (run.i === 3)) {
                // transmitted pings keep fading after they hit the floor, echoes follow
                const tdown = run.i === 3 ? pr : 1;
                [0, 1, 2].forEach(k => { const f = tdown - k * 0.18; if (f > 0 && f <= 1) ring(20 + f * (RMAX - 20), TX, false, run.i === 3 ? 1 : 0.18); });
                if (run.i === 3) { ring(20 + tdown * (RMAX - 20), TX, false, 1); }
                if (run.i === 4) { [0, 1, 2].forEach(k => { const f = pr - k * 0.18; if (f > 0 && f <= 1) ring(20 + f * (RMAX - 20), RX, false, 1, true); }); }
            }
            cap.innerHTML = stp[1];
        }
        function begin(i) { run = { i, t: 0, done: [], doneArrows: [], last: performance.now() }; cap.innerHTML = steps[i][1]; if (!raf) raf = requestAnimationFrame(tick); }
        let raf = null;
        function tick(ts) {
            raf = null; if (!run) return;
            const dt = Math.min(0.05, (ts - run.last) / 1000); run.last = ts; run.t += dt;
            const stp = steps[run.i];
            if (run.t >= stp[0]) {
                if (stp[2]) run.done.push([stp[2], stp[5]]); if (stp[3] !== null) run.doneArrows.push([stp[3], stp[5]]);
                if (run.i === steps.length - 1) { render(); run.finished = true; return; }
                run.i++; run.t = 0;
            }
            render(); raf = requestAnimationFrame(tick);
        }
                Object.keys(boxEl).forEach(id => {
            const go = () => begin(startOf[id]);
            boxEl[id].addEventListener('click', go);
            boxEl[id].addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
        });
        render();
    })();

    /* ============ Figure 5 – frequency, depth and swath ============ */
    const r5 = document.getElementById('swath-sim');
    if (r5) (function () {
        r5.classList.add('sn-sim', 'sn-wide', 'sn-tight');
        // illustrative performance: frequency (kHz) -> depth with good coverage (m), and absorption (dB/km)
        // 12, 30, 100 kHz follow the depth scales of the original figure; the rest are illustrative values.
        const PT = [[12, 5000, 1], [30, 3000, 7], [100, 1000, 35], [200, 350, 55], [400, 120, 100]];
        const interp = (f, k) => { const lf = Math.log(f); for (let i = 0; i < PT.length - 1; i++) { const a = PT[i], b = PT[i + 1]; if (f <= b[0] || i === PT.length - 2) { const t = (lf - Math.log(a[0])) / (Math.log(b[0]) - Math.log(a[0])); return Math.exp(Math.log(a[k]) + t * (Math.log(b[k]) - Math.log(a[k]))); } } };
        r5.innerHTML = `<div class="sn-panel">
            ${slider('s-f', 'Frequency', 0, 100, 1, 50)}
            ${slider('s-d', 'Depth of investigation', 0, 100, 1, 55)}
            <label class="sn-chip"><input type="checkbox" id="s-fm"><span>Additional performance using FM</span></label>
        </div>
        <div class="sn-two"><div class="sn-stage"><canvas class="env"></canvas></div>
        <div class="sn-stage"><canvas class="sec"></canvas></div></div>
        <div class="sn-out">${card('cap', 'Good coverage to')}${card('sw', 'Swath width')}${card('ratio', 'Swath / depth')}${card('ang', 'Outer beam angle')}${card('abs', 'Absorption')}${card('fp', 'Footprint')}</div>
        <p class="sn-note" data-el="note"></p>`;
        const env = r5.querySelector('.env'), sec = r5.querySelector('.sec'); let W = 440;
        const q = id => r5.querySelector('#' + id), out = k => r5.querySelector(`[data-c=${k}]`);
        const fOf = v => 12 * Math.pow(400 / 12, v / 100), dOf = v => 10 * Math.pow(6000 / 10, v / 100);
        const FM = 1.35, CAP = 70 * Math.PI / 180;
        const km = m => m >= 1000 ? (m / 1000).toFixed(m >= 10000 ? 0 : 1) + ' km' : Math.round(m) + ' m';
        function halfWidth(d, Dm) { const Rm = Dm / Math.cos(CAP); if (d >= Rm) return 0; return Math.min(d * Math.tan(CAP), Math.sqrt(Rm * Rm - d * d)); }
        function draw() {
            const f = fOf(+q('s-f').value), d = dOf(+q('s-d').value), fm = q('s-fm').checked;
            const base = interp(f, 1), Dm = base * (fm ? FM : 1), Dfm = base * FM;
            r5.querySelector('[data-v=s-f]').textContent = (f >= 100 ? f.toFixed(0) : f.toFixed(0)) + ' kHz';
            r5.querySelector('[data-v=s-d]').textContent = km(d);
            const hw = halfWidth(d, Dm), sw = 2 * hw, th = d > 0 ? Math.atan(hw / d) : 0, deg = th * 180 / Math.PI, alpha = interp(f, 2);
            const ok = d <= Dm, none = hw <= 0;
            const set = (k, t, s) => { const e = out(k); e.querySelector('strong').textContent = t; e.classList.remove('warn', 'ok'); if (s) e.classList.add(s); };
            set('cap', km(Dm), ''); set('sw', none ? 'no coverage' : km(sw), none ? 'warn' : ok ? 'ok' : 'warn');
            set('ratio', none ? '–' : (sw / d).toFixed(1) + ' × depth'); set('ang', none ? '–' : '±' + deg.toFixed(0) + '°'); set('abs', '≈ ' + alpha.toFixed(alpha < 10 ? 0 : 0) + ' dB/km');
            const dl = Math.PI / 180, nad = d * dl, edge = d * dl / Math.pow(Math.cos(th), 2);
            set('fp', none ? '–' : (nad >= 1 ? nad.toFixed(1) : (nad * 100).toFixed(0) + ' cm') + ' → ' + (edge >= 1 ? edge.toFixed(1) + ' m' : (edge * 100).toFixed(0) + ' cm'));
            r5.querySelector('[data-el=note]').textContent = none ? 'Too attenuated at this depth: use a lower frequency.' :
                !ok ? 'Beyond the good-coverage range for this frequency: the outer beams are lost first.' :
                'Within the capability of this frequency. At the edges the footprints spread and the signal is weaker. Values are approximate and illustrative.';
            // ---- envelope chart (like Figure 5)
            const h1 = 250, g = setup(env, W, h1);
            g.fillStyle = '#f4f8fb'; g.fillRect(0, 0, W, h1);
            const Ymax = Math.max(Dfm * 1.25, d) * 1.15, x0 = 52, cx = (W + x0) / 2, hwMax = (W - x0) / 2 - 16, top = 30, bot = h1 - 30;
            const Xs = hwMax / (Ymax * 2.2), Ys = (bot - top) / Ymax;                // swath axis: 2.2 x depth
            const poly = (Dx, col, fill, dash) => {
                g.beginPath(); g.moveTo(cx, top);
                const N = 60; for (let i = 0; i <= N; i++) { const y = Ymax * i / N, w = halfWidth(y, Dx) * Xs; g.lineTo(cx + w, top + y * Ys); }
                for (let i = N; i >= 0; i--) { const y = Ymax * i / N, w = halfWidth(y, Dx) * Xs; g.lineTo(cx - w, top + y * Ys); } g.closePath();
                if (fill) { g.fillStyle = fill; g.fill(); } g.strokeStyle = col; g.lineWidth = 1.5; g.setLineDash(dash ? [6, 4] : []); g.stroke(); g.setLineDash([]);
            };
            poly(Dm, '#0056b3', 'rgba(0,86,179,.45)', false);
            if (!fm) poly(Dfm, '#e8590c', null, true);
            // depth axis
            g.strokeStyle = '#8a97a6'; g.fillStyle = '#555'; g.font = FONT; g.lineWidth = 1; g.textAlign = 'right';
            const ticks = [0, 0.25, 0.5, 0.75, 1].map(t => t * Ymax);
            ticks.forEach(v => { const y = top + v * Ys; g.beginPath(); g.moveTo(x0 - 4, y); g.lineTo(x0, y); g.stroke(); g.fillText(km(v), x0 - 8, y + 4); });
            g.beginPath(); g.moveTo(x0, top); g.lineTo(x0, bot); g.stroke();
            // selected depth line and swath
            const yd = top + d * Ys; g.strokeStyle = '#c2410c'; g.lineWidth = 1.2; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(x0, yd); g.lineTo(W - 10, yd); g.stroke(); g.setLineDash([]);
            if (!none) { g.strokeStyle = '#c2410c'; g.lineWidth = 5; g.beginPath(); g.moveTo(cx - hw * Xs, yd); g.lineTo(cx + hw * Xs, yd); g.stroke(); }
            g.fillStyle = '#e8590c'; g.beginPath(); g.arc(cx, top, 5, 0, 7); g.fill();
            g.textAlign = 'left'; g.fillStyle = '#222'; g.font = 'bold 13px Roboto, Arial, sans-serif'; g.fillText(Math.round(f) + ' kHz' + (fm ? ' · FM' : ''), x0 + 10, top + 14);
            g.font = FONT; g.fillStyle = '#666'; g.fillText((fm ? '' : 'Dashed: with FM · ') + 'swath axis not to scale', x0 + 10, h1 - 8);
            // ---- cross-section at the chosen depth
            const h2 = 250, s = setup(sec, W, h2);
            s.fillStyle = '#e1f1fa'; s.fillRect(0, 0, W, h2);
            const sx0 = W / 2, shipY = 20, seaY = h2 - 44, Sc = (seaY - shipY) / d;      // depth true to scale
            const xHalf = d * Math.tan(CAP), Sx = Math.min(Sc, (W / 2 - 20) / xHalf);     // keep aspect if possible
            s.fillStyle = '#d9c895'; s.fillRect(0, seaY, W, h2 - seaY); s.strokeStyle = '#8a7d5a'; s.lineWidth = 2; s.beginPath(); s.moveTo(0, seaY); s.lineTo(W, seaY); s.stroke();
            s.fillStyle = '#e8590c'; s.beginPath(); s.ellipse(sx0, shipY, 14, 6, 0, 0, 7); s.fill();
            const STEP = 5; let prev = null;
            for (let a = -70; a <= 70; a += STEP) {
                const lo = (a - STEP / 2) * Math.PI / 180, hi = (a + STEP / 2) * Math.PI / 180, thr = Math.abs(a) * Math.PI / 180;
                const xa = Math.max(-xHalf, d * Math.tan(lo)), xb = Math.min(xHalf, d * Math.tan(hi)), xc = d * Math.tan(a * Math.PI / 180);
                const used = Math.abs(xc) <= hw + 1e-6;
                const px = sx0 + xc * Sx;
                s.strokeStyle = used ? 'rgba(0,86,179,.55)' : 'rgba(150,150,150,.4)'; s.lineWidth = 1; s.setLineDash(used ? [] : [3, 4]); s.beginPath(); s.moveTo(sx0, shipY + 4); s.lineTo(px, seaY); s.stroke(); s.setLineDash([]);
                const fade = Math.max(0.3, 1 - 0.7 * Math.pow((d / Math.cos(thr)) / (Dm / Math.cos(CAP)), 2)); s.globalAlpha = used ? fade : 1; s.fillStyle = used ? ((a / STEP) % 2 ? '#1f6fc5' : '#00b4d8') : '#c7ced6';
                const x1 = sx0 + xa * Sx, x2 = sx0 + xb * Sx; s.fillRect(x1, seaY + 3, Math.max(1, x2 - x1 - 0.8), 12); s.globalAlpha = 1;
            }
            s.fillStyle = '#333'; s.font = FONT; s.textAlign = 'left'; s.fillText('Equal-angle beams: edge footprints widen (grey = lost)', 8, h2 - 14);
            s.textAlign = 'center'; s.fillText('depth ' + km(d), sx0 + 40, (shipY + seaY) / 2); 
        }
        const ro = () => { W = Math.max(300, r5.querySelector('.sn-stage').clientWidth); draw(); };
        r5.querySelectorAll('input').forEach(i => i.addEventListener('input', draw));
            if (window.ResizeObserver) new ResizeObserver(ro).observe(r5.querySelector('.sn-stage')); else window.addEventListener('resize', ro);
        ro();
    })();
})();
