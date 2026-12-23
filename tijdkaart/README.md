# Tijdkaart

Zoom door de geschiedenis van alles, van de oerknal tot nu, zoals je door een kaart zoomt.
Live op crashalot.com/tijdkaart/. Vanilla HTML/CSS/JS, geen build-stap.
Overzicht in gewone taal (wie doet wat, hoe items gekozen worden): `OVERZICHT.md`.

## Bestanden

| Bestand | Rol |
| --- | --- |
| `index.html` | Structuur; vaste teksten krijgen hun tekst uit `TEKSTEN` in `app.js` (via `data-t`) |
| `theme.css` | Alle kleuren, ook de laagkleuren die het canvas gebruikt (`--laag-<id>`) |
| `app.css` | Alleen layout |
| `tijd.js` | Tijdmodel zonder DOM: datums parsen, as-ticks, opmaak per taal (`WORDS`, `setLang`) |
| `app.js` | Canvas tekenen, zoomen/schuiven, zoeken, infopaneel, minimap |
| `wereld.js` | De wereldkaart: tekenen, bediening en data van de kaart. Tijd, items en teksten krijgt hij van `app.js` (`host`) |
| `plaatsen.txt` | Plekken op de kaart, met de hand. Gaat altijd voor Wikidata. Formaat bovenin het bestand |
| `kaart/` | Gegenereerde kaartdata (kust, grenzen, oude kustlijnen, plekken). Niet met de hand bewerken |
| `lagen.txt` | De lagen (swimlanes): volgorde, naam NL/EN, gewicht, opties. Formaat bovenin het bestand |
| `vertaling-en.txt` | Engelse namen en beschrijvingen per item (`naam | name | description`) |
| `gebeurtenissen.txt` | De data. Wordt met `fetch` geladen, dus testen via `python3 -m http.server` |
| `categorieen.txt` | Categorieën (groepen om te vergelijken): `naam | naam-en | regel | +Q/-Q`. Uitleg bovenin het bestand |
| `categorie-leden.txt` | Gegenereerd door `kandidaten.py --categorieen`: de Wikidata-ID's van de leden per categorie |

## Hoe het werkt

- Intern is elk moment `t` = jaren geleden, opgeslagen als `u = log10(t)`; het beeld is `{a, b}` in u.
- Meeschuivende tijdas (`axis()` in `tijd.js`): op het scherm staat `log10(t + c)`, met `c` afhankelijk van
  de linkerrand `tL`. Tot 2000 jaar terug (`LIN_T0`) is `c = 10·tL`, dus vrijwel lineair: 1946–nu is dan echt
  ruim twee keer zo breed als 1926–1962. Verder terug krimpt `c` snel (`∝ tL^-1,5`), zodat brede beelden
  logaritmisch blijven zoals vroeger (elke stap naar rechts tien keer dichter bij nu). De minimap blijft
  zuiver logaritmisch. Proefpagina met de oude en nieuwe as onder elkaar: `_proef/as.html` (niet gepubliceerd).
- Zoomen (`zoomView`): vergroten op de huidige as rond het punt onder de muis, daarna `c` laten meeschuiven.
  Binnen één scroll- of knijpbeweging blijft het doel vast (`zoomAim`); anders zou een recent punt tijdens de
  overgang naar lineair onder de muis wegglijden. Dubbelklik zoomt door tot het aangeklikte punt weer onder de
  muis staat. Eigenschap: in- en uitzoomen is niet symmetrisch, en uitzoomen vanuit recente tijd kost meer
  stappen; "Hele tijdlijn" en `0` blijven de snelle weg terug.
- Slepen (`dragView`): een zuivere verschuiving op de as van het moment dat je begon, dus terugslepen komt
  precies terug; onder de vinger kan het beeld een paar pixels glijden.
- Inpassen van een item, selectie of sprong (`fitView`): de marge telt op de schermas.
  Zoomen en schuiven gebeuren in `u`. Grenzen: ~18 dagen geleden (rechts) tot 20 miljard jaar (links),
  en nooit smaller dan ~3 jaar (de data heeft jaarprecisie).
- Detailniveau zoals bij kaarttegels: per laag worden items gesorteerd op belang en daarna op breedte,
  en greedy in rijen geplaatst. Wat niet past wordt een streepje onderaan de laag ("zoom in voor meer").
- Het geselecteerde item (klik, zoeken, deeplink) gaat altijd vóór, zodat het zichtbaar is in een volle laag.
- Past niet alles, dan staat rechts in de laagkop "22 van 312 in beeld ›"; een klik toont alleen die laag.
- Schuifbalk per laag (`bars`, `barAt`, `barGesture`): met de muis wordt hij breder als je erboven hangt, je kunt
  hem slepen, en een klik ernaast springt daarheen. De schuif loopt één op één met de muis mee, ook in een lage
  laag (grof, bewust: nauwkeurig scrollen doe je in de laag zelf). Bij aanraken doet hij niets: daar veeg je.
- Scrollen per laag: elke laag, hoe laag ook, krijgt alle rijen die nodig zijn (tot `MAX_ROWS`) en scrolt los
  van de andere (`laneScroll`). Past alles al, dan scrolt hij niet. De laagkop toont "312 items ↕" en rechts een
  schuifbalk. Tot 21 december 2026 scrolden alleen lagen met ruimte voor 4 rijen; Bas vond het frustrerend dat
  een lage laag helemaal niet kon. In een scrollende laag gaat
  het geselecteerde item niet naar boven, anders verspringt de lijst onder je klik; na zoeken of een deeplink
  schuift de lijst naar het item. Rekentijd per beeld op een Mac: ~10–20 ms, met Personen uitgeklapt ~25–35 ms.
- Periodes die het hele beeld bedekken (bijv. Fanerozoïcum als je op Rome inzoomt) gaan niet in een rij
  maar in het kruimelpad naast de laagnaam. Alleen bij Geologische tijd staat er `›` tussen (die nesten echt);
  bij de andere lagen `·`, want daar zijn het gewoon overlappende periodes.
- Laag `tijdvak` houdt een vaste hiërarchie: belang 5 = eon (rij 1), 4 = era, 3 = periode, 2 = epoch.
- Laaghoogtes schalen mee met wat er in beeld is, maar rustig: het doel verandert pas bij een duidelijke
  verandering (hysterese, `HYSTERESIS`) en de hoogtes glijden er in de tijd naartoe (`EASE_MS`).
- Elke laag (swimlane) heeft een lichte tint van de laagkleur, de titelstrook een sterkere
  (`--baan-tint`, `--baan-kop-tint`, `--baan-lijn` in `theme.css`).
- `ca.`-datums: gestippelde rand (periodes) of open rondje (momenten).

## Wereldkaart

- Knop "Wereldkaart"; bij het eerste bezoek dicht, daarna onthoudt `tk.kaart` (localStorage) open/dicht, de
  verhouding, links/rechts, grenzen, "Tijdlijn volgt kaart", lijst open/dicht en "Hele tijdvak". Pas bij openen wordt kaartdata geladen.
- De dunne verticale lijn op de tijdlijn is het peiljaar: de kaart toont dat moment. Hij staat op een vaste plek
  (fractie van de breedte) en is te verslepen aan zijn jaartal; de tijd schuift eronderdoor. Een gekozen item
  haalt de lijn naar zijn eigen tijd. De afspeelknop zit in het jaartal; afspelen schuift de tijdlijn onder de lijn door.
- Op de kaart staat alleen wat rond het peiljaar speelt (`BAND`: 3% van de tijdlijn aan elke kant), van lagen die
  aan staan. "Hele tijdvak" toont alles wat op de tijdlijn in beeld is; uitgezoomd dan alleen personen met belang 4 of 5.
- De 25 belangrijkste in beeld (12 op een smal scherm) zijn een stip met naam, als daar plek voor is; de rest is een
  klein vaag stipje. Volgorde: belang, met aftrek voor wat veel langer duurt dan de band. Een klik op een plek met
  meer items geeft een lijst. Routes en ruwe gebieden alleen bij het item dat je aanwijst of kiest.
- Ingezoomd op de kaart toont de tijdlijn alleen de items in dat gebied (uit te zetten). Tijdvakken, historische
  perioden, eigen data en het gekozen item blijven altijd staan. Bepalend is het punt van het item, niet zijn gebied.
- Grenzen: per jaar, 3400 v.Chr. tot 2024, uit `kaart/grenzen/<beginjaar>.txt`; één bestand per tijdvak wordt geladen.
  Een rijk hoort bij een item via het Wikidata-ID of `gebied` in `plaatsen.txt`.
- Vanaf 3 miljoen jaar terug: kustlijnen van toen (tot 545 miljoen jaar), en vindplaatsen die met het continent
  meeschuiven (`kaart/oer-plekken.txt`). Tussen 3 miljoen jaar en nu altijd de kust van nu; ijstijdkusten ontbreken.
- Vanaf 900 px breed staat naast de kaart de lijst "In deze tijd": de 10 belangrijkste items rond het peiljaar, ook
  die zonder plek ("Toon meer": tot 80); ingezoomd alleen wat op de kaart in beeld is. Info en Vergelijking komen op
  dezelfde plek, sluiten brengt de lijst terug. Inklappen geeft de kaart de hele breedte. Smaller dan 900 px: geen
  lijst, en de panelen zweven zoals zonder kaart.
- Past niet elke laag onder de kaart, dan vallen eerst lege lagen weg en daarna de dunste, met een melding.
- Eigen data (familielaag) komt nooit op de kaart en er wordt niets voor opgezocht.
- Link: `k=w` (hele wereld) of `k=breedte,lengte,breedte in graden`, `p=` plek van de lijn in %. Een link met `k` opent de kaart.

Data maken (alleen nodig bij nieuwe items of nieuwe brondata):

- Plekken: `python3 tijdkaart/_kandidaten/plaatsen.py`. Vraagt Wikidata naar plekken van alle items met een ID,
  schrijft `kaart/plekken.txt` en `kaart/namen-nl.txt`, en de lokale lijst `_kandidaten/controle-plekken.txt`.
- Kust, grenzen, oude kustlijnen: `_kaart/mkkaart.py`; bronnen en gebruik staan bovenin.
- Vindplaatsen in de oertijd: `python3 tijdkaart/_kaart/mkkaart.py oerplekken` (na een nieuw item ouder dan 3 miljoen jaar).

Bronnen (staan ook onder ⋯ op de kaart): Cliopatria (Seshat) en PaleoMAP PaleoCoastlines (Kocsis & Scotese), beide
CC BY 4.0 en vereenvoudigd; Natural Earth; Wikidata; GPlates.

## Lagen toevoegen

Een regel in `lagen.txt` (`id | naam | naam-en | gewicht | opties`), geen codewijziging.
Kleur: `--laag-<id>` in `theme.css`; zonder eigen kleur krijgt de laag de eerstvolgende
reservekleur (`--laag-reserve-1` t/m `-4`). Optie `hierarchie` = vaste rij per belang
(alleen zinvol voor geologische tijd). Verborgen lagen in `tk.lagen` die niet meer bestaan worden genegeerd.

## Data toevoegen

Eén regel per item in `gebeurtenissen.txt`; het formaat staat bovenin dat bestand.
Een item toevoegen = een regel toevoegen, geen codewijziging. Een eigen webadres kan als laatste veld
(`| k2electronics.nl` of `| https://…`, na het Wikidata-ID of direct na de beschrijving); het infopaneel
toont het als link. Alleen http(s). Fouten verschijnen in de console
en als melding op de pagina; de rest laadt gewoon.

## Taal (NL/EN)

- Schuifknop NL/EN in de kop. Keuze in localStorage `crashalot-taal` (gedeeld met de domeinenpagina),
  ook via `?taal=nl` / `?taal=en`; anders de browsertaal.
- Vaste teksten: `TEKSTEN` in `app.js`. Datums, as en duur: `WORDS` in `tijd.js`.
  Laagnamen: kolom `naam-en` in `lagen.txt`. Tijdsprongen: `en` in `PRESETS`.
- Items: `vertaling-en.txt`, sleutel is de Nederlandse naam (uniek; een Wikidata-ID is dat niet altijd,
  bijv. Q11188 voor zowel 1 als 8 miljard mensen). Ontbreekt iets, dan staat de Nederlandse tekst er.
  Wordt alleen geladen als Engels gekozen is. Zoeken vindt items ook op hun vertaalde naam.
- Wikipedia: eerst het artikel in de gekozen taal, dan de andere.
- Foutmeldingen over de databestanden blijven Nederlands (die zijn voor wie de data bijhoudt).

## Eigen data (familielaag)

- Knop "Eigen data" achter de laagchips. Je kiest een bestand op je eigen computer; het wordt in de browser
  gelezen en als items opgeslagen in localStorage `tk.eigen`. Er gaat niets naar internet of GitHub,
  en eigen items krijgen nooit een Wikipedia-opvraging (in welke laag ze ook staan).
- **GEDCOM** (`.ged`, bijv. export uit Gramps): per persoon een levensbalk (geboorte of doop tot overlijden
  of begrafenis; zonder overlijden en jonger dan 105 jaar tot nu, anders alleen een punt), per huwelijk
  een punt. `ABT`, `EST`, `BEF`, `AFT`, `BET … AND …` worden "ca.". Bewaard worden alleen naam, geslacht,
  datums, plaatsen en wie ouder/partner van wie is; notities, bronnen en media niet.
  Laag: `familie` ("Familie"/"Family"), kleur `--laag-familie`. Die id is daarvoor gereserveerd in `lagen.txt`.
- **Ik ben**: het belang wordt berekend vanaf die persoon: ik 5; voorouders, nakomelingen en partner 4;
  hun broers en zussen (ook half) en partners 3; de rest 2; huwelijken één lager. Standaard de eerste
  persoon in het bestand.
- **txt** in het formaat van `gebeurtenissen.txt`: lagen uit `lagen.txt` plus `familie`.
- Infopaneel: volledige datum, plaats, ouders, partner, kinderen en broers/zussen; namen springen naar die persoon.
- Testbestand: `_voorbeeld/simpsons.ged` (fictief). Mappen met `_` publiceert GitHub Pages niet.
- Later: een versleutelde versie in de repo (zelfde opslag, met wachtwoord geopend).

## Wikipedia in het infopaneel

- Klik op een item: het paneel haalt een samenvatting en afbeelding op uit Wikipedia (`fetchWiki` in `app.js`).
- Met een Wikidata-ID (7e veld, bijv. `Q937`): via `wbgetentities` het gekoppelde nl-artikel, anders het en-artikel,
  daarna de samenvatting via de REST-API (`/api/rest_v1/page/summary/`).
- Zonder ID: alleen een nl-artikel met precies de naam als titel (redirects mogen). Geen zoekgok,
  zodat het paneel nooit tekst over iets anders toont. Doorverwijspagina's worden overgeslagen.
- Niets gevonden: het blok blijft weg en de knop zoekt op Wikipedia, zoals voorheen.
- Resultaten worden per sessie in het geheugen gecachet; niets in localStorage.
- Let op bij het opzoeken van ID's: een nl-titel kan een doorverwijspagina zijn met een eigen item
  (zo is Q1361212 de doorverwijspagina "Val van Constantinopel"; de gebeurtenis van 1453 is Q160077).
- De browser van de bezoeker praat hierbij met wikidata.org, wikipedia.org en upload.wikimedia.org.
- Bronvermelding (CC BY-SA) staat onder het blok; die moet blijven.

## Bediening

- Zoomen: knijpen (trackpad, telefoon) of Ctrl+scroll (muiswiel of twee vingers met Ctrl; de browser meldt
  knijpen ook zo). Safari op de Mac geeft knijpen als `gesture`-events, die apart worden opgevangen. Verder
  dubbelklik, de knoppen en `+`/`-`.
- Scrollen (wiel, twee vingers): op en neer = de laag onder de muis, opzij of Shift+wiel = door de tijd.
- Slepen (muis, één vinger): opzij = door de tijd, op en neer = de laag waar je begon.
- Bij scrollen en slepen ligt de richting vast vanaf het begin van de beweging (`wheelLock`, `gesture.dir`),
  zodat verticaal scrollen niet ook door de tijd glijdt.
- Klik = details.
Laagfilter: "Alle lagen" toont alles. Klik dan een laag = alleen die laag; volgende klikken voegen lagen
toe of halen ze weg. De laatste weghalen, of alle lagen aanzetten, geeft weer "Alle lagen".
Toetsen: `+` `-` `←` `→`, `0` = hele tijdlijn, `/` = zoeken, `Esc` = paneel sluiten.
De view staat in de URL als jaartallen van de linker- en rechterrand: `#j=1836,1951` (`-44` = 44 v.Chr.),
afgerond op wat het zoomniveau nodig heeft (hele jaren bij Einstein, miljoenen bij de dinosaurussen).
`nu` als rechterrand = de rechterkant van de kaart (~18 dagen geleden), alleen als het beeld daar eindigt.
Zo toont een link jaren later nog hetzelfde. Oude links met `v=a,b` (log10 van jaren geleden, dus relatief
aan het moment van openen) werken nog; de kaart schrijft ze om naar `j=`.
Een geopend item staat er ook in: `#i=romeinse-keizerrijk&j=…`. De slug komt uit de Nederlandse
naam (`Tijd.slug`), dus NL en EN delen dezelfde link; bij dubbele namen krijgt de tweede `-2`.
Een naam wijzigen in `gebeurtenissen.txt` breekt oude links naar dat item. Zonder `v=` zoomt de kaart
naar het item; staat het in een verborgen laag, dan gaat die laag aan. Openen en sluiten van een item
maakt een stap in de geschiedenis, zodat Terug werkt; schuiven en zoomen niet. Eigen items krijgen nooit een `i=`.

## Vergelijken (laag Selectie)

- "+ Vergelijk" in het infopaneel zet een item in de vergelijking (veiligheidsgrens 300, `MAX_PICKS`); je ziet
  dus eerst wat het is. Bovenaan verschijnt de laag "Selectie (n)": de items oudste eerst, altijd één rij per item
  (de laag scrolt als ze niet passen), in hun eigen laagkleur. Ze blijven ook in hun eigen laag staan, met een ring eromheen.
- Delen ze allemaal een stuk tijd, dan ligt daar een lichte band achter (`--overlap-band`) met de duur, bijvoorbeeld
  "tegelijk 29 jaar" (de jaartallen staan in het kaartje). Past dat niet in de band, dan staat het ernaast; daarvoor
  heeft de baan een strook onder de rijen (`SEL_FOOT`).
- Tussen buren in tijd die elkaar niet overlappen een gestippelde haaklijn (`drawGaps`) van het eind van de een naar
  het begin van de volgende, met de jaren ertussen. Alleen als elk item een eigen rij heeft; ook naar een randlabel
  als een van beide buiten beeld is. Geen lijn als er geen ruimte is (balk of label in de weg).
  Items buiten beeld krijgen een pijltje aan de rand ("‹ Napoleon").
- Kaartje linksonder (`renderCompare`): gezamenlijke periode en de paren met de langste overlap, of anders de
  volgorde met wat er tussen elk item en het volgende zit ("58 jaar ertussen", "29 jaar tegelijk"). Plus leeftijden:
  "Einstein was 47 toen Marilyn Monroe werd geboren", "… was 26 bij Speciale relativiteitstheorie (1905)". Alleen met
  jaartallen (geen diepe tijd); de data heeft jaarprecisie, dus een leeftijd kan een jaar afwijken. Familie-items
  met volledige datum rekenen exact. De berekening (`Tijd.compare`) staat in `tijd.js`, zonder DOM.
- Knoppen: Zoom op selectie, Alleen selectie (ook via "alleen selectie ›" in de laagkop), Wissen; × per item.
- In de link: `#s=albert-einstein,frank-sinatra,marilyn-monroe` (naast `i=` en `j=`). Niet in localStorage: een
  nieuw bezoek begint leeg. Eigen items kunnen in de vergelijking, maar komen niet in de link.
- Kleine schermen: het kaartje verdwijnt zolang het infopaneel open is.

## Categorieën

- Bas houdt `categorieen.txt` bij: per regel een naam (NL en EN) en een regel. Regels zijn Wikidata-eigenschappen
  (`P39=Q11696` functie, `P27=Q170072,Q29999` nationaliteit met een komma voor "of", `&` voor "en", bijv.
  `P27=… & P106=Q1028181` voor Nederlandse schilders) of een kopje van Vital articles (`va=People:Explorers`).
  Beroepen liever via Vital articles: Wikidata's P106 telt bijberoepen mee (Goethe en Leonardo als componist).
  `+Q…` en `-Q…` aan het eind zetten een item erbij of eraf.
- `python3 tijdkaart/_kandidaten/kandidaten.py --categorieen` zoekt de leden op en schrijft `categorie-leden.txt`
  (leden met de meeste Wikipedia-taalversies eerst) plus een leesbare controlelijst
  `_kandidaten/categorieen-controle.txt` (lokaal). Cache in `_kandidaten/.cache/`, 30 dagen.
- De pagina leest alleen die twee bestanden; geen Wikidata tijdens het gebruik. Een categorie telt de items die nu
  op de kaart staan, dus met Extra uit worden het er minder.
- Zoeken vindt categorieën ("▦ Amerikaanse presidenten · categorie · 17"). In het infopaneel staat onder "Hoort bij"
  een knop per categorie van het item. Kiezen zet de leden in de vergelijking en zoomt erop; het kaartje noemt de
  categorie. In de link als `c=<slug>`, losse items erbij in `s=`. Meer dan 300 leden (komt nu niet voor): de
  belangrijkste 300 (belang, dan taalversies). De categorie blijft genoemd zolang al haar leden erin staan.
- Eigen en familie-items hebben geen Wikidata-ID en vallen dus nooit in een categorie.

## Panelen (infopaneel, vergelijking)

- Vaste kop (laag of titel, met × of −), een midden dat scrolt en een vaste knoppenbalk (`.paneel-kop`,
  `.paneel-midden`, `.paneel-voet`).
- Versleepbaar aan de kop, met muis of vinger, en altijd helemaal binnen de kaart; wat je het laatst pakt ligt
  bovenop. Op kleine schermen (≤ 700 px) alleen omhoog en omlaag. De plek geldt zolang de pagina open is; niet bewaard.

localStorage: `tk.lagen` (verborgen lagen), `tk.eigen` (eigen data), `tk.extra` (extra lijsten aan/uit), `crashalot-taal` (taal).

## Extra lijsten (`extra/`)

Automatisch gemaakte items, los van `gebeurtenissen.txt`, zodat ze in één keer weg kunnen.

- `extra/bronnen.txt`: welke lijsten de kaart laadt, één bestand per regel; `#` ervoor zet een lijst uit.
- Formaat per lijst (vast, Engels in dezelfde regel, dus niet in `vertaling-en.txt`):
  `start | eind | laag | belang | naam | beschrijving | wikidata | name-en | description-en`.
- Eigen items gaan voor: een extra item met een Wikidata-ID dat al op de kaart staat wordt overgeslagen,
  bij gelijk belang krijgt het eigen item de ruimte, extra items hebben hoogstens belang 3 en komen niet
  in de kruimels (context) van een laag.
- Chip "Extra (n)" zet alles aan of uit (`tk.extra`, standaard aan). Het infopaneel meldt "niet nagekeken".
- Een extra item houden: zet het (met eigen beschrijving) in `gebeurtenissen.txt`; dan valt het uit de extra lijst.
- Slugs (deeplinks) van extra items komen ná die van eigen items, zodat eigen links nooit verschuiven.

## Nieuwe items zoeken (`_kandidaten/`)

`_kandidaten/kandidaten.py` maakt een controlelijst uit Wikipedia's *Vital articles*. Zonder `--extra` verandert het
de kaart niet: aangevinkte items worden met de hand overgenomen, na controle. Met `--extra` schrijft het alle veilige
kandidaten naar `extra/<thema>.txt` en de rest, met reden, naar `_kandidaten/<thema>-uitgesloten.txt` (lokaal).
Uitgesloten worden: mogelijke dubbels, "hetzelfde als" volgens Wikidata, onwaarschijnlijke levensduur, legendarische
figuren, zeer onzekere datums en onbekende laag. `_kandidaten/toestaan.tsv` (in git) noemt ID's die na controle
toch mogen. `_kandidaten/weglaten.tsv` (in git) noemt ID's die nooit in een extra lijst komen (ruis: verkeerd jaartal,
vondstjaar, verkeerde laag); dat gaat voor `toestaan.tsv`. Na een wijziging haalt `--opschonen` die ID's zonder internet
uit alle bestaande lijsten. Alleen standaardbibliotheek, Python 3.9+.

```
python3 tijdkaart/_kandidaten/kandidaten.py History --extra
python3 tijdkaart/_kandidaten/kandidaten.py Arts --sectie Music --extra     # alleen muziek → arts-music.txt
python3 tijdkaart/_kandidaten/kandidaten.py Arts --zonder Music --extra     # de rest → arts-zonder-music.txt
```

`--sectie` / `--zonder` filteren op het kopje van de sectie op de Wikipedia-pagina, zodat een deel een eigen,
los uit te zetten lijst krijgt. Een item dat al in een andere extra lijst staat, komt niet nog eens.

```
python3 tijdkaart/_kandidaten/kandidaten.py History
python3 tijdkaart/_kandidaten/kandidaten.py "People/Scientists, inventors, and mathematicians"
python3 tijdkaart/_kandidaten/kandidaten.py --niveau 3          # de 1000 kernonderwerpen
python3 tijdkaart/_kandidaten/kandidaten.py History --max 0     # alle kandidaten, niet alleen de top 150
```

- Thema = deelpagina van `Wikipedia:Vital articles/Level/4/…` (History, Technology, Arts, People/…).
- Valt weg: zelfde Wikidata-ID of zelfde naam (NL of EN) als een item op de kaart, geen datum, onmogelijke datum.
- Waarschuwingen (`!`): lijkt op een bestaande naam, naam komt voor in een bestaande beschrijving,
  Wikidata-verband (deel van, volgt op, …) met een bestaand item, onzekere of legendarische datum,
  geen Nederlandse naam, laag onbekend. Het blijven hints; Qin- naast Qing-dynastie is bijvoorbeeld terecht.
- Belang: rangvergelijking op het aantal taalversies met de items in dezelfde laag, hoogstens 4.
- Laag: uit het thema van de bronpagina (`LANE_RULES`); personen altijd `personen`.
- De lijsten (`*.txt`) en de Wikidata-cache (`.cache/`, 30 dagen) staan in `.gitignore`. De map begint met `_`,
  dus GitHub Pages publiceert hem niet.
- Wikipedia en Wikidata remmen af bij veel verzoeken (HTTP 429); het script wacht dan vanzelf.

## Ideeën voor later

- Kaartlaag: wereldkaart met tijdschuif (OpenHistoricalMap voor grenzen).
- Toekomst: geplande en voorspelde gebeurtenissen, visueel duidelijk anders.
- Correctie voor westerse/recente vertekening in de data.
