/* Academy hero banners: one vessel crosses the banner from left to right, and each topic has its own
   cross-profile animation (wavefronts, echoes, towfish, beacons, rays, tide...).
   The scene is chosen from the page file name. Canvas only, no libraries.
   Respects prefers-reduced-motion (still frame) and pauses when off screen. */
(function () {
    'use strict';
    var heroes = document.querySelectorAll('.page-hero');
    if (!heroes.length) return;
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var file = (location.pathname.split('/').pop() || '').replace('.html', '').toLowerCase();
    var SCENES = { bathymetry: 'bathymetry', sonography: 'sonography', seismic: 'seismic', magnetic: 'magnetic',
        usbl: 'usbl', calibrations: 'usbl', lbl: 'lbl', ins: 'ins', svp: 'svp', tide: 'tide' };
    var scene = SCENES[file] || 'bathymetry';

    var WHITE = '255,255,255', CYAN = '0,180,216', ORANGE = '255,176,64';

    function setup(hero) {
        var cv = document.createElement('canvas');
        cv.setAttribute('aria-hidden', 'true');
        cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;';
        hero.insertBefore(cv, hero.firstChild);
        var ctx = cv.getContext('2d'), W = 0, H = 0, dpr = 1, visible = true, t0 = performance.now();
        var surf = 0, D0 = 0, C = 1, V = 50, rays = null;

        /* ---------- geometry ---------- */
        function tideOff(t) { return scene === 'tide' ? Math.sin(t * 0.55) * 11 : 0; }
        function surfAt(t) { return surf + tideOff(t); }
        function bedAt(x) {
            var u = x / W;
            var y = surf + D0 + (0.07 * Math.sin(u * 6.2 + 0.6) + 0.035 * Math.sin(u * 15 + 1.3) + 0.012 * Math.sin(u * 41)) * H * 0.8;
            if (scene === 'sonography') y -= 15 * Math.exp(-Math.pow((x - W * 0.5) / 16, 2));   // boulder
            return y;
        }
        function shipX(t) { var m = 70; return ((t * V) % (W + 2 * m)) - m; }
        function eachPing(t, P, maxAge, cb) {
            for (var n = Math.floor((t - maxAge) / P); n <= Math.floor(t / P); n++) {
                var te = n * P; if (te < 0) continue;
                cb(shipX(te), surfAt(te), t - te, n);
            }
        }
        function waterClip(t) {           // region between the sea surface and the seabed
            ctx.beginPath(); ctx.moveTo(0, surfAt(t)); ctx.lineTo(W, surfAt(t));
            for (var x = W; x >= 0; x -= 8) ctx.lineTo(x, bedAt(x));
            ctx.closePath(); ctx.clip();
        }
        function ring(x, y, r, col, a, w) {
            if (r <= 0 || a <= 0) return;
            ctx.lineWidth = w || 2; ctx.strokeStyle = 'rgba(' + col + ',' + a + ')';
            ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
        }
        function dot(x, y, r, col, a) { ctx.fillStyle = 'rgba(' + col + ',' + a + ')'; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); }
        function line(x1, y1, x2, y2, col, a, w, dash) {
            ctx.lineWidth = w || 1; ctx.strokeStyle = 'rgba(' + col + ',' + a + ')'; ctx.setLineDash(dash || []);
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
        }
        function fade(age, max) { return Math.max(0, 1 - age / max); }

        function ship(x, y, s) {
            ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
            ctx.fillStyle = 'rgba(255,255,255,.95)';
            ctx.beginPath(); ctx.moveTo(-34, -10); ctx.lineTo(38, -10); ctx.lineTo(28, 5); ctx.lineTo(-28, 5); ctx.closePath(); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,.78)'; ctx.fillRect(-14, -22, 20, 12); ctx.fillRect(-8, -29, 8, 7);
            ctx.restore();
        }

        /* ---------- scenes (all drawn in the cross-profile view, vessel moving left to right) ---------- */
        function sBathymetry(t) {
            var maxAge = 4.4;
            eachPing(t, 1.7, maxAge, function (xe, ye, age) {
                var r = age * C, a = fade(age, maxAge), D = bedAt(xe) - ye;
                ctx.save(); waterClip(t);
                ring(xe, ye, r, WHITE, .8 * a, 2.2); ring(xe, ye, r - 13, WHITE, .35 * a, 1.2);
                ring(xe, ye + 2 * D, r, CYAN, .9 * a, 2.2);                    // echo (image source)
                ctx.restore();
                if (r > D) { var h = Math.sqrt(r * r - D * D); [-1, 1].forEach(function (d) { var x = xe + d * h; if (x > 0 && x < W) dot(x, bedAt(x), 3, CYAN, a); }); }
            });
            var sx = shipX(t), sy = surfAt(t) + 8, D = bedAt(sx) - sy;       // multibeam swath of the moving vessel
            for (var b = -6; b <= 6; b++) { var ex = sx + Math.tan(b * 0.15) * D; line(sx, sy, ex, bedAt(ex), WHITE, .12, 1); }
            var xa = sx - Math.tan(0.9) * D, xb = sx + Math.tan(0.9) * D;
            ctx.strokeStyle = 'rgba(' + CYAN + ',.7)'; ctx.lineWidth = 2.5; ctx.beginPath();
            for (var x = xa; x <= xb; x += 6) x === xa ? ctx.moveTo(x, bedAt(x) - 1) : ctx.lineTo(x, bedAt(x) - 1); ctx.stroke();
        }

        function sSonography(t) {
            var sx = shipX(t), fx = sx - 90, alt = 46, fy = bedAt(fx) - alt;
            var bx = W * 0.5, by = bedAt(bx) - 1, maxAge = 3.2;
            eachPing(t, 1.1, maxAge, function (xe, ye, age) {
                var fxe = xe - 90, fye = bedAt(fxe) - alt, r = age * C * 1.1, a = fade(age, maxAge);
                ctx.save(); waterClip(t);
                ctx.lineWidth = 2.2; ctx.strokeStyle = 'rgba(' + WHITE + ',' + .75 * a + ')';
                [[0.15, 1.3], [Math.PI - 1.3, Math.PI - 0.15]].forEach(function (s) { ctx.beginPath(); ctx.arc(fxe, fye, r, s[0], s[1]); ctx.stroke(); });
                ctx.restore();
                var dz = bedAt(fxe) - fye;                                           // echo travelling out along the seabed
                if (r > dz) { var h = Math.sqrt(r * r - dz * dz); [-1, 1].forEach(function (d) { var x = fxe + d * h; if (x > 0 && x < W) { dot(x, bedAt(x), 3.2, CYAN, a); } }); }
            });
            // towfish and cable
            ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(sx - 22, surfAt(t) + 4); ctx.quadraticCurveTo(sx - 60, fy - 20, fx, fy); ctx.stroke();
            ctx.fillStyle = 'rgba(255,176,64,.95)'; ctx.beginPath(); ctx.ellipse(fx, fy, 11, 4.5, 0, 0, 6.2832); ctx.fill();
            // lateral beams and the acoustic shadow behind the boulder
            line(fx, fy, fx + 300, fy + 300 * Math.tan(0.6), WHITE, .10, 1); line(fx, fy, fx - 300, fy + 300 * Math.tan(0.6), WHITE, .10, 1);
            var side = bx > fx ? 1 : -1, dist = Math.abs(bx - fx), top = by - 14;
            if (dist < 420 && dist > 25) {
                var slope = (top - fy) / (bx - fx), xs = bx;
                for (var i = 0; i < 260; i++) { xs += side * 2; if (fy + slope * (xs - fx) >= bedAt(xs)) break; }
                ctx.fillStyle = 'rgba(0,15,50,.55)'; ctx.beginPath(); ctx.moveTo(bx, top);
                ctx.lineTo(xs, bedAt(xs)); for (var x = xs; side > 0 ? x >= bx : x <= bx; x -= side * 4) ctx.lineTo(x, bedAt(x)); ctx.closePath(); ctx.fill();
            }
        }

        function sSeismic(t) {
            var L1 = function (x) { return bedAt(x) + 26 + 5 * Math.sin(x * 0.02); }, L2 = function (x) { return bedAt(x) + 56 + 8 * Math.sin(x * 0.013 + 1); };
            [L1, L2].forEach(function (L, i) {
                ctx.strokeStyle = 'rgba(255,255,255,' + (i ? .16 : .28) + ')'; ctx.lineWidth = 1.2; ctx.beginPath();
                for (var x = 0; x <= W; x += 6) x ? ctx.lineTo(x, L(x)) : ctx.moveTo(x, L(x)); ctx.stroke();
            });
            var sx = shipX(t), sy = surfAt(t), maxAge = 4.6;
            eachPing(t, 2.3, maxAge, function (xe, ye, age) {
                xe -= 28; var r = age * C, a = fade(age, maxAge), D = bedAt(xe) - ye, d1 = L1(xe) - ye;
                ctx.save(); waterClip(t); ring(xe, ye, r, WHITE, .8 * a, 2.2); ctx.restore();
                ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();            // below the seabed: slower wave
                ctx.beginPath(); ctx.moveTo(0, H); for (var x = 0; x <= W; x += 8) ctx.lineTo(x, bedAt(x)); ctx.lineTo(W, H); ctx.closePath(); ctx.clip();
                ring(xe, ye, Math.max(0, D + (r - D) * 0.7), WHITE, .45 * a, 1.6); ctx.restore();
                ctx.save(); ctx.beginPath(); ctx.moveTo(0, surfAt(t)); ctx.lineTo(W, surfAt(t));  // reflection from layer 1
                for (x = W; x >= 0; x -= 8) ctx.lineTo(x, L1(x)); ctx.closePath(); ctx.clip();
                ring(xe, ye + 2 * d1, r * 0.92, CYAN, .8 * a, 2); ctx.restore();
            });
            // airgun and streamer with hydrophones
            ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(sx - 34, sy + 3); ctx.lineTo(sx - 190, sy + 14); ctx.stroke();
            for (var h = 0; h < 8; h++) dot(sx - 60 - h * 17, sy + 5 + (h * 17 + 26) / 190 * 11, 2.2, ORANGE, .95);
            dot(sx - 28, sy + 8, 3, ORANGE, 1);
        }

        function sMagnetic(t) {
            var T = [W * 0.3, W * 0.58, W * 0.82].map(function (x, i) { return { x: x, s: [1, -0.8, 1.2][i] }; });
            T.forEach(function (o, i) {
                var y = bedAt(o.x) + 12;
                ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
                for (var k = 0; k < 3; k++) {                                          // pulsing field lines around the buried target
                    var r = ((t * 22 + k * 36 + i * 17) % 108), a = 1 - r / 108;
                    ctx.strokeStyle = 'rgba(' + CYAN + ',' + .8 * a + ')'; ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]);
                    ctx.beginPath(); ctx.ellipse(o.x, y, r * 1.5, r, 0, 0, 6.2832); ctx.stroke(); ctx.setLineDash([]);
                }
                ctx.restore(); ctx.fillStyle = 'rgba(255,176,64,.95)'; ctx.beginPath(); ctx.arc(o.x, y, 5, 0, 6.2832); ctx.fill();
            });
            var sx = shipX(t), fx = sx - 80, fy = bedAt(fx) - 36;
            ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(sx - 22, surfAt(t) + 4); ctx.quadraticCurveTo(sx - 50, fy - 16, fx, fy); ctx.stroke();
            ctx.fillStyle = 'rgba(255,176,64,.95)'; ctx.beginPath(); ctx.ellipse(fx, fy, 10, 4, 0, 0, 6.2832); ctx.fill();
            // magnetic anomaly trace recorded up to the sensor
            var base = H * 0.92, f = function (x) { var s = 0; T.forEach(function (o) { var u = (x - o.x) / 46; s += o.s * 26 * (1 - 2 * u * u) / Math.pow(1 + u * u, 2.5); }); return s; };
            ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, base); ctx.lineTo(W, base); ctx.stroke();
            ctx.strokeStyle = 'rgba(' + CYAN + ',.95)'; ctx.lineWidth = 2; ctx.beginPath();
            for (var x = 0; x <= fx; x += 3) x ? ctx.lineTo(x, base - f(x)) : ctx.moveTo(x, base - f(x)); ctx.stroke();
            if (fx > 0 && fx < W) dot(fx, base - f(fx), 3.4, ORANGE, 1);
        }

        function beacon(x, y, glow) {
            ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.fillRect(x - 5, y - 9, 10, 9); dot(x, y - 11, 2.4, ORANGE, 1);
            if (glow > 0) ring(x, y - 11, 6 + 10 * (1 - glow), ORANGE, glow, 1.6);
        }
        function interrogate(t, bs, P, maxAge) {      // ship pings, every beacon answers when the front reaches it
            eachPing(t, P, maxAge, function (xe, ye, age) {
                var r = age * C, a = fade(age, maxAge); ye += 6;
                ctx.save(); waterClip(t); ring(xe, ye, r, WHITE, .8 * a, 2.2);
                bs.forEach(function (b) { var by = bedAt(b) - 11, d = Math.hypot(b - xe, by - ye), ra = (age - d / C) * C; if (ra > 0) ring(b, by, ra, CYAN, .95 * a, 2.2); });
                ctx.restore();
            });
        }
        function sUSBL(t) {
            var bx = W * 0.5, by = bedAt(bx), sx = shipX(t), sy = surfAt(t) + 14;
            interrogate(t, [bx], 2.6, 5);
            line(sx, sy, bx, by - 11, WHITE, .35, 1.2, [6, 5]);
            ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx, surfAt(t)); ctx.lineTo(sx, sy); ctx.stroke(); dot(sx, sy, 3.2, ORANGE, 1);
            beacon(bx, by, 0);
        }
        function sLBL(t) {
            var bs = [W * 0.2, W * 0.5, W * 0.8], sx = shipX(t), sy = surfAt(t) + 14;
            interrogate(t, bs, 3.4, 5.4);
            bs.forEach(function (b) { line(sx, sy, b, bedAt(b) - 11, WHITE, .16, 1, [5, 6]); beacon(b, bedAt(b), 0); });
            dot(sx, sy, 3.2, ORANGE, 1);
        }
        function sINS(t) {
            var sx = shipX(t), sy = surfAt(t), vx = sx - 10, vy = surf + D0 * 0.62;       // vehicle below the vessel
            var P = 5, k = (t % P), drift = 26 * (k / P) * Math.sin(Math.floor(t / P) * 1.9 + 1);
            for (var i = 0; i < 40; i++) { var xx = vx - i * 9; dot(xx, vy + Math.sin(xx * .02) * 3, 1.4, WHITE, .5 * (1 - i / 40)); }   // true track
            for (i = 0; i < 40; i++) { xx = vx - i * 9; dot(xx + drift * (1 - i / 40) * 0.8, vy + 7 + Math.sin(xx * .02) * 3, 1.5, ORANGE, .75 * (1 - i / 40)); } // INS estimate
            ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.ellipse(vx, vy, 14, 5, 0, 0, 6.2832); ctx.fill();
            ctx.fillStyle = 'rgba(' + ORANGE + ',.9)'; ctx.beginPath(); ctx.ellipse(vx + drift, vy + 7, 14, 5, 0, 0, 6.2832); ctx.globalAlpha = .55; ctx.fill(); ctx.globalAlpha = 1;
            eachPing(t, P, 3.6, function (xe, ye, age) {       // acoustic fix from the vessel corrects the drift
                var r = age * C, a = fade(age, 3.6); ye += 6;
                ctx.save(); waterClip(t); ring(xe, ye, r, WHITE, .8 * a, 2.2); ring(xe, ye, r - 13, CYAN, .8 * a, 1.6); ctx.restore();
            });
            line(sx, sy + 10, vx, vy - 4, WHITE, .3, 1.2, [5, 5]);
        }

        function buildRays() {                          // sound speed profile with a minimum at mid-depth bends the rays
            var Z = D0 * 1.6, cf = function (y) { var f = Math.min(1.6, Math.max(0, y / Z)) / 1.6; return 0.9 + 0.4 * Math.pow(f - 0.5, 2); };
            rays = []; var maxTau = 6 * C;
            for (var a = -76; a <= 76; a += 3) {
                var th = a * Math.PI / 180, p = Math.sin(th) / cf(0), x = 0, y = 0, dirDown = 1, tau = 0, pts = [[0, 0, 0]];
                for (var i = 0; i < 900 && tau < maxTau; i++) {
                    var c = cf(y), s = p * c; if (Math.abs(s) >= 1) { dirDown = -dirDown; s = Math.sign(s) * 0.999; }
                    var cs = Math.sqrt(1 - s * s), ds = 3;
                    x += s * ds; y += dirDown * cs * ds; if (y < 0) { y = 0; dirDown = 1; } tau += ds / c;
                    pts.push([x, y, tau]); if (y > H) break;
                }
                rays.push(pts);
            }
            rays.cf = cf; rays.Z = Z;
        }
        function sSVP(t) {
            if (!rays) buildRays();
            var maxAge = 4.8;
            eachPing(t, 2.4, maxAge, function (xe, ye, age) {
                var tau = age * C, a = fade(age, maxAge), poly = [];
                rays.forEach(function (pts) {
                    var lo = 0, hi = pts.length - 1; if (pts[hi][2] < tau) return;
                    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (pts[m][2] < tau) lo = m; else hi = m; }
                    poly.push([xe + pts[hi][0], ye + 6 + pts[hi][1]]);
                });
                ctx.save(); waterClip(t); ctx.strokeStyle = 'rgba(' + WHITE + ',' + .8 * a + ')'; ctx.lineWidth = 2.2; ctx.beginPath();
                poly.forEach(function (q, i) { i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.stroke(); ctx.restore();
            });
            // CTD / SVP probe cast and the measured profile
            var sx = shipX(t), k = (t % 7) / 7, pd = Math.min(1, k * 1.25) * (bedAt(sx) - surf - 20);
            line(sx + 18, surfAt(t) + 2, sx + 18, surf + 6 + pd, WHITE, .6, 1.2); dot(sx + 18, surf + 8 + pd, 4, ORANGE, 1);
            var px = W - 70, top = surf + 10, hh = D0 - 20;
            line(px, top, px, top + hh, WHITE, .2, 1);
            ctx.strokeStyle = 'rgba(' + CYAN + ',.95)'; ctx.lineWidth = 2; ctx.beginPath();
            for (var j = 0; j <= 40; j++) { var f = j / 40, c = rays.cf(f * rays.Z * 0.62); var x = px + (c - 0.9) * 120 - 20, y = top + f * hh; j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
        }

        function sTide(t) {
            var maxAge = 4.4;
            eachPing(t, 1.9, maxAge, function (xe, ye, age) {
                var r = age * C, a = fade(age, maxAge), D = bedAt(xe) - ye;
                ctx.save(); waterClip(t); ring(xe, ye, r, WHITE, .8 * a, 2.2); ring(xe, ye + 2 * D, r, CYAN, .9 * a, 2.2); ctx.restore();
            });
            // tide staff with the datum and the moving sea level
            var gx = W - 70, top = surf - 30, bot = surf + D0 * 0.9;
            line(gx, top, gx, bot, WHITE, .6, 3);
            for (var i = 0; i <= 8; i++) line(gx - 8, top + i * (bot - top) / 8, gx + 2, top + i * (bot - top) / 8, WHITE, .7, 1.2);
            line(0, surf, W, surf, WHITE, .22, 1, [4, 6]);                              // chart datum
            var ly = surfAt(t); ctx.fillStyle = 'rgba(' + ORANGE + ',.95)'; ctx.beginPath(); ctx.moveTo(gx + 3, ly); ctx.lineTo(gx + 16, ly - 6); ctx.lineTo(gx + 16, ly + 6); ctx.closePath(); ctx.fill();
        }

        var SCENEFN = { bathymetry: sBathymetry, sonography: sSonography, seismic: sSeismic, magnetic: sMagnetic, usbl: sUSBL, lbl: sLBL, ins: sINS, svp: sSVP, tide: sTide };

        /* ---------- frame ---------- */
        function draw(t) {
            ctx.clearRect(0, 0, W, H);
            var sl = surfAt(t);
            ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.5; ctx.beginPath();           // sea surface
            for (var x = 0; x <= W; x += 6) { var y = sl + Math.sin(x * 0.03 + t * 1.4) * 1.6; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
            ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0, H);                                                        // seabed (cross profile)
            for (x = 0; x <= W; x += 6) ctx.lineTo(x, bedAt(x));
            ctx.lineTo(W, H); ctx.closePath();
            var g = ctx.createLinearGradient(0, H * 0.55, 0, H); g.addColorStop(0, 'rgba(0,25,70,.55)'); g.addColorStop(1, 'rgba(0,25,70,.85)');
            ctx.fillStyle = g; ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1.6; ctx.beginPath();
            for (x = 0; x <= W; x += 6) x ? ctx.lineTo(x, bedAt(x)) : ctx.moveTo(x, bedAt(x)); ctx.stroke();
            SCENEFN[scene](t);
            var s = Math.max(0.8, Math.min(1.2, W / 1100)), bob = Math.sin(t * 1.3) * 1.5;
            ship(shipX(t), sl - 6 + bob, s);
        }

        function resize() {
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            W = hero.clientWidth; H = hero.clientHeight;
            cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            surf = H * 0.2; D0 = H * 0.76 - surf; C = D0 * 1.15 / 3.4; V = Math.max(40, W / 24); rays = null;
            draw(reduce ? 6.5 : Math.max(0, (performance.now() - t0) / 1000));
        }
        function loop(now) { if (visible && !document.hidden) draw(Math.max(0, (now - t0) / 1000)); requestAnimationFrame(loop); }
        resize();
        if ('ResizeObserver' in window) new ResizeObserver(resize).observe(hero); else window.addEventListener('resize', resize);
        if (!reduce) {
            if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(hero);
            requestAnimationFrame(loop);
        }
    }
    heroes.forEach(setup);
})();
