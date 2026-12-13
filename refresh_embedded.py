#!/usr/bin/env python3
"""Refresh the embedded data copy and bump the offline cache version.

Run this after editing anything in data/*.json (and after bumping data/meta.json):

    python3 refresh_embedded.py

It rewrites the embedded copy of the data inside index.html and the standalone HTML file(s) in this
folder, and changes the cache version in sw.js so installed copies pick up the update.
Needs only Python 3 (no packages)."""
import hashlib, json, pathlib, re, sys

HERE = pathlib.Path(__file__).resolve().parent
NAMES = ['lexicon', 'tcos', 'geo', 'meta', 'reference', 'today']
BLOCK = re.compile(r'(<script type="application/json" id="embedded-data">)(.*?)(</script>)', re.S)

def embedded_json(data):
    s = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    return s.replace('</', '<\\/').replace('<!--', '<\\!--').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')

def refresh(site=HERE):
    site = pathlib.Path(site)
    data = {}
    for n in NAMES:
        p = site / 'data' / (n + '.json')
        try:
            data[n] = json.loads(p.read_text(encoding='utf-8'))
        except Exception as e:
            sys.exit('ERROR: %s is not valid JSON: %s' % (p, e))
    blob = embedded_json(data)
    pages = [p for p in site.glob('*.html')]
    for p in pages:
        t = p.read_text(encoding='utf-8')
        if not BLOCK.search(t):
            sys.exit('ERROR: no embedded-data block in %s' % p.name)
        t = BLOCK.sub(lambda m: m.group(1) + blob + m.group(3), t, count=1)
        p.write_text(t, encoding='utf-8')
    h = hashlib.sha1()
    for n in NAMES:
        h.update((site / 'data' / (n + '.json')).read_bytes())
    for p in sorted(pages) + [site / 'manifest.webmanifest']:
        if p.exists():
            h.update(p.read_bytes())
    sw = site / 'sw.js'
    t = sw.read_text(encoding='utf-8')
    m = re.search(r"const VERSION = '(cc-[a-z]+)-[^']*';", t)
    if not m:
        sys.exit('ERROR: VERSION line not found in sw.js')
    version = '%s-%s-%s' % (m.group(1), data['meta'].get('edition', '0'), h.hexdigest()[:8])
    sw.write_text(re.sub(r"const VERSION = '[^']*';", "const VERSION = '%s';" % version, t, count=1), encoding='utf-8')
    return version, [p.name for p in pages]

if __name__ == '__main__':
    v, pages = refresh()
    print('Embedded data refreshed in:', ', '.join(pages))
    print('Cache version:', v)
