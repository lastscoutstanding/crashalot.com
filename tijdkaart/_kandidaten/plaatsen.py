#!/usr/bin/env python3
"""Places for the world map, from Wikidata.

    python3 tijdkaart/_kandidaten/plaatsen.py

Looks up a place for every item with a Wikidata id (own items and the extra lists that
are switched on) and writes kaart/plekken.txt. That file is generated: corrections go in
plaatsen.txt, which always wins. gebeurtenissen.txt is never touched.
People: place of birth, else place of death. Other items: own coordinates, else the place
where something was made, found, founded or happened, else the capital. A continent or
ocean (TOO_WIDE) says too little and is skipped. Cache in .cache/plekken.json, 30 days.

Also writes kaart/namen-nl.txt: Dutch names of the realms in kaart/grenzen/ (run _kaart/mkkaart.py first),
and controle-plekken.txt, a local list to check by hand.
"""
import glob
import json
import math
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kandidaten as K

CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.cache', 'plekken.json')
OUT = os.path.join(K.MAP, 'kaart', 'plekken.txt')
PERSON = [('P19', 'geboren'), ('P20', 'overleden')]
THING = [('P1071', 'gemaakt'), ('P189', 'gevonden'), ('P740', 'ontstaan'), ('P276', 'plek'), ('P36', 'hoofdstad'), ('P159', 'zetel')]
UP = ('P131', 'P276')    # a place without coordinates: the place it lies in
TOO_WIDE = {'Europa', 'West-Europa', 'Noordwest-Europa', 'Noord-Europa', 'Oost-Europa', 'Centraal-Europa', 'Continentaal Europa',
            'Central and Eastern Europe', 'Eurazië', 'Azië', 'Centraal-Azië', 'Afrika', 'Midden-Oosten', 'Noord-Amerika', 'Zuid-Amerika',
            'Latijns-Amerika', 'Hispano-Amerika', 'Atlantische Oceaan', 'Grote Oceaan', 'Indische Oceaan'}
KEEP = {p for p, _ in PERSON + THING} | set(UP) | {'P31'}


def best(claims):
    """Statements in order: preferred rank first, deprecated left out."""
    ok = [c for c in claims if c.get('rank') != 'deprecated' and c['mainsnak'].get('datavalue')]
    ok.sort(key=lambda c: c.get('rank') != 'preferred')
    return [c['mainsnak']['datavalue']['value'] for c in ok]


def fetch(ids, cache):
    todo = sorted(q for q in ids if time.time() - cache.get(q, {}).get('_t', 0) > K.CACHE_DAYS * 86400)
    for i in range(0, len(todo), 50):
        d = K.get(K.WD, {'action': 'wbgetentities', 'ids': '|'.join(todo[i:i + 50]), 'props': 'claims|labels', 'languages': 'nl|en'})
        for q, e in d.get('entities', {}).items():
            cl = e.get('claims', {})
            co = [v for v in best(cl.get('P625', [])) if v.get('globe', '').endswith('/Q2')]   # on Earth
            lab = e.get('labels', {})
            cache[q] = {'_t': time.time(), 'c': [round(co[0]['latitude'], 3), round(co[0]['longitude'], 3)] if co else None,
                        'p': {p: [v['id'] for v in best(cl[p]) if isinstance(v, dict) and 'id' in v][:3] for p in KEEP if p in cl},
                        'nl': lab.get('nl', {}).get('value', ''), 'en': lab.get('en', {}).get('value', '')}
        print(f'  Wikidata {min(i + 50, len(todo))}/{len(todo)}', flush=True)
        json.dump(cache, open(CACHE, 'w'))


def main():
    names = K.map_qids()
    try:
        cache = json.load(open(CACHE))
    except (OSError, ValueError):
        cache = {}
    fetch(names, cache)
    routes = {}
    for q in names:
        p = cache.get(q, {}).get('p', {})
        human = K.HUMAN in p.get('P31', [])
        routes[q] = [(x, kind) for prop, kind in (PERSON if human else THING) for x in p.get(prop, [])[:1]]
    fetch({x for r in routes.values() for x, _ in r}, cache)
    up = {y for r in routes.values() for x, _ in r if not cache.get(x, {}).get('c') for prop in UP for y in cache.get(x, {}).get('p', {}).get(prop, [])[:1]}
    fetch(up, cache)

    def coords(x):
        e = cache.get(x, {})
        if e.get('c'):
            return e['c']
        for prop in UP:
            for y in e.get('p', {}).get(prop, [])[:1]:
                if cache.get(y, {}).get('c'):
                    return cache[y]['c']
        return None

    rows, none = [], []
    for q, name in names.items():
        e = cache.get(q, {})
        hit = None
        if e.get('c') and K.HUMAN not in e.get('p', {}).get('P31', []):
            hit = (e['c'], 'zelf', '', '')
        else:
            for x, kind in routes[q]:
                c = coords(x)
                if c and cache[x]['nl'] not in TOO_WIDE:
                    hit = (c, kind, cache[x]['nl'] or cache[x]['en'], cache[x]['en'] or cache[x]['nl'])
                    break
        if hit:
            (la, lo), kind, nl, en = hit
            rows.append(f'{q} | {la:g},{lo:g} | {kind} | {nl.replace("|", "/")} | {en.replace("|", "/")}')
        else:
            none.append(name)
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write('# Tijdkaart: plekken voor de wereldkaart, uit Wikidata, gemaakt op ' + time.strftime('%Y-%m-%d') + '\n'
                '# met tijdkaart/_kandidaten/plaatsen.py. Niet met de hand bewerken: verbeteringen horen in plaatsen.txt.\n'
                '# Wikidata-ID | breedte,lengte | soort | plaats | place\n' + '\n'.join(rows) + '\n')
    print(f'{len(rows)} plekken, {len(none)} zonder plek')
    realm_names(cache)
    review(rows, names)


def realm_names(cache):
    en = {}
    for f in glob.glob(os.path.join(K.MAP, 'kaart', 'grenzen', '*.txt')):
        for line in open(f, encoding='utf-8'):
            n, q = line.split('|')[:2]
            if q.startswith('Q'):
                en[q] = n
    fetch(en, cache)
    out = [f"{q} | {cache[q]['nl'].replace('|', '/')}" for q in sorted(en) if cache.get(q, {}).get('nl') and cache[q]['nl'] != en[q]]
    with open(os.path.join(K.MAP, 'kaart', 'namen-nl.txt'), 'w', encoding='utf-8') as f:
        f.write('# Generated by _kandidaten/plaatsen.py: Dutch names of realms, from Wikidata\n' + '\n'.join(out) + '\n')
    print(f'{len(out)} Nederlandse rijknamen van {len(en)}')


def km(a, b):
    (la, lo), (lb, mo) = [[math.radians(float(x)) for x in p.split(',')[:2]] for p in (a, b)]
    return 6371 * math.acos(max(-1, min(1, math.sin(la) * math.sin(lb) + math.cos(la) * math.cos(lb) * math.cos(lo - mo))))


def review(rows, names):
    """Own items: which place the map uses, where it comes from, and what looks odd."""
    own = {}
    for line in open(os.path.join(K.MAP, 'plaatsen.txt'), encoding='utf-8'):
        if '|' in line and not line.startswith('#'):
            n, p = [x.strip() for x in line.split('|')[:2]]
            own[n] = p
    wd = {r.split(' | ')[0]: r.split(' | ')[1:4] for r in rows}
    out = {'geen': [], 'verschil': [], 'hand': [], 'wikidata': []}
    for line in open(os.path.join(K.MAP, 'gebeurtenissen.txt'), encoding='utf-8'):
        if line.startswith('#') or '|' not in line:
            continue
        c = [x.strip() for x in line.split('|')]
        n, q = c[4], next((x for x in c[5:8] if x[:1] == 'Q' and x[1:].isdigit()), '')
        w, o = wd.get(q), own.get(n)
        if c[2] in ('tijdvak', 'periode') and not o and not w:
            continue
        if o and w and o[0] in '-0123456789' and km(o, w[0]) > 300:
            out['verschil'].append(f'{n} | hand {o.split(";")[0]} | Wikidata {w[0]} ({w[1]} {w[2]}) | {km(o, w[0]):.0f} km')
        elif o:
            out['hand'].append(f'{n} | {o}')
        elif w:
            out['wikidata'].append(f'{n} | {w[0]} | {w[1]} {w[2]}')
        else:
            out['geen'].append(f'{n} | {q}')
    head = {'geen': 'Geen plek (staat niet op de kaart)', 'verschil': 'plaatsen.txt en Wikidata liggen ver uit elkaar (plaatsen.txt geldt)',
            'hand': 'Met de hand, uit plaatsen.txt', 'wikidata': 'Uit Wikidata'}
    with open(os.path.join(K.HERE, 'controle-plekken.txt'), 'w', encoding='utf-8') as f:
        for k, t in head.items():
            f.write(f'== {t}: {len(out[k])}\n' + '\n'.join(out[k]) + '\n\n')
    print({k: len(v) for k, v in out.items()})


if __name__ == '__main__':
    main()
