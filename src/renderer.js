(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.CarArchiveRenderer = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function statusBadgesHtml(entry) {
    var badges = [];
    var chLbl = 'CH ' + String(entry.order).padStart(2, '0');
    badges.push('<span class="badge badge-ch">' + esc(chLbl) + '</span>');

    if (entry.blacklistRank) {
      badges.push('<span class="badge badge-bl">BL ' + esc(entry.blacklistRank) + '</span>');
    }

    if (entry.status === 'bonus') {
      badges.push('<span class="badge badge-bonus">BONUS</span>');
    }

    if (Array.isArray(entry.messages) && entry.messages.some(function (m) { return m && m.image && m.image.src; })) {
      badges.push('<span class="badge badge-media">IMG</span>');
    }

    return badges.join('');
  }

  function renderSidebarEntries(entries, selectedId, readSet) {
    if (!entries.length) {
      return '<div class="empty-state">No chapters available.</div>';
    }
    var out = [];
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      var isSelected = e.id === selectedId;
      var isRead = readSet && readSet.has(e.id);
      var cls = 'entry-item' + (isSelected ? ' is-selected' : '') + (isRead ? ' is-read' : '');
      out.push(
        '<button type="button" class="' + cls + '" data-entry-id="' + esc(e.id) + '" aria-current="' + (isSelected ? 'true' : 'false') + '">' +
          '<div class="entry-item-top">' +
            '<span class="badge-row">' + statusBadgesHtml(e) + '</span>' +
            '<span class="entry-read-dot" title="' + (isRead ? 'Read' : 'Unread') + '"></span>' +
          '</div>' +
          '<div class="entry-item-title">' + esc(e.title) + '</div>' +
        '</button>'
      );
    }
    return out.join('');
  }

  function renderFormattedText(text, boldToken) {
    var raw = String(text || '');
    if (boldToken) {
      var idx = raw.indexOf(boldToken);
      if (idx !== -1) {
        return (
          esc(raw.slice(0, idx)) +
          '<strong class="msg-bold-token">' + esc(raw.slice(idx, idx + boldToken.length)) + '</strong>' +
          esc(raw.slice(idx + boldToken.length))
        );
      }
    }
    return esc(raw);
  }

  function renderMessage(msg, idx, entryId) {
    var msgId = 'msg-' + entryId + '-' + idx;

    if (msg.type === 'server') {
      var srvCls = 'msg-line msg-server' + (msg.strikethrough ? ' is-strikethrough' : '');
      return (
        '<div id="' + esc(msgId) + '" class="' + srvCls + '">' +
          renderFormattedText(msg.text || '', msg.boldToken) +
        '</div>'
      );
    }

    if (msg.type === 'raw') {
      return (
        '<div id="' + esc(msgId) + '" class="msg-line msg-raw">' +
          esc(msg.text || '') +
        '</div>'
      );
    }

    var isGreentext = Boolean(msg.greentext) || (typeof msg.text === 'string' && msg.text.trim().charAt(0) === '>');
    var cls = 'msg-line msg-chat' + (isGreentext ? ' msg-greentext' : '');

    var bodyParts = [];
    if (msg.text) {
      bodyParts.push('<span>' + renderFormattedText(msg.text, msg.boldToken) + '</span>');
    }
    if (msg.image && msg.image.src) {
      var cap = msg.image.alt || 'Inline attachment';
      bodyParts.push(
        '<div class="inline-media-wrap">' +
          '<button type="button" class="inline-media-btn" data-lightbox-src="' + esc(msg.image.src) + '" data-lightbox-caption="' + esc(cap) + '">' +
            '<img class="inline-media-img" src="' + esc(msg.image.src) + '" alt="' + esc(cap) + '" loading="lazy" />' +
          '</button>' +
          '<div class="inline-media-caption">' + esc(cap) + '</div>' +
        '</div>'
      );
    }

    return (
      '<div id="' + esc(msgId) + '" class="' + cls + '">' +
        '<span class="msg-handle">&lt;' + esc(msg.handle || '') + '&gt;:</span>' +
        '<div class="msg-body">' + bodyParts.join('') + '</div>' +
      '</div>'
    );
  }

  function renderTerminalCard(entry) {
    var netHeader = entry.networkHeader || '77Car/Chat';
    var channel = entry.channel || '/car/-streetracers';
    var lines = [];
    var msgs = Array.isArray(entry.messages) ? entry.messages : [];
    for (var i = 0; i < msgs.length; i++) {
      lines.push(renderMessage(msgs[i], i, entry.id));
    }

    var is2020 = /^20Net/i.test(netHeader);
    return (
      '<div class="terminal-outer' + (is2020 ? ' is-2020' : '') + '">' +
        '<div class="terminal-inner">' +
          '<div class="terminal-header">' +
            '<div class="terminal-net-title">' + esc(netHeader) + '</div>' +
            '<hr class="terminal-divider" />' +
            (channel ? '<div class="terminal-channel">' + esc(channel) + '</div>' : '') +
          '</div>' +
          '<div class="chat-log">' + lines.join('') + '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderEntryBlock(entry) {
    var beforeNote = entry.authorNotes && entry.authorNotes.before
      ? '<div class="author-note"><div class="author-note-label">Chapter Note</div><div>' + esc(entry.authorNotes.before) + '</div></div>'
      : '';
    var afterNote = entry.authorNotes && entry.authorNotes.after
      ? '<div class="author-note"><div class="author-note-label">End Note</div><div>' + esc(entry.authorNotes.after) + '</div></div>'
      : '';

    return (
      '<article class="entry-view" data-rendered-entry="' + esc(entry.id) + '">' +
        '<div class="entry-meta-bar">' +
          '<div>' +
            '<h2 class="entry-heading">' + esc(entry.title) + '</h2>' +
            '<div class="entry-sub">' + esc(entry.networkHeader || '77Car/Chat') + ' · ' + esc(entry.channel || '/car/-streetracers') + '</div>' +
          '</div>' +
          '<div class="badge-row">' + statusBadgesHtml(entry) + '</div>' +
        '</div>' +
        beforeNote +
        renderTerminalCard(entry) +
        afterNote +
      '</article>'
    );
  }

  return {
    renderSidebarEntries: renderSidebarEntries,
    renderTerminalCard: renderTerminalCard,
    renderEntryBlock: renderEntryBlock
  };
});
