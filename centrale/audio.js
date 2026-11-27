/* =========================================================
   audio.js — all sounds via Web Audio. No DOM.
   Two channels: "lijn" (what you hear in the handset, follows the
   exchange) and "demo" (listen buttons in the signals section).
   ========================================================= */
(function (root) {
    "use strict";

    let ctx = null;
    let master = null;
    let aan = true;
    const kanalen = { lijn: null, demo: null };

    function start() {
        if (!ctx) {
            const AC = root.AudioContext || root.webkitAudioContext;
            if (!AC) return null;
            ctx = new AC();
            master = ctx.createGain();
            master.gain.value = aan ? 0.5 : 0;
            master.connect(ctx.destination);
        }
        if (ctx.state === "suspended") ctx.resume();
        return ctx;
    }

    function zetAan(v) {
        aan = !!v;
        if (master) master.gain.setTargetAtTime(aan ? 0.5 : 0, ctx.currentTime, 0.02);
    }

    /* A short noise burst through a band-pass filter: relay/selector clicks. */
    let ruisBuffer = null;
    function ruis() {
        if (!ruisBuffer) {
            ruisBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
            const d = ruisBuffer.getChannelData(0);
            for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        }
        return ruisBuffer;
    }

    const KLIKKEN = {
        puls: { freq: 2600, q: 1.2, duur: 0.012, vol: 0.25 },   // dial contacts in the handset
        hef: { freq: 900, q: 2, duur: 0.035, vol: 0.55 },       // lifting magnet: heavy clack
        draai: { freq: 1500, q: 2.5, duur: 0.025, vol: 0.45 },  // rotary magnet
        val: { freq: 600, q: 1, duur: 0.09, vol: 0.5 },         // release: rattle
        relais: { freq: 3200, q: 3, duur: 0.008, vol: 0.3 }
    };

    function klik(soort, wanneer) {
        if (!start()) return;
        const k = KLIKKEN[soort] || KLIKKEN.relais;
        const t = wanneer || ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = ruis();
        src.playbackRate.value = 0.8 + Math.random() * 0.4;
        const f = ctx.createBiquadFilter();
        f.type = "bandpass";
        f.frequency.value = k.freq * (0.9 + Math.random() * 0.2);
        f.Q.value = k.q;
        const g = ctx.createGain();
        g.gain.setValueAtTime(k.vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + k.duur);
        src.connect(f).connect(g).connect(master);
        src.start(t);
        src.stop(t + k.duur + 0.02);
    }

    /* Release rattle: a quick series of clicks */
    function ratel() {
        if (!start()) return;
        const t = ctx.currentTime;
        for (let i = 0; i < 7; i++) klik(i < 6 ? "draai" : "val", t + i * 0.022);
    }

    /* ---------- tones ---------- */
    // pattern: list of [on seconds, off seconds]; null = continuous
    const TONEN = {
        kiestoon: { freq: [425], patroon: null },
        bezettoon: { freq: [425], patroon: [[0.5, 0.5]] },
        beltoon: { freq: [425], patroon: [[1, 4]] },
        onbekend: { freq: [950, 1400, 1800], volgorde: true, patroon: [[0.33, 0], [0.33, 0], [0.33, 1]] }
    };

    function stopKanaal(naam) {
        const k = kanalen[naam];
        if (!k) return;
        kanalen[naam] = null;
        const t = ctx.currentTime;
        k.gain.gain.cancelScheduledValues(t);
        k.gain.gain.setTargetAtTime(0, t, 0.01);
        k.stop.forEach((s) => { try { s.stop(t + 0.1); } catch (e) {} });
        clearTimeout(k.timer);
    }

    /* Schedules a tone pattern ahead in chunks so it can run for minutes. */
    function speelToon(kanaal, naam, volume) {
        if (!start()) return;
        stopKanaal(kanaal);
        const def = TONEN[naam];
        if (!def) return;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        gain.connect(master);
        const k = { gain, stop: [], timer: null };
        kanalen[kanaal] = k;
        const vol = volume || 0.18;

        if (def.volgorde) {
            // Three ascending tones, then silence: one oscillator retuned per step
            const osc = ctx.createOscillator();
            osc.type = "sine";
            osc.connect(gain);
            osc.start();
            k.stop.push(osc);
            let t = ctx.currentTime + 0.02;
            const plan = () => {
                while (t < ctx.currentTime + 6) {
                    def.patroon.forEach(([aanT, uitT], i) => {
                        osc.frequency.setValueAtTime(def.freq[i], t);
                        gain.gain.setValueAtTime(vol, t);
                        gain.gain.setValueAtTime(0, t + aanT);
                        t += aanT + uitT;
                    });
                }
                k.timer = setTimeout(plan, 3000);
            };
            plan();
            return;
        }

        def.freq.forEach((f) => {
            const osc = ctx.createOscillator();
            osc.type = "sine";
            osc.frequency.value = f;
            osc.connect(gain);
            osc.start();
            k.stop.push(osc);
        });
        if (!def.patroon) {
            gain.gain.setTargetAtTime(vol, ctx.currentTime, 0.01);
            return;
        }
        let t = ctx.currentTime + 0.02;
        const plan = () => {
            while (t < ctx.currentTime + 12) {
                def.patroon.forEach(([aanT, uitT]) => {
                    gain.gain.setTargetAtTime(vol, t, 0.004);
                    gain.gain.setTargetAtTime(0, t + aanT, 0.004);
                    t += aanT + uitT;
                });
            }
            k.timer = setTimeout(plan, 5000);
        };
        plan();
    }

    /* ---------- the bell: hammer at 25 Hz between two gongs ---------- */
    function maakBel(kanaal, patroon) {
        if (!start()) return;
        stopKanaal(kanaal);
        const gain = ctx.createGain();
        gain.gain.value = 0;
        gain.connect(master);
        const k = { gain, stop: [], timer: null };
        kanalen[kanaal] = k;

        // Inharmonic partials of a small steel gong
        const partials = [[1180, 0.5], [1730, 0.3], [2890, 0.15], [3550, 0.08]];
        const strike = ctx.createGain();
        strike.gain.value = 0;
        partials.forEach(([f, a]) => {
            const o = ctx.createOscillator();
            o.frequency.value = f;
            const g = ctx.createGain();
            g.gain.value = a;
            o.connect(g).connect(strike);
            o.start();
            k.stop.push(o);
        });
        strike.connect(gain);

        // Hammer: 25 Hz → a strike every 40 ms with a fast decay
        let t = ctx.currentTime + 0.02;
        const plan = () => {
            while (t < ctx.currentTime + 12) {
                patroon.forEach(([aanT, uitT]) => {
                    gain.gain.setValueAtTime(0.35, t);
                    gain.gain.setValueAtTime(0, t + aanT);
                    for (let s = t; s < t + aanT; s += 0.04) {
                        strike.gain.setValueAtTime(1, s);
                        strike.gain.exponentialRampToValueAtTime(0.05, s + 0.038);
                    }
                    t += aanT + uitT;
                });
            }
            k.timer = setTimeout(plan, 5000);
        };
        plan();
    }

    /* 25 Hz ringing current itself, made audible with a few harmonics */
    function brom(kanaal) {
        if (!start()) return;
        stopKanaal(kanaal);
        const gain = ctx.createGain();
        gain.gain.value = 0;
        gain.connect(master);
        const k = { gain, stop: [], timer: null };
        kanalen[kanaal] = k;
        [[25, 1], [50, 0.5], [75, 0.35], [125, 0.15]].forEach(([f, a]) => {
            const o = ctx.createOscillator();
            o.frequency.value = f;
            const g = ctx.createGain();
            g.gain.value = a;
            o.connect(g).connect(gain);
            o.start();
            k.stop.push(o);
        });
        gain.gain.setTargetAtTime(0.5, ctx.currentTime, 0.05);
    }

    /* Dial pulses: n pulses at 10/s, click on every break and make */
    function pulsreeks(n) {
        if (!start()) return;
        const t0 = ctx.currentTime + 0.05;
        for (let i = 0; i < n; i++) {
            klik("puls", t0 + i * 0.1);
            klik("relais", t0 + i * 0.1 + 0.06);
        }
        return n * 0.1;
    }

    root.Geluid = {
        start,
        zetAan,
        isAan: () => aan,
        klik,
        ratel,
        pulsreeks,
        lijn(naam) { if (!start()) return; if (naam) speelToon("lijn", naam); else stopKanaal("lijn"); },
        demo(naam) {
            if (!start()) return;
            if (!naam) return stopKanaal("demo");
            if (naam === "bel") return maakBel("demo", [[1, 4]]);
            if (naam === "brom") return brom("demo");
            speelToon("demo", naam);
        },
        bel(aanUit) { if (!start()) return; if (aanUit) maakBel("bel", [[1, 4]]); else stopKanaal("bel"); }
    };
    kanalen.bel = null;
})(typeof window !== "undefined" ? window : globalThis);
