#!/usr/bin/env python3
"""Tijdkaart: build a review list of candidate items from Wikipedia's Vital articles.

Usage (from the repo root):
    python3 tijdkaart/_kandidaten/kandidaten.py History
    python3 tijdkaart/_kandidaten/kandidaten.py "People/Scientists, inventors, and mathematicians"
    python3 tijdkaart/_kandidaten/kandidaten.py --niveau 3

Writes tijdkaart/_kandidaten/<thema>.txt. It only proposes: it never changes
gebeurtenissen.txt or vertaling-en.txt. Ticked items are added by hand, after review.

Steps:
1. Read the Vital articles page (level 4 is split by theme; level 3 is one page).
2. Resolve the English titles to Wikidata ids, fetch dates, labels and sitelinks.
3. Drop items already on the map (same id) or with the same name; flag look-alikes,
   Wikidata relations to existing items, odd or very uncertain dates, legends.
4. Suggest an importance by comparing the number of Wikipedia language versions
   with the items already in the same lane.

Standard library only. Wikidata entities are cached in .cache/ for 30 days.
"""
import argparse, difflib, json, os, re, sys, time, unicodedata
import urllib.error, urllib.parse, urllib.request
from datetime import date

UA = 'tijdkaart-id-lookup/0.1 (static site helper)'
HERE = os.path.dirname(os.path.abspath(__file__))
MAP = os.path.dirname(HERE)
CACHE = os.path.join(HERE, '.cache', 'entities.json')
CACHE_DAYS = 30
NOW = date.today().year

DATE_PAIRS = [('P569', 'P570'), ('P580', 'P582'), ('P571', 'P576'), ('P575', None), ('P585', None), ('P577', None)]
CIRCA = 'Q5727902'
HUMAN = 'Q5'
LEGEND = {'Q15632617': 'fictief persoon', 'Q20643955': 'bijbelse figuur', 'Q13002315': 'legendarische figuur',
          'Q4271324': 'mythologisch personage', 'Q22988604': 'mythologische Griekse figuur'}
RELATIONS = {'P460': 'volgens Wikidata hetzelfde als', 'P1269': 'facet van', 'P361': 'deel van',
             'P527': 'bestaat uit', 'P279': 'subklasse van', 'P31': 'is een', 'P155': 'volgt op', 'P156': 'gevolgd door'}
# The same relations read from the other side ("X is part of the candidate").
INVERSE = {'P460': 'volgens Wikidata hetzelfde als', 'P1269': 'heeft als facet', 'P361': 'bestaat er deels uit',
           'P527': 'is er deel van', 'P155': 'gaat eraan vooraf', 'P156': 'volgt erop'}
# Words too common to signal a duplicate on their own.
STOP = {'oorlog', 'rijk', 'empire', 'revolutie', 'revolution', 'dynastie', 'dynasty', 'geschiedenis', 'history',
        'theorie', 'theory', 'republiek', 'republic', 'koninkrijk', 'kingdom', 'slag', 'battle', 'eerste', 'first',
        'tweede', 'second', 'grote', 'great', 'nieuwe', 'new', 'oude', 'ancient', 'val', 'fall', 'van', 'the', 'and',
        'het', 'een', 'der', 'den'}

# Theme of the source page -> lane. First match wins; people always go to 'personen'.
LANE_RULES = [
    ('people', 'personen'), ('biograph', 'personen'),
    ('earth science', 'kosmos'), ('astronomy', 'kosmos'),
    ('history', 'mens'),
    ('technology', 'techniek'), ('physical sciences', 'techniek'), ('science', 'techniek'), ('mathemat', 'techniek'),
    ('measurement', 'techniek'), ('health', 'techniek'),
    ('biolog', 'leven'), ('animals', 'leven'), ('plants', 'leven'),
    ('arts', 'cultuur'), ('philosophy', 'cultuur'), ('religion', 'cultuur'), ('culture', 'cultuur'),
    ('everyday', 'cultuur'), ('sports', 'cultuur'),
    ('society', 'mens'), ('politics', 'mens'), ('geography', 'mens'),
]


# ------------------------------------------------------------ network
def get(base, params):
    params = dict(params, format='json', formatversion='2')
    url = base + '?' + urllib.parse.urlencode(params)
    for _ in range(8):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                d = json.load(r)
            time.sleep(1.0)
            if 'error' in d:
                raise RuntimeError(d['error'])
            return d
        except urllib.error.HTTPError as e:
            if e.code not in (429, 502, 503):
                raise
            wait = int(e.headers.get('Retry-After') or 30)
            print(f'  HTTP {e.code}, wacht {wait} s', file=sys.stderr, flush=True)
            time.sleep(wait + 2)
        except (TimeoutError, OSError) as e:   # socket.timeout, dropped connection
            print(f'  {type(e).__name__}, wacht 30 s', file=sys.stderr, flush=True)
            time.sleep(30)
    raise RuntimeError('te vaak afgewezen; probeer het later opnieuw')


WP = 'https://en.wikipedia.org/w/api.php'
WD = 'https://www.wikidata.org/w/api.php'


def vital_page(niveau, thema):
    if niveau == 3:
        return 'Wikipedia:Vital articles/Level 3'
    return f'Wikipedia:Vital articles/Level/{niveau}' + (f'/{thema}' if thema else '')


def read_vital(title):
    d = get(WP, {'action': 'parse', 'page': title, 'prop': 'wikitext', 'redirects': 1})
    if 'parse' not in d:
        raise SystemExit(f'Pagina niet gevonden: {title}')
    rows, top, sec = [], '', ''
    for line in d['parse']['wikitext'].splitlines():
        m = re.match(r'^(=+)\s*(.*?)\s*\1\s*$', line)
        if m:
            t = re.sub(r'\{\{.*?\}\}|\(.*?\)|\[\[(?:[^\]|]*\|)?|\]\]|\'\'+', '', m.group(2)).strip()
            if len(m.group(1)) <= 2:
                top = sec = t
            else:
                sec = f'{top} / {t}' if top else t
            continue
        if line.startswith(('#', '*')):
            for link in re.findall(r'\[\[([^\]|#]+)', line):
                if ':' not in link:
                    rows.append((sec, link.strip()))
                    break
    return d['parse']['title'], rows


def resolve_titles(titles):
    """English Wikipedia title -> Wikidata id (redirects followed)."""
    out = {}
    for i in range(0, len(titles), 50):
        chunk = titles[i:i + 50]
        d = get(WP, {'action': 'query', 'titles': '|'.join(chunk), 'prop': 'pageprops',
                     'ppprop': 'wikibase_item', 'redirects': 1})
        q = d['query']
        hop = {n['from']: n['to'] for n in q.get('normalized', []) + q.get('redirects', [])}
        page = {p['title']: p.get('pageprops', {}).get('wikibase_item') for p in q['pages']}
        for t in chunk:
            x, seen = t, set()
            while x in hop and x not in seen:
                seen.add(x)
                x = hop[x]
            out[t] = page.get(x)
    return out


def load_cache():
    try:
        with open(CACHE) as f:
            c = json.load(f)
        return {k: v for k, v in c.items() if time.time() - v.get('_t', 0) < CACHE_DAYS * 86400}
    except (OSError, ValueError):
        return {}


def fetch_entities(ids, cache):
    todo = sorted({i for i in ids if i and i not in cache})
    for i in range(0, len(todo), 50):
        d = get(WD, {'action': 'wbgetentities', 'ids': '|'.join(todo[i:i + 50]),
                     'props': 'claims|sitelinks|labels|descriptions', 'languages': 'nl|en'})
        for qid, e in d.get('entities', {}).items():
            cache[qid] = slim(e)
        print(f'  Wikidata {min(i + 50, len(todo))}/{len(todo)}', file=sys.stderr, flush=True)
    os.makedirs(os.path.dirname(CACHE), exist_ok=True)
    with open(CACHE, 'w') as f:
        json.dump(cache, f)
    return cache


def slim(e):
    """Keep only what this script uses, so the cache stays small."""
    keep = {p for pair in DATE_PAIRS for p in pair if p} | set(RELATIONS)
    claims = {}
    for p, cs in e.get('claims', {}).items():
        if p not in keep:
            continue
        vals = []
        for c in cs:
            dv = c.get('mainsnak', {}).get('datavalue')
            if not dv:
                continue
            v = dv['value']
            circa = any(q.get('datavalue', {}).get('value', {}).get('id') == CIRCA
                        for q in c.get('qualifiers', {}).get('P1480', []))
            if isinstance(v, dict) and 'time' in v:
                vals.append({'time': v['time'], 'prec': v['precision'], 'ca': circa, 'rank': c.get('rank')})
            elif isinstance(v, dict) and 'id' in v:
                vals.append({'id': v['id']})
        if vals:
            claims[p] = vals
    lab = lambda k, l: e.get(k, {}).get(l, {}).get('value', '')
    return {'_t': time.time(), 'claims': claims, 'sl': len(e.get('sitelinks', {})),
            'nl': lab('labels', 'nl'), 'en': lab('labels', 'en'),
            'dnl': lab('descriptions', 'nl'), 'den': lab('descriptions', 'en')}


# ------------------------------------------------------------ the map as it is
def norm(s):
    s = unicodedata.normalize('NFD', s or '')
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn').lower()
    s = re.sub(r"[^a-z0-9]+", ' ', s).strip()
    return re.sub(r'^(de|het|een|the|a|an) ', '', s)


def words(s):
    return {w for w in norm(s).split() if len(w) >= 5 and w not in STOP}


def same_word(a, b):
    """Aztec/Aztecs, Azteken/Aztekenrijk, Achaemeniden/Achaemenidrijk; not Holocaust/Holoceen."""
    if a == b:
        return True
    short, long_ = sorted((a, b), key=len)
    if long_[len(short):] in ('s', 'n', 'e', 'en', 'es') and long_.startswith(short):
        return True
    return len(a) >= 7 and len(b) >= 7 and a[:6] == b[:6] and a[6:7] == b[6:7]


def covered(ws, target):
    return bool(ws) and all(any(same_word(w, t) for t in target) for w in ws)


def share(ws, target):
    """Share of target's words matched by ws."""
    return sum(1 for t in target if any(same_word(w, t) for w in ws)) / len(target) if target else 0


def read_map():
    lanes = []
    for line in open(os.path.join(MAP, 'lagen.txt'), encoding='utf-8'):
        if line.strip() and not line.startswith('#'):
            lanes.append(line.split('|')[0].strip())
    en = {}
    for line in open(os.path.join(MAP, 'vertaling-en.txt'), encoding='utf-8'):
        f = [x.strip() for x in line.split('|')]
        if len(f) >= 2 and not line.startswith('#'):
            en[f[0]] = (f[1], f[2] if len(f) > 2 else '')
    items = []
    for line in open(os.path.join(MAP, 'gebeurtenissen.txt'), encoding='utf-8'):
        f = [x.strip() for x in line.split('|')]
        if line.startswith('#') or len(f) < 5:
            continue
        naam = f[4]
        items.append({'start': f[0], 'laag': f[2], 'belang': int(f[3]) if f[3].isdigit() else 2, 'naam': naam,
                      'besch': f[5] if len(f) > 5 else '', 'qid': f[6] if len(f) > 6 else '',
                      'en': en.get(naam, ('', ''))[0], 'den': en.get(naam, ('', ''))[1]})
    return lanes, items


# ------------------------------------------------------------ dates
def parse_time(v):
    m = re.match(r'([+-])(\d+)-(\d\d)-(\d\d)', v['time'])
    y = int(m.group(2)) * (-1 if m.group(1) == '-' else 1)
    return y, v['prec'], v.get('ca', False)


def first_time(claims, p):
    vals = [v for v in claims.get(p, []) if 'time' in v]
    if not vals:
        return None
    best = [v for v in vals if v.get('rank') == 'preferred'] or vals
    return parse_time(best[0])


def token(y, prec, ca):
    """Year -> gebeurtenissen.txt date token (jaartal, of ka/Ma/Ga voor lang geleden)."""
    ago = NOW - y
    circa = 'ca.' if ca or prec < 9 else ''
    if ago >= 1e9:
        return f'{circa}{ago / 1e9:.3g}Ga'
    if ago >= 1e6:
        return f'{circa}{ago / 1e6:.3g}Ma'
    if ago >= 1e5:
        return f'{circa}{ago / 1e3:.3g}ka'
    return f'{circa}{y}'


# ------------------------------------------------------------ build the list
def lane_for(page, sec, is_human, lanes):
    if is_human and 'personen' in lanes:
        return 'personen', False
    # "Science fiction" is a film genre (Arts), not science.
    hay = f'{page} {sec}'.lower().replace('science fiction', '')
    for key, lane in LANE_RULES:
        if key in hay and lane in lanes:
            return lane, False
    return '?', True


def suggest_importance(sl, lane, known):
    """Rank, not distance: a candidate with more language versions than p% of the lane
    gets the importance found at p% of the lane's own importances. Capped at 4; 5 is a manual choice."""
    pool = [k for k in known if k['laag'] == lane and k.get('sl')]
    if len(pool) < 3:
        return 2, None
    p = sum(1 for k in pool if k['sl'] < sl) / len(pool)
    ranks = sorted(k['belang'] for k in pool)
    b = ranks[min(len(ranks) - 1, int(p * len(ranks)))]
    return max(1, min(4, b)), round(p * 100)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('thema', nargs='?', default='', help='deelpagina van Vital articles, bijv. History')
    ap.add_argument('--niveau', type=int, default=4, choices=(3, 4, 5))
    ap.add_argument('--sectie', default='', help='alleen secties waarvan het kopje dit bevat, bijv. Music (meerdere: komma)')
    ap.add_argument('--zonder', default='', help='alle secties behalve die waarvan het kopje dit bevat (meerdere: komma)')
    ap.add_argument('--extra', action='store_true',
                    help='schrijf alle veilige kandidaten naar tijdkaart/extra/<thema>.txt (automatische lijst)')
    ap.add_argument('--opschonen', action='store_true',
                    help='haal de ID\'s uit weglaten.tsv uit alle extra lijsten (zonder internet)')
    ap.add_argument('--max', type=int, default=150, help='hoeveel kandidaten (meeste taalversies eerst); 0 = alle')
    ap.add_argument('--categorieen', action='store_true',
                    help='zoek de leden van de categorieën in tijdkaart/categorieen.txt op en schrijf categorie-leden.txt')
    args = ap.parse_args()
    if args.opschonen:
        prune_extra()
        return
    if args.categorieen:
        categories()
        return
    if args.niveau != 3 and not args.thema:
        ap.error('geef een thema, bijv. History of "People/Politicians and leaders"')

    lanes, items = read_map()
    have_q = {k['qid']: k for k in items if k['qid']}
    names = {}
    for k in items:
        for n in (k['naam'], k['en']):
            if n:
                names[norm(n)] = k

    asked = vital_page(args.niveau, args.thema)
    title, rows = read_vital(asked)
    print(f'{title}: {len(rows)} artikelen', file=sys.stderr)
    if norm(title) != norm(asked.replace('/Level/', '/Level ')):
        print(f'Let op: {asked} verwijst door naar {title}; de lijst gaat over die pagina.', file=sys.stderr)
    # Only (or all but) the sections whose heading contains the given text, e.g. Music in Arts.
    # Comma-separated: --zonder Astronomy,Chemistry.
    keep = [w.strip().lower() for w in args.sectie.split(',') if w.strip()]
    drop = [w.strip().lower() for w in args.zonder.split(',') if w.strip()]
    if keep:
        rows = [r for r in rows if any(w in r[0].lower() for w in keep)]
    if drop:
        rows = [r for r in rows if not any(w in r[0].lower() for w in drop)]
    if args.sectie or args.zonder:
        print(f'  na sectiefilter: {len(rows)} artikelen', file=sys.stderr)
        if not rows:
            raise SystemExit('Geen artikelen in die sectie; kijk naar de kopjes op de Wikipedia-pagina.')
    qids = resolve_titles([t for _, t in rows])
    cache = fetch_entities(list(qids.values()) + list(have_q), load_cache())
    for k in items:
        k['sl'] = cache.get(k['qid'], {}).get('sl', 0)
    # Existing items' own relations, to catch a candidate that an item points to.
    points_to = {}
    for q, k in have_q.items():
        for p, label in RELATIONS.items():
            for v in cache.get(q, {}).get('claims', {}).get(p, []):
                if 'id' in v:
                    points_to.setdefault(v['id'], []).append((k, p))

    stats = {'artikelen': len(rows), 'al': 0}
    skipped = {'dubbel': [], 'datum': [], 'geen': [], 'onbekend': []}
    cands, seen = [], set()
    page = title.split('/', 2)[-1] if args.niveau != 3 else ''
    for sec, t in rows:
        q = qids.get(t)
        if not q or q not in cache:
            skipped['onbekend'].append(t)
            continue
        if q in seen:
            continue
        seen.add(q)
        if q in have_q:
            stats['al'] += 1
            continue
        e = cache[q]
        c = e['claims']
        en_name = re.sub(r' \(.*\)$', '', t)
        nl_name = e['nl'] or ''
        if nl_name[:1].islower():
            nl_name = nl_name[0].upper() + nl_name[1:]
        same = names.get(norm(nl_name)) or names.get(norm(en_name)) or names.get(norm(e['en']))
        if same:
            skipped['dubbel'].append(f"{en_name} → {same['naam']}")
            continue
        start = end = None
        for a, b in DATE_PAIRS:
            start = first_time(c, a)
            if start:
                end = first_time(c, b) if b else None
                break
        if not start:
            skipped['geen'].append(en_name)
            continue
        flags = []
        y, prec, ca = start
        if y > NOW or NOW - y > 13.8e9 or (end and end[0] < y):
            skipped['datum'].append(f'{en_name} ({y}{"–" + str(end[0]) if end else ""})')
            continue
        is_human = any(v.get('id') == HUMAN for v in c.get('P31', []))
        for v in c.get('P31', []):
            if v.get('id') in LEGEND:
                flags.append(f"legendarisch ({LEGEND[v['id']]}); datum is overlevering")
        if prec < 7 and NOW - y < 1e5:
            flags.append(f'datum zeer onzeker (Wikidata-precisie: {["miljard jaar", "100 miljoen jaar", "10 miljoen jaar", "miljoen jaar", "100.000 jaar", "10.000 jaar", "millennium"][prec]})')
        eind = token(*end) if end else ''
        if is_human and not end:
            if y > NOW - 105:
                eind = 'nu'
            else:
                flags.append('geboren > 105 jaar geleden, geen overlijdensdatum in Wikidata')
        if is_human and end and end[0] - y > 110:
            flags.append(f'werd volgens Wikidata {end[0] - y} jaar; klopt dat?')
        if not e['nl']:
            flags.append('geen Nederlandse naam in Wikidata; de naam hieronder is de Engelse')
            nl_name = en_name
        # Look-alikes by name, and words shared with names or descriptions on the map.
        # A word match only counts when every core word of the name matches, in Dutch and in
        # English (English only when Wikidata has no Dutch name): "Russian Empire" alone is
        # not enough to match "Russia invades Ukraine".
        look = []
        for k in items:
            r = max(difflib.SequenceMatcher(None, norm(nl_name), norm(k['naam'])).ratio(),
                    difflib.SequenceMatcher(None, norm(en_name), norm(k['en'] or k['naam'])).ratio())
            if r >= 0.88:
                look.append((r, k, 'naam'))
        for k in items:
            if any(x is k for _, x, _ in look):
                continue
            pairs = [(words(nl_name), words(k['naam']), words(k['besch']))] if e['nl'] else []
            pairs.append((words(en_name), words(k['en'] or k['naam']), words(k['den'])))
            if all(covered(c_, n_) and share(c_, n_) > 0.5 for c_, n_, _ in pairs):
                look.append((0.7, k, 'naam'))
            elif all(covered(c_, n_ | d_) for c_, n_, d_ in pairs):
                look.append((0.5, k, 'beschrijving'))
        look.sort(key=lambda x: -x[0])
        for _, k, waar in look[:3]:
            flags.append(f"lijkt op: {k['naam']} ({k['start']})" if waar == 'naam'
                         else f"verwant? naam komt voor in de beschrijving van {k['naam']} ({k['start']})")
        # Wikidata relations with items on the map, both directions, one line.
        rel = {}
        for p, label in RELATIONS.items():
            if p == 'P31':
                continue  # every person "is een" Q5, our Homo sapiens
            for v in c.get(p, []):
                if v.get('id') in have_q:
                    rel.setdefault(have_q[v['id']]['naam'], label)
        for k, p in points_to.get(q, []):
            if p not in ('P31', 'P279'):  # "X is een <candidate>" says little
                rel.setdefault(k['naam'], INVERSE[p])
        if rel:
            flags.append('Wikidata-verband: ' + ', '.join(f'{n} ({l})' for n, l in rel.items()))
        lane, unsure = lane_for(page, sec, is_human, lanes)
        if unsure:
            flags.append('laag onbekend: vul een laag-id in')
        belang, pct = suggest_importance(e['sl'], lane, items)
        cands.append({'q': q, 'sec': sec, 'nl': nl_name, 'en': en_name, 'lane': lane, 'belang': belang, 'pct': pct,
                      'sl': e['sl'], 'start': token(*start), 'eind': eind, 'dnl': e['dnl'], 'den': e['den'],
                      'flags': flags})

    # Named after the page actually read (a theme may redirect to its parent).
    naam = page or f'niveau-{args.niveau}'
    if args.sectie:
        naam += f' {args.sectie}'
    if args.zonder:
        naam += f' zonder {args.zonder}'
    slug = re.sub(r'[^a-z0-9]+', '-', norm(naam)).strip('-')
    if args.extra:
        write_extra(slug, title, cands, lanes)
        return
    drop = read_ids('weglaten.tsv')
    cands = [c for c in cands if c['q'] not in drop]
    total = len(cands)
    if args.max and total > args.max:
        cands = sorted(cands, key=lambda x: -x['sl'])[:args.max]
    stats['totaal'] = total
    order = {l: i for i, l in enumerate(lanes + ['?'])}
    cands.sort(key=lambda x: (order.get(x['lane'], 99), -x['belang'], -x['sl']))
    out_path = os.path.join(HERE, f'{slug}.txt')
    write_list(out_path, title, stats, cands, skipped)
    print(f'{len(cands)} kandidaten → {os.path.relpath(out_path)}', file=sys.stderr)


# Flags that keep a candidate out of an automatic list (it goes to the exclusion list instead).
EXCLUDE = [('lijkt op:', 'mogelijk dubbel'), ('hetzelfde als', 'volgens Wikidata hetzelfde als een item op de kaart'),
           ('jaar; klopt dat?', 'onwaarschijnlijke levensduur'), ('legendarisch', 'legendarisch'),
           ('datum zeer onzeker', 'datum zeer onzeker'), ('laag onbekend', 'laag onbekend')]
EXTRA_MAX_BELANG = 3   # own items keep the top


def token_year(tok):
    """Date token back to a year, for sorting: '1356', 'ca.-600', '66Ma'."""
    m = re.fullmatch(r'(?:ca\.)?(-?[\d.]+)(ka|Ma|Ga)?', tok)
    if not m:
        return 0
    v = float(m.group(1))
    return NOW - v * {'ka': 1e3, 'Ma': 1e6, 'Ga': 1e9}[m.group(2)] if m.group(2) else v


def clean(s):
    s = re.sub(r'\s+', ' ', (s or '').replace('|', '/')).strip()
    return s[:1].upper() + s[1:]


def read_ids(name):
    """Wikidata ids at the start of the lines of a hand-kept list (toestaan.tsv, weglaten.tsv)."""
    path = os.path.join(HERE, name)
    if not os.path.exists(path):
        return set()
    return set(re.findall(r'^(Q\d+)', open(path, encoding='utf-8').read(), re.M))


def prune_extra():
    """Remove the ids in weglaten.tsv from every extra list, without asking Wikipedia anything."""
    drop = read_ids('weglaten.tsv')
    extra_dir = os.path.join(MAP, 'extra')
    total = 0
    for f in sorted(os.listdir(extra_dir)):
        if not f.endswith('.txt') or f == 'bronnen.txt':
            continue
        path = os.path.join(extra_dir, f)
        lines = open(path, encoding='utf-8').read().split('\n')
        keep = [l for l in lines if l.startswith('#') or not any(f'| {q} |' in l for q in drop)]
        if len(keep) < len(lines):
            open(path, 'w', encoding='utf-8').write('\n'.join(keep))
            print(f'{len(lines) - len(keep)} weg uit extra/{f}', file=sys.stderr)
            total += len(lines) - len(keep)
    print(f'{total} items weggelaten ({len(drop)} ID\'s in weglaten.tsv)', file=sys.stderr)


def write_extra(slug, title, cands, lanes):
    """Automatic list for the map: tijdkaart/extra/<slug>.txt. Excluded items: _kandidaten/<slug>-uitgesloten.txt."""
    extra_dir = os.path.join(MAP, 'extra')
    os.makedirs(extra_dir, exist_ok=True)
    path = os.path.join(extra_dir, f'{slug}.txt')
    # Items already in another extra list stay there.
    elsewhere = set()
    for f in os.listdir(extra_dir):
        if f.endswith('.txt') and f not in (f'{slug}.txt', 'bronnen.txt'):
            elsewhere |= set(re.findall(r'\|\s*(Q\d+)\s*\|', open(os.path.join(extra_dir, f), encoding='utf-8').read()))
    # toestaan.tsv: ids that may go in despite a warning; weglaten.tsv: ids that never go in.
    # Both checked by hand; weglaten wins.
    allow = read_ids('toestaan.tsv')
    drop = read_ids('weglaten.tsv')
    keep, out = [], []
    for c in cands:
        if c['q'] in drop:
            why = 'weggelaten (weglaten.tsv)'
        else:
            why = None if c['q'] in allow else next((label for key, label in EXCLUDE for f in c['flags'] if key in f), None)
        if why:
            out.append((why, c))
        elif c['q'] not in elsewhere:
            keep.append(c)
    order = {l: i for i, l in enumerate(lanes)}
    keep.sort(key=lambda x: (order.get(x['lane'], 99), token_year(x['start'])))
    lines = [f'# Tijdkaart: automatische lijst uit {title}, gemaakt op {date.today().isoformat()}',
             '# met tijdkaart/_kandidaten/kandidaten.py --extra. Niet nagekeken; niet met de hand bewerken,',
             '# want opnieuw draaien overschrijft dit bestand. Een item houden? Zet het in gebeurtenissen.txt:',
             '# dan wint dat (zelfde Wikidata-ID) en valt het hier vanzelf weg.',
             '# Uitzetten: een # voor de regel in bronnen.txt.',
             '#',
             '# start | eind | laag | belang | naam | beschrijving | wikidata | name-en | description-en', '']
    for c in keep:
        b = min(c['belang'], EXTRA_MAX_BELANG)
        lines.append(' | '.join([c['start'], c['eind'], c['lane'], str(b), clean(c['nl']), clean(c['dnl']), c['q'],
                                 clean(c['en']), clean(c['den'])]))
    with open(path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines) + '\n')
    excl = os.path.join(HERE, f'{slug}-uitgesloten.txt')
    with open(excl, 'w', encoding='utf-8') as f:
        f.write(f'# Niet in extra/{slug}.txt gezet ({len(out)}), met de reden. Ter controle; verandert niets.\n\n')
        for why, c in sorted(out, key=lambda x: (x[0], -x[1]['sl'])):
            f.write(f"{why:<28} {c['nl']} ({c['start']}) {c['q']}\n")
            for fl in c['flags']:
                f.write(f'{"":<28}   ! {fl}\n')
    print(f'{len(keep)} items → {os.path.relpath(path)}; {len(out)} uitgesloten → {os.path.relpath(excl)}'
          + (f'; {len([c for c in cands if c["q"] in elsewhere])} staan al in een andere extra lijst' if elsewhere else ''),
          file=sys.stderr)


def write_list(path, title, stats, cands, skipped):
    o = []
    w = o.append
    w(f'# Kandidaten · {title} · opgehaald {date.today().isoformat()}')
    w(f"# {stats['artikelen']} artikelen: {stats['al']} staan al op de kaart (zelfde Wikidata-ID), "
      f"{len(skipped['dubbel'])} met dezelfde naam, {len(skipped['geen'])} zonder datum, "
      f"{len(skipped['datum'])} met een onmogelijke datum, {len(skipped['onbekend'])} niet gevonden.")
    rest = stats['totaal'] - len(cands)
    w(f"# Over: {stats['totaal']}. Hieronder de {len(cands)} met de meeste taalversies, per laag, hoogste belang eerst."
      + (f' De overige {rest}: draai opnieuw met --max 0.' if rest else ''))
    w('#')
    w('# Zet een x tussen de haken voor wat erin moet. Elk veld mag je aanpassen.')
    w('# Beschrijvingen zijn een concept uit Wikidata; leeg mag ook, dan schrijf ik er een.')
    w('# Belang: voorgesteld uit het aantal Wikipedia-taalversies, vergeleken met de items in dezelfde laag')
    w('# (zelfde verdeling als in de laag, hoogstens 4; een 5 kies je zelf).')
    w('# Regels met ! zijn waarschuwingen. Dit bestand verandert de kaart niet; dat doen we samen.')
    lane = None
    for c in cands:
        if c['lane'] != lane:
            lane = c['lane']
            w('')
            w(f'# ---------------------------------------------------------------- {lane}')
        w('')
        info = f"{c['sl']} taalversies" + (f", meer dan {c['pct']}% van de laag" if c['pct'] is not None else '')
        w(f"[ ] {c['nl']:<44} belang {c['belang']}   ({info})")
        w(f"    {c['start']} | {c['eind']} | {c['q']}")
        w(f"    NL: {c['dnl']}")
        w(f"    EN: {c['en']} | {c['den']}")
        for f in c['flags']:
            w(f'    ! {f}')
    w('')
    w('# ---------------------------------------------------------------- overgeslagen (ter info)')
    for key, label in (('dubbel', 'zelfde naam als een item op de kaart'), ('datum', 'onmogelijke datum'),
                       ('geen', 'zonder datum in Wikidata'), ('onbekend', 'geen Wikidata-item gevonden')):
        lst = skipped[key]
        if lst:
            more = f' … en {len(lst) - 40} meer' if len(lst) > 40 else ''
            w(f'# {label} ({len(lst)}): ' + ', '.join(lst[:40]) + more)
    with open(path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(o) + '\n')


# ------------------------------------------------------------ categories
# tijdkaart/categorieen.txt (kept by hand) says which items belong together;
# this writes tijdkaart/categorie-leden.txt (the Wikidata ids of the members that
# are on the map) and a review list _kandidaten/categorieen-controle.txt.
CAT_IN = os.path.join(MAP, 'categorieen.txt')
CAT_OUT = os.path.join(MAP, 'categorie-leden.txt')
CAT_REVIEW = os.path.join(HERE, 'categorieen-controle.txt')
CLAIMS_CACHE = os.path.join(HERE, '.cache', 'categorie-claims.json')
VA_CACHE = os.path.join(HERE, '.cache', 'vital-secties.json')


def map_qids():
    # Wikidata id -> name, for the own items and the extra lists that are switched on.
    files = ['gebeurtenissen.txt']
    for line in open(os.path.join(MAP, 'extra', 'bronnen.txt'), encoding='utf-8'):
        line = line.strip()
        if line and not line.startswith('#'):
            files.append(os.path.join('extra', line))
    out = {}
    for f in files:
        path = os.path.join(MAP, f)
        if not os.path.exists(path):
            continue
        for line in open(path, encoding='utf-8'):
            c = [x.strip() for x in line.split('|')]
            if not line.startswith('#') and len(c) > 6 and re.fullmatch(r'Q\d+', c[6]) and c[6] not in out:
                out[c[6]] = c[4]
    return out


def read_categories():
    cats, errors = [], []
    for n, line in enumerate(open(CAT_IN, encoding='utf-8'), 1):
        line = line.split('#', 1)[0].strip()
        if not line:
            continue
        f = [x.strip() for x in line.split('|')]
        if len(f) < 3 or not f[0] or not f[2]:
            errors.append(f'regel {n}: verwacht naam | naam-en | regel [| +Q.. -Q..]')
            continue
        terms = []
        for t in f[2].split('&'):
            t = t.strip()
            m = re.fullmatch(r'(P\d+)=((?:Q\d+,?)+)', t.replace(' ', ''))
            v = re.fullmatch(r'va=([^:]+):(.+)', t)
            if m:
                terms.append(('p', m.group(1), set(m.group(2).strip(',').split(','))))
            elif v:
                terms.append(('va', v.group(1).strip(), v.group(2).strip().lower()))
            else:
                errors.append(f'regel {n}: onbekende regel "{t}"')
        hand = f[3].split() if len(f) > 3 else []
        cats.append({'naam': f[0], 'en': f[1], 'terms': terms,
                     'plus': {h[1:] for h in hand if h.startswith('+')}, 'min': {h[1:] for h in hand if h.startswith('-')}})
    return cats, errors


def fetch_claims(qids):
    # All item-valued statements of the map items, cached for CACHE_DAYS.
    try:
        cache = json.load(open(CLAIMS_CACHE))
    except (OSError, ValueError):
        cache = {}
    fresh = lambda q: q in cache and time.time() - cache[q].get('_t', 0) < CACHE_DAYS * 86400
    todo = sorted(q for q in qids if not fresh(q))
    for i in range(0, len(todo), 50):
        d = get(WD, {'action': 'wbgetentities', 'ids': '|'.join(todo[i:i + 50]), 'props': 'claims'})
        for q, e in d.get('entities', {}).items():
            c = {}
            for p, cs in e.get('claims', {}).items():
                vals = [x['mainsnak']['datavalue']['value']['id'] for x in cs
                        if isinstance(x.get('mainsnak', {}).get('datavalue', {}).get('value'), dict)
                        and 'id' in x['mainsnak']['datavalue']['value']]
                if vals:
                    c[p] = vals
            cache[q] = {'_t': time.time(), 'c': c}
        print(f'  Wikidata {min(i + 50, len(todo))}/{len(todo)}', file=sys.stderr, flush=True)
    os.makedirs(os.path.dirname(CLAIMS_CACHE), exist_ok=True)
    json.dump(cache, open(CLAIMS_CACHE, 'w'))
    return {q: cache[q]['c'] for q in qids if q in cache}


def vital_section(page, heading, cache):
    # Wikidata ids of the articles under a heading (and its subheadings) of a level-4 Vital articles page.
    key = page
    if key not in cache or time.time() - cache[key]['_t'] > CACHE_DAYS * 86400:
        _, rows = read_vital(vital_page(4, page))
        ids = resolve_titles(sorted({t for _, t in rows}))
        cache[key] = {'_t': time.time(), 'rows': [[sec, ids.get(t)] for sec, t in rows]}
    # The heading must start the section path: "writers" is not "directors, producers and screenwriters".
    return {q for sec, q in cache[key]['rows'] if q and sec.lower().startswith(heading)}


def categories():
    cats, errors = read_categories()
    for e in errors:
        print('categorieen.txt ' + e, file=sys.stderr)
    on_map = map_qids()
    claims = fetch_claims(list(on_map))
    try:
        va = json.load(open(VA_CACHE))
    except (OSError, ValueError):
        va = {}
    out = ['# Gegenereerd door kandidaten.py --categorieen op ' + date.today().isoformat() + '. Niet met de hand',
           '# aanpassen: wijzig categorieen.txt en draai het script opnieuw.',
           '# naam | Wikidata-ID\'s van de leden die op de kaart staan, meeste Wikipedia-taalversies eerst', '']
    review = ['Categorieën: leden op de kaart (ter controle; niet gepubliceerd)', '']
    found = []
    for c in cats:
        members = set(on_map)
        for t in c['terms']:
            if t[0] == 'p':
                members = {q for q in members if t[2] & set(claims.get(q, {}).get(t[1], []))}
            else:
                members &= vital_section(t[1], t[2], va)
        members = (members | (c['plus'] & set(on_map))) - c['min']
        for q in sorted(c['plus'] - set(on_map)):
            print(f'  {c["naam"]}: {q} staat niet op de kaart', file=sys.stderr)
        found.append((c, members))
    # Language versions decide which members the page shows first when not all fit.
    ent = fetch_entities(sorted(set().union(*(m for _, m in found))), load_cache())
    for c, members in found:
        ids = sorted(members, key=lambda q: (-ent.get(q, {}).get('sl', 0), int(q[1:])))
        out.append(f'{c["naam"]} | ' + ' '.join(ids))
        review.append(f'{c["naam"]} ({len(ids)}): ' + ', '.join(on_map[q] for q in ids))
        print(f'{len(ids):4}  {c["naam"]}', file=sys.stderr)
    os.makedirs(os.path.dirname(VA_CACHE), exist_ok=True)
    json.dump(va, open(VA_CACHE, 'w'))
    open(CAT_OUT, 'w', encoding='utf-8').write('\n'.join(out) + '\n')
    open(CAT_REVIEW, 'w', encoding='utf-8').write('\n'.join(review) + '\n')
    print(f'Geschreven: {os.path.relpath(CAT_OUT, os.path.dirname(MAP))} en {os.path.relpath(CAT_REVIEW, os.path.dirname(MAP))}',
          file=sys.stderr)


if __name__ == '__main__':
    main()
