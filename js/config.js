const RENDER_APP_URL = 'https://routewise-commute.onrender.com';
const PAGES_PATH = '/routewise-frontend';
const isPages = location.hostname === 'noellebukari.github.io' ||
  location.pathname === PAGES_PATH || location.pathname.startsWith(PAGES_PATH + '/');
const renderActionPages = new Set([
  'login.html', 'register.html', 'profile.html', 'saved-routes.html', 'contribute.html', 'admin.html'
]);

function renderUrl(path) {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : '/' + path;
  return RENDER_APP_URL + normalized.replace(/^\/routewise-frontend(?=\/|$)/, '');
}

function appUrl(path) {
  return isPages ? renderUrl(path) : path;
}

function publicApiUrl(path) {
  return isPages ? renderUrl(path) : path;
}

function rewriteActionLinks() {
  if (!isPages) return;
  document.querySelectorAll('a[href]').forEach(link => {
    const raw = link.getAttribute('href');
    if (!raw || raw.startsWith('#') || /^https?:\/\//i.test(raw)) return;
    const target = raw.replace(/^\.?\//, '').split(/[?#]/, 1)[0];
    if (renderActionPages.has(target)) link.href = appUrl(raw);
  });
}

document.addEventListener('DOMContentLoaded', rewriteActionLinks);
