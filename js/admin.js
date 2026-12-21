const dashboard = document.querySelector('#dashboard');
const records = document.querySelector('#records');
const feedback = document.querySelector('#feedback');
const statusFilter = document.querySelector('#status');
const editor = document.querySelector('#editor');
const form = editor.querySelector('form');
const editorError = document.querySelector('#editor-error');
const switches = dashboard.querySelectorAll('[data-section]');
let section = 'routes';
let pendingOnly = true;
const pendingCount = document.querySelector('#pending-count');
let revision = 0;
let saving = false;

function denyAccess() {
  editor.close();
  dashboard.hidden = true;
  showSessionError('Access denied. This dashboard requires an administrator account.');
}

function openMemberPage(user) {
  if (user.role !== 'admin') return denyAccess();
  dashboard.hidden = false;
  refreshDashboard();
}

window.addEventListener('pagehide', () => {
  revision++;
  dashboard.hidden = true;
  editor.close();
  feedback.hidden = true;
});

async function request(path, method = 'GET', body) {
  const options = { method, cache: 'no-store' };
  if (body) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }
  const response = await fetch('/api/' + path, options);
  if (response.status === 401) signInAgain();
  if (response.status === 403) denyAccess();
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Request failed. Please try again.');
  return data;
}

function message(text, error = false) {
  feedback.className = 'message ' + (error ? 'message-error' : 'message-success');
  feedback.textContent = text;
  feedback.hidden = false;
}

function node(tag, text, className) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (className) el.className = className;
  return el;
}

function journey(row) {
  return row.origin + ' → ' + row.destination;
}

function details(title, description) {
  const block = node('div', title);
  block.append(node('small', description));
  return block;
}

function badge(state) {
  const el = node('span', state, 'badge');
  el.dataset.state = state;
  return el;
}

function action(label, handler) {
  const button = node('button', label, label === 'Delete' ? 'link-button danger' : 'link-button');
  if (['Approve', 'Flag', 'Unflag'].includes(label)) button.classList.add('primary-action');
  button.onclick = handler;
  return button;
}

function cells(row) {
  const actions = node('div', '', 'actions');
  const path = 'admin/' + section + '/' + row.id;
  if (section === 'reports') {
    const label = row.is_flagged ? 'Unflag' : 'Flag';
    actions.append(action(label, () => change(path + '/' + label.toLowerCase(), 'PATCH')));
    const time = new Date(row.created_at).toLocaleString('en-GB', { timeZone: 'Africa/Accra' });
    const delay = row.estimated_delay ? ' · ' + row.estimated_delay + ' min' : '';
    return [details(journey(row), row.transit_mode + ' · ' + row.route_status),
      details(row.report_type + delay, row.description), details(time, 'Accra time'),
      badge(row.is_flagged ? 'flagged' : 'unflagged'), actions];
  }
  if (section === 'routes') {
    if (row.status !== 'approved') actions.append(action('Approve', () => change(path + '/approve', 'PATCH')));
    if (row.status !== 'rejected') actions.append(action('Reject', () => change(path + '/reject', 'PATCH')));
  }
  actions.append(action('Edit', () => openEditor(row)), action('Delete', () => openEditor(row, true)));
  if (section === 'safety-guides') return [details(row.title, row.content), badge(row.category), actions];
  return [details(journey(row), row.transit_mode), details('GH₵ ' + Number(row.typical_fare).toFixed(2), row.travel_time + ' min'),
    row.peak_hour_note, badge(row.status), actions];
}

function render(rows) {
  if (!rows.length) {
    records.replaceChildren(node('p', pendingOnly ? 'No routes awaiting review' : 'No matching records.', 'empty-state'));
    return;
  }
  const headings = {
    routes: ['Route', 'Fare and time', 'Peak-hour notes', 'Status', 'Actions'],
    reports: ['Route', 'Report', 'Reported', 'Flag status', 'Actions'],
    'safety-guides': ['Tip', 'Category', 'Actions']
  };
  const table = document.createElement('table');
  table.setAttribute('aria-label', dashboard.querySelector('[aria-pressed=true]').textContent);
  const head = table.createTHead().insertRow();
  for (const title of headings[section]) head.append(node('th', title));
  const body = table.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    for (const value of cells(row)) tr.insertCell().append(value);
  }
  records.replaceChildren(table);
}

async function refreshDashboard() {
  const current = ++revision;
  pendingCount.textContent = '…';
  const stats = dashboard.querySelectorAll('.stats strong');
  stats.forEach(el => el.textContent = '…');
  records.replaceChildren(node('p', 'Loading…'));
  let path = section === 'safety-guides' ? section : 'admin/' + section;
  if (pendingOnly) path += '?status=pending';
  else if (section === 'routes' && statusFilter.value) path += '?status=' + statusFilter.value;
  try {
    const [counts, rows] = await Promise.all([request('admin/analytics'), request(path)]);
    if (current !== revision) return;
    stats.forEach(el => el.textContent = counts[el.id]);
    pendingCount.textContent = counts.pending_routes;
    render(rows);
  } catch {
    if (current !== revision) return;
    stats.forEach(el => el.textContent = '—');
    pendingCount.textContent = '—';
    records.replaceChildren(node('p', 'Could not load dashboard data. Select Refresh to try again.'));
  }
}

async function change(path, method, body) {
  if (saving) return;
  saving = true;
  records.inert = true;
  form.querySelector('[type=submit]').disabled = true;
  feedback.hidden = editorError.hidden = true;
  try {
    const result = await request(path, method, body);
    editor.close();
    message(result.message);
    await refreshDashboard();
  } catch (error) {
    if (editor.open) {
      editorError.hidden = false;
      editorError.textContent = error.message;
    } else message(error.message, true);
  } finally {
    saving = false;
    records.inert = false;
    form.querySelector('[type=submit]').disabled = false;
  }
}

function openEditor(row, deleting = false) {
  if (saving) return;
  const route = section === 'routes';
  const type = route ? 'route' : 'tip';
  const path = 'admin/' + section + (row ? '/' + row.id : '');
  form.reset();
  editorError.hidden = true;
  document.querySelector('#editor-title').textContent = (deleting ? 'Delete ' : row ? 'Edit ' : 'Add ') + type;
  const warning = document.querySelector('#warning');
  warning.hidden = !deleting;
  if (deleting) {
    warning.textContent = route
      ? 'Delete ' + journey(row) + ' (' + row.transit_mode + ') and its saved entries and delay reports? This cannot be undone.'
      : 'Delete “' + row.title + '”? This cannot be undone.';
  }
  for (const group of form.querySelectorAll('fieldset')) {
    group.hidden = group.disabled = deleting || group.id !== (route ? 'route-fields' : 'guide-fields');
    if (!group.disabled && row) {
      for (const field of group.elements) field.value = row[field.name];
    }
  }
  const submit = form.querySelector('[type=submit]');
  submit.textContent = deleting ? 'Confirm deletion' : row ? 'Save changes' : 'Add tip';
  form.onsubmit = event => {
    event.preventDefault();
    if (deleting) return change(path, 'DELETE');
    change(path, row ? 'PATCH' : 'POST', Object.fromEntries(new FormData(form)));
  };
  editor.showModal();
}

document.querySelector('#cancel').onclick = () => editor.close();
document.querySelector('#add-tip').onclick = () => openEditor();
document.querySelector('#refresh-admin').onclick = refreshDashboard;
statusFilter.onchange = refreshDashboard;
for (const button of switches) {
  button.onclick = () => {
    pendingOnly = button.dataset.section === 'pending';
    section = pendingOnly ? 'routes' : button.dataset.section;
    switches.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    document.querySelector('#filter').hidden = pendingOnly || section !== 'routes';
    document.querySelector('#add-tip').hidden = section !== 'safety-guides';
    feedback.hidden = true;
    refreshDashboard();
  };
}
