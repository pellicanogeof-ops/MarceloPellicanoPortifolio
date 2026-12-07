// About Me highlights: shows one phrase at a time and slides to the next. The | character in data-items only marks where one phrase ends (it is never displayed).
(function () {
    const els = document.querySelectorAll('.rotator[data-items]');
    if (!els.length) return;
    const INTERVAL = 3800;                                              // ms each phrase stays on screen
    els.forEach((el, n) => {
        const phrases = el.dataset.items.split('|').map(t => t.trim()).filter(Boolean);
        if (phrases.length < 2) return;
        el.textContent = '';
        const items = phrases.map(t => { const s = document.createElement('span'); s.className = 'rot-item'; s.textContent = t; el.appendChild(s); return s; });
        let i = 0, timer = null;
        items[0].classList.add('is-active');
        function next() {
            const cur = items[i]; i = (i + 1) % items.length; const nxt = items[i];
            cur.classList.remove('is-active'); cur.classList.add('is-leaving');
            nxt.classList.remove('is-leaving'); nxt.classList.add('is-active');
            setTimeout(() => { cur.classList.remove('is-leaving'); }, 700);                 // leaving item goes back below, ready for its next turn
        }
        function start() { if (!timer) timer = setInterval(next, INTERVAL); }
        function stop() { clearInterval(timer); timer = null; }
        setTimeout(start, n * 1200);                                    // the three lines do not change at the same moment
        el.parentElement.addEventListener('mouseenter', stop); el.parentElement.addEventListener('mouseleave', start);
    });
})();
