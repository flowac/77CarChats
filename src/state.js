(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.CarArchiveState = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  var STORAGE_KEY = '77car_archive_state_v1';

  var DEFAULT_STATE = {
    theme: 'classic',
    readIds: []
  };

  function parseHash(hashStr) {
    if (!hashStr || typeof hashStr !== 'string') {
      return { entryId: null };
    }
    var cleaned = hashStr.replace(/^#/, '').trim();
    if (!cleaned || !/^[A-Za-z0-9_-]+$/.test(cleaned)) {
      return { entryId: null };
    }
    return { entryId: cleaned };
  }

  function serializeHash(entryId) {
    return entryId ? '#' + entryId : '';
  }

  function getAdjacentEntryId(entries, currentEntryId, delta) {
    if (!Array.isArray(entries) || !entries.length) return null;
    var idx = -1;
    for (var i = 0; i < entries.length; i++) {
      if (entries[i] && entries[i].id === currentEntryId) {
        idx = i;
        break;
      }
    }
    if (idx === -1) {
      return delta >= 0 ? entries[0].id : entries[entries.length - 1].id;
    }
    var nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= entries.length) return null;
    return entries[nextIdx].id;
  }

  function markRead(readIds, entryId) {
    var list = Array.isArray(readIds) ? readIds.slice() : [];
    if (entryId && list.indexOf(entryId) === -1) {
      list.push(entryId);
    }
    return list;
  }

  function loadState(storage, key) {
    var k = key || STORAGE_KEY;
    var base = { theme: DEFAULT_STATE.theme, readIds: [] };
    if (!storage || typeof storage.getItem !== 'function') return base;
    try {
      var raw = storage.getItem(k);
      if (!raw) return base;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return base;
      return {
        theme: ['classic', 'light'].indexOf(parsed.theme) !== -1 ? parsed.theme : base.theme,
        readIds: Array.isArray(parsed.readIds) ? parsed.readIds.filter(function (x) { return typeof x === 'string'; }) : []
      };
    } catch (_err) {
      return base;
    }
  }

  function saveState(storage, state, key) {
    var k = key || STORAGE_KEY;
    if (!storage || typeof storage.setItem !== 'function' || !state) return false;
    try {
      storage.setItem(k, JSON.stringify({
        theme: state.theme === 'light' ? 'light' : 'classic',
        readIds: Array.isArray(state.readIds) ? state.readIds : []
      }));
      return true;
    } catch (_err) {
      return false;
    }
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    DEFAULT_STATE: DEFAULT_STATE,
    parseHash: parseHash,
    serializeHash: serializeHash,
    getAdjacentEntryId: getAdjacentEntryId,
    markRead: markRead,
    loadState: loadState,
    saveState: saveState
  };
});
