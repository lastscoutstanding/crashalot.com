/* =========================================================
   centrale.js — model of a small step-by-step (Strowger/Siemens)
   telephone exchange. No DOM: runs in the browser and in Node.

   Path:  line finder (LZ) → 1st group selector (GK1, thousands)
          → 2nd group selector (GK2, hundreds) → final selector (EK,
          last two digits) → subscriber.

   Input:  opnemen() / ophangen()  hook switch
           puls()                  one loop break from the dial
           eindeReeks()            dial back at rest (end of pulse train)
           traceer(), zetVasthouden(bool)
   Output: events via aan(fn): { type, ... }
   ========================================================= */
(function (root) {
    "use strict";

    const TIJD = {
        lzStap: 45,       // line finder hunting step
        zoekStap: 70,     // group selector rotary hunting step
        opnemen: 5200,    // "neemt-op": answers during the second ring
        spoorStap: 1700,  // tracing: one selector per step
        vrijlaten: 1400   // after a completed trace on a held call
    };

    const KIEZERS = ["lz", "gk1", "gk2", "ek"];
    const NAMEN = { lz: "lijnzoeker", gk1: "1e groepskiezer", gk2: "2e groepskiezer", ek: "eindkiezer" };
    // Levels of GK1 that are wired to a group of 2nd group selectors
    const BEDRADE_DUIZENDTALLEN = ["2", "3"];

    /* Phone book: "nummer | naam | gedrag | wat ze zeggen", # = comment */
    function leesBoek(tekst) {
        const boek = {};
        for (const regel of String(tekst).split(/\r?\n/)) {
            const r = regel.replace(/#.*/, "").trim();
            if (!r) continue;
            const [nummer, naam, gedrag, zegt] = r.split("|").map((s) => (s || "").trim());
            if (!/^\d{4}$/.test(nummer)) continue;
            boek[nummer] = { nummer, naam: naam || nummer, gedrag: gedrag || "neemt-op", zegt: zegt || "" };
        }
        return boek;
    }

    function niveauVan(cijfer) { return cijfer === "0" ? 10 : Number(cijfer); }
    function nieuweKiezer() { return { niveau: 0, contact: 0, bezet: [], geen: false, inGebruik: false }; }

    function Centrale(opt) {
        opt = opt || {};
        this.boek = opt.boek || {};
        this.eigen = opt.eigen || "2417";
        this.klok = opt.klok || {
            setTimeout: (f, ms) => setTimeout(f, ms),
            clearTimeout: (id) => clearTimeout(id)
        };
        this.rng = opt.rng || Math.random;
        this.luisteraars = [];
        this.vasthouden = false;
        this.timers = [];
        this.spoorTimers = [];
        this.spoor = null;
        this.toestand = "rust";
        this.kiezers = {};
        KIEZERS.forEach((id) => (this.kiezers[id] = nieuweKiezer()));
        this.cijfers = "";
        this.pulsen = 0;
        this.invoer = [];
        this.bezig = false;
        this.gebelde = null;
    }

    const P = Centrale.prototype;

    /* ---------- events & timers ---------- */
    P.aan = function (fn) { this.luisteraars.push(fn); };
    P.emit = function (e) { this.luisteraars.forEach((fn) => fn(e)); };
    P.log = function (tekst, soort) { this.emit({ type: "log", tekst, soort: soort || "" }); };
    P.toon = function (naam) { this.emit({ type: "toon", naam: naam || null }); };
    P.zetToestand = function (t) { this.toestand = t; this.emit({ type: "toestand", toestand: t }); };
    P.kiezerEvent = function (id, extra) {
        const k = this.kiezers[id];
        this.emit(Object.assign({ type: "kiezer", id, niveau: k.niveau, contact: k.contact,
            bezet: k.bezet.slice(), geen: k.geen, inGebruik: k.inGebruik }, extra || {}));
    };
    P.stap = function (id, soort) { this.emit({ type: "stap", id, soort }); };
    P.later = function (ms, fn) {
        const id = this.klok.setTimeout(() => {
            this.timers = this.timers.filter((t) => t !== id);
            fn();
        }, ms);
        this.timers.push(id);
        return id;
    };
    P.stopTimers = function () {
        this.timers.forEach((id) => this.klok.clearTimeout(id));
        this.timers = [];
    };
    P.gebeldeStatus = function (status) {
        this.emit({ type: "gebelde", nummer: this.cijfers, info: this.gebelde, status });
    };

    /* ---------- hook switch ---------- */
    P.opnemen = function () {
        if (this.toestand === "vast") {
            this.log("De vastgehouden verbinding wordt eerst losgelaten.");
            this.vrijgeven(true);
        }
        if (this.toestand !== "rust") return;
        this.cijfers = "";
        this.pulsen = 0;
        this.invoer = [];
        this.gebelde = null;
        this.emit({ type: "cijfers", cijfers: "" });
        this.emit({ type: "nieuw" });
        this.zetToestand("zoeken");
        this.log("Hoorn op: de lus is dicht en er loopt stroom. Het lijnrelais van " + this.eigen + " trekt aan.", "stroom");

        // The line finder hunts for the calling line: hundred group 24, line 17 → level 1, contact 7
        const lz = this.kiezers.lz;
        lz.inGebruik = true;
        const doelNiveau = niveauVan(this.eigen[2]);
        const doelContact = niveauVan(this.eigen[3]);
        let t = 0;
        for (let n = 1; n <= doelNiveau; n++) {
            t += TIJD.lzStap;
            this.later(t, () => { lz.niveau = n; this.stap("lz", "hef"); this.kiezerEvent("lz"); });
        }
        for (let c = 1; c <= doelContact; c++) {
            t += TIJD.lzStap;
            this.later(t, () => { lz.contact = c; this.stap("lz", "draai"); this.kiezerEvent("lz"); });
        }
        this.later(t + 120, () => {
            this.log(`Lijnzoeker vindt je lijn op niveau ${doelNiveau}, contact ${doelContact}.`);
            this.kiezers.gk1.inGebruik = true;
            this.kiezerEvent("gk1");
            this.zetToestand("kiestoon");
            this.toon("kiestoon");
            this.log("Een vrije 1e groepskiezer neemt je over en geeft kiestoon (425 Hz). Je mag kiezen.");
        });
    };

    P.ophangen = function () {
        if (this.toestand === "rust" || this.toestand === "vast") return;
        this.stopTimers();
        this.invoer = [];
        this.bezig = false;
        if (this.vasthouden && (this.toestand === "overgaan" || this.toestand === "verbonden")) {
            this.zetToestand("vast");
            this.toon(null);
            this.log("Je hangt op, maar de verbinding wordt vastgehouden: de c-draad blijft onder spanning.", "stroom");
            this.gebeldeStatus("vastgehouden");
            return;
        }
        this.vrijgeven(false);
    };

    P.vrijgeven = function (stil) {
        this.stopTimers();
        if (this.spoor) this.spoorKwijt();
        this.toon(null);
        const waren = KIEZERS.filter((id) => this.kiezers[id].inGebruik || this.kiezers[id].niveau || this.kiezers[id].contact);
        if (!stil) this.log("Lus open: de relais vallen af en alle kiezers vallen terug naar hun ruststand.");
        if (this.gebelde || this.cijfers.length === 4) this.gebeldeStatus("rust");
        KIEZERS.forEach((id, i) => {
            this.kiezers[id] = nieuweKiezer();
            this.kiezerEvent(id, { terug: true, vertraging: i * 140 });
        });
        if (waren.length) this.emit({ type: "terugval", ids: waren });
        this.invoer = [];
        this.bezig = false;
        this.pulsen = 0;
        this.zetToestand("rust");
    };

    /* ---------- dialling ---------- */
    P.puls = function () {
        if (this.toestand === "zoeken") {
            if (!this.teVroegGemeld) this.log("Te vroeg gekozen: er is nog geen kiestoon, deze pulsen gaan verloren.", "fout");
            this.teVroegGemeld = true;
            return;
        }
        if (this.toestand !== "kiestoon" && this.toestand !== "kiezen") return;
        this.invoer.push("p");
        this.verwerk();
    };

    P.eindeReeks = function () {
        if (this.toestand !== "kiestoon" && this.toestand !== "kiezen") return;
        this.invoer.push("e");
        this.verwerk();
    };

    P.verwerk = function () {
        while (this.invoer.length && !this.bezig) {
            const item = this.invoer.shift();
            if (this.toestand !== "kiestoon" && this.toestand !== "kiezen") { this.invoer = []; return; }
            if (item === "p") this.verwerkPuls();
            else this.verwerkEinde();
        }
    };

    P.verwerkPuls = function () {
        if (this.cijfers.length >= 4) return; // final selector already set; extra pulses do nothing
        if (this.toestand === "kiestoon") {
            this.zetToestand("kiezen");
            this.toon(null);
            this.teVroegGemeld = false;
        }
        this.pulsen++;
        const n = Math.min(this.pulsen, 10);
        const fase = this.cijfers.length;
        const id = ["gk1", "gk2", "ek", "ek"][fase];
        const k = this.kiezers[id];
        if (fase < 3) { k.niveau = n; this.stap(id, "hef"); }
        else { k.contact = n; this.stap(id, "draai"); }
        this.kiezerEvent(id);
        this.emit({ type: "pulsteller", pulsen: this.pulsen });
    };

    P.verwerkEinde = function () {
        if (this.pulsen === 0 || this.cijfers.length >= 4) { this.pulsen = 0; return; }
        const cijfer = String(Math.min(this.pulsen, 10) % 10);
        this.pulsen = 0;
        this.cijfers += cijfer;
        this.emit({ type: "cijfers", cijfers: this.cijfers });
        const fase = this.cijfers.length;
        if (fase === 1) {
            const n = niveauVan(cijfer);
            this.log(`Cijfer ${cijfer}: de hefmagneet van de 1e groepskiezer tilt de arm ${n} ${n === 1 ? "niveau" : "niveaus"} op (duizendtal).`);
            this.zoek("gk1", BEDRADE_DUIZENDTALLEN.includes(cijfer));
        } else if (fase === 2) {
            this.log(`Cijfer ${cijfer}: de 2e groepskiezer gaat naar niveau ${niveauVan(cijfer)} (honderdtal).`);
            this.zoek("gk2", true);
        } else if (fase === 3) {
            this.log(`Cijfer ${cijfer}: de eindkiezer heft naar niveau ${niveauVan(cijfer)} (tiental).`);
        } else if (fase === 4) {
            this.log(`Cijfer ${cijfer}: de draaimagneet zet de arm van de eindkiezer op contact ${niveauVan(cijfer)}.`);
            this.test();
        }
    };

    /* Rotary hunt: step along the level until a free outlet is found. */
    P.zoek = function (id, bedraad) {
        const k = this.kiezers[id];
        const volgende = id === "gk1" ? "gk2" : "ek";
        k.geen = !bedraad;
        if (bedraad) {
            k.bezet = Array.from({ length: 10 }, () => this.rng() < 0.35);
            if (k.bezet.every(Boolean)) k.bezet[Math.floor(this.rng() * 10)] = false;
        } else {
            k.bezet = Array(10).fill(true);
        }
        this.kiezerEvent(id);
        this.bezig = true;
        let c = 0;
        const stap = () => {
            c++;
            k.contact = c;
            this.stap(id, "draai");
            this.kiezerEvent(id);
            if (c <= 10 && !k.bezet[c - 1]) {
                const overgeslagen = c - 1;
                this.log(`${cap(NAMEN[id])} draait zelf rond: ${overgeslagen ? `${overgeslagen} bezette ${overgeslagen === 1 ? "uitgang" : "uitgangen"} overgeslagen, ` : ""}uitgang ${c} is vrij.`);
                this.kiezers[volgende].inGebruik = true;
                this.kiezerEvent(volgende);
                this.bezig = false;
                this.verwerk();
                return;
            }
            if (c === 11) {
                this.log(k.geen
                    ? `Op dit niveau is niets aangesloten. De ${NAMEN[id]} draait door naar stap 11: bezettoon.`
                    : `Alle uitgangen bezet. De ${NAMEN[id]} draait door naar stap 11: bezettoon.`, "fout");
                this.bezig = false;
                this.invoer = [];
                this.zetToestand("bezet");
                this.toon("bezettoon");
                return;
            }
            this.later(TIJD.zoekStap, stap);
        };
        this.later(TIJD.zoekStap, stap);
    };

    /* Final selector is set: test the called line. */
    P.test = function () {
        const nummer = this.cijfers;
        const info = this.boek[nummer];
        this.gebelde = info || null;
        if (nummer === this.eigen) {
            this.log("De eindkiezer test de lijn: de c-draad van 2417 staat al onder spanning. Dat ben jij zelf, dus: bezet.", "fout");
            this.zetToestand("bezet");
            this.toon("bezettoon");
            this.gebeldeStatus("in gesprek");
            return;
        }
        if (!info) {
            this.log(`Op dit contact is geen abonnee aangesloten. Nummer ${nummer} bestaat niet.`, "fout");
            this.zetToestand("onbekend");
            this.toon("onbekend");
            this.gebeldeStatus("bestaat niet");
            return;
        }
        if (info.gedrag === "bezet") {
            this.log(`De eindkiezer test ${nummer}: de c-draad staat al onder spanning, ${info.naam} is in gesprek.`, "fout");
            this.zetToestand("bezet");
            this.toon("bezettoon");
            this.gebeldeStatus("in gesprek");
            return;
        }
        this.log(`${nummer} is vrij. De eindkiezer stuurt belstroom (~75 V, 25 Hz) naar ${info.naam}. Jij hoort de beltoon.`, "stroom");
        this.zetToestand("overgaan");
        this.toon("beltoon");
        this.gebeldeStatus("gaat over");
        if (info.gedrag === "neemt-op") {
            this.later(TIJD.opnemen, () => {
                this.zetToestand("verbonden");
                this.toon(null);
                this.gebeldeStatus("opgenomen");
                this.log(`${info.naam} neemt op. De belstroom stopt en het gesprek loopt over de a- en b-draad.`, "stroom");
                if (info.zegt) this.log(`“${info.zegt}”`, "spraak");
            });
        }
    };

    /* ---------- tracing along the c-wire ---------- */
    P.kanTraceren = function () {
        return ["overgaan", "verbonden", "vast"].includes(this.toestand) && !this.spoor;
    };

    P.traceer = function () {
        if (this.spoor) return false;
        if (!["overgaan", "verbonden", "vast"].includes(this.toestand)) {
            this.log("Er is geen gesprek om te traceren. Bel eerst iemand die opneemt of niet opneemt.", "fout");
            return false;
        }
        const k = this.kiezers;
        const nummer = this.cijfers;
        const stappen = [
            { id: "ek", tekst: `Monteur bij de eindkiezer van ${nummer}: de arm staat op niveau ${k.ek.niveau}, contact ${k.ek.contact}. De c-draad komt binnen vanaf een 2e groepskiezer.` },
            { id: "gk2", tekst: `2e groepskiezer gevonden: niveau ${k.gk2.niveau}, uitgang ${k.gk2.contact}. De c-draad loopt verder terug.` },
            { id: "gk1", tekst: `1e groepskiezer gevonden: niveau ${k.gk1.niveau}, uitgang ${k.gk1.contact}. Die hangt aan een lijnzoeker.` },
            { id: "lz", tekst: `Lijnzoeker gevonden: niveau ${k.lz.niveau}, contact ${k.lz.contact} van groep ${this.eigen.slice(0, 2)}.` },
            { id: "toestel", tekst: `Gevonden: de oproep komt van lijn ${this.eigen}. Van jou dus.` }
        ];
        this.spoor = { stap: -1, stappen };
        this.emit({ type: "spoor", fase: "start" });
        this.log("De monteur begint bij de gebelde kant en volgt de c-draad terug, kiezer voor kiezer.");
        const volgende = () => {
            const s = this.spoor;
            if (!s) return;
            s.stap++;
            const st = s.stappen[s.stap];
            this.emit({ type: "spoor", fase: "stap", id: st.id, index: s.stap });
            this.log(st.tekst, s.stap === s.stappen.length - 1 ? "spoor-klaar" : "spoor");
            if (s.stap === s.stappen.length - 1) {
                this.spoor = null;
                this.emit({ type: "spoor", fase: "klaar" });
                if (this.toestand === "vast") {
                    this.log("Spoor compleet. De monteur laat de vastgehouden verbinding los.");
                    this.later(TIJD.vrijlaten, () => { if (this.toestand === "vast") this.vrijgeven(false); });
                }
                return;
            }
            this.spoorTimers.push(this.klok.setTimeout(volgende, TIJD.spoorStap));
        };
        this.spoorTimers.push(this.klok.setTimeout(volgende, 600));
        return true;
    };

    P.spoorKwijt = function () {
        const s = this.spoor;
        this.spoorTimers.forEach((id) => this.klok.clearTimeout(id));
        this.spoorTimers = [];
        this.spoor = null;
        const waar = s && s.stap >= 0 ? s.stappen[s.stap].id : "ek";
        this.log(`Spoor kwijt bij de ${NAMEN[waar] || "beller"}: de kiezers zijn teruggevallen en de c-draad is spanningsloos. De beller is onbekend.`, "fout");
        this.emit({ type: "spoor", fase: "kwijt", id: waar });
    };

    P.zetVasthouden = function (aan) {
        this.vasthouden = !!aan;
        if (!this.vasthouden && this.toestand === "vast") {
            this.log("Vasthouden uit: de verbinding wordt losgelaten.");
            this.vrijgeven(false);
        }
    };

    function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

    Centrale.leesBoek = leesBoek;
    Centrale.niveauVan = niveauVan;
    Centrale.NAMEN = NAMEN;
    Centrale.KIEZERS = KIEZERS;
    Centrale.TIJD = TIJD;

    if (typeof module !== "undefined" && module.exports) module.exports = Centrale;
    else root.Centrale = Centrale;
})(typeof window !== "undefined" ? window : globalThis);
