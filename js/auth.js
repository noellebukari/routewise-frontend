const form = document.querySelector('#auth-form');
const { email, password, confirm, full_name } = form.elements;
const submit = form.querySelector('[type="submit"]');
const notice = document.querySelector('#notice');
const registering = Boolean(full_name);

function message(text, success = false) {
  notice.className = success ? 'message message-success' : 'message message-error';
  notice.textContent = text;
  notice.hidden = false;
  notice.focus();
}

if (!registering && location.hash === '#registered') {
  message('Account created. Sign in to start using RouteWise.', true);
  history.replaceState(null, '', location.pathname);
}

function fieldError(input, text) {
  const error = document.getElementById(input.id + '-error');
  input.setAttribute('aria-invalid', String(Boolean(text)));
  error.textContent = text;
  error.hidden = !text;
}

function validate() {
  if (registering) {
    fieldError(full_name, full_name.value.trim() ? '' : 'Enter your full name.');
    fieldError(confirm, confirm.value === password.value ? '' : 'Passwords do not match.');
  }
  fieldError(email, email.validity.valid && email.value.split('@')[1]?.includes('.')
    ? '' : 'Enter a valid email address.');
  let error = '';
  if (!password.value.trim() || [...password.value].length < 8) {
    error = 'Enter at least 8 characters, including a non-space character.';
  } else if (new TextEncoder().encode(password.value).length > 72) {
    error = 'Use a shorter password. The limit is 72 bytes, and some characters use multiple bytes.';
  } else if (/[\u0000-\u001f\u007f]/.test(password.value)) {
    error = 'Remove control characters from your password.';
  }
  fieldError(password, error);
  const invalid = form.querySelector('[aria-invalid="true"]');
  invalid?.focus();
  return !invalid;
}

form.addEventListener('input', event => {
  fieldError(event.target, '');
  if (registering && event.target === password) fieldError(confirm, '');
  notice.hidden = true;
});

function setVisibility(button, visible) {
  const input = document.getElementById(button.getAttribute('aria-controls'));
  input.type = visible ? 'text' : 'password';
  const name = input === confirm ? 'confirmed password' : 'password';
  button.setAttribute('aria-label', (visible ? 'Hide ' : 'Show ') + name);
  button.querySelector('use').setAttribute('href', visible ? 'icons.svg#eye-off' : 'icons.svg#eye');
}

const toggles = form.querySelectorAll('.reveal');
toggles.forEach(button => button.addEventListener('click', () => {
  const input = document.getElementById(button.getAttribute('aria-controls'));
  setVisibility(button, input.type === 'password');
}));

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (isPages) return location.assign(renderUrl(location.pathname));
  if (submit.disabled) return;
  notice.hidden = true;
  if (!validate()) return;

  const body = { email: email.value.trim(), password: password.value };
  if (registering) body.full_name = full_name.value.trim();
  submit.disabled = true;
  form.setAttribute('aria-busy', 'true');
  submit.firstChild.textContent = registering ? 'Creating account…' : 'Signing in…';
  try {
    const response = await fetch(form.action, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    const data = await response.json();
    if (response.ok) {
      form.reset();
      const next = new URLSearchParams(location.search).get('next');
      const allowed = ['profile.html', 'saved-routes.html', 'contribute.html', 'admin.html']
        .map(page => new URL(page, document.baseURI).pathname);
      const nextUrl = next ? new URL(next, document.baseURI) : null;
      const reportPage = nextUrl?.pathname === new URL('live-updates.html', document.baseURI).pathname &&
        nextUrl.hash === '#report';
      location.replace(registering ? 'login.html#registered' :
        (nextUrl && (allowed.includes(nextUrl.pathname) || reportPage) ? nextUrl.href : 'index.html'));
      return;
    }
    if (response.status === 409) {
      fieldError(email, 'This email is already registered. Sign in or use another address.');
      email.focus();
    } else {
      message(data.message || 'Please check your details and try again.');
    }
  } catch {
    message('We couldn’t reach RouteWise. Check your connection and try again.');
  } finally {
    form.removeAttribute('aria-busy');
    submit.disabled = false;
    submit.firstChild.textContent = registering ? 'Create Account' : 'Sign In';
  }
});

window.addEventListener('pagehide', () => {
  toggles.forEach(button => setVisibility(button, false));
  password.value = '';
  if (registering) confirm.value = '';
});
