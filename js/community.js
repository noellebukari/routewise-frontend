const communityResults = document.querySelector('#community-results');
const category = document.querySelector('#category');
const reportForm = document.querySelector('#report-form');
const reportStatus = document.querySelector('#report-status');
const reportFeedback = document.querySelector('#report-feedback');
const reportLogin = document.querySelector('#report-login');
const selectedRoute = new URLSearchParams(location.search).get('route');

function guideCard(guide) {
  const card = element('article', '', 'card');
  const icons = {
    'Boarding Safety': 'bus-front', 'Personal Belongings': 'lock-keyhole',
    'Fares and Change': 'arrow-up-down', 'First-Time Riders': 'route', 'Commuter Etiquette': 'user'
  };
  const label = element('span', '', 'badge');
  label.innerHTML = '<svg class="icon" aria-hidden="true"><use/></svg>';
  label.querySelector('use').setAttribute('href', 'icons.svg#' + icons[guide.category]);
  label.append(guide.category);
  card.append(label, element('h2', guide.title), element('p', guide.content));
  return card;
}

let listRequest;
async function loadCommunity() {
  listRequest?.abort();
  const request = new AbortController();
  listRequest = request;
  const filter = category?.value ? '?category=' + encodeURIComponent(category.value) : '';
  const url = category ? '/api/safety-guides' + filter : '/api/reports/recent';
  communityResults.textContent = category ? 'Loading tips…' : 'Loading reports…';
  try {
    const rows = await getList(url, request.signal);
    if (request.signal.aborted) return;
    if (!rows.length) {
      const text = category ? 'No tips available for this selection.' : 'No reports in the last 24 hours.';
      communityResults.replaceChildren(element('p', text, 'empty-state'));
      return;
    }
    communityResults.replaceChildren(...rows.map(row => {
      if (category) return guideCard(row);
      const item = reportEntry(row);
      item.classList.add('card');
      return item;
    }));
  } catch {
    if (request.signal.aborted) return;
    const retry = element('button', 'Try again', 'link-button');
    retry.onclick = loadCommunity;
    communityResults.replaceChildren(element('p', 'Could not load ' + (category ? 'tips.' : 'reports.'), 'message message-error'), retry);
  }
}

if (category) {
  category.onchange = loadCommunity;
  document.querySelector('#clear-category').onclick = () => {
    category.value = '';
    loadCommunity();
  };
} else {
  document.querySelector('#reload-feed').onclick = loadCommunity;
}
loadCommunity();

function loginForReport(id) {
  const query = /^[1-9]\d*$/.test(id) ? '?route=' + id : '';
  const reportPage = appUrl('live-updates.html' + query + '#report');
  return appUrl('login.html') + '?next=' + encodeURIComponent(reportPage);
}

let routeListRequest;
async function showReportForm(user) {
  routeListRequest?.abort();
  reportForm.hidden = true;
  reportForm.reset();
  reportFeedback.hidden = true;
  reportLogin.hidden = Boolean(user);
  reportStatus.hidden = false;
  if (!user) {
    reportStatus.textContent = 'Sign in to share an update with other commuters.';
    reportLogin.href = loginForReport(selectedRoute);
    return;
  }
  const request = new AbortController();
  routeListRequest = request;
  reportStatus.textContent = 'Loading routes…';
  try {
    const rows = await getList('/api/routes', request.signal);
    if (request.signal.aborted) return;
    if (!rows.length) {
      reportStatus.textContent = 'There are no approved routes to report on yet.';
      return;
    }
    const select = reportForm.elements.route;
    const label = route => route.origin + ' → ' + route.destination + ' · ' + route.transit_mode;
    rows.sort((a, b) => label(a).localeCompare(label(b)));
    select.replaceChildren(new Option('Choose a route', ''), ...rows.map(route => new Option(label(route), route.id)));
    select.value = selectedRoute || '';
    reportStatus.hidden = !selectedRoute || Boolean(select.value);
    reportStatus.textContent = 'That route is unavailable. Choose another route.';
    reportForm.hidden = false;
  } catch {
    if (!request.signal.aborted) reportStatus.textContent = 'Routes unavailable. Refresh the page to try again.';
  }
}

function reportMessage(text, error = false) {
  reportFeedback.className = 'message ' + (error ? 'message-error' : 'message-success');
  reportFeedback.textContent = text;
  reportFeedback.hidden = false;
}

reportForm?.addEventListener('input', () => {
  reportFeedback.hidden = true;
  if (reportForm.elements.route.value) reportStatus.hidden = true;
});
reportForm?.addEventListener('submit', async event => {
  event.preventDefault();
  const button = reportForm.querySelector('button');
  if (button.disabled) return;
  const { route, report_type, estimated_delay, description } = reportForm.elements;
  const body = { report_type: report_type.value, description: description.value.trim() };
  if (!body.description) return reportMessage('Enter a description of the delay.', true);
  if (estimated_delay.value) body.estimated_delay = Number(estimated_delay.value);
  button.disabled = true;
  button.textContent = 'Submitting…';
  try {
    const response = await fetch('/api/routes/' + route.value + '/reports', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    if (response.status === 401) return location.assign(loginForReport(route.value));
    const data = await response.json();
    if (!response.ok) return reportMessage(data.message || 'Could not submit your report.', true);
    description.value = estimated_delay.value = report_type.value = '';
    reportMessage('Report submitted. Thank you for sharing this update.');
    loadCommunity();
  } catch {
    reportMessage('Could not confirm submission. Check the feed before retrying.', true);
  } finally {
    button.disabled = false;
    button.textContent = 'Submit report';
  }
});
