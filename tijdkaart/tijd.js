// tijd.js: time model for Tijdkaart. No DOM dependencies.
//
// Internally every moment is "t": years before now (always > 0).
// Positions are stored as u = log10(t). The screen axis is log10(t + c), with c
// following the zoom (see axis()): wide views are logarithmic (each step right is
// ten times closer to now), views of the last few thousand years are linear.
(function (global) {
    'use strict';

    const T_MIN = 0.05;        // ~18 days ago: right edge of the map
    const T_MAX = 2e10;        // left edge, a bit before the Big Bang
    const U_MIN = Math.log10(T_MIN);
    const U_MAX = Math.log10(T_MAX);

    function decimalYear(d) {
        const y = d.getFullYear();
        const start = new Date(y, 0, 1).getTime();
        const end = new Date(y + 1, 0, 1).getTime();
        return y + (d.getTime() - start) / (end - start);
    }
    const NOW = decimalYear(new Date());   // e.g. 2026.96

    // Language of all generated text (dates, axis, durations). Data-file
    // error messages stay Dutch: they are for whoever edits the data.
    const WORDS = {
        nl: {
            locale: 'nl-NL', bc: 'v.Chr.', ad: 'n.Chr.', ca: 'ca. ', now: 'nu', bigBang: 'oerknal',
            agoBn: 'miljard jaar geleden', agoM: 'miljoen jaar geleden', agoY: 'jaar geleden', agoD: 'dagen geleden',
            bn: 'miljard jaar', m: 'miljoen jaar', y: 'jaar', d: 'dagen',
            shortBn: 'mld jaar', shortM: 'mln jaar', era: 'jaartelling',
            log: 'logaritmisch', semi: 'half-logaritmisch', linear: 'vrijwel lineair', aged: (n) => `werd ${n} jaar`, age: (n) => `${n} jaar`,
        },
        en: {
            locale: 'en-GB', bc: 'BC', ad: 'AD', ca: 'c. ', now: 'now', bigBang: 'Big Bang',
            agoBn: 'billion years ago', agoM: 'million years ago', agoY: 'years ago', agoD: 'days ago',
            bn: 'billion years', m: 'million years', y: 'years', d: 'days',
            shortBn: 'billion yrs', shortM: 'million yrs', era: 'AD 1',
            log: 'logarithmic', semi: 'semi-logarithmic', linear: 'nearly linear', aged: (n) => `lived to ${n}`, age: (n) => `aged ${n}`,
        },
    };
    let W = WORDS.nl;
    let fmt3, fmtInt;
    function setLang(lang) {
        W = WORDS[lang] || WORDS.nl;
        fmt3 = new Intl.NumberFormat(W.locale, { maximumSignificantDigits: 3 });
        fmtInt = new Intl.NumberFormat(W.locale, { maximumFractionDigits: 0 });
    }
    setLang('nl');

    // Historical year (no year 0; -44 = 44 BC) <-> astronomical year (0 = 1 BC)
    const histToAstro = (h) => (h < 0 ? h + 1 : h);
    const astroToHist = (a) => (a <= 0 ? a - 1 : a);

    function formatYear(h) {
        if (h < 0) return `${-h} ${W.bc}`;
        if (h < 1000) return `${h} ${W.ad}`;
        return String(h);
    }

    function formatAgo(t) {
        if (t >= 1e9) return `${fmt3.format(t / 1e9)} ${W.agoBn}`;
        if (t >= 1e6) return `${fmt3.format(t / 1e6)} ${W.agoM}`;
        if (t >= 1) return `${fmt3.format(t)} ${W.agoY}`;
        return `${Math.max(1, Math.round(t * 365))} ${W.agoD}`;
    }

    // Label for a parsed date token, in the current language.
    function label(p) {
        if (!p) return '';
        if (p.now) return W.now;
        const ca = p.ca ? W.ca : '';
        return ca + (p.year !== undefined ? formatYear(p.year) : formatAgo(p.t));
    }
    // "123 jaar geleden" for an item date, '' below one year.
    function agoYears(t) {
        const n = Math.round(t);
        return n >= 1 ? `${fmtInt.format(n)} ${W.agoY}` : '';
    }

    // Parse one date token from gebeurtenissen.txt.
    function parseToken(raw) {
        let s = (raw || '').trim();
        if (!s) return null;
        let ca = false;
        if (/^ca\./i.test(s)) { ca = true; s = s.slice(3).trim(); }
        if (/^nu$/i.test(s)) return { t: 0, ca: false, now: true };

        let m = s.match(/^(\d+(?:[.,]\d+)?)\s*(ga|ma|ka)$/i);
        if (m) {
            const v = parseFloat(m[1].replace(',', '.'));
            const t = v * { ga: 1e9, ma: 1e6, ka: 1e3 }[m[2].toLowerCase()];
            return { t, ca, deep: true };
        }
        m = s.match(/^-?\d+$/);
        if (m) {
            const h = parseInt(s, 10);
            if (h === 0) throw new Error('jaar 0 bestaat niet');
            const t = NOW - (histToAstro(h) + 0.5);   // middle of that year
            if (t <= 0) throw new Error('datum ligt in de toekomst');
            return { t, ca, year: h };
        }
        throw new Error(`onbekende datum "${raw.trim()}"`);
    }

    // Parse lagen.txt: id | naam | naam-en | gewicht | opties.
    // Returns { lanes, errors }, lanes in file order.
    function parseLanes(text) {
        const lanes = [];
        const errors = [];
        const seen = new Set();
        text.split(/\r?\n/).forEach((line, i) => {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith('#')) return;
            const f = line.split('|').map((x) => x.trim());
            const id = (f[0] || '').toLowerCase();
            if (!/^[a-z0-9-]+$/.test(id)) { errors.push(`regel ${i + 1}: ongeldige id "${f[0] || ''}"`); return; }
            if (seen.has(id)) { errors.push(`regel ${i + 1}: laag "${id}" staat er dubbel in`); return; }
            if (!f[1]) { errors.push(`regel ${i + 1}: naam ontbreekt`); return; }
            const w = f[3] ? parseFloat(f[3].replace(',', '.')) : 1;
            if (!(w > 0)) { errors.push(`regel ${i + 1}: gewicht moet een getal boven 0 zijn`); return; }
            const opties = (f[4] || '').toLowerCase().split(/[\s,]+/).filter(Boolean);
            seen.add(id);
            lanes.push({ id, naam: f[1], naamEn: f[2] || '', w, hierarchy: opties.includes('hierarchie') });
        });
        return { lanes, errors };
    }

    // Parse the whole data file. laneIds: the ids from lagen.txt.
    // Returns { items, errors }.
    // opts.extra: an automatic list from extra/ with fixed fields
    //   start | eind | laag | belang | naam | beschrijving | wikidata | name-en | description-en
    // A web address in the data: https://example.nl/… or just example.nl. Only http(s).
    const LINK = /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(\/\S*)?$/i;
    const toUrl = (s) => (/^https?:\/\//i.test(s) ? s : `https://${s}`);
    function parseData(text, laneIds, opts = {}) {
        const LAGEN = laneIds;
        const items = [];
        const errors = [];
        text.split(/\r?\n/).forEach((line, i) => {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith('#')) return;
            const f = line.split('|').map((x) => x.trim());
            if (f.length < 5) { errors.push(`regel ${i + 1}: te weinig velden`); return; }
            try {
                const start = parseToken(f[0]);
                const end = parseToken(f[1]);
                const laag = f[2].toLowerCase();
                const belang = parseInt(f[3], 10);
                const naam = f[4];
                // Optional last field: Wikidata id (Q123). Only when there are 7+ fields,
                // so a description containing | still works.
                let rest = f.slice(5);
                let qid = '', naamEn = '', beschrijvingEn = '', link = '';
                if (opts.extra) {
                    qid = (rest[1] || '').toUpperCase();
                    naamEn = rest[2] || '';
                    beschrijvingEn = rest[3] || '';
                    rest = [rest[0] || ''];
                } else {
                    // Optional own link after the id (or instead of it): https://… or a bare domain.
                    if (rest.length >= 2 && LINK.test(rest[rest.length - 1])) link = toUrl(rest.pop());
                    if (rest.length >= 2 && /^Q\d+$/i.test(rest[rest.length - 1])) qid = rest.pop().toUpperCase();
                }
                const beschrijving = rest.join('|').trim();
                if (!start || start.now) throw new Error('start ontbreekt');
                if (!LAGEN.includes(laag)) throw new Error(`onbekende laag "${f[2]}"`);
                if (!(belang >= 1 && belang <= 5)) throw new Error('belang moet 1 t/m 5 zijn');
                if (!naam) throw new Error('naam ontbreekt');
                if (end && end.t > start.t) throw new Error('eind ligt vóór start');
                const tS = Math.max(start.t, T_MIN);
                const tE = end ? Math.max(end.t, T_MIN) : tS;
                items.push({
                    id: items.length, start, end, laag, belang, naam, beschrijving, qid, link,
                    ...(opts.extra ? { extra: true, naamEn, beschrijvingEn } : {}),
                    uS: Math.log10(tS), uE: Math.log10(tE),
                    zoek: normalize(naam + ' ' + beschrijving),
                    zoekNaam: normalize(naam),
                    regel: i + 1,
                });
            } catch (e) {
                errors.push(`regel ${i + 1}: ${e.message}`);
            }
        });
        return { items, errors };
    }

    // Parse vertaling-<taal>.txt: naam | name | description.
    // Returns { map: Map(naam -> {naam, beschrijving}), errors }.
    function parseTranslations(text) {
        const map = new Map();
        const errors = [];
        text.split(/\r?\n/).forEach((line, i) => {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith('#')) return;
            const f = line.split('|').map((x) => x.trim());
            if (f.length < 2 || !f[0]) { errors.push(`regel ${i + 1}: te weinig velden`); return; }
            if (map.has(f[0])) { errors.push(`regel ${i + 1}: "${f[0]}" staat er dubbel in`); return; }
            map.set(f[0], { naam: f[1] || '', beschrijving: f.slice(2).join('|').trim() });
        });
        return { map, errors };
    }

    function normalize(s) {
        return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    }
    // URL-safe id from a (Dutch) item name: "Zuid-Afrikaanse Republiek" -> "zuid-afrikaanse-republiek".
    function slug(s) {
        return normalize(s).replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    }

    function niceStep(x) {
        const p = Math.pow(10, Math.floor(Math.log10(x)));
        const f = x / p;
        return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
    }

    function shortAgo(t, step) {
        // Decimals follow the tick step so 66,00 / 66,01 Ma stay distinguishable.
        const unit = t >= 1e9 ? 1e9 : t >= 1e6 ? 1e6 : 1;
        const name = unit === 1e9 ? W.shortBn : unit === 1e6 ? W.shortM : W.y;
        const dec = step ? Math.max(0, Math.min(6, -Math.floor(Math.log10(step / unit) + 1e-9))) : 0;
        const v = new Intl.NumberFormat(W.locale, { maximumFractionDigits: dec }).format(t / unit);
        if (t < 1) return `${Math.max(1, Math.round(t * 365))} ${W.d}`;
        return `${v} ${name}`;
    }

    // ---- The screen axis ----
    // x ~ log10(t + c). c depends on the left edge tL: up to LIN_T0 years back
    // c = 10 tL (practically linear), further back it shrinks quickly, so wide
    // views stay logarithmic as before.
    const LIN_T0 = 2000;
    function axisC(a) {
        const tL = Math.pow(10, a);
        return tL <= LIN_T0 ? 10 * tL : 10 * LIN_T0 * Math.pow(tL / LIN_T0, -1.5);
    }
    const w = (t, c) => Math.log10(t + c);
    // Axis for view {a, b}: frac(u) = 0 at the left edge, 1 at the right edge.
    function axis(a, b) {
        const c = axisC(a);
        const wL = w(Math.pow(10, a), c), wR = w(Math.pow(10, b), c), span = wL - wR;
        return {
            c,
            frac: (u) => (wL - w(Math.pow(10, u), c)) / span,
            uAt: (f) => Math.log10(Math.max(T_MIN, Math.pow(10, wL - f * span) - c)),
        };
    }
    const toView = (tL, tR) => ({ a: Math.log10(tL), b: Math.log10(tR) });
    // Zoom by factor around moment uc, ending with uc at fraction fx of the width.
    // Magnify on the current axis, then let c settle on the new left edge.
    function zoomView(v, uc, fx, factor) {
        const c0 = axisC(v.a), ta = Math.pow(10, uc);
        const wa = w(ta, c0), wL = w(Math.pow(10, v.a), c0), wR = w(Math.pow(10, v.b), c0);
        let tL = Math.pow(10, wa + (wL - wa) * factor) - c0;
        let tR = Math.pow(10, wa - (wa - wR) * factor) - c0;
        for (let i = 0; i < 8 && tR >= T_MIN && tL <= T_MAX; i++) {
            const c = axisC(Math.log10(tL));
            const ws = w(tL, c) - w(tR, c), nL = w(ta, c) + fx * ws;
            tL = Math.pow(10, nL) - c; tR = Math.pow(10, nL - ws) - c;
        }
        // Zooming out against an edge keeps that edge ("now" stays on the right).
        return toView(Math.min(Math.max(tL, T_MIN * 2), T_MAX), Math.max(tR, T_MIN));
    }
    // Dragging: a pure shift on the axis of v0 (the view when the drag began), so
    // dragging back returns exactly. Moment uc ends at fraction fx; leans on the edges.
    function dragView(v0, uc, fx) {
        const c = axisC(v0.a);
        const ws = w(Math.pow(10, v0.a), c) - w(Math.pow(10, v0.b), c);
        const nL = w(Math.pow(10, uc), c) + fx * ws;
        let tL = Math.pow(10, nL) - c, tR = Math.pow(10, nL - ws) - c;
        if (tR < T_MIN) { tR = T_MIN; tL = Math.pow(10, w(T_MIN, c) + ws) - c; }
        if (tL > T_MAX) { tL = T_MAX; tR = Math.max(T_MIN, Math.pow(10, w(T_MAX, c) - ws) - c); }
        return toView(tL, tR);
    }
    // View in which [uOld, uNew] fills the width minus a margin of pad on each side
    // (only on the left when it reaches now).
    function fitView(uOld, uNew, pad = 0.05) {
        const tO = Math.pow(10, uOld), tN = Math.pow(10, uNew);
        let tL = tO * 1.2, tR = tN;
        for (let i = 0; i < 12; i++) {
            const c = axisC(Math.log10(tL));
            const wO = w(tO, c), wN = w(tN, c);
            const ws = (wO - wN) / (1 - 2 * pad);
            let nL = wO + pad * ws, nR = wN - pad * ws;
            if (Math.pow(10, nR) - c < T_MIN) { nR = w(T_MIN, c); nL = (wO - pad * nR) / (1 - pad); }
            tL = Math.pow(10, nL) - c; tR = Math.max(T_MIN, Math.pow(10, nR) - c);
        }
        return toView(Math.min(tL, T_MAX), tR);
    }

    // Axis ticks for view [a (older, left), b (newer, right)] in u: candidates in
    // order of roundness, each placed only where it keeps its distance.
    function ticks(a, b, px) {
        const ax = axis(a, b);
        const tOld = Math.pow(10, a), tNew = Math.pow(10, b);
        const out = [], placed = [];
        const GAP = 104;
        const add = (t, label, minor, gap = GAP) => {
            if (!(t < tOld && t > tNew)) return;
            const u = Math.log10(t), x = ax.frac(u) * px;
            if (x < 24 || x > px - 24 || placed.some((p) => Math.abs(p - x) < gap)) return;
            placed.push(x);
            out.push(minor ? { u, label, minor } : { u, label });
        };
        const CAL = 12000;   // closer than this: calendar years
        const curved = (tOld + ax.c) / (tNew + ax.c) > 20;
        if (tOld > CAL) {
            const deep = (t) => t >= CAL;
            const k1 = Math.floor(a), k0 = Math.max(Math.ceil(b), 4);
            for (let k = k1; k >= k0; k--) add(Math.pow(10, k), shortAgo(Math.pow(10, k)));
            if (!curved) {
                // Practically linear deep time (e.g. 66 to 60 Ma): round steps.
                const step = niceStep((tOld - Math.max(tNew, CAL)) / Math.max(2, px / 130));
                for (let t = Math.ceil(Math.max(tNew, CAL) / step) * step; t < tOld; t += step) if (deep(t)) add(t, shortAgo(t, step));
            }
            for (let k = k1; k >= k0 - 1; k--) for (const m of [5, 2]) {
                const t = m * Math.pow(10, k);
                if (deep(t)) add(t, shortAgo(t), true);
            }
        }
        if (tNew < CAL) {
            // Calendar years, historical numbering (no year 0).
            const hOld = astroToHist(Math.floor(NOW - Math.min(tOld, CAL)));
            const hNew = astroToHist(Math.floor(NOW - tNew));
            const tH = (h) => NOW - histToAstro(h === 0 ? 1 : h);
            const xH = (h) => ax.frac(Math.log10(Math.max(tH(h), T_MIN))) * px;
            const label = (h) => (h === 0 ? W.era : formatYear(h));
            const tFrom = Math.min(tOld, CAL);
            if ((tFrom + ax.c) / (tNew + ax.c) < 3) {
                // Practically linear: one even step, as on a normal time line.
                const step = Math.max(1, niceStep((hNew - hOld) / Math.max(2, px / 130)));
                for (let h = Math.ceil(hOld / step) * step; h <= hNew; h += step) add(tH(h), label(h), false, 0);
            } else {
                // Curved: coarse steps first; a finer step only where it fits evenly
                // (its neighbours at that step keep their distance).
                for (const st of [10000, 5000, 1000, 500, 100, 50, 10, 5, 1]) {
                    if ((hNew - hOld) / st > 400) continue;
                    for (let h = Math.ceil(hOld / st) * st; h <= hNew; h += st) {
                        const x = xH(h);
                        if (Math.abs(x - xH(h - st)) < GAP * 0.8 || Math.abs(xH(h + st) - x) < GAP * 0.8) continue;
                        if (placed.some((p) => Math.abs(p - x) < 1)) continue;   // there already from a coarser step
                        add(tH(h), label(h), false, GAP * 0.6);
                    }
                }
            }
        }
        return out.sort((p, q) => q.u - p.u);
    }

    // Human readable description of the visible range. The kind compares how many
    // pixels a year gets at the right edge with the left edge.
    function describeRange(a, b) {
        const tOld = Math.pow(10, a), tNew = Math.pow(10, b);
        const c = axisC(a), r = (tOld + c) / (tNew + c);
        const kind = r < 1.6 ? W.linear : r < 30 ? W.semi : W.log;
        const end = (t) => {
            if (t <= 0.2) return W.now;
            if (t >= 13.8e9) return W.bigBang;
            if (t < 30000) return formatYear(astroToHist(Math.floor(NOW - t)));
            return formatAgo(t);
        };
        return { text: `${end(tOld)} → ${end(tNew)}`, kind };
    }

    function duration(item) {
        if (!item.end) return null;
        const d = item.start.t - (item.end.now ? 0 : item.end.t);
        if (d < 1.5) return null;
        // People: "lived to" once dead, plain age while still alive (end "nu").
        if (item.laag === 'personen') { const n = fmtInt.format(Math.round(d)); return item.end.now ? W.age(n) : W.aged(n); }
        // Own (family) people: completed years, "aged" while still alive.
        if (item.fam && item.fam.soort === 'persoon') {
            const n = fmtInt.format(Math.floor(d));
            return item.end.now ? W.age(n) : W.aged(n);
        }
        if (d >= 1e9) return `${fmt3.format(d / 1e9)} ${W.bn}`;
        if (d >= 1e6) return `${fmt3.format(d / 1e6)} ${W.m}`;
        return `${fmt3.format(Math.round(d))} ${W.y}`;
    }

    // ------------------------------------------------------------ GEDCOM
    // Own data, e.g. a GEDCOM 5.5.1 export from Gramps. Only what the map
    // needs is kept: names, sex, birth/death/marriage dates and places, and
    // who is whose parent or partner. Notes, sources and media are dropped.
    const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

    // GEDCOM date -> { year, month, day, ca } (historical year, -44 = 44 BC), or null.
    // ABT/EST/CAL/BEF/AFT/BET..AND/FROM..TO all become "ca."; ranges take the middle.
    function parseGedcomDate(raw) {
        let s = (raw || '').toUpperCase().replace(/@#D[A-Z ]+@/g, '').replace(/\(.*?\)/g, '').trim();
        if (!s) return null;
        let ca = false;
        const range = s.match(/^(?:BET|FROM)\s+(.+?)\s+(?:AND|TO)\s+(.+)$/);
        if (range) {
            const a = parseGedcomDate(range[1]), b = parseGedcomDate(range[2]);
            if (!a || !b) return a || b ? { ...(a || b), ca: true } : null;
            return { year: Math.round((a.year + b.year) / 2) || a.year, ca: true };
        }
        const pre = s.match(/^(ABT|EST|CAL|BEF|AFT|FROM|TO|INT)\s+(.*)$/);
        if (pre) { ca = true; s = pre[2]; }
        let bc = false;
        if (/\s*B\.?C\.?$/.test(s)) { bc = true; s = s.replace(/\s*B\.?C\.?$/, ''); }
        const m = s.match(/^(?:(\d{1,2})\s+)?(?:([A-Z]{3})\s+)?(\d{1,4})(?:\/\d{1,2})?$/);
        if (!m) return null;
        const month = m[2] ? MONTHS.indexOf(m[2]) + 1 : 0;
        if (m[2] && !month) return null;
        let year = parseInt(m[3], 10);
        if (!year) return null;
        if (bc) year = -year;
        return { year, month: month || undefined, day: m[1] && month ? parseInt(m[1], 10) : undefined, ca };
    }

    // GEDCOM date -> the same token shape parseToken returns, plus month/day.
    function gedcomToken(d) {
        if (!d) return null;
        const a = histToAstro(d.year);
        let frac = 0.5;
        if (d.month && d.day) {
            const start = Date.UTC(2001, d.month - 1, d.day) - Date.UTC(2001, 0, 1);
            frac = (start / 864e5 + 0.5) / 365;
        } else if (d.month) frac = (d.month - 0.5) / 12;
        const t = NOW - (a + frac);
        if (t <= 0) return null;
        return { t, ca: d.ca, year: d.year, month: d.month, day: d.day };
    }

    // "12 mei 1956", "mei 1956" or the usual year label.
    function formatDate(p) {
        if (!p || !p.month || p.year < 1) return label(p);
        const date = new Date(Date.UTC(2001, p.month - 1, p.day || 1));
        date.setUTCFullYear(p.year);
        const opts = p.day ? { day: 'numeric', month: 'long', year: 'numeric' } : { month: 'long', year: 'numeric' };
        return (p.ca ? W.ca : '') + new Intl.DateTimeFormat(W.locale, { ...opts, timeZone: 'UTC' }).format(date);
    }

    // Returns { people: Map(id -> person), fams: Map(id -> family), errors }.
    function parseGedcom(text) {
        const people = new Map(), fams = new Map(), errors = [];
        let rec = null, ev = null, sub1 = '';
        const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
        lines.forEach((line, i) => {
            if (!line.trim()) return;
            const m = line.trim().match(/^(\d+)\s+(?:(@[^@]+@)\s+)?([A-Za-z0-9_]+)(?:\s(.*))?$/);
            if (!m) { errors.push(`regel ${i + 1}: niet te lezen`); return; }
            const level = +m[1], tag = m[3].toUpperCase(), val = (m[4] || '').trim();
            if (level === 0) {
                ev = null;
                if (tag === 'INDI') { rec = { id: m[2], naam: '', voornaam: '', geslacht: '', ouderGezin: [], gezinnen: [] }; people.set(m[2], rec); }
                else if (tag === 'FAM') { rec = { id: m[2], man: '', vrouw: '', kinderen: [] }; fams.set(m[2], rec); }
                else rec = null;
                return;
            }
            if (!rec) return;
            if (level === 1) {
                sub1 = tag; ev = null;
                const isPerson = 'ouderGezin' in rec;
                if (isPerson && tag === 'NAME' && !rec.naam) {
                    rec.naam = val.replace(/\//g, '').replace(/\s+/g, ' ').trim();
                    rec.voornaam = (val.split('/')[0].trim().split(/\s+/)[0]) || rec.naam.split(' ')[0];
                } else if (isPerson && tag === 'SEX') rec.geslacht = val.toUpperCase();
                else if (isPerson && tag === 'FAMC') rec.ouderGezin.push(val);
                else if (isPerson && tag === 'FAMS') rec.gezinnen.push(val);
                else if (!isPerson && tag === 'HUSB') rec.man = val;
                else if (!isPerson && tag === 'WIFE') rec.vrouw = val;
                else if (!isPerson && tag === 'CHIL') rec.kinderen.push(val);
                const evKey = { BIRT: 'geb', CHR: 'doop', BAPM: 'doop', DEAT: 'ovl', BURI: 'begr', MARR: 'huw', DIV: 'scheiding' }[tag];
                if (evKey && !rec[evKey]) { ev = rec[evKey] = { datum: null, plaats: '' }; if (/^Y$/i.test(val)) ev.ja = true; }
                return;
            }
            if (level === 2 && ev) {
                if (tag === 'DATE') ev.datum = parseGedcomDate(val);
                else if (tag === 'PLAC') ev.plaats = val.split(',')[0].trim();
            } else if (level === 2 && sub1 === 'NAME' && 'ouderGezin' in rec && !rec.naam) {
                // NAME without a value: build it from GIVN/SURN.
                if (tag === 'GIVN') rec.voornaam = val.split(/\s+/)[0];
                if (tag === 'GIVN' || tag === 'SURN') rec._n = ((rec._n || '') + ' ' + val).trim();
            }
        });
        for (const p of people.values()) {
            if (!p.naam) p.naam = p._n || '?';
            if (!p.voornaam) p.voornaam = p.naam.split(' ')[0];
            delete p._n;
        }
        // Families list people the persons don't (or the other way round): link both ways.
        for (const f of fams.values()) {
            for (const id of [f.man, f.vrouw]) { const p = people.get(id); if (p && !p.gezinnen.includes(f.id)) p.gezinnen.push(f.id); }
            for (const id of f.kinderen) { const p = people.get(id); if (p && !p.ouderGezin.includes(f.id)) p.ouderGezin.push(f.id); }
        }
        for (const p of people.values()) {
            for (const fid of p.ouderGezin) { const f = fams.get(fid); if (f && !f.kinderen.includes(p.id)) f.kinderen.push(p.id); }
        }
        if (!people.size) errors.push('geen personen (INDI) gevonden');
        return { people, fams, errors };
    }

    // Relatives of one person, as ids.
    function relatives(data, id) {
        const p = data.people.get(id);
        const r = { ouders: [], partners: [], kinderen: [], broersZussen: [] };
        if (!p) return r;
        for (const fid of p.ouderGezin) {
            const f = data.fams.get(fid);
            if (!f) continue;
            for (const o of [f.man, f.vrouw]) if (o && !r.ouders.includes(o)) r.ouders.push(o);
        }
        // Siblings, half-siblings included: other children of either parent.
        for (const o of r.ouders) {
            for (const fid of (data.people.get(o) || { gezinnen: [] }).gezinnen) {
                const f = data.fams.get(fid);
                if (f) for (const k of f.kinderen) if (k !== id && !r.broersZussen.includes(k)) r.broersZussen.push(k);
            }
        }
        for (const fid of p.gezinnen) {
            const f = data.fams.get(fid);
            if (!f) continue;
            const partner = f.man === id ? f.vrouw : f.man;
            if (partner && !r.partners.includes(partner)) r.partners.push(partner);
            for (const k of f.kinderen) if (!r.kinderen.includes(k)) r.kinderen.push(k);
        }
        return r;
    }

    // Importance 1-5 seen from one person ("ik"): ik 5; direct ancestors,
    // descendants and partners 4; their siblings and partners 3; the rest 2.
    function kinship(data, ik) {
        const belang = new Map();
        for (const id of data.people.keys()) belang.set(id, 2);
        if (!ik || !data.people.has(ik)) { for (const id of data.people.keys()) belang.set(id, 3); return belang; }
        const line = new Set([ik]);
        const up = [ik], down = [ik];
        while (up.length) for (const o of relatives(data, up.pop()).ouders) if (!line.has(o)) { line.add(o); up.push(o); }
        while (down.length) for (const k of relatives(data, down.pop()).kinderen) if (!line.has(k)) { line.add(k); down.push(k); }
        for (const id of line) {
            const r = relatives(data, id);
            for (const x of [...r.broersZussen, ...r.partners]) if (!line.has(x)) belang.set(x, 3);
        }
        for (const id of line) belang.set(id, 4);
        for (const x of relatives(data, ik).partners) belang.set(x, 4);
        belang.set(ik, 5);
        return belang;
    }

    // Map items for the family lane: a life bar (or point) per person and a
    // point per marriage. Names are built by the caller (they depend on language).
    function familyItems(data, ik, laag, firstId) {
        const items = [];
        const belang = kinship(data, ik);
        const skipped = [];
        const mk = (start, end, b, naam, fam) => {
            const tS = Math.max(start.t, T_MIN);
            const tE = end ? Math.max(end.now ? T_MIN : end.t, T_MIN) : tS;
            items.push({
                id: firstId + items.length, start, end, laag, belang: b, naam, beschrijving: '', qid: '',
                uS: Math.log10(tS), uE: Math.log10(tE), zoek: normalize(naam), zoekNaam: normalize(naam), fam,
            });
        };
        for (const p of data.people.values()) {
            const geb = gedcomToken(p.geb && p.geb.datum) || gedcomToken(p.doop && p.doop.datum);
            let ovl = gedcomToken(p.ovl && p.ovl.datum) || gedcomToken(p.begr && p.begr.datum);
            const dood = !!(p.ovl || p.begr);
            if (!geb && !ovl) { skipped.push(p.naam); continue; }
            if (geb && ovl && ovl.t > geb.t) ovl = null;          // death before birth: ignore
            const b = belang.get(p.id);
            if (geb && ovl) mk(geb, ovl, b, p.naam, { soort: 'persoon', id: p.id });
            else if (geb && !dood && NOW - geb.year < 105) mk(geb, { t: 0, ca: false, now: true }, b, p.naam, { soort: 'persoon', id: p.id });
            else mk(geb || ovl, null, b, p.naam, { soort: 'persoon', id: p.id, alleenOvl: !geb });
        }
        for (const f of data.fams.values()) {
            const huw = gedcomToken(f.huw && f.huw.datum);
            if (!huw) continue;
            const b = Math.min(belang.get(f.man) || 2, belang.get(f.vrouw) || 2) - 1;
            mk(huw, null, Math.max(1, b), '', { soort: 'huwelijk', id: f.id });
        }
        return { items, skipped };
    }

    // Convert a preset token ('66Ma', '1453', 'nu') to u.
    // ------------------------------------------------------------ comparing items
    // Years ago of an item's start and end (a point ends where it starts; "nu" = 0).
    function span(it) {
        const a = it.start.t;
        return { a, b: it.end ? (it.end.now ? 0 : it.end.t) : a };
    }
    // A length of time: "29 jaar", "2,34 miljoen jaar"; '' below half a year.
    function formatSpan(d) {
        if (d < 0.5) return '';
        if (d >= 1e9) return `${fmt3.format(d / 1e9)} ${W.bn}`;
        if (d >= 1e6) return `${fmt3.format(d / 1e6)} ${W.m}`;
        return `${fmtInt.format(Math.round(d))} ${W.y}`;
    }
    const isPerson = (it) => it.laag === 'personen' || !!(it.fam && it.fam.soort === 'persoon');
    // Relations between selected items (no text, the page words them).
    //   order:  items oldest first, with the relation to the next one
    //           ({ over: years at the same time } or { gap: years in between })
    //   common: the stretch all of them share ({ from, to }: the items whose
    //           start and end bound it), or null
    //   pairs:  every pair that overlaps, longest overlap first
    //   ages:   a person's age at the start of another item in their lifetime
    function compare(list) {
        const s = list.map((it) => ({ it, ...span(it) })).sort((p, q) => q.a - p.a || q.b - p.b);
        const rel = (p, q) => {
            const o = Math.min(p.a, q.a) - Math.max(p.b, q.b);
            return o >= 0 ? { over: o } : { gap: -o };
        };
        const order = s.map((x, i) => ({ it: x.it, next: i < s.length - 1 ? rel(x, s[i + 1]) : null }));
        let common = null;
        if (s.length > 1) {
            const from = s.reduce((m, x) => (x.a < m.a ? x : m));   // latest start
            const to = s.reduce((m, x) => (x.b > m.b ? x : m));     // earliest end
            if (from.a >= to.b) common = { from: from.it, to: to.it, years: from.a - to.b };
        }
        const pairs = [];
        for (let i = 0; i < s.length; i++) {
            for (let j = i + 1; j < s.length; j++) {
                const r = rel(s[i], s[j]);
                if (r.over !== undefined) pairs.push({ p: s[i].it, q: s[j].it, years: r.over });
            }
        }
        pairs.sort((x, y) => y.years - x.years);
        const ages = [];
        for (const p of s) {
            if (!isPerson(p.it)) continue;
            for (const q of s) {
                if (q === p || q.a > p.a || q.a < p.b) continue;
                // Calendar years only: ages in deep time mean nothing.
                const exact = p.it.fam && q.it.fam;
                if (!exact && (p.it.start.year === undefined || q.it.start.year === undefined)) continue;
                const age = exact ? Math.floor(p.a - q.a) : Math.round(p.a - q.a);
                if (q.it === p.it || age < 0) continue;
                ages.push({ person: p.it, other: q.it, age, born: isPerson(q.it), ca: !!(p.it.start.ca || q.it.start.ca) });
            }
        }
        ages.sort((x, y) => y.other.start.t - x.other.start.t);   // in time order
        return { order, common, pairs, ages, people: list.every(isPerson) };
    }

    function tokenToU(tok) {
        const p = parseToken(tok);
        return Math.log10(Math.max(p.now ? T_MIN : p.t, T_MIN));
    }

    global.Tijd = {
        NOW, T_MIN, T_MAX, U_MIN, U_MAX,
        parseToken, parseLanes, parseData, parseTranslations, ticks, describeRange, duration, tokenToU,
        axis, zoomView, dragView, fitView,
        compare, formatSpan,
        formatYear, formatAgo, label, agoYears, normalize, slug, setLang,
        parseGedcomDate, gedcomToken, formatDate, parseGedcom, relatives, kinship, familyItems,
    };
})(typeof window !== 'undefined' ? window : globalThis);
