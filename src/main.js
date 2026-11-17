const app = document.querySelector('#app');
const API_BASE = window.PULSEBOARD_API_BASE || 'http://Backend.test/api';
const TOKEN_KEY = `pulseboard_business_token:${API_BASE}`;
const state = {
  token: localStorage.getItem(TOKEN_KEY), user: null, business: null, products: [], product: null,
  view: 'overview', detail: null, subject: null, loading: false, busy: false, notice: '', error: '',
  activityVersion:null, activityChecking:false, drafts: {}, authMode: 'login', modal: false, outlook: null, outlookTarget: 'review_count',
  outlookBusy: false, outlookError: '', historyMetric: 'review_volume', historyRange: 26,
  commercial: null, commercialBusy: false, commercialError: '',
  batchProgress: '', reviews: null, reviewLabel: '', reviewPage: 1, weekContext: null,
  today: new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lagos',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),
};
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon = name => window.PulseUI.icon(name);
const number = (value, digits=2) => value == null ? '—' : Number(value).toFixed(digits);
const dateLabel = value => value ? new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Africa/Lagos'}).format(new Date(value.length===10 ? value+'T00:00:00Z' : value)) : 'Not yet';
let loadSequence = 0, reviewSequence = 0;
async function api(path, options={}) {
  const requestToken=state.token;
  const response=await fetch(API_BASE+path,{...options,headers:{Accept:'application/json','Content-Type':'application/json',...(state.token?{Authorization:`Bearer ${state.token}`} : {}),...(options.headers||{})}});
  const body=await response.json().catch(()=>null);
  if (!response.ok) {
    if(response.status===401 && requestToken && requestToken===state.token) { clearSession(); }
    const error=new Error(Object.values(body?.errors||{}).flat()[0] || body?.message || 'The request could not be completed.');
    error.status=response.status; throw error;
  }
  return body;
}
function clearSession() {
  ++loadSequence; localStorage.removeItem(TOKEN_KEY);
  Object.assign(state,{token:null,user:null,business:null,products:[],product:null,detail:null,subject:null,outlook:null,commercial:null,commercialBusy:false,commercialError:'',reviews:null,busy:false,loading:false,modal:false,drafts:{},weekContext:null,notice:'',error:'',authMode:'login'});
  render();
}
function authView() {
  const register=state.authMode==='register';
  return `<div class="account-screen"><section class="account-story"><a class="brand" href="#/overview"><span class="brand-mark">${icon('pulse')}</span>pulseboard</a><p class="eyebrow">Customer feedback, connected</p><h1>One business.<br />Every product.<br /><em>A clearer outlook.</em></h1><p>Understand what customers are saying, follow your product trends, and check what the next few weeks may hold.</p><div class="account-story-foot">Sentiment analysis for Nigerian online businesses</div></section><main class="account-form"><div class="account-utility"><a class="brand" href="#/overview"><span class="brand-mark">${icon('pulse')}</span>pulseboard</a>${window.PulseUI.themeButton()}</div><p class="eyebrow">Your business workspace</p><h2>${register?'Create your account':'Welcome back'}</h2><p>${register?'Set up your business, then add your products.':'Sign in to your products, reviews and forecasts.'}</p>
    <form id="auth-form">${register?'<label>Your name<input name="name" autocomplete="name" required maxlength="120" /></label><label>Business name<input name="business_name" required maxlength="160" /></label>':''}<label>Email<input name="email" type="email" autocomplete="email" required /></label><label>Password<input name="password" type="password" autocomplete="${register?'new-password':'current-password'}" minlength="${register?10:1}" required /></label>${register?'<label>Confirm password<input name="password_confirmation" type="password" autocomplete="new-password" required /></label>':''}<button class="button button-primary" ${state.busy?'disabled':''}>${state.busy?'Please wait…':register?'Create business account':'Sign in'} <span>→</span></button><p id="auth-message" class="form-message" role="alert">${esc(state.error)}</p></form>
    <p class="account-switch">${register?'Already have an account?':'New to Pulseboard?'} <button id="switch-auth" type="button">${register?'Sign in':'Create an account'}</button></p>${!register?'<div class="demo-access"><strong>Explore the research demo</strong><p>Two public product collections, kept separate inside one sample workspace.</p><button id="fill-demo" class="button button-quiet">Use demo account</button><button id="fill-commerce-demo" type="button" class="button button-quiet">Use sales research demo</button></div>':''}<p class="account-switch"><a href="admin.html">Administrator sign-in ↗</a></p></main></div>`;
}
function utilityBar() {
  return `<header class="utility-bar"><a class="brand" href="#/overview"><span class="brand-mark">${icon('pulse')}</span><span>pulseboard</span></a>${window.PulseUI.navigationButton()}<div class="utility-context">${esc(state.business.name)}</div><div class="utility-actions">${window.PulseUI.themeButton()}<div class="utility-user"><span>${esc(state.user.name)}</span><span class="user-avatar">${esc(state.user.name.slice(0,1).toUpperCase())}</span></div><button id="logout" class="utility-signout" title="Sign out" aria-label="Sign out">${icon('logout')}</button></div></header>`;
}
function sidebar() {
  return `<aside class="workspace-sidebar" id="workspace-navigation"><button data-add-product class="button button-primary sidebar-create">+ Add product</button><div class="workspace-identity"><span class="eyebrow">Business workspace</span><strong>${esc(state.business.name)}</strong>${state.business.demo_key?'<small>Public product research demo</small>':''}</div><p class="navigation-caption">Dashboards</p><nav><a href="#/overview" class="${(state.view==='overview'||(state.view==='reviews'&&!(state.weekContext?.from==='product'&&state.weekContext?.product)))?'active':''}"><span>${icon('overview')}</span> Overview</a><a href="#/products" class="${(state.view==='product'||state.view==='products'||(state.view==='reviews'&&state.weekContext?.from==='product'&&state.weekContext?.product))?'active':''}"><span>${icon('products')}</span> Products <small>${state.products.length}</small></a></nav><p class="sidebar-note">Customer feedback<br />&amp; business forecasts</p></aside>`;
}
function metrics(summary={}) {
  const labels=summary.label_counts||{};
  const positive=summary.scored_reviews ? 100*(labels.positive||0)/summary.scored_reviews : null;
  const cards=[
    {tone:'primary',label:'Reviews analysed',value:String(summary.scored_reviews||0),detail:`${summary.total_reviews||0} saved · ${summary.pending_reviews||0} awaiting scoring`,symbol:'reviews'},
    {tone:'positive',label:'Positive signal',value:positive==null?'—':Math.round(positive)+'%',detail:`${labels.positive||0} positive reviews`,symbol:'smile'},
    {tone:'sentiment',label:'Avg. compound score',value:number(summary.average_compound_score),detail:'Sentiment from −1 to +1',symbol:'pulse'},
    {tone:'rating',label:'Customer rating',value:number(summary.average_rating),detail:'Actual customer stars out of 5',symbol:'star'},
  ];
  return `<section class="metric-grid workspace-metrics" aria-label="Customer feedback summary">${cards.map(card=>`<article class="metric-card" data-tone="${card.tone}"><span class="metric-label">${card.label}</span><div class="metric-reading"><span class="metric-symbol">${icon(card.symbol)}</span><strong>${card.value}</strong></div><small>${card.detail}</small></article>`).join('')}</section>`;
}
function historyChart() {
  let rows=state.detail?.trend||[];
  if(state.historyRange) rows=rows.slice(-state.historyRange);
  const metric=state.historyMetric;
  const labels={review_volume:'Review activity',average_compound_score:'Customer sentiment',average_rating:'Customer rating'};
  const values=rows.map(r=>r[metric]), highest=Math.max(1,...values.filter(v=>v!=null));
  const magnitude=10**Math.floor(Math.log10(highest/5)), fraction=highest/5/magnitude;
  const step=Math.max(1,([1,2,5,10].find(n=>n>=fraction)||10)*magnitude);
  const max=metric==='review_volume'?Math.ceil(highest/step)*step:metric==='average_rating'?5:1;
  const min=metric==='average_compound_score'?-1:metric==='average_rating'?1:0;
  const ticks=metric==='review_volume'?Array.from({length:Math.round(max/step)+1},(_,i)=>max-i*step):metric==='average_rating'?[5,4,3,2,1]:[1,.5,0,-.5,-1];
  const width=900,height=200;
  const points=rows.map((row,i)=>({weekStart:row.period_start,action:'Click to view this week’s reviews ↗',x:15+i*(width-30)/Math.max(1,rows.length-1),y:row[metric]==null?null:15+(max-row[metric])/(max-min)*(height-30),date:'Week of '+dateLabel(row.period_start),label:metric==='average_compound_score'?'Average compound score':labels[metric],value:row[metric]==null?(metric==='review_volume'?'Coverage unknown':metric==='average_rating'?'No customer rating available':'No sentiment score available'):metric==='review_volume'?new Intl.NumberFormat('en-GB').format(row[metric])+' reviews':metric==='average_rating'?number(row[metric])+' / 5 stars':number(row[metric],4)+' (−1 to +1)',context:[metric!=='review_volume'&&row.review_volume!=null?row.review_volume+' reviews recorded':'',row.partial_week?'Current week · incomplete':''].filter(Boolean).join(' · ')}));
  let paths=[],path='';
  rows.forEach((row,i)=>{const value=row[metric]; if(value==null){if(path)paths.push(path);path='';return;} const x=15+i*Math.max(1,width-30)/Math.max(1,rows.length-1),y=15+(max-value)/(max-min)*(height-30);path+=(path?' L':'M')+x.toFixed(1)+','+y.toFixed(1);}); if(path)paths.push(path);
  return `<article class="panel history-panel" data-history-metric="${metric}"><div class="panel-heading"><div><p class="eyebrow">What has happened</p><h2>Customer signals over time</h2></div><label class="history-window">Show<select id="history-range"><option value="12" ${state.historyRange===12?'selected':''}>12 weeks</option><option value="26" ${state.historyRange===26?'selected':''}>26 weeks</option><option value="52" ${state.historyRange===52?'selected':''}>52 weeks</option><option value="0" ${!state.historyRange?'selected':''}>All history</option></select></label></div><div class="history-tabs">${Object.entries(labels).map(([key,label])=>`<button data-history="${key}" class="${key===metric?'active':''}">${label}</button>`).join('')}</div>${rows.length?`<div class="history-plot"><div class="history-scale">${ticks.map(tick=>`<span>${number(tick,metric==='review_volume'||metric==='average_rating'?0:1)}</span>`).join('')}</div><div class="history-canvas" data-history-chart data-chart-points="${esc(JSON.stringify(points))}" tabindex="0" role="slider" aria-label="${labels[metric]} by week" aria-orientation="horizontal" aria-valuemin="1" aria-valuemax="${rows.length}" aria-valuenow="1" aria-valuetext="${esc(points[0].date+': '+points[0].value)}" aria-describedby="history-chart-help" aria-keyshortcuts="Enter"><svg viewBox="0 0 ${width} ${height}" aria-hidden="true" preserveAspectRatio="none"><path class="history-grid" d="${ticks.map(tick=>'M0,'+(15+(max-tick)/(max-min)*170)+' H900').join(' ')}"/>${paths.map(d=>`<path class="history-line" d="${d}"/>`).join('')}${points.filter((p,i)=>p.y!=null&&(i===0||points[i-1].y==null)&&(i===points.length-1||points[i+1].y==null)).map(p=>`<circle class="history-isolated-point" cx="${p.x}" cy="${p.y}" r="3"/>`).join('')}<line class="history-cursor" data-chart-cursor x1="0" x2="0" y1="0" y2="200" hidden /></svg><span class="history-hover-point" data-chart-marker hidden aria-hidden="true"></span><div class="chart-tooltip" data-chart-tooltip role="status" aria-live="polite" aria-atomic="true" hidden></div></div></div><div class="history-dates"><span>${dateLabel(rows[0].period_start)}</span><span>${dateLabel(rows.at(-1).period_start)}</span></div><p class="chart-interaction-help" id="history-chart-help">Hover for figures. Click or tap a week to open its reviews. Use ← → to inspect and Enter to open.</p><p class="outlook-help">Gaps stay visible where the value is unknown. Sentiment uses scored reviews; ratings use customer stars. ${rows.at(-1).partial_week?'The latest week is incomplete.':''}</p>`:'<div class="empty-state">Dated reviews will build this product history. Undated and demo-generated dates are excluded.</div>'}</article>`;
}
function productCards() {
  return state.products.length?`<div class="product-grid">${state.products.map(p=>`<a href="#/products/${p.id}" class="product-card"><div class="product-card-top"><span class="product-symbol">${esc(p.name.slice(0,1))}</span><span class="panel-tag">${esc(p.platform)}</span></div><h3>${esc(p.name)}</h3><p>${p.summary.total_reviews} reviews · ${p.summary.pending_reviews?`${p.summary.pending_reviews} pending`:'all scored'}</p><div class="product-card-signals"><span><b>${p.summary.positive_share==null?'—':Math.round(p.summary.positive_share)+'%'}</b> positive</span><span><b>${number(p.summary.average_rating)}</b> / 5 stars</span></div><div class="product-card-foot"><span>${p.tracking_enabled?`Tracking ${esc(p.tracking_status)}`:'Tracking off'}</span><b>Open dashboard ↗</b></div></a>`).join('')}</div>`:'<div class="empty-state product-empty">Add your first product to start importing and tracking customer reviews.</div>';
}
function importPanel() {
  return `<section class="product-ingestion"><article class="panel form-panel"><div class="panel-heading"><div><p class="eyebrow">This product</p><h2>Add a review</h2></div></div><form id="review-form"><label>Review text<textarea name="raw_text" rows="4" required></textarea></label><div class="form-row"><label>Source<input name="source" value="manual_entry" required /></label><label>Customer stars<input name="star_rating" type="number" min="1" max="5" /></label></div><label>Original review date<input name="reviewed_at" type="date" max="${state.today}" /></label><button class="button button-primary">Analyse review →</button><p id="review-message" class="form-message"></p></form></article><article class="panel batch-panel"><div class="panel-heading"><div><p class="eyebrow">Product data</p><h2>Import reviews</h2></div><span class="panel-tag">JSON / CSV</span></div><form id="batch-form"><label>Choose a file<input id="batch-file" type="file" accept=".json,.csv,application/json,text/csv" /></label><label>Or paste records<textarea id="batch-text" rows="5" placeholder='[{"raw_text":"Great product","star_rating":5,"reviewed_at":"2026-10-20"}]'></textarea></label><label class="batch-check"><input id="batch-spread-weeks" type="checkbox" /> Demo only: assign dates to undated reviews</label><p class="outlook-help">Imports belong to ${esc(state.product.name)}. Original dates and stars are retained. Demo dates are excluded from forecasts.</p><button class="button button-primary">Import reviews →</button><p id="batch-message" data-progress class="form-message">${esc(state.batchProgress)}</p></form></article></section>`;
}
function trackingPanel() {
  const p=state.product;
  return `<section class="panel tracking-panel"><div class="panel-heading"><div><p class="eyebrow">Product monitoring</p><h2>Track new reviews</h2></div><span class="tracking-badge ${p.tracking_status==='error'?'error':''}">${esc(p.tracking_status)}</span></div><p class="outlook-help">Automatic collection currently supports Jumia Nigeria product pages. The worker checks enabled products on their schedule.</p><form id="tracking-form"><label>Product URL<input name="external_url" type="url" value="${esc(p.external_url)}" placeholder="https://www.jumia.com.ng/product.html" /></label><div class="tracking-settings"><label class="tracking-enable"><input name="tracking_enabled" type="checkbox" ${p.tracking_enabled?'checked':''} /> Enable review tracking</label><label>Check every<select name="tracking_interval_hours">${[[6,'6 hours'],[12,'12 hours'],[24,'Day'],[168,'Week']].map(([n,t])=>`<option value="${n}" ${p.tracking_interval_hours===n?'selected':''}>${t}</option>`).join('')}</select></label></div><div class="tracking-actions"><button class="button button-primary">Save tracking settings</button>${p.tracking_enabled?'<button id="check-product" type="button" class="button button-quiet">Check now</button>':''}</div><p id="tracking-message" class="form-message"></p></form><div class="tracking-timestamps"><span>Last checked <b>${dateLabel(p.last_checked_at)}</b></span><span>Next check <b>${p.tracking_enabled?dateLabel(p.next_check_at):'Off'}</b></span></div>${p.tracking_error?`<p class="notice error">${esc(p.tracking_error)}</p>`:''}</section>`;
}
function coveragePanel() {
  const coverage=state.detail.coverage;
  return `<section class="panel coverage-panel"><p class="eyebrow">Product data</p><h2>Review history coverage</h2><p class="outlook-help">Keep the original collection date. Mark coverage complete only when the collection contains every visible review in that period; otherwise missing weeks stay unknown.</p><form id="coverage-form"><label>Collection date<input name="reviews_collected_at" type="date" max="${state.today}" value="${state.product.reviews_collected_at?coverage.as_of:''}" /></label><label><input name="review_history_complete" type="checkbox" ${coverage.complete_collection?'checked':''} /> This collection covers all visible reviews through that date</label><button class="button button-quiet">Save collection details</button><p id="coverage-message" class="form-message" role="status"></p></form></section>`;
}
function weekReviewHref(week, metric, product='', from='business', label='', page=1) {
  const params=new URLSearchParams({week,metric,from});
  if(product)params.set('product',product);if(label)params.set('label',label);if(page>1)params.set('page',page);
  return '#/reviews?'+params;
}
function weekDates(week) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(week||''))return 'Invalid week';
  const start=new Date(week+'T00:00:00Z');
  if(Number.isNaN(start.getTime())||start.toISOString().slice(0,10)!==week)return 'Invalid week';
  const end=new Date(start);end.setUTCDate(end.getUTCDate()+6);
  return dateLabel(week)+' – '+dateLabel(end.toISOString().slice(0,10));
}
function weeklyIntro() {
  const context=state.weekContext, summary=state.reviews?.summary;
  const metric=context.metric, product=state.products.find(p=>String(p.id)===context.product);
  const back=context.from==='product'&&context.product?'#/products/'+encodeURIComponent(context.product):'#/overview';
  const explanation=metric==='average_compound_score'?'Original, scored reviews contributing to this week’s sentiment. Lowest sentiment scores appear first.':metric==='average_rating'?'Original customer ratings contributing to this week’s average. Lowest star ratings appear first.':'Original dated reviews recorded during this chart week, with the most recent first.';
  return `<section class="panel weekly-context"><a class="weekly-back" href="${back}">← Back to ${context.from==='product'&&context.product?'product dashboard':'business overview'}</a><p class="eyebrow">Selected chart period · Africa/Lagos</p><h2>${esc(weekDates(context.week))}</h2><p class="weekly-product-name">${esc(product?.name||'All products in your business')}</p><p class="outlook-help">${explanation} Demo-generated dates are excluded.</p>${summary?`<div class="weekly-summary"><div><strong>${summary.total_reviews}</strong><span>matching reviews</span></div><div><strong>${number(summary.average_compound_score,4)}</strong><span>average sentiment</span></div><div><strong>${number(summary.average_rating)}</strong><span>customer stars / 5</span></div><div><strong>${summary.label_counts.negative}</strong><span>negative reviews</span></div></div><p class="outlook-help">Figures above reflect the current product and sentiment filters.</p>`:''}</section>`;
}
function reviewsPanel() {
  const result=state.reviews, rows=result?.data||[], weekly=state.view==='reviews', context=state.weekContext;
  return `<section class="panel reviews-panel"><div class="panel-heading"><div><p class="eyebrow">Customer feedback</p><h2>${weekly?'Reviews for this period':'Product reviews'}</h2></div><div class="review-filters">${weekly?`<label>Product<select id="period-product-filter" ${state.loading?'disabled':''}><option value="">All products</option>${state.products.map(p=>`<option value="${p.id}" ${String(p.id)===context.product?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label>`:''}<label>${weekly?'Sentiment':'Filter'}<select id="review-filter" ${state.loading?'disabled':''}>${[['','All sentiment'],['positive','Positive'],['neutral','Neutral'],['negative','Negative']].map(([v,t])=>`<option value="${v}" ${state.reviewLabel===v?'selected':''}>${t}</option>`).join('')}</select></label></div></div><div class="review-list">${rows.length?rows.map(r=>`<article class="review-item">${weekly?`<div class="review-product">${r.product?`<a href="${weekReviewHref(context.week,context.metric,r.product.id,'product',state.reviewLabel)}">${esc(r.product.name)} ↗</a>`:'Unassigned product'}</div>`:''}<div><span class="sentiment-pill ${esc(r.sentiment_result?.label||'pending')}">${esc(r.sentiment_result?.label||'awaiting scoring')}</span><span>${r.star_rating?`${r.star_rating} / 5 stars`:'No star rating'} · ${dateLabel(r.reviewed_at)}</span></div><p>${esc(r.raw_text)}</p>${weekly&&r.sentiment_result?`<small class="review-compound">Compound score: ${number(r.sentiment_result.compound_score,4)}</small>`:''}</article>`).join(''):`<div class="empty-state">${state.loading?'Loading reviews…':weekly?'No matching reviews in this period. Missing collection coverage does not mean zero customer activity.':'No reviews in this selection.'}</div>`}</div><div class="review-pagination"><span>${result?.total||0} reviews · page ${result?.current_page||1} of ${result?.last_page||1}</span><div><button id="reviews-prev" class="button button-quiet" ${state.loading||!result||result.current_page<=1?'disabled':''}>Previous</button><button id="reviews-next" class="button button-quiet" ${state.loading||!result||result.current_page>=result.last_page?'disabled':''}>Next</button></div></div></section>`;
}
function openWeekReviews(point) {
  if(state.busy||point.forecast||!point.weekStart)return;
  location.hash=weekReviewHref(point.weekStart,point.metric||state.historyMetric,state.product?.id||'',state.product?'product':'business');
}
function changeWeekFilters(changes={}) {
  const context=state.weekContext;
  location.hash=weekReviewHref(context.week,context.metric,changes.product??context.product,context.from,
    changes.label??state.reviewLabel,changes.page??1);
}
function productModal() {
  return `<div class="modal-backdrop"><section class="admin-modal" role="dialog" aria-modal="true" aria-labelledby="product-modal-title"><button id="close-product-modal" class="modal-close" aria-label="Close">×</button><p class="eyebrow">Your product catalogue</p><h2 id="product-modal-title">Add a product</h2><form id="product-create-form" class="modal-form"><label>Product name<input name="name" required maxlength="180" /></label><label>Review source<select name="platform"><option value="manual">Manual imports</option><option value="jumia">Jumia Nigeria</option><option value="other">Other source</option></select></label><label>Product URL <span class="optional">optional</span><input name="external_url" type="url" /></label><label>SKU / external ID <span class="optional">optional</span><input name="external_id" /></label><button class="button button-primary">Create product →</button><p id="product-create-message" class="form-message"></p></form></section></div>`;
}
function saveDraft() {
  if(!state.user)return;
  const owner=document.querySelector('.workspace-main[data-product-id]');
  if(!owner?.dataset.productId || Number(owner.dataset.owner)!==state.user.id)return;
  const draft={};
  for(const id of ['review-form','batch-form','tracking-form','coverage-form','commercial-import-form']){
    const form=document.querySelector('#'+id);if(!form)continue;
    draft[id]={};for(const field of form.querySelectorAll('input:not([type=file]),textarea,select')){
      const key=field.name||field.id;if(key)draft[id][key]=field.type==='checkbox'?field.checked:field.value;
    }
  }
  state.drafts[owner.dataset.productId]=draft;
}
function restoreDraft(){
  const draft=state.product && state.drafts[state.product.id];if(!draft)return;
  for(const [id,values] of Object.entries(draft)){
    const form=document.querySelector('#'+id);if(!form)continue;
    for(const field of form.querySelectorAll('input:not([type=file]),textarea,select')){
      const value=values[field.name||field.id];if(value===undefined)continue;if(field.type==='checkbox')field.checked=value;else field.value=value;
    }
  }
}
function render() {
  saveDraft();
  if(!state.user) { app.innerHTML=authView(); bindAuth(); return; }
  const isProduct=state.view==='product', isWeekly=state.view==='reviews', pending=state.detail?.summary?.pending_reviews||0;
  const description=isProduct?'Customer feedback, history and forecasts for this product.':isWeekly?'Explore the feedback behind a point in your history.':state.view==='products'?'Every product has a story. Keep yours in view.':'Your customer feedback, brought into focus.';
  const title=isProduct?state.product?.name||'Product dashboard':state.view==='products'?'Your products':isWeekly?'Weekly reviews':'Business overview';
  app.innerHTML=`${utilityBar()}<div class="workspace-shell">${sidebar()}<div class="workspace-content"><header class="workspace-topbar"><div><p class="eyebrow">${isProduct?`<a href="#/products">Products</a> / Product dashboard`:isWeekly?'Customer feedback / Weekly reviews':'Your customer signal workspace'}</p><h1>${esc(title)}</h1><p class="header-description">${description}</p></div></header><main class="workspace-main" data-product-id="${state.product?.id||''}" data-owner="${state.user.id}">${state.notice?`<div class="notice" role="status">${esc(state.notice)}</div>`:''}${state.error?`<div class="notice error" role="alert">${esc(state.error)}</div>`:''}${state.loading?'<div class="notice">Loading your workspace…</div>':''}
  ${pending&&!isWeekly?`<div class="notice scoring-notice"><div><strong>${pending} saved reviews await scoring.</strong><p data-progress>${esc(state.batchProgress|| (isProduct?'Resume to continue without importing again.':'Open a product to resume its pending reviews.'))}</p></div>${isProduct?'<button id="resume-scoring" class="button button-quiet">Resume scoring</button>':'<a href="#/products">View products ↗</a>'}</div>`:''}
  ${isWeekly?`${weeklyIntro()}${reviewsPanel()}`:state.view==='products'?`<p class="workspace-lede">Each product has its own reviews, imports, tracking and forecasts.</p>${productCards()}`:`${metrics(state.detail?.summary)}${window.PulseCommercial.render(state)}${historyChart()}${window.PulseOutlook.render(state)}${isProduct?(state.product?`${importPanel()}${coveragePanel()}${trackingPanel()}${reviewsPanel()}`:''):`<section class="workspace-products"><div class="panel-heading"><div><p class="eyebrow">Across your business</p><h2>Product performance</h2></div><a href="#/products">View all products ↗</a></div>${productCards()}</section>`}`}
  </main><footer class="workspace-footer">Pulseboard · Feedback forecasts describe reviews and ratings. ${state.business.demo_key?'Research demo: public product cases; seller attribution is not established.':''}</footer></div>${state.modal?productModal():''}</div>`;
  bindWorkspace(); restoreDraft(); lockControls();
}
function bindAuth() {
  document.querySelector('#switch-auth')?.addEventListener('click',()=>{state.authMode=state.authMode==='login'?'register':'login';state.error='';render();});
  document.querySelector('#fill-demo')?.addEventListener('click',()=>{const form=document.querySelector('#auth-form');form.elements.email.value='demo@pulseboard.test';form.elements.password.value='PulseboardDemo!2026';});
  document.querySelector('#fill-commerce-demo')?.addEventListener('click',()=>{const form=document.querySelector('#auth-form');form.elements.email.value='commerce@pulseboard.test';form.elements.password.value='PulseboardDemo!2026';});
  document.querySelector('#auth-form')?.addEventListener('submit',async event=>{
    event.preventDefault(); const values=Object.fromEntries(new FormData(event.currentTarget));state.busy=true;state.error='';const button=event.currentTarget.querySelector('button');button.disabled=true;
    try { const result=await api('/auth/'+(state.authMode==='register'?'register':'login'),{method:'POST',body:JSON.stringify(values)});state.token=result.token;localStorage.setItem(TOKEN_KEY,result.token);state.user=result.user;state.business=result.business;history.replaceState(null,'','#/overview');await loadView(); }
    catch(error){state.error=error.message;document.querySelector('#auth-message').textContent=error.message;} finally{state.busy=false;lockControls();if(!state.user)render();}
  });
}
function bindWorkspace() {
  window.PulseCharts.bind({onSelectWeek:point=>{if(!point.forecast)openWeekReviews(point);}});
  document.querySelector('#logout')?.addEventListener('click',async()=>{if(state.busy)return;try{await api('/auth/logout',{method:'POST'});}finally{clearSession();}});
  document.querySelectorAll('[data-add-product]').forEach(b=>b.addEventListener('click',()=>{state.modal=true;render();}));
  document.querySelector('#close-product-modal')?.addEventListener('click',()=>{state.modal=false;render();});
  document.querySelector('#product-create-form')?.addEventListener('submit',createProduct);
  document.querySelector('#history-range')?.addEventListener('change',e=>{state.historyRange=Number(e.target.value);render();});
  document.querySelectorAll('[data-history]').forEach(b=>b.addEventListener('click',()=>{state.historyMetric=b.dataset.history;render();}));
  bindCommercial();
  document.querySelector('#refresh-outlook')?.addEventListener('click',()=>refreshAutomaticForecast(true));
  document.querySelector('#coverage-form')?.addEventListener('submit',saveCoverage);
  document.querySelectorAll('[data-outlook-target]').forEach(b=>b.addEventListener('click',()=>{state.outlookTarget=b.dataset.outlookTarget;render();}));
  document.querySelector('#batch-file')?.addEventListener('change',e=>{const file=e.target.files[0];if(file){const reader=new FileReader();reader.onload=()=>{document.querySelector('#batch-text').value=reader.result;};reader.readAsText(file);}});
  document.querySelector('#batch-form')?.addEventListener('submit',submitBatch);
  document.querySelector('#review-form')?.addEventListener('submit',submitReview);
  document.querySelector('#resume-scoring')?.addEventListener('click',resumeScoring);
  document.querySelector('#tracking-form')?.addEventListener('submit',saveTracking);
  document.querySelector('#check-product')?.addEventListener('click',async()=>{try{await api(`/products/${state.product.id}/tracking/check`,{method:'POST'});await loadView('Collection scheduled. The worker will check this product.');}catch(e){state.notice=e.message;render();}});
  document.querySelector('#period-product-filter')?.addEventListener('change',e=>changeWeekFilters({product:e.target.value}));
  document.querySelector('#review-filter')?.addEventListener('change',async e=>{if(state.view==='reviews'){changeWeekFilters({label:e.target.value});return;}state.reviewLabel=e.target.value;state.reviewPage=1;await loadReviews();render();});
  document.querySelector('#reviews-prev')?.addEventListener('click',async()=>{if(state.view==='reviews'){changeWeekFilters({page:state.reviewPage-1});return;}state.reviewPage--;await loadReviews();render();});
  document.querySelector('#reviews-next')?.addEventListener('click',async()=>{if(state.view==='reviews'){changeWeekFilters({page:state.reviewPage+1});return;}state.reviewPage++;await loadReviews();render();});
  document.querySelectorAll('a[href^="#/"]').forEach(a=>a.addEventListener('click',e=>{if(state.busy)e.preventDefault();}));
}
function lockControls() {
  if(!state.user)return;
  const locked=state.busy||state.loading||state.outlookBusy||state.commercialBusy;
  document.querySelectorAll('[data-add-product],#logout,#batch-form button,#batch-form input,#review-form button,#resume-scoring,#tracking-form button,#tracking-form input,#tracking-form select,#refresh-outlook,#coverage-form button,#coverage-form input,#refresh-commercial,#commercial-import-form input,#commercial-import-form textarea,#commercial-import-form button').forEach(c=>{c.disabled=locked;});
}
function route() {
  const [path,query='']=location.hash.split('?'), params=new URLSearchParams(query);
  if(path==='#/reviews')return {view:'reviews',week:params.get('week')||'',metric:params.get('metric')||'review_volume',
    product:params.get('product')||'',from:params.get('from')==='product'?'product':'business',label:params.get('label')||'',
    page:Math.max(1,parseInt(params.get('page'),10)||1)};
  const match=path.match(/^#\/products\/(\d+)$/);
  return match?{view:'product',id:Number(match[1])}:{view:path==='#/products'?'products':'overview'};
}
async function loadReviews() {
  const context=state.weekContext, weekly=state.view==='reviews', productId=state.product?.id,
    sequence=loadSequence, requestSequence=++reviewSequence, token=state.token;
  const params=new URLSearchParams({label:state.reviewLabel,page:state.reviewPage,per_page:10});
  if(weekly){params.set('week_start',context.week);params.set('metric',context.metric);if(context.product)params.set('product_id',context.product);}
  else if(productId)params.set('product_id',productId);else return;
  const result=await api('/reviews?'+params);
  if(sequence===loadSequence&&requestSequence===reviewSequence&&token===state.token)state.reviews=result;
}
async function loadView(notice='', preserveScroll=false) {
  const previousScroll=window.scrollY;
  if(!state.user)return;const sequence=++loadSequence,token=state.token,current=route();state.loading=true;state.notice=notice;state.error='';state.modal=false;state.view=current.view;state.weekContext=current.view==='reviews'?current:null;state.reviewLabel=current.view==='reviews'?current.label:'';state.reviewPage=current.view==='reviews'?current.page:1;state.product=null;state.detail=null;state.subject=null;state.outlook=null;state.outlookBusy=false;state.outlookError='';state.commercial=null;state.commercialBusy=false;state.commercialError='';state.reviews=null;state.batchProgress='';render();if(!preserveScroll)window.scrollTo(0,0);
  try {
    const overview=await api(`/businesses/${state.business.id}`); if(sequence!==loadSequence||token!==state.token)return;
    state.business=overview.business;state.products=overview.products;state.activityVersion=overview.activity_version;
    if(current.view==='reviews'){if(['review_volume','average_compound_score','average_rating'].includes(current.metric))state.historyMetric=current.metric;await loadReviews();return;}
    const detail=current.view==='product'?await api(`/products/${current.id}`):overview;
    if(sequence!==loadSequence||token!==state.token)return;
    state.detail=detail;state.product=detail.product||null;state.subject=state.product||state.business;state.outlook=detail.outlook?.model==='auto'?detail.outlook:null;
    if(state.product){state.reviewPage=1;state.reviewLabel='';await loadReviews();}
    if(sequence===loadSequence&&!['products','reviews'].includes(current.view)){state.loading=false;render();await refreshAutomaticForecast(false);await refreshCommercialForecast(false);}
  } catch(error){if(sequence===loadSequence)state.error=error.message;}
  finally{if(sequence===loadSequence){state.loading=false;render();if(preserveScroll)window.scrollTo(0,previousScroll);}}
}
async function createProduct(event) {
  event.preventDefault();const form=event.currentTarget;const values=Object.fromEntries(new FormData(form));const message=document.querySelector('#product-create-message');state.busy=true;lockControls();form.querySelector('button').disabled=true;
  try{const product=await api('/products',{method:'POST',body:JSON.stringify(values)});state.modal=false;location.hash=`#/products/${product.id}`;}
  catch(error){message.textContent=error.message;form.querySelector('button').disabled=false;}finally{state.busy=false;lockControls();}
}
async function refreshAutomaticForecast(force=false) {
  if(!state.subject||state.outlookBusy)return;
  const sequence=loadSequence,token=state.token,path=state.product?`/products/${state.product.id}`:`/businesses/${state.business.id}`;
  state.outlookBusy=true;state.outlookError='';render();
  try{const result=await api(path+'/outlook/generate',{method:'POST',body:JSON.stringify({model:'auto',refresh:force})});if(sequence===loadSequence&&token===state.token)state.outlook=result;}
  catch(error){if(sequence===loadSequence&&token===state.token)state.outlookError=error.message;}
  finally{if(sequence===loadSequence&&token===state.token){state.outlookBusy=false;render();}}
}
async function saveCoverage(event) {
  event.preventDefault();if(state.busy)return;const form=new FormData(event.currentTarget);state.busy=true;lockControls();
  try{await api(`/products/${state.product.id}`,{method:'PATCH',body:JSON.stringify({reviews_collected_at:form.get('reviews_collected_at')||null,review_history_complete:form.has('review_history_complete')})});delete state.drafts[state.product.id];await loadView('Collection details saved. Forecast updated.');}
  catch(error){document.querySelector('#coverage-message').textContent=error.message;}
  finally{state.busy=false;lockControls();}
}
async function refreshCommercialForecast(force=false) {
  if(!state.subject||state.commercialBusy)return;
  const sequence=loadSequence,token=state.token,path=state.product?`/products/${state.product.id}`:`/businesses/${state.business.id}`;
  state.commercialBusy=true;state.commercialError='';render();
  try{
    const result=await api(path+'/commercial/generate',{method:'POST',body:JSON.stringify({refresh:force})});
    if(sequence===loadSequence&&token===state.token)state.commercial=result;
  }catch(error){if(sequence===loadSequence&&token===state.token)state.commercialError=error.message;}
  finally{if(sequence===loadSequence&&token===state.token){state.commercialBusy=false;render();}}
}
function bindCommercial() {
  document.querySelector('#refresh-commercial')?.addEventListener('click',()=>refreshCommercialForecast(true));
  document.querySelector('#commercial-file')?.addEventListener('change',async event=>{
    const file=event.target.files[0];if(!file)return;
    if(file.size>2_000_000){document.querySelector('#commercial-import-message').textContent='Sales files must be smaller than 2 MB.';return;}
    document.querySelector('#commercial-json').value=await file.text();
  });
  document.querySelector('#commercial-template')?.addEventListener('click',()=>{
    const template={currency:'NGN',frequency:'weekly',target:'approved_merchandise_value',source:'Replace with your order ledger export',records:[{period_start:'2026-10-05',merchandise_value:'125000.00',order_count:18}]};
    const url=URL.createObjectURL(new Blob([JSON.stringify(template,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='weekly-sales-template.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  document.querySelector('#commercial-import-form')?.addEventListener('submit',async event=>{
    event.preventDefault();if(state.busy||!state.product)return;
    const productId=state.product.id,sequence=loadSequence,token=state.token;
    state.busy=true;lockControls();
    try{
      const payload=JSON.parse(document.querySelector('#commercial-json').value);
      const result=await api(`/products/${productId}/commercial/import`,{method:'POST',body:JSON.stringify(payload)});
      if(sequence===loadSequence&&token===state.token){delete state.drafts[productId];document.querySelector('#commercial-import-form')?.reset();await loadView(`${result.created} sales weeks imported; ${result.duplicates_skipped} unchanged weeks skipped.`);}
    }catch(error){const message=document.querySelector('#commercial-import-message');if(message)message.textContent=error instanceof SyntaxError?'Enter a valid JSON sales export.':error.message;}
    finally{state.busy=false;lockControls();}
  });
}
function progress(text) {state.batchProgress=text;document.querySelectorAll('[data-progress]').forEach(e=>{e.textContent=text;});}
async function scoreSaved(productId) {
  let status=await api(`/products/${productId}/reviews/scoring`);const total=status.total_reviews;
  while(status.pending_reviews_count>0){progress(`Scoring ${total-status.pending_reviews_count} / ${total} saved reviews. Progress is retained.`);const result=await api(`/products/${productId}/reviews/score-pending`,{method:'POST'});if(!result.scoring_available||(!result.scored_reviews_count&&result.pending_reviews_count))throw new Error(result.message||'Scoring paused. Resume to retry.');status={...status,...result};}
  return total;
}
async function resumeScoring(){if(state.busy||!state.product)return;const id=state.product.id;state.busy=true;lockControls();try{const total=await scoreSaved(id);await loadView(`All ${total} product reviews are scored.`);}catch(error){await loadView(error.message);}finally{state.busy=false;lockControls();}}
async function submitReview(event) {
  event.preventDefault();if(state.busy)return;const f=new FormData(event.currentTarget),product=state.product;
  const payload={business_id:state.business.id,product_id:product.id,raw_text:f.get('raw_text'),source:f.get('source')};if(f.get('star_rating'))payload.star_rating=Number(f.get('star_rating'));if(f.get('reviewed_at'))payload.reviewed_at=f.get('reviewed_at');state.busy=true;lockControls();
  try{const result=await api('/reviews',{method:'POST',body:JSON.stringify(payload)});document.querySelector('#review-form')?.reset();await loadView(result.sentiment_status==='scored'?`Review analysed as ${result.sentiment_result.label}.`:'Review saved. Resume scoring when the service is available.');}catch(error){document.querySelector('#review-message').textContent=error.message;}finally{state.busy=false;lockControls();}
}
function parseCsv(text) {
  const rows = []; let row = [], cell = '', quoted = false;
  const input = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < input.length; i++) {
    const character = input[i];
    if (character === '"') {
      if (quoted && input[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (character === ',' && !quoted) { row.push(cell); cell = ''; }
    else if ((character === '\n' || character === '\r') && !quoted) {
      if (character === '\r' && input[i + 1] === '\n') i++;
      row.push(cell); if (row.some(value => value.trim())) rows.push(row);
      row = []; cell = '';
    } else cell += character;
  }
  if (quoted) throw new Error('CSV contains an unclosed quoted field.');
  row.push(cell); if (row.some(value => value.trim())) rows.push(row);
  if (rows.length < 2) throw new Error('CSV needs a header row and at least one review.');
  const headers = rows.shift().map(value => value.trim());
  return rows.map(values => {
    if (values.length !== headers.length) throw new Error('CSV rows must have the same number of fields as the header.');
    return Object.fromEntries(headers.map((header, index) => [header, values[index].trim()]));
  });
}
function parseBatch(text) {
  const input=text.trim();if(!input)throw new Error('Choose a file or paste review records.');
  const parsed=/^[\[{]/.test(input)?JSON.parse(input):parseCsv(input);const rows=Array.isArray(parsed)?parsed:parsed.reviews;
  if(!Array.isArray(rows)||!rows.length)throw new Error('A non-empty reviews array is required.');
  return rows.map(r=>{if(r.business_id&&Number(r.business_id)!==state.business.id)throw new Error('This file specifies another business.');if(r.product_id&&Number(r.product_id)!==state.product.id)throw new Error('This file specifies another product.');return {...r,business_id:state.business.id,product_id:state.product.id,source:r.source||'batch_import',star_rating:r.star_rating?Number(r.star_rating):undefined};});
}
async function submitBatch(event){
  event.preventDefault();if(state.busy)return;let saved=0,skipped=0;const productId=state.product.id;
  try{let rows=parseBatch(document.querySelector('#batch-text').value);if(document.querySelector('#batch-spread-weeks').checked)rows=rows.map((r,i)=>r.reviewed_at?r:{...r,reviewed_at:new Date(Date.now()-(i%84)*86400000).toISOString().slice(0,10),date_is_estimated:true});
    state.busy=true;lockControls();for(let start=0;start<rows.length;start+=50){progress(`Importing ${start} / ${rows.length}: ${saved} new reviews saved, ${skipped} duplicates skipped.`);const result=await api('/reviews/batch',{method:'POST',body:JSON.stringify({reviews:rows.slice(start,start+50)})});saved+=result.saved_reviews_count;skipped+=result.duplicate_reviews_skipped||0;if(!result.scoring_available)throw new Error(result.message||'Scoring is unavailable. Reviews already saved remain safe.');}
    await scoreSaved(productId);document.querySelector('#batch-form')?.reset();await loadView(`Import complete: ${saved} new product reviews saved, ${skipped} duplicates skipped. All saved reviews are scored.`);
  }catch(error){if(state.busy)await loadView(`${error.message} ${saved} new reviews saved. Resume scoring or reimport the same file to continue.`);else progress(error.message);}finally{state.busy=false;lockControls();}
}
async function saveTracking(event){event.preventDefault();const f=new FormData(event.currentTarget);state.busy=true;lockControls();try{await api(`/products/${state.product.id}`,{method:'PATCH',body:JSON.stringify({external_url:f.get('external_url')||null,tracking_enabled:f.has('tracking_enabled'),tracking_interval_hours:Number(f.get('tracking_interval_hours'))})});await loadView('Tracking settings saved.');}catch(error){document.querySelector('#tracking-message').textContent=error.message;}finally{state.busy=false;lockControls();}}
window.addEventListener('hashchange',()=>{if(state.user&&!state.busy)loadView();});
async function init(){render();if(state.token){const initialToken=state.token;try{const session=await api('/auth/me');if(state.token!==initialToken||state.busy)return;state.user=session.user;state.business=session.business;await loadView();}catch(error){state.error=error.status===401?'Your session has ended. Sign in again.':error.message;render();}}}
setInterval(async()=>{
  if(!state.user||state.loading||state.busy||state.outlookBusy||state.modal||state.activityChecking||!state.products.some(p=>p.tracking_enabled))return;
  const token=state.token,sequence=loadSequence;state.activityChecking=true;
  try{const update=await api(`/businesses/${state.business.id}/activity`);if(token===state.token&&sequence===loadSequence&&update.version!==state.activityVersion)await loadView('Product source updates received.',true);}catch(error){/* Keep the current view available; the next poll retries. */}finally{state.activityChecking=false;}
},30000);
init();
