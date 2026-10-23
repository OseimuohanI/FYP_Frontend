const app = document.querySelector('#app');
const API_BASE = window.PULSEBOARD_API_BASE || 'http://Backend.test/api';
const state = {
  businesses: [],
  selectedBusiness: null,
  detail: null,
  trend: [],
  forecast: null,
  loading: false,
  adminToken: localStorage.getItem('pulseboard_admin_token'),
  adminAuthenticated: Boolean(localStorage.getItem('pulseboard_admin_token')),
  businessModalOpen: false,
};

const api = async (path, options = {}) => {
  const authorization = state.adminToken ? { Authorization: `Bearer ${state.adminToken}` } : {};
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...authorization, ...(options.headers || {}) },
    ...options,
  });
  const payload = await response.json().catch(() => ({}));
  if (response.status === 401 && state.adminToken) {
    localStorage.removeItem('pulseboard_admin_token');
    state.adminToken = null;
    state.adminAuthenticated = false;
  }
  if (!response.ok) throw new Error(payload.message || 'The API request failed.');
  return payload;
};

const formatNumber = (value, digits = 2) => Number(value || 0).toFixed(digits);
const formatDate = (value) => value ? new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(value)) : '--';
const escapeHtml = (value) => String(value ?? '').replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[character]));
const forecastDirection = { increasing: 'Likely to improve', decreasing: 'Likely to decline', stable: 'Likely to stay steady' };

function render() {
  const business = state.detail?.business || state.selectedBusiness;
  const counts = state.detail?.summary?.label_counts || {};
  const totalReviews = Object.values(counts).reduce((sum, count) => sum + Number(count || 0), 0);
  const positiveShare = totalReviews ? Math.round((Number(counts.positive || 0) / totalReviews) * 100) : 0;
  const trend = state.trend;
  const maxVolume = Math.max(...trend.map((point) => Number(point.review_volume || 0)), 1);
  const sentimentForecast = state.forecast?.sentiment_forecast;
  const forecastValues = sentimentForecast?.projected_values || [];
  const forecastDates = sentimentForecast?.projected_period_starts || [];

  app.innerHTML = `
    <div class="app-shell">
      <header class="topbar">
        <a class="brand" href="/" aria-label="Pulseboard home"><span class="brand-mark">P</span><span>pulseboard</span></a>
        <div class="connection"><span class="status-dot"></span> Laravel API connected</div>
      </header>

      <main>
        <section class="intro">
          <div>
            <p class="eyebrow">Customer signal lab <span>/</span> overview</p>
            <h1>Know what your customers<br /><em>feel next.</em></h1>
            <p class="lede">A quick operational view of review sentiment, momentum, and what the next four weeks may hold.</p>
          </div>
          <div class="business-controls"><label class="business-picker">Business
              <select id="business-select" ${state.loading || !state.businesses.length ? 'disabled' : ''}>
                ${state.businesses.length ? state.businesses.map((item) => `<option value="${item.id}" ${item.id === business?.id ? 'selected' : ''}>${escapeHtml(item.name)}</option>`).join('') : '<option>No businesses found</option>'}
              </select>
            </label><button id="open-business-modal" class="button button-primary business-create-button">${state.businesses.length ? '+ New business' : 'Create a business'}</button></div>
        </section>

        ${state.loading ? '<div class="notice">Loading business intelligence...</div>' : ''}
        <section class="metric-grid">
          <article class="metric-card metric-dark"><span class="metric-label">Reviews analysed</span><strong>${totalReviews}</strong><small>Across all scored feedback</small><span class="card-spark">↗</span></article>
          <article class="metric-card"><span class="metric-label">Positive signal</span><strong>${positiveShare}%</strong><small>${counts.positive || 0} positive reviews</small><span class="metric-accent green"></span></article>
          <article class="metric-card"><span class="metric-label">Avg. compound score</span><strong>${formatNumber(state.detail?.summary?.average_compound_score)}</strong><small>Sentiment strength, -1 to 1</small><span class="metric-accent orange"></span></article>
          <article class="metric-card"><span class="metric-label">Forecast direction</span><strong class="direction">${sentimentForecast?.trend_direction || 'Not set'}</strong><small>${state.forecast ? 'Four-week outlook' : 'Generate from recent history'}</small><span class="metric-accent blue"></span></article>
        </section>

        <section class="content-grid">
          <article class="panel trend-panel">
            <div class="panel-heading"><div><p class="eyebrow">Review rhythm</p><h2>Volume over time</h2></div><span class="panel-tag">Weekly</span></div>
            ${trend.length ? `<div class="chart" aria-label="Weekly review volume chart">${trend.map((point) => `<div class="bar-column"><span class="bar-value">${point.review_volume}</span><div class="bar" style="height:${Math.max((Number(point.review_volume) / maxVolume) * 100, 5)}%"></div><span class="bar-label">${formatDate(point.period_start)}</span></div>`).join('')}</div>` : '<div class="empty-state">No scored reviews yet. Add one below to begin a signal history.</div>'}
          </article>
          <article class="panel sentiment-panel">
            <div class="panel-heading"><div><p class="eyebrow">Current mix</p><h2>Sentiment balance</h2></div><span class="panel-tag">Scored</span></div>
            <div class="donut" style="--positive:${positiveShare * 3.6}deg"><div><strong>${positiveShare}%</strong><span>positive</span></div></div>
            <div class="legend"><span><i class="legend-dot positive"></i>Positive <b>${counts.positive || 0}</b></span><span><i class="legend-dot neutral"></i>Neutral <b>${counts.neutral || 0}</b></span><span><i class="legend-dot negative"></i>Negative <b>${counts.negative || 0}</b></span></div>
          </article>
        </section>

        <section class="lower-grid">
          <article class="panel form-panel"><div class="panel-heading"><div><p class="eyebrow">Live ingestion</p><h2>Add a review</h2></div><span class="panel-icon">+</span></div>
            <form id="review-form"><label>Review text<textarea name="raw_text" rows="4" placeholder="Paste a customer review here..." required></textarea></label><div class="form-row"><label>Source<input name="source" value="manual_entry" required /></label><label>Stars<input name="star_rating" type="number" min="1" max="5" placeholder="1 - 5" /></label></div><button class="button button-primary" type="submit">Analyse review <span>→</span></button><p id="form-message" class="form-message"></p></form>
          </article>
          <article class="panel batch-panel"><div class="panel-heading"><div><p class="eyebrow">Bulk ingestion</p><h2>Import a batch</h2></div><span class="panel-tag">JSON / CSV</span></div>
            <form id="batch-form"><label>Choose a JSON file<input id="batch-file" type="file" accept=".json,.csv,application/json,text/csv" /></label><label>Or paste records<textarea id="batch-text" rows="4" placeholder='[{"raw_text":"Great product","source":"manual_entry","star_rating":5}]'></textarea></label><div class="batch-option"><label class="batch-check"><input id="batch-spread-weeks" type="checkbox" checked /> Spread undated reviews across 12 weeks</label><label class="batch-mode">Pattern<select id="batch-spread-mode"><option value="even">Evenly</option><option value="random">Randomly</option></select></label></div><button class="button button-primary" type="submit">Import reviews <span>→</span></button><p id="batch-message" class="form-message">Business ID defaults to the selected business.</p></form>
          </article>
          <article class="panel forecast-panel"><div class="panel-heading"><div><p class="eyebrow">Planning signal</p><h2>What to expect next</h2></div><button id="forecast-button" class="button button-quiet" ${business ? '' : 'disabled'}>Generate <span>↗</span></button></div>
            ${sentimentForecast ? `<div class="forecast-result"><div class="forecast-summary"><strong>${forecastDirection[sentimentForecast.trend_direction] || 'Forecast available'}</strong><span>Based on your recent review mood</span></div><div class="forecast-chart" aria-label="Expected customer mood over the next four weeks">${forecastValues.map((value, index) => { const height = Math.max(Math.min(((Number(value) + 1) / 2) * 100, 100), 8); return `<div class="forecast-column"><span class="forecast-value">${formatNumber(value)}</span><div class="forecast-track"><div class="forecast-bar ${Number(value) < 0 ? 'negative' : ''}" style="height:${height}%"></div></div><span class="forecast-label">${formatDate(forecastDates[index])}</span></div>`; }).join('')}</div><div class="forecast-caption"><span>Higher bars mean more positive mood</span><b>${escapeHtml(sentimentForecast.trend_direction)}</b></div></div>` : '<div class="empty-state forecast-empty">Generate a forecast once your business has enough weekly review history.</div>'}
            <div id="forecast-message" class="form-message"></div>
          </article>
        </section>
      </main>
      ${state.businessModalOpen ? `<div class="modal-backdrop"><section class="admin-modal" role="dialog" aria-modal="true" aria-labelledby="admin-modal-title"><button id="close-business-modal" class="modal-close" aria-label="Close">×</button>${state.adminAuthenticated ? `<p class="eyebrow">Admin workspace</p><h2 id="admin-modal-title">Create a business</h2><p class="modal-copy">Add a business to start collecting customer signals.</p><form id="business-create-form" class="modal-form"><label>Business name<input name="name" placeholder="Acme Store" required /></label><label>Platform<input name="platform" placeholder="jumia, shopify, generic" required /></label><label>External URL <span class="optional">optional</span><input name="external_url" type="url" placeholder="https://example.com" /></label><button class="button button-primary" type="submit">Create business <span>→</span></button><p id="business-create-message" class="form-message"></p></form>` : `<p class="eyebrow">Restricted action</p><h2 id="admin-modal-title">Admin authentication</h2><p class="modal-copy">Sign in to create a business. The development fallback is <strong>admin / admin</strong>.</p><form id="admin-login-form" class="modal-form"><label>Username<input name="username" value="admin" autocomplete="username" required /></label><label>Password<input name="password" type="password" value="admin" autocomplete="current-password" required /></label><button class="button button-primary" type="submit">Authenticate <span>→</span></button><p id="admin-login-message" class="form-message"></p></form>`}</section></div>` : ''}
      <footer>Pulseboard mockup <span>•</span> Data served by Laravel</footer>
    </div>`;

  document.querySelector('#business-select')?.addEventListener('change', (event) => loadBusiness(event.target.value));
  document.querySelector('#open-business-modal')?.addEventListener('click', openBusinessModal);
  document.querySelector('#close-business-modal')?.addEventListener('click', closeBusinessModal);
  document.querySelector('#admin-login-form')?.addEventListener('submit', submitAdminLogin);
  document.querySelector('#business-create-form')?.addEventListener('submit', submitBusinessCreate);
  document.querySelector('#review-form')?.addEventListener('submit', submitReview);
  document.querySelector('#batch-form')?.addEventListener('submit', submitBatch);
  document.querySelector('#batch-file')?.addEventListener('change', loadBatchFile);
  document.querySelector('#forecast-button')?.addEventListener('click', generateForecast);
}

function openBusinessModal() {
  state.businessModalOpen = true;
  state.adminAuthenticated = Boolean(state.adminToken);
  render();
}

function closeBusinessModal() {
  state.businessModalOpen = false;
  render();
}

async function submitAdminLogin(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const message = document.querySelector('#admin-login-message');
  message.textContent = 'Authenticating...';
  try {
    const result = await api('/admin/auth/login', { method: 'POST', body: JSON.stringify({ username: form.get('username'), password: form.get('password') }) });
    state.adminToken = result.token;
    state.adminAuthenticated = true;
    localStorage.setItem('pulseboard_admin_token', result.token);
    render();
  } catch (error) {
    message.textContent = error.message;
  }
}

async function submitBusinessCreate(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const message = document.querySelector('#business-create-message');
  message.textContent = 'Creating business...';
  try {
    const business = await api('/admin/businesses', {
      method: 'POST',
      body: JSON.stringify({ name: form.get('name'), platform: form.get('platform'), external_url: form.get('external_url') || null }),
    });
    state.businesses.unshift(business);
    state.selectedBusiness = business;
    state.businessModalOpen = false;
    await loadBusiness(business.id);
  } catch (error) {
    message.textContent = error.message;
  }
}

async function loadBusiness(id) {
  state.loading = true;
  render();
  try {
    state.selectedBusiness = state.businesses.find((item) => item.id === Number(id)) || state.selectedBusiness;
    const [detail, trend, forecast] = await Promise.all([
      api(`/businesses/${id}`),
      api(`/businesses/${id}/trend`),
      api(`/businesses/${id}/forecast`).catch(() => null),
    ]);
    state.detail = detail;
    state.trend = trend.trend || [];
    state.forecast = forecast;
  } catch (error) {
    showError(error.message);
  } finally {
    state.loading = false;
    render();
  }
}

async function submitReview(event) {
  event.preventDefault();
  const formElement = event.currentTarget;
  const form = new FormData(formElement);
  const message = document.querySelector('#form-message');
  message.textContent = 'Sending to sentiment service...';
  const payload = { business_id: state.selectedBusiness.id, source: form.get('source'), raw_text: form.get('raw_text') };
  if (form.get('star_rating')) payload.star_rating = Number(form.get('star_rating'));
  try {
    const result = await api('/reviews', { method: 'POST', body: JSON.stringify(payload) });
    message.textContent = result.sentiment_status === 'scored' ? `Scored as ${result.sentiment_result.label}. Refreshing dashboard...` : 'Saved. Sentiment scoring is pending.';
    formElement.reset();
    await loadBusiness(state.selectedBusiness.id);
  } catch (error) {
    message.textContent = error.message;
  }
}

function parseCsv(text) {
  const rows = text.trim().split(/\r?\n/).filter(Boolean).map((row) => row.split(',').map((value) => value.trim().replace(/^"|"$/g, '')));
  if (rows.length < 2) throw new Error('CSV needs a header row and at least one review.');
  const headers = rows.shift();
  return rows.map((row) => Object.fromEntries(headers.map((header, index) => [header, row[index] || ''])));
}

function parseBatch(text) {
  const trimmed = text.trim();
  if (!trimmed) throw new Error('Choose a file or paste JSON/CSV records first.');
  const parsed = trimmed.startsWith('[') || trimmed.startsWith('{') ? JSON.parse(trimmed) : parseCsv(trimmed);
  const records = Array.isArray(parsed) ? parsed : parsed.reviews;
  if (!Array.isArray(records) || !records.length) throw new Error('Import must contain a non-empty reviews array.');
  return records.map((record) => ({
    ...record,
    business_id: Number(record.business_id || state.selectedBusiness?.id),
    source: record.source || 'batch_import',
    star_rating: record.star_rating ? Number(record.star_rating) : undefined,
  }));
}

function spreadUndatedReviews(reviews, randomize = false) {
  const today = new Date();
  return reviews.map((review, index) => {
    if (review.reviewed_at) return review;
    const date = new Date(today);
    const weekIndex = randomize ? Math.floor(Math.random() * 12) : index % 12;
    const dayOffset = randomize ? Math.floor(Math.random() * 6) : Math.floor(index / 12) % 6;
    date.setDate(today.getDate() - (weekIndex * 7) - dayOffset);
    return { ...review, reviewed_at: date.toISOString().slice(0, 10) };
  });
}

function loadBatchFile(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => { document.querySelector('#batch-text').value = reader.result; };
  reader.readAsText(file);
}

async function submitBatch(event) {
  event.preventDefault();
  const formElement = event.currentTarget;
  const message = document.querySelector('#batch-message');
  try {
    let reviews = parseBatch(document.querySelector('#batch-text').value);
    if (reviews.some((review) => !review.business_id)) throw new Error('Select a business before importing a batch.');
    if (document.querySelector('#batch-spread-weeks').checked) {
      reviews = spreadUndatedReviews(reviews, document.querySelector('#batch-spread-mode').value === 'random');
    }
    message.textContent = `Sending ${reviews.length} reviews to the sentiment service...`;
    const result = await api('/reviews/batch', { method: 'POST', body: JSON.stringify({ reviews }) });
    message.textContent = `${result.saved_reviews_count} saved, ${result.scored_reviews_count} scored. Refreshing dashboard...`;
    formElement.reset();
    await loadBusiness(state.selectedBusiness.id);
  } catch (error) {
    message.textContent = error.message;
  }
}

async function generateForecast() {
  const button = document.querySelector('#forecast-button');
  const message = document.querySelector('#forecast-message');
  button.disabled = true;
  button.innerHTML = 'Generating...';
  try {
    state.forecast = await api(`/businesses/${state.selectedBusiness.id}/forecast/generate`, { method: 'POST' });
    message.textContent = 'Forecast updated.';
    render();
  } catch (error) {
    message.textContent = error.message;
    button.disabled = false;
    button.innerHTML = 'Generate <span>↗</span>';
  }
}

function showError(message) {
  state.detail = null;
  state.trend = [];
  app.innerHTML = `<div class="app-shell"><div class="notice error">${escapeHtml(message)}</div></div>`;
}

async function init() {
  try {
    const payload = await api('/businesses');
    state.businesses = payload.data || [];
    state.selectedBusiness = state.businesses[0] || null;
    render();
    if (state.selectedBusiness) await loadBusiness(state.selectedBusiness.id);
  } catch (error) {
    showError(`${error.message} Check that Herd is running and that ${API_BASE} is reachable, then reload this page.`);
  }
}

init();
