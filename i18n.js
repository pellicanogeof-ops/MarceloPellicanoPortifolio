/* Language switch EN | PT.
   English is the language written in the pages. When PT is chosen, this script loads i18n-pt.js (a dictionary of
   Portuguese texts) and swaps every text block of the page, its picture descriptions (alt / aria-label / title) and
   the texts that the interactive figures draw by themselves (SVG labels, canvas labels, result boxes).
   The choice is remembered in the browser (localStorage). Links, bold/sub/superscript tags are kept.            */
(function () {
    'use strict';
    var KEY = 'site-lang', VERSION = '1';
    var cs = document.currentScript;
    var base = cs && cs.src ? cs.src.replace(/[^\/]*$/, '') : '';
    var lang = 'en';
    try { lang = localStorage.getItem(KEY) === 'pt' ? 'pt' : 'en'; } catch (e) {}
    var COLLECT = !!window.__I18N_COLLECT;             // used only by the tool that extracts the texts for translation
    if (COLLECT) lang = 'en';

    var I = window.I18N = { lang: lang, dict: {}, seen: {}, start: start, hash: hash, norm: norm };

    function hash(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); }
    function norm(s) { return String(s).replace(/\s+/g, ' ').trim(); }
    function esc(t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
    var HAS_LETTERS = /[A-Za-zÀ-ÿ]{2}/;
    var SAFE = { A: 1, SPAN: 1, STRONG: 1, EM: 1, B: 1, I: 1, CODE: 1, SMALL: 1, SUB: 1, SUP: 1, BR: 1, MARK: 1, ABBR: 1, KBD: 1, VAR: 1, U: 1, CITE: 1, Q: 1, S: 1, TIME: 1, WBR: 1 };
    var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, CANVAS: 1, PRE: 1, TEXTAREA: 1, HEAD: 1, TEMPLATE: 1, IFRAME: 1, VIDEO: 1, AUDIO: 1, OBJECT: 1 };
    var ATTRS = ['alt', 'title', 'aria-label', 'placeholder', 'data-items'];
    var SVGNS = 'http://www.w3.org/2000/svg';

    function tag(el) { return el.localName.toUpperCase(); }
    function hasData(el) { var a = el.attributes; for (var i = 0; i < a.length; i++) if (a[i].name.indexOf('data-') === 0) return true; return false; }

    // ---- skeleton of a text block: text + inline tags (attributes dropped, tags numbered), whitespace collapsed ----
    function simple(n) {                 // only text and plain inline tags inside? (no ids / data-* that scripts may rely on)
        for (var c = n.firstChild; c; c = c.nextSibling) {
            if (c.nodeType !== 1) continue;
            if (!SAFE[tag(c)] || c.id || hasData(c) || !simple(c)) return false;
        }
        return true;
    }
    function skeleton(el) {
        if (!simple(el)) return null;
        var els = [];
        var s = (function w(n) {
            var out = '';
            for (var c = n.firstChild; c; c = c.nextSibling) {
                if (c.nodeType === 3) out += esc(c.nodeValue);
                else if (c.nodeType === 1) {
                    var t = tag(c).toLowerCase();
                    if (t === 'br') { out += '<br>'; continue; }
                    var i = els.length; els.push(c);
                    out += '<' + t + ' i="' + i + '">' + w(c) + '</' + t + '>';
                }
            }
            return out;
        })(el);
        return { s: norm(s), els: els };
    }

    // ---- dictionary lookup: exact text first, then the same text with its numbers replaced by {n} ----
    function dec(n) { return lang === 'pt' ? n.replace(/(\d)\.(\d)/, '$1,$2') : n; }
    // numbers in the text (not inside tags) become {n}; they are put back, in order, into the translation
    function patt(s) {
        var nums = [];
        var p = s.replace(/(<[^>]+>)|(\d+(?:[.,]\d+)?)/g, function (m, tg, num) { if (tg) return tg; nums.push(num); return '{n}'; });
        return { p: p, nums: nums };
    }
    function lookup(s) {
        var D = I.dict, h = hash(s);
        if (D[h] !== undefined) return D[h];
        if (/\d/.test(s)) {
            var q = patt(s);
            if (q.nums.length) {
                var r = D[hash(q.p)];
                if (r !== undefined) { var k = 0; return r.replace(/\{n\}/g, function () { return k < q.nums.length ? dec(q.nums[k++]) : ''; }); }
            }
        }
        return undefined;
    }
    function record(kind, s, dyn) {     // collection mode: remember the text (with numbers as {n} when it came from a running figure)
        if (!HAS_LETTERS.test(s.replace(/<[^>]+>/g, ''))) return;
        var key = dyn && /\d/.test(s) ? patt(s).p : s;
        I.seen[hash(key)] = { s: key, kind: kind };
    }

    // ---- act on one text (translate it, or record it) ----
    var DYN = false;
    function act(kind, s, apply) {
        if (!HAS_LETTERS.test(s.replace(/<[^>]+>/g, ''))) return false;
        if (COLLECT) { record(kind, s, DYN); return true; }
        var r = lookup(s);
        if (r === undefined) return false;
        apply(r); return true;
    }

    function setBlock(el, pt, els) {
        var tpl = document.createElement('template'); tpl.innerHTML = pt;
        var marked = tpl.content.querySelectorAll('[i]');
        for (var j = 0; j < marked.length; j++) {
            var n = marked[j], o = els[+n.getAttribute('i')]; n.removeAttribute('i');
            if (o) for (var a = 0; a < o.attributes.length; a++) n.setAttribute(o.attributes[a].name, o.attributes[a].value);
        }
        while (el.firstChild) el.removeChild(el.firstChild);
        el.appendChild(tpl.content);
    }
    function plain(pt) { var t = document.createElement('textarea'); t.innerHTML = pt; return t.value; }   // decodes &amp; etc.

    function attrs(el) {
        for (var i = 0; i < ATTRS.length; i++) {
            var nm = ATTRS[i]; if (!el.hasAttribute || !el.hasAttribute(nm)) continue;
            var v = el.getAttribute(nm);
            if (nm === 'data-items') {
                var parts = v.split('|'), changed = false;
                parts = parts.map(function (p) { var q = norm(p), done = null; act('attr', q, function (r) { done = plain(r); }); if (done !== null) { changed = true; return done; } return p; });
                if (changed) el.setAttribute(nm, parts.join('|'));
            } else {
                (function (nm) { act('attr', norm(v), function (r) { el.setAttribute(nm, plain(r)); }); })(nm);
            }
        }
    }

    // reference lists: only small phrases ("Available at:", "Accessed on:", month names) are translated
    function refs(el) {
        var R = I.refRules; if (!R || !el.closest || !el.closest('.ref-list')) return;
        for (var c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 3) {
            var v = c.nodeValue, w = v;
            for (var i = 0; i < R.length; i++) w = w.replace(R[i][0], R[i][1]);
            if (w !== v) c.nodeValue = w;
        }
    }

    // ---- walk a tree ----
    function visit(el) {
        if (el.nodeType !== 1) return;
        var t = tag(el);
        if (SKIP[t] || el.getAttribute('translate') === 'no' || (el.classList && el.classList.contains('notranslate'))) return;
        attrs(el);
        if (el.namespaceURI === SVGNS) {
            if ((t === 'TEXT' || t === 'TSPAN' || t === 'TITLE' || t === 'DESC') && el.childNodes.length === 1 && el.firstChild.nodeType === 3) {
                var tx = norm(el.firstChild.nodeValue);
                act('svg', tx, function (r) { el.firstChild.nodeValue = plain(r); });
                return;
            }
        } else {
            var sk = skeleton(el);
            if (sk && HAS_LETTERS.test(sk.s.replace(/<[^>]+>/g, ''))) {
                var done = act('block', sk.s, function (r) { setBlock(el, r, sk.els); });
                if (done) return;
            } else if (!sk) {
                // mixed content (contains inputs, ids, data-*, block children...): loose text pieces are translated one by one
                for (var c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 3) {
                    (function (c) { var q = norm(c.nodeValue); if (q) act('text', esc(q), function (r) { var lead = /^\s/.test(c.nodeValue) ? ' ' : '', trail = /\s$/.test(c.nodeValue) ? ' ' : ''; c.nodeValue = lead + plain(r) + trail; }); })(c);
                }
            }
        }
        if (!COLLECT && el.namespaceURI !== SVGNS) refs(el);
        var kids = Array.prototype.slice.call(el.children);
        for (var k = 0; k < kids.length; k++) if (kids[k].isConnected) visit(kids[k]);
    }

    // nearest element worth re-translating after something inside it changed
    function climb(n) {
        var el = n.nodeType === 3 ? n.parentElement : n;
        while (el && el.parentElement && SAFE[tag(el)] && !el.id) el = el.parentElement;
        return el;
    }

    // ---- language switch in the header ----
    function addSwitch() {
        var box = document.querySelector('.header .header-container'); if (!box) return;
        var tools = box.querySelector('.header-tools');
        if (!tools) { tools = document.createElement('div'); tools.className = 'header-tools'; box.appendChild(tools); }
        var sw = document.createElement('div'); sw.className = 'lang-switch notranslate'; sw.setAttribute('translate', 'no'); sw.setAttribute('role', 'group'); sw.setAttribute('aria-label', 'Language');
        [['en', 'EN', 'English'], ['pt', 'PT', 'Português']].forEach(function (L) {
            var b = document.createElement('button'); b.type = 'button'; b.textContent = L[1]; b.title = L[2]; b.setAttribute('lang', L[0]);
            b.setAttribute('aria-label', L[2]); b.setAttribute('aria-pressed', lang === L[0] ? 'true' : 'false');
            b.addEventListener('click', function () {
                if (lang === L[0]) return;
                try { localStorage.setItem(KEY, L[0]); } catch (e) {}
                location.reload();
            });
            sw.appendChild(b);
        });
        tools.insertBefore(sw, tools.firstChild);
    }

    var started = false;
    function start() {
        if (started) return; started = true;
        document.documentElement.setAttribute('lang', lang);
        addSwitch();
        if (!COLLECT && lang !== 'pt') return;

        // pieces drawn on <canvas> by the figures
        var cp = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
        if (cp) ['fillText', 'strokeText'].forEach(function (nm) {
            var orig = cp[nm];
            cp[nm] = function (t) {
                if (typeof t === 'string') {
                    var q = norm(t);
                    if (COLLECT) { DYN = true; act('canvas', q, function () {}); DYN = false; }
                    else { var r = lookup(q); if (r !== undefined) { var a = Array.prototype.slice.call(arguments); a[0] = plain(r); return orig.apply(this, a); } }
                }
                return orig.apply(this, arguments);
            };
        });

        // title and description of the page
        if (!COLLECT) {
            var tt = norm(document.title); act('title', tt, function (r) { document.title = plain(r); });
        } else record('title', norm(document.title), false);
        var md = document.querySelector('meta[name="description"]');
        if (md) { var dv = norm(md.getAttribute('content') || ''); act('meta', dv, function (r) { md.setAttribute('content', plain(r)); }); }

        visit(document.body);

        // everything the figures create or change later
        if (window.MutationObserver) {
            var mo = new MutationObserver(function (muts) {
                DYN = true;
                for (var i = 0; i < muts.length; i++) {
                    var m = muts[i];
                    if (m.type === 'childList') { for (var j = 0; j < m.addedNodes.length; j++) { var n = m.addedNodes[j]; if (n.isConnected && (n.nodeType === 1 || n.nodeType === 3)) { var e = climb(n); if (e) visit(e); } } }
                    else if (m.type === 'characterData') { if (m.target.isConnected) { var e2 = climb(m.target); if (e2) visit(e2); } }
                    else if (m.type === 'attributes') { if (m.target.isConnected) attrs(m.target); }
                }
                DYN = false;
                if (!COLLECT) mo.takeRecords();      // our own changes are not re-processed
            });
            mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
        }
    }

    if (lang === 'pt') document.write('<script src="' + base + 'i18n-pt.js?v=' + VERSION + '"><\/script><script>window.I18N.start();<\/script>');
    else start();
})();
