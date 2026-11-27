/* =========================================================
   kiezer.js — the two-motion selector (hefdraaikiezer) drawn in
   side view and top view. Pure drawing: toon(niveau, contact).
   Level 0 / contact 0 is the rest position.
   ========================================================= */
(function (root) {
    "use strict";

    const NS = "http://www.w3.org/2000/svg";
    const R = 120;              // side view: arm radius projected
    const RB = 165;             // top view: bank radius
    const hoekVan = (c) => (c === 0 ? -156 : -144 + 12 * (c - 1)); // contact 11 = overflow
    const rad = (g) => (g * Math.PI) / 180;
    const yNiveau = (n) => (n === 0 ? 274 : 252 - (n - 1) * 19);

    function el(naam, attrs, ouder, tekst) {
        const e = document.createElementNS(NS, naam);
        for (const k in attrs) e.setAttribute(k, attrs[k]);
        if (tekst != null) e.textContent = tekst;
        if (ouder) ouder.appendChild(e);
        return e;
    }

    function Hefdraaikiezer(zijHouder, bovenHouder) {
        this.niveau = 0;
        this.contact = 0;
        this.bouwZij(zijHouder);
        this.bouwBoven(bovenHouder);
        this.toon(0, 0);
    }

    Hefdraaikiezer.prototype.bouwZij = function (houder) {
        const s = el("svg", { viewBox: "0 0 300 330", class: "kiezer-svg", role: "img", "aria-label": "Zijaanzicht van de hefdraaikiezer" });
        // contact bank: 10 layers of contacts
        this.zijPins = [];
        for (let n = 1; n <= 10; n++) {
            const y = yNiveau(n);
            el("rect", { x: 34, y: y - 2, width: 232, height: 4, rx: 2, class: "bank-laag" }, s);
            el("text", { x: 286, y: y + 4, "text-anchor": "middle", class: "as-label" }, s, String(n % 10));
            const rij = [];
            for (let c = 1; c <= 10; c++) {
                const x = 150 + R * Math.cos(rad(hoekVan(c)));
                rij.push(el("rect", { x: x - 2.5, y: y - 6, width: 5, height: 5, rx: 1, class: "pin" }, s));
            }
            this.zijPins.push(rij);
        }
        el("text", { x: 286, y: 22, "text-anchor": "middle", class: "as-label" }, s, "niv.");
        // shaft with lifting teeth
        el("rect", { x: 144, y: 30, width: 12, height: 262, rx: 3, class: "as" }, s);
        this.as = el("g", {}, s);
        for (let n = 0; n <= 10; n++) el("rect", { x: 136, y: yNiveau(n) + 6, width: 8, height: 3, class: "tand" }, this.as);
        // wiper arm
        this.zijArm = el("line", { x1: 150, y1: 274, x2: 150, y2: 274, class: "arm" }, s);
        this.zijNaaf = el("circle", { cx: 150, cy: 274, r: 7, class: "naaf" }, s);
        // magnets
        this.hefMagneet = el("g", { class: "magneet" }, s);
        el("rect", { x: 18, y: 292, width: 104, height: 30, rx: 5 }, this.hefMagneet);
        el("text", { x: 70, y: 312, "text-anchor": "middle" }, this.hefMagneet, "hefmagneet");
        this.draaiMagneet = el("g", { class: "magneet" }, s);
        el("rect", { x: 178, y: 292, width: 104, height: 30, rx: 5 }, this.draaiMagneet);
        el("text", { x: 230, y: 312, "text-anchor": "middle" }, this.draaiMagneet, "draaimagneet");
        houder.appendChild(s);
    };

    Hefdraaikiezer.prototype.bouwBoven = function (houder) {
        const s = el("svg", { viewBox: "-24 0 348 250", class: "kiezer-svg", role: "img", "aria-label": "Bovenaanzicht van de hefdraaikiezer" });
        const g = el("g", { transform: "translate(150 228)" }, s);
        // bank arc
        el("path", {
            d: `M${(RB * Math.cos(rad(-150))).toFixed(1)} ${(RB * Math.sin(rad(-150))).toFixed(1)} A${RB} ${RB} 0 0 1 ${(RB * Math.cos(rad(-30))).toFixed(1)} ${(RB * Math.sin(rad(-30))).toFixed(1)}`,
            class: "bank-boog"
        }, g);
        this.bovenPins = [];
        for (let c = 1; c <= 11; c++) {
            const a = rad(hoekVan(c));
            const pin = el("circle", { cx: RB * Math.cos(a), cy: RB * Math.sin(a), r: c === 11 ? 4 : 7, class: c === 11 ? "pin elf" : "pin" }, g);
            this.bovenPins.push(pin);
            if (c <= 10) el("text", { x: (RB + 18) * Math.cos(a), y: (RB + 18) * Math.sin(a) + 4, "text-anchor": "middle", class: "as-label" }, g, String(c % 10));
        }
        el("text", { x: (RB + 16) * Math.cos(rad(hoekVan(11))), y: (RB + 16) * Math.sin(rad(hoekVan(11))) + 4, "text-anchor": "middle", class: "as-label" }, g, "11");
        this.bovenArm = el("line", { x1: 0, y1: 0, x2: 0, y2: 0, class: "arm" }, g);
        el("circle", { r: 14, class: "naaf" }, g);
        this.bovenNiveau = el("text", { x: 0, y: 5, "text-anchor": "middle", class: "naaf-tekst" }, g, "–");
        houder.appendChild(s);
    };

    /* opt: { bezet:[bool×10], geen:bool, stroom:bool } — busy outlets on the current level */
    Hefdraaikiezer.prototype.toon = function (niveau, contact, opt) {
        opt = opt || {};
        this.niveau = niveau;
        this.contact = contact;
        const y = yNiveau(niveau);
        const a = rad(hoekVan(Math.min(contact, 11)));
        this.zijArm.setAttribute("y1", y);
        this.zijArm.setAttribute("y2", y);
        this.zijArm.setAttribute("x2", (150 + R * Math.cos(a)).toFixed(1));
        this.zijNaaf.setAttribute("cy", y);
        this.zijPins.forEach((rij, i) => rij.forEach((p, j) => {
            const actief = i + 1 === niveau && j + 1 === contact;
            p.setAttribute("class", "pin" + (i + 1 === niveau ? " rij" : "") + (actief ? (opt.stroom ? " stroom" : " raak") : ""));
        }));
        this.bovenArm.setAttribute("x2", ((RB - 10) * Math.cos(a)).toFixed(1));
        this.bovenArm.setAttribute("y2", ((RB - 10) * Math.sin(a)).toFixed(1));
        this.bovenNiveau.textContent = niveau ? String(niveau % 10) : "–";
        this.bovenPins.forEach((p, j) => {
            let k = j === 10 ? "pin elf" : "pin";
            if (niveau && j < 10 && opt.geen) k += " geen";
            else if (niveau && j < 10 && opt.bezet && opt.bezet[j]) k += " bezet";
            if (j + 1 === contact) k += opt.stroom ? " stroom" : " raak";
            p.setAttribute("class", k);
        });
    };

    Hefdraaikiezer.prototype.flits = function (soort) {
        const m = soort === "hef" ? this.hefMagneet : soort === "draai" ? this.draaiMagneet : null;
        if (!m) return;
        m.classList.remove("aan");
        void m.getBBox();
        m.classList.add("aan");
        clearTimeout(m._t);
        m._t = setTimeout(() => m.classList.remove("aan"), 70);
    };

    root.Hefdraaikiezer = Hefdraaikiezer;
})(window);
