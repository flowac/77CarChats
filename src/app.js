(function () {
  'use strict';

  var ARCHIVE = window.ARCHIVE;
  var State = window.CarArchiveState;
  var Renderer = window.CarArchiveRenderer;

  if (!ARCHIVE || !State || !Renderer) {
    console.error('77Car/Chat Archive modules failed to initialize.');
    return;
  }

  var entries = ARCHIVE.entries.slice().sort(function (a, b) {
    return (a.order || 0) - (b.order || 0);
  });

  var els = {
    body: document.body,
    sidebar: document.getElementById('sidebar'),
    sidebarToggle: document.getElementById('btn-sidebar'),
    btnTheme: document.getElementById('btn-theme'),
    drawerBackdrop: document.getElementById('drawer-backdrop'),
    entryList: document.getElementById('entry-list'),
    entryCount: document.getElementById('entry-count'),
    stage: document.getElementById('stage'),
    btnPrev: document.getElementById('btn-prev'),
    btnNext: document.getElementById('btn-next'),
    navInfo: document.getElementById('nav-info'),
    modalLightbox: document.getElementById('modal-lightbox'),
    lightboxImg: document.getElementById('lightbox-img'),
    lightboxCaption: document.getElementById('lightbox-caption')
  };

  var appState = State.loadState(window.localStorage);
  var currentEntryId = entries.length ? entries[0].id : null;
  var sidebarCollapsedDesktop = false;
  var mobileDrawerOpen = false;

  function isMobile() {
    return window.innerWidth <= 860;
  }

  function findEntryById(id) {
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].id === id) return entries[i];
    }
    return null;
  }

  function applyTheme() {
    var isLight = appState.theme === 'light';
    els.body.setAttribute('data-theme', isLight ? 'light' : 'classic');
    if (els.btnTheme) {
      els.btnTheme.textContent = isLight ? 'Dark' : 'Light';
      els.btnTheme.setAttribute('aria-pressed', isLight ? 'true' : 'false');
      els.btnTheme.classList.toggle('is-active', isLight);
    }
  }

  function syncSidebarVisibility() {
    if (isMobile()) {
      els.sidebar.classList.remove('is-collapsed');
      els.sidebar.classList.toggle('is-open-mobile', mobileDrawerOpen);
      els.drawerBackdrop.classList.toggle('is-visible', mobileDrawerOpen);
    } else {
      els.sidebar.classList.remove('is-open-mobile');
      els.drawerBackdrop.classList.remove('is-visible');
      els.sidebar.classList.toggle('is-collapsed', sidebarCollapsedDesktop);
    }
  }

  function updateHash(entryId) {
    var nextHash = State.serializeHash(entryId);
    if (window.location.hash !== nextHash) {
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', nextHash);
      } else {
        window.location.hash = nextHash;
      }
    }
  }

  function selectEntry(entryId, shouldScroll, ensureActiveVisible) {
    var entry = findEntryById(entryId);
    if (!entry) return;
    currentEntryId = entry.id;
    appState.readIds = State.markRead(appState.readIds, entry.id);
    State.saveState(window.localStorage, appState);
    updateHash(entry.id);

    if (isMobile() && mobileDrawerOpen) {
      mobileDrawerOpen = false;
      syncSidebarVisibility();
    }

    render(Boolean(ensureActiveVisible));

    if (shouldScroll && els.stage) {
      els.stage.scrollTop = 0;
    }
    if (els.stage && typeof els.stage.focus === 'function') {
      els.stage.focus({ preventScroll: true });
    }
  }

  function render(ensureActiveVisible) {
    applyTheme();
    syncSidebarVisibility();

    var activeEntry = findEntryById(currentEntryId) || entries[0] || null;
    if (activeEntry) {
      currentEntryId = activeEntry.id;
      appState.readIds = State.markRead(appState.readIds, activeEntry.id);
      State.saveState(window.localStorage, appState);
    }

    var readSet = new Set(appState.readIds);
    var prevSidebarScroll = els.entryList.scrollTop;
    els.entryCount.textContent = String(entries.length);
    els.entryList.innerHTML = Renderer.renderSidebarEntries(entries, currentEntryId, readSet);
    els.entryList.scrollTop = prevSidebarScroll;
    if (ensureActiveVisible) {
      var activeBtn = els.entryList.querySelector('.entry-item.is-selected');
      if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
        activeBtn.scrollIntoView({ block: 'nearest' });
      }
    }
    els.stage.innerHTML = activeEntry
      ? Renderer.renderEntryBlock(activeEntry)
      : '<div class="empty-state">No chapters available.</div>';

    if (!activeEntry) {
      els.btnPrev.disabled = true;
      els.btnNext.disabled = true;
      els.navInfo.textContent = '0 CHAPTERS';
      return;
    }

    var prevId = State.getAdjacentEntryId(entries, activeEntry.id, -1);
    var nextId = State.getAdjacentEntryId(entries, activeEntry.id, 1);
    var idx = entries.findIndex(function (e) { return e.id === activeEntry.id; });
    els.btnPrev.disabled = !prevId;
    els.btnNext.disabled = !nextId;
    els.navInfo.textContent = (idx + 1) + ' / ' + entries.length + ' · ' + activeEntry.title;
  }

  function openLightbox(src, caption) {
    if (!els.modalLightbox || !els.lightboxImg) return;
    els.lightboxImg.src = src;
    els.lightboxImg.alt = caption || '';
    if (els.lightboxCaption) els.lightboxCaption.textContent = caption || '';
    els.modalLightbox.hidden = false;
  }

  function closeLightbox() {
    if (!els.modalLightbox) return;
    els.modalLightbox.hidden = true;
  }

  function navigateDelta(delta) {
    var targetId = State.getAdjacentEntryId(entries, currentEntryId, delta);
    if (targetId) {
      selectEntry(targetId, true, true);
    }
  }

  els.sidebarToggle.addEventListener('click', function () {
    if (isMobile()) {
      mobileDrawerOpen = !mobileDrawerOpen;
    } else {
      sidebarCollapsedDesktop = !sidebarCollapsedDesktop;
    }
    syncSidebarVisibility();
  });

  els.drawerBackdrop.addEventListener('click', function () {
    mobileDrawerOpen = false;
    syncSidebarVisibility();
  });

  els.entryList.addEventListener('click', function (ev) {
    var btn = ev.target.closest('[data-entry-id]');
    if (!btn) return;
    selectEntry(btn.getAttribute('data-entry-id'), true, false);
  });

  els.stage.addEventListener('click', function (ev) {
    var lbBtn = ev.target.closest('[data-lightbox-src]');
    if (lbBtn) {
      openLightbox(lbBtn.getAttribute('data-lightbox-src'), lbBtn.getAttribute('data-lightbox-caption'));
    }
  });

  if (els.modalLightbox) {
    els.modalLightbox.addEventListener('click', function (ev) {
      if (ev.target === els.modalLightbox || ev.target.closest('[data-close-modal]')) {
        closeLightbox();
      }
    });
  }

  els.btnPrev.addEventListener('click', function () { navigateDelta(-1); });
  els.btnNext.addEventListener('click', function () { navigateDelta(1); });

  if (els.btnTheme) {
    els.btnTheme.addEventListener('click', function () {
      appState.theme = appState.theme === 'light' ? 'classic' : 'light';
      State.saveState(window.localStorage, appState);
      applyTheme();
    });
  }

  window.addEventListener('resize', syncSidebarVisibility);

  window.addEventListener('hashchange', function () {
    var parsed = State.parseHash(window.location.hash);
    if (parsed.entryId && findEntryById(parsed.entryId)) {
      selectEntry(parsed.entryId, true, true);
    }
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') {
      closeLightbox();
    } else if (ev.key === 'ArrowLeft' || ev.key === 'k') {
      ev.preventDefault();
      navigateDelta(-1);
    } else if (ev.key === 'ArrowRight' || ev.key === 'j') {
      ev.preventDefault();
      navigateDelta(1);
    }
  });

  var initialHash = State.parseHash(window.location.hash);
  if (initialHash.entryId && findEntryById(initialHash.entryId)) {
    currentEntryId = initialHash.entryId;
  }

  render(true);
  if (els.stage && typeof els.stage.focus === 'function') {
    els.stage.focus({ preventScroll: true });
  }
})();
