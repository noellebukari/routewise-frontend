// Both the compact and expanded controls read the same saved state.
const bookmarks = (() => {
  const feedback = document.querySelector('.save-feedback');
  const prompt = document.querySelector('#signin-prompt');
  const busy = new Set();
  const preview = document.querySelector('#saved-preview');
  const favourites = document.querySelector('#favourites');
  let recent = [];

  function renderPreview() {
    if (!preview) return;
    favourites.replaceChildren();
    if (!recent.length) favourites.textContent = 'Bookmark a route to see it here.';
    for (const route of recent.slice(0, 3)) {
      const item = document.createElement('span');
      item.textContent = route.origin + ' → ' + route.destination + ' · ' + route.transit_mode;
      favourites.append(item);
    }
  }
  let saved = new Set();
  let signedIn = false;
  let loading = true;
  let session = 0;
  let timer;

  function notify(message) {
    clearTimeout(timer);
    feedback.textContent = message;
    feedback.hidden = false;
    timer = setTimeout(() => feedback.hidden = true, 3500);
  }

  function update(button) {
    const id = Number(button.dataset.save);
    const active = saved.has(id);
    const action = active ? 'Remove from saved routes' : 'Save route';
    button.disabled = loading || busy.has(id);
    button.setAttribute('aria-pressed', String(active));
    button.setAttribute('aria-label', action + ': ' + button.dataset.journey);
    button.title = action;
    const label = button.querySelector('span');
    if (label) label.textContent = active ? 'Unsave route' : 'Save route';
  }

  function sync() {
    document.querySelectorAll('[data-save]').forEach(update);
  }

  async function load(user) {
    const current = ++session;
    signedIn = Boolean(user);
    if (preview) {
      preview.hidden = !signedIn;
      favourites.textContent = signedIn ? 'Loading favourites…' : '';
    }
    saved.clear();
    busy.clear();
    loading = signedIn;
    sync();
    if (!signedIn) return;
    try {
      const response = await fetch('/api/saved-routes', { cache: 'no-store' });
      if (response.status === 401 && document.querySelector('#saved-list')) return signInAgain();
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (current !== session) return;
      saved = new Set(data.map(route => route.id));
      recent = data;
      renderPreview();
      if (document.querySelector('#saved-list')) displaySaved(data);
    } catch {
      if (current !== session) return;
      const list = document.querySelector('#saved-list') || favourites;
      if (list) list.textContent = 'Could not load saved routes. Refresh to try again.';
      else notify('Could not check saved routes. Refresh to try again.');
    } finally {
      if (current === session) {
        loading = false;
        sync();
      }
    }
  }

  async function toggle(route) {
    const id = route.id;
    if (loading || busy.has(id)) return;
    if (!signedIn) return prompt.showModal();
    const current = session;
    const removing = saved.has(id);
    busy.add(id);
    sync();
    try {
      const response = await fetch('/api/saved-routes/' + id, { method: removing ? 'DELETE' : 'POST' });
      if (current !== session) return;
      if (response.status === 401) {
        if (!prompt) return signInAgain();
        showAccount(null);
        prompt.showModal();
        return;
      }
      // Another tab may already have made the requested change.
      if (!response.ok && response.status !== (removing ? 404 : 409)) throw new Error();
      if (removing) saved.delete(id);
      else saved.add(id);
      recent = recent.filter(item => item.id !== id);
      if (!removing) recent.unshift(route);
      renderPreview();
      if (removing && document.querySelector('#saved-list')) removeSaved(id);
      notify(removing ? 'Route removed from favourites.' : 'Route saved to favourites.');
    } catch {
      if (current === session) notify('Could not update favourites. Please try again.');
    } finally {
      if (current === session) {
        busy.delete(id);
        sync();
      }
    }
  }

  function control(route, expanded = false) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = expanded ? 'bookmark btn btn-secondary' : 'bookmark icon-button';
    button.dataset.save = route.id;
    button.dataset.journey = route.origin + ' to ' + route.destination;
    button.innerHTML = '<svg class="icon" aria-hidden="true"><use href="/icons.svg#bookmark"/></svg>';
    if (expanded) button.append(document.createElement('span'));
    button.addEventListener('click', () => toggle(route));
    update(button);
    return button;
  }
  return { load, control };
})();
