/* Shared visual controls. This preference changes presentation only. */
window.PulseUI = (() => {
  const key = 'pulseboard_appearance';
  const paths = {
    menu: '<path d="M5 6h14M5 12h14M5 18h14"/>',
    pulse: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
    overview: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    products: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 8 9 5 9-5M3 8v9l9 5 9-5V8M12 13v9"/>',
    reviews: '<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H5l-3 2v-7A8.5 8.5 0 1 1 21 11.5Z"/><path d="M7 9h9M7 13h6"/>',
    smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14s1 3 4 3 4-3 4-3M8 9h.01M16 9h.01"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
    moon: '<path d="M20.5 13A8.5 8.5 0 0 1 11 3.5 8.5 8.5 0 1 0 20.5 13Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>',
    logout: '<path d="M9 4H4v16h5M10 12h11m-4-4 4 4-4 4"/>',
  };
  const icon = name => `<svg class="ui-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.pulse}</svg>`;
  let stored = null;
  try { stored = localStorage.getItem(key); } catch (error) { /* Browser privacy mode: keep the light default. */ }
  if (!['light','dark'].includes(stored)) stored = null;
  const current = () => document.documentElement.dataset.theme || 'light';
  function syncButtons() {
    const dark = current() === 'dark';
    document.querySelectorAll('[data-theme-toggle]').forEach(button => {
      button.innerHTML = `${icon(dark?'sun':'moon')}<span>${dark?'Light appearance':'Dark appearance'}</span>`;
      button.setAttribute('aria-label', `Switch to ${dark?'light':'dark'} appearance`);
      button.setAttribute('aria-pressed', String(dark));
      button.title = `Switch to ${dark?'light':'dark'} appearance`;
    });
  }
  function apply(theme) {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'dark' ? '#182430' : '#f1f7f9';
    syncButtons();
  }
  function themeButton() {
    const dark = current() === 'dark';
    return `<button class="appearance-toggle" data-theme-toggle type="button" aria-label="Switch to ${dark?'light':'dark'} appearance" aria-pressed="${dark}" title="Switch to ${dark?'light':'dark'} appearance">${icon(dark?'sun':'moon')}<span>${dark?'Light appearance':'Dark appearance'}</span></button>`;
  }
  apply(stored || 'light');
  document.addEventListener('click', event => {
    if (!event.target.closest('[data-theme-toggle]')) return;
    stored = current() === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(key, stored); } catch (error) { /* The current tab still switches appearance. */ }
    apply(stored);
  });
  const navigationVisible = () => window.innerWidth<=780
    ? document.documentElement.dataset.mobileNavigation === 'true'
    : document.documentElement.dataset.sidebarHidden !== 'true';
  function navigationButton() {
    return `<button class="utility-menu" type="button" data-navigation-toggle aria-label="Toggle navigation" aria-controls="workspace-navigation" aria-expanded="${navigationVisible()}">${icon('menu')}</button>`;
  }
  const syncNavigation = () => document.querySelectorAll('[data-navigation-toggle]').forEach(button=>button.setAttribute('aria-expanded',String(navigationVisible())));
  document.addEventListener('click',event=>{
    const root=document.documentElement;
    if(event.target.closest('[data-navigation-toggle]')) {
      if(window.innerWidth<=780)root.dataset.mobileNavigation=String(!navigationVisible());
      else root.dataset.sidebarHidden=String(navigationVisible());
      syncNavigation();
    } else if(window.innerWidth<=780&&root.dataset.mobileNavigation==='true'&&!event.target.closest('#workspace-navigation')) {
      root.dataset.mobileNavigation='false';syncNavigation();
    } else if(window.innerWidth<=780&&event.target.closest('#workspace-navigation a')) {
      root.dataset.mobileNavigation='false';syncNavigation();
    }
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&document.documentElement.dataset.mobileNavigation==='true') {
      document.documentElement.dataset.mobileNavigation='false';syncNavigation();
      document.querySelector('[data-navigation-toggle]')?.focus();
    }
  });
  window.addEventListener('resize',syncNavigation);
  document.addEventListener('DOMContentLoaded', syncButtons);
  return {icon, themeButton, navigationButton};
})();
