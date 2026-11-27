/* =========================================================
   ui.js — wires the phone, the exchange model and all sections.
   ========================================================= */
(function () {
    "use strict";

    const $ = (s, r) => (r || document).querySelector(s);
    const NS = "http://www.w3.org/2000/svg";
    const CIJFERS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
    const NAMEN = Centrale.NAMEN;
    const Geluid = window.Geluid;

    const opslaan = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
    const lezen = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    function svgEl(naam, attrs, ouder, tekst) {
        const e = document.createElementNS(NS, naam);
        for (const k in attrs) e.setAttribute(k, attrs[k]);
        if (tekst != null) e.textContent = tekst;
        if (ouder) ouder.appendChild(e);
        return e;
    }

    /* ---------------- theme & sound ---------------- */
    let scoop;
    $("#themaKnop").addEventListener("click", () => {
        const root = document.documentElement;
        const nuDonker = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
        root.dataset.theme = nuDonker ? "light" : "dark";
        opslaan("centrale.theme", root.dataset.theme);
        if (scoop) scoop.kleuren();
    });
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => scoop && scoop.kleuren());

    const geluidKnop = $("#geluidKnop");
    function zetGeluid(aan) {
        Geluid.zetAan(aan);
        geluidKnop.textContent = aan ? "Geluid aan" : "Geluid uit";
        geluidKnop.setAttribute("aria-pressed", String(aan));
    }
    zetGeluid(lezen("centrale.geluid") !== "uit");
    geluidKnop.addEventListener("click", () => {
        const aan = !Geluid.isAan();
        zetGeluid(aan);
        opslaan("centrale.geluid", aan ? "aan" : "uit");
    });
    // Browsers only allow audio after a user gesture
    ["pointerdown", "keydown"].forEach((t) => window.addEventListener(t, () => Geluid.start(), { once: true, capture: true }));

    /* ---------------- model ---------------- */
    const c = new Centrale({ boek: {} });
    const RESERVE_BOEK = "2417|Jij (dit toestel)|eigen\n2561|Bakkerij Van Dijk|neemt-op|Bakkerij Van Dijk, goedemiddag!\n3108|Huisarts Jansen|bezet\n2730|Tante Annie|neemt-niet-op";
    fetch("telefoonboek.txt", { cache: "no-cache" })
        .then((r) => (r.ok ? r.text() : Promise.reject()))
        .catch(() => RESERVE_BOEK)
        .then((tekst) => { c.boek = Centrale.leesBoek(tekst); tekenBoek(); });

    /* ---------------- 1. phone & scope ---------------- */
    scoop = new Scoop($("#scoop"));
    const lamp = $("#lusLamp");
    let pulsenNu = 0;

    const toestel = new Toestel($("#toestelHouder"), {
        onHaak(op) {
            ["#haakKnop", "#haakKnop2"].forEach((s) => ($(s).textContent = op ? "Ophangen" : "Hoorn opnemen"));
            $("#toestelMelding").textContent = "";
            if (op) c.opnemen();
            else { c.ophangen(); Geluid.lijn(null); }
            zetStatus();
        },
        onPuls(n, op) {
            pulsenNu = n;
            $("#pulsTeller").textContent = n;
            $("#pulsWoord").textContent = n === 1 ? "puls" : "pulsen";
            if (op) c.puls();
        },
        onEindeReeks(pulsen, bedoeld) {
            const m = $("#toestelMelding");
            if (!toestel.op) m.textContent = "De hoorn ligt erop: de lus is open, dus deze pulsen gaan nergens heen.";
            else if (pulsen < bedoeld) {
                m.textContent = pulsen === 0
                    ? "Te kort gedraaid: geen enkele puls. De centrale merkt niets."
                    : `Te vroeg losgelaten: ${pulsen} ${pulsen === 1 ? "puls" : "pulsen"} in plaats van ${bedoeld}. De centrale ziet een ${pulsen % 10}.`;
            } else m.textContent = "";
            if (toestel.op) c.eindeReeks();
        },
        onLus(dicht) {
            scoop.zet(dicht ? 1 : 0);
            lamp.classList.toggle("aan", dicht);
            $("#scoopWaarde").textContent = dicht ? "≈ 40 mA" : "0 mA";
        }
    });

    const STATUS = {
        rust: "Hoorn ligt erop. Geen stroom in de lus.",
        zoeken: "Lus dicht, er loopt stroom. De lijnzoeker zoekt je lijn…",
        kiestoon: "Kiestoon (425 Hz). Je kunt kiezen.",
        kiezen: "Kiezen…",
        bezet: "Bezettoon. Hang op en probeer het opnieuw.",
        onbekend: "Nummer niet in gebruik. Hang op.",
        overgaan: "Het gaat over bij de ander. Jij hoort de beltoon.",
        verbonden: "Verbonden: er wordt gepraat.",
        vast: "Opgehangen, maar de verbinding wordt vastgehouden."
    };
    function zetStatus() {
        $("#statusTekst").textContent = toestel.op || c.toestand === "vast" ? STATUS[c.toestand] || "" : STATUS.rust;
    }

    function toonCijfers(cijfers) {
        const html = esc(cijfers) + `<span class="leeg">${"_".repeat(Math.max(0, 4 - cijfers.length))}</span>`;
        $("#gekozen").innerHTML = html;
        $("#gekozen2").innerHTML = html;
    }

    ["#haakKnop", "#haakKnop2"].forEach((s) => $(s).addEventListener("click", () => toestel.zetHaak(!toestel.op)));

    document.addEventListener("keydown", (e) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        if (e.target.closest && e.target.closest("input, select, textarea")) return;
        if (e.key === "h" || e.key === "H") { toestel.zetHaak(!toestel.op); e.preventDefault(); }
        else if (/^[0-9]$/.test(e.key)) {
            if (!toestel.op) $("#toestelMelding").textContent = "Neem eerst de hoorn op (H), anders hoort de centrale je niet.";
            toestel.kies(e.key);
            e.preventDefault();
        }
    });

    /* ---------------- 2. selector demo ---------------- */
    const kiezer = new Hefdraaikiezer($("#kiezerZij"), $("#kiezerBoven"));
    const demo = { fase: 0, bezig: false, token: 0 };
    const volg = $("#kiezerVolg");
    const welke = $("#kiezerWelke");
    const slaap = (ms) => new Promise((r) => setTimeout(r, ms));

    function kiezerStand(niveau, contact, extra) {
        $("#kiezerStand").textContent = niveau === 0 && contact === 0 ? "In rust"
            : `Niveau ${niveau % 10 || 0}${contact ? ` · contact ${contact === 11 ? "11 (doorgedraaid)" : contact % 10}` : ""}${extra || ""}`;
    }
    const VRAGEN = [
        "Kies het <b>eerste cijfer</b>: zoveel stappen gaat de arm omhoog.",
        "Kies het <b>tweede cijfer</b>: zoveel stappen draait de arm rond.",
        "De arm staat op zijn contact. Laat hem <b>terugvallen</b> en probeer een ander nummer."
    ];
    function zetFase(f) { demo.fase = f; $("#kiezerVraag").innerHTML = VRAGEN[f]; }

    async function demoStappen(n, soort) {
        const token = demo.token;
        demo.bezig = true;
        for (let i = 1; i <= n; i++) {
            await slaap(100);
            if (token !== demo.token) return false;
            if (soort === "hef") kiezer.toon(i, 0); else kiezer.toon(kiezer.niveau, i);
            kiezer.flits(soort);
            Geluid.klik(soort);
            kiezerStand(kiezer.niveau, kiezer.contact);
        }
        demo.bezig = false;
        return true;
    }
    async function demoTerug() {
        const token = ++demo.token;
        demo.bezig = true;
        if (kiezer.niveau || kiezer.contact) Geluid.ratel();
        while (kiezer.contact > 0) { kiezer.toon(kiezer.niveau, kiezer.contact - 1); await slaap(22); if (token !== demo.token) return; }
        while (kiezer.niveau > 0) { kiezer.toon(kiezer.niveau - 1, 0); await slaap(22); if (token !== demo.token) return; }
        kiezerStand(0, 0);
        demo.bezig = false;
        zetFase(0);
    }

    CIJFERS.forEach((cf) => {
        const b = document.createElement("button");
        b.className = "toets";
        b.textContent = cf;
        b.setAttribute("aria-label", "Cijfer " + cf);
        b.addEventListener("click", async () => {
            if (demo.bezig) return;
            volg.checked = false;
            const n = cf === "0" ? 10 : +cf;
            if (demo.fase === 2) { await demoTerug(); await slaap(150); }
            if (demo.fase === 0) {
                if (kiezer.niveau || kiezer.contact) { await demoTerug(); await slaap(150); }
                if (await demoStappen(n, "hef")) zetFase(1);
            } else if (demo.fase === 1) {
                if (await demoStappen(n, "draai")) {
                    zetFase(2);
                    kiezer.toon(kiezer.niveau, kiezer.contact, { stroom: true });
                    kiezerStand(kiezer.niveau, kiezer.contact, ` · aansluiting ${kiezer.niveau % 10}${kiezer.contact % 10}`);
                }
            }
        });
        $("#kiezerToetsen").appendChild(b);
    });
    $("#kiezerTerug").addEventListener("click", () => { volg.checked = false; demoTerug(); });
    function toonLive() {
        if (!volg.checked) return;
        demo.token++;
        demo.bezig = false;
        const k = c.kiezers[welke.value];
        kiezer.toon(k.niveau, k.contact, { bezet: k.bezet, geen: k.geen, stroom: k.inGebruik && padActief() });
        kiezerStand(k.niveau, k.contact, ` · ${NAMEN[welke.value]}`);
        if (k.niveau === 0 && k.contact === 0) zetFase(0);
    }
    welke.addEventListener("change", () => { volg.checked = true; toonLive(); });
    volg.addEventListener("change", toonLive);

    /* ---------------- 3. exchange diagram ---------------- */
    const SCHEMA = [
        { id: "toestel", titel: "Jouw toestel", sub: "2417" },
        { id: "lz", titel: "Lijnzoeker", sub: "zoekt jouw lijn" },
        { id: "gk1", titel: "1e groepskiezer", sub: "duizendtal · zoekt vrij" },
        { id: "gk2", titel: "2e groepskiezer", sub: "honderdtal · zoekt vrij" },
        { id: "ek", titel: "Eindkiezer", sub: "laatste 2 cijfers" },
        { id: "gebelde", titel: "Abonnee", sub: "–" }
    ];
    const kaarten = {};
    const grids = {};
    SCHEMA.forEach((s) => {
        const li = document.createElement("li");
        li.className = "kaart kaart-" + s.id;
        li.innerHTML = `<div class="kaart-draad" aria-hidden="true"></div>
            <h4>${s.titel}</h4><div class="kaart-sub">${s.sub}</div>
            <div class="kaart-beeld"></div>
            <div class="kaart-stand">rust</div>`;
        $("#schema").appendChild(li);
        kaarten[s.id] = li;
        if (NAMEN[s.id]) grids[s.id] = maakGrid($(".kaart-beeld", li));
    });
    $(".kaart-toestel .kaart-beeld").innerHTML = `<svg viewBox="0 0 80 60" class="mini-icoon" aria-hidden="true"><path d="M8 52 L18 22 Q20 16 28 16 L52 16 Q60 16 62 22 L72 52Z" fill="var(--bakeliet)"/><path d="M4 14 Q4 4 16 4 L64 4 Q76 4 76 14 L76 16 L60 16 L58 10 L22 10 L20 16 L4 16Z" fill="var(--bakeliet)" class="mini-hoorn"/><circle cx="40" cy="38" r="10" fill="none" stroke="var(--cijferring)" stroke-width="3"/></svg>`;
    $(".kaart-gebelde .kaart-beeld").innerHTML = `<svg viewBox="0 0 80 60" class="mini-icoon bel-icoon" aria-hidden="true"><g class="bel-schud"><circle cx="28" cy="30" r="16" fill="var(--messing)"/><circle cx="52" cy="30" r="16" fill="var(--messing)"/><circle cx="28" cy="30" r="4" fill="var(--bakeliet)"/><circle cx="52" cy="30" r="4" fill="var(--bakeliet)"/></g><path d="M40 8 V34" stroke="var(--inkt)" stroke-width="3"/><circle cx="40" cy="36" r="4" fill="var(--inkt)"/></svg>`;

    function maakGrid(houder) {
        const s = svgEl("svg", { viewBox: "0 0 150 132", class: "grid", "aria-hidden": "true" }, houder);
        const rij = svgEl("rect", { x: 1, y: 0, width: 126, height: 12, rx: 6, class: "grid-rij" }, s);
        const cellen = [];
        for (let n = 10; n >= 1; n--) {
            for (let k = 1; k <= 10; k++) {
                const cel = svgEl("circle", { cx: 8 + (k - 1) * 12, cy: 6 + (10 - n) * 12, r: 3, class: "cel" }, s);
                cellen[(n - 1) * 10 + (k - 1)] = cel;
            }
        }
        const elf = svgEl("circle", { cx: 140, cy: 0, r: 3, class: "cel elf" }, s);
        const arm = svgEl("circle", { cx: -20, cy: -20, r: 5.5, class: "grid-arm" }, s);
        svgEl("text", { x: 2, y: 131, class: "grid-label" }, s, "← contacten →");
        return { s, rij, cellen, elf, arm };
    }

    function tekenGrid(id) {
        const g = grids[id];
        const k = c.kiezers[id];
        const stroom = k.inGebruik && padActief();
        const y = (n) => 6 + (10 - n) * 12;
        g.rij.style.display = k.niveau ? "" : "none";
        if (k.niveau) g.rij.setAttribute("y", y(k.niveau) - 6);
        g.cellen.forEach((cel, i) => {
            const n = Math.floor(i / 10) + 1, j = i % 10;
            let kl = "cel";
            if (n === k.niveau && (id === "gk1" || id === "gk2")) {
                if (k.geen) kl += " geen";
                else if (k.bezet[j]) kl += " bezet";
            }
            if (n === k.niveau && j + 1 === k.contact) kl += stroom ? " stroom" : " raak";
            cel.setAttribute("class", kl);
        });
        g.elf.style.display = k.contact === 11 ? "" : "none";
        if (k.contact === 11) { g.elf.setAttribute("cy", y(k.niveau)); g.elf.setAttribute("class", "cel elf raak"); }
        if (k.niveau || k.contact) {
            g.arm.setAttribute("cx", k.contact === 11 ? 140 : k.contact ? 8 + (k.contact - 1) * 12 : -4);
            g.arm.setAttribute("cy", y(Math.max(1, k.niveau)));
            g.arm.style.display = "";
        } else g.arm.style.display = "none";
        const kaart = kaarten[id];
        kaart.classList.toggle("in-gebruik", k.inGebruik);
        kaart.classList.toggle("stroom", stroom);
        $(".kaart-stand", kaart).textContent = !k.inGebruik && !k.niveau ? "rust"
            : !k.niveau ? "bezet, wacht op cijfer"
                : `niveau ${k.niveau % 10}${k.contact ? (k.contact === 11 ? " · stap 11" : ` · ${id === "ek" || id === "lz" ? "contact" : "uitgang"} ${k.contact % 10}`) : ""}`;
    }

    function padActief() { return !["rust"].includes(c.toestand); }
    function tekenSchema() {
        Object.keys(grids).forEach(tekenGrid);
        const actief = padActief();
        kaarten.toestel.classList.toggle("stroom", toestel.op && c.toestand !== "rust");
        kaarten.toestel.classList.toggle("in-gebruik", toestel.op);
        $(".kaart-stand", kaarten.toestel).textContent = toestel.op ? "hoorn op" : c.toestand === "vast" ? "opgehangen" : "hoorn erop";
        const g = kaarten.gebelde;
        g.classList.toggle("stroom", actief && ["overgaan", "verbonden", "vast"].includes(c.toestand));
        g.classList.toggle("in-gebruik", ["overgaan", "verbonden", "vast"].includes(c.toestand));
    }

    /* Ringing: the bell shakes 1 s on, 4 s off, in step with the ringback tone */
    let belTimer = null;
    function zetBellen(aan) {
        clearInterval(belTimer);
        const icoon = $(".kaart-gebelde .bel-icoon");
        icoon.classList.remove("schud");
        if (!aan) return;
        const schud = () => { icoon.classList.add("schud"); setTimeout(() => icoon.classList.remove("schud"), 1000); };
        schud();
        belTimer = setInterval(schud, 5000);
    }

    /* Keypad and phone book */
    CIJFERS.forEach((cf) => {
        const b = document.createElement("button");
        b.className = "toets";
        b.textContent = cf;
        b.setAttribute("aria-label", "Kies " + cf);
        b.addEventListener("click", () => toestel.kiesNummer(cf));
        $("#schemaToetsen").appendChild(b);
    });
    const GEDRAG = { "neemt-op": "neemt op", "bezet": "is in gesprek", "neemt-niet-op": "neemt niet op", "eigen": "dat ben jij" };
    function tekenBoek() {
        const ul = $("#boek");
        ul.innerHTML = "";
        Object.values(c.boek).forEach((a) => {
            const li = document.createElement("li");
            li.innerHTML = `<span class="boek-nr">${esc(a.nummer)}</span><span class="boek-naam">${esc(a.naam)}<small>${esc(GEDRAG[a.gedrag] || a.gedrag)}</small></span>`;
            const b = document.createElement("button");
            b.className = "knop klein";
            b.textContent = "Bel";
            b.setAttribute("aria-label", `Bel ${a.naam}, ${a.nummer}`);
            b.addEventListener("click", () => belNummer(a.nummer));
            li.appendChild(b);
            ul.appendChild(li);
        });
    }
    async function belNummer(nr) {
        if (toestel.op && c.toestand !== "kiestoon") {
            toestel.zetHaak(false);
            await slaap(500);
        }
        toestel.kiesNummer(nr);
    }

    /* Log */
    let logStart = performance.now();
    function logRegel(tekst, soort) {
        const ol = $("#logboek");
        const li = document.createElement("li");
        li.className = soort || "";
        const t = ((performance.now() - logStart) / 1000).toFixed(1).replace(".", ",");
        li.innerHTML = `<span class="t">${t}</span><span>${esc(tekst)}</span>`;
        ol.appendChild(li);
        while (ol.children.length > 60) ol.removeChild(ol.firstChild);
        ol.scrollTop = ol.scrollHeight;
    }

    /* ---------------- 4. tracing ---------------- */
    const SPOOR = [
        { id: "toestel", label: "2417" },
        { id: "lz", label: "LZ" },
        { id: "gk1", label: "1e GK" },
        { id: "gk2", label: "2e GK" },
        { id: "ek", label: "EK" },
        { id: "gebelde", label: "????" }
    ];
    const spoorNodes = {};
    SPOOR.forEach((s, i) => {
        const li = document.createElement("li");
        li.className = "spoor-node";
        li.innerHTML = `${i ? '<span class="c-draad" aria-hidden="true"></span>' : ""}<span class="node-blok"><span class="node-label">${s.label}</span></span><span class="monteur-plek" aria-hidden="true"></span>`;
        $("#spoor").appendChild(li);
        spoorNodes[s.id] = li;
    });
    const spoorStaat = { gevolgd: [], monteur: null, kwijt: null };
    function tekenSpoor() {
        const actief = ["overgaan", "verbonden", "vast"].includes(c.toestand);
        $(".node-label", spoorNodes.gebelde).textContent = c.cijfers.length === 4 ? c.cijfers : "????";
        SPOOR.forEach((s) => {
            const n = spoorNodes[s.id];
            n.classList.toggle("pad", actief);
            n.classList.toggle("gevolgd", spoorStaat.gevolgd.includes(s.id));
            n.classList.toggle("monteur", spoorStaat.monteur === s.id);
            n.classList.toggle("kwijt", !!spoorStaat.kwijt && !actief);
        });
        $("#traceerKnop").disabled = !c.kanTraceren();
    }
    $("#traceerKnop").addEventListener("click", () => {
        spoorStaat.gevolgd = [];
        spoorStaat.kwijt = null;
        spoorStaat.monteur = "gebelde";
        c.traceer();
        tekenSpoor();
    });
    const vasthouden = $("#vasthouden");
    vasthouden.addEventListener("change", () => c.zetVasthouden(vasthouden.checked));
    $("#belAnnie").addEventListener("click", () => belNummer("2730"));

    /* ---------------- model events ---------------- */
    c.aan((e) => {
        switch (e.type) {
            case "log":
                logRegel(e.tekst, e.soort);
                if (e.soort === "spoor" || e.soort === "spoor-klaar" || (e.soort === "fout" && /Spoor/.test(e.tekst))) $("#spoorMelding").textContent = e.tekst;
                break;
            case "nieuw":
                logStart = performance.now();
                const sep = document.createElement("li");
                sep.className = "scheiding";
                sep.textContent = "nieuw gesprek";
                $("#logboek").appendChild(sep);
                spoorStaat.gevolgd = []; spoorStaat.monteur = null; spoorStaat.kwijt = null;
                break;
            case "toon":
                Geluid.lijn(e.naam);
                break;
            case "toestand":
                zetStatus();
                scoop.spraak = e.toestand === "verbonden";
                if (e.toestand === "rust") $("#pulsTeller").textContent = "0";
                break;
            case "cijfers":
                toonCijfers(e.cijfers);
                break;
            case "pulsteller":
                break;
            case "kiezer":
                if (e.terug) setTimeout(() => { tekenGrid(e.id); if (volg.checked && e.id === welke.value) toonLive(); }, e.vertraging || 0);
                else { tekenGrid(e.id); if (volg.checked && e.id === welke.value) toonLive(); }
                break;
            case "stap":
                Geluid.klik(e.soort);
                if (volg.checked && e.id === welke.value) kiezer.flits(e.soort);
                break;
            case "terugval":
                Geluid.ratel();
                break;
            case "gebelde": {
                const g = kaarten.gebelde;
                $(".kaart-sub", g).textContent = e.info ? `${e.nummer} · ${e.info.naam}` : e.status === "rust" ? "–" : e.nummer;
                $(".kaart-stand", g).textContent = e.status === "rust" ? "rust" : e.status;
                zetBellen(e.status === "gaat over");
                break;
            }
            case "spoor":
                if (e.fase === "stap") {
                    spoorStaat.gevolgd.push(e.id);
                    spoorStaat.monteur = e.id;
                } else if (e.fase === "kwijt") {
                    spoorStaat.kwijt = e.id;
                    spoorStaat.monteur = null;
                } else if (e.fase === "klaar") {
                    $("#spoorMelding").textContent = "Gevonden: de oproep kwam van 2417. Van jou dus.";
                }
                break;
        }
        tekenSchema();
        tekenSpoor();
    });

    /* ---------------- 5. signals ---------------- */
    const SIGNALEN = [
        { id: "dc", titel: "Voeding: 48 V gelijkspanning", spec: "−48 V · plus aan aarde",
          tekst: "De centrale voedt elke lijn uit een grote accubatterij. In rust staat er ongeveer 48 volt op de lijn (sommige centrales gebruikten 60 V). De pluspool ligt aan aarde; dat beperkt corrosie van de koperdraden. Neem je op, dan loopt er een paar tientallen milliampère. Gelijkspanning hoor je niet, alleen de klik als de lus sluit.",
          knoppen: [["Klik", () => { Geluid.klik("hef"); setTimeout(() => Geluid.klik("relais"), 40); }]] },
        { id: "bel", titel: "Belstroom: ~75 V, 25 Hz", spec: "wisselspanning bovenop de 48 V",
          tekst: "Om de bel van de gebelde te laten rinkelen, stuurt de centrale wisselspanning: ongeveer 75 volt met 25 hertz. Het belanker trilt mee, zodat de hamer 25 keer per seconde tussen twee klokjes slaat. Dat voel je als je de draden vasthoudt.",
          knoppen: [["De bel", "bel"], ["25 Hz zelf", "brom"]] },
        { id: "kiestoon", titel: "Kiestoon", spec: "425 Hz · continu",
          tekst: "Komt van de 1e groepskiezer zodra die jou overneemt: je mag kiezen. Bij de eerste puls valt de toon weg.",
          knoppen: [["Luister", "kiestoon"]] },
        { id: "bezettoon", titel: "Bezettoon", spec: "425 Hz · 0,5 s aan, 0,5 s uit",
          tekst: "De gebelde is in gesprek, of er is onderweg geen kiezer meer vrij (stap 11).",
          knoppen: [["Luister", "bezettoon"]] },
        { id: "beltoon", titel: "Beltoon", spec: "425 Hz · 1 s aan, 4 s uit",
          tekst: "Wat jij hoort terwijl het bij de ander overgaat. De toon komt van de centrale, niet van het toestel van de ander: hij loopt gelijk op met de belstroom.",
          knoppen: [["Luister", "beltoon"]] },
        { id: "pulsen", titel: "Kiespulsen", spec: "10 per seconde · 60 ms open, 40 ms dicht",
          tekst: "Zo klinkt een 7: zeven keer de lus open en dicht. In de hoorn hoor je dat als zachte tikjes.",
          knoppen: [["Kies een 7", () => Geluid.pulsreeks(7)]] },
        { id: "onbekend", titel: "Nummer niet in gebruik", spec: "950 · 1400 · 1800 Hz",
          tekst: "In latere jaren: drie oplopende tonen, vaak gevolgd door een ingesproken bandje. Hoe oudere centrales dit meldden, verschilde per centrale.",
          knoppen: [["Luister", "onbekend"]] }
    ];

    function golf(id) {
        const w = 240, h = 56, m = h / 2;
        const pts = [];
        const add = (x, y) => pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
        if (id === "dc") { add(0, 44); add(w, 44); }
        else if (id === "bel") { for (let x = 0; x <= w; x += 2) add(x, 20 + Math.sin(x / 9) * 14); }
        else if (id === "kiestoon") { for (let x = 0; x <= w; x += 1) add(x, m + Math.sin(x / 2.2) * 16); }
        else if (id === "bezettoon" || id === "beltoon") {
            const per = id === "bezettoon" ? 60 : 240, aanT = id === "bezettoon" ? 30 : 48;
            for (let x = 0; x <= w; x += 1) add(x, m + ((x % per) < aanT ? Math.sin(x / 1.6) * 16 : 0));
        } else if (id === "pulsen") {
            let y = 12; add(0, y);
            for (let i = 0; i < 7; i++) { const x0 = 20 + i * 28; add(x0, 12); add(x0, 46); add(x0 + 17, 46); add(x0 + 17, 12); }
            add(w, 12);
        } else if (id === "onbekend") {
            for (let x = 0; x <= w; x += 0.7) {
                const seg = Math.floor(x / 50);
                const f = [2.2, 1.5, 1.15][seg];
                add(x, m + (f ? Math.sin(x / f) * 16 : 0));
            }
        }
        return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" class="golf" aria-hidden="true">
            <line x1="0" y1="${m}" x2="${w}" y2="${m}" class="golf-as"/>
            <polyline points="${pts.join(" ")}" class="golf-lijn"/></svg>`;
    }

    let demoKnop = null;
    function stopDemo() {
        Geluid.demo(null);
        if (demoKnop) { demoKnop.textContent = demoKnop.dataset.label; demoKnop.classList.remove("speelt"); demoKnop = null; }
    }
    SIGNALEN.forEach((s) => {
        const art = document.createElement("article");
        art.className = "signaal";
        art.innerHTML = `<div class="signaal-beeld">${golf(s.id)}</div><h3>${s.titel}</h3><div class="signaal-spec">${s.spec}</div><p>${s.tekst}</p><div class="signaal-knoppen"></div>`;
        s.knoppen.forEach(([label, actie]) => {
            const b = document.createElement("button");
            b.className = "knop klein";
            b.textContent = "▶ " + label;
            b.dataset.label = "▶ " + label;
            b.addEventListener("click", () => {
                Geluid.start();
                if (typeof actie === "function") { stopDemo(); actie(); return; }
                if (demoKnop === b) { stopDemo(); return; }
                stopDemo();
                Geluid.demo(actie);
                demoKnop = b;
                b.textContent = "■ Stop";
                b.classList.add("speelt");
            });
            $(".signaal-knoppen", art).appendChild(b);
        });
        $("#signaalLijst").appendChild(art);
    });

    /* ---------------- 6. manual switchboard ---------------- */
    const bord = { stap: 0, beller: 0, gevraagd: 0, jacks: {}, kleppen: {} };
    (function bouwBord() {
        const s = svgEl("svg", { viewBox: "0 0 360 310", class: "bord", role: "img", "aria-label": "Handbediend schakelbord met klepjes, jacks en snoeren" });
        svgEl("rect", { x: 14, y: 8, width: 332, height: 200, rx: 10, class: "bord-hout" }, s);
        svgEl("rect", { x: 28, y: 20, width: 304, height: 176, rx: 4, class: "bord-paneel" }, s);
        for (let i = 0; i < 10; i++) {
            const nr = 11 + i;
            const x = 62 + (i % 5) * 59, y = i < 5 ? 86 : 172;
            const klep = svgEl("g", { class: "klep" }, s);
            svgEl("rect", { x: x - 16, y: y - 56, width: 32, height: 24, rx: 3, class: "klep-kast" }, klep);
            svgEl("text", { x, y: y - 39, "text-anchor": "middle", class: "klep-nr" }, klep, String(nr));
            svgEl("rect", { x: x - 16, y: y - 56, width: 32, height: 24, rx: 3, class: "klep-deur" }, klep);
            bord.kleppen[nr] = klep;
            const jack = svgEl("g", { class: "jack", tabindex: 0, role: "button", "aria-label": "Jack " + nr }, s);
            svgEl("circle", { cx: x, cy: y - 12, r: 11, class: "jack-ring" }, jack);
            svgEl("circle", { cx: x, cy: y - 12, r: 4.5, class: "jack-gat" }, jack);
            jack.addEventListener("click", () => jackKlik(nr));
            jack.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); jackKlik(nr); } });
            bord.jacks[nr] = { x, y: y - 12, el: jack };
        }
        // shelf with the cord pair and ring key
        svgEl("rect", { x: 4, y: 212, width: 352, height: 40, rx: 6, class: "bord-plank" }, s);
        bord.snoerLaag = svgEl("g", {}, s);
        bord.stekkerA = svgEl("rect", { x: 236, y: 218, width: 10, height: 22, rx: 3, class: "stekker" }, s);
        bord.stekkerB = svgEl("rect", { x: 266, y: 218, width: 10, height: 22, rx: 3, class: "stekker" }, s);
        svgEl("text", { x: 241, y: 250, "text-anchor": "middle", class: "plank-label" }, s, "A");
        svgEl("text", { x: 271, y: 250, "text-anchor": "middle", class: "plank-label" }, s, "B");
        bord.sleutel = svgEl("rect", { x: 304, y: 222, width: 22, height: 12, rx: 3, class: "sleutel" }, s);
        // operator with headset
        const op = svgEl("g", { class: "telefoniste-fig" }, s);
        svgEl("path", { d: "M30 310 Q34 262 92 258 Q150 262 154 310Z", class: "fig-lijf" }, op);
        svgEl("circle", { cx: 92, cy: 228, r: 24, class: "fig-hoofd" }, op);
        svgEl("path", { d: "M70 214 Q72 196 92 194 Q112 196 114 214 Q104 204 92 204 Q78 204 70 214Z", class: "fig-haar" }, op);
        svgEl("path", { d: "M66 228 Q66 196 92 196 Q118 196 118 228", class: "fig-headset" }, op);
        svgEl("circle", { cx: 67, cy: 230, r: 6, class: "fig-oor" }, op);
        svgEl("path", { d: "M70 236 Q78 252 92 250", class: "fig-headset" }, op);
        svgEl("circle", { cx: 93, cy: 250, r: 4, class: "fig-oor" }, op);
        $("#bord").appendChild(s);
        bord.svg = s;
    })();

    function snoer(van, naar, kl) {
        // the cord rises from the shelf and hangs into the jack from below
        svgEl("path", { d: `M${van.x} ${van.y} C ${van.x} ${van.y - 50}, ${naar.x} ${naar.y + 70}, ${naar.x} ${naar.y}`, class: "snoer " + kl }, bord.snoerLaag);
        svgEl("circle", { cx: naar.x, cy: naar.y, r: 6, class: "stekker-kop" }, bord.snoerLaag);
    }
    function bordStap(n, tekst) {
        bord.stap = n;
        document.querySelectorAll("#bordStappen li").forEach((li) => li.classList.toggle("nu", Number(li.dataset.stap) === n));
        $("#bordSleutel").disabled = n !== 3;
        if (tekst != null) $("#bordMelding").textContent = tekst;
    }
    function bordReset() {
        bord.snoerLaag.innerHTML = "";
        Object.values(bord.kleppen).forEach((k) => k.classList.remove("gevallen"));
        bord.stekkerA.style.opacity = bord.stekkerB.style.opacity = 1;
        Geluid.demo(null);
        bordStap(0, "");
    }
    $("#bordBel").addEventListener("click", () => {
        bordReset();
        bord.beller = 11 + Math.floor(Math.random() * 10);
        do { bord.gevraagd = 11 + Math.floor(Math.random() * 10); } while (bord.gevraagd === bord.beller);
        bord.kleppen[bord.beller].classList.add("gevallen");
        Geluid.klik("val");
        bordStap(1, `Klepje ${bord.beller} is gevallen: daar neemt iemand op en wil bellen.`);
    });
    $("#bordReset").addEventListener("click", bordReset);
    function jackKlik(nr) {
        if (bord.stap === 1) {
            if (nr !== bord.beller) { $("#bordMelding").textContent = `Dat is jack ${nr}. Het gevallen klepje hoort bij ${bord.beller}.`; return; }
            snoer({ x: 241, y: 222 }, bord.jacks[nr], "a");
            bord.stekkerA.style.opacity = 0;
            bord.kleppen[nr].classList.remove("gevallen");
            Geluid.klik("hef");
            bordStap(2, `Telefoniste: “Centrale, welk nummer?” Beller: “Graag ${bord.gevraagd}, juffrouw.”`);
        } else if (bord.stap === 2) {
            if (nr === bord.beller) { $("#bordMelding").textContent = "Daar zit de antwoordstekker al in."; return; }
            if (nr !== bord.gevraagd) { $("#bordMelding").textContent = `Dat is ${nr}; er werd om ${bord.gevraagd} gevraagd.`; return; }
            snoer({ x: 271, y: 222 }, bord.jacks[nr], "b");
            bord.stekkerB.style.opacity = 0;
            Geluid.klik("hef");
            bordStap(3, `De belstekker zit in ${nr}. Druk op de belsleutel om daar de bel te laten gaan.`);
        }
    }
    $("#bordSleutel").addEventListener("click", () => {
        if (bord.stap !== 3) return;
        bord.sleutel.classList.add("ingedrukt");
        Geluid.demo("bel");
        setTimeout(() => { Geluid.demo(null); bord.sleutel.classList.remove("ingedrukt"); }, 1100);
        bordStap(4, `Bij ${bord.gevraagd} gaat de bel en er wordt opgenomen. Het gesprek loopt. Is het afgelopen, dan trek je de stekkers eruit.`);
    });
    bordStap(0, "");

    /* initial render */
    toonCijfers("");
    tekenSchema();
    tekenSpoor();
    zetStatus();
})();
