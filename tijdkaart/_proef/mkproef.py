"""Makes wereld-data.json for the map trial page: borders for a few years and past coastlines.
Usage: python3 -I mkproef.py cliopatria.geojson <dir with *Ma_CS_v7.shp> wereld-data.json
Borders:    Cliopatria (Seshat), CC BY 4.0, https://github.com/Seshat-Global-History-Databank/cliopatria
Coastlines: PaleoMAP PaleoCoastlines v7 (Kocsis & Scotese), CC BY 4.0, https://zenodo.org/records/7994000
Positions:  GPlates Web Service, model PALEOMAP."""
import concurrent.futures, glob, json, os, re, struct, sys, urllib.request

YEARS = [-3000, -2300, -1500, -1000, -650, -500, -323, -200, 1, 117, 300, 500, 750, 814, 1000, 1200, 1279,
         1400, 1500, 1600, 1700, 1812, 1880, 1914, 1938, 1960, 2000, 2024]
STEPS = [5, 15, 25, 35, 50, 65, 80, 95, 105, 120, 135, 150, 165, 180, 200, 220, 240, 250, 265, 285, 300, 320,
         340, 355, 375, 390, 410, 425, 445, 465, 480, 500, 515, 535]
# Present-day finding places (lat, lon) of deep-time items; approximate, entered by hand
PLACES = {
    'Inslag Chicxulub': (21.4, -89.5), 'Himalaya begint te rijzen': (28, 87), 'Tyrannosaurus rex': (47, -107),
    'Archaeopteryx': (48.9, 11.1), 'Tiktaalik': (77.2, -86.2), 'Cambrische explosie': (51.4, -116.5),
    'Eerste gewervelden': (24.7, 102.9), 'Eerste reptielen': (45.7, -64.4), 'Eerste bossen': (42.3, -74),
    'Eerste insecten': (57.3, -2.8), 'Ediacara-fauna': (-31.3, 138.6), 'Eerste bloemplanten': (41.5, 120.8),
    'Eerste zoogdieren': (33.5, -101), 'Dinosauriërs': (-30.1, -67.9), 'De Grote Sterfte': (66, 95),
    'Massa-extinctie Trias-Jura': (32, -6), 'Walvissen terug naar zee': (33.6, 72.5),
}


def encode(rings, q, smallest):
    out = []
    for r in rings:
        xs, ys = [p[0] for p in r], [p[1] for p in r]
        if max(max(xs) - min(xs), max(ys) - min(ys)) < smallest:
            continue
        nums, last = [], None
        for x, y in r:
            c = (round(x * q), round(y * q))
            if c != last:
                nums += c if last is None else (c[0] - last[0], c[1] - last[1])
                last = c
        if len(nums) >= 8:
            out.append(' '.join(map(str, nums)))
    return ';'.join(out)


def shp_rings(path):
    b, pos = open(path, 'rb').read(), 100
    while pos < len(b):
        size = struct.unpack('>i', b[pos + 4:pos + 8])[0] * 2
        rec = b[pos + 8:pos + 8 + size]
        pos += 8 + size
        kind = struct.unpack('<i', rec[:4])[0]
        if kind not in (5, 15, 25):
            continue
        np, n = struct.unpack('<2i', rec[36:44])
        parts = list(struct.unpack('<%di' % np, rec[44:44 + 4 * np])) + [n]
        xy = struct.unpack('<%dd' % (2 * n), rec[44 + 4 * np:44 + 4 * np + 16 * n])
        for a, z in zip(parts, parts[1:]):
            yield [(xy[2 * i], xy[2 * i + 1]) for i in range(a, z)]


def moved(ma):
    pts = ','.join('%g,%g' % (lon, lat) for lat, lon in PLACES.values())
    url = 'https://gws.gplates.org/reconstruct/reconstruct_points/?points=%s&time=%d&model=PALEOMAP' % (pts, ma)
    return [[round(y, 1), round(x, 1)] if abs(y) <= 90 else None
            for x, y in json.load(urllib.request.urlopen(url, timeout=40))['coordinates']]


feats = json.load(open(sys.argv[1]))['features']
shapes, per, index = [], [], {}
for y in YEARS:
    ids = []
    for i, f in enumerate(feats):
        p = f['properties']
        if not (p['FromYear'] <= y <= p['ToYear']) or p['Type'] != 'POLITY' or p['Name'].startswith('('):
            continue
        if i not in index:
            g = f['geometry']
            polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
            d = encode((r for poly in polys for r in poly), 10, 0.5)
            index[i] = len(shapes) if d else None
            if d:
                shapes.append({'n': p['Name'], 'q': p['Wikidata'], 'w': p['Wikipedia'], 'a': round(p['Area'] / 1000), 'd': d})
        if index[i] is not None:
            ids.append(index[i])
    per.append(ids)
land = [encode(shp_rings(os.path.join(sys.argv[2], '%dMa_CS_v7.shp' % ma)), 5, 1.5) for ma in STEPS]
with concurrent.futures.ThreadPoolExecutor(4) as pool:
    pos = list(pool.map(moved, STEPS))
data = {'grenzen': {'jaren': YEARS, 'vormen': shapes, 'per': per}, 'land': {'ma': STEPS, 'd': land},
        'plek': {n: {'nu': list(c), 'toen': [p[i] for p in pos]} for i, (n, c) in enumerate(PLACES.items())}}
s = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
open(sys.argv[3], 'w').write(s)
print('borders', len(shapes), sum(len(x['d']) for x in shapes) // 1000, 'kB; land', sum(map(len, land)) // 1000, 'kB; total', len(s) // 1000, 'kB')
