// Home carousel: slides sideways, auto-plays, pauses on hover/focus, supports arrows, dots and swipe.
(function () {
    const root = document.querySelector('.carousel');
    if (!root) return;

    const track  = root.querySelector('.carousel-track');
    const slides = Array.from(root.querySelectorAll('.carousel-slide'));
    const dotsEl = root.querySelector('.carousel-dots');
    const INTERVAL = 5000;                       // ms between slides (5 seconds, enough to read the text)
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let index = 0, timer = null;

    // blurred backdrop for each slide uses the slide's own photo
    slides.forEach(s => {
        const img = s.querySelector('img');
        if (img) s.style.setProperty('--bg', 'url("' + img.src + '")');
    });

    // dots
    const dots = slides.map((_, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', 'Go to slide ' + (i + 1));
        b.addEventListener('click', () => { goTo(i); restart(); });
        dotsEl.appendChild(b);
        return b;
    });

    function goTo(i) {
        index = (i + slides.length) % slides.length;     // loops around
        track.style.transform = 'translateX(' + (-index * 100) + '%)';
        dots.forEach((d, n) => d.setAttribute('aria-current', n === index));
        slides.forEach((s, n) => { s.setAttribute('aria-hidden', n !== index); s.inert = n !== index; });   // links in hidden slides are not tabbable
    }

    function tick()    { goTo(index + 1); timer = setTimeout(tick, dur()); }
    function dur()     { return Number(slides[index].dataset.duration) || INTERVAL; }   // a slide may ask for more time (data-duration)
    function start()   { if (!reduceMotion && !timer) timer = setTimeout(tick, dur()); }
    function stop()    { clearTimeout(timer); timer = null; }
    function restart() { stop(); start(); }

    root.querySelector('.prev').addEventListener('click', () => { goTo(index - 1); restart(); });
    root.querySelector('.next').addEventListener('click', () => { goTo(index + 1); restart(); });

    // pause while the visitor is interacting
    root.addEventListener('mouseenter', stop);
    root.addEventListener('mouseleave', start);
    root.addEventListener('focusin', stop);
    root.addEventListener('focusout', start);

    // swipe on touch screens
    let startX = null;
    root.addEventListener('touchstart', e => { startX = e.touches[0].clientX; stop(); }, { passive: true });
    root.addEventListener('touchend', e => {
        if (startX !== null) {
            const dx = e.changedTouches[0].clientX - startX;
            if (Math.abs(dx) > 50) goTo(index + (dx < 0 ? 1 : -1));
            startX = null;
        }
        start();
    });

    // pause when the tab is hidden
    document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());

    goTo(0);
    start();
})();
