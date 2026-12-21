const identity = document.querySelector('.identity');
const sessionError = document.querySelector('#session-error');
const greeting = document.querySelector('.greeting');
const logoutButtons = document.querySelectorAll('[data-logout]');

function showAccount(user) {
  const names = user?.full_name.trim().split(/\s+/) || [];
  const initials = names.length > 1 ? [names[0], names.at(-1)] : names;
  identity.open = false;
  identity.hidden = !user;
  document.querySelectorAll('[data-guest]').forEach(item => item.hidden = Boolean(user));
  document.querySelectorAll('.account-name').forEach(item => item.textContent = user?.full_name || '');
  document.querySelector('#account-email').textContent = user?.email || '';
  document.querySelector('.initials').textContent = initials.map(name => [...name][0]).join('').toUpperCase();
  document.querySelector('#admin-access').hidden = user?.role !== 'admin';
  document.querySelector('.account [data-logout]').hidden = !user;
  if (greeting) {
    greeting.hidden = !user;
    greeting.textContent = user ? 'Welcome back, ' + names[0] + '.' : '';
  }
  if (typeof bookmarks !== 'undefined') bookmarks.load(user);
  if (document.querySelector('#report')) showReportForm(user);
}

function signInAgain() {
  location.replace('login.html?next=' + encodeURIComponent(location.pathname));
}

function showSessionError(text) {
  sessionError.textContent = text;
  sessionError.hidden = false;
}

async function checkSession() {
  sessionError.hidden = true;
  if (isPages) {
    if (document.body.hasAttribute('data-protected')) {
      const page = location.pathname.replace(/^\/routewise-frontend\/?/, '/');
      return location.replace(renderUrl(page + location.search + location.hash));
    }
    return showAccount(null);
  }
  try {
    const response = await fetch('/api/auth/session', { cache: 'no-store' });
    if (!response.ok) throw new Error();
    const { user } = await response.json();
    if (!user && document.body.hasAttribute('data-protected')) return signInAgain();
    showAccount(user);
    if (document.body.hasAttribute('data-protected')) openMemberPage(user);
  } catch {
    showAccount(null);
    showSessionError('We couldn’t check your session. Refresh the page to try again.');
  }
}

async function logout() {
  logoutButtons.forEach(button => button.disabled = true);
  identity.open = false;
  if (sidebar.matches(':modal')) sidebar.close();
  sessionError.hidden = true;
  try {
    const response = await fetch('/api/auth/logout', { method: 'POST' });
    if (!response.ok) throw new Error();
    if (document.body.hasAttribute('data-protected')) return location.replace('index.html');
    showAccount(null);
    document.querySelector('.guest-links a').focus();
  } catch {
    showSessionError('Logout failed. Check your connection and try again.');
  } finally {
    logoutButtons.forEach(button => button.disabled = false);
  }
}

logoutButtons.forEach(button => button.addEventListener('click', logout));
document.addEventListener('click', event => {
  if (!identity.contains(event.target)) identity.open = false;
});
document.addEventListener('keydown', event => {
  if (identity.open && event.key === 'Escape') {
    identity.open = false;
    identity.querySelector('summary').focus();
  }
});
// Also refresh the session when returning via the browser's back/forward cache.
window.addEventListener('pageshow', checkSession);
