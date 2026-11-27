/* =========================================================
   toestel.js — the bakelite rotary phone (SVG) and the loop
   current "oscilloscope" (canvas).

   Dial geometry (degrees, SVG coordinates, clockwise positive):
   hole i (digit 1..9,0 → i = 0..9) rests at -20 - 30·i, the finger
   stop is at 45. Bringing hole i to the stop takes 65 + 30·i degrees.
   On the way back the dial turns at 300°/s and breaks the loop once
   per 30°: 10 pulses per second, 60 ms open, 40 ms closed.
   Released early → fewer pulses: floor((rotation - 35) / 30).
   ========================================================= */
(function (root) {
    "use strict";

    const NS = "http://www.w3.org/2000/svg";
    const CIJFERS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
    const GAT_R = 58;
    const AANSLAG = 45;
    const TERUG_SNELHEID = 300; // degrees per second → 10 pulses/s
    const OPDRAAI_SNELHEID = 520;
    const PULS_OPEN = 60;
    const PULS_PERIODE = 100;

    const gatHoek = (i) => -20 - 30 * i;
    const maxDraai = (i) => 65 + 30 * i;
    const pulsenBij = (rot) => Math.max(0, Math.min(10, Math.floor((rot - 35) / 30)));
    const rad = (g) => (g * Math.PI) / 180;
    const wrap = (g) => ((((g + 180) % 360) + 360) % 360) - 180;
    const slaap = (ms) => new Promise((r) => setTimeout(r, ms));

    function svgEl(naam, attrs, ouder) {
        const el = document.createElementNS(NS, naam);
        for (const k in attrs) el.setAttribute(k, attrs[k]);
        if (ouder) ouder.appendChild(el);
        return el;
    }

    /* ---------------- Phone ---------------- */
    function Toestel(houder, opt) {
        this.opt = opt || {};
        this.op = false;        // handset lifted
        this.rot = 0;
        this.bezig = false;     // dial off normal (winding or returning)
        this.sleep = null;
        this.kiesToken = 0;
        this.bouw(houder);
    }

    Toestel.prototype.bouw = function (houder) {
        const svg = svgEl("svg", {
            viewBox: "0 -40 400 420", class: "toestel-svg", role: "img",
            "aria-label": "Bakelieten kiesschijftelefoon. Klik op de hoorn om op te nemen; draai de kiesschijf met de klok mee tot de aanslag."
        });
        svg.innerHTML = `
          <defs>
            <radialGradient id="tGlans" cx="35%" cy="22%" r="85%">
              <stop offset="0" stop-color="var(--bakeliet-glans)"/>
              <stop offset=".55" stop-color="var(--bakeliet)"/>
            </radialGradient>
            <radialGradient id="tSchijf" cx="40%" cy="30%" r="75%">
              <stop offset="0" stop-color="#3b3530"/>
              <stop offset="1" stop-color="#0c0b0a"/>
            </radialGradient>
          </defs>
          <path class="snoer" d="M318 300 C 372 296, 392 336, 360 366" fill="none" stroke="var(--bakeliet)" stroke-width="5"/>
          <ellipse cx="200" cy="356" rx="150" ry="12" class="toestel-schaduw"/>
          <path d="M70 330 L110 140 Q120 110 150 108 L250 108 Q280 110 290 140 L330 330 Q332 350 310 350 L90 350 Q68 350 70 330Z" fill="url(#tGlans)" class="toestel-rand"/>
          <path d="M118 122 L108 90 M282 122 L292 90" stroke="var(--bakeliet)" stroke-width="12" stroke-linecap="round"/>
          <g class="haak-knop" transform="translate(200 104)"><rect x="-26" y="-6" width="52" height="8" rx="3" fill="var(--bakeliet-glans)"/></g>
          <g class="hoorn" tabindex="-1">
            <path class="toestel-rand" d="M60 78 Q60 50 95 52 L305 52 Q340 50 340 78 L340 88 Q340 100 325 100 L290 100 Q278 100 274 88 L268 74 L132 74 L126 88 Q122 100 110 100 L75 100 Q60 100 60 88Z" fill="url(#tGlans)"/>
            <ellipse cx="96" cy="92" rx="30" ry="9" fill="var(--bakeliet)"/>
            <ellipse cx="304" cy="92" rx="30" ry="9" fill="var(--bakeliet)"/>
          </g>
          <g class="schijf" transform="translate(200 245)">
            <circle r="92" fill="url(#tSchijf)" stroke="#000" stroke-width="2"/>
            <circle r="74" fill="var(--cijferring)"/>
            <g class="cijfers"></g>
            <g class="wiel"></g>
            <circle r="38" fill="var(--cijferring)" stroke="var(--bakeliet)" stroke-width="3"/>
            <text y="-6" text-anchor="middle" class="schijf-tekst klein">TOESTEL</text>
            <text y="14" text-anchor="middle" class="schijf-tekst groot">2417</text>
            <path class="aanslag" d="M50 50 L68 68" stroke="var(--messing)" stroke-width="6" stroke-linecap="round" transform="rotate(4)"/>
          </g>`;
        houder.appendChild(svg);
        this.svg = svg;
        this.hoorn = svg.querySelector(".hoorn");
        this.schijf = svg.querySelector(".schijf");
        this.wiel = svg.querySelector(".wiel");

        const cijfers = svg.querySelector(".cijfers");
        CIJFERS.forEach((c, i) => {
            const a = rad(gatHoek(i));
            const t = svgEl("text", { x: Math.cos(a) * GAT_R, y: Math.sin(a) * GAT_R + 5, "text-anchor": "middle", class: "schijf-cijfer" }, cijfers);
            t.textContent = c;
        });

        // Finger wheel: a black disc with ten holes (even-odd fill)
        let d = "M-84 0a84 84 0 1 0 168 0a84 84 0 1 0 -168 0Z";
        CIJFERS.forEach((c, i) => {
            const a = rad(gatHoek(i));
            const x = Math.cos(a) * GAT_R, y = Math.sin(a) * GAT_R;
            d += `M${(x - 14).toFixed(2)} ${y.toFixed(2)}a14 14 0 1 1 28 0a14 14 0 1 1 -28 0Z`;
        });
        d += "M-40 0a40 40 0 1 1 80 0a40 40 0 1 1 -80 0Z";
        svgEl("path", { d, "fill-rule": "evenodd", class: "wiel-schijf" }, this.wiel);
        svgEl("circle", { r: 84, fill: "none", stroke: "#ffffff18", "stroke-width": 1 }, this.wiel);

        // Hook: click the handset or the cradle
        const wissel = (e) => { e.preventDefault(); this.zetHaak(!this.op); };
        this.hoorn.addEventListener("click", wissel);
        svg.querySelector(".haak-knop").addEventListener("click", wissel);

        // Dial interaction
        this.wiel.addEventListener("pointerdown", (e) => this.vingerIn(e));
        svg.addEventListener("pointermove", (e) => this.vingerBeweeg(e));
        svg.addEventListener("pointerup", (e) => this.vingerUit(e));
        svg.addEventListener("pointercancel", (e) => this.vingerUit(e));
    };

    Toestel.prototype.punt = function (e) {
        const p = this.svg.createSVGPoint();
        p.x = e.clientX; p.y = e.clientY;
        const q = p.matrixTransform(this.schijf.getScreenCTM().inverse());
        return { x: q.x, y: q.y, hoek: (Math.atan2(q.y, q.x) * 180) / Math.PI, r: Math.hypot(q.x, q.y) };
    };

    Toestel.prototype.vingerIn = function (e) {
        if (this.bezig) return;
        const p = this.punt(e);
        if (p.r < 38 || p.r > 80) return;
        let gat = -1, beste = 99;
        CIJFERS.forEach((c, i) => {
            const v = Math.abs(wrap(p.hoek - gatHoek(i)));
            if (v < beste) { beste = v; gat = i; }
        });
        if (beste > 17) return;
        e.preventDefault();
        try { this.svg.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
        this.kiesToken++; // manual dialing interrupts automatic dialing
        this.sleep = { gat, vorige: p.hoek, som: 0, x: e.clientX, y: e.clientY, bewogen: false };
        this.bezig = true;
        this.svg.classList.add("draaien");
    };

    Toestel.prototype.vingerBeweeg = function (e) {
        const s = this.sleep;
        if (!s) return;
        const p = this.punt(e);
        s.som += wrap(p.hoek - s.vorige);
        s.vorige = p.hoek;
        if (Math.hypot(e.clientX - s.x, e.clientY - s.y) > 5) s.bewogen = true;
        this.zetRot(Math.max(0, Math.min(maxDraai(s.gat), s.som)));
    };

    Toestel.prototype.vingerUit = function () {
        const s = this.sleep;
        if (!s) return;
        this.sleep = null;
        this.svg.classList.remove("draaien");
        if (!s.bewogen && this.rot < 8) {
            // A tap on a digit dials it automatically
            this.bezig = false;
            this.kies(CIJFERS[s.gat]);
            return;
        }
        this.laatLos(s.gat);
    };

    Toestel.prototype.zetRot = function (r) {
        this.rot = r;
        this.wiel.setAttribute("transform", `rotate(${r.toFixed(2)})`);
    };

    /* Release: the spring turns the dial back and the pulse contacts open the loop. */
    Toestel.prototype.laatLos = function (gat) {
        const start = this.rot;
        const pulsen = pulsenBij(start);
        const bedoeld = gat + 1;
        this.bezig = true;
        const t0 = performance.now();
        const duur = (start / TERUG_SNELHEID) * 1000;
        for (let k = 0; k < pulsen; k++) {
            setTimeout(() => this.puls(true, k + 1), k * PULS_PERIODE);
            setTimeout(() => this.puls(false, k + 1), k * PULS_PERIODE + PULS_OPEN);
        }
        return new Promise((klaar) => {
            const stap = (nu) => {
                const r = Math.max(0, start - ((nu - t0) / 1000) * TERUG_SNELHEID);
                this.zetRot(r);
                if (r > 0) return requestAnimationFrame(stap);
                this.bezig = false;
                if (this.opt.onEindeReeks) this.opt.onEindeReeks(pulsen, bedoeld);
                klaar(pulsen);
            };
            requestAnimationFrame(stap);
        });
    };

    Toestel.prototype.puls = function (open, n) {
        if (open) {
            if (this.opt.onPuls) this.opt.onPuls(n, this.op);
            if (root.Geluid) root.Geluid.klik("puls");
        } else if (root.Geluid) {
            root.Geluid.klik("relais");
        }
        if (this.opt.onLus) this.opt.onLus(this.op && !open);
    };

    /* Automatic dialing of one digit: wind up to the stop, then release. */
    Toestel.prototype.kies = function (cijfer) {
        if (this.bezig) return Promise.resolve(0);
        const gat = CIJFERS.indexOf(String(cijfer));
        if (gat < 0) return Promise.resolve(0);
        this.bezig = true;
        const doel = maxDraai(gat);
        const t0 = performance.now();
        return new Promise((klaar) => {
            const stap = (nu) => {
                const r = Math.min(doel, ((nu - t0) / 1000) * OPDRAAI_SNELHEID);
                this.zetRot(r);
                if (r < doel) return requestAnimationFrame(stap);
                setTimeout(() => this.laatLos(gat).then(klaar), 90);
            };
            requestAnimationFrame(stap);
        });
    };

    /* Dial a whole number; lifts the handset first if needed. */
    Toestel.prototype.kiesNummer = async function (nummer) {
        const token = ++this.kiesToken;
        while (this.bezig) await slaap(50);
        if (!this.op) {
            this.zetHaak(true);
            await slaap(1100);
        }
        for (const c of String(nummer)) {
            if (token !== this.kiesToken || !this.op) return;
            await this.kies(c);
            await slaap(380);
        }
    };

    Toestel.prototype.zetHaak = function (op) {
        if (op === this.op) return;
        this.op = op;
        if (!op) this.kiesToken++;
        this.svg.classList.toggle("opgenomen", op);
        if (root.Geluid) root.Geluid.klik("relais");
        if (this.opt.onLus) this.opt.onLus(op);
        if (this.opt.onHaak) this.opt.onHaak(op);
    };

    /* ---------------- Oscilloscope ---------------- */
    function Scoop(canvas, opt) {
        this.canvas = canvas;
        this.ctx = canvas.getContext("2d");
        this.venster = (opt && opt.venster) || 4000;
        this.overgangen = [{ t: performance.now() - 10000, v: 0 }];
        this.spraak = false;
        this.zichtbaar = true;
        this.kleuren();
        if ("IntersectionObserver" in root) {
            new IntersectionObserver((e) => { this.zichtbaar = e[0].isIntersecting; }).observe(canvas);
        }
        const teken = () => { if (this.zichtbaar) this.teken(); requestAnimationFrame(teken); };
        requestAnimationFrame(teken);
    }

    Scoop.prototype.kleuren = function () {
        const s = getComputedStyle(document.documentElement);
        this.kleurSpoor = s.getPropertyValue("--scherm-spoor").trim() || "#6fe09a";
        this.kleurRaster = s.getPropertyValue("--scherm-raster").trim() || "#1f3328";
    };

    Scoop.prototype.zet = function (v) {
        const nu = performance.now();
        const laatste = this.overgangen[this.overgangen.length - 1];
        if (laatste.v === v) return;
        this.overgangen.push({ t: nu, v });
        const grens = nu - this.venster - 1000;
        while (this.overgangen.length > 2 && this.overgangen[1].t < grens) this.overgangen.shift();
    };

    Scoop.prototype.teken = function () {
        const c = this.canvas, ctx = this.ctx;
        const dpr = root.devicePixelRatio || 1;
        const w = c.clientWidth, h = c.clientHeight;
        if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
            c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        ctx.strokeStyle = this.kleurRaster;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x <= w; x += w / 8) { ctx.moveTo(Math.round(x) + 0.5, 0); ctx.lineTo(Math.round(x) + 0.5, h); }
        for (let y = 0; y <= h; y += h / 4) { ctx.moveTo(0, Math.round(y) + 0.5); ctx.lineTo(w, Math.round(y) + 0.5); }
        ctx.stroke();

        const nu = performance.now();
        const t0 = nu - this.venster;
        const yv = (v) => (v ? h * 0.22 : h * 0.82);
        const xt = (t) => ((t - t0) / this.venster) * w;
        ctx.strokeStyle = this.kleurSpoor;
        ctx.lineWidth = 2;
        ctx.shadowColor = this.kleurSpoor;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        let v = 0;
        for (const o of this.overgangen) if (o.t <= t0) v = o.v;
        ctx.moveTo(0, yv(v));
        const segment = (xa, xb, v) => {
            if (!(v && this.spraak)) { ctx.lineTo(xb, yv(v)); return; }
            // speech: small wiggles on top of the DC loop current
            for (let x = xa; x <= xb; x += 3) {
                const tt = t0 + (x / w) * this.venster;
                const a = Math.sin(tt / 23) * Math.sin(tt / 170) * 6 + Math.sin(tt / 7.3) * 2;
                ctx.lineTo(x, yv(v) + a);
            }
        };
        let xVorig = 0;
        for (const o of this.overgangen) {
            if (o.t <= t0) continue;
            const x = xt(o.t);
            segment(xVorig, x, v);
            v = o.v;
            ctx.lineTo(x, yv(v));
            xVorig = x;
        }
        segment(xVorig, w, v);
        ctx.stroke();
        ctx.shadowBlur = 0;
    };

    root.Toestel = Toestel;
    root.Scoop = Scoop;
    root.Toestel.pulsenBij = pulsenBij;
})(window);
