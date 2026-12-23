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

Vanilla HTML/CSS/JS, geen build-stap. Elke pagina is grotendeels zelfstandig (CSS en JS inline), behalve Range Card, Telefooncentrale en Tijdkaart. Geen gedeelde nav of thema zoals op watchcafe.eu. Externe bron: Google Fonts op de meeste pagina's.

| Pad | Rol |
| --- | --- |
| `index.html` | Homepage "Projecten": tegels uit de `PROJECTEN`-array in het script (titel, tekst, url, kleur, hoog, nav). Taal: NL |
| `centrale/` | Telefooncentrale: interactieve uitleg over de analoge (hefdraaikiezer-)centrale. NL |
| `tijdkaart/` | Tijdkaart: zoombare tijdlijn van de oerknal tot nu, met lagen. Eigen `README.md`. NL/EN |
| `rangecard/` | Range Card: ballistiek/holdover-calculator voor luchtdruk. Eigen `README.md` met alle details |
| `domeinen/index.html` + `domeinen.txt` | Domeinnamen te koop: nep-websiteje per domein met verkooptekst en contactformulier. NL/EN |
| `hoofdkwartier/index.html` | Archief: eerdere homepage in spionagestijl (UV-lamp, codewoord) |
| `guust/index.html` | Archief: eerdere homepage in Guust Flater-stijl ("M'enfin!") |
| `img/` | Afbeeldingen voor de archiefpagina's |

Gelinkte externe projecten: wijnkelder.eu en watchcafe.eu (eigen repo).

localStorage-keys:
- `rc.theme`, `rc.view`, `rc.state`: Range Card (alles met prefix `rc.`).
- `crashalot-taal`: taalkeuze, gedeeld door de domeinenpagina en de Tijdkaart.
- `crashalot-toegang`: ontgrendeld-status van het hoofdkwartier.
- `centrale.theme`, `centrale.geluid`: Telefooncentrale (licht/donker, geluid aan/uit).
- `tk.lagen`: Tijdkaart (verborgen lagen).
- `tk.eigen`: Tijdkaart (eigen data / familielaag; blijft lokaal).
- `tk.extra`: Tijdkaart (extra lijsten aan/uit, standaard aan).
- `tk.kaart`: Tijdkaart (wereldkaart open/dicht, verhouding, links/rechts, grenzen, tijdlijn volgt kaart, lijst open/dicht, hele tijdvak).

## Domeinen

- Inhoud staat volledig in `domeinen.txt`; het formaat staat bovenin dat bestand uitgelegd (`[domein]` + `sleutel: waarde`, `-en`-varianten, `sjabloon`, `tonen`, `vorm`, `verwant`).
- Welk domein getoond wordt: `?d=` / `?domein=` in de URL, anders de hostname (voor domeinen die hierheen doorverwijzen).
- `CONFIG` bovenin het script: contactadres `info@crashalot.com`; `formulierAdres` is leeg, dus het formulier opent het mailprogramma van de bezoeker.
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

- Lees eerst `tijdkaart/README.md`. Kernregels:
  - Geen kleur buiten `tijdkaart/theme.css`; `app.css` is alleen layout. Laagkleuren: `--laag-<id>`.
  - `tijd.js` heeft geen DOM-afhankelijkheid.
  - Alleen donker thema (geen lichte variant).
- Taal NL/EN: vaste teksten in `TEKSTEN` (`app.js`), datums in `WORDS` (`tijd.js`), items in `vertaling-en.txt` (sleutel = Nederlandse naam). Nieuw item in `gebeurtenissen.txt` = ook een regel in `vertaling-en.txt`, anders toont de Engelse versie de Nederlandse tekst.
- `lagen.txt`: de lagen, `id | naam | naam-en | gewicht | opties`. Een laag toevoegen = een regel; kleur `--laag-<id>` in `theme.css`, anders een reservekleur.
- `gebeurtenissen.txt`: `start | eind | laag | belang | naam | beschrijving | wikidata | link` (wikidata optioneel, bijv. `Q937`; voedt de Wikipedia-samenvatting in het infopaneel; link optioneel, `k2electronics.nl` of `https://…`, als link in het infopaneel). Datums: jaartal (`-44` = 44 v.Chr.), of `12ka` / `66Ma` / `4.54Ga`; `ca.` = onzeker; `nu` als eind. Lagen: de id's uit `lagen.txt`. Belang 1-5.
- Tegel op de homepage (`PROJECTEN` in `index.html`), status "Prototype", kleur oranje, niet in de nav. Geen link terug naar crashalot.com op de kaart zelf (weggehaald 21 december 2026, op verzoek van Bas).
- Tijdas (21 december 2026): meeschuivend, `log10(t + c)` met `c` uit de linkerrand (`axis()`, `zoomView`, `dragView`, `fitView` in `tijd.js`). Tot 2000 jaar terug vrijwel lineair, wijder logaritmisch; minimap blijft logaritmisch. Bewuste eigenschappen: binnen één scroll-/knijpbeweging blijft het doel vast (anders glijdt een recent punt weg), dubbelklik zoomt door tot het punt weer onder de muis staat, in- en uitzoomen is niet symmetrisch. Proefpagina `tijdkaart/_proef/as.html` (niet gepubliceerd). Knijpen op iPhone getest door Bas: werkt.
- Vergelijken: laag Selectie (`s=` en `c=<categorie>` in de link, veiligheidsgrens 300), kaartje `#vergelijking`, band met duur van de overlap, haaklijnen met de afstand tussen buren die niet overlappen (`drawGaps`). De Selectie-baan krijgt altijd een rij per item en scrolt.
- Scrollen en gebaren (21 december 2026, ontwerp van Bas): elke laag scrolt apart, ook een laag met één zichtbare rij (minimum van 4 rijen weggehaald op verzoek van Bas). Wiel/twee vingers op en neer = laag onder de muis, opzij of Shift = tijd, Ctrl+wiel of knijpen = zoomen; slepen opzij = tijd, op en neer = laag. Richting vast vanaf het begin van de beweging. Schuifbalk rechts in de laag: met de muis breder bij hover en versleepbaar (22 december 2026), niet bij aanraken. Safari-knijpen via `gesture`-events. Getest door Bas in Safari (Mac) en op de iPhone, ook één-vinger-vegen na de fix tegen schokken: werkt.
- Wereldkaart (23 december 2026, indeling A gekozen door Bas): `wereld.js` + `kaart/` (gegenereerd) + `plaatsen.txt` (met de hand, gaat voor Wikidata). Zie "Wereldkaart" in de README. Bij het eerste bezoek dicht; eigen data nooit op de kaart; personen op hun geboorteplaats. De peiljaar-lijn is bewust dun en grijs (`--peillijn`), op verzoek van Bas. Rustiger gemaakt op 23 december 2026 (akkoord Bas op mockup): alleen items rond het peiljaar (knop "Hele tijdvak" voor alles), geen cirkels met getallen, geen tweede kaartje maar de lijst "In deze tijd", één plek voor lijst/info/vergelijking. Generators: `_kaart/mkkaart.py` en `_kandidaten/plaatsen.py`. Grenzen komen uit de GitHub-versie van Cliopatria; de Zenodo-versie mist Wikidata-ID's.
- Categorieën (21 december 2026): `categorieen.txt` (Bas, regels als `P39=Q11696` of `va=People:Explorers`) → `kandidaten.py --categorieen` → `categorie-leden.txt` (gegenereerd, niet met de hand). Pagina vraagt niets aan Wikidata. Te vinden via zoeken en "Hoort bij" in het infopaneel; meer dan 300 leden (veiligheidsgrens): belang, dan taalversies. Beroepen via Vital articles, niet P106 (ruis).
- Infopaneel en vergelijkingskaartje: versleepbaar aan de kop (vaste kop en knoppen, midden scrolt), op ≤ 700 px alleen verticaal; plek niet bewaard.

## Open punten

- [ ] De root-`README.md` is vrijwel leeg.
- [ ] Tijdkaart: data aanvullen. Kandidatenscript `tijdkaart/_kandidaten/kandidaten.py`. Twee routes: controlelijst (Bas vinkt aan, Claude neemt met de hand over in `gebeurtenissen.txt`) of `--extra`: automatische lijst in `tijdkaart/extra/`, los van de eigen data, in één keer uit te zetten via `extra/bronnen.txt` of de chip. Het script schrijft nooit in `gebeurtenissen.txt` (wens van Bas). Extra lijsten: History en People (19 december 2026); Nederlandse kopjes van niveau 5 Politicians and leaders (`--niveau 5 --sectie Netherlands`, 21 december; o.a. Willem III der Nederlanden, die niet op niveau 4 staat); Technology, Physical sciences (zonder astronomie en scheikunde), Philosophy and religion, Arts-muziek en Arts-rest (20 december). Astronomie en scheikunde zijn gemaakt maar staan uit in `bronnen.txt` (ontdekkingsjaren, elementen met belang 3). Uitgesloten items na controle toch toestaan via `_kandidaten/toestaan.tsv`; ruis voorgoed weg via `_kandidaten/weglaten.tsv` + `kandidaten.py --opschonen` (gaat voor toestaan). Voorrang blijft zoals gebouwd: eerst belang, bij gelijk belang gaat een eigen item voor een extra item (extra's hoogstens 3). Een extra item met 3 mag dus een eigen item met 2 verdringen; besluit van Bas, 20 december 2026.
- [ ] Tijdkaart: wereldkaart (gebouwd 23 december 2026): Bas kijkt nog na in Safari en op de iPhone, en loopt `_kandidaten/controle-plekken.txt` en `plaatsen.txt` door (met de hand ingevuld door Claude, niet nagekeken). Later mogelijk: kustlijnen uit de ijstijd. De mockup staat nog in `tijdkaart/_proef/wereldkaart.html`; de data ervan (`wereld-data.json`) staat alleen lokaal, niet in de repo.
- [ ] Tijdkaart: familielaag werkt lokaal (GEDCOM uit Gramps of txt, `tk.eigen`, test met `_voorbeeld/simpsons.ged`). Wacht op de echte GEDCOM van Bas' broer. Later eventueel versleuteld in de repo. Nooit Wikipedia-opvragingen voor eigen items.
- [ ] Tijdkaart: Wikidata-ID's zijn ingevuld (18 december 2026); nog na te kijken door Bas. Leeg: Eerste sterren, Atlantische Oceaan opent, K2 Electronics. IJzerbewerking = Q964257 (laagoven), 19 december.
- [ ] Telefooncentrale: de KPN-bron (Haarlem 1925) gaf een 403 bij automatisch ophalen en is niet zelf nagelezen.
