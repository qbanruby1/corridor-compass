# Paso del Norte // Corridor Compass: Public edition

UNCLASSIFIED // OSINT · Prepared by Emi Rubio | Open source

Static web app. No account, no sign-in, no backend, no API keys, no tracking. Everything runs in the reader's browser.

## What is in this folder

```
index.html                    the app (fetches data/*.json over http(s); uses an embedded copy of the same data otherwise)
Corridor_Compass_Public.html  one single file with everything embedded: email it, drop it in a shared folder, open it in any browser
data/lexicon.json             lexicon terms (variants, dates, source dates)
data/tcos.json                FTO / OFAC watch profiles
data/geo.json                 map centre, reference points, public ports of entry, TFR note
data/today.json               the daily "Today's activity" summary and I&W list (swap this file each day)
data/meta.json                edition, lastUpdated and changelog
data/reference.json           cross-border reporting items and QC checklists
manifest.webmanifest          install ("Add to Home screen") support
sw.js                         offline cache (registered only over http/https, never from a file)
icons/                        app icons (SVG + 192, 512 and maskable 512 PNG)
refresh_embedded.py           re-embeds data/*.json into the HTML files and bumps the offline cache version
README.md                     this file
```

## Share it (no viewer accounts needed)

- **Simplest:** send `Corridor_Compass_Public.html`. It opens in any modern browser, works offline except for the map tiles and the live feed, and the map falls back to the built-in offline SVG.
- **Host it free** (only the publisher needs an account; viewers never do): upload this whole folder, as is, to a static host. Steps for GitHub Pages and Cloudflare Pages are below.

## How to update the data

1. Edit the JSON in `data/`:
   - `lexicon.json`: each term has `added`, `updated` (YYYY-MM-DD), `sourceDate` (newest date in its source; leave `null` if unknown), `lang` (`es` or `pt-BR`) and an optional `variants` list, for example `{"text": "...", "type": "plural|singular|spelling|misspelling|regional|documented-alias", "basis": "existing-content|established-usage"}`. Only add variants you can source; mark added ones `established-usage`.
   - `tcos.json`, `geo.json`, `reference.json`: same idea, keep the field names.
2. Bump `data/meta.json`: set `edition` (for example `1.1.1`), set `lastUpdated` to the current time in ISO format (for example `2026-12-15T09:30:00-07:00`), and add a line at the top of `changelog` (`version`, `date`, `changes`).
3. Set `updated` (and `added` for new entries) on every entry you touched. The What's New view and stale markers read these dates.
4. Run `python3 refresh_embedded.py` in this folder (Python 3, no packages). It copies the data into the HTML files for offline and file use and changes the offline cache version in `sw.js`.
5. Re-upload the folder (or commit and push). Visitors with the app installed get the new data the next time they are online (data files are network-first).

A "stale" marker appears on any entry whose newest source date is more than 180 days old (`staleAfterDays` in `meta.json`).

## Host it free

### GitHub Pages
1. Create a free GitHub account and a new public repository (for example `corridor-compass`).
2. Upload the contents of this folder (`index.html`, `data/`, `icons/`, `manifest.webmanifest`, `sw.js`, the standalone file and `refresh_embedded.py`). In the web UI use **Add file → Upload files**, then **Commit changes**.
3. **Settings → Pages → Build and deployment**: Source = **Deploy from a branch**, Branch = `main` and `/ (root)`, then **Save**.
4. After a minute the app is live at `https://<your-username>.github.io/<repo-name>/`. Open it once online so it can cache itself for offline use.

### Cloudflare Pages
1. Create a free Cloudflare account and open **Workers & Pages**.
2. **Create application → Get started → Drag and drop your files**, name the project, and drag in this folder (or a zip of it), then **Deploy site**.
3. The app is live at `https://<project-name>.pages.dev`. To update, create a new deployment with the changed folder.

Both hosts serve over HTTPS, which the service worker and install prompt require.

## Features

- Lexicon with category filters, search across terms, glosses, context, sources and variants, an epistemic tag and Admiralty grade on each card, the analytic guardrail, and a pronounce button (browser speech: prefers es-MX, then es-US, then any Spanish voice; hidden if the browser has no speech support).
- Transcript scanner: paste text (it never leaves the device and is not stored), accent- and case-insensitive whole-word matching of terms and variants, highlights, hits by category, and co-occurrence flags for 2+ distinct terms within about 40 words or in the same paragraph. A hit is a lead, not proof.
- What's New: entries added or updated in the last 7 or 30 days, the changelog, and stale sources.
- TCO drawer with a live Federal Register refresh (OFAC, term "cartel"), map drawer (OpenStreetMap via Leaflet with an offline SVG fallback), Today drawer (daily summary and I&W; copy and download).
- Day / Night / Auto display (Auto is day from 06:30 to 18:30 America/Denver). Your own terms are saved in this browser; export and import them as JSON.

## Privacy and network use

No analytics or cookies. The only network calls are the data files from this site, Leaflet from `unpkg.com` and tiles from `tile.openstreetmap.org` (map drawer only), and the Federal Register API when you press Refresh. A Content-Security-Policy tag limits the page to those hosts. Map tiles are © OpenStreetMap contributors.

## Notes

- Likelihood wording uses only: almost no chance, very unlikely, unlikely, roughly even chance, likely, very likely, almost certain. Confidence (high, moderate, low) is stated separately.
- Map reference points are approximate area points from the original data, not survey data.
- Source dates are derived from the dates inside each entry's source text (the newest one); the source text itself is unchanged.

## 1.5.0 notes
- Today's activity and I&W replace the Brief. Items and I&W collapse until tapped. Only items dated in the last 7 days are shown; older items drop off automatically.
- LEXICON is its own tab again. Ten plain categories, each with an icon and a text label: Drug trafficking, Human smuggling, Money laundering, Messages & custody, Violence & roles, Weapons, Mexican military & police, Drones (Counter-UAS), Equipment & tracking, Force protection. Cards show the term and meaning; source, rating and notes open on a tap.
- Icons are from Lucide (ISC License, https://github.com/lucide-icons/lucide) and are bundled inline in the app. No network request is needed for them.
