const member = document.querySelector('#member');
const memberForm = member.querySelector('form');
const notice = document.querySelector('#notice');
const savedList = document.querySelector('#saved-list');
let favourites = [];

window.addEventListener('pagehide', () => {
  member.hidden = true;
  memberForm?.reset();
  if (savedList) savedList.textContent = 'Loading saved routes…';
});

function displaySaved(routes) {
  favourites = routes;
  savedList.replaceChildren(...routes.map(routeRow));
  document.querySelector('#no-saves').hidden = routes.length > 0;
  document.querySelector('.disclaimer').hidden = !routes.some(route => route.peak_hour_note.startsWith('[DEMO'));
}

function removeSaved(id) {
  const index = favourites.findIndex(route => route.id === id);
  displaySaved(favourites.filter(route => route.id !== id));
  const next = savedList.children[index] || savedList.lastElementChild;
  (next?.querySelector('.bookmark') || document.querySelector('#no-saves a')).focus();
}

function announce(text, error = false) {
  notice.textContent = text;
  notice.className = 'message ' + (error ? 'message-error' : 'message-success');
  notice.hidden = false;
}

function fillProfile(user) {
  for (const field of memberForm.querySelectorAll('input')) {
    field.value = user[field.name] ?? '';
  }
}

async function openMemberPage() {
  member.hidden = false;
  if (!memberForm) return;
  notice.hidden = true;
  if (memberForm.id === 'profile') {
    memberForm.hidden = true;
    announce('Loading profile…');
    try {
      const response = await fetch('/api/profile', { cache: 'no-store' });
      if (response.status === 401) return signInAgain();
      if (!response.ok) throw new Error();
      fillProfile((await response.json()).user);
      notice.hidden = true;
    } catch {
      return announce('Could not load your profile. Refresh to try again.', true);
    }
  }
  memberForm.hidden = false;
}

memberForm?.addEventListener('input', () => { notice.hidden = true; });
memberForm?.addEventListener('submit', async event => {
  event.preventDefault();
  const button = memberForm.querySelector('button');
  if (button.disabled) return;
  const profile = memberForm.id === 'profile';
  const values = {};
  for (const [name, value] of new FormData(memberForm)) {
    values[name] = value.trim();
    if (!values[name] && memberForm.elements[name].required) {
      memberForm.elements[name].focus();
      return announce('Please fill in the highlighted field without using only spaces.', true);
    }
  }

  button.disabled = true;
  announce(profile ? 'Saving changes…' : 'Submitting route…');
  try {
    const response = await fetch(profile ? '/api/profile' : '/api/routes', {
      method: profile ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values)
    });
    if (response.status === 401) return signInAgain();
    const data = await response.json();
    if (!response.ok) return announce(data.message || 'Check your details and try again.', true);
    if (profile) {
      fillProfile(data.user);
      showAccount(data.user);
      announce('Profile saved.');
    } else {
      memberForm.reset();
      announce('Route submitted. Your contribution is pending admin review.');
    }
  } catch {
    announce('Could not confirm your changes. Check your connection and try again.', true);
  } finally {
    button.disabled = false;
  }
});
