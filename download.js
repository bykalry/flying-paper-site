// Points every download button at the latest release of the public repo named in config.js.
const site = window.FP_SITE || {};
if (/^[A-Za-z0-9-]{1,39}$/.test(site.github || '') && /^[\w.-]{1,100}$/.test(site.repo || '')) {
  document.querySelectorAll('[data-download]').forEach(a => { a.href = `https://github.com/${site.github}/${site.repo}/releases/latest`; });
}
