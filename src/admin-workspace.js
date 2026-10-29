const root = document.querySelector('#admin-app');
const base = window.PULSEBOARD_API_BASE || 'http://Backend.test/api';
const tokenKey = `pulseboard_admin_token:${base}`;
const adminState = { token: localStorage.getItem(tokenKey), admin: null, businesses: null, page: 1, busy: false, error: '', notice: '' };
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function request(path, options = {}) {
  const token = adminState.token;
  const response = await fetch(base + '/admin' + path, { ...options, headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && token === adminState.token) clearAdmin();
    throw new Error(Object.values(body?.errors || {}).flat()[0] || body?.message || 'Request failed. Please try again.');
  }
  return body;
}
function clearAdmin() {
  localStorage.removeItem(tokenKey);
  Object.assign(adminState, { token: null, admin: null, businesses: null, page: 1, error: '', notice: '' });
}
function loginView() {
  root.innerHTML = `<div class="account-screen"><section class="account-story"><a class="brand" href="index.html"><span class="brand-mark">${window.PulseUI.icon('pulse')}</span>pulseboard</a><p class="eyebrow">Platform administration</p><h1>Manage the<br />businesses<br /><em>behind the signals.</em></h1><p>Your administrator account has its own sign-in, separate from business owners.</p></section><main class="account-form"><div class="account-utility"><a class="brand" href="index.html"><span class="brand-mark">${window.PulseUI.icon('pulse')}</span>pulseboard</a>${window.PulseUI.themeButton()}</div><p class="eyebrow">Administrator access</p><h2>Admin sign-in</h2><p>Use your administrator username and password.</p><form id="admin-login"><label>Username<input name="username" autocomplete="username" required /></label><label>Password<input name="password" type="password" autocomplete="current-password" required /></label><button class="button button-primary" ${adminState.busy ? 'disabled' : ''}>${adminState.busy ? 'Signing in…' : 'Sign in as administrator →'}</button><p class="form-message" role="alert">${escapeHtml(adminState.error)}</p></form><p class="account-switch"><a href="index.html">← Business sign-in</a></p></main></div>`;
  document.querySelector('#admin-login').addEventListener('submit', async event => {
    event.preventDefault(); if (adminState.busy) return;
    const credentials = Object.fromEntries(new FormData(event.currentTarget));
    adminState.busy = true; event.currentTarget.querySelector('button').disabled = true;
    try {
      const session = await request('/auth/login', { method: 'POST', body: JSON.stringify(credentials) });
      adminState.token = session.token; adminState.admin = session.admin; adminState.error = '';
      localStorage.setItem(tokenKey, session.token); await loadBusinesses();
    } catch (error) { adminState.error = error.message; }
    finally { adminState.busy = false; renderAdmin(); }
  });
}
async function loadBusinesses() {
  adminState.businesses = await request(`/businesses?page=${adminState.page}`);
}
function renderAdmin() {
  if (!adminState.admin) { loginView(); return; }
  const result = adminState.businesses, rows = result?.data || [];
  root.innerHTML = `<div class="admin-workspace"><header class="workspace-topbar"><div><p class="eyebrow">Pulseboard administration</p><h1>Business management</h1><p class="outlook-help">Signed in as ${escapeHtml(adminState.admin.name)} · ${escapeHtml(adminState.admin.username)}</p></div><div class="admin-header-actions">${window.PulseUI.themeButton()}<button id="admin-logout" class="button button-quiet" ${adminState.busy ? 'disabled' : ''}>Sign out</button></div></header><main class="workspace-main">${adminState.admin.fallback ? '<p class="notice">Local development administrator. The default admin login is available only on this computer in the local environment.</p>' : ''}${adminState.error ? `<p class="notice error" role="alert">${escapeHtml(adminState.error)}</p>` : ''}${adminState.notice ? `<p class="notice" role="status">${escapeHtml(adminState.notice)}</p>` : ''}<section class="panel"><div class="panel-heading"><div><p class="eyebrow">Registered workspaces</p><h2>Businesses <small>(${result?.total || 0})</small></h2></div><button id="admin-refresh" class="button button-quiet" ${adminState.busy ? 'disabled' : ''}>Refresh</button></div><div class="admin-table-scroll"><table class="admin-business-table"><thead><tr><th>Business</th><th>Products</th><th>Reviews</th><th>Owners</th><th>Status</th></tr></thead><tbody>${rows.map(b => `<tr><td><strong>${escapeHtml(b.name)}</strong><small>${escapeHtml(b.platform)}</small></td><td>${b.products_count}</td><td>${b.reviews_count}</td><td>${b.users_count}</td><td>${b.archived_at ? 'Archived' : 'Active'}</td></tr>`).join('') || '<tr><td colspan="5">No businesses yet.</td></tr>'}</tbody></table></div><div class="review-pagination"><span>Page ${result?.current_page || 1} of ${result?.last_page || 1}</span><div><button id="admin-prev" class="button button-quiet" ${adminState.busy || !result || result.current_page <= 1 ? 'disabled' : ''}>Previous</button><button id="admin-next" class="button button-quiet" ${adminState.busy || !result || result.current_page >= result.last_page ? 'disabled' : ''}>Next</button></div></div></section><section class="panel admin-create"><p class="eyebrow">Workspace setup</p><h2>Create a business record</h2><p class="outlook-help">This creates a business record. Owners get a business account through business registration.</p><form id="admin-create-business" class="modal-form"><label>Business name<input name="name" required maxlength="255" /></label><label>Platform<input name="platform" value="online_business" required maxlength="100" /></label><label>Website URL · optional<input name="external_url" type="url" /></label><button class="button button-primary" ${adminState.busy ? 'disabled' : ''}>Create business</button><p id="admin-create-message" class="form-message" role="status"></p></form></section><p class="account-switch"><a href="index.html">Open business app ↗</a></p></main></div>`;
  document.querySelector('#admin-logout').addEventListener('click', async () => {
    if (adminState.busy) return; adminState.busy = true;
    try { await request('/auth/logout', { method: 'POST' }); clearAdmin(); }
    catch (error) { adminState.error = error.message; }
    finally { adminState.busy = false; renderAdmin(); }
  });
  for (const [id, delta] of [['admin-refresh', 0], ['admin-prev', -1], ['admin-next', 1]]) {
    document.querySelector('#' + id).addEventListener('click', async () => {
      if (adminState.busy) return; adminState.busy = true; adminState.error = ''; adminState.page += delta; renderAdmin();
      try { await loadBusinesses(); } catch (error) { adminState.page -= delta; adminState.error = error.message; }
      finally { adminState.busy = false; renderAdmin(); }
    });
  }
  document.querySelector('#admin-create-business').addEventListener('submit', async event => {
    event.preventDefault(); if (adminState.busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget)); if (!values.external_url) delete values.external_url;
    adminState.busy = true; event.currentTarget.querySelector('button').disabled = true;
    try { await request('/businesses', { method: 'POST', body: JSON.stringify(values) }); adminState.notice = 'Business record created.'; adminState.page = 1; await loadBusinesses(); }
    catch (error) { adminState.error = error.message; }
    finally { adminState.busy = false; renderAdmin(); }
  });
}
async function initialiseAdmin() {
  if (!adminState.token) { renderAdmin(); return; }
  adminState.busy = true;
  try { const session = await request('/auth/me'); adminState.admin = session.admin; await loadBusinesses(); }
  catch (error) { adminState.error = error.message; }
  finally { adminState.busy = false; renderAdmin(); }
}
initialiseAdmin();
