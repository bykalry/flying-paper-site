// The account page: sign in, sign out, the "forgot password" link, the email confirmation landing and account deletion.
(() => {
  const $ = id => document.getElementById(id);
  const cfg = window.FP_SITE || {};
  const show = (id, on = true) => { $(id).hidden = !on; };
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !window.supabase) { show('acc-off'); return; }
  // Remembered here because the link's details leave the address as soon as Supabase has read them.
  let recovering = /type=recovery/.test(location.hash), notice = '';
  const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);

  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const fieldError = (input, errId, bad) => {
    $(errId).hidden = !bad; input.setAttribute('aria-invalid', bad ? 'true' : 'false');
    return bad;
  };
  // Why a request failed; wrong = what to say when the server simply said no.
  const reason = (error, wrong) => (error.status === 429 ? 'Trop d’essais. Attends quelques minutes, puis réessaie.'
    : !error.status || error.status >= 500 ? 'Le serveur ne répond pas. Vérifie ta connexion et réessaie.' : wrong);
  // One request at a time: the button stays off until the answer, so a double click sends nothing twice.
  const once = (buttonId, statusId, job) => async e => {
    e.preventDefault();
    const button = $(buttonId);
    if (button.disabled) return;
    button.disabled = true;
    try { await job(); } catch (error) { $(statusId).textContent = reason(error, 'Une erreur est survenue. Réessaie.'); } finally { button.disabled = false; }
  };

  async function render() {
    const { data: { session } } = await sb.auth.getSession();
    show('acc-reset', !!session && recovering);
    show('acc-in', !!session && !recovering);
    show('acc-signin', !session);
    if (session && !recovering) {
      const { data: p } = await sb.from('profiles').select('username').eq('id', session.user.id).maybeSingle();
      $('acc-who').textContent = `${notice}Connecté en tant que ${p?.username || session.user.email}. Tu peux retourner dans Nautilus Launcher.`;
    }
  }
  sb.auth.onAuthStateChange(event => {
    if (event === 'PASSWORD_RECOVERY') recovering = true;
    if (event === 'SIGNED_OUT') recovering = false;
    setTimeout(render); // after this call: Supabase can lock up when asked something during it
  });
  render();

  $('acc-signin').addEventListener('submit', once('in-submit', 'in-status', async () => {
    const email = $('in-email'), pass = $('in-pass');
    const bad = [fieldError(email, 'in-email-err', !EMAIL.test(email.value.trim())), fieldError(pass, 'in-pass-err', !pass.value)];
    if (bad.some(Boolean)) { $('in-status').textContent = ''; (bad[0] ? email : pass).focus(); return; }
    $('in-status').textContent = 'Connexion…';
    const { error } = await sb.auth.signInWithPassword({ email: email.value.trim(), password: pass.value });
    $('in-status').textContent = error ? reason(error, 'E-mail ou mot de passe incorrect.') : '';
    if (!error) pass.value = '';
  }));

  // At most one e-mail a minute from this page; Supabase has its own limits on the server.
  let nextMail = 0;
  $('acc-forgot').addEventListener('click', once('acc-forgot', 'in-status', async () => {
    const email = $('in-email');
    if (fieldError(email, 'in-email-err', !EMAIL.test(email.value.trim()))) { $('in-status').textContent = ''; email.focus(); return; }
    const wait = Math.ceil((nextMail - Date.now()) / 1000);
    if (wait > 0) { $('in-status').textContent = `Attends encore ${wait} s avant de redemander un lien.`; return; }
    const { error } = await sb.auth.resetPasswordForEmail(email.value.trim(), { redirectTo: location.href.split('#')[0] });
    if (!error) nextMail = Date.now() + 60_000;
    $('in-status').textContent = error ? reason(error, 'Le lien n’a pas pu être envoyé. Vérifie l’adresse et réessaie.')
      : `Si un compte existe pour ${email.value.trim()}, un lien vient de partir.`;
  }));

  $('acc-reset').addEventListener('submit', once('reset-submit', 'reset-status', async () => {
    const pass = $('new-pass');
    if (fieldError(pass, 'new-pass-err', pass.value.length < 8)) { pass.focus(); return; }
    const { error } = await sb.auth.updateUser({ password: pass.value });
    $('reset-status').textContent = error ? reason(error, 'Le mot de passe n’a pas été changé. Redemande un lien et réessaie.') : '';
    if (error) return;
    pass.value = ''; recovering = false; notice = 'Mot de passe changé. ';
    history.replaceState(null, '', location.pathname);
    render();
  }));

  $('acc-out').addEventListener('click', () => { notice = ''; sb.auth.signOut(); });

  $('acc-delete').addEventListener('submit', once('del-submit', 'del-status', async () => {
    const word = $('del-word');
    if (fieldError(word, 'del-word-err', word.value.trim().toUpperCase() !== 'SUPPRIMER')) { word.focus(); return; }
    const { error } = await sb.rpc('delete_my_account');
    if (error) { $('del-status').textContent = 'Le compte n’a pas été supprimé. Réessaie dans un instant.'; return; }
    word.value = ''; $('del-status').textContent = '';
    await sb.auth.signOut({ scope: 'local' });
    $('in-status').textContent = 'Ton compte est supprimé.';
  }));
})();
