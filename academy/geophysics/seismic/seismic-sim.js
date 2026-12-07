// Interactive 2-D acoustic wave simulation: seismic sources and single-channel / multichannel acquisition.
// Physics: p_tt = rho c^2 * div( (1/rho) grad p ), second-order finite differences, variable velocity and density,
// free sea surface (p = 0), simple attenuation in the sediments and absorbing (sponge) edges.
// Every source is simulated at its own typical working scale (see SOURCES); all model values are illustrative.
// Written for this site; no external libraries.
(function () {
    'use strict';

    // ------------------------------------------------------------------ constants
    const NX = 400, NY = 200;                                   // grid cells
    const NSTEPS = 2500, REC_EVERY = 5, NS = NSTEPS / REC_EVERY; // record length and samples
    const SRC_IX = 67, HYD_IY = 2;                              // source and hydrophones, 2 cells below the surface
    const NCH = 24;
    const rxIx = [SRC_IX + 10];                                 // [0] = single channel (near hydrophone)
    for (let i = 0; i < NCH; i++) rxIx.push(SRC_IX + 20 + Math.round(4.1667 * i));

    // Source families. 'domain' = width of the simulated section (m): each source is shown at its typical scale,
    // because kilohertz signals cannot be simulated across hundreds of metres in a browser.
    // 'bar' = typical frequency band (Dondurur, 2018); [fmin, fmax, default] = peak-frequency slider.
    const SOURCES = {
        chirp:  { name: 'Chirp',   domain: 16,  bar: [2000, 7000],  range: [2000, 6000, 3500], step: 100, wavelet: 'klauder',
                  band: '1–10 kHz, generally 2–7 kHz', pen: 'commonly limited to about 60 m',
                  note: 'Frequency-modulated sweep with a known signature. After cross-correlation the sweep is compressed into a short, clean Klauder wavelet.',
                  hint: 'Chirp: the long sweep is shown as its compressed (correlated) wavelet.' },
        boomer: { name: 'Boomer',  domain: 20,  bar: [1000, 6000],  range: [1000, 4000, 2500], step: 100, wavelet: 'ricker',
                  band: 'about 1–6 kHz', pen: 'shallow sediments, high resolution',
                  note: 'A capacitor discharges through a coil that flexes a plate. The signal is stable, short and has no side lobes.',
                  hint: 'Boomer: a short, clean pulse.' },
        sparker:{ name: 'Sparker', domain: 80,  bar: [50, 2000],    range: [100, 1200, 600],  step: 50,  wavelet: 'ricker', bubble: [0.2, 1.8],
                  band: '50–2000 Hz (multitip arrays)', pen: 'a few tens of metres to about 500 m',
                  note: 'A high-voltage electrical discharge in the water. The most common single-channel source, also used with short 24–48 channel streamers.',
                  hint: 'Sparker: a short pulse with a small bubble oscillation (simplified).' },
        airgun: { name: 'Air gun', domain: 600, bar: [10, 200],     range: [10, 150, 60],     step: 5,   wavelet: 'ricker', bubble: [0.35, 2.2],
                  band: 'about 10–200 Hz, dominant near 60 Hz', pen: 'up to several kilometres',
                  note: 'Sudden release of compressed air. Arrays of several guns are towed at 4–10 m depth and tuned to reduce the bubble oscillation.',
                  hint: 'Air gun: a primary pulse followed by a bubble oscillation (simplified).' }
    };
    const SRC_ORDER = ['chirp', 'boomer', 'sparker', 'airgun'];

    const LAYERS = [
        { name: 'Water',   v: 1500, rho: 1000, g: 0,  col: [214, 236, 247] },
        { name: 'Layer 1', v: 1650, rho: 1500, g: 12, col: [236, 222, 186] },
        { name: 'Layer 2', v: 1900, rho: 1800, g: 8,  col: [221, 200, 150] },
        { name: 'Layer 3', v: 2300, rho: 2100, g: 5,  col: [200, 174, 124] },
        { name: 'Layer 4', v: 3000, rho: 2400, g: 3,  col: [168, 144, 104] },
        { name: 'Thin bed',v: 2600, rho: 2250, g: 5,  col: [150, 120, 84] }
    ];
    // model in "base" metres (a 600 m x 300 m section); lengths are multiplied by the source scale
    const sb = x => 85 + 0.05 * x;
    const i1 = x => sb(x) + 30 + 6 * Math.sin(x / 70);
    const i2 = x => 165 - 0.03 * (x - 300);
    const i3 = x => 225 + 0.04 * (x - 300);
    const BED = [20, 27.5];                                     // thin bed inside layer 3: i2 + 20 ... i2 + 27.5
    const OBJ = { x: 440, z: 190, r: 5 };

    // ------------------------------------------------------------------ engine
    function wavelet(src, f, t) {
        const ric = tt => { const a = Math.PI * f * (tt - 1.5 / f), a2 = a * a; return (1 - 2 * a2) * Math.exp(-a2); };
        if (src.wavelet === 'klauder') {
            const B = 1.1 * f, t0 = 5 / B, x = B * (t - t0);
            const s = Math.abs(x) < 1e-9 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
            return s * Math.cos(2 * Math.PI * f * (t - t0));
        }
        let w = ric(t);
        if (src.bubble) w += src.bubble[0] * ric(t - src.bubble[1] / f);
        return w;
    }
    const delay = (src, f) => src.wavelet === 'klauder' ? 5 / (1.1 * f) : 1.5 / f;   // time of the main peak

    function createEngine(key, freq, withObj) {
        const src = SOURCES[key], DX = src.domain / NX, DT = DX / 7500, scale = DX / 1.5;
        const N = NX * NY;
        const layer = new Uint8Array(N), K = new Float32Array(N), B = new Float32Array(N), G = new Float32Array(N);
        let p = new Float32Array(N), po = new Float32Array(N), pn = new Float32Array(N);
        const rec = new Float32Array((NCH + 1) * NS);
        const eng = { key, src, freq, DX, DT, scale, W: NX * DX, H: NY * DX, layer, rec, stepN: 0, firing: false, amp: 1, refAmp: 1 };
        const NSP = 24, SP = 400 / scale;     // sponge strength in 1/s, scaled with frequency
        const gscale = (1 / scale) * (freq / src.range[2]);          // attenuation grows with frequency (crude constant-Q proxy)

        for (let j = 0; j < NY; j++) {
            const zb = j * DX / scale;
            for (let i = 0; i < NX; i++) {
                const xb = i * DX / scale, idx = j * NX + i;
                const a1 = i1(xb), a2 = i2(xb);
                let L = zb < sb(xb) ? 0 : zb < a1 ? 1 : zb < a2 ? 2 : zb < i3(xb) ? 3 : 4;
                if (L === 3 && zb >= a2 + BED[0] && zb < a2 + BED[1]) L = 5;
                let v = LAYERS[L].v, rho = LAYERS[L].rho, g = LAYERS[L].g * gscale, lay = L;
                if (withObj) {
                    const dx = xb - OBJ.x, dz = zb - OBJ.z;
                    if (dx * dx + dz * dz < OBJ.r * OBJ.r) { v = 3800; rho = 2700; g = 1; lay = 6; }
                }
                const d = Math.min(i, NX - 1 - i, NY - 1 - j);
                if (d < NSP) { const f = 1 - d / NSP; g += SP * f * f; }
                layer[idx] = lay; K[idx] = rho * v * v; B[idx] = 1 / rho; G[idx] = g;
            }
        }
        eng.reset = function () { p.fill(0); po.fill(0); pn.fill(0); rec.fill(0); eng.stepN = 0; eng.firing = false; };
        eng.fire = function () { eng.reset(); eng.firing = true; };
        eng.step = function (n) {
            const inv2 = 1 / (DX * DX), dt2 = DT * DT, srcIdx = HYD_IY * NX + SRC_IX;
            for (let s = 0; s < n && eng.stepN < NSTEPS; s++) {
                for (let j = 1; j < NY - 1; j++) {
                    let idx = j * NX + 1;
                    for (let i = 1; i < NX - 1; i++, idx++) {
                        const p0 = p[idx], bC = B[idx];
                        const lap = (0.5 * (bC + B[idx + 1]) * (p[idx + 1] - p0)
                                   - 0.5 * (bC + B[idx - 1]) * (p0 - p[idx - 1])
                                   + 0.5 * (bC + B[idx + NX]) * (p[idx + NX] - p0)
                                   - 0.5 * (bC + B[idx - NX]) * (p0 - p[idx - NX])) * inv2;
                        const gg = G[idx] * DT * 0.5;
                        pn[idx] = (2 * p0 - (1 - gg) * po[idx] + dt2 * K[idx] * lap) / (1 + gg);
                    }
                }
                pn[srcIdx] += eng.amp * wavelet(src, freq, eng.stepN * DT);
                const t = po; po = p; p = pn; pn = t;
                eng.stepN++;
                if (eng.stepN % REC_EVERY === 0) {
                    const si = eng.stepN / REC_EVERY - 1;
                    for (let r = 0; r <= NCH; r++) rec[r * NS + si] = p[HYD_IY * NX + rxIx[r]];
                }
            }
        };
        Object.defineProperty(eng, 'p', { get: () => p });
        // display reference: amplitude of the direct wave at the first multichannel offset
        eng.fire();
        const offT = (rxIx[1] - SRC_IX) * DX / 1500;
        const steps = Math.min(NSTEPS, Math.ceil((2.2 * delay(src, freq) + offT) / DT));
        eng.step(steps);
        let m = 0; for (let s = 0; s < Math.floor(steps / REC_EVERY); s++) m = Math.max(m, Math.abs(rec[NS + s]));
        eng.refAmp = m || 1;
        eng.reset();
        return eng;
    }
    window.SeismicEngine = { createEngine, SOURCES, NX, NY, NSTEPS, NS, rxIx };

    // ------------------------------------------------------------------ user interface
    const root = document.getElementById('seismic-sim');
    if (!root) return;

    const seg = (name, items) => `<div class="ssim-seg" role="group" data-seg="${name}">` +
        items.map(([v, t]) => `<button type="button" class="ssim-segbtn" data-v="${v}" aria-pressed="false">${t}</button>`).join('') + '</div>';
    const chip = (k, t, on) => `<label class="ssim-chip"><input type="checkbox" data-opt="${k}"${on ? ' checked' : ''}><span>${t}</span></label>`;

    root.innerHTML = `
      <div class="ssim-panel ssim-compact">
        <div class="ssim-group"><span class="ssim-label">Source</span>${seg('src', SRC_ORDER.map(k => [k, SOURCES[k].name]))}</div>
        <div class="ssim-group"><span class="ssim-label">Acquisition</span>${seg('mode', [['single', 'Single-channel'], ['multi', 'Multichannel']])}</div>
        <label class="ssim-gain">Gain <input type="range" min="0" max="100" value="50" class="ssim-slider" data-opt="gain"></label>
        <div class="ssim-actions">
          <button type="button" class="button button-primary ssim-fire" data-act="fire">▶ Fire source</button>
          <button type="button" class="button button-secondary ssim-reset" data-act="reset">Reset</button>
        </div>
      </div>
      <div class="ssim-two">
        <div class="ssim-stage"><canvas class="ssim-main" role="img" aria-label="Interactive simulation of a seismic wavefront travelling through water and sediment layers"></canvas></div>
        <div class="ssim-stage"><canvas class="ssim-gather" role="img" aria-label="Recorded seismic traces at the hydrophones"></canvas></div>
      </div>`;

    const $ = s => root.querySelector(s);
    const main = $('.ssim-main'), gather = $('.ssim-gather');
    const mctx = main.getContext('2d'), gctx = gather.getContext('2d');
    const off = document.createElement('canvas'); off.width = NX; off.height = NY;
    const octx = off.getContext('2d'); const img = octx.createImageData(NX, NY);

    const opt = { src: 'airgun', freq: 60, mode: 'multi', view: 'lines', speed: 5, layers: true, obj: false, labels: true, gainrec: true, gain: 50 };
    let eng = null, cssW = 800, mainH = 440, gH = 300, bH = 150, dpr = 1, everFired = false;
    const SKY = 40;

    const fmt = f => f >= 1000 ? (f / 1000).toFixed(f % 1000 ? 1 : 0) + ' kHz' : f + ' Hz';
    const fmtLen = m => m >= 1 ? (m >= 10 ? m.toFixed(0) : m.toFixed(1)) + ' m' : (m * 100).toFixed(m < 0.1 ? 1 : 0) + ' cm';

    function setSource(key, keepFreq) {
        opt.src = key; const s = SOURCES[key];
        if (!keepFreq) opt.freq = s.range[2];
        rebuild();
    }
    function rebuild() {
        const s = SOURCES[opt.src];
        eng = createEngine(opt.src, opt.freq, opt.obj);
        syncButtons(); draw();
    }
    function syncButtons() {
        root.querySelectorAll('.ssim-seg').forEach(g => {
            g.querySelectorAll('.ssim-segbtn').forEach(b => b.setAttribute('aria-pressed', String(String(opt[g.dataset.seg]) === b.dataset.v)));
        });
    }

    function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        cssW = Math.max(240, main.parentElement.clientWidth);
        mainH = SKY + cssW * (NY / NX);
        gH = Math.round(mainH);
        bH = cssW < 520 ? 150 : 128;
        [[main, mainH], [gather, gH]].forEach(([c, h]) => {
            c.style.width = cssW + 'px'; c.style.height = h + 'px';
            c.width = Math.round(cssW * dpr); c.height = Math.round(h * dpr);
        });
        draw();
    }
    const gainF = () => Math.pow(10, (opt.gain - 50) / 50);
    const X = m => m * cssW / eng.W;
    const Z = m => SKY + m * cssW / eng.W;


    // ---- wavefield view
    function drawMain() {
        const c = mctx; c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.clearRect(0, 0, cssW, mainH);
        c.fillStyle = '#eef6fb'; c.fillRect(0, 0, cssW, SKY);
        const d = img.data, p = eng.p, lay = eng.layer, gain = gainF() / eng.refAmp, lines = opt.view === 'lines';
        for (let j = 0, idx = 0, o = 0; j < NY; j++) {
            for (let i = 0; i < NX; i++, idx++, o += 4) {
                let r, g, b;
                const L = lay[idx];
                if (opt.layers) { if (L === 6) { r = 70; g = 70; b = 78; } else { const cc = LAYERS[L].col; r = cc[0]; g = cc[1]; b = cc[2]; } }
                else { r = 242; g = 246; b = 249; }
                const v = p[idx] * gain;
                if (lines) {
                    if (i > 0 && i < NX - 1 && j > 0 && j < NY - 1) {
                        const gx = (p[idx + 1] - p[idx - 1]) * 0.5 * gain, gy = (p[idx + NX] - p[idx - NX]) * 0.5 * gain;
                        const gm = Math.sqrt(gx * gx + gy * gy) + 1e-9;
                        const dist = Math.abs(v) / gm;                          // distance (cells) to the zero crossing
                        const a = Math.min(1, Math.max(0, 1 - dist / 0.6) * Math.max(0, Math.min(1, (gm - 0.05) * 6)) * 1.6);
                        r *= 1 - a; g *= 1 - a; b *= 1 - a;
                    }
                } else {
                    const m = Math.min(1, Math.pow(Math.abs(v), 0.7));
                    if (v > 0) { r += (226 - r) * m; g += (60 - g) * m; b += (36 - b) * m; }
                    else       { r += (24 - r) * m;  g += (84 - g) * m;  b += (200 - b) * m; }
                }
                d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
            }
        }
        octx.putImageData(img, 0, 0);
        c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
        c.drawImage(off, 0, SKY, cssW, cssW * NY / NX);

        const sc = eng.scale;
        if (opt.layers) {
            c.save(); c.setLineDash([5, 4]); c.lineWidth = 1; c.strokeStyle = 'rgba(70,50,20,.5)';
            [sb, i1, i2, i3].forEach(f => { c.beginPath(); for (let x = 0; x <= 600; x += 6) { const px = X(x * sc), py = Z(f(x) * sc); x ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke(); });
            c.restore();
            c.font = '11px Roboto, Arial, sans-serif'; c.textBaseline = 'middle';
            const zl = [sb(30) * 0.5, (sb(30) + i1(30)) / 2, (i1(30) + i2(30)) / 2, (i2(30) + i3(30)) / 2, (i3(30) + 300) / 2];
            zl.forEach((z, k) => {
                const t = LAYERS[k].name + ' · ' + LAYERS[k].v + ' m/s', w = c.measureText(t).width + 8;
                c.fillStyle = 'rgba(255,255,255,.72)'; c.fillRect(5, Z(z * sc) - 8, w, 16);
                c.fillStyle = '#333'; c.fillText(t, 9, Z(z * sc));
            });
            c.fillStyle = 'rgba(255,255,255,.72)'; c.fillRect(X(420 * sc), Z((i2(420) + 24) * sc) - 8, 60, 16);
            c.fillStyle = '#333'; c.fillText('Thin bed', X(420 * sc) + 4, Z((i2(420) + 24) * sc));
            if (opt.obj) { c.fillStyle = '#333'; c.fillText('Buried object', X(OBJ.x * sc) + 9, Z(OBJ.z * sc)); }
        }
        // sea surface, ship, streamer, hydrophones
        c.strokeStyle = '#0056b3'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, SKY); c.lineTo(cssW, SKY); c.stroke();
        const sx = SRC_IX * cssW / NX, sy = SKY + HYD_IY * cssW / NX;
        const hx = Math.max(sx - 0.085 * cssW, 40);
        c.fillStyle = '#c0392b'; c.beginPath();
        c.moveTo(hx - 34, SKY - 14); c.lineTo(hx + 34, SKY - 14); c.lineTo(hx + 24, SKY + 1); c.lineTo(hx - 28, SKY + 1); c.closePath(); c.fill();
        c.fillStyle = '#fff'; c.fillRect(hx - 8, SKY - 26, 20, 12);
        c.fillStyle = '#555'; c.fillRect(hx + 12, SKY - 20, 4, 6);
        const lastIx = opt.mode === 'multi' ? rxIx[NCH] : rxIx[0];
        c.strokeStyle = '#444'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(hx + 26, SKY - 2); c.lineTo(sx, sy); c.lineTo(lastIx * cssW / NX, sy); c.stroke();
        c.fillStyle = '#111';
        if (opt.mode === 'multi') { for (let r = 1; r <= NCH; r++) { c.beginPath(); c.arc(rxIx[r] * cssW / NX, sy, 2.6, 0, 7); c.fill(); } }
        else { c.beginPath(); c.arc(rxIx[0] * cssW / NX, sy, 4, 0, 7); c.fill(); }
        const pulse = everFired ? 0 : (Math.sin(performance.now() / 260) + 1) / 2;
        c.fillStyle = '#e8590c'; c.beginPath(); c.arc(sx, sy + 1, 6, 0, 7); c.fill();
        c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke();
        if (!everFired) { c.strokeStyle = 'rgba(232,89,12,' + (0.9 - pulse * 0.6) + ')'; c.lineWidth = 2; c.beginPath(); c.arc(sx, sy + 1, 11 + pulse * 9, 0, 7); c.stroke(); }
        c.font = '600 11px Roboto, Arial, sans-serif'; c.fillStyle = '#333'; c.textBaseline = 'alphabetic';
        c.fillText('Source', sx - 20, SKY - 18);
        if (cssW > 560) c.fillText(opt.mode === 'multi' ? 'Streamer (24 hydrophones)' : 'Hydrophone', sx + 0.07 * cssW, SKY - 18);
        c.textAlign = 'right'; c.font = '600 12px Roboto, Arial, sans-serif';
        c.fillText(SOURCES[opt.src].name + ' · ' + fmt(opt.freq) + ' · t = ' + tfmt(eng.stepN * eng.DT), cssW - 8, 16); c.textAlign = 'left';
        // scale bar
        const target = eng.W / 6, nice = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500];
        let bm = nice[0]; nice.forEach(n => { if (n <= target) bm = n; });
        const bw = bm / eng.W * cssW;
        c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(8, mainH - 34, Math.max(bw, 44) + 4, 28);
        c.fillStyle = '#fff'; c.fillRect(10, mainH - 14, bw, 3);
        c.font = '11px Roboto, Arial, sans-serif'; c.fillText(fmtLen(bm), 12, mainH - 20);
    }
    const tfmt = t => t < 0.1 ? (t * 1000).toFixed(1) + ' ms' : t.toFixed(3) + ' s';

    // ---- gather
    function drawGather() {
        const c = gctx; c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.fillStyle = '#fff'; c.fillRect(0, 0, cssW, gH);
        const Lm = 52, R = 12, T = 28, Bm = 28, w = cssW - Lm - R, h = gH - T - Bm;
        const multi = opt.mode === 'multi', n = multi ? NCH : 1, first = multi ? 1 : 0, sp = w / n;
        const Ttot = NSTEPS * eng.DT, ms = Ttot < 0.1, u = ms ? 1000 : 1, Tu = Ttot * u;
        const raw = Tu / 5, mag = Math.pow(10, Math.floor(Math.log10(raw))), nn = raw / mag, step = (nn < 1.5 ? 1 : nn < 3.5 ? 2 : nn < 7.5 ? 5 : 10) * mag;
        c.strokeStyle = '#ccc'; c.lineWidth = 1; c.strokeRect(Lm, T, w, h);
        c.font = '11px Roboto, Arial, sans-serif'; c.fillStyle = '#555'; c.textAlign = 'right'; c.textBaseline = 'middle';
        for (let t = 0; t <= Tu * 1.0001; t += step) {
            const y = T + t / Tu * h; c.fillText(ms ? t.toFixed(step < 1 ? 1 : 0) : t.toFixed(1), Lm - 6, y);
            c.strokeStyle = '#eee'; c.beginPath(); c.moveTo(Lm, y); c.lineTo(Lm + w, y); c.stroke();
        }
        c.save(); c.translate(11, T + h / 2); c.rotate(-Math.PI / 2); c.textAlign = 'center'; c.fillText('Two-way time (' + (ms ? 'ms' : 's') + ')', 0, 0); c.restore();
        c.textAlign = 'left'; c.font = '600 12px Roboto, Arial, sans-serif'; c.fillStyle = '#333';
        c.fillText(multi ? 'Hydrophone records – 24 channels' : 'Hydrophone record – single channel', Lm, 16);

        if (opt.labels) {
            const sc = eng.scale, srcX = SRC_IX * eng.DX, td = delay(eng.src, eng.freq), short = cssW < 560;
            const curves = [[short ? 'Direct' : 'Direct wave', (o, h0) => o / 1500, '#00b4d8'],
                            [short ? 'Seafloor refl.' : 'Seafloor reflection', (o, h0) => Math.sqrt(o * o + 4 * h0 * h0) / 1500, '#e8590c'],
                            [short ? 'Multiple' : 'Seafloor multiple', (o, h0) => Math.sqrt(o * o + 16 * h0 * h0) / 1500, '#6a3d9a']];
            c.setLineDash([4, 3]); c.lineWidth = 1.5;
            curves.forEach(([name, f, col]) => {
                c.strokeStyle = col; c.beginPath();
                for (let k = 0; k < n; k++) {
                    const o = (rxIx[first + k] - SRC_IX) * eng.DX, h0 = sb((srcX + o / 2) / sc) * sc;
                    const t = f(o, h0) + td, x = Lm + sp * (k + 0.5), y = T + t / Ttot * h;
                    if (y > T + h) continue;
                    if (n === 1) { c.moveTo(x - 70, y); c.lineTo(x + 70, y); } else { k ? c.lineTo(x, y) : c.moveTo(x, y); }
                }
                c.stroke();
            });
            c.setLineDash([]); c.font = '600 11px Roboto, Arial, sans-serif'; c.textAlign = 'left';
            let lx = Lm;
            curves.forEach(([name, f, col]) => { c.fillStyle = col; c.fillRect(lx, T + h + 14, 14, 3); c.fillStyle = '#333'; c.fillText(name, lx + 18, T + h + 19); lx += 34 + c.measureText(name).width; });
        }
        const ns = Math.floor(eng.stepN / REC_EVERY), g0 = gainF() / eng.refAmp * 0.45, amp = Math.min(sp * 0.95, 70);
        for (let k = 0; k < n; k++) {
            const r = first + k, xc = Lm + sp * (k + 0.5);
            const val = s => { const t = s * REC_EVERY * eng.DT / Ttot; const gr = opt.gainrec ? 1 + 2.5 * t : 1; return Math.max(-1, Math.min(1, eng.rec[r * NS + s] * g0 * gr)) * amp; };
            c.beginPath(); c.moveTo(xc, T);
            for (let s = 0; s < ns; s++) c.lineTo(xc + Math.max(0, val(s)), T + (s / NS) * h);
            c.lineTo(xc, T + ((ns - 1) / NS) * h); c.closePath(); c.fillStyle = '#222'; c.fill();
            c.beginPath(); for (let s = 0; s < ns; s++) { const x = xc + val(s), y = T + (s / NS) * h; s ? c.lineTo(x, y) : c.moveTo(x, y); }
            c.strokeStyle = '#222'; c.lineWidth = 0.8; c.stroke();
        }
        if (ns > 0 && ns < NS) { const y = T + (ns / NS) * h; c.strokeStyle = 'rgba(232,89,12,.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(Lm, y); c.lineTo(Lm + w, y); c.stroke(); }
    }
    function draw() { if (!eng) return; drawMain(); drawGather(); }

    let last = 0;
    function frame(ts) {
        if (eng) {
            if (eng.firing && eng.stepN < NSTEPS) { eng.step(opt.speed); draw(); }
            else if (!everFired || ts - last > 50) { draw(); last = ts; }
            if (eng.stepN >= NSTEPS) eng.firing = false;
        }
        requestAnimationFrame(frame);
    }

    // ---- interaction
    function fire() {
        everFired = true; eng.fire();
    }
    function reset() { eng.reset(); draw(); }
    $('[data-act=fire]').addEventListener('click', fire);
    $('[data-act=reset]').addEventListener('click', reset);
    root.querySelectorAll('.ssim-seg').forEach(g => g.addEventListener('click', e => {
        const b = e.target.closest('.ssim-segbtn'); if (!b) return;
        const k = g.dataset.seg, v = b.dataset.v;
        if (k === 'src') { setSource(v, false); return; }
        opt[k] = v; syncButtons(); draw();
    }));
    root.querySelectorAll('[data-opt]').forEach(el => el.addEventListener('input', () => {
        const k = el.dataset.opt;
        if (el.type === 'checkbox') opt[k] = el.checked; else opt[k] = Number(el.value);
        if (k === 'freq' || k === 'obj') rebuild(); else draw();
    }));
    function nearSource(e) {
        const r = main.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        return Math.hypot(x - SRC_IX * cssW / NX, y - (SKY + HYD_IY * cssW / NX)) < 22;
    }
    main.addEventListener('pointerdown', e => { if (nearSource(e)) fire(); });
    main.addEventListener('pointermove', e => { main.style.cursor = nearSource(e) ? 'pointer' : 'default'; });

    if (window.ResizeObserver) new ResizeObserver(resize).observe(main.parentElement); else window.addEventListener('resize', resize);
    setSource('airgun', false);
    resize();
    requestAnimationFrame(frame);
})();
