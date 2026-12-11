(function () {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const main = $('#main');
  const dialog = $('#search-dialog');
  const projectById = Object.fromEntries(portfolioProjects.map(p => [p.id, p]));
  const companyById = Object.fromEntries(companies.map(c => [c.id, c]));
  const storyById = Object.fromEntries(stories.map(s => [s.id, s]));

  const icons = {
    bookmark: '<path d="M6 4.5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v16l-6-4-6 4z"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 5 5"/>',
    pin: '<path d="M19.5 10c0 5.1-7.5 11-7.5 11s-7.5-5.9-7.5-11a7.5 7.5 0 0 1 15 0z"/><circle cx="12" cy="10" r="2.3"/>',
    globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M7.5 3v4M16.5 3v4M4 10h16"/>',
    radio: '<circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><path d="M8.1 7.9a5.8 5.8 0 0 0 0 8.2m7.8-8.2a5.8 5.8 0 0 1 0 8.2M5.1 5a10 10 0 0 0 0 14M18.9 5a10 10 0 0 1 0 14"/>',
    article: '<path d="M4 5h16v14H4zM8 9h3v4H8zM14 9h3M14 12h3M8 16h9"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    building: '<path d="M4 21h16M6 21V4l12-1v18M9 8h1m3 0h1M9 12h1m3 0h1M9 16h1m3 0h1"/>',
    layers: '<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    compass: '<circle cx="12" cy="12" r="9"/><polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5"/>',
    pause: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
    play: '<polygon points="7 5 19 12 7 19 7 5"/>',
    external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/>',
    award: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M7 5H4.5a1.5 1.5 0 0 0-1.5 1.5v1A3.5 3.5 0 0 0 6.5 11H7M17 5h2.5A1.5 1.5 0 0 1 21 6.5v1a3.5 3.5 0 0 1-3.5 3.5H17"/>'
  };

  function icon(name) {
    return `<svg aria-hidden="true" class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
  }
  function esc(value) {
    return String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function formatDate(value) {
    return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(value + 'T12:00:00Z'));
  }
  function dateTag(value) { return `<time datetime="${value}">${formatDate(value)}</time>`; }

  const storageKey = 'span-review-reading-list-v1';
  function loadSaved() {
    try {
      const items = JSON.parse(localStorage.getItem(storageKey));
      return Array.isArray(items)
        ? items.filter(key => typeof key === 'string' && (key.startsWith('project/') ? projectById[key.slice(8)] : key.startsWith('story/') && storyById[key.slice(6)]))
        : [];
    } catch { return []; }
  }

  let saved = loadSaved();
  let homeSector = 'Spotlight Picks';
  let companyRegion = 'All regions';
  let newsType = 'All updates';
  let awardFilter = 'All honours';
  let registerRegion = 'All regions';
  let registerCompany = 'All companies';
  let registerSector = 'All sectors';
  let registerPhase = 'All statuses';
  let registerQuery = '';
  let companyPortfolioPhase = 'all';
  let toastTimer;

  function announce(message) {
    const toast = $('#toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
  }

  function setSaved(key) {
    const adding = !saved.includes(key);
    saved = adding ? [...saved, key] : saved.filter(k => k !== key);
    let persisted = true;
    try { localStorage.setItem(storageKey, JSON.stringify(saved)); } catch { persisted = false; }
    if (location.hash === '#/saved') {
      render(false);
      if (!document.activeElement || document.activeElement === document.body) main.focus({ preventScroll: true });
    } else {
      document.querySelectorAll('[data-save]').forEach(btn => {
        if (btn.dataset.save === key) {
          btn.setAttribute('aria-pressed', String(adding));
          btn.title = adding ? 'Remove from reading list' : 'Save to reading list';
          const label = btn.querySelector('span');
          if (label) label.textContent = adding ? 'Saved' : (btn.classList.contains('hero-save-btn') ? 'Save dossier' : 'Save');
        }
      });
    }
    updateSavedNav();
    announce(adding ? (persisted ? 'Bookmarked to reading list' : 'Saved for this session') : 'Removed from reading list');
  }

  function saveButton(type, id, title, withText = false) {
    const key = type + '/' + id;
    const active = saved.includes(key);
    return `<button type="button" class="save-button ${withText ? 'text-save' : ''}" aria-label="Save ${esc(title)}" aria-pressed="${active}" data-save="${key}" title="${active ? 'Remove from reading list' : 'Save to reading list'}">${icon('bookmark')}${withText ? `<span>${active ? 'Saved' : 'Save'}</span>` : ''}</button>`;
  }

  function updateSavedNav() {
    const savedNav = $('.saved-nav');
    if (savedNav) savedNav.innerHTML = icon('bookmark') + '<span>Saved</span>' + (saved.length ? `<b class="saved-count">${saved.length}</b>` : '');
    const heroSaved = $('#hero-saved-link');
    if (heroSaved) heroSaved.textContent = saved.length ? `Saved (${saved.length})` : 'Saved';
  }

  function portfolioStatusBadge(item) {
    const isDone = item.phase === 'completed';
    return `<span class="status-pill ${isDone ? 'live' : 'active'}">${esc(item.status)}</span>`;
  }

  function regionIcon(place) { return `<span class="location">${icon('pin')}${esc(place)}</span>`; }
  function tag(text) { return `<span class="tag">${esc(text)}</span>`; }

  function card(item) {
    return `<article class="project-card">
      <div class="card-visual">
        <a href="#/project/${item.id}" tabindex="-1" aria-hidden="true">
          <img src="${esc(item.image)}" data-fallback="${esc(item.imageFallback)}" alt="${esc(item.imageLabel || item.name)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src=this.dataset.fallback;">
        </a>
        ${item.sector ? `<span class="image-tag">${esc(item.sector)}</span>` : ''}
        <a class="photo-source-badge" href="${esc(item.imageCredit)}" target="_blank" rel="noopener noreferrer" title="${esc(item.imageLabel || 'Wikimedia Commons photo')}">Photo ↗</a>
      </div>
      <div class="card-copy">
        <div class="card-meta-row">
          <span class="card-org">${item.flag ? esc(item.flag) + ' ' : ''}${esc(item.companyShort)}</span>
          ${portfolioStatusBadge(item)}
        </div>
        <h3><a href="#/project/${item.id}">${esc(item.name)}</a></h3>
        ${regionIcon(item.location)}
        <p>${esc(item.details)}</p>
        <a class="card-foot-link" href="#/project/${item.id}">View project record ${icon('arrow')}</a>
      </div>
    </article>`;
  }

  function dispatchDockCard(s) {
    const c = companyById[s.company];
    return `<article class="dispatch-dock-card">
      <div class="dispatch-meta">
        <span class="dispatch-tag">${esc(s.tag)}</span>
        ${dateTag(s.date)}
      </div>
      <h3><a href="#/story/${s.id}">${esc(s.title)}</a></h3>
      <span class="dispatch-org">${esc(c.name)} · ${esc(c.country)}</span>
    </article>`;
  }

  function sectionHead(title, href, label) {
    return `<div class="section-head"><h2>${esc(title)}</h2>${href ? `<a class="section-link" href="${href}">${esc(label)}</a>` : ''}</div>`;
  }

  function companyTile(c) {
    return `<a href="#/company/${c.id}" class="company-tile">
      <span class="company-monogram m-${c.id}">${esc(c.mark)}</span>
      <span class="company-tile-body">
        <b>${esc(c.name)}</b>
        <small>${c.flag ? esc(c.flag) + ' ' : ''}${esc(c.country)}</small>
      </span>
      <span class="tile-arrow" aria-hidden="true">${icon('arrow')}</span>
    </a>`;
  }

  function chips(values, selected, group) {
    return `<div class="chips" role="group" aria-label="${esc(group)}">${values.map(value => `<button type="button" class="chip" data-filter="${esc(group)}" data-value="${esc(value)}" aria-pressed="${selected === value}">${esc(value)}</button>`).join('')}</div>`;
  }

  function select(label, values, selected, id) {
    return `<label class="select-label"><span>${esc(label)}</span><select id="${id}">${values.map(v => `<option ${v === selected ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>`;
  }

  function lead(kicker, title, deck) {
    return `<div class="page-lead"><p class="eyebrow"><i></i>${esc(kicker)}</p><h1>${esc(title)}</h1>${deck ? `<p class="lead-deck">${esc(deck)}</p>` : ''}</div>`;
  }

  function homeCards() {
    const picked = ['balfour-beatty-1', 'cpb-contractors-1', 'haif-1'];
    const match = homeSector === 'Spotlight Picks'
      ? picked.map(id => projectById[id]).filter(Boolean)
      : portfolioProjects.filter(p => p.sector === homeSector).slice(0, 3);
    return match.map(card).join('');
  }

  function clarkConstructionCards() {
    return ['clark-construction-1', 'clark-construction-2', 'clark-construction-3']
      .map(id => projectById[id])
      .filter(Boolean)
      .map(card)
      .join('');
  }

  function homeBody() {
    return `<section class="home-reviews">
        ${sectionHead('Projects', '#/projects', 'View all projects')}
        <div id="home-filters">${chips(['Spotlight Picks', 'Rail', 'Tunnels', 'Highways', 'Healthcare', 'Commercial', 'Data centres'], homeSector, 'Project sectors')}</div>
        <div class="project-grid" id="home-cards">${homeCards()}</div>
      </section>

      <section class="home-reviews" aria-label="Clark Construction Featured Projects">
        <div class="section-head">
          <h2>Clark Construction · Featured Projects</h2>
          <a class="section-link" href="#/company/clark-construction">View Clark Construction portfolio</a>
        </div>
        <div class="project-grid" id="clark-construction-cards">${clarkConstructionCards()}</div>
      </section>

      <section class="home-news">
        ${sectionHead('News & Insights', '#/news', 'All news & insights')}
        <div class="news-list tri">${stories.slice(0, 3).map(newsCard).join('')}</div>
      </section>

      <section class="directory-strip">
        ${sectionHead('International Companies', '#/companies', 'View all companies')}
        <div class="company-tiles">${companies.filter(c => c.international).map(companyTile).join('')}</div>
      </section>

      <section class="methodology-band" aria-label="Reviews and editorial approach">
        <div class="callout-card dark">
          <div>
            <p class="eyebrow"><i></i>Reviews</p>
            <h3>Verified passenger &amp; workforce perspectives</h3>
            <p>Read or submit firsthand reviews on how completed assets operate for the public and what it is like delivering them inside partner companies.</p>
          </div>
          <div><a class="ghost-btn" href="#/reviews">Browse reviews ${icon('arrow')}</a></div>
        </div>
        <div class="callout-card">
          <div>
            <p class="eyebrow"><i></i>About</p>
            <h3>Built around the decisive engineering trade-off</h3>
            <p>Every project review traces an asset back to its primary physical constraint, identifies exact joint-venture mandates, and cites public primary records.</p>
          </div>
          <div><a class="dark-btn" href="#/about">About Brickscore ${icon('arrow')}</a></div>
        </div>
      </section>`;
  }

  function portfolioCard(item, showCompany = true) {
    return `<article class="portfolio-card">
      <div class="portfolio-visual">
        <a href="#/project/${item.id}" tabindex="-1" aria-hidden="true">
          <img src="${esc(item.image)}" data-fallback="${esc(item.imageFallback)}" alt="${esc(item.imageLabel || item.name)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src=this.dataset.fallback;">
        </a>
        ${item.sector ? `<span class="image-tag">${esc(item.sector)}</span>` : ''}
        <a class="photo-source-badge" href="${esc(item.imageCredit)}" target="_blank" rel="noopener noreferrer" title="${esc(item.imageLabel || 'Wikimedia Commons photo')}">Photo ↗</a>
      </div>
      <div class="portfolio-body">
        <div class="portfolio-card-top">
          ${showCompany ? `<a class="portfolio-company-link" href="#/company/${item.companyId}">${item.flag ? esc(item.flag) + ' ' : ''}${esc(item.companyShort)}</a>` : `<span class="portfolio-region-tag">${esc(item.region)}</span>`}
          ${portfolioStatusBadge(item)}
        </div>
        <h3><a href="#/project/${item.id}">${esc(item.name)}</a></h3>
        <div class="portfolio-meta">${regionIcon(item.location)}</div>
        <p class="portfolio-details">${esc(item.details)}</p>
        <a class="card-foot-link" href="#/project/${item.id}">View project record ${icon('arrow')}</a>
      </div>
    </article>`;
  }

  function registerMatches() {
    const q = registerQuery.trim().toLowerCase();
    return portfolioProjects.filter(item => {
      if (registerRegion !== 'All regions' && item.region !== registerRegion) return false;
      if (registerCompany !== 'All companies' && item.companyId !== registerCompany) return false;
      if (registerSector !== 'All sectors' && item.sector !== registerSector) return false;
      if (registerPhase === 'Ongoing / Awarded' && item.phase !== 'ongoing') return false;
      if (registerPhase === 'Completed' && item.phase !== 'completed') return false;
      if (q && ![item.name, item.location, item.details, item.status, item.sector, item.companyName, item.country].join(' ').toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function registerResults() {
    const matches = registerMatches();
    return matches.length
      ? `<div class="portfolio-grid register-grid">${matches.map(item => portfolioCard(item, true)).join('')}</div>`
      : empty('No matching project records', 'Clear or adjust the search term, region, company, sector, or status filter to view all project records.', 'Reset register filters', 'reset-register');
  }

  function projectIndex() {
    const intlCompanies = companies.filter(c => c.international);
    const sectors = ['All sectors', ...Array.from(new Set(portfolioProjects.map(i => i.sector))).sort()];
    return `<div class="section-head">
          <div>
            ${lead('8 December 2026 Register', 'Projects', 'Ongoing, awarded, and completed projects across international construction firms.')}
          </div>
        </div>
        <div class="filterbar register-filterbar">
          <label class="select-label register-search-label"><span>Search register</span><input type="search" id="register-search" value="${esc(registerQuery)}" placeholder="Filter by project, city, value, sector, or company…" autocomplete="off"></label>
          ${select('Region', ['All regions', 'Europe', 'Australia', 'Arab countries', 'Asia'], registerRegion, 'register-region')}
          ${select('Company', ['All companies', ...intlCompanies.map(c => c.name)], registerCompany === 'All companies' ? 'All companies' : (companyById[registerCompany]?.name || 'All companies'), 'register-company')}
          ${select('Sector', sectors, registerSector, 'register-sector')}
          ${select('Status', ['All statuses', 'Ongoing / Awarded', 'Completed'], registerPhase, 'register-phase')}
        </div>
        <div id="register-results">${registerResults()}</div>
        <p class="verification-note"><strong>Verification note:</strong> Project names, statuses, and values reflect official company websites, portfolios, financial reports, and government announcements as of 8 December 2026. Awarded contracts, ongoing builds, and recently registered construction sites are distinguished where reported; published values may represent individual packages, joint ventures, or development investments rather than total project budgets.</p>`;
  }

  function companyIndex() {
    const selected = companies.filter(c => companyRegion === 'All regions' || c.region === companyRegion);
    return lead('Company directory', 'Companies', 'International construction leaders across Europe, Australia, Arab countries, and Asia.')
      + chips(['All regions', 'Europe', 'Australia', 'Arab countries', 'Asia'], companyRegion, 'Company regions')
      + `<div class="company-grid">${selected.map(c => {
        return `<article class="company-card">
          ${companyTile(c)}
          <div class="company-card-copy">
            <span class="category">${esc(c.focus)}</span>
            <p>${esc(c.bio)}</p>
            <div class="company-card-actions">
              <a class="inline-link" href="#/company/${c.id}">View company &amp; projects</a>
              ${c.website ? `<a class="website-link" href="${esc(c.website)}" target="_blank" rel="noopener noreferrer">Official site ${icon('external')}</a>` : ''}
            </div>
          </div>
        </article>`;
      }).join('')}</div>`;
  }

  function newsCard(s) {
    return `<article class="news-card">
      <div class="news-card-copy">
        <div class="wire-meta">${tag(s.tag)}${dateTag(s.date)}</div>
        <h3><a href="#/story/${s.id}">${esc(s.title)}</a></h3>
        <p>${esc(s.deck)}</p>
        <span class="news-company">${icon('building')}${esc(companyById[s.company].name)}</span>
      </div>
    </article>`;
  }

  function newsIndex() {
    const selected = stories.filter(s => newsType === 'All updates' || s.type === newsType);
    return lead('Editorial wire', 'News & Insights', 'Contract awards, engineering insights, tunnelling milestones, and forward commissioning schedules across global contractors.')
      + chips(['All updates', 'News', 'Insights', 'Plans'], newsType, 'News types')
      + `<div class="news-list">${selected.map(newsCard).join('')}</div>`;
  }

  function refList(keys) {
    return `<section class="source-list"><h2>Primary source records</h2><ul>${keys.map(k => `<li><a href="${esc(sources[k][1])}" target="_blank" rel="noopener noreferrer">${esc(sources[k][0])}</a></li>`).join('')}</ul></section>`;
  }

  function breadcrumb(label, url, current) {
    return `<nav class="crumb" aria-label="Breadcrumb"><a href="#/">Home</a><i>/</i><a href="${url}">${esc(label)}</a><i>/</i><span>${esc(current)}</span></nav>`;
  }

  function relatedNews(company) {
    const items = stories.filter(s => s.company === company);
    return items.length ? `<section class="related-block">${sectionHead('News & Insights', '#/news', 'All updates')}<div class="news-list compact">${items.map(newsCard).join('')}</div></section>` : '';
  }

  function projectPage(item) {
    const c = companyById[item.companyId];
    const siblings = portfolioProjects.filter(p => p.companyId === item.companyId && p.id !== item.id).slice(0, 3);
    const phaseText = item.phase === 'completed'
      ? `${item.name} is listed as a completed landmark project by ${c.name} in ${item.location}.`
      : `${item.name} is an active, awarded, or scheduled delivery programme for ${c.name} as of the 8 December 2026 research register.`;
    return breadcrumb('Projects', '#/projects', item.name)
      + `<div class="article-top"><div>${lead(`${c.short} · ${item.sector}`, item.name, item.details)}</div></div>
      <div class="byline">${regionIcon(item.location)}<span>·</span><a href="#/company/${c.id}">${c.flag ? esc(c.flag) + ' ' : ''}${esc(c.name)}</a><span>·</span>${portfolioStatusBadge(item)}</div>
      <figure class="feature-image">
        <img src="${esc(item.image)}" data-fallback="${esc(item.imageFallback)}" alt="${esc(item.imageLabel || item.name)}" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src=this.dataset.fallback;">
        <figcaption><span>${esc(item.imageLabel || item.name)}</span><a href="${esc(item.imageCredit)}" target="_blank" rel="noopener noreferrer">Wikimedia Commons attribution ↗</a></figcaption>
      </figure>
      <div class="reading-layout">
        <article class="prose">
          <p class="intro">${esc(phaseText)}</p>
          <section>
            <h2><span class="section-index">01</span>Published Scope &amp; Status</h2>
            <p>${esc(item.details)}. Location: ${esc(item.location)} (${esc(item.region)}). Reported status: ${esc(item.status)}.</p>
          </section>
          <section>
            <h2><span class="section-index">02</span>Contractor Profile &amp; Mandate</h2>
            <p>${esc(c.bio)} ${esc(c.role)}</p>
          </section>
          ${c.note ? `<p class="verification-note">${esc(c.note)}</p>` : ''}
          ${refList(c.sources)}
        </article>
        <aside class="facts">
          <h2>Project record</h2>
          <dl>
            <div><dt>Company</dt><dd><a href="#/company/${c.id}">${esc(c.name)}</a></dd></div>
            <div><dt>Country</dt><dd>${c.flag ? esc(c.flag) + ' ' : ''}${esc(c.country)}</dd></div>
            <div><dt>Location</dt><dd>${esc(item.location)}</dd></div>
            <div><dt>Region</dt><dd>${esc(item.region)}</dd></div>
            <div><dt>Sector</dt><dd>${esc(item.sector)}</dd></div>
            <div><dt>Published status</dt><dd>${esc(item.status)}</dd></div>
            <div><dt>Research date</dt><dd>8 December 2026</dd></div>
          </dl>
        </aside>
      </div>
      ${readerReviews.strip('customer', item.id)}
      ${siblings.length ? `<section class="related-block">${sectionHead('More projects from ' + c.short, '#/company/' + c.id, 'Full company portfolio')}<div class="project-grid">${siblings.map(card).join('')}</div></section>` : ''}
      ${relatedNews(c.id)}`;
  }

  function companyPortfolioGrid(c) {
    const list = portfolioProjects.filter(item => item.companyId === c.id && (companyPortfolioPhase === 'all' || item.phase === companyPortfolioPhase));
    return `<div class="portfolio-grid">${list.map(item => portfolioCard(item, false)).join('')}</div>`;
  }

  function companyPage(c) {
    const hasPortfolio = Array.isArray(c.portfolio) && c.portfolio.length > 0;
    return breadcrumb('Companies', '#/companies', c.short)
      + `<div class="profile-head">
          <span class="company-monogram m-${c.id}">${esc(c.mark)}</span>
          <div class="profile-head-copy">
            ${lead('Company profile', c.name, c.focus)}
            <div class="profile-meta-row">
              <span class="location">${icon('globe')}${c.flag ? esc(c.flag) + ' ' : ''}${esc(c.country)} · ${esc(c.region)}</span>
              ${c.website ? `<a class="website-pill" href="${esc(c.website)}" target="_blank" rel="noopener noreferrer">Official website ${icon('external')}</a>` : ''}
            </div>
          </div>
        </div>
      <div class="profile-intro">
        <div class="profile-box"><h2>Firm overview</h2><p>${esc(c.bio)}</p></div>
        <div class="profile-box"><h2>Package &amp; delivery mandate</h2><p>${esc(c.role)}</p></div>
      </div>
      ${hasPortfolio ? `<section class="related-block">
        <div class="section-head">
          <div>
            <p class="eyebrow"><i></i>Research date · 8 December 2026</p>
            <h2>Published Project Portfolio</h2>
          </div>
          <a class="section-link" href="#/projects">Browse all projects</a>
        </div>
        <div id="company-portfolio-filters">
          <div class="chips" role="group" aria-label="Portfolio status">
            <button type="button" class="chip" data-company-phase="all" aria-pressed="${companyPortfolioPhase === 'all'}">All</button>
            <button type="button" class="chip" data-company-phase="ongoing" aria-pressed="${companyPortfolioPhase === 'ongoing'}">Ongoing / Awarded</button>
            <button type="button" class="chip" data-company-phase="completed" aria-pressed="${companyPortfolioPhase === 'completed'}">Completed</button>
          </div>
        </div>
        <div id="company-portfolio-grid">${companyPortfolioGrid(c)}</div>
        ${c.note ? `<p class="verification-note">${esc(c.note)}</p>` : ''}
      </section>` : ''}
      ${readerReviews.strip('employee', c.id)}
      ${relatedNews(c.id)}
      ${refList(c.sources)}`;
  }

  function storyPage(s) {
    const c = companyById[s.company], p = projectById[s.project];
    return breadcrumb('News & Insights', '#/news', s.tag)
      + `<div class="article-top">${lead(s.tag, s.title, '')}</div>
      <div class="byline">${dateTag(s.date)}<span>·</span><a href="#/company/${c.id}">${esc(c.name)}</a></div>
      <div class="reading-layout story-layout">
        <article class="prose">
          <p class="intro">${esc(s.deck)}</p>
          <p>${esc(s.body)}</p>
          <section><h2>${s.type === 'Plans' ? 'Forward delivery outlook' : (s.type === 'Insights' ? 'Engineering &amp; market outlook' : 'What comes next')}</h2><p>${esc(s.outlook)}</p></section>
          ${refList(s.sources)}
        </article>
        <aside class="story-related"><div class="small-head">Linked engineering dossier</div>${card(p)}</aside>
      </div>`;
  }

  function empty(title, msg, label, action) {
    return `<div class="empty-state">${icon('layers')}<h2>${esc(title)}</h2><p>${esc(msg)}</p>${action ? `<button class="dark-btn" data-action="${action}">${esc(label)}</button>` : `<a class="dark-btn" href="#/projects">${esc(label)}</a>`}</div>`;
  }

  function readingList() {
    const items = saved.slice().reverse();
    const ps = items.filter(k => k.startsWith('project/')).map(k => projectById[k.slice(8)]);
    const ss = items.filter(k => k.startsWith('story/')).map(k => storyById[k.slice(6)]);
    return lead('Reading list', 'Saved dossiers & dispatches', 'Bookmarked engineering assessments and project news stored locally in this browser.')
      + (items.length
        ? ((ps.length ? `<section>${sectionHead('Saved dossiers')}<div class="project-grid">${ps.map(card).join('')}</div></section>` : '')
          + (ss.length ? `<section class="related-block">${sectionHead('Saved dispatches')}<div class="news-list">${ss.map(newsCard).join('')}</div></section>` : ''))
        : empty('Your reading list is empty', 'Bookmark any engineering dossier or field dispatch to keep it handy for offline reading.', 'Explore project dossiers'));
  }

  function awardsPage() {
    const filtered = awardsProgram.honours.filter(item => {
      if (awardFilter === 'Winners') return item.status === 'Winner';
      if (awardFilter === 'Finalists') return item.status === 'Finalist';
      if (awardFilter === 'Covered firms') return Boolean(item.companyId);
      return true;
    });
    return `<section class="awards-hero-stage" aria-label="Construction Achievement Award Hero">
        <img class="awards-hero-bg" src="${esc(awardsProgram.heroImage)}" data-fallback="${esc(awardsProgram.heroFallback)}" alt="${esc(awardsProgram.title)}" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src=this.dataset.fallback;">
        <div class="awards-hero-scrim" aria-hidden="true"></div>
        <div class="awards-inner">
          <div class="awards-hero-content">
            <p class="eyebrow awards-eyebrow"><i></i>${esc(awardsProgram.kicker)}</p>
            <h1>${esc(awardsProgram.title)}</h1>
            <p class="awards-hero-deck">${esc(awardsProgram.heroDeck)}</p>
            <div class="awards-hero-actions">
              <button type="button" class="awards-amber-btn" data-scroll-to="#awards-honours">${icon('award')}<span>Explore Winners &amp; Finalists</span></button>
              <a class="ghost-btn" href="#/companies">Covered Contractors ${icon('arrow')}</a>
            </div>
          </div>
        </div>
      </section>

      <section class="awards-editorial-band" aria-label="Award Overview and Benchmarks">
        <div class="awards-inner">
          <h2 class="awards-section-kicker-title">${esc(awardsProgram.title)}</h2>
          <div class="awards-feature-row">
            <div class="awards-feature-copy">
              <h3>${esc(awardsProgram.bestTitle)}</h3>
              ${awardsProgram.bestParagraphs.map(p => `<p>${esc(p)}</p>`).join('')}
            </div>
            <div class="awards-media-frame">
              <img src="${esc(awardsProgram.bestMedia.image)}" data-fallback="${esc(awardsProgram.bestMedia.fallback)}" alt="${esc(awardsProgram.bestMedia.caption)}" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src=this.dataset.fallback;">
              <div class="awards-media-overlay">
                <span class="awards-media-badge">${icon('award')}${esc(awardsProgram.bestMedia.badge)}</span>
                <a class="awards-media-caption" href="#/company/multiplex">${esc(awardsProgram.bestMedia.caption)} ${icon('arrow')}</a>
              </div>
            </div>
          </div>

          <div class="awards-feature-row is-reversed">
            <div class="awards-photo-card">
              <img src="${esc(awardsProgram.benchmarksMedia.image)}" data-fallback="${esc(awardsProgram.benchmarksMedia.fallback)}" alt="${esc(awardsProgram.benchmarksMedia.alt)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src=this.dataset.fallback;">
            </div>
            <div class="awards-feature-copy">
              <h3>${esc(awardsProgram.benchmarksTitle)}</h3>
              <p>${esc(awardsProgram.benchmarksLead)}</p>
              <ul class="awards-benchmark-list">
                ${awardsProgram.benchmarks.map(b => `<li>${esc(b)}</li>`).join('')}
              </ul>
              <p>${esc(awardsProgram.benchmarksFoot)}</p>
            </div>
          </div>
        </div>
      </section>

      <section class="awards-split-band" aria-label="Eligibility and Celebration">
        <img class="awards-split-bg" src="${esc(awardsProgram.splitImage)}" data-fallback="${esc(awardsProgram.splitFallback)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src=this.dataset.fallback;">
        <div class="awards-split-scrim" aria-hidden="true"></div>
        <div class="awards-inner awards-split-grid">
          <div class="awards-split-col">
            <h3>Who Can Enter</h3>
            <p>${esc(awardsProgram.whoCanEnter)}</p>
          </div>
          <div class="awards-split-col">
            <h3>The Celebration</h3>
            <p>${esc(awardsProgram.celebration)}</p>
            <div class="awards-split-cta">
              <button type="button" class="awards-amber-btn" data-scroll-to="#awards-honours">View Honour Roll ${icon('arrow')}</button>
            </div>
          </div>
        </div>
      </section>

      <section class="awards-honours-band" id="awards-honours" aria-label="Winners and Finalists">
        <div class="awards-inner">
          <div class="section-head">
            <div>
              <p class="eyebrow"><i></i>Honour Roll</p>
              <h2>Winners &amp; Finalists</h2>
            </div>
            <a class="section-link" href="#/projects">Explore all projects</a>
          </div>
          ${chips(['All honours', 'Winners', 'Finalists', 'Covered firms'], awardFilter, 'Award honours')}
          <div class="awards-honour-grid">
            ${filtered.map(item => {
              const co = item.companyId ? companyById[item.companyId] : null;
              const proj = item.projectId ? projectById[item.projectId] : null;
              return `<article class="award-card ${item.status === 'Winner' ? 'is-winner' : 'is-finalist'}">
                <div class="award-visual">
                  <img src="${esc(item.image)}" data-fallback="/${esc(item.imageFallback)}" alt="${esc(item.project)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src=this.dataset.fallback;">
                  <span class="award-ribbon ${item.status === 'Winner' ? 'winner' : 'finalist'}">${item.status === 'Winner' ? icon('award') : ''}${esc(item.year)} ${esc(item.status)}</span>
                </div>
                <div class="award-body">
                  <span class="award-location">${icon('pin')}${esc(item.location)}</span>
                  <h3>${esc(item.project)}</h3>
                  <p class="award-contractor">${icon('building')}${esc(item.contractor)}</p>
                  <p class="award-summary">${esc(item.summary)}</p>
                  ${(proj || co) ? `<div class="award-links">
                    ${proj ? `<a class="inline-link" href="#/project/${proj.id}">Project record ${icon('arrow')}</a>` : ''}
                    ${co ? `<a class="inline-link" href="#/company/${co.id}">${esc(co.short)} profile ${icon('arrow')}</a>` : ''}
                  </div>` : ''}
                </div>
              </article>`;
            }).join('')}
          </div>
        </div>
      </section>`;
  }

  function about() {
    return lead('About Brickscore', 'How we evaluate megaprojects', 'Our editorial framework pairs physical engineering analysis with transparent company attribution and dated primary records.')
      + `<div class="about-grid">
        <article class="about-card">
          <p class="eyebrow"><i></i>01 · Physics &amp; site constraints</p>
          <h2>Lead with the engineering trade-off</h2>
          <p>Each dossier isolates the decisive physical constraint—shipping clearances, seabed seals, soft urban geology, or live-airfield operations—and examines the structural choices made to overcome it.</p>
        </article>
        <article class="about-card">
          <p class="eyebrow"><i></i>02 · Accountability</p>
          <h2>Map exact joint-venture mandates</h2>
          <p>Complex infrastructure is built by multi-firm consortia. Our contractor profiles distinguish public authorities, lead designers, and specific civil or systems packages.</p>
        </article>
        <article class="about-card">
          <p class="eyebrow"><i></i>03 · Verification</p>
          <h2>Cite dated primary filings</h2>
          <p>All dispatches and schedule projections carry original announcement dates and link directly to project promoters, regulatory filings, or EPC releases for the 4 December 2026 edition.</p>
        </article>
      </div>`;
  }

  function render(move = true) {
    const hash = location.hash.replace(/^#\/?/, '');
    const [route, rawId, rawSubject] = hash.split('/');
    const normClark = v => (v && v.startsWith('clark-asia') ? v.replace(/^clark-asia/, 'clark-construction') : v);
    const id = normClark(rawId);
    const subject = normClark(rawSubject);
    const isHome = !route || route === 'main';
    document.body.classList.toggle('is-home', isHome);
    document.body.classList.toggle('is-awards', route === 'awards');
    if (!isHome) document.body.classList.remove('past-hero');
    const heroEl = $('#hero-home');
    const shellEl = $('#app-shell');
    if (heroEl) heroEl.hidden = !isHome;
    if (shellEl) shellEl.hidden = false;
    window.lumenHeroActive = isHome;

    let html, tab = 'overview', title = 'Home';
    if (isHome) { html = homeBody(); title = 'Global Infrastructure & Engineering Intelligence'; }
    else if (route === 'projects') { html = projectIndex(); tab = 'projects'; title = 'Projects'; }
    else if (route === 'companies') { html = companyIndex(); tab = 'companies'; title = 'Companies'; }
    else if (route === 'news') { html = newsIndex(); tab = 'news'; title = 'News & Insights'; }
    else if (route === 'awards') { html = awardsPage(); tab = 'awards'; title = 'Awards'; }
    else if (route === 'reviews') { html = readerReviews.hub(id, subject); tab = 'reviews'; title = 'Reviews'; }
    else if (route === 'saved') { html = readingList(); tab = 'saved'; title = 'Saved'; }
    else if (route === 'about') { html = about(); tab = 'about'; title = 'About'; }
    else if (route === 'project' && projectById[id]) { html = projectPage(projectById[id]); tab = 'projects'; title = projectById[id].name; }
    else if (route === 'company' && companyById[id]) { companyPortfolioPhase = 'all'; html = companyPage(companyById[id]); tab = 'companies'; title = companyById[id].name; }
    else if (route === 'story' && storyById[id]) { html = storyPage(storyById[id]); tab = 'news'; title = storyById[id].title; }
    else {
      title = 'Page not found';
      tab = '';
      html = lead('Brickscore', 'Route not found', 'That address does not match an active project, company profile, or news story.') + '<a class="dark-btn" href="#/">Back to Home</a>';
    }
    main.innerHTML = html;
    if (!isHome) readerReviews.load();
    document.title = isHome ? 'Brickscore — Global Infrastructure & Engineering Intelligence' : title + ' | Brickscore';
    document.querySelectorAll('[data-nav]').forEach(a => {
      if (a.dataset.nav === tab) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    const savedNav = $('.saved-nav');
    if (savedNav) {
      if (tab === 'saved') savedNav.setAttribute('aria-current', 'page');
      else savedNav.removeAttribute('aria-current');
    }
    document.body.classList.remove('menu-open');
    $('.menu-toggle').setAttribute('aria-expanded', 'false');
    $('.menu-toggle').setAttribute('aria-label', 'Open navigation');
    $('.menu-toggle').innerHTML = icon('menu');
    updateSavedNav();
    if (move) {
      window.scrollTo(0, 0);
      if (!isHome) main.focus({ preventScroll: true });
    }
  }

  const searchEntries = [
    ...portfolioProjects.map(item => ({ kind: 'Project record', title: item.name, sub: `${item.companyShort} · ${item.location}`, href: '#/project/' + item.id, terms: [item.details, item.status, item.sector, item.region, item.country, item.companyName] })),
    ...companies.map(c => ({ kind: 'Company', title: c.name, sub: c.country, href: '#/company/' + c.id, terms: [c.short, c.focus, c.region] })),
    ...stories.map(s => ({ kind: 'News & Insights', title: s.title, sub: formatDate(s.date), href: '#/story/' + s.id, terms: [s.tag, s.deck, companyById[s.company].name, companyById[s.company].short] })),
    { kind: 'Awards', title: awardsProgram.title, sub: awardsProgram.kicker, href: '#/awards', terms: ['Awards', 'Achievement Award', ...awardsProgram.honours.flatMap(h => [h.project, h.contractor, h.location, h.year])] }
  ];

  function searchResults() {
    const q = $('#search-input').value.trim().toLowerCase();
    const hits = q
      ? searchEntries.filter(item => q.split(/\s+/).every(word => [item.title, item.sub, ...item.terms].join(' ').toLowerCase().includes(word))).slice(0, 14)
      : searchEntries.slice(0, 6);
    $('#search-results').innerHTML = `<p class="search-summary">${q ? 'Matching results' : 'Featured index'}</p>`
      + (hits.length
        ? hits.map(item => `<a class="search-hit" href="${item.href}"><span><small>${esc(item.kind)}</small><b>${esc(item.title)}</b></span><em>${esc(item.sub)}</em></a>`).join('')
        : '<p class="no-hits">No matches found. Try searching a city, contractor, or sector.</p>');
  }

  function openSearch() {
    dialog.showModal();
    $('#search-input').value = '';
    searchResults();
    $('#search-input').focus();
  }

  const searchToggle = $('.search-toggle');
  if (searchToggle) searchToggle.innerHTML = `${icon('search')}<span>Search</span><kbd class="kbd-hint">/</kbd>`;
  if ($('.close-search')) $('.close-search').innerHTML = icon('close');
  if ($('.search-field-icon')) $('.search-field-icon').innerHTML = icon('search');
  if ($('#search-input')) $('#search-input').addEventListener('input', searchResults);
  if (dialog) {
    dialog.addEventListener('click', e => {
      if (e.target === dialog) {
        const box = dialog.getBoundingClientRect();
        if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) dialog.close();
      }
    });
  }

  document.addEventListener('click', e => {
    const target = e.target.closest('a,button');
    if (!target) return;
    if (target.classList.contains('skip')) { e.preventDefault(); main.focus(); return; }
    if (dialog.open && target.matches('.search-hit')) dialog.close();
    if (target.dataset.save) { setSaved(target.dataset.save); return; }
    if (target.dataset.scrollTo) {
      const dest = document.querySelector(target.dataset.scrollTo);
      if (dest) dest.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    const action = target.dataset.action;
    if (action === 'scroll-content') { location.hash = '#/projects'; return; }
    if (action === 'search') openSearch();
    else if (action === 'close-search') dialog.close();
    else if (action === 'menu') {
      const open = document.body.classList.toggle('menu-open');
      target.setAttribute('aria-expanded', String(open));
      target.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
      target.innerHTML = icon(open ? 'close' : 'menu');
    } else if (action === 'reset-register') {
      registerRegion = 'All regions';
      registerCompany = 'All companies';
      registerSector = 'All sectors';
      registerPhase = 'All statuses';
      registerQuery = '';
      render(false);
      $('#register-search').focus();
    }
    if (target.dataset.companyPhase) {
      companyPortfolioPhase = target.dataset.companyPhase;
      const rawCid = location.hash.replace(/^#\/company\//, '');
      const cid = rawCid === 'clark-asia' ? 'clark-construction' : rawCid;
      const company = companyById[cid];
      if (company && $('#company-portfolio-grid')) {
        $('#company-portfolio-grid').innerHTML = companyPortfolioGrid(company);
        $('#company-portfolio-filters').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === target)));
      }
      return;
    }
    const name = target.dataset.filter, value = target.dataset.value;
    if (name === 'Project sectors') {
      homeSector = value;
      $('#home-cards').innerHTML = homeCards();
      $('#home-filters').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === target)));
    }
    if (name === 'Company regions' || name === 'News types' || name === 'Award honours') {
      if (name === 'Company regions') companyRegion = value;
      else if (name === 'News types') newsType = value;
      else awardFilter = value;
      render(false);
      [...main.querySelectorAll('.chip')].find(b => b.dataset.value === value)?.focus({ preventScroll: true });
    }
    if (target.matches('#primary-nav a') && document.body.classList.contains('menu-open') && target.hash === location.hash) {
      render(false);
    }
  });

  document.addEventListener('change', e => {
    if (e.target.id === 'register-region' || e.target.id === 'register-company' || e.target.id === 'register-sector' || e.target.id === 'register-phase') {
      registerRegion = $('#register-region').value;
      const selectedName = $('#register-company').value;
      const matchedCo = companies.find(c => c.name === selectedName);
      registerCompany = matchedCo ? matchedCo.id : 'All companies';
      registerSector = $('#register-sector').value;
      registerPhase = $('#register-phase').value;
      $('#register-results').innerHTML = registerResults();
    }
  });

  document.addEventListener('input', e => {
    if (e.target.id === 'register-search') {
      registerQuery = e.target.value;
      $('#register-results').innerHTML = registerResults();
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key === '/' && $('.search-toggle') && dialog && !document.querySelector('dialog[open]') && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) {
      e.preventDefault();
      openSearch();
    }
    if (e.key === 'Escape' && document.body.classList.contains('menu-open')) {
      $('.menu-toggle').click();
      $('.menu-toggle').focus();
    }
  });

  let tiltRaf = 0;
  document.addEventListener('pointermove', e => {
    const portal = e.target.closest && e.target.closest('#hero-portal');
    if (!portal) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = portal.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 7;
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * -7;
    cancelAnimationFrame(tiltRaf);
    tiltRaf = requestAnimationFrame(() => {
      portal.style.setProperty('--rx', x.toFixed(2) + 'deg');
      portal.style.setProperty('--ry', y.toFixed(2) + 'deg');
    });
  });

  document.addEventListener('pointerover', e => {
    if (e.target.closest && e.target.closest('#hero-stage')) {
      heroHover = true;
      const stage = $('#hero-stage');
      if (stage) stage.classList.add('is-paused');
    }
  });

  document.addEventListener('pointerout', e => {
    const stage = $('#hero-stage');
    if (stage && (!e.relatedTarget || !stage.contains(e.relatedTarget))) {
      heroHover = false;
      if (!heroPaused) stage.classList.remove('is-paused');
    }
    const portal = $('#hero-portal');
    if (portal && (!e.relatedTarget || !portal.contains(e.relatedTarget))) {
      portal.style.setProperty('--rx', '0deg');
      portal.style.setProperty('--ry', '0deg');
    }
  });

  window.addEventListener('hashchange', () => { if (dialog.open) dialog.close(); render(); });
  window.addEventListener('storage', e => { if (e.key === storageKey || e.key === null) { saved = loadSaved(); render(false); } });
  render(false);
})();
