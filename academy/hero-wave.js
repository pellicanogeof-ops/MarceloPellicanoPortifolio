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
    if (/^references/.test(file)) return;            // reference pages keep the plain, static blue banner
    var SCENES = { academy: 'rings', bathymetry: 'bathymetry', sonography: 'sonography', seismic: 'seismic', magnetic: 'magnetic',
        usbl: 'usbl', calibrations: 'usbl', lbl: 'lbl', ins: 'ins', svp: 'svp', tide: 'tide' };
    var scene = SCENES[file] || (file === 'academy' ? 'home' : 'bathymetry');
    var FIXED = scene === 'svp' || scene === 'tide';   // vessel stopped, the water moves

    var WHITE = '255,255,255', CYAN = '0,180,216', ORANGE = '255,176,64';

    function setup(hero) {
        var cv = document.createElement('canvas');
        cv.setAttribute('aria-hidden', 'true');
        cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;';
        hero.insertBefore(cv, hero.firstChild);
        var ctx = cv.getContext('2d'), W = 0, H = 0, dpr = 1, visible = true, t0 = performance.now();
        var surf = 0, D0 = 0, C = 1, V = 50, rays = null;

        /* ---------- geometry ---------- */
        function tideOff(t) { return scene === 'tide' ? Math.sin(t * 0.6) * 12 : 0; }
        function surfAt(t) { return surf + tideOff(t); }
        function bedAt(x) {
            var u = x / W;
            var y = surf + D0 + (0.07 * Math.sin(u * 6.2 + 0.6) + 0.035 * Math.sin(u * 15 + 1.3) + 0.012 * Math.sin(u * 41)) * H * 0.8;
            if (scene === 'sonography') y -= 15 * Math.exp(-Math.pow((x - W * 0.5) / 16, 2));   // boulder
            return y;
        }
        function shipX(t) { if (FIXED) return W * 0.15; var m = 70; return ((t * V) % (W + 2 * m)) - m; }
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
        function rings(t, P, maxAge) {             // circular wavefronts: direct (white) and reflected echo (cyan)
            eachPing(t, P, maxAge, function (xe, ye, age) {
                var r = age * C, a = fade(age, maxAge), D = bedAt(xe) - ye;
                ctx.save(); waterClip(t);
                ring(xe, ye, r, WHITE, .8 * a, 2.2); ring(xe, ye, r - 13, WHITE, .35 * a, 1.2);
                ring(xe, ye + 2 * D, r, CYAN, .9 * a, 2.2);
                ctx.restore();
            });
        }
        function sHome(t) { rings(t, 1.7, 4.4); }

        function beamEnd(x0, y0, ang) {                  // where a beam leaving (x0,y0) at angle ang from vertical meets the seabed
            var dx = Math.sin(ang), dy = Math.cos(ang), d = 0;
            while (d < 900) { d += 3; var x = x0 + dx * d, y = y0 + dy * d; if (y >= bedAt(x)) return [x, y, d]; }
            return [x0 + dx * d, y0 + dy * d, d];
        }
        function sBathymetry(t) {
            var Cb = D0 * 1.2, P = 1.7, ang = [];
            for (var b = -6; b <= 6; b++) ang.push(b * 0.16);
            eachPing(t, P, 3.2, function (xe, ye, age) {
                ye += 8;
                ang.forEach(function (a, i) {
                    var e = beamEnd(xe, ye, a), L = e[2], T = L / Cb;
                    if (age > 2 * T + 0.35) return;
                    var main = i === 6, ux = (e[0] - xe) / L, uy = (e[1] - ye) / L;
                    line(xe, ye, e[0], e[1], WHITE, main ? .30 : .16, main ? 1.6 : 1);
                    var s0 = age * Cb, tail = 30;
                    if (s0 <= L) {                                                   // direct path: down to the seabed
                        var a0 = Math.max(0, s0 - tail); line(xe + ux * a0, ye + uy * a0, xe + ux * s0, ye + uy * s0, WHITE, .95, main ? 3.6 : 2.6);
                    } else {                                                          // reverse path: echo back to the transducer
                        var r = s0 - L, h = L - r, h2 = Math.min(L, h + tail);
                        if (h > 0) line(xe + ux * h, ye + uy * h, xe + ux * h2, ye + uy * h2, CYAN, 1, main ? 3.6 : 2.6);
                        dot(e[0], e[1], 4.2 * Math.max(0, 1 - r / (L * 0.8)) + 1.5, CYAN, Math.max(0, 1 - r / L));
                    }
                });
            });
        }

        function sRings(t) {                       // Academy home: circular wavefronts only
            var maxAge = 4.6;
            eachPing(t, 1.7, maxAge, function (xe, ye, age) {
                var r = age * C, a = fade(age, maxAge), D = bedAt(xe) - ye;
                ctx.save(); waterClip(t);
                ring(xe, ye, r, WHITE, .8 * a, 2.2); ring(xe, ye, r - 13, WHITE, .35 * a, 1.2); ring(xe, ye + 2 * D, r, CYAN, .9 * a, 2.2);
                ctx.restore();
            });
        }

        function sSonography(t) {
            var sx = shipX(t), fx = sx - 90, alt = 62, fy = Math.max(surf + 30, bedAt(fx) - alt);
            var bx = W * 0.5, by = bedAt(bx) - 1, A1 = 0.3, A2 = 0.95;               // beam sector below the horizontal (rad)
            // the two beams: clear wedges, vertical fan seen in cross profile
            [-1, 1].forEach(function (d) {
                var L = 380, p1 = [fx + d * L * Math.cos(A1), fy + L * Math.sin(A1)], p2 = [fx + d * L * Math.cos(A2), fy + L * Math.sin(A2)];
                ctx.save(); waterClip(t);
                ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(p1[0], p1[1]); ctx.arc(fx, fy, L, d > 0 ? A1 : Math.PI - A1, d > 0 ? A2 : Math.PI - A2, d > 0 ? false : true); ctx.closePath(); ctx.fill();
                ctx.restore();
                ctx.save(); waterClip(t); line(fx, fy, p1[0], p1[1], WHITE, .8, 1.8); line(fx, fy, p2[0], p2[1], WHITE, .8, 1.8); ctx.restore();
                // pulse sweeping the wedge, out to the far range
                var k = (t % 1.3) / 1.3, rr = 40 + k * 340;
                ctx.save(); waterClip(t); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(' + CYAN + ',' + (1 - k) + ')'; ctx.beginPath();
                ctx.arc(fx, fy, rr, d > 0 ? A1 : Math.PI - A2, d > 0 ? A2 : Math.PI - A1); ctx.stroke(); ctx.restore();
                var dz = bedAt(fx) - fy;                                              // the echo point moves along the seabed
                if (rr > dz) { var h = Math.sqrt(rr * rr - dz * dz), x = fx + d * h; if (x > 0 && x < W) dot(x, bedAt(x), 4, ORANGE, 1 - k); }
            });
            // towfish and cable
            ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(sx - 22, surfAt(t) + 4); ctx.quadraticCurveTo(sx - 60, fy - 20, fx, fy); ctx.stroke();
            ctx.fillStyle = 'rgba(255,176,64,.98)'; ctx.beginPath(); ctx.ellipse(fx, fy, 12, 5, 0, 0, 6.2832); ctx.fill();
            // acoustic shadow behind the boulder
            var side = bx > fx ? 1 : -1, dist = Math.abs(bx - fx), top = by - 14;
            if (dist < 420 && dist > 25) {
                var slope = (top - fy) / (bx - fx), xs = bx;
                for (var i = 0; i < 260; i++) { xs += side * 2; if (fy + slope * (xs - fx) >= bedAt(xs)) break; }
                ctx.fillStyle = 'rgba(0,10,40,.7)'; ctx.beginPath(); ctx.moveTo(bx, top);
                ctx.lineTo(xs, bedAt(xs)); for (var x2 = xs; side > 0 ? x2 >= bx : x2 <= bx; x2 -= side * 4) ctx.lineTo(x2, bedAt(x2)); ctx.closePath(); ctx.fill();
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
            var sx = shipX(t), fx = sx - 80, fy = bedAt(fx) - 36;
            T.forEach(function (o, i) {
                var y = bedAt(o.x) + 12, near = Math.max(0, 1 - Math.abs(fx - o.x) / 140);       // brighter when the sensor passes
                ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
                for (var k = 0; k < 3; k++) {
                    var r = ((t * 22 + k * 36 + i * 17) % 108), a = 1 - r / 108;
                    ctx.strokeStyle = 'rgba(' + CYAN + ',' + Math.min(1, (.55 + .6 * near) * a) + ')'; ctx.lineWidth = 1.6 + 1.2 * near; ctx.setLineDash([5, 4]);
                    ctx.beginPath(); ctx.ellipse(o.x, y, r * 1.5, r, 0, 0, 6.2832); ctx.stroke(); ctx.setLineDash([]);
                }
                ctx.restore(); dot(o.x, y, 5 + 3 * near, ORANGE, 1);
            });
            ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(sx - 22, surfAt(t) + 4); ctx.quadraticCurveTo(sx - 50, fy - 16, fx, fy); ctx.stroke();
            ctx.fillStyle = 'rgba(255,176,64,.98)'; ctx.beginPath(); ctx.ellipse(fx, fy, 11, 4.5, 0, 0, 6.2832); ctx.fill();
            // amplified anomaly trace recorded up to the sensor
            var base = H * 0.82, AMP = 54, f = function (x) { var v = 0; T.forEach(function (o) { var u = (x - o.x) / 52; v += o.s * AMP * (1 - 2 * u * u + 0.9 * u) / Math.pow(1 + u * u, 2.5); }); return v; };
            line(0, base, W, base, WHITE, .3, 1, [4, 5]);
            ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(' + CYAN + ',1)'; ctx.lineWidth = 2.6; ctx.shadowColor = 'rgba(0,180,216,.9)'; ctx.shadowBlur = 8; ctx.beginPath();
            for (var x = 0; x <= fx; x += 3) x ? ctx.lineTo(x, base - f(x)) : ctx.moveTo(x, base - f(x)); ctx.stroke(); ctx.shadowBlur = 0;
            if (fx > 0 && fx < W) { line(fx, fy + 6, fx, base - f(fx), ORANGE, .35, 1, [3, 4]); dot(fx, base - f(fx), 4.6, ORANGE, 1); }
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
            var sx = shipX(t), sy = surfAt(t), vx = sx - 10, vy = surf + D0 * 0.62, P = 5;
            var k = (t % P), drift = 26 * (k / P) * Math.sin(Math.floor(t / P) * 1.9 + 1);
            for (var i = 0; i < 40; i++) { var xx = vx - i * 9; dot(xx, vy + Math.sin(xx * .02) * 3, 1.4, WHITE, .5 * (1 - i / 40)); }
            for (i = 0; i < 40; i++) { xx = vx - i * 9; dot(xx + drift * (1 - i / 40) * 0.8, vy + 7 + Math.sin(xx * .02) * 3, 1.5, ORANGE, .75 * (1 - i / 40)); }
            // DVL: bottom-lock beams
            [-0.42, 0.42].forEach(function (a) { var e = beamEnd(vx, vy + 4, a); line(vx, vy + 4, e[0], e[1], CYAN, .8, 1.4); dot(e[0], e[1], 3, CYAN, .5 + .5 * Math.sin(t * 8)); });
            ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.ellipse(vx, vy, 14, 5, 0, 0, 6.2832); ctx.fill();
            ctx.fillStyle = 'rgba(' + ORANGE + ',.9)'; ctx.beginPath(); ctx.ellipse(vx + drift, vy + 7, 14, 5, 0, 0, 6.2832); ctx.globalAlpha = .55; ctx.fill(); ctx.globalAlpha = 1;
            eachPing(t, P, 3.6, function (xe, ye, age) {
                var r = age * C, a = fade(age, 3.6); ye += 6;
                ctx.save(); waterClip(t); ring(xe, ye, r, WHITE, .8 * a, 2.2); ring(xe, ye, r - 13, CYAN, .8 * a, 1.6); ctx.restore();
            });
            line(sx, sy + 10, vx, vy - 4, WHITE, .3, 1.2, [5, 5]);
            if (W < 900) return;
            // rolling graphs: position error (INS only vs aided), DVL velocity, USBL fixes
            var pw = 230, ph = 44, px = W - pw - 22, py0 = surf + 34, Tw = 14, gap = 22;
            function panel(i, title) {
                var y0 = py0 + i * (ph + gap);
                ctx.fillStyle = 'rgba(0,25,70,.5)'; ctx.fillRect(px, y0, pw, ph);
                ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1; ctx.strokeRect(px + .5, y0 + .5, pw - 1, ph - 1);
                ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = '600 11px Roboto, Arial, sans-serif'; ctx.textBaseline = 'alphabetic'; ctx.fillText(title, px, y0 - 6);
                return y0;
            }
            function trace(y0, fn, col, w, dash) {
                ctx.strokeStyle = 'rgba(' + col + ',.95)'; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath();
                for (var j = 0; j <= 60; j++) { var tt = t - Tw + Tw * j / 60, v = fn(tt); var yy = y0 + ph - 5 - Math.max(0, Math.min(1, v)) * (ph - 10); j ? ctx.lineTo(px + pw * j / 60, yy) : ctx.moveTo(px + pw * j / 60, yy); }
                ctx.stroke(); ctx.setLineDash([]);
            }
            var y0 = panel(0, 'Position error: INS vs aided');
            trace(y0, function (tt) { return ((tt % 16 + 16) % 16) / 16 * 0.95 + 0.03 * Math.sin(tt * 9); }, ORANGE, 1.8, [4, 3]);
            trace(y0, function (tt) { return 0.12 + 0.05 * Math.sin(tt * 4.3) + 0.03 * Math.sin(tt * 11); }, CYAN, 2);
            y0 = panel(1, 'DVL velocity');
            trace(y0, function (tt) { return 0.55 + 0.06 * Math.sin(tt * 5) + 0.04 * Math.sin(tt * 13 + 1); }, WHITE, 2);
            y0 = panel(2, 'USBL fixes');
            for (var n = Math.floor((t - Tw) / P); n <= Math.floor(t / P); n++) {
                var te = n * P, xx2 = px + pw * (1 - (t - te) / Tw); if (te < 0 || xx2 < px) continue;
                for (var q = 0; q < 3; q++) dot(xx2 + q * 2, y0 + 10 + (0.5 + 0.35 * Math.sin(n * 2.7 + q * 1.9)) * (ph - 20), 3, CYAN, 1);
            }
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
            eachPing(t, 2.0, maxAge, function (xe, ye, age) {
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
            var gy = H * 0.9, gx0 = W * 0.06, gw = W * 0.34, Tw = 24;                      // tide curve, time scrolling to the left
            line(gx0, gy, gx0 + gw, gy, WHITE, .25, 1, [4, 5]);
            ctx.strokeStyle = 'rgba(' + CYAN + ',.95)'; ctx.lineWidth = 2; ctx.beginPath();
            for (var q = 0; q <= 100; q++) { var tt = t - Tw + Tw * q / 100, yy = gy - tideOff(tt) * 1.6; q ? ctx.lineTo(gx0 + gw * q / 100, yy) : ctx.moveTo(gx0 + gw * q / 100, yy); } ctx.stroke();
            dot(gx0 + gw, gy - tideOff(t) * 1.6, 3.6, ORANGE, 1);
            var ly = surfAt(t); ctx.fillStyle = 'rgba(' + ORANGE + ',.95)'; ctx.beginPath(); ctx.moveTo(gx + 3, ly); ctx.lineTo(gx + 16, ly - 6); ctx.lineTo(gx + 16, ly + 6); ctx.closePath(); ctx.fill();
        }

        var SCENEFN = { home: sHome, bathymetry: sBathymetry, sonography: sSonography, seismic: sSeismic, magnetic: sMagnetic, usbl: sUSBL, lbl: sLBL, ins: sINS, svp: sSVP, tide: sTide, rings: sRings };

        /* ---------- frame ---------- */
        function draw(t) {
            ctx.clearRect(0, 0, W, H);
            var sl = surfAt(t);
            ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.5; ctx.beginPath();           // sea surface
            for (var x = 0; x <= W; x += 6) { var y = sl + Math.sin(x * 0.03 + t * 1.4) * 1.6 + (FIXED ? Math.sin(x * 0.011 - t * 1.1) * 3.2 : 0); x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
            ctx.stroke();
            if (scene === 'svp') for (var q = 1; q <= 4; q++) {                                       // slowly moving water layers
                ctx.strokeStyle = 'rgba(255,255,255,.09)'; ctx.lineWidth = 1; ctx.beginPath();
                for (x = 0; x <= W; x += 8) { y = surf + q * D0 / 5 + Math.sin(x * 0.012 - t * 0.5 + q) * 5; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
                ctx.stroke();
            }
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
