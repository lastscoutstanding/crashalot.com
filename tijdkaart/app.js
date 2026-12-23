// app.js: canvas rendering and interaction for Tijdkaart.
// Depends on tijd.js (window.Tijd) and wereld.js (window.Wereld, the world map). All colours come from theme.css.
(() => {
    'use strict';
    const T = window.Tijd;
    const $ = (sel) => document.querySelector(sel);

    // ------------------------------------------------------------ language
    // Fixed UI texts. Item names/descriptions: gebeurtenissen.txt (NL) and
    // vertaling-en.txt (EN, falls back to NL). Lane names: lagen.txt.
    const TEKSTEN = {
        nl: {
            titel: 'Tijdkaart · CrashALot', kop: 'Tijdkaart',
            omschrijving: 'Zoom door de geschiedenis van alles, van de oerknal tot nu, zoals je door een kaart zoomt.',
            sub: 'De geschiedenis van alles, van de oerknal tot nu',
            zoek: 'Zoek, bijvoorbeeld Romeinen, Darwin of Jura', zoekLabel: 'Zoek in de tijdkaart',
            sprongen: 'Spring naar', lagenLabel: 'Lagen kiezen', navLabel: 'Navigatie',
            kaart: 'Interactieve tijdkaart. Knijp of Ctrl+scroll om te zoomen, scroll of sleep om te schuiven.',
            zoomIn: 'Inzoomen', zoomUit: 'Uitzoomen', sluit: 'Sluiten',
            mini: 'Overzicht van de hele tijdlijn; klik om erheen te gaan',
            voet1: '<kbd>Ctrl</kbd>+scroll zoomt · <kbd>/</kbd> zoeken · <kbd>0</kbd> hele tijdlijn',
            voet2: 'Tijdas: recent lineair, verder terug logaritmisch',
            aantal: (n) => `${n} items`,
            inBeeld: (n, t) => `${n} van ${t} in beeld ›`,
            vergelijk: '+ Vergelijk', uitVergelijk: '− Uit vergelijking', vergelijkVol: (n) => `Vergelijking vol (${n})`,
            selLaag: (n) => `Selectie (${n})`, alleenSel: 'alleen selectie ›', alleLagenTerug: 'alle lagen ›',
            catSoort: 'categorie', catKies: (naam, n) => `${naam} (${n}) in de vergelijking`,
            catMeer: (n, tot) => `de ${n} belangrijkste van ${tot}`, catKop: 'Hoort bij',
            vgKop: (n) => `Vergelijking (${n})`, vgEen: 'Kies nog een item met + Vergelijk om ze naast elkaar te zien.',
            vgTegelijk: (n, mensen) => (n === 2 ? 'Tegelijk' : `Alle ${n} ${mensen ? 'leefden' : 'bestonden'} tegelijk`),
            vgNiet: (n) => (n === 2 ? 'Nooit tegelijk' : `Nooit alle ${n} tegelijk; hieronder op volgorde`),
            vgPaar: (a, b, d) => `${a} en ${b}: ${d ? `${d} ` : ''}tegelijk`,
            vgTussen: (d) => `${d} ertussen`, vgSamen: (d) => (d ? `${d} tegelijk` : 'tegelijk'),
            vgGeboren: (p, n, q) => `${p} was ${n} toen ${q} werd geboren`,
            vgBij: (p, n, q, j) => `${p} was ${n} bij ${q} (${j})`,
            vgZoom: 'Zoom op selectie', vgWis: 'Wissen', vgAlleen: 'Alleen selectie', vgAlles: 'Alle lagen',
            ca: 'ca. ', kort: 'minder dan een jaar', vgVouw: 'Inklappen', vgOpen: 'Uitklappen', vgWeg: 'Uit vergelijking halen', tegelijkBand: (r) => `tegelijk ${r}`,
            schuif: (t) => (t === 1 ? '1 item ↕' : `${t} items ↕`),
            alleLagen: 'Alle lagen', alleen: 'Alleen deze laag tonen', weg: 'Laag weghalen', erbij: 'Laag toevoegen',
            zoomHier: 'Zoom hierheen', zoekWiki: 'Zoek op Wikipedia ↗', leesWiki: 'Lees verder op Wikipedia ↗',
            wikiLaden: 'Wikipedia laden…', uitWiki: 'Uit Wikipedia', uitWikiAnder: 'Uit Wikipedia (Engels)',
            bron: 'Samenvatting en afbeelding: Wikipedia,', licentie: 'https://creativecommons.org/licenses/by-sa/4.0/deed.nl',
            niet: 'De gegevens (lagen.txt of gebeurtenissen.txt) konden niet worden geladen. Open de pagina via een webserver, niet als los bestand.',
            mini10: '10 mld', mini9: '1 mld jaar', mini6: '1 mln', mini3: '1000 jaar', mini0: '1 jaar', miniNu: 'nu',
            taal: 'Taal / Language',
            extraKnop: (n) => `Extra (${n})`, extraTitel: 'Automatisch toegevoegde items uit Wikidata aan of uit',
            extraBron: 'Automatisch uit Wikidata toegevoegd, niet nagekeken.',
            familie: 'Familie', eigenKnop: 'Eigen data', eigenKop: 'Eigen data',
            eigenUitleg: 'Een GEDCOM-bestand (.ged, bijvoorbeeld uit Gramps) of een txt in het formaat van gebeurtenissen.txt.',
            kiesBestand: 'Bestand kiezen', ikBen: 'Ik ben', verwijder: 'Verwijderen',
            eigenPrive: 'Blijft in deze browser. Niets gaat naar internet of GitHub.',
            prive: 'Eigen data: alleen in deze browser opgeslagen.',
            geen: 'Nog geen eigen data geladen.',
            status: (b, n, h, z) => `${b} · ${n} personen, ${h} huwelijken` + (z ? ` · ${z} zonder datum (niet getoond)` : ''),
            statusTxt: (b, n) => `${b} · ${n} items`,
            overgeslagen: (n) => `${n} regel(s) overgeslagen, zie de console`,
            leesFout: (b) => `${b} kon niet worden gelezen.`,
            teGroot: 'Te groot om in deze browser te bewaren; het staat er tot je de pagina herlaadt.',
            vraagWeg: 'Eigen data uit deze browser verwijderen?',
            ouders: 'Ouders', partner: 'Partner', kinderen: 'Kinderen', broersZussen: 'Broers en zussen',
            huwelijk: (a, b) => `Huwelijk ${a} & ${b}`, huwelijkVan: 'Huwelijk',
            zoon: 'zoon van', dochter: 'dochter van', kind: 'kind van', en: 'en',
            ovlOnbekend: 'overlijdensdatum onbekend', alleenOvl: 'geboortedatum onbekend, overleden',
            wKnop: 'Wereldkaart', wKaart: 'Wereldkaart bij het gekozen moment. Sleep om te schuiven, scroll of knijp om te zoomen.',
            wRegio: 'Regio', wRegios: ['Wereld', 'Europa', 'Middellandse Zee', 'Midden-Oosten', 'Azië', 'Afrika', 'Amerika', 'Nederland'],
            wGrenzen: 'Grenzen', wVolg: 'Tijdlijn volgt kaart', wVolgTitel: 'De tijdlijn toont alleen wat er op dit stuk van de kaart ligt',
            wKant: 'Kaart links of rechts', wBronnen: 'Bronnen', wSpeel: 'Afspelen', wPauze: 'Pauze',
            wDeler: 'Verhouding tussen kaart en tijdlijn', wDelerTitel: 'Sleep om de verhouding te kiezen; dubbelklik voor de standaard',
            wInDezeTijd: 'In deze tijd', wRond: (j) => `Rond ${j}`, wAlles: 'Hele tijdvak', wBelangrijk: 'De belangrijkste items',
            wAllesTitel: 'Alles wat op de tijdlijn in beeld is, of alleen wat rond de lijn speelt',
            wMeer: (n) => `Toon meer (${n})`, wMinder: 'Toon minder', wOpties: 'Kaartopties', wLijstDicht: 'Lijst inklappen',
            wLeeg: 'Geen items rond dit moment. Versleep de lijn op de tijdlijn, of kies Hele tijdvak.',
            wTeVer: 'Zo ver terug is er geen kaart', wKust: (n) => `Kustlijn van ${n} miljoen jaar geleden`,
            wGeenGrens: (j) => `Grenzen vanaf ${j}`, wGrens: (j) => `Grenzen van ${j}`,
            wPlek: (n) => `${n} items op deze plek`,
            wRijk: (a, b, km) => `Deze omvang: ${a} tot ${b}, ongeveer ${km} km²`, wOpTijdlijn: 'Toon op de tijdlijn', wWiki: 'Wikipedia (Engels) ↗',
            wBronGrens: 'Grenzen', wBronOer: 'Oude kustlijnen', wBronKust: 'Kustlijn van nu', wBronPlek: 'Plekken', wVereenvoudigd: 'vereenvoudigd',
            wBronNoot: 'Oude grenzen en kustlijnen zijn reconstructies: onzeker en soms omstreden.',
            wLagen: (n) => `${n === 1 ? '1 laag past' : `${n} lagen passen`} niet; sleep de scheiding omhoog`,
            wNiet: 'De wereldkaart kon niet worden geladen.',
            wSoort: { geboren: 'Geboren', overleden: 'Overleden', gemaakt: 'Gemaakt', gevonden: 'Gevonden', ontstaan: 'Ontstaan', plek: 'Plek', hoofdstad: 'Hoofdstad', zetel: 'Zetel' },
        },
        en: {
            titel: 'Time map · CrashALot', kop: 'Time map',
            omschrijving: 'Zoom through the history of everything, from the Big Bang to now, the way you zoom through a map.',
            sub: 'The history of everything, from the Big Bang to now',
            zoek: 'Search, for example Romans, Darwin or Jurassic', zoekLabel: 'Search the time map',
            sprongen: 'Jump to', lagenLabel: 'Choose layers', navLabel: 'Navigation',
            kaart: 'Interactive time map. Pinch or Ctrl+scroll to zoom, scroll or drag to move.',
            zoomIn: 'Zoom in', zoomUit: 'Zoom out', sluit: 'Close',
            mini: 'Overview of the whole timeline; click to go there',
            voet1: '<kbd>Ctrl</kbd>+scroll zooms · <kbd>/</kbd> search · <kbd>0</kbd> whole timeline',
            voet2: 'Time axis: linear for recent times, logarithmic further back',
            aantal: (n) => `${n} items`,
            inBeeld: (n, t) => `${n} of ${t} in view ›`,
            vergelijk: '+ Compare', uitVergelijk: '− Remove from comparison', vergelijkVol: (n) => `Comparison full (${n})`,
            selLaag: (n) => `Selection (${n})`, alleenSel: 'selection only ›', alleLagenTerug: 'all layers ›',
            catSoort: 'category', catKies: (naam, n) => `${naam} (${n}) into the comparison`,
            catMeer: (n, tot) => `the ${n} most important of ${tot}`, catKop: 'Part of',
            vgKop: (n) => `Comparison (${n})`, vgEen: 'Pick another item with + Compare to see them side by side.',
            vgTegelijk: (n, mensen) => (n === 2 ? 'At the same time' : `All ${n} ${mensen ? 'lived' : 'existed'} at the same time`),
            vgNiet: (n) => (n === 2 ? 'Never at the same time' : `Never all ${n} at once; in order below`),
            vgPaar: (a, b, d) => (d ? `${a} and ${b}: ${d} overlap` : `${a} and ${b}: at the same time`),
            vgTussen: (d) => `${d} in between`, vgSamen: (d) => (d ? `${d} overlap` : 'at the same time'),
            vgGeboren: (p, n, q) => `${p} was ${n} when ${q} was born`,
            vgBij: (p, n, q, j) => `${p} was ${n} at ${q} (${j})`,
            vgZoom: 'Zoom to selection', vgWis: 'Clear', vgAlleen: 'Selection only', vgAlles: 'All layers',
            ca: 'c. ', kort: 'less than a year', vgVouw: 'Collapse', vgOpen: 'Expand', vgWeg: 'Remove from comparison', tegelijkBand: (r) => `together ${r}`,
            schuif: (t) => (t === 1 ? '1 item ↕' : `${t} items ↕`),
            alleLagen: 'All layers', alleen: 'Show only this layer', weg: 'Remove layer', erbij: 'Add layer',
            zoomHier: 'Zoom here', zoekWiki: 'Search Wikipedia ↗', leesWiki: 'Read more on Wikipedia ↗',
            wikiLaden: 'Loading Wikipedia…', uitWiki: 'From Wikipedia', uitWikiAnder: 'From Wikipedia (Dutch)',
            bron: 'Summary and image: Wikipedia,', licentie: 'https://creativecommons.org/licenses/by-sa/4.0/deed.en',
            niet: 'The data (lagen.txt or gebeurtenissen.txt) could not be loaded. Open the page through a web server, not as a local file.',
            mini10: '10 billion', mini9: '1 billion years', mini6: '1 million', mini3: '1000 years', mini0: '1 year', miniNu: 'now',
            taal: 'Taal / Language',
            extraKnop: (n) => `Extra (${n})`, extraTitel: 'Show or hide items added automatically from Wikidata',
            extraBron: 'Added automatically from Wikidata, not reviewed.',
            familie: 'Family', eigenKnop: 'Own data', eigenKop: 'Own data',
            eigenUitleg: 'A GEDCOM file (.ged, for example from Gramps) or a txt in the format of gebeurtenissen.txt.',
            kiesBestand: 'Choose file', ikBen: 'I am', verwijder: 'Remove',
            eigenPrive: 'Stays in this browser. Nothing goes to the internet or GitHub.',
            prive: 'Own data: stored in this browser only.',
            geen: 'No own data loaded yet.',
            status: (b, n, h, z) => `${b} · ${n} people, ${h} marriages` + (z ? ` · ${z} without a date (not shown)` : ''),
            statusTxt: (b, n) => `${b} · ${n} items`,
            overgeslagen: (n) => `${n} line(s) skipped, see the console`,
            leesFout: (b) => `${b} could not be read.`,
            teGroot: 'Too large to keep in this browser; it stays until you reload the page.',
            vraagWeg: 'Remove your own data from this browser?',
            ouders: 'Parents', partner: 'Partner', kinderen: 'Children', broersZussen: 'Siblings',
            huwelijk: (a, b) => `Marriage of ${a} & ${b}`, huwelijkVan: 'Marriage',
            zoon: 'son of', dochter: 'daughter of', kind: 'child of', en: 'and',
            ovlOnbekend: 'date of death unknown', alleenOvl: 'date of birth unknown, died',
            wKnop: 'World map', wKaart: 'World map at the chosen moment. Drag to move, scroll or pinch to zoom.',
            wRegio: 'Region', wRegios: ['World', 'Europe', 'Mediterranean', 'Middle East', 'Asia', 'Africa', 'Americas', 'Netherlands'],
            wGrenzen: 'Borders', wVolg: 'Timeline follows map', wVolgTitel: 'The timeline only shows what lies in this part of the map',
            wKant: 'Map on the left or right', wBronnen: 'Sources', wSpeel: 'Play', wPauze: 'Pause',
            wDeler: 'Balance between map and timeline', wDelerTitel: 'Drag to set the balance; double-click for the default',
            wInDezeTijd: 'At this time', wRond: (j) => `Around ${j}`, wAlles: 'Whole period', wBelangrijk: 'The most important items',
            wAllesTitel: 'Everything in view on the timeline, or only what happens around the line',
            wMeer: (n) => `Show more (${n})`, wMinder: 'Show less', wOpties: 'Map options', wLijstDicht: 'Collapse the list',
            wLeeg: 'No items around this moment. Drag the line on the timeline, or choose Whole period.',
            wTeVer: 'There is no map this far back', wKust: (n) => `Coastline of ${n} million years ago`,
            wGeenGrens: (j) => `Borders from ${j}`, wGrens: (j) => `Borders of ${j}`,
            wPlek: (n) => `${n} items in this place`,
            wRijk: (a, b, km) => `This extent: ${a} to ${b}, about ${km} km²`, wOpTijdlijn: 'Show on the timeline', wWiki: 'Wikipedia ↗',
            wBronGrens: 'Borders', wBronOer: 'Past coastlines', wBronKust: "Today's coastline", wBronPlek: 'Places', wVereenvoudigd: 'simplified',
            wBronNoot: 'Past borders and coastlines are reconstructions: uncertain and sometimes disputed.',
            wLagen: (n) => `${n === 1 ? '1 layer does' : `${n} layers do`} not fit; drag the divider up`,
            wNiet: 'The world map could not be loaded.',
            wSoort: { geboren: 'Born', overleden: 'Died', gemaakt: 'Made', gevonden: 'Found', ontstaan: 'Formed', plek: 'Place', hoofdstad: 'Capital', zetel: 'Seat' },
        },
    };
    const TAAL_SLEUTEL = 'crashalot-taal';   // shared with the domains page
    function beginTaal() {
        const uitUrl = (new URLSearchParams(location.search).get('taal') || '').toLowerCase();
        if (uitUrl === 'nl' || uitUrl === 'en') return uitUrl;
        try {
            const bewaard = localStorage.getItem(TAAL_SLEUTEL);
            if (bewaard === 'nl' || bewaard === 'en') return bewaard;
        } catch { /* private mode */ }
        return (navigator.language || 'nl').toLowerCase().startsWith('nl') ? 'nl' : 'en';
    }
    let taal = beginTaal();
    T.setLang(taal);
    const tx = () => TEKSTEN[taal];
    let vertaling = { en: null };          // Map naam -> {naam, beschrijving}, loaded on demand
    // Item and lane texts in the current language, Dutch as fallback.
    const nm = (it) => {
        if (it.fam) return famName(it);
        if (it.extra) return (taal === 'en' && it.naamEn) || it.naam;
        return (taal !== 'nl' && vertaling[taal] && vertaling[taal].get(it.naam)?.naam) || it.naam;
    };
    const ds = (it) => {
        if (it.fam) return famDesc(it);
        if (it.extra) return (taal === 'en' && it.beschrijvingEn) || it.beschrijving;
        if (taal === 'nl') return it.beschrijving;
        const v = vertaling[taal] && vertaling[taal].get(it.naam);
        return (v && v.beschrijving) || it.beschrijving;
    };
    const laneName = (l) => (taal === 'en' && l.naamEn) || l.naam;

    // Lanes come from lagen.txt (see start()).
    let LANES = [];
    let LANE_NAME = {};
    let LANE_BY_ID = {};
    const LAST_YEAR = String(Math.floor(T.NOW) - 1);
    const PRESETS = [
        { naam: 'Hele tijdlijn', en: 'Whole timeline', van: '13.9Ga', tot: 'nu', pad: 0.006 },
        { naam: 'Leven', en: 'Life', van: '4Ga', tot: '10ka' },
        { naam: 'Dinosauriërs', en: 'Dinosaurs', van: '260Ma', tot: '50Ma' },
        { naam: 'Mensheid', en: 'Humankind', van: '8Ma', tot: 'nu' },
        { naam: 'Oudheid', en: 'Antiquity', van: '-3500', tot: '600' },
        { naam: 'Middeleeuwen', en: 'Middle Ages', van: '400', tot: '1560' },
        { naam: 'Gouden Eeuw', en: 'Dutch Golden Age', van: '1560', tot: '1700' },
        { naam: '20e eeuw', en: '20th century', van: '1895', tot: LAST_YEAR },
    ];

    const PLAY_W = 18;      // room for the play button in the year label
    const AXIS_H = 30;      // tick labels at the top of the map
    const LANE_HEAD = 19;   // lane title strip (also holds the breadcrumb)
    const ROW_H = 22;       // one row of bars / points
    const GAP = 8;          // min. horizontal gap between placed items
    const FONT = '"Instrument Sans", "Helvetica Neue", Arial, system-ui, sans-serif';

    // ------------------------------------------------------------ state
    const view = { a: 10.25, b: -0.3 };   // u of left (old) and right (new) edge
    let anim = null;
    let items = [];
    let byLane = {};
    let selected = null;
    let hover = null;
    let hits = [];
    let col = {};
    const hidden = new Set(load('tk.lagen', []));
    let baseItems = [];      // from gebeurtenissen.txt
    let baseLanes = [];      // from lagen.txt
    let eigen = null;        // own data: { bestand, people, fams, ik } or { bestand, tekst }
    let fam = null;          // { people: Map, fams: Map } for GEDCOM data
    let famItem = new Map(); // person id -> map item
    let extraItems = [];     // automatic lists from extra/bronnen.txt
    let extraOn = load('tk.extra', true);
    // Vertical scrolling per lane: every lane gets all the rows it needs and scrolls,
    // however low it is.
    const MAX_ROWS = 3000;  // more than all people together, so a click never reorders
    let laneScroll = {};     // lane id -> scroll offset in px (clamped while drawing)
    let curLayout = [];      // lanes as last drawn, to find the lane under the pointer
    const laneAt = (y) => { const L = curLayout.find((l) => y >= l.top && y < l.top + l.h); return L ? L.lane.id : null; };
    function scrollLane(id, dy) {
        if (!id) return;
        laneScroll[id] = (laneScroll[id] || 0) + dy;
        changed();
    }
    let revealSel = false;   // scroll the selected item into view (after search or a link)
    // Comparison: items picked with "+ Vergelijk", shown together in their own lane on top.
    // Kept in the link (#s=), not in localStorage.
    const MAX_PICKS = 300;   // a safety limit; the largest category has about 240
    let picks = [];
    let selOnly = false;     // show only the selection lane
    const SEL = { id: 'selectie', naam: 'Selectie', naamEn: 'Selection', w: 1.4, hierarchy: false, sel: true };
    const isPicked = (it) => picks.includes(it);
    const visibleLanes = () => [...(picks.length ? [SEL] : []),
        ...(picks.length && selOnly ? [] : LANES.filter((l) => !hidden.has(l.id)))];
    // World map (wereld.js); null until the page has started. Zoomed in on the map, the lanes only
    // show what lies in that area. Lanes that are not about places, and own data, stay whole.
    let wereld = null;
    const NO_PLACE = new Set(['periode', 'tijdvak', 'familie']);
    let regional = {};       // lane id -> its items within the map's area
    function laneItems(id) {
        if (id === SEL.id) return picks;
        const all = byLane[id] || [], region = wereld && wereld.region();
        if (!region || NO_PLACE.has(id)) return all;
        return (regional[id] ??= all.filter((it) => it.eigen || it === selected || region.has(it)));
    }

    const canvas = $('#kaart');
    const ctx = canvas.getContext('2d');
    const mini = $('#minimap');
    const mctx = mini.getContext('2d');
    let W = 0, H = 0, MW = 0, MH = 0, dpr = 1;

    function load(key, fallback) {
        try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
    }
    function save(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
    }

    // ------------------------------------------------------------ colours
    function readColours() {
        const cs = getComputedStyle(document.documentElement);
        const v = (n) => cs.getPropertyValue(n).trim();
        col = {
            bg: v('--kaart-bg'), laneA: v('--baan-a'), laneB: v('--baan-b'),
            grid: v('--raster'), axis: v('--as-bg'), text: v('--tekst'), soft: v('--tekst-zacht'),
            muted: v('--gedempt'), select: v('--selectie'), dim: v('--mini-dim'),
            tint: parseFloat(v('--baan-tint')) || 0, tintHead: parseFloat(v('--baan-kop-tint')) || 0,
            tintLine: parseFloat(v('--baan-lijn')) || 0,
            // Own colour --laag-<id>, else the next spare colour --laag-reserve-N.
            laag: (() => {
                let spare = 0;
                return Object.fromEntries(LANES.map((l) => {
                    let c = v(`--laag-${l.id}`);
                    while (!c) { spare++; c = v(`--laag-reserve-${spare}`) || (spare > 20 ? v('--tekst-zacht') : ''); }
                    return [l.id, c];
                }));
            })(),
            band: v('--overlap-band'), line: v('--peillijn'), lineOn: v('--peillijn-actief'),
        };
        col.laag[SEL.id] = v('--laag-selectie') || col.soft;
    }

    // ------------------------------------------------------------ view math
    // Screen axis log10(t + c), c following the zoom (T.axis); cached per view.
    let axKey = '', ax = null;
    const axNow = () => { const k = `${view.a},${view.b}`; if (k !== axKey) { axKey = k; ax = T.axis(view.a, view.b); } return ax; };
    const X = (u) => axNow().frac(u) * W;
    const U = (x) => axNow().uAt(x / W);
    const MX = (u) => ((T.U_MAX - u) / (T.U_MAX - T.U_MIN)) * MW;
    const MU = (x) => T.U_MAX - (x / MW) * (T.U_MAX - T.U_MIN);

    function clamp(v) {
        let a = v.a, b = v.b;
        // Never narrower than ~3 years: the data has year precision.
        const c = (a + b) / 2;
        const tc = Math.pow(10, c);
        const minSpan = (2 * Math.asinh(1.5 / tc)) / Math.LN10;
        const maxSpan = T.U_MAX - T.U_MIN;
        let span = Math.min(Math.max(a - b, minSpan), maxSpan);
        a = c + span / 2; b = c - span / 2;
        if (a > T.U_MAX) { b -= a - T.U_MAX; a = T.U_MAX; }
        if (b < T.U_MIN) { a += T.U_MIN - b; b = T.U_MIN; }
        return { a, b };
    }
    function setView(v, keepAnim) {
        if (!keepAnim) anim = null;
        const c = clamp(v);
        view.a = c.a; view.b = c.b;
        changed();
    }
    // While zooming in one go (wheel ticks or key presses close together, pointer
    // in the same place), the moment aimed at stays fixed. Otherwise it would slip:
    // as the axis turns linear, recent moments first move to the right, and each
    // tick would then pick an older moment under the pointer.
    let zoomAim = null;
    function zoomAt(x, factor) {
        const now = performance.now();
        if (!zoomAim || Math.abs(zoomAim.x - x) > 6 || now - zoomAim.t > 400) zoomAim = { x, u: U(x) };
        zoomAim.t = now;
        setView(T.zoomView(view, zoomAim.u, x / W, factor));
    }
    function panBy(dx) {
        setView(T.dragView(view, U(W / 2), (W / 2 + dx) / W));
    }
    function animateTo(target, ms = 650) {
        if (wereld) wereld.stop();
        const from = { a: view.a, b: view.b };
        const to = clamp(target);
        const t0 = performance.now();
        const a = { from, to, t0, ms };
        anim = a;
        const step = (now) => {
            if (anim !== a) return;
            const k = Math.min(1, (now - t0) / ms);
            const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
            setView({ a: from.a + (to.a - from.a) * e, b: from.b + (to.b - from.b) * e }, true);
            if (k < 1) requestAnimationFrame(step); else anim = null;
        };
        requestAnimationFrame(step);
    }
    // Margins are measured on the screen axis (fitView), so they look the same
    // whether the view ends up linear or logarithmic.
    function presetView(p) {
        return T.fitView(T.tokenToU(p.van), T.tokenToU(p.tot), p.pad ?? 0.03);
    }
    function itemView(it) {
        if (it.end && it.uS - it.uE > 1e-6) return T.fitView(it.uS, it.uE, 0.12);
        return { a: it.uS + 0.08, b: it.uS - 0.08 };
    }

    // ------------------------------------------------------------ text
    const widthCache = new Map();
    function textW(s, font) {
        const key = font + '|' + s;
        let w = widthCache.get(key);
        if (w === undefined) { ctx.font = font; w = ctx.measureText(s).width; widthCache.set(key, w); }
        return w;
    }
    const F_ITEM = `500 12px ${FONT}`;
    const F_HEAD = `600 11px ${FONT}`;
    const F_AXIS = `500 11px ${FONT}`;

    // ------------------------------------------------------------ drawing
    let dirty = false;
    function changed() {
        if (!dirty) { dirty = true; requestAnimationFrame(draw); }
        updateRange();
        if (wereld) wereld.update();
        scheduleHash();
    }

    // Lane heights follow how much is in view. Two things keep this calm:
    // the target only moves when demand changes noticeably (hysteresis), and
    // pixel heights ease towards it over time instead of per frame.
    const laneCount = {};
    const laneTarget = {};   // demand weight, only updated on real change
    const laneH = {};        // eased pixel height per lane
    let lastLayout = 0;
    const EASE_MS = 320;     // time constant of the height easing
    const HYSTERESIS = 0.25; // relative demand change needed to move a lane

    function laneDemand(l) {
        let n = 0;
        for (const it of laneItems(l.id)) {
            const x1 = X(it.uS), x2 = X(it.uE);
            if (x2 < 0 || x1 > W) continue;
            if (it.end && x1 < -W * 0.25 && x2 > W * 1.25) continue;
            n++;
        }
        laneCount[l.id] = n;
        return n ? l.w * Math.min(2.2, 0.45 + Math.sqrt(n) * 0.32) : 0;
    }
    let squeezed = 0;        // lanes with items that do not fit under the world map
    function lanesLayout() {
        const now = performance.now();
        const dt = lastLayout ? Math.min(100, now - lastLayout) : 0;
        lastLayout = now;
        let vis = visibleLanes();

        for (const l of vis) {
            const d = laneDemand(l);
            const p = laneTarget[l.id];
            if (p === undefined || (d === 0) !== (p === 0) || Math.abs(d - p) > HYSTERESIS * Math.max(d, p)) {
                laneTarget[l.id] = d;
            }
        }
        // Little room under the world map: first the lanes without items here give way, then the
        // thinnest ones, so that what remains can be read. A note says how many are left out.
        squeezed = 0;
        if (wereld && wereld.isOpen()) {
            const need = (l) => (l.sel ? LANE_HEAD + 8 + ROW_H * Math.min(picks.length, 3) : LANE_HEAD + (laneTarget[l.id] ? ROW_H : 0) + 4);
            const short = () => vis.reduce((n, l) => n + need(l), 0) > H - AXIS_H;
            if (short()) vis = vis.filter((l) => l.sel || laneTarget[l.id]);
            while (vis.length > 1 && short()) {
                const thin = vis.filter((l) => !l.sel).reduce((p, q) => (laneTarget[q.id] < laneTarget[p.id] ? q : p));
                vis = vis.filter((l) => l !== thin);
                squeezed++;
            }
            if (!vis.length) vis = visibleLanes().slice(0, 1);
        }
        const weight = (l) => laneTarget[l.id] || 0.05;
        const total = vis.reduce((s, l) => s + weight(l), 0) || 1;
        // Minimum: title + one row, or only the title strip when the lane is empty.
        // The selection lane always has room for its items (up to six rows).
        const minH = (l) => (l.sel ? LANE_HEAD + 8 + ROW_H * Math.min(picks.length, 6) + (picks.length > 1 ? SEL_FOOT : 0)
            : laneTarget[l.id] ? LANE_HEAD + ROW_H + 8 : LANE_HEAD + 8);
        const space = Math.max(0, H - AXIS_H);
        const avail = Math.max(0, space - vis.reduce((s, l) => s + minH(l), 0));

        const k = 1 - Math.exp(-dt / EASE_MS);
        let moving = false, sum = 0;
        for (const l of vis) {
            const t = minH(l) + (avail * weight(l)) / total;
            const prev = laneH[l.id] ?? t;
            let next = prev + (t - prev) * k;
            if (Math.abs(next - t) < 0.5) next = t; else moving = true;
            laneH[l.id] = next;
            sum += next;
        }
        if (moving && !dirty) { dirty = true; requestAnimationFrame(draw); }

        // Eased heights may not add up exactly while moving: scale to fit. The
        // selection lane keeps its height (its items must each get a row), so
        // only the other lanes give way when the map is short.
        const selL = vis.find((l) => l.sel);
        const selH = selL ? Math.min(laneH[selL.id], space * 0.6) : 0;
        const rest = sum - (selL ? laneH[selL.id] : 0);
        const scale = rest > 0 ? Math.max(0, space - selH) / rest : 1;
        let y = AXIS_H;
        return vis.map((l, i) => {
            const h = i === vis.length - 1 ? H - y : Math.round(l.sel ? selH : laneH[l.id] * scale);
            const out = { lane: l, top: y, h, idx: i };
            y += h;
            return out;
        });
    }

    // Lane background: alternating base plus a faint tint of the lane colour,
    // a stronger tint for the title strip and a thin line on top.
    function fillLane(L, y, h, alpha) {
        ctx.fillStyle = L.idx % 2 ? col.laneB : col.laneA;
        ctx.fillRect(0, y, W, h);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = col.laag[L.lane.id];
        ctx.fillRect(0, y, W, h);
        ctx.globalAlpha = 1;
    }

    function draw() {
        dirty = false;
        hits = [];
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = col.bg;
        ctx.fillRect(0, 0, W, H);

        const layout = lanesLayout();
        curLayout = layout;
        const tks = T.ticks(view.a, view.b, W);

        for (const L of layout) {
            fillLane(L, L.top, L.h, col.tint);
            fillLane(L, L.top, LANE_HEAD, col.tintHead);
        }
        ctx.strokeStyle = col.grid;
        ctx.lineWidth = 1;
        for (const t of tks) {
            const x = Math.round(X(t.u)) + 0.5;
            ctx.globalAlpha = t.minor ? 0.5 : 1;
            ctx.beginPath(); ctx.moveTo(x, AXIS_H); ctx.lineTo(x, H); ctx.stroke();
        }
        ctx.globalAlpha = 1;

        headHits = [];
        bars = [];
        for (const L of layout) { Object.assign(L, L.lane.sel ? drawSelLane(L) : drawLane(L)); }

        // Lane titles, plus a breadcrumb of the periods that cover the whole
        // view (like the country/province line on a map when zoomed in).
        for (const L of layout) {
            const label = laneName(L.lane);
            const w = textW(label, F_HEAD);
            let x = 21 + w;
            // Counter when not everything fits: "22 van 312 in beeld ›" (click: only this lane).
            const more = L.lane.sel ? (selOnly ? tx().alleLagenTerug : tx().alleenSel)
                : L.total > L.shown ? tx().inBeeld(L.shown, L.total)
                : L.scrollable ? tx().schuif(L.total) : '';
            const cw = more ? textW(more, F_ITEM) : 0;
            const parts = [];
            for (const it of L.crumbs) {
                // '›' only where crumbs really nest (geological time); elsewhere they
                // are just overlapping periods, so a neutral separator.
                const sep = parts.length && L.lane.hierarchy ? '›  ' : '·  ';
                const s = sep + nm(it);
                const sw = textW(s, F_ITEM);
                if (x + 10 + sw > W - 60 - cw) break;
                parts.push({ it, s, x: x + 10, w: sw });
                x += 10 + sw;
            }
            fillLane(L, L.top, LANE_HEAD, col.tintHead);
            ctx.globalAlpha = col.tintLine;
            ctx.fillStyle = col.laag[L.lane.id];
            ctx.fillRect(0, L.top, W, 1);
            ctx.globalAlpha = 1;
            ctx.font = F_HEAD;
            ctx.fillStyle = col.laag[L.lane.id];
            ctx.fillRect(10, L.top + 7, 6, 6);
            ctx.fillText(label, 21, L.top + 14);
            ctx.font = F_ITEM;
            for (const p of parts) {
                ctx.fillStyle = p.it === selected || p.it === hover ? col.text : col.soft;
                ctx.fillText(p.s, p.x, L.top + 14);
                hits.push({ it: p.it, x0: p.x + 14, y0: L.top + 2, x1: p.x + p.w, y1: L.top + LANE_HEAD });
            }
            if (more) {
                // Keep clear of the zoom buttons that float over the bottom right.
                let right = W - 12;
                const zr = zoomBox();
                if (zr && L.top + LANE_HEAD > zr.top && L.top < zr.bottom) right = Math.min(right, zr.left - 10);
                const cx = right - cw;
                const onlyThis = layout.length > 1 || L.lane.sel;
                ctx.fillStyle = onlyThis && headHover === L.lane.id ? col.text : col.soft;
                ctx.fillText(more, cx, L.top + 14);
                if (onlyThis) headHits.push({ lane: L.lane.id, x0: cx - 4, y0: L.top, x1: right + 4, y1: L.top + LANE_HEAD });
            }
        }

        // Axis
        ctx.fillStyle = col.axis;
        ctx.fillRect(0, 0, W, AXIS_H);
        ctx.font = F_AXIS;
        ctx.textAlign = 'center';
        let lastRight = -Infinity;
        // Reference line of the world map: the year the map shows. Quiet on purpose.
        const ref = wereld && wereld.line();
        refBox = null;
        if (ref) {
            const x = Math.round(ref.f * W) + 0.5;
            const w = textW(ref.label, F_AXIS) + 16 + PLAY_W, x0 = Math.max(3, Math.min(W - w - 3, x - w / 2));
            refBox = { x, x0, x1: x0 + w };
        }
        if (wereld) wereld.placePlay(refBox && refBox.x1 - PLAY_W - 5);
        const sorted = tks.slice().sort((p, q) => (p.minor ? 1 : 0) - (q.minor ? 1 : 0));
        const placed = refBox ? [[refBox.x0, refBox.x1]] : [];
        for (const t of sorted) {
            const x = X(t.u);
            const w = textW(t.label, F_AXIS);
            const x0 = x - w / 2 - 8, x1 = x + w / 2 + 8;
            if (x0 < 2 || x1 > W - 2) continue;
            if (placed.some(([p, q]) => !(x1 < p || x0 > q))) continue;
            placed.push([x0, x1]);
            ctx.fillStyle = t.minor ? col.muted : col.soft;
            ctx.fillText(t.label, x, 19);
            lastRight = Math.max(lastRight, x1);
        }
        ctx.textAlign = 'left';
        if (squeezed) {
            const s = tx().wLagen(squeezed), w = textW(s, F_AXIS) + 16;
            ctx.fillStyle = col.bg; ctx.globalAlpha = 0.85;
            roundRect(W / 2 - w / 2, H - 24, w, 19, 6); ctx.fill();
            ctx.globalAlpha = 1; ctx.fillStyle = col.soft; ctx.fillText(s, W / 2 - w / 2 + 8, H - 10);
        }
        if (refBox) {
            const on = refHover || (gesture && gesture.kind === 'ref');
            ctx.strokeStyle = on ? col.lineOn : col.line;
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(refBox.x, AXIS_H - 5); ctx.lineTo(refBox.x, H); ctx.stroke();
            roundRect(refBox.x0 + 0.5, 5.5, refBox.x1 - refBox.x0 - 1, 19, 6);
            ctx.stroke();
            ctx.fillStyle = on ? col.text : col.soft;
            ctx.fillText(ref.label, refBox.x0 + 8, 19);
        }

        drawMini(layout);
    }

    function drawLane(L) {
        const color = col.laag[L.lane.id];
        const overflow = [];
        const crumbs = [];

        const cand = [];
        for (const it of laneItems(L.lane.id)) {
            const x1 = X(it.uS), x2 = X(it.uE);
            if (x2 < -40 || x1 > W + 40) continue;
            // Covers the whole view: context, not content. Goes in the breadcrumb.
            if (it.end && x1 < -W * 0.25 && x2 > W * 1.25 && !(it.extra && it === selected)) {
                if (!it.extra) crumbs.push(it);   // context comes from own items only
                continue;
            }
            cand.push({ it, x1, x2 });
        }
        crumbs.sort((p, q) => (q.uS - q.uE) - (p.uS - p.uE));
        // The selected item always gets a place (first). Then importance; own
        // (curated) items win from automatic extras of equal importance.
        // (Not when one lane scrolls: everything gets a place there, and moving the
        // clicked item to the top would pull the list away under the pointer.)
        const visRows = Math.max(1, Math.floor((L.h - LANE_HEAD - 8) / ROW_H));
        const scroll = true;   // always; only past MAX_ROWS do items fall off as ticks
        const selFirst = !scroll || cand.length > MAX_ROWS;
        cand.sort((p, q) => (selFirst ? (q.it === selected) - (p.it === selected) : 0)
            || q.it.belang - p.it.belang || (p.it.extra ? 1 : 0) - (q.it.extra ? 1 : 0)
            || (q.x2 - q.x1) - (p.x2 - p.x1) || p.it.id - q.it.id);
        const rows = scroll ? Math.max(visRows, Math.min(MAX_ROWS, cand.length)) : visRows;
        const sy = Math.round(laneScroll[L.lane.id] || 0);   // whole pixels: text stays crisp and still
        const occ = Array.from({ length: rows }, () => []);
        // Per row the leftmost and rightmost taken pixel: most rows are decided at once,
        // which keeps a lane with a thousand rows fast.
        const lo = new Float64Array(rows).fill(Infinity), hi = new Float64Array(rows).fill(-Infinity);
        const free = (r, o0, o1) => o1 + GAP <= lo[r] || o0 >= hi[r] + GAP
            || occ[r].every(([p, q]) => o1 + GAP <= p || o0 >= q + GAP);
        const top0 = L.top + LANE_HEAD, bottom = L.top + L.h;
        let usedRows = 0, selRow = -1;
        if (scroll) { ctx.save(); ctx.beginPath(); ctx.rect(0, top0, W, L.h - LANE_HEAD); ctx.clip(); }

        ctx.font = F_ITEM;
        for (const c of cand) {
            const { it, x1, x2 } = c;
            const lw = textW(nm(it), F_ITEM);
            const isBar = it.end && x2 - x1 >= 4;
            const tries = [];
            if (isBar) {
                const c0 = Math.max(x1, 0), c1 = Math.min(x2, W);
                if (c1 - c0 >= lw + 14) tries.push({ o0: x1, o1: x2, mode: 'in' });
                else {
                    // Label right of the bar, or left when that runs off screen.
                    if (x2 + 6 + lw <= W - 4 || x1 - 6 - lw < 4) tries.push({ o0: x1, o1: x2 + 6 + lw, mode: 'out' });
                    else tries.push({ o0: x1 - 6 - lw, o1: x2, mode: 'left' });
                    if (x2 - x1 >= 24) tries.push({ o0: x1, o1: x2, mode: 'bare' });
                }
            } else {
                const x = (x1 + x2) / 2;
                if (x + 9 + lw <= W - 4) tries.push({ o0: x - 6, o1: x + 9 + lw, mode: 'pt' });
                else tries.push({ o0: x - 9 - lw, o1: x + 6, mode: 'ptl' });
            }
            // Geological time keeps its hierarchy: eons, eras, periods, epochs.
            const minRow = L.lane.hierarchy ? Math.min(rows - 1, Math.max(0, 5 - it.belang)) : 0;
            let done = false;
            for (const tr of tries) {
                for (let r = minRow; r < rows && !done; r++) {
                    if (!free(r, tr.o0, tr.o1)) continue;
                    occ[r].push([tr.o0, tr.o1]);
                    if (tr.o0 < lo[r]) lo[r] = tr.o0;
                    if (tr.o1 > hi[r]) hi[r] = tr.o1;
                    const y = top0 + r * ROW_H - (scroll ? sy : 0);
                    if (!scroll || (y + ROW_H > top0 && y < bottom)) {
                        if (isBar) drawBar(it, x1, x2, y, tr.mode, color, lw);
                        else drawPoint(it, (x1 + x2) / 2, y, color, tr.mode === 'ptl');
                    }
                    usedRows = Math.max(usedRows, r + 1);
                    if (it === selected) selRow = r;
                    done = true;
                }
                if (done) break;
            }
            if (!done) overflow.push(c);
        }
        const total = cand.length, shown = total - overflow.length;
        let scrollable = false;
        if (scroll) {
            ctx.restore();
            // A lane lower than its rows by a few pixels does not scroll: what fits, fits.
            const viewH = Math.max(L.h - LANE_HEAD - 8, visRows * ROW_H);
            scrollable = settleScroll(L, top0, viewH, usedRows * ROW_H, color, revealSel && selRow >= 0 ? selRow * ROW_H : -1);
        }

        // Items without room: small ticks along the bottom of the lane,
        // a hint that zooming in reveals more.
        if (overflow.length) {
            const y = L.top + L.h - 5;
            ctx.fillStyle = color;
            ctx.globalAlpha = 0.5;
            for (const { x1, x2 } of overflow) {
                const a = Math.max(x1, 0), b = Math.min(Math.max(x2, x1 + 1.5), W);
                if (b > a) ctx.fillRect(a, y, b - a, 3);
            }
            ctx.globalAlpha = 1;
        }
        return { crumbs, shown, total, scrollable };
    }

    // Clamp a lane's scroll offset to its content, bring a row into view when asked
    // (rowY >= 0), and draw a thin scrollbar along the right edge. True if it scrolls.
    function settleScroll(L, top0, viewH, contentH, color, rowY) {
        const id = L.lane.id;
        const maxS = Math.max(0, contentH - viewH);
        const cur = laneScroll[id] || 0;
        let ns = Math.min(Math.max(cur, 0), maxS);
        if (rowY >= 0 && (rowY < ns || rowY + ROW_H > ns + viewH)) ns = Math.max(0, Math.min(maxS, rowY - viewH / 3));
        if (ns !== cur) { laneScroll[id] = ns; if (!dirty) { dirty = true; requestAnimationFrame(draw); } }
        if (maxS <= 0) return false;
        const trackH = viewH + 2;
        // In a low lane the thumb is shorter, so that it still has room to move.
        const th = Math.max(Math.min(24, trackH * 0.45), (trackH * viewH) / contentH);
        const y0 = top0 + 3, ty = y0 + ((trackH - th) * ns) / maxS;
        bars.push({ lane: id, y0, trackH, ty, th, maxS });
        const hot = (gesture && gesture.kind === 'bar' ? gesture.lane : barHover) === id;
        if (hot) {   // wide, on a dark track, so it stands out from the items below
            ctx.fillStyle = col.bg;
            ctx.globalAlpha = 0.75;
            roundRect(W - 13, y0, 12, trackH, 4); ctx.fill();
        }
        ctx.fillStyle = color;
        ctx.globalAlpha = hot ? 1 : 0.45;
        if (hot) roundRect(W - 11, ty, 8, th, 4);
        else roundRect(W - 6, ty, 3, th, 1.5);
        ctx.fill();
        ctx.globalAlpha = 1;
        return true;
    }

    // The selection lane: picked items oldest first, one row each when there is room,
    // each in its own lane colour, over a light band for the stretch they all share.
    let inSelLane = false;
    const SEL_FOOT = 14;   // strip under the rows for the "at the same time" label
    function drawSelLane(L) {
        const top0 = L.top + LANE_HEAD, bottom = L.top + L.h;
        const list = picks.slice().sort((p, q) => q.uS - p.uS || q.uE - p.uE);
        const rel = list.length > 1 ? T.compare(list) : null;
        if (rel && rel.common) {
            const x1 = X(rel.common.from.uS), x2 = X(rel.common.to.end ? rel.common.to.uE : rel.common.to.uS);
            const a = Math.max(x1, 0), b = Math.min(Math.max(x2, x1 + 3), W);
            if (b > a) {
                ctx.fillStyle = col.band;
                ctx.fillRect(a, top0, b - a, L.h - LANE_HEAD);
                // How long they overlap; the years themselves are in the card. Inside the
                // band when it fits, else beside it (right, or left near the edge).
                const label = tx().tegelijkBand(T.formatSpan(rel.common.years) || tx().kort);
                ctx.font = F_ITEM;
                const lw = textW(label, F_ITEM);
                const lx = b - a > lw + 12 ? (a + b) / 2 - lw / 2 : b + 6 + lw <= W - 4 ? b + 6 : Math.max(4, a - 6 - lw);
                ctx.fillStyle = col.soft;
                ctx.fillText(label, lx, bottom - 6);
            }
        }
        // One row per item, scrolling when they do not all fit. The strip with the
        // "at the same time" label stays put under the rows.
        const rowsBottom = bottom - (rel ? SEL_FOOT : 0);
        const viewH = rowsBottom - top0 - 8;
        const sy = Math.round(Math.min(Math.max(laneScroll[SEL.id] || 0, 0), Math.max(0, list.length * ROW_H - viewH)));
        const placed = new Map();   // item -> where it was drawn, for the connectors
        let shown = 0;
        ctx.save();
        ctx.beginPath(); ctx.rect(0, top0, W, rowsBottom - top0); ctx.clip();
        ctx.font = F_ITEM;
        inSelLane = true;
        list.forEach((it, i) => {
            const color = col.laag[it.laag] || col.soft;
            const x1 = X(it.uS), x2 = X(it.uE);
            const lw = textW(nm(it), F_ITEM);
            const isBar = it.end && x2 - x1 >= 4;
            const y = top0 + i * ROW_H - sy;
            const inView = y + ROW_H > top0 && y < rowsBottom;
            // Off screen: a marker at the edge, so it is never lost.
            if (x2 < 0 || x1 > W) {
                const left = x2 < 0;
                const str = left ? `‹ ${nm(it)}` : `${nm(it)} ›`;
                const sw = textW(str, F_ITEM);
                const x0 = left ? 8 : W - sw - 8;
                placed.set(it, { y, o0: x0, o1: x0 + sw, x1: left ? x0 + sw : x0, x2: left ? x0 + sw : x0, off: left ? -1 : 1 });
                if (!inView) return;
                ctx.fillStyle = color;
                ctx.fillText(str, x0, y + ROW_H / 2 + 4);
                hits.push({ it, x0, y0: Math.max(y, top0), x1: x0 + sw, y1: Math.min(y + ROW_H, rowsBottom) });
                shown++;
                return;
            }
            let o0, o1, mode;
            if (isBar) {
                const c0 = Math.max(x1, 0), c1 = Math.min(x2, W);
                if (c1 - c0 >= lw + 14) { o0 = x1; o1 = x2; mode = 'in'; }
                else if (x2 + 6 + lw <= W - 4 || x1 - 6 - lw < 4) { o0 = x1; o1 = x2 + 6 + lw; mode = 'out'; }
                else { o0 = x1 - 6 - lw; o1 = x2; mode = 'left'; }
            } else {
                const x = (x1 + x2) / 2;
                mode = x + 9 + lw <= W - 4 ? 'pt' : 'ptl';
                o0 = mode === 'pt' ? x - 6 : x - 9 - lw; o1 = mode === 'pt' ? x + 9 + lw : x + 6;
            }
            placed.set(it, { y, o0, o1, x1: isBar ? x1 : (x1 + x2) / 2, x2: isBar ? x2 : (x1 + x2) / 2, off: 0 });
            if (!inView) return;
            if (isBar) drawBar(it, x1, x2, y, mode, color, lw);
            else drawPoint(it, (x1 + x2) / 2, y, color, mode === 'ptl');
            shown++;
        });
        inSelLane = false;
        if (rel) drawGaps(rel, placed);
        ctx.restore();
        const scrollable = settleScroll(L, top0, viewH, list.length * ROW_H, col.laag[SEL.id], -1);
        return { crumbs: [], shown, total: list.length, scrollable };
    }

    // Gantt-style connectors between neighbours in time that do not overlap: from
    // the end of one to the start of the next, with the years in between. Along
    // the row of the first item (then down), or along the row of the next one
    // when a label is in the way.
    function drawGaps(rel, placed) {
        const mid = (p) => p.y + ROW_H / 2;
        ctx.save();
        ctx.font = F_ITEM;
        ctx.strokeStyle = col.soft; ctx.fillStyle = col.soft; ctx.lineWidth = 1;
        for (const o of rel.order) {
            if (!o.next || o.next.gap === undefined) continue;
            const nextIt = rel.order[rel.order.indexOf(o) + 1].it;
            const p = placed.get(o.it), q = placed.get(nextIt);
            if (!p || !q || (p.off === q.off && p.off !== 0)) continue;   // both off the same side
            const label = T.formatSpan(o.next.gap) || tx().kort;
            const lw = textW(label, F_ITEM);
            const tx0 = q.off ? q.o0 : q.x1;          // where the next one starts on screen
            const down = q.y > p.y;
            let path, lab;
            if (p.o1 + 14 < tx0) {
                // Along the first row, then down (or up) to the next item.
                const y = mid(p), sx = p.o1 + 4, ey = down ? q.y + 3 : q.y + ROW_H - 3;
                path = [[sx, y], [tx0, y], [tx0, ey]];
                lab = tx0 - sx > lw + 16 ? { x: (sx + tx0) / 2 - lw / 2, y, gap: true } : { x: tx0 + 6, y };
                if (lab.x + lw > W - 2) lab = null;
            } else if (Math.max(p.x2, 0) + 14 < q.o0) {
                // Down from the end of the first item, then along the next row.
                const y = mid(q), sx = Math.max(p.x2, 0);
                path = [[sx, down ? p.y + ROW_H - 3 : p.y + 3], [sx, y], [q.o0 - 3, y]];
                lab = q.o0 - sx > lw + 16 ? { x: (sx + q.o0) / 2 - lw / 2, y, gap: true } : sx - 6 - lw > 2 ? { x: sx - 6 - lw, y } : null;
            } else continue;
            ctx.globalAlpha = 0.75;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            const [[ax, ay], [bx, by], [cx, cy]] = path;
            if (lab && lab.gap) {
                // Leave room for the label on the horizontal stretch.
                const h = ay === by ? [ax, bx] : [bx, cx];
                const yy = ay === by ? ay : by;
                ctx.moveTo(h[0], yy); ctx.lineTo(lab.x - 5, yy);
                ctx.moveTo(lab.x + lw + 5, yy); ctx.lineTo(h[1], yy);
                if (ay === by) { ctx.moveTo(bx, by); ctx.lineTo(cx, cy); } else { ctx.moveTo(ax, ay); ctx.lineTo(bx, by); }
            } else {
                ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy);
            }
            ctx.stroke();
            ctx.setLineDash([]);
            // Arrow head at the end, pointing along the last stretch.
            const dx = Math.sign(cx - bx), dy = Math.sign(cy - by);
            ctx.beginPath();
            ctx.moveTo(cx - 4 * dx - 3 * dy, cy - 4 * dy - 3 * dx);
            ctx.lineTo(cx, cy);
            ctx.lineTo(cx - 4 * dx + 3 * dy, cy - 4 * dy + 3 * dx);
            ctx.stroke();
            ctx.globalAlpha = 1;
            if (lab) ctx.fillText(label, lab.x, lab.y + 4);
        }
        ctx.restore();
    }

    function drawBar(it, x1, x2, y, mode, color, lw) {
        const top = y + 2, h = ROW_H - 5;
        const a = Math.max(x1, -4), b = Math.min(x2, W + 4);
        const active = it === selected || it === hover;
        ctx.fillStyle = color;
        ctx.globalAlpha = active ? 0.42 : 0.2;
        roundRect(a, top, b - a, h, 4); ctx.fill();
        ctx.globalAlpha = active ? 1 : 0.75;
        ctx.strokeStyle = it === selected ? col.select : color;
        ctx.lineWidth = it === selected ? 1.5 : 1;
        ctx.setLineDash(it.start.ca || (it.end && it.end.ca) ? [3, 3] : []);
        roundRect(a + 0.5, top + 0.5, b - a - 1, h - 1, 4); ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        if (!inSelLane && it !== selected && isPicked(it)) {
            // In the comparison: a ring around the bar in its own lane.
            ctx.strokeStyle = col.soft; ctx.lineWidth = 1;
            roundRect(a - 2.5, top - 2.5, b - a + 5, h + 5, 6); ctx.stroke();
        }
        if (mode !== 'bare') {
            ctx.fillStyle = it.belang <= 2 ? col.soft : col.text;
            if (mode === 'in') {
                ctx.save();
                ctx.beginPath(); ctx.rect(a, top, b - a, h); ctx.clip();
                const tx = Math.min(Math.max(x1, 0) + 7, x2 - lw - 7);
                ctx.fillText(nm(it), tx, top + h / 2 + 4);
                ctx.restore();
            } else if (mode === 'left') {
                ctx.fillText(nm(it), x1 - 6 - lw, top + h / 2 + 4);
            } else {
                ctx.fillText(nm(it), x2 + 6, top + h / 2 + 4);
            }
        }
        hits.push({
            it, y0: top, y1: top + h,
            x0: mode === 'left' ? x1 - 6 - lw : a,
            x1: mode === 'out' ? x2 + 6 + lw : b,
        });
    }

    function drawPoint(it, x, y, color, labelLeft) {
        const cy = y + ROW_H / 2;
        const r = 2.6 + it.belang * 0.45;
        const active = it === selected || it === hover;
        ctx.beginPath(); ctx.arc(x, cy, r + (active ? 1 : 0), 0, Math.PI * 2);
        if (it.start.ca) {
            ctx.strokeStyle = color; ctx.lineWidth = 1.6; ctx.stroke();
        } else {
            ctx.fillStyle = color; ctx.fill();
        }
        if (it === selected || (!inSelLane && isPicked(it))) {
            ctx.beginPath(); ctx.arc(x, cy, r + 3.5, 0, Math.PI * 2);
            ctx.strokeStyle = it === selected ? col.select : col.soft;
            ctx.lineWidth = it === selected ? 1.5 : 1; ctx.stroke();
        }
        ctx.fillStyle = active ? col.text : it.belang <= 2 ? col.soft : col.text;
        const lw = textW(nm(it), F_ITEM);
        const lx = labelLeft ? x - 9 - lw : x + 9;
        ctx.fillText(nm(it), lx, cy + 4);
        hits.push({ it, x0: Math.min(lx, x - r - 3), y0: y, x1: Math.max(lx + lw, x + r + 3), y1: y + ROW_H });
    }

    function roundRect(x, y, w, h, r) {
        r = Math.max(0, Math.min(r, w / 2, h / 2));
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }

    // ------------------------------------------------------------ minimap
    function drawMini(layout) {
        mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        mctx.fillStyle = col.axis;
        mctx.fillRect(0, 0, MW, MH);
        const rows = layout.length || 1;
        const top = 6, bottom = MH - 16;
        const rh = (bottom - top) / rows;
        layout.forEach((L, i) => {
            mctx.fillStyle = col.laag[L.lane.id];
            mctx.globalAlpha = 0.75;
            const y = top + i * rh + rh / 2;
            for (const it of laneItems(L.lane.id)) {
                const x1 = MX(it.uS), x2 = MX(it.uE);
                mctx.fillRect(x1, y - 1, Math.max(1.5, x2 - x1), 2);
            }
        });
        mctx.globalAlpha = 1;

        // Decade labels
        mctx.font = `500 10px ${FONT}`;
        mctx.fillStyle = col.muted;
        mctx.textAlign = 'center';
        for (const [u, s] of [[10, tx().mini10], [9, tx().mini9], [6, tx().mini6], [3, tx().mini3], [0, tx().mini0]]) {
            const x = MX(u);
            if (x > 24 && x < MW - 24) mctx.fillText(s, x, MH - 4);
        }
        mctx.textAlign = 'right';
        mctx.fillText(tx().miniNu, MW - 4, MH - 4);
        mctx.textAlign = 'left';

        // Viewport
        let x0 = MX(view.a), x1 = MX(view.b);
        if (x1 - x0 < 4) { const c = (x0 + x1) / 2; x0 = c - 2; x1 = c + 2; }
        mctx.fillStyle = col.dim;
        mctx.fillRect(0, 0, x0, MH - 14);
        mctx.fillRect(x1, 0, MW - x1, MH - 14);
        mctx.strokeStyle = col.select;
        mctx.lineWidth = 1.5;
        mctx.strokeRect(x0 + 0.75, 1, x1 - x0 - 1.5, MH - 16);
    }

    // ------------------------------------------------------------ header bits
    function updateRange() {
        const r = T.describeRange(view.a, view.b);
        $('#bereik').textContent = r.text;
        $('#schaal').textContent = r.kind;
    }
    // The hash holds the view and the open item: #i=albert-einstein&j=1836,1951.
    // j= gives the edges as calendar years (-44 = 44 BC), so a link shows the same
    // stretch of time years later. "nu" = the right end of the map (T_MIN, ~18 days
    // ago), written only when the view really ends there.
    // Older links with v= (log10 of years ago, relative to now) still work.
    // Opening or closing an item adds a history entry, so Back closes it again;
    // panning and zooming only replace the current entry. Own items never get an i=.
    let hashTimer = 0;
    const BY_SLUG = new Map();
    const linkable = (it) => it && !it.eigen && it.slug;
    function hashFor() {
        const parts = [];
        if (linkable(selected)) parts.push(`i=${selected.slug}`);
        // A whole category goes in the link by name (c=), the other picks one by one (s=).
        let ps = picks.filter(linkable);
        if (catNote) {
            parts.push(`c=${catNote.cat.slug}`);
            const inCat = new Set(catNote.cat.members);
            ps = ps.filter((it) => !inCat.has(it));
        }
        if (ps.length) parts.push(`s=${ps.map((it) => it.slug).join(',')}`);
        parts.push(`j=${edgeYears(view.a, view.b)}`);
        if (wereld) parts.push(...wereld.hash());
        return `#${parts.join('&')}`;
    }
    function catFromHash() {
        const m = location.hash.match(/[#&]c=([^&]+)/);
        if (!m) return null;
        let sl = '';
        try { sl = decodeURIComponent(m[1]); } catch { return null; }
        return CATS.find((c) => c.slug === sl && c.members.length) || null;
    }
    // Members of a category in the order the comparison shows them; when there are
    // more than fit, the most important (then the file's order: most language versions).
    function catPicks(c) {
        return c.members.map((it, i) => ({ it, i })).sort((p, q) => q.it.belang - p.it.belang || p.i - q.i)
            .slice(0, MAX_PICKS).map((x) => x.it).sort((p, q) => q.uS - p.uS);
    }
    function picksFromHash() {
        const c = catFromHash();
        const out = c ? catPicks(c) : [];
        const m = location.hash.match(/[#&]s=([^&]+)/);
        if (!m) return out;
        let raw = '';
        try { raw = decodeURIComponent(m[1]); } catch { return out; }
        for (const sl of raw.split(',')) {
            const it = BY_SLUG.get(sl.trim());
            if (it && !out.includes(it) && out.length < MAX_PICKS) out.push(it);
        }
        return out;
    }
    function writeHash(push) {
        clearTimeout(hashTimer);
        try {
            if (push) history.pushState(null, '', hashFor());
            else history.replaceState(null, '', hashFor());
        } catch { /* sandboxed preview */ }
    }
    let hashRead = false;    // while loading, the address still holds what the link asks for
    function scheduleHash() {
        if (!hashRead) return;
        clearTimeout(hashTimer);
        hashTimer = setTimeout(() => writeHash(false), 300);
    }
    function slugFromHash() {
        const m = location.hash.match(/[#&]i=([^&]+)/);
        if (!m) return '';
        try { return decodeURIComponent(m[1]); } catch { return ''; }
    }
    function assignSlugs() {
        BY_SLUG.clear();
        // Own items first, so their links never change when extra lists come or go.
        for (const it of [...baseItems, ...extraItems]) {
            const base = T.slug(it.naam) || `item-${it.id}`;
            let s = base, n = 2;
            while (BY_SLUG.has(s)) s = `${base}-${n++}`;
            it.slug = s;
            BY_SLUG.set(s, it);
        }
    }
    function setExtra(on) {
        extraOn = on;
        save('tk.extra', on);
        applyEigen();   // rebuilds items, chips and count; closes an extra item that is now hidden
    }
    function revealLane(it) {
        if (wereld) wereld.reveal(it);
        if (it.extra && !extraOn) setExtra(true);
        if (hidden.has(it.laag)) { hidden.delete(it.laag); save('tk.lagen', [...hidden]); renderChips(); }
    }
    // Apply the hash after Back/Forward or a pasted link: item first, then view.
    function applyHash() {
        const want = BY_SLUG.get(slugFromHash()) || null;
        const hv = viewFromHash();
        // Own items in the comparison are not in the link; keep those.
        const hp = [...picks.filter((it) => !linkable(it)), ...picksFromHash()];
        if (hp.length !== picks.length || hp.some((it, i) => it !== picks[i])) {
            for (const it of hp) revealLane(it);
            const c = catFromHash();
            setPicks(hp, true, c ? { cat: c, total: c.members.length } : null);
        }
        if (want !== selected && !(selected && selected.eigen && !want)) {
            if (want) { revealLane(want); revealSel = true; }
            showInfo(want, true);
        }
        if (wereld) { wereld.stop(); wereld.fromHash(location.hash); }
        if (hv) setView(hv);
        else if (want) animateTo(itemView(want));
    }
    // Astronomical decimal year <-> the year people write (no year 0: -44 = 44 BC).
    const toHist = (y) => (y < 1 ? y - 1 : y);
    const fromHist = (y) => (y < 0 ? y + 1 : y);
    // Round an edge to what the zoom level needs: whole years around Einstein,
    // thousands of years with the dinosaurs. Error stays well under a pixel or few.
    function roundYear(y, ago, spanYears) {
        const step = Math.min(spanYears / 200, ago * 5e-3);
        const unit = Math.pow(10, Math.round(Math.log10(Math.max(step, 1e-4))));
        if (unit >= 1) return String(Math.round(y / unit) * unit);
        const dec = Math.min(4, Math.round(-Math.log10(unit)));
        return y.toFixed(dec).replace(/\.?0+$/, '');
    }
    function edgeYears(a, b) {
        const agoA = Math.pow(10, a), agoB = Math.pow(10, b);
        const span = agoA - agoB;
        const left = roundYear(toHist(T.NOW - agoA), agoA, span);
        const right = agoB <= T.T_MIN * 1.02 ? 'nu' : roundYear(toHist(T.NOW - agoB), agoB, span);
        return `${left},${right}`;
    }
    function viewFromHash() {
        const j = location.hash.match(/[#&]j=(-?[\d.]+),(nu|-?[\d.]+)/);
        if (j) {
            const agoA = T.NOW - fromHist(parseFloat(j[1]));
            const agoB = j[2] === 'nu' ? T.T_MIN : T.NOW - fromHist(parseFloat(j[2]));
            if (!(agoA > agoB) || agoB <= 0) return null;
            return { a: Math.log10(agoA), b: Math.log10(Math.max(agoB, T.T_MIN)) };
        }
        const m = location.hash.match(/[#&]v=(-?[\d.]+),(-?[\d.]+)/);
        if (!m) return null;
        const a = parseFloat(m[1]), b = parseFloat(m[2]);
        return a > b ? { a, b } : null;
    }

    // ------------------------------------------------------------ info panel
    const info = $('#info');
    function showInfo(it, fromHash) {
        const was = linkable(selected) ? selected.slug : '';
        selected = it;
        const now = linkable(it) ? it.slug : '';
        if (!fromHash && was !== now) writeHash(true);
        regional = {};
        if (wereld) wereld.selected(it);
        if (!it) { info.hidden = true; changed(); return; }
        $('#info-laag').textContent = laneName(LANE_BY_ID[it.laag]);
        info.style.setProperty('--stip', col.laag[it.laag]);
        $('#info-naam').textContent = nm(it);
        const dl = it.fam ? T.formatDate : T.label;
        // A living family member: "12 mei 1956 · 70 jaar", not "12 mei 1956 – nu".
        let datum = it.end && !(it.fam && it.end.now) ? `${dl(it.start)} – ${dl(it.end)}` : dl(it.start);
        if (it.fam && it.fam.alleenOvl) datum = `${tx().alleenOvl} ${datum}`;
        if (!it.end && it.start.year) {
            const ago = T.agoYears(it.start.t);
            datum += ago ? ` · ${ago}` : '';
        }
        const dur = T.duration(it);
        if (dur) datum += ` · ${dur}`;
        $('#info-datum').textContent = datum;
        const tekst = ds(it);
        $('#info-tekst').textContent = tekst || '';
        $('#info-tekst').hidden = !tekst;
        // Own link from the data file, shown as its address without https://.
        const il = $('#info-link');
        il.hidden = !it.link;
        if (it.link) {
            il.firstChild.href = it.link;
            il.firstChild.textContent = `${it.link.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '')} ↗`;
        }
        // Categories this item belongs to: a click puts the whole group in the comparison.
        const ic = $('#info-cats');
        ic.querySelectorAll('button').forEach((b) => b.remove());
        const cs = catsOf(it);
        ic.hidden = !cs.length;
        for (const c of cs) {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = `+ ${catName(c)} (${c.members.length})`;
            b.title = tx().catKies(catName(c), Math.min(c.members.length, MAX_PICKS));
            b.addEventListener('click', () => pickCategory(c));
            ic.append(b);
        }
        showPlace();
        const own = it.eigen || it.laag === FAM_LANE.id || !!it.fam;
        $('#info-wiki').hidden = own;
        $('#info-prive').hidden = !own;
        $('#info-extra').hidden = !it.extra;
        updatePickButton();
        showFamily(it);
        if (own) {
            // Own data never goes to Wikipedia.
            showWiki(it, null);
            $('#info-qid').hidden = true;
            info.hidden = false;
            changed();
            return;
        }
        const q = nm(it).replace(/^'|'$/g, '');
        $('#info-wiki').href = `https://${taal}.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}`;
        $('#info-wiki').textContent = tx().zoekWiki;
        showWiki(it, 'laden');
        info.hidden = false;
        changed();
        wikiSummary(it).then((w) => { if (selected === it) showWiki(it, w); });
    }

    // "Geboren: Ulm", from the places of the world map; only once that is loaded.
    function showPlace() {
        const p = selected && wereld && wereld.placeOf(selected), wd = p && p.wd;
        const name = wd && (taal === 'en' ? wd.en : wd.nl);
        $('#info-plek').hidden = !name;
        if (name) $('#info-plek').textContent = `${tx().wSoort[wd.kind] || tx().wSoort.plek}: ${name}`;
    }

    // ------------------------------------------------------------ comparison (selection lane)
    function updatePickButton() {
        const b = $('#info-vergelijk');
        if (!selected) return;
        const inIt = isPicked(selected);
        b.textContent = inIt ? tx().uitVergelijk : picks.length >= MAX_PICKS ? tx().vergelijkVol(MAX_PICKS) : tx().vergelijk;
        b.setAttribute('aria-pressed', String(inIt));
    }
    // ------------------------------------------------------------ categories
    // categorieen.txt (names) + categorie-leden.txt (members' Wikidata ids, made by
    // kandidaten.py --categorieen). A category puts its members in the comparison.
    let CATS = [];
    let byQid = new Map();     // Wikidata id -> item on the map now
    let catNote = null;        // { cat, total } while the picks are that category
    const catName = (c) => (taal === 'en' && c.naamEn) || c.naam;
    function parseCats(namesText, membersText) {
        const en = new Map();
        for (const line of namesText.split(/\r?\n/)) {
            const f = line.split('#')[0].split('|').map((x) => x.trim());
            if (f.length >= 2 && f[0]) en.set(f[0], f[1]);
        }
        const out = [];
        for (const line of membersText.split(/\r?\n/)) {
            if (line.startsWith('#') || !line.includes('|')) continue;
            const [naam, ids] = line.split('|').map((x) => x.trim());
            if (!naam || !en.has(naam)) continue;   // no longer in categorieen.txt
            out.push({ naam, naamEn: en.get(naam), slug: T.slug(naam), qids: new Set(ids.split(/\s+/).filter((q) => /^Q\d+$/.test(q))) });
        }
        return out;
    }
    function indexCats() {
        byQid = new Map();
        for (const it of items) if (it.qid && !byQid.has(it.qid)) byQid.set(it.qid, it);
        for (const c of CATS) c.members = [...c.qids].map((q) => byQid.get(q)).filter(Boolean);
    }
    const catsOf = (it) => (it && it.qid ? CATS.filter((c) => c.members.length > 1 && c.qids.has(it.qid)) : []);
    function pickCategory(c) {
        setPicks(catPicks(c), false, { cat: c, total: c.members.length });
        zoomToPicks();
    }

    function setPicks(list, fromHash, note) {
        // A category stays named while all its members are still picked
        // (adding an item of your own keeps it; removing a member ends it).
        if (note) catNote = note;
        else if (catNote && !catNote.cat.members.slice(0, MAX_PICKS).every((it) => list.includes(it))) catNote = null;
        picks = list.slice(0, MAX_PICKS);
        if (!picks.length) selOnly = false;
        SEL.naam = TEKSTEN.nl.selLaag(picks.length);
        SEL.naamEn = TEKSTEN.en.selLaag(picks.length);
        if (!fromHash) writeHash(true);
        updatePickButton();
        renderCompare();
        changed();
    }
    function togglePick(it) {
        if (!it) return;
        if (isPicked(it)) setPicks(picks.filter((x) => x !== it));
        else if (picks.length < MAX_PICKS) setPicks([...picks, it]);
    }
    function setSelOnly(on) {
        selOnly = on && picks.length > 0;
        laneScroll = {};
        renderCompare();
        changed();
    }
    function picksView() {
        const a = Math.max(...picks.map((it) => it.uS)), b = Math.min(...picks.map((it) => it.uE));
        return clamp(a - b > 1e-6 ? T.fitView(a, b, 0.07) : { a: a + 0.08, b: b - 0.08 });
    }
    function zoomToPicks() { if (picks.length) animateTo(picksView()); }
    const dlFor = (it) => (it.fam ? T.formatDate : T.label);
    function itemRange(it) {
        const dl = dlFor(it);
        return it.end && !(it.fam && it.end.now) ? `${dl(it.start)}–${dl(it.end)}` : dl(it.start);
    }
    function commonRange(c) {
        const from = dlFor(c.from)(c.from.start);
        const to = dlFor(c.to)(c.to.end || c.to.start);
        return from === to ? from : `${from}–${to}`;
    }
    const cmp = $('#vergelijking');
    let cmpFolded = false;
    function renderCompare() {
        cmp.hidden = !picks.length;
        if (!picks.length) return;
        $('#vg-kop').textContent = tx().vgKop(picks.length);
        const cn = $('#vg-cat');
        cn.hidden = !catNote;
        if (catNote) cn.textContent = catName(catNote.cat) + (catNote.total > picks.length ? ` · ${tx().catMeer(picks.length, catNote.total)}` : '');
        const fold = $('#vg-vouw');
        fold.textContent = cmpFolded ? '+' : '−';
        fold.setAttribute('aria-label', cmpFolded ? tx().vgOpen : tx().vgVouw);
        fold.setAttribute('aria-expanded', String(!cmpFolded));
        cmp.classList.toggle('gevouwen', cmpFolded);
        $('#vg-alleen').textContent = selOnly ? tx().vgAlles : tx().vgAlleen;
        $('#vg-alleen').setAttribute('aria-pressed', String(selOnly));
        $('#vg-zoom').textContent = tx().vgZoom;
        $('#vg-wis').textContent = tx().vgWis;

        const box = $('#vg-tekst');
        box.textContent = '';
        const line = (text, cls) => { const p = document.createElement('p'); if (cls) p.className = cls; p.textContent = text; box.append(p); return p; };
        const name = (it) => {
            const b = document.createElement('button');
            b.type = 'button'; b.className = 'vg-naam'; b.textContent = nm(it);
            b.addEventListener('click', () => choose(it));
            return b;
        };
        if (picks.length === 1) {
            const p = line('', 'vg-rij');
            p.append(name(picks[0]), ` · ${itemRange(picks[0])}`);
            line(tx().vgEen, 'vg-hint');
            return;
        }
        const r = T.compare(picks);
        const n = picks.length;
        if (r.common) {
            const d = T.formatSpan(r.common.years);
            line(`${tx().vgTegelijk(n, r.people)}: ${commonRange(r.common)}${d ? ` (${d})` : ''}`, 'vg-kern');
        } else {
            line(tx().vgNiet(n), 'vg-kern');
        }
        // Oldest first, with what lies between each item and the next.
        const ol = document.createElement('ol');
        ol.className = 'vg-volgorde';
        for (const o of r.order) {
            const li = document.createElement('li');
            const weg = document.createElement('button');
            weg.type = 'button'; weg.className = 'vg-weg'; weg.textContent = '×';
            weg.setAttribute('aria-label', `${tx().vgWeg}: ${nm(o.it)}`);
            weg.addEventListener('click', () => togglePick(o.it));
            const stip = document.createElement('span');
            stip.className = 'stip'; stip.setAttribute('aria-hidden', 'true');
            stip.style.setProperty('--stip', col.laag[o.it.laag] || col.soft);
            li.append(stip, name(o.it), ` · ${itemRange(o.it)}`, weg);
            ol.append(li);
            if (o.next && !r.common) {
                const tussen = document.createElement('li');
                tussen.className = 'vg-tussen';
                tussen.textContent = `↓ ${o.next.gap !== undefined ? tx().vgTussen(T.formatSpan(o.next.gap) || tx().kort) : tx().vgSamen(T.formatSpan(o.next.over))}`;
                ol.append(tussen);
            }
        }
        box.append(ol);
        if (r.common && n > 2) {
            for (const pr of r.pairs.slice(0, 3)) line(tx().vgPaar(nm(pr.p), nm(pr.q), T.formatSpan(pr.years)), 'vg-regel');
        }
        for (const a of r.ages.slice(0, 3)) {
            const age = `${a.ca ? tx().ca : ''}${a.age}`;
            line(a.born ? tx().vgGeboren(nm(a.person), age, nm(a.other))
                : tx().vgBij(nm(a.person), age, nm(a.other), dlFor(a.other)(a.other.start)), 'vg-regel');
        }
    }

    // ------------------------------------------------------------ own data (family lane)
    // Loaded from a local file, kept in localStorage (tk.eigen), never sent anywhere.
    const FAM_LANE = { id: 'familie', naam: 'Familie', naamEn: 'Family', w: 1.2, hierarchy: false, eigen: true };
    const EIGEN_KEY = 'tk.eigen';
    const person = (id) => fam && fam.people.get(id);
    function famName(it) {
        if (it.fam.soort === 'persoon') return it.naam;
        const f = fam && fam.fams.get(it.fam.id);
        const a = f && person(f.man), b = f && person(f.vrouw);
        if (a && b) return tx().huwelijk(a.voornaam, b.voornaam);
        return `${tx().huwelijkVan} ${(a || b || { naam: '?' }).naam}`;
    }
    function famDesc(it) {
        if (it.fam.soort === 'huwelijk') {
            const f = fam && fam.fams.get(it.fam.id);
            return (f && f.huw && f.huw.plaats) || '';
        }
        const p = person(it.fam.id);
        if (!p) return '';
        const parts = [];
        const plaats = (p.geb && p.geb.plaats) || (p.doop && p.doop.plaats);
        if (plaats) parts.push(plaats);
        const ouders = T.relatives(fam, p.id).ouders.map(person).filter(Boolean);
        if (ouders.length) {
            const rel = p.geslacht === 'M' ? tx().zoon : p.geslacht === 'F' ? tx().dochter : tx().kind;
            parts.push(`${rel} ${ouders.map((o) => o.voornaam).join(` ${tx().en} `)}`);
        }
        if (!it.end && !it.fam.alleenOvl && (p.ovl || p.begr || T.NOW - it.start.year >= 105)) parts.push(tx().ovlOnbekend);
        return parts.join(' · ');
    }
    // Relatives in the info panel, each one a jump to that person.
    function showFamily(it) {
        const box = $('#info-familie');
        box.innerHTML = '';
        box.hidden = true;
        if (!it.fam || !fam) return;
        let rows;
        if (it.fam.soort === 'persoon') {
            const r = T.relatives(fam, it.fam.id);
            rows = [['ouders', r.ouders], ['partner', r.partners], ['kinderen', r.kinderen], ['broersZussen', r.broersZussen]];
        } else {
            const f = fam.fams.get(it.fam.id);
            rows = [['partner', [f.man, f.vrouw].filter(Boolean)], ['kinderen', f.kinderen]];
        }
        for (const [key, ids] of rows) {
            const people = ids.map(person).filter(Boolean);
            if (!people.length) continue;
            const dt = document.createElement('dt');
            dt.textContent = tx()[key];
            const dd = document.createElement('dd');
            people.forEach((p, i) => {
                if (i) dd.append(', ');
                const target = famItem.get(p.id);
                if (!target) { dd.append(p.naam); return; }
                const b = document.createElement('button');
                b.type = 'button';
                b.textContent = key === 'ouders' || key === 'partner' ? p.naam : p.voornaam;
                b.addEventListener('click', () => choose(target));
                dd.append(b);
            });
            box.append(dt, dd);
        }
        box.hidden = !box.children.length;
    }

    // Rebuild items and lanes from the base data plus own data.
    function applyEigen() {
        const own = [];
        famItem = new Map();
        fam = null;
        let status = tx().geen, skipped = 0;
        if (eigen && eigen.people) {
            fam = { people: new Map(eigen.people.map((p) => [p.id, p])), fams: new Map(eigen.fams.map((f) => [f.id, f])) };
            const r = T.familyItems(fam, eigen.ik, FAM_LANE.id, baseItems.length + extraItems.length);
            for (const it of r.items) {
                it.eigen = true;
                if (it.fam.soort === 'persoon') famItem.set(it.fam.id, it);
                else it.zoekNaam = it.zoek = T.normalize(`${famNameBoth(it)}`);
                own.push(it);
            }
            skipped = r.skipped.length;
            status = tx().status(eigen.bestand, fam.people.size, [...fam.fams.values()].filter((f) => f.huw && f.huw.datum).length, skipped);
        } else if (eigen && eigen.tekst) {
            const p = T.parseData(eigen.tekst, [...baseLanes.map((l) => l.id), FAM_LANE.id]);
            p.items.forEach((it, i) => { it.id = baseItems.length + extraItems.length + i; it.eigen = true; own.push(it); });
            if (p.errors.length) console.warn(`Tijdkaart: fouten in ${eigen.bestand}\n` + p.errors.join('\n'));
            status = tx().statusTxt(eigen.bestand, p.items.length) + (p.errors.length ? ` · ${tx().overgeslagen(p.errors.length)}` : '');
        }
        const hasLane = own.some((it) => it.laag === FAM_LANE.id);
        LANES = hasLane ? [...baseLanes, FAM_LANE] : [...baseLanes];
        LANE_NAME = Object.fromEntries(LANES.map((l) => [l.id, l.naam]));
        LANE_BY_ID = Object.fromEntries(LANES.map((l) => [l.id, l]));
        for (const id of [...hidden]) if (!LANE_NAME[id]) hidden.delete(id);
        if (hidden.size >= LANES.length) hidden.clear();
        // Keep the open info panel on the same item where it still exists.
        const sel = selected;
        items = [...baseItems, ...(extraOn ? extraItems : []), ...own];
        byLane = {};
        for (const it of items) (byLane[it.laag] = byLane[it.laag] || []).push(it);
        regional = {};
        if (wereld) wereld.itemsChanged();
        indexCats();
        const present = new Set(items);
        if (picks.some((it) => !present.has(it))) { setPicks(picks.filter((it) => present.has(it)), true); scheduleHash(); }
        if (sel && !items.includes(sel)) {
            const again = sel.fam && own.find((it) => it.fam && it.fam.soort === sel.fam.soort && it.fam.id === sel.fam.id);
            if (again) showInfo(again); else showInfo(null);
        }
        readColours();
        renderChips();
        $('#eigen-status').textContent = status;
        $('#eigen-weg').hidden = !eigen;
        renderIk();
        if (items.length) $('#aantal').textContent = tx().aantal(items.length);
        changed();
    }
    // Marriage names in both languages, so search finds them either way.
    function famNameBoth(it) {
        const keep = taal, out = [];
        for (const l of ['nl', 'en']) { taal = l; out.push(famName(it)); }
        taal = keep;
        return out.join(' ');
    }
    function renderIk() {
        const wrap = $('#eigen-ik-wrap'), sel = $('#eigen-ik');
        wrap.hidden = !fam;
        if (!fam) return;
        sel.innerHTML = '';
        const people = [...fam.people.values()].sort((a, b) => a.naam.localeCompare(b.naam, taal));
        for (const p of people) {
            const o = document.createElement('option');
            o.value = p.id;
            o.textContent = p.naam;
            sel.append(o);
        }
        sel.value = eigen.ik || '';
    }
    function storeEigen() {
        try { localStorage.setItem(EIGEN_KEY, JSON.stringify(eigen)); return true; } catch { return false; }
    }
    async function readFile(file) {
        const text = await file.text();
        const isGedcom = /^\uFEFF?\s*0\s+HEAD/.test(text) || /\.ged$/i.test(file.name);
        if (isGedcom) {
            const g = T.parseGedcom(text);
            if (!g.people.size) throw new Error(g.errors.join('; '));
            if (g.errors.length) console.warn(`Tijdkaart: ${file.name}\n` + g.errors.join('\n'));
            const people = [...g.people.values()];
            // Default "ik": the first person in the file (Gramps writes the home person's tree from I-numbers).
            const prev = eigen && eigen.people && eigen.ik;
            const ik = prev && g.people.has(prev) ? prev : people[0].id;
            return { bestand: file.name, people, fams: [...g.fams.values()], ik };
        }
        return { bestand: file.name, tekst: text };
    }
    $('#eigen-bestand').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;
        try {
            eigen = await readFile(file);
        } catch (err) {
            console.warn(`Tijdkaart: ${file.name} niet gelezen (${err.message})`);
            $('#eigen-status').textContent = tx().leesFout(file.name);
            return;
        }
        const kept = storeEigen();
        applyEigen();
        if (!kept) $('#eigen-status').textContent += ` · ${tx().teGroot}`;
    });
    $('#eigen-ik').addEventListener('change', (e) => {
        eigen.ik = e.target.value;
        storeEigen();
        applyEigen();
    });
    $('#eigen-weg').addEventListener('click', () => {
        if (!confirm(tx().vraagWeg)) return;
        eigen = null;
        try { localStorage.removeItem(EIGEN_KEY); } catch { /* private mode */ }
        applyEigen();
    });
    $('#eigen-sluit').addEventListener('click', () => { $('#eigen').hidden = true; });
    function toggleEigen() {
        const box = $('#eigen');
        box.hidden = !box.hidden;
    }

    // ------------------------------------------------------------ Wikipedia
    // With a Wikidata id: the linked nl article, else the en one.
    // Without an id: only an exact nl title match (redirects allowed), never a
    // search guess, so the panel doesn't show text about something else.
    const wikiCache = new Map();
    // Current language first, the other one as fallback.
    const wikiLangs = () => (taal === 'en' ? ['en', 'nl'] : ['nl', 'en']);
    async function getJSON(url) {
        const r = await fetch(url, { headers: { Accept: 'application/json' } });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
    }
    async function summary(lang, title) {
        const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`;
        const s = await getJSON(url);
        if (s.type === 'disambiguation' || !s.extract) return null;
        return {
            lang, extract: s.extract,
            img: s.thumbnail && s.thumbnail.source,
            url: s.content_urls && s.content_urls.desktop && s.content_urls.desktop.page,
        };
    }
    async function fetchWiki(it) {
        if (it.qid) {
            const langs = wikiLangs();
            const sites = langs.map((l) => l + 'wiki').join('|');
            const d = await getJSON(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${it.qid}&props=sitelinks&sitefilter=${sites}&format=json&origin=*`);
            const links = (d.entities && d.entities[it.qid] && d.entities[it.qid].sitelinks) || {};
            for (const l of langs) {
                const sl = links[l + 'wiki'];
                if (sl) { const s = await summary(l, sl.title).catch(() => null); if (s) return s; }
            }
            return null;
        }
        return summary(taal, nm(it).replace(/^'|'$/g, '')).catch(() => null);
    }
    function wikiSummary(it) {
        const key = `${taal}:${it.id}`;
        if (!wikiCache.has(key)) {
            wikiCache.set(key, fetchWiki(it).catch((e) => {
                console.warn(`Tijdkaart: Wikipedia voor "${it.naam}" niet geladen (${e.message})`);
                wikiCache.delete(key); // try again on the next click
                return null;
            }));
        }
        return wikiCache.get(key);
    }
    // w: 'laden' while loading, null when nothing was found, else a summary.
    function showWiki(it, w) {
        const box = $('#info-wikipedia');
        const img = $('#info-wiki-img');
        const loading = w === 'laden';
        box.hidden = !w;
        $('#info-bron').hidden = !w || loading;
        if (!w || loading) {
            img.removeAttribute('src'); img.hidden = true;
            $('#info-wiki-kop').textContent = tx().wikiLaden;
            $('#info-wiki-tekst').textContent = '';
            return;
        }
        $('#info-wiki-tekst').textContent = w.extract;
        $('#info-wiki-kop').textContent = w.lang === taal ? tx().uitWiki : tx().uitWikiAnder;
        img.hidden = !w.img;
        if (w.img) { img.src = w.img; img.alt = ''; } else img.removeAttribute('src');
        if (w.url) {
            $('#info-wiki').href = w.url;
            $('#info-wiki').textContent = tx().leesWiki;
        }
        $('#info-qid').hidden = !it.qid;
        if (it.qid) {
            $('#info-qid').href = `https://www.wikidata.org/wiki/${it.qid}`;
            $('#info-qid').textContent = `Wikidata ${it.qid}`;
        }
    }
    $('#info-sluit').addEventListener('click', () => showInfo(null));
    $('#info-zoom').addEventListener('click', () => {
        if (!selected) return;
        const v = itemView(selected);
        animateTo(v);
        if (wereld) { wereld.aim(selected, clamp(v)); wereld.zoomTo(selected); }
    });
    $('#info-vergelijk').addEventListener('click', () => togglePick(selected));

    // Panels can be dragged by their head, within the map. Small screens: up and
    // down only (the panels are nearly as wide as the screen). The place is kept
    // while the page is open, not stored.
    const narrow = () => matchMedia('(max-width: 700px)').matches;
    const inSide = (panel) => panel.parentElement.id === 'w-zij';   // the side panel of the world map lays them out
    function placePanel(panel, x, y) {
        const wrap = panel.parentElement;
        const W0 = wrap.clientWidth, H0 = wrap.clientHeight;
        if (x !== null) {
            x = Math.max(0, Math.min(x, W0 - panel.offsetWidth));
            panel.style.left = `${x}px`; panel.style.right = 'auto';
        }
        // The whole panel stays inside the map.
        y = Math.max(0, Math.min(y, H0 - Math.min(panel.offsetHeight, H0)));
        panel.style.top = `${y}px`; panel.style.bottom = 'auto';
        panel.dataset.moved = '1';
    }
    // After new content (a taller panel) or a resize: back inside if it was moved.
    function keepInside(panel) {
        if (panel.hidden || panel.dataset.moved !== '1' || inSide(panel)) return;
        if (narrow()) { panel.style.left = ''; panel.style.right = ''; }
        placePanel(panel, narrow() ? null : panel.offsetLeft, panel.offsetTop);
    }
    let zTop = 11;   // the panel picked up last lies on top
    function draggable(panel) {
        const head = panel.querySelector('.sleep');
        let d = null;
        head.addEventListener('pointerdown', (e) => {
            if (e.button || e.target.closest('button, a') || inSide(panel)) return;
            const r = panel.getBoundingClientRect();
            d = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top };
            panel.style.zIndex = String(zTop++);
            head.setPointerCapture(e.pointerId);
            head.classList.add('sleept');
            e.preventDefault();
        });
        head.addEventListener('pointermove', (e) => {
            if (!d || e.pointerId !== d.id) return;
            const wr = panel.parentElement.getBoundingClientRect();
            placePanel(panel, narrow() ? null : e.clientX - d.dx - wr.left, e.clientY - d.dy - wr.top);
        });
        const end = (e) => { if (d && e.pointerId === d.id) { d = null; head.classList.remove('sleept'); } };
        head.addEventListener('pointerup', end);
        head.addEventListener('pointercancel', end);
    }
    draggable(info);
    draggable(cmp);
    window.addEventListener('resize', () => { keepInside(info); keepInside(cmp); });
    if (window.ResizeObserver) {
        new ResizeObserver(() => keepInside(info)).observe(info);
        new ResizeObserver(() => keepInside(cmp)).observe(cmp);
    }
    $('#vg-vouw').addEventListener('click', () => { cmpFolded = !cmpFolded; renderCompare(); });
    $('#vg-alleen').addEventListener('click', () => setSelOnly(!selOnly));
    $('#vg-zoom').addEventListener('click', zoomToPicks);
    $('#vg-wis').addEventListener('click', () => setPicks([]));

    function choose(it) {
        revealLane(it);
        revealSel = true;
        showInfo(it);
        const v = itemView(it);
        animateTo(v);
        if (wereld) wereld.aim(it, clamp(v));
    }

    // ------------------------------------------------------------ lanes, presets, search
    // Lane filter. "Alle lagen" shows everything. From there, clicking a lane
    // shows only that lane; further clicks add or remove lanes. Removing the
    // last one, or selecting every lane, returns to "Alle lagen".
    function setLanes(ids) {
        laneScroll = {};
        hidden.clear();
        if (ids) for (const l of LANES) if (!ids.has(l.id)) hidden.add(l.id);
        save('tk.lagen', [...hidden]);
        renderChips();
        changed();
    }
    function toggleLane(id) {
        const shown = new Set(LANES.filter((l) => !hidden.has(l.id)).map((l) => l.id));
        if (!hidden.size) setLanes(new Set([id]));
        else if (shown.has(id)) { shown.delete(id); setLanes(shown.size ? shown : null); }
        else { shown.add(id); setLanes(shown.size === LANES.length ? null : shown); }
    }
    // Pill rows scroll sideways when they do not fit: a fade at the edge with more,
    // and a vertical wheel scrolls them sideways (no Shift needed).
    function fadeRows() {
        for (const el of [$('#sprongen'), $('#lagen')]) {
            const max = el.scrollWidth - el.clientWidth;
            el.classList.toggle('meer-r', el.scrollLeft < max - 2);
            el.classList.toggle('meer-l', el.scrollLeft > 2);
        }
    }
    for (const el of [$('#sprongen'), $('#lagen')]) {
        el.addEventListener('scroll', fadeRows, { passive: true });
        el.addEventListener('wheel', (e) => {
            if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollWidth <= el.clientWidth) return;
            el.scrollLeft += e.deltaY;
            e.preventDefault();
        }, { passive: false });
    }
    window.addEventListener('resize', fadeRows);
    function renderChips() {
        const box = $('#lagen');
        const all = !hidden.size;
        box.innerHTML = '';
        box.classList.toggle('gefilterd', !all);
        const a = document.createElement('button');
        a.type = 'button';
        a.className = 'chip chip-alles';
        a.setAttribute('aria-pressed', String(all));
        a.textContent = tx().alleLagen;
        a.addEventListener('click', () => setLanes(null));
        box.append(a);
        for (const l of LANES) {
            const on = !hidden.has(l.id);
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'chip';
            b.style.setProperty('--stip', col.laag[l.id]);
            b.setAttribute('aria-pressed', String(on));
            b.title = all ? tx().alleen : on ? tx().weg : tx().erbij;
            b.innerHTML = '<span class="stip" aria-hidden="true"></span>';
            b.append(laneName(l));
            b.addEventListener('click', () => toggleLane(l.id));
            box.append(b);
        }
        const e = document.createElement('button');
        e.type = 'button';
        e.className = 'chip chip-eigen';
        e.textContent = `${eigen ? '' : '+ '}${tx().eigenKnop}`;
        e.addEventListener('click', toggleEigen);
        box.append(e);
        if (extraItems.length) {
            const x = document.createElement('button');
            x.type = 'button';
            x.className = 'chip chip-extra';
            x.setAttribute('aria-pressed', String(extraOn));
            x.title = tx().extraTitel;
            x.textContent = tx().extraKnop(extraItems.length);
            x.addEventListener('click', () => setExtra(!extraOn));
            box.append(x);
        }
        requestAnimationFrame(fadeRows);
    }
    function renderPresets() {
        const box = $('#sprongen');
        box.innerHTML = '';
        for (const p of PRESETS) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'sprong';
            b.textContent = (taal === 'en' && p.en) || p.naam;
            b.addEventListener('click', () => animateTo(presetView(p)));
            box.append(b);
        }
        requestAnimationFrame(fadeRows);
    }

    const zoek = $('#zoek');
    const res = $('#resultaten');
    let matches = [], active = -1;
    function search() {
        const q = T.normalize(zoek.value.trim());
        if (q.length < 2) { matches = []; renderResults(); return; }
        matches = items
            .map((it) => {
                let s = -1;
                const nv = it.zoekNaamVert || '', zv = it.zoekVert || '';
                if (it.zoekNaam.startsWith(q) || nv.startsWith(q)) s = 20;
                else if (it.zoekNaam.includes(q) || nv.includes(q)) s = 10;
                else if (it.zoek.includes(q) || zv.includes(q)) s = 2;
                return s < 0 ? null : { it, s: s + it.belang };
            })
            .filter(Boolean)
            .sort((p, q2) => q2.s - p.s)
            .slice(0, 8)
            .map((m) => m.it);
        const cats = CATS.filter((c) => c.members.length > 1
            && (T.normalize(c.naam).includes(q) || T.normalize(c.naamEn || '').includes(q))).slice(0, 3);
        matches = [...cats.map((cat) => ({ cat })), ...matches].slice(0, 9);
        active = matches.length ? 0 : -1;
        renderResults();
    }
    function renderResults() {
        res.innerHTML = '';
        res.hidden = !matches.length;
        zoek.setAttribute('aria-expanded', String(!!matches.length));
        matches.forEach((it, i) => {
            const li = document.createElement('li');
            li.setAttribute('role', 'option');
            li.setAttribute('aria-selected', String(i === active));
            if (it.cat) {
                li.className = 'r-cat';
                li.innerHTML = '<span class="r-cat-teken" aria-hidden="true">▦</span><span class="r-naam"></span><span class="r-datum"></span>';
                li.querySelector('.r-naam').textContent = catName(it.cat);
                li.querySelector('.r-datum').textContent = `${tx().catSoort} · ${it.cat.members.length}`;
                li.addEventListener('mousedown', (e) => { e.preventDefault(); pick(it); });
                res.append(li);
                return;
            }
            li.style.setProperty('--stip', col.laag[it.laag]);
            li.innerHTML = '<span class="stip" aria-hidden="true"></span><span class="r-naam"></span><span class="r-datum"></span>';
            li.querySelector('.r-naam').textContent = nm(it);
            li.querySelector('.r-datum').textContent = T.label(it.start);
            li.addEventListener('mousedown', (e) => { e.preventDefault(); pick(it); });
            res.append(li);
        });
    }
    function pick(it) {
        zoek.value = '';
        matches = [];
        renderResults();
        zoek.blur();
        if (it.cat) pickCategory(it.cat); else choose(it);
    }
    zoek.addEventListener('input', search);
    zoek.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' && matches.length) { active = (active + 1) % matches.length; renderResults(); e.preventDefault(); }
        else if (e.key === 'ArrowUp' && matches.length) { active = (active - 1 + matches.length) % matches.length; renderResults(); e.preventDefault(); }
        else if (e.key === 'Enter' && matches[active]) { pick(matches[active]); e.preventDefault(); }
        else if (e.key === 'Escape') { zoek.value = ''; search(); zoek.blur(); }
    });
    zoek.addEventListener('blur', () => setTimeout(() => { matches = []; renderResults(); }, 100));

    // ------------------------------------------------------------ pointer input (map)
    const pointers = new Map();
    let gesture = null;
    function zoomBox() {
        const z = document.querySelector('.zoomknoppen');
        if (!z) return null;
        const r = z.getBoundingClientRect(), c = canvas.getBoundingClientRect();
        return { left: r.left - c.left, top: r.top - c.top, bottom: r.bottom - c.top };
    }
    let headHits = [];   // lane counters in the lane titles
    let headHover = null;
    function headAt(x, y) {
        const h = headHits.find((h) => x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1);
        return h ? h.lane : null;
    }
    // Lane scrollbars, for the mouse: wider under the pointer, and draggable.
    // Touch has no use for them: there a swipe scrolls the lane itself.
    const BAR_ZONE = 14;
    let bars = [];         // scrollbars as last drawn
    let barHover = null;   // lane id
    function barAt(x, y, e) {
        if (e.pointerType === 'touch' || x < W - BAR_ZONE || x > W) return null;
        return bars.find((b) => y >= b.y0 && y <= b.y0 + b.trackH) || null;
    }
    // The thumb follows the pointer exactly. A press beside it brings it to the
    // pointer first.
    function barGesture(b, p, e) {
        const room = b.trackH - b.th;
        if (p.y < b.ty || p.y > b.ty + b.th) {
            laneScroll[b.lane] = Math.max(0, Math.min(1, (p.y - b.y0 - b.th / 2) / room)) * b.maxS;
        }
        return { kind: 'bar', lane: b.lane, cy0: e.clientY, sy0: laneScroll[b.lane] || 0, maxS: b.maxS,
            perPx: b.maxS / room };
    }
    // Reference line of the world map: its year in the axis, and for the mouse the line itself.
    let refBox = null, refHover = false;
    function refAt(x, y, e) {
        if (!refBox) return false;
        if (y < AXIS_H) return x > refBox.x0 - 6 && x < refBox.x1 + 6;
        return e.pointerType !== 'touch' && Math.abs(x - refBox.x) <= 3 && !barAt(x, y, e);
    }
    function hitAt(x, y) {
        for (let i = hits.length - 1; i >= 0; i--) {
            const h = hits[i];
            if (x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1) return h.it;
        }
        return null;
    }
    function localXY(e, el) {
        const r = el.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    // Movement is measured in viewport coordinates (clientX/Y): if the page itself
    // shifts under the finger (iOS), the lane does not see that as finger movement.
    function panGesture(pt, moved, e) {
        const lane = laneAt(pt.y);
        const r = canvas.getBoundingClientRect();
        return { kind: 'pan', x0: pt.x, y0: pt.y, cx0: e ? e.clientX : pt.x + r.left, cy0: e ? e.clientY : pt.y + r.top,
            v0: { ...view }, uc: U(pt.x), lane, sy0: laneScroll[lane] || 0, dir: null, moved };
    }
    canvas.addEventListener('pointerdown', (e) => {
        canvas.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, localXY(e, canvas));
        anim = null;
        if (wereld) wereld.stop();
        const pts = [...pointers.values()];
        if (pts.length === 1 && e.button === 0 && refAt(pts[0].x, pts[0].y, e)) {
            gesture = { kind: 'ref', dx: refBox.x - pts[0].x };
            changed();
        } else if (pts.length === 1) {
            const bar = e.button === 0 ? barAt(pts[0].x, pts[0].y, e) : null;
            gesture = bar ? barGesture(bar, pts[0], e) : panGesture(pts[0], false, e);
            revealSel = false;
            if (bar) changed();
        } else if (pts.length === 2) {
            const cx = (pts[0].x + pts[1].x) / 2;
            gesture = { kind: 'pinch', d0: Math.abs(pts[0].x - pts[1].x) || 1, cx0: cx, uc: U(cx), v0: { ...view }, moved: true };
        }
    });
    canvas.addEventListener('pointermove', (e) => {
        const p = localXY(e, canvas);
        if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p);
        if (!gesture) {
            const bar = barAt(p.x, p.y, e), bh = bar ? bar.lane : null;
            const rh = refAt(p.x, p.y, e);
            const h = bar || rh ? null : hitAt(p.x, p.y);
            const hh = h || bar || rh ? null : headAt(p.x, p.y);
            if (h !== hover || hh !== headHover || bh !== barHover || rh !== refHover) {
                hover = h; headHover = hh; barHover = bh; refHover = rh;
                canvas.style.cursor = rh ? 'ew-resize' : bar ? 'default' : h || hh ? 'pointer' : 'grab';
                changed();
            }
            return;
        }
        const pts = [...pointers.values()];
        if (gesture.kind === 'ref') wereld.setLine((p.x + gesture.dx) / W);
        else if (gesture.kind === 'bar') {
            laneScroll[gesture.lane] = Math.max(0, Math.min(gesture.maxS, gesture.sy0 + (e.clientY - gesture.cy0) * gesture.perPx));
            changed();
        } else if (gesture.kind === 'pan' && pts.length === 1) {
            const dx = e.clientX - gesture.cx0, dy = e.clientY - gesture.cy0;
            if (Math.abs(dx) > 3 || Math.abs(dy) > 3) gesture.moved = true;
            // The direction is fixed at the start of the movement: sideways moves
            // through time, up and down scrolls the lane where the drag began.
            if (!gesture.dir && Math.hypot(dx, dy) > 6) gesture.dir = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
            if (gesture.dir) canvas.style.cursor = 'grabbing';
            if (gesture.dir === 'x') setView(T.dragView(gesture.v0, gesture.uc, p.x / W));
            else if (gesture.dir === 'y' && gesture.lane) {
                laneScroll[gesture.lane] = gesture.sy0 - dy;   // clamped while drawing
                changed();
            }
        } else if (gesture.kind === 'pinch' && pts.length >= 2) {
            const d = Math.abs(pts[0].x - pts[1].x) || 1;
            const cx = (pts[0].x + pts[1].x) / 2;
            // The moment that was under the fingers stays under their middle.
            setView(T.zoomView(gesture.v0, gesture.uc, cx / W, gesture.d0 / d));
        }
    });
    function endPointer(e) {
        const p = localXY(e, canvas);
        pointers.delete(e.pointerId);
        if (gesture && gesture.kind === 'pan' && !gesture.moved && e.type === 'pointerup') {
            const it = hitAt(p.x, p.y);
            const lane = it ? null : headAt(p.x, p.y);
            if (lane === SEL.id) { headHover = null; setSelOnly(!selOnly); }
            else if (lane) { headHover = null; setLanes(new Set([lane])); }
            else showInfo(it);
        }
        if (pointers.size === 0) {
            if (gesture && gesture.kind === 'ref') { refHover = refAt(p.x, p.y, e) && e.pointerType !== 'touch'; changed(); }
            if (gesture && gesture.kind === 'bar') {   // released elsewhere: thin again
                const bar = barAt(p.x, p.y, e);
                barHover = bar ? bar.lane : null;
                changed();
            }
            gesture = null;
            canvas.style.cursor = barHover ? 'default' : hover ? 'pointer' : 'grab';
        }
        else if (pointers.size === 1) {
            const q = [...pointers.values()][0];
            gesture = panGesture(q, true, null);
        }
    }
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('pointerleave', () => {
        if (!gesture && (hover || barHover || refHover)) { hover = null; barHover = null; refHover = false; changed(); }
    });
    // Wheel and trackpad: up and down scrolls the lane under the pointer, sideways
    // (or Shift + wheel) moves through time, Ctrl + wheel and pinching zoom (browsers
    // report a trackpad pinch as a wheel event with ctrlKey). The direction holds for
    // one movement, so a vertical swipe does not also drift through time.
    let wheelLock = null;
    let safariPinch = null;
    canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        anim = null;
        if (wereld) wereld.stop();
        const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
        let dx = e.deltaX * scale, dy = e.deltaY * scale;
        const p = localXY(e, canvas);
        if (e.ctrlKey) {
            if (safariPinch) return;   // Safari also sends gesture events; those win
            // A mouse wheel tick is ~100, a pinch step a few: limit the step per event.
            zoomAt(p.x, Math.exp(Math.max(-0.25, Math.min(0.25, dy * 0.01))));
            return;
        }
        if (e.shiftKey && !dx) { dx = dy; dy = 0; }   // Shift + wheel where the system does not turn it
        const now = performance.now();
        if (!wheelLock || now - wheelLock.t > 180) {
            wheelLock = { dir: Math.abs(dx) > Math.abs(dy) ? 'x' : 'y', lane: laneAt(p.y) };
        }
        wheelLock.t = now;
        if (wheelLock.dir === 'x') panBy(-dx);
        else scrollLane(wheelLock.lane, dy);
    }, { passive: false });
    // Safari (Mac trackpad) reports pinching as gesture events instead. On a touch
    // screen the pointer events already handle the pinch, so those are left alone.
    canvas.addEventListener('gesturestart', (e) => {
        e.preventDefault();
        if (pointers.size) return;
        const p = localXY(e, canvas);
        safariPinch = { v0: { ...view }, uc: U(p.x), fx: p.x / W };
    });
    canvas.addEventListener('gesturechange', (e) => {
        e.preventDefault();
        if (!safariPinch || pointers.size) return;
        setView(T.zoomView(safariPinch.v0, safariPinch.uc, safariPinch.fx, 1 / (e.scale || 1)));
    });
    canvas.addEventListener('gestureend', (e) => { e.preventDefault(); safariPinch = null; });
    canvas.addEventListener('dblclick', (e) => {
        const p = localXY(e, canvas);
        if (barAt(p.x, p.y, e) || hitAt(p.x, p.y)) return;
        // Zoom in about three times, and further while the moment clicked on is not
        // yet back under the pointer (in the change from logarithmic to linear).
        const uc = U(p.x), fx = p.x / W;
        let v = view;
        for (let i = 0; i < 60; i++) {
            v = T.zoomView(v, uc, fx, Math.pow(0.35, 1 / 8));
            if (i >= 7 && Math.abs(T.axis(v.a, v.b).frac(uc) - fx) * W < 3) break;
        }
        animateTo(v, 450);
    });

    // Minimap: click or drag to move the view
    let miniDrag = false;
    function miniMove(e) {
        const { x } = localXY(e, mini);
        setView(T.dragView(view, MU(x), 0.5));   // that moment in the middle, same zoom
    }
    mini.addEventListener('pointerdown', (e) => { miniDrag = true; mini.setPointerCapture(e.pointerId); miniMove(e); });
    mini.addEventListener('pointermove', (e) => { if (miniDrag) miniMove(e); });
    mini.addEventListener('pointerup', () => { miniDrag = false; });
    mini.addEventListener('pointercancel', () => { miniDrag = false; });

    // Keyboard
    document.addEventListener('keydown', (e) => {
        if (e.target.closest('input, textarea')) return;
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        const c = W / 2;
        if (e.key === '+' || e.key === '=') zoomAt(c, 0.7);
        else if (e.key === '-' || e.key === '_') zoomAt(c, 1 / 0.7);
        else if (e.key === 'ArrowLeft') panBy(W * 0.15);
        else if (e.key === 'ArrowRight') panBy(-W * 0.15);
        else if (e.key === '0') animateTo(presetView(PRESETS[0]));
        else if (e.key === 'Escape') showInfo(null);
        else if (e.key === '/') { zoek.focus(); e.preventDefault(); return; }
        else return;
        e.preventDefault();
    });
    $('#zoom-in').addEventListener('click', () => zoomAt(W / 2, 0.6));
    $('#zoom-uit').addEventListener('click', () => zoomAt(W / 2, 1 / 0.6));

    // ------------------------------------------------------------ sizing
    function resize() {
        dpr = window.devicePixelRatio || 1;
        const r = canvas.parentElement.getBoundingClientRect();
        W = Math.max(200, Math.floor(r.width)); H = Math.max(100, Math.floor(r.height));
        canvas.width = W * dpr; canvas.height = H * dpr;
        canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
        const mr = mini.parentElement.getBoundingClientRect();
        MW = Math.max(200, Math.floor(mr.width)); MH = 48;
        mini.width = MW * dpr; mini.height = MH * dpr;
        mini.style.width = MW + 'px'; mini.style.height = MH + 'px';
        changed();
    }
    new ResizeObserver(resize).observe(canvas.parentElement);

    // ------------------------------------------------------------ language switch
    // Fixed texts in index.html carry data-t (text), data-t-html (own markup,
    // from TEKSTEN only) and data-t-<attribute>.
    function vasteTeksten() {
        const t = tx();
        document.documentElement.lang = taal;
        document.title = t.titel;
        document.querySelector('meta[name="description"]').setAttribute('content', t.omschrijving);
        for (const el of document.querySelectorAll('[data-t]')) el.textContent = t[el.dataset.t];
        for (const el of document.querySelectorAll('[data-t-html]')) el.innerHTML = t[el.dataset.tHtml];
        for (const el of document.querySelectorAll('[data-t-placeholder]')) el.placeholder = t[el.dataset.tPlaceholder];
        for (const el of document.querySelectorAll('[data-t-title]')) el.title = t[el.dataset.tTitle];
        for (const el of document.querySelectorAll('[data-t-aria-label]')) el.setAttribute('aria-label', t[el.dataset.tAriaLabel]);
        $('#info-licentie').href = t.licentie;
        const keuze = $('#taalkeuze');
        keuze.dataset.taal = taal;
        keuze.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.taal === taal)));
        if (items.length) $('#aantal').textContent = t.aantal(items.length);
    }
    async function loadVertaling(lang) {
        if (lang === 'nl' || vertaling[lang]) return;
        try {
            const text = await loadText(`vertaling-${lang}.txt`, `vertaling-${lang}-inline`);
            const p = T.parseTranslations(text);
            vertaling[lang] = p.map;
            if (p.errors.length) console.warn(`Tijdkaart: fouten in vertaling-${lang}.txt\n` + p.errors.join('\n'));
            if (items.length) indexTranslations(lang);
        } catch (e) {
            console.warn(`Tijdkaart: vertaling-${lang}.txt niet geladen (${e.message}); Nederlandse teksten blijven staan.`);
            vertaling[lang] = new Map();
        }
    }
    // Search also finds items by their translated name; report stale keys.
    function indexTranslations(lang) {
        const map = vertaling[lang];
        if (!map) return;
        const names = new Set(items.map((it) => it.naam));
        const stale = [...map.keys()].filter((k) => !names.has(k));
        if (stale.length) console.warn(`Tijdkaart: vertaling-${lang}.txt noemt items die niet (meer) bestaan:\n` + stale.join('\n'));
        for (const it of items) {
            if (it.extra) continue;   // English text is in the extra list itself
            const v = map.get(it.naam);
            it.zoekVert = v ? T.normalize(`${v.naam} ${v.beschrijving}`) : '';
            it.zoekNaamVert = v ? T.normalize(v.naam) : '';
        }
    }
    async function zetTaal(nieuw) {
        if (nieuw === taal) return;
        await loadVertaling(nieuw);
        taal = nieuw;
        try { localStorage.setItem(TAAL_SLEUTEL, taal); } catch { /* private mode */ }
        // A ?taal= in the URL wins on reload, so keep it in step with the choice.
        const url = new URL(location.href);
        if (url.searchParams.has('taal')) {
            url.searchParams.set('taal', taal);
            try { history.replaceState(null, '', url); } catch { /* sandboxed preview */ }
        }
        T.setLang(taal);
        vasteTeksten();
        renderPresets();
        applyEigen();   // chips, own-data status and marriage names
        updateRange();
        if (selected) showInfo(selected);
        renderCompare();
        wereld.texts();
        changed();
    }
    $('#taalkeuze').addEventListener('click', (e) => {
        const b = e.target.closest('button[data-taal]');
        if (b) zetTaal(b.dataset.taal);
    });

    // ------------------------------------------------------------ start
    async function loadText(file, inlineId) {
        const inline = document.getElementById(inlineId);
        if (inline) return inline.textContent;
        const ask = () => fetch(file, { cache: 'no-cache' });
        const r = await ask().catch(() => new Promise((ok) => setTimeout(ok, 800)).then(ask));   // a dropped connection: once more
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.text();
    }
    function warn(msg) {
        const m = $('#melding');
        m.hidden = false;
        m.textContent = m.textContent && m.textContent !== msg ? `${m.textContent} ${msg}` : msg;
    }

    // Automatic lists (extra/bronnen.txt): optional, removable as a whole.
    // An item whose Wikidata id is already on the map, or in an earlier list, is skipped.
    async function loadExtra() {
        let list;
        try { list = await loadText('extra/bronnen.txt', 'extra-inline'); } catch { return []; }
        const files = list.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
        const texts = await Promise.all(files.map((f) => loadText(`extra/${f}`, '').catch(() => null)));
        const seen = new Set(baseItems.map((it) => it.qid).filter(Boolean));
        const out = [];
        texts.forEach((text, n) => {
            if (text === null) { console.warn(`Tijdkaart: extra/${files[n]} niet gevonden`); return; }
            const p = T.parseData(text, baseLanes.map((l) => l.id), { extra: true });
            if (p.errors.length) console.warn(`Tijdkaart: fouten in extra/${files[n]}\n` + p.errors.join('\n'));
            for (const it of p.items) {
                if (it.qid && seen.has(it.qid)) continue;
                if (it.qid) seen.add(it.qid);
                it.id = baseItems.length + out.length;
                it.zoek = T.normalize(`${it.naam} ${it.beschrijving}`);
                it.zoekVert = T.normalize(`${it.naamEn} ${it.beschrijvingEn}`);
                it.zoekNaamVert = T.normalize(it.naamEn);
                out.push(it);
            }
        });
        return out;
    }

    function startMap() {
        const w = window.Wereld.create({
            home: canvas.parentElement, panels: [info, cmp],
            t: tx, lang: () => taal, load, save, changed, setView, choose,
            view: () => view, items: () => items, complete: () => extraOn, name: nm, colour: (id) => col.laag[id],
            date: (it) => itemRange(it),
            shown: (it) => it.uS >= view.b && it.uE <= view.a && (picks.length && selOnly ? isPicked(it) : !hidden.has(it.laag) || isPicked(it)),
            selected: () => selected, select: (it) => { if (it !== selected) showInfo(it); }, picks: () => picks,
            hover: () => hover, setHover: (it) => { if (it !== hover) { hover = it; changed(); } },
            regionChanged: () => { regional = {}; changed(); },
            layoutChanged: () => { keepInside(info); keepInside(cmp); }, refreshInfo: showPlace,
        });
        wereld = w;
        w.start();
    }

    async function start() {
        readColours(); // base colours; lane colours follow once lagen.txt is in
        vasteTeksten();
        renderPresets();
        const fromHash = viewFromHash();
        const v = fromHash || presetView(PRESETS[0]);
        view.a = v.a; view.b = v.b;
        let laneText, text;
        try {
            [laneText, text] = await Promise.all([
                loadText('lagen.txt', 'lagen-inline'),
                loadText('gebeurtenissen.txt', 'data-inline'),
                loadVertaling(taal),
            ]);
        } catch (e) {
            warn(tx().niet);
            return;
        }
        const pl = T.parseLanes(laneText);
        if (pl.errors.length) {
            console.warn('Tijdkaart: fouten in lagen.txt\n' + pl.errors.join('\n'));
            warn(`${pl.errors.length} regel(s) in lagen.txt overgeslagen; zie de console.`);
        }
        if (!pl.lanes.length) { warn('lagen.txt bevat geen geldige lagen.'); return; }
        baseLanes = pl.lanes.filter((l) => l.id !== FAM_LANE.id);
        const parsed = T.parseData(text, baseLanes.map((l) => l.id));
        baseItems = parsed.items;
        extraItems = await loadExtra();
        try {
            const [names, members] = await Promise.all([loadText('categorieen.txt', ''), loadText('categorie-leden.txt', '')]);
            CATS = parseCats(names, members);
        } catch { CATS = []; }   // optional
        assignSlugs();
        eigen = load(EIGEN_KEY, null);
        // Also forgets saved hidden lanes that no longer exist; never hides everything.
        applyEigen();
        resize();
        if (parsed.errors.length) {
            console.warn('Tijdkaart: fouten in gebeurtenissen.txt\n' + parsed.errors.join('\n'));
            warn(`${parsed.errors.length} regel(s) in gebeurtenissen.txt overgeslagen; zie de console.`);
        }
        indexTranslations(taal);
        const linked = BY_SLUG.get(slugFromHash());
        if (linked) {
            revealLane(linked);
            revealSel = true;
            if (!fromHash) { const iv = itemView(linked); view.a = iv.a; view.b = iv.b; }
            showInfo(linked, true);
        }
        const linkedPicks = picksFromHash();
        if (linkedPicks.length) {
            for (const it of linkedPicks) revealLane(it);
            const c = catFromHash();
            setPicks(linkedPicks, true, c ? { cat: c, total: c.members.length } : null);
            if (!fromHash && !linked) { const pv = picksView(); view.a = pv.a; view.b = pv.b; }
        }
        startMap();
        if (linked) wereld.aim(linked, view);
        wereld.fromHash(location.hash);
        hashRead = true;
        setView(view);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { widthCache.clear(); changed(); });
        window.addEventListener('popstate', applyHash);
        window.addEventListener('hashchange', applyHash);
    }
    start();

    // Exposed for testing in the browser console.
    window.Tijdkaart = { view, setView, animateTo, presetView, items: () => items, PRESETS };
})();
