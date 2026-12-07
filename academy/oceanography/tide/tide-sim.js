/* Interactive vertical-reference figure (tide, Figure 1). Plain JS + inline SVG, no libraries.
   Type h, N, T or D and press Enter: the figure and the other values update.
   Fixed illustrative assumptions (general knowledge, not survey values): antenna 6 m above the waterline,
   transducer 1 m below the waterline, mean sea level 1 m above chart datum. */
(function () {
    'use strict';
    const root = document.getElementById('tide-sim'); if (!root) return;
    const A = 6, DR = 1, Z0 = 1;                          // antenna above water, transducer draft, MSL above chart datum
    const st = { h: 37, N: 30, T: 2, D: 25 };             // h = N - Z0 + T + A
    const COL = { h: '#6a1b9a', N: '#2e7d32', T: '#0056b3', D: '#e8590c' };
    const INFO = { h: ['h', 'antenna, above ellipsoid'], N: ['N', 'geoid separation'], T: ['T', 'tide above chart datum'], D: ['D', 'depth below chart datum'] };
    const fmt = v => (Math.round(v * 100) / 100).toString();
    root.classList.add('tide-sim');
    root.innerHTML = `<div class="tide-form">
        ${['h', 'N', 'T', 'D'].map(k => `<label class="tide-f" data-k="${k}"><span class="tide-name" style="color:${COL[k]}"><b>${INFO[k][0]}</b> ${INFO[k][1]}</span><span class="tide-in"><input type="number" step="0.1" inputmode="decimal" id="td-${k}" value="${st[k]}"><i>m</i></span></label>`).join('')}
        <p class="tide-hint">Type a value and press <b>Enter</b>.</p>
        <div class="tide-der"><div><small>Datum above ellipsoid</small><strong data-o="S">–</strong></div><div><small>Echosounder depth</small><strong data-o="Dm">–</strong></div></div>
        <button type="button" class="button button-secondary tide-reset">Reset</button>
    </div>
    <div class="tide-stage"><svg viewBox="0 0 560 340" class="tide-svg" role="img" aria-label="Vertical references: ellipsoid, geoid, chart datum, sea surface and seabed with the distances h, N, T and D"></svg></div>
    <p class="tide-msg" data-el="msg" aria-live="polite"></p>`;
    const svg = root.querySelector('svg'), msg = root.querySelector('[data-el=msg]');
    const inp = k => root.querySelector('#td-' + k);
    function draw(changed, updated) {
        const { h, N, T, D } = st, S = N - Z0, sea = S + T, bed = S - D;
        // levels (value in m above the ellipsoid); spacing is stretched so that close levels stay readable
        const L = [['ell', 0], ['geo', N], ['dat', S], ['sea', sea], ['ant', h], ['bed', bed]].sort((a, b) => a[1] - b[1]);
        const vmin = L[0][1], vmax = L[L.length - 1][1], GAP = 24, TOP = 34, HS = 270, span = Math.max(vmax - vmin, 1e-6), lin = HS - GAP * (L.length - 1);
        const Y = {}; L.forEach(([k, v], i) => { Y[k] = TOP + HS - ((v - vmin) / span * lin + i * GAP); });
        const bx = { h: 420, N: 465, T: 510, D: 540 };
        const arrow = (k, x, y1, y2, lab) => { if (Math.abs(y1 - y2) < 1) return ''; const hi = changed === k || (updated || []).includes(k);
            return `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="${COL[k]}" stroke-width="${hi ? 3.5 : 2}" marker-start="url(#ta-${k})" marker-end="url(#ta-${k})"/><rect x="${x + 4}" y="${(y1 + y2) / 2 - 10}" width="${lab.length * 7 + 8}" height="20" fill="#fff" fill-opacity=".9" rx="3"/><text x="${x + 8}" y="${(y1 + y2) / 2 + 5}" font-size="13" font-weight="bold" fill="${COL[k]}">${lab}</text>`; };
        const line = (y, col, txt, dash) => `<line x1="10" y1="${y}" x2="410" y2="${y}" stroke="${col}" stroke-width="2" ${dash ? 'stroke-dasharray="8 5"' : ''}/><text x="12" y="${y - 5}" font-size="11.5" font-weight="bold" fill="${col}">${txt}</text>`;
        const yS = Y.sea, yA = Y.ant, yB = Y.bed;
        const defs = ['h', 'N', 'T', 'D'].map(k => `<marker id="ta-${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 Z" fill="${COL[k]}"/></marker>`).join('');
        let s = `<defs>${defs}</defs><rect width="560" height="340" fill="#fff"/>`;
        s += `<rect x="0" y="${yS}" width="560" height="${Math.max(0, 340 - yS)}" fill="#e6f4fb"/>`;
        s += `<path d="M0,${yB} Q100,${yB - 6} 200,${yB} T400,${yB} T560,${yB} L560,340 L0,340 Z" fill="#cdbf9f"/>`;
        s += `<path d="M0,${yS} q20,-6 40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0" fill="none" stroke="#00b4d8" stroke-width="2.5"/>`;
        // vessel: hull on the sea surface, mast up to the antenna
        const vx = 300;
        s += `<path d="M${vx - 70},${yS - 24} L${vx + 70},${yS - 24} L${vx + 54},${yS + 8} L${vx - 54},${yS + 8} Z" fill="#0056b3"/><rect x="${vx - 20}" y="${yS - 44}" width="46" height="20" fill="#fff" stroke="#0056b3" stroke-width="2"/>`;
        s += `<line x1="${vx + 40}" y1="${yS - 24}" x2="${vx + 40}" y2="${yA + 6}" stroke="#333" stroke-width="3"/><circle cx="${vx + 40}" cy="${yA}" r="6" fill="#333"/><text x="${vx + 32}" y="${yA + 4}" font-size="11" fill="#333" text-anchor="end">GNSS antenna</text>`;
        s += `<rect x="${vx - 13}" y="${yS + 9}" width="26" height="7" rx="2" fill="#00b4d8"/><text x="${vx}" y="${yS + 28}" font-size="11" fill="#333" text-anchor="middle">transducer</text>`;
        // reference lines
        s += line(Y.ell, '#6a1b9a', 'Reference ellipsoid (e.g. WGS 84)', false);
        s += line(Y.geo, '#2e7d32', 'Mean sea level ≈ geoid', true);
        s += line(Y.dat, '#e8590c', 'Chart datum (e.g. LAT, MLLW)', true);
        s += `<text x="12" y="${yS - 5 - (Math.abs(yS - Y.dat) < 16 || Math.abs(yS - Y.geo) < 16 ? 0 : 0)}" font-size="11.5" font-weight="bold" fill="#0056b3" text-anchor="start" ${Math.abs(yS - Y.dat) < 18 || Math.abs(yS - Y.geo) < 18 ? 'dy="-12"' : ''}>Sea surface now</text>`;
        s += `<text x="250" y="${yB + 18}" font-size="12" font-weight="bold" fill="#333">Seabed</text>`;
        // dimension arrows
        s += `<line x1="${vx + 40}" y1="${yA}" x2="${bx.h - 6}" y2="${yA}" stroke="#777" stroke-dasharray="3 3"/>`;
        s += arrow('h', bx.h, yA, Y.ell, 'h') + arrow('N', bx.N, Y.geo, Y.ell, 'N') + arrow('T', bx.T, yS, Y.dat, 'T') + arrow('D', bx.D, Y.dat, yB, 'D');
        svg.innerHTML = s;
        // legend values under each arrow are in the form
        root.querySelector('[data-o=S]').textContent = fmt(S) + ' m';
        root.querySelector('[data-o=Dm]').textContent = fmt(D + T - DR) + ' m';
        root.querySelectorAll('.tide-f').forEach(f => { const k = f.dataset.k; f.classList.toggle('tide-hot', (updated || []).includes(k)); f.classList.toggle('tide-edit', changed === k); });
    }
    function sync() { ['h', 'N', 'T', 'D'].forEach(k => { if (document.activeElement !== inp(k)) inp(k).value = fmt(st[k]); }); }
    function apply(k) {
        const raw = inp(k).value.trim().replace(',', '.'); const v = parseFloat(raw);
        if (!isFinite(v) || (k === 'D' && v < 0)) { inp(k).value = fmt(st[k]); msg.textContent = k === 'D' ? 'D must be zero or positive.' : 'Please type a number.'; return; }
        st[k] = v; let upd = [];
        if (k === 'h') { st.T = st.h - st.N + Z0 - A; upd = ['T']; msg.textContent = 'h changed with N fixed, so the tide height T = h − N + ' + Z0 + ' − ' + A + ' = ' + fmt(st.T) + ' m.'; }
        else if (k === 'N') { st.h = st.N - Z0 + st.T + A; upd = ['h']; msg.textContent = 'N changed with T fixed, so h = N − ' + Z0 + ' + T + ' + A + ' = ' + fmt(st.h) + ' m.'; }
        else if (k === 'T') { st.h = st.N - Z0 + st.T + A; upd = ['h']; msg.textContent = 'T changed with N fixed, so the antenna height h = N − ' + Z0 + ' + T + ' + A + ' = ' + fmt(st.h) + ' m.'; }
        else { msg.textContent = 'D is measured from the chart datum, so it does not change h, N or T; the echosounder reading (below the transducer) becomes D + T − ' + DR + ' = ' + fmt(st.D + st.T - DR) + ' m.'; }
        ['h', 'N', 'T', 'D'].forEach(x => inp(x).value = fmt(st[x]));
        draw(k, upd);
    }
    ['h', 'N', 'T', 'D'].forEach(k => {
        inp(k).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); apply(k); inp(k).select(); } });
        inp(k).addEventListener('change', () => apply(k));
    });
    root.querySelector('.tide-reset').addEventListener('click', () => { Object.assign(st, { h: 37, N: 30, T: 2, D: 25 }); sync(); inp('h').value = 37; msg.textContent = ''; draw(null, []); });
    msg.textContent = 'Fixed here: antenna ' + A + ' m above the water, transducer ' + DR + ' m below it, MSL ' + Z0 + ' m above chart datum, so h = N − ' + Z0 + ' + T + ' + A + '.';
    draw(null, []);
})();
