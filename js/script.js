const finder = document.querySelector('#finder');
const results = document.querySelector('#results');
const title = document.querySelector('#route-title');
const showAll = document.querySelector('#show-all');
const disclaimer = document.querySelector('.disclaimer');
const reports = document.querySelector('#reports');
const refresh = document.querySelector('#refresh');
const explore = document.querySelector('#explore');
const directory = document.body.classList.contains('directory');
const vehicles = { 'Tro-tro': 'van', Bus: 'bus-front', 'Shared Taxi': 'car' };

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

async function getList(url, signal) {
  const response = await fetch(publicApiUrl(url), { signal, cache: 'no-store', credentials: 'omit' });
  if (!response.ok) throw new Error('Request failed');
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error('Expected a list');
  return data;
}

function fare(route) {
  return 'GH₵ ' + Number(route.typical_fare).toFixed(2);
}

function routeRow(route) {
  const row = element('article', '', 'route');
  // Only static markup goes into innerHTML. API text is assigned with textContent.
  row.innerHTML = `
    <div class="route-line">
      <button class="route-toggle" type="button" aria-expanded="false">
        <span class="vehicle"><svg class="icon" aria-hidden="true"><use/></svg></span>
        <span class="journey"><span class="from"></span><svg class="icon" aria-hidden="true"><use href="icons.svg#arrow-right"/></svg><span class="to"></span></span>
        <span class="transport"></span>
        <span class="duration"><svg class="icon" aria-hidden="true"><use href="icons.svg#clock-3"/></svg><span></span></span>
        <strong class="fare"></strong>
        <svg class="icon expand" aria-hidden="true"><use href="icons.svg#chevron-down"/></svg>
      </button>
    </div>
    <div class="route-detail" hidden></div>`;
  const icon = vehicles[route.transit_mode];
  row.querySelector('use').setAttribute('href', 'icons.svg#' + icon);
  if (icon === 'bus-front') row.querySelector('.vehicle').classList.add('bus');
  if (icon === 'car') row.querySelector('.vehicle').classList.add('taxi');
  row.querySelector('.from').textContent = route.origin;
  row.querySelector('.to').textContent = route.destination;
  row.querySelector('.transport').textContent = route.transit_mode;
  if (route.peak_hour_note.startsWith('[DEMO')) {
    row.querySelector('.journey').append(element('small', 'Demo', 'demo-label'));
  }
  row.querySelector('.duration span').textContent = route.travel_time + ' min';
  row.querySelector('.fare').textContent = fare(route);
  row.querySelector('.route-line').append(bookmarks.control(route));
  const toggle = row.querySelector('.route-toggle');
  const panel = row.querySelector('.route-detail');
  panel.id = 'detail-' + route.id;
  toggle.setAttribute('aria-controls', panel.id);
  let request;
  toggle.addEventListener('click', () => {
    request?.abort();
    panel.hidden = !panel.hidden;
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
    if (panel.hidden) return;
    request = new AbortController();
    loadDetail(route.id, panel, request.signal);
  });
  return row;
}

async function loadDetail(id, panel, signal) {
  panel.textContent = 'Loading route details…';
  const path = publicApiUrl('/api/routes/' + id);
  try {
    const [response, updates] = await Promise.all([
      fetch(path, { signal, credentials: 'omit' }),
      getList(path + '/reports', signal).catch(() => null)
    ]);
    if (!response.ok) throw new Error();
    const route = await response.json();
    if (signal.aborted) return;
    const info = element('div', '', 'trip');
    const stops = element('div', '', 'schematic');
    const line = element('span', '');
    line.innerHTML = '<svg class="icon" aria-hidden="true"><use/></svg>';
    line.querySelector('use').setAttribute('href', 'icons.svg#' + vehicles[route.transit_mode]);
    stops.append(element('strong', route.origin), line, element('strong', route.destination));
    const note = route.peak_hour_note.replace(/^\[DEMO - illustrative fare (?:only|and time)\]\s*/, '');
    info.append(stops, element('p', route.transit_mode + ' · ' + fare(route) + ' · ' + route.travel_time + ' min'),
      element('h3', 'Peak-hour notes'), element('p', note, 'note'), bookmarks.control(route, true));
    const live = element('div', '', 'trip-updates');
    live.append(element('h3', 'Recent delay reports'));
    if (updates?.length) {
      const feed = element('div', '', 'feed');
      feed.append(...updates.map(reportEntry));
      live.append(feed);
    } else {
      live.append(element('p', updates ? 'No reports for this route in the last 24 hours.' :
        'Reports unavailable. Reopen this route to try again.'));
    }
    const reportLink = element('a', 'Report a delay', 'link-button');
    reportLink.href = 'live-updates.html?route=' + route.id + '#report';
    live.append(reportLink);
    panel.replaceChildren(info, live);
  } catch {
    if (!signal.aborted) panel.textContent = 'Route details unavailable. Reopen this route to try again.';
  }
}

// Keep suggestions independent of the current search results.
let catalog = [];
const { origin: start, destination: end } = finder?.elements || {};
function suggest(input, other) {
  const term = other.value.trim().toLowerCase();
  const options = new Set();
  // Exact connections first, then partial matches, then the remaining places.
  for (const match of [place => place === term, place => place.includes(term), () => true]) {
    for (const route of catalog) {
      if (match(route[other.name].toLowerCase())) options.add(route[input.name]);
    }
  }
  input.list.replaceChildren(...Array.from(options, place => new Option(place, place)));
}

function updateSuggestions() {
  suggest(start, end);
  suggest(end, start);
}
start?.addEventListener('input', () => suggest(end, start));
end?.addEventListener('input', () => suggest(start, end));

function clearFilters() {
  finder.reset();
  updateSuggestions();
  if (directory) fareError.hidden = true;
  loadRoutes(directory ? 'all' : 'preview');
  start.focus();
}

const pager = document.querySelector('#pagination');
function displayRoutes(routes, page = 1) {
  const size = 10;
  const pages = Math.ceil(routes.length / size);
  const visible = directory ? routes.slice((page - 1) * size, page * size) : routes;
  results.replaceChildren(...visible.map(routeRow));
  disclaimer.hidden = !visible.some(route => route.peak_hour_note.startsWith('[DEMO'));
  if (!directory || pages <= 1) return;

  pager.hidden = false;
  pager.querySelector('span').textContent = 'Page ' + page + ' of ' + pages;
  for (const button of pager.querySelectorAll('button')) {
    const next = page + Number(button.value);
    button.disabled = next < 1 || next > pages;
    button.onclick = () => {
      displayRoutes(routes, next);
      explore.focus({ preventScroll: true });
      explore.scrollIntoView();
    };
  }
}

let routeRequest;
async function loadRoutes(view = 'preview', filters = new URLSearchParams()) {
  routeRequest?.abort();
  const request = new AbortController();
  routeRequest = request;
  const preview = view === 'preview';
  if (directory) {
    pager.hidden = true;
    title.textContent = 'Routes';
  } else {
    title.textContent = view === 'search' ? 'Search results' : 'Explore Routes';
    showAll.firstChild.textContent = preview ? 'View all routes' : 'Clear search';
    showAll.querySelector('svg').toggleAttribute('hidden', !preview);
    showAll.onclick = preview ? null : event => {
      event.preventDefault();
      clearFilters();
    };
  }
  disclaimer.hidden = true;
  results.setAttribute('aria-busy', 'true');
  results.textContent = 'Loading routes…';
  try {
    const data = await getList('/api/routes?' + filters, request.signal);
    if (request.signal.aborted) return;
    if (!filters.size) {
      catalog = data;
      updateSuggestions();
    }
    if (directory) title.textContent = data.length + (data.length === 1 ? ' route' : ' routes');
    if (data.length) {
      displayRoutes(preview ? data.slice(0, 3) : data);
    } else if (filters.size) {
      const empty = element('div', '', 'empty-state');
      const clear = element('button', 'Clear Filters', 'link-button');
      clear.onclick = clearFilters;
      empty.append(element('strong', 'No matching routes found.'),
        element('p', 'Try adjusting your filters or searching for another location.'), clear);
      results.replaceChildren(empty);
    } else {
      results.replaceChildren(element('p', 'No approved routes are available yet.', 'empty-state'));
    }
  } catch {
    if (request.signal.aborted) return;
    const message = element('div', 'Routes could not be loaded.', 'message message-error');
    const retry = element('button', 'Try again', 'link-button');
    retry.onclick = () => loadRoutes(view, filters);
    message.append(retry);
    results.replaceChildren(message);
  } finally {
    if (!request.signal.aborted) results.setAttribute('aria-busy', 'false');
  }
}

const fareError = document.querySelector('#fare-error');
function validateFares(filters) {
  const min = filters.get('min_fare');
  const max = filters.get('max_fare');
  let error = '';
  if ([min, max].some(value => value !== null &&
    (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value) || !Number.isFinite(Number(value))))) {
    error = 'Enter non-negative fares, for example 8.50.';
  } else if (min && max && Number(min) > Number(max)) {
    error = 'Minimum fare cannot exceed maximum fare.';
  }
  fareError.textContent = error;
  fareError.hidden = !error;
  return !error;
}

if (directory) {
  document.querySelector('#clear').onclick = clearFilters;
  finder.addEventListener('input', () => { fareError.hidden = true; });
}

document.querySelector('#swap')?.addEventListener('click', () => {
  const { origin, destination } = finder.elements;
  [origin.value, destination.value] = [destination.value, origin.value];
  updateSuggestions();
});
finder?.addEventListener('submit', event => {
  event.preventDefault();
  const filters = new URLSearchParams();
  for (const [key, value] of new FormData(finder)) {
    if (value.trim()) filters.set(key, value.trim());
  }
  if (directory && !validateFares(filters)) return;
  loadRoutes(filters.size ? 'search' : directory ? 'all' : 'preview', filters).then(() => {
    if (directory && explore.getBoundingClientRect().top < innerHeight - 130) return;
    explore.focus({ preventScroll: true });
    if (explore.getBoundingClientRect().bottom > innerHeight) explore.scrollIntoView();
  });
});

function reportEntry(report) {
  const entry = document.createElement('article');
  const meta = element('div', '', 'section-head');
  const delay = report.estimated_delay ? ' · ' + report.estimated_delay + ' min' : '';
  const date = new Date(report.created_at);
  const time = element('time', date.toLocaleString('en-GB', {
    timeZone: 'Africa/Accra', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
  }));
  time.dateTime = report.created_at;
  const type = element('strong', report.report_type, 'badge');
  type.dataset.type = report.report_type;
  meta.append(type);
  if (delay) meta.append(element('span', report.estimated_delay + ' min'));
  meta.append(time);
  entry.append(meta);
  if (report.origin) entry.append(element('h3', report.origin + ' → ' + report.destination + ' · ' + report.transit_mode));
  entry.append(element('p', report.description));
  return entry;
}

async function loadUpdates() {
  refresh.disabled = true;
  reports.textContent = 'Loading updates…';
  try {
    const data = await getList('/api/reports/recent');
    if (!data.length) {
      const quiet = element('div', '', 'quiet');
      quiet.append(element('strong', 'No recent reports'), 'No traffic, queue or delay reports in the last 24 hours.');
      reports.replaceChildren(quiet);
    } else {
      const feed = element('div', '', 'feed');
      feed.append(reportEntry(data[0]));
      reports.replaceChildren(feed);
    }
  } catch {
    reports.textContent = 'Updates could not be loaded. Use the refresh button to try again.';
  } finally {
    refresh.disabled = false;
  }
}
if (finder) loadRoutes(directory ? 'all' : 'preview');
if (refresh) {
  const spotlight = document.querySelector('#spotlight');
  getList('/api/safety-guides').then(([tip]) => {
    if (tip) spotlight.replaceChildren(element('strong', tip.title), element('p', tip.content));
    else spotlight.textContent = 'No safety tips available yet.';
  }).catch(() => { spotlight.textContent = 'Could not load a tip. Visit the guide to try again.'; });
  refresh.addEventListener('click', loadUpdates);
  loadUpdates();
}
