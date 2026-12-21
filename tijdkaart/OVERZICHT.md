# Tijdkaart: hoe het werkt

Kort overzicht voor Bas: wie wat doet, waar de data vandaan komt en hoe er wordt besloten.
De technische details staan in `README.md`. Bijwerken als er iets verandert. Stand: 20 december 2026.

## De kaart in één alinea

Een zoombare tijdlijn van de oerknal tot nu. De tijdas schuift mee met het zoomen: ver uitgezoomd is
hij logaritmisch (elke stap naar rechts tien keer dichter bij nu), ingezoomd op de laatste paar duizend jaar
lineair, zodat verhoudingen kloppen (Trump 1946–nu is ruim twee keer zo breed als Monroe 1926–1962). De items staan in lagen
(Kosmos, Leven, Personen, …). Per laag krijgt het belangrijkste item de ruimte; wat niet past wordt een
streepje onderaan de laag en verschijnt als je verder inzoomt.

## Belangrijkste features

- **Zoomen en schuiven** met muis, trackpad, touch of toetsen; tijdsprongen (Hele tijdlijn, Dinosauriërs, …).
- **Lagen** aan/uit met chips. Teller in de laagkop ("5 van 1058 in beeld ›"); een klik toont alleen die laag,
  en dan kun je verticaal door de hele laag schuiven.
- **Zoeken** op naam (NL en EN); het gevonden item krijgt altijd een plek in zijn laag.
- **Vergelijken**: "+ Vergelijk" in het infopaneel zet tot 20 items samen in de laag Selectie. Het kaartje zegt of ze
  tegelijk bestonden, hoeveel tijd ertussen zat en hoe oud iemand was ("Einstein was 47 toen Marilyn Monroe werd
  geboren"). Deelbaar via de link (`#s=…`).
- **Categorieën**: groepen zoals Amerikaanse presidenten, farao's of Nederlandse schilders, via zoeken of
  "Hoort bij" in het infopaneel in één keer in de vergelijking. Bas kiest ze in `categorieen.txt`; het script
  zoekt de leden op in Wikidata en Vital articles.
- **Infopaneel** met datum, beschrijving en een samenvatting plus afbeelding van Wikipedia.
- **Deeplinks**: `#i=albert-einstein&j=1837,1952`. `i` = het item, `j` = de jaartallen van de randen.
  Een link toont jaren later nog hetzelfde. Terug-knop werkt.
- **NL/EN**, keuze bewaard in de browser.
- **Eigen data / familielaag**: een GEDCOM-bestand (bijv. uit Gramps) of txt, alleen lokaal in je browser.
- **Extra lijsten** uit Wikidata, in één keer uit te zetten met de chip "Extra".
- Geen tracking, geen cookies, geen build-stap; alleen localStorage voor je eigen instellingen.

## Drie soorten items

| Soort | Waar | Wie maakt het | Nagekeken? |
| --- | --- | --- | --- |
| **Eigen items** | `gebeurtenissen.txt` (+ Engels in `vertaling-en.txt`) | Bas of Claude, met de hand | Ja |
| **Extra items** | `extra/*.txt`, aan/uit in `extra/bronnen.txt` | het script, automatisch | Nee (het paneel zegt dat ook) |
| **Familie / eigen data** | alleen in je browser (`tk.eigen`) | jij, via "Eigen data" | n.v.t., gaat nooit naar internet |

Eigen items gaan altijd voor: staat iets al in `gebeurtenissen.txt` (zelfde Wikidata-ID), dan valt het
extra item weg. Een extra item houden of verbeteren = het in `gebeurtenissen.txt` zetten.

## Wie doet wat

**Het script** (`_kandidaten/kandidaten.py`, draait op de Mac, niet op de site):
1. Leest een themapagina van Wikipedia's *Vital articles* (lijsten van de belangrijkste artikelen, door
   Wikipedia-redacteuren samengesteld), bijv. History, Technology of Arts.
2. Zoekt per artikel het Wikidata-item op en haalt daar de datums, de namen en beschrijvingen in NL en EN,
   en het aantal taalversies.
3. Gooit weg wat al op de kaart staat (zelfde ID of zelfde naam) en wat geen bruikbare datum heeft.
4. Zet waarschuwingen bij twijfelgevallen (zie hieronder).
5. Schrijft, afhankelijk van de stand:
   - **controlelijst** (zonder `--extra`): alleen een lijst om door te nemen; verandert niets aan de kaart;
   - **extra lijst** (`--extra`): de veilige items naar `extra/<thema>.txt`, de uitgesloten items met reden
     naar `_kandidaten/<thema>-uitgesloten.txt` (lokaal, niet gepubliceerd).

Het script schrijft **nooit** in `gebeurtenissen.txt`. Dat is een bewuste keuze van Bas.

**Claude**:
- draait het script en leest de uitgesloten items na;
- zet terecht uitgesloten items die toch mogen in `_kandidaten/toestaan.tsv`, met de reden erbij,
  en draait het script opnieuw;
- zet ruis in `_kandidaten/weglaten.tsv` (verkeerd jaartal, vondstjaar in plaats van ontstaan, verkeerde laag)
  en haalt die met `--opschonen` uit alle lijsten; ook na opnieuw draaien blijft het weg;
- doet een steekproef in de lijst en zet een lijst uit (`#` in `bronnen.txt`) als die te veel ruis geeft;
- neemt items met de hand over in `gebeurtenissen.txt` als Bas daarom vraagt, met een eigen beschrijving
  en Engelse vertaling;
- test lokaal, commit, en pusht pas na akkoord van Bas.

**Bas**: kiest thema's, meldt ruis ("Atol mag weg"), beslist over twijfelgevallen, keurt pushen goed, en kan alles zelf aanpassen in de txt-bestanden.

## Hoe wordt besloten

**Komt een item in een extra lijst?** Uitgesloten worden:
- mogelijke dubbels: lijkt op een naam op de kaart, of Wikidata zegt "deel van", "hetzelfde als", "volgt op";
- fictieve en legendarische figuren (Sherlock Holmes, Mozes): hun datum is verzonnen of overlevering;
- een levensduur van meer dan 110 jaar (meestal een fout in Wikidata);
- een zeer onzekere datum (op duizend jaar of grover), tenzij dat zo ver terug niet uitmaakt;
- items waarvoor geen laag te bepalen is.

Dat zijn hints, geen oordelen: Qin- naast Qing-dynastie is terecht. Daarom bestaat `toestaan.tsv`.
Andersom: wat het script doorlaat maar toch fout is, gaat in `weglaten.tsv`. Dat wint altijd.

**In welke laag?** Uit het thema of de sectie van de bronpagina (`LANE_RULES` in het script): History →
Mens & beschaving, Technology → Wetenschap & techniek, Astronomy → Kosmos, Arts → Cultuur & religie.
Personen gaan altijd naar Personen.

**Welke datum?** Uit Wikidata, in deze volgorde: geboren–overleden, begin–eind, opgericht–opgeheven,
ontdekt, tijdstip, gepubliceerd. Daarom kan een nevel op zijn ontdekkingsjaar staan; zulke lijsten
(astronomie, scheikunde) staan nu uit.

**Welk belang?** Het aantal taalversies op Wikipedia als maat voor bekendheid, vergeleken met de items
die al in dezelfde laag staan (rangorde). Extra items krijgen hoogstens belang 3; eigen items kunnen tot 5.
Belang is een rangorde binnen de laag, geen zoomgrens. Bij gelijk belang gaat een eigen item voor;
een extra item met 3 mag een eigen item met 2 verdringen (besluit van Bas, 20 december 2026).
Belang 1–2 tekent de naam grijs, 3 en hoger wit.

## Waar komen de vertalingen vandaan

| Wat | Bron |
| --- | --- |
| Knoppen en vaste teksten | `TEKSTEN` in `app.js` (met de hand) |
| Datums, as, "jaar geleden" | `WORDS` in `tijd.js` (met de hand) |
| Laagnamen | kolom `naam-en` in `lagen.txt` |
| Eigen items | `vertaling-en.txt`, met de hand geschreven door Claude of Bas |
| Extra items | de Nederlandse en Engelse naam en beschrijving uit Wikidata; geen Nederlandse naam → de Engelse |
| Samenvatting in het paneel | live van Wikipedia (nl of en artikel bij het Wikidata-ID), met bronvermelding |

## Huidige extra lijsten

In `extra/bronnen.txt`, in deze volgorde (bij een dubbel wint de eerste):
History, People, Nederlandse politici en vorsten (niveau 5, alleen de Nederlandse kopjes: stadhouders, koningen,
premiers; 17 items), Technology, Physical sciences (zonder astronomie en scheikunde), Philosophy and religion,
Arts-muziek, Arts-rest. Gemaakt maar uit: astronomie en scheikunde.

## Privacy

- Familiedata komt nooit in de repo en eigen items krijgen nooit een Wikipedia-opvraging.
- De browser van de bezoeker praat alleen met Wikipedia/Wikidata (paneel) en Google Fonts.
- Het script stuurt een algemene User-Agent, geen persoonlijke gegevens.

## Eigen domein (voorbereid, niet gedaan)

Domein: **timescope.eu**, gekocht door Bas op 21 december 2026; nog niet gekoppeld. Tijdkaart blijft de
Nederlandse naam op de pagina.

De kaart gebruikt alleen relatieve paden (`gebeurtenissen.txt`, `extra/…`), dus hij werkt op elk adres.
Twee routes:
- **Doorsturen** bij de registrar naar `https://crashalot.com/tijdkaart/`: geen werk, maar de adresbalk toont crashalot.com.
- **Echt eigen domein**: GitHub Pages geeft één domein per repo, dus de map `tijdkaart/` wordt een eigen repo
  met een `CNAME`. Aanpassen: de link "← CrashALot" (`../` → `https://crashalot.com/`), de tegel op de homepage,
  en op `crashalot.com/tijdkaart/` een doorstuurpagina die het `#i=…&j=…`-deel meeneemt, zodat oude links blijven
  werken. Instellingen in localStorage (taal, lagen, eigen data) horen bij het domein en verhuizen niet mee.
