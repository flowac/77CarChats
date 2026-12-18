#!/usr/bin/env python3
"""
Unified standalone HTML builder for this repository.
Reads data/archive.js, styles/terminal.css, and src/{state,renderer,app}.js
and generates BOTH 100% standalone offline HTML files:
  - index.html (two-pane interactive reader with top-right white-bg Light/Dark toggle)
  - 77CarArchives.complete.html (single-file AO3-style HTML-text edition with sticky top-right Light/Dark toggle)
"""

import base64
import copy
import html
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_INDEX = ROOT / "index.html"
OUT_COMPLETE = ROOT / "77CarArchives.complete.html"
_DATA_URI_CACHE = {}


def to_data_uri(rel_src: str) -> str:
    if rel_src in _DATA_URI_CACHE:
        return _DATA_URI_CACHE[rel_src]
    p = ROOT / rel_src
    raw = p.read_bytes()
    ext = p.suffix.lower()
    mime = "image/jpeg" if ext in (".jpg", ".jpeg") else "image/png"
    uri = f"data:{mime};base64,{base64.b64encode(raw).decode('ascii')}"
    _DATA_URI_CACHE[rel_src] = uri
    return uri


def inline_archive_media(archive: dict) -> dict:
    data = copy.deepcopy(archive)
    for entry in data.get("entries", []):
        for msg in entry.get("messages", []):
            img = msg.get("image")
            if img and img.get("src") and not str(img["src"]).startswith("data:"):
                img["src"] = to_data_uri(img["src"])
    return data

COMPLETE_THEME_SCRIPT = """(function () {
  'use strict';
  var KEY = '77car_complete_theme_v1';
  var btn = document.getElementById('btn-theme');
  var theme = 'classic';
  try {
    if (window.localStorage && window.localStorage.getItem(KEY) === 'light') {
      theme = 'light';
    }
  } catch (_e) {}

  function apply() {
    var isLight = theme === 'light';
    document.body.setAttribute('data-theme', isLight ? 'light' : 'classic');
    if (btn) {
      btn.textContent = isLight ? 'Dark' : 'Light';
      btn.setAttribute('aria-pressed', isLight ? 'true' : 'false');
    }
  }

  if (btn) {
    btn.addEventListener('click', function () {
      theme = theme === 'light' ? 'classic' : 'light';
      try {
        if (window.localStorage) window.localStorage.setItem(KEY, theme);
      } catch (_e) {}
      apply();
    });
  }

  apply();
})();"""


def load_archive() -> dict:
    raw = subprocess.check_output(
        ["node", "-e", "const a = require('./data/archive.js'); process.stdout.write(JSON.stringify(a));"],
        cwd=str(ROOT),
    )
    return json.loads(raw.decode("utf-8"))


def esc(s) -> str:
    return html.escape(str(s or ""), quote=True)


def escape_inline_style(css: str) -> str:
    return re.sub(r"</style", r"<\/style", css, flags=re.IGNORECASE)


def escape_inline_script(js: str) -> str:
    return re.sub(r"</script", r"<\/script", js, flags=re.IGNORECASE)


def build_index_html(archive: dict) -> str:
    css = escape_inline_style((ROOT / "styles" / "terminal.css").read_text(encoding="utf-8"))
    state_js = escape_inline_script((ROOT / "src" / "state.js").read_text(encoding="utf-8"))
    renderer_js = escape_inline_script((ROOT / "src" / "renderer.js").read_text(encoding="utf-8"))
    app_js = escape_inline_script((ROOT / "src" / "app.js").read_text(encoding="utf-8"))
    archive_inlined = inline_archive_media(archive)
    archive_json = json.dumps(archive_inlined, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>77Car/Chat — /car/-streetracers Complete Archive</title>
  <style type="text/css">
{css}
  </style>
</head>
<body>
  <div id="drawer-backdrop" class="drawer-backdrop"></div>

  <div class="app-shell">
    <aside id="sidebar" class="sidebar" aria-label="Chapters">
      <div class="sidebar-header">
        <span>Chapters</span>
        <span id="entry-count">0</span>
      </div>
      <nav id="entry-list" class="entry-list" aria-label="Chat log chapters"></nav>
    </aside>

    <div class="main-column">
      <header class="topbar" role="banner">
        <button type="button" id="btn-sidebar" class="btn btn-icon" aria-label="Toggle chapter list" title="Toggle chapter list">&#9776;</button>
        <div class="brand">
          <span>77Car/Chat</span>
          <span class="brand-sub">// /car/-streetracers</span>
        </div>
        <button type="button" id="btn-theme" class="btn topbar-theme-btn" aria-pressed="false" title="Toggle white background / black text">Light</button>
      </header>

      <main id="stage" class="stage" role="main" tabindex="-1"></main>

      <footer id="bottom-nav" class="bottom-nav" role="contentinfo">
        <button type="button" id="btn-prev" class="btn">&larr; Prev</button>
        <div id="nav-info" class="bottom-nav-info">Loading archive...</div>
        <button type="button" id="btn-next" class="btn">Next &rarr;</button>
      </footer>
    </div>
  </div>

  <!-- Inline Image Lightbox -->
  <div id="modal-lightbox" class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Image viewer" hidden>
    <div class="modal-box lightbox-box">
      <div class="modal-header">
        <h3 class="modal-title">Media Inspector</h3>
        <button type="button" class="btn" data-close-modal>Close [Esc]</button>
      </div>
      <div class="modal-body">
        <img id="lightbox-img" class="lightbox-img" alt="" />
        <div id="lightbox-caption" class="lightbox-caption"></div>
      </div>
    </div>
  </div>

  <script>
window.ARCHIVE = {archive_json};
  </script>
  <script>
{state_js}
  </script>
  <script>
{renderer_js}
  </script>
  <script>
{app_js}
  </script>
</body>
</html>
"""


def format_text_with_bold(text, bold_token=None):
    raw = str(text or "")
    if bold_token and bold_token in raw:
        idx = raw.index(bold_token)
        return f'{esc(raw[:idx])}<strong class="msg-bold-token">{esc(raw[idx:idx + len(bold_token)])}</strong>{esc(raw[idx + len(bold_token):])}'
    return esc(raw)


def render_message_html(msg):
    mtype = msg.get("type", "chat")
    text = msg.get("text") or ""

    if mtype == "server":
        cls = "msg-line msg-server" + (" is-strikethrough" if msg.get("strikethrough") else "")
        return f'        <div class="{cls}">{format_text_with_bold(text, msg.get("boldToken"))}</div>'

    if mtype == "raw":
        return f'        <div class="msg-line msg-raw">{esc(text)}</div>'

    handle = msg.get("handle") or ""
    is_green = bool(msg.get("greentext")) or text.lstrip().startswith(">")
    cls = "msg-line msg-chat" + (" msg-greentext" if is_green else "")

    body_parts = []
    if text:
        body_parts.append(f'<span>{format_text_with_bold(text, msg.get("boldToken"))}</span>')
    img = msg.get("image")
    if img and img.get("src"):
        src = to_data_uri(img["src"])
        alt = img.get("alt") or "Inline attachment"
        w_attr = f' width="{int(img["width"])}"' if img.get("width") else ""
        h_attr = f' height="{int(img["height"])}"' if img.get("height") else ""
        body_parts.append(
            '<div class="inline-media">'
            f'<img src="{esc(src)}" alt="{esc(alt)}"{w_attr}{h_attr} loading="lazy" />'
            '</div>'
        )

    return (
        f'        <div class="{cls}">'
        f'<span class="msg-handle">&lt;{esc(handle)}&gt;:</span>'
        f'<div class="msg-body">{"".join(body_parts)}</div>'
        f"</div>"
    )


def render_terminal_card(entry):
    net_header = entry.get("networkHeader") or "77Car/Chat"
    channel = entry.get("channel") or "/car/-streetracers"
    is_2020 = bool(re.match(r"^20Net", net_header, re.IGNORECASE))
    outer_cls = "terminal-outer is-2020" if is_2020 else "terminal-outer"
    msgs_joined = "\n".join(render_message_html(m) for m in entry.get("messages", []))
    channel_html = f'\n        <div class="terminal-channel">{esc(channel)}</div>' if channel else ""

    return f"""  <div class="{outer_cls}">
    <div class="terminal-inner">
      <div class="terminal-header">
        <div class="terminal-net-title">{esc(net_header)}</div>
        <hr class="terminal-divider" />{channel_html}
      </div>
      <div class="chat-log">
{msgs_joined}
      </div>
    </div>
  </div>"""


def build_complete_html(archive: dict) -> str:
    entries = sorted(archive.get("entries", []), key=lambda e: e.get("order", 0))
    total = len(entries)
    word_count = sum(len((m.get("text") or "").split()) for e in entries for m in e.get("messages", []))

    toc_items = []
    chapter_blocks = []

    for entry in entries:
        eid = entry["id"]
        title = entry["title"]
        status = entry.get("status", "main")
        bl = entry.get("blacklistRank")
        badge = f" [BL {bl}]" if bl else (" [BONUS]" if status == "bonus" else "")
        toc_items.append(f'      <li><a href="#chapter-{esc(eid)}">{esc(title)}{esc(badge)}</a></li>')

        notes_before = (entry.get("authorNotes") or {}).get("before")
        notes_after = (entry.get("authorNotes") or {}).get("after")

        meta_notes_html = ""
        if notes_before:
            meta_notes_html += f'\n    <p>Chapter Notes</p>\n      <blockquote class="userstuff"><p>{esc(notes_before)}</p></blockquote>'
        if notes_after:
            meta_notes_html += f'\n      <div class="endnote-link">See the end of the chapter for <a href="#endnotes-{esc(eid)}">notes</a></div>'

        endnote_html = ""
        if notes_after:
            endnote_html = f"""
  <div class="meta" id="endnotes-{esc(eid)}">
    <p>Chapter End Notes</p>
    <blockquote class="userstuff"><p>{esc(notes_after)}</p></blockquote>
  </div>"""

        chapter_blocks.append(f"""
<div class="meta group" id="chapter-{esc(eid)}">
  <h2 class="heading">
      {esc(title)}
  </h2>{meta_notes_html}
</div>

<!--chapter content-->
<div class="userstuff chapter-terminal-wrap">
{render_terminal_card(entry)}
</div>
<!--/chapter content-->{endnote_html}
""")

    toc_joined = "\n".join(toc_items)
    chapters_joined = "\n".join(chapter_blocks)
    summary = archive.get("meta", {}).get("summary", "")

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>77CarArchives (Complete HTML Text Edition) - 77Car/Chat Street-Racing Parody</title>
  <style type="text/css">
    *, *::before, *::after {{ box-sizing: border-box; }}
    body {{
      margin: 0 auto;
      max-width: 960px;
      padding: 1.5em 1em 3em;
      background: #0a0505;
      color: #d8c2c2;
      font-family: "Nimbus Roman No9 L", "Times New Roman", Georgia, serif;
      line-height: 1.5;
    }}
    a {{ color: #e04646; }}
    a:hover {{ color: #ff7878; }}
    p.message {{ text-align: center; }}
    .meta h1 {{ font-size: 1.6em; text-align: center; color: #f0dada; }}
    .meta h2 {{ font-size: 1.25em; text-align: center; margin-top: 2.2em; color: #e8c6c6; page-break-before: always; }}
    .meta .byline {{ text-align: center; margin-bottom: 1em; }}
    .meta dl.tags {{ border: 1px solid #4e1515; background: #120707; padding: 1em; }}
    .meta dt {{ font-weight: 700; color: #e0a8a8; }}
    .meta dd {{ margin: -1.4em 0 0.45em 10.5em; }}
    .meta .endnote-link {{ font-size: .85em; text-align: center; margin-top: 0.4em; }}
    #afterword {{ margin-top: 3em; border-top: 1px solid #4e1515; padding-top: 1.2em; }}
    #chapters {{ padding: 0.5em 0; }}
    .userstuff {{ padding: 0.4em 0; }}
    blockquote.userstuff {{
      border-left: 3px solid #910000;
      background: #140606;
      padding: 0.6em 1em;
      margin: 0.6em auto;
      max-width: 860px;
    }}
    .toc-heading {{ display: none; }}
    .toc-box {{
      border: 1px solid #4e1515;
      background: #120707;
      padding: 0.9em 1.2em;
      margin: 1.2em 0 1.8em;
    }}
    .toc-box summary {{ cursor: pointer; font-weight: 700; color: #e8b0b0; }}
    .toc-list {{ columns: 2; column-gap: 2em; margin: 0.8em 0 0; padding-left: 1.4em; font-size: 0.92em; }}
    .toc-list li {{ margin-bottom: 0.25em; }}

    .chapter-terminal-wrap {{ margin: 0.8em auto 1.6em; max-width: 860px; }}
    .terminal-outer {{
      --rail-outer: #4e0101;
      --rail-mid: #910000;
      --rail-inner: #bd0000;
      --text-primary: #bd0000;
      --text-bright: #e01a1a;
      --text-handle: #d41515;
      --text-server: #a81010;
      --text-greentext: #c93b2b;
      position: relative;
      background: #010101;
      color: var(--text-primary);
      font-family: "Courier New", "SF Mono", "Menlo", "Monaco", "Consolas", "Liberation Mono", monospace;
      font-size: 15px;
      line-height: 1.52;
      padding: 14px 16px;
      box-shadow: 0 0 28px rgba(78, 1, 1, 0.38), inset 0 0 20px rgba(78, 1, 1, 0.22);
      overflow: visible;
    }}
    .terminal-outer::before,
    .terminal-outer::after {{ content: ""; position: absolute; pointer-events: none; }}
    .terminal-outer::before {{
      inset: 10px 0;
      border-top: 2px solid var(--rail-mid);
      border-bottom: 2px solid var(--rail-mid);
      box-shadow: 0 -2px 0 var(--rail-outer), 0 2px 0 var(--rail-outer);
    }}
    .terminal-outer::after {{
      inset: 0 12px;
      border-left: 2px solid var(--rail-mid);
      border-right: 2px solid var(--rail-mid);
      box-shadow: -2px 0 0 var(--rail-outer), 2px 0 0 var(--rail-outer);
    }}
    .terminal-outer.is-2020 {{
      --rail-outer: #0d4a14;
      --rail-mid: #1a8a27;
      --rail-inner: #27bd39;
      --text-primary: #27bd39;
      --text-bright: #4ef061;
      --text-handle: #3dd950;
      --text-server: #1fa32f;
      --text-greentext: #52f268;
      box-shadow: 0 0 28px rgba(13, 74, 20, 0.38), inset 0 0 20px rgba(13, 74, 20, 0.22);
    }}
    .terminal-inner {{
      position: relative;
      z-index: 1;
      background: #010101;
      border: 1px solid var(--rail-outer);
      padding: 16px 20px 22px;
      overflow: visible;
    }}
    .terminal-header {{ margin-bottom: 14px; }}
    .terminal-net-title {{ font-size: 24px; font-weight: 700; letter-spacing: 0.04em; color: var(--text-bright); line-height: 1.2; }}
    .terminal-divider {{ border: none; border-top: 2px dashed var(--rail-inner); margin: 7px 0 8px; opacity: 0.9; }}
    .terminal-channel {{ font-size: 16px; font-weight: 700; color: var(--text-primary); letter-spacing: 0.02em; }}
    .chat-log {{ display: flex; flex-direction: column; gap: 7px; overflow: visible; }}
    .msg-line {{ padding: 1px 2px; word-break: break-word; overflow: visible; line-height: 1.52; }}
    .msg-chat {{ display: grid; grid-template-columns: auto 1fr; column-gap: 0.6em; align-items: baseline; }}
    .msg-handle {{ color: var(--text-handle); font-weight: 700; white-space: nowrap; }}
    .msg-body {{ white-space: pre-wrap; min-width: 0; }}
    .msg-greentext .msg-body {{ color: var(--text-greentext); }}
    .msg-server {{ font-style: italic; color: var(--text-server); overflow: visible; }}
    .msg-server.is-strikethrough {{ text-decoration: line-through; text-decoration-thickness: 1.5px; }}
    .msg-bold-token {{ font-weight: 700; color: var(--text-bright); font-style: normal; }}
    .msg-raw {{ white-space: pre-wrap; color: var(--text-primary); }}
    .inline-media {{ margin-top: 6px; }}
    .inline-media img {{
      display: block;
      max-width: min(380px, 100%);
      height: auto;
      border: 1px solid var(--rail-inner);
      padding: 2px;
      background: #010101;
    }}

    @media (max-width: 680px) {{
      .meta dd {{ margin: 0.1em 0 0.6em 0; }}
      .toc-list {{ columns: 1; }}
      .terminal-inner {{ padding: 12px 12px 16px; }}
      .msg-chat {{ grid-template-columns: 1fr; row-gap: 1px; }}
    }}

    /* Prominent Top-Right Light/Dark Toggle Bar */
    .top-utility-bar {{
      position: sticky;
      top: 10px;
      z-index: 20;
      display: flex;
      justify-content: flex-end;
      margin-bottom: 6px;
      pointer-events: none;
    }}
    .theme-toggle-btn {{
      pointer-events: auto;
      padding: 6px 14px;
      font-family: "Courier New", "SF Mono", "Menlo", "Monaco", "Consolas", "Liberation Mono", monospace;
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      border-radius: 3px;
      background: #ffffff;
      color: #111111;
      border: 1px solid #ffffff;
      cursor: pointer;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.45);
    }}
    .theme-toggle-btn:hover {{ background: #e6e6e6; color: #000000; }}
    .theme-toggle-btn:focus-visible {{ outline: 2px solid #ff2e2e; outline-offset: 2px; }}

    /* White Background / Black Text Light Theme */
    body[data-theme="light"] {{ background: #ffffff; color: #111111; }}
    body[data-theme="light"] a {{ color: #991b1b; }}
    body[data-theme="light"] a:hover {{ color: #000000; }}
    body[data-theme="light"] .theme-toggle-btn {{
      background: #111111;
      color: #ffffff;
      border-color: #111111;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.16);
    }}
    body[data-theme="light"] .theme-toggle-btn:hover {{ background: #2b2b2b; color: #ffffff; }}
    body[data-theme="light"] .theme-toggle-btn:focus-visible {{ outline-color: #111111; }}
    body[data-theme="light"] .meta h1 {{ color: #000000; }}
    body[data-theme="light"] .meta h2 {{ color: #111111; }}
    body[data-theme="light"] .meta dl.tags,
    body[data-theme="light"] .toc-box {{ background: #f7f7f7; border-color: #c8c8c8; }}
    body[data-theme="light"] .meta dt,
    body[data-theme="light"] .toc-box summary {{ color: #111111; }}
    body[data-theme="light"] #afterword {{ border-top-color: #c8c8c8; }}
    body[data-theme="light"] blockquote.userstuff {{ background: #f7f7f7; border-left-color: #444444; }}
    body[data-theme="light"] .terminal-outer {{
      --rail-outer: #c8c8c8;
      --rail-mid: #444444;
      --rail-inner: #111111;
      --text-primary: #111111;
      --text-bright: #000000;
      --text-handle: #000000;
      --text-server: #444444;
      --text-greentext: #1d6b26;
      background: #ffffff;
      box-shadow: 0 2px 16px rgba(0, 0, 0, 0.08);
    }}
    body[data-theme="light"] .terminal-inner,
    body[data-theme="light"] .inline-media img {{ background: #ffffff; }}
    body[data-theme="light"] .terminal-outer.is-2020 {{
      --rail-outer: #b7d8c0;
      --rail-mid: #1b5e20;
      --rail-inner: #14532d;
      --text-primary: #14532d;
      --text-bright: #052e16;
      --text-handle: #052e16;
      --text-server: #1b5e20;
      --text-greentext: #1b5e20;
      box-shadow: 0 2px 16px rgba(20, 83, 45, 0.12);
    }}
  </style>
</head>
<body>

<div class="top-utility-bar">
  <button type="button" id="btn-theme" class="theme-toggle-btn" aria-pressed="false" title="Toggle white background / black text">Light</button>
</div>

<div id="preface">
  <h2 class="toc-heading">Preface</h2>

  <p class="message">
    <b>77CarArchives (Complete Standalone HTML Edition)</b><br />
    A 2077 street-racing &amp; ECU-quickhacking parody inspired by <i>77ChatArchives</i>, <i>Need for Speed: Most Wanted (2005)</i>, <i>Carbon (2006)</i>, <i>Tokyo Drift</i>, and <i>Initial D</i>.<br />
    100% standalone single-file HTML with zero external dependencies. Interactive two-pane reader: <a href="index.html">index.html</a>.
  </p>

  <div class="meta">
    <dl class="tags">
      <dt>Fandom:</dt>
      <dd>Cyberpunk: Edgerunners (Anime) / Need for Speed Parody AU</dd>
      <dt>Setting:</dt>
      <dd>Night City 2077 — Universal Touge &amp; Street-Race Blacklist Dispute Resolution</dd>
      <dt>Roster:</dt>
      <dd>See <code>car_list.txt</code> for the full cast-to-car mapping and OBD-II vs. pre-ECU rules</dd>
      <dt>Stats:</dt>
      <dd>Words: {word_count:,} &middot; Chapters: {total}/{total}</dd>
    </dl>
    <h1>77CarArchives</h1>
    <div class="byline">by 77CarArchivist</div>
    <p>Summary</p>
    <blockquote class="userstuff"><p>{esc(summary)}</p></blockquote>

    <details class="toc-box" open="open">
      <summary>Chapter Index ({total} chapters)</summary>
      <ol class="toc-list">
{toc_joined}
      </ol>
    </details>
  </div>
</div>

<div id="chapters" class="userstuff">
{chapters_joined}
</div>

<div id="afterword">
  <h2 class="toc-heading">Afterword</h2>
  <p class="message">End of 77CarArchives. See <code>car_list.txt</code> for the full Night City Blacklist car roster.</p>
</div>

<script>
{COMPLETE_THEME_SCRIPT}
</script>

</body>
</html>
"""


def main():
    archive = load_archive()
    OUT_INDEX.write_text(build_index_html(archive), encoding="utf-8")
    OUT_COMPLETE.write_text(build_complete_html(archive), encoding="utf-8")
    print(f"Built {OUT_INDEX} ({OUT_INDEX.stat().st_size:,} bytes)")
    print(f"Built {OUT_COMPLETE} ({OUT_COMPLETE.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
