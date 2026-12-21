// Shared static navigation for the overview and route directory.
document.querySelector('.workspace').insertAdjacentHTML('beforebegin', `
    <dialog class="sidebar" id="navigation" aria-label="Main menu" open>
      <div class="sidebar-head">
        <a class="brand" href="/" aria-label="RouteWise home">
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="currentColor"/>
            <g stroke="white" stroke-width="2.6" fill="none">
              <path d="M11 26v-2a5 5 0 0 1 5-5h8a5 5 0 0 0 5-5v-1"/>
              <circle cx="11" cy="28" r="3.3" fill="currentColor"/>
              <circle cx="29" cy="11" r="3.3" fill="#f3daca"/>
            </g>
          </svg>
          RouteWise
        </a>
        <button class="icon-button" id="close-menu" aria-label="Close menu" autofocus>
          <svg class="icon" aria-hidden="true"><use href="/icons.svg#x"/></svg>
        </button>
      </div>
      <nav aria-label="Main">
        <a href="/#main"><svg class="icon" aria-hidden="true"><use href="/icons.svg#layout-grid"/></svg>Overview</a>
        <!-- Replace unavailable items with links as their pages are introduced. -->
        <a href="/explore.html"><svg class="icon" aria-hidden="true"><use href="/icons.svg#route"/></svg>Explore Routes</a>
        <a href="/live-updates.html"><svg class="icon" aria-hidden="true"><use href="/icons.svg#activity"/></svg>Live Updates</a>
        <a href="/safety-guide.html"><svg class="icon" aria-hidden="true"><use href="/icons.svg#shield-check"/></svg>Safety Guide</a>
        <a href="/saved-routes.html"><svg class="icon" aria-hidden="true"><use href="/icons.svg#bookmark"/></svg>Saved Routes</a>
        <a href="/contribute.html"><svg class="icon" aria-hidden="true"><use href="/icons.svg#circle-plus"/></svg>Contribute Route</a>
      </nav>
      <nav class="account" aria-label="Account">
        <a href="/profile.html"><svg class="icon" aria-hidden="true"><use href="/icons.svg#circle-user-round"/></svg>My Profile</a>
        <a id="admin-access" href="/admin.html" hidden><svg class="icon" aria-hidden="true"><use href="/icons.svg#layout-grid"/></svg>Admin Dashboard</a>
        <button data-logout hidden><svg class="icon" aria-hidden="true"><use href="/icons.svg#log-out"/></svg>Log out</button>
      </nav>
    </dialog>`);
document.querySelector('.workspace').insertAdjacentHTML('afterbegin', `
      <header class="topbar">
        <button class="icon-button" id="open-menu" aria-label="Open menu" aria-controls="navigation" aria-expanded="false">
          <svg class="icon" aria-hidden="true"><use href="/icons.svg#menu"/></svg>
        </button>
        <span class="location"><svg class="icon" aria-hidden="true"><use href="/icons.svg#map-pin"/></svg>Accra, Ghana</span>
        <span class="date"><svg class="icon" aria-hidden="true"><use href="/icons.svg#calendar-days"/></svg><time id="today"></time></span>
        <div class="guest-links" data-guest hidden>
          <a class="link-button" href="/login.html">Sign In</a>
          <a class="btn btn-primary" href="/register.html">Create Account</a>
        </div>
        <details class="identity" hidden>
          <summary aria-label="Account options">
            <span class="initials"></span>
            <span class="account-name"></span>
            <svg class="icon" aria-hidden="true"><use href="/icons.svg#chevron-down"/></svg>
          </summary>
          <div class="account-menu card">
            <strong class="account-name"></strong>
            <p id="account-email"></p>
            <button data-logout><svg class="icon" aria-hidden="true"><use href="/icons.svg#log-out"/></svg>Log out</button>
          </div>
        </details>
      </header>`);

const sidebar = document.querySelector('#navigation');
const menu = document.querySelector('#open-menu');
const closeMenu = document.querySelector('#close-menu');
const compact = window.matchMedia('(max-width: 960px)');
const mobileBrand = sidebar.querySelector('.brand').cloneNode(true);
menu.after(mobileBrand);

// One menu serves as a persistent sidebar or a modal with native focus trapping and Escape.
function syncNavigation() {
  if (sidebar.matches(':modal')) sidebar.close();
  sidebar.toggleAttribute('open', !compact.matches);
  menu.setAttribute('aria-expanded', 'false');
}

menu.addEventListener('click', () => {
  sidebar.showModal();
  menu.setAttribute('aria-expanded', 'true');
});
closeMenu.addEventListener('click', () => sidebar.close());
sidebar.addEventListener('click', event => {
  if (compact.matches && event.clientX > sidebar.getBoundingClientRect().right) sidebar.close();
});
sidebar.addEventListener('close', () => {
  if (compact.matches && !sidebar.open) menu.setAttribute('aria-expanded', 'false');
});
compact.addEventListener('change', syncNavigation);
syncNavigation();

const links = sidebar.querySelectorAll('nav a');
function markSection() {
  const selected = [...links].find(link => link.pathname === location.pathname &&
    (!link.hash || link.hash === location.hash)) || links[0];
  links.forEach(link => link.removeAttribute('aria-current'));
  selected.setAttribute('aria-current', selected.hash ? 'location' : 'page');
}
links.forEach(link => link.addEventListener('click', () => {
  if (sidebar.matches(':modal')) sidebar.close();
}));
window.addEventListener('hashchange', markSection);
markSection();

const today = document.querySelector('#today');
const date = new Date();
today.dateTime = date.toISOString().slice(0, 10);
today.textContent = date.toLocaleDateString('en-GB', {
  timeZone: 'Africa/Accra', weekday: 'long', month: 'long', day: 'numeric'
});


