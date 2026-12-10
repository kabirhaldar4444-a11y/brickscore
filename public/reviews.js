const readerReviews = (function () {
  const names = {
    customer: Object.fromEntries(portfolioProjects.map(p => [p.id, p.name])),
    employee: Object.fromEntries(companies.map(c => [c.id, c.name]))
  };
  const metaByKey = {
    customer: Object.fromEntries(portfolioProjects.map(p => [p.id, { label: p.name, sub: `${p.companyShort} · ${p.location}`, flag: p.flag || '' }])),
    employee: Object.fromEntries(companies.map(c => [c.id, { label: c.name, sub: `${c.country} · ${c.region}`, flag: c.flag || '' }]))
  };
  const titles = {
    all: 'All project & workforce reviews',
    customer: 'Client & commuter perspectives',
    employee: 'Engineering & workforce reviews'
  };
  const escape = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const option = (value, label, active) => `<option value="${escape(value)}" ${active ? 'selected' : ''}>${escape(label)}</option>`;
  let activeRequest = 0;
  let latest = null;
  let currentPage = 1;
  let selectedRating = '';
  let activeDialog = null;

  function signIn() {
    return `<a class="dark-btn" href="/signin-with-chatgpt?return_to=${encodeURIComponent(location.pathname + location.search + location.hash)}" target="_top">Sign in to contribute</a>`;
  }

  function strip(kind, subject = '') {
    const desc = kind === 'employee'
      ? 'Candid workplace feedback from engineers and staff at ' + escape(names.employee[subject] || 'covered contractors') + '.'
      : (kind === 'all'
        ? 'Combined operational project reviews and engineering workforce perspectives worldwide.'
        : 'Firsthand operational and user feedback from project stakeholders and passengers.');
    return `<section class="reader-panel" data-kind="${kind}" data-subject="${escape(subject)}">
      <div class="reader-head">
        <div>
          <p class="eyebrow"><i></i>Community desk</p>
          <h2>${titles[kind] || titles.all}</h2>
          <p>${desc}</p>
        </div>
        <div class="review-action"></div>
      </div>
      <div class="review-content" aria-live="polite">Loading community feedback…</div>
    </section>`;
  }

  function hub(kind = 'all', subject = '') {
    selectedRating = '';
    if (kind !== 'customer' && kind !== 'employee') kind = 'all';
    if (kind === 'all' || !Object.hasOwn(names[kind], subject)) {
      if (kind === 'all') subject = '';
      else subject = '';
    }
    const selectedVal = subject && kind !== 'all' ? `${kind}:${subject}` : '';
    return `<div class="reviews-hero-banner compact-reviews-banner">
        <div class="reviews-banner-row">
          <div class="page-lead">
            <p class="eyebrow"><i></i>Global feedback index</p>
            <h1>Reviews</h1>
            <div class="chips reviews-kind-chips" role="navigation" aria-label="Review categories">
              <a class="chip" href="#/reviews" aria-pressed="${kind === 'all' && !subject}">All reviews</a>
              <a class="chip" href="#/reviews/customer" aria-pressed="${kind === 'customer' && !subject}">Project reviews</a>
              <a class="chip" href="#/reviews/employee" aria-pressed="${kind === 'employee' && !subject}">Workforce reviews</a>
            </div>
          </div>
          <div class="community-filters">
            <label class="select-label">
              <span>Filter by project or contractor</span>
              <select id="review-subject-filter">
                ${option('', 'All projects & contractors', !selectedVal)}
                <optgroup label="Projects">
                  ${Object.entries(names.customer).map(([id, name]) => option('customer:' + id, name, selectedVal === 'customer:' + id)).join('')}
                </optgroup>
                <optgroup label="Contractors">
                  ${Object.entries(names.employee).map(([id, name]) => option('employee:' + id, name, selectedVal === 'employee:' + id)).join('')}
                </optgroup>
              </select>
            </label>
          </div>
        </div>
      </div>
      ${strip(kind, subject)}`;
  }

  async function fetchList(kind, subject, page = 1, rating = '') {
    const query = new URLSearchParams({ kind, subject, page: String(page) });
    if (rating) query.set('rating', rating);
    const response = await fetch('/api/reviews?' + query, { cache: 'no-store' });
    if (!response.ok) throw new Error('Community reviews could not be loaded.');
    return response.json();
  }

  const ratingMeta = {
    1: { emoji: '😞', label: 'Poor' },
    2: { emoji: '😕', label: 'Mixed' },
    3: { emoji: '🙂', label: 'Solid' },
    4: { emoji: '😊', label: 'Strong' },
    5: { emoji: '🤩', label: 'Standout' }
  };
  const ratingInfo = r => ratingMeta[Math.min(5, Math.max(1, Math.round(Number(r) || 3)))] || ratingMeta[3];
  const initials = name => {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'SR';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };
  const splitAuthor = (displayName, fallback) => {
    const raw = String(displayName || '').trim();
    if (!raw) return { author: fallback, loc: '' };
    const idx = raw.indexOf(' · ');
    if (idx === -1) return { author: raw, loc: '' };
    return { author: raw.slice(0, idx), loc: raw.slice(idx + 3) };
  };

  function reviewCard(item) {
    const fallbackAuthor = item.kind === 'customer' ? 'Project stakeholder' : 'Contractor staff';
    const { author, loc } = splitAuthor(item.displayName, fallbackAuthor);
    const meta = metaByKey[item.kind]?.[item.subject] || { label: names[item.kind][item.subject] || item.subject, sub: '', flag: '' };
    const targetHref = `#/${item.kind === 'employee' ? 'company' : 'project'}/${escape(item.subject)}`;
    const kindLabel = item.kind === 'employee' ? 'Workforce' : 'Project';
    return `<article class="reader-card tier-${item.rating}">
      <div class="review-topline">
        <div class="review-author-wrap">
          <span class="review-avatar" aria-hidden="true">${escape(initials(author))}</span>
          <div class="review-author-info">
            <strong>${escape(author)}</strong>
            ${loc ? `<small>${escape(loc)}</small>` : ''}
          </div>
        </div>
        <span class="review-score-pill" aria-label="Rated ${item.rating} out of 5">
          <span class="score-emoji" aria-hidden="true">${ratingInfo(item.rating).emoji}</span>
          <b>${item.rating}.0</b>
        </span>
      </div>
      <p class="review-text">${escape(item.body)}</p>
      <div class="review-card-foot">
        <a class="review-subject-pill" href="${targetHref}">
          <span>${meta.flag ? escape(meta.flag) + ' ' : ''}${escape(meta.label)}</span>
          ${meta.sub ? `<small>${escape(meta.sub)}</small>` : ''}
        </a>
        <div class="review-foot-actions">
          <span class="review-kind-pill ${item.kind}">${kindLabel}</span>
          ${item.mine ? `<button class="inline-link review-edit" data-edit-review="${escape(item.kind + ':' + item.subject)}">Update</button>` : ''}
        </div>
      </div>
    </article>`;
  }

  async function load(page = 1) {
    const token = ++activeRequest;
    const panel = document.querySelector('.reader-panel');
    latest = null;
    if (!panel) return;
    currentPage = page;
    const { kind, subject } = panel.dataset;
    const content = panel.querySelector('.review-content');
    const action = panel.querySelector('.review-action');
    content.setAttribute('aria-busy', 'true');
    try {
      const data = await fetchList(kind, subject, page, selectedRating);
      if (token !== activeRequest || !panel.isConnected) return;
      latest = data;
      action.innerHTML = data.signedIn
        ? `<button class="dark-btn" data-review-action="write">${data.myReview ? 'Update your review' : 'Share a review'}</button>`
        : signIn();
      if (!data.total) {
        const prompt = subject
          ? 'Be the first reader to record an experience here.'
          : 'Select a specific ' + (kind === 'customer' ? 'project' : 'contractor') + ' above to contribute.';
        content.innerHTML = `<div class="review-empty">
          <span class="empty-stars" aria-hidden="true">💬</span>
          <div>
            <strong>No ${kind} reviews recorded yet</strong>
            <p>${prompt}</p>
          </div>
        </div>`;
      } else {
        const shownTotal = Number(data.filteredTotal ?? data.total);
        const last = Math.max(1, Math.ceil(shownTotal / data.size));
        const breakdown = data.breakdown || {};
        const ratingChips = [5, 4, 3, 2, 1]
          .filter(star => Number(breakdown[star] || 0) > 0 || String(star) === selectedRating)
          .map(star => `<button type="button" class="chip" data-review-rating="${star}" aria-pressed="${selectedRating === String(star)}">${ratingInfo(star).emoji} ${ratingInfo(star).label}</button>`)
          .join('');
        const summaryBar = `<div class="review-summary-bar">
          <span class="review-filter-label">Filter by rating</span>
          <div class="chips review-rating-chips" role="group" aria-label="Filter by rating">
            <button type="button" class="chip" data-review-rating="" aria-pressed="${selectedRating === ''}">All ratings</button>
            ${ratingChips}
          </div>
        </div>`;
        content.innerHTML = `${summaryBar}${data.items.length
            ? `<div class="reader-grid">${data.items.map(reviewCard).join('')}</div>`
            : '<div class="review-empty"><div><strong>No submissions found</strong><p>No reviews match the selected rating filter.</p></div></div>'}
          ${last > 1 ? `<div class="pagination">
            ${page > 1 ? '<button class="chip" data-review-action="previous">Previous</button>' : ''}
            ${page < last ? '<button class="chip" data-review-action="next">Next</button>' : ''}
          </div>` : ''}`;
      }
    } catch {
      if (token !== activeRequest || !panel.isConnected) return;
      action.innerHTML = '';
      content.innerHTML = '<div class="review-empty"><p>Unable to load community reviews right now.</p><button class="inline-link" data-review-action="retry">Retry</button></div>';
    } finally {
      content.removeAttribute('aria-busy');
    }
  }

  function closeForm() {
    if (activeDialog?.open) activeDialog.close();
  }

  async function edit(subjectOverride = '') {
    if (activeDialog?.open || !latest) return;
    const panel = document.querySelector('.reader-panel');
    if (!panel) return;
    const { kind, subject } = panel.dataset;
    let initial = '';
    if (subjectOverride && subjectOverride.includes(':')) initial = subjectOverride;
    else if (subjectOverride && kind !== 'all') initial = `${kind}:${subjectOverride}`;
    else if (subject && kind !== 'all') initial = `${kind}:${subject}`;
    const isMerged = kind === 'all';
    const itemName = isMerged ? 'Project or Contractor' : (kind === 'employee' ? 'Contractor' : 'Project');
    const selectMarkup = isMerged
      ? `${option('', 'Select a project or contractor', !initial)}
         <optgroup label="Projects">${Object.entries(names.customer).map(([k, name]) => option('customer:' + k, name, initial === 'customer:' + k)).join('')}</optgroup>
         <optgroup label="Contractors">${Object.entries(names.employee).map(([k, name]) => option('employee:' + k, name, initial === 'employee:' + k)).join('')}</optgroup>`
      : `${option('', 'Select a ' + itemName.toLowerCase(), !initial)}
         ${Object.entries(names[kind]).map(([k, name]) => option(`${kind}:${k}`, name, initial === `${kind}:${k}`)).join('')}`;
    const d = document.createElement('dialog');
    d.className = 'search-dialog review-dialog';
    d.setAttribute('aria-labelledby', 'write-review-title');
    d.innerHTML = `<div class="dialog-head">
        <div>
          <p class="dialog-kicker">Community submission</p>
          <h2 id="write-review-title">${isMerged ? 'Community review' : (kind === 'employee' ? 'Workforce review' : 'Project review')}</h2>
        </div>
        <button class="icon-button" type="button" data-review-action="close" aria-label="Close review form">✕</button>
      </div>
      <form>
        <label class="form-label">${itemName}
          <select name="subject" required>${selectMarkup}</select>
        </label>
        <fieldset class="rating-field">
          <legend>Overall rating</legend>
          <div class="rate-options">
            ${[1, 2, 3, 4, 5].map(n => `<label title="${ratingInfo(n).label}"><input type="radio" name="rating" value="${n}" required><span><b aria-hidden="true">${ratingInfo(n).emoji}</b> ${n}</span></label>`).join('')}
          </div>
        </fieldset>
        <label class="form-label">Display name <small>(optional)</small>
          <input name="displayName" maxlength="60" placeholder="${kind === 'employee' ? 'e.g. Site Engineer' : 'e.g. Daily Commuter'}" autocomplete="off">
        </label>
        <label class="form-label">Your perspective
          <textarea name="body" minlength="10" maxlength="2000" rows="4" required placeholder="${kind === 'employee' ? 'Share thoughts on engineering standards, delivery culture, or management…' : 'Describe how this infrastructure performs in daily service…'}"></textarea>
        </label>
        <p class="form-note">Published reviews display your rating, commentary, and optional display name publicly. Affiliation is self-reported.</p>
        <p class="review-error" role="status"></p>
        <div class="form-actions">
          <button type="submit" class="dark-btn">Publish review</button>
          <button type="button" class="inline-link remove-review" hidden>Delete review</button>
        </div>
      </form>`;
    document.body.append(d);
    activeDialog = d;
    const form = d.querySelector('form');
    const submit = form.querySelector('[type=submit]');
    const remove = form.querySelector('.remove-review');
    const status = form.querySelector('.review-error');
    const controls = ['rating', 'displayName', 'body'];
    let revision = 0;
    let pending = false;

    const enableFields = enabled => {
      for (const name of controls) form.querySelectorAll(`[name="${name}"]`).forEach(el => { el.disabled = !enabled; });
      submit.disabled = !enabled;
    };

    const parseTarget = raw => {
      const idx = String(raw || '').indexOf(':');
      if (idx === -1) return { targetKind: kind, targetSubject: raw };
      return { targetKind: raw.slice(0, idx), targetSubject: raw.slice(idx + 1) };
    };

    async function selectSubject() {
      const version = ++revision;
      const { targetKind, targetSubject } = parseTarget(form.elements.subject.value);
      form.querySelectorAll('[name=rating]').forEach(el => { el.checked = false; });
      form.elements.displayName.value = '';
      form.elements.body.value = '';
      submit.textContent = 'Publish review';
      remove.hidden = true;
      status.textContent = '';
      enableFields(false);
      if (!targetSubject) return;
      try {
        const data = await fetchList(targetKind, targetSubject);
        if (version !== revision || !d.open) return;
        if (!data.signedIn) { status.innerHTML = signIn(); return; }
        if (data.myReview) {
          const item = data.myReview;
          form.querySelector(`[name=rating][value="${item.rating}"]`).checked = true;
          form.elements.body.value = item.body;
          form.elements.displayName.value = item.displayName;
          submit.textContent = 'Save updates';
          remove.hidden = false;
        }
        enableFields(true);
      } catch {
        if (version === revision) status.innerHTML = 'Unable to retrieve your previous entry. <button type="button" class="inline-link retry-subject">Retry</button>';
      }
    }

    async function save(removing) {
      if (pending) return;
      if (removing && !window.confirm('Delete your published review permanently?')) return;
      const data = new FormData(form);
      if (!removing && String(data.get('body') || '').trim().length < 10) {
        status.textContent = 'Please write at least 10 characters sharing your experience.';
        return;
      }
      const { targetKind, targetSubject } = parseTarget(data.get('subject'));
      const value = {
        kind: targetKind,
        subject: targetSubject,
        rating: Number(data.get('rating')),
        displayName: data.get('displayName') || '',
        body: data.get('body') || ''
      };
      pending = true;
      submit.disabled = true;
      remove.disabled = true;
      form.elements.subject.disabled = true;
      status.textContent = removing ? 'Deleting…' : 'Publishing…';
      try {
        const response = await fetch('/api/reviews', {
          method: removing ? 'DELETE' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(value)
        });
        if (!response.ok) {
          const result = await response.json();
          if (response.status === 401) { status.innerHTML = signIn(); return; }
          throw new Error(result.error || 'Please try again.');
        }
        closeForm();
        await load();
        const toast = document.querySelector('#toast');
        toast.textContent = removing ? 'Review deleted' : 'Review published';
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 2200);
      } catch (e) {
        status.textContent = e.message || 'Could not save review. Please try again.';
      } finally {
        pending = false;
        submit.disabled = false;
        remove.disabled = false;
        form.elements.subject.disabled = false;
      }
    }

    d.addEventListener('close', () => { d.remove(); if (activeDialog === d) activeDialog = null; }, { once: true });
    form.elements.subject.addEventListener('change', selectSubject);
    form.addEventListener('submit', e => { e.preventDefault(); save(false); });
    remove.addEventListener('click', () => save(true));
    d.addEventListener('click', e => { if (e.target.closest('.retry-subject')) selectSubject(); });
    d.showModal();
    selectSubject();
  }

  document.addEventListener('click', event => {
    const btn = event.target.closest('button');
    if (!btn) return;
    if (btn.dataset.reviewRating !== undefined) {
      selectedRating = btn.dataset.reviewRating;
      load(1);
      return;
    }
    if (btn.dataset.editReview) { edit(btn.dataset.editReview); return; }
    switch (btn.dataset.reviewAction) {
      case 'close': closeForm(); break;
      case 'write': edit(); break;
      case 'next': load(currentPage + 1); break;
      case 'previous': load(Math.max(1, currentPage - 1)); break;
      case 'retry': load(currentPage);
    }
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'review-subject-filter') {
      const val = e.target.value;
      if (!val) {
        location.hash = '/reviews';
        return;
      }
      const idx = val.indexOf(':');
      if (idx !== -1) {
        location.hash = '/reviews/' + val.slice(0, idx) + '/' + val.slice(idx + 1);
      }
    }
  });
  window.addEventListener('hashchange', closeForm);
  return { strip, hub, load };
})();
