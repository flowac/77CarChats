# 77Car/Chat (`/car/-streetracers`) Archive

Standalone HTML-text **19-chapter** *Cyberpunk: Edgerunners* touge & Blacklist street-racing parody of **77ChatArchives**, featuring inline illustrations and a full cast-to-car roster ([`car_list.txt`](car_list.txt)).

- **[`index.html`](index.html)** — Two-pane reader with full-height left chapter nav, Light/Dark toggle, and inline image lightbox.
- **[`77CarArchives.complete.html`](77CarArchives.complete.html)** — Single-page AO3-style HTML-text edition.

Both HTML files are 100% self-contained (all CSS, JS, and inline images base64-embedded) and work offline via `file://` or on GitHub Pages (`https://flowac.github.io/77CarChats/`).

## Credits
- **Original Format & Inspiration:** `77ChatArchivist` on [AO3 (Work #42673071)](https://archiveofourown.org/works/42673071) (*77ChatArchives*).
- **Racing & Car Culture Inspiration:** *Need for Speed: Most Wanted (2005)*, *Need for Speed: Carbon (2006)*, *Tokyo Drift*, and *Initial D*.
- **IP:** *Cyberpunk: Edgerunners* / *Cyberpunk 2077* belong to CD PROJEKT RED, Studio Trigger, and R. Talsorian Games.

## Dev
- Rebuild standalone HTMLs: `python3 scripts/build.py`
- Run tests: `node --test tests/archive-integrity.test.mjs`
