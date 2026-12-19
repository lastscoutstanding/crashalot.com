// tijd.js: time model for Tijdkaart. No DOM dependencies.
//
// Internally every moment is "t": years before now (always > 0).
// The map axis is u = log10(t). Zoomed out this is logarithmic (each step
// right is ten times closer to now); zoomed in it becomes practically linear.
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
            log: 'logaritmisch', linear: 'vrijwel lineair', aged: (n) => `werd ${n} jaar`,
        },
        en: {
            locale: 'en-GB', bc: 'BC', ad: 'AD', ca: 'c. ', now: 'now', bigBang: 'Big Bang',
            agoBn: 'billion years ago', agoM: 'million years ago', agoY: 'years ago', agoD: 'days ago',
            bn: 'billion years', m: 'million years', y: 'years', d: 'days',
            shortBn: 'billion yrs', shortM: 'million yrs', era: 'AD 1',
            log: 'logarithmic', linear: 'nearly linear', aged: (n) => `lived to ${n}`,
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
    function parseData(text, laneIds) {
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
                let qid = '';
                if (rest.length >= 2 && /^Q\d+$/i.test(rest[rest.length - 1])) qid = rest.pop().toUpperCase();
                const beschrijving = rest.join('|').trim();
                if (!start || start.now) throw new Error('start ontbreekt');
                if (!LAGEN.includes(laag)) throw new Error(`onbekende laag "${f[2]}"`);
                if (!(belang >= 1 && belang <= 5)) throw new Error('belang moet 1 t/m 5 zijn');
                if (!naam) throw new Error('naam ontbreekt');
                if (end && end.t > start.t) throw new Error('eind ligt vóór start');
                const tS = Math.max(start.t, T_MIN);
                const tE = end ? Math.max(end.t, T_MIN) : tS;
                items.push({
                    id: items.length, start, end, laag, belang, naam, beschrijving, qid,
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

    // Axis ticks for view [a (older, left), b (newer, right)] in u.
    function ticks(a, b, px) {
        const span = a - b;
        const target = Math.max(2, Math.floor(px / 130));
        const out = [];
        if (span > 1.3 && Math.pow(10, a) < 12000) {
            // Log scale over recent history: label calendar years, not "50 jaar".
            const xOf = (u) => ((a - u) / span) * px;
            const placed = [];
            for (const st of [1000, 500, 100, 50, 10, 5]) {
                const hOld = astroToHist(Math.floor(NOW - Math.pow(10, a)));
                const hNew = astroToHist(Math.floor(NOW - Math.pow(10, b)));
                for (let h = Math.ceil(hOld / st) * st; h <= hNew; h += st) {
                    if (h === 0) continue;
                    const t = NOW - histToAstro(h);
                    if (t <= Math.pow(10, b)) continue;
                    const x = xOf(Math.log10(t));
                    if (placed.some((p) => Math.abs(p - x) < 110)) continue;
                    placed.push(x);
                    out.push({ u: Math.log10(t), label: formatYear(h) });
                }
            }
            return out;
        }
        if (span > 1.3) {
            let step = 1;
            while (span / step > target) step++;
            const k0 = Math.ceil(b), k1 = Math.floor(a);
            for (let k = k0; k <= k1; k++) {
                if (k % step !== 0) continue;
                out.push({ u: k, label: shortAgo(Math.pow(10, k)) });
            }
            if (span < target * 0.45) {
                for (let k = Math.floor(b); k <= k1; k++) {
                    for (const m of [2, 5]) {
                        const u = k + Math.log10(m);
                        if (u > b && u < a) out.push({ u, label: shortAgo(m * Math.pow(10, k)), minor: true });
                    }
                }
            }
            return out;
        }
        const tOld = Math.pow(10, a), tNew = Math.pow(10, b);
        if (tOld < 30000) {
            // Calendar years, in historical numbering so ticks land on 500 v.Chr., 0, 500 ...
            const aOld = NOW - tOld, aNew = NOW - tNew;
            const step = Math.max(1, niceStep((aNew - aOld) / target));
            const hOld = astroToHist(Math.floor(aOld)), hNew = astroToHist(Math.floor(aNew));
            for (let h = Math.ceil(hOld / step) * step; h <= hNew; h += step) {
                const hh = h === 0 ? 1 : h;
                const t = NOW - histToAstro(hh);
                if (t <= 0) continue;
                out.push({ u: Math.log10(t), label: h === 0 ? W.era : formatYear(hh) });
            }
            return out;
        }
        const step = niceStep((tOld - tNew) / target);
        for (let t = Math.ceil(tNew / step) * step; t <= tOld; t += step) {
            out.push({ u: Math.log10(t), label: shortAgo(t, step) });
        }
        return out;
    }

    // Human readable description of the visible range.
    function describeRange(a, b) {
        const tOld = Math.pow(10, a), tNew = Math.pow(10, b);
        const kind = a - b > 1.3 ? W.log : W.linear;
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
        if (item.laag === 'personen') return W.aged(fmtInt.format(Math.round(d)));
        if (d >= 1e9) return `${fmt3.format(d / 1e9)} ${W.bn}`;
        if (d >= 1e6) return `${fmt3.format(d / 1e6)} ${W.m}`;
        return `${fmt3.format(Math.round(d))} ${W.y}`;
    }

    // Convert a preset token ('66Ma', '1453', 'nu') to u.
    function tokenToU(tok) {
        const p = parseToken(tok);
        return Math.log10(Math.max(p.now ? T_MIN : p.t, T_MIN));
    }

    global.Tijd = {
        NOW, T_MIN, T_MAX, U_MIN, U_MAX,
        parseToken, parseLanes, parseData, parseTranslations, ticks, describeRange, duration, tokenToU,
        formatYear, formatAgo, label, agoYears, normalize, setLang,
    };
})(typeof window !== 'undefined' ? window : globalThis);
