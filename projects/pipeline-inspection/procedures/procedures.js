// Password gate for the Procedures tab.
// The document list (titles + Drive links) is stored ENCRYPTED in procedures.data.js.
// The password is never stored: it is used in the browser to derive the key (PBKDF2) and decrypt (AES-GCM).
// Each document opens in Google Drive in a new tab, where Drive's own sharing and view-only settings apply.
(function () {
    const form = document.getElementById('proc-form');
    if (!form) return;
    const gate = document.getElementById('proc-gate');
    const docs = document.getElementById('proc-docs');
    const msg = document.getElementById('proc-msg');
    const list = document.getElementById('proc-list');
    const input = document.getElementById('proc-pass');

    const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

    async function decrypt(pack, password) {
        const enc = new TextEncoder();
        const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
        const key = await crypto.subtle.deriveKey(
            { name: 'PBKDF2', salt: b64(pack.salt), iterations: pack.iter, hash: 'SHA-256' },
            base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
        const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(pack.iv) }, key, b64(pack.data));
        return JSON.parse(new TextDecoder().decode(plain));
    }

    // Only Google Drive / Docs links are accepted.
    function safeLink(link) {
        try {
            const u = new URL(link);
            return (u.protocol === 'https:' && ['drive.google.com', 'docs.google.com'].includes(u.hostname)) ? u.href : null;
        } catch (e) { return null; }
    }

    function render(items) {
        list.textContent = '';
        items.forEach(it => {
            const href = safeLink(it.url);
            const li = document.createElement('li');
            const a = document.createElement('a');
            a.className = 'proc-item';
            a.textContent = it.title + '  ↗';
            if (href) { a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; }
            else { a.setAttribute('aria-disabled', 'true'); }
            li.appendChild(a);
            list.appendChild(li);
        });
    }

    function lock() {
        list.textContent = '';
        docs.hidden = true; gate.hidden = false;
        input.value = '';
    }
    document.getElementById('proc-lock').addEventListener('click', lock);

    form.addEventListener('submit', async e => {
        e.preventDefault();
        const pack = window.PROCEDURES_PACK;
        if (!pack) {
            msg.textContent = 'procedures.data.js was not found. Put it in projects/pipeline-inspection/procedures/ next to procedures.js.';
            return;
        }
        msg.textContent = 'Checking…';
        let items;
        try { items = await decrypt(pack, input.value); }
        catch (err) { msg.textContent = 'Wrong password.'; return; }
        msg.textContent = '';
        render(items);
        gate.hidden = true; docs.hidden = false;
        input.value = '';
    });
})();
