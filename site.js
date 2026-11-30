// Shared by every page: the visit counter (only after a yes), the cookie choice and the contact address (see config.js).
(() => {
  const cfg = window.FP_SITE || {}, root = document.currentScript.src.replace(/site\.js.*$/, '');
  const KEY = 'fp-cookies', KEEP = 182 * 864e5; // the answer is asked again after six months
  const counter = /^[a-z0-9-]{2,50}$/.test(cfg.goatcounter || '') ? cfg.goatcounter : '';

  // true = accepted, false = refused, null = not answered (or the answer is too old or can't be read)
  function choice() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      return saved && Date.now() - saved.at < KEEP ? saved.ok === true : null;
    } catch { return null; }
  }
  let now = choice(), counted = false;

  // One image request: no outside script, no cookie. The address after "?" or "#" is never sent (it can hold sign-in details).
  function count() {
    if (!counter || now !== true || counted || document.documentElement.hasAttribute('data-no-count')) return;
    if (/^(localhost|127\.)/.test(location.hostname)) return;
    counted = true;
    const pixel = new Image();
    pixel.referrerPolicy = 'no-referrer';
    pixel.src = `https://${counter}.goatcounter.com/count?` + new URLSearchParams({ p: location.pathname, t: document.title, rnd: Math.random() });
  }
  function answer(ok) {
    now = ok;
    try { localStorage.setItem(KEY, JSON.stringify({ ok, at: Date.now() })); } catch { /* private window: asked again next time */ }
    count();
  }

  const el = (tag, text, props = {}) => Object.assign(document.createElement(tag), { textContent: text }, props);
  function ask(opener) {
    document.querySelector('.cookies')?.remove();
    const box = el('section', '', { className: 'cookies', tabIndex: -1 });
    box.setAttribute('aria-labelledby', 'cookies-h');
    const close = () => { box.remove(); opener?.focus(); };
    const button = (text, then) => el('button', text, { type: 'button', onclick: () => { then?.(); close(); } });
    const more = el('p', ''), row = el('div', '');
    more.append(el('a', 'Lire la page Confidentialité', { href: root + 'confidentialite.html#cookies' }));
    if (counter) {
      box.append(el('h2', 'Compter les visites ?', { id: 'cookies-h' }),
        el('p', 'Avec ton accord, GoatCounter compte les pages vues pour nous aider à améliorer le site. Il n’utilise pas de cookie et nous ne faisons pas de publicité.'));
      if (opener && now !== null) box.append(el('p', now ? 'Ton choix actuel : accepté.' : 'Ton choix actuel : refusé.'));
      row.append(button('Refuser', () => answer(false)), button('Accepter', () => answer(true)));
    } else {
      box.append(el('h2', 'Aucun cookie à accepter', { id: 'cookies-h' }),
        el('p', 'Ce site n’utilise ni publicité ni mesure des visites. Si tu te connectes, ton navigateur garde seulement ce qu’il faut pour rester connecté.'));
      row.append(button('Fermer'));
    }
    box.append(more, row);
    if (opener) box.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    document.body.append(box);
    if (opener) box.focus();
  }
  document.querySelectorAll('[data-cookies]').forEach(b => { b.hidden = false; b.onclick = () => ask(b); });

  // Text that depends on config.js, so the privacy page always says what the site really does.
  document.querySelectorAll('[data-counter]').forEach(e => { e.hidden = (e.dataset.counter === 'on') !== !!counter; });
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cfg.contact || '')) {
    document.querySelectorAll('[data-contact]').forEach(e => e.replaceChildren(
      'Écris-nous à ', el('a', cfg.contact, { href: 'mailto:' + cfg.contact }), '. Nous te répondrons au plus tard dans un délai d’un mois.'));
  }

  count();
  // A browser that already says "don't track me" (Global Privacy Control, Do Not Track) counts as a no, without asking.
  if (counter && now === null && !navigator.globalPrivacyControl && navigator.doNotTrack !== '1') ask();
})();
