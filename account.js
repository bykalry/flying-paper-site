// The account page: sign in, sign out, the "forgot password" link and the email confirmation landing.
(() => {
  const $ = id => document.getElementById(id);
  const cfg = window.FP_SITE || {};
  const show = (id, on = true) => { $(id).hidden = !on; };
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !window.supabase) { show('acc-off'); return; }
  const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);

  const fieldError = (input, errId, bad) => {
    $(errId).hidden = !bad; input.setAttribute('aria-invalid', bad ? 'true' : 'false');
    return bad;
  };

  async function render(event) {
    const { data: { session } } = await sb.auth.getSession();
    const recovering = event === 'PASSWORD_RECOVERY' || /type=recovery/.test(location.hash);
    show('acc-reset', !!session && recovering);
    show('acc-in', !!session && !recovering);
    show('acc-signin', !session);
    if (session && !recovering) {
      const { data: p } = await sb.from('profiles').select('username').eq('id', session.user.id).maybeSingle();
      $('acc-who').textContent = `Connecté en tant que ${p?.username || session.user.email}. Ton adresse e-mail est confirmée : tu peux retourner dans Nautilus Launcher.`;
    }
  }
  sb.auth.onAuthStateChange(event => render(event));
  render();

  $('acc-signin').addEventListener('submit', async e => {
    e.preventDefault();
    const email = $('in-email'), pass = $('in-pass');
    const bad = [fieldError(email, 'in-email-err', !/^\S+@\S+\.\S+$/.test(email.value)), fieldError(pass, 'in-pass-err', !pass.value)];
    if (bad.some(Boolean)) { (bad[0] ? email : pass).focus(); return; }
    $('in-status').textContent = 'Connexion…';
    const { error } = await sb.auth.signInWithPassword({ email: email.value.trim(), password: pass.value });
    $('in-status').textContent = error ? 'E-mail ou mot de passe incorrect.' : '';
    pass.value = '';
  });

  $('acc-forgot').addEventListener('click', async () => {
    const email = $('in-email');
    if (fieldError(email, 'in-email-err', !/^\S+@\S+\.\S+$/.test(email.value))) { email.focus(); return; }
    await sb.auth.resetPasswordForEmail(email.value.trim(), { redirectTo: location.href.split('#')[0] });
    $('in-status').textContent = `Si un compte existe pour ${email.value.trim()}, un lien vient de partir.`;
  });

  $('acc-reset').addEventListener('submit', async e => {
    e.preventDefault();
    const pass = $('new-pass');
    if (fieldError(pass, 'new-pass-err', pass.value.length < 8)) { pass.focus(); return; }
    const { error } = await sb.auth.updateUser({ password: pass.value });
    $('reset-status').textContent = error ? 'Le mot de passe n’a pas été changé. Redemande un lien et réessaie.' : 'Mot de passe changé. Tu peux te connecter dans Nautilus Launcher.';
    if (!error) { history.replaceState(null, '', location.pathname); pass.value = ''; }
  });

  $('acc-out').addEventListener('click', () => sb.auth.signOut());
})();
