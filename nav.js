// Header behaviour (all pages):
//  - desktop: the Academy / Services / Projects drop-downs open on hover or keyboard focus;
//  - phones and tablets (<= 1000 px): a menu button opens the whole menu as a panel; in it, the first tap on
//    Academy / Services / Projects opens its sub-menu, the second tap follows the link.
(function () {
    const BREAK = 1000;
    const header = document.querySelector('.header');
    const box = header && header.querySelector('.header-container');
    if (!header || !box) return;

    // ---- menu button (shares the little tool box with the language switch) ----
    let tools = box.querySelector('.header-tools');
    if (!tools) { tools = document.createElement('div'); tools.className = 'header-tools'; box.appendChild(tools); }
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'nav-toggle';
    toggle.setAttribute('aria-label', 'Menu');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.innerHTML = '<span></span><span></span><span></span>';
    tools.appendChild(toggle);

    const isNarrow = () => window.innerWidth <= BREAK;
    const items = Array.from(document.querySelectorAll('.has-submenu'));
    function setOpen(on) {
        header.classList.toggle('nav-open', on);
        toggle.setAttribute('aria-expanded', on ? 'true' : 'false');
        if (!on) items.forEach(i => i.classList.remove('open'));
    }
    toggle.addEventListener('click', () => setOpen(!header.classList.contains('nav-open')));

    // ---- sub-menus ----
    items.forEach(item => {
        const link = item.querySelector(':scope > a');
        link.addEventListener('click', e => {
            const touchLike = window.matchMedia('(hover: none)').matches || isNarrow();
            if (touchLike && !item.classList.contains('open')) {
                e.preventDefault();
                items.forEach(o => { if (o !== item) o.classList.remove('open'); });
                item.classList.add('open');
            }
        });
    });

    // choosing a link closes the panel (same-page links such as #about keep the page, so the panel must go away)
    header.querySelectorAll('.nav-links a').forEach(a => a.addEventListener('click', e => {
        if (e.defaultPrevented) return;
        setOpen(false);
    }));

    // close when tapping elsewhere, pressing Escape, or when the window grows to desktop width
    document.addEventListener('click', e => {
        items.forEach(item => { if (!item.contains(e.target)) item.classList.remove('open'); });
        if (header.classList.contains('nav-open') && !header.contains(e.target)) setOpen(false);
    });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') { items.forEach(item => item.classList.remove('open')); setOpen(false); }
    });
    window.addEventListener('resize', () => { if (!isNarrow()) setOpen(false); });
})();
