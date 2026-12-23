// wereld.js: the world map above the time line. Drawing, input and data of the map.
// Everything about time, items and texts comes from app.js through `host`; colours from theme.css.
// Data: kaart/ (generated, see _kaart/mkkaart.py and _kandidaten/plaatsen.py) and plaatsen.txt (by hand).
(() => {
    'use strict';
    const T = window.Tijd;
    const rad = Math.PI / 180;
    // Miller projection in radians; y points down.
    const proj = (lat, lon) => [lon * rad, -1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * lat * rad))];
    const unproj = (x, y) => [(Math.atan(Math.exp(-y / 1.25)) - Math.PI / 4) / 0.4 / rad, x / rad];

    const REGIOS = [['wereld'], ['europa', 35, -12, 61, 42], ['middellandse', 29, -8, 47, 38], ['oosten', 12, 25, 43, 66],
        ['azie', -5, 60, 55, 146], ['afrika', -36, -20, 38, 53], ['amerika', -56, -130, 60, -32], ['nederland', 50.6, 2.8, 53.7, 7.5]];
    const DEEP = 3e6;        // years ago: from here the past coastlines
    const DEEPEST = 545e6;   // no map before this
    const STAND = 0.5;       // default share of the map in the height
    const ZIJ_MIN = 900;     // px: from this width there is a side panel
    const LIST_MAX = 80;     // items listed for one ring
    const FONT = '"Instrument Sans", "Helvetica Neue", Arial, sans-serif';

    // Circle on the globe (lat, lon, km) as a projected ring
    function circle([lat, lon, km]) {
        const d = km / 6371, la = lat * rad, out = [];
        for (let i = 0; i < 48; i++) {
            const h = i / 48 * 2 * Math.PI;
            const la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(h));
            const dl = Math.atan2(Math.sin(h) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(la2));
            out.push(proj(la2 / rad, lon + dl / rad));
        }
        return out;
    }
    // "x y dx dy ...;..." in 1/q degree -> Path2D, plus the middle and width of the largest ring (for a name)
    function shape(d, q) {
        const p = new Path2D();
        let main = null, max = 0;
        for (const ring of d.split(';')) {
            const n = ring.split(' ').map(Number);
            let x = 0, y = 0, x0 = 9, x1 = -9, area = 0, sx = 0, sy = 0, vx = 0, vy = 0;
            for (let i = 0; i < n.length; i += 2) {
                x += n[i]; y += n[i + 1];
                const [px, py] = proj(Math.max(-89, Math.min(89, y / q)), x / q);
                if (i) {
                    p.lineTo(px, py);
                    const c = vx * py - px * vy;
                    area += c; sx += (vx + px) * c; sy += (vy + py) * c;
                } else p.moveTo(px, py);
                vx = px; vy = py; x0 = Math.min(x0, px); x1 = Math.max(x1, px);
            }
            p.closePath();
            if (Math.abs(area) > max) { max = Math.abs(area); main = { x: sx / (3 * area), y: sy / (3 * area), w: x1 - x0 }; }
        }
        return { p, main };
    }
    const rows = (text) => text.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#'));

    // plaatsen.txt: name | lat,lon  or  lat,lon,km; ...  or  route lat,lon; ... / ...  or  gebied Q1 Q2
    function parsePlaces(text) {
        const map = new Map(), errors = [];
        text.split(/\r?\n/).forEach((line, i) => {
            if (!line.trim() || line.trim().startsWith('#')) return;
            const [name, spec] = line.split('|').map((s) => s.trim());
            const pts = (s) => s.split(';').map((p) => {
                const n = p.split(',').map((x) => (x.trim() ? Number(x) : NaN));
                if (n.length < 2 || n.length > 3 || n.some((x) => !Number.isFinite(x)) || Math.abs(n[0]) > 85 || Math.abs(n[1]) > 180) throw new Error(`onbekende plek "${p.trim()}"`);
                return n;
            });
            try {
                if (!name || !spec) throw new Error('verwacht: naam | plek');
                const e = map.get(name) || {};
                if (/^gebied\s/i.test(spec)) e.realms = spec.match(/Q\d+/g) || [];
                else if (/^geen$/i.test(spec)) e.none = true;
                else if (/^route\s/i.test(spec)) {
                    e.route = spec.slice(5).split('/').map((s) => pts(s).map(([la, lo]) => proj(la, lo)));
                    e.xy = e.route[0][0];
                } else {
                    const ps = pts(spec);
                    e.xy = proj(ps[0][0], ps[0][1]);
                    if (ps[0].length > 2) e.area = ps.map((c) => circle(c.length > 2 ? c : [...c, 100]));
                }
                map.set(name, e);
            } catch (err) { errors.push(`regel ${i + 1}: ${err.message}`); }
        });
        return { map, errors };
    }

    function create(host) {
        const $ = (s) => document.querySelector(s);
        const werk = $('#werk'), box = $('#wereld'), side = $('#w-zij'), insetBox = $('#w-inzet'), divider = $('#deler'), card = $('#w-paneel');
        const css = getComputedStyle(document.documentElement), seen = {};
        const c = (n) => (seen[n] ??= css.getPropertyValue(n).trim());
        const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
        const button = (cls, text, act) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', act); return b; };

        const main = { c: $('#w-kaart'), x: 0, y: 0, k: 0, whole: true }, inset = { c: $('#w-inzetkaart'), x: 0, y: 0, k: 0 };
        const saved = host.load('tk.kaart', null) || {};
        let open = !!saved.open, share = saved.deel > 0.1 && saved.deel < 0.95 ? saved.deel : STAND, right = saved.kant === 'rechts';
        let borders = saved.grenzen !== false, follow = saved.volg !== false;
        let ref = 0.5;             // reference moment: a fixed place on the time line, as a fraction of its width
        let data = null, loading = null, playing = false, dirty = false, now = null, groups = [], insetGroups = [], realm = null, cardFill = null;
        const store = () => host.save('tk.kaart', { open, deel: share, kant: right ? 'rechts' : 'links', grenzen: borders, volg: follow });

        // ------------------------------------------------------------ data
        const get = async (f, fresh) => {
            const ask = () => fetch(f, fresh ? { cache: 'no-cache' } : undefined);
            const r = await ask().catch(() => new Promise((ok) => setTimeout(ok, 800)).then(ask));   // a dropped connection: once more
            if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`);
            return r.text();
        };
        async function loadData() {
            const opt = (f, fresh) => get(f, fresh).catch((e) => { console.warn(`Tijdkaart: ${e.message}`); return ''; });
            const [coast, eras, past, wd, own, moved, names] = await Promise.all([get('kaart/kust.txt'), opt('kaart/grenzen.txt'), opt('kaart/oer.txt'),
                opt('kaart/plekken.txt'), opt('plaatsen.txt', true), opt('kaart/oer-plekken.txt'), opt('kaart/namen-nl.txt')]);
            const places = parsePlaces(own);
            if (places.errors.length) console.warn('Tijdkaart: fouten in plaatsen.txt\n' + places.errors.join('\n'));
            data = {
                coast: shape(coast, 50).p,
                eras: rows(eras).map((l) => { const [a, b] = l.split('|').map(Number); return { a, b, list: null }; }),
                past: rows(past).map((l) => ({ ma: Number(l), p: null })),
                wd: new Map(rows(wd).map((l) => { const [q, p, kind, nl, en] = l.split('|').map((s) => s.trim()); return [q, { xy: proj(...p.split(',').map(Number)), kind, nl, en }]; })),
                own: places.map,
                moved: new Map(rows(moved).map((l) => { const [n, s] = l.split(' | '); return [n, s.trim().split(' ').map((p) => (p === '-' ? null : proj(...p.split(',').map(Number))))]; })),
                names: new Map(rows(names).map((l) => l.split('|').map((s) => s.trim()))),
            };
            index();
        }
        // Items with their place, most important first. Again whenever the items change.
        let placed = [], byRealm = new Map(), hasPlace = new Map();
        function index() {
            if (!data) return;
            placed = []; byRealm = new Map(); hasPlace = new Map();
            const all = host.items(), names = new Set();
            for (const it of all) {
                if (it.eigen) continue;          // own data: no places, nothing is looked up
                names.add(it.naam);
                const own = !it.extra ? data.own.get(it.naam) : null, wd = it.qid ? data.wd.get(it.qid) : null;
                const own2 = own || (it.extra && data.own.get(it.naam)) || null;
                for (const q of [it.qid, ...((own2 && own2.realms) || [])]) if (q && !byRealm.has(q)) byRealm.set(q, it);
                if (own2 && own2.none) continue;
                const xy = (own2 && own2.xy) || (wd && wd.xy);
                if (!xy) continue;
                const e = { it, xy, route: own2 && own2.route, area: own2 && own2.area, wd: own2 && own2.xy ? null : wd, moved: data.moved.get(it.naam) || null };
                placed.push(e); hasPlace.set(it, e);
            }
            placed.sort((p, q) => q.it.belang - p.it.belang || (p.it.extra ? 1 : 0) - (q.it.extra ? 1 : 0));
            const stale = [...data.own.keys()].filter((n) => !names.has(n));
            if (stale.length && host.complete()) console.warn('Tijdkaart: plaatsen.txt noemt items die niet (meer) bestaan:\n' + stale.join('\n'));
            regionKey = '';
        }
        function era(year) {
            const i = data.eras.findIndex((e) => year >= e.a && year <= e.b);
            if (i < 0) return null;
            for (const e of [data.eras[i], ...(playing && data.eras[i + 1] ? [data.eras[i + 1]] : [])]) {
                if (e.list || e.busy) continue;
                e.busy = get(`kaart/grenzen/${e.a}.txt`).then((text) => {
                    e.list = rows(text).map((l) => {
                        const [n, q, w, area, spans, d] = l.split('|');
                        return { n, q, w, area: Number(area), spans: spans.split(',').map((s) => s.split(':').map(Number)), d };
                    }).sort((p, q) => q.area - p.area);
                    update();
                }).catch((err) => { console.warn(`Tijdkaart: ${err.message}`); e.list = []; });
            }
            return data.eras[i];
        }
        function pastCoast(s) {
            if (!s.p && !s.busy) s.busy = get(`kaart/oer/${s.ma}.txt`).then((t) => { s.p = shape(t, 5).p; update(); }).catch((err) => console.warn(`Tijdkaart: ${err.message}`));
            return s.p;
        }
        const realmPath = (s) => (s.shape ??= shape(s.d, 10));
        const realmItem = (s) => (s.q && byRealm.get(s.q)) || null;
        const realmName = (s) => { const it = realmItem(s); return it ? host.name(it) : (host.lang() === 'nl' && data.names.get(s.q)) || s.n; };

        // ------------------------------------------------------------ the reference moment
        let lastRealms = [], lastPast = null;
        function moment() {
            const v = host.view(), t = Math.pow(10, T.axis(v.a, v.b).uAt(ref));
            const h = Math.floor(T.NOW - t), year = h < 1 ? h - 1 : h, x = host.t();
            const m = { t, year, label: t > 12000 ? T.formatAgo(t) : T.formatYear(year), deep: t > DEEP, realms: [], note: '' };
            if (!data) return m;
            if (t > DEEPEST) m.note = x.wTeVer;
            else if (m.deep) {
                m.step = data.past.reduce((b, s, i) => (Math.abs(s.ma - t / 1e6) < Math.abs(data.past[b].ma - t / 1e6) ? i : b), 0);
                m.note = x.wKust(data.past[m.step].ma);
                // While the next coastline loads the last one stays, so playing does not flicker.
                m.coast = pastCoast(data.past[m.step]) || lastPast;
                lastPast = m.coast;
            } else if (borders && data.eras.length) {
                const first = data.eras[0].a, last = data.eras[data.eras.length - 1].b;
                if (year < first) m.note = x.wGeenGrens(T.formatYear(first));
                else {
                    const y = Math.min(year, last), e = era(y);
                    if (year > last) m.note = x.wGrens(last);
                    if (e && e.list) lastRealms = e.list.filter((s) => s.spans.some(([a, b]) => a <= y && b >= y));
                    m.realms = lastRealms;
                }
            }
            return m;
        }
        const spot = (e, m) => (m.deep ? (m.step !== undefined && e.moved ? e.moved[m.step] : null) : e.xy);
        // Bring the reference moment into the life of an item, so the map shows its time.
        function refTo(it, v = host.view()) {
            const ax = T.axis(v.a, v.b), a = ax.frac(it.uS), b = ax.frac(it.uE);
            if (b < 0 || a > 1 || (ref >= a && ref <= b)) return;
            ref = Math.max(0.01, Math.min(0.99, it.end ? (Math.max(0, a) + Math.min(1, b)) / 2 : a));
        }

        // ------------------------------------------------------------ map view
        const size = (m) => ({ w: m.c.clientWidth || 1, h: m.c.clientHeight || 1 });
        const NOW_EDGE = [proj(80, 0)[1], proj(-57, 0)[1]], DEEP_EDGE = [proj(86, 0)[1], proj(-86, 0)[1]];
        const edge = (m) => (m === main && now && now.deep ? DEEP_EDGE : NOW_EDGE);
        const kMin = (m) => { const { w, h } = size(m), [t, b] = edge(m); return Math.min(w / (2 * Math.PI), h / (b - t)); };
        const zoomed = () => open && !!data && main.k > kMin(main) * 1.3;
        function clamp(m) {
            const { w, h } = size(m), min = kMin(m), [t, b] = edge(m);
            m.k = Math.min(Math.max(m.k, min), min * 80);
            const hx = w / 2 / m.k, hy = h / 2 / m.k;
            m.x = hx >= Math.PI ? 0 : Math.min(Math.max(m.x, -Math.PI + hx), Math.PI - hx);
            m.y = 2 * hy >= b - t ? (t + b) / 2 : Math.min(Math.max(m.y, t + hy), b - hy);
        }
        const toPx = (m, [x, y]) => { const { w, h } = size(m); return [w / 2 + (x - m.x) * m.k, h / 2 + (y - m.y) * m.k]; };
        const fromPx = (m, x, y) => { const { w, h } = size(m); return [m.x + (x - w / 2) / m.k, m.y + (y - h / 2) / m.k]; };
        function regionView(m, [, la0, lo0, la1, lo1]) {
            if (la0 === undefined) return { x: 0, y: 0, k: kMin(m) };
            const { w, h } = size(m), [x0, y1] = proj(la0, lo0), [x1, y0] = proj(la1, lo1);
            return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, k: Math.min(w / (x1 - x0), h / (y1 - y0)) };
        }
        let flight = 0;
        function fly(to) {
            const from = { x: main.x, y: main.y, k: main.k }, t0 = performance.now(), mine = ++flight;
            const ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 500;
            const step = () => {
                if (mine !== flight) return;
                const f = Math.min(1, (performance.now() - t0) / ms), e = 1 - (1 - f) ** 3;
                main.k = from.k * (to.k / from.k) ** e; main.x = from.x + (to.x - from.x) * e; main.y = from.y + (to.y - from.y) * e;
                moved(); if (f < 1) requestAnimationFrame(step);
            };
            step();
        }
        // The map view changed: the time line may show other items, and the link changes.
        function moved() { host.changed(); }

        // Items in the map's area, for "the time line follows the map". null = everything.
        let regionKey = '', region = null;
        function refreshRegion() {
            const on = zoomed() && follow;
            const key = on ? [main.x.toFixed(4), main.y.toFixed(4), main.k.toFixed(1), size(main).w, size(main).h, now && now.deep ? now.step : ''].join() : 'all';
            if (key === regionKey) return;
            regionKey = key;
            if (!on || !now) { region = null; return; }
            const { w, h } = size(main), inside = (p) => { const [x, y] = toPx(main, p); return x > 0 && x < w && y > 0 && y < h; };
            region = new Set();
            for (const e of placed) {
                const p = spot(e, now);
                if ((p && inside(p)) || (!now.deep && e.route && e.route.some((d) => d.some(inside)))) region.add(e.it);
            }
        }

        // ------------------------------------------------------------ drawing
        const tint = (s) => { let n = 0; for (const ch of s) n = (n * 31 + ch.charCodeAt(0)) >>> 0; return c(`--rijk-${(n % 6) + 1}`); };
        function draw(m, list, mo, framed) {
            const { w, h } = size(m), r = window.devicePixelRatio || 1, k = m.k;
            if (m.c.width !== Math.round(w * r) || m.c.height !== Math.round(h * r)) { m.c.width = Math.round(w * r); m.c.height = Math.round(h * r); }
            const g = m.c.getContext('2d');
            g.setTransform(r, 0, 0, r, 0, 0);
            g.fillStyle = c('--zee'); g.fillRect(0, 0, w, h);
            const focus = host.hover() || host.selected(), fe = focus && hasPlace.get(focus);
            const mine = new Set();     // realms of the item in focus
            if (focus) for (const s of mo.realms) if (realmItem(s) === focus) mine.add(s);
            if (realm && mo.realms.includes(realm)) mine.add(realm);
            const quiet = !!fe || mine.size > 0;

            g.setTransform(k * r, 0, 0, k * r, (w / 2 - m.x * k) * r, (h / 2 - m.y * k) * r);
            g.save(); g.beginPath(); g.rect(-Math.PI, -9, 2 * Math.PI, 18); g.clip();
            const coast = mo.deep ? mo.coast : data.coast;
            if (coast) {
                g.fillStyle = c(mo.deep ? '--oerland' : '--land'); g.fill(coast, mo.deep ? 'nonzero' : 'evenodd');
                g.strokeStyle = c(mo.deep ? '--oerland-rand' : '--land-rand'); g.lineWidth = 0.7 / k; g.stroke(coast);
            }
            for (const s of mo.realms) {
                const on = mine.has(s), it = realmItem(s), { p } = realmPath(s);
                g.globalAlpha = on ? 0.6 : quiet ? 0.16 : 0.34;
                g.fillStyle = on && it ? host.colour(it.laag) : tint(s.n); g.fill(p, 'evenodd');
                g.globalAlpha = on ? 0.9 : 0.5; g.strokeStyle = c(on ? '--selectie' : '--tekst-zacht'); g.lineWidth = (on ? 1.2 : 0.5) / k; g.stroke(p);
            }
            g.restore(); g.globalAlpha = 1;
            g.setTransform(r, 0, 0, r, 0, 0);

            const line = (pts, close) => { pts.forEach((p, i) => { const [x, y] = toPx(m, p); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); if (close) g.closePath(); };
            if (!mo.deep) for (const e of list) {
                const on = e === fe;
                // A rough circle only for the item in focus, and only without a real territory.
                if (e.area && on && !mine.size) {
                    g.beginPath(); e.area.forEach((a) => line(a, true));
                    g.globalAlpha = 0.3; g.fillStyle = host.colour(e.it.laag); g.fill('nonzero');
                }
                if (e.route) {
                    g.beginPath(); e.route.forEach((d) => line(d));
                    g.globalAlpha = on ? 1 : quiet ? 0.15 : 0.4; g.strokeStyle = host.colour(e.it.laag); g.lineWidth = on ? 2.2 : 1.3; g.lineJoin = 'round';
                    g.setLineDash([5, 5]); g.stroke(); g.setLineDash([]);
                }
                g.globalAlpha = 1;
            }

            // Points close together share one ring; its colours show the lanes. A grid keeps this quick.
            const rings = [], cells = new Map(), R = 22;
            for (const e of list) {
                const p = spot(e, mo);
                if (!p) continue;
                const [x, y] = toPx(m, p);
                if (x < -20 || x > w + 20 || y < -20 || y > h + 20) continue;
                const cx = Math.floor(x / R), cy = Math.floor(y / R);
                let to = null;
                for (let i = cx - 1; i <= cx + 1 && !to; i++) for (let j = cy - 1; j <= cy + 1 && !to; j++) {
                    to = (cells.get(`${i},${j}`) || []).find((q) => Math.hypot(q.x - x, q.y - y) < R) || null;
                }
                if (to) { to.items.push(e.it); continue; }
                const q = { x, y, items: [e.it] }, key = `${cx},${cy}`;
                rings.push(q);
                if (cells.has(key)) cells.get(key).push(q); else cells.set(key, [q]);
            }
            const picks = host.picks();
            const taken = [];
            g.textAlign = 'center'; g.textBaseline = 'middle';
            for (const q of rings) {
                const n = q.items.length;
                q.r = n === 1 ? 3 + q.items[0].belang * 0.6 : Math.min(17, 7.5 + Math.log2(n) * 1.3);
                taken.push({ x0: q.x - q.r, x1: q.x + q.r, y0: q.y - q.r, y1: q.y + q.r, q });
                g.globalAlpha = quiet && !(focus && q.items.includes(focus)) ? 0.4 : 1;
                g.beginPath(); g.arc(q.x, q.y, q.r, 0, 7);
                if (n === 1) {
                    g.fillStyle = host.colour(q.items[0].laag); g.fill(); g.strokeStyle = c('--zee'); g.lineWidth = 1.5; g.stroke();
                } else {
                    g.fillStyle = c('--paneel'); g.fill();
                    const count = {};
                    for (const it of q.items) count[it.laag] = (count[it.laag] || 0) + 1;
                    let a = -Math.PI / 2;
                    for (const id of Object.keys(count).sort()) {
                        const d = count[id] / n * 2 * Math.PI;
                        g.beginPath(); g.arc(q.x, q.y, q.r, a, a + d); g.strokeStyle = host.colour(id); g.lineWidth = 2; g.stroke();
                        a += d;
                    }
                    g.fillStyle = c('--tekst'); g.font = `600 ${n > 99 ? 10 : 11}px ${FONT}`; g.fillText(n, q.x, q.y + 0.5);
                }
                if (picks.length && q.items.some((it) => picks.includes(it))) {
                    g.beginPath(); g.arc(q.x, q.y, q.r + 3.5, 0, 7); g.strokeStyle = c('--selectie'); g.lineWidth = 1.2; g.stroke();
                }
            }
            g.globalAlpha = 1; g.textAlign = 'left';
            const text = (x, y, s, font, colour) => {
                g.font = font; g.lineWidth = 3; g.strokeStyle = c('--kaart-schaduw'); g.lineJoin = 'round'; g.strokeText(s, x, y);
                g.fillStyle = colour; g.fillText(s, x, y);
            };
            if (framed) taken.push({ x0: 0, x1: w, y0: 0, y1: 36 }, { x0: 0, x1: 210, y0: h - 62, y1: h });
            const free = (b, q) => b.x0 > 2 && b.x1 < w - 4 && b.y0 > 2 && b.y1 < h - 2 && !taken.some((o) => (!q || o.q !== q) && o.x0 < b.x1 && o.x1 > b.x0 && o.y0 < b.y1 && o.y1 > b.y0);
            if (!quiet) for (const q of rings.slice(0, 400)) {
                const s = host.name(q.items[0]), font = `500 12px ${FONT}`;
                g.font = font;
                const b = { x0: q.x + q.r + 5, y0: q.y - 8, y1: q.y + 8 };
                b.x1 = b.x0 + g.measureText(s).width;
                if (free(b, q)) { taken.push(b); text(b.x0, q.y, s, font, c('--tekst')); }
            }
            const names = new Set();
            for (const s of mo.realms) {
                const { main: big } = realmPath(s);
                if (!big || big.w * k < 40) continue;
                const n = realmName(s), [x, y] = toPx(m, [big.x, big.y]), font = `italic 11px ${FONT}`;
                if (names.has(n)) continue;
                g.font = font;
                const tw = g.measureText(n).width, b = { x0: x - tw / 2, x1: x + tw / 2, y0: y - 7, y1: y + 7 };
                if (tw > big.w * k * 1.1 || !free(b)) continue;
                names.add(n); taken.push(b); text(b.x0, y, n, font, c('--tekst-zacht'));
            }
            const fp = fe && host.shown(focus) && spot(fe, mo);
            if (fp) {
                const [x, y] = toPx(m, fp), font = `600 12px ${FONT}`, s = host.name(focus);
                g.beginPath(); g.arc(x, y, 5, 0, 7); g.fillStyle = host.colour(focus.laag); g.fill();
                g.beginPath(); g.arc(x, y, 9.5, 0, 7); g.strokeStyle = c('--selectie'); g.lineWidth = 1.3; g.stroke();
                g.font = font;
                const b = g.measureText(s).width;
                text(x + 15 + b > w ? x - 15 - b : x + 15, y, s, font, c('--tekst'));
            }
            return rings;
        }

        // ------------------------------------------------------------ layout
        // The map keeps the shape of the world; the width that is left is the side panel, for the second
        // map and for the info and comparison panels. Too narrow: no side panel, the panels float as before.
        let shapeKey = '';
        function layout() {
            const W = werk.clientWidth, H = werk.clientHeight - 13;
            const height = Math.round(Math.max(120, Math.min(H - 130, share * H)));
            const withSide = open && W >= ZIJ_MIN;
            const width = withSide ? Math.round(Math.min(W - 330, Math.max(420, height * 2 * Math.PI / (NOW_EDGE[1] - NOW_EDGE[0])))) : W;
            const panels = withSide ? host.panels.concat(card).filter((p) => !p.hidden).length : 0;
            const room = W - width;
            const key = [open, height, width, withSide, panels, right, room].join();
            if (key === shapeKey) return withSide;
            shapeKey = key;
            box.hidden = !open; divider.hidden = !open;
            werk.classList.toggle('met-kaart', open);
            box.style.height = `${height}px`;
            box.classList.toggle('rechts', right);
            $('#w-vak').style.width = `${width}px`;
            side.hidden = !withSide;
            insetBox.hidden = panels > 0 && room < 240 + panels * 290;
            side.classList.toggle('stapel', panels > 1 && room < panels * 270);
            const home = withSide ? side : open ? werk : host.home;
            for (const p of [...host.panels, card]) if (p.parentElement !== home) home.append(p);
            host.layoutChanged();
            return withSide;
        }

        function render() {
            const withSide = layout();
            if (!open || !data) return;
            now = moment();
            const { w, h } = size(main), key = `${w},${h},${now.deep}`;
            // A map that showed the whole world keeps doing so after a resize or a jump to deep time.
            if (key !== main.key) { if (main.whole) main.k = 0; main.key = key; }
            if (main.pending) { const p = main.pending; main.pending = null; main.x = p.x; main.y = p.y; main.k = p.span ? w / p.span : 0; }
            clamp(main); main.whole = main.k <= kMin(main) * 1.02;
            const before = region;
            refreshRegion();
            if (region !== before) host.regionChanged();
            const list = placed.filter((e) => host.shown(e.it));
            groups = draw(main, list, now, true);
            if (withSide && !insetBox.hidden) {
                // Second map: today's world in deep time, the overview when zoomed in, else crowded Europe.
                const kind = now.deep ? 'nu' : zoomed() ? 'overzicht' : 'europa';
                Object.assign(inset, regionView(inset, kind === 'europa' ? REGIOS[1] : REGIOS[0]));
                clamp(inset);
                insetGroups = draw(inset, now.deep ? list.filter((e) => spot(e, now)) : list, now.deep ? { deep: false, realms: [] } : now, false);
                inset.kind = kind;
                const x = host.t();
                $('#w-inzettitel').textContent = { nu: x.wNu, overzicht: x.wOverzicht, europa: x.wEuropa }[kind];
                if (kind === 'overzicht') {
                    const g = inset.c.getContext('2d'), [x0, y0] = toPx(inset, fromPx(main, 0, 0)), [x1, y1] = toPx(inset, fromPx(main, w, h));
                    g.strokeStyle = c('--accent'); g.lineWidth = 1.2; g.strokeRect(x0, y0, x1 - x0, y1 - y0);
                }
            }
            $('#w-jaar').textContent = now.label;
            $('#w-bron').textContent = now.note;
            $('#w-regios').hidden = now.deep;
            $('#w-volg').hidden = !zoomed();
        }
        function update() { if (!dirty) { dirty = true; requestAnimationFrame(() => { dirty = false; render(); }); } }

        // ------------------------------------------------------------ card: a full ring, a realm, the sources
        function showCard(fill) {
            cardFill = fill;
            card.hidden = !fill;
            if (fill) { const m = card.querySelector('.paneel-midden'); m.replaceChildren(); m.scrollTop = 0; $('#w-paneel-kop').textContent = fill(m); }
            update();
        }
        function showRing(list) {
            realm = null;
            if (list.length === 1) { showCard(null); host.select(list[0]); return; }
            showCard((m) => {
                const x = host.t(), top = list.slice(0, LIST_MAX);
                if (list.length > top.length) m.append(el('p', 'w-zacht', x.wMeer(top.length, list.length)));
                for (const it of top) {
                    const b = button('w-item', '', () => { host.setHover(null); host.select(it); showCard(null); }), dot = el('span', 'stip');
                    dot.style.setProperty('--stip', host.colour(it.laag));
                    b.append(dot, el('span', 'w-item-naam', host.name(it)), el('span', 'r-datum', host.date(it)));
                    b.addEventListener('pointerenter', () => host.setHover(it)); b.addEventListener('pointerleave', () => host.setHover(null));
                    m.append(b);
                }
                return x.wPlek(list.length);
            });
        }
        function showRealm(s) {
            const it = realmItem(s);
            if (it && host.shown(it)) { showCard(null); host.select(it); return; }
            host.select(null); realm = s;
            showCard((m) => {
                const x = host.t(), span = s.spans.find(([a, b]) => a <= now.year && b >= now.year) || s.spans[0];
                m.append(el('p', 'w-zacht', x.wRijk(T.formatYear(span[0]), T.formatYear(span[1]), (s.area * 1000).toLocaleString(host.lang() === 'nl' ? 'nl-NL' : 'en-GB'))));
                if (it) m.append(button('w-knop', x.wOpTijdlijn, () => { showCard(null); realm = null; host.choose(it); }));
                const a = el('a', '', x.wWiki);
                a.href = `https://en.wikipedia.org/wiki/${encodeURIComponent((s.w || s.n).replace(/ /g, '_'))}`; a.target = '_blank'; a.rel = 'noopener';
                const p = el('p'); p.append(a); m.append(p);
                return realmName(s);
            });
        }
        function showSources() {
            realm = null;
            showCard((m) => {
                const x = host.t(), link = (t, u) => { const a = el('a', '', t); a.href = u; a.target = '_blank'; a.rel = 'noopener'; return a; };
                const row = (label, ...parts) => { const p = el('p'); p.append(`${label}: `, ...parts); m.append(p); };
                const by = () => link('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/');
                row(x.wBronGrens, link('Cliopatria', 'https://github.com/Seshat-Global-History-Databank/cliopatria'), ' (Seshat), ', by(), `, ${x.wVereenvoudigd}`);
                row(x.wBronOer, link('PaleoMAP PaleoCoastlines', 'https://zenodo.org/records/7994000'), ' (Kocsis & Scotese), ', by(), `, ${x.wVereenvoudigd}`);
                row(x.wBronKust, link('Natural Earth', 'https://www.naturalearthdata.com/'));
                row(x.wBronPlek, link('Wikidata', 'https://www.wikidata.org/'), ' · ', link('GPlates', 'https://www.gplates.org/'));
                m.append(el('p', 'w-zacht', x.wBronNoot));
                return x.wBronnen;
            });
        }

        // ------------------------------------------------------------ input
        const at = (e, cv) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
        const ringAt = (list, x, y) => (list.find((q) => Math.hypot(q.x - x, q.y - y) < q.r + 5) || { items: [] }).items;
        const probe = document.createElement('canvas').getContext('2d');
        function realmAt(x, y) {
            const p = fromPx(main, x, y);
            return now ? now.realms.filter((s) => probe.isPointInPath(realmPath(s).p, p[0], p[1], 'evenodd')).pop() || null : null;   // smallest: sorted by size
        }
        function zoom(x, y, f) {
            flight++;
            const p = fromPx(main, x, y);
            main.k /= f; clamp(main);
            const q = fromPx(main, x, y);
            main.x += p[0] - q[0]; main.y += p[1] - q[1];
            moved();
        }
        const fingers = new Map();
        let start = null, spread = 0, pinch = null;
        const begin = ([x, y], click) => { start = { x, y, click, mx: main.x, my: main.y }; };
        main.c.addEventListener('pointerdown', (e) => {
            main.c.setPointerCapture(e.pointerId);
            const p = at(e, main.c);
            fingers.set(e.pointerId, p); spread = 0; flight++; stop();
            if (fingers.size === 1) begin(p, true);
        });
        main.c.addEventListener('pointermove', (e) => {
            const p = at(e, main.c);
            if (!fingers.has(e.pointerId)) {
                const r = ringAt(groups, ...p);
                main.c.style.cursor = r.length ? 'pointer' : 'grab';
                host.setHover(r.length === 1 ? r[0] : null);
                return;
            }
            fingers.set(e.pointerId, p);
            if (fingers.size === 2) {
                const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
                if (spread) zoom((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, spread / d);
                spread = d; start.click = false;
                return;
            }
            const dx = p[0] - start.x, dy = p[1] - start.y;
            if (start.click && Math.hypot(dx, dy) < 5) return;
            start.click = false; main.c.style.cursor = 'grabbing';
            main.x = start.mx - dx / main.k; main.y = start.my - dy / main.k;
            clamp(main); moved();
        });
        const release = (e) => {
            if (!fingers.delete(e.pointerId)) return;
            main.c.style.cursor = 'grab';
            if (fingers.size) { begin([...fingers.values()][0], false); return; }
            if (e.type !== 'pointerup' || !start.click) return;
            const p = at(e, main.c), r = ringAt(groups, ...p), s = r.length ? null : realmAt(...p);
            if (r.length) showRing(r);
            else if (s) showRealm(s);
            else { realm = null; showCard(null); host.select(null); }
        };
        main.c.addEventListener('pointerup', release);
        main.c.addEventListener('pointercancel', release);
        main.c.addEventListener('pointerleave', () => { if (!fingers.size) host.setHover(null); });
        main.c.addEventListener('wheel', (e) => {
            e.preventDefault(); stop();
            if (pinch) return;           // Safari sends gesture events as well
            const d = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
            zoom(...at(e, main.c), Math.exp(Math.max(-60, Math.min(60, d)) * (e.ctrlKey ? 0.01 : 0.003)));
        }, { passive: false });
        // Safari on a Mac: pinching on the trackpad comes as gesture events.
        main.c.addEventListener('gesturestart', (e) => { e.preventDefault(); if (!fingers.size) pinch = { s: 1 }; });
        main.c.addEventListener('gesturechange', (e) => { e.preventDefault(); if (pinch && !fingers.size) { zoom(...at(e, main.c), pinch.s / (e.scale || 1)); pinch.s = e.scale || 1; } });
        main.c.addEventListener('gestureend', (e) => { e.preventDefault(); pinch = null; });
        inset.c.addEventListener('click', (e) => {
            const p = at(e, inset.c), r = ringAt(insetGroups, ...p);
            if (r.length) showRing(r);
            else if (inset.kind === 'europa') fly(regionView(main, REGIOS[1]));
            else if (inset.kind === 'overzicht') { const [x, y] = fromPx(inset, ...p); fly({ x, y, k: main.k }); }
        });

        // Divider: drag, arrow keys, double-click for the default; dragged to the top the map closes.
        let drag = null;
        divider.addEventListener('pointerdown', (e) => { drag = { share, y: e.clientY }; divider.setPointerCapture(e.pointerId); divider.classList.add('sleept'); });
        divider.addEventListener('pointermove', (e) => {
            if (!drag || Math.abs(e.clientY - drag.y) < 3 && !drag.on) return;
            drag.on = true;
            const b = werk.getBoundingClientRect(), y = e.clientY - b.top;
            drag.close = y < 70;
            divider.classList.toggle('dicht', drag.close);
            share = Math.max(120, Math.min(b.height - 143, y)) / (b.height - 13);
            update();
        });
        const dropped = () => {
            if (!drag) return;
            const { close, share: was } = drag;
            drag = null; divider.classList.remove('sleept', 'dicht');
            if (close) { share = was; setOpen(false); } else store();
        };
        divider.addEventListener('pointerup', dropped); divider.addEventListener('pointercancel', dropped);
        divider.addEventListener('dblclick', () => { share = STAND; store(); update(); });
        divider.addEventListener('keydown', (e) => {
            const d = { ArrowUp: -0.04, ArrowDown: 0.04 }[e.key];
            if (!d) return;
            e.preventDefault(); e.stopPropagation();
            share = Math.max(0.2, Math.min(0.85, share + d)); store(); update();
        });

        // ------------------------------------------------------------ buttons
        function setOpen(on) {
            open = on; store(); stop();
            $('#kaartknop').setAttribute('aria-pressed', String(open));
            if (!open) { realm = null; showCard(null); }
            render(); host.regionChanged(); host.changed();
            if (open && !data) {
                $('#w-melding').hidden = true;
                loading ??= loadData().catch((e) => {
                    console.warn(`Tijdkaart: ${e.message}`); loading = null;
                    $('#w-melding').textContent = host.t().wNiet; $('#w-melding').hidden = false;
                }).then(() => { if (data) { host.changed(); host.refreshInfo(); } });
            }
        }
        const toggle = (id, on) => $(id).setAttribute('aria-pressed', String(on));
        $('#kaartknop').addEventListener('click', () => setOpen(!open));
        $('#w-grens').addEventListener('click', () => { borders = !borders; realm = null; toggle('#w-grens', borders); store(); update(); });
        $('#w-volg').addEventListener('click', () => { follow = !follow; toggle('#w-volg', follow); store(); moved(); });
        $('#w-kant').addEventListener('click', () => { right = !right; store(); update(); });
        $('#w-bronnen').addEventListener('click', showSources);
        $('#w-paneel-sluit').addEventListener('click', () => { realm = null; host.setHover(null); showCard(null); });
        $('#w-speel').addEventListener('click', () => (playing ? stop() : play()));

        // Play: time slides past the reference line, a fifth of the view per second.
        function play() {
            const v = host.view();
            let old = Math.pow(10, v.a), wide = Math.max(20, old - Math.pow(10, v.b)), last = performance.now();
            if (old - wide < 1) { wide = Math.min(wide, 600); old = Math.max(wide, 1200); }    // already at the present: from about 800 on
            playing = true; label(); host.select(null); showCard(null);
            const step = (t) => {
                if (!playing) return;
                old -= wide * 0.2 * Math.min(0.1, Math.max(0, t - last) / 1000); last = t;
                const end = old - wide <= T.T_MIN;
                if (end) old = wide + T.T_MIN;
                host.setView({ a: Math.log10(old), b: Math.log10(Math.max(T.T_MIN, old - wide)) });
                if (end) stop(); else requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
        }
        function stop() { if (playing) { playing = false; label(); } }
        function label() { $('#w-speel').textContent = playing ? '❚❚' : '▶'; $('#w-speel').setAttribute('aria-label', playing ? host.t().wPauze : host.t().wSpeel); }
        function texts() {
            const x = host.t();
            $('#w-regios').replaceChildren(...REGIOS.map((r, i) => button('chip', x.wRegios[i], () => fly(regionView(main, r)))));
            label();
            if (cardFill) showCard(cardFill);
            update();
        }

        for (const m of [main, inset]) new ResizeObserver(update).observe(m.c);
        new ResizeObserver(update).observe(werk);
        toggle('#w-grens', borders); toggle('#w-volg', follow);

        return {
            start() { texts(); if (open) setOpen(true); else { toggle('#kaartknop', false); layout(); } },
            update, texts, stop,
            itemsChanged() { index(); update(); },
            isOpen: () => open && !!data,
            // Reference line for the time line: null when the map is closed.
            line: () => (open && data ? { f: ref, label: moment().label } : null),
            setLine(f) { ref = Math.max(0.005, Math.min(0.995, f)); host.changed(); },
            // Filter for the lanes: null = all items
            region: () => (open ? region : null),
            placeOf: (it) => hasPlace.get(it) || null,
            selected(it) { if (it) { realm = null; if (open) refTo(it); if (!card.hidden) showCard(null); } update(); },
            // The time line is on its way to view v: put the line where the item will be.
            aim(it, v) { if (open) refTo(it, v); update(); },
            // An item asked for by search or a link lies outside the map: go there, or show the whole world.
            reveal(it) {
                if (!open || !data || !zoomed() || !region || region.has(it)) return;
                const e = hasPlace.get(it), p = e && now && spot(e, now);
                fly(p ? { x: p[0], y: p[1], k: main.k } : regionView(main, REGIOS[0]));
            },
            zoomTo(it) {
                const e = hasPlace.get(it), p = e && now && spot(e, now);
                if (p) fly({ x: p[0], y: p[1], k: Math.max(main.k, kMin(main) * (e.route || e.area || now.deep ? 2.5 : 7)) });
            },
            // Link: k=w (whole world) or k=lat,lon,width in degrees; p = place of the reference line in %
            hash() {
                if (!open) return [];
                let k = 'w';
                if (!main.whole) { const [la, lo] = unproj(main.x, main.y); k = `${la.toFixed(2)},${lo.toFixed(2)},${Number((size(main).w / main.k / rad).toPrecision(3))}`; }
                return [`k=${k}`, `p=${Math.round(ref * 1000) / 10}`];
            },
            fromHash(hash) {
                const p = hash.match(/[#&]p=([\d.]+)/), k = hash.match(/[#&]k=(w|(-?[\d.]+),(-?[\d.]+),([\d.]+))/);
                if (p) ref = Math.max(0.005, Math.min(0.995, Number(p[1]) / 100));
                if (!k) return;
                if (k[1] === 'w') main.pending = { x: 0, y: 0, span: 0 };
                else { const [x, y] = proj(Math.max(-80, Math.min(80, Number(k[2]))), Number(k[3])); main.pending = { x, y, span: Math.max(1, Number(k[4])) * rad }; }
                if (!open) { open = true; if (started) setOpen(true); }
            },
        };
    }
    let started = false;
    window.Wereld = { create: (host) => { const w = create(host), s = w.start; w.start = () => { started = true; s(); }; return w; }, parsePlaces };
})();
