// Academy dropdown: hover/focus opens it on desktop; on touch screens the first tap opens it, the second follows the link.
(function () {
    const items = document.querySelectorAll('.has-submenu');
    if (!items.length) return;

    items.forEach(item => {
        const link = item.querySelector(':scope > a');
        link.addEventListener('click', e => {
            const touchLike = window.matchMedia('(hover: none)').matches || window.innerWidth <= 900;
            if (touchLike && !item.classList.contains('open')) {
                e.preventDefault();
                item.classList.add('open');
            }
        });
    });

    // close when tapping elsewhere or pressing Escape
    document.addEventListener('click', e => {
        items.forEach(item => { if (!item.contains(e.target)) item.classList.remove('open'); });
    });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') items.forEach(item => item.classList.remove('open'));
    });
})();
