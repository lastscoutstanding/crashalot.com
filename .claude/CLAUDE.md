# crashalot.com

Persoonlijke projectensite van Bas (CrashALot): een tegelpagina met links naar webapps, plus losse tools en pagina's.
Repo: github.com/lastscoutstanding/crashalot.com, gehost op GitHub Pages (crashalot.com, via `CNAME`).
Stand: 1 oktober 2026, opgezet vanuit een Claude Code-sessie in watchcafe.eu.

## Werkwijze in Claude Code

- Werk direct in deze lokale repo. Begin een taak met `git pull`; Bas past vaak zelf bestanden aan via GitHub (o.a. `domeinen.txt`).
- Eén logische wijziging = één commit. Push pas na akkoord van Bas: de site staat live.
- Testen via `python3 -m http.server 8000`. `domeinen.txt` en `pellets.txt` worden met `fetch` geladen en werken niet via `file://`.
- Werk dit bestand bij na elke grotere wijziging, vooral de secties per onderdeel en "Open punten".

## Architectuur

Vanilla HTML/CSS/JS, geen build-stap. Elke pagina is grotendeels zelfstandig (CSS en JS inline), behalve Range Card en Telefooncentrale. Geen gedeelde nav of thema zoals op watchcafe.eu. Externe bron: Google Fonts op de meeste pagina's.

| Pad | Rol |
| --- | --- |
| `index.html` | Homepage "Projecten": tegels uit de `PROJECTEN`-array in het script (titel, tekst, url, kleur, hoog, nav). Taal: NL |
| `centrale/` | Telefooncentrale: interactieve uitleg over de analoge (hefdraaikiezer-)centrale. NL |
| `tijdkaart/` | Doorstuurpagina naar timescope.eu (eigen repo) |
| `flowerpower/` | Flowerpower: opdrachtenroller voor een LEGO-spelletjesavond. Opdrachten en spelregels (NL, met `en`-regel eronder) en kansen staan in `opdrachten.txt` (formaat bovenin dat bestand); `index.html` bevat een kopie als reserve. Versie 2: bouwen mag altijd, 2 dobbelstenen, stoppen bij de helft van de bloemen. Aantallen instelbaar via `?spelers=&steentjes=&bloemen=` (beginwaarden in het tekstbestand). Vaste UI-teksten in `T` in het script; taal ook via `?taal=`. De lijst met alle opdrachten is verborgen: licht/donker-knop 5 s ingedrukt houden. Bloemen zijn eigen SVG-symbolen (`#tuin`), kaart en knop zijn bouwstenen met noppen. Tegel op de homepage, niet in de nav. NL/EN |
| `flowerpower/v1/` | Archief: Flowerpower zoals gespeeld op 28 december 2026 (3 dobbelstenen, bouwen op tijd) |
| `bloemenspel/` | Doorstuurpagina naar `flowerpower/` (oude naam) |
| `rangecard/` | Range Card: ballistiek/holdover-calculator voor luchtdruk. Eigen `README.md` met alle details |
| `domeinen/index.html` + `domeinen.txt` | Domeinnamen te koop: nep-websiteje per domein met verkooptekst en contactformulier. NL/EN |
| `hoofdkwartier/index.html` | Archief: eerdere homepage in spionagestijl (UV-lamp, codewoord) |
| `guust/index.html` | Archief: eerdere homepage in Guust Flater-stijl ("M'enfin!") |
| `img/` | Afbeeldingen voor de archiefpagina's |

Gelinkte externe projecten: wijnkelder.eu, watchcafe.eu en timescope.eu (eigen repo).

localStorage-keys:
- `rc.theme`, `rc.view`, `rc.state`: Range Card (alles met prefix `rc.`).
- `crashalot-taal`: taalkeuze van de domeinenpagina.
- `crashalot-toegang`: ontgrendeld-status van het hoofdkwartier.
- `flowerpower-thema`, `flowerpower-taal`: licht/donker en taalkeuze van Flowerpower.
- `centrale.theme`, `centrale.geluid`: Telefooncentrale (licht/donker, geluid aan/uit).

## Domeinen

- Inhoud staat volledig in `domeinen.txt`; het formaat staat bovenin dat bestand uitgelegd (`[domein]` + `sleutel: waarde`, `-en`-varianten, `sjabloon`, `tonen`, `vorm`, `verwant`).
- Welk domein getoond wordt: `?d=` / `?domein=` in de URL, anders de hostname (voor domeinen die hierheen doorverwijzen).
- `CONFIG` bovenin het script: contactadres `info@crashalot.com`; `formulierAdres` is leeg, dus het formulier opent het mailprogramma van de bezoeker.
- `CONFIG.uitgebreidFormulier` staat bewust op `false`: de pagina vraagt alleen om interesse (één mailknop). Op `true` komt het volledige formulier met koop/huur/termijnen terug; `vorm` in `domeinen.txt` telt alleen dan mee.
- Het uitgelichte domein staat in een licht kader: 36% van de `kleur` uit `domeinen.txt`, gemengd met wit (`--accent`). De domeinnaam schaalt mee met zijn lengte (`--n`).
- Vaste UI-teksten NL/EN staan in `TEKSTEN` in het script; taal ook via `?taal=`.

## Range Card

- Lees eerst `rangecard/README.md`. Kernregels daaruit:
  - Geen kleur buiten `rangecard/theme.css`; `app.css` is alleen layout.
  - `ballistics.js` en `reticle.js` hebben geen DOM-afhankelijkheid.
  - Thema's `field` (standaard) en `night`; anti-flash-snippet bovenin `<head>`.
  - Geen merkreticles, bewust. Geen service worker zolang de bestanden nog vaak veranderen.
- `pellets.txt` is de pelletbibliotheek: één pellet per regel, velden gescheiden door `|`, `#` voor commentaar. Een pellet toevoegen = een regel toevoegen, geen codewijziging. Het formaat en de `quality`-waarden (`meas`/`est`/`none`) staan bovenin het bestand.
- `check.html` is een validatiepagina, niet gelinkt vanuit de app.
- UI in het Engels.

## Telefooncentrale

- Bestanden in `centrale/`: `index.html` (alle teksten), `theme.css` (alle kleuren, licht/donker), `app.css` (alleen layout), `audio.js` (Web Audio, geen DOM), `centrale.js` (model van de centrale, geen DOM), `toestel.js` (kiesschijf + scoop), `kiezer.js` (hefdraaikiezer-tekening), `ui.js` (koppelt alles).
- `telefoonboek.txt`: één abonnee per regel, `nummer | naam | gedrag | wat ze zeggen`; gedrag `neemt-op`, `bezet`, `neemt-niet-op`, `eigen`. Alleen nummers 2xxx en 3xxx kunnen bestaan (bedrade niveaus van de 1e groepskiezer, `BEDRADE_DUIZENDTALLEN` in `centrale.js`). Eigen nummer: 2417.
- Kiesschijf: gat i rust op -20-30·i graden, aanslag op 45; terug met 300°/s geeft 10 pulsen/s (60/40 ms). Pulsen = floor((draaihoek-35)/30).
- Tijdlijn-feiten met bronnen in de footer (KPN, telefoonmuseum.com, Computable). Haarlem 1925 (KPN) en Amsterdam-Zuid 1911 (telefoonmuseum) staan er bewust allebei, met de vermelding dat bronnen verschillen.

## Tijdkaart

- Op 23 december 2026 verhuisd naar een eigen repo en domein: `/Users/familiekrom/Websites/timescope.eu`, timescope.eu. Alle notities staan daar.
- `tijdkaart/index.html` is alleen nog een doorstuurpagina die `?` en `#` meeneemt, zodat oude links blijven werken. Niet weghalen.
- Tegel op de homepage (`PROJECTEN` in `index.html`), status "Prototype", kleur oranje, niet in de nav.

## Open punten

- [ ] De root-`README.md` is vrijwel leeg.
- [ ] Telefooncentrale: de KPN-bron (Haarlem 1925) gaf een 403 bij automatisch ophalen en is niet zelf nagelezen.
