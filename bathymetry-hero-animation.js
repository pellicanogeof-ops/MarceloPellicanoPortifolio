/* Home page, Academy slide: a vessel crosses one window in plan view. Pass 1 (left to right) reveals a synthetic multibeam point cloud; the next passes (right to left)
   replace it with synthetic side-scan sonar, then a synthetic magnetic anomaly map, then the multibeam again, in a loop.
   All data are invented (noise + a few targets), not real surveys. Plain JS + canvas, no libraries. */
(function () {
    'use strict';
    const slide = document.querySelector('.anim-slide'); if (!slide) return;
    const cv = slide.querySelector('canvas'), ctx = cv.getContext('2d');
    const PASS_MS = 3300, GAP_MS = 200, HOLD_MS = 2600, reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0, H = 0, gen = 0, cloud = null, t0 = performance.now(), raf = 0, active = true, dpr = 1, lastKey = '';

    function rnd(ix, iy) { let n = ix * 374761393 + iy * 668265263; n = (n ^ (n >> 13)) * 1274126177; return ((n ^ (n >> 16)) >>> 0) / 4294967295; }
    function vnoise(x, y) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
        const a = rnd(ix, iy), b = rnd(ix + 1, iy), c = rnd(ix, iy + 1), d = rnd(ix + 1, iy + 1); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; }
    function hsl(h, s, l) { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return [Math.round(255 * f(0)), Math.round(255 * f(8)), Math.round(255 * f(4))]; }
    const CAP = () => 0;                        // space kept below the bands for the slide text
    // ---------- the three synthetic data sets (each one fills one band of the same size) ----------
    function mbesBand(w, h) {                                       // dense point cloud, rainbow = depth
        const gw = Math.min(600, Math.round(w / 2)), gh = Math.max(24, Math.round(gw * h / w)), dep = new Float32Array(gw * gh); let mn = 1e9, mx = -1e9;
        for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
            const u = x / gw, v = y / gh, k = 600 / gw;
            const channel = -14 * Math.exp(-Math.pow((v - (0.5 + 0.18 * Math.sin(u * 7))) / 0.12, 2));                // a meandering channel
            const ridge = 10 * Math.exp(-Math.pow((u - 0.72) / 0.07, 2)) * (0.6 + 0.4 * Math.sin(v * 9));            // a ridge
            const d = 60 + 14 * u + channel - ridge + 12 * (vnoise(x * k / 70, y * k / 40) - .5) + 4 * (vnoise(x * k / 16 + 5, y * k / 12) - .5) + 1.6 * (vnoise(x * k / 4, y * k / 4) - .5);
            dep[y * gw + x] = d; if (d < mn) mn = d; if (d > mx) mx = d;
        }
        const NB = 64, SH = 4, lut = []; for (let i = 0; i < NB; i++) for (let j = 0; j < SH; j++) lut.push('rgb(' + hsl(270 * i / (NB - 1), 92, 44 + j * 5).join(',') + ')');
        const buckets = lut.map(() => []), N = Math.round(w * h / (w < 600 ? 2.2 : 1.5)); let seed = 777; const r = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
        for (let n = 0; n < N; n++) {
            const x = r() * w, y = r() * h, fx = x / w * (gw - 1), fy = y / h * (gh - 1), ix = Math.min(gw - 2, fx | 0), iy = Math.min(gh - 2, fy | 0), ax = fx - ix, ay = fy - iy;
            const d00 = dep[iy * gw + ix], d10 = dep[iy * gw + ix + 1], d01 = dep[(iy + 1) * gw + ix], d11 = dep[(iy + 1) * gw + ix + 1];
            const d = d00 * (1 - ax) * (1 - ay) + d10 * ax * (1 - ay) + d01 * (1 - ax) * ay + d11 * ax * ay, t = (d - mn) / (mx - mn);
            buckets[Math.round(Math.max(0, Math.min(1, t)) * (NB - 1)) * SH + Math.max(0, Math.min(SH - 1, Math.round((d10 - d00 + d01 - d00) * -0.5 + 1.5)))].push(x, y);
        }
        const c = document.createElement('canvas'); const q = Math.min(dpr, 1.5); c.width = Math.round(w * q); c.height = Math.round(h * q); const g = c.getContext('2d'); g.scale(q, q);
        g.fillStyle = '#071a2f'; g.fillRect(0, 0, w, h); const ps = w < 600 ? 1.6 : 1.9;
        buckets.forEach((bk, i) => { if (!bk.length) return; g.fillStyle = lut[i]; for (let j = 0; j < bk.length; j += 2) g.fillRect(bk[j], bk[j + 1], ps, ps); });
        return c;
    }
    const BK = 0.55;                                                // side-scan and magnetic layers are computed at this fraction of the size (faster) and drawn smoothed up
    function sssBand(W0, H0) {                                      // side-scan: port and starboard of the track, nadir gap, targets with shadows
        const w = Math.ceil(W0 * BK), h = Math.ceil(H0 * BK), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), id = g.createImageData(w, h), cy = H0 / 2;
        const T = [[.12, .78, 7, 0], [.2, .24, 6, 0], [.31, .86, 9, 0], [.42, .17, 7, 0], [.5, .7, 11, 1], [.58, .3, 6, 0], [.68, .9, 8, 0], [.77, .12, 8, 0], [.86, .72, 7, 0], [.93, .28, 10, 0]];   // x, |offset|, size, wreck
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const X = x / BK, Y = y / BK, off = (Y - cy) / (H0 / 2), side = off < 0 ? -1 : 1, a = Math.abs(off), i = (y * w + x) * 4;
            if (a < 0.07) { const q = 18 + 25 * rnd(x, y); id.data[i] = q; id.data[i + 1] = q * .85; id.data[i + 2] = q * .5; id.data[i + 3] = 255; continue; }  // nadir (water column)
            const patch = .35 + .5 * vnoise(X / 90, Y / 30) + .2 * (vnoise(X / 22 + 3, Y / 9) - .5), ripple = X > W0 * .1 && X < W0 * .3 && a > .5 ? .18 * Math.sin(X / 3.2 + Y / 11) : 0;
            let v = patch * (.45 + .9 * rnd(x * 3 + 1, y * 5 + 2)) * (.7 + .5 * Math.min(1, a * 1.4)) + ripple;
            for (const [tx, to, sz, wk] of T) {
                const px = tx * W0, ty = cy + (tx * 10 % 2 < 1 ? 1 : -1) * to * (H0 / 2) * .9, dx = X - px, dy = Y - ty, sx = wk ? sz * 3.2 : sz, sy = wk ? sz * 1.1 : sz;
                const d = (dx * dx) / (sx * sx) + (dy * dy) / (sy * sy); if (d < 1) v += 1.1 * (1 - d);
                const away = (ty - cy) > 0 ? 1 : -1, sdy = (Y - ty) * away;                                   // shadow runs away from the track
                if (sdy > sy * .6 && sdy < sy * .6 + sz * 3.2 && Math.abs(dx) < sx * (1 - (sdy - sy * .6) / (sz * 3.6))) v *= 0.12;
            }
            v = Math.max(0, Math.min(1.25, v)); id.data[i] = Math.min(255, 300 * v); id.data[i + 1] = Math.min(255, 300 * v * .82); id.data[i + 2] = Math.min(255, 300 * v * .5); id.data[i + 3] = 255;
        }
        g.putImageData(id, 0, 0); return c;
    }
    function magBand(W0, H0) {                                      // total-field anomaly: dipoles, a buried pipeline and a regional trend
        const w = Math.ceil(W0 * BK), h = Math.ceil(H0 * BK), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), id = g.createImageData(w, h);
        const D = [[.16, .4, 1, 70], [.33, .7, -1, 50], [.47, .3, 1, 110], [.62, .65, 1, 60], [.8, .35, -1, 90], [.91, .7, 1, 45]];   // x, y, polarity, strength (nT)
        const stops = [[0, [30, 40, 150]], [.25, [40, 160, 220]], [.5, [225, 232, 225]], [.75, [250, 170, 50]], [1, [190, 25, 25]]];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const X = x / BK, Y = y / BK, u = X / W0, v = Y / H0; let a = 12 * (u - .5) + 6 * (v - .5) + 9 * (vnoise(X / 120, Y / 60) - .5) + 3 * (vnoise(X / 25, Y / 18) - .5);
            for (const [dx, dy, p, A] of D) { const rx = (X - dx * W0) / (H0 * .1), ry = (Y - dy * H0) / (H0 * .1); a += p * A * (Math.exp(-((rx - .5) ** 2 + ry ** 2)) - .7 * Math.exp(-((rx + .5) ** 2 + ry ** 2))); }
            const dl = Math.abs((Y - H0 * (.62 - .3 * u)) / H0); a += 38 * Math.exp(-Math.pow(dl / .035, 2)) * (0.7 + .3 * Math.sin(X / 30));    // a buried pipeline
            const t = Math.max(0, Math.min(1, .5 + a / 110)); let k = 0; while (k < 3 && t > stops[k + 1][0]) k++;
            const f = (t - stops[k][0]) / (stops[k + 1][0] - stops[k][0]), i = (y * w + x) * 4;
            for (let q = 0; q < 3; q++) id.data[i + q] = stops[k][1][q] + (stops[k + 1][1][q] - stops[k][1][q]) * f; id.data[i + 3] = 255;
        }
        g.putImageData(id, 0, 0); return c;
    }
    // layers are built one after the other (MBES first, it is needed at once) so the page never freezes
    function buildAll() { const L = { layers: [null, null, null], gen: ++gen }; const steps = [() => mbesBand(W, H), () => sssBand(W, H), () => magBand(W, H)];
        steps.forEach((fn, i) => setTimeout(() => { if (L.gen !== gen) return; try { L.layers[i] = fn(); } catch (err) { console.error('Academy animation:', err); } if (i === 0) { t0 = performance.now(); if (active && !raf) raf = requestAnimationFrame(loop); } }, 30 + i * 60));
        return L; }
    function vessel(x, y, k, dir) {
        ctx.save(); ctx.translate(x, y); ctx.scale(k * dir, k);
        ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(2, 3, 34, 9, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#9c2b2b'; ctx.beginPath(); ctx.moveTo(-34, -8); ctx.lineTo(18, -8); ctx.quadraticCurveTo(36, -6, 42, 0); ctx.quadraticCurveTo(36, 6, 18, 8); ctx.lineTo(-34, 8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#c9c4ae'; ctx.fillRect(-31, -6, 38, 12); ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = .6; for (let i = -28; i < 6; i += 5) { ctx.beginPath(); ctx.moveTo(i, -6); ctx.lineTo(i, 6); ctx.stroke(); }
        ctx.fillStyle = '#b4bcc4'; ctx.beginPath(); ctx.moveTo(8, -7); ctx.lineTo(20, -7); ctx.quadraticCurveTo(32, -5, 36, 0); ctx.quadraticCurveTo(32, 5, 20, 7); ctx.lineTo(8, 7); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(21, 0, 4.2, 0, 7); ctx.fill(); ctx.restore();
    }
    // sequence: pass 0 (left to right) shows the MBES data; passes 1-3 (right to left) cover the old data with SSS, then magnetic, then MBES again
    const ORDER = [0, 1, 2, 0], TAGS = ['MBES · depth', 'SSS · backscatter', 'Magnetic · anomaly'];
    function draw(now) {
        if (!cloud) return; const e = reduce ? 1e9 : (now - t0), per = PASS_MS + GAP_MS, L = cloud.layers;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#071a2f'; ctx.fillRect(0, 0, W, H);
        const pass = Math.min(ORDER.length - 1, Math.max(0, Math.floor(e / per))), r = e - pass * per, frac = Math.max(0, Math.min(1, r / PASS_MS)), running = e >= 0 && r < PASS_MS && e < ORDER.length * per;
        const cut = (img, x0, x1) => { if (img && x1 - x0 > .5) { const f = img.width / W, sx = Math.min(img.width - 1, Math.max(0, x0 * f)), sw = Math.min(img.width - sx, (x1 - x0) * f); if (sw > 0) ctx.drawImage(img, sx, 0, sw, img.height, x0, 0, x1 - x0, H); } };
        ctx.strokeStyle = 'rgba(255,255,255,.05)'; ctx.lineWidth = 1; for (let x = 0; x < W; x += W / 20) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
        let shipX, dir;
        if (pass === 0) {                                                                       // left to right over empty water: MBES appears behind the vessel
            dir = 1; shipX = -50 + frac * (W + 100); cut(L[ORDER[0]], 0, Math.max(0, Math.min(W, shipX)));
        } else {                                                                                // right to left: the new data replaces the old
            dir = -1; shipX = W + 50 - frac * (W + 100); const x = Math.max(0, Math.min(W, shipX));
            cut(L[ORDER[pass - 1]], 0, x); cut(L[ORDER[pass]], x, W);
        }
        if (running) {
            const k = Math.max(.9, Math.min(1.6, W / 800));
            ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 1.2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(shipX, 0); ctx.lineTo(shipX, H); ctx.stroke(); ctx.setLineDash([]);
            vessel(shipX, H * 0.38, k, dir);
        }
        const tag = TAGS[ORDER[pass]]; ctx.font = '600 ' + Math.max(11, Math.min(13, W / 90)) + 'px Roboto, Arial, sans-serif'; ctx.textAlign = 'left'; const tw = ctx.measureText(tag).width;
        ctx.fillStyle = 'rgba(5,24,43,.62)'; ctx.fillRect(12, 12, tw + 16, 22); ctx.fillStyle = '#fff'; ctx.fillText(tag, 20, 27);
    }
    function loop(now) { raf = 0; if (!active) return; draw(now); const e = now - t0; if (!reduce && e < 4 * (PASS_MS + GAP_MS) + HOLD_MS) raf = requestAnimationFrame(loop); }
    function size() {
        dpr = Math.min(window.devicePixelRatio || 1, 2); const w = slide.clientWidth, h = slide.clientHeight; if (!w || !h) return;
        const key = w + 'x' + h; if (key === lastKey) return; lastKey = key; W = w; H = h;
        cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cloud = buildAll(); draw(performance.now());
    }
    function restart() { t0 = performance.now(); if (!raf) raf = requestAnimationFrame(loop); }
    function init() {
        size(); if (window.ResizeObserver) { let tm; new ResizeObserver(() => { clearTimeout(tm); tm = setTimeout(size, 120); }).observe(slide); }
        // the animation starts from the left each time the slide becomes the visible one
        new MutationObserver(() => { active = slide.getAttribute('aria-hidden') !== 'true'; if (active) restart(); }).observe(slide, { attributes: true, attributeFilter: ['aria-hidden'] });
        active = slide.getAttribute('aria-hidden') !== 'true'; if (active) restart();
        window.__bathyHero = { jump: ms => { t0 = performance.now() - ms; draw(performance.now()); }, exportFull: () => '' };
    }
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(init);
})();
