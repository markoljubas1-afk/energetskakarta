# Plan: Energetska karta Hrvatske i susjednih zemalja

Status: 🟢 Sve otvorene odluke su zatvorene (2026-09-16). Pregled i popravci 2026-09-17: vidi odjeljak pri dnu. Podatke i ključeve (ENTSO-E, GEM, Cloudflare, MapTiler) korisnik dostavlja kasnije; do tada se radi ono što o njima ne ovisi.

## Cilj
Moderna, brza interaktivna karta elektroenergetske infrastrukture, građena isključivo iz primarnih otvorenih izvora
za **HR, SI, HU, RS, BA, ME, IT, AT** (Italija — morska granica; Austrija — na zahtjev, graniči sa SI, HU i IT; odluke 2026-09-16), s filtrima po statusu (u pogonu / u izgradnji / planirano),
tehnologiji, snazi i naponskoj razini, te automatskim ažuriranjem podataka.

## Opseg MVP-a
- **Elektrane:** lokacija, tehnologija, snaga (MW), status, godina, operator
- **Dalekovodi i kabeli:** po naponu (≤110, 220, 400 kV), status
- **Trafostanice / rasklopišta:** po naponu
- **Interkonektori:** prekogranični vodovi
- **Planirani projekti mreže:** TYNDP / PCI-PMI
- Izvan MVP-a (faza 2): podatkovni centri, plinovodi, tokovi snage uživo, statistike po zemlji

---

## Arhitektura (prijedlog)

```
[Izvori] → [Pipeline: preuzmi → normaliziraj → validiraj → spoji duplikate → izvezi]
        → [PMTiles datoteke na statičkom hostingu] → [Web: MapLibre GL]
```

**Zašto bez backenda i baze u MVP-u:** karta je samo za čitanje, a podaci se mijenjaju
tjedno, ne u sekundi. Statične vektorske pločice (PMTiles) su najjeftinije, najbrže i
najjednostavnije za održavanje. PostGIS + API dodajemo tek ako zatreba korisničko uređivanje
ili javni API.

| Sloj | Izbor | Razlog |
|---|---|---|
| Pipeline | Python 3.12, `osmium`, GeoPandas/DuckDB spatial, `pydantic` | Standard za geo-podatke, stroga validacija |
| Pločice | `tippecanoe` → **PMTiles** | Jedna datoteka, bez tile-servera |
| Hosting podataka | Cloudflare R2 (ili bilo koji S3 s HTTP Range) | Jeftino, CDN |
| Frontend | Vite + React + TypeScript (strict) | Jednostavno; Next.js tek ako treba SSR/SEO po stranici |
| Karta | **MapLibre GL JS** + `pmtiles` protokol | Open source, WebGL, brzo |
| Podloga | MapTiler Cloud (`dataviz`) + vlastita pričuvna podloga iz `boundaries.pmtiles` (odluka 2026-09-16, vidi Fazu 4) | Karta radi i bez MapTilera |
| Stanje | Filtri i pogled u URL-u (kao OGW) | Dijeljenje linkova |
| CI/CD | GitHub Actions | Lint, typecheck, testovi, zakazano ažuriranje |

Struktura repozitorija:
```
/pipeline   # Python ETL (sources/, normalize/, conflate/, export/)
/web        # React + MapLibre
/overrides  # ručne ispravke (YAML), verzionirane
/tasks      # todo.md, lessons.md
CLAUDE.md
```

---

## Izvori podataka

| Izvor | Što daje | Pokrivenost | Licenca | Kako |
|---|---|---|---|---|
| **OpenStreetMap** (Geofabrik izvadci) | Geometrija vodova, trafostanica, elektrana, napon | Svih 8 zemalja | ODbL | `.osm.pbf` po zemlji, `osmium tags-filter` na `power=*` |
| **Global Energy Monitor – Global Integrated Power Tracker** | Elektrane: snaga, status (uklj. planirane/u izgradnji), operator | Svih 8 | CC BY 4.0 (uz iznimke!) | Preuzimanje s GEM stranice (registracija) |
| **ENTSO-E Transparency Platform** | Instalirana snaga po proizvodnoj jedinici, proizvodnja, prekogranični tokovi | Svih 8 (članice ENTSO-E) | Uvjeti platforme | REST API, besplatan token |
| **ENTSO-E TYNDP** | Planirani prijenosni projekti i interkonektori | Regija | Provjeriti | Preuzimanje projektnih listi |
| **EU PCI/PMI lista + Energy Community** | Projekti od zajedničkog interesa (i za RS, BA, ME) | Regija | Javni dokumenti | Ručno/polu-automatski |
| **Operatori prijenosa** (HOPS, ELES, MAVIR, EMS, NOSBiH/Elektroprenos BiH, CGES, Terna, APG) | Desetogodišnji planovi razvoja mreže | Po zemlji | Provjeriti po izvoru | Ručno, kvartalno |
| **Regulatori** (HERA, AGEN-RS, MEKH, AERS, DERK, REGAGEN, ARERA, E-Control) + registri OIE projekata | Dozvole, novi projekti | Po zemlji | Provjeriti | Ručno/scraping samo gdje je dopušteno |
| **APG** (AT operator prijenosa) + **E-Control** (AT regulator) | Mrežni plan, statistike | AT | Provjeriti | Ručno/preuzimanje |
| **Terna** (IT operator prijenosa) | Podaci o sustavu, plan razvoja mreže | IT | Provjeriti | Download Center, ručno/API gdje postoji |
| **Terna Econnextion** | Geolocirani zahtjevi za priključenje OIE sa stanjem dozvola | IT | **Provjeriti uvjete prije bilo kakvog preuzimanja** | Samo ako je dopušteno |
| **EMODnet Human Activities** | Offshore vjetroelektrane, cjevovodi (Jadran); **kabeli ne** (EMODnet ih ima samo za DE, FR, NL, NO — jadranski dolaze iz OSM-a) | Cjevovodi: HR; vjetroelektrane: IT | Slobodno, bez ograničenja | WFS / zip preuzimanje |
| Open Infrastructure Map (kod, ne podaci) | Referenca za obradu OSM power tagova | — | Open source | Proučiti pristup |

Napomena za Italiju: OSM izvadak za cijelu Italiju je velik (uključuje Siciliju i Sardiniju) —
pipeline mora obrađivati zemlje odvojeno i paralelno, ne sve u jednom koraku.

---

## Proširenje: podaci kojih OpenGridWorks nema (kandidati)

OGW je statična karta infrastrukture. Naša prednost: **regionalna dubina + stanje sustava.**

| # | Sloj | Izvor | Pokrivenost | Učestalost | Napomena |
|---|---|---|---|---|---|
| A | Proizvodni miks, potrošnja, prekogranični tokovi (animirani interkonektori) | ENTSO-E API | Svih 8 | Po satu | Najjači "wow" efekt |
| B | Cijene dan-unaprijed po zoni trgovanja (IT ima više zona) | ENTSO-E API | Gdje postoji burza | Dnevno | Karta cijena po zonama |
| C | Ispadi i remonti elektrana | ENTSO-E API | Svih 8 | Po satu | Crveni status na elektrani |
| D | Punjenost akumulacija hidroelektrana | ENTSO-E API | Gdje se objavljuje | Tjedno | Bitno za HR, BA, ME, RS |
| E | CO₂ intenzitet struje | Izračun iz A + emisijskih faktora | Svih 8 | Po satu | Vlastiti izračun, bez licence treće strane |
| F | Plinska skladišta (npr. Okoli) i LNG terminali (Krk, IT terminali) | GIE AGSI+ / ALSI API (besplatni ključ) | EU dio | Dnevno | |
| G | Tokovi plina na interkonekcijama | ENTSOG Transparency | Regija | Dnevno | |
| H | Pipeline projekata: zahtjevi za priključenje | Terna Econnextion (IT), HOPS 10G plan (HR) | IT, HR | Kvartalno | Licenca IT izvora: otvoreno pitanje |
| I | Jadran: offshore vjetar, podmorski kabeli, cjevovodi | EMODnet | Jadran | Godišnje | |
| J | Potencijal sunca/vjetra + zaštićena područja (Natura 2000, CORINE) | Global Solar/Wind Atlas, EEA | Svih 8 | Rijetko | "Gdje se može graditi" |
| K | Emisije po postrojenju | EU ETS registar | Samo EU (HR, SI, HU, IT, AT) | Godišnje | RS, BA, ME nisu u ETS-u |
| L | Punionice za električna vozila | OSM / Open Charge Map | Svih 8 | Tjedno | Provjeriti licencu OCM-a |
| M | Vremenska crta razvoja mreže (klizač po godinama) | Postojeći podaci (godina puštanja u pogon) | Svih 8 | — | Značajka, ne novi izvor |
| N | **Usporedba proizvodnje po izvorima kroz mjesece i godine** | ENTSO-E (stvarna proizvodnja po tipu izvora) | Svih 8 | Dnevno dopunjavanje, povijest od 2015. | Zahtjev korisnika 2026-09-16, vidi niže |

Posljedica za arhitekturu: slojevi A–G su **podaci uživo** i ne idu u PMTiles. Rješenje bez
backenda: zakazani job svakih sat vremena piše male JSON datoteke (`/live/*.json`) na isti CDN,
a frontend ih spaja s geometrijom po stabilnom `id`-u. Backend i dalje nije potreban.

⚠️ Napomene o licencama:
- ODbL: izvedena baza mora ostati pod ODbL-om, atribucija obavezna.
- GEM: dio solarnih zapisa potječe iz TransitionZero podataka pod **CC BY-NC** → isključiti te
  zapise ako projekt bude komercijalan.
- Ne preuzimati podatke s karata bez jasne licence (npr. scraping tuđih web karata).

---

## Jedinstveni model podataka

```ts
type Status = "operating" | "construction" | "planned"; // MVP: napušteni objekti se ne uvoze
type Technology = "hydro" | "pumped_storage" | "solar" | "wind" | "gas" | "coal" | "lignite"
  | "nuclear" | "biomass" | "geothermal" | "battery" | "oil" | "other";

interface Provenance { source: string; sourceId: string; license: string; retrievedAt: string }

// Ugovor usklađen s pipelineom (Faza 1): ključevi su camelCase, id = "osm:{type}/{osmId}".
// Točke imaju jednu zemlju (`country`); vodovi imaju sve zemlje kroz koje prolaze (`countries`).
interface PowerPlant {
  id: string;
  name: string | null;
  country: "HR" | "SI" | "HU" | "RS" | "BA" | "ME" | "IT" | "AT";
  location: [lon: number, lat: number];
  technology: Technology;
  capacityMw: number | null;
  status: Status;
  commissioningYear: number | null;
  operator: string | null;
  provenance: Provenance[];
}

interface TransmissionLine {
  id: string;
  kind: "line" | "cable";
  voltagesKv: number[];        // jedinstveno, od najvišeg
  maxVoltageKv: number | null;
  circuits: number | null;
  isHvdc: boolean;
  countries: string[];         // ISO kodovi, najduži udio prvi; može uključiti zemlje izvan opsega
  isInterconnector: boolean;   // countries.length >= 2
  status: Status;
  operator: string | null;
  geometry: GeoJSON.LineString;
  provenance: Provenance[];
}

interface Substation {
  id: string; name: string | null; voltagesKv: number[]; maxVoltageKv: number | null; country: string;
  location: [number, number]; status: Status; operator: string | null;
  provenance: Provenance[];
}
```

## Spajanje duplikata (konflacija)
1. GEM je primarni izvor **atributa** elektrana (snaga, status); OSM je primarni izvor **geometrije**.
2. Par je kandidat ako: udaljenost < 2 km **i** ista tehnologija **i** sličnost imena ≥ prag.
3. Nejasni parovi idu u izvještaj za ručni pregled, ne spajaju se automatski.
4. Ručne ispravke u `overrides/*.yaml` primjenjuju se zadnje i nikad se ne gube pri ažuriranju.

---

## Zahtjev za kasnije: usporedba po mjesecima i godinama (zapisano 2026-09-16)

**Što korisnik želi:** npr. odabrati srpanj i vidjeti koliko je struje dalo sunce, a koliko hidroelektrane i nuklearne elektrane. Isto za bilo koji vremenski raspon, uz usporedbu mjeseci i godina.

**Primjeri pitanja koja stranica mora odgovoriti:**
- Srpanj 2026: koliko GWh iz sunca, hidro i nuklearnih elektrana, po zemlji i za cijelu regiju?
- Srpanj 2026 u odnosu na srpanj 2025 i 2024: rast ili pad po izvoru?
- Proizvoljan raspon (npr. 1. 6.–31. 8.): zbroj, udio u proizvodnji i udio u potrošnji.

**Napomena o značenju:** mjeri se *proizvodnja* po izvoru, ne "potrošnja iz solara" (struja se u mreži miješa). Uz proizvodnju prikazujemo ukupnu potrošnju, pa se vidi udio svakog izvora u potrošnji. To treba jasno napisati u sučelju.

**Podaci:**
- ENTSO-E Transparency: stvarna proizvodnja po tipu izvora (satno ili 15-minutno) i stvarna potrošnja; povijest od 2015.
- Italija ima više zona trgovanja: zbrajamo ih u zemlju, a zone ostaju dostupne za detalje.
- Pokrivenost i kvalitetu za BA i ME treba provjeriti. Rupe u podacima prikazujemo kao rupe, ne kao nulu.
- Krško (zajedničko HR/SI) ENTSO-E vodi pod Slovenijom; u sučelju to treba napomenuti.

**Prijedlog tehničkog rješenja (za razradu kad dođemo do toga):**
- Pipeline dnevno preuzima nove sate, a povijest se preuzima jednokratno.
- Unaprijed izračunati zbrojevi: dan, mjesec i godina po zemlji i izvoru, u malim JSON/Parquet datotekama na R2 (isti obrazac objave kao pločice).
- Proizvoljni rasponi: zbrajanje dnevnih vrijednosti u pregledniku. DuckDB-WASM samo ako to postane presporo.
- Sučelje: odabir mjeseca ili raspona, stupčasti grafikon po izvorima, usporedba godina jedna uz drugu, toplinska karta mjesec × godina.

**Ovisnosti:** ENTSO-E API token (tvoj zadatak iz Faze 0), Faza 4 (web) i Faza 6 (podaci uživo).

- [x] Razrađeno i napravljeno u Fazama 3, 3b i 3c

---

## Dizajn sustav (odobren smjer 2026-09-16)

**Smjer:** "kontrolna sala operatora mreže" — mirno, precizno, enterprise. Srednji tonovi:
ni bijelo ni crno. Jedan upečatljiv element: **karta s animiranim tokovima snage**. Sve ostalo tiho.

| Token | Svijetla (zadano) | Prigušena tamna | Uloga |
|---|---|---|---|
| `--canvas` "Beton" | `#DCDFE2` | `#2A3036` | Pozadina stranice |
| `--surface` "Porculan" | `#EEF0F1` | `#343B42` | Paneli |
| `--ink` "Grafit" | `#1E262E` | `#E4E8EC` | Tekst |
| `--muted` "Škriljevac" | `#5E6A75` | `#A3AEB8` | Sporedni tekst |
| `--accent` "Jadran" | `#1F6F8B` | `#5FB0CC` | Potrošnja, odabir, fokus |
| `--export` / `--import` | `#3E8E6A` / `#B57B25` | `#6DBF97` / `#DDA85A` | Neto izvoz / uvoz |

Boje izvora (prigušene): hidro, sunce, vjetar, plin, ugljen/lignit, nuklearna, biomasa, ostalo.

- **Tipografija:** IBM Plex Sans (tekst) + IBM Plex Sans Condensed (brojke, tabularne znamenke). Bez monospace etiketa, bez VELIKIH SLOVA u oznakama.
- **Ikone:** Lucide (inline SVG, bez vanjskog učitavanja), jedna debljina linije.
- **Raspored:** zaglavlje → traka ključnih brojki (jedan pojas, ne kartice) → karta + popis zemalja → proizvodnja vs potrošnja (24 h) + miks → neto pozicije + plin.
- **Kretanje:** samo tokovi na karti (nose značenje: smjer i jačina); poštuje `prefers-reduced-motion`.
- **Pristupačnost:** vidljiv fokus, kontrast AA, sve kontrole tipkovnicom, mobilni prikaz u jednom stupcu.

### Prototip dizajna (Faza 4a)
- [x] Plan dizajna zapisan
- [x] Interaktivni prototip s **jasno označenim demo podacima** (nije stvarno stanje sustava)
- [x] Demo model mora biti fizikalno dosljedan: neto pozicija zemlje = zbroj tokova preko granica; proizvodnja = potrošnja + neto izvoz
- [x] Automatska provjera dosljednosti modela prije objave (svih 24 sata, sve zemlje)
- [x] Pregled snimki zaslona (desktop, tamna tema, mobitel, odabrana zemlja) + test interakcija i pada CDN-a
- [x] Povratna informacija korisnika na dizajn
  - Pregled 2026-12-05: zastarjelo: prototip je zamijenila prava aplikacija, vlasnik ju je otad pregledao više puta (Faze 32, 35, 57).
- Izvan prototipa: sloj Jadran (EMODnet) — dolazi sa stvarnim podacima u Fazi 6, ne crta se izmišljen.

---

## Faze i zadaci

### Faza 0 — Postavljanje
- [x] Repozitorij, struktura mapa (`pipeline/`, `prototype/`, `web/` kasnije), README
- [x] CI za pipeline: ruff + mypy --strict + pytest (web CI dolazi s Fazom 4)
- [x] Ručni workflow `osm-build` za stvarne podatke (bez rasporeda do Faze 5)
- [x] Licenca koda: **MIT**, nositelj „Energetska karta – suradnici” (odluka korisnika 2026-09-17); podaci ostaju pod licencama izvora (ODbL)
- [x] Registracija: ENTSO-E API token, GEM preuzimanje (radiš ti; koraci u `PRIPREMA.md` i Fazi 3)
  - Pregled 2026-12-05: gotovo: secret `ENTSOE_TOKEN`; GEM uvezen (4.057 jedinica).

### Faza 1 — OSM pipeline (tehnički plan, 2026-09-16)

**Tok:** `download → prefilter → extract → normalize → assign countries → dedupe → validate → write`

| Korak | Rješenje | Zašto |
|---|---|---|
| download | `httpx` stream, provjera `.md5` s Geofabrika, atomsko zapisivanje (`.part` → rename), preskoči ako se md5 nije promijenio | Nema napola skinutih datoteka; nema nepotrebnog skidanja 2 GB (Italija) |
| prefilter | `pyosmium` `BackReferenceWriter` s `KeyFilter("power", "construction:power", "proposed:power")` | Sužava Italiju s ~2 GB na nekoliko desetaka MB i zadržava čvorove potrebne za geometriju; bez vanjskog CLI alata |
| extract | `FileProcessor.with_locations().with_areas()` → linije (way), trafostanice i elektrane (node ili area → točka) | Jedan prolaz, geometrija iz OSM-a |
| normalize | Čiste funkcije: napon (`"400000;110000"`, `"400 kV"`), strujni krugovi, status po lifecycle prefiksima, tehnologija (`plant:source`, `plant:method`), snaga (`"520 MW"`, `"1,2 GW"`) | Sva "prljava" logika na jednom mjestu, 100 % pokriveno testovima |
| assign countries | Natural Earth 10m granice (javno dobro), `shapely` STRtree; linija koja dira ≥ 2 zemlje u opsegu = interkonektor | Izvadci se preklapaju na granicama, pa zemlja ne smije ovisiti o datoteci iz koje je objekt došao |
| dedupe | Ključ `osm:{type}/{id}` | Isti vod u dva izvatka postaje jedan zapis |
| validate | `pydantic` modeli + usporedba broja zapisa s prošlim buildom (pad > 10 % = greška) | Loš uvoz se ne objavljuje |
| write | GeoJSONSeq po sloju + `manifest.json` (broj zapisa, md5 izvora, vrijeme) | Ulaz za `tippecanoe` u Fazi 1b |

**Pravila filtriranja (nakon Faze 7A):** uvozi se sve, a 60 kV razdvaja dvije uloge (`osm/tags.py`, `Role`).
*Prijenos:* `power=line` i `power=cable` ≥ 60 kV, plus `power=line` bez napona (OSM ga čuva za visoki napon);
`power=substation` ≥ 60 kV ili bez napona. *Distribucija:* `power=minor_line` (bez obzira na napon), vodovi i
kabeli < 60 kV, `power=cable` bez napona, `substation=minor_distribution` i trafostanice < 60 kV.
Ne ulaze: `line=busbar`/`bay` (unutrašnjost trafostanice), pojedinačni `generator`, `power=transformer` i
napušteni objekti.

- [x] Preuzimanje Geofabrik izvadaka za 8 zemalja (URL-ovi iz službenog indeksa, ne pogađaju se)
- [x] Predfiltriranje na `power` ključeve (uključujući lifecycle prefikse)
- [x] Ekstrakcija linija, trafostanica i elektrana
- [x] Normalizacija napona, statusa, tehnologije i snage
- [x] Dodjela zemlje i detekcija interkonektora (provjereno na stvarnim granicama: MONITA → IT–ME, Ernestinovo–Pécs → HR–HU)
- [x] Validacija i usporedba s prethodnim buildom
- [x] Testovi: jedinični + end-to-end na OSM uzorku koji oponaša stvarno tagiranje (98 testova, mypy --strict čist)
- [x] Prvo pokretanje na stvarnim izvadcima (tvoje računalo ili GitHub Actions → osm-build; sandbox nema pristup Geofabriku)
  - Pregled 2026-12-05: gotovo: `osm-scheduled` objavio build 20261130T134045Z.
- [ ] Pregled prvog stvarnog manifesta: brojevi po slojevima, `ambiguous_capacity`, `skipped_site_relation_*`
  - Pregled 2026-12-05: djelomično: manifest postoji (`skipped_site_relation_plant` 246, `_substation` 1, `ambiguous_capacity` 47), pregled nije zapisan.
- [x] Faza 1c: podrška za `type=site` relacije elektrana (ako ih u regiji ima puno) — vidi „Faza 1c” na kraju (2026-12-05)

### Faza 1b — Vektorske pločice i objava na R2 (tehnički plan, 2026-09-16; zoom pravila ispravljena, vidi L-009)

**Tok:** `build (ndjson) → tile prep → tippecanoe → PMTiles provjera → upload na R2 → current.json → čišćenje starih buildova`

| Korak | Rješenje | Zašto |
|---|---|---|
| tile prep | Iz kanonskih `*.ndjson` pišemo lagane značajke: samo polja potrebna karti + atribut `minzoom` po naponu/snazi (**ne** `tippecanoe.minzoom`, vidi L-009) | Pločice ostaju male; puni podaci (s porijeklom) idu kao zaseban download |
| tippecanoe | `grid.pmtiles` (vodovi, trafostanice, elektrane; z3–z14) i `boundaries.pmtiles` (granice; z0–z8); globalni `--feature-filter` na `minzoom`, `--drop-rate=1`, bez `--drop-*` opcija | Ništa se ne gubi tiho; prevelika pločica ruši build |
| provjera | Čitanje PMTiles v3 zaglavlja (verzija, MVT, zoomovi, granice, broj pločica) | Neispravna datoteka se ne objavljuje; bez dodatnih biblioteka |
| R2 | `boto3` (S3 API), sučelje `ObjectStore` s R2 i memorijskom implementacijom | Logika objave testira se bez mreže; R2 se lako zamijeni |
| raspored ključeva | `builds/<id>/…` nepromjenjivo (`Cache-Control: immutable`), `current.json` kratko keširan i uploadan **zadnji** | Atomska zamjena verzije; CDN nikad ne miješa staru i novu verziju |
| ODbL | `lines/substations/plants.ndjson.gz` javno uz svaki build | ODbL traži da izvedena baza bude dostupna |
| čišćenje | Zadrži zadnjih 5 buildova, nikad trenutni | Kontrola troška, mogućnost povratka |

**Zoom pravila:** vodovi ≥ 380 kV od z3, ≥ 220 kV od z5, ≥ 110 kV od z7, ostalo od z8; interkonektori najkasnije od z5. Trafostanice ≥ 380 kV od z6, ≥ 220 kV od z7, ostalo od z9. Elektrane ≥ 500 MW od z3, ≥ 100 MW od z5, ≥ 10 MW od z7, ostalo od z9. Distribucija je u vlastitom arhivu (`distribution.pmtiles`, z10–z14): vodovi ≥ 30 kV od z10, ostali od z11; trafostanice ≥ 30 kV od z11, ostale od z12.

- [x] Modul `tiles`: priprema značajki, pokretanje tippecanoe, provjera PMTiles zaglavlja (sadržaj pločica potvrđen neovisnim JS čitačem)
- [x] Modul `publish`: `ObjectStore` (R2 + memorija), objava, `current.json`, čišćenje, povratak na stariji build
- [x] CLI: `energymap tiles build`, `energymap publish r2`
- [x] Testovi: stvarni tippecanoe (CI ga instalira i ne dopušta preskakanje), objava na memorijskoj pohrani, R2 zahtjevi preko botocore Stubbera (146 testova)
- [x] CI: tippecanoe u provjerama; `osm-build` gradi pločice i (opcionalno) objavljuje
- [x] `infra/`: CORS pravila za R2 i upute za postavljanje Cloudflarea
- [x] **Tvoj dio:** bucket, javni pristup, CORS, API token, GitHub tajne (upute u `infra/README.md`)
  - Pregled 2026-12-05: gotovo: secreti `R2_*`, varijabla `DATA_BASE_URL`.
- [x] Prvo objavljivanje i provjera `current.json` + Range zahtjeva
  - Pregled 2026-12-05: gotovo: `current.json` živ, gridatlas.eu čita pločice s R2.

### Faza 2 — GEM + konflacija (tehnički plan, 2026-09-16) — ✅ spremno, čeka pravu GEM datoteku

**Što znamo o formatu (GEM metodologija, provjereno 2026-09-16):** redovi su *blokovi* (unit/phase), ne elektrane;
stupac `Country/Area`; `GEM location ID` (L + 11 znamenki) i `GEM unit/phase ID` (G + 11 znamenki); stupac
točnosti lokacije; podstatusi za odgođeno/otkazano. **Točni nazivi svih stupaca nisu provjereni** → svi nazivi
na jednom mjestu, s alternativama, a nepoznat format ruši uvoz uz popis nađenih i nedostajućih stupaca.

| Korak | Rješenje | Zašto |
|---|---|---|
| čitanje | `.xlsx` (openpyxl, read-only, list se pronalazi po zaglavlju) ili `.csv` | GEM daje Excel; CSV za testove i ručne izvoze |
| filtar | naziv zemlje → ISO kod, pa provjera koordinata istim `CountryIndex`om kao OSM | Zemlja uvijek po položaju, kao i za OSM |
| status | operating → u pogonu; construction → u izgradnji; pre-construction/announced → planirano; shelved/cancelled/retired/mothballed → ne ulazi (broji se) | Karta prikazuje samo postojeće i realne projekte |
| tehnologija | `Type` + `Technology` + `Fuel` (npr. hydropower + pumped storage → reverzibilna; coal + lignite → lignit) | Isti rječnik kao OSM |
| agregacija | blokovi → jedan zapis po (lokacija, status); snaga se zbraja | Proširenje elektrane (planirani blok) ostaje vidljivo odvojeno |
| konflacija | kandidat: ista obitelj tehnologije, udaljenost ≤ 2 km (≤ 5 km kad je lokacija približna); ocjena = udaljenost + sličnost imena bez oznaka tipa ("HE", "TPP", "wind farm"…); pohlepno 1:1 | Jednostavno, objašnjivo, testirano |
| spojeno | id i položaj iz OSM-a; snaga, status, godina, operator iz GEM-a; oba izvora u `provenance` | Stabilni linkovi, bolji atributi |
| nejasno | slična tehnologija i blizina, ali slabo ime → `conflation.json` za pregled, **ne spaja se** | Bolje dva zapisa nego krivo spajanje |
| overrides | `overrides/conflation.yaml`: prisilno spoji / nikad ne spajaj | Ručne odluke preživljavaju svako ažuriranje |
| licenca | GEM = CC BY 4.0; zapisi s TransitionZero ID-om = CC BY-NC 4.0 (dopušteno, odluka #2) — zapisano po zapisu | Točna atribucija |
| web | pločice nose `sources` (i GEM link kad postoji); detalji i atribucija prikazuju stvarne izvore | Korisnik vidi odakle je koji podatak |

- [x] `gem/read.py`: čitanje (xlsx s naslovnim redovima i više listova, csv), mapiranje stupaca, jasne greške formata
- [x] `gem/normalize.py`: status, tehnologija, snaga (engleski format brojeva), godine, licenca; agregacija po lokaciji i statusu
- [x] `conflate.py`: kandidati, ocjena, 1:1 spajanje, izvještaj (`conflation.json`), overrides (`overrides/conflation.yaml`)
- [x] Shema: `provenance` za više izvora, s provjerom oblika id-a i dopuštenih licenci po izvoru
- [x] `build --gem PATH --overrides PATH`; GEM u manifestu (datoteka, SHA-256), `attributionSources` u `current.json`
- [x] Pločice i web: `sources`, GEM link, lokalizirana atribucija po izvorima, GEM id-jevi u linkovima
- [x] Testovi na izmišljenom uzorku (xlsx i csv), integracija, e2e; namjerno pokvarena pravila potvrdila da ih testovi hvataju
- [x] **Kad stigne prava datoteka:** pokrenuti uvoz, uskladiti nazive stupaca, pregledati `conflation.json` za HR
  - Pregled 2026-12-05: gotovo: GEM uvezen; spajanje dorađeno kasnije, `overrides/conflation.yaml`.
- [x] **Faza 2b — GEM datoteka u automatici** (plan 2026-09-16) — napravljeno, testirano:
  - R2: `sources/gem/<sha256>-<ime>` (nepromjenjivo) + pokazivač `sources/gem/current.json` (ime, SHA-256, vrijeme), pokazivač se piše zadnji
  - `energymap sources gem-upload FILE`: prvo provjeri da se datoteka čita i ima elektrane u opsegu, tek onda upload
  - `energymap sources gem-fetch`: javni pokazivač → preuzimanje → provjera SHA-256; 404 = build bez GEM-a (zapisano), ostale greške ruše build
  - workflow `gem-upload` (ručno, polje za link iz GEM-ova e-maila): korisnik ne treba Python na računalu
  - `osm-scheduled` i `osm-build` koriste GEM kad postoji
  - čišćenje buildova nikad ne dira `sources/`
- [x] **Pravno pitanje za kasnije:** baza se objavljuje pod ODbL-om (dopušta komercijalnu upotrebu), a sadrži i CC BY-NC zapise. Licenca je zapisana po zapisu i u `licenseNotes`, ali prije javnog lansiranja treba odlučiti izostavljaju li se ti zapisi iz preuzimanja ili se preuzimanje označava drukčije.
  - Pregled 2026-12-05: gotovo: odluka vlasnika 2026-11-08 (CC BY-NC zapisi ostaju u preuzimanju), 17-4 `web/src/seo/license.ts`.

### Faza 3 — ENTSO-E: proizvodnja i potrošnja kroz vrijeme (tehnički plan, 2026-09-16) — ✅ jezgra gotova, čeka token

Prvi cilj je korisnikov zahtjev "usporedba po mjesecima i godinama" (odjeljak gore); podaci uživo (Faza 6)
koriste isti klijent.

**Provjereno (dokumentacija ENTSO-E + izvorni kod entsoe-py, 2026-09-16):**
- jedna adresa `https://web-api.tp.entsoe.eu/api`, token kao `securityToken`; 400 zahtjeva/min (inače 10 min zabrane, HTTP 429); najviše 1 godina po zahtjevu
- A75 (proizvodnja po tipu): `documentType=A75`, `processType=A16`, `in_Domain`; serija s `outBiddingZone_Domain` je **potrošnja** (npr. pumpanje)
- A65 (potrošnja sustava): `documentType=A65`, `processType=A16`, `outBiddingZone_Domain`
- vrijeme `periodStart/periodEnd` u UTC, `yyyyMMddHHmm`; točka = početak + (pozicija − 1) × rezolucija; `curveType A03` = vrijednost vrijedi do sljedeće točke
- EIC: HR `10YHR-HEP------M`, SI `10YSI-ELES-----O`, HU `10YHU-MAVIR----U`, RS `10YCS-SERBIATSOV`, BA `10YBA-JPCC-----D`, ME `10YCS-CG-TSO---S`, AT `10YAT-APG------L`, IT `10YIT-GRTN-----B` (+ 7 talijanskih zona)
- **Nije provjereno:** objavljuje li se A75 za Italiju kao cjelinu → prvo cijela zemlja, a ako nema podataka, zbroj zona; korišteni izvor zapisuje se u podatke

| Dio | Rješenje | Zašto |
|---|---|---|
| klijent | `httpx`, token iz okruženja (nikad u logu), ograničenje brzine, ponovni pokušaj za 429/5xx, "nema podataka" kao zaseban ishod | Pouzdano i pristojno prema API-ju |
| parser | `xml.etree` bez ovisnosti o imenskom prostoru; A01 i A03 krivulje; smjer serije | Točno čitanje svih oblika koje ENTSO-E šalje |
| energija | MW × trajanje intervala → MWh; dan po lokalnom vremenu (Europe/Zagreb, isti za svih 8 zemalja) | Mjeseci i dani kako ih ljudi razumiju |
| rupe | pokrivenost po danu (0–1); dan bez podataka je `null`, **nikad 0** | Zahtjev: rupe se prikazuju kao rupe |
| izvor istine | dnevni zbrojevi po godini (`energy/daily/<godina>.json`); mjesečni i godišnji se **izvode** iz njih | Mjesečni i dnevni prikaz se ne mogu razići |
| tehnologije | ENTSO-E B-kodovi → naš rječnik (B11 + B12 → hidro, B18 + B19 → vjetar…) | Isti nazivi i boje kao na karti |
| ažuriranje | ponovno dohvaćanje zadnjih 7 dana (ENTSO-E naknadno ispravlja podatke) + nedostajući dani; jednokratno punjenje od 2015. | Malo zahtjeva, uvijek svježe |

- [x] `entsoe/client.py`: zahtjevi, ograničenje brzine (120/min), ponovni pokušaji za 429/5xx, "nema podataka", token nikad u logovima ni porukama
- [x] `entsoe/parse.py`: A75 i A65, krivulje A01/A03, smjer, rezolucije
- [x] `entsoe/energy.py`: dnevna energija i pokrivenost (i dani od 23/25 sati), mapiranje tehnologija, izvođenje mjeseci i godina
- [x] `entsoe/store.py`: dnevne godišnje datoteke, spajanje koje čuva bolje podatke, stroga validacija; `entsoe/fetch.py` s rezervnim putem za talijanske zone
- [x] CLI `energymap energy fetch|refresh`; testovi na XML-u prema dokumentiranom obliku
- [x] **Faza 3b — objava i dnevna automatika** (plan 2026-09-16) — napravljeno i testirano, čeka token:
  - R2: `energy/daily/<godina>-<sha12>.json` i `energy/periods-<sha12>.json` (nepromjenjivo, adresirano sadržajem) + `energy/current.json` (pišem zadnji)
  - `energymap energy pull`: novi runner preuzima objavljene godine (provjera SHA-256); 404 = prazno; ostale greške ruše posao
  - `energymap energy publish r2|dir`: validira sve godine, izvodi `periods`, uploada samo promijenjeno, pa pokazivač
  - zaštita: broj pokrivenih dana po zemlji i godini ne smije pasti u odnosu na objavljeno (osim uz `--allow-drop`)
  - čišćenje: brišu se samo datoteke koje ne koristi ni trenutni ni prethodni pokazivač (povratak ostaje moguć)
  - workflowi: `energy-daily` (svaki dan, zadnjih 7 dana) i `energy-backfill` (ručno, od zadane godine); issue pri neuspjehu
- [x] **Faza 3c — web prikaz "Proizvodnja kroz vrijeme"** (plan 2026-09-16) — napravljeno; stvarni izgled provjeriti kad stignu pravi podaci:
  - novi prikaz uz kartu (računalo: široka ploča ispod karte; mobitel: puni zaslon), stanje u URL-u (`view=energy`, zemlja, mjeseci/godine, usporedba godina, raspon datuma)
  - podaci: `energy/current.json` → `periods` (mali) odmah; dnevne godišnje datoteke tek za proizvoljni raspon
  - grafikoni (Chart.js, učitava se tek kad zatreba): složeni stupci po izvoru po mjesecu + linija potrošnje; usporedba istog mjeseca kroz godine za odabrani izvor; raspon → zbrojevi i udjeli u potrošnji
  - rupe: nepotpuni mjeseci svjetliji i označeni ("podaci za 12 od 31 dana"), prazni mjeseci bez stupca, nikad 0
  - tekst u sučelju: "proizvodnja po izvoru", a udio u potrošnji kao posebna brojka (vidi napomenu o značenju)
  - pristupačnost: svaki grafikon ima tablicu s istim brojkama (prebacivanje graf/tablica)
  - testni podaci: pipeline skripta generira označene izmišljene godišnje datoteke samo za razvoj i e2e
- [x] **Kad stigne token:** provjeriti Italiju (cijela zemlja ili zone), BA i ME pokrivenost, stvarni oblik odgovora; zatim jednokratno punjenje od 2015.
  - Pregled 2026-12-05: gotovo: `energy-backfill` uspio 2026-11-16; Italija nacionalni kod.
- [x] **Tvoj dio:** registracija na transparency.entsoe.eu i e-mail na transparency@entsoe.eu s naslovom "Restful API access" (odgovor do 3 radna dana); token kao GitHub tajna `ENTSOE_TOKEN`
  - Pregled 2026-12-05: gotovo: secret `ENTSOE_TOKEN`, `SCHEDULE_ENTSOE=true`.
- [ ] Planirani prijenosni projekti (TYNDP) — nakon vremenskih serija

### Faza 4 — Web stranica (tehnički plan, 2026-09-16) — ✅ potvrđeno uz izmjenu podloge

**Cilj MVP-a:** istraživač stvarne mreže na karti. Dashboard s tokovima, cijenama i grafikonima proizvodnje iz prototipa dolazi u Fazi 6, **tek sa stvarnim ENTSO-E podacima**. U produkciji se nikad ne prikazuju izmišljene brojke.

**Tehnologija (verzije provjerene 2026-09-16):**

| Dio | Izbor | Zašto / napomena |
|---|---|---|
| Build | Vite 8 + React 19 | Brzo, standardno, statični izlaz za Pages |
| Jezik | TypeScript **6.0.x** (ne 7) | typescript-eslint 8.70 podržava TS < 6.1; bez njega nema provjera poput `no-floating-promises` |
| Karta | MapLibre GL JS 6 + `pmtiles` 4 | Otvoreni kod, WebGL, čita PMTiles izravno s R2 |
| Podloga | **MapTiler Cloud**, stilovi `dataviz` / `dataviz-dark` (odluka korisnika 2026-09-16), preko običnog MapLibrea | Ključ ograničen na naše domene; MapTiler logo mora biti vidljiv; kvota besplatnog plana oko 5 000 učitavanja mjesečno. ⚠️ Besplatni plan je samo za nekomercijalnu upotrebu (uvjeti MapTilera) i staje pri prekoračenju limita → **pričuvna podloga** iz vlastitog sloja granica u `grid.pmtiles`; karta radi i bez MapTilera |
| Grafikoni | Chart.js 4 (učitava se tek kad zatreba) | Isti kao u prototipu, mali |
| Ikone | lucide-react | Iste kao u prototipu |
| Stil | CSS moduli + tokeni iz prototipa (CSS varijable) | Dizajn sustav već postoji; bez dodatnog alata |
| Stanje | URL kao izvor istine (pogled, slojevi, filtri, odabrani objekt), validiran `zod`-om | Svaki prikaz se može podijeliti linkom |
| Kvaliteta | ESLint (typescript-eslint strictTypeChecked), Prettier, Vitest + Testing Library, Playwright | Jedinični, komponentni i e2e testovi + snimke zaslona |
| Hosting | Cloudflare Pages, deploy iz GitHub Actions (wrangler) samo kad sve provjere prođu; pregledne verzije za PR | Nema objave koda koji nije prošao provjere |

**Značajke MVP-a:**
- Karta s podlogom i slojevima: vodovi (boja po naponu, isprekidano za izgradnju/plan, istaknuti interkonektori i HVDC), trafostanice, elektrane (boja po tehnologiji, veličina po snazi)
- Uključivanje slojeva i filtri: status, tehnologija, minimalna snaga, naponske razine, zemlja
- Klik na objekt → panel s detaljima, izvorom i linkom "Uredi u OpenStreetMapu" (na mobitelu donji list)
- Pretraga po imenu (elektrane, trafostanice)
- Pregled po zemlji: instalirana snaga po tehnologiji **prema OSM-u**, jasno označeno kao nepotpuno do Faze 2 (GEM)
- Legenda, atribucija po stvarnim izvorima builda (OSM/ODbL, GEM, EMODnet, Natural Earth, MapTiler kad je uključen), linkovi na preuzimanje baze
- Svijetla i prigušena tamna tema, HR/EN (čeka odluku #4), pristupačnost WCAG 2.2 AA

**Dodaci pipelineu (Faza 4a):**
- `search.json.gz` po buildu: id, ime, sloj, zemlja, koordinate
- `stats.json` po buildu: snaga i broj elektrana po zemlji, tehnologiji i statusu; kilometri vodova po naponu
- Sloj `countries` u `grid.pmtiles` (Natural Earth, kod države i oznaka je li u opsegu): pričuvna podloga i isticanje regije
- Imena država u sučelju iz preglednika (`Intl.DisplayNames`), bez dodatnih podataka

**Otpornost i sigurnost:**
- `current.json` se validira; ako podaci nisu dostupni, stranica to jasno kaže i nudi ponovni pokušaj
- Error boundary oko karte, svakog sloja i svakog panela
- `_headers`: CSP (samo naša domena podataka i api.maptiler.com), `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`
- Bez kolačića i bez praćenja u MVP-u

**Proračun performansi:** početni JS ≤ 400 KB gzip (MapLibre je najveći dio), LCP < 2,5 s na 4G, 60 fps pri pomicanju karte na srednjem mobitelu.

**Struktura:**
```
web/
  src/app/        ljuska, rute, tema, jezik
  src/map/        MapLibre, stilovi slojeva, podloga, interakcije
  src/data/       učitavanje i validacija current.json, search, stats
  src/panels/     detalji, filtri, pregled, legenda
  src/ui/         gumbi, list, ikone, tokeni
  src/i18n/       hr.ts, en.ts (tipizirani rječnici, bez biblioteke)
  e2e/            Playwright s lokalnim testnim PMTiles
  public/_headers, fonts/, sprites/
```

**Redoslijed:**
- [x] 4a: indeks pretrage (`search.json`), `stats.json`, sloj `countries` (`boundaries.pmtiles`) i objava na R2
- [x] 4b: kostur (Vite 8, TS 6.0, ESLint strictTypeChecked, Prettier, Vitest), CI `web` s Pages deployem i preglednim verzijama
- [x] 4c: karta, MapTiler/rezervna podloga, slojevi sa stilovima (validirani službenim validatorom); e2e na PMTiles iz pravog pipelinea
- [x] 4d: filtri i slojevi u URL-u, legenda (sama se sklopi dok su detalji otvoreni)
- [x] 4e: panel s detaljima, pretraga (bez dijakritika), pregled po zemlji
- [x] 4f: teme, HR/EN, ARIA (tabovi, combobox, landmarkovi), mobilna traka s listovima; JS: ljuska ~112 KB gzip, karta ~286 KB gzip naknadno
- [ ] 4f-2: izmjeriti LCP i fps na stvarnim podacima i stvarnom mobitelu (ovdje nije moguće)
  - Pregled 2026-12-05: djelomično: živa stranica izmjerena 2026-11-16 (karta spremna 4,1 s računalo, 4,6 s mobitel); LCP i fps sa stvarnog mobitela nema.
- [x] 4g: 20 e2e testova (računalo + mobitel) sa snimkama, `_headers` s CSP-om
- [x] 4g-2: prvi produkcijski deploy i provjera MapTiler stila i loga na preglednoj verziji
  - Pregled 2026-12-05: gotovo: gridatlas.eu, posao `web` objavljuje svaki dan.
- [x] **Tvoj dio:** Cloudflare Pages projekt `energetska-karta` + API token (Pages: Edit) kao GitHub tajne
  - Pregled 2026-12-05: gotovo: secreti `CLOUDFLARE_*`, `PAGES_PROJECT`.
- [x] **Tvoj dio:** MapTiler račun, API ključ ograničen na `energetska-karta.pages.dev` i `localhost`, spremljen kao GitHub tajna `MAPTILER_KEY`
  - Pregled 2026-12-05: gotovo: secret `MAPTILER_KEY` (ograničenje domena nije provjerljivo odavde).

### Faza 5 — Automatsko ažuriranje (tehnički plan, 2026-09-16) — ✅ napravljeno, čeka prvo pokretanje

**Problem koji rješava:** na čistom GitHub runneru nema prethodnog builda, pa bi zaštita "pad > 10 % = stop" bila tiho isključena. Usporedba mora ići s onim što je **stvarno objavljeno** na R2.

**Tok (tjedno, ponedjeljak 03:00 UTC, i ručno):**
`preuzmi (keš po MD5) → build uz baseline iz objavljenog current.json → diff s objavljenom bazom → pločice → objava → izvještaj`

| Dio | Rješenje | Zašto |
|---|---|---|
| baseline | `--baseline-url`: brojevi iz javnog `current.json`; 404 = prvi build (dopušteno, zapisano); svaka druga greška ruši build | Zaštita od pada radi i na praznom runneru; nedostupan R2 nikad ne isključuje zaštitu tiho |
| diff | Usporedba po `id` s objavljenim `*.ndjson.gz`: novo, uklonjeno, promijenjeno (bez `retrievedAt`, koji se mijenja svaki put); po sloju i zemlji; do 10 primjera | Vidi se *što* se promijenilo, ne samo koliko |
| izvještaj | `diff.json` u buildu (objavljuje se uz ostalo) + Markdown u sažetku GitHub posla | Pregled bez preuzimanja artefakta; kasnije "Što je novo" na stranici |
| keš | `actions/cache` za `data/raw` | Geofabrik se ne opterećuje; MD5 provjera ionako preskače nepromijenjeno |
| neuspjeh | Automatski GitHub issue (ili komentar na postojeći otvoreni) s linkom na posao | Pad ne ostaje neprimijećen; stara verzija ostaje objavljena |
| ovisnosti | Dependabot (pip, npm, GitHub Actions), tjedno | Dugoročno održavanje bez ručnog praćenja |
| svježina | Stranica ističe podatke starije od 14 dana | Korisnik vidi ako automatika stane |

- [x] `baseline.py`: čitanje objavljenog `current.json` i slojeva (404 = prva objava; ostale greške ruše build)
- [x] `diff.py`: usporedba i Markdown izvještaj (HR)
- [x] `build --baseline-url`, naredba `energymap diff`, `diff.json` u objavi (i u `current.json`)
- [x] Workflow `osm-scheduled.yml` (raspored, keš, izvještaj, issue pri neuspjehu); `osm-build` dijeli isto zaključavanje i istu usporedbu
- [x] `dependabot.yml` (TypeScript zadržan ispod 6.1 zbog typescript-eslinta)
- [x] Web: upozorenje za podatke starije od 14 dana
- [x] Testovi za sve gore (baseline, diff, integracija, CLI, statusna traka); namjerno pokvaren kod potvrdio da ih testovi hvataju
- [x] **Tvoj dio (kasnije):** isti R2 podaci kao za `osm-build` + varijabla `DATA_BASE_URL`; nakon prve uspješne objave varijabla `SCHEDULE_OSM=true` (raspored je isključen dok je ne postaviš)
  - Pregled 2026-12-05: gotovo: `DATA_BASE_URL`, `SCHEDULE_OSM=true`, `osm-scheduled` uspješan.

### Faza 6 — Podaci uživo i proširenja (vidi tablicu "Proširenje")
- [x] **Faza 6A — tokovi preko granica i cijene (pipeline)** (plan 2026-09-16) — napravljeno i testirano, čeka token:
  - provjereno u entsoe-py: 14 granica unutar opsega (AT–HU, AT–IT, AT–SI, HU–HR, HU–RS, HU–SI, SI–HR, SI–IT, RS–BA, RS–HR, RS–ME, ME–BA, ME–IT, BA–HR; **HR–ME ne postoji**); A11 tok X→Y = `out_Domain` X, `in_Domain` Y; A44 s `contract_MarketAgreement.type=A01`, vrijednost `price.amount`, više serija → redni broj 1
  - prozor: jučer 00:00 do prekosutra 00:00 (lokalno), jer se cijene za sutra objavljuju oko podneva
  - neto tok po satu = tok X→Y − tok Y→X; sat se računa samo ako su oba smjera potpuna
  - cijene po zoni trgovanja (HR, SI, HU, RS, AT, talijanske zone), satni prosjek iz 15-minutnih vrijednosti; BA i ME nemaju burzu → zapisano kao "nema podataka", ne greška
  - `live/current.json` (kratki keš), zamjenjuje se samo ako ima barem neke podatke; inače ostaje zadnje dobro stanje
  - workflow svaki sat
- [x] **Faza 6B — web: tokovi i cijene na karti** (plan 2026-09-16) — napravljeno; izgled provjeriti na stvarnim podacima:
  - sloj "Tokovi i cijene" u popisu slojeva (URL `live=1`), odabrani sat u URL-u (`lt=2026-09-16T13+02`, s UTC pomakom zbog dana promjene sata; stari oblik bez pomaka i dalje radi); bez odabira: trenutni sat
  - geometrija: luk između točaka unutar zemalja (fiksne točke, kao u prototipu), smjer = smjer neto toka, debljina ∝ MW, vrh strelice kao mali trokut (GeoJSON), pa radi i na rezervnoj podlozi bez fontova
  - brojke (MW, €/MWh) kao HTML oznake na karti, ne kao tekst u stilu (rezervna podloga nema fontove)
  - GeoJSON izvor ide kroz isti `setStyle(diff)` put kao ostali slojevi
  - traka na dnu karte: klizač kroz 72 sata s oznakama jučer/danas/sutra, tablica tokova i cijena za odabrani sat, napomena o zemljama bez burze i granicama bez podataka
  - sat bez podatka: nema strelice ni broja (ne 0)
  - `live/current.json` 404 → sloj javlja "još nije objavljeno"
  - testni podaci: pipeline skripta generira označeni `live/current.json` kroz pravi `collect()` s izmišljenim izvorom
- [x] **Faza 6C — Jadran: EMODnet cjevovodi i vjetroelektrane na moru** (plan 2026-09-16) — napravljeno i testirano; stvarni podaci prvi put u GitHub Actions (`emodnet-update`):
  - **provjereno:** WFS `https://ows.emodnet-humanactivities.eu/wfs` daje GeoJSON; slojevi `emodnet:pipelines` (stupci iz dokumentiranog odgovora: name, status, medium, operator, size_in, length_m, year, from_loc, to_loc, country_co), `emodnet:windfarms` i `emodnet:windfarmspoly` (name, n_turbines, power_mw, status, start/year, dist_coast, area_sqkm; statusi su se mijenjali između verzija)
  - **nalaz:** EMODnetove stvarne trase *energetskih kabela* dolaze samo iz DE, FR, NL i NO izvora, pa Jadran nije pokriven; jadranski kabeli (MONITA, otočni) već dolaze iz OSM-a kao vodovi vrste "kabel"
  - **ograničenje:** iz razvojnog okruženja EMODnet nije dostupan (mrežni filtar), pa se stvarni podaci prvi put dohvaćaju u GitHub Actions; kod glasno javlja neočekivan oblik podataka
  - izvor se sprema kao GEM: `sources/emodnet/` na R2 (mjesečno osvježavanje, provjera prije spremanja); buildovi koriste spremljenu kopiju, pa ispad EMODneta ne ruši tjedni build
  - novi sloj `pipelines` (podmorski cjevovodi: medij, status, operator, promjer, duljina); stari buildovi bez tog sloja i dalje se mogu objaviti (povratak)
  - vjetroelektrane na moru ulaze u sloj elektrana; preskaču se ako na 5 km već postoji vjetroelektrana iz OSM-a ili GEM-a
  - licenca: EMODnet dopušta ponovnu upotrebu uz navođenje izvora → atribucija "EMODnet Human Activities"
  - web: sloj "Cjevovodi (more)" u popisu slojeva, legenda, detalji; testni podaci označeni
- [x] Zakazani job za ostale `/live/*.json` s validacijom i "zadnje dobro stanje" logikom
  - Pregled 2026-12-05: gotovo: `live-hourly.yml` svaki sat.
- [x] Odabrani slojevi A–M (prema odluci #5)
  - Pregled 2026-12-05: gotovo: odluka #5: A, F, I; sva tri postoje.
- [x] Statistike po zemlji (miks proizvodnje, planirani kapacitet)
  - Pregled 2026-12-05: gotovo: stranice zemalja (54-3), kapaciteti KC2/KC3.
- [x] Podatkovni centri, plinovodi
  - Pregled 2026-12-05: gotovo: 7B, 7C (44-4).

## Pregled i popravci 2026-09-17 (nakon gubitka datoteka iz projekta)

**Polazište:** najnovija kopija (ona s Fazama 6B i 6C). Sve provjere su prolazile, ali pregled snimki zaslona i
workflowa našao je greške koje testovi nisu pokrivali.

### Napravljeno (potvrđeno: "provjeri, popravi")

| # | Nalaz | Rješenje | Kako je provjereno |
|---|---|---|---|
| 1 | Računalo: statusna traka prekrivala je dno trake "Tokovi i cijene" (dva elementa, svaki sa svojim `bottom`) | Jedan donji **dok** u `App` (stupac: tokovi iznad, status ispod). Trake više ne znaju gdje stoje; položaj određuje dok | novi `e2e/layout.spec.ts`: svaki par vidljivih plutajućih elemenata se ne smije sjeći, i s otvorenom tablicom |
| 2 | Mobitel: traka tokova prekrivala je mjerilo i **atribuciju** (mora biti uvijek vidljiva) | Na mobitelu je `main` stvarni stupac: karta, traka tokova, traka s gumbom. Trake uzimaju prostor od karte, pa MapLibreove kontrole same ostaju iznad; nema mjerenja visine u JS-u ni ručnih pomaka | isti test, projekt "mobile" |
| 3 | Niski prozor (1024 × 640): otvorena legenda ulazila je u gumbe za zumiranje | Legenda ima najveću visinu i kliže unutar sebe | isti test, mali prozor |
| 4 | "Detalji prekrivaju gumbe za zumiranje" iz prvog pregleda | **Nije bila greška** (mjerenje okvira: nema presjeka; linija na snimci bila je granica iz testnih podataka). Ostaje pokriveno testom | L-032 |
| 5 | Zakazani poslovi padali bi od prvog dana (`live-hourly` 24 puta dnevno do dolaska tokena) | Raspored je izričit prekidač: `SCHEDULE_OSM` (osm-scheduled, emodnet-update) i `SCHEDULE_ENTSOE` (energy-daily, live-hourly). Ručno pokretanje nije ograničeno i bez tajni i dalje glasno pada | `pipeline/tests/test_workflow_rules.py` (namjerno uklonjen uvjet ruši test), actionlint |
| 6 | Pages deploy crven do postavljanja Cloudflarea | Ime projekta je varijabla `PAGES_PROJECT`; bez nje se deploy preskače, provjere i e2e rade uvijek | isti test |
| 7 | GitHub gasi raspored nakon 60 dana bez aktivnosti | Bez lažnih commitova: opisano u `PRIPREMA.md` (odjeljak Održavanje) i `infra/README.md`; stranica pokazuje zastarjele podatke | — |
| 8 | Nema licence koda | `LICENSE` (MIT), README, `pyproject.toml`, `package.json` | instalacija paketa prijavljuje `MIT` |
| 9 | Promjer cjevovoda samo u inčima | "305 mm (12 in)" | jedinični test |
| 10 | Neusklađenosti u ovom dokumentu (Protomaps, dvostruke stavke, tablica rasporeda) | Ispravljeno na mjestu | — |

Pravilo za mobitel koje test provodi: otvoreni donji list (detalji, filtri) smije prekriti ono ispod sebe (traku tokova,
mjerilo, atribuciju) jer ga korisnik sam otvara i zatvara; gumbi i statusna traka ostaju slobodni uvijek.

Stanje nakon popravaka: pipeline 462 testa (s tippecanoeom, ništa preskočeno), web 197 jediničnih + 62 e2e pokretanja
(računalo i mobitel; 61 prolazi, 1 namjerno preskočen jer mali prozor vrijedi samo za računalo), ruff, mypy --strict, ESLint, Prettier, actionlint, produkcijski build — sve prolazi.

### Dogovoreni opseg koji još nije napravljen (svaki traži vlastiti plan i, većinom, novi ključ)
- [x] **Sloj F — plin (GIE AGSI+/ALSI: skladišta i LNG)**: jedini od tri odabrana sloja (odluka #5: A, F, I) bez koda.
  Treba besplatni GIE API ključ → kad krene, dodati račun u `PRIPREMA.md`.
  - Pregled 2026-12-05: gotovo: Faza 37 skladišta, LNG-1 do LNG-4, `gas-daily`.
- [x] **Sloj A — proizvodnja i potrošnja uživo** (satni miks, neto pozicije, traka ključnih brojki iz prototipa):
  napravljeni su tokovi i cijene (6A/6B) i povijest (Faza 3), ali ne i satni miks/potrošnja.
  - Pregled 2026-12-05: gotovo: MixCard, „CO₂ sad”, semafor, `live-hourly`.
- [ ] **Planirani projekti mreže (TYNDP / PCI-PMI)**: u opsegu MVP-a, nema koda. Do tada planirano dolazi samo iz OSM-a i GEM-a.
- [x] **ENTSO-E kapaciteti, mjesečno**: `capacity-monthly.yml` (2026-11-27, vidi „ENTSO-E kapaciteti”).
- [x] Faza 1c (`type=site` relacije): odluka tek nakon prvog stvarnog manifesta. — napravljeno 2026-12-05, vidi „Faza 1c” na kraju

### Poznato, nije dirano
- U `lessons.md` nedostaje broj L-027 (preskočen ili izgubljen s datotekama); sadržaj se ne može rekonstruirati.
- `web.yml` umeće ime grane u naredbu za deploy; pokreće se samo za grane ovog repozitorija (ne za forkove), pa je
  rizik ograničen na suradnike s pravom pisanja. Pri sljedećoj izmjeni prebaciti u `env` (L-020).

**I dalje čeka korisnika (nepromijenjeno):** GitHub repozitorij, R2, Pages, MapTiler, ENTSO-E token, GEM datoteka,
povratna informacija na dizajn, pravno pitanje ODbL + CC BY-NC prije javnog lansiranja. Nijedan stvarni podatak još
nije prošao kroz sustav — prvi `osm-build` za HR je sljedeći stvarni test.

## Faza 7 — paritet slojeva s referentnom kartom, za regiju (prijedlog 2026-09-17, čeka potvrdu)

**Zahtjev korisnika:** svi mali dalekovodi, podatkovni centri i sve ostalo što ima opengridworks.com, ali za našu regiju.

**Kako je pregledano:** njihovi uvjeti korištenja (pročitani 2026-09-17) izričito zabranjuju pregledavanje AI agentima,
preuzimanje podataka i pločica te korištenje usluge "ili znanja stečenog iz nje" za izradu proizvoda koji je oponaša.
Zato kartu **nisam otvarao ni prihvaćao uvjete**; popis slojeva složen je iz javnih članaka o njoj (Fast Company,
Digital Substation, Medium, Hacker News, Tricuatro, Substack). Pravilo za nas: gradimo isključivo iz primarnih otvorenih
izvora, ne kopiramo njihove podatke, pločice, tekstove ni izgled. (Nisam pravnik; ako projekt postane javno vidljiv
kao "regionalna verzija" te karte, vrijedi pitati pravnika.) U ovom dokumentu formulaciju "po uzoru na" treba
zamijeniti opisom vlastitog cilja.

| Sloj na referentnoj karti | Njihov izvor | Kod nas danas | Izvor za regiju | Licenca | Ocjena |
|---|---|---|---|---|---|
| Vodovi visokog i srednjeg napona | OSM (+HIFLD za SAD) | ✅ **napravljeno u 7A**: prijenos + sloj distribucije | OSM: `power=line` < 60 kV i `power=minor_line` (35/20/10 kV) | ODbL | ✅ |
| Trafostanice | OSM | ✅ **napravljeno u 7A** (i distribucijske) | OSM: `substation=minor_distribution`; `power=transformer` namjerno izostavljen | ODbL | ✅ osim stupnih transformatora |
| Elektrane po tehnologiji i snazi | OSM, GEM, EIA | ✅ OSM + GEM (čeka datoteku) | — | — | Imamo |
| Baterije | kao tehnologija elektrane | ✅ u rječniku tehnologija | — | — | Imamo |
| **Podatkovni centri** | Epoch AI, IM3/PNNL (pretežno SAD) | ❌ | OSM (`telecom=data_center`, `building=data_center`) + ručni, verzionirani popis `overrides/datacenters.yaml` iz javnih objava operatora (svaki zapis s izvorom) | ODbL; vlastiti popis | **Izvedivo**, ali nepotpuno: za regiju ne postoji otvorena cjelovita baza. Komercijalni popisi (Data Center Map, Baxtel…) nemaju otvorenu licencu → ne preuzimamo. U sučelju jasno označiti "nepotpuno" |
| Plinovodi (kopno) | HIFLD (SAD) | ❌ (imamo samo morske, EMODnet) | OSM `man_made=pipeline` + GEM Global Gas Infrastructure Tracker (trase, status, planirano) | ODbL; CC BY 4.0 | Izvedivo; GEM traži još jedno preuzimanje uz registraciju (isti postupak kao za elektrane) |
| LNG i skladišta plina | — (nemaju) | ❌ planirani sloj F | GIE AGSI+/ALSI + GEM LNG tracker | uvjeti GIE; CC BY 4.0 | Već u planu (sloj F), traži GIE ključ |
| Planirani prijenosni projekti | OurGridFuture (SAD) | ◐ samo `proposed:`/`construction:` iz OSM-a | EK: karta projekata PCI/PMI (javni ArcGIS servis) + ENTSO-E TYNDP popis | **provjeriti prije koda** | Izvedivo nakon provjere licence; već u opsegu MVP-a |
| Punionice za električna vozila | AFDC (SAD) | ❌ kandidat L | OSM `amenity=charging_station` | ODbL | Izvedivo odmah; puno točaka (IT, AT) → tek od visokog zooma |
| Rizik od poplava / vode | WRI Aqueduct | ❌ | WRI Aqueduct (CC BY 4.0) ili JRC karte opasnosti od poplava (EU) | otvoreno | Izvedivo, niži prioritet; poligoni, zaseban PMTiles |
| Podmorski telekomunikacijski kabeli | TeleGeography | ❌ | TeleGeography | CC BY-NC-SA → ne smije u ODbL preuzimanje | Mala vrijednost za Jadran; **predlažem izostaviti** |
| Optička infrastruktura, koridori (ROW), "hpoints" | nejasno / SAD | ❌ | nema otvorenog izvora za regiju | — | Izostaviti |
| Statistika instalirane snage po zemlji | vlastiti izračun | ✅ `stats.json` + Pregled | — | — | Imamo |
| Razvoj kroz godine | godina puštanja u pogon | ❌ kandidat M | GEM `commissioningYear` (OSM `start_date` je rijedak) | — | Nakon što stigne GEM |
| Globus, satelitska podloga | MapLibre, NASA | ❌ | MapLibre globus; MapTiler satelit (besplatni plan) | — | Kozmetika; za regionalnu kartu globus nema smisla |
| Stanje u URL-u, detalji na klik, pretraga | ✅ | ✅ | — | — | Imamo |
| Tokovi, cijene, povijest proizvodnje, Jadran | **nemaju** | ✅ | — | — | Naša prednost |

### Tehničke posljedice "svih malih vodova" (najveća stavka)
- `MIN_VOLTAGE_KV` prestaje biti granica uvoza i postaje granica **prikaza**: nova klasa napona "< 60 kV" + `minor_line`
  kao vrsta voda; u pločice ulaze tek od z10–z11, distribucijske trafostanice od z12.
- Pravilo iz L-009 ostaje: nema `--drop-*` opcija, prevelika pločica ruši build. Zato prije stiliziranja treba
  **izmjeriti**: broj objekata po zemlji i najveća z10–z14 pločica za Italiju i Austriju (tamo je `minor_line` masovno
  ucrtan). Brojeve ne mogu dobiti odavde (Geofabrik i taginfo nisu dostupni iz ovog okruženja), pa ih daje prvi stvarni
  build; manifest treba dobiti brojače po klasi napona.
- Ako z10 pločice budu prevelike: mali vodovi idu u **zaseban** `distribution.pmtiles` (z11–z14), koji se učitava tek
  kad je sloj uključen. Osnovna karta ostaje brza, a proračun performansi iz Faze 4 vrijedi i dalje.
- Pokrivenost srednjeg napona u OSM-u je neujednačena (dobra u AT, SI i dijelovima IT; slaba u BA, ME, RS). Sloj se zato
  zove "Distribucijski vodovi (prema OSM-u, nepotpuno)", a ne "svi vodovi". Operatori distribucije (HEP ODS i dr.) ne
  objavljuju otvorene trase.
- Web: nova boja i tanja linija za klasu "< 60 kV", filtar napona dobiva još jednu stavku, sloj je zadano **isključen**.
  Podatkovni centri su zadano uključeni (malo ih je), punionice zadano isključene.

### Predloženi redoslijed (svaki korak je zaseban, provjerljiv i objavljiv)
- [x] **7A — mali vodovi i distribucijske trafostanice (OSM)**: uvoz, brojači u manifestu, mjerenje pločica, odluka jedan ili dva PMTiles-a, stil, filtar, e2e
  - Pregled 2026-12-05: gotovo: Faza 7A napravljena 2026-09-17.
- [x] **7B — podatkovni centri**: OSM + `overrides/datacenters.yaml`, novi sloj `datacenters` (ime, operator, snaga u MW kad je javno poznata, status), oznaka nepotpunosti
  - Pregled 2026-12-05: gotovo: Faza 7B napravljena 2026-09-18.
- [x] **7C — plin na kopnu**: OSM plinovodi u postojeći sloj `pipelines` (isti model kao EMODnet), zatim GEM plinski tracker kad ga preuzmeš; ide zajedno sa slojem F
  - Pregled 2026-12-05: gotovo: 44-4, build 20261123T134649Z.
- [x] **7D — punionice (OSM)**: točke od z11, zadano isključeno
  - Pregled 2026-12-05: gotovo: Faza 7D napravljena 2026-09-18.
- [ ] **7E — planirani prijenosni projekti**: prvo provjera uvjeta EK servisa i TYNDP-a, tek onda kod
- [ ] **7F — razvoj kroz godine** (nakon GEM-a), rizik od poplava (po želji)
  - Pregled 2026-12-05: djelomično: vremeplov napravljen (`timeline.json`, `TimeBar`); rizik od poplava (po želji) nije započet.
- Izostavljamo: telekomunikacijski kabeli, optika, ROW, globus.

**Ovisnosti o tebi:** za 7A, 7B i 7D ništa novo. Za 7C drugo GEM preuzimanje (Global Gas Infrastructure Tracker). Za
7B je najvrednije ako imaš vlastiti popis podatkovnih centara u regiji koji smijemo objaviti.

### Faza 7A — napravljeno (2026-09-17)

**Stanje:** pipeline 495 testova (s tippecanoeom, ništa preskočeno), web 218 jediničnih, 72 e2e pokretanja,
ruff, mypy --strict, ESLint, Prettier, actionlint, produkcijski build — sve prolazi. Snimke zaslona pregledane.

**Što se promijenilo u odnosu na plan:**
- Deklarirati izvor pločica i ostaviti ga neupotrijebljenim **nije** besplatno: MapLibre pročita zaglavlje
  arhiva čim izvor postoji (L-036). Izvor se zato dodaje tek kad se sloj crta, a e2e test broji zahtjeve.
- Pri uvođenju klase „< 60 kV" ispravio sam pravilo u TypeScriptu, a ne i isti izraz za kartu (L-035).
  Sada postoji test koji izraz izvršava i uspoređuje s funkcijom.
- `INTERACTIVE_LAYERS` je dosad vraćao ime prekidača, što je slučajno bilo isto kao ime sloja u pločici.
  Za distribuciju to više ne vrijedi, pa sada vraća ime sloja u pločici (L-038). Time je usput popravljeno
  i razrješavanje dijeljenog linka: išlo je samo po `grid.pmtiles`, a sada po svim izvorima koje stil ima.
- `power=transformer` namjerno nije uključen.

**Mjerenje koje i dalje čeka stvarne podatke:** broj objekata po zemlji i veličina z10–z11 pločica za
Italiju i Austriju. Ako pločica bude prevelika, build **pada** (dokazano u 7A-0), pa se to ne može
previdjeti; rješenje je tada podizanje zoom praga, ne tiho izbacivanje.

### Faza 7A — distribucijska mreža (mali vodovi i trafostanice) — plan 2026-09-17, potvrđeno "kreni od 7A"

**Cilj:** ono što je danas izvan uvoza (`power=minor_line`, vodovi i kabeli ispod 60 kV, trafostanice
`minor_distribution`) ući će u bazu i na kartu kao **zaseban sloj "Distribucijska mreža"**, zadano isključen,
vidljiv tek od z10. Prijenosna mreža (≥ 60 kV) ostaje netaknuta: isti slojevi, isti brojevi, isti izgled.

**Zašto zaseban PMTiles, a ne novi atribut u `grid.pmtiles`** (odluka, ne mjerenje):
1. sloj je zadano isključen, a u `grid.pmtiles` bi njegove bajtove preuzimao **svaki** posjetitelj;
2. raspon zooma mu je z10–z14, a `grid` ide od z3 — spajanje bi značilo prazne atribute na svim nižim zoomovima;
3. ako distribucija prepuni pločicu, ruši se **samo** taj build sloja, a ne i prijenosna mreža.
MapLibre ne dohvaća pločice izvora koji nema nijedan vidljiv sloj, pa isključen sloj = nula prometa. To nije
pretpostavka nego se **provjerava e2e testom** koji gleda mrežne zahtjeve (ako se pokaže suprotno, izvor se
dodaje tek pri uključivanju sloja).

| Dio | Odluka | Zašto |
|---|---|---|
| model zapisa | **bez promjene sheme**: distribucijski vod je `TransmissionLine`, trafostanica je `Substation` | isti podaci, ista polja; razlikuje ih samo uloga, a uloga određuje **u koju datoteku** zapis ide |
| uloga | `tags.py`: `line_role()` i `substation_role()` vraćaju `transmission` ili `distribution`, umjesto dosadašnjih `is_*` provjera koje su vraćale "ulazi / ne ulazi" | pravilo ostaje na jednom mjestu, a "ne ulazi" se svodi na busbar/bay |
| kabel bez napona | dosad odbačen, sad ide u distribuciju | ništa se više ne baca tiho; najniža razina pouzdanosti dobiva najniži sloj |
| `power=transformer` | **ne ulazi** u 7A | to su stupni transformatori, ogroman broj, a nisu vodovi; zaseban zadatak ako zatreba |
| datoteke | `distribution_lines.ndjson`, `distribution_substations.ndjson` uz postojeće; oba **neobavezna** sloja | stariji buildovi ih nemaju i moraju ostati objavljivi (povratak) |
| pločice | novi arhiv `distribution.pmtiles`, z10–z14, slojevi `distribution_lines` i `distribution_substations` | imena su jedinstvena među arhivima, pa priprema slojeva ostaje "jedna datoteka po sloju" |
| zoom | vod: ≥ 30 kV od z10, ostalo od z11; trafostanica: ≥ 30 kV od z11, ostalo od z12 | na z10 se vidi zemlja i smisleno je samo 35/30 kV; niže razine su gradska mjerila |
| naponska klasa | nova klasa **`<60`** u pipelineu i na webu (dosad je sve ispod 110 padalo u `60-109`) | 20 kV vod ne smije se prikazivati kao 60–109 kV |
| statistika i pretraga | **ostaju samo prijenosna mreža** | pokrivenost distribucije u OSM-u je preneujednačena; zbroj kilometara po zemlji bio bi obmana, a indeks pretrage preuzima svaki posjetitelj |
| preuzimanja | distribucijske datoteke se objavljuju uz ostale | ODbL traži dostupnost izvedene baze |
| web: ključevi | razdvajaju se dva pojma koja su dosad slučajno bila isti popis: `LAYER_KEYS` (prekidači na karti, sad i `distribution`) i `DOWNLOAD_KEYS` (datoteke za preuzimanje) | prekidač je jedan, datoteke su dvije |
| zadano stanje | `DEFAULT_LAYER_KEYS` = sve osim `distribution` | sloj je zadano isključen; stari linkovi bez `l=` dobivaju isto ponašanje |

**Rizik koji 7A prvi put stvarno izlaže: prevelika pločica.** Dokumentacija modula `tiles.py` tvrdi da prevelika
pločica ruši build, ali tippecanoe u zadanim postavkama umjesto toga **izbacuje objekte** dok pločica ne stane
(`--drop-rate=1` sprječava samo prorjeđivanje po gustoći, ne i po veličini). Dosad se to nije moglo dogoditi jer
su podaci bili rijetki; s distribucijom hoće. Zato 7A **prvo provjerava stvarno ponašanje tippecanoea na gustom
uzorku**, pa tek onda gradi sloj: ako alat tiho izbacuje objekte, build to mora prepoznati i pasti (L-009 pravilo).

- [x] 7A-0: pokus — tippecanoe 2.49 uz `--drop-rate=1` **ne** izbacuje objekte: smanjuje točnost koordinata (detail), a kad ni to nije dovoljno pada s izlaznim kodom 110 i porukom „could not make tile small enough”. Tvrdnja u `tiles.py` je točna; regresijski test je čuva
- [x] 7A-1: `tags.py`: `Role`, `line_role()`, `substation_role()`, `Kind.MINOR_LINE`; 20 novih slučajeva u testovima
- [x] 7A-2: `extract.py` (`lines_for`/`substations_for`), `build.py` (dvije nove datoteke), `publish.py` (neobavezni arhiv); `diff`/`baseline` rade bez izmjena jer idu po `LAYERS`
- [x] 7A-3: `tiles.py`: arhiv `distribution` (z10–z14), zoom pravila, prazan arhiv se preskače, `ZOOM_STEPS` provjeren testom
- [x] 7A-4: web: izvor se deklarira samo dok je sloj uključen, 4 nova sloja pod prijenosnom mrežom, klasa `<60`, legenda, HR/EN, zadano isključeno
- [x] 7A-5: e2e `distribution.spec.ts` (6 testova ×2): arhiv se ne dohvaća dok je sloj isključen, uključivanje, dijeljeni link, klik, filtar napona, preuzimanja, snimka
- [x] 7A-6: sve provjere (pipeline 495, web 218, e2e 72), snimke pregledane, `README` i ovaj plan ažurirani; `PRIPREMA.md` nepromijenjena jer nema novih ključeva

**Što ostaje otvoreno do prvih stvarnih podataka:** stvaran broj objekata po zemlji i veličina z10–z11 pločica za
Italiju i Austriju. Mjeri se prvim `osm-build`-om; ako pločice budu prevelike, rješenje je podizanje zoom praga
(z11/z12), ne tiho izbacivanje.

### Faza 7B — podatkovni centri — plan 2026-09-18

**Cilj:** novi sloj „Podatkovni centri" iz dva izvora: OpenStreetMap i **ručni popis s obaveznim izvorom po
zapisu**. Za regiju ne postoji otvorena cjelovita baza, pa sloj od prvog dana nosi oznaku nepotpunosti.

**Što se NE radi:** ne izmišljam zapise. `overrides/datacenters.yaml` ide u repozitorij **prazan**, samo sa
shemom i pravilima; izmišljeni primjeri postoje isključivo u testnim uzorcima i tamo su označeni. Zapis bez
poveznice na javni izvor ne prolazi validaciju.

| Dio | Odluka | Zašto |
|---|---|---|
| OSM oznaka | `telecom=data_center` (dokumentirana shema) + lifecycle prefiksi za planirane | jedina ustaljena oznaka; planirani centri su ovdje najzanimljiviji |
| `building=data_center` | prihvaća se **ako objekt ionako prođe predfiltar**, inače se propušta | vidi rizik ispod |
| **predfiltar** | dodaje se ključ `telecom` (+ `construction:`/`proposed:`/`planned:`) | bez toga podatkovni centri nikad ne dođu do ekstrakcije: predfiltar drži samo `power*` |
| **ime predfiltrirane datoteke** | dobiva i hash popisa ključeva | inače promjena ključeva tiho koristi stari keš i sloj ostane prazan (rod L-015) |
| ručni popis | `overrides/datacenters.yaml`: `id` (slug), `name`, `operator`, `location [lon, lat]`, `status`, `powerMw?`, `year?`, `source` (**obavezno**, https) | ručna odluka preživljava svako ažuriranje i uvijek se zna odakle je |
| id | OSM: `osm:node/…`; ručni: `dc:<slug>` | stabilni linkovi za dijeljenje |
| spajanje | ručni zapis na < 1 km od OSM zapisa **dopunjuje** OSM (ime, operator, snaga), ostalo ulazi kao nov zapis; oba izvora u `provenance` | isti obrazac kao GEM ↔ OSM, samo jednostavniji: popis je malen i ručno provjeren |
| provenance | novi izvor `manual` s licencom `manual-sourced` i `url` iz `source` | licenca po zapisu; sučelje pokazuje odakle je |
| snaga | `powerMw` je **priključna/IT snaga kad je javno objavljena**, inače prazno; nikad procjena | procjena bi izgledala kao mjerenje |
| pločice | u `grid.pmtiles`, novi sloj `datacenters`, `minzoom` 6 | malo objekata, pa nema razloga za zaseban arhiv (obrnuto od 7A) |
| statistika | broj i zbroj MW po zemlji, uz `withPower` | isti obrazac kao `withCapacity` za elektrane: vidi se koliko je zapisa uopće imalo broj |
| pretraga | ulaze (imenovani, malo ih je) | korisnik će ih tražiti po imenu |
| web | zadano **uključen**, tamna četvrtasta oznaka izvan palete tehnologija, legenda, detalji sa snagom i izvorom | malo objekata; ne smiju se miješati s elektranama |
| oznaka nepotpunosti | ispod prekidača, kao kod distribucije | „nepotpuno" mora stajati uz podatak, ne u dokumentaciji |

**Rizik (zapisan prije koda):** `building=data_center` bez `telecom` oznake proći će kroz predfiltar samo
ako objekt nosi i neki `power`/`telecom` ključ. Filtriranje po ključu `building` nije opcija: to je jedan od
najčešćih ključeva u OSM-u i predfiltar bi izgubio smisao (Italija ~2 GB). Alternativa bi bila filtar po
paru ključ-vrijednost, ali pyosmium filtri se lančaju kao I, ne kao ILI. Zato: ostaje ovako, zapisano kao
poznato ograničenje, a važni centri ulaze kroz ručni popis.

- [x] 7B-1: shema `DataCenter`, izvor `manual` s obaveznim `url`, `tags.data_center()` + testovi
- [x] 7B-2: predfiltar (ključevi `telecom*`, hash ključeva u imenu predfiltrirane datoteke), ekstrakcija iz čvorova i ploha
- [x] 7B-3: `overrides/datacenters.yaml` (prazan + shema), `datacenters.py`: čitanje, stroga validacija, spajanje na 1 km
- [x] 7B-4: build, sloj u `grid.pmtiles` (z6), `search.json`, `stats.json` (`withPower`), atribucija ručnog popisa
- [x] 7B-5: web: sloj (zadano uključen), oznaka izvan palete tehnologija, detalji sa snagom i izvorom, legenda, pretraga, HR/EN
- [x] 7B-6: e2e `datacenters.spec.ts` (6 testova ×2), sve provjere, snimke pregledane, README

### Faza 7B — napravljeno (2026-09-18)

**Stanje:** pipeline 520 testova, web 218 jediničnih, 84 e2e pokretanja, ruff, mypy --strict, ESLint,
Prettier, actionlint — sve prolazi. Snimke zaslona pregledane.

**Što se promijenilo u odnosu na plan:**
- Kanio sam podatkovne centre nacrtati kao kvadrate da se ne miješaju s elektranama. Za to trebaju
  sprite ili SDF ikone, što je previše mehanike za jedan sloj; ostale su kružnice, ali **izvan palete
  tehnologija** (tamna škriljevac boja), uz zaseban odjeljak u legendi.
- Atribucija: dodavanjem ručnog popisa redak izvora prelomio se u **dva reda** i prekrio statusnu traku
  te mjerilo na prozoru 1024×640. Uhvatio ga je test rasporeda iz 7A. Popravak nije pomicanje brojke
  nego mjerenje: `MapView` mjeri visinu MapLibreovog donjeg desnog kuta i objavljuje je kao
  `--map-chrome`, a dok i legenda se od nje odmiču. Sljedeći izvor više ne može nikoga pokriti (L-039).
- `datacenters.ndjson` se piše i kad je prazan, kao i ostali neobavezni slojevi.

**Ograničenja zapisana u README-u:** `building=data_center` bez `telecom` oznake ne ulazi; ručni popis je
prazan dok se ne dodaju zapisi s izvorom.

## Što još možemo dodati — pregled 2026-09-18

Popis je složen po tome **koliko traži od tebe**, jer to je stvarni ograničavajući faktor, a ne kod.

### A. Ništa ti ne treba (možemo odmah)

| # | Što | Izvor | Trošak | Napomena |
|---|---|---|---|---|
| A1 | ~~Punionice za EV (7D)~~ | OSM | — | ✅ napravljeno 2026-09-18 |
| A2 | ~~Pregled po zemlji: podatkovni centri~~ | `stats.json` | — | ✅ napravljeno 2026-09-18 |
| A3 | **„Što je novo"** | `diff.json` koji već objavljujemo uz svaki build | srednji | tjedni pregled promjena; nitko od sličnih karata to nema |
| A4 | **Mjerila kvalitete po zemlji** | vlastiti izračun iz naših podataka | mali | koliko % vodova ima napon, elektrana snagu…; čini nepotpunost mjerljivom |
| A5 | **Vremenska crta (klizač po godinama)** | `commissioningYear` | srednji | ima smisla tek kad stigne GEM: OSM `start_date` je rijedak |
| A6 | **Dijeljenje slike/ugradnja karte** | — | srednji | „preuzmi sliku prikaza"; korisno za medije i prezentacije |
| A7 | **Trafostanice kao plohe** | OSM (već imamo geometriju, koristimo točku) | srednji | na velikom zumu prava ograda umjesto točke |

### B. Treba samo besplatna registracija (ti otvoriš račun, dalje ide samo)

| # | Što | Izvor | Čeka se |
|---|---|---|---|
| B1 | **Plin: skladišta i LNG** (sloj F, odluka #5) | GIE AGSI+ / ALSI | ključ, odmah |
| B2 | **Plinovodi na kopnu** (7C) | GEM Global Gas Infrastructure Tracker | preuzimanje, isti postupak kao za elektrane |
| B3 | **Satni miks proizvodnje uživo** (sloj A) | ENTSO-E (token već čekamo) | ništa novo osim tokena |
| B4 | **Ispadi i remonti elektrana** | ENTSO-E A77/A80 | isti token |
| B5 | **Punjenost akumulacija** | ENTSO-E | isti token; bitno za HR, BA, ME, RS |
| B6 | **CO₂ intenzitet struje** | izračun iz miksa + emisijski faktori | isti token; faktori su javni |

### C. Treba provjeriti licencu prije koda

| # | Što | Izvor | Pitanje |
|---|---|---|---|
| C1 | **Planirani prijenosni projekti** (TYNDP, PCI/PMI) | ENTSO-E TYNDP, karta projekata EK | uvjeti ponovne upotrebe |
| C2 | **Emisije po postrojenju** | EU ETS registar | samo EU dio regije |
| C3 | **Potencijal sunca i vjetra, zaštićena područja** | Global Solar/Wind Atlas, Natura 2000 | „gdje se smije graditi"; velike datoteke |

### D. Svjesno ne radimo

- **Podmorski telekomunikacijski kabeli** (TeleGeography): licenca CC BY-NC-SA se ne slaže s našim preuzimanjem, a za Jadran je vrijednost mala.
- **Optika, koridori (ROW), „hpoints"**: za regiju nema otvorenog izvora.
- **Stupni transformatori** (`power=transformer`): ogroman broj, a nisu vodovi.
- **Globus i satelitska podloga**: za regionalnu kartu nema koristi.

**Preporuka redoslijeda:** A2 → 7D → A3 → (kad stignu ključevi) B3 → B1/B2. Time dobivamo najviše po
uloženom, a ništa ne čeka na tuđu odluku.

### Faza 7D — punionice za električna vozila — plan 2026-09-18

| Dio | Odluka | Zašto |
|---|---|---|
| izvor | OSM `amenity=charging_station` + lifecycle prefiksi | jedini otvoreni izvor koji pokriva cijelu regiju |
| **predfiltar** | **drugi prolaz** s filtrom po paru ključ-vrijednost (`TagFilter`), ne po ključu | `amenity` je jedan od najčešćih ključeva u OSM-u; filtriranje po njemu bi predfiltar učinilo besmislenim. Provjereno: pyosmium filtri se lančaju kao I, pa OR nije moguć u jednom prolazu |
| cijena | izvor se čita dvaput | mjereno u minutama po zemlji, jednom po novom izdanju izvatka; druga datoteka ostaje sitna |
| polja | ime, operator, broj mjesta (`capacity`), status | snaga se **ne** uzima: u OSM-u je razbacana po `socket:*` ključevima i prečesto nedosljedna da bi se prikazala kao broj |
| pločice | zaseban arhiv `chargers.pmtiles`, z11–z14 | isti razlog kao za distribuciju: zadano isključen sloj ne smije nikoga koštati, a ima ih desetke tisuća |
| statistika i pretraga | ne ulaze | previše zapisa, a imena su generička |
| web | zadano isključen sloj, vlastita boja izvan palete tehnologija | punionice su potrošnja, ne proizvodnja |

- [x] 7D-1: `SourceFilter` u konfiguraciji (bira po ključu ili po paru), dvoprolazni predfiltar + testovi
- [x] 7D-2: shema `ChargingStation`, `tags.charging_station()`, `parse_points()`, ekstrakcija
- [x] 7D-3: build, arhiv `chargers.pmtiles` (z11–z14), objava kao neobavezni arhiv
- [x] 7D-4: web: sloj (zadano isključen), detalji, legenda, HR/EN, e2e `chargers.spec.ts`
- [x] 7D-5: sve provjere, snimke, README

### Faza 7D i pregled po zemlji — napravljeno (2026-09-18)

**Stanje:** pipeline 533 testa, web 223 jedinična, 92 e2e pokretanja, ruff, mypy --strict, ESLint,
Prettier, actionlint — sve prolazi. Snimke pregledane.

- Predfiltar je sada **popis prolaza** (`config.SOURCE_FILTERS`), a ne jedan popis ključeva. Prolaz bira
  ili po ključu ili po točnom paru ključ-vrijednost; `SourceFilter` odbija oboje odjednom. Time je
  punionicama otvoren put bez napuhavanja predfiltriranih datoteka, a sljedeći sloj (7C) dobiva isti
  obrazac besplatno.
- Punionice su treći arhiv pločica. Isti dogovor kao za distribuciju: izvor se deklarira tek kad je sloj
  uključen, a e2e broji mrežne zahtjeve da to i dokaže.
- Pregled po zemlji sada pokazuje i podatkovne centre, uz brojku „za koliko je snaga objavljena" — jer
  zbroj MW bez tog broja izgleda potpunije nego što jest.

### Kako pogledati stanje (dodano 2026-09-18)

Prototip u `prototype/` je **nadzorna ploča**, ne karta, i namjerno je ostao na izmišljenim brojkama
iz Faze 4a; sama ploča dolazi u Fazi 6 sa stvarnim ENTSO-E podacima. Novi slojevi žive u stvarnoj
aplikaciji, koja se sada pokreće jednom naredbom, bez ijednog ključa:

```
cd web && npm install && npm run preview:local     # → http://localhost:4173/
```

Skripta izgradi testne podatke kroz pravi pipeline, izgradi aplikaciju i posluži je. Podaci su
izmišljeni i tako označeni, ali aplikacija je stvarna. Na prototip je dodana napomena koja na to
upućuje, da stranica ne ostavlja dojam da je to cijeli projekt.

## Faza 8 — „wow" efekti: od dizajna do funkcionalnosti (plan 2026-09-19, „slobodno predloži")

Tri pravila za svaki efekt, da „wow" ne postane „uf": (1) temelji se na podacima koje **već** objavljujemo
(ništa ne čeka ključ), (2) poštuje `prefers-reduced-motion` i ne troši ništa dok je isključen,
(3) ima test koji ga mjeri. Efekti su složeni tako da svaki stoji sam; redoslijed je po dojmu po
uloženom satu.

| # | Efekt | Što posjetitelj dobiva | Kako | Provjera |
|---|---|---|---|---|
| 8A | **Lebdenje: isticanje + oblačić** | prelaskom miša objekt zasvijetli, uz kursor stoji ime, vrsta i ključna brojka (kV, MW, mjesta) — bez klika | `promoteId: "id"` na izvorima + `feature-state` „hover" u izrazima širine/opacitya (stil se ne mijenja, nema ponovnog diff-a); oblačić je HTML element koji prati kursor | jedinični: izrazi prolaze validator; e2e: hover nad elektranom → oblačić s imenom, odlazak → nestaje |
| 8B | **Tokovi uživo teku** | crtice putuju po luku u smjeru toka; smjer se vidi i bez čitanja strelice | drugi sloj nad lukovima s `line-dasharray` koji rAF petlja pomiče; staje uz `prefers-reduced-motion`, kad je kartica skrivena ili sloj isključen | jedinični: slijed uzoraka je cikličan i monoton; e2e: `data-flow-animation` = running/reduced |
| 8C | **„Što je novo"** | treći tab u bočnoj ploči: što je dodano, uklonjeno i promijenjeno od prošle objave, po sloju i zemlji, s primjerima na koje se skače klikom | `diff.json` već objavljujemo; pipelineu se dodaje koordinata primjera (bez nje se na primjer ne može skočiti); `panel=changes` u URL-u; tab se ne prikazuje kad build nema `diff` | pipeline: `test_diff` (koordinata, stara polja nepromijenjena); web: shema, jedinični za sažetak, e2e: tab → primjer → karta odleti i odabere ga |
| 8D | **Podijeli** | „Kopiraj poveznicu" (URL je već stanje) i „Preuzmi sliku" — PNG trenutnog prikaza s upisanom atribucijom (ODbL to traži) | slika se čita u `render` događaju nakon `triggerRepaint` (bez `preserveDrawingBuffer`, koji stalno košta); atribucija se crta na pomoćno platno | jedinični: sastavljanje platna; e2e: klik → preuzimanje → PNG potpis; poveznica u međuspremniku |
| 8E | **Dizajn: ulazi, staklo, kostur** | ploče uklizuju i blijede, prozirno „staklo" nad kartom, kostur umjesto praznine dok pregled učitava | samo CSS (`backdrop-filter`, `@starting-style`/keyframes), sve iza `prefers-reduced-motion` | e2e raspored ostaje zelen; snimke |
| 8F | **Tipkovnica** | `/` ide u pretragu, `Esc` zatvara detalje, `?` pokazuje popis prečaca | jedan `keydown` na dokumentu koji ignorira polja za unos | jedinični: rutiranje tipki; e2e: `/` fokusira pretragu |

**Namjerno ne:** 3D zgrade/pitch (regionalna karta, nema koristi), čestice po vodovima (nemamo tokove po
vodu, samo po granici — animacija bi glumila podatak koji nemamo), zvuk.

- [x] 8A hover + oblačić
- [x] 8B animacija tokova
- [x] 8C „Što je novo" (pipeline + web)
- [x] 8D podijeli: poveznica + PNG
- [x] 8E dizajnerski sloj
- [x] 8F prečaci
- [x] sve provjere, snimke, README, sažetak

### Faza 8 — napravljeno (2026-09-19)

**Stanje:** pipeline 534 testa, web 253 jedinična, 108 e2e pokretanja (+2 preskočena, nisu Chromium),
ruff, mypy --strict, ESLint, Prettier — sve prolazi. Snimke u `pregled-faza8/`.

- **8A** `promoteId: "id"` na svim izvorima pločica; širina vodova i obrub točaka reagiraju na
  `feature-state` „hover"; oblačić je jedan HTML element koji `MapView` pomiče izvan Reacta (60 puta u
  sekundi nema ponovnog renderiranja). Karta objavljuje `data-hovered` da test može provjeriti isticanje.
- **8B** sloj `energymap-live-dashes` nad lukovima; `flowAnimation.ts` daje uzorak crtica pomaknut za
  zadani korak (28 kadrova po ciklusu od 1,1 s). Petlja **čeka** da se stil smiri (L-043).
- **8C** `diff.py` daje primjerima koordinatu (središte obuhvata geometrije; uklonjeni objekt zadržava
  mjesto gdje je bio). Fixture za web sada ima i `diff.json` (izmišljena prethodna objava, jasno
  označena u `web_fixture.py`). Web: `data/diff.ts`, `ChangesPanel`, `panel=changes`, tab samo kad
  build ima `diff`; klik na primjer uključi sloj, odleti i odabere (uklonjeni: samo odleti).
- **8D** `ShareMenu` u statusnoj traci. PNG se čita u `render` događaju nakon `triggerRepaint`, pa
  `preserveDrawingBuffer` nije uključen (to košta svaki kadar). `snapshot.ts` crta podnožje s naslovom,
  datumom i svim atribucijama; e2e otvara preuzetu datoteku i čita PNG zaglavlje.
  *Ograničenje za kasnije:* HTML oznake (brojke tokova i cijena) i legenda nisu dio slike.
- **8E** `--glass`, `--motion`, `--ease-out` u tokenima; `@starting-style` za ulaz detalja i oblačića;
  `Skeleton` u pregledu i u „Novo"; globalni `prefers-reduced-motion`.
- **8F** `shortcuts.ts` (čisto rutiranje + hook), `ShortcutsHelp` kao `<dialog>`; prečaci ne rade dok
  je modal otvoren ni dok se tipka.

**Sljedeći koraci prema objavi (tvoj dio, PRIPREMA.md):** R2 + Pages varijable i tajne u GitHubu, prvo
`osm-build` pokretanje; tada vidimo stvarne veličine pločica za IT/AT i stvarni `diff.json`.

## Faza 9 — SEO i vidljivost za tražilice i AI alate (plan 2026-09-19, čeka potvrdu)

**Problem:** stranica je aplikacija koja se crta u pregledniku (SPA). Google izvršava JavaScript, ali
AI alati (GPTBot, ClaudeBot, PerplexityBot…) i većina ostalih čitaju **samo HTML koji dobiju**. Danas
bi dobili praznu ljusku. Zato je jezgra plana: **sadržaj mora postojati kao statični HTML**, izgrađen iz
naših podataka pri svakom buildu weba.

| # | Što | Kako | Zašto |
|---|---|---|---|
| 9-1 | **Meta osnove** | `<title>`, `description`, `canonical`, Open Graph + Twitter kartice, `hreflang` hr/en, favicon set, `theme-color` | minimum bez kojeg ništa drugo ne vrijedi |
| 9-2 | **Strukturirani podaci (JSON-LD)** | `WebSite` + `Dataset` (schema.org) za cijelu bazu, s licencom (ODbL), izvorima i poveznicama na preuzimanje; `Place`/`Organization` po objektu na statičnim stranicama | Google Dataset Search i AI alati čitaju upravo to |
| 9-3 | **Statične stranice iz podataka** | skripta u web buildu (`scripts/prerender.ts`) čita `current.json`, `stats.json`, `search.json` s objavljenih podataka i generira: `/o-karti/`, `/zemlja/hr/` … (snaga po tehnologiji, km vodova, brojevi), `/objekt/<id>/` za elektrane ≥ 10 MW i trafostanice ≥ 220 kV (ime, vrsta, snaga, napon, zemlja, izvor, poveznica na kartu) | to je ono što tražilica i AI stvarno indeksiraju; karta ostaje aplikacija |
| 9-4 | **Sitemap, robots, llms.txt** | `sitemap.xml` iz iste skripte (s `lastmod` = datum builda), `robots.txt` koji **dopušta** AI crawlere (odluka, vidi dolje), `llms.txt` s opisom, licencom, poveznicama na podatke i stranice | AI alati traže `llms.txt`; sitemap je jedini pouzdan način da 10k stranica bude nađeno |
| 9-5 | **Svježina** | web build se pokreće i nakon svakog uspješnog `osm-build` (repository_dispatch), ne samo na push; `lastmod` prati build | statične stranice ne smiju zaostajati za podacima |
| 9-6 | **Provjera** | test koji izgradi stranice iz fixture podataka i provjeri: svaki HTML ima title/description/canonical/JSON-LD koji prolazi shemu; sitemap ima sve stranice; Lighthouse SEO ≥ 95 u e2e | mjerljivo, kao i sve ostalo |

**Odluke koje trebam od tebe:** (1) **domena** — canonical, sitemap i OG traže apsolutne adrese;
(2) **AI crawleri:** dopustiti sve (cilj je da nas AI alati nađu) ili samo tražilice; (3) **stranice po
objektu:** prag (≥ 10 MW / ≥ 220 kV daje ~1–2 tisuće stranica; sve elektrane bile bi ~20+ tisuća).

**Namjerno ne:** SSR framework (Next/Astro) — prerender skripta daje isto za naš slučaj bez nove
arhitekture; plaćeni SEO alati; „AI sadržaj" bez podataka.

**Odluke (2026-09-19):** AI crawleri dopušteni svi; stranice po objektu za veće objekte (≥ 10 MW,
≥ 220 kV, svi podatkovni centri); domena još nije poznata → `SITE_URL` je varijabla, bez nje build
radi ali bez canonical/sitemapa (upozorenje u logu).

### Faza 9 — napravljeno (2026-09-19)

- `web/src/seo/`: `copy.ts` (tekstovi HR/EN), `pages.ts` (modeli stranica iz `current/stats/search`),
  `html.ts` (renderer bez skripti, JSON-LD s `\u003c` escapeom), `sitemap.ts` (sitemap s `xhtml:link`
  alternativama, dijeljenje iznad 5000 URL-ova, `robots.txt`, `llms.txt`), `prerender.ts` + `entry.ts`.
- Build: `npm run build` = `tsc` + `vite build` + `vite build --ssr src/seo/entry.ts` + `node`
  (`npm run prerender`). Podaci se čitaju s `VITE_DATA_BASE_URL` (produkcija) ili `LOCAL_DATA_DIR`.
  Build bez podataka pada namjerno.
- `index.html`: naslov/opis/OG/`WebSite` JSON-LD + statični sadržaj u `#root` za čitače bez JS-a
  (React ga zamijeni). `public/og.png` 1200×630. Zaglavlje aplikacije ima poveznicu „O karti".
- `web.yml`: `workflow_run` nakon `osm-scheduled`/`osm-build`; `VITE_SITE_URL` iz `vars.SITE_URL`.
- Testovi: 13 jediničnih (`seo.test.ts`), e2e `seo.spec.ts` (6×2: stranice, JSON-LD, sitemap → svaka
  stranica vraća 200, robots, llms, bez JS-a, poveznica iz karte). L-044 zapisana.

## Faza 10 — Gradovi: potrošnja struje po namjeni (plan 2026-09-19, čeka potvrdu)

**Ideja (tvoja):** otvoreni registar koliko koji veći grad troši — javna rasvjeta, javni prijevoz,
zgrade… **Provjera izvora (2026-09-19):** jedini otvoreni izvor koji to daje **po gradu i po sektoru za
cijelu regiju** je **Sporazum gradonačelnika (Covenant of Mayors / GCoM)** — JRC objavljuje sve
inventare emisija koje su gradovi predali: potrošnja energije u **MWh/god po sektoru i energentu**
(sektori iz predloška: općinske zgrade i oprema, tercijar, stambeni, **javna rasvjeta**, industrija,
**općinski vozni park**, **javni prijevoz**, privatni i komercijalni prijevoz). Format XLSX, tri
datoteke (potpisnici s koordinatama, akcijski planovi s inventarima, izvještaji praćenja). Uvjeti:
**„European Commission reuse notice"** — ponovna upotreba dopuštena uz navođenje izvora (paper ga
opisuje kao CC-BY); pristup bez registracije. Pokrivenost: EU27 6.501 grad s inventarom (Italija
najveći dio), istočna Europa izvan EU 216; točan broj po zemlji vidi se tek iz datoteke.

**Što to jest, a što nije — da ne obećamo krivo:**
- Jest: službeno predani podaci gradova, po sektoru, s godinom inventara (bazna godina + praćenje).
- Nije: „uživo". Svaki grad ima jednu do nekoliko godina (npr. 2011 i 2019). To je **registar**, ne
  brojilo. Ni jedan otvoreni izvor ne daje potrošnju grada u stvarnom vremenu.
- Vlakovi: željeznica je nacionalna (HŽ, SŽ, MÁV…), u gradskom inventaru je samo gradski prijevoz.
  Za željeznicu nema otvorene baze; ostaje kao ručni unos s izvorom (kao podatkovni centri).
- Pokrivenost ovisi o tome je li grad potpisnik i je li predao inventar: HR i HU dobro, IT vrlo dobro,
  SI/AT/RS/BA/ME slabo. To se mora vidjeti na karti (grad bez podataka nije „nula").

| Dio | Odluka |
|---|---|
| izvor | JRC GCoM datoteke df1 (potpisnici, koordinate, NUTS3) + df2/df3 inventari (sheet 2D_1 / 3D_1) |
| pipeline | novi modul `cities/` : preuzimanje (openpyxl), filtar po zemljama regije, **zadnji inventar po gradu** + bazni, sektori normalizirani u naš popis; strogo tipizirano, testovi na malom XLSX fixtureu |
| proizvod | `cities.ndjson.gz` + sloj `cities` u `grid.pmtiles` (z5–14) + `cities.json` za registar |
| web | sloj „Gradovi" (krug ∝ √MWh), detalji s razdiobom po sektoru (traka) i godinom, filtar po sektoru; **registar** kao stranica `/gradovi/` (sortabilna tablica) — ujedno statična SEO stranica iz Faze 9 |
| atribucija | „Covenant of Mayors / JRC (EC reuse notice)" u atribuciji i uz svaki zapis |

Koraci: 10-1 izvor i shema (+licenca u README), 10-2 pipeline + testovi, 10-3 pločice i objava, 10-4 web
sloj i detalji, 10-5 registar stranica, 10-6 provjere i snimke.

**Odluka (2026-09-19): potvrđeno „kreni".**

### Faza 10 — napravljeno (2026-09-19)

- **Izvor provjeren:** JRC objavljuje šest izdanja (najnovije `2025_Sixth_release`, srpanj 2025:
  df1 1,7 MB, df2 55 MB, df3 27 MB); `copyright.txt` kaže **CC BY 4.0**. Imena datoteka su
  nepravilna (razmaci, NBSP, `_final_`), pa se datoteke traže popisom mape po prefiksu `df1_/df2_/df3_`.
- **Pipeline:** `schema.Sector/SectorEnergy/CityEnergy`; `cities/read.py` (popis izdanja,
  preuzimanje, čitanje listova po prefiksu i zaglavlju, `inspect`), `cities/normalize.py` (sektori po
  ključnim riječima, jedinice MWh/GWh, alpha-3 → alpha-2, najnoviji inventar + bazni), `cities/load.py`;
  `--cities DIR` u buildu, `energymap cities download|inspect`; sloj `cities` u `grid.pmtiles`
  (z5/7/9 po broju stanovnika), sektori kao JSON string u pločici; `cities.json` registar; pretraga;
  atribucija `com`. Testovi: 20 (`test_cities.py`), uključujući build s fixtureom i odbijanje praznog.
- **Web:** sloj (zadano isključen, prozirni diskovi ∝ √MWh), detalji s trakama po namjeni i promjenom
  od bazne godine, oblačić, pretraga, legenda, preuzimanje; statične stranice `/gradovi/` i
  `/en/cities/` (tablica po zemlji: godina, stanovnici, struja, rasvjeta, javni prijevoz) i stranica
  po gradu ≥ 50 GWh sa sektorskom tablicom. e2e `cities.spec.ts`.
- **Workflow:** korak `energymap cities download` u `osm-build` i `osm-scheduled` s
  `continue-on-error`; nestanak sloja zaustavi build kroz `check_counts` (nema tihog gubitka).
- **Rizik zapisan:** stvarni raspored listova/stupaca nije bio dostupan iz sandboxa (JRC blokiran);
  čitač pada glasno i `cities inspect` ispisuje zaglavlja. Prva prava obrada može tražiti dopunu
  konstanti u `read.py` — očekivano, testirano na fixtureu.
- **Usput popravljeno:** na mobitelu su nova zaglavlja (gumb „O karti", četvrti red atribucije s
  gradovima) skratila kartu toliko da su se mjerilo i zoom preklopili. Statusna traka je na mobitelu
  jedan red koji se pomiče, gumbi u zaglavlju samo ikone, a atribucija na uskoj karti počinje
  sklopljena iza (i) — MapLibreov vlastiti compact način, samo bez čekanja na prvi potez.

**Stanje nakon Faze 9 i 10:** pipeline 555 testova, web 270 jediničnih, 126 e2e (+2 preskočena),
ruff, mypy --strict, ESLint, Prettier, actionlint — sve prolazi. Snimke: `pregled-faza8/` (7, 8) i
`pregled-faza9-10/`.

### Faza 10 — dopuna nakon prve prave obrade (2026-11-15)

- 7. izdanje (2026_Seventh_release) čita se: list po prefiksu i zaglavlju, novi nazivi stupaca
  (`baseline_year_flag`, `aggregated_sector`, `aggregated_carrier`, `population_in_the_inventory_year`),
  veze plan → grad iz listova „2” i „3”. Provjereno na stvarnim datotekama: 3738 gradova (HR 95).
- Novi sektor `transport` (pipeline `schema.Sector`, web `SECTORS`, HR/EN naziv): izdanje daje sav prijevoz
  zajedno i ne dijeli ga. „Non-ETS” i „ETS” idu u industriju.
- Otvoreno: u ovom izdanju nema zasebne javne rasvjete, voznog parka ni javnog prijevoza, pa su ti stupci
  na stranicama `/gradovi/` prazni. Odlučiti: maknuti stupce ili ih zamijeniti zbirnim prijevozom.
- Otvoreno: lokalne provjere na Windowsu nisu zelene (web: 7 `tsc` grešaka i 19 testova; pipeline: 26
  testova, Python 3.14 i kodna stranica). Uzrok na webu nije istražen; blokira objavu stranice.

### Raspored docka — otvoreno (2026-11-16)

- Između 1001 i 1199 px panel s detaljima (ili kartica dobrodošlice) i dalje prekriva desni rub trake uživo:
  uz tri stupca traka bi bila uža od 450 px. Odlučiti: traka ispod panela, uži panel ili sklapanje filtara.

### Provjera granica builda — otvoreno (2026-11-16); napravljeno 2026-12-09 (vidi niže)

- Build se ne odbija kad neki objekt leži izvan `config.REGION_BBOX`. Gradovi se sada provjeravaju prema svojoj
  zemlji, ali opća provjera (svaki sloj, uz toleranciju za podmorske kabele) uhvatila bi i sljedeći takav slučaj
  prije objave. Dodati u `validate`.

## Faza 32 — Pregled iskustva i „wow” (prijedlog 2026-11-16, čeka potvrdu)

Pregled žive stranice (desktop 1440×900, mobitel 412×839, svijetla i tamna tema, 39 snimki). Mjereno: prvi
prikaz 0,5 s, karta spremna za 4,1 s (desktop) i 4,6 s (mobitel), 731 kB prijenosa (JS 591 kB), bez grešaka u
konzoli osim očekivanih 404 za neobjavljene ENTSO-E podatke.

### A. Povjerenje u brojke (preduvjet: krivi broj poništava svaki dojam)
- [x] A1 Nemoguće snage iz OSM-a (Ravenna: 21,6 / 15,5 / 10,9 GW sunca): pravilo vjerodostojnosti po
      tehnologiji; snaga se ne prikazuje i broji se. Danas: regija „161,92 GW”, sunce 53,5 GW, vremeplov
      spljošten („vrh grafikona 100 GW”), žuti krug preko pola sjeverne Italije.
- [x] A2 Planirane pučinske vjetroelektrane (EMODnet, 100 GW „u izgradnji i planirano”) dominiraju Italijom;
      MedWind je dvaput. Spojiti duplikate; planirano na malom zoomu prikazati tiše ili tek od z7.
- [x] A3 Hrvatska: „Vjetar 0 MW” i 3,24 GW ukupno (OSM nema snage vjetroelektrana). Do GEM tablice jasno
      označiti da je zbroj donja granica i po tehnologiji; nakon GEM-a provjeriti.

### B. Vizualni identitet (prvi dojam)
- [x] B1 Noćni stil s vodovima koji svijetle (kao u uvodu) je najjači prizor na stranici; danju je karta
      plošna. Odluka: tamna tema kao zadana, ili sjaj vodova i u svijetloj.
- [x] B2 Pravokutna svjetlija maska oko regije ima tvrde okomite rubove (x≈320 i x≈1140 na 1440 px). Zamijeniti
      mekim prijelazom ili maskom po granicama zemalja.
- [x] B3 Krugovi elektrana ne ovise o zoomu: na pregledu regije i na mobitelu se preklapaju u mrlju. Veličina
      po zoomu, prag snage na malom zoomu.
- [x] B4 Kartica objekta: fotografija (Wikimedia Commons preko Wikidata oznake koju već imamo), ključne brojke,
      poveznica na stranicu objekta.
- [x] B5 Gumbi za zoom gore desno djeluju odrezano, bez pozadine.
  - Pregled 2026-12-05: gotovo. Na gridatlas.eu 2026-12-05 (Chrome, 1456 px i iPhone 13, tamna tema): gumbi imaju pozadinu i nisu odrezani, na mobitelu veliki.

### C. Živa karta
- [x] C1 Dok nema ENTSO-E tokena: „Tokovi i cijene” i „Proizvodnja kroz vrijeme” su slijepe ulice (prazna
      stranica). Sakriti ili prikazati najavu s onim što već imamo (plin, HEP).
- [ ] C2 Nakon tokena: animirani tokovi uključeni pri prvom posjetu, traka „sada” u zaglavlju (sastav struje,
      cijena, CO₂).
  - Pregled 2026-12-05: djelomično: tokovi su i dalje zadano isključeni (`state/url.ts` `live: false`), traka „sada” djelomično kao semafor; čeka odluku vlasnika.
- [x] C3 Vođene priče umjesto kartice dobrodošlice: 3–4 prizora koja sama lete kartom.

### D. Uporabljivost
- [x] D1 Sloj „Gradovi” uključen na pregledu regije ne prikaže ništa i ne kaže zašto. Svaki sloj s pragom
      zooma treba poruku „približi kartu”. → Riješeno ranije (a6f44a8, „savjet uz prazan sloj”): uz prazan sloj
      piše „Na ovom dijelu karte nema ničega iz ovog sloja. Približite kartu ili je pomaknite.”; od 57-C2 i
      obavijest na karti kad ništa od uključenoga nije u prikazu. Provjereno 2026-11-26.
- [x] D2 Mobitel: prvi pogled pokazuje pola Europe (od Njemačke do Tunisa); namjestiti na regiju. → Riješeno
      ranije (a6f44a8, `map/firstView.ts`: uspravni mobitel otvara Hrvatsku s rubovima susjeda, `HOME_BOUNDS`),
      samo nije bilo označeno. Provjereno na produkciji 2026-11-26 na 360×740, 390×844 i 412×915: Austrija,
      Mađarska, Hrvatska, BiH, Crna Gora, bez Njemačke i Tunisa.
- [x] D3 Vremeplov: graf je nizak i bez osi; nakon A1 provjeriti čitljivost. → PR #29 (2026-11-26).
- [x] D4 Statične stranice (zemlja, tema, gradovi) su gole tablice: dodati ključne brojke, graf i sliku karte.
      To je prva stranica za posjetitelja s tražilice.
  - Pregled 2026-12-05: gotovo: D4-A (#30), D4-B slika karte (1374fe4).
- [x] D5 Raspored 1001–1199 px (već zapisano gore). → Riješeno u 57-C1 (PR #22).

Redoslijed koji predlažem: A (dan), B1–B3 (dva dana), D1–D2, zatim C nakon tokena, D4 na kraju.

**Pregled stanja 2026-11-28** (vlasnik: „pregledaj Fazu 32”). Označeno prema bilješci „Napravljeno iz Faze 32”
(Faza 33) i kasnijim fazama: A1 (`MAX_PLAUSIBLE_MW`, `implausible_capacity` u manifestu), A2 (spajanje
duplikata EMODneta, MedWind), A3, B1 (18-4 sjaj vodova), B2, B3, B4 (33-2 kartica s fotografijom), C1, C3
(35-2 vođene priče), D1–D3, D5. Otvoreno:
- B5: samo dio (gumbi imaju pozadinu u `MapView.module.css`); ostatak nije zapisan, provjeriti na živoj karti.
- C2: token sada postoji (`SCHEDULE_ENTSOE=true`), pa je izvedivo. Tokovi su još zadano isključeni
  (`live: false`); traka „sada” djelomično postoji kao semafor i gusta traka uživo. Treba odluku vlasnika.
- D4: D4-A gotov (PR #30), D4-B u radu (vidi D4-B niže).

## Faza 33 — Interaktivnost (plan 2026-11-16, čeka potvrdu pristupa)

Napravljeno iz Faze 32: A1–A3, B1–B3, B5 (dio), C1, D1, D2, isticanje iz legende i pregleda, sklopljena kartica
sastava struje, disanje svjetla mreže, zadano samo dalekovodi, crveno za HEP bez kapaciteta, „O karti”.

### 33-1 Brojke u „Pregledu” prate prikaz na karti
- Cilj: pomakneš kartu na Dalmaciju i vidiš snagu i broj elektrana tog isječka.
- Zašto ne iz postojećih podataka: pločice na malom zoomu ne nose male elektrane (pravilo `minzoom`), a indeks
  pretrage nosi samo imenovane elektrane i nema status. Zbroj iz bilo kojeg od ta dva bio bi netočan.
- Pristup: novi proizvod builda `summary.json`: mreža ćelija 0,25° × 0,25°, po ćeliji snaga i broj elektrana po
  tehnologiji i statusu (i broj bez upisane snage). Web zbraja ćelije koje sijeku prikaz. Točno do veličine
  ćelije, pa uz brojku piše „približno, po ćelijama od oko 25 km”.
- Alternativa: status i neimenovane elektrane u indeks pretrage (točno na objekt, ali indeks koji svi preuzimaju
  raste nekoliko puta). Odbačeno zbog težine.
- Datoteke: `pipeline/products.py`, `publish.py`, `build.py`, testovi; web `data/summary.ts`, `OverviewPanel`,
  `MapView` (javlja granice prikaza), testovi i e2e.
- Rizik: redoslijed objave (web mora podnijeti build bez `summary.json`).
- Provjera: zbroj svih ćelija jedne zemlje = `stats.json` te zemlje (test u pipelineu).

### 33-2 Kartica objekta s fotografijom — GOTOVO 2026-11-16
- Izvedeno drukčije od prvotnog pristupa ispod: zaseban mjesečni posao `images-update` (ne dio builda) kopira
  umanjene slike (640 px) u bucket pod `images/` i objavljuje `images/index.json` (autor, licenca, stranica na
  Commonsu). Odluka vlasnika: kopija u bucketu, ne izravno s Wikimedije. Prva objava: 256 fotografija za 425
  elektrana s Wikidata oznakom. Slike bez navedene licence i one koje nisu fotografija se preskaču; pad veći
  od petine ne objavljuje se. Web: `data/images.ts`, `DetailsPanel`, CSP `img-src` uključuje izvor podataka.
- Pristup: u buildu se za objekte s Wikidata oznakom dohvati slika (P18) i autor/licenca s Wikimedia Commonsa;
  u podatke ide adresa umanjene slike, autor i licenca. Preglednik učitava samo sliku.
- Odluke koje trebaju potvrdu: (a) slike se učitavaju izravno s `upload.wikimedia.org` (posjetiteljev IP vidi
  Wikimedia) ili se kopiraju u naš bucket; (b) CSP `img-src` se širi za tu domenu; (c) build ne smije pasti kad
  Wikimedia ne odgovara (sloj je neobavezan, kao gradovi).
- Datoteke: novi modul `pipeline/wikimedia/`, shema (`PowerPlant.image`), `tiles.py`, web `DetailsPanel`,
  `securityHeaders.ts`, atribucija uz sliku.

### 33-2b Klik na elektranu ističe njezinu trafostanicu i vodove — GOTOVO 2026-11-16 (vidljivo nakon gradnje s `nearby.json`)
- Izvedeno: `pipeline/src/energymap/nearby.py` za svaku elektranu traži najbližu trafostanicu u pogonu unutar
  2 km; upisuje je samo ako druga nije ni upola toliko blizu i ako u njoj (unutar 0,6 km) završava barem jedan
  vod u pogonu. Na podacima od 16. 11.: 2379 elektrana (552 od 1496 s 10 MW i više); ručno provjereno Krško,
  Plomin, HE Dubrovnik, Zakučac. Karta: slojevi `around-*` ističu trafostanicu i te vodove i kad su slojevi
  mreže isključeni; u kartici redak „Najbliža trafostanica” s udaljenošću, brojem vodova i napomenom da izvori
  ne bilježe na što je elektrana priključena. Ističe se jedan korak (vodovi iz te trafostanice), ne dalje.
- Uočeno pri provjeri: uz Krško postoje dva zapisa elektrane (OSM i GEM) — pitanje spajanja izvora, nije dirano.
- Zašto ne u vremeplovu: vodovi u izvorima nemaju godinu izgradnje, a pripadnost voda elektrani nigdje nije
  zapisana; pogađanje po blizini tvrdilo bi ono što ne znamo. U vremeplovu se zato mreža samo prigušuje.
- Pristup: u buildu se iz geometrije složi graf (krajevi vodova koji se dodiruju, trafostanice na krajevima);
  za elektranu se nađe najbliža trafostanica unutar praga i vodovi koji iz nje izlaze. U podatke ide popis
  identifikatora; karta ih ističe kad je elektrana odabrana. Gdje veza nije jednoznačna, ne ističe se ništa.
- Odluke: prag udaljenosti elektrana–trafostanica; koliko koraka od trafostanice se ističe (predlog: jedan).
- Provjera: ručno na desetak poznatih elektrana (NE Krško, HE Dubrovnik, TE Plomin) prije objave.

### 33-3 Ostalo iz razgovora
- [ ] Vremeplov kao film (brojač snage, automatsko puštanje).
  - Pregled 2026-12-05: djelomično: `TimeBar` ima puštanje i graf snage; brojača snage i automatskog puštanja nema.
- [x] Vođene ture umjesto kartice dobrodošlice → razrađeno u Fazi 35-2.
  - Pregled 2026-12-05: gotovo: 35-2 vođene priče, `stories/stories.ts`.
- [x] Statične stranice zemalja: ključne brojke, graf, slika karte.
  - Pregled 2026-12-05: gotovo: 54-3 i D4-B.
- [x] GEM: nepoznata vrsta kao brojač po nazivu u statistici builda i u manifestu (L-069); na tablici iz
      rujna 2026. takvih je 0 od 4057 jedinica. Prazan stupac goriva nije brojan zasebno.
- [x] Opća provjera granica builda (svaki objekt unutar regije). Napravljeno 2026-12-09, vidi „Provjera granica builda u `validate.py`”.
- [x] Odjeljak „Tko stoji iza karte” (2026-11-16): vlasnikov tekst, kontakt, QR kod i KEKS tag za dobrovoljne
      donacije; kontakt i u podnožju statičnih stranica. Odluke vlasnika istog dana: repozitorij ostaje javan,
      stari commitovi ostaju s prijašnjom adresom, novi idu s novom; sponzorstva i oglasi se ne traže
      (ostaje odluka o nekomercijalnosti iz CLAUDE.md).
- [x] Zaglavlje (2026-11-16): samo naziv, bez znaka i podnaslova.

## Faza 34 — Sunčani potencijal i punionice na širem zumu (prijedlog 2026-11-16, čeka potvrdu vlasnika)

### 34-1 Punionice vidljive i na širem zumu — GOTOVO 2026-11-16 (vidljivo nakon prve gradnje s `chargergrid.json`)
- Izvedeno: build piše `chargergrid.json` (GeoJSON, točka po ćeliji 0,25°, zemlji i statusu; na podacima od
  16. 11.: 19.754 punionice u 1150 točaka, oko 150 kB). Karta ga crta ispod zuma arhive (11) kao krugove čija
  površina raste s brojem; broj se ispisuje od zuma 8 kad podloga ima font. Filtri zemlje i statusa vrijede.
- Uz to (isti dan, na zahtjev): sjaj ispod elektrana u pogonu u tamnoj temi (`plants-glow`, `plantGlow`).
- Stanje: 19.754 punionice iz OSM-a su u podacima, ali se crtaju tek od zuma 11, pa sloj nakon uključivanja
  na razini regije izgleda prazan.
- Pristup: u buildu zbroj po ćeliji (kao `plantgrid.json`), na karti krugovi s brojem do zuma 10, od zuma 11
  pojedinačne punionice kao i sada. Alternativa (odbačena): tippecanoe klasteri — brojke ovise o zumu i teže
  se provjeravaju.
- Datoteke: `products.py`, `publish.py`, `data/current.ts`, `map/layers.ts`, i18n napomena sloja.
- Provjera: zbroj ćelija = broj punionica u buildu; e2e: sloj uključen na početnom pogledu nešto prikazuje.

### 34-2 Sloj „Sunčani potencijal" — GOTOVO 2026-11-16 (vidljivo nakon prvog pokretanja `solar-update`)
- Izvedeno: `pipeline/src/energymap/solar/` preuzima rastere PVOUT osam zemalja s Global Solar Atlasa (oko
  170 MB), slaže ih u jedan mozaik i objavljuje jednu sliku regije (2160 × 2460, 1,8 MB, redovi razmaknuti kao
  u Mercatorovoj projekciji) i mrežu vrijednosti od 0,05° (oko 50 kB komprimirano) pod `solar/`. Licenca
  pročitana iz metapodataka same datoteke: CC BY 4.0, © 2019 Solargis. Nove ovisnosti: `tifffile`, `pillow`
  (i `numpy` izričito). Workflow `solar-update` je samo ručni (atlas se ne mijenja po rasporedu).
- Karta: sloj `solar` (slika ispod svega ostalog), traka s legendom, vrijednost na mjestu klika i napomene što
  brojka nije. Provjereno na stvarnim podacima: Zagreb oko 1233, Split 1461, Palermo 1555 kWh/kWp.
- Nije napravljeno: najbliža trafostanica i HEP-ov kapacitet u istoj kartici (korak 4 plana), poveznica na
  PVGIS, e2e test (testni podaci nemaju sliku; jedinični testovi i ručni prolaz).
- Cilj: prva orijentacija za one koji planiraju sunčane elektrane: očekivana godišnja proizvodnja po kWp,
  uz ono što karta već ima (vodovi, trafostanice, HEP-ov slobodni kapacitet).
- Izvor: Global Solar Atlas (Svjetska banka / Solargis), sloj PVOUT, GeoTIFF, razlučivost oko 1 km. Katalog
  Svjetske banke navodi CC BY 4.0; točan tekst atribucije stoji u metapodacima svakog preuzimanja i mora se
  pročitati prije ugradnje (provjereno pretragom 2026-11-16, ne i na samom preuzimanju).
- PVGIS (JRC): službena stranica zabranjuje pozive iz preglednika (AJAX/CORS), ograničenje 30 poziva u
  sekundi po IP-u. Dakle samo kao poveznica „izračunaj za ovu točku" ili iz pipelinea, ne iz karte.
- Pristup: jednokratan posao (kao `eurostat-update`): raster izrezan na regiju → obojene rasterske pločice
  (PMTiles) + rjeđa mreža vrijednosti (JSON) za očitanje na klik. Na karti neobavezan sloj s legendom; klik
  daje vrijednost, izvor i napomenu da je riječ o modelu.
- Otvoreno: alat za raster u CI-ju (GDAL/rasterio), veličina pločica u bucketu, treba li korak 2 (najbliža
  trafostanica i HEP kapacitet u istoj kartici) odmah ili kasnije.
- Što sloj NE govori (mora pisati uz njega): zaštićena područja, namjena zemljišta, nagib, vlasništvo.
- Rizik: licenca ili atribucija drukčija od očekivane → sloj se ne objavljuje dok se ne razjasni.

## Faza 35 — Edukacijski kutak (dogovoreno 2026-11-16: pojmovnik i vođene priče, pojmovnik prvi)

### 35-1 Stranica „Edukacija” — GOTOVO 2026-11-16
- `/edukacija/` i `/en/learn/` (`web/src/seo/learnPages.ts`): put struje u četiri koraka, snaga i energija,
  pojmovnik od 13 pojmova (i kao `DefinedTermSet`), poveznice koje otvaraju kartu na opisanom sloju.
- Poveznica u zaglavlju karte (ikona kape) i u navigaciji statičnih stranica. Test drži HR i EN u paru i
  provjerava da svaka poveznica vodi na pogled koji karta razumije.

### 35-2 Vođene priče na karti — GOTOVO 2026-11-16 (izvedeno po planu ispod, uz dvije razlike)
- Tri priče u `web/src/stories/stories.ts`, `?story=<ključ>`, kartica `StoryCard` u okviru detalja, poveznice
  s edukacijske stranice. Razlike od plana: koraci pokazuju mjesta, ne pojedine objekte (objekt može nestati
  iz podataka, mjesto ne može), pa provjera postojanja objekata nije potrebna; istaknuti sloj koraka izvodi
  se iz koraka, a ne sprema kao stanje. Pregledano na snimkama (računalo i mobitel), e2e `story.spec.ts`.
- Ulaz iz karte: prva vrata na kartici dobrodošlice pokreću „Put struje” (dodano isti dan).
- Cilj: priča od 4–6 koraka u kojoj se karta sama pomakne, uključi potrebne slojeve i istakne objekte dok
  čitatelj čita kratki tekst; „Dalje” i „Natrag”, izlaz u svakom trenutku vraća kartu kakva je bila.
- Prve priče: „Put struje od elektrane do utičnice”, „Odakle struja u Hrvatskoj”, „Zašto su granice važne”
  (interkonektori i tokovi uživo).
- Pristup: priča je podatak (`web/src/stories/*.ts`: koraci s pogledom, slojevima, odabirom, istaknutom
  tehnologijom ili naponom i tekstom na HR i EN), a ne poseban kod. Jedna komponenta kartice u okviru
  detalja; korak postavlja stanje aplikacije istim putem kao i poveznica (`parseState`), pa nema drugog
  mehanizma prikaza. Priča se pokreće s `?story=<ključ>` (dijeljivo) i s edukacijske stranice.
- Alternativa (odbačena): snimljeni video ili slike — ne ostaje interaktivno i zastarijeva sa svakim buildom.
- Rizici: objekt na koji se priča poziva nestane iz podataka (korak se tada prikazuje bez odabira, uz test
  koji na podacima iz CI-ja provjerava da svi navedeni objekti postoje); smanjeno kretanje (bez leta, skok).
- Provjera: jedinični testovi za svaku priču (svaki korak daje valjano stanje), e2e za prolaz kroz jednu
  priču na računalu i mobitelu, ručni pregled snimki.

### 35-5 Edukacija o sunčanoj energiji — GOTOVO 2026-11-16
- Odjeljak „Sunčana energija u pet rečenica” na edukacijskoj stranici (kWp, prinos po mjestu, koliko panela
  treba kućanstvu, zašto treba mreža, uputa na PVGIS) s poveznicom koja otvara sloj; vođena priča „Sunce: gdje
  ga ima i kamo s njim” u pet koraka (karta sunca, sjever, Dalmacija, postojeće elektrane, slobodni kapacitet
  mreže). Brojke u tekstu iz samih podataka atlasa (Zagreb oko 1250, Dalmacija oko 1450 kWh/kWp).

### 35-6 Sitne dorade statusne trake i dijeljenja — GOTOVO 2026-11-17
- Kartica dobrodošlice: „Dobro došli na GridAtlas”.
- Statusna traka: datum gradnje sada piše „Karta od …” (elektrane i mreža, tjedno), a pločica semafora nosi
  sat svog podatka („HR 66 % obnovljivo u 07:00”). Odbijen je prijedlog da se upiše vrijeme učitavanja
  stranice: to nije vrijeme podatka (pravilo „ništa procijenjeno”); sat dolazi iz samih ENTSO-E podataka.
- Dijeljenje: gumb „Pošalji” otvara izbornik uređaja (Web Share API) gdje ga preglednik ima. OG oznake,
  slika 1200 × 630 i sitemap već postoje; Search Console je na vlasniku.

### 35-7 Sunčana kartica za planere, Krško, naziv u README-u — GOTOVO 2026-11-17
- Cilj: klik na kartu uz sunčani sloj kaže i ono drugo što lokaciji treba, a to je mreža.
- Pristup: `SolarBar` uz očekivanu proizvodnju pokazuje najbližu trafostanicu HEP ODS-a (`nearestStation` u
  `data/hep.ts`, zračna udaljenost, granica 30 km), njezin pojas prihvata i slobodnu snagu, gumb koji je
  pokaže na sloju kapaciteta i poveznicu na njezinu stranicu; ispod toga poveznica na PVGIS s koordinatama
  mjesta. HEP-ovo izdanje učitava se i kad je uključen samo sunčani sloj. Izvan 30 km (druge zemlje) kartica
  kaže da kapacitet objavljuje samo HEP ODS, za Hrvatsku.
- Razmotreno i odbijeno: „najbliža trafostanica” iz OSM-a za druge zemlje (nema podatka o kapacitetu, pa bi
  sugerirala nešto što ne znamo); duboka poveznica na PVGIS s koordinatama (nije dokumentirana, ne nagađamo).
- Provjera: jedinični testovi (`hep.test.ts`, `SolarBar.test.tsx`), ručni prolaz sa stvarnim podacima na
  računalu i mobitelu.
- Krško: nije duplikat. Drugi zapis je GEM-ov planirani blok (1100 MW, 2035.) na lokaciji postojeće
  elektrane; odvajanje po statusu je namjerno (`gem/normalize.py`). Takvih je lokacija 33. Otvoreno: zapisi
  nose isto ime kao postojeća elektrana, pa na karti izgledaju kao duplikat; vidi „Za kasnije”.
- README i opis pipelinea nose naziv GridAtlas. `CLAUDE.md` nije diran (mijenja se samo uz izričit dogovor).

### 35-8 Oznaka „planirano proširenje” — KOD GOTOV 2026-11-17 (vidljivo nakon iduće gradnje podataka)
- Odluka vlasnika 2026-11-17: planirani zapis na lokaciji postojeće elektrane dobiva jasnu oznaku.
- Pristup: ime iz izvora se ne mijenja. `conflate.py` (korak 5) planiranom zapisu ili zapisu u izgradnji upiše
  `expansion_of` = id zapisa u pogonu na istoj GEM lokaciji; pločice nose `expansionOf`. Web uz ime dodaje
  „(planirano proširenje)” ili „(proširenje u izgradnji)”: natpis na karti, oblačić, naslov kartice, uz
  objašnjenje u retku statusa. Lokacija bez elektrane u pogonu nije proširenje.
- Razmotreno i odbijeno: dopisati oznaku u samo ime u podacima (ime više ne bi bilo izvorovo).
- Nije napravljeno: pretraga i statične stranice elektrana ne nose oznaku (indeks pretrage nema to polje).

### 35-9 Kartice se mogu spustiti i sakriti (zahtjev vlasnika 2026-11-17) — GOTOVO 2026-11-17
- Problem: na mobitelu kartice na dnu uzimaju do pola zaslona, a kartica objekta prekriva kartu.
- Kartice na dnu (kapacitet, sunce, geotermalna, vremeplov, uživo): jedan gumb „Sakrij kartice” / „Pokaži
  kartice” iznad njih (`App.tsx`, `.dockFold`). Sloj ostaje uključen; pamti se za skup otvorenih kartica, pa
  ih otvaranje nove ili dodir karte na koji kartica odgovara (točka za sunce, trafostanica, geotermalna
  lokacija) vraća. Kartice ostaju montirane (stanje reprodukcije se ne gubi).
- Kartica objekta: gumb „Spusti karticu” ostavlja samo naslov; drugi objekt je opet otvara (`DetailsPanel`).
- Provjera: jedinični test kartice, e2e `live.spec.ts`, ručno mobitel (karta 376 → 632 px) i računalo.

### 35-10 Punionice i semafor, vremeplov kao ulaz, crpilišta od početnog prikaza — KOD GOTOV 2026-11-17
- Punionice (prijedlog vlasnika, prihvaćena dva od četiri dijela): kartica punionice kaže što elektrane u
  njezinoj zemlji upravo proizvode (tri najveća izvora + ostalo, udio obnovljivih, sat podatka); točke i
  pregledni krugovi punionica nose boju pojasa semafora svoje zemlje (`freshBands`, `mixNow` u
  `data/greenShare.ts`, `palette.green`). Samo uz svjež podatak (do 4 h); inače obična boja. Legenda
  objašnjava boje i kaže da je to proizvodnja u zemlji, bez uvoza, a ne podatak o punionici.
  Odbijeno: krug dometa (traži pretpostavke o autu, protivno „ništa procijenjeno”). Odgođeno: veličina po
  snazi punjača (prvo provjeriti koliko punionica u OSM-u ima snagu).
- Vremeplov (zahtjev vlasnika): ulaz na kartici dobrodošlice i poveznica na stranici Edukacija, oboje samo
  kad izdanje ima `timeline`; otvara se na 1960. (`TIME_MACHINE_START`) s uključenim elektranama.
- Crpilišta i rudnici (prijava vlasnika: „pokazuje samo platforme”): rudnici su u pločicama bili od zuma 8,
  bušotine od 9, okna od 10, pa je početni prikaz bio prazan. Novo: platforme, rudnici, kopovi od 3,
  bušotine od 5, okna i potkopi od 6 (`EXTRACTION_MINZOOMS`; svega 6798 objekata). Vidljivo nakon iduće gradnje.
- E2e dodani za sunčani sloj, semafor i priču s točkom (`solar.spec.ts`, `live.spec.ts`, `story.spec.ts`).
- Otvoreno, čeka odluku/plan: pratitelj ciljeva 2030 (službeni udio iz Eurostata prema cilju iz NECP-a,
  ciljeve provjeriti u izvornim dokumentima); skladište plina (GIE AGSI traži vlastiti API ključ).

### 35-11 Dorade nakon pregleda na živoj stranici — KOD GOTOV 2026-11-17
- Natpis „(planirano proširenje)” na karti: vlastiti sloj `plant-expansion-labels` s filtrom za elektrane koje
  nisu u pogonu (obični natpisi su samo za elektrane u pogonu), ispod natpisa postojeće elektrane. Kartica
  planiranog bloka kod Krškog provjerena na živoj stranici.
- Punionice: krug pregleda je klikabilan i približi kartu do pojedinačnih punionica (prijava vlasnika: „ne
  radi mi klik”; krugovi stoje za područje, pojedinačne točke su tek od zuma 11). Legenda u jednom stupcu.
  Vlasnik: uz `operator` i `network` čita se i `brand`; bez ikojeg ostaje „Nepoznato” (u OSM-u ga ima 71 %
  punionica u regiji, 61 % u Hrvatskoj). Vidljivo nakon iduće gradnje.
- Skladišta plina: točke na karti s imenom i popunjenošću (koordinate iz AGSI-ja); klik otvara skladište u
  traci. Sloj se zove „Plin: proizvodnja i skladišta (dnevno)”; u traci su hrvatska skladišta otvorena, ostala
  sklopljena.
- Bušotine su u pločicama od početnog prikaza (zum 3), okna i potkopi od 5.
- Statične stranice (zahtjev vlasnika, „dosadno sive”): pozadina u bojama karte, crta loga na vrhu kartice i
  uz naslove odjeljaka; poveznice koje vode na kartu su kartice (`doors` u `seo/markup.ts`).
- Provjereno na živoj stranici 2026-11-17 (računalo i mobitel): natpis kod Krškog, klik na krug i na
  pojedinačnu punionicu (kartica s operatorom i miksom), točka i natpis Okolija, klik na nju otvara skladište
  u traci. Dodan e2e za skladišta (`gas.spec.ts`) i stavka skladišta u legendi.
- Povijest zadnjih 30 dana po skladištu: mala krivulja u traci uz „od <dan>: X % → Y %” (krivulja je
  razvučena između vlastitog minimuma i maksimuma, pa stanje kažu brojke, ne ona).
- Preuzimanje OSM izvadaka čeka i pokušava ponovno dok je Geofabrik nedostupan (`patiently`, 30/60/120/240 s):
  2026-11-17 su tri od šest gradnji pale na „Network is unreachable”.
- Nije napravljeno: zbroj skladišta po zemlji.

### 35-12 Cijena nula ili negativna (prijedlog vlasnika 2026-11-17, „burza uživo”) — KOD GOTOV 2026-11-17
- Podaci već postoje (cijene dan unaprijed u `live/current.json`); ništa novo se ne preuzima.
- Traka „Tokovi i cijene”: kad dan koji se gleda ima sate s cijenom ≤ 0, obavijest s najnižom cijenom i
  satima kao gumbima koji skaču na taj sat (`freeHours`, `freeDay` u `data/live.ts`; Hrvatska ako ih ima,
  inače zemlja s najviše takvih sati). Kartica semafora: cijena istog sata uz udio obnovljivih, s napomenom
  kad je ≤ 0. Svugdje piše da je to veleprodajna cijena koju račun kućanstva ne prati.
- Edukacija: odjeljak „Zašto struja ponekad ima negativnu cijenu” s karticom koja otvara cijene na karti.
- Odgođeno iz istog prijedloga: „prevoditelj megavata” (samo na razini zemlje, uz izvor za usporednu
  veličinu) i „povijesni ekstremi” (dani birani iz podataka; satne podatke treba posebno preuzeti).

### 35-13 „Što ti megavati znače” (prijedlog vlasnika 2026-11-17, „prevoditelj megavata”) — KOD GOTOV 2026-11-17
- Odstupanje od prijedloga: bez „klima = 2 kW” i bez brojke po elektrani (proizvodnju pojedine elektrane u
  satu ne znamo). Mjerilo je službeno: godišnja potrošnja struje svih kućanstava zemlje (Eurostat `nrg_d_hhq`,
  E7000, FC_OTH_HH_E, GWh) podijeljena satima te godine = prosječna snaga koju kućanstva troše.
- Pipeline: `eurostat/households.py` (preuzimanje, provjera, objava `eurostat/households.json`), naredbe
  `eurostat households-fetch|publish-*`, koraci u `eurostat-update`. Nula u odgovoru znači da zemlja nije
  prijavila godinu (Mađarska i Italija 2010.–2014.), pa se čita kao praznina. Stvarni podaci: 2010.–2024.,
  svih osam zemalja; Hrvatska 2024. 6409 GWh.
- Web: u kartici semafora rečenica „Obnovljivi izvori sada daju X MW: N puta više nego / P % onoga što sva
  kućanstva u zemlji troše u prosjeku (Y MW, godina)”, s poveznicom na Eurostat. Učitava se kad se kartica
  otvori. „U prosjeku” je dio rečenice: kućanstva navečer i zimi troše više.
- Vlasnici punionica nakon gradnje `20261117T141847Z`: 76 % (bilo 71 %), Hrvatska 64 % (bilo 61 %).
- Snaga punionica: u Hrvatskoj je u OSM-u ima 193 od 596 punionica (32 %; Overpass, 2026-11-17), premalo za
  veličinu točke po snazi. Umjesto toga kartica pokazuje „Najveća snaga: do X kW” gdje je upisana s jedinicom
  (`parse_output_kw`: `charging_station:output` i `socket:*:output`; gola brojka ili „220V” se ne čita). Time
  je promijenjena ranija odluka da se snaga uopće ne vodi. Vidljivo nakon iduće gradnje.

- Pratitelj ciljeva: gumb „Pokaži što se gradi i planira: vjetar i sunce” u odjeljku cilja postavlja filtre
  (zemlja, statusi u izgradnji i planirano, tehnologije vjetar i sunce); poništava se s „Poništi filtre”.

### 35-14 Stranica Edukacija: kartice, pojmovnik, krov (zahtjev vlasnika 2026-11-17) — KORAK 1 GOTOV
- Odluka vlasnika 2026-11-17: sponzorskog mjesta nema, projekt ostaje nekomercijalan („preskoči sponzore,
  ostaje kako je”). Odbijeno uz obrazloženje: brojka neovisnosti kućanstva bez modela s izvorom i izmišljeni
  scenarij „raspad sustava”.
- Korak 1: kartice priča nose ikonu i „Pokreni priču”; poveznice na kartu ikonu karte; pojmovnik je sklopiv
  (`glossary`, `<details>`, bez skripte, čitljiv tražilicama; JSON-LD isti); okvir „Izračunaj za moj krov”
  vodi na PVGIS (`callout`). Markdown inačica stranice čita i `<details>`.
- Korak 2 GOTOV (odluka vlasnika: skripta iz istih modula kao karta): okvir „Upravo sada u Hrvatskoj” u
  odjeljku „Zašto je važno kada trošiš”: udio obnovljivih s bojom pojasa, cijena dan unaprijed (s napomenom
  kad je ≤ 0), rečenica o megavatima prema kućanstvima, sat podatka i izvori. Stranica nosi riječi i prazna
  mjesta (okvir je skriven); `src/widgets/learnLive.ts` upiše brojke i pokaže ga. Građen kao zaseban ulaz
  (`learn-live.js`, 1,85 kB + dijeljeni dijelovi) iz `data/greenShare.ts`, `data/live.ts`,
  `data/households.ts`; samo za klijentsku gradnju (SSR gradnje zadaju vlastiti ulaz). Bez skripte ili bez
  podataka okvir ostaje skriven. Prva i jedina skripta na statičnim stranicama; CSP je već dopuštao `'self'`.
- „Pokreni priču” je gumb koji mijenja boju kad je pokazivač na kartici (zahtjev vlasnika).
- Kalkulator „Koliko panela treba?” (prijedlog vlasnika 2026-11-17, uz dvije izmjene koje je prihvatio): u traci
  sunčanog sloja, nakon klika na mjesto. Klizač je godišnja potrošnja u kWh (1000–15 000), ne račun u eurima
  (pretvorba bi tražila pretpostavljenu tarifu); prinos je s kliknutog mjesta iz atlasa, ne prosjek zemlje.
  Rezultat: kWp i broj panela od 430 W (`roofSystem`, `PANEL_W` u `data/solar.ts`; jedina pretpostavka, ispisana
  uz rezultat). Ispod piše da je to godišnja bilanca, a ne neovisnost o mreži. PVGIS-ov API se ne zove: ne
  dopušta pozive iz preglednika s druge stranice (provjereno, odgovor bez CORS zaglavlja), a istu vrstu
  podatka već imamo. Okvir na Edukaciji vodi na kalkulator na karti; PVGIS ostaje poveznica u traci.
- Korak 3 GOTOV: stranice dobivaju kartice ispod uvoda (`StaticPage.doors`, `seo/pageDoors.ts`; u HTML-u i u
  Markdown inačici): „Tko stoji iza” → karta i Edukacija, uz KEKS Pay i kontakt u okviru `.support`;
  `/gradovi/` → gradovi na karti; `/kapaciteti/` → slobodni kapacitet na karti i sunce s najbližom
  trafostanicom; `/api/` → Hrvatska kao JSON i karta. Nijedna od tih stranica dosad nije vodila na kartu.

### 35-15 Zbroj skladišta po zemlji; oznaka proširenja u pretrazi i na stranicama — KOD GOTOV 2026-11-17
- Skladišta plina: u sklopljenom dijelu trake zbroj po zemlji za zemlje s više skladišta (`countryTotals`:
  ukupno %, TWh od kapaciteta, broj skladišta). Svako skladište ulazi sa svojim zadnjim prijavljenim danom.
- Proširenja: indeks pretrage uz planirani zapis ili zapis u izgradnji na lokaciji postojeće elektrane nosi
  status (`"nuclear|1100|planned"`, `products.search_index`); rezultat pretrage i statična stranica elektrane
  pišu „planirano proširenje” / „proširenje u izgradnji” (`SearchHit.expansion`). Vidljivo nakon iduće gradnje.

### 35-16 Semafor: uobičajeno za zemlju; naslov i uvod naslovnice — KOD GOTOV 2026-11-17
- Odluka (korisnik, 2026-11-17): boja semafora OSTAJE apsolutna (35 % / 65 %), ista za sve zemlje. Pragovi
  iz vlastite povijesti bojili bi zemlju zeleno samo zato što je bolja od svog lošeg prosjeka. Umjesto toga
  rečenica: „Uobičajeno za zemlju X: u polovici dana zadnjih godinu dana dnevni udio bio je između A i B %.
  Ovaj sat je iznad/unutar/ispod toga.”
- Obrada: `entsoe/usual.py` → `live/usual.json` (kvartili dnevnog udjela obnovljivih, zadnjih 365 potpunih
  dana, najmanje 180 dana, inače zemlja u `missing`); objavljuje se uz `energy publish-r2` (posao
  `energy-daily`). Web: `data/usual.ts`, učitava se tek kad se kartica otvori (L-074).
- Ograda: raspon je iz DNEVNIH udjela, brojka u kartici je za SAT; rečenica to kaže riječima „dnevni udio”.
- Naslov naslovnice: „GridAtlas – interaktivna energetska karta Hrvatske i regije: elektrane, dalekovodi i
  trafostanice” (ključne riječi naprijed); uvod spominje stanje skladišta plina (zimske zalihe), hr i en.

### 35-17 Ugljični otisak proizvodnje u kartici semafora — KOD GOTOV 2026-11-18
- Odluka (korisnik, 2026-11-18): dopušten je JEDAN izračun na karti, jasno označen kao izračun, a ne
  mjerenje: satna proizvodnja po izvoru (ENTSO-E) × faktori IPCC AR5 (2014), WG III, Annex III, tablica
  A.III.2, medijani životnog ciklusa (ugljen 820, plin 490, biomasa 230, sunce 48, geotermalna 38, voda 24,
  nuklearna 12, vjetar 11; provjereno u izvorniku). Iznimka od „ništa procijenjeno”; ne širi se bez nove odluke.
- Ograde, sve ispisane u kartici: lignit se računa kao ugljen (820) → vjerojatno podcijenjeno; nafta i
  „ostalo” nemaju faktor i izostavljeni su (ako je bez faktora > 10 % sata, brojke nema); crpne i baterije
  nisu izvor; uvoz nije uračunat. Brojka se prikazuje zaokružena na 10 g.
- Nema drugog semafora ni novih pragova: redak u postojećoj kartici (`data/carbon.ts`, `GreenLight`).
- Gumb „Pokaži elektrane u pogonu: lignit, plin…” postavlja vidljiv filtar (zemlja, u pogonu, ta goriva).
  Ne tvrdimo koje su elektrane radile u tom satu (taj podatak nemamo), zato bez pulsiranja.
- Edukacija: pojam „Ugljični otisak struje” u rječniku. Sponzori: preskočeno (odluka od prije).

## Faza 40 — Dijeljenje: slika dana, detektor ekstrema, mjesečnik (dogovoreno 2026-11-18)
Redoslijed koji je korisnik potvrdio: 40-1 slika dana → 40-2 detektor ekstrema → 40-3 mjesečnik.

### 40-1 Slika dana: tri brojke za dijeljenje — KOD GOTOV 2026-11-18
- „Podijeli” → „Slika dana: tri brojke za dijeljenje” otvara prozor (`DayCardDialog`) sa slikom 1200×630
  nacrtanom u pregledniku (`share/dayCard.ts`, bez poslužitelja) i gumbom „Preuzmi sliku (PNG)”.
- Brojke i njihovo vrijeme (svaka ima svoje, ispisano ispod): udio obnovljivih u zadnjem prijavljenom satu;
  prosjek cijene dan unaprijed za sve sate tog dana (dan s rupom nema prosjek); popunjenost skladišta plina
  za zadnji plinski dan (više skladišta: zbroj po volumenu). Čega nema, izostaje; stari podaci → nema slike.
- Izvori su na slici (ENTSO-E; GIE AGSI kad je skladište na njoj). Skladišta se učitavaju tek pri otvaranju.

### 40-2 Detektor ekstrema — KOD GOTOV 2026-11-18
- Jedna obavijest iznad karte (`data/alerts.ts`, `AlertBanner`), samo ono što podaci dokazuju:
  cijena ≤ 0 danas (sati koji tek dolaze) ili sutra u Hrvatskoj; novi rekordni dan (do 10 dana star).
  NE: „uvozi X % svoje struje” (nemamo satnu potrošnju), ništa predviđeno, bez „elektrane će plaćati”.
- „Pokaži taj sat/dan na karti” otvara sloj uživo na tom satu ili danu. Zatvorena obavijest se pamti u
  pregledniku. Dok je sloj uživo otvoren, obavijesti nema (traka uživo kaže isto, opširnije).
- Rekord se pronalazi tek kad je dan potpuno prijavljen (zadnja 2 dana se preskaču), pa obavijest dolazi
  nekoliko dana nakon samog dana i nosi njegov datum. Rekordi su DNEVNI zbrojevi, ne satni vrhovi.
- `live-days` sada ide svaki dan (06:40 UTC, uz SCHEDULE_ENTSOE); već objavljene dane ne povlači ponovno
  (`records.kept_day`). Popis rekordnih dana web sada traži pri svakom posjetu → testni podaci ga imaju prazan.

### 40-3 Mjesečnik — prvi dio GOTOV 2026-11-18, dva podatka čekaju
- Mjesečni izvještaji već postoje od Faze 29 (`/izvjestaji/`, po jedan za svaki potpuni mjesec od 2024-11).
  Dodano: odjeljak „Ukratko” na vrhu (glavni izvor, udio obnovljivih uz promjenu prema istom mjesecu lani,
  CO₂ intenzitet, zemlja s najvećim udjelom obnovljivih u regiji) i redak „Slobodno dijeljenje uz navođenje
  izvora: gridatlas.eu.”
- (a) „X dana s cijenom ≤ 0” — KOD GOTOV 2026-11-18: `entsoe/prices.py` sprema mjesečne zbrojeve cijene dan
  unaprijed za HR (`energy/prices.json`: sati i dani ≤ 0, najniži sat, prosjek; sat = prosjek aukcije za taj
  sat, kao u sloju uživo). Korak u `energy-daily` (zadnja 2 mjeseca dnevno; `price_months` za povijest).
  Izvještaj piše natuknicu samo za mjesec kojem svaki sat ima cijenu.
- (b) „zalihe plina prema lani” — KOD GOTOV 2026-11-18: `gas/storage_months.py` sprema popunjenost skladišta
  po zemlji na zadnji prijavljeni dan svakog mjeseca (`gas/storage-months.json`, GIE AGSI; više skladišta
  zbraja se po volumenu). Korak u `gas-daily` (70 dana dnevno; `history_days` za povijest). Izvještaj piše
  natuknicu samo kad je zadnji dan unutar 2 dana od kraja mjeseca, uz isti kraj mjeseca godinu ranije.
- Do izvještaja se sada dolazi: gumb „Izvještaji” u zaglavlju karte i u navigaciji statičnih stranica, te
  kartica zadnjeg izvještaja na vrhu Edukacije (zahtjev korisnika 2026-11-18: „ne kužim kako doći do izvještaja”).

### 40-4 Okomita slika dana i sklapanje lijeve ploče — KOD GOTOV 2026-11-18
- Slika dana ima dva oblika: vodoravni 1200×630 (objave, poveznice) i okomiti 1080×1920 (story); izbor u
  prozoru, okomita se sprema kao `…-story-….png`. S tri brojke okomiti raspored je zbijeniji da sve stane
  iznad retka s izvorima.
- Lijeva ploča (filtri, pregled) na računalu ima ručku uz gornji desni kut: sklapa ploču, statusna traka i
  obavijest zauzmu oslobođeni prostor, izbor se pamti u pregledniku. Na mobitelu ručke nema (ondje je list).
- Usput ispravljeno: obavijest iznad karte je na širinama 721–1200 px ležala preko lijeve ploče.

## Faza 41 — Izvori struje kao slika, dnevni CO₂, top 10 (dogovoreno 2026-11-18)
Redoslijed koji je korisnik potvrdio („može, radi tim redoslijedom”). Uz to 2026-11-18: natpisi oblika slike
bez zagrada, kraći natpis pretrage, kartica izvještaja maknuta s Edukacije (ostaje gumb „Izvještaji”).

### 41-1 Večernje povlačenje skladišta i sat na kartici izvora — KOD GOTOV 2026-11-18
- Cilj: popunjenost skladišta kasni jedan dan umjesto dva. AGSI objavljuje plinski dan navečer (19:30 i
  23:00 CET), a `gas-daily` je išao samo ujutro. Dodaje se večernji raspored samo za posao `storage`.
- Sat na kartici „Od čega je struja u mreži”: NIJE dodano, traka uživo iznad kartice već ispisuje isti sat
  (dvostruki ispis je srušio test `live.spec.ts`).

### 41-2 Slika „Izvori struje” (dan i mjesec) i prsten u „Proizvodnja kroz vrijeme” — KOD GOTOV 2026-11-18
- Jedan crtež prstenastog grafikona (`share/ring.ts`) za tri mjesta: slika zadnjeg potpunog dana, slika
  zadnjeg potpunog mjeseca (obje u prozoru slike za dijeljenje, vodoravno i okomito) i nova kartica
  „Udio izvora” na stranici „Proizvodnja kroz vrijeme” (s vlastitim dijeljenjem kao ostale kartice).
- Podaci: dnevni i mjesečni zbrojevi ENTSO-E-a koje već objavljujemo (`energy/…`), ne satni sloj uživo.
  „Potpun” = pokrivenost proizvodnje 100 %; nepotpuni dan/mjesec se preskače i slika nosi svoj datum.
- Alternativa odbačena: slika današnjeg dana iz sloja uživo (dan nije gotov, zbroj bi bio djelomičan).
- Rizik: ENTSO-E jučerašnji dan ponekad dopuni kasnije → uzima se zadnji dan koji je potpun.

### 41-3 Rečenica o uvozu i dnevni CO₂ (na istoj slici) — KOD GOTOV 2026-11-18
- Uvoz/izvoz: usporedba dviju izmjerenih brojki istog dana: potrošnja > proizvodnja → „razliku je pokrio
  uvoz”; obrnuto → „višak je izvezen ili pohranjen”. Samo kad je potrošnja prijavljena za cijeli dan.
- CO₂: `data/co2.ts` (`intensity`) nad dnevnom/mjesečnom proizvodnjom, označeno kao izračun (IPCC AR5).

### 41-4 Potrošnja — GOTOVO 2026-11-18 (prikaz na slici i kartici)
- Već je u dnevnim i mjesečnim podacima (`load`, ukupno opterećenje sustava): nije potrebno novo
  povlačenje, samo prikaz na slici. Satne potrošnje u sloju uživo i dalje nema (izvan opsega).

### 41-5 Deset najvećih elektrana u Hrvatskoj (Edukacija) — KOD GOTOV 2026-11-18
- Odjeljak na Edukaciji: deset najvećih elektrana u pogonu po instaliranoj snazi (naziv s poveznicom,
  vrsta, MW), uz najveću sunčanu i najveću vjetroelektranu i omjer prema najvećoj. Proizvodnju po
  pojedinoj elektrani nemamo → ne prikazuje se i ne procjenjuje.

Izvedba: `share/ring.ts`, `share/sourcesCard.ts`, `share/sourcesText.ts`, izbor „Što je na slici” u
`DayCardDialog`; kartica `ring` u `energy/EnergyView.tsx` (`RingChart.tsx`, i u `ENERGY_CHARTS`, pa se
može ugraditi i podijeliti kao ostale); `seo/topPlants.ts`; `gas-daily` u 19:20 UTC.
Dodano 2026-11-18 na zahtjev korisnika: naslov slike „GridAtlas: Izvori električne energije” i književniji
nazivi (Hidroelektrane, Proizvodnja, Potrošnja, „razlika je namirena uvozom”); poveznica u odjeljku „Ukratko”
svakog mjesečnog izvještaja otvara kartu s `?pic=GGGG-MM`, a ona prozor slike na tom mjesecu. Mjesec je
„potpun” od 98 % pokrivenosti, kao i u izvještajima (`MONTH_COMPLETE`), da svaki izvještaj ima svoju sliku.
Nije napravljeno (moguće poslije): dnevni CO₂ u semaforu (ondje ostaje satni).

Provjera: jedinični testovi za podatke i raspored slike, test u pregledniku za prozor i novu karticu,
pregled preuzetih slika, zatim provjera uživo.

## Faza 42 — Kuća s tokom energije u sunčanom kalkulatoru — KOD GOTOV 2026-11-18
Korisnik potvrdio 2026-11-18: „imamo dopuštenje, gradi” (HEP ODS, krivulje NKO). Izvedeno: cjevovod
`solar/home.py` + tijek `solar-home` (ručno, jednom godišnje) → `solar/home.json` (266 točaka, 182 sa suncem;
oblik sunca iz PVGIS `DRcalc`, prosjek 2005.–2023., umjesto satnih nizova: jedan mali poziv po točki);
web `data/homeFlow.ts`, `panels/HomeFlow.tsx` ispod kalkulatora za krov. Baterija: 5/10/15 kWh, gubitak 10 %
pri punjenju (moj prijedlog; korisnik nije odgovorio posebno, ispisano uz prikaz). Uvjeti PVGIS-a: katalog
JRC-a navodi CC BY 4.0, uz „PVGIS © European Communities”.
Zahtjev korisnika 2026-11-18: uz izračun za krov prikazati kuću s animiranim tokom (sunce → kuća → mreža →
baterija), klizač doba dana, prekidač „Želim i kućnu bateriju” s udjelom vlastite potrošnje.

### Izvori (provjereno 2026-11-18)
- Potrošnja kućanstva: HEP ODS, „NKO_KSK2026.xlsx” (Podaci za izračun 2026, oznaka povjerljivosti NE, objava
  na webu, godišnje). Listovi po mjesecima; za svaki dan 96 vrijednosti po 15 min: „NKO za kućanstva K0
  pomnožen s faktorom dinamiziranja”, normirano na 1000 kWh godišnje (prosjek ≈ 114 W). Množenjem s upisanom
  godišnjom potrošnjom dobije se standardna snaga kućanstva u svakoj četvrtini sata.
  OTVORENO: dopuštenje HEP ODS-a iz 2026-11-08 odnosi se na slobodne kapacitete, ne na NKO → korisnik odlučuje
  (pitati HEP ODS ili ne).
- Sunce: PVGIS 5.3 (EU JRC), `seriescalc` s `pvcalculation=1`: satna snaga sustava od 1 kWp za zadano mjesto
  (PVGIS-SARAH3, vrijeme u UTC). Provjera: Zagreb 2023. = 1255 kWh/kWp, što odgovara brojci na karti.
  Preglednik ga ne smije zvati (JRC ne dopušta AJAX/CORS) → povlači cjevovod. OTVORENO: potvrditi uvjete
  ponovne upotrebe (stranica JRC-a kaže da je PVGIS besplatan i bez ograničenja upotrebe rezultata).

### Pristup
- Cjevovod (`energymap solar-profile`): mreža točaka preko područja karte; za svaku točku prosječna snaga po
  mjesecu i satu (12 × 24, lokalno vrijeme) iz više godina PVGIS-a, kao OBLIK (udio godišnje proizvodnje).
  Godišnja količina ostaje ona iz kalkulatora (Global Solar Atlas), da se dvije brojke ne razilaze.
  `solar/profile.json` + `solar/household.json` (NKO K0: prosjek po mjesecu i četvrtini sata) na R2.
- Web: `data/homeFlow.ts` (čisti izračun: za mjesec i sat → proizvodnja, potrošnja, u kuću, u mrežu, iz mreže,
  u/iz baterije; dnevni i godišnji udio vlastite potrošnje), `HomeFlow.tsx` (vlastiti SVG: sunce, krov, kuća,
  stup mreže, baterija; točkice po putanjama, brzina i gustoća po snazi; `prefers-reduced-motion` → strelice
  bez gibanja), klizač sata, izbor mjeseca, prekidač baterije s kapacitetom koji korisnik sam bira.
- Alternativa odbačena: zadani oblici dana bez podataka (procjena prikazana kao izračun); poziv PVGIS-a iz
  preglednika (zabranjen); Worker kao posrednik (poslužitelj bez potrebe, protivno „static-first”).

### Pretpostavke koje se ispisuju uz prikaz
- Krov: nagib 35°, jug, gubici 14 % (PVGIS-ove zadane vrijednosti); kućanstvo: standardna krivulja K0, ne
  vaše stvarno ponašanje; baterija: kapacitet po izboru, bez gubitaka punjenja ILI s navedenim gubitkom
  (odlučiti), puni se samo viškom sunca.
- Udio vlastite potrošnje je IZRAČUN iz te dvije krivulje i tako se označava; ne tvrdi se „60 %/80 %”.

### Rizici i provjera
- NKO je standardna krivulja skupine, ne jednog kućanstva → natpis uz prikaz. Mreža točaka je gruba (oblik se
  malo mijenja na kratkim udaljenostima; količina dolazi iz atlasa).
- Testovi: bilanca u svakom satu (proizvodnja + iz mreže + iz baterije = potrošnja + u mrežu + u bateriju),
  baterija nikad ispod 0 ni iznad kapaciteta, noć bez sunca, test u pregledniku za klizač i prekidač.

### 35-3 Priča „Put jednog kilovatsata” s točkom koja putuje vodom — GOTOVO 2026-11-16 (vidljivo nakon gradnje s `routes.json`)
- Izvedeno po planu ispod. Put na podacima od 16. 11.: Konjsko → Velebit → Melina → Tumbri, 407,7 km, tri voda
  od 400 kV, prag spajanja krajeva 0,3 km (`pipeline/src/energymap/routes.py`). Karta: `stories/travel.ts`,
  `useTravel.ts`, sloj `travel-*`, kontrole pauza/pusti/ispočetka na kartici, uz napomenu da je točka
  ilustracija. Karta ne prati točku, nego pokazuje cijeli put (praćenje bi svaki kadar mijenjalo adresu).
- Nije napravljeno: e2e za pauzu i nastavak (testni podaci nemaju put; pokriveno jediničnim testovima i
  ručnim prolazom na stvarnom putu, računalo i mobitel). Na mobitelu kartica prekriva južni kraj puta.
- Priča se nudi samo kad objava ima `routes`; bez toga je nema ni na edukacijskoj stranici.
- Dorade istog dana (drugi prijedlog vlasnika): dok točka putuje karta je nagnuta i okrenuta uz put (pitch 48°,
  bearing −28°) i nakon priče se sama poravna; traka napretka pod kontrolama (CSS animacija, pauzira se s
  točkom); Escape sada vraća kartu kakva je bila, kao i križić. Nije uzeto iz prijedloga: Turf.js (nepotreban),
  ručno nacrtana linija u repozitoriju (put računa gradnja), kamera koja prati točku (svaki kadar bi mijenjao
  adresu), kontrole na dnu ekrana (ostaju na kartici priče).

### 35-4 Uvod s natpisom GridAtlas — GOTOVO 2026-11-16
- Uvodni ekran prvog posjeta: natpis „GridAtlas” slovo po slovo („Atlas” u toplo-hladnom svjetlu vodova), crta
  koja se pali s iskrom koja je pretrči, ispod naziv karte; trajanje ostaje oko dvije sekunde (odluka od
  istog dana).
- Ime (odluka vlasnika 2026-11-16): stranica se zove **GridAtlas**, a „Regionalna energetska karta” je njezin
  opis. Promijenjeno: zaglavlje karte i statičnih stranica (ime + opis), naslovi i `og:` oznake, tekstovi, citat
  i natpis na slikama za dijeljenje. Nije promijenjeno: slika `og.png` (u njoj je staro ime), README i upute.
- Ideja: svijetla točka krene od vjetroelektrane u Dalmaciji, prođe stvarnim vodovima 400 kV do Zagreba i
  završi u distribucijskoj mreži; karta je prati, a trag iza nje ostaje svijetliti. Kontrole: pusti, pauza,
  ispočetka.
- Ispravci prijedloga: naslov je kilovatsat (energija), ne kilovat (snaga) — edukacijska stranica upravo tu
  razliku objašnjava. Struja ne putuje kao paket; priča to mora reći u zadnjem koraku („ovo je slika, ne
  fizika”). Napon se uz vjetroelektranu diže na 110 ili 220 kV, a na 400 kV tek u velikoj trafostanici.
- Odnos prema pravilima projekta: karta inače ne animira kretanje po vodovima jer bi se čitalo kao smjer toka
  (`glowBreath.ts`). Ovdje je iznimka dopuštena jer je unutar priče i izričito označena kao ilustracija; izvan
  priče se ništa ne mijenja.
- Pristup: (1) build iz geometrije vodova 400 kV složi graf i izračuna najkraći put između dviju trafostanica
  zadanih položajem; put ide u podatke kao `routes.json` (izvor: OSM, ODbL), pa prati stvarne vodove svake
  gradnje; ako puta nema, priča se ne nudi. (2) Mehanizam priča dobiva korak „putovanje”: točka se pomiče po
  putu u `requestAnimationFrame`, položaj se računa vlastitom funkcijom (dvadesetak redaka; Turf.js nije
  potreban), karta je prati. Uz smanjeno kretanje prikazuje se cijeli put odjednom.
- Alternativa (odbačena): ručno nacrtana linija u kodu — ne bi pratila stvarne vodove i zastarjela bi.
- Rizici: graf iz OSM-a ima prekide (vodovi koji se ne dodiruju točno) → prag spajanja krajeva i test na
  stvarnim podacima prije objave; put kroz krivu trafostanicu → ručni pregled na karti.
- Provjera: jedinični testovi grafa i funkcije položaja, e2e za pauzu i nastavak, snimke.

## Faza 39 — povijesni ekstremi u sloju „uživo” (prijedlog vlasnika 2026-11-17) — KOD GOTOV 2026-11-17 (plan potvrđen)

- Cilj: tko otvori kartu u običan dan može pogledati dan kad se nešto dogodilo: tokovi, cijene i miks po satu
  za nekoliko povijesnih dana, na istoj karti i u istoj traci kao „uživo”.
- Pristup:
  1. Dani se biraju iz naših podataka, ne po sjećanju. Iz objavljenih dnevnih podataka (ENTSO-E, od 2015.,
     `energy/daily/*`) za Hrvatsku se računaju rekordi: najveća dnevna proizvodnja iz vjetra, iz sunca, najveća
     i najmanja potrošnja, najveći udio obnovljivih. Svaki rekord nosi datum i brojku iz podataka.
  2. Za te datume postojeći `entsoe/live.collect(source, now)` s povijesnim `now` slaže satni dokument u istom
     obliku kao `live/current.json` (tokovi, cijene, proizvodnja). Objava: `live/days/<datum>.json` i popis
     `live/days/index.json` (datum, vrsta rekorda, brojka, zemlja).
  3. Web: u traci „Tokovi i cijene” izbornik „Povijesni dani”; odabir učita taj dokument umjesto današnjeg,
     traka jasno piše da se gleda prošli dan i nudi povratak na danas. Dan je u adresi (dijeljiva poveznica).
  4. Workflow: ručni `live-days` (rekordi se rijetko mijenjaju), uz mogućnost mjesečnog ponavljanja.
- Razmotreno i odbijeno: ručno odabrani „poznati” dani (toplinski val, ispad Krškog). Bez provjerenog datuma
  i izvora to bi bila tvrdnja koju podaci ne nose; ako se takav dan želi, dodaje se s izvorom u popis.
- Zahvaćene datoteke: `pipeline/src/energymap/entsoe/` (novi modul za rekorde i dane), `cli.py`, novi
  workflow; `web/src/data/live.ts`, `panels/LiveBar.tsx`, `state/url.ts`, `app/App.tsx`.
- Rizici: ENTSO-E za stare datume zna nemati sve nizove (cijene prije spajanja tržišta, tokovi po granici);
  dan bez podataka se ne objavljuje. Rekord „po danu” ne znači da je i svaki sat tog dana ekstreman, pa traka
  kaže što je bio rekord. Ograničenje broja zahtjeva prema ENTSO-E-u (jedan dan ≈ kao jedno satno osvježenje).
- Provjera: jedinični testovi za izbor rekorda i objavu; e2e za izbornik i povratak na danas; ručni prolaz.
- Izvedeno:
  - `entsoe/records.py`: `records` (samo dani s pokrivenošću ≥ 99 %, zadnja dva dana se ne gledaju),
    `collect_day` (isti `live.collect`, podne tog dana), `has_day`, `index_document`, `publish_days`
    (`live/days/<datum>.json`, `live/days/index.json`). Naredbe `live days-fetch|days-publish-*`, ručni
    workflow `live-days`.
  - Rekordi iz stvarnih podataka (Hrvatska, 2026-11-17): vjetar 31. 3. 2026. (25 064 MWh), sunce 1. 8. 2026.
    (4 271 MWh), najveća potrošnja 19. 7. 2024. (68 009 MWh), najmanja 12. 4. 2020. (32 381 MWh), udio
    obnovljivih 30. 5. 2021. (95,7 %).
  - Web: `LIVE_DAYS_KEY`, `loadLiveDays`, `loadLiveDay`, `noonOf`; adresa `ld=<datum>`; u traci izbornik
    „Povijesni dani”, obavijest da se gleda prošli dan s rekordom i „Natrag na danas”; sat se imenuje
    datumom. Pločica semafora i boja punionica ostaju na stvarnoj sadašnjosti.
- Preostaje: pokrenuti `live-days` na GitHubu i provjeriti na živoj stranici. Još nije pokrenuto.
- AGSI: zahtjev bez odgovora (pad prvog zakazanog `gas-daily`, „Server disconnected”) se ponavlja nakon 2 i
  10 s; trajno nedostupno postrojenje se preskače kao i svaka druga greška.

## Faza 38 — pratitelj ciljeva 2030 (prijedlog vlasnika 2026-11-17) — PRVA VERZIJA GOTOVA 2026-11-17

- Cilj: na karti pokazati gdje zemlja stoji prema vlastitom cilju za 2030.
- Pristup (odstupanje od prijedloga, uz pristanak vlasnika): ne prosjek zadnjih 30 dana iz ENTSO-E-a prema
  cilju, nego ista mjera kao cilj: službeni godišnji udio obnovljivih u bruto konačnoj potrošnji energije
  (Eurostat `nrg_ind_ren`, `REN`, već se objavljuje) prema cilju iz plana. Satni semafor mjeri nešto drugo
  (proizvodnju struje u jednom satu) i kartica to izričito kaže.
- Izvedba: `data/targets.ts` (ciljevi s izvorom, `progress`), `panels/Goal2030.tsx` (prsten, udio, cilj,
  razlika, poveznice na Eurostat i dokument cilja) u kartici semafora za odabranu zemlju; udjeli se u
  aplikaciji učitavaju iz `eurostat/renewables.json`. Zemlja bez provjerenog cilja ne prikazuje ništa.
- Ciljevi, pročitani u primarnim dokumentima 2026-11-17 (navodi provjereni u tekstu dokumenata):
  HR 42,5 · SI 33 („najmanje”) · HU 30 · AT 57 („najmanje”) · IT 39,4 (konačni ažurirani NECP-ovi 2024./2025.,
  potvrđeno u ocjeni Komisije SWD(2025) 140); RS 40,7 · BA 43,6 · ME 50 (obvezujući ciljevi Energetske
  zajednice, odluka 2022/02/MC-EnC). Srbijin vlastiti plan cilja niže (33,6 %); BiH nema usvojen plan.
- Namjerno izostavljeno: ciljevi za struju. Planovi ih zovu indikativnima, sektorskima ili projekcijama;
  austrijski je „nacionalna bilanca”, ne Eurostatov udio. Hrvatski iznosi 76,7 % (konačni plan), ne 73,6 %
  (nacrt iz 2023.) kako je stajalo u prijedlogu.
- Nije napravljeno: gumb koji na karti istakne planirane vjetroelektrane i sunčane elektrane; Worker nije
  potreban (podatke već objavljuje `eurostat-update`).

## Faza 37 — skladišta plina (GIE AGSI) (prijedlog vlasnika 2026-11-17) — PRVA VERZIJA GOTOVA 2026-11-17

- Cilj: uz sloj plina pokazati koliko je plina u skladištima (popunjenost, utiskivanje, povlačenje), najprije
  za Hrvatsku (PSP Okoli), a gdje AGSI ima podatke i za ostale zemlje karte.
- Izvor i licenca: GIE AGSI, API uz osobni ključ (tajna `AGSI_API_KEY` u GitHub Secrets, dodao vlasnik
  2026-11-17). Priručnik v007: podaci se smiju koristiti i prerađivati uz obvezno navođenje GIE-a kao
  izvora; bez ograničenja na nekomercijalnu upotrebu. Objava dnevno u 19:30 i 23:00 CET za prethodni plinski dan.
- Koraci:
  1. [x] Izviđanje (`gas/agsi.py`, `energymap gas storage-survey`, workflow `gas-storage-survey`): koja
     postrojenja AGSI ima za naše zemlje, polja i jedan dan podataka. Ne objavljuje ništa. Razlog: priručnik
     opisuje polja i popis, ali ne i upit za pojedinu zemlju ili postrojenje; adresu daje sam popis.
  2. [x] Izviđanje pokrenuto 2026-11-17: 24 skupa podataka u AT, HR, HU, IT (HR: PSP, UGS Okoli); SI, RS,
     BA, ME nemaju ništa; Grubišno Polje se ne pojavljuje. Okoli 15. 11.: 76,63 % (3,66 od 4,77 TWh),
     povlačenje 21,1 GWh/d, status C. Upit je `?country=..&company=..&facility=..`, brojke su tekst
     („-” = nema), redak nosi i koordinate postrojenja.
  3. [x] Dnevno preuzimanje zadnjih 30 dana po postrojenju → `live/gasstorage.json` (`agsi.collect`,
     `validate`, `publish_storage`; naredbe `gas storage-fetch` / `storage-publish-r2`), posao `storage` u
     `gas-daily`. Ne objavljuje se bez navođenja GIE-a, uz nevjerojatne vrijednosti ili ako je zadnji dan
     stariji od 7 dana.
  4. [x] Prikaz, prvi dio: traka „Skladišta plina: koliko su puna” uz sloj plina (`GasStorageBar`): popunjenost,
     smjer i količina (utiskivanje/povlačenje), TWh, dan, oznaka procjene; GIE naveden u traci i u atribuciji
     karte dok je sloj uključen.
  5. [x] Prikaz, drugi dio: točke skladišta na karti (koordinate iz AGSI-ja) s karticom i poviješću zadnjih 30
     dana; zbroj po zemlji. Nije napravljeno.
    - Pregled 2026-12-05: gotovo: 35-11 točke skladišta s karticom i 30 dana povijesti.
- Razmotreno i odbijeno: animirane čestice po plinovodima (ne znamo kojim cijevima plin ide); Cloudflare
  Worker koji sam zove AGSI (dnevna obrada to već radi, ključ ostaje na jednom mjestu).
- Rizici: oblik popisa nije dokumentiran do kraja (zato korak 1); operator može kasniti s podatkom (status
  E/C/N se prikazuje); promjena EIC kodova (AGSI ih najavljuje).
- Provjera: jedinični testovi protiv lažnog poslužitelja, zatim stvarni odgovor iz koraka 2.

## Faza 36 — „Koliko je struja sada zelena” (prijedlog vlasnika 2026-11-16: „semafor”) — PRVA VERZIJA GOTOVA 2026-11-16

- Izvedeno (jednostavnije od plana ispod, uz pristanak vlasnika): točka u boji i postotak u traci stanja karte
  (`GreenLight.tsx`, `data/greenShare.ts`), kartica s brojkom, tri stanja po fiksnim granicama (35 % i 65 %),
  usporedbom s istim satom jučer, tehnologijom koja najviše proizvodi, izborom zemlje i gumbom koji tu
  tehnologiju ističe na karti. Podatak stariji od četiri sata prikazuje se sivo. Odjeljak „Zašto je važno kada
  trošiš” na edukacijskoj stranici. Podaci uživo sada se učitavaju pri svakom posjetu (oko 37 kB).
- Nije napravljeno: pragovi iz vlastite povijesti zemlje, vršno opterećenje (nemamo potrošnju po satu), zeleni
  ili crveni okvir oko karte, e2e test (jedinični testovi i ručni prolaz na stvarnim podacima).
- Preduvjet svježih podataka: Worker je napisan (`infra/trigger-worker`), čeka vlasnikov token i objavu.


- Cilj: jedna rečenica i boja koja kaže koliki dio struje proizvedene u zemlji ovaj sat dolazi iz obnovljivih
  izvora, da se apstraktni „miks” prevede u svakodnevnu odluku (kad puniti auto, kad uključiti perilicu).
- Što već imamo: `live/current.json` nosi proizvodnju po tehnologiji i satu za HR, SI, HU, AT, BA, RS, ME (ne i
  IT). Cloudflare Worker iz prijedloga nije potreban za izračun: to radi pipeline, karta čita gotovu datoteku.
- Što NEMAMO: potrošnju (opterećenje) po satu, pa „vršno opterećenje” iz prijedloga zasad ne možemo tvrditi.
  Uvoz je vidljiv samo kao tok preko granice, bez podatka iz čega je proizveden.
- Ispravci prijedloga: (1) „koristiš 100 % zelenu energiju” nije točno ni kad je udio visok — mreža je
  zajednička i uvoz se ne vidi; tekst mora reći „udio u domaćoj proizvodnji”. (2) Pragovi 30 % i 60 % su
  proizvoljni i u zemlji s puno hidroelektrana bili bi gotovo uvijek zeleni; pragovi se računaju iz vlastite
  povijesti zemlje (npr. gornja i donja trećina zadnjih 30 dana), a brojka je uvijek ispisana. (3) Savjeti
  „upali / ugasi” ostaju blagi i bez emojija; karta ne zna cijenu koju kućanstvo plaća. (4) Zemlja se ne
  pogađa po IP adresi posjetitelja (privatnost); bira se na kartici, zadano Hrvatska.
- Preduvjet (otvoren): podaci „uživo” nisu pouzdano svježi. GitHub je satni raspored
  `live-hourly` (svaki sat u :12) u dvadesetak sati pokrenuo samo tri puta (15. 11. u 22:46, 16. 11. u 02:42 i
  11:04 UTC), a nakon uključivanja `SCHEDULE_ENTSOE` u 13:20 nijednom u iduća tri i pol sata; ENTSO-E je uz to
  popodne vraćao greške. Semafor koji pokazuje sedam sati staro
  stanje bio bi netočan, pa prije njega treba: pouzdan okidač (vanjski, npr. Cloudflare Worker s rasporedom
  koji poziva `workflow_dispatch`) i prikaz starosti podatka; stariji od dva sata prikazuje se sivo, bez boje.
- Pristup: `live.py` uz proizvodnju računa udio obnovljivih po satu i pragove; nova kartica u traci uživo i
  odjeljak na edukacijskoj stranici („Zašto je važno kada trošiš”); klik ističe na karti tehnologiju koja u
  tom satu najviše proizvodi (postojeći `spotlight`).
- Provjera: jedinični testovi izračuna i pragova, test za zastarjeli podatak, e2e za karticu.

## Faza 11 — „živa slika": što još može biti uživo (pregled 2026-09-19, odgovor na pitanje)

Cilj je da što više bude **uživo**. Ovo su izvori koji to stvarno omogućuju, složeni po tome što traže:

| # | Sloj / podatak | Izvor | Osvježavanje | Treba |
|---|---|---|---|---|
| L1 | **Miks proizvodnje po zemlji** (hidro/vjetar/sunce/plin…) | ENTSO-E Transparency | svakih 15–60 min | token (već čekamo) |
| L2 | **Potrošnja (opterećenje)** i prognoza za sutra | ENTSO-E | sat | isti token |
| L3 | **Prognoza vjetra i sunca** za dan unaprijed | ENTSO-E | dan | isti token |
| L4 | **Ispadi i remonti** elektrana i vodova (koji blok ne radi i do kada) | ENTSO-E A77/A78/A80 | sat | isti token — **na karti kao crveni prsten oko elektrane** |
| L5 | **Punjenost akumulacija** (hidro rezerve) | ENTSO-E | tjedno | isti token |
| L6 | **CO₂ intenzitet struje** (g/kWh) po zemlji | izračun iz L1 + EEA faktori | sat | ništa novo |
| L7 | **Plin: skladišta i LNG** (punjenost, tok) | GIE AGSI+/ALSI | dnevno | besplatan ključ |
| L8 | **Vrijeme za energetiku** (vjetar, sunce, temperatura) | Open-Meteo | sat | ništa (CC BY, bez ključa) — objašnjava zašto vjetar danas daje malo |
| L9 | **Cijene goriva** (benzin, dizel, plin po zemlji) | EU Weekly Oil Bulletin | tjedno | ništa |
| L10 | **Cijene struje po satu** (dan-unaprijed) | već imamo (Faza 6A) | dan | — |
| L11 | **Prekogranični kapaciteti** (koliko se smije prenijeti) | JAO / ENTSO-E | dan | isti token |

**Nije moguće uživo** (nema otvorenog izvora): potrošnja pojedinog grada, pojedine trafostanice ili
voda; status punionica u stvarnom vremenu za cijelu regiju (OpenChargeMap ima samo dio, uz ključ).

**Preporuka redoslijeda:** Faza 9 (SEO) odmah — ne ovisi ni o čemu; Faza 10 (gradovi) odmah —
izvor je otvoren; L1–L6 i L11 čim stigne ENTSO-E token (jedan token otključava sedam slojeva);
L7 uz GIE ključ; L8 i L9 bez ključa, kao dopuna nadzornoj ploči.

## Faza 9b — IndexNow (plan 2026-09-19, potvrđeno „može i to")

| Dio | Odluka |
|---|---|
| protokol | IndexNow: jedan POST na `api.indexnow.org` s popisom URL-ova (do 10 000 po zahtjevu); Bing, Yandex, Seznam, Naver i partneri preuzimaju odmah. Google ga ne koristi — za Google ostaje sitemap + Search Console |
| ključ | varijabla `INDEXNOW_KEY` u GitHubu (nije tajna: mora biti javno dostupna kao `https://<stranica>/<ključ>.txt`); build piše tu datoteku u `dist/`, prerender je ne dira |
| kada | nakon uspješnog `pages deploy` (datoteka s ključem mora biti živa prije prijave), samo za produkciju (`main`) |
| što se prijavljuje | svi URL-ovi iz `sitemap.xml` (i dijelova sitemap indeksa) — to su upravo stranice koje se mijenjaju sa svakim buildom |
| kod | `web/src/seo/indexnow.ts` (čisto: ključ, payload, dijeljenje na ≤ 10 000), `src/seo/notify.ts` (ulaz, bundlan istim `vite build --ssr`), testovi |
| neuspjeh | korak ne ruši deploy (stranica je objavljena), ali zapisuje odgovor u log |

- [x] 9b-1 modul + testovi (`indexnow.ts`, 5 testova)
- [x] 9b-2 ključ u dist, korak u `web.yml` (samo `main`, `continue-on-error`), PRIPREMA.md
- [x] 9b-3 provjere; `notify.js` provjeren protiv lokalnog stub poslužitelja (43 URL-a, HTTP 202)

## Faza 12 — doseg: ugradnja, feed, otvoreni JSON (plan 2026-09-19, potvrđeno)

| # | Dio | Odluka |
|---|---|---|
| 12A | **Ugradiva karta** | `?embed=1` u URL stanju: bez zaglavlja, bočne ploče i mobilne trake; ostaju karta, detalji, legenda (sklopljena), atribucija i statusna traka; u kutu poveznica „Otvori cijelu kartu ↗" na isti prikaz bez `embed` (to je backlink i put do cijele stranice). U meniju Podijeli: „Ugradi" s `<iframe>` kodom trenutnog prikaza i gumbom za kopiranje. CSP: `frame-ancestors 'none'` → `*` za cijelu stranicu — nema prijave ni radnji koje bi clickjacking mogao zloupotrijebiti, a ugradnja je cilj; odluka zapisana u `securityHeaders.ts`. Prečaci u ugradnji isključeni osim `Esc` (stranica domaćina ima svoje) |
| 12B | **Atom feed promjena** | `/feed.xml` (HR) i `/en/feed.xml` iz `diff.json`: jedan unos po sloju s promjenama (novo/promijenjeno/uklonjeno s primjerima i poveznicama na kartu) + sažetak builda; `<link rel="alternate" type="application/atom+xml">` na svim stranicama; navedeno u `llms.txt`. Bez `diff` nema feeda (prva objava) |
| 12C | **Otvoreni JSON** | statične datoteke iz builda: `/api/index.json` (popis, licenca, buildId), `/api/zemlja/<hr>.json` (sažetak kao na stranici zemlje), `/api/objekt/<slug>.json` (isti skup kao stranice: id, vrsta, ime, zemlja, položaj, ključna brojka, poveznice na kartu/OSM/potpuni zapis), `/api/gradovi.json` (registar kao objekti); stranica `/api/` i `/en/api/` s opisom i primjerima; `_headers`: `/api/*` dobiva `Access-Control-Allow-Origin: *` i `Cache-Control` od sat vremena. Potpuni zapisi ostaju u NDJSON preuzimanjima — API je sažetak, i tako piše |

- [x] 12A ugradnja (state, App, ShareMenu, CSP, e2e) — bez zaglavlja `.app` treba jedan grid redak
  (prvi pokušaj: prazna stranica; uhvatio e2e)
- [x] 12B feed (seo/feed.ts, prerender, link u head, testovi)
- [x] 12C API (seo/api.ts, prerender, stranica `/api/` s `WebAPI` JSON-LD, `_headers`, testovi)
- [x] provjere, snimke, README, sažetak

## Faza 13 — crpilišta nafte i plina, rudnici (pregled izvora 2026-09-19; 13A + 13D ✅ napravljeno 2026-09-19)

**Pitanje:** postoje li otvoreni podaci koji „odmah mjere koliko se vadi"? **Odgovor: ne po bušotini
ni po rudniku.** Ni jedan otvoreni izvor ne daje proizvodnju pojedinog polja ili rudnika u stvarnom
vremenu. Ono što postoji, po svježini:

| # | Što | Izvor | Svježina | Treba | Licenca |
|---|---|---|---|---|---|
| 13A | **Lokacije**: naftne/plinske bušotine, kamenolomi, rudnici, okna | OSM (`man_made=petroleum_well`, `industrial=mine`, `landuse=quarry`, `man_made=mineshaft/adit`, `resource=*`) | tjedno (naš pipeline) | ništa | ODbL |
| 13B | **Polja nafte i plina s godišnjom proizvodnjom** (mil. bbl/god, mil. m³/god, status, operator, rezerve) | GEM Global Oil & Gas Extraction Tracker (GOGET) | godišnje (ožujak 2026); javna datoteka nosi samo zadnju godinu | isti postupak kao GEM elektrane (preuzimanje uz registraciju) | isti uvjeti kao GIPT koji već koristimo (navođenje izvora); potvrditi na obrascu |
| 13C | **Rudnici ugljena s godišnjom proizvodnjom** (Mt/god, kapacitet, rezerve, metan) | GEM Global Coal Mine Tracker (GCMT) | godišnje (kolovoz 2026) | isto | isto |
| 13D | **Plin koji ovaj sat ulazi u mrežu iz domaće proizvodnje** — po ulaznoj točki (npr. hrvatska polja u Jadranu i Panoniji, talijanska proizvodna polja) | ENTSOG Transparency Platform (fizički tokovi na proizvodnim ulaznim točkama) | sat/dan | ništa (javni API) | ENTSOG uvjeti (javni podaci) |
| 13E | **Mjesečna proizvodnja po polju** — samo Italija | MASE/UNMIG „Produzione nazionale di idrocarburi" | mjesečno | ništa | provjeriti (IODL 2.0?) |
| 13F | **Mjesečna proizvodnja nafte/plina/ugljena po zemlji** | Eurostat / JODI | mjesečno | ništa | CC BY |

Ono najbliže „uživo" je **13D**: ENTSOG objavljuje satne i dnevne tokove na svakoj točki
transportnog sustava, uključujući proizvodne ulazne točke — to je koliko plina iz domaćih polja upravo
ulazi u mrežu, ali po točki, ne po bušotini. Za naftu i ugljen ničega takvog nema.

**Prijedlog, ako krećemo:** 13A + 13D odmah (bez ključa; 13A je isti obrazac kao punionice, 13D isti
kao tokovi struje), 13B/13C čim stigne GEM preuzimanje (isti obrazac kao elektrane), 13E/13F kao
dopuna stranica po zemlji. Svaki sloj s jasnom oznakom svježine („godišnje, 2024" / „sat").

**Odluka (2026-09-19, „može, radi"):** krećemo s 13A + 13D. 13B/13C čekaju GEM preuzimanje.

### 13A — OSM lokacije crpilišta i rudnika (plan)

Što OSM označava i što od toga uzimamo:

| OSM oznaka | `kind` | zadana tvar | minzoom |
|---|---|---|---|
| `man_made=offshore_platform` | `platform` | `oil_gas` (platforma je po definiciji za naftu/plin) | 6 |
| `man_made=petroleum_well` | `well` | `oil_gas` | 9 |
| `industrial=mine` (uz `landuse=industrial`) | `mine` | `unknown` | 8 |
| `man_made=mineshaft` | `shaft` | `unknown` | 10 |
| `man_made=adit` | `adit` | `unknown` | 10 |
| `landuse=quarry` | `quarry` | — **zadržava se samo** kad `resource=*` kaže ugljen/lignit/treset/uran/nafta/plin (površinski kopovi lignita u RS/BA/SI su često `landuse=quarry`); kamenolomi kamena i šljunka nisu energetski objekti i ne ulaze | 10 |

Tvar (`substance`) čitamo iz `resource=*` (više vrijednosti kroz `;`) pa `substance=*`:
oil/petroleum/crude_oil → `oil`; gas/natural_gas → `gas`; oboje → `oil_gas`; coal/hard_coal/anthracite → `coal`;
lignite/brown_coal → `lignite`; peat → `peat`; uranium → `uranium`; bilo koja druga poznata vrijednost → `other`;
bez oznake → zadana tvar iz tablice. Životni ciklus kao i drugdje: `construction:`/`proposed:`/`planned:`
prefiksi daju status, `disused:`/`abandoned:` se **ne** uzimaju (zatvoreni rudnici nisu dio karte).
**Sloj pokazuje gdje se vadi, ne koliko** — to piše u legendi i detaljima („OSM lokacija, bez podataka o proizvodnji").

Checklist:
- [x] `config.EXTRACTION_FILTER` (treći prefilter prolaz po parovima, s lifecycle prefiksima) + u `SOURCE_FILTERS`
- [x] `schema.ExtractionSite` (`kind`, `substance`, `name`, `country`, `location`; `LAYER="extraction"`) + `Substance` enum
- [x] `osm/tags.py`: `extraction_site(tags)` → `(kind, status)`, `substance(tags, kind)`, pravilo za kamenolome
- [x] `osm/extract.py`: `ExtractResult.extraction`, `_add_extraction_site`, merge/counts
- [x] `tiles.py`: sloj `extraction` u `OPTIONAL_LAYERS`, vlastita arhiva `extraction.pmtiles` (z6–14), `extraction_minzoom(kind)`, shaper `_extraction`, provjera da su svi minzoomi u `ZOOM_STEPS`
- [x] `build.py` piše `extraction.ndjson`; `diff.py` naziv sloja; `products.py` search index (`kind` = extraction, detalj = tvar)
- [x] `publish.py`: ništa posebno (download po `LAYERS`, arhiva po `tiles.json`) — provjeriti testom
- [x] fixture čvorovi u `tests/fixtures/sample.osm` (bušotina, platforma, rudnik lignita kao `landuse=quarry`, kamenolom kamena koji se odbacuje, disused okno koje se odbacuje) + testovi u `test_extract.py`, `test_tiles.py`, `test_tags.py`, `test_build.py`
- [x] `scripts/web_fixture.py` dobiva sloj automatski (isti build)
- [x] web: `domain.ts` (`LAYER_KEYS`+`extraction`, `DOWNLOAD_KEYS`, `SUBSTANCES`), `current.ts` (`tiles.extraction`), `layers.ts` (kružić po tvari, opt-in arhiva), `selection.ts`, `filters.ts`, `palette.ts`, `DetailsPanel`, `Legend`, `FiltersPanel`, `search.ts`, i18n HR/EN, SEO copy (sloj u opisu), e2e `extraction.spec.ts`

### 13D — ENTSOG proizvodne ulazne točke (plan)

API (provjereno uživo 2026-09-19, HTTP 200, bez ključa): `https://transparency.entsog.eu/api/v1/`
- `operatorpointdirections?idPointType=3&limit=-1` → sve „Aggregated production point - TP" točke;
  polja `id` (npr. `5HR-TSO-0001PRD-00197entry`), `pointKey`, `pointLabel`, `operatorKey`, `operatorLabel`,
  `directionKey`, `tSOCountry`, `hasData`. **Nemaju koordinate** (agregirano po TSO-u), pa se crtaju na
  sidrištu zemlje (`COUNTRY_ANCHORS`), ne na polju.
- `operationalData?indicator=Physical Flow&periodType=day&pointDirection=<operatorKey><pointKey><direction>&from=…&to=…&includeExemptions=0&limit=-1`
  → dnevne vrijednosti, `unit=kWh/d`, plinski dan 06:00–06:00 CET; `value` broj ili `""` kad `isNA`; HTTP 404 = prazno.

Checklist:
- [x] `gas/entsog.py`: `production_points(client, scope)`, `daily_flows(client, point, from, to)`, `collect(client, now, scope, days=14)` → dokument `{version, generatedAt, unit:"kWh/d", days, points:[{key,pointDirection,label,country,operator,values:[{day,kwh|null}]}], missing}`; `validate` (svaka zemlja iz scope-a koja ima točku, bar jedna vrijednost u zadnjih 7 dana, inače build pada); `publish_gas` u `live/gas.json`
- [x] CLI `energymap gas fetch|publish-r2|publish-dir` (isti obrazac kao `live`)
- [x] `.github/workflows/gas-daily.yml` — dnevno 07:30 UTC (nakon plinskog dana), gated `vars.SCHEDULE_GAS == 'true'`; dodati u `test_workflow_rules.py`
- [x] testovi s `httpx.MockTransport` (točke, tokovi, `isNA`, 404, nedostajuće zemlje)
- [x] web: `data/gas.ts` (zod schema), sloj `gasProduction` (default off, dohvat samo kad je uključen, kao tokovi struje), kružić po zemlji veličine prema zadnjem danu, detalji: zadnjih 14 dana kao stupci, „kWh/d → GWh/d", izvor + svježina; fixture `live/gas.json` u `web_fixture.py` **jasno označen kao sintetički testni podatak**; i18n; e2e `gas.spec.ts`
- [x] README (poglavlje 13), PRIPREMA (`SCHEDULE_GAS`), lessons (L-046)

**Napravljeno 2026-09-19 (13A + 13D):** 5 fixture objekata (bušotina, platforma na moru, rudnik, okno u
izgradnji, površinski kop lignita kao `landuse=quarry` područje) + odbačeni kamenolom i disused okno;
`extraction.pmtiles` u builda, `search.json` s imenovanim objektima; web sloj s bojom po sirovini,
detalji, legenda, pretraga, `/objekt/` stranice za platforme/rudnike/kopove, `/api/objekt/`; ENTSOG
`gas/entsog.py` (8 testova s `httpx.MockTransport`), CLI `gas fetch|publish-r2|publish-dir`,
`gas-daily.yml` + `SCHEDULE_GAS`; web sloj „Proizvodnja plina (dnevno)" po zemlji, detalji sa stupcem po
danu, sintetički `live/gas.json` u fixtureu; e2e `extraction.spec.ts` (6) i `gas.spec.ts` (5).

**Otvoreno / rizici:**
- ENTSOG: koje zemlje iz opsega uopće imaju proizvodnu točku (`idPointType=3`) vidi se tek na prvom
  ručnom `gas-daily`; `missing.countries` u dokumentu to kaže. Ako Italija ima više točaka, zbrajaju se.
- Boje po sirovini: „nafta" i „plin" namjerno jednake cjevovodima; „ugljen" tamno siva može se stopiti s
  tamnom temom — provjeriti na stvarnim podacima.
- Ploča „Slojevi" sad ima šest bilješki ispod popisa; s još slojeva bi bilješku trebalo vezati uz
  uključeni sloj (prikazati samo za uključene) — mala UX dorada za sljedeći krug.
- 13B/13C (GEM GOGET, GCMT — godišnja proizvodnja po polju/rudniku) čekaju GEM preuzimanje; 13E (MASE, IT
  mjesečno) i 13F (Eurostat/JODI po zemlji) kao dopuna stranica po zemlji.

## Faza 14 — vizualne dorade nakon pregleda snimki (2026-09-19, ✅ sve napravljeno isti dan)

Analiza snimki faza 8–13 dala je devet nalaza; radi se u tri skupine, s pregledom snimki nakon svake.

**Skupina A (brzo, odmah vidljivo)**
- [x] (3) Zajednički *selection halo* za sve točkaste slojeve: jedan `circle` sloj po izvoru (grid, chargers, extraction, gas) s `selectionFilter`, prsten u akcentu, blago pulsiranje kroz `circle-radius` iz rAF petlje samo kad `prefers-reduced-motion` nije uključen; e2e provjera `data-selected-halo`.
- [x] (4) Detalji plina: naslov je ime zemlje, natpis „Proizvodnja plina"; energija uvijek s jednom decimalom u detaljima plina (`i18n.energy` ostaje kakav jest za ostale).
- [x] (6) Placeholder pretrage: „Traži elektranu, grad, rudnik…" (HR/EN), `searchLabel` isto.

**Skupina B (pola dana, mobitel)**
- [x] (1) Slojevi u tri odjeljka (Mreža / Proizvodnja i potrošnja / Uživo); bilješka samo ispod uključenog sloja, kao redak s ikonom „i" koji se širi; e2e postojeći testovi po imenu kvačice i dalje rade.
- [x] (2) Sparkline (inline SVG, bez biblioteke) u detaljima plina: min/max označeni, praznina za neprijavljeni dan, tablica sklopljena u `<details>` „Svi dani".
- [x] (5) Datum podataka u podnaslov zaglavlja; donja traka na mobitelu ostaje s dva gumba (ikona + tekst samo na širem ekranu).

**Skupina C (uglađenost)**
- [x] (7) Kartica dobrodošlice u desnom stupcu dok ništa nije odabrano: tri ulaza (Tokovi uživo · Što je novo · Gradovi), nestaje na prvi odabir ili „Zatvori", pamti se u `localStorage`; nikad u embed načinu.
- [x] (8) Legenda prigušuje vrste kojih nema u prikazu: MapView na `idle` javlja skup `technology`/`substance` iz `queryRenderedFeatures`; legenda ih prima kao prop.
- [x] (9) Broj na plinskom disku (`symbol` sloj, samo kad podloga ima glifove): „11,7 GWh".
- [x] README (Faza 14), snimke, lessons (L-048)

**Napravljeno 2026-09-19:** sve devet točaka; unit 298, e2e cijeli skup; snimke u `pregled-faza14/`.
Ostalo za kasnije: prsten odabira za linije je i dalje statičan (pulsiranje samo za točke — namjerno,
linija koja „diše" odvlači pogled); kartica dobrodošlice na mobitelu nije prikazana (odluka, ne propust).

## Završna provjera kompletnosti (2026-09-19)

Iz raspakiranog zipa u čistom direktoriju: svježi venv (Python 3.12) → ruff/format/mypy/pytest ✅;
svježi `npm ci` → `npm run check` (298 testova) ✅; produkcijski build s prerenderom, IndexNow ključem i
`VITE_SITE_URL` → 80 statičnih datoteka, stranice i `/api/` i za crpilišta ✅; actionlint ✅; sve
`vars.*`/`secrets.*` iz workflowa dokumentirane u PRIPREMA/infra ✅; hr/en i18n 341 = 341 ključ ✅.
**Drugi krug (iz konačnog zipa):** puni e2e otkrio dva testa koji su računali na otvorenu legendu na
svježoj stranici — kartica dobrodošlice je sklapa; testovi sad otvaraju legendu kao čitatelj. Nakon
popravka ponovno iz novog zipa: pytest ✅, `npm run check` 298 ✅, **e2e 159/159 ✅** (11 min).
**Nađeno i popravljeno (prvi krug):** `web/src/data/` nedostajao u zipu i bio ignoriran u `.gitignore` (L-049);
`web/.env.example` dobio `VITE_SITE_URL`. Prvi push na GitHub bi bez toga pao.

## Faza 15 — HEP ODS: slobodni kapaciteti za priključenje + analitika (pregled 2026-11-08; potvrđeno, 15-1 do 15-4 i 15-7 ✅)

**Pitanje:** može li karta uzimati podatke s kapaciteti.hep.hr i dati analitiku.

**Što je izvor (provjereno 2026-11-08):**
- **kapaciteti.hep.hr** — interaktivna karta HEP ODS-a, objavljena 5. 10. 2026.; namijenjena investitorima u
  elektrane i baterije. Pregledano u pregledniku 2026-11-08 (Next.js aplikacija, MapLibre):
  - `GET /api/substation-data/current` → verzija podataka (`versionId: 4`, `dataDate: 2026-10-01`,
    `updatedAt: 2026-10-23`). Podaci se, dakle, objavljuju **u verzijama**, ne svaki dan; „svakodnevno" iz najave
    odnosi se na to da se stanje mijenja.
  - `GET /api/substations/with-data` → JSON (~360 kB), **488 zapisa**: oko 160 TS 110/x i 220/x kV, oko 320 TS
    35(30)/x kV i ~50 rasklopišta i pogona bez položaja. **440 ima koordinate** (GeoJSON Point). Polja:
    `fullyQualifiedName` (isti naziv kao u PDF-u, npr. „TS 110/35kV 4TS 117 JERTOVEC"), `distributionAreaId`,
    `transferCoordinator` (prijenosni omjer, npr. „35/10 kV"), `parentFullyQualifiedName` (TS 35 kV → nadređena
    TS 110 kV; 330 veza, sve razriješene), `freeCapacityKw` i `additionalFreeCapacityKw` (slobodno u kW, sada i
    nakon nadogradnje), `existingUsersPowerKw`, `contractedUsersPowerKw`, `pendingUsersPowerKw`,
    `totalConnectionPowerKw`, `dailyMinimumConsumptionKw`, `existingTransformationKva`,
    `transformationUpgradeKva`, instalirana i planirana transformacija (MVA), kategorija za postojeću i
    nadograđenu mrežu.
  - `GET /regions/regions_low.geojson` → 21 poligon distribucijskih područja (ime, id 4001–4021).
  - Nema API-ja za povijest: samo trenutna verzija. Brojke na karti (filtar: „/" 164, A 111, B 81, C 41, D 91)
    odgovaraju kategoriji **za nadograđenu mrežu**; za postojeću mrežu je „/" 211 od 488.
  - Uvjeti: stranica nema uvjeta korištenja ni licence. Prije detalja traži potvrdu napomene: podaci se
    mijenjaju, HEP ODS ne jamči pravodobnost ni točnost u trenutku predaje zahtjeva za EOTRP, podaci su
    „isključivo informativne prirode". Ta potvrda nije dana (pristanak je korisnikov).
- **Službeni PDF-ovi** „Procijenjene razine prihvata nove priključne snage" (hep.hr/ods → Pristup mreži →
  Info o mogućnostima priključenja), otprilike mjesečno od 07/2025. Nađeni: 07/2025, 11/2025, 12/2025,
  01/2026, 04/2026, 05/2026, 07/2026. Imena su nepravilna (`final07_2025`, `final 01_2026`, `final_04_2026`,
  `_v1`, `_v2`) → datoteke se traže **popisom stranice**, nikad slaganjem imena (kao JRC u Fazi 10).
  - Prilog I (proizvodnja, smjer predaje): **148 TS 110/x kV** u 21 distribucijskom području. Stupci: područje,
    naziv TS, instalirana snaga transformacije [MVA] (npr. `40+40`), ukupna priključna snaga u smjeru predaje
    [kW] (priključeni ≥ 100 kW + postupci u tijeku), kategorija prihvata „u postojeću mrežu" i „u mrežu s
    nadograđenom TS 110/x kV".
  - Prilog II (spremnici): po TS kategorija u smjeru predaje i u smjeru preuzimanja, priključna snaga postupaka
    u tijeku bez ugovora.
  - Kategorije (Tablica 1): **A ≤ 5 MW, B ≤ 10 MW, C ≤ 20 MW, D > 20 MW, „/" = nema mogućnosti prihvata**
    (HEP ODS do novih okolnosti ne obrađuje zahtjeve ≥ 100 kW).
  - Nema koordinata → TS se spaja s OSM trafostanicama.
- **Licenca:** ni karta ni PDF-ovi ne navode uvjete ponovne upotrebe. HEP ODS je u državnom vlasništvu, pa bi
  se trebali primjenjivati ZPPI (ponovna uporaba informacija) i Direktiva o otvorenim podacima, ali to HEP nije
  izrijekom potvrdio. Pravilo projekta: ne preuzimati podatke s tuđih web karata bez jasne licence (napomena
  o licencama uz tablicu izvora).

**Prijedlog (Elegant Way): jedan model, dva izvora, dopuštenje prije API-ja.**
1. **E-mail HEP ODS-u odmah** (korak 15-1): smijemo li uz atribuciju ponovno koristiti podatke iz
   `/api/substations/with-data` i poligone područja, i postoji li službeni otvoreni izvor (CSV/GeoJSON) s
   poviješću verzija. API je 30× bogatiji od PDF-a (koordinate, 35 kV razina, kW umjesto kategorija,
   hijerarhija), ali bez licence ga ne preuzimamo (pravilo projekta).
2. **Paralelno: službeni PDF-ovi** za povijest TS 110/x kV od 07/2025. Nazivi u PDF-u i u API-ju su isti
   (`fullyQualifiedName`), pa se povijest izravno veže uz trenutne zapise, bez pogađanja.
3. **Kad HEP odobri:** `hep-check` svaki dan pita `/api/substation-data/current`; nova `versionId` → preuzmi
   cijeli skup → validiraj → objavi novu snimku. Povijest od tog dana raste sama.

| Dio | Odluka |
|---|---|
| pipeline | modul `hep/`: `discover` (popis PDF-ova sa stranice), `download` (atomsko, preskače poznate), `parse` (pdfplumber; tablice po zaglavlju, nepoznat raspored pada s popisom nađenog, plus `energymap hep inspect` kao `cities inspect`), `normalize` (ime TS → ključ; `40+40` → `[40, 40]`; kW s decimalnim zarezom; kategorija `A`–`D` ili `none`) |
| validacija | pydantic `HostingCapacity`; snimka se odbija ako ima < 140 TS, nepoznatu kategoriju ili 5 % TS manje od zadnje objavljene (L-015: izvor istine je objavljena verzija, ne lokalna) |
| spajanje s kartom | uz API: položaj dolazi od HEP-a (440 od 488); poveznica na našu OSM trafostanicu po udaljenosti ≤ 500 m i naponu, nesigurno u `review` + `overrides/hep_ts.yaml`. Samo PDF: TS 110/x kV ↔ OSM po normaliziranom imenu, isti `review`. Zapis bez položaja ostaje u tablicama, ali ne na karti: položaj se nikad ne pogađa |
| proizvod | `hep/current.json` (zadnja snimka po TS: kategorije, kW, hijerarhija, id OSM trafostanice) i `hep/history.json` (kategorija i slobodni kW po TS po snimci); svaki preuzeti PDF i njegov sažetak čuvaju se na R2, jer HEP stare datoteke može ukloniti |
| automatika | workflow `hep-check` tjedno: novi PDF na popisu → parse → validacija → objava; inače ništa. Prekidač `SCHEDULE_HEP` (L-034) |
| web: sloj | „Slobodni kapacitet (HEP ODS)" u skupini Mreža, zadano isključen: krug na trafostanici u boji kategorije (nema / A / B / C / D), kategorija „s nadogradnjom TS" kao prsten; detalji: obje kategorije, MVA, priključna snaga, spremnici, traka kategorija kroz snimke, HEP-ova napomena i poveznica na kapaciteti.hep.hr |
| web: analitika | prikaz „Kapaciteti" uz „Proizvodnja kroz vrijeme" (s API-jem i u kW, po razini 110/35 kV i kroz hijerarhiju TS 110 → TS 35): (1) broj TS po kategoriji kroz snimke — glavni uvid: koliko TS više nema mjesta; (2) po distribucijskom području udio TS bez kapaciteta; (3) promjene od prošle snimke (koje TS su pale ili porasle); (4) gdje bi nadogradnja TS otvorila najviše (razlika „postojeća" ↔ „nadograđena"); (5) spremnici: predaja i preuzimanje. Svaki grafikon ima i tablicu (kao EnergyView) |
| SEO | `/kapaciteti/` i `/en/grid-capacity/` (tablice iz analitike, `Dataset` JSON-LD) + stranica po TS (148 × 2), npr. „TS Jertovec 110/35 kV: slobodni kapacitet za priključenje"; unos u feedu kad se kategorije promijene |
| atribucija | „HEP ODS, Procijenjene razine prihvata nove priključne snage (stanje DD. MM. GGGG.)" u atribuciji karte i uz svaki zapis; novi izvor `hep` u `Source`/`_SOURCE_LICENSES` s licencom `HEP-ODS-public` dok HEP ne potvrdi točniju |

**Što to nije:** kategorija nije broj MW (D je „više od 20"), pa se kategorije **ne zbrajaju** u „ukupno
slobodnih MW". Snimka je otprilike mjesečna dok ne stigne dopuštenje za dnevne podatke. Prijenosna mreža
(HOPS godišnje objavljuje „Mogućnosti priključenja na prijenosnu mrežu") je moguće proširenje 15-B.

Koraci: 15-1 e-mail HEP ODS-u (pregled API-ja ✅ 2026-11-08) ·
15-2 pipeline + testovi na isječcima pravih PDF-ova (svako poznato izdanje) · 15-3 spajanje s OSM-om +
overrides · 15-4 objava + workflow · 15-5 sloj i detalji · 15-6 analitika · 15-7 statične stranice ·
15-8 provjere i snimke.

Rizici: raspored PDF-a se može promijeniti između izdanja → čitač po zaglavlju i test na svakom izdanju;
nazivi TS se razlikuju od OSM-a („TS 110/35kV 4TS 117 JERTOVEC" ↔ „TS Jertovec") → ključ iz imena + ručni
overrides; dnevni izvor možda nikad neće biti dopušten → plan ne ovisi o njemu.

## Faza 16 — SEO 2.0: tražilice i AI pretraživanje (pregled 2026-11-08; potvrđeno, većina ✅ — vidi „napravljeno”)

**Stanje:** temelj iz Faza 9, 9b i 12 je dobar (statične stranice, JSON-LD, sitemap s hreflangom, robots koji
pušta AI crawlere, `llms.txt`, IndexNow, feed, otvoreni JSON, ugradnja). Pregled koda 2026-11-08 našao je
greške koje taj temelj potkopavaju i prostor za sadržaj koji stvarno donosi posjete. Pretraga po nazivu 2026-11-08 ne
nalazi stranicu u indeksu.

### 16-A — greške koje sada štete (P0)

| # | Nalaz (provjereno u kodu) | Popravak |
|---|---|---|
| A1 | Bez `SITE_URL` nema canonicala, sitemapa, `og:url` ni apsolutne `og:image` | postaviti varijablu (treba domena); build na `main` bez nje pada umjesto upozorenja |
| A2 | Početna (`index.html`): hreflang s relativnim adresama (Google traži apsolutne), nema canonicala (svaka podijeljena varijanta `?sel=…`, `?embed=1`, `?live=1` je duplikat početne), `og:image` relativna (Facebook, LinkedIn i X ne prikažu sliku), `WebSite` bez `url` (Google naziv stranice) | prerender upisuje apsolutne vrijednosti u `dist/index.html`; canonical na `/` pokriva i sve varijante s parametrima, uključujući ugradnju |
| A3 | Aplikacija bira jezik po pregledniku: Googlebot (engleski) iscrta početnu na engleskom dok HTML kaže `lang="hr"`; `?lang=en` vraća isti hrvatski HTML; aplikacija zamijeni opisni `<title>` kratkim „Regionalna energetska karta" | jezik iz putanje: `/` uvijek hrvatski, `/en/` engleski (prerenderirana ljuska s engleskim headom i sadržajem); stari `?lang=en` linkovi preusmjere se na `/en/?…` (`replaceState`), pa podijeljeni linkovi ostaju valjani; prijedlog jezika umjesto automatske promjene; naslov ostaje opisni. **Odluka:** mijenja dosadašnje automatsko biranje jezika |
| A4 | Nema `404.html`, pa Cloudflare Pages za svaku nepostojeću adresu vraća kartu sa statusom 200 (soft 404); stranica objekta koji nestane iz OSM-a ostaje „živa" | `404.html` (HR/EN, poveznice na zemlje i pretragu, `noindex`); aplikacija koristi samo `/` i `/en/`, pa SPA fallback ne treba |
| A5 | Stranice objekata su siročad: do njih vodi samo sitemap (stranice zemalja ne povezuju nijednu) | poveznice iz stranica zemalja i tematskih stranica (16-B); test grafa: svaka stranica dohvatljiva s početne u ≤ 3 klika |
| A6 | Opis „Podatkovni centar X (), Hrvatska" kad snaga nije poznata | opis bez praznih zagrada; test za svaku vrstu bez detalja |
| A7 | `lastmod` je datum builda za sve stranice svaki tjedan, pa ga Google prestane uzimati u obzir | `seo-manifest.json` uz stranicu (putanja → hash, lastmod); sljedeći build ga čita sa `SITE_URL` i zadržava datum stranicama čiji se sadržaj nije promijenio |

### 16-B — sadržaj koji rangira (P1)

| # | Što | Kako |
|---|---|---|
| B1 | **Bogatije stranice objekata** | prerender čita i potpune zapise (NDJSON), ne samo indeks pretrage: status, operator, godina puštanja u pogon, naponi, izvori s licencom, rang u zemlji („3. najveća hidroelektrana u Hrvatskoj"), udio u instaliranoj snazi zemlje, 5 najbližih objekata s vlastitom stranicom, poveznica na stranicu zemlje i tehnologije |
| B2 | **Wikidata i Wikipedia** | pipeline zadržava OSM oznake `wikidata` (`^Q\d+$`) i `wikipedia`; stranica dobiva `sameAs` na Wikidatu — najjači signal tražilicama i AI alatima da je to isti objekt koji već poznaju |
| B3 | **Tematske stranice** (ono što ljudi stvarno traže) | po zemlji i tehnologiji: `/zemlja/hr/hidroelektrane/`, `/zemlja/hr/vjetroelektrane/`, `/zemlja/hr/suncane-elektrane/`… (popis svih s MW, statusom, godinom, poveznicama); `/zemlja/hr/interkonektori/` (vodovi preko granice po naponu i susjedu); `/najvece-elektrane/` za regiju; sve i na engleskom |
| B4 | **Proizvodnja struje po zemlji i godini** (ENTSO-E podaci koje već skupljamo) | `/proizvodnja/hr/` (2015.–danas: ukupno, po izvoru, udio obnovljivih, potrošnja) i `/proizvodnja/hr/2025/` po mjesecima; odgovara na pitanja tipa „koliko struje Hrvatska proizvodi iz sunca". Treba aktivan ENTSO-E; bez podataka se stranice ne rade (kao feed bez diffa) |
| B5 | **Cijena struje danas** | `/cijene-struje/` i `/en/electricity-prices/`: današnje i sutrašnje satne cijene dan-unaprijed po zoni (HR i regija); dnevni deploy nakon objave aukcije (~13:00 CET). Upit s velikim prometom |
| B6 | **Kapaciteti za priključenje** | iz Faze 15 (registar; 148 TS iz PDF-a, do 440 s API-jem) |
| B7 | **Breadcrumbs** | vidljive mrvice + `BreadcrumbList` JSON-LD (Početna › Hrvatska › Hidroelektrane › HE Zakučac) |
| B8 | **Naslovi s ključnom brojkom** | „HE X: hidroelektrana 120 MW, Hrvatska" umjesto „HE X – Elektrana, Hrvatska" |

### 16-C — AI pretraživanje (P2)

| # | Što | Kako |
|---|---|---|
| C1 | robots.txt za AI pretragu | dodati `OAI-SearchBot`, `ChatGPT-User`, `Claude-SearchBot`, `Claude-User`, `Perplexity-User` (pretraga i dohvat na zahtjev korisnika, ne samo trening) |
| C2 | Markdown inačice | `index.md` uz svaku stranicu + `llms-full.txt` (sažeci zemalja i najvećih objekata u jednoj datoteci); `<link rel="alternate" type="text/markdown">` |
| C3 | JSON inačica stranice | `<link rel="alternate" type="application/json">` na odgovarajući `/api/…` |
| C4 | Rečenica za citiranje | na vrhu svake stranice jedna rečenica s brojkom i datumom („Prema podacima od 8. 11. 2026., …"), jer AI alati citiraju upravo takve |
| C5 | Potpuniji `Dataset` | `creator`/`publisher` s `url`, `temporalCoverage`, `spatialCoverage` kao `Place` s `geo` okvirom, `keywords`, `variableMeasured`, `distribution` i na stranicama zemalja (`/api/zemlja/hr.json`); `Organization` sa `sameAs` (GitHub) — uvjeti za Google Dataset Search |
| C6 | Više jezika (odluka) | statične stranice i na slovenskom, mađarskom, talijanskom, njemačkom i srpskom: susjedi traže na svom jeziku („elektrarne Slovenija", „erőművek térkép"); samo statične stranice, ne sučelje karte; najveći pojedinačni dobitak dosega, ali i najveći posao |

### 16-D — izvan koda (radiš ti, jednom)

- **Google Search Console** (potvrda kroz Cloudflare DNS) i prijava sitemapa.
- **Bing Webmaster Tools** (uvoz iz Search Consolea): ChatGPT pretraga i Copilot oslanjaju se na Bingov indeks.
- `INDEXNOW_KEY` postavljen (PRIPREMA.md).
- Poveznice izvana su najjači signal: GitHub repozitorij s opisom i temama, stranica na OSM wikiju, DOI za
  bazu (Zenodo, mjesečna snimka), javiti se portalima koji su pisali o HEP-ovoj karti (Energetika-net,
  Energetico, Bloomberg Adria) — analitika kapaciteta iz Faze 15 je vijest.

**Provjera:** jedinični testovi za svaki generator; e2e: apsolutni canonical/hreflang/og:image na svim
stranicama, `404.html` postoji i ima `noindex`, JSON-LD ima obavezna polja (`Dataset`: opis ≥ 50 znakova,
licenca, `creator.url`; `Place`: `geo`; `BreadcrumbList`: pozicije), graf poveznica bez siročadi, Lighthouse
SEO ≥ 95; nakon deploya ručno Rich Results Test na tri adrese.

**Redoslijed:** 16-A (pola dana, najveći učinak po satu) → 16-B1/B2/B3/B7/B8 → Faza 15 → 16-B4/B5 →
16-C → 16-C6 ako se odluči.

**Odluke koje trebam:** (1) domena i je li stranica već objavljena; (2) jezik iz putanje (`/` i `/en/`)
umjesto automatskog biranja po pregledniku (A3); (3) HEP: šaljemo e-mail za dopuštenje korištenja API-ja, a dotad
radimo povijest iz PDF-ova; (4) dodatni jezici (C6) da ili kasnije.

### Faze 15 i 16 — odluke i napravljeno (2026-11-08)

**Odluke korisnika (2026-11-08):** domena `gridatlas.eu` (Cloudflare Pages); HEP ODS je **dao
dopuštenje** za ponovnu upotrebu podataka s karte, ali API ni CSV neće postojati („radi najbolje moguće i
vidi kako ćemo osvježavati"); dalje se radi bez čekanja („dok čekamo možemo dalje raditi?"). Otvoreno: 16-A3
(jezik iz putanje) i 16-C6 (dodatni jezici).

**Kako osvježavamo HEP podatke (odluka u kodu):** dnevni `hep-daily` pita `api/substation-data/current`;
nova verzija ili promijenjen sadržaj (hash) → nova nepromjenjiva snimka na R2 → povijest se slaže iz svih
snimki → `hep/current.json` zadnji. Kvar formata = crveni posao + e-mail, stari podaci ostaju. Rezervni put
ako HEP ugasi te adrese: mjesečni PDF-ovi (15-B, nije napravljeno; nazivi TS isti, pa se povijest može dopuniti).

**Napravljeno — pipeline (Faza 15):**
- [x] `energymap/hep/capacity.py`: dohvat triju adresa, pydantic za svaki redak, normalizacija (razina napona
  iz naziva, kratko ime, MVA liste, kW na jednu decimalu, prazno ostaje prazno), validacija (≥ 300 TS i
  položaja, ≤ 2 % neispravnih, jedinstvena imena, kategorije, hash sadržaja), snimke i povijest, objava
  (starije izdanje odbijeno, pad > 10 % traži `--allow-drop`, `current.json` zadnji)
- [x] CLI `energymap hep fetch | publish-r2 | publish-dir`; workflow `hep-daily.yml` (prekidač `SCHEDULE_HEP`,
  ručni `allow_drop`); PRIPREMA.md i infra/README.md
- [x] Testovi `tests/test_hep.py` (37) na **deset stvarnih redaka** iz odgovora od 2026-11-08 (fixture
  `tests/fixtures/hep/`); `test_workflow_rules.py` zna za `hep-daily`
- [x] User-Agent pipelinea nosi adresu stranice

**Napravljeno — web (Faze 15 i 16):**
- [x] `web/src/data/hep.ts` (zod sheme, `loadHep`, analitika: po kategoriji, po području, gdje nadogradnja
  pomaže, hijerarhija, trend, zadnje promjene, slug) + `hep.fixture.ts` generiran iz pravog pipelinea
- [x] `/kapaciteti/` i `/en/grid-capacity/` + stranica po TS (s poviješću i TS koje napaja); u navigaciji,
  na početnoj, u `llms.txt` i `/api/index.json`
- [x] 16-A1 deploy na `main` bez `SITE_URL` pada; 16-A2 početna (canonical, og, WebSite, sažetak) i opisni
  naslov u aplikaciji; 16-A4 `404.html`; 16-A5 bez siročadi (test grafa ≤ 3 klika); 16-A6 opis bez „()";
  16-A7 `seo-manifest.json` i `lastmod`
- [x] 16-B3 tematske stranice + `/najvece-elektrane/`; 16-B7 breadcrumbs; 16-B8 naslovi s brojkom
- [x] 16-C1 robots za AI pretragu; 16-C3 JSON alternate; 16-C5 potpuniji `Dataset`
- [x] Testovi: `topics.test.ts` (18), `capacity.test.ts` (8), `hep.test.ts` (12); postojeći SEO testovi i e2e
  `seo.spec.ts` prilagođeni (BreadcrumbList, dvije poveznice „Slovenija", nova tematska stranica)
- [x] Usput: `test_gas.py::test_cli_gas_fetch_and_publish` padao je od kraja rujna (mock je odgovarao za
  fiksni datum, a CLI pita od danas) — popravljen (L-055)

**Kako je provjereno (sandbox bez npm/pip mreže):** pipeline — ruff, ruff format, mypy --strict na novom kodu,
pytest 96 testova (hep, gas, pravila repozitorija) uz lokalne zamjene za httpx/boto3/osmium/shapely.
Web — globalni `tsc` u strogom načinu nad `src/seo` i `src/data/hep*` uz tipske zamjene za zod/React,
Prettier projekta, 81 test čistih modula kroz lokalni Node okvir (vitest API na `node:test`). **Nije
pokrenuto ovdje:** ESLint (typescript-eslint nije instaliran), vitest sa stvarnim zodom, e2e i snimke —
to radi CI na pushu (deploy čeka check i e2e). L-053.

**Ostaje (stanje nakon Faze 17):**
- [x] 15-5 sloj „Slobodni kapacitet (HEP ODS)" na karti (`capacityOverlay` je spreman) + detalji + legenda +
  atribucija na karti; 15-6 interaktivni prikaz analitike (grafikoni uz tablice). Traži sesiju s mrežom:
  build, e2e i snimke (L-011).
  - Pregled 2026-12-05: gotovo: Faza 25 napravljena 2026-11-15.
- [x] 15-3 poveznica HEP TS ↔ OSM trafostanica (17-7, u prerenderu; `overrides/hep_ts.yaml` nije trebao:
  izjednačeni kandidati ostaju bez para)
- [~] 15-B PDF povijest — **otpada** (odluka 2026-11-08)
- [x] 16-A3 (17-9); 16-B1/B2 (17-11); 16-B4/B5 (17-10)
- [x] 16-C2 markdown inačice (`index.md` uz svaku stranicu, `llms-full.txt`, 2026-11-15)
- [x] 16-C4 rečenica za citiranje: brojke su u uvodu stranica (zemlja, tematske, objekti s rangom i udjelom,
  kapaciteti, proizvodnja, cijene); datum podataka je u podnožju i u markdownu, ne u uvodu, da `lastmod` ostane
  vezan uz sadržaj (L-054)
- [ ] 16-C6 dodatni jezici — **odluka**
- [ ] 16-D (korisnik): Search Console, Bing Webmaster Tools, sitemap, `INDEXNOW_KEY`
  - Pregled 2026-12-05: djelomično: `INDEXNOW_KEY` postoji, Search Console se koristi (Faza 53); Bing Webmaster Tools bez dokaza.

## Faza 17 — kvaliteta i funkcionalnost, redom (plan 2026-11-08, potvrđeno „radi sve redom")

**Odluke korisnika (2026-11-08):** (1) GEM/TransitionZero zapisi pod CC BY-NC **ostaju u preuzimanju**, a
preuzimanje se označava kao **samo nekomercijalno** u cjelini (zatvara PRIPREMA.md, točka 5); (2) **`/` je
hrvatski, `/en/` engleski** (16-A3); (3) HEP povijest iz PDF-ova se **preskače** (15-B otpada); (4) **Cloudflare
Web Analytics da**. GitHub račun nije povezan sa sesijom, pa push, CI i prva pokretanja radi korisnik.

| # | Što | Pristup | Provjera |
|---|---|---|---|
| 17-4 | Licenca preuzimanja | tekstovi „O karti", FAQ, naslov izbornika preuzimanja, `llms.txt`, `/api/index.json`, `Dataset.license` kao popis (ODbL + CC BY-NC 4.0) s `conditionsOfAccess`; README i PRIPREMA | jedinični testovi SEO-a |
| 17-7 | HEP TS ↔ OSM trafostanica | čista funkcija u prerenderu: najbliža OSM trafostanica iz indeksa pretrage unutar 500 m čiji najviši napon nije manji od razine HEP TS; dvije jednako dobre → nema para (ne pogađa se). Stranica HEP TS pokazuje objekt na karti, stranica objekta pokazuje kapacitet | testovi na fixtureu s namjernim dvojbenim parom |
| 17-9 | Jezik iz putanje | prerender piše `dist/en/index.html` (engleski head i sažetak); aplikacija čita jezik iz putanje; `?lang=en` → `replaceState` na `/en/?…`; strani preglednik dobiva prijedlog, ne promjenu; hreflang i sitemap za početnu u oba jezika; kartu na `/en/` poslužuje statična datoteka (Pages), u devu i previewu Vite middleware | `url.test.ts` u okviru, SEO testovi, e2e prilagođeni |
| 17-10 | Proizvodnja i cijene | statične stranice iz `energy/current.json` (godine po zemlji: ukupno, po izvoru, udio obnovljivih) i `live/current.json` (satne cijene danas/sutra po zoni); bez podataka se ne rade; `web.yml` dobiva dnevni raspored nakon aukcije dan-unaprijed | jedinični testovi na fixtureima |
| 17-11 | Bogatije stranice objekata | prerender čita potpune zapise iz NDJSON preuzimanja (status, operator, godina, naponi, izvori i licence, rang i udio u zemlji, najbliži objekti); pipeline zadržava OSM `wikidata`/`wikipedia` → `sameAs` | testovi pipelinea i SEO-a |
| 17-12 | Analitika posjeta | CSP dopušta `static.cloudflareinsights.com` (skripta) i `cloudflareinsights.com` (slanje); upute za uključivanje | `securityHeaders.test.ts` |
| 17-13 | Keepalive | mjesečni workflow ponovno uključuje sve zakazane poslove preko API-ja (`gh workflow enable`), i sebe | `test_workflow_rules.py` |

**Svjesno odgođeno (traži sesiju s mrežom: build, e2e, snimke):** 15-5/15-6 HEP sloj i interaktivna
analitika na karti, 17-8 ispadi elektrana (ENTSO-E, uz sloj na karti).

### Faza 17 — napravljeno (2026-11-08)

- [x] 17-4 licenca: `web/src/seo/license.ts` (ODbL + CC BY-NC, „u cjelini nekomercijalno"), „O karti", FAQ,
  podnožje, izbornik preuzimanja, `Dataset.license` kao popis + `conditionsOfAccess`, `/api/`, `llms.txt`, feed;
  README i PRIPREMA (točka 5 zatvorena)
- [x] 17-7 `matchOsm` u `data/hep.ts` (ime > napon > udaljenost, ≤ 500 m, izjednačeno = bez para); HEP stranica
  pokazuje OSM trafostanicu (vlastita stranica ili karta), stranica OSM trafostanice pokazuje kapacitet
- [x] 17-9 `/` i `/en/`: `langFromPath`, `pathForLang`, `canonicalUrl` (`?lang=` → putanja, u `main.tsx`),
  `useUrlState` bez jezika preglednika, `dist/en/index.html` iz prerendera (engleski head i sažetak, provjera
  „točno jedno podudaranje" za svaku zamjenu), hreflang i sitemap za obje početne, `mapLink`/feed/navigacija.
  **Nije napravljeno:** natpis s prijedlogom engleskog za strane preglednike (sučelje, uz snimke)
- [x] 17-10 `energyPages.ts`: proizvodnja po zemlji i godini, cijene danas/sutra; workflow `prices-daily`
  (prekidač `SCHEDULE_ENTSOE`), `web.yml` sluša `prices-daily` i `hep-daily`
- [x] 17-11 pipeline: `wikidata`/`wikipedia` na elektranama i trafostanicama (validirani, testovi u
  `test_tags.py`); web: `records.ts` (NDJSON → zapisi stranica, > 1 % pokvarenih redaka zaustavlja build),
  `assetFacts.ts` (status, operator, godina, naponi, izvori, rang, udio, u blizini, Wikidata/Wikipedia, `sameAs`)
- [x] 17-12 CSP za Cloudflare Web Analytics + upute; 17-13 workflow `keepalive`
- [x] Testovi: `assets.test.ts` (7), `energyPages.test.ts` (7), `url.test.ts` (+2), `hep.test.ts` (+3),
  `capacity.test.ts` (+2), `topics.test.ts` (+2), `test_tags.py` (+13); e2e: `/en/` bez JS-a, stari `?lang=en`
  link, promjena jezika u `map.spec.ts`
- [x] Okvir za lokalnu provjeru sad pada na sintaksnoj grešci (L-056)

**Kako je provjereno:** isto kao Faze 15/16 (L-053): pipeline ruff/format/mypy/pytest uz zamjene, web `tsc`
nad SEO/podatkovnim modulima i `url.ts`, Prettier, testovi čistih modula u lokalnom okviru. **Čeka CI:** ESLint,
vitest sa zodom (uključujući `App.test.tsx`), e2e (`/en/`, preusmjeravanje, tematske stranice).

## Faza 18 — efekti u pravoj karti, sa stvarnim podacima (plan 2026-11-15, potvrđeno „može”)

**Povod:** prototip „Energetska karta u pokretu” (artifact, 2026-11-15) pokazao je noćni izgled, vremeplov i
cijene kroz dan, ali s izmišljenim podacima, ručno ucrtanom kartom i izvan dizajn sustava: crna pozadina, mono
VELIKA slova, ukrasne animacije. Korisnik: „kako da to budu pravi podaci i uživo? Karta bježi od dizajna.”
**Smjer:** bez novog prototipa; efekti idu u postojeću MapLibre kartu, u postojeće panele i tokene
(„Dizajn sustav”, gore).

| # | Što | Pristup | Provjera |
|---|---|---|---|
| 18-1 | Uživo u pregledniku | `live/current.json` se ponovno učitava svakih 15 min dok je kartica vidljiva i pri povratku na karticu; ako korisnik nije sam odabrao sat, prati se trenutni sat; statusna traka kaže kad je osvježeno | testovi s lažnim satom (`useAsync`, `live.ts`) |
| 18-2 | Cijene na karti | sloj `countries` (već u `grid.pmtiles`) bojan po cijeni odabranog sata (feature-state po kodu zemlje); skala iz tokena: negativno hladno, oko nule neutralno, skupo toplo; legenda u `LiveBar`; zona bez cijene je „nema podatka”, ne boja; gumb „pusti dan” kroz 24 h | jedinični testovi skale i mapiranja zona; e2e |
| 18-3 | Vremeplov | kontrola „Godina” u panelu filtera: klizač od najranije godine do danas + reprodukcija; filter na sloju elektrana `commissioningYear ≤ godina` (polje je već u pločicama); elektrane bez godine se tada ne prikazuju i panel kaže koliko ih je; godina u URL-u; pipeline dodaje `timeline.json` (MW po godini, tehnologiji i zemlji) za grafikon ispod klizača | test pipelinea, `filters.test.ts`, e2e |
| 18-4 | Noćni izgled | nije nova tema: postojeća prigušena tamna tema dobiva blagi sjaj vodova (duplikat slojeva s `line-blur`, niska prozirnost), boje iz `palette.ts`; bez crne pozadine | `style.test.ts`, snimke |
| 18-5 | Kretanje | po dizajn sustavu se miče samo ono što nosi značenje: tokovi (postoje), reprodukcija vremeplova, prijelaz boja pri promjeni sata; bez ukrasnih iskakanja i iscrtavanja; sve se gasi uz `prefers-reduced-motion` | jedinični test prekidača, snimke |
| 18-6 | Dokumentacija i snimke | README, „O karti” (što je uživo i koliko kasni), snimke desktop/tamna/mobitel | pregled snimki |

**Otvoreno (odluka korisnika):** zatvorene elektrane (TE Rijeka, TE Plomin 1, TE Sisak A/B) danas ne ulaze u
podatke (`gem/normalize.py` isključuje `retired`). Bez njih vremeplov pokazuje kako je izgrađen *današnji*
park. Prijedlog: zadržati GEM zapise sa statusom `retired` i godinom zatvaranja samo za vremeplov
(`timeline.json` + sloj obrisa koji se vidi samo u vremeplovu), uz istu CC BY-NC atribuciju.

**Preduvjeti (korisnik):** `ENTSOE_TOKEN` i `SCHEDULE_ENTSOE=true` (bez njih sloj uživo nema podataka),
`SCHEDULE_HEP=true`. **Provjera sučelja** traži sesiju u kojoj se aplikacija može pokrenuti (VS Code s
Claude Codeom ili povezano računalo): u ovoj sesiji nema mreže za `npm`, a računalo nije dostupno.

**Odluka korisnika (2026-11-15):** zatvorene elektrane iz GEM-a ulaze u vremeplov (prijedlog gore prihvaćen).

### Faza 18 — napravljeno (2026-11-15)

- [x] 18-1 `useAsync(…, { refreshMs })`: osvježavanje u pozadini bez stanja „učitava”, neuspjeh čuva zadnju
  dobru kopiju; `useHourClock` (otkucaj nakon punog sata i pri povratku na karticu); `App` osvježava
  `live/current.json` svakih 15 min
- [x] 18-2 `map/priceScale.ts` (`priceColor`, `priceFill`, `priceGradient`), `palette.price` za obje teme,
  sloj `live-price-fill` ispod mreže, `LiveOverlay.prices`; `LiveBar`: legenda, „Pusti dan” (`dayRange`)
- [x] 18-3 pipeline: `RetiredUnit`/`parse_retired` u `gem/normalize.py` (zatvorene jedinice samo za vremeplov),
  `timeline.py` (`build_timeline`, `retired_plants`), `timeline.json` u buildu i u `current.json`; web:
  `data/timeline.ts`, `?y=` u URL-u, `plantFilter` po godini, izvor i slojevi `timeline-running`/
  `timeline-closed`, `TimeBar` (godina, klizač, reprodukcija, složeni grafikon snage, zatvorene, bez godine),
  ulaz u filtrima
- [x] 18-4 sloj `lines-glow` (samo tamna tema, `palette.lineGlow`); tokovi (na zahtjev korisnika): `live-halo`
  (tamna: sjaj u boji toka; svijetla: sjena pomaknuta 2 px prema dolje) i `live-casing` (svijetli rub, samo
  svijetla tema), `palette.flowHalo`; test u `style.test.ts`
- [x] 18-5 `composeStyle(…, reducedMotion)`: prijelaz 400 ms, 0 uz smanjeno kretanje
- [x] Testovi: pipeline `test_timeline.py` (6); web `priceScale` (6), `timeline` (4), `timeChart` (4),
  `timeFilter` (3), `url` (+1), `useHourClock` (3), `useAsync` (+2), `live` (+1), `style` (+3 + stanje
  vremeplova u provjeri valjanosti), `LiveBar` (+3), `TimeBar` (4); e2e `timemachine.spec.ts` (2)

**Kako je provjereno:** pipeline ruff, format, mypy (bez novih grešaka) i pytest za nove testove (dijelovi koji
traže osmium/shapely/boto čekaju CI); web Prettier, `tsc` nad cijelim `src` sa zamjenama za vanjske pakete
(bez grešaka u izmijenjenim datotekama), testovi čistih modula u lokalnom okviru.
**Čeka:** ESLint, vitest (komponente, `style.test.ts`), e2e, i **pregled sučelja na snimkama** (desktop,
tamna tema, mobitel): sjaj, boje cijena preko podloge MapTiler, raspored dviju traka u doku.
**Nije napravljeno:** rečenica o vremeplovu na stranici „O karti” (dolazi uz pregled sučelja).

## Faza 19 — „Odakle dolazi struja” i „Kod mene” (plan 2026-11-15, korisnik: „Napravimo to!”)

**Cilj:** pošteno pokazati od čega se struja u mreži sastoji u odabranom satu (proizvodnja i mješavina s
uvozom) te za lokaciju posjetitelja vrijeme, procjenu proizvodnje solara sada i godišnji solarni potencijal.
**Načelo:** struja se u mreži miješa; ne tvrdimo da kuća dobiva struju iz određene elektrane.

| # | Što | Pristup | Provjera |
|---|---|---|---|
| 19-1 | Satna proizvodnja u sloju uživo | `entsoe/live.py`: A75 (stvarna proizvodnja po vrsti) za HR, SI, HU, RS, BA, ME, AT, po satu, tehnologije kao u `energy.PSR_TECHNOLOGY`; sat vrijedi samo ako ga prijave sve serije zemlje (inače `null`, da udjeli ne budu iskrivljeni); potrošnja (crpljenje) se ne broji; zemlje bez podataka u `missing.generation` | pytest |
| 19-2 | Mješavina | `web/src/data/mix.ts`: proizvodnja zemlje i mješavina u mreži = vlastita proizvodnja + uvoz po susjedu, uvoz raspodijeljen po proizvodnji zemlje izvoznice (jedan korak, bez daljnjeg praćenja); uvoz iz zemlje bez podataka ostaje „uvoz, sastav nepoznat”; ako odabrani sat još nema podataka (ENTSO-E kasni), uzima se zadnji sat s podacima i to se kaže | vitest |
| 19-3 | Kartica u traci uživo | traka udjela u bojama tehnologija, popis s postocima, prekidač „u mreži / proizvodnja”, odabir zemlje; rečenica o miješanju struje | vitest, e2e |
| 19-4 | „Kod mene” | lokacija preglednika (uz dopuštenje) ili središte karte; zaokruženo na 2 decimale šalje se samo Open-Meteu (`current=cloud_cover,shortwave_radiation,is_day`); procjena solara sada = kWp × zračenje/1000 × 0,8; CSP `connect-src` + `api.open-meteo.com`; atribucija Open-Meteo (CC BY 4.0) | vitest, test zaglavlja |
| 19-5 | Solarni potencijal (pitanje korisnika) | Open-Meteo arhiva (ERA5): zbroj dnevnog `shortwave_radiation_sum` za zadnjih 365 dana → kWh/m² godišnje → procjena kWh po kWp (× 0,8 × 1,12 za nagib); bez sjena i orijentacije krova, poveznica na PVGIS za točan izračun | vitest |
| 19-6 | Dokumentacija i paket | README, todo | — |

### Faza 19 — napravljeno (2026-11-15)

- [x] 19-1 `entsoe/live.py`: `GENERATION_COUNTRIES`, `hourly_generation`, `generation` i `missing.generation`
  u dokumentu, provjera duljina; `LiveSource.generation`; sintetička proizvodnja u `scripts/web_fixture.py`
- [x] 19-2 `web/src/data/mix.ts` (`generationAt`, `latestWithData`, `productionMix`, `gridMix`, `mixCountries`)
- [x] 19-3 `panels/MixCard.tsx` u `LiveBar` (traka udjela, popis, prekidač, odabir zemlje, napomena)
- [x] 19-4/19-5 `data/weather.ts` i `panels/HereCard.tsx`; CSP i `Permissions-Policy: geolocation=(self)`
- [x] Testovi: pipeline `test_entsoe_live.py` (+3); web `mix` (6), `weather` (4), `securityHeaders` (osvježen),
  `MixCard` (3, u CI-ju); e2e (+1 u `timemachine.spec.ts`)
**Čeka:** ESLint, vitest komponenti, e2e i pregled na snimkama; prvo stvarno pokretanje `live-hourly` s
proizvodnjom (8 upita više na sat, unutar ENTSO-E ograničenja).

### Inženjerski pregled (2026-11-15)

- Pipeline: 652 testa, 550 prolazi, 21 preskočen; 81 koji ne prolazi ovdje svi ovise o paketima koji se u
  ovoj okolini ne mogu instalirati (osmium, shapely, boto Stubber, logger zamjenskog httpx-a), provjereno po
  datoteci. Ruff, format i mypy bez novih grešaka.
- Web: 245 jediničnih testova prolazi u lokalnom okviru; 7 padova i 4 datoteke koje se ne mogu učitati su
  ograničenja okvira (nema DOM-a, zod bez provjere, nema `expect.any`, style-spec). Prettier za cijeli `src`,
  `vite`, `e2e`. `tsc` nad cijelim `src` sa zamjenama: preostale greške su samo od zamjena.
- Ugovor pipeline → web: stvarni izlaz `live.collect` (sintetički izvor) i `build_timeline` provučen kroz
  `mix.ts` i `timeline.ts`: udjeli se zbrajaju u 1, mreža = proizvodnja + uvoz za svaku zemlju i sat, brojke
  vremeplova točne (1990., 2020., 2026.).
- Ispravljeno: proizvodnja po zemlji degradira samostalno (`EntsoeError`/`EntsoeParseError` → `missing` + log,
  test); dok ima najveću visinu (desktop) i najviše pola ekrana (mobitel); polje „kW” drži tekst;
  ime grupe prekidača u kartici; robusniji testovi (`visibilityState`, naziv testa).
- Za pregled sučelja: visina trake uživo s karticom mješavine (možda sažetak s „više” na mobitelu), Italija se
  boji cijenom sjeverne zone, zatvorene elektrane u vremeplovu nemaju oblačić s imenom, rečenica o
  Open-Meteu i lokaciji na stranici „O karti”.

Kasnije (nije u ovoj fazi): sloj karte „solarni potencijal” iz Global Solar Atlasa (PVOUT, CC BY 4.0), najbliže
elektrane i HEP kapacitet u kartici „Kod mene”.

## Faza 20 — alat za praćenje zelene tranzicije (plan 2026-11-15, korisnik: „može, ali za svaku fazu provjeri da ne ubijemo trenutne funkcionalnosti”)

**Cilj:** karta postaje i javni monitor tranzicije: pokazatelji kroz vrijeme, iz podataka koje već imamo, s
metodologijom. **Načelo:** sve je dodatno; bez podataka nema odjeljka ni stranice, ništa postojeće se ne mijenja.

| # | Što | Pristup | Provjera |
|---|---|---|---|
| 20-1 | CO₂ intenzitet | `data/co2.ts`: emisijski faktori životnog ciklusa (IPCC AR5 WGIII, Annex III, medijani; nafta 650 i „ostalo” 700 kao označene pretpostavke), skladištenje (reverzibilne, baterije) se ne broji; intenzitet proizvodnje i mješavine u mreži; uvoz nepoznatog sastava se ne broji i to se kaže | vitest |
| 20-2 | „CO₂ sada” | redak u kartici „Od čega je struja u mreži” | vitest komponente |
| 20-3 | Stranica „Zelena tranzicija” | `seo/transition.ts`: `/zelena-tranzicija/` i `/en/energy-transition/` s pokazateljima za Hrvatsku: udio obnovljivih u proizvodnji (ENTSO-E, godine), CO₂ intenzitet proizvodnje (mjeseci), instalirana snaga obnovljivih (vremeplov), u izgradnji i planirano (statistika izdanja), zatvoreni fosilni kapaciteti, slobodni kapacitet mreže (HEP), cilj iz NECP-a s objašnjenjem, metodologija; JSON-LD `Dataset` s `variableMeasured`; poveznice s početne, „O karti” i stranice Hrvatske; `llms.txt` | testovi SEO-a (stranice, bez siročadi, markdown) |
| 20-4 | Mjesečni izvještaj | sljedeći korak, nakon pregleda 20-3 | — |
| 20-5 | Eurostat (službeni udio) | sljedeći korak: novi izvor u pipelineu | — |

**Regresija nakon svakog koraka:** svi lokalno izvršivi testovi weba (zbroj ne smije pasti), testovi SEO-a,
provjera ugovora pipeline → web, Prettier, `tsc` nad izmijenjenim datotekama.

### Faza 20 — napravljeno (2026-11-15)

- [x] 20-1 `data/co2.ts` (+3 testa) · regresija: 248 prolazi (+3), 7 poznatih padova okvira, ugovor u redu
- [x] 20-2 „CO₂ sada” u `MixCard` (+1 provjera u testu komponente)
- [x] 20-3 `seo/transition.ts`, `seo/transitionCopy.ts`, `PATHS.transition`, `SiteData.timeline`, učitavanje
  `timeline.json` u prerenderu, poveznice (početna, Hrvatska), `llms.txt`, `llms-full.txt`; testovi (+7),
  e2e (+1 u `seo.spec.ts`) · regresija: 255 prolazi, 7 poznatih padova okvira, svi postojeći testovi SEO-a
  prolaze bez izmjena, ugovor u redu, Prettier i `tsc` bez novih grešaka
- [x] 20-4 mjesečni izvještaj · [x] 20-5 Eurostat (službeni udio prema cilju)
  - Pregled 2026-12-05: gotovo: Faza 29 (20-4) i Faza 28 (20-5) napravljene 2026-11-15.

## Faza 21 — geotermalna energija: „skriveno blago podzemlja” (plan 2026-11-15, korisnik: „ajmo”)

**Cilj:** sloj koji pokazuje geotermalni potencijal (toplinski tok, od žute do tamnocrvene), što danas radi i
što se priprema, s animacijom puta topline od bušotine do korisnika. **Načelo:** samo podaci s izvorom;
potencijal je orijentacijski i tako piše; ništa postojeće se ne mijenja (regresija nakon svakog koraka).

| # | Što | Pristup | Provjera |
|---|---|---|---|
| 21-1 | Lokacije | `pipeline/data/geothermal.yaml`: elektrane, toplinarstvo, toplice i projekti, svaki zapis s izvorom i fazom (u pogonu, projekt, potvrđen potencijal, istraživanje, lokalni projekt); koordinate mjesta (približno) | pydantic, pytest |
| 21-2 | Potencijal | `energymap/geothermal/heatflow.py`: Global Heat Flow Database (IHFC, izdanje 2024., CC BY 4.0, xlsx; zaglavlje u 6. retku, `q`, `lat_NS`, `long_EW`), regija, IDW na mreži 0,1° unutar 75 km od mjerenja (bez ekstrapolacije), najmanje 3 mjerenja po ćeliji | pytest s malim xlsx-om |
| 21-3 | Objava | `geothermal/current.json` (potencijal + lokacije), CLI `geothermal fetch/publish-r2/publish-dir`, radni tok `geothermal-update.yml` (ručno + mjesečno uz `SCHEDULE_OSM`), sintetički podaci za e2e | pytest, pravila radnih tokova |
| 21-4 | Sloj na karti | ključ sloja `geothermal`, ploha potencijala (topla skala iz tokena), lokacije po fazi, legenda | vitest stila |
| 21-5 | Traka „Geotermalna energija” | brojke (danas, u pripremi, potvrđen potencijal), popis lokacija, animacija kaskade (bušotina → elektrana → grijanje → staklenici → toplice → vraćanje), stvarne upotrebe lokacije istaknute; bez animacije uz smanjeno kretanje | vitest |
| 21-6 | Stranica `/geotermalna-energija/` | brojke, popis, potencijal, kako radi kaskada, izvori; poveznica sa „Zelene tranzicije” | testovi SEO-a |

### Faza 21 — napravljeno (2026-11-15)

- [x] 21-1 `overrides/geothermal.yaml` (16 lokacija, svaka s izvorom), `geothermal/sites.py`
- [x] 21-2 `geothermal/heatflow.py` (čitanje xlsx-a, IDW mreža)
- [x] 21-3 `geothermal/publish.py`, CLI, `geothermal-update.yml`, pravila radnih tokova, sintetički podaci za e2e
  · pipeline: ruff i `mypy --strict` čisti; testovi 567 prolazi, 81 pad samo zbog zamjenskih modula ovdje
  (osmium/shapely/boto3), isto kao prije faze
- [x] 21-4 sloj `geothermal` (ploha potencijala, lokacije po fazi, klik na lokaciju), test stila
- [x] 21-5 `GeothermalBar` s kaskadom (SVG, `animateMotion`, skriveno uz smanjeno kretanje); snaga lokacija na
  jednu decimalu (16,5 MW, ne 17); množina „1 lokacija / 2 lokacije” (`geoHeatSites_*`)
- [x] 21-6 `seo/geothermal.ts` (+6 testova): brojke s ispravnom množinom („u 1 gradu”, „u 2 grada”), lokacije po
  fazi s izvorima (naziv domene), potencijal, kaskada, izvori i GHFDB s licencom; `SiteData.geothermal`
  (prerender ga učitava neobavezno), poveznice s početne, sa „Zelene tranzicije” i iz `llms.txt`; e2e (+1)
  · shema: izvori i URL toplinskog toka moraju biti URL-ovi (pipeline već provjerava `HttpUrl`)
- **Regresija nakon faze:** web 265 prolazi (+6), 7 poznatih padova okvira (isti kao prije), svi postojeći
  testovi SEO-a i „Zelene tranzicije” prolaze bez izmjena, ugovor u redu, Prettier i `tsc` bez novih grešaka
- Izvan ove okoline: ESLint, vitest komponenti i e2e u CI-ju; stvarno preuzimanje GHFDB-a u `geothermal-update`
  (ako se format promijeni, pada glasno i ništa ne objavljuje); vizualni pregled na Cloudflare previewu

## Faza 22 — uvod: „mreža koja svijetli” (plan 2026-11-15, korisnik: „može sve kako si predložio”)

**Cilj:** prvi posjet otvara kratak uvod (≈ 5 s) s natpisom „Energetska karta Hrvatske i regije”: karta dolijeće s
globusa nad Jadran i spušta se na regiju, mreža se pali po naponu, gradovi zasvijetle, elektrane se pojave, tokovi
krenu. **Načelo:** sve što svijetli su stvarni podaci iz karte; nikakva slika ni video (slika iz poruke je
ilustracija s izmišljenim postrojenjima, dobra za objave, ne za kartu). Uvod pokriva vrijeme učitavanja, ne dodaje ga.

**Odluke (tumačenje „sve kako si predložio”):** prvo uvod, zatim grafovi za citiranje (Faza 23); natpis u uvodu je
„Energetska karta Hrvatske i regije”, naziv stranice („Regionalna energetska karta”) ostaje dok se ne odluči drukčije.

| # | Što | Pristup | Provjera |
|---|---|---|---|
| 22-1 | Kada se prikazuje | `app/intro.ts`: puni uvod samo kod prvog posjeta (pamti preglednik, `try/catch`); nikad uz poveznicu sa stanjem (`sel`, `v`, slojevi, filtri, `live`, `embed`…; `utm_*` se ne broji), u ugradnji ni u automatiziranom pregledniku (`navigator.webdriver`, pa postojeći e2e ostaje isti); uz smanjeno kretanje samo natpis koji se pretopi u kartu | vitest (čiste funkcije) |
| 22-2 | Natpis | `app/Intro.tsx` umjesto spinnera: tamna pozadina, natpis (IBM Plex, bez verzala) preko kojeg jednom prijeđe svjetlo, tanka linija ispod koja se „upali”, gumb „Preskoči uvod”; klik, tipka ili kotačić preskaču; nikad duže od 9 s ako se karta ne učita (tada normalni prikaz učitavanja) | vitest komponente, snimka |
| 22-3 | Let | `MapView` prop `intro` (`hold` → `play` → `null`): kamera kreće s globusa (samo kad je završni zoom ≥ 4,6, tj. ne na mobitelu), nagnuto nad Jadranom, završava točno na zadanom prikazu; ograničenja (minZoom, maxBounds) privremeno skinuta i vraćena; URL ostaje čist kao i dosad | vitest (planovi kamere), e2e u CI-ju |
| 22-4 | Paljenje mreže | `map/introStyle.ts`: faze stila (vodovi prigušeni → sjaj 400 → 220 → 110 kV, gradovi, točke, tokovi), prijelaz boja 900 ms; projekcija globus→Mercator i nebo samo dok traje uvod; nakon uvoda stil je identičan dosadašnjem | vitest stila (stil bez uvoda = isti kao prije) |
| 22-5 | Tema i sučelje | za vrijeme uvoda sve je noćno; svijetla tema se na kraju „razdani” (postojeći prijelaz teme); zaglavlje i paneli skriveni pa se pojave; dobrodošlica nakon uvoda | vitest, e2e |
| 22-6 | Tokovi | ako su stvarni ENTSO-E podaci dostupni, tokovi teku u završnoj fazi uvoda; sloj „uživo” se ne pali za stalno (dobrodošlica nudi „uživo”) | vitest |

**Rizik:** let i paljenje mreže ovdje se ne mogu vidjeti (nema MapLibrea ni pločica), pa je svaki korak zaštićen:
greška u uvodu odmah ga završava i karta ostaje normalna. Vizualni pregled na Cloudflare previewu.

### Faza 22 — napravljeno (2026-11-15)

- [x] 22-1 `app/intro.ts` (+5 testova): puni uvod, samo natpis ili ništa; poveznica „pokazuje nešto” kad
  `parseState` → `serializeState` nije prazan (ostaje usklađeno s URL-om; `utm_*` se ne broji)
- [x] 22-2 `app/Intro.tsx` + CSS (tokeni `--intro-*`), `app/useIntro.ts` (faze iz činjenica, bez setState u
  efektima: `title` → `play` → `handoff` → `done`; odustajanje nakon 9 s; greška podataka ga odmah sklanja);
  testovi komponente i kuke (vitest u CI-ju); snimke prekrivača provjerene ovdje (desktop i mobitel)
- [x] 22-3 `map/introFlight.ts` (+4 testa) i `MapView` (`intro`: `hold`/`play`/`null`, `onIntroReady`,
  `onIntroDone`): ograničenja privremeno skinuta i vraćena, kamera uvijek završava na uobičajenom prikazu,
  `moveend` za vrijeme uvoda ne piše u poveznicu, brojke tokova (markeri) se u uvodu ne prikazuju
- [x] 22-4 `map/introStyle.ts` (+5 testova): veo noći, sjaj po naponu, svjetlo gradova, točke, tokovi, smirivanje;
  projekcija globus→Mercator i nebo samo za vrijeme uvoda; `style.test.ts` provjerava sve faze stvarnim
  validatorom MapLibrea (u CI-ju)
- [x] 22-5 `useTheme(override)`: noć za vrijeme uvoda bez mijenjanja izbora čitatelja; zaglavlje, paneli i
  kontrole skriveni pa uvedeni zajedno (zasluge karte ostaju vidljive)
- [x] 22-6 tokovi: `live/current.json` se za vrijeme uvoda učita i nacrta kao da je sloj uključen; sloj „uživo”
  i poveznica ostaju netaknuti
- [x] `src/test/setup.ts`: testovi su „automatizacija” (bez uvoda), pa postojeći testovi komponenti i e2e rade
  kao prije; `e2e/intro.spec.ts` (+5) uvod uključuje izričito
- **Regresija nakon faze:** web 279 prolazi (+14), 7 poznatih padova okvira (isti), ugovor u redu, Prettier i
  `tsc` bez novih grešaka
- **Nije provjereno ovdje:** let, globus i paljenje mreže (nema MapLibrea ni pločica u ovoj okolini) → e2e u
  CI-ju i pregled na Cloudflare previewu. Svaki korak je zaštićen: kraj uvoda (bilo koji) vraća kameru,
  ograničenja i obični stil.

### Faza 22b — dorada uvoda nakon pregleda simulacije (2026-11-15)

Korisnik: „treba pokazati i regiju, ne treba natpis ispod, mora baš biti wow efekt”.
- [x] podnaslov uklonjen; ostaje samo natpis sa svjetlom i linijom
- [x] regija: granice regije svijetle od početka (sloj `intro-region` ispod `scope-outline`), pa se smire kad se
  mreža upali; „Hrvatska” u fazi 1, imena susjeda u fazi 2 (`COUNTRY_NAME_AT`, imena iz i18n, samo kad podloga
  ima fontove); oznake podloge (`symbol`) skrivene do kraja noći da se imena ne dupliraju
- [x] globus i na laptopu: prvi prikaz je cijela regija (`REGION_BBOX` 5,5–24,5° E, 35–49,5° N, zoom ≈ 4,5), pa
  je prag 3,8 umjesto 4,6 (globus i dalje samo na zaslonu ≥ 900 px)
- [x] testovi: +4 (granice, imena, bez fontova bez imena, globus na laptopu); validacija svih faza s imenima u
  `style.test.ts` (CI)
- **Regresija:** web 283 prolazi (+4), 7 poznatih padova okvira, ugovor u redu, Prettier i `tsc` čisti
- Pregled stvarnog izgleda: grana + PR → Cloudflare preview (produkcija netaknuta)

### Otvorena odluka — podrška i financiranje (2026-11-15)

- Ideja korisnika: biti vidljiv HEP-u i suptilno doći do financiranja; tekst „podržite projekt” na dnu.
- Prijedlog: ne u uvodu nego tiha poveznica (dobrodošlica, „O karti”, podnožje statičnih stranica) na stranicu
  „Podrška i partneri” s popisom financijera i izjavom da ne utječu na podatke.
- Ograničenja prije bilo kakvog novca: odluka 2026-09-16 (nekomercijalno) se ponovno otvara kod sponzorstva;
  MapTiler Free i besplatni Open-Meteo su samo za nekomercijalnu upotrebu (Open-Meteo izričito dopušta
  dobrovoljne donacije, oglase i pretplate ne). HEP-ove donacije (godišnji natječaj) primaju samo udruge i
  ustanove, ne obrte ni tvrtke.
- Čeka odluku korisnika: udruga ili partnerska ustanova, donacije da/ne, samoposluženje podloge (bez MapTilera).

## Faza 23 — grafovi i prikazi za citiranje i dijeljenje (plan 2026-11-15, korisnik: „ajde radi dalje”)

**Cilj:** svaki graf i prikaz može se citirati, spremiti kao slika i podijeliti, a izvor, datum i poveznica uvijek
idu s njim, i na snimci zaslona.

**Pristup (prvi krug):** jedan zajednički dio `src/share/` (čiste funkcije + jedna komponenta), primijenjen na
grafove stranice „Energija” i na statične stranice. Postojeći „Podijeli” karte (poveznica, ugradnja, PNG) ostaje.

| # | Što | Kako | Provjera |
|---|---|---|---|
| 23-1 | Trajna poveznica na graf | stanje je već u URL-u (`p=energy`, `ea`, `eu`, `et`, `er`, `es`); kartice dobivaju sidro (`#mix`, `#compare`, `#range`) i stranica se na njega pomakne nakon učitavanja | vitest |
| 23-2 | „Spremi sliku” | `share/chartImage.ts`: platno grafa na pozadini teme, iznad naslov i što je prikazano, ispod izvor, stanje podataka, naziv stranice i poveznica (kao `snapshot` karte) | vitest (raspored teksta), ručno u previewu |
| 23-3 | „Citiraj” | `share/cite.ts`: APA 7 (s datumom pristupa), redak za objavu („Izvor: … prema podacima …”) i BibTeX, HR/EN; kopiranje jednim klikom | vitest |
| 23-4 | „Preuzmi podatke” | `share/csv.ts` (RFC 4180, UTF-8 s BOM-om da Excel vidi dijakritike, brojevi bez oblikovanja) + `energy/csv.ts`: točno retci i stupci koje graf ili tablica prikazuju | vitest |
| 23-5 | „Ugradi graf” | novi parametar `ec` (`mix`/`compare`/`range`): uz `embed=1` stranica prikazuje samo taj graf s izvorom i poveznicom na cijeli prikaz | vitest, e2e |
| 23-6 | Snimka zaslona | svaka kartica ima vlastiti redak izvora („Izvor: ENTSO-E · stanje … · adresa stranice”), pa ga nosi i snimka samo te kartice | vitest |
| 23-7 | Statične stranice | odjeljak „Kako citirati” (APA i redak za objavu) na svakoj stranici i u njezinoj Markdown inačici | vitest |

**Alternative:** slika grafa iz HTML-a (html2canvas i sl.) → nova ovisnost i nepouzdano; grafovi su ionako platno
(Chart.js). OG slike po stranici traže iscrtavanje PNG-a pri izgradnji (nova ovisnost, npr. resvg) → **drugi krug**,
kao i dijeljenje trake „Odakle dolazi struja”, vremenskog stroja i geotermalne trake.
**Rizik:** dodaci u karticama ne smiju promijeniti postojeće testove stranice Energija (isti naslovi, tablice, gumbi).

### Faza 23 — napravljeno, prvi krug (2026-11-15)

- [x] 23-1 sidra kartica (`#mix`, `#compare`, `#range`), stranica se pomakne na karticu nakon učitavanja
- [x] 23-2 `share/chartImage.ts`: slika grafa s naslovom, prikazom, izvorom, datumom, nazivom i poveznicom
- [x] 23-3 `share/cite.ts` (+5 testova): APA 7 (datum podataka i datum pristupa, bez točke iza URL-a), redak za
  objavu, BibTeX s TeX znakovima; HR i EN
- [x] 23-4 `share/csv.ts` (+2) i `energy/csv.ts` (+3): RFC 4180, BOM, točno retci i stupci prikaza
- [x] 23-5 parametar `ec` (+1 test URL-a): ugrađena jedna kartica, bez dijeljenja, s poveznicom na cijeli prikaz
- [x] 23-6 redak izvora u svakoj kartici
- [x] 23-7 `seo/citation.ts` (+2): „Kako citirati” na svim statičnim stranicama i APA u Markdownu
- [x] `ShareMenu` koristi zajednički `share/download.ts` (isto ponašanje)
- [x] testovi komponente `ChartShare` (+5) i stranice Energija (+2) u vitestu (CI); e2e (+2) u `energy.spec.ts`
- **Regresija nakon faze:** web 298 prolazi (+15), 7 poznatih padova okvira, ugovor u redu, Prettier i `tsc` bez
  novih grešaka; postojeći testovi stranice Energija nepromijenjeni
- **Drugi krug (nije napravljeno):** OG slike po stranici iz stvarnih brojki (treba iscrtavanje PNG-a pri izgradnji,
  nova ovisnost), dijeljenje trake „Odakle dolazi struja”, vremenskog stroja i geotermalne trake

## Faza 24 — stranica „Podrška i partneri”, ugrađena i isključena (plan 2026-11-15)

Korisnik: „napravi je u kodu pa ćemo lako upaliti ako zatreba”.
- **Prekidač:** varijabla `SUPPORT` u GitHubu (Settings → Variables) → `VITE_SUPPORT=1` pri izgradnji; isto vidi i
  aplikacija (`config.ts`) i prerender (`seo/entry.ts`). Bez nje nema stranice, poveznica ni retka u sitemapu.
- **Sadržaj:** `web/src/support.ts` (kontakt, stranica za donacije, popis partnera po ulozi), provjeren zod shemom;
  zadano je sve prazno, pa stranica bez izmjena nudi dijeljenje, podatke i partnerstva, bez donacija i kontakta.
- **Stranica** `/podrska/` i `/en/support/` (`seo/support.ts`): kako pomoći (dijeljenje i citiranje, podaci,
  partnerstva, potpora samo uz adresu za donacije), kontakt, tko podržava projekt, neovisnost (financijeri ne
  utječu na podatke, popis je uvijek javan).
- **Tihe poveznice kad je upaljeno:** podnožje statičnih stranica, odjeljak na „O karti”, redak u dobrodošlici.
- **Provjera:** testovi isključenog i uključenog stanja (nema ničega / sve postoji), valjanost sadržaja, regresija.

### Faza 24 — napravljeno (2026-11-15)

- [x] `support.ts` (sadržaj + zod + `supportEnabled`), `config.ts` (`support`), `seo/entry.ts` i `prerender.ts`
  (`SiteData.support`), `web.yml` (`VITE_SUPPORT: vars.SUPPORT`)
- [x] `seo/support.ts` (+6 testova): stranica HR/EN, partneri po ulozi s mjesecom („od siječnja 2027.”), donacije i
  kontakt samo kad su upisani, JSON-LD s financijerima; podnožje statičnih stranica, odjeljak na „O karti”
- [x] dobrodošlica: redak „Neovisan projekt otvorenih podataka. Podržite ga” samo kad je upaljeno (+1 test, CI);
  `config.test.ts` (+1)
- [x] zod 4: `z.url()` / `z.email()` umjesto zastarjelih `z.string().url()` (i u `data/geothermal.ts`)
- **Regresija:** web 305 prolazi (+7), 7 poznatih padova okvira; isključeno stanje ne mijenja nijednu postojeću stranicu

## Pregled koda nakon Faza 18–24 (2026-11-15)

Korisnik: „radi dalje s provjerom i slaganjem cijele aplikacije, provjeravaj kod da vidimo prostore za poboljšanje”.

**Popravljeno odmah**
- [x] **Stil karte se gradio iznova pri svakom pomaku karte.** `state.view` je u ovisnostima stila, pa je svaki pomak
  ili zum ponovno slagao stil i tjerao MapLibre na diff stotina slojeva (status „učitavanje”, zastoj animacije tokova).
  Sada se stil gradi iz `StyleState` (samo polja od kojih je stil napravljen); tip jamči da filter koji treba novo
  polje ne prolazi prevođenje dok se ono ne doda.
- [x] mrtav kod: `CORE_LAYER_KEYS`, `ASSUMED_FACTORS`, `GasPoint`, `stageAt`, `supportLinkText`
- [x] zod 4: zastarjeli `z.string().url()` (ESLint `no-deprecated` u CI-ju bi pao)
- [x] zajednički `seo/site.fixture.ts` za nove testove statičnih stranica (geotermalna, citiranje, podrška)

**Prijedlozi (po vrijednosti)**
1. Sloj „Slobodni kapacitet (HEP ODS)” na karti (15-5): podaci se već objavljuju, `capacityOverlay` je gotov i
   testiran, ali nije spojen na kartu. Najveća korist za korisnike (gdje se može priključiti sunčana elektrana).
2. Podijeliti velike module: `map/layers.ts` (≈1050 redaka) po skupinama slojeva, `seo/pages.ts` (≈1050) po vrsti
   stranice (kao `transition.ts`, `geothermal.ts`, `support.ts`), iz `App.tsx` izvući učitavanje slojeva u kuke.
3. Ostalih šest SEO testova prebaciti na `site.fixture.ts` (isti `current` ponovljen u svakom).
4. Dijeljenje i za traku „Odakle dolazi struja”, vremenski stroj i geotermalnu traku; OG slike po stranici (Faza 23,
  drugi krug).
5. Otvoreno od prije: 20-4 mjesečni izvještaj, 20-5 službeni udio OIE (Eurostat), pregled UI stavki (visina MixCarda na
  mobitelu, Italija s cijenom IT-North, opisi za zatvorene elektrane, rečenica o Open-Meteu na „O karti”).

**Što se ovdje ne može provjeriti:** ESLint, vitest komponenti i e2e (nema `node_modules`), izgled uvoda i slika
grafova → GitHub Actions nakon pusha i Cloudflare preview.
- **Regresija:** web 305 prolazi, 7 poznatih padova okvira, ugovor u redu, Prettier čist; pipeline ruff čist.

## Faza 25 — sloj „Slobodni kapacitet (HEP ODS)” na karti (15-5; plan 2026-11-15, korisnik: „može, samo radi redom”)

Redoslijed iz pregleda koda: (1) ovaj sloj, (2) podjela velikih modula, (3) zajednički SEO fixture, (4) dijeljenje
ostalih traka i OG slike, (5) starije otvorene stavke. Svaka faza završava regresijom.

- **Podaci:** `hep/current.json` (već se objavljuje); `loadHep` i `capacityOverlay` postoje i testirani su.
- **Sloj** `capacity` (skupina „Mreža”, iza trafostanica): točka po TS, boja po kategoriji postojeće mreže kao
  **sekvencijalna** skala jedne boje (nema mogućnosti → siva prstenasta točka, A → D sve tamnija zelena), ne crveno-zeleno
  (ordinalni raspon, ne ocjena; bolje za daltonizam); veličina po razini (110/x veća od 35/x).
- **Traka** u doku (kao geotermalna): broj TS po kategoriji (legenda s bojama), datum i izvor, obavezna napomena
  HEP ODS-a (informativno, ne jamči priključenje; kategorija je raspon; 35/x ograničava i TS iznad), poveznica na
  `/kapaciteti/`. Klik na TS: ime, razina, kategorija sada → s nadogradnjom, slobodno, poveznica na stranicu TS.
- **Refaktor:** `stationSlugs` iz `seo/capacity.ts` u `data/hep.ts` (klijent i stranice daju isti slug).
- **Provjera:** test stila (sloj vidljiv uz `?l=…,capacity`), test trake (CI), `LAYER_GROUPS` pokriva sve ključeve,
  regresija.

### Faza 25 — napravljeno (2026-11-15)

- [x] sloj `capacity` (skupina „Mreža”, ikona, napomena), izvor `energymap-capacity`, krug po TS: boja po kategoriji
  (sekvencijalna zelena, „nema” kao prigušeni prsten), veličina po razini, bolje kategorije iznad
- [x] `CapacityBar`: legenda s brojem TS po kategoriji, kartica kliknute TS (kategorija sada i s nadogradnjom,
  slobodno, poveznica na stranicu TS), izvor s datumom i napomena HEP ODS-a; tekst kategorija i naziva iz
  `seo/capacityCopy.ts` (karta i stranice govore isto)
- [x] `loadHep(…, { history: false })` za kartu (L-058); `stationSlugs` premješten u `data/hep.ts`
- [x] klik i pokazivač: zajednička provjera slojeva iznad pločica (kapacitet, geotermalne lokacije)
- [x] testovi: stil (+1), `loadHep` bez povijesti (+1), `CapacityBar` (+3, CI), e2e prazno stanje (+1)
- **Regresija:** web 306 prolazi (+1 u okviru; ostali u CI-ju), 7 poznatih padova okvira, ugovor u redu, Prettier čist
- Napomena za sljedeći korak (podjela modula): `dataSources` ima već sedam pozicijskih parametara → objekt opcija

### Faza 26 — podjela velikih modula i zajednički fixture (koraci 2 i 3, 2026-11-15)

- [x] `map/layers.ts` (1057 → 793 retka): izvori, id-jevi i arhive u `map/sources.ts`, zajednički izrazi (boje, veličine,
  hover, prsten odabira) u `map/layerStyle.ts`; `layers.ts` i dalje izvozi sve što su drugi moduli uvozili
- [x] `dataSources(urls, overlays, optIn)`: objekt umjesto sedam pozicijskih parametara (`Overlays`)
- [x] `seo/pages.ts` (1045 → 71): `site.ts` (podaci, model stranice, adrese, JSON-LD), `markup.ts` (HTML pomoćnici),
  `aboutPages.ts`, `assetPages.ts`, `countryPages.ts`; ostali SEO moduli uvoze izravno iz temelja, pa nema kružnih
  uvoza kroz `pages.ts`
- [x] `app/useOverlay.ts`: plin, geotermalna i kapacitet učitavaju se istom kukom (stabilne funkcije značajki)
- [x] SEO testovi `assets`, `capacity`, `energyPages`, `markdown`, `transition` grade `current` na `SAMPLE_CURRENT`
  (`seo` i `topics` imaju drukčiju strukturu adresa pa ostaju svoji)
- **Dokaz da se ništa nije promijenilo:** snimka izlaza prije i poslije: 16 kombinacija stanja, teme i fontova za
  `dataLayers` + `dataSources` (1,1 MB JSON) i **svih 154 datoteke** koje prerender napiše za bogat skup podataka
  (stranice, Markdown, JSON API, sitemap, llms) — identično, bajt za bajt; isti popis izvoza
- **Regresija:** web 306 prolazi, 7 poznatih padova okvira, ugovor u redu, Prettier čist

### Faza 27 — dijeljenje traka i sitnice iz pregleda sučelja (koraci 4 i 5, 2026-11-15)

- [x] izbornik „Podijeli” na traci „Odakle dolazi struja” (CSV sata: izvori, uvoz, nepoznato, ukupno), vremeplovu
  (CSV: MW po izvoru za svaku godinu) i geotermalnoj traci (CSV lokacija s izvorima); poveznica = trenutni prikaz
  karte, citat s izvorom i datumom; bez slike (to su HTML/SVG prikazi, a karta ima svoju sliku u „Podijeli”)
- [x] `ChartShare`: slika i ugradnja nisu obavezne, izbornik se na trakama otvara prema gore (`placement="above"`)
- [x] `share/tables.ts` (+3 testa), testovi traka (+2, CI)
- [x] oblačić za elektrane vremeplova iz GEM-a (ime, izvor, snaga, godine rada) (+1 test)
- [x] legenda cijena: „Italija: cijena zone Sjever (IT-Nord)”
- [x] „O karti”: pitanje „Šalje li kartica ‚Kod mene’ moju lokaciju?” (zaokruženo na dvije decimale, samo Open-Meteo,
  ne sprema se), i u JSON-LD `FAQPage`
- **Nije napravljeno, s razlogom:** OG slike po stranici traže novu ovisnost za iscrtavanje PNG-a (npr. resvg); bez
  mreže ovdje se ne može instalirati ni provjeriti, a `package.json` bez ažuriranog `package-lock.json` srušio bi
  `npm ci` u CI-ju. Visina trake uživo na mobitelu: dok je pomičan i ograničen na pola zaslona; prijedlog „sažetak +
  više” tek nakon pogleda na previewu.
- **Regresija:** web 310 prolazi, 7 poznatih padova okvira, ugovor u redu, Prettier čist
- **Sljedeće:** 20-5 službeni udio OIE (Eurostat) na „Zelenoj tranziciji”, zatim 20-4 mjesečni izvještaj

## Faza 28 — službeni udio obnovljivih izvora (Eurostat) na „Zelenoj tranziciji” (20-5; plan 2026-11-15, korisnik: „može radi”)

**Cilj:** cilj NECP-a (42,5 % OIE u bruto konačnoj potrošnji energije 2030.) dosad je bio samo objašnjen, jer ga
pokazatelji za struju ne mjere. Eurostat objavljuje službenu vrijednost; stranica je pokazuje uz cilj, kroz godine
i u usporedbi sa susjedima.

**Izvor (provjereno 2026-11-15):** Eurostat, skup `nrg_ind_ren` (SHARES), API Statistics u JSON-stat 2.0:
`https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/nrg_ind_ren?format=JSON&lang=EN&unit=PC&…`.
Pokazatelji `REN` (ukupno), `REN_ELC` (struja), `REN_HEAT_CL` (grijanje i hlađenje), `REN_TRA` (promet); zemlje:
svih 8 iz opsega (RS, BA i ME kao ugovorne strane Energetske zajednice, katkad godinu kasnije: BA je u siječnju 2026.
imala podatke do 2023.) i `EU27_2020`. Godišnje, T+1 (podaci za 2024. objavljeni 18. 12. 2025.). Licenca: CC BY 4.0,
„izvor se mora navesti”; za prilagođeni izvod citira se poveznica skupa podataka. `value` je rijedak objekt s
ključevima od 0, `status` oznake (p, e, b…). Pravi odgovor API-ja ovdje nije dohvatljiv (mreža), pa je parser
napisan prema specifikaciji JSON-stat 2.0 i dokumentaciji Eurostata, prihvaća oba oblika (`value` kao objekt ili
niz), a nepoznat oblik odbija glasno (CI crven, ništa se ne objavi).

**Pristup:**
1. Pipeline `energymap/eurostat/renewables.py`: dohvat jednim upitom, općeniti čitač JSON-stat ćelija (koraci po
   `id`/`size`), dokument `eurostat/renewables.json` (godine, nizovi po zemlji i pokazatelju, oznake, `missing`,
   `contentHash`, Eurostatov `updated`). Validacija: HR mora imati sve pokazatelje i ≥ 10 godina; vrijednosti 0–200 %
   (struja može prijeći 100 %). Objava: nepromijenjen sadržaj se ne piše; dokument s ranijom zadnjom godinom od
   objavljenog odbija se (krnji odgovor), objavljeno ostaje.
2. CLI `energymap eurostat fetch|publish-r2|publish-dir`; workflow `eurostat-update` jednom mjesečno (prekidač
   `SCHEDULE_OSM`, kao ostali izvori koji trebaju samo R2) i u `web.yml` → `workflow_run`, da se stranice obnove.
3. Web `data/eurostat.ts` (zod shema + provjera duljina nizova + pomoćnici), prerender ga učitava kao neobavezan.
4. „Zelena tranzicija”: prva rečenica i odjeljak „Službeni udio obnovljivih izvora (Eurostat)”: HR kroz 10 godina
   (ukupno, struja, grijanje i hlađenje, promet, s oznakama p/e/b), razlika do cilja u postotnim bodovima (samo
   oduzimanje, bez projekcija), usporedba sa susjedima i EU za istu godinu (zemlja bez te godine: zadnja godina u
   zagradi), objašnjenje zašto se „struja” po Direktivi razlikuje od udjela u proizvodnji gore (normalizacija hidro i
   vjetra, nazivnik bruto konačna potrošnja struje), redak izvora s poveznicom. Tekst cilja: „bruto konačnoj
   potrošnji” (potvrđeno), bez godine plana (izvori ne slažu 2024./2025.). Stranica postoji i samo s Eurostatom.

**Alternative:** ručno upisane brojke u kod (zastarijevaju, krše „podaci s izvorom”); DBnomics kao posrednik
(još jedan izvor koji može pasti, licenca ista) — odbačeno.

**Rizici:** stvarni oblik odgovora drukčiji od specifikacije → prvi ručni run padne glasno; zato prvo ručno
pokretanje, pa prekidač. Eurostat ograničava upit na 50 kategorija; ovaj ih ima 14 (+ godine).

**Provjera:** pytest (parser, upit, nedostajuće zemlje, greška API-ja, promjena formata, objava, CLI), web testovi
stranice (CI za zod), regresija, Prettier, ruff.

### Faza 28 — napravljeno (2026-11-15)

- [x] pipeline: `energymap/eurostat/renewables.py` (općeniti čitač JSON-stat ćelija, dokument, validacija, objava
  bez prepisivanja nepromijenjenog i s odbijanjem krnjeg odgovora), CLI `energymap eurostat …`, workflow
  `eurostat-update.yml` (prekidač `SCHEDULE_OSM`, test pravila workflowa), `web.yml` gradi stranice nakon njega;
  `tests/test_eurostat.py` (+27: položaji ćelija, objekt i niz, upit, poravnanje godina, oznake, greška API-ja,
  8 promjena formata, jedinica, raspon, 7 slučajeva validacije, objava, CLI); ruff, mypy --strict čisti
- [x] web: `data/eurostat.ts` (shema, provjera duljina, `shareAt`, `latestShare`) + fixture s izmišljenim
  brojkama (+4 testa); `SiteData.renewables`, prerender ga učitava kao neobavezan; „Zelena tranzicija”: prva
  rečenica, odjeljci „Službeni udio obnovljivih izvora (Eurostat)” i „Usporedba sa susjedima i EU-om”, razlika do
  cilja (`counted` s množinom za decimale: „8,4 postotna boda”, „1,1 postotni bod”; premješten u `markup.ts`),
  cilj „bruto konačnoj potrošnji”, metodologija, JSON-LD (`variableMeasured`, `isBasedOn`), opis, `llms.txt`
  (+7 testova)
- [x] regresija: web 321 prolazi (+11), 7 poznatih padova okvira; ugovor pipeline → web proširen dokumentom
  Eurostata i u redu; Prettier čist, `tsc` bez novih grešaka; pipeline: izvorni testovi 156 prolaze, ostali padovi
  su poznata ograničenja okvira (osmium/shapely)
- [x] README (Faza 28, licence), `infra/README.md` (prekidač)
- **Prvo pokretanje (ti):** Actions → `eurostat-update` → Run workflow. Ako je zelen, stranica se sama ponovno
  izgradi; ako padne, poruka kaže što je u odgovoru drukčije.
- **Sljedeće:** 20-4 mjesečni izvještaj (Faza 29)

## Faza 29 — mjesečni izvještaj (20-4; plan 2026-11-15, korisnik: „može, radi”: 24 mjeseca, feed da)

**Cilj:** za svaki završeni mjesec stranica s trajnom adresom koja se može citirati („Struja u Hrvatskoj i regiji:
listopad 2026.”), samo iz podataka koje stranica već objavljuje; ništa novo u pipelineu.

**Pristup:**
1. `seo/report.ts`: `/izvjestaji/2026-10/` i `/en/reports/2026-10/` za zadnja 24 potpuna mjeseca (pokrivenost kao
   `COMPLETE_COVERAGE`), te popis `/izvjestaji/` i `/en/reports/`.
2. Sadržaj iz ENTSO-E mjesečnih zbrojeva: proizvodnja Hrvatske po izvoru (MWh i udio), udio obnovljivih, CO₂
   intenzitet, potrošnja gdje je ima; usporedba s prethodnim mjesecom i istim mjesecom lani (samo razlike, bez
   projekcija); tablica regije za taj mjesec (udio obnovljivih, CO₂ intenzitet); HEP-ovo izdanje ako je izašlo u
   tom mjesecu; zadnji službeni godišnji udio (Eurostat) kao kontekst; poveznice na „Zelenu tranziciju” i
   proizvodnju.
3. Prva rečenica za citiranje: „U listopadu 2026. obnovljivi izvori dali su X % proizvodnje struje u Hrvatskoj
   (rujan: Y %, listopad 2025.: Z %), uz CO₂ intenzitet od oko N g/kWh.”
4. JSON-LD `Dataset` s `temporalCoverage`, Atom feed (unos za svaki novi mjesec), sitemap, `llms.txt`, Markdown,
   citat (postoji za sve stranice).

**Alternative:** jedna stranica „zadnji mjesec” (bez trajne adrese za citiranje, odbačeno); e-mail bilten (traži
servis za slanje i popis adresa, izvan „static-first”; može kasnije preko feeda).

**Otvoreno za korisnika:** koliko mjeseci unatrag (prijedlog 24; od 2015. bilo bi oko 130 stranica po jeziku) i
unos u feed (prijedlog: da).

**Provjera:** testovi stranica na izmišljenim brojkama, bez siročadi, Markdown, regresija.

### Faza 29 — napravljeno (2026-11-15)

- [x] `seo/report.ts` + `seo/reportCopy.ts`: popis `/izvjestaji/` (`/en/reports/`) i izvještaj za svaki od zadnja
  24 potpuna mjeseca (`/izvjestaji/2026-09/`): rečenica za citiranje (udio obnovljivih prema prethodnom mjesecu i
  istom mjesecu lani, CO₂ intenzitet), ukupna proizvodnja i potrošnja, tablica izvora za tri mjeseca, regija
  (samo zemlje s potpunim mjesecom), HEP-ovo izdanje objavljeno u tom mjesecu, metodologija, prethodni/sljedeći;
  JSON-LD `Dataset` s `temporalCoverage`; mjeseci u hrvatskom nominativu i lokativu
- [x] Eurostatov godišnji udio samo na popisu (mijenja se jednom godišnje; izvještaji ostaju kakvi su bili)
- [x] `energyPages.periodRows` (godine i mjeseci; `yearRows` je omotač), `largestSource` izvezen;
  `RES_TARGET_2030` premješten u `data/eurostat.ts`
- [x] feed: `atomFeed` prima i tuđe unose s vlastitim datumom (`FeedEntry`); tri najnovija izvještaja, datirana
  danom zadnje promjene sadržaja iz SEO manifesta; feed postoji i bez izvještaja o promjenama
- [x] poveznice: početna, „Zelena tranzicija” (zadnji izvještaj + popis), `llms.txt`
- [x] testovi `seo/report.test.ts` (+9, izmišljene brojke) · regresija: web 330 prolazi (+9), 7 poznatih padova
  okvira, ugovor u redu, Prettier čist, `tsc` bez novih grešaka; postojeći testovi feeda prolaze bez izmjena

## Energetika izvan struje (2026-11-15, korisnik: „idemo redom što možemo, sve ostalo za kasnije i zapišimo”)

Iz Geminijeva popisa, po vrijednosti i dostupnosti otvorenih podataka. Načelo kao dosad: samo stvarni podaci s
izvorom; što se ne može provjeriti, ne radi se napamet.

### Faza 30 — plin uživo: tokovi na granicama, LNG Krk, Okoli

- [x] **Korak 1 (2026-11-15): pregled točaka.** ENTSOG ne daje koordinate, a nazive i ključeve točaka na granicama
  odavde se ne može provjeriti (nema mreže). `energymap gas points` (`gas/points.py`) ispisuje sve smjerove točaka
  operatora u opsegu, polja koja platforma stvarno vraća i zadnji dnevni tok na granicama (ITP/VIP), LNG-u i
  skladištima; radni tok `gas-points.yml` (samo ručno) stavlja tablicu u sažetak posla, a `points.json` u
  artefakte. Ništa ne objavljuje. Testovi `test_gas_points.py` (+4).
- [x] **Korak 2 (čeka korak 1):** ti pokreneš `gas-points` i pošalješ `points.json` (ili sažetak). Zatim:
  ručni popis točaka s koordinatama i parom zemalja (ključ = ENTSOG `pointKey`), dnevni tokovi u postojeći
  `gas-daily`, strelice plina na karti kao kod struje (neto tok po granici), krug na Krku (LNG), stranica „Plin u
  Hrvatskoj: LNG Krk, skladište, tokovi”.
  - Pregled 2026-12-05: gotovo: `gas-points` 2026-11-27, Faze 44/45, strelice #48.
- [x] **Korak 3 (čeka odluku):** punjenost Okolija iz GIE AGSI+. Treba API ključ (registracija na agsi.gie.eu) i
  provjera uvjeta korištenja; ključ ide u tajne repozitorija.
  - Pregled 2026-12-05: zastarjelo: Okoli ima popunjenost iz AGSI-ja (44-2).

### Za kasnije (zapisano, redom)

| # | Što | Zašto ne sada | Što treba |
|---|---|---|---|
| 2 | CO₂ po postrojenju (godišnje verificirane emisije, EU ETS / EEA registar industrijskih emisija) | oblik i polja datoteka odavde se ne mogu provjeriti; za BA, RS, ME službenih podataka po postrojenju vjerojatno nema | jedno preuzimanje datoteke za pregled; odluka smiju li GEM-ove procjene popuniti BA/RS/ME (jasno označene) ili ostaje praznina. Bez animacije dima (simulacija); izmjerena kvaliteta zraka i smjer vjetra mogu |
| 3 | Vodik (Dolina vodika Sjeverni Jadran, Cres, pilot-projekti) | velik dio su najave, malo stvarnih postrojenja | ručni popis s izvorom uz svaki zapis, kao geotermalni (`overrides/hydrogen.yaml`), faze projekta; sloj i stranica |
| 4 | Toplinarstvo i kogeneracija | pokrivenost OSM oznaka (`plant:output:hot_water`, `steam`) za HR nije poznata | oznaka „daje i toplinu” i toplinska snaga na elektranama; veza s geotermalnom kaskadom; mreže nisu otvoreni podaci |
| 5 | Nafta: rafinerija Rijeka, JANAF-ovi terminali | — (izvedivo iz OSM-a) | točke iz OSM-a (`industrial=refinery`, terminali), godišnji protok iz JANAF-ovih izvještaja ručno s izvorom; protoka uživo nema |
| 6 | Energetske zajednice | malo podataka, popisi razbacani | ručni popis s izvorima kad ih bude više |
| 7 | Biomasa i bioplin (bolja pokrivenost) | HROTE-ov popis: uvjeti ponovne upotrebe nepoznati | provjera uvjeta; dopuna postojećeg sloja elektrana, ne novi sloj |

## Faza 31 — temeljita provjera (5 podagenata, 2026-11-15) i ispravci redom

Korisnik: „kreni temeljito sa subagentima u provjeru svega, provjeri temeljito i UX”, pa „nastavi sa
subagentima”. Pet neovisnih pregleda (pipeline i workflowi; podaci i SEO stranice; logika karte; UX i
pristupačnost aplikacije; statične stranice u pravom pregledniku na 390 i 1280 px, svijetlo i tamno). Oko 110
nalaza; ovdje su grupirani po težini, a radi se redom. Svaki nalaz se prije ispravka provjeri.

**Serija 1 — pokvareno u produkciji / krivi podaci (P0)**
- [x] 1.1 CSP `style-src 'self'` blokira ugrađeni `<style>` svih statičnih stranica i 404 (PROVJERENO) te
  `style=""` u `index.html` → hash stila u CSP-u, `noscript` bez inline stila
- [x] 1.2 statične stranice na mobitelu: `dl` (trafostanica, API) gura vrijednosti izvan ekrana; tablice bez
  vlastitog omotača za klizanje; broj i jedinica se lome (`\u00a0`); kontrast poveznica i sivog teksta na pozadini
- [x] 1.3 stranica zemlje: broj elektrana uključuje planirane uz „u pogonu”; „u 1 elektrana”, „across 1 power plants”
- [x] 1.4 aplikacija: izbornici (Preuzmi bazu, Podijeli, dijeljenje grafova) odrezani unutar donjeg spremnika →
  Popover API (top layer, Escape i klik izvan)
- [x] 1.5 mobitel: trake u donjem spremniku prekrivaju otvoren „Filtri i pregled”; trake bez gumba za zatvaranje

Serija 1 napravljeno (2026-11-15):
- 1.1 `seo/style.ts` (stil statičnih stranica na jednom mjestu), `vite/securityHeaders.ts` dodaje njegov SHA-256
  u `style-src`; test renderira sve stranice i 404 i provjerava da je hash točno taj i da nema `style=""`;
  `index.html` bez inline stila (`.no-script` u tokens.css); maknut zastarjeli `interest-cohort`
- 1.2 tablice u `.scroll` omotaču (`role="region"`, fokusabilan, ime po stupcima); `dl` u jednom stupcu na
  mobitelu; `td.num` bez lomljenja; kontrast `--muted #56616b`, `--accent #1a6680`; poravnanje zaglavlja,
  FAQ razmaci, citat, `pre` 14 px. Nevezivi razmak u `i18n.power/energy` isproban pa vraćen (mijenja desetke
  testova komponenti koje se ovdje ne mogu pokrenuti); isti učinak u tablicama daje CSS. Provjereno ponovnim
  renderiranjem 28 stranica: nijedna stranica ni kartica više ne klizi bočno
- 1.3 `operatingPlants` u sažetku; rečenice „Elektrane u pogonu zabilježene na karti: N”, početna „Elektrane u pogonu”
- 1.4 `share/PopoverMenu.tsx` (Popover API, `placeMenu` s testom): preuzimanje, dijeljenje karte i grafova;
  gumbi imaju ime i na mobitelu; e2e lokatori na gumbe. Provjereno u Chromiumu na replici s pravim CSS-om:
  izbornici cijeli, klikabilni, Escape zatvara (računalo, mobitel, položeni mobitel)
- 1.5 listovi na mobitelu `z-index: 4` (listovi 49/49 vidljivih redaka, prije 41 px); traka uživo ima ✕
  („Isključi tokove uživo”); gumbi traka 44 px na dodirnim ekranima

**Serija 2 — cjelovitost podataka u pipelineu (P1)**
- [x] 2.1 HEP povijest: dedup samo susjednih jednakih snimki (A→B→A gubi zadnju)
- [x] 2.2 HEP „nepromijenjeno” mora uključiti `dataVersion` i `dataDate`
- [x] 2.3 Eurostat: odbiti odgovor koji gubi objavljene zemlje/pokazatelje ili im zadnju godinu
- [~] 2.4 ENTSO-E spajanje: ne zamijeniti dan podacima s manje tehnologija
- [x] 2.5 `web.yml` concurrency: neuspjeli ili preskočeni `workflow_run` otkazuje deploy s maina
- [x] 2.6 OSM objava bez `DATA_BASE_URL` nema zaštitu od pada broja objekata
- [x] 2.7 sitnije: keepalive samo uz `SCHEDULE_OSM`; `gas --days` bez granica; NaN tokovi; pregled plinskih točaka
  pada na prvoj grešci; provjera konfiguracije u eurostat/geothermal/emodnet/gem workflowima; README infra

Serija 2 napravljeno (2026-11-15):
- 2.1 `build_history` sažima samo uzastopne snimke istog sadržaja (A → B → A ostaje tri koraka), test
- 2.2 HEP je „nepromijenjen” tek kad se slažu sadržaj, `dataVersion`, `dataDate` i područja; novo izdanje s
  istim brojkama se objavljuje (datum „stanje” se pomiče), povijest ostaje na prvoj pojavi sadržaja; test
- 2.3 Eurostat: `losses()` uspoređuje svaku objavljenu zemlju i pokazatelj; gubitak ili starija zadnja godina
  odbija se osim uz `--allow-drop` (CLI, korak objave); test (samo HR, nestali SI REN_ELC 2024)
- 2.4 **ostavljeno namjerno**: dan s istom pokrivenošću i manje tehnologija zamjenjuje se jer to traži
  postojeći test („a revised day drops technologies that disappeared”: ENTSO-E ispravlja pogrešnu tehnologiju);
  gubitak je trajan samo ako tehnologija izostane svih 7 dana osvježavanja. Ako se pokaže u praksi, pravilo:
  zamjena samo uz jednak ili veći broj tehnologija
- 2.5 `web.yml`: neuspjelo/preskočeno `workflow_run` pokretanje ima svoju grupu (`…-idle`) i preskače provjere,
  pa ne prekida objavu i ne troši 20 min; testovi pravila
- 2.6 `osm-build`: objava traži `DATA_BASE_URL` (provjera prije builda)
- 2.7 keepalive radi uz bilo koji prekidač (test pravila prilagođen); `gas fetch --days` 1–60; `NaN`/beskonačno
  u ENTSOG-u nije tok; pregled plinskih točaka bilježi grešku po točki i nastavlja, prazan odgovor je greška,
  provjera jedinice; provjera R2 tajni u eurostat/geothermal/emodnet/gem workflowima; `infra/README.md`
  (prekidači, keepalive, bucket, ponovna izgradnja stranice)

**Serija 3 — točnost statičnih stranica (P1/P2)**
- [x] 3.1 puni zapisi za stranice objekata (17-11) se u produkciji nikad ne učitaju
- [x] 3.2 sve stranice datirane tjednim OSM izdanjem → datum po izvoru (energija, live, HEP, Eurostat)
- [x] 3.3 izvještaji: zadržati sve mjesece (obećana trajna adresa); navigacija izvan hasha stranice
- [x] 3.4 prazna rečenica bez potrošnje; „nedostaje 0 postotnih bodova”; poveznice na stranice koje se ne grade;
  feed (naslov, autodiscovery); „od 2015.”; poredak elektrana s planiranima; krivi naslovi stupaca u tablici
  proizvodnje; „2026..”; ISO datumi u tekstu; „od 302 trafostanica”; `date()` bez vremenske zone

Serija 3 napravljeno (2026-11-15):
- 3.1 prerender učitava `plants` i `substations` NDJSON preuzimanja (gzip ili već raspakirano) i iz njih zapise
  samo za objekte koji dobivaju stranicu (`loadRecords`, `loadGzipText` s testom); nedostaje li preuzimanje,
  build pada. Poredak elektrana tada broji samo one u pogonu („Najveća hidroelektrana u pogonu u Hrvatskoj …
  (od N u pogonu s upisanom snagom)”; prvo mjesto bez „1.”, planirana elektrana se ne rangira); test
- 3.2 `SiteData.energyUpdatedAt` i `builtAt`: stranice proizvodnje i izvještaji nose datum ENTSO-E pokazivača,
  cijene `live.generatedAt`, kapaciteti `publishedAt`, geotermalna svoj dokument, „Zelena tranzicija” najnoviji
  od svojih izvora (`latestDate`); promijenjena stranica u sitemapu dobiva dan builda, ne dan OSM izdanja; testovi
- 3.3 izvještaji od `REPORTS_FROM = "2024-11"` zauvijek (pri pokretanju točno 24, zatim rastu); prethodni i
  sljedeći u `page.nav`, izvan hasha stranice (test: dolazak listopada ne mijenja hash rujna i kolovoza)
- 3.4 rečenica o potrošnji samo kad je ima; prava prva godina umjesto „od 2015.”; razlika do cilja iz
  prikazanog udjela (42,47 → „dosegnut”); poveznice na pregled proizvodnje i cijene samo kad se grade, bez prazne
  sekcije (`hasGenerationOverview`, `hasPrices`); stupci „Izvor / Udio” u tablici po izvorima; feed: naslov
  „Novo na karti”, `hasFeed` za autodiscovery, API stranicu i llms.txt; „2026..” (geotermalna, `capSource`);
  mjeseci i datumi umjesto ISO u „Zelenoj tranziciji”; „od 302 trafostanice” (`stationsOf`);
  `i18n.date` u zagrebačkom vremenu; „Bosnia and Herzegovina”; navigacija „Glavna navigacija”; „provided”
- preostali P2 iz pregleda SEO-a prebačeni u 5.3: IndexNow samo promijenjene stranice, izmišljena adresa na API
  stranici, `checkedLive`/`checkedTimeline` u prerenderu, prazne tablice zemlje bez podataka, opis i varijable
  „Zelene tranzicije” samo za prikazane odjeljke, broj elektrana bez godine uključuje fosilne, `th scope`

**Serija 4 — aplikacija (P1/P2)** — napravljeno u Fazi 56 (PR #16–#18, 2026-11-25/26)
- [x] 4.1 svaki pomak karte ponovno gradi cijeli stil (novi `Set` objekti iz URL-a)
- [x] 4.2 zasluge (attribution) zamrznute pri stvaranju karte: ENTSOG se ne pojavi, jezik se ne mijenja
- [x] 4.3 nema korijenske granice greške; „Pokušaj ponovno” ne može oporaviti neuspjelo učitavanje MapLibre dijela
- [x] 4.4 detalji objekta „Učitavanje…” + „izvan prikaza” bez kraja; fokus; Back izlazi sa stranice;
  `flyTo` ignorira smanjeno kretanje; `er=` ruši analitiku; uvod (predaja, ponovni povratak, dodir)

**Serija 5 — UX i pristupačnost (P1/P2), dio traži tvoju odluku**
- [x] 5.1 kontrast tokena; aktivni čipovi; dodirne mete 44 px; 16 px polja (iOS); legenda na mobitelu i u
  ugradnji; raspored 721–1000 px; gusta traka uživo; imena gumba na mobitelu; MapLibre na hrvatskom;
  „Vi” umjesto „ti”; nazivlje; velika slova u grupama; prazna stanja; prečaci koji se mogu isključiti; h1
- [x] 5.2 boje slojeva za daltoniste (380 kV crvena / 220 kV zelena, plin~biomasa) — **odluka:** zadržati
  OpenInfraMap konvenciju ili jednobojna skala za napone → zadržana konvencija, svjetlina i zasićenje (#133, 2026-12-16)
- [x] 5.3 statične stranice: poravnanje, mrvice, citat, FAQ razmaci, API oznake, 404, oznaka navigacije

## Raspored ažuriranja

| Izvor | Učestalost | Način |
|---|---|---|
| OSM | Tjedno | Automatski (cron) |
| HEP ODS kapaciteti (Faza 15) | U verzijama (provjera svaki dan) | Automatski, `hep-daily` (prekidač `SCHEDULE_HEP`) |
| Eurostat, službeni udio OIE (Faza 28) | Godišnje (provjera mjesečno) | Automatski, `eurostat-update` (prekidač `SCHEDULE_OSM`) |
| ENTSO-E kapaciteti (A68) | Godišnje (provjera mjesečno) | Automatski, `capacity-monthly` (prekidač `SCHEDULE_ENTSOE`) |
| ENTSO-E tokovi (faza 6) | Po satu/dnevno | Automatski |
| GEM | Kad izađe novo izdanje (nekoliko puta godišnje) | Poluautomatski: preuzmi → pipeline → pregled diffa |
| TYNDP / PCI / planovi TSO-a | Kvartalno ili pri objavi | Ručni pregled + `overrides` |

---

## Otvorene odluke
1. ~~Uključujemo li Italiju?~~ ✅ **Da** (2026-09-16). Pretpostavka: cijela Italija.
6. ~~Austrija?~~ ✅ **Da** (2026-09-16). Cijela Austrija; važna zbog tranzita i crpnih hidroelektrana.
2. ~~Je li projekt komercijalan?~~ ✅ **Nekomercijalan** (2026-09-16): stranica je besplatna, bez oglasa, plaćenih paketa i komercijalnih klijenata. Time su dopušteni besplatni MapTiler plan i CC BY-NC podaci (uz atribuciju). **Ako se išta od toga promijeni, ova odluka se mora ponovno otvoriti.**
3. ~~Hosting~~ ✅ **Cloudflare Pages + R2** (2026-09-16). Domena još otvorena: do tada `*.pages.dev` i R2 javni URL.
4. ~~Jezik sučelja~~ ✅ **HR + EN** (2026-09-16)
5. ~~Koji slojevi iz "Proširenja" ulaze u prvu verziju?~~ ✅ **A (tokovi/proizvodnja/potrošnja), F (plin), I (Jadran)** (2026-09-16)

## Verifikacija plana (dry-run)
- Korisnik otvori stranicu → preuzme se samo HTML/JS + pločice za vidljivo područje (HTTP Range),
  pa je stranica brza i bez servera koji može pasti.
- Novi OSM podaci stignu → cron pokrene pipeline → validacija prođe → nove PMTiles se objave
  pod novim imenom → web pokazuje na novu verziju. Ako validacija padne → ništa se ne objavi,
  stara verzija ostaje, dobijemo obavijest.
- Isti objekt u OSM-u i GEM-u → konflacija ga spoji u jedan zapis s oba izvora u `provenance`;
  ako je dvojbeno → ide na ručni pregled umjesto krivog spajanja.

## Faza 43 — Kuća: poveznice s Edukacije i gradova, moderniji crtež — KOD GOTOV 2026-11-18
Zahtjev korisnika 2026-11-18: „dodaj poveznicu na kuću u edukaciju i dodaj na karticu u registrima gradova”;
„nisi mogao malo ljepšu, moderniju napraviti?”.
- [x] 43-1 Adresa koja otvara kuću: `?l=lines,solar&v=…&sun=lat,lng` (`askedSunPoint` u `state/url.ts`). Čita se
  jednom pri otvaranju, kao `?pic=`; točka na karti je trenutak, ne pogled, pa se ne upisuje natrag u adresu.
- [x] 43-2 Vrata `homeDoor` (primjer: Zagreb) na Edukaciji ispod sunčanih rečenica i na `/gradovi/`; na stranici
  pojedinog grada poveznica koja otvara kuću na koordinatama tog grada.
- [x] 43-3 Crtež: čvorovi u krugovima (paneli, kuća, baterija, mreža) spojeni vodovima koji se uvijek vide;
  prsten kuće pokazuje iz čega je struja u tom satu, prsten baterije napunjenost, prsten panela snagu prema
  vrhuncu dana; pozadina se s danom i noći mijenja (sunčev sjaj, mjesec i zvijezde). Brojke i `aria-label` isti.
  Razmotreno i odbačeno: fotorealistična kuća (teško čitljiva na 300 px, ne prati teme).
- Provjera: jedinični testovi (url, vrata, HomeFlow), e2e `solar.spec.ts` (i otvaranje preko `?sun=`),
  `story.spec.ts`, snimka zaslona danju i noću, pa uživo.

## Faza 44 — Plin: ulazne točke, slika za dijeljenje, edukacija — POTVRĐENO 2026-11-19 („može, kreni tim redoslijedom”); 44-1 i 44-2 KOD GOTOV
Povod: korisnik zalijepio Geminijev prijedlog (plinovodi, interkonekcije, LNG, skladišta, ENTSOG, „Prirodni plin
u šest crtica”, tri slike za dijeljenje). Već postoji: proizvodnja plina po zemlji (ENTSOG), skladišta s
popunjenošću i 30 dana povijesti (GIE AGSI), popunjenost na slici dana, zalihe prema lani u izvještaju,
morski cjevovodi (EMODnet), izviđanje ENTSOG točaka (`gas/points.py`).
- [x] 44-1 Edukacija „Prirodni plin u šest rečenica”: tekst iznova, svaka tvrdnja s izvorom (ne Geminijeve
  brojke i ne prognoze kao činjenice). Brojke iz Godišnjeg izvješća HERA-e za 2024. (pročitano iz PDF-a:
  ulaz 38.774 GWh; UPP 69,1 %, proizvodnja 16,0 %, skladište 12,4 %, interkonekcije 2,5 %; izlaz na
  interkonekcijama 25,5 %, u PSP Okoli 10,3 %; kupcima 24.592 GWh, kućanstvima 6.160 GWh; Okoli 4.772 GWh).
  Biometan: 26 mlrd. m³ (stranica EK), ne 35. Dvije tvrdnje bez pročitanog primarnog dokumenta: „otprilike
  10 kWh po m³” i pravilo EU-a o 90 % (stranica Vijeća odbila dohvat; dva službena priopćenja u pretrazi
  slažu se). Izostavljeno: brzina plinskih elektrana (izvor nije pročitan). Test drži iste brojke u oba jezika.
- [x] 44-2 Slika za dijeljenje „Zalihe plina”: popunjenost, količina, promjena u 7 dana (podaci već postoje).
  `share/gasCard.ts`, četvrta vrsta slike u dijalogu, `?pic=gas` otvara je (kartica na Edukaciji). Zemlja s
  više skladišta zbraja se samo za dan koji su sva prijavila. U AGSI-ju za HR postoji samo Okoli; RS nema.
- [x] 44-3 (KOD GOTOV 2026-11-19: traka uz sloj plina i slika `?pic=gasflow`, samo HR; oznake točaka na
  karti i ostale zemlje ostaju otvorene) Tokovi na ulaznim točkama (ENTSOG: interkonekcije, LNG, skladište, proizvodnja) po plinskom danu →
  traka „Odakle je plin ušao” + slika. Otvoreno: koordinate točaka (ENTSOG ih nema) i smiju li se udjeli
  zvati „pokriva potrebe” (ulaz ≠ potrošnja; dio plina ide u tranzit i skladište).
  **Plan 44-3 (2026-11-19, „može, nastavi s korakom 3”).** Nalaz na živom API-ju: jedan upit
  `operationalData?operatorKey=HR-TSO-0001` (Plinacro) daje cijelu dnevnu bilancu: ulaz LNG, proizvodnja,
  skladište, Rogatec, Dravaszerdahely; izlaz Rogatec, Dravaszerdahely, skladište i „Final Consumers and
  Distribution (HR)” (isporuka kupcima i distribuciji, dakle dnevna potrošnja preko transportnog sustava).
  Podatak je „Provisional”, objavljen navečer dan poslije plinskog dana. Filtar `tSOCountry` na
  `operationalData` ne radi (vraća cijelu Europu).
  - Cilj: traka „Plin u Hrvatskoj: što je ušlo i kamo je otišlo” uz sloj plina i slika za dijeljenje
    „Odakle je plin ušao”. Riječi govore o ulazu u transportni sustav, ne o „pokrivanju potreba”.
  - Pristup: `gas/flows.py` → `live/gasflows.json` (30 plinskih dana, po točki i smjeru, kWh/d, oznaka
    privremeno/potvrđeno); vlastiti posao u `gas-daily` (ne ovisi o proizvodnji ni o skladištima). Web:
    `data/gasFlows.ts` (zod), `GasFlowBar`, peta vrsta slike (`?pic=gasflow`).
  - Razmotreno i odbačeno: sve zemlje odjednom (zemlje s više operatora traže zbrajanje bez dvostrukog
    brojanja unutarnjih točaka; prvo HR, ostale kad se provjeri svaka); oznake točaka na karti (ENTSOG nema
    koordinate; ostaje otvoreno, traka i slika ih ne trebaju).
  - Rizici: promjena odgovora API-ja (validacija jedinice i oblika; neuspjeh ostavlja staru objavu); dan
    koji nisu prijavile sve točke (uzima se zadnji dan koji su prijavile sve).
  - Provjera: pytest s lažnim API-jem, vitest, e2e, pa ručno pokretanje posla i pregled uživo.
- [x] 44-4 Plinovodi na kopnu (7C) — objavljeno buildom 20261123T134649Z (5.080 dionica), provjereno na karti
  uživo 2026-11-25 (Sisak: plin, 500 mm, 43 km, Plinacro, izvor OSM).: OSM `man_made=pipeline` odmah; GEM tracker traži preuzimanje korisnika.
  **Plan 44-4 (2026-11-19, „može, kreni na korak 4 i dodaj skok potrošnje”).**
  - Cilj: plinovodi i naftovodi na kopnu u postojećem sloju `pipelines` (isti zapis kao EMODnet-ovi morski).
  - Pristup: par `man_made=pipeline` (s prefiksima životnog ciklusa) ide u postojeći prolaz predfiltra
    „extraction” (bez novog čitanja izvora od 2 GB po zemlji); `tags.pipeline` čita `substance` (stari ključ
    `type`); zadržavaju se samo plin i nafta, a voda, kanalizacija, toplovod i cijevi bez oznake tvari se
    izostavljaju i broje. Samo putovi (way); promjer iz mm u inče; duljina se računa iz geometrije.
    Cijev koja cijela leži na moru ostaje EMODnetu (izvan svih zemalja → izvan dosega).
  - Razmotreno: zaseban prolaz predfiltra (odbijeno: još jedno čitanje svake zemlje); GEM tracker (traži
    preuzimanje vlasnika; ostaje za poslije); položaji graničnih točaka iz presjeka cijevi i granice
    (tek kad se vidi što OSM stvarno ima).
  - Rizici: glavni arhiv pločica raste (cjevovodi su u `grid.pmtiles`); OSM ponegdje ima i lokalne plinske
    cijevi; morski dio cijevi koja izlazi na kopno može se preklopiti s EMODnetom. Provjera na prvom
    stvarnom buildu: broj zapisa po zemlji i veličina arhiva.
  - Provjera: pytest (tags, extract na fixtureu), web testovi naziva, zatim stvarni build u Actions.
  **Skok potrošnje:** isporuka kupcima i distribuciji (ENTSOG, točka FNC) prema prosjeku prethodnih sedam
  plinskih dana, kao rečenica u traci i kao slika `?pic=gasuse`; bez praga i bez riječi „alarm”.
  **Gotovo i uživo provjereno 2026-11-19** (71,9 GWh za 17. 11., −13 % prema prosjeku 82,4 GWh).
  **Stanje 44-4 (2026-11-19):** kod je u `main` (`11eedb8`, `6297bc6`, `b038a6a`). Probni build bez objave
  (run 44516063339): 7.765 dionica iz OSM-a, 21.544 km (AT 6.372, HU 5.226, IT 4.802, HR 2.325, RS 425,
  SI 311, BA 4, ME 0 km); HR: Plinacro 1.301 km, JANAF 610 km; izostavljeno oko 12.200 cijevi koje nisu
  plin ni nafta; `grid.pmtiles` 53,1 → 61,2 MB. Vlasnik: „izbaci kratke komade ispod 50 m” →
  `config.PIPELINE_MIN_LENGTH_M`, brojač `pipeline_too_short` (u probnom buildu 2.648 dionica, 35 km).
  **Nije objavljeno:** build s objavom pao je više puta na dohvatu Geofabrikova indeksa s GitHubova
  poslužitelja („Network is unreachable”); objavljeni build je i dalje 20261117T232934Z. Stavka se
  označava tek kad build prođe i plinovodi se provjere na karti.
  Poznato i neriješeno: u Austriji su ucrtane i distribucijske mreže, drugdje uglavnom transport; OSM
  nema cijelu mrežu ni u jednoj zemlji (HR: Plinacro oko polovice stvarne duljine).
- Ne predlažem bez podataka: „alarm” skoka potrošnje (ENTSOG ne objavljuje potrošnju zemlje kao jednu brojku;
  prvo provjeriti što se može izvesti iz izlaza prema distribuciji).

## Faza 45 — Plin: dijagram toka, „Put plina”, točke na karti, susjedi — POTVRĐENO 2026-11-19 („oboje, kreni tim redoslijedom”)

Cilj: spojiti brojke o plinu s kartom i dati im sliku koja se pamti. „Gdje se pumpa” znači oboje: crpljenje
iz polja i tlačenje u kompresorskim stanicama.

- [x] 45-1 Dijagram toka (Sankey) u traci plina, s klizačem i reprodukcijom dana koje podaci imaju.
  - Pristup: ulazi lijevo, izlazi desno, transportni sustav kao deblo u sredini; debljina vrpce = GWh.
    Vrpce idu od ulaza do debla i od debla do izlaza, nikad od ulaza do izlaza (ENTSOG mjeri točke, ne
    put plina). Mjerilo, redoslijed točaka i prostor svake točke su od cijelog razdoblja, pa dijagram
    stoji mirno dok se dani vrte. Popisi su natpisi dijagrama (HTML, čitaju se čitaču zaslona); SVG je
    rastegnut po širini, pa radi i na mobitelu.
  - Razmotreno: animirane strelice duž plinovoda (odbijeno: tok po cijevi nitko ne objavljuje);
    biblioteka za Sankey (odbijeno: dvije strane i deblo su tridesetak redaka geometrije).
  - Datoteke: `web/src/panels/gasSankey.ts` (novo), `GasFlowBar.tsx`, `.module.css`,
    `data/gasFlows.ts` (`balances`), i18n, testovi (`GasFlowBar.test.tsx`, `e2e/gas.spec.ts`).
  - Izvan opsega: dijagram kao slika za dijeljenje (postojeća slika `?pic=gasflow` ostaje).
  - Poznato: traka je na mobitelu visoka i pomiče se unutar sebe.
- [x] 45-2 „Put plina: od bušotine do štednjaka”, odjeljak u kutku za učenje (ne zasebna stranica): šest
  postaja (crpljenje, LNG, tlačenje, skladište, redukcija tlaka i miris, kraj puta), popis izvora i dvoja
  vrata na kartu (bušotine oko Molva, sjeverni Jadran). Izvori pročitani 2026-11-19: HERA 2024, INA (dvije
  objave), LNG Hrvatska (dvije objave), Plinacro (id=902, 162, 164).
  - Izostavljeno jer se izvori ne slažu ili nisu aktualni: broj platformi (18 ili 19), popis kopnenih
    polja iz studije 2015., kapacitet kompresorske stanice (200.000 ili 201.000 m3/h), duljina sustava
    (HERA 2.544 km, Plinacro 2.603 km), opis MRS-a iz mrežnih pravila 2014.
  - Stranice INA-e i LNG Hrvatske čitane su kroz alat za dohvat (bez provjere sirovog teksta).
  - Kompresorska stanica: „u radu od prosinca 2019.” (Plinacro id=902); Plinacrova povijest kaže 2020.
  - Vrata „Sjeverni Jadran”: OSM u Hrvatskoj ima jednu platformu; ostale se na karti ne vide.
- [x] 45-3 Točke sustava na karti s krugom veličine dnevnog toka (kod gotov 2026-11-19). ENTSOG daje
  samo koordinate svoje sheme (`tpMapX`, `tpMapY`), pa su položaji iz OpenStreetMapa, ručno pročitani iz
  cjevovoda probnog builda: LNG Omišalj (way/1042656312), Rogatec (way/854206570), Dravaszerdahely
  (way/848938794); svaka točka u `live/gasflows.json` nosi `place` s izvorom. Krug prati dan na klizaču.
  Izvan opsega: proizvodnja i potrošači (zbroj po zemlji, nemaju jedno mjesto), skladište (već ima svoj
  krug iz AGSI-ja), kompresorska stanica Velika Ludina (nema toka u ENTSOG-u ni objekta u OSM-u).
- [x] 45-4 (2026-11-19) Tokovi za Sloveniju (Plinovodi) i Mađarsku (FGSZ); traka dobiva izbor zemlje. Dvije
  točke iste vrste na istoj strani (mađarska skladišta, distribucija i izravni kupci) nose i ime s platforme.
  Na karti krug imaju samo točke s položajem (Krk, Rogatec, Dravaszerdahely); ostale točke SI i HU nemaju.

## Faza 46 — Sunčana struja po stanovniku (kWh), za dijeljenje i na stranicama — POTVRĐENO 2026-11-19 („može plan za sunce po stanovniku, kreni”)

Zahtjev vlasnika (2026-11-19): „usporedba godišnje proizvodnje solarne električne energije po stanovniku
(u kWh) za Hrvatsku i regiju … da imamo za share i negdje da još ubacimo da imamo taj broj”.

**Cilj.** Za svaku od osam zemalja: godišnja proizvodnja sunčanih elektrana podijeljena s brojem stanovnika,
u kWh po stanovniku, kao jasno označen izračun iz dvaju službenih brojeva (kao otisak CO₂).

**Izvor (provjereno uživo 2026-11-19, Eurostat, CC BY 4.0, bez ključa).**
- Proizvodnja: `nrg_bal_peh`, `nrg_bal=GEP`, `siec=RA420` (fotonapon), GWh. Zadnja godina 2024 za svih osam.
- Stanovništvo: `demo_gind`, `indic_de=AVG` (prosječno stanovništvo godine). BiH ima samo privremeni
  podatak (oznaka `p`); `demo_pjan` za BiH nema ništa, zato `demo_gind`.
- Provjera 2024: HU 962, AT 887, IT 610, SI 596, HR 212, BA 176, ME 102, RS 25 kWh po stanovniku.

**Odbačeno.** Svježiji nacionalni izvori (HOPS, HERA i drugi) za 2025: osam različitih izvještaja s
različitim obuhvatom (krovne elektrane negdje jesu, negdje nisu), pa brojevi ne bi bili usporedivi.
ENTSO-E za proizvodnju: ne vidi dobar dio malih elektrana. Jedan izvor za sve; kad Eurostat objavi 2025,
broj se sam osvježi.

**Koraci.**
- [x] 46-1 (2026-11-19) Pipeline: `eurostat/solar_capita.py` čita oba skupa, pydantic dokument
  `eurostat/solarcapita.json` (uz ostale Eurostatove dokumente, ne pod `live/`) (po zemlji i godini: GWh, stanovnici, kWh po stanovniku, oznaka privremenog
  podatka, datumi objave obaju skupova); u postojeći Eurostatov tjedni posao. Ne objavljuje se ako neka
  zemlja nema zadnju godinu u oba skupa: tada se uzima zadnja godina koju imaju sve.
- [x] 46-2 (2026-11-19, tablica umjesto stupaca) „Zelena tranzicija”: stupci osam zemalja za zadnju godinu, s rečenicom o Hrvatskoj
  (mjesto u regiji, koliko puta manje od prve) i s formulom i izvorima ispod.
- [x] 46-3 (2026-11-19) Slika za dijeljenje `?pic=solarhead` u postojećem dijalogu slika; vrata na nju s
  „Zelene tranzicije” i iz Edukacije (dio o suncu).
- [x] 46-4 (2026-11-19) Stranica zemlje: jedna rečenica s brojem i mjestom u regiji, s poveznicom na usporedbu.

**Rizici.** Privremeni podatak za BiH mora biti označen. Fotonapon bez sunčanih toplinskih elektrana
(u regiji ih nema, ali naziv mora biti točan: „sunčane elektrane (fotonapon)”).

**Provjera.** pytest s Eurostatovim odgovorima kao fixture, vitest za stranicu i sliku, e2e za `?pic=`,
uživo usporedba s gornjim brojevima.

## Faza 47 — SEO i GEO nakon plina (provjera uživo 2026-11-19) — POTVRĐENO 2026-11-19 („može SEO plan, kreni redom”)

Nalaz provjere (podagent, dohvaćeno uživo): osnove su u redu (robots.txt s dopuštenjem za AI robote,
sitemap s 8382 adrese, llms.txt, hreflang i canonical ispravni, JSON-LD valjan). Glavna rupa: plin
postoji samo u karti (`?l=gas`) i u dva odjeljka Edukacije; nijedna stranica nije o plinu, pa ga tražilice
i AI odgovori ne vide. `/plin/`, `/en/gas/` vraćaju 404.

- [x] 47-1 (2026-11-19; web se obnavlja i nakon `gas-daily`) Stranica `/plin/` i `/en/gas/` (`web/src/seo/gasPages.ts`): jučerašnji ulaz po točkama, punjenost
  Okolija, LNG Krk, km plinovoda, naslovi u obliku pitanja, `Dataset` + `FAQPage`; dnevna obnova s
  plinskim poslom, datum u sitemapu i `dateModified`. (veliko)
- [x] 47-2 (2026-11-19) Sidra (`id`) na svim H2 i pitanja o plinu u FAQ-u Edukacije. (malo)
- [x] 47-3 (2026-11-19) Poveznice na plin: početna, `/zemlja/hr/`, `llms.txt`, `llms-full.txt`, mjesečni
  izvještaji. Feed ostaje samo za mjesečne izvještaje.
- [x] 47-4 (2026-11-19) Naslovi do 60 i opisi do 155 znakova: početna prepisana; opis u tražilici na svim
  stranicama je početak punog opisa do kraja rečenice (`snippet` u `markup.ts`), puni opis ostaje u
  strukturiranim podacima. Otvoreno: tri naslova preko 60 znakova (cijene 67, kapaciteti 81, geotermalna 65).
- [x] 47-5 (2026-11-19; `dateModified` na svakom `Dataset`, `Article` na Edukaciji) `Organization` na početnoj, `Article` + `dateModified` na Edukaciji i izvještajima; oznaka
  „[Skup podataka]” u citatu Edukacije. (malo)
- [x] 47-6 (2026-11-19) `pages.dev` kopija: `X-Robots-Tag: noindex` (`web/vite/securityHeaders.ts`).
- [x] 47-7 (2026-11-19, manja inačica po odluci vlasnika) Vlastita slika pregleda za stranice o plinu,
  „Zelenu tranziciju” i mjesečne izvještaje, hr i en (`web/scripts/og-topics.mjs`, `web/src/seo/ogImages.ts`);
  bez brojki, pa ne zastarijevaju. Izvan opsega: slika po svakoj stranici i za `?pic=` poveznice.
- [x] 47-8 (2026-11-19) Stranice `/plin/lng-terminal-krk/` i `/plin/skladiste-plina-okoli/` (i engleske),
  `web/src/seo/gasPlaces.ts`; činjenice su rečenice Edukacije s njezinim izvorima.

Samo vlasnik: Google Search Console i Bing Webmaster (potvrda, sitemap, zahtjev za indeksiranje),
`INDEXNOW_KEY`, poveznice s drugih stranica (Wikipedija, energetski mediji, fakulteti, HERA, Plinacro).
Realno: dugi upiti na hrvatskom s malo konkurencije mogu doći na prvu stranicu za 3 do 6 tjedana od
indeksiranja; „LNG terminal Krk” ostaje iza lng.hr i Wikipedije. Vrh u 50 dana nitko ne može obećati.

## Faza 48 — Prigodne poruke po datumu (traka iznad karte) — POTVRĐENO 2026-11-20 („može po prijedlozima, kreni”), KOD GOTOV

Cilj: na određene dane u godini iznad karte stoji jedan red s prigodnom porukom, koji se može zatvoriti i
ne vraća se nakon zatvaranja (do iste prigode iduće godine).

Pristup: prigodna poruka je treća vrsta postojeće trake obavijesti (`kind: "occasion"` u
`web/src/data/alerts.ts`, `AlertBanner.tsx`); nema nove komponente ni novog spremanja.

- [x] 48-1 (2026-11-20) `web/src/data/occasions.ts`: dvanaest prigoda, `occasionOn(date)`, dan u vremenu
  Zagreba, Uskrs računom za gregorijanski i julijanski kalendar (provjereno za 2026. do 2030.).
- [x] 48-2 (2026-11-20) Tekstovi hr i en (`occasion_*`), ikone koje stranica već koristi; gumb „Otvori sloj
  uživo” samo na danima čiji tekst govori o brojkama dana (učinkovitost, vjetar, Zemlja, Uskrs).
- [x] 48-3 (2026-11-20) Obavijest iz podataka ide ispred prigodne poruke. Automatizirani preglednici
  (testovi, roboti tražilica) poruku ne dobivaju, kao ni uvod: ostali testovi su isti svaki dan u godini.
  e2e `web/e2e/occasion.spec.ts`.

Odluke vlasnika (po prijedlozima): katolički i pravoslavni Uskrs i Božić; postojeće ikone; Uskrs od
Velikog petka do Uskrsnog ponedjeljka; Božić 15. do 26. 12., Nova godina 27. 12. do 5. 1., pravoslavni
Božić 6. i 7. 1.; svih deset dana iz prijedloga. Kad se dva Uskrsa poklope, jedna je čestitka; jednodnevna
prigoda ide ispred višednevnog blagdana.

Tekstovi su prepisani bez brojki i uzročnih tvrdnji iz prijedloga (Tesla: višefazni sustav, ne „izmislio
izmjeničnu struju”; bez „stotina tisuća lampica”; bez „potrošnje uživo”).

Otvoreno: pregled uživo na prvi dan s porukom (4. prosinca 2026., Dan rudara).

## Faza 49 — Interaktivni izvještaji: usporedbe po mjesecima, godinama, zemljama i izvorima — POTVRĐENO 2026-11-22 („može, ajde napravi novu karticu na koju vode linkovi s izvještaja”), KOD GOTOV

Cilj: posjetitelj sam slaže usporedbe (isti mjesec kroz godine, godina prema godini, zemlje jedna uz
drugu, po izvorima) i odmah ih dijeli: poveznica, slika, CSV, citat.

Odluke vlasnika: nova stranica aplikacije (ne ugrađeno u statičnu `/izvjestaji/`), na koju vode
poveznice s izvještaja. „Po proizvođačima” nije posebno odlučeno; uzeto po prijedlogu: izvori i zemlje.
Pojedine elektrane od 100 MW naviše (ENTSO-E proizvodnja po jedinici) ostaju moguća zasebna faza.

- [x] 49-1 (2026-11-22) **Jedan mjesec kroz godine** (`web/src/reports/CompareView.tsx`, `compare.ts`):
  stupci po izvoru za odabrani mjesec svake godine, crta potrošnje, tablica s udjelom obnovljivih i CO₂;
  nepotpun mjesec je blijed i označen „nepotpuno”.
- [x] 49-2 (2026-11-22) **Godina prema godini**: samo mjeseci potpuni u obje godine („svi mjeseci osim:
  ožujak”, „siječanj–listopad”), razlika po izvoru i ukupno.
- [x] 49-3 (2026-11-22) **Zemlje usporedno**: mjesec ili godina; samo zemlje s potpunim podacima, najzelenija
  prva; udio izvora, udio obnovljivih, CO₂ (izračun), prosječna cijena gdje postoji (zasad samo HR).
- [x] 49-4 (2026-11-22) Stanje u adresi: `p=compare`, `ca`, `cm`, `cy`, `cu`, `cp` (`web/src/state/url.ts`).
- [x] 49-5 (2026-11-22) `ChartShare` na svakoj kartici; poveznica na sliku mjeseca (`?pic=GGGG-MM`) i na
  mjesečni izvještaj. Ugradnja (iframe) pojedine kartice usporedbi nije napravljena.
- [x] 49-6 (2026-11-22) Vrata „Otvori usporedbe” na `/izvjestaji/` i na svakom mjesečnom izvještaju
  (postavljeno na taj mjesec); kartica „Usporedbe” u zaglavlju (na mobitelu skrivena, ima mjesta za dvije).

Brojke su iste kao u izvještajima: `seriesRows` (izdvojeno iz `seo/energyPages.ts`) i `rowIntensity`
(`seo/report.ts`), pravilo potpunosti `COMPLETE_COVERAGE` (0,98).

Otvoreno: pregled uživo s pravim podacima nakon objave.

## Faza 50 — Lakša karta na mobitelu — POTVRĐENO 2026-11-23 („može 1 i 2”)

Mjerenje uživo (Pixel 7, 4G, 2026-11-23): karta povuče oko 1,6 MB u 40 zahtjeva; najveća datoteka je
MapTilerov list ikona `sprite@2x.png` (340 kB), a slova podloge 240 kB.

- [x] 50-1 (2026-11-23) Podloga bez lista ikona i bez kurziva (`web/src/map/basemap.ts`: `trimBasemap`,
  `drawsIcons`): stil „dataviz” ne crta nijednu ikonu, a kurziv koristi samo za imena mora i jezera.
  Usput popravljeno: naši natpisi (elektrane, cijene) uzimali su font prvog natpisa podloge, tj. kurziv za
  more; sada uspravni font gradova. Očekivano oko 400 kB manje.
- [ ] 50-2 Manje fontova: NIJE napravljeno, čeka vlasnika. Uski Plex koristi se za brojke na dvadesetak
  mjesta (izbacivanje mijenja izgled i širinu brojki); debljina 500 na 20 mjesta, ušteda oko 40 kB uz
  vidljivu promjenu tih natpisa.

Provjera: jedinični testovi stila; mjerenje uživo nakon objave (isti skript).

## Faza 51 — SEO i GEO: lakši popravci iz provjere uživo 2026-11-23 — POTVRĐENO 2026-11-23 („ajde ono što je lakše i što nosi poboljšice”), KOD GOTOV

Nalaz provjere (podagent, uživo): tehnička osnova dobra; stranice se ne vide u pretrazi ni za ime (alat nije
Google, pravu sliku daje Search Console).

- [x] 51-1 (2026-11-23) Svaki `Dataset` dobiva `creator` (GridAtlas, gdje ga nema) i `distribution` (Markdown inačica
  stranice i JSON API gdje postoji). Licenca za izvedene brojke ENTSO-E/ENTSOG/GIE NIJE dodana: stranica je
  nigdje ne navodi, to je odluka vlasnika.
- [x] 51-2 (2026-11-23) `Article.dateModified` = dan stvarne promjene sadržaja (SEO manifest, isti kao `lastmod` u
  sitemapu), ne vrijeme svakog builda.
- [x] 51-3 (2026-11-23) `llms.txt`: Edukacija, „Tko stoji iza”, LNG terminal, skladište, Usporedbe; `llms-full.txt`:
  sažetak zadnjeg izvještaja, kraća tablica kapaciteta.
- [x] 51-4 (2026-11-23) Higijena: `favicon.ico`, `apple-touch-icon.png`, `site.webmanifest`; `og:image:width/height/alt`
  na svim stranicama; naslovi do 60 znakova (cijene, kapaciteti, geotermalna); naslovi elektrana bez
  ponavljanja vrste. Napravljeno: ikone iz `favicon.svg` (`web/scripts/icons.mjs`), `og:image:width/height`
  (bez `alt`), naslovi cijena, kapaciteta i geotermalne do 60 znakova, `assetTitle` u `seo/copy.ts`.
  `llms-full.txt` bez tablice kapaciteta, s Edukacijom i zadnjim izvještajem.

Čeka vlasnika: opis autora (Person), tanke stranice objekata u sitemapu, statične stranice usporedbi;
`www` DNS i e-mail obfuscation u Cloudflareu.

## Faza 52 — Kalkulator sunca: orijentacija i nagib krova — POTVRĐENO 2026-11-24 („može, kreni s orijentacijom i nagibom krova. Prije deploya trebamo vidjeti gdje ćemo to smjestiti”)

Cilj: kalkulator „Koliko panela treba?” i „Kuća s panelima” računaju za krov kakav čitatelj ima, ne samo za
idealan (jug, optimalni nagib, kako računa Global Solar Atlas).

Pristup (bez poslužitelja, bez ključa, 0 €):
- 52-1 Cjevovod: novi `solar/planes.json` (zasebna datoteka, živa stranica je ne čita dok ne objavimo web).
  Za iste točke mreže 1° kao `solar/home.json` (samo one gdje PVGIS ima podatke) PVGIS 5.3 `PVcalc`
  (1 kWp, gubici 14 %, slobodnostojeće kao atlas) za ravnine: jug, jugoistok, jugozapad, istok, zapad × nagib
  15°, 30°, 45°, ravni krov (0°), i optimum (`optimalangles=1`). Sprema se godišnji i mjesečni prinos po ravnini.
  Ništa se ne procjenjuje: točka bez podataka je `null`; manje od četvrtine točaka zaustavlja objavu.
- 52-2 Web: prinos krova = prinos atlasa na mjestu × (PVGIS ravnina / PVGIS optimum) u najbližoj točki mreže.
  Isti omjer, ne miješanje dvaju modela: apsolutni broj ostaje atlasov, PVGIS daje samo koliko krov gubi.
  „Kuća s panelima” mjesečne zbrojeve uzima iz ravnine (zima/ljeto se mijenjaju s nagibom).
- 52-3 Sučelje: u bloku kalkulatora dva izbora (strana krova, nagib; ravni krov gasi nagib), ispod rezultata
  „prinos ovog krova: X kWh/kWp, Y % najboljeg”. Zadano: jug, 30°.
- 52-4 Provjera prije objave: snimke na računalu i mobitelu, vlasnik odobrava smještaj; tek onda push na main.

Alternative odbačene: poziv PVGIS-a iz preglednika (PVGIS ga ne dopušta, trebao bi posrednik); Google Solar API
(ključ, uvjeti prikaza, plaćanje); faktori iz formule (to bi bila procjena, a ne izvor).

Rizici: ~3 000 poziva PVGIS-a (ograničenje 30/s; pauza među pozivima, workflow timeout povećan); dnevni oblik
za istok/zapad ostaje oblik južnog krova (vidi 52-2) — napomena to kaže ako ostane tako.

Datoteke: `pipeline/src/energymap/solar/planes.py` (+test), `cli.py`, `.github/workflows/solar-home.yml`,
`web/src/data/roofPlanes.ts` (+test), `SolarBar.tsx`, `HomeFlow.tsx`, `homeFlow.ts`, i18n.

Dorada plana nakon savjeta (2026-11-24), prije koda:
- Dnevni oblik po ravnini, ne južni: za istok/zapad baš se radi o jutru i večeri, pa „Kuća s panelima” s
  južnim oblikom bila bi kriva po konstrukciji. Uz `PVcalc` i `DRcalc` po ravnini; jedna mala datoteka po
  ćeliji mreže, `solar/planes/{col}-{row}.json` (~15 kB), čita se tek na klik.
- PVGIS `aspect`: 0 jug, −90 istok, 90 zapad, −45 jugoistok, 45 jugozapad (konstanta + test: I < J, Z ≈ I).
- Ravni krov = paneli na nosačima 10° prema jugu (tako se stvarno postavljaju), jedan poziv; tako i piše.
- `usehorizon=0` za omjere: središte ćelije 1° može biti u dolini i iskriviti istok/zapad za cijelu ćeliju.
- Ćelija se bira kao `sunShapeAt` (ista logika i isti `null`); gdje nje nema, izbor krova se ne nudi.
- Rad na grani + pull request: `web.yml` objavljuje granu kao preview na Pages (`--branch`), main tek nakon
  odobrenja. Cjevovod kao novi korak postojećeg `solar-home.yml` (`gh workflow run --ref <grana>`), timeout veći.

Stanje 2026-11-24 (grana `faza-52-krov`, PR #10, main netaknut):
- [x] 52-1 `pipeline/src/energymap/solar/planes.py` + testovi; ponovni pokušaj PVGIS-a (prvi run pao na
  `RemoteProtocolError` nakon minute). Ćelija Zagreb uživo: jug 30° 99,6 %, JI 30° 94 %, I 30° 81 %, ravni 92,5 %.
- [x] 52-2 / 52-3 `data/roofPlanes.ts`, `nearestCell` (zajednički s `sunShapeAt`), izbor strane i nagiba ispod
  klizača potrošnje, „Ovaj krov: … % najboljeg krova”, kuća s oblikom dana te ravnine; jedinični + e2e testovi.
- [x] 52-4 Podaci na R2 (run solar-home part planes, 2026-11-24, uspješan; ćelije na moru bez datoteke), pregled
  na preview adresi provjeren s pravim podacima (Zagreb: jug 30° 99,5 %, istok 30° 80 % najboljeg), vlasnik
  odobrio smještaj ispod klizača 2026-11-25 („dobro je ovako idemo deploy”), spojeno na main.

## Faza 53 — Licenca u strukturiranim podacima (Search Console) — POTVRĐENO 2026-11-25 („može B, nađi uvjete izvora”; „može, ostavi hep impressum s hep d.d.”)

Search Console (Skupovi podataka): „Nevažeća vrsta objekta za polje spatialCoverage” i „Nedostaje polje license”.

- [x] 53-1 `spatialCoverage` je `Place`, ne `Country` (Google ne prihvaća `Country`); test u `seo.test.ts`.
- [x] 53-2 `license` svakog skupa podataka pokazuje na uvjete samog izvora (`SOURCE_TERMS` u `web/src/seo/license.ts`),
  stranica ne izriče vlastitu licencu za tuđe brojke:
  - ENTSO-E: Terms of Use Transparency Platforme (2023.); izvještaji, proizvodnja, cijene, zelena tranzicija;
  - ENTSOG: Terms and Conditions of Use (TRA0394, Rev_3, 2018.); plin, LNG terminal;
  - GIE: agsi.gie.eu/data-usage; plin, skladište;
  - HEP ODS: nema stranice s uvjetima ni „Pravnih napomena” (u podnožju hep.hr i hep.hr/ods samo Impressum,
    provjereno 2026-11-25), pa `license` pokazuje na impressum (© HEP d.d.); kapaciteti, izvještaji s kapacitetima;
  - zelena tranzicija još OSM (ODbL) i CC BY 4.0 (Eurostat, GEM).
- [x] 53-3 Geotermalna: toplinski tok IHFC (CC BY 4.0), članak MDPI o Topuskom (CC BY 4.0); ostali izvori lokacija su
  vijesti iz kojih se uzimaju samo činjenice. Vlasnik 2026-11-25: ručno složeni popis lokacija objavljuje se pod
  CC BY 4.0 („može, CC BY 4.0 za geotermalnu”); piše i na stranici, pod Izvorima.

**Otvoreno, odluka vlasnika (pravna):** ENTSO-E stavlja pod CC BY 4.0 samo podatke s popisa „List of Data available
for free re-use” (18. 10. 2023.). Prekogranični tokovi su na popisu; proizvodnja (14.x/16.1), stvarna potrošnja
(6.1.a) i cijene dan unaprijed (12.1.d) nisu. Za njih uvjeti (3.1) traže navođenje izvora i da se ne krše
autorska prava operatera prijenosnih mreža. Treba li za objavu mjesečnih zbrojeva i udjela pitati HOPS i ostale
operatere, procjena je vlasnika.

## Faza 54 — Moderniji izgled statičnih stranica (Edukacija, O karti, Izvještaji, zemlje, objekti…) — PRIJEDLOG 2026-11-25, čeka potvrdu

Vlasnik: „imam top kartu ali onda kad ovdje otvorim sve je nekako bezveze… možemo taj UX znatno unaprijediti i
modernizirati?”

Stanje (snimke 2026-11-25, računalo i mobitel): zaglavlje s 9 gumba u 2 reda (mobitel 4 reda, pola ekrana);
izvještaji i zemlje samo tekst, popisi i tablice, bez istaknutih brojki i grafova; uski stupac 820 px; sistemski
font umjesto IBM Plexa s karte, druge boje; tablice se na mobitelu režu.

Cilj: stranice izgledaju kao dio istog proizvoda kao karta, a brojke se vide na prvi pogled; SEO, brzina i
pristupačnost ostaju jednaki ili bolji.

Pristup (sve u jednom predlošku i jednom stilu, `web/src/seo/html.ts` + `style.ts`, pa vrijedi za sve stranice):
1. Zaglavlje kao na karti: jedan red (logo, Karta, Izvještaji, Edukacija, Usporedbe, „Više” s ostalim), na
   mobitelu logo + izbornik (`<details>`, bez JavaScripta).
2. Izgled: IBM Plex (isti font kao karta, iz istih datoteka), boje i kartice iz `app/tokens.css`, širi raspored
   (do ~1120 px) s bočnim sadržajem stranice na računalu.
3. Ključne brojke kao pločice na vrhu izvještaja, zemalja, plina i zelene tranzicije (npr. 65,7 % obnovljivo,
   879 GWh, 198 g/kWh, promjena prema godini ranije), iz istih podataka kao tekst.
4. Grafovi kao SVG nacrtan pri izgradnji (bez JavaScripta, čitljivi tražilicama uz tablicu): proizvodnja po
   izvorima, udio obnovljivih kroz mjesece. Tablica ostaje ispod (pristupačnost, SEO).
5. Tablice na mobitelu: prvi stupac zaključan pri vodoravnom pomicanju ili prikaz u karticama.
6. Edukacija i O karti: veće kartice priča s ikonom, jasniji ritam naslova, sadržaj sa strane.

Alternative: (a) samo osvježiti boje i zaglavlje (brzo, ali stranice ostaju „tekst”); (b) prebaciti stranice u
React aplikaciju (gubi brzinu i SEO statičnog HTML-a, odbačeno).

Rizici: CSP hash stila (računa se sam pri izgradnji); veličina stranice (font se predmemorira s karte, SVG mali);
e2e i SEO testovi koji gledaju markup; 8.400 stranica dobiva novi datum izmjene samo ako se mijenja sadržaj, ne stil.

Provjera: snimke prije/poslije (računalo, mobitel, svijetla i tamna tema) na preview adresi; Lighthouse
(performanse, pristupačnost, SEO) ne smije pasti; vlasnik odobrava preview prije spajanja.

Skica izvještaja odobrena 2026-11-25 („može, kreni sa zaglavljem i osnovnim izgledom”).

- [x] 54-1 Zaglavlje + osnovni izgled (sve stranice), PR #11, preview provjeren (računalo/mobitel, svijetla/tamna,
  bez vodoravnog pomicanja, IBM Plex se učitava); čeka odobrenje vlasnika prije spajanja.

Koraci: 54-1 zaglavlje + osnovni izgled (sve stranice) → preview; 54-2 pločice i grafovi na izvještajima;
54-3 zemlje, plin, tranzicija; 54-4 Edukacija i O karti; 54-5 mobilne tablice.

### 54-2 Izvještaji: pločice i grafovi — PLAN 2026-11-25 (vlasnik: „može, spoji i kreni s 54-2”, prema odobrenoj skici)

- Pločice s ključnim brojkama ispod uvoda (novo polje `StaticPage.figures`, crta ih `html.ts`): udio obnovljivih
  (promjena u p. b. prema istom mjesecu godinu ranije, zeleno/crveno), proizvodnja (promjena u %, neutralno),
  CO₂ intenzitet (promjena u %, zeleno kad pada), potrošnja (i koliki je dio pokrila proizvodnja u Hrvatskoj).
  Promjene se računaju iz neokruglih vrijednosti; bez potpunog mjeseca godinu ranije nema promjene. Markdown
  inačica ih ne ponavlja (brojke su već u uvodu).
- Grafovi kao HTML + SVG bez skripte i bez `style` atributa (CSP ih ne dopušta): širine su atributi `<rect>`,
  boje klase izvora (boje karte, svijetla/tamna). U SVG-u nema `<path>`/`<polyline>` (Markdown pretvarač bi ih
  zamijenio za `<p>`). Graf je `aria-hidden`; tablica s istim brojkama ostaje ispod (otvara se klikom).
  - Proizvodnja po izvorima: traka udjela + stupac po izvoru prema istom mjesecu godinu ranije.
  - Udio obnovljivih kroz 24 mjeseca do mjeseca izvještaja (nepotpuni mjeseci su praznina, ne nula).
  - Regija: rang-lista s trakom udjela obnovljivih.
- Stranice izvještaja dobivaju novi datum izmjene jednom (sadržaj se mijenja).
- [x] 54-2 napravljeno, PR #12, preview provjeren (računalo/mobitel, svijetla/tamna, HR/EN, bez vodoravnog
  pomicanja); ispravljeno nakon prvih snimki: klasa `now` sudarala se s okvirom „uživo”, dvostruka točka iza
  hrvatskog mjeseca, preklapanje oznaka mjeseci na mobitelu. Čeka odobrenje vlasnika.
- Provjera: jedinični testovi (pločice, promjene, praznine, nema `style=`, Markdown bez ostataka), e2e širina,
  snimke na preview adresi; vlasnik odobrava prije spajanja.

### 54-3 Zemlje, plin, zelena tranzicija: pločice i grafovi — PLAN 2026-11-25 (vlasnik: „može, spoji i kreni s 54-3”)

Isti dijelovi kao u 54-2 (`charts.ts`), tablice ostaju iza „Tablica s brojkama” i u Markdownu:
- Zemlja (8 × 2): pločice (snaga u pogonu, km dalekovoda, elektrane u pogonu, trafostanice); snaga po
  tehnologiji kao traka udjela + stupac u pogonu i tanka crta „u izgradnji i planirano”; dalekovodi po naponu
  kao trake.
- Plin: pločice (ušlo u sustav, isporučeno kupcima prema prosjeku 7 dana, popunjenost Okolija); ulazi i izlazi
  kao trake udjela; isporuka po danima kao stupci (14 dana, privremeni dan označen); skladišta kao trake popunjenosti.
- Zelena tranzicija: pločice (udio prema Eurostatu i cilj 2030., udio u proizvodnji struje, CO₂, snaga
  obnovljivih); Eurostatov udio po godinama i udio u proizvodnji po godinama kao stupci; susjedi kao rang-lista.
- Nema novih brojki: pločice i grafovi prikazuju samo ono što stranica već ima.
- [x] 54-3 napravljeno, PR #13 (zajedno s Fazom 55), preview provjeren (računalo/mobitel, bez vodoravnog pomicanja);
  čeka odobrenje vlasnika.

## Faza 55 — „Proizvodnja kroz vrijeme”: graf uz pitu; GridAtlas prije Izvještaja — 2026-11-25

Vlasnik: „pored ‚pite’ možemo postaviti još neki grafikon da imamo popunjen prostor? grid atlas kartica, stavio
bih je prije izvještaja”; izbor grafa: „Obnovljivo kroz 12 mjeseci”.

- [x] 55-1 Kartica „Udio izvora u proizvodnji”: desno od pite složeni stupci od 100 % za 12 razdoblja do
  odabranog (mjeseci ili godine): obnovljivo, fosilno (plin, ugljen, lignit, nafta), nuklearno, skladištenje i
  ostalo (reverzibilne, baterije, ostalo). Nepotpuna razdoblja bljeđa, kao na glavnom grafu. Ispod 1100 px graf
  ide ispod pite. U prikazu „Tablica” se ne crta. `StackedChart` dobiva neobaveznu crtu.
- [x] 55-2 Zaglavlje karte: „GridAtlas” prije „Izvještaji”.

### 54-4 Edukacija i O karti — 2026-11-25 (vlasnik: „može, spoji i kreni s 54-4”)

- [x] „Na ovoj stranici” i na mobitelu: otvara se s vrha sadržaja (`details.toc-here`), jer bočnog stupca tamo nema.
- [x] Edukacija: „… u šest rečenica”, „Snaga i energija”, „Put plina” kao kartice činjenica (`list(…, "facts")`);
  „Put struje u četiri koraka” kao numerirani koraci (`steps`); pojmovnik i pitanja u dva stupca na širokom ekranu.
- [x] O karti: „Kako karta nastaje” kao numerirani koraci; zemlje i preuzimanja kao mreža poveznica.
- [x] Usput: Markdown inačica nije čitala `<ol>`, pa je „Put struje u četiri koraka” izostajao; sada ide kao
  numerirani popis.
- Tekst se ne mijenja; Edukacija i O karti jednom dobivaju novi datum izmjene (promijenio se HTML odjeljaka).

### 54-5 Tablice na mobitelu — 2026-11-25 (vlasnik: „može, spoji i kreni s 54-5”)

- [x] Do 640 px: prvi stupac ostaje na mjestu pri vodoravnom pomicanju, sjena na rubu pokazuje da tablica ide
  dalje, ćelije malo gušće (14 px). Samo CSS (`style.ts`), sadržaj i datumi stranica se ne mijenjaju.
- [x] PR #15, preview provjeren 2026-11-25 (375 px, svijetla/tamna; zemlja HR, plin, zelena tranzicija,
  cijene struje, EN zemlja, izvještaji): bez vodoravnog pomicanja stranice, u svakoj širokoj tablici prvi stupac
  ostaje na mjestu (pomak 0 px) s neprozirnom pozadinom, ostali stupci klize ispod njega, desna sjena vidljiva dok
  ima još. Lijeva sjena se ne vidi jer je pokriva zaključani stupac; rub označava tanka crta. Čeka odobrenje vlasnika.

## Faza 56 — Serija 4 iz Faze 31 (aplikacija) — 2026-11-25 (vlasnik: „može, plan je ok, i natrag može, kreni s 4-A”)

Provjera 2026-11-25: nijedan nalaz serije 4 nije bio ispravljen (dokazi u kodu, ne iz sjećanja). Tri PR-a, svaki s previewom.

### 56-A brzi popravci (4.1, 4.4e, 4.4d, 4.3)
- [x] 4.1 Pomak karte ne gradi stil: `stateFor` (`state/url.ts`) zadržava prethodne skupove (slojevi, statusi,
  tehnologije, naponi, zemlje) kad su jednaki, pa `styleState` u `MapView` ostaje isti. Test: promjena `v=` daje
  iste objekte skupova. Komentar u `MapView.tsx` time postaje istinit.
- [x] 4.4e `er=` s nepostojećim datumom (2026-13-01, 2026-02-30) ili rasponom duljim od `MAX_RANGE_DAYS` se
  odbacuje pri čitanju adrese (`parseRange` koristi `rangeDays`; `rangeDays` provjerava da datum stvarno postoji).
- [x] 4.4d `flyTo` iz pretrage, lokacije i klika na ćeliju punionica bez `essential: true`: uz smanjeno kretanje
  MapLibre skače umjesto leti.
- [x] 4.3 Lijeno učitani dijelovi (karta, proizvodnja, usporedbe, grafovi) pri neuspjelom dohvaćanju bacaju
  `ChunkLoadError`; „Pokušaj ponovno” tada učitava stranicu ponovno (React `lazy` pamti odbijeno učitavanje, a nova
  objava mijenja imena datoteka), s porukom o vezi umjesto o WebGL-u. Granica greške oko cijele aplikacije
  (`main.tsx`) s gumbom za ponovno učitavanje.
- Alternative: automatsko ponovno učitavanje na `vite:preloadError` (odbačeno: bez mreže vrti se u krug);
  prepoznavanje po tekstu poruke preglednika (odbačeno: razlikuje se po pregledniku).
- Rizici: skupovi u adresi koriste se i drugdje (isti sadržaj, isti objekt: samo manje renderiranja); poruka
  greške mora biti na oba jezika.
- Provjera: vitest (url, energy, ErrorBoundary), tsc, lint, e2e; preview: pomak karte bez treptanja slojeva,
  `er=2026-13-01,2026-13-02` otvara proizvodnju bez greške.

- [x] PR #16, preview provjeren 2026-11-25: `er=2026-13-01,2026-13-02` otvara proizvodnju bez greške; pomak karte
  bez greške u konzoli; blokiran kod karte daje „Dio stranice se nije učitao” i „Učitaj ponovno”; pretraga
  (Plomin) uz smanjeno kretanje skače odmah, bez njega leti. 403 na MapTileru je ograničenje ključa na domenu
  (preview), ne ova promjena.

### 56-B panel objekta i izvori (4.2, 4.4a, 4.4b) — 2026-11-25 (vlasnik: „nakon toga kreni s 56-B”)
- [x] 4.2 Izvori u kutu karte prate uključene slojeve i jezik: kad se tekst promijeni, `MapView` mijenja
  MapLibreov `AttributionControl` (javnog načina za promjenu teksta nema) i ponovno dodaje mjerilo da redoslijed
  u kutu ostane isti; na uskom ekranu novi popis opet počinje skupljen. Visinu kuta i dalje mjeri ResizeObserver.
- [x] 4.4a Objekt iz poveznice koji nije u učitanim pločicama: nakon prvog mirovanja karte s učitanom mrežom
  `MapView` javlja da ga nema. Aplikacija ga traži u indeksu pretrage (isti predmemorirani dohvat kao tražilica) i
  jednom odleti do njega (zoom 12), pa se detalji učitaju sami. Ako ga u indeksu nema (vodovi, cjevovodi,
  punionice) ili ga ni nakon leta nema, panel umjesto „Učitavanje detalja…” kaže da objekt nije pronađen u ovom
  dijelu karte. Bez petlje: najviše jedan let po objektu.
- [x] 4.4b Fokus: otvaranjem panela fokus ide na njegov naslov (čitač zaslona ga pročita), zatvaranjem se vraća
  gdje je bio (tražilica, karta), ako taj element još postoji.
- Alternative: za 4.2 pisanje u MapLibreove privatne opcije (odbačeno: lomi se s nadogradnjom); za 4.4a
  zasebni indeks lokacija za sve objekte (odbačeno: veća datoteka za rijedak slučaj).
- Rizici: indeks pretrage je ~1,6 MB (dohvaća se samo u tom rijetkom slučaju i dijeli s tražilicom); fokus na
  naslov ne smije otvoriti tipkovnicu na mobitelu (naslov nije polje za unos).
- Provjera: vitest (izvori nakon promjene, stanje „nije pronađen”, fokus), e2e; preview: uključiti plin → ENTSOG
  i GIE u kutu, EN → izvori na engleskom; `?sel=<elektrana>` bez `v=` → let do nje i detalji.
- [x] PR #17, preview provjeren 2026-11-25: ENTSOG u izvorima s plinom, nestaje kad se plin isključi i vraća se
  bez ponovnog učitavanja; prebacivanje na English mijenja izvore („OpenStreetMap contributors”); mjerilo ostaje
  iznad izvora; na mobitelu izvori počinju skupljeni. Plomin iz poveznice s prikazom na Beču: let do njega
  (45,136 / 14,165, zoom 12) i detalji; nepostojeći `osm:way/1`: „Objekt nije pronađen”, karta ostaje gdje je.
  Fokus: naslov panela nakon odabira iz tražilice, Escape vraća fokus u tražilicu. Čeka odobrenje vlasnika.

### 56-C povijest i uvod (4.4c „Natrag” zatvara panel / vraća prethodni objekt — odobreno; 4.4f) — nakon 56-B
2026-11-26 (vlasnik: „može, spoji i kreni s 56-C”). PR #17 spojen.
- [x] 4.4c „Natrag” u pregledniku: odabir novog objekta (`sel=` se mijenja u drugi objekt) dodaje unos u povijest
  (`pushState`), sve ostalo i dalje zamjenjuje trenutni (`replaceState`: pomak karte, filtri, slojevi, zatvaranje
  panela). Natrag tako zatvara panel ili vraća prethodni objekt, a tek onda izlazi sa stranice. Bez novih unosa u
  ugradnji (`embed`: povijest je od stranice domaćina) i dok traje priča (koraci biraju objekte sami). Odluka u
  čistoj funkciji `historyMode(prev, next)` u `state/url.ts`; `popstate` je već spojen.
- [x] 4.4f Uvod, predaja: kad je let stigao sam, korisnik može pomaknuti kartu dok se veo gasi (350 ms); na kraju
  uvoda `MapView` kameru više ne vraća na završni prikaz (vraća samo ako uvod nije stigao: preskočen, odustao),
  a pomaknuti prikaz upisuje u adresu (`introEnd` u `map/introFlight.ts`). „Ponovni povratak” iz pregleda je taj
  skok kamere natrag; zastavica „viđeno” već se sprema pri predaji, i nakon preskakanja, pa uvod ne dolazi opet.
- [x] 4.4f Uvod, dodir: povlačenje prstom po velu (bez klika) sada ga preskače, kao kotačić i tipka (`touchmove`);
  dodir je i dalje klik.
- Alternative: zatvaranje panela kao `history.back()` (odbačeno: izgubile bi se promjene filtara i prikaza napravljene
  dok je panel bio otvoren); unos u povijest i za stranice proizvodnje/usporedbi (izvan dogovora, ostaje kako je).
- Rizici: nakon Natrag adresa ima prikaz iz trenutka odabira dok se karta ne pomakne (karta ne skače natrag); nakon
  zatvaranja panela X-om Natrag ide na unos prije tog objekta: nakon jednog objekta to ne mijenja ništa vidljivo, nakon
  dva (A, B, X) ponovno otvara A. Natrag na prethodni objekt učitava detalje jer odabir mijenja stil karte (novo
  mirovanje karte), a `shownDetails` u `App` ne pokazuje stare detalje.
- Provjera: vitest (`historyMode`, `useUrlState` push/replace, Intro dodir, uvod bez skoka), e2e; preview: odaberi
  dva objekta → Natrag vraća prvi → Natrag zatvara panel; pomak karte ne dodaje unose.
- [x] PR #18, preview provjeren 2026-11-26: TE Plomin pa TS Plomin iz tražilice (gotovo isto mjesto, bez pravog
  leta), pomak karte mišem ne dodaje unos (2 unosa za 2 objekta); Natrag → TE Plomin s detaljima, Natrag → panel
  zatvoren, i dalje na karti. Mobitel: povlačenje prstom po uvodu ga skida za ~0,5 s. Računalo: pomak karte dok se
  veo gasi ostaje (adresa dobiva novi `v=`), uvod bez diranja ostavlja čistu adresu. Spojeno uz odobrenje vlasnika
  („kad prođe pogledaj preview i spoji”).

## Faza 57 — Serija 5.1 iz Faze 31 (UX i pristupačnost) — 2026-11-26 (vlasnik: „može, kreni s 5.1”)

Provjera 2026-11-26 (podagent, kod, bez pokretanja): od 15 nalaza 11 otvoreno; prazna stanja i velika slova u
grupama uglavnom riješeni, imena gumba postoje (čitač ih ima), samo bez opisa na mišu. Tri PR-a, svaki s previewom.

### 57-A pristupačnost bez promjene rasporeda (kontrast, čipovi, dodir, polja, h1, MapLibre na hrvatskom)
- [x] Kontrast tokena (`app/tokens.css`), cilj 4,5:1 za tekst na svakoj podlozi na kojoj stoji (canvas, surface,
  surface-2), 3:1 za rubove polja: svijetlo `--muted`, `--accent`, `--ok`; tamno `--muted`, `--accent`,
  `--danger`; `--on-accent` za tekst na naglasnoj boji (u tamnoj temi taman, ne bijel: 2,45:1). Rub polja
  (tražilica, izbornici, čipovi) jači token `--line-strong`. Test: omjeri izračunati iz tokena (vitest).
- [x] Uključeni čip ima kvačicu (✓, oblik, ne samo boja) i obrub u naglasnoj boji.
- [x] Dodirne mete 44 px uz `(pointer: coarse)`: čipovi, „i”, „Sve/Ništa”, gumbi zaglavlja i kartice stranica,
  koraci i play u traci uživo, MapLibreovi gumbi zuma i izvora. Potvrdni okviri ostaju 16 px, ali cijeli redak
  (oznaka) je meta.
- [x] Polja i izbornici 16 px uz `(pointer: coarse)` (iOS inače zumira pri fokusu).
- [x] Jedan `h1` u aplikaciji: ime u zaglavlju postaje `h1` (izgled isti).
- [x] MapLibreovi natpisi na jeziku stranice (`locale`: zum, izvori). Gumbi zaglavlja bez vidljivog teksta dobivaju
  `title` (opis na mišu).
- Napravljeno: svijetlo `--muted #57636d`, `--accent #1d6984`, `--ok #256e4b`; tamno `--muted #a9b3bc`,
  `--accent #75bbd3`, `--danger #ea9e97`; `--on-accent` bijel / `#0e151c`; `--line-strong` na tražilici, izbornicima
  i čipovima (`--line` ostaje za crte razdvajanja). Kvačica je bez teksta za čitač (`content: "✓" / ""`), ime gumba
  ostaje isto. Odstupanja: gumbi zaglavlja rastu samo u visinu (na 360 px nema mjesta u širinu); (i) izvora ostaje
  24 px (minimum AA; apsolutno je postavljen pa bi veći izašao iz izmjerenog kuta). MapLibreov `locale` se čita samo
  pri stvaranju karte, a jezik se mijenja bez nove karte, pa `map/controlLabels.ts` imenuje gumbe pri promjeni jezika.
- Rizici: tamnije boje mijenjaju izgled (blago); veće mete na mobitelu mogu gurnuti zaglavlje u dva retka →
  provjera na 360/390 px. e2e lokatori po imenu ostaju isti.
- Provjera: vitest (kontrast, locale), e2e; preview 390 px i 1280 px, svijetlo i tamno.
- [x] PR #19, preview provjeren 2026-11-26 (360, 390 px dodir i 1280 px; svijetlo i tamno): jedan `h1`
  (GridAtlas); zaglavlje i stranica bez vodoravnog prelijevanja na 360 px; tražilica 44 px i 16 px; zum 44 px
  „Približi”, na engleskom „Zoom in”; (i) „Prikaži ili sakrij izvore karte”; čip 44 px s kvačicom i obrubom u
  naglasnoj boji, ime gumba nepromijenjeno („220–379 kV”). Spojeno uz odobrenje vlasnika.

### 57-B tekstovi (Vi, nazivlje, prečaci) — 2026-11-26 (vlasnik: „nakon toga kreni s 57-B”)
- [x] „Vi” u rečenicama koje se obraćaju čitatelju: Zalijepite (ugradnja karte i grafa), Možete koristiti, Vaša
  lokacija, Kliknite trafostanicu, Odaberite… pogledajte. Kratke oznake gumba ostaju u zapovjednom obliku
  (Preuzmi, Kopiraj, Zatvori), kao u ostalim hrvatskim sučeljima.
- [x] Nazivlje: „Prikaži” svugdje (bilo je i „Pokaži”); ploča s filtrima zove se „Filtri i pregled” i za čitač
  zaslona (bilo „Postavke karte”), pa i u opisu tipke Esc; sloj uživo jednim imenom „Tokovi i cijene uživo” (sloj,
  kartica dobrodošlice, gumb za zatvaranje, prečac, obavijest); u rečenicama ostaje kraće „sloj uživo”. „Dalekovodi
  i kabeli” kao ime sloja i „vodovi” u tekstu su namjerno različiti (ime sloja i opći pojam), ne mijenja se.
- [x] Naslovi kartica za dijeljenje malim slovom iza dvotočke („GridAtlas: zalihe plina”), kao naslov stranice i
  engleski. Naslovi statičnih stranica idu u 5.3.
- [x] Prečaci jednom tipkom (`/`, `?`, `t`, `l`) mogu se isključiti u popisu prečaca (pamti preglednik; bez
  pohrane vrijedi za posjet), Esc radi uvijek. Popis se otvara i gumbom s tipkovnicom u donjoj traci (inače samo
  `?`, koji se može isključiti); na dodirnim ekranima bez miša gumba nema.
- Provjera: vitest (prečaci isključeni, prekidač u popisu, gumb u traci; testovi s tekstovima prilagođeni), e2e
  tekstovi; preview: isključi prečace → `t` ne mijenja temu, Esc zatvara; ponovno učitavanje pamti.
- [x] PR #20, preview provjeren 2026-11-26: `t` mijenja temu; gumb s tipkovnicom u donjoj traci otvara popis;
  isključen prekidač → `t` ne mijenja temu, ni nakon ponovnog učitavanja (`energymap-shortcuts=off`); Esc zatvara
  popis; sloj „Tokovi i cijene uživo”, ploča „Filtri i pregled”. Spojeno uz odobrenje vlasnika.

### 57-D gumbi „Prikaži …” u kartici zelene struje — 2026-11-26 (vlasnik: „napravi popravak gumba”)
Nalaz (provjera na produkciji 2026-11-26): „Prikaži na karti: vjetar”, „Prikaži elektrane u pogonu: plin,
ugljen” i „Prikaži što se gradi i planira” postave filtre ispravno, ali kartica ostaje otvorena preko karte, a karta
ostaje na pregledu regije (zum ~5), gdje se elektrane od 10–100 MW i planirane još ne crtaju (`plant_minzoom` u
`pipeline/src/energymap/tiles.py`: 7). Filtar tada piše „Na ovom dijelu karte nema ničega iz ovog sloja”.
- [x] Klik na gumb zatvara karticu: `closeMenuOf(element)` u `share/PopoverMenu.tsx` zatvara izbornik u kojem je
  gumb (native `hidePopover`); kontekst nije moguć jer `GreenLight` sam crta svoj `PopoverMenu`.
- [x] Karta odleti do zemlje na zum 7 (`map/countryView.ts`: središte svake zemlje regije, zum = najmanji zum
  na kojem se crtaju sve osim najmanjih elektrana i planirane). Na računalu se na zumu 7 vidi cijela Hrvatska ili
  njezin veći dio, na mobitelu sredina zemlje. Uz smanjeno kretanje skok (postojeći `flyTo`).
- Alternative: pravila zuma u pločicama za filtrirani prikaz (odbačeno: novi build i veće pločice za jedan gumb);
  `fitBounds` granica zemlje (odbačeno: za Hrvatsku daje zum ispod 7, pa se vjetroelektrane opet ne vide).
- Provjera: vitest (zatvaranje kartice, središta svih zemalja), preview: sva tri gumba → kartica zatvorena, karta
  na Hrvatskoj, elektrane vidljive, filtar bez „nema ničega”.
- [x] PR #21, preview provjeren 2026-11-26: sva tri gumba zatvaraju karticu i vode kartu na Hrvatsku
  (`v=44.9,16.2,7`); vjetroelektrane istaknute, plin i ugljen u pogonu, vjetar i sunce u izgradnji i planirani
  vidljivi; sloj Elektrane bez „nema ničega” (ta obavijest ostaje samo uz vodove kad nema planiranih vodova, što je
  točno). Spojeno uz odobrenje vlasnika.

### 57-C raspored — 2026-11-26 (vlasnik: „nakon toga kreni s 57-C”)

Izmjereno na produkciji 2026-11-26 (Plomin iz poveznice, traka uživo otvorena, 760–1280 px):
- 760–1000 px: panel detalja (desno, 320 px) leži preko trake uživo (od 364 px do ruba) i preko gumba „Legenda”;
  filtri (lijevo, 340 px) i detalji zajedno ostavljaju karti uski procjep.
- 1001–1199 px: traka uživo ide 76 px pod detalje (pravilo `right: 388px` vrijedi tek od 1200 px).
- Zaglavlje: tražilica (najmanje 170 px) prekriva kraj imena na 1181–1290 px i 1321–1470 px (do 62 px), jer se
  opis uz ime skriva tek do 1320 px, a riječi na gumbima do 1180 px.
- Naslov detalja otvorenih iz poveznice dobiva vidljiv okvir fokusa (fokus iz 56-B, ne s tipkovnice).

#### 57-C1 raspored na tabletu i računalu (ovaj PR)
- [x] 721–1000 px: otvoreni detalji (i kartica dobrodošlice) zauzimaju mjesto filtara (lijevi stupac); filtri i
  gumb za njihovo skrivanje dok su detalji otvoreni nisu vidljivi ni dostupni tipkovnicom (`:has`, bez JS-a),
  zatvaranjem detalja vraćaju se. Desna strana ostaje karti, legendi i zumu.
- [x] 721–1000 px: traka uživo ostavlja mjesta sklopljenoj legendi (gumb „Legenda” desno dolje).
- [x] 1001–1199 px: traka uživo završava gdje počinju detalji (kao od 1200 px).
- [x] Od 1001 px: visoki detalji (elektrana s fotografijom) završavaju iznad sklopljene legende u istom kutu
  (nađeno na previewu: Plomin na 1100 px prekrivao je gumb „Legenda”; isto je bilo i prije).
- [x] Zaglavlje: opis uz ime skriva se do 1480 px, riječi na gumbima do 1300 px (izmjereno: tada nema preklapanja
  ni na jednoj širini 1000–1500 px).
- [x] Naslov detalja bez okvira fokusa kad fokus dođe iz programa (`:focus:not(:focus-visible)` i
  `tabindex=-1`); čitač zaslona ga i dalje čita.
- Usput: `useMediaQuery` (`app/useMediaQuery.ts`) za legendu koja do 1000 px počinje sklopljena; isti hook sada
  prati i smanjeno kretanje na karti (prije zasebna kopija u `MapView`).
- Alternative: na tabletu automatski skriti filtre u Reactu (odbačeno: mijenja zapamćeni izbor korisnika);
  detalji kao list odozdo kao na mobitelu (odbačeno: na 800×1000 pokrivaju kartu koju tablet ima).
- Rizici: `:has` nema u starim preglednicima (Firefox < 121): ondje ostaje današnje preklapanje, ništa ne puca.
- Provjera: e2e `layout.spec.ts` na 800 px (detalji ne preklapaju traku ni legendu, filtri skriveni) i zaglavlje
  bez preklapanja na 1200/1280/1400 px; preview 760/800/900/1000/1100/1280 px.
- [x] PR #22, preview provjeren 2026-11-26 (Plomin iz poveznice, traka uživo): 760–1000 px detalji lijevo na
  mjestu filtara, filtri skriveni, traka uživo i „Legenda” slobodni; 1100 i 1280 px traka završava prije detalja,
  detalji iznad legende; ime u zaglavlju nigdje pod tražilicom. Spojeno uz odobrenje vlasnika.

#### 57-C2 mobitel i ugradnja
Stanje na produkciji 2026-11-26 (390 px): legende nema ni na mobitelu ni u ugradnji na mobitelu (u ugradnji na
računalu je ima, sklopljenu); traka uživo na mobitelu ima tri retka objašnjenja ispod ljestvice i odlomak o
strelicama, pa kontrole i karta ostaju s malo mjesta; kad filtri sakriju sve, to piše samo u zatvorenom listu.
- [x] Mobitel: u donjoj traci uz „Filtri i pregled” gumb „Legenda” koji otvara legendu kao list (jedan list
  odjednom: otvaranje jednog zatvara drugi). U listu je legenda uvijek otvorena (bez vlastitog sklapanja).
- [x] Ugradnja na mobitelu: sklopljena legenda kao u ugradnji na računalu (desno dolje, iznad izvora).
- [x] Traka uživo: dva retka o boji (zemlja bez boje, Italija) i odlomak o strelicama idu u sklopivi dio
  „Kako čitati boje i strelice” (na svim širinama); naziv ljestvice, ljestvica i „Stanje … Izvor” ostaju vidljivi.
  Kontrole se lome prema širini same trake (container query), ne prozora: na tabletu s filtrima traka je široka
  oko 300 px i klizač se stiskao u točku (viđeno na previewu 57-C1); do 380 px klizač ima prvi red sam.
- [x] Obavijest na karti kad ništa od uključenoga nije na ovom dijelu karte (svi uključeni slojevi s pločicama
  prazni, nijedan drugi sloj uključen): „Ovdje nema ničega od uključenoga…” s gumbom „Poništi filtre” kad filtri
  nisu zadani. Čista funkcija `nothingShown(layers, emptyLayers)` u `map/inView.ts`.
- Alternative: legenda na mobitelu kao plutajući gumb na karti (odbačeno: sudara se s obaviješću i trakom
  statusa na vrhu karte, a raširena prekriva trake ispod karte).
- Provjera: vitest (`nothingShown`, legenda u listu otvorena, obavijest i gumb), e2e na mobitelu (gumb „Legenda”
  otvara list, filtri se zatvaraju); preview 390 px (obična i ugradnja), 1280 px (traka uživo).
- [x] PR #23, preview provjeren 2026-11-26: na mobitelu „Legenda” otvara legendu kao list, „Filtri i pregled” ga
  zamjenjuje; u ugradnji na mobitelu sklopljena legenda u kutu; traka uživo: „Kako čitati boje i strelice”
  sklopljeno, ljestvica i izvor vidljivi; na 800 px klizač 130 px u svom retku; prazna karta (vodovi filtrirani na
  Crnu Goru, prikaz Hrvatske) kaže „Na ovom dijelu karte nema ničega od uključenoga”, „Poništi filtre” je vraća.
  E2e je prvi put pao na vlastitom lokatoru (ista riječ i na čipu filtra), ne na aplikaciji. Spojeno uz odobrenje
  vlasnika. Serija 5.1 iz Faze 31 time je gotova.

## Faza 58 — Serija 5.3 iz Faze 31 (statične stranice) — 2026-11-26 (vlasnik: „nakon toga kreni s 5.3”)

Provjera 2026-11-26 (podagent, kod): od 14 nalaza riješeni su citat, razmaci u FAQ-u, oznake navigacije i
stranica 404 (postoji, isti stil); otvoreno ili djelomično ostalo je deset. Dva PR-a.

### 58-A oznake i tablice (ovaj PR)
- [x] Tablice: desno poravnati i bez lomljenja samo stupci s brojevima (sada svaki stupac osim prvog, pa i
  „Tehnologija”, „Država”, „Vrsta”); `table`/`linkedTable` u `seo/markup.ts` znaju koji su stupci brojevi.
- [x] `<th scope="col">` u zaglavljima i `<th scope="row">` za prvu ćeliju retka (sada obični `td`).
- [x] Stranica zemlje bez podataka o elektranama ili vodovima: rečenica „nema podataka” umjesto tablice samo sa
  zaglavljem.
- [x] API stranica: svaka adresa kao `GET`, poveznica u `<code>` i format (JSON, Atom); primjer objekta
  iz stvarnog popisa objekata (sada `osm-way-109`, id iz testnog skupa, na živoj stranici ne postoji).
- [x] Mrvice: „Zelena tranzicija” i plinske stranice (samo Hrvatska) dobivaju korak „Hrvatska” kao ostale
  stranice tema.
- [x] 404: naslov i uvod na oba jezika istog izgleda (stranica se poslužuje za sve adrese, i /en/).
- Napravljeno: stupac je brojčani kad su barem pola vrijednosti brojevi (`numericColumns` u `seo/markup.ts`), pa
  „nije navedeno” u stupcu snage ne mijenja poravnanje; red ima `<th scope="row">` istog izgleda; API adrese s
  `GET`, `<code>`, formatom i stvarnim primjerom objekta; „Primjer u JavaScriptu”; korak „Hrvatska” u mrvicama
  plina, terminala, skladišta i „Zelene tranzicije” (`croatiaCrumb`); 404 dvojezičan naslov, uvod i naslov
  poveznica, s poveznicom na kartu na engleskom.
- Provjera: vitest (`seo/*.test.ts`: scope, stupci, prazna zemlja, API primjer postoji u indeksu, mrvice), e2e
  `seo.spec.ts`; preview: najveće elektrane, zemlja, API, nepostojeća adresa, na 390 i 1280 px.
- [x] PR #24, preview provjeren 2026-11-26 (390 i 1280 px): najveće elektrane „Tehnologija” i „Zemlja” lijevo,
  „Snaga” desno, naziv kao zaglavlje retka, bez vodoravnog pomicanja; API: 5 adresa s GET i formatom, primjer
  `osm-relation-13844905` postoji (200); plin: Početna › Hrvatska › Plin; `/en/does-not-exist/` → 404 s naslovom na
  oba jezika. CI je dvaput pao na testovima sa starim HTML-om (L-084), ne na stranicama. Spojeno uz odobrenje
  vlasnika.

### 58-B podaci i tražilice — 2026-11-26 (vlasnik: „može, nakon toga kreni s 58-B”)
- [x] IndexNow samo za stranice promijenjene u ovom izdanju: manifest dobiva `releasedOn` (dan izdanja), a
  `changedUrls` (`seo/indexnow.ts`) bira stranice čiji je `lastmod` taj dan, i nove stranice koje manifest ne zna;
  bez manifesta ili bez `releasedOn` (stari manifest) javlja sve kao prije. `notify.ts` ispisuje „N od M stranica”.
- [x] Prerender provjerava satne podatke uživo i vremeplov istim provjerama kao karta: `checkLive`
  (`data/live.ts`) i `checkTimeline` (`data/timeline.ts`) sada su izvezene i zajedničke; stupac kraći od broja
  sati ili godina ruši build stranica (kao `checkedHistory` i `checkedRenewables`), umjesto da dođe na stranicu.
- [x] „Zelena tranzicija”: opis, `variableMeasured`, `isBasedOn` i licence slažu se od prikazanih odjeljaka
  (`TRANSITION_TOPICS`: službeni udio, udio u proizvodnji, CO₂, instalirana snaga, izgradnja, slobodni kapacitet);
  stranica samo s Eurostatovim udjelom više ne obećava CO₂ ni HEP ODS.
- [x] „Bez godine puštanja u pogon”: rečenica sada kaže da je to broj elektrana svih vrsta (tablica iznad ima samo
  obnovljive). Točan broj samo obnovljivih traži podjelu `undated` po tehnologiji u pipelineu
  (`pipeline/src/energymap/timeline.py`) i novi build podataka: zapisano kao mogući nastavak, ne radi se sada.
- Provjera: vitest (`changedUrls`, `releasedOn` u manifestu, `checkLive`, `checkTimeline`, opis i JSON-LD
  „Zelene tranzicije” samo s Eurostatom, rečenica „svih vrsta”); preview: „Zelena tranzicija” opis i JSON-LD.
- [x] PR #27, preview provjeren 2026-11-26: `seo-manifest.json` ima `releasedOn` (8390 stranica); „Zelena
  tranzicija” na stvarnim podacima prikazuje sve odjeljke, pa opis, šest mjerenih veličina, izvori i četiri licence
  ostaju potpuni kao prije; nova rečenica „… svih vrsta: 98.” Kraći opis za stranicu s manje odjeljaka pokriva
  jedinični test. Spojeno uz odobrenje vlasnika. Serija 5.3 iz Faze 31 time je gotova.

## Faza 59 — PWA: instalacija i zadnje viđeno bez mreže — 2026-11-26 (vlasnik: „napravi i pwa od ovoga”;
odabrao „Instalacija + zadnje viđeno”)

Stanje: `public/site.webmanifest` postoji (ikone 192/512), ali `display: browser`, pa se ne instalira; service
workera nema; CSP već dopušta `worker-src 'self'`.

Cilj: GridAtlas se instalira kao aplikacija (vlastiti prozor, ikona, prečaci), a bez mreže otvara zadnju verziju
aplikacije i zadnje dohvaćene podatke, uz jasnu obavijest. Dijelovi karte koji nisu bili otvoreni ostaju prazni.

- [x] Manifest: `display: standalone`, `id: "/"`, prečaci „Karta”, „Proizvodnja kroz vrijeme”, „Tokovi i cijene
  uživo” (`/?p=energy`, `/?live=1`), `categories`. Ikone ostaju (maskable tek uz ikonu sa sigurnom zonom).
- [x] Service worker `src/pwa/sw.ts`, još jedan ulaz postojećeg Rollup builda s fiksnim imenom `sw.js` (kao
  `learn-live.js`), bez uvoza. Pravila u čistoj funkciji `strategyFor(request)` (`src/pwa/strategy.ts`):
  - stranice: prvo mreža, bez mreže spremljena kopija (ključ bez upita, `?v=…&sel=…` ne množi kopije), inače `/`
    ili `/en/`;
  - `/assets/*` (imena s hashom): prvo predmemorija;
  - JSON podataka (`DATA_BASE_URL`) i `/api/*.json`: prvo mreža, bez mreže zadnja kopija (ključ bez `?t=`);
  - zahtjevi s `Range` (PMTiles), MapTiler, analitika, sve osim GET: ne diraju se.
- [x] Ispravak nakon pregleda (prije PR-a): predmemorije nisu vezane uz izdanje (`gridatlas-pages`, `-assets`,
  `-data`, svaka s gornjom granicom broja kopija). Verzionirana predmemorija aplikacije brisala bi pri aktivaciji
  novog SW-a upravo datoteke novog izdanja koje je stari SW spremio. Pri instalaciji SW sprema `/`, `/en/`,
  `current.json` i popis datoteka koji build upiše u `sw.js` (`vite/swPrecache.ts`): ulaz i njegovi uvozi, dio s
  kartom, MapLibreov worker, njihovi stilovi i fontovi. Bez toga prvi posjet bez mreže ima stranicu, ali ne i kod.
- [x] Registracija u `main.tsx` samo u produkcijskom buildu; `_headers`: `/sw.js` bez dugog predmemoriranja.
- [x] Obavijest bez mreže: `useOnline` (`navigator.onLine` i događaji, i poruka SW-a: na previewu je bez mreže
  `navigator.onLine` ostao `true`, kao i na Wi-Fiju bez interneta, pa SW javlja stranici je li podatke dao s mreže
  ili iz kopije, `src/pwa/dataSource.ts`; `/sw.js` iz toga uvozi samo tip, a build pada ako `sw.js` ikad uveze dio) → „Nema veze s mrežom: prikazani su zadnji
  spremljeni podaci.” na mjestu obavijesti na karti; nestaje kad se veza vrati.
- [x] e2e: Playwrightov `page.route` ne vidi zahtjeve koje šalje service worker, a 27 e2e datoteka podmeće podatke;
  zato `serviceWorkers: "block"` u `playwright.config.ts`, a `e2e/pwa.spec.ts` ga dopušta i provjerava baš prvi
  posjet: nakon njega su kod aplikacije i karte spremljeni, a ponovno učitavanje bez mreže prikazuje zaglavlje,
  datum podataka i obavijest (računalo i mobitel). Lokalno (instalirani
  Chrome): PWA testovi prolaze, `map`/`alert`/`layout` prolaze s jednim radnim procesom (s više njih karta lokalno
  ne stigne do „ready” u 15 s zbog softverskog WebGL-a, ne zbog promjene).
- Alternative: `vite-plugin-pwa`/Workbox (odbačeno: nova ovisnost i generirana pravila za ono što stane u stotinjak
  redaka); predmemoriranje pločica (odbačeno vlasnikovim izborom; 206 odgovori se ne mogu spremiti u Cache API).
- Rizici: zastarjela aplikacija nakon objave (stranice idu prvo na mrežu, a neuspjelo učitavanje dijela već nudi
  „Učitaj ponovno”, 56-A); veličina predmemorije podataka (samo JSON koji je stvarno dohvaćen; stara izdanja se
  brišu s novim izdanjem SW-a); e2e radi na produkcijskom buildu, pa SW radi i u testovima.
- Provjera: vitest (`strategyFor`, `useOnline`, obavijest, manifest), e2e: SW registriran, ponovno učitavanje bez
  mreže (`context.setOffline`) prikazuje kartu i obavijest; preview: Chrome nudi instalaciju, Lighthouse PWA
  provjere, rad bez mreže.
- [x] PR #25, preview provjeren 2026-11-26 (Chrome, računalo i mobitel): manifest bez grešaka (jedina prepreka
  instalaciji u testu je privatni prozor), SW aktivan, nakon prvog posjeta spremljeno 29 datoteka koda (ulaz, karta,
  MapLibreov worker, fontovi), `/`, `/en/` i `current.json`; bez mreže stranica se otvara sa zaglavljem, datumom
  podataka i obaviješću „Nema veze s mrežom”. Prva provjera obavijesti tražila ju je prerano (4 s), pa je izgledalo
  da je nema; poruka SW-a o izvoru podataka svejedno ostaje (Wi-Fi bez interneta). Napomena: Playwrightovo
  isključivanje mreže ne vrijedi za zahtjeve samog SW-a, pa se put poruke „cache” provjerava jediničnim testom.
  Ostaje otvoreno: pločice karte (PMTiles, dohvat po dijelovima) se ne spremaju, pa je karta bez mreže prazna i
  ondje gdje je bila otvorena; tekst obavijesti to ne kaže točno → 59-B. Spojeno uz odobrenje vlasnika.

### 59-B pločice karte bez mreže — 2026-11-26 (vlasnik: „može, nakon toga kreni s 59-B”)
Nalaz previewa 59: pločice (PMTiles) se ne spremaju, pa je karta bez mreže prazna i ondje gdje je bila otvorena, a
obavijest kaže da su prazni samo dijelovi koji nisu bili otvoreni.

Činjenice: sve pločice su pod `builds/<id>/*.pmtiles` i poslužuju se kao nepromjenjive (`immutable`, ETag); PMTiles
(4.5) traži dijelove s `range: bytes=a-b`, uvijek iste za isti dio karte, i provjerava da im je ETag isti kao
zaglavlju; Cache API ne sprema odgovor 206.
- [x] `strategyFor`: zahtjev s `Range` za `.pmtiles` s adrese podataka → „tiles” (ostali `Range` i dalje mimo SW-a).
- [x] SW „tiles”: prvo predmemorija (adrese su nepromjenjive, pa je to brže i s mrežom), ključ = adresa + raspon
  (`tileKey`); spremljeno kao 200 s tijelom, `Content-Range` i `ETag`, posluženo natrag kao 206 s istim zaglavljima;
  odgovor 200 (poslužitelj bez raspona) se ne sprema. Predmemorija `gridatlas-tiles`, najviše 2000 dijelova.
- [x] e2e: Playwright ne može oduzeti mrežu zahtjevima samog SW-a (ni `setOffline` ni `context.route`, ni uz
  `PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS`; provjereno mutacijom: s isključenim posluživanjem kopija test
  „bez mreže” je i dalje prolazio). Zato test provjerava ono što kartu čini neovisnom o mreži: nakon jednog posjeta
  pod SW-om dijelovi su spremljeni, a pri sljedećem učitavanju karta ih dobiva iz predmemorije (zaglavlje
  `X-GridAtlas-Kept`); mutacijom provjereno da tada pada. Isto ograničenje znači da ni e2e iz PR-a #25 nije stvarno
  bio bez mreže za SW: dokazao je da je sve spremljeno, a pravi rad bez mreže provjerava se na previewu preko
  lokalnog proxyja koji se ugasi (tada mreže nema ni za SW).
- [x] Pravi test bez mreže (proxy) na previewu PR-a #25: stranica se otvara iz kopija (zaglavlje, datum podataka,
  karta „ready”), ali obavijesti nema: poruka SW-a o kopiji `current.json` stigla je prije nego što je karta
  slušala (preglednik poruke isporučuje čim se dokument učita). Sada `useOnline` sluša od učitavanja koda aplikacije
  (`listenToWorker`), s testom za poruku koja stigne prije karte. L-086.
- [x] Obavijest nestaje čim preglednik javi da je mreža opet tu (e2e u CI-ju: ostajala je do sljedećih podataka).
- [x] PR #26, preview provjeren 2026-11-26 pravim prekidom mreže (Chrome preko lokalnog proxyja koji se ugasi;
  provjera da mreža stvarno nije dostupna): nakon posjeta Rijeci spremljeno 16 dijelova pločica; bez mreže karta
  iscrtana u cijelosti (vodovi, elektrane), bez „nema ničega”, zaglavlje i datum podataka; uz preglednik koji zna
  da je offline (kao u načinu rada u zrakoplovu) i obavijest „Nema veze s mrežom”. Samo uz ugašeni proxy obavijesti
  nema s pravom: `current.json` dolazi iz HTTP predmemorije preglednika, a `navigator.onLine` ostaje `true`.
  Spojeno uz odobrenje vlasnika.
- Alternative: spremati cijele `.pmtiles` datoteke (odbačeno: desetci MB po sloju); prvo mreža za pločice
  (odbačeno: adrese su nepromjenjive, a svaki pomak karte išao bi na mrežu i pisao u predmemoriju).
- Rizici: veličina (dijelovi su mali; 2000 × do nekoliko desetaka kB); ETag mora ostati isti kao u zaglavlju.
- Provjera: vitest (`strategyFor`, `tileKey`, pretvorba 206 ↔ spremljeno), e2e (gore), preview: posjet, pa bez mreže
  ista karta s vodovima.

## D3 — graf vremeplova čitljiv — 2026-11-26 (vlasnik: „spoji i kreni s D3”)
Stanje na produkciji (1280 i 390 px, `?y=1990`): graf je visok 56 px; okomite osi nema, samo natpis „vrh grafikona:
200 GW” u sredini ispod; na vodoravnoj su samo 1888. i 2026., pa se ne vidi kada je mreža rasla.
- [x] Graf viši: 96 px (72 px na mobitelu).
- [x] Okomita os: dvije isprekidane crte, na pola vrha i na vrhu (`yTicks`; vrh je 1, 2 ili 5 × 10ⁿ, pa je i
  polovica okrugla), s oznakom snage uz svaku; natpis „vrh grafikona” odlazi.
- [x] Vodoravna os: okrugle godine između krajeva (`yearTicks`: korak 25 ili 50 godina prema rasponu), na mjestu
  koje odgovara klizaču (`yearX`); krajevi ostaju.
  Na previewu su se „1888.” i „1900.” preklapale (1900. je 8 % od kraja, a oznaka ~36 px na grafu od ~240 px):
  godina dobiva oznaku tek 15 % od kraja.
- Alternative: graf s knjižnicom grafikona (odbačeno: traka je lagana i crta se sama, bez lijenog učitavanja).
- Provjera: vitest (`yTicks`, `yearTicks`, TimeBar: oznake osi), preview 1280 i 390 px.
- [x] PR #29, preview provjeren 2026-11-26 (1280, 390 i 360 px; svijetlo i tamno): graf viši, crte 100 i 200 GW
  s oznakama, godine 1888., 1950., 2000., 2026. bez preklapanja (izmjereno). Spojeno uz odobrenje vlasnika.

## D4 — statične stranice: brojke i graf — 2026-11-26 (vlasnik: „nakon toga kreni s D4”)
Stanje na produkciji: stranica zemlje već ima ključne brojke i grafove (Faza 54-3), samo nema sliku karte (odjeljak
„Karta” je poveznica). Stranice tema (npr. „Hidroelektrane u Hrvatskoj”) su gola tablica; registar gradova su
tablice po zemljama. Usput: neke hrvatske elektrane nose engleska imena iz GEM-a („Senj II hydroelectric plant”) —
podaci, zasebno.

### D4-A stranice tema (ovaj PR)
- [x] Ključne brojke na vrhu (`keyFigures`): broj na karti; uz elektrane i podatkovne centre i zbroj upisane snage
  te najveći (snaga, ime ispod).
- [x] Graf deset najvećih (`rankBars`, traka u odnosu na najveći, ime s poveznicom) iznad tablice; tablica ostaje
  cijela (sadržaj za tražilice, poveznice na objekte).
- Provjera: vitest (`seo/topics.test.ts`: brojke i graf na stranici hidroelektrana, bez grafa za trafostanice),
  preview 1280 i 390 px.
- [x] PR #30, preview provjeren 2026-11-26 (1280 i 390 px): hidroelektrane u Hrvatskoj — „Na karti 34”, „Zbroj
  upisane snage 2,27 GW”, „Najveći objekt 538 MW, Hidroelektrana Zakučac”, deset traka pa cijeli popis;
  trafostanice samo broj (619), bez grafa; bez vodoravnog pomicanja. E2e je prvi put pao na vlastitom lokatoru
  (ista poveznica sada i u grafu), ne na stranici. Spojeno uz odobrenje vlasnika.

### D4-B slika karte — PLAN 2026-11-28 (vlasnik: „pregledaj Fazu 32 pa kreni s D4-B”), čeka potvrdu plana
Cilj: na `/zemlja/{zemlja}/` i na stranicama tema mala karta zemlje s točkama po snazi i boji izvora, s poveznicom
na interaktivnu kartu. To je prvi pogled posjetitelja s tražilice.

Stanje (provjereno): obrisi zemalja postoje samo u `boundaries.pmtiles`; `countries.ndjson` se ne objavljuje.
Točke već postoje: `plantgrid.json` (sve elektrane, i bez imena, u ćelijama 0,25°, po izvoru i MW, 111 kB) i
`search.json` (imenovani objekti s koordinatama, iz njega rade stranice tema).

Pristup:
- **P1 pipeline:** novi mali proizvod `outlines.json` uz svaki build: obrisi zemalja regije i susjeda u
  `MAP_BBOX`, pojednostavljeni (oko 0,02°) i zaokruženi na 2 decimale; Natural Earth (javno dobro, već u
  atribuciji). Validacija: svaka zemlja regije ima poligon. Test veličine (cilj ispod 60 kB).
- **P2 web (`seo/mapPicture.ts`):** ugrađeni SVG, bez novih datoteka (ne troši `PAGES_FILE_LIMIT`).
  - Projekcija: ekvidistantna s korekcijom cos(širine) oko središta zemlje; viewBox s rubom od susjeda.
  - Crta zemlju (ispuna), susjede (tiše) i točke: na stranici zemlje ćelije iz `plantgrid.json` (krug po
    površini ∝ MW, boja prevladavajućeg izvora `t-{tech}`, iste klase kao trake); na stranici teme objekti
    teme iz `search.json` (najviše `HUB_ROWS`, kao tablica).
  - Teme bez snage (trafostanice, punionice): točke iste veličine.
  - Boje iz CSS varijabli, pa radi i tamna tema. `role="img"`, `<title>` i rečenica ispod („Na karti 34
    hidroelektrane; najveća Zakučac, 538 MW”), poveznica „Otvori na karti”.
  - Proračun: do 20 kB HTML-a po slici (cjelobrojne koordinate u viewBoxu 0–1000, relativne naredbe putanje);
    test to drži.
- **P3 prerender:** `outlines.json` i `plantgrid.json` učitavaju se kao neobavezni. Bez njih stranica ostaje
  kakva je danas (poveznica na kartu), kao kod instalirane snage.

Razmotreno:
- Čitanje `boundaries.pmtiles` u Nodeu: nova ovisnost (dekoder MVT-a) za ono što pipeline već ima u memoriji.
  Odbijeno.
- Slika iz pločica (PNG u pipelineu): treba render poslužitelja i ne prati temu. Odbijeno.
- Natural Earth datoteka u repozitoriju weba: dva izvora istih granica. Odbijeno.
- Zasebne `.svg` datoteke: troše ograničenje datoteka i ne mijenjaju boje s temom. Odbijeno.

Rizici:
- Slika se vidi tek nakon idućeg builda podataka (ponedjeljni `osm-scheduled` ili ručno `osm-build`). Preview
  grane pokazuje samo da ništa nije pokvareno, kao kod 33-2b; zato bih nakon spajanja P1 pokrenuo ručni build.
- Italija je velika i duga: viewBox po obliku zemlje, visina ograničena.
- Male zemlje (ME) i Krško: točka NE Krško crta se u Sloveniji, kako je i na karti.

Provjera: pytest (oblik, pojednostavljenje, veličina, nedostaje zemlja → greška), vitest (projekcija, prazna
zemlja, jedna točka, proračun bajtova, bez podataka nema odjeljka), preview na 360, 390 i 1280 px u svijetloj i
tamnoj temi nakon builda.

Redoslijed: PR 1 je P1 (pipeline). Nakon spajanja ručni `osm-build`, pa PR 2 s P2 i P3 nad stvarnim
`outlines.json`.

- [x] P1 (2026-11-28, grana `faza-d4b-slika-karte`): `products.outlines` (obrisi u `REGION_BBOX`, pojednostavljeni
  0,02°, zaokruženi na 2 decimale, samo vanjski prsten, bez otočića ispod 0,002 °² i ponovljenih točaka; zemlja
  iz opsega bez obrisa ruši build). `outlines.json` se objavljuje kao neobavezni proizvod, pokazivač `outlines`
  u `current.json` (web ga zasad ne čita; shema nije stroga). Testovi +4 i provjera objave.
  - Veličina na stvarnim podacima vidi se tek u buildu; datoteku čita samo prerender, ne preglednik, pa cilj od
    60 kB nije uvjet.
  - Spojeno (PR #41); ručni `osm-scheduled` (run 46173853855) objavio je build 20261128T183625Z s
    `outlines.json`: 48,8 kB, 27 zemalja (HR 18 poligona s otocima, IT 11, GR 20).
- [x] P2/P3 (grana `faza-d4b-slika-karte-2`): `data/outlines.ts` (shema), `seo/mapPicture.ts` (SVG: zemlja,
  susjedi u okviru, krugovi po snazi i boji izvora, najviše 300, koraci obrisa kraći od 3/1000 širine
  izostavljeni), slika u odjeljku „Karta” na `/zemlja/{zemlja}/` (imenovane elektrane) i na stranicama tema
  (objekti teme), pokazivač `outlines` u `current.json`, prerender ga čita. Testovi +6.
  - Lokalno 7 testova mjesečnih izvještaja pada na isteku 5 s i bez ovih promjena (sporo računalo), ne zbog
    njih.
- [x] Preview (2026-11-28, PR #42): `/zemlja/hr/` (svih 275, 1280 svijetla, 390 tamna), `/zemlja/hr/hidroelektrane/`
  (svih 34, 360), `/zemlja/it/` (300 od 2.659, najveći po snazi), `/zemlja/me/` (tamna), `/zemlja/hr/trafostanice/`
  (300 od 620, jednake točke); bez vodoravnog pomicanja. Popravci iz pregleda: jasnije more; točke bez snage 5 px
  i bez rečenice o snazi; susjed se crta kad mu se obris preklapa s okolinom okvira; slika zadržava svoj omjer
  i centrirana je (široki stupac više ne pokazuje odrezane obrise); okvir ne prelazi okvir obrisa (pruga mora
  uz lijevi rub Italije). Ograničenje veličine u testu 32 kB (Italija 29 kB HTML-a, oko 8 kB preko mreže).

## Imena elektrana na hrvatskom — 2026-11-26 (vlasnik: „nakon toga kreni s imenima elektrana”)
Stanje: ~2200 elektrana (IT 1755, AT 152, HR 78, BA 71, RS 68, HU 47, ME 33, SI 24) nosi GEM-ovo englesko ime
oblika „<ime> <opis>”: „Senj II hydroelectric plant”, „Apelovac solar farm”, „Brda Umovi wind farm”, „Ajka Power
Plant”; spojeni zapisi uzimaju OSM-ovo ime, pa su to zapisi samo iz GEM-a ili bez OSM imena.
- [x] `plantName(name, technology, lang)` (čista funkcija): na hrvatskom prepoznaje engleski opis na kraju imena
  („solar farm”, „wind farm”, „hydroelectric plant”, „power station”, „power plant”, uz dodatke „Pumped Storage”,
  „floating”, „offshore”, „gas”, „CHP”… i rimski broj iza) i umjesto njega stavlja hrvatski naziv vrste iz
  tehnologije ispred imena: „Hidroelektrana Senj II”, „Sunčana elektrana Apelovac”, „Reverzibilna hidroelektrana
  Blaca”, „Plutajuća vjetroelektrana Abruzzo 1”. Vlastito ime se ne dira; na engleskom ime ostaje kakvo jest;
  ime bez prepoznatog opisa (OSM-ova hrvatska imena, „TE Plomin”) ostaje isto.
- [x] Gdje se prikazuje: tooltip i naslov detalja na karti, rezultati tražilice, stranice objekata (naslov, opis,
  susjedi, JSON-LD), stranice tema i najvećih elektrana. Otvoreni API zadržava izvorno ime (podaci).
- Ne pokriva: natpise na samoj karti (crta ih MapLibre iz pločica; njegovi izrazi nemaju regularne izraze) i
  zašto se neke poznate elektrane (HE Dubrovnik) nisu spojile s OSM-om — to je posebna provjera spajanja.
- Provjera: vitest (`plantName`: primjeri i ne-primjeri), testovi stranica; preview: hidroelektrane u Hrvatskoj,
  tražilica „Senj”.
- Napravljeno: `i18n/plantName.ts`, `I18n.plantName`, `displayName` za statične stranice (JSON-LD dobiva i
  `alternateName` s izvornim imenom kad se razlikuje).
- [x] PR #31, preview provjeren 2026-11-26: „Hidroelektrane u Hrvatskoj” — „Hidroelektrana Senj II”,
  „Hidroelektrana Dubrovnik”; engleska stranica izvorna imena; tražilica „Senj” — „Vjetroelektrana Senj (Norinco)”,
  „Hidroelektrana Senj II”…; detalji „Hidroelektrana Senj II”. Ne pokriva rijetke oblike poput „Lika-Senj County
  solar project” („project”, „County”): ostavljeni kakvi jesu, bez pogađanja prijevoda.

## Provjera spajanja OSM–GEM — 2026-11-26 (vlasnik: „može, kreni s provjerom spajanja”)
Nalaz (build 20261123T134649Z, 13 462 elektrane: 9584 samo OSM, 2757 samo GEM, 1017 spojene):
- **HE Dubrovnik nije greška spajanja.** U OSM-u je `relation/19686395` (power=plant, type=multipolygon), ali
  su joj „outer” članovi tuneli, cjevovodi i ispusti (17 otvorenih putova), ne obrub. osmium takav lik ne
  sastavi, pa elektrana ne stigne do `extract` i nitko to ne broji. Ni sastavljeni dijelovi ne daju upotrebljiv
  položaj (~15 km dalje). GEM zapis stoji na pravom mjestu, s imenom „Hidroelektrana Dubrovnik”. Popravak je u
  OSM-u (oznake elektrane na zgradu `way/843297503`, ili relacija samo s tim obrubom) — to je objava, ne radim je.
- **Stvarna greška: dvostruke elektrane.** 38 parova iste vrste, ≤ 0,5 km, snaga unutar 10 %, nije spojeno jer se
  imena razlikuju: Paks / Paksi Atomerőmű (0,35 km, 2027 / 2000 MW), Mratinje / HE Piva (342 / 342), Achensee
  Jenbach / Achenseekraftwerk, La Casella / „Edoardo Amaldi”, HR „Zadar County solar project I” / SE Obrovac…
  Na karti su dvije točke, a zbrojevi broje dvaput: „Nuklearne elektrane u Mađarskoj” pokazuju 6,56 GW
  (Paks 2,03 + Paksi Atomerőmű 2 + Paks II 2,53).
- Ostatak (2293 samo-GEM zapisa bez OSM elektrane iste vrste unutar 2 km) nije spajanje: vjetroelektrane u OSM-u
  često imaju samo pojedinačne turbine (Senj, Krs-Padene, Korlat), mala sunčana polja nisu ucrtana, ili je OSM
  lik pokvaren kao kod Dubrovnika. 160 bliskih parova s različitom ili nepoznatom snagom ostaje za pregled.

Plan:
- [x] `conflate.evaluate`: novo pravilo prihvaćanja — poznata ista obitelj, udaljenost ≤ `SAME_SPOT_KM`, obje snage
  poznate i unutar 10 %, isti status. Ocjena ispod svakog spajanja po imenu, da ne uzme OSM elektranu koju bi
  dobilo spajanje po imenu.
- [x] Zaštita od dvoznačnosti: ako pravilo zadovoljavaju dvije OSM (ili dvije GEM) elektrane za isti zapis, par ide
  u pregled, ne spaja se (realan lažni slučaj: dva susjedna sunčana polja slične snage). Test: Paks (spaja),
  dva susjedna polja (ne spaja), različita snaga (ne spaja), postojeća spajanja po imenu nepromijenjena.
- [x] `extract`: brojati i zapisati u log power=plant multipoligone koji se nisu sastavili (id-jevi relacija viđeni
  kao relacija bez nastalog Area) → `stats["plant_area_not_assembled"]`, da se sljedeći „Dubrovnik” vidi u buildu.
- [x] Jasni parovi malo izvan pravila (Jablanica 4,3 km, Sarroch 0,55 km, Laakirchen 0,57 km, Taranto offshore)
  → `force` u `overrides/conflation.yaml`, ne širenje pravila.
- [x] Stranice spojenih GEM zapisa (`/objekt/gem-…`) nestaju: `_redirects` iz prerendera — za svaki spojeni zapis
  GEM `sourceId` iz `provenance` → stranica OSM objekta (oba jezika), da nema novih 404 u Search Consoleu.
- Provjera: pytest; stvarni `evaluate`/spajanje grane na zapisima iz objavljenog `plants.ndjson` (samo-OSM i
  samo-GEM, `approximate=False`) — popis novih parova (~33–38) i nijedno postojeće spajanje promijenjeno;
  nakon builda: HU nuklearne ≈ 4,5 GW, Paks jedna točka.
- Napravljeno: `conflate.same_capacity`, `Candidate.by_capacity` (izvještaj `byCapacity`), `stats.matched_by_capacity`;
  `extract`: `stats.multipolygon_not_assembled` + upozorenje s id-jevima relacija (relacija se broji kao sastavljena
  tek kad iz nje nastane točka: osmium za HE Dubrovnik-oblik napravi Area bez valjanog lika); `overrides`: 4 `force`;
  web `seo/moved.ts`: `movedPages` (samo stranice koje su bile objavljene — iz prošlog SEO manifesta; prenose se u
  `moved` manifesta dok cilj ima stranicu; stranica koja se opet objavljuje nikad se ne preusmjerava) i
  `redirectsFile` (`_redirects`, 301, najviše 2000 — Cloudflare ostale ne čita, pa build to kaže). `AssetSource`
  dobiva `sourceId`.
- Provjereno: pytest (osim `test_tiles` i `test_gem_build` attribution — padaju samo na Windowsu, i na `main`),
  mypy --strict, ruff; namjerno pokvarena pravila (bez zaštite od dvoznačnosti, ocjena iznad imena, bez provjere
  statusa, prag 50 %) — svako hvata po test. Stvarni kod na objavljenom `plants.ndjson`: 34 spajanja po snazi +
  4 ručna, 0 novih po imenu (postojeća spajanja nedirnuta); svih 34 provjereno okom (Paks, Piva, Achensee, Ferrara,
  HR: SE Obrovac, Vis, Donja Dubrava, Palinovec, Konjščina…). vitest (report.test samo pod opterećenjem, sam 15/15).
- Napomena: preview pokazuje samo da ništa nije pokvareno — spajanja nastaju tek u sljedećem buildu podataka
  (`osm-scheduled`/`osm-build`), a `_redirects` u deployu weba koji ga slijedi (web.yml, `workflow_run`, sa
  `SITE_URL` → čita živi `seo-manifest.json`). Slaba točka: ako se živi manifest u tom deployu ne pročita
  (samo upozorenje), stranice GEM zapisa ispadnu iz manifesta i preusmjeravanje za njih više ne nastaje.
- [x] **Nakon sljedećeg builda podataka:** `/zemlja/hu/nuklearne-elektrane/` — 3 zapisa, ≈ 4,5 GW;
  `curl -sI https://gridatlas.eu/objekt/gem-L100000500197-operating/` (i `/en/asset/…`) → 301 na
  `/objekt/osm-relation-7671467/`; `_redirects` ≈ 58–60 redaka (30 živih GEM stranica, 29 s ciljem); u logu builda
  `matched_by_capacity` ≈ 34 i upozorenje s `relation/19686395`. Ako je upozorenje bučno (multipoligon preko
  granice sastavljen u susjednom izvatku), uspoređivati id-jeve nakon `merge`, ne po izvatku.
  **Provjereno uživo 2026-11-27** (build 20261127T065206Z, run 45953055868): HU nuklearne 3 zapisa, 4,56 GW
  (prije 6,56); obje stare adrese Paksa 301 na `osm-relation-7671467`; `moved` u manifestu 62 (svi ciljevi
  objavljeni); spojeno 1056, od toga 34 po snazi i 4 ručno. Upozorenje: `relation/19686395` (HR i BA izvadak),
  `relation/6271685` (Đerdap II, RS), `relation/2891012` (AT) — nije bučno, ostaje po izvatku.
- [x] PR #32, preview provjeren 2026-11-26 (regresije, podaci isti kao na produkciji): početna, /en/, HU nuklearne,
  stara GEM stranica Paksa i stranica `osm-relation-7671467`, hidroelektrane HR, /api/ — sve 200; SEO manifest
  8390 stranica, bez `moved` i bez preusmjeravanja (ništa još nije spojeno, kako se i očekuje).

## Geofabrik s GitHubova poslužitelja — 2026-11-27 (vlasnik: „može, dodaj oboje”)

Stanje: build s objavom 27. 11. pao je dvaput na preuzimanju („Network is unreachable”). Dijagnostika iz
osm-build (run 45952854325) na drugom runneru: IPv4 HTTP 200 za 1 s, IPv6 nema puta. Kao u L-082: neki
runneri dobiju odbijanje na IPv4, drugi ne; poruka o IPv6 samo je zadnja greška. Prisilni IPv4 zato ne bi
pomogao (odbačeno).

- [x] Dijagnostički korak (kao u osm-build) i u osm-scheduled, prije preuzimanja; nikad ne obara build.
- [x] Preuzimanje u zasebnom poslu `download`; ako ne uspije, posao `download-again` pokušava još jednom na
  novom runneru (nova adresa). Build (`update`) preuzima izvatke iz cachea tog pokretanja i sam se više ne
  spaja na Geofabrik.
- [x] Prijava greške kao issue i kad oba preuzimanja padnu (tada se `update` ne pokreće).
- [x] Test pravila (test_workflow_rules.py): poslovi, uvjeti, cache bez promašaja, dijagnostika prije
  preuzimanja; prekidač rasporeda i dalje na svakom poslu.
- Razmotreno: ponovno pokretanje cijelog runa iz posla na kraju (`gh run rerun --failed`) — ne može dok
  run još traje; pokušaj u istom poslu — isti runner, ista adresa.
- Provjera: testovi pravila; actionlint ako je dostupan; sljedeći ručni osm-scheduled.
- Izvan opsega: ručni osm-build nema ponovni pokušaj (pokreće ga osoba, koja vidi dijagnostiku i može ga
  pokrenuti ponovno).

## Napomena o Krškom — 2026-11-27 (vlasnik: „može, kreni s napomenom za Krško, i na javnim stranicama”)

Cilj: gdje god se prikazuje proizvodnja, potrošnja ili uvoz Hrvatske ili Slovenije, reći da je NE Krško u
Sloveniji, a pola njezine proizvodnje pripada Hrvatskoj (HEP), pa je ENTSO-E i Eurostat vode kao slovensku
proizvodnju, a hrvatski dio kao uvoz. Izračuni ostaju po teritorijalnom načelu (usporedivi s izvorima).

**Brojka:** pola slovenske nuklearne proizvodnje (ENTSO-E `nuclear`; Krško je jedina nuklearka u Sloveniji)
u istom satu, danu, mjesecu ili godini. Ako podatka nema ili je 0 (remont), rečenica bez brojke ne ide u
vremenske prikaze; stalne stranice (Krško, zemlja) imaju rečenicu bez brojke.
Ne preuzimamo brojke iz zalijepljenog teksta (15–16 %, 30–40 %), ni tvrdnju o EU ciljevima.

Rečenica ne kaže „od uvoza”: u satu ili mjesecu kad Hrvatska izvozi to ne bi bilo točno.

- [x] K1 `web/src/data/krsko.ts`: udio (0,5), zemlje, `krskoHalf(siNuclear)`; i18n ključevi hr/en.
- [x] K2 Karta, kartica sastava struje (`MixCard`), sat: HR i SI.
- [x] K3 Slika izvora za dijeljenje (dan, mjesec; `sourcesCard`/`sourcesText`): HR i SI.
- [x] K4 Energetski pregled (`EnergyView`: prsten i raspon) i CSV raspona: HR i SI.
- [x] K5 Javni mjesečni izvještaj (`seo/report.ts`): rečenica uz „pokrila je X potrošnje” i stavka metode.
- [x] K6 `/proizvodnja/hr/` i `/proizvodnja/si/` (godina): rečenica u uvodu.
- [x] K7 Stranica NE Krško i `/zemlja/hr/`, `/zemlja/si/`: stalna rečenica s poveznicom.
- Izvan opsega: usporedba zemalja (nema rečenice o uvozu), zeleno svjetlo i punionice (već kažu „bez
  uvoza”), tablica tokova po granici (sirovi tokovi), stranica Edukacija (opći tekst; priča već ima korak).
- Razmotreno i odbijeno: prekidač „računaj Krško kao domaće” (dvije inačice svakog izračuna).
- Provjera: testovi uz svaku točku (TDD), cijeli vitest, tsc, lint, Prettier; preview: kartica na karti,
  energetski pregled za HR i SI, mjesečni izvještaj, `/proizvodnja/hr/`, stranica Krškog, obje jezične inačice.
- Napravljeno (grana `faza-krsko`):
  - `data/krsko.ts`: id pogona `osm:way/89819245` (ne GEM-ov planirani blok), pola slovenske nuklearne
    proizvodnje za sat, dan/raspon (svaki dan potpun, ≥ 0,999) i mjesec/godinu (≥ 0,98); 0 (remont) = bez brojke.
    Rečenica samo za HR ili SI; zbroj zemalja (ALL) već sadrži obje polovice.
  - Provjera na stvarnim podacima (periods s R2): pola Krškog 2,7–3,0 TWh godišnje, 15,2 % hrvatske potrošnje
    u 2025. (14,7–17,8 % od 2015.).
  - Karta: kartica sastava struje (oba prikaza), bez udjela (u satu nema potrošnje za nazivnik).
  - Slike za dijeljenje: rečenica u opisu slike i ispod slike u dijalogu; na samu sliku ne stane (široka nema
    mjesta iznad podnožja, a uska sa šest izvora udara u podnožje) — test drži slike nepromijenjenima.
  - Energetski pregled: uz prsten i zbroj raspona (s udjelom u potrošnji kad je poznata); CSV raspona ima redak.
  - Mjesečni izvještaj: odlomak u uvodu i stavka u metodologiji; `/proizvodnja/hr/` i `/si/`: odlomak za godinu.
  - Stranica Krškog: vlasništvo (GEN energija i HEP, pola-pola), kako statistika broji, zadnja potpuna godina.
    `/zemlja/hr/` i `/zemlja/si/`: rečenica s poveznicom na Krško samo ako ovo izdanje ima tu stranicu.
- Provjera: vitest cijeli (951 prolazi; 8 sporih testova u report/topics padaju samo na vremenskom
  ograničenju lokalno, sami s 60 s prolaze 38/38), tsc, eslint, Prettier; mutacije (pokrivenost, područje,
  potpuni dani) — svaku hvata test.
- [x] PR #34, preview provjeren 2026-11-27 (stvarni podaci): `/proizvodnja/hr/` „oko 2,77 TWh (15,2 % potrošnje)”,
  `/proizvodnja/si/` „oko 2,77 TWh, pripada Hrvatskoj (HEP)”, izvještaj za listopad 2026. „oko 258 GWh (18,1 %
  potrošnje)” i stavka metodologije, stranica Krškog (hr i en) s vlasništvom i 2025., `/zemlja/hr/` i `/zemlja/si/`
  s poveznicom „O elektrani” na `/objekt/osm-way-89819245/`; GEM-ov planirani blok, početna i /en/ bez napomene.
  Kartica na karti i energetski pregled provjereni testovima (jsdom), ne u pregledniku.

## Plin na granicama: strelice na karti i susjedi — POTVRĐENO 2026-11-27 („može, kreni po planu.”)

**Stanje.** Faza 30 korak 2 je velikim dijelom već napravljen u Fazama 44 i 45: dnevni tokovi
(`live/gasflows.json`, HR, SI, HU), traka i Sankey, krug na Krku, Rogatcu i Dravaszerdahelyju, stranice
`/plin/`, LNG Krk i Okoli. Nedostaju strelice po granici i sve granice osim dviju hrvatskih.

**Pregled točaka (gas-points, run 45983693061, plinski dan 26. 11.).**
- Granice u našem području i tko ih prijavljuje:
  - HR–SI Rogatec i HR–HU Dravaszerdahely: prijavljuju obje strane.
  - SI–AT Murfeld/Ceršak: obje strane (oko 16,6 GWh/d prema SI).
  - SI–IT Gorica/Šempeter: obje strane (26. 11. nula).
  - AT–IT Arnoldstein/Tarvisio: TAG i Snam (88,4 GWh/d prema IT).
  - AT–HU Mosonmagyaróvár: obje strane (nula).
  - HU–RS Kiskundorozsma i Kiskundorozsma-2/Horgoš: prijavljuje samo FGSZ. Transportgas Srbija i Gastrans su
    na platformi, ali bez podataka.
  - RS–BA Zvornik: nitko ne prijavljuje tok. ME: nema točaka.
- Ulazi izvana: AT Baumgarten (SK), Oberkappel i Überackern (DE); IT Passo Gries (CH), TAP Melendugno, Mazara
  (TN), Gela (LY), pet LNG terminala, od toga Adriatic LNG (Porto Levante) na Jadranu; HU iz SK, RO i UA.

**Cilj.** Na karti, uz sloj plina, strelica na svakoj granici s neto tokom plinskog dana s klizača: smjer po
predznaku, debljina po GWh/d, kao kod struje. U oblačiću: točka, GWh/d, tko prijavljuje i oznaka
privremeno/potvrđeno.

**Pristup.**
- G1 Pipeline:
  - Novi dio dokumenta, `borders`: popis graničnih točaka s parom zemalja, operatorom koji prijavljuje i neto
    tokom po danu (ulaz − izlaz s njegove strane).
  - Jedan operator po točki, onaj koji prijavljuje; kad prijavljuju obje strane, uzima se jedna
    (domaća za HR, SI i HU), pa se ništa ne broji dvaput.
  - AT (Gas Connect Austria, TAG) i IT (Snam) samo za granične točke, bez bilance zemlje: kod njih se
    bilanca ne može zbrojiti bez dvostrukog brojanja, kao u 44-3.
  - Validacija: svaka točka ima mjesto i par zemalja, a dan bez prijave ostaje `null`, nikad 0.
- G2 Položaji iz OSM-a, ručno, kao u 45-3: kraj cjevovoda na granici, s izvorom (`way/…`) u `PLACES`.
  - Novi položaji: Murfeld/Ceršak, Gorica/Šempeter, Arnoldstein/Tarvisio, Mosonmagyaróvár, oba
    Kiskundorozsma; za ulaze izvana Baumgarten, Oberkappel, Passo Gries, Melendugno i Porto Levante.
  - Točka bez nađenog položaja ne crta se i upisuje se ovdje.
- G3 Web:
  - `data/gasFlows.ts` (zod za `borders`), izvor i sloj strelica u `layers.ts` (isti oblik i animacija kao
    kod struje, boja plina), oblačić, i18n.
  - Strelice prate dan na klizaču trake.
- G4 Stranica `/plin/`: tablica „Tokovi na granicama” za zadnji plinski dan (hr i en).

**Razmotreno i odbačeno.**
- Strelice duž cjevovoda: tok po cijevi nitko ne objavljuje, kao i u 45-1.
- Bilance za AT i IT u traci: zbrajanje preko više operatora; ostaje za poslije.
- Srbija i BiH iz vlastitih izvora: na ENTSOG-u nemaju podatke; granica HU–RS se crta iz FGSZ-a,
  Zvornik se ne crta.

**Rizici.**
- Dvije strane iste točke ponekad se malo razlikuju (Rogatec 25,24 prema 25,17 GWh): crta se jedna strana i
  piše se koja.
- Veći dokument: trenutno 30 dana × oko 12 točaka.
- Ako se položaji ne mogu naći, točka se ne crta.

**Provjera.** pytest s lažnim API-jem (neto tok, jedna strana, `null` dan, validacija), vitest (strelice, smjer,
debljina, oblačić), e2e za sloj plina; ručno pokretanje `gas-daily` i pregled previewa.

**Napravljeno (2026-11-27, grana `faza-plin-granice`).**
- [x] G1 `gas/flows.py`: `operator_series` (svaki operator jednom), `Crossing`/`CROSSINGS` (17 granica),
  `border_flow` (neto ulaz − izlaz; dan bez ijedne brojke ostaje prazan; potvrđeno samo ako su sve brojke
  potvrđene), `borders` u dokumentu (stari dokument bez njih i dalje se čita). Testovi +5 (lažni API, provjera
  stvarnog popisa: jedna strana, nijedna točka dvaput, točka smjera ≤ 10 km).
  Stvarno preuzimanje lokalno (26. 11.): svih 17 granica ima brojke; Kiskundorozsma 209,9 GWh iz Srbije,
  Mazara 671,2 GWh iz Tunisa, Balassagyarmat 124,6 GWh prema Slovačkoj; HR za 26. 11. još bez brojke.
  Dokument 40 kB.
- [x] G2 položaji iz OSM-a (Overpass i OSM API, 2026-11-27), u `CROSSINGS` s `way/…` i opisom.
- [x] G3 web: `borderFlows`, `borderOverlay`, `latestBorderDay` (`data/gasFlows.ts`), izvor
  `energymap-gas-border`, slojevi strelice, glave i natpisa, širina po GWh (`GAS_BORDER_WIDTH`), natpis
  „Rogatec / Hrvatska → Slovenija: 25,2 GWh”; dan je dan trake. Testovi: `gasFlows.test.ts` (+5), stil.
- [x] G4 `/plin/`: odjeljak „Koliko plina prelazi granice u regiji?” (rečenica s najvećim prijelazom, trake,
  tablica, napomena o jednoj strani i o Srbiji i BiH), i u FAQ-u; hr i en.

- [x] Preview (2026-11-27, `gas-daily` pokrenut s grane, run 45992807810, objavio 17 granica):
  - `/plin/` i `/en/gas/` imaju odjeljak; najveći je Mazara 657 GWh (Tunis → Italija) za 25. 11., a Rogatec
    25,2 i Dravaszerdahely 21,2 GWh iz Hrvatske.
  - Na karti strelice stoje na granicama i pokazuju dobar smjer (Murfeld prema jugu u Sloveniju; Rogatec i
    Dravaszerdahely iz Hrvatske); širina raste s GWh.
  - Natpisi se na previewu ne vide jer nema MapTilerovih fontova (isto kao krugovi); vide se na produkciji.
  - Ispravljeno: granica bez toka u tablici je pisala smjer; sada „bez toka”.
  - Poznato: strelica ima stalnu duljinu u stupnjevima, pa je pri jakom približavanju dugačka, a na cijeloj
    regiji kratka (isto kao lukovi struje).

**Usput odlučeno (2026-11-27, tijekom rada).**
- Granice na karti: Rogatec, Dravaszerdahely, Murfeld/Ceršak, Gorica/Šempeter, Mosonmagyaróvár,
  Kiskundorozsma/Horgoš (dvije točke FGSZ-a zajedno), Csanádpalota, Balassagyarmat, Bereg, Arnoldstein/Tarvisio,
  Baumgarten (tri točke GCA i TAG-a zajedno), Oberkappel, Überackern (dvije točke), Passo Gries, te izlasci
  podmorskih plinovoda na obalu: TAP (Melendugno), TransMed (Mazara del Vallo), GreenStream (Gela).
- Strelica je kratka i ravna, preko granice, u smjeru cijevi (druga točka iste cijevi unutar zemlje koja
  prijavljuje; zemlja provjerena upitom `is_in` u OSM-u); broj je natpis uz strelicu, kao kod krugova (nema
  oblačića). Krug na Rogatcu i Dravaszerdahelyju zamijenila je strelica; krug ostaje LNG-u na Krku.
- Talijanski LNG terminali (Porto Levante i ostali) nisu granice: izvan opsega ovog koraka.
- Beregdaróc 1400 (ITP-00095) nema tokova u 30 dana; izostavljen.

**Izvan opsega.** Faza 30 korak 3 (Okoli iz AGSI+): Okoli već ima popunjenost iz AGSI-ja (44-2); stavka
ostaje otvorena samo ako se traži nešto više.

## Krško na slikama za dijeljenje i u usporedbama — PRIJEDLOG 2026-11-27 (vlasnik: „kod slika za dijeljenje… i
usporedbe… važno je staviti napomenu”), POTVRĐENO 2026-11-27 („kreni s Krškom”)

Stanje: slike izvora (dan, mjesec) imaju napomenu samo u opisu i ispod slike u dijalogu, ne na samoj slici
(nije stala, vidi „Napomena o Krškom”). Usporedbe (`reports/CompareView`) i slike grafova (`chartImage`,
`ChartShare`) nemaju je uopće.
- KS1 `chartImage`: polje `note`, prelomljeno u podnožju iznad izvora (slika raste za te retke); dobivaju ga
  grafovi energetskog pregleda i usporedbi kad je zemlja HR ili SI.
- KS2 Usporedbe: rečenica ispod grafa i tablice za HR i SI (mjesec kroz godine, godina prema godini, zemlje
  jedna uz drugu), s brojkom za svako razdoblje koje je Slovenija prijavila u cijelosti; CSV dobiva redak
  kao u rasponu.
- KS3 Slike izvora: kratak redak na samoj slici („+ ½ NE Krško ≈ 258 GWh, HEP”), uz novi raspored legende
  (široka i uspravna); provjera na šest izvora i dugim imenima.

**Napravljeno (2026-11-27, grana `faza-krsko-slike`).**
- [x] KS1 `chartImage`: polje `note` je prelomljeno u podnožju, iznad izvora, u boji teksta, a slika raste za te
  retke. `ChartShare` prima `note`; `krskoPictureNote` (`data/krsko.ts`) daje rečenicu s brojkom kad graf ima
  jedno razdoblje s brojkom, inače bez nje; za druga područja ništa. Energetski pregled: sastav, prsten (brojka
  razdoblja), usporedba godina, raspon (brojka raspona).
- [x] KS2 Usporedbe (`reports/CompareView`):
  - Ispod svake kartice za HR i SI ide rečenica i, gdje je Slovenija prijavila cijelo razdoblje, „Hrvatska
    polovica: 2024: … · 2025: …”; isto je na slici.
  - „Godina prema godini” računa iste mjesece kao usporedba (`krskoOverMonths`).
  - Kartica zemalja: rečenica s brojkom razdoblja kad su HR ili SI među zemljama.
  - CSV: stupac (mjesec kroz godine) ili redak (godine, zemlje).
- [x] KS3 Slike izvora: kratak redak (`badge`) ispod podnaslova, iznad prstena, u boji naglaska; ostalo ostaje
  na mjestu (test crteža). Puna rečenica ostaje u opisu i ispod slike u dijalogu.
- Odstupanje od prijedloga: u usporedbama vidljiva tablica nema novi stupac; brojke su u rečenici ispod kartice
  (tablica bi za HR imala stupac koji ne ulazi u ukupno, što zbunjuje).
- [x] Preview (2026-11-27):
  - Slika izvora za listopad 2026., HR: redak „+ ½ NE Krško (HEP): oko 258 GWh, vodi se kao uvoz iz Slovenije”
    stoji ispod podnaslova, iznad prstena. Na okomitoj je smanjen da stane u širinu.
  - Usporedbe HR: listopad kroz godine (2022: 163 MWh, 2025: 14,8 GWh, mjeseci remonta; 2024: 260 GWh);
    godina prema godini 2025: 2,26 TWh, 2026: 2,49 TWh (isti mjeseci); zemlje u listopadu 2026.: 258 GWh,
    18,1 % potrošnje.

## ENTSO-E kapaciteti — 2026-11-27 (vlasnik: „može, kreni s ENTSO-E kapacitetima”)

Cilj: službena instalirana snaga po izvoru i zemlji (i po velikim elektranama) uz brojke s karte (OSM, GEM), da
se popuni redak „ENTSO-E kapaciteti, mjesečno” u rasporedu ažuriranja.

- [x] Korak 1 (2026-11-27): pregled bez objave.
  - `energymap energy capacity-survey` (`entsoe/capacity.py`) pita ENTSO-E za svaku zemlju, a za Italiju i
    za svaku zonu, svaku godinu od 2015.: A68 (snaga po vrsti) i A71 (jedinice od 100 MW naviše, s EIC-om i
    imenom, za zadnju godinu koja ih ima).
  - Rezultat ide u sažetak posla i `capacity.json` (artefakt); ručni radni tok `capacity-survey.yml`.
  - Klijent je dobio `raw` za dokumente koje `query` ne čita (godišnja rezolucija, jedinice). Testovi +4.
  - Lokalno nema tokena, a ručni radni tok mora biti na mainu da se može pokrenuti.
  - Prvo pokretanje (run 46012147012, nakon spajanja PR #37) prekinuto je nakon 30 minuta, kod Crne Gore:
    platforma odgovara 5–15 s po upitu (2–5 min po zemlji, Italija s osam područja oko 25 min), a sažetak
    se piše tek na kraju. Popravak: 120 minuta i ulaz `countries` za pokretanje po zemljama.
- [x] Pregled izveden 2026-11-27 (run 46017249693 za sve zemlje; run 46023667289 s grane
  `faza-entsoe-kapaciteti-3` za jedinice, bez Italije).
  - A68 ima svih osam zemalja: 2015.–2026. (BiH od 2017.), 2027. još nema. Italija je potpuna samo na razini
    zemlje, po zonama ništa.
  - Zbroj za 2026.: HR 5,6 GW, SI 5,3 GW, HU 16,9 GW, RS 11,2 GW, BA 4,7 GW, ME 1,0 GW, AT 33,5 GW,
    IT 108,8 GW.
  - A71 (jedinice ≥ 100 MW) je već objavljen za 2027.: SI 7, BA 8, ME 6, RS 22, AT 38, HU 65, IT 298.
    Hrvatska ne objavljuje nijednu.
  - Ime i EIC jedinice su u `registeredResource.name/mRID`, a ne pod `MktPSRType`: popravljeno.
  - Pazi:
    - IT ima nemoguće brojke (geotermalna 450.000 MW, sunčane 80.000 MW).
    - HU ima zbirne „jedinice” (MAVIRGYuz 3.934 MW sunca, regulacijski centar 924 MW).
    - RS uključuje TE Kosovo A i B.
- [x] Korak 2: PLAN 2026-11-27, potvrđen („može, kreni po planu”).
  - Pregled 2026-12-05: gotovo: KC1 f5dda31, KC2/KC3 6cd0bbe, preview 2fd7b53.
  - Redoslijed (dorada 2026-11-27): KC1 ide u zaseban PR. Novi radni tok može se pokrenuti tek s maina, a
    lokalno nema tokena, pa KC2/KC3 rade nad stvarno objavljenim `energy/capacity.json` (drugi PR).
  - Validacija (dorada): umjesto „svaka zemlja ima zadnju godinu” (puca oko Nove godine, kad neki operatori
    već objave sljedeću, a drugi ne): po zemlji zadnja godina nije starija od objavljene, nijedna objavljena
    godina ne nestaje (`--allow-drop`), zbroj zadnje godine nije pao više od 50 % prema godini prije.
    `year` je zadnja godina koju imaju sve zemlje. Nepromijenjen sadržaj (`contentHash`) se ne prepisuje.
  - Godina Y je snaga na početku godine Y (A33, objava godinu unaprijed): tako i u tekstu.
  - Pitanje samo područja zemlje (zone Italije su prazne); svaka greška platforme ruši dohvat.
  - [x] KC1 napravljen (2026-11-27, grana `faza-entsoe-kapaciteti-3`):
    - `entsoe/installed.py`: `collect` (A68 po zemlji, 2015. do sljedeće godine, vrste u tehnologije karte,
      0 MW izostavljeno, nepoznata vrsta ruši), pydantic `Installed` (zbroj = suma, godine rastu, pad ispod
      50 %, `year` = zadnja zajednička, `contentHash`), `publish_installed` (izgubljena objavljena godina
      odbijena bez `--allow-drop`; isti sadržaj se ne piše).
    - CLI `energy capacity-fetch | capacity-publish-r2 | capacity-publish-dir` → `energy/capacity.json`
      (lokalno `data/entsoe/installed.json`; ključ ne dira čišćenje `energy/` jer ga regex ne hvata).
    - `capacity-monthly.yml`: 3. u mjesecu, prekidač `SCHEDULE_ENTSOE` (već uključen), issue pri padu,
      ulaz `allow_drop`. `web.yml` gradi stranice i nakon njega.
    - Testovi +7 (`test_entsoe_installed.py`).
    - Nakon spajanja: ručno pokretanje `capacity-monthly`, pa KC2/KC3 na novoj grani.
  - [x] KC1 spojen (PR #39, f733894); `capacity-monthly` ručno (run 46077126656, 26 min): objavljeno svih 8
    zemalja, zajednička godina 2026. (HR 5,61 GW, SI 5,35, HU 16,9, RS 11,2, BA 4,69, ME 1,03, AT 33,5, IT 108,8).
  - [x] KC2/KC3 (PR #40, grana `faza-entsoe-kapaciteti-4`): `data/installed.ts`, `seo/installed.ts`; odjeljak na
    `/proizvodnja/{zemlja}/` (rečenica, rast sunca i vjetra, Krško, trake prema prije pet godina, tablica iza
    klika, FAQ, Dataset), pločica i rečenica na `/zemlja/{zemlja}/`. Testovi +5.
    - Na mobitelu je peta pločica ostajala sama: neparna zadnja pločica sad zauzima cijeli red (vrijedi za sve
      stranice s pločicama). Na 1024 px ide u drugi red, kao i drugdje.
  - [x] Preview (2026-11-28): `/proizvodnja/hr/` (5,61 GW; sunce 85 MW → 620 MW, vjetar 796 MW → 1,31 GW;
    Krško 700/350 MW), `/proizvodnja/si/`, `/en/electricity-generation/it/` (108,78 GW), `/zemlja/hr/` na 360,
    390, 1024 i 1280 px.
  - **KC1 pipeline:**
    - `energymap energy capacity-fetch` / `capacity-publish-r2` (`entsoe/capacity.py`) čita A68 za svaku
      zemlju i godinu od 2015. i spaja ga u tehnologije karte (`PSR_TECHNOLOGY`).
    - Rezultat je `energy/capacity.json`: po zemlji godine i MW po tehnologiji, s izvorom i datumom.
    - Validacija: svaka zemlja ima zadnju godinu, a zbroj nije pao više od 50 % prema prethodnoj godini.
      Inače ostaje objavljeni dokument.
    - Novi radni tok `capacity-monthly.yml`: jednom mjesečno (oko 20 min) i ručno, s prekidačem rasporeda
      kao ostali.
  - **KC2 web:**
    - `/proizvodnja/{zemlja}/` (hr, en) dobiva odjeljak „Instalirana snaga po izvoru”: rečenica sa zbrojem
      i najvećim izvorima, trake za zadnju godinu, tablica po godinama iza klika, rast sunca i vjetra u
      odnosu na prije pet godina.
    - Isto ide u FAQ i Dataset.
  - **KC3 web:** pločica „Instalirana snaga (ENTSO-E)” na `/zemlja/{zemlja}/`. Uz nju ide rečenica da se
    zbroj s karte (OSM/GEM, elektrane u pogonu) razlikuje i zašto: male sunčane elektrane nisu na karti, a
    ENTSO-E broji priključenu snagu.
  - **Izvan opsega (kasnije):** jedinice A71 u panelu objekta. Spajanje po imenu ili EIC-u za SI, BA, ME,
    RS, AT i dio HU-a; HR ih nema, IT je nepouzdana.
  - **Razmotreno:** dnevno u `energy-daily` (odbijeno: 15–20 min upita dnevno za podatak koji se mijenja
    jednom godišnje).
  - **Provjera:** pytest s lažnim API-jem, vitest za stranice, pa ručno pokretanje i preview.

## Uvoz i izvoz po zemlji: struja, plin, nafta — POTVRĐENO 2026-12-03 (vlasnik: „može, kreni s izvještajima uvoz/izvoz”)
**Cilj:** za svaku zemlju na karti: koliko je struje, plina i nafte uvezla i izvezla, od koga i kome, po mjesecu
(gdje izvor to ima) i po godini, uz usporedbu s istim razdobljem lani. Svaka brojka nosi izvor, razdoblje i
oznaku privremenog podatka.

**Što izvori daju (provjereno 2026-12-03 na živom API-ju, našim čitačem JSON-stata):**
| Što | Izvor | Partner znači | Razdoblje | Zemlje |
|---|---|---|---|---|
| Struja, mjesečno | ENTSO-E A11 fizički tokovi po granici (već ih čitamo za živi sloj) | susjed preko granice | sat → mjesec, od 2015., kasni ~1 dan | sve granice u `live.BORDERS` |
| Struja, godišnje | Eurostat `nrg_ti_eh` / `nrg_te_eh` (GWh) | susjed | do 2024. | svih 8 |
| Plin, mjesečno | Eurostat `nrg_ti_gasm` / `nrg_te_gasm` (TJ GCV → GWh) | zemlja podrijetla gdje je poznata (HR 2026-10: SAD 4.762 TJ, Mađarska 2.327) | HR, SI, AT, IT do 2026-10; HU, RS do 2026-09; BA nema | 6 od 8 |
| Plin, godišnje | Eurostat `nrg_ti_gas` / `nrg_te_gas` | isto | do 2024. | svih 8 (ME 0) |
| Nafta, mjesečno | Eurostat `nrg_ti_oilm` / `nrg_te_oilm` (tisuće tona), sirova nafta i derivati odvojeno | podrijetlo za sirovu, zemlja otpreme za derivate | HR do 2026-09; ostali do 2026-08/10; BA nema | 7 od 8 |
| Nafta, godišnje | Eurostat `nrg_ti_oil` / `nrg_te_oil` | isto | do 2024. | svih 8 |

**Pristup**
1. Pipeline `eurostat/trade.py`: jedan čitač za deset skupova (JSON-stat čitač se uvozi iz `renewables.py`,
   kao u `households.py` i `solar_capita.py`). Dokument `eurostat/trade.json`: po zemlji, robi, smjeru,
   partneru i razdoblju vrijednost i oznaka (p, e…). Nule i prazno se razlikuju. Plin u GWh, nafta u tisućama
   tona; LNG (G3200) je dio plina (G3000) i nikad se ne zbraja s njim. Validacija: zbroj partnera ≈ TOTAL,
   nijedna zemlja ne gubi razdoblja u odnosu na objavljeno; inače se ne objavljuje.
2. Pipeline `entsoe/exchange.py`: mjesečni zbroj fizičkih tokova po granici i smjeru (GWh) s pokrivenošću
   (mjesec s rupom se tako i označi), godišnje datoteke kao `energy/daily`. Punjenje od 2015. samo na GitHubu
   (pokretanje po zemljama, kao kapaciteti), dnevno samo tekući i prošli mjesec.
3. Web: stranica po zemlji „Uvoz i izvoz” (statična, kao ostale stranice zemalja): tri odjeljka (struja, plin,
   nafta), za svaki zadnji mjesec i lani, 12 mjeseci po partneru (stupci uvoz/izvoz), godišnja tablica, CSV.
   Napomena o Krškom za HR i SI. Rečenica uz struju: „fizički tok preko granice, ne ugovorena prodaja”.
4. Dnevni posao: Eurostat jednom tjedno, ENTSO-E razmjena u postojećem dnevnom poslu.

**Razmotreno i odbačeno:** ENTSOG po plinskim točkama za plin (pokazuje granicu preko koje je plin ušao, ne tko
ga je prodao: plin iz SAD-a ulazi na Krku, ruski preko Mađarske); računati uvoz struje iz razlike proizvodnje i
potrošnje (ne kaže od koga).

**Rizici:** ENTSO-E za zemlje čije granice nisu sve na karti (RS, ME, HU, AT, IT) daje nepotpun zbroj — vidi
pitanje B. Eurostat mijenja privremene brojke: zadnji mjeseci se svaki tjedan čitaju iznova. Licenca: Eurostat
CC BY 4.0 s navođenjem izvora; podaci za RS, BA, ME (zemlje kandidatkinje) smiju se koristiti.

**Provjera:** pytest za čitač i zbrojeve (snimljeni odgovori Eurostata), mypy, ruff; vitest za stranicu;
pokretanje na GitHubu i usporedba s HERA/HOPS godišnjim izvještajem za HR 2024. (Eurostat 2024: uvoz struje
13.010 GWh, izvoz 8.652 GWh).

**Odluke vlasnika (2026-12-03):** A) statična stranica „Uvoz i izvoz” po zemlji; B) svih 8 zemalja odmah, s
granicama izvan karte, da zbroj struje bude potpun; C) struja su fizički tokovi (A11).
- Granice izvan karte (za razmjenu, ne za živi sloj): AT–DE, AT–CZ, AT–CH; HU–SK, HU–UA, HU–RO; RS–RO, RS–BG,
  RS–MK, RS–AL (i Kosovo kao zasebno ENTSO-E područje ako ga platforma ima); ME–AL, ME–XK; IT–FR, IT–CH, IT–GR,
  IT–MT. Točan popis provjerava se prema ENTSO-E susjedstvima (entsoe-py `NEIGHBOURS`) prije koda.
- Koraci (zaseban PR za svaki): R-1 Eurostat razmjena (plin, nafta, struja godišnje) → R-2 ENTSO-E mjesečna
  razmjena struje po granici → R-3 stranica po zemlji.

### R-1 napravljeno (2026-12-03)
- [x] `eurostat/trade.py` → `eurostat/trade.json` (oko 250 kB): po zemlji nizovi (roba × smjer × godišnje/mjesečno),
  ukupno, oznaka po razdoblju i vrijednost po partneru. Partneri u ISO kodovima (Eurostatovi EL i UK postaju GR i GB);
  ostaci („ostale europske zemlje”, „nije navedeno”) imaju Eurostatov engleski naziv. Grupe partnera (EU27_2020,
  EU28, AME_LAT, ASI_NME) se izostavljaju: na živom API-ju su udvostručile izvoz sirove nafte HR → HU.
- [x] Svako razdoblje: zbroj partnera = ukupno (±0,5 % ili 0,5 jedinica), inače se ništa ne objavljuje. Objava se
  odbija ako niz nestane ili mu zadnje razdoblje ode unatrag.
- [x] CLI `eurostat trade-fetch | trade-publish-r2 | trade-publish-dir`; korak u `eurostat-update` (sad svaki
  ponedjeljak zbog mjesečnih podataka) s `if: !cancelled()`.
- Provjereno na živom API-ju 2026-12-03: HR 2024. uvoz struje 13.010,2 GWh (SI 6.295,8, HU 4.023,8, BA 2.049,2,
  RS 641,4); plin 2026-10 1.968,9 GWh (SAD 1.322,6, HU 646,3, privremeno); sirova nafta 2024. 1.807,2 kt
  (Azerbajdžan 1.237,7). 7 testova sa stvarnim (skraćenim) odgovorima.

### Promjena plana (2026-12-03): R-2 u dva dijela
Za granice izvan karte ENTSO-E nema jedan par kodova: Njemačka je do 1. 10. 2018. bila zona s Austrijom
(DE-AT-LU), danas DE-LU (uz kod zemlje i četiri operatora); Italija neke granice objavljuje kao zemlja, a
neke po zoni u koju vod ulazi; Ukrajina je do 2022. imala „otok Burštin”; Kosovo je postalo zasebno
područje. Uzeti prvi kod koji odgovori bilo bi nesigurno: par koji odgovara, a mjeri nešto drugo, prošao bi
neopaženo. Zato:
- [x] **R-2a izviđanje** (`entsoe/exchange.py`, posao `exchange-survey`, ništa ne objavljuje): za svaku od 31
  granice, svaki par kandidata i oba smjera: cijela 2024. i mjeseci prije i poslije svake promjene (2016-03,
  2018-09, 2018-11, 2021-06, 2023-03, zadnji puni mjesec). 2024. se uspoređuje s Eurostatovom razmjenom po
  partneru (R-1). Mjesečni zbroj (`monthly`) je već prava funkcija za R-2b: lokalni mjeseci, svaki interval
  po svojoj duljini (i 15-minutni), pokrivenost iznad 1 znači preklopljene nizove.
- [x] **Vlasnik:** nakon spajanja pokrenuti Actions → exchange-survey (sve zemlje; ako istekne, po zemljama).
  - Pregled 2026-12-05: gotovo: run 47229381131.
- [x] **R-2b** razmjena po granici i smjeru (bruto, ne neto), tablica granica → par → od kada do kada iz
  izviđanja, bez zamjene u radu. Mjesec zemlje je potpun tek kad je svaka njezina granica ≥ 98 %.
  - Pregled 2026-12-05: gotovo: #66.
- [x] **R-3** stranica može krenuti odmah s Eurostatom (plin, nafta, struja godišnje); mjesečna struja ulazi
  nakon R-2b.
  - Pregled 2026-12-05: gotovo: #55, #67.
### R-3 napravljeno, prvi dio (2026-12-03): stranica iz Eurostata
- [x] `/uvoz-izvoz/{zemlja}/` i `/en/imports-exports/{zemlja}/` za svaku zemlju koju dokument ima
  (`seo/tradePages.ts`, podaci `data/trade.ts`). Odjeljci: struja (godišnje, uvoz i izvoz po susjedu, neto,
  Krško za HR i SI), plin (zadnji mjesec, godinu ranije, dio UPP, zadnjih 12 mjeseci po podrijetlu, stupci po
  mjesecu), nafta (sirova po podrijetlu, mjesečno; derivati godišnje). Ključne brojke s promjenom prema godini
  ranije; FAQ su uvodne rečenice od riječi do riječi; poveznica sa stranice zemlje.
- [x] Imena zemalja nisu u padežu („najviše: Slovenija, 6.296 GWh”); mjesec u rečenici u lokativu
  („U listopadu 2026.”). Zemlja bez trgovine: „U 2023. Bosna i Hercegovina prema Eurostatu nije imala…”.
- Provjereno: vitest (podaci 5, stranica 5, cijela mapa `seo` 26 datoteka), tsc, eslint, snimka stranice za
  HR na računalu i mobitelu. Grana ovisi o #53.
- [x] Mjesečna struja po granici (ENTSO-E): #67, vidi R-2b niže.
## Vrste elektrana jasno na karti — PRIJEDLOG 2026-12-02 (vlasnik: „kad klikneš elektrane lijevo u izborniku, teško je
razlikovati na karti koja je vrsta elektrane, i kao da su krugovi blijedi … da možeš više vrsta elektrana kliknuti pa da se
one jasno prikazuju”; „kreni s vrstama elektrana na karti”)
- **Što sam vidio (gridatlas.eu, tamna tema, HR, zoom 7,5):**
  - Boje vrsta i boje napona su gotovo iste: hidro `#6E9FCC` / 110 kV `#6AA6DE`, vjetar `#7DC0B6` / 220 kV `#62C28F`,
    geotermalna `#DB857C` / 380 kV `#E27A70`, nuklearna `#A792CC` / 60 kV `#AE95D8` (svijetla tema isto). Mala
    hidroelektrana na plavom vodu od 110 kV se ne vidi.
  - Krugovi su mali (oko 3–5 px polumjera na zoomu 7–8), rub im je 1 px, a elektrane u izgradnji i planirane su
    prstenovi s 15 % ispune: to je ono „blijedo”.
  - Odabir više vrsta već postoji (čipovi „Tehnologija” pri dnu lijevog izbornika, `t=hydro,wind` u adresi), ali je
    daleko ispod Statusa i Napona; legenda na karti vrste samo osvijetli dok je miš na njoj, klikom ništa.
  - Kad se suze vrste, vodovi ostanu jednako jarki i nadjačaju točke.
- **Prijedlog (jedna faza, redom):**
  1. **Elektrane ispred mreže:** krug dobiva obrub u boji podloge (`casing`) 1,5 px, pa se odvaja od voda iste boje;
     dok su vrste suženi filtrom (nisu sve odabrane), vodovi i trafostanice se povuku na 35 % (isto pravilo kao
     osvjetljenje iz legende), jer je pitanje tada „gdje su te elektrane”.
  2. **Veći i puniji krugovi:** najmanji polumjer na zoomu 7–9 oko 4 px (sad oko 3); prsten za izgradnju i plan
     2 px s 30 % ispune umjesto 1,6 px i 15 %.
  3. **Znak vrste u krugu** od zooma 8: kap (hidro), elisa (vjetar), sunce, plamen (plin, nafta), atom, list
     (biomasa), baterija… kao SDF slike koje se boje bojom podloge, pa vrsta ne ovisi samo o boji (i za
     daltoniste). Ikone crtamo sami (jednostavni oblici, bez tuđih setova).
  4. **Legenda kao prekidač:** klik na vrstu u legendi uključi ili isključi tu vrstu (isti filtar kao čipovi,
     više vrsta odjednom), „Sve” i „Samo ova”; prelazak mišem i dalje samo osvijetli. Na mobitelu isto u
     ladici legende. Čipovi „Tehnologija” idu iznad Statusa u lijevom izborniku.
- **Razmotreno:** promjena paleta vrsta da se ne sudaraju s naponima (odbačeno kao prvi korak: boje vrsta su iste
  u grafovima, slikama za dijeljenje i stranicama, a obrub + znak rješavaju čitljivost bez toga); skrivanje vodova
  kad su elektrane uključene (odbačeno: mreža je kontekst, samo se povlači).
- **Datoteke:** `map/layers.ts`, `map/layerStyle.ts`, `map/palette.ts` (obrub), novi `map/plantIcons.ts` (+ test),
  `map/MapView.tsx` (dodavanje slika), legenda i lijevi izbornik u `panels/`, i18n.
- **Rizici:** ikone se moraju dodati prije stila i nakon promjene teme; osvjetljenje iz legende i vremeplov moraju
  ostati isti; e2e lokatori za čipove (L-084: `grep` po `e2e/`). Na previewu se natpisi i podloga ne vide (MapTiler
  ključ vrijedi samo za produkciju), pa se dio provjerava tek na gridatlas.eu.
- **Provjera:** vitest, tsc, lint, prettier, e2e u CI-ju; snimke prije/poslije na 1280 i 390 px, svijetlo i tamno.
- [x] Plan potvrđen 2026-12-02 („može, kreni sa svih četiri”)
- [x] Napravljeno 2026-12-03 (grana `karta-vrste-elektrana`):
  1. `layerStyle.PLANT_CASING` 1,5 px oko elektrana u pogonu; `layers.ts`: mreža na 30 % (`BACKGROUND`) dok su vrste
     sužene, a elektrane uključene (uz vremeplov vrijedi jače povlačenje).
  2. `PLANT_RADIUS_STOPS` najmanje 2,5 / 5 / 7 px (zoom 4 / 10 / 15); prsten 2 px, ispuna `HOLLOW_FILL` 30 %
     (vrijedi i za planirane trafostanice i podatkovne centre, isti pomoćnik).
  3. `map/plantIcons.ts`: 13 vlastitih znakova (24×24), SDF u pregledniku, `setMissingStyleImageResolver`
     (događaj `styleimagemissing` stiže prekasno: prve pločice ostanu bez znakova, viđeno lokalno);
     slojevi `plant-signs` i `plant-signs-planned` od zooma 7, samo na krugovima ≥ 5 px.
  4. Legenda: vrste su gumbi (`legendChoice.ts`: iz „sve” klik prikaže samo tu, zatim dodaje/miče, zadnja
     maknuta vraća sve), „Sve”, prazan prsten za isključenu vrstu, uputa ispod; klik uključi i sloj elektrana.
     Čipovi „Tehnologija” (i najmanja snaga) iznad Statusa.
  - Testovi: `plantIcons.test.ts` (+4), `legendChoice.test.ts` (+3), `Legend.test.tsx` (+1), `style.test.ts` (+2).
  - Lokalno (Chrome, Playwright): tamna i svijetla tema na zoomu 8,3 i 10; legenda na 1280 px i iPhone 13.
- [x] Na gridatlas.eu nakon spajanja (podloga i natpisi se na previewu ne vide).
  - Na gridatlas.eu 2026-12-05 (Chrome, 1456 px i iPhone 13, tamna tema): krugovi u boji vrste sa znakom, natpisi elektrana na z8 i z10; legenda „Vrsta elektrane” s uputom o kliku.

## Pristiglo 2026-12-02: strelice plina na karti
- „Ovo sa strelicama od plina je užas, barem da ima neke interaktivnosti, da je animirano … ovako je ko prst u oko”.
  Sljedeće nakon vrsta elektrana; prije plana snimka sadašnjih strelica (`gas-border-*`, `gas-flow-*` slojevi).
## Strelice plina na granicama: mirnije, žive i klikabilne (2026-12-03)

Vlasnik: „ovo sa strelicama od plina je užas, barem da ima neke interaktivnosti da je animirano… ko prst u oko”.

**Zašto sad smetaju** (gridatlas.eu, z6–7, tamna i svijetla):
- Strelica je zadana u stupnjevima (`ARROW_HALF` 0,2°, `HEAD` 0,1°, `data/gasFlows.ts borderOverlay`): sa svakim
  zoomom dvostruko veća. Na z5 je mrlja, na z7 oko 100 px, na z9–10 stotine px i prekriva grad.
- Puna debela crta boje plina, ravni krajevi i ispunjen trokut: najglasniji znak na karti, jači od elektrana.
- Ne reagira na pokazivač ni klik (nije u `INTERACTIVE_LAYERS`); detalji su samo u kartici „što je ušlo…”.

**Cilj:** strelica uvijek iste veličine na ekranu, tiša od mreže i elektrana, s tokom koji se vidi kao kretanje,
i klik koji kaže koliko je prešlo i kako se mijenjalo zadnjih 30 dana.

**Pristup** (jedna faza, grana `karta-plin-strelice` s `main`):
1. **Veličina u pikselima:** `borderOverlay` dobiva `degreesPerPixel`; geometrija (drška i vrh) računa se iz
   trenutnog zooma i obnavlja na `zoom` (najviše jednom po sličici, 17 prijelaza → zanemarivo). Dužina oko 56 px,
   debljina po GWh s gornjom granicom (2–6 px). Vrh ostaje poligon, pa ne treba nova slika (ne dira
   `setMissingStyleImageResolver` iz PR-a #47).
2. **Tiše:** drška 85 % prozirnosti, zaobljeni krajevi, tanji tamni obrub; natpis samo od z7 ili na hover.
3. **Tok koji teče:** crtice na drški klize od susjeda prema zemlji koja prima (`line-dasharray` koraci
   svakih ~70 ms, samo promjena boje/paint, bez ponovnog rasporeda). Smjer slijedi redoslijed koordinata, pa
   „Plinski dan” i dalje okreće strelicu. Bez toka (0 GWh) nema kretanja. Stoji kad je
   `prefers-reduced-motion`, kad je kartica skrivena (`document.hidden`) ili kad je sloj plina isključen; petlja
   se ponovno veže nakon promjene stila (tema, jezik). Slika karte za dijeljenje crta mirnu strelicu.
4. **Interakcija:**
   - Nevidljivi široki sloj za pogodak (prst ne pogodi crtu od 3 px), pokazivač ruke.
   - Hover: ta strelica svijetli, ostale se povuku (kao isticanje u grafovima).
   - Klik: kartica prijelaza — ime, operator, smjer i GWh za prikazani dan, mali graf neto toka za zadnjih 30
     dana (`netKwhPerDay`; godinu unatrag podaci nemaju, pa toga nema). Odabir ide u URL kao i ostali objekti.
   - Veza s karticom „što je ušlo…”: pokazivač na redak „Rogatec (Slovenija)” osvijetli tu strelicu na karti.

**Razmotreno i odbačeno:**
- Ikona strelice (SDF) s `icon-rotate`: veličina u px dolazi sama, ali traži drugi resolver slika (sukob s #47)
  i ne može animirati pomak duž strelice.
- Točkice koje putuju (`setData` svake sličice): ljepše, ali skuplje na mobitelu; crtice daju isti dojam.
- `line-gradient` s pomičnim prijelazom: traži `lineMetrics` i ne radi s `line-dasharray`.
- Tok po stvarnim plinovodima: pločice cjevovoda ne znaju koji prijelaz nose; zasebna veća stvar.

**Izvan opsega:** kartice plina koje na mobitelu prekrivaju kartu (stavka „Skladišta plina” u Pristiglo).

**Datoteke:** `data/gasFlows.ts` (+test), `map/layers.ts`, `map/layerStyle.ts`, `map/sources.ts`, novi
`map/gasFlowMotion.ts` (+test koraka), `map/MapView.tsx`, `map/selection.ts`, panel za prijelaz, `GasFlowBar.tsx`,
`i18n`, `style.test.ts` (imena slojeva, L-084: `e2e/` ne koristi `gas-border`).

**Rizici:** sukob s #45/#47 u `layers.ts` i `style.test.ts` (rebase nakon spajanja); stalna animacija troši
bateriju (zato pauze i ~14 sličica/s).

**Provjera:** testovi (geometrija u px za dva zooma, smjer, koraci crtica, mirno kod reduced-motion); lokalno
Playwright na prikazu s Rogatcem i istočnim prijelazima na z6, z8 i z10 (ista veličina), računalo i iPhone 13,
tamna i svijetla, s `reducedMotion: "reduce"`; klik na prijelaz; preview, pa gridatlas.eu.
- [x] Plan potvrđen 2026-12-03 („može, kreni”)
- [x] Napravljeno 2026-12-03 (grana `karta-plin-strelice`):
  - `borderOverlay` daje točku po prijelazu sa smjerom (`east`, `north`); `map/gasArrows.ts` crta dršku i vrh za
    trenutni zoom (56 px, vrh 12 px, širina 2–6 px po GWh). Izvor u stilu ostaje prazan, `MapView` postavlja
    podatke nakon svakog stila, promjene dana i zooma (najviše jednom po sličici).
  - Crtice na drški (`gas-border-dashes`) idu istom petljom kao „Tokovi uživo” (`flowAnimation.ts`); stoje kod
    `prefers-reduced-motion`, u skrivenoj kartici i kad je sloj isključen.
  - Nevidljivi sloj od 24 px (`gas-border-hit`): pokazivač, oblačić s imenom i tokom, klik otvara
    `GasCrossingBar` (dan, graf neto toka za ~30 dana, ukupno u oba smjera, izvor). Kartica ide prva i ne
    stišće se (`.liveSlot.pinned`). Odabir nije u URL-u, kao kod skladišta.
  - `gasLit`: prijelaz pod pokazivačem (karta ili redak u kartici „što je ušlo…”) ili otvoren svijetli,
    ostali na 30 %. Natpisi prijelaza tek od z7.
  - Testovi: `gasArrows.test.ts` (+4), `gasFlows.test.ts` (prepisani + povijest), `style.test.ts` (+2),
    `GasCrossingBar.test.tsx` (+2), `GasFlowBar.test.tsx` (+1).
  - Lokalno (Playwright, Chrome): ista veličina na z6, z8, z10; pikseli se mijenjaju između sličica;
    `reducedMotion` → stoji; hover i klik na Rogatec na 1280 px, dodir na iPhone 13; tamna i svijetla.
- [x] Na gridatlas.eu nakon spajanja (natpisi prijelaza vide se samo s MapTiler fontovima).
  - Na gridatlas.eu 2026-12-05 (Chrome, 1456 px i iPhone 13, tamna tema): na z9 strelica i natpis „Rogatec, Hrvatska → Slovenija: 23,6 GWh”; s „Sakrij kartice” ostaje red s danom.
## Geotermalna energija: brojke na klik (2026-12-03)

Vlasnik: „kad negdje klikneš trebao bi možda pokazati koji su to kapaciteti, boja ništa ne znači bez brojki”.

**Što je na karti** (`geothermal/current.json`):
- Obojena polja nisu kapacitet nego **toplinski tok** iz podzemlja, mW/m², u ćelijama 0,1° (4439 ćelija,
  7–156 mW/m², 287 mjerenja; uz svaku ćeliju i broj mjerenja u blizini). Klik na polje sad ne radi ništa;
  ljestvica u kartici ima samo „40” i „120+ mW/m²”.
- 16 lokacija (krugovi): klik otvara put topline u kartici. Električnu snagu (MW) imaju samo 2, toplinsku
  0, temperaturu 1 — za ostale izvori koje imamo brojku ne navode.

**Prijedlog:**
1. **Klik/dodir na obojeno polje:** u kartici geotermalne energije redak „Ovdje: ≈ 92 mW/m² · visok za
   regiju · iz 4 mjerenja u blizini”, s oznakom tog mjesta na ljestvici; na računalu isto u oblačiću pod
   pokazivačem. Riječi (nizak / srednji / visok / vrlo visok) iz istih granica kao boje.
2. **Ljestvica s brojkama:** 40 · 60 · 80 · 100 · 120+ mW/m² i jedna rečenica što to znači (prosjek
   kontinentalne kore oko 60–65; Panonski bazen iznad 80). Ista ljestvica u legendi karte.
3. **Lokacije:** oblačić na prijelaz mišem (ime, faza, MW i °C gdje postoje); u kartici jasno „snaga nije
   objavljena” umjesto praznine.
4. **(Odluka vlasnika, zasebno)** dopuniti MW i °C po lokaciji iz izvora (Ministarstvo, HEP, operateri
   projekata) — ručni posao provjere izvora za 14 lokacija; bez izvora ne upisujem brojku.

**Datoteke:** `map/MapView.tsx` (klik/hover na `geothermal-potential`), `data/geothermal.ts` (+test
`heatAt`, riječ za razinu), `panels/GeothermalBar.tsx` (+test), `panels/Legend.tsx`, `map/tooltip.ts`, i18n.
**Provjera:** testovi; lokalno Playwright klik na računalu i dodir na iPhone 13, tamna i svijetla; preview.
- [x] Plan potvrđen 2026-12-03 („može, kreni s 1–3, i traži izvore za 4”)

### Napravljeno (2026-12-03)
- [x] Koraci 1–3: klik ili dodir na obojeno polje → u kartici „Ovdje: ≈ X mW/m² · razina · iz N mjerenja u blizini”
  i oznaka na ljestvici; isti tekst kao oblačić pod mišem; oblačić za lokaciju (ime, faza, MW/°C ili
  „snaga nije objavljena”); ljestvica 40·60·80·100·120+ i rečenica što znači; ista ljestvica i boje faza u legendi.
  Usput: „15. studenoga 2026..” (dvije točke) u kartici.
- [x] Korak 4: u `overrides/geothermal.yaml` upisane samo brojke koje je izvor pročitan doslovno
  (Slatina 2: 20 MW, 180 °C; Osijek: ≈ 5 MW topline; Bjelovar: 6 MW topline, 83 °C; Križevci: 3 MW topline,
  79,5 °C; Legrad: dodan izvor za 98 MW). Pregled liste: 2026-12-03.
- [x] Faza „Zaustavljeno” (`stopped`; dogovor 2026-12-03): pipeline, shema, boja na karti, legenda, kartica,
  SEO stranica. „Danas” više ne broji zaustavljene MW nego ih navodi zasebno („16,5 MW stoji”).
  - Velika 1 → zaustavljeno (ne radi od 20. 5. 2023., tportal 21. 1. 2026.).
  - Sisak → zaustavljeno (AZU: visokorizičan, bez daljnjih istraživanja; PDF pročitan).
  - Vukovar ostaje lokalni projekt (tportal, 8/2026) uz bilješku da je AZU svoj prostor ocijenio visokorizičnim.
- [x] AZU PDF-ovi pročitani (`pypdf` u venvu pipelinea, samo kao alat, ne kao ovisnost): Velika Gorica
  5,5–7,6 MW topline po modelu; Osijek 84,3 °C na ušću; Vinkovci 100,5 °C; Zaprešić 70,6 °C.
- Topusko: elaborat (>10 MB) nije pročitan; ostaje 65 °C iz MDPI rada.
- Redoslijed objave: nakon spajanja web i podaci idu istodobno; stranica učitana prije novog weba ne
  prepoznaje `stopped` i pokaže grešku sloja dok se ne osvježi.
- Provjereno lokalno: Chrome 1280 px (tamna, svijetla) klik i prelazak mišem; iPhone 13 dodir. Bez grešaka.
## Skladišta plina: analiza popunjenosti i kartice na mobitelu (2026-12-03)

Korisnik: „Skladišta plina – analiza popunjenosti, koliko se troši sad i usporedba s prošlom godinom. Kartice
na mobitelu su užasne, ne možeš ih povećati ni smanjiti.”

### Stanje
- `live/gasstorage.json`: 9 skladišta (AT, HR, HU, IT), samo zadnjih 30 dana (`DEFAULT_DAYS = 30`). Kartica
  pokazuje popunjenost, utiskivanje/povlačenje danas i krivulju za 30 dana. Usporedbe s lani nema.
- `gas/storage-months.json`: popunjenost na kraju mjeseca po zemlji od 2024-09; koristi je samo mjesečni izvještaj.
- Mobitel: kartice su u doku visokom najviše 50 % ekrana; može se samo „Sakrij kartice”. Ne može se povećati,
  smanjiti ni povećati graf.

### Cilj
Za zemlju (zadano HR, može AT, HU, IT): koliko je puno danas i koliko je bilo isti dan lani, koliko se ovih dana
povlači iz skladišta u odnosu na isto razdoblje lani, i cijela sezona ove godine naspram prošle. Na mobitelu
kartica se može povećati i smanjiti.

### Pristup
1. **S-1 pipeline, dnevni niz po zemlji:** zbroj skladišta zemlje (upit po zemlji AGSI ne dokumentira); dvije plinske godine (od 1. 10.
   pretprošle godine) za zemlje s podacima. Novi `gas/storage-daily.json`: dan, popunjenost %, zaliha TWh,
   utiskivanje i povlačenje GWh/dan. Pydantic validacija (rupe, raspon 0–110 %, poredak dana); loš dan ne
   objavljuje se, ostaje zadnji dobar. Novi korak u poslu `storage` u `gas-daily`; isti ključ, isti navod GIE-a.
2. **S-2 kartica „Analiza”** (u kartici skladišta, prekidač Danas / Analiza):
   - danas X %, isti dan lani Y % (razlika u postotnim bodovima);
   - povlačenje: prosjek zadnjih 7 dana naspram istih 7 dana lani (GWh/dan);
   - graf: popunjenost kroz plinsku godinu (listopad–rujan), ova i prošla sezona, klik ističe dan (kao u #44);
   - tablica: kraj mjeseca ove i prošle godine;
   - slika za dijeljenje, na hrvatskom i engleskom.
3. **S-3 kartice na mobitelu:** dok ima ručku; povlačenjem ili dodirom ide u tri visine (mala ≈ 25 %, srednja
   ≈ 50 %, velika ≈ 85 % ekrana). Vrijedi za sve kartice, ne samo plin. Grafovi u kartici dobivaju „Povećaj”
   koje ih otvara preko cijelog ekrana.

### Što ovo nije
- „Koliko se troši” ovdje znači koliko se povlači iz skladišta, ne ukupnu potrošnju plina u zemlji: dio
  plina dolazi izravno iz uvoza i domaće proizvodnje. Ukupna mjesečna potrošnja po zemlji (Eurostat) ide u
  stavku „tko kome prodaje”.

### Alternative
- Usporedba samo s krajem mjeseca (podaci već postoje): bez novog izvora, ali ne daje „isti dan lani” ni
  dnevnu krivulju. Odbačeno kao glavno, ostaje kao tablica.
- Produžiti `gasstorage.json` na 400 dana po skladištu: 9× veća datoteka koju karta učita odmah. Zato
  zaseban, manji niz po zemlji koji se učita tek kad se otvori „Analiza”.

### Rizici
- Kvota AGSI-ja: dvije godine × 4 zemlje jednom, poslije samo nedostajući dani.
- Povlačenje ručkom ne smije kolidirati s pomicanjem karte i sadržaja kartice (pointer events, ne touch).

### Provjera
- pytest i mypy za S-1; vitest za izračune (isti dan lani, prijestupna godina, rupe u podacima);
- Chrome 1280 px i iPhone 13: Analiza, klik na graf, tri visine doka, Povećaj; svijetla i tamna tema.
- [x] Plan potvrđen (2026-12-03, redom S-1 → S-2 → S-3)

### S-1 napravljeno (2026-12-03)
- [x] `pipeline/src/energymap/gas/storage_days.py` → `gas/storage-days.json`: od 1. 10. prošle plinske godine,
  dan po dan; zemlja ima dan samo ako su ga javila sva njezina skladišta s volumenima (inače null); dan je
  „procjena” ako ga je ijedno skladište javilo kao E. Svjež dan zamjenjuje objavljeni (AGSI ispravlja E → C).
  Obično čita 14 dana; ako objavljeno ne seže do početka prozora, jednom pročita cijeli prozor (bez ručnog
  punjenja). Pydantic model; ne objavljuje se ako je zadnji dan stariji od 7 dana ili nema nijedne zemlje.
- [x] CLI `energymap gas storage-days-r2|-dir [--days N]`; korak u `gas-daily` (`if: !cancelled()`, L-058).
- [x] 9 testova (zbroj po volumenu, rupa → null, ispravak, prozor, ustajali podaci, neusklađen niz).

### S-2 napravljeno (2026-12-03)
- [x] `web/src/data/storageDays.ts`: učitavanje tek kad se otvori „Analiza”; isti dan lani (29. 2. → 28. 2.),
  neto povlačenje kroz 7 dana (najmanje 5 dana s tokovima), dvije sezone po kalendarskom danu, krajevi mjeseca
  (dan ili dva ranije ako zadnji dan nema zbroj).
- [x] Kartica skladišta: prekidač Danas / Analiza; države; brojke; graf ova i prošla sezona (`LinesChart`
  s novim `points` i `max`); tablica krajeva mjeseca; dijeljenje (slika, CSV po danima); navod GIE-a.
- [x] Lokalno: Chrome 1280 px (tamna, svijetla) i iPhone 13 s izmišljenim nizom presretnutim u pregledniku
  (pravi se objavljuje tek nakon #50). Na mobitelu dvije kartice dijele pola ekrana → S-3.
## Projekcije za 5 godina (2027.–2031.) — PRIJEDLOG 2026-12-03 (vlasnik: „može, kreni s projekcijama za 5 godina”)
## Projekcije za 5 godina (2027.–2031.) — POTVRĐENO 2026-12-03 (vlasnik: „može, kreni s projekcijama za 5 godina”)
Povod: zalijepljeni prijedlog (2026-12-02): tri scenarija (konzervativni 40–50 %, osnovni 70–75 %, ambiciozni
90–100 % realizacije planiranog), po godini instalirana snaga (MW) po tehnologiji i okvirna proizvodnja (GWh)
preko faktora iskorištenja, odnos sunca i vjetra prema baterijama; poluautomatsko ažuriranje svakih 6 mjeseci
iz jednog izvora istine (popis planiranih projekata); prikaz kao zaseban „Projekcije (5g)” s rasponom i tri
linije; uvijek vidljive pretpostavke i datum; jasno da je scenarij, a ne jamstvo.

**Što podaci kažu (izmjereno 2026-12-03 na objavljenom izdanju 20261130T134045Z):**
| Zemlja | planirano/u gradnji s godinom 2027.–2031. | s godinom ≤ 2026. (kasni) | bez godine |
|---|---|---|---|
| HR | 435 MW | 938 MW | 2.955 MW |
| SI | 710 | 33 | 417 |
| HU | 1.668 | 337 | 70 |
| RS | 4.411 | 1.019 | 7.000 |
| BA | 1.302 | 451 | 5.243 |
| ME | 642 | 573 | 3.428 |
| IT | 7.114 | 2.162 | 110.189 |
| AT | 117 | 627 | 895 |
- Većina planiranog nema godinu (GEM; OSM gotovo nikad). Baterija u planiranim projektima nema (GEM ih ne
  prati). Popis projekata zato ne može sam nositi model: brojka bi ovisila o tome kamo se smjeste projekti bez
  godine, a to je pretpostavka, ne podatak.
- Što je izmjereno i pouzdano: instalirana snaga po tehnologiji i godini od 2015. (ENTSO-E A68,
  `energy/capacity` i `installed.json`) i proizvodnja (ENTSO-E A75) → stvarni godišnji prirast i stvarni
  faktor iskorištenja po zemlji i tehnologiji.

**Predloženi pristup (čeka odluke A–D):**
1. Početak = zadnja godina ENTSO-E A68 po zemlji i tehnologiji (službeno, isto što i stranica kapaciteta).
2. Prirast po godini iz dva izmjerena dijela: (a) trend = prosječni neto prirast zadnje tri godine (A68);
   (b) projekti s godinom 2027.–2031. (GEM/OSM, u gradnji i planirano), zakašnjeli (≤ 2026.) pomaknuti na 2027.
   Scenariji: konzervativni = pola trenda; osnovni = trend; ambiciozni = trend + projekti s godinom
   (u gradnji 100 %, planirano 75 %). Faktori su pretpostavke i stoje uz graf.
3. Proizvodnja = MW × izmjereni faktor iskorištenja (prosjek zadnje tri pune godine, ENTSO-E A75 / A68).
4. Dokument `projections/5y.json` (pipeline, pydantic, provenance za svaki ulaz), posao svakog 1. lipnja i
   1. prosinca + issue „provjeri nove planove”; ručni popis `overrides/projects.yaml` za projekte s izvorom koje
   GEM nema (npr. baterije).
5. Prikaz: kartica „Projekcije (5 god.)” u Analizi (raspon konzervativni–ambiciozni, tri linije, preklopnik
   tehnologije), „Pretpostavke” uvijek otvorive, datum modela; napomena „scenarij, ne prognoza ni jamstvo”.

**Odluke vlasnika (2026-12-03):** A) trend + projekti s godinom (kako je predloženo); B) baterije: trend iz
ENTSO-E (B25) gdje ga ima + ručni popis s izvorom; C) svih 8 zemalja; D) kartica u Analizi + statična stranica.
### Promjena plana (2026-12-03): izvor kapaciteta i faktora iskorištenja
Izmjereno prije koda (ENTSO-E A68/A75 s objavljenog izdanja, Eurostat `nrg_inf_epcrw` + `nrg_bal_peh` GEP):
- **ENTSO-E ne može dati faktor iskorištenja za sunce**: proizvodnja i snaga ne pokrivaju iste elektrane.
  SI 0,05–0,06, AT 0,08–0,09, HR 0,09–0,14 (krovne snaga ima, proizvodnje nema); IT 0,43–0,53 (obrnuto:
  A68 za IT sunce 8.922 MW, stvarno ~35 GW).
- **ENTSO-E A68 kao početak i trend je krivo za više zemalja**: HU sunce 4.029 → 8.281 MW u jednoj godini
  (prijava, ne gradnja); početkom 2025. prema Eurostatu krajem 2024.: HR sunce 450 / 902 MW, RS sunce 73 / 181,
  BA sunce 244 / 608, ME sunce — / 64, IT sunce 8.922 / 35.437; slaže se samo SI i AT sunce (±7 %).
  Isti problem ima i postojeća stranica kapaciteta (IT sunce) → inbox.
- **Eurostat je dosljedan**: snaga i proizvodnja iz iste statistike (uključuje krovne). Faktor 2022.–2024.:
  sunce 0,10–0,18 u svih 8 zemalja; vjetar 0,20–0,33; hidro 0,14–0,45 ovisno o godini (kiša).
  Nedostatak: zadnja godina je 2024. (snaga ažurirana 2026-10, proizvodnja 2026-06).
- **Baterije**: ENTSO-E B25 ima samo jednu godinu (2026.: HR 66, IT 1.680, AT 1.100 MW) — nema trenda.
  Odluka B se zato svodi na: trenutni MW + ručni popis s izvorom; za baterije nema GWh.
- **Hidro**: snaga skoro ne raste, proizvodnja ovisi o kiši (HR 0,28–0,42) → GWh kao „prosječna godina”,
  raspon scenarija ne pokriva sušnu ni kišnu godinu; to piše uz graf. Hidro bez crpnih (RA110 + RA120 bez RA130).
- Odluka vlasnika (2026-12-03): početak modela je **Eurostat svugdje** (kraj 2024.); 2025.–2026. su dio
  projekcije.

- Koraci (PR za svaki): P-1 model u pipelineu (`projections/5y.json`, posao svakih 6 mjeseci) → P-2 kartica u
  Analizi → P-3 stranica po zemlji.

### P-1 napravljeno (2026-12-03): model u pipelineu
- [x] `pipeline/src/energymap/projections.py` → `projections/5y.json`; CLI `energymap projections
  fetch|publish-r2|publish-dir`; posao `.github/workflows/projections.yml` (1. lipnja i 1. prosinca, ručno
  uvijek; nakon uspjeha issue „provjeri nove planove”, nakon neuspjeha issue, ništa se ne objavljuje).
- Sunce, vjetar, hidro (bez crpnih) iz Eurostata za svih 8 zemalja; baterije samo gdje ENTSO-E prijavljuje
  snagu (HR 66, IT 1.680, AT 1.100 MW, A68 1. 1. 2026. = kraj 2025.), bez proizvodnje.
- `overrides/projects.yaml` počinje prazan, namjerno: za HR baterije provjereno 2026-12-03 — Šibenik (60 MW)
  već radi, Petrinja (40 MWh) i Novska objavljene bez snage u MW. Unos samo s MW, godinom i izvorom.
- Zakašnjeli projekti (godina prije prve godine horizonta, npr. još planirano za 2025.–2026.) broje se od
  2027.: HR sunce 357 MW, HR vjetar 581 MW. Licence planiranih elektrana uzimaju se iz njihove provenance.
- Hidro: crpne se oduzimaju i iz snage i iz proizvodnje samo gdje zemlja prijavljuje čistu crpnu snagu (IT,
  RS…); HR i AT je vode kao mješovitu, pa ostaje u oba.
- Geotermalne nisu u modelu (nisu bile u prijedlogu; HR 10 MW). Projekti bez godine se ne raspoređuju.
- Probni izračun na živim podacima (izdanje 20261130T134045Z): HR sunce 902 MW (2024.), trend 255 MW/god.,
  faktor 0,124 → 2031.: 1.793 / 2.683 / 3.112 MW; HR hidro kreće od 2023. (Eurostat za 2024. piše 0).
- Provjereno: pytest (7 novih, cijeli skup; 6 starih padova samo na Windowsima: gem_build ©, sources,
  tiles), mypy, ruff.
- [x] P-2 kartica u Analizi, [x] P-3 stranica po zemlji. Inbox: postojeća stranica kapaciteta pokazuje IT
  sunce iz ENTSO-E A68 (8.922 MW umjesto ~35 GW).
  - Pregled 2026-12-05: gotovo: #57 i #58.

### P-2 pristup (2026-12-03, vlasnik: „može, kreni s karticom u Analizi”)
- Aplikacija nema stranicu „Analiza”: analitičke kartice su na stranici „Proizvodnja kroz vrijeme”
  (`energy/EnergyView.tsx`: mix, prsten, usporedba, razdoblje). Projekcije su peta kartica (`projections`) s
  istim odabirom zemlje; regija = zbroj zemalja.
- Podaci: `data/projections.ts` (zod shema `projections/5y.json`, redovi za graf i tablicu). Kartica sama
  dohvaća dokument; 404 → kartice nema (posao još nije pokrenut); greška → poruka i „Pokušaj ponovno”;
  ErrorBoundary oko kartice.
- Graf (`charts.tsx`, Chart.js + Filler): izmjereno (puna linija), osnovni scenarij, raspon konzervativni–
  ambiciozni kao pojas s tankim rubovima; boja tehnologije. Preklopnik tehnologije i MW/GWh (baterije samo
  MW); stanje u poveznici (`ep`, `eg`). Tablica kad je odabran prikaz „Tablica”; CSV i slika kroz postojeći
  izbornik dijeljenja s Eurostatom i ENTSO-E kao izvorima.
- Tekst: rečenica s brojkama za 2031., napomena „scenarij, ne prognoza ni jamstvo”, hidro „prosječna
  godina”, baterije bez poznatih projekata; „Pretpostavke” (trend, faktor, projekti, udjeli scenarija,
  izvori, datum modela) u otvorivom dijelu.
- Provjera: vitest za podatke i karticu, tsc, eslint, snimka na računalu i mobitelu.

### P-2 napravljeno (2026-12-03): kartica „Projekcije do 2031.”
- [x] `energy/ProjectionsCard.tsx` na stranici „Proizvodnja kroz vrijeme” (peta kartica, `#projections`),
  podaci `data/projections.ts`, graf `ProjectionChart` u `charts.tsx` (Chart.js Filler: izmjereno, osnovni
  scenarij isprekidano, pojas konzervativni–ambiciozni). Tehnologija i mjera u poveznici (`ep`, `eg`).
  `Card`, `Segmented` i učitavanje grafova premješteni u `energy/Card.tsx` (kartica u svojoj datoteci bez
  kružnog uvoza); `Card` prima vlastite izvore, kartica ima vlastiti redak izvora i datum modela.
- Regija = zbroj zemalja, svaka sa svojim izmjerenim godinama (HR hidro do 2023.). Baterije bez proizvodnje:
  preklopnik mjere se skriva. Dok posao nije pokrenut (404), kartice nema; greška → poruka i ponovni pokušaj;
  ErrorBoundary oko kartice.
- Provjereno: vitest (podaci 5, kartica 3, URL), tsc, eslint, prettier; pregled u pregledniku na lokalnim
  podacima (stvarni izračun) za HR sunce, regiju vjetar GWh i HR hidro na mobitelu.
- [x] P-3 stranica po zemlji.
  - Pregled 2026-12-05: gotovo: #58, /projekcije/hr/ živa.

### P-3 pristup (2026-12-03, vlasnik: „može, kreni s P-3”)
- `/projekcije/{zemlja}/` i `/en/projections/{zemlja}/` za svih 8 (`seo/projectionPages.ts`), po uzoru na
  stranicu uvoza i izvoza: uvodne rečenice po tehnologiji (osnovni scenarij 2031. s rasponom i polazištem),
  ključne brojke, odjeljak po tehnologiji (graf, rečenica o proizvodnji, tablica, pretpostavke zemlje),
  baterije kad ih zemlja prijavljuje, „Kako je izračunato” s izvorima i datumom modela; FAQ = uvodne
  rečenice od riječi do riječi; Dataset JSON-LD; poveznica sa stranice zemlje.
- Statični graf smije imati samo rect/line/g (markdown.ts): novi `rangeColumns` u `seo/charts.ts` —
  izmjerene godine puni stupci, projicirane blijedi stupac konzervativni–ambiciozni s crtom osnovnog.
- Licenca: Eurostat CC BY 4.0 i uvjeti ENTSO-E-a; stranica kaže da je scenarij, ne prognoza.
- Provjera: vitest (stranice, graf, Markdown blizanac), tsc, eslint, snimka stranice.

### P-3 napravljeno (2026-12-03)
- `seo/projectionPages.ts`: 16 stranica (`/projekcije/{zemlja}/`, `/en/projections/{zemlja}/`) kad dokument
  postoji; bez njega nijedne. Uvod = FAQ; odjeljak po tehnologiji s grafom `rangeColumns` (izmjereni stupci,
  raspon konzervativni–ambiciozni s crtom osnovnog), rečenicom o proizvodnji i tablicom; baterije samo gdje
  ih ENTSO-E prijavljuje; „Kako je izračunato” s licencama izvora. Poveznica sa stranice zemlje.
- Kad su sva tri scenarija ista (HR hidro: nema prirasta ni projekata), tekst to kaže umjesto „od X do X”.
- Provjereno: vitest (`src/seo`), tsc, eslint, snimke HR (desktop, tamno) i BA (mobitel, svijetlo).
- Os grafa projekcija ide finijim koracima (1; 1,5; 2; 3; 4; 5; 6; 8 × 10ⁿ), vlasnik 2026-12-03: HR sunce
  3,1 GW → os do 4 GW umjesto 5 GW. Ostali grafovi zadržavaju korake 1, 2, 5.

## Sunce u ENTSO-E kapacitetima prema Eurostatu — PLAN 2026-12-03 (vlasnik: „IT sunce na kapacitetima”)

Problem: `/proizvodnja/{zemlja}/` i `/zemlja/{zemlja}/` pokazuju ENTSO-E A68. Za Italiju je sunce 8,92 GW
(1. 1. 2025.), a Eurostat za kraj 2024. ima 35,4 GW (−75 %). Usporedba istog trenutka (A68 za 1. 1. Y prema
Eurostatu za kraj Y−1):

| Zemlja | Sunce A68 2025 | Eurostat 2024 | Razlika | Vjetar A68 2025 | Eurostat 2024 |
|---|---|---|---|---|---|
| IT | 8.922 | 35.437 | −75 % | 12.263 | 12.960 |
| BA | 244 | 608 | −60 % | 308 | 219 (+41 %) |
| HR | 450 | 902 | −50 % | 1.240 | 1.303 |
| ME | — | 64 | nema | 118 | 118 |
| RS | 73 | 181 | −60 % | 740 | 604 (+23 %) |
| AT, HU, SI | unutar ±25 % (HU +16 %) | | | | |

Nije samo Italija: ENTSO-E ne broji (sve) male i krovne elektrane, a za IT broji samo manji dio.

Pristup (preporuka): uz ENTSO-E brojke, kad se za sunce ili vjetar razlikuju od Eurostata za isti trenutak
više od 25 %, stranica to kaže rečenicom s obje brojke i datumima („ENTSO-E … 8,92 GW početkom 2025.;
Eurostat, koji broji i male elektrane, 35,4 GW krajem 2024.”), u odjeljku instalirane snage i ispod pločice.
Eurostatove brojke uzimaju se iz `projections/5y.json` (izmjereni nizovi, P-1), pa grana ide na `projekcije-stranica`.
Bez tog dokumenta stranica ostaje kakva je. Prag i usporedba u jednoj funkciji, testovi na stvarnim brojkama.

Razmotreno:
- Zamijeniti ENTSO-E sunce Eurostatovim: miješa izvore u jednom zbroju i godini; odbijeno.
- Samo ručna napomena za Italiju: zastari i ne hvata BA/HR/RS; odbijeno.
- Izbaciti IT sunce: gubi podatak; odbijeno.
- [x] Napravljeno (2026-12-03, grana `kapaciteti-eurostat`, vlasnik: „radi kako si predložio”):
  `sourceGaps` u `seo/installed.ts` (A68 za početak Y prema Eurostatu za kraj Y−1, najnoviji par, prag 25 %);
  rečenica s obje brojke i zašto se razlikuju na `/proizvodnja/{zemlja}/` i `/zemlja/{zemlja}/`. Ispravljena je
  i netočna tvrdnja da ENTSO-E „ubraja sve priključene elektrane, i male na krovovima” (stranice i komentar).
  Testovi +3 (`installed.test.ts`).

### S-3 napravljeno (2026-12-03)
- [x] Mobitel (≤ 720 px): ručka iznad kartica (`app/DockHandle.tsx`), tri visine (≈ 28 / 50 / 85 % ekrana);
  povlačenje ide u smjeru povlačenja (40 px = jedna veličina, dugo povlačenje dvije), dodir ide redom, strelice
  gore i dolje; `role="slider"` s nazivom veličine.
- [x] Karta zadržava najmanje 22 % ekrana (10 % dok su kartice velike ili se povlače), s trakom stanja.
- [x] Cijele kartice jedna ispod druge, jedan zajednički skrol; ručka ostaje na vrhu.
- Odstupanje od plana: zaseban „Povećaj” za grafove nije napravljen. S velikim karticama i cijelim karticama
  u jednom skrolu graf je već preko cijele širine i ~40 % visine; pitati korisnika treba li još.
- Provjereno: iPhone 13 (Playwright, Chrome): srednje 332 px → povlačenje gore 429 px (velike) → dodir 186 px
  (male); skrol kroz obje kartice plina; na 1280 px ručka se ne prikazuje.
- S-3 e2e (2026-12-04): na mobitelu se kartice pomiču zajedno u docku, pa je traka uživo s otvorenom tablicom
  viša od docka; `e2e/layout.spec.ts` je mjerio i njezin nevidljivi dio i javljao „live bar × settings
  button”. Mjeri se sad samo vidljivi dio (kutija odrezana svakim okvirom koji se pomiče). Lokalno e2e pada
  isto i na mainu (stari testni podaci), pa je provjera u CI-ju.
## Istaknuti odabrano u grafovima — 2026-12-02 (vlasnik: „kod prikaza grafikona, kad klikneš na nešto, trebao bi se taj istaknuti, svjetliti, provjeriti to i na pc i na mobitelu”; odabrano: „Stupac + prsten”, legenda „Ostaje sakrivanje”)

- **Cilj:** na „Proizvodnja kroz vrijeme” i u usporedbama klik ili dodir istakne ono što je odabrano. Sad se
  klikom na stupac samo pokaže oblačić (stupac se jedva razlikuje), a prsten na klik ne reagira.
- **Pristup:**
  - `energy/charts.tsx` (`StackedChart`, `LinesChart`, koriste ih i `GroupsChart` i `CompareView`): odabrani
    stupac (indeks razdoblja) drži se u refu; boje i točke su funkcije konteksta (Chart.js „scriptable”), pa
    se kod promjene samo `chart.update("none")`, bez novog grafa. Odabrano: puna boja; ostali stupci jako
    zatamnjeni. Crta: odabrana točka veća, ostale točke blijede. Klik na isti stupac ili izvan područja
    crtanja (ne na legendu) poništava. Promjena podataka (novi graf) poništava odabir.
  - Logika odabira (klik → novi odabir) i zatamnjivanje boje su čiste funkcije (`energy/highlight.ts`), s testom.
  - `energy/RingChart.tsx`: klik ili dodir na dio prstena ili redak legende → taj dio izvučen prema van, ostali
    dijelovi i redci zatamnjeni, u rupi postotak i ime odabranog izvora. Ponovni klik ili klik na prazno
    poništava. Pogađanje (`ringHit`) čista funkcija nad `ringLayout` i `ringArcs`, s testom. Pokazivač „ruka”
    nad dijelom koji se može odabrati.
  - Legenda Chart.js ostaje kakva je (klik sakrije izvor).
  - Slika za dijeljenje kopira platno kakvo jest: s istaknutim odabirom ako ga ima (vidi se što je odabrano).
- **Razmotreno:** isticanje izvora kroz sve stupce (vlasnik odabrao stupac); isticanje samo na prelazak mišem
  (na mobitelu ga nema).
- **Datoteke:** `web/src/energy/charts.tsx`, `RingChart.tsx`, `share/ring.ts` (zatamnjenje i izvlačenje dijela),
  novi `energy/highlight.ts` + test, `RingChart` test.
- **Rizici:** dodir na mobitelu daje i oblačić i klik (u redu); prsten se crta i za slike za dijeljenje
  (`share/ring.ts`), pa bez odabira crtež mora ostati isti.
- **Provjera:** vitest, tsc, lint, prettier; u pravom pregledniku na 1280 px i 390 px (klik i poništavanje,
  svijetla i tamna).
- [x] Napravljeno (2026-12-02, nije commitano): `energy/highlight.ts` (+ test), `charts.tsx` (odabrani stupac,
  traka iza njega, veća točka; legenda ne blijedi), `share/ring.ts` (`index` luka, `ringPartAt`, izvučeni dio),
  `RingChart.tsx` (`rowAt`, klik na dio ili redak, u rupi udio odabranog). Lokalno u Chromeu (Playwright):
  1280 px klik i 390 px dodir, prsten se ponovnim dodirom vraća; bez grešaka u konzoli. tsc, eslint, prettier,
  vitest prolaze; u cijelom vitestu na ovom stroju povremeno istječu rokovi (5 s) u testovima koji ne diraju
  ove datoteke (`seo/report`, `panels/*`), sami prolaze.
- [x] Preview provjeren 2026-12-02 (PR #44): 1456 px klik na stupac, prsten i skupine; iPhone 13 (Playwright, dodir)
  prsten i skupine; bez grešaka u konzoli.

## Pristiglo 2026-12-02, još bez plana
- „Koliko je struja sad zelena” → „pokaži na karti”: hidro se ne prikazuje dobro (greška, istražiti).
- Skladišta plina: analiza popunjenosti, koliko se troši sad, usporedba s prošlom godinom. Kartice odakle plin
  dolazi i kamo ide na mobitelu se ne mogu povećati ni smanjiti; više interaktivnosti.
- Izvještaji i vizualizacije po zemlji: od koga uvozi i kome prodaje struju, plin, naftu (grafovi, tablice,
  dijeljenje).

## Pristiglo 2026-12-02: vrste elektrana na karti, još bez plana
- „Kad klikneš elektrane lijevo u izborniku, teško je razlikovati na karti koja je vrsta elektrane, i kao da su
  krugovi blijedi — možda napraviti podjelu, da možeš više vrsta elektrana kliknuti pa da se one jasno prikazuju”.
- Prije plana: snimka sadašnjeg stanja (boje i prozirnost krugova, tamna i svijetla tema), kako rade čipovi
  „Tehnologija” (filtar) i isticanje iz legende (jedna tehnologija), i provjera kontrasta boja vrsta na podlozi.
## „Prikaži na karti: hidro” — natpisi — 2026-12-02 (vlasnik: „kad odeš na koliko je struja sad zelena i klikneš da
pokaže na karti: hidro - ne prikazuje dobro”; „kreni s hidrom”)
- Uzrok (gridatlas.eu, 1456 px): točke hidroelektrana su osvijetljene, ostale se povuku, ali natpisi svih elektrana
  ostaju jednako svijetli (TE Plomin, Rijeka, Sisak, sunčana Novalja, vjetroelektrane), pa izgleda kao da su i one
  odgovor; njihovi natpisi uz to zauzmu mjesto pa neke hidroelektrane ostanu bez imena.
- Popravak: `map/spotlight.ts` `plantLabelFilter`: dok je osvijetljena tehnologija, natpise imaju samo njene
  elektrane (i dogradnje); osvijetljeni napon zatamni natpise kao i točke (`text-opacity`). Bez osvjetljenja stil
  je isti kao prije. Test u `map/style.test.ts`.
- Lokalno se natpisi ne vide (podloga bez fontova), pa provjera natpisa na previewu.
- [x] Napravljeno
- [x] Preview provjeren (računalo, mobitel)
  - Na gridatlas.eu 2026-12-05 (Chrome, 1456 px i iPhone 13, tamna tema): „Prikaži na karti: vjetar” (tog sata najveći izvor; isti kod kao hidro): natpise imaju samo vjetroelektrane, ostale točke i vodovi prigušeni, i na mobitelu.
## LNG: terminali, zaliha, iskorištenost — PRIJEDLOG 2026-12-02 (vlasnik: „vidi i za LNG šta možemo oko toga?”; „može, napravi plan za LNG”)
- **Što već imamo:** dnevni ulaz s terminala Krk u hrvatski sustav (ENTSOG, Plinacro: točka `LNG` u `gas-daily`),
  krug na Krku na karti i stranica `/plin/lng-terminal-krk/` (činjenice iz Edukacije, bez brojki terminala).
- **Cilj:** za LNG terminale u opsegu karte pokazati koliko plina danas ulazi u mrežu, koliko je LNG-a u spremnicima,
  koliko je terminal iskorišten prema svom kapacitetu, i isto prije godinu dana. Na karti, u kartici terminala, na
  stranici `/plin/lng-terminal-krk/` (i jednoj stranici za sve terminale regije), s tablicom i slikom za dijeljenje.
- **Izvor:** GIE ALSI (Aggregated LNG Storage Inventory), ista platforma, uvjeti i ključ kao AGSI (`AGSI_API_KEY`,
  priručnik „API access to AGSI / ALSI” v007: slobodna upotreba uz navod GIE kao izvora). Po terminalu i danu:
  zaliha LNG-a, send-out, deklarirani kapacitet (DTMI, DTRS). U opsegu očekujem HR (Krk) i IT (Adriatic LNG, Panigaglia,
  OLT Toscana, Piombino/Ravenna FSRU); SI, HU, AT, RS, BA, ME terminala nemaju. **Polja i popis terminala se ne
  pretpostavljaju:** prvi korak ih čita s platforme (L-087: najprije provjera, onda kod).
- **Koraci:**
  - **LNG-1 izviđanje (pipeline, ništa ne objavljuje):** `energymap gas lng-survey` po uzoru na `agsi.survey`: popis
    skupova podataka ALSI-ja za zemlje karte, jedan dan svakog terminala, polja koja stvarno dolaze; ručni radni tok
    `gas-lng-survey.yml` stavlja tablicu u sažetak posla. Testovi s lažnim API-jem. **Tvoj dio:** pokrenuti ga jednom.
  - **LNG-2 dnevni dokument:** `gas/alsi.py` `collect` (zadnjih 400 dana po terminalu, da postoji „prije godinu dana”),
    pydantic model, validacija (terminal s danom starijim od 7 dana ili send-out iznad dvostrukog DTRS-a ruši objavu;
    zadnja dobra ostaje), objava `gas/lng.json` uz provenance (`source`, `source_id`, `license`, `retrieved_at`).
    Novi posao u `gas-daily.yml` (vlastiti, kao skladišta), upis u `test_workflow_rules.EXPECTED` (L-089).
  - **LNG-3 karta:** krug terminala (Krk i talijanski) s postotkom iskorištenosti; kartica terminala: send-out danas,
    zaliha (i dana do praznog uz današnji send-out, jasno označeno kao izračun), iskorištenost, isti dan lani, mali
    graf zadnjih 12 mjeseci. Isticanje klikom kao u PR #44.
  - **LNG-4 stranice:** brojke na `/plin/lng-terminal-krk/` (rečenica za citiranje, tablica po mjesecima, usporedba s
    prošlom godinom, `Dataset`), nova `/plin/lng-terminali/` za regiju (HR + IT), hr i en; slika za dijeljenje.
- **Razmotreno i izvan opsega:** porijeklo tereta (iz koje zemlje je LNG došao): ALSI ga nema; otvoreni podaci
  po brodu ne postoje (Kpler i slični su plaćeni). Mjesečni uvoz po partnerskoj zemlji (Eurostat) ide u zaseban
  posao „tko kome prodaje” (pristiglo 2026-12-02), ne ovdje. Cijene LNG-a (JKM/TTF) nemaju otvoren izvor.
- **Rizici:** ALSI možda ne daje koordinate (onda ručni popis s izvorom, kao za ENTSOG točke); talijanski terminali
  ponekad kasne s objavom (validacija po terminalu, ne ruši cijeli dokument; terminal bez svježeg dana se označi);
  jedinice (GWh/d, tisuće m³ LNG-a, TWh) mijenjati samo na jednom mjestu.
- **Provjera:** pytest (`mypy src tests`, `ruff check src tests`), vitest, tsc, lint, prettier; ručno pokretanje
  radnog toka; preview na 360, 390 i 1280 px, svijetlo i tamno.
- [x] Plan potvrđen 2026-12-02 („može”)
- [x] LNG-1 napravljeno: `gas/alsi.py` (`survey`, `markdown`; cijeli redak terminala, jer su polja nepoznata),
  `agsi.datasets` s vrstom operatora (`STORAGE_OPERATORS`, `LNG_OPERATORS`), `agsi.latest_row` s adresom platforme,
  `energymap gas lng-survey`, ručni `gas-lng-survey.yml`. Testovi +3 (`test_gas_lng_survey.py`).
- [x] **Tvoj dio:** nakon spajanja pokrenuti `gas-lng-survey` (Actions → Run workflow) i javiti da je gotov.
  - Pregled 2026-12-05: gotovo: run 47304549167.

## Pristiglo 2026-12-02: projekcije za 5 godina (zalijepljen prijedlog), još bez plana
- Tri scenarija (konzervativni 40–50 %, osnovni 70–75 %, ambiciozni 90–100 % realizacije planiranog) za MW po
  tehnologiji (sunce, vjetar, hidro, baterije) i okvirni GWh preko faktora iskorištenja; polugodišnji radni tok
  koji preračuna `predictions_5y.json` i podsjeti na ručnu provjeru popisa planiranih projekata; prikaz kao zaseban
  podtab „Projekcije (5g)” s rasponom i tri crte, uz datum i pretpostavke; jasna napomena da je model, ne jamstvo.
- Prije plana: što od „planiranih” već imamo (GEM/OSM statusi, ENTSO-E A68), odakle faktori iskorištenja
  (izmjereni iz ENTSO-E proizvodnje / A68 po zemlji umjesto pretpostavljenih), i odluka o postotcima realizacije.

### LNG-1 — prvo pokretanje pregleda (2026-12-04)
- ALSI daje popis terminala (HR: Krk; IT: Rovigo, Panigaglia, OLT Toscana, Piombino, Ravenna), ali za svaki skup
  podataka odgovor bez redaka. Pregled je zapisao samo imena polja (`error`, `message`, `total`, `last_page`).
- Ispravak: prazan odgovor sad zapisuje vrijednosti tih polja; pregled se ponovno pokreće da se vidi pravi razlog
  prije LNG-2.
- Drugo pokretanje (run 47290010038): ALSI za svaki skup vraća `access denied`, „Invalid or missing API key”
  (HTTP 200). AGSI ključ otvara samo popis. Dodan je secret `ALSI_API_KEY`; pregled ga sad čita umjesto AGSI ključa.
- Treće pokretanje (run 47304549167, s `ALSI_API_KEY`): svih 12 skupova vraća retke. Polja retka: `gasDayStart`,
  `gasDayEnd`, `inventory` {`lng`, `gwh`}, `sendOut`, `dtmi` {`lng`, `gwh`}, `dtrs`, `contractedCapacity`,
  `availableCapacity`, `status`, `latitude`, `longitude`, `name`, `type`, `updatedAt`, `info`, `url`.
  Jedinice (alsi.gie.eu/data-definition): zaliha i DTMI u 10³ m³ LNG-a, send-out i DTRS u GWh/d; `gwh` inačice su
  ista količina u energiji (GCV). Panigaglia je dvaput: GNL Italia (povijest do 1. 3. 2025.) i SNAM LNG.

### LNG-2 — dnevni dokument: pristup (2026-12-04, plan potvrđen 2026-12-02; dopune iz pregleda)
- **Kod:** novi `gas/lng.py` (pregled ostaje u `gas/alsi.py`) s `collect`/`merge`/`publish_lng` po uzoru na `storage_days` (pydantic modeli, isto
  slaganje s objavljenim dokumentom): običan dan čita 14 dana, a prvi put (ili kad objavljeno ne seže do početka
  prozora) cijelih 400 dana, stranicu po stranicu (`storage_months.history_rows` dobiva adresu platforme).
- **Dokument `gas/lng.json`:** `days` (bez rupa), po terminalu `id` (EIC), ime, operater, zemlja, vrsta
  (FSRU/LAND), koordinate iz ALSI-ja (unutar regije karte), i po danu `inventoryLng`, `inventoryGwh`, `sendOutGwh`,
  `dtmiLng`, `dtmiGwh`, `dtrsGwh`, `estimated`; uz `source`, `sourceUrl`, `attribution`, `license`, `generatedAt`.
  Ugovoreni i slobodni kapacitet ne uzimam: jedinica im nije objavljena, a LNG-3 ih ne treba.
- **Isti terminal dvaput (Panigaglia):** ključ je EIC terminala, pa se skupovi s istim EIC-om spajaju; povijesni
  skup ionako ispada jer su mu svi dani prije početka prozora.
- **Validacija (promjena prema planu):** plan je rekao da send-out iznad dvostrukog DTRS-a ruši objavu. Jedan pogrešan
  dan jednog operatora tada bi 400 dana blokirao sve terminale. Umjesto toga se pri čitanju odbacuje samo ta
  nemoguća brojka (zapisano u log), a model dokumenta i dalje odbija sve što prelazi granice (negativno, send-out >
  2 × DTRS, zaliha > 1,2 × DTMI), pa se nemoguća brojka nikad ne objavi. Cijela objava pada ako je najnoviji dan
  stariji od 7 dana ili je u budućnosti. Terminal koji se ne može pročitati zadržava objavljene dane (L-058).
- **Posao:** vlastiti job `lng` u `gas-daily.yml` (secret `ALSI_API_KEY`, R2), naredbe `energymap gas lng-r2` i
  `lng-dir`. Shema `SCHEDULE_GAS` već pokriva `gas-daily.yml`.
- **Provjera:** pytest s lažnim ALSI-jem (spajanje, prozor, Panigaglia, odbačena brojka, svježina, objava ne
  dira staro kad validacija padne), mypy, ruff; nakon spajanja ručno pokretanje `gas-daily`.
- [x] LNG-2 napravljeno: `gas/lng.py` (`collect`, `merge`, `validate`, `publish_lng`, modeli `TerminalDay`,
  `Terminal`, `TerminalSeries`, `LngDays`), `storage_months.history_rows` s adresom platforme, naredbe
  `energymap gas lng-r2`/`lng-dir`, job `lng` u `gas-daily.yml`, upute u `infra/README.md` (D3). Testovi +5
  (`test_gas_lng.py`).
- [x] Nakon spajanja: ručno pokrenuti `gas-daily` (prvi put čita 400 dana) i provjeriti `gas/lng.json`.
  - Pregled 2026-12-05: gotovo: `gas/lng.json` na R2: 6 terminala, 398 dana.

### Plin: tokovi padaju na ENTSOG 503 (2026-12-04)
- Uzrok: ENTSOG odgovara 503 „Too many exports are running. Retry later.” kad više upita radi istodobno (`gas` i
  `flows` rade usporedno). `flows` je padao od 2. 12. popodne.
- [x] `entsog._get` ponavlja 429/503 nakon 5, 20 i 60 s; ostali odgovori ostaju greška. Test za ponavljanje i za
  500 bez čekanja; u testovima se ne čeka (conftest). Stvarni `flows.collect` prošao uz četiri ponavljanja.

### LNG-3 — terminali na karti: pristup (2026-12-04; vlasnik: „može, kreni s LNG-3”)
- **Podaci (`web/src/data/lngTerminals.ts`):** zod shema za `gas/lng.json` (oblik iz LNG-2), učitavanje s 404 →
  nema sloja. Po terminalu zadnji dan s isporukom: isporuka (GWh/d), **iskorištenost = isporuka / DTRS**, zaliha
  (10³ m³ LNG i udio u DTMI), **dani do praznog = zaliha u GWh / današnja isporuka** (samo kad je isporuka > 0;
  označeno kao izračun, ne kao podatak operatera), isti dan prije godinu dana (isporuka i iskorištenost) i dnevna
  isporuka zadnjih 12 mjeseci za mali graf.
- **Lokacija:** koordinate iz ALSI-ja; Panigaglia ih nema, pa ručna točka iz OSM-a `way/307705926`
  („Rigassificatore di Panigaglia”, 44,0742 N 9,8315 E, ODbL), zapisana s izvorom kao `PLACES` za ENTSOG.
- **Karta:** vlastiti izvor i sloj s plinskim slojem: disk u boji plina s rubom podloge (obrnuto od skladišta, da se
  razlikuju) i natpis „ime / iskorištenost %”. Veličina ostaje rezervirana za tokove. Klik otvara terminal u traci.
  Krug ENTSOG točke `LNG` na Krku (tok u hrvatski sustav) ostaje: to je drugi podatak (ulaz u mrežu po ENTSOG-u).
- **Traka „LNG terminali”** uz traku skladišta (isti obrazac `GasStorageBar`): Krk otvoren, talijanski pod
  „Ostali”; red: isporuka i iskorištenost s trakom, zaliha, dani do praznog (izračun), isto lani, mali graf 12
  mjeseci (SVG kao `Trend`), datum i oznaka „procjena”. Izvor „GIE (ALSI)” uvijek vidljiv (uvjet GIE).
- **Izvan ovog koraka:** isticanje klikom kao u #44 vrijedi za Chart.js grafove; mali SVG graf ga nema (kao skladišta).
  Stranice i slika za dijeljenje su LNG-4.
- **Provjera:** vitest za izračune (iskorištenost, dani do praznog, isti dan lani, Panigaglia bez koordinata) i
  traku; tsc, eslint, prettier; pregled u pregledniku na 390 i 1280 px, svijetlo i tamno.
- [x] LNG-3 napravljeno: `data/lngTerminals.ts` (shema, `latestTerminal`, `lngReadings`, `lngOverlay`, `PLACES`,
  `shortName`, `yearBefore`) s uzorkom iz objavljenog dokumenta (`lngTerminals.fixture.ts`), sloj `LNG_LAYER` s
  natpisom i klikom (prije skladišta i tokova), `panels/LngBar.tsx`, prijevodi, `attr_gie` imenuje i ALSI. Testovi:
  +11 podaci, +3 traka, +1 e2e (desktop i mobitel).
- **Odstupanje od pristupa:** Krk se ne crta na ALSI-jevoj točki (45,032 N 14,575 E, 19 km od terminala, južno od
  otoka) nego na OSM točki koju tokovi već koriste za terminal (`way/1042656312`, Omišalj). Talijanski odobalni
  terminali (Adriatic LNG, OLT Toscana, Ravenna) stoje na ALSI-jevoj točki na obali; točne točke iz OSM-a nisu
  dohvaćene (Overpass preopterećen 2026-12-04) i ostaju za kasnije.
- Naziv sloja promijenjen u „Plin: proizvodnja, skladišta i LNG (dnevno)” (dogovor 2026-12-04); legenda i opis sloja spominju LNG.

### LNG-4 — stranice i slika za dijeljenje: pristup (2026-12-04, „može, kreni s LNG-4”)
- **Podaci za stranice:** prerender čita i `gas/lng.json` (neobavezno, kao skladišta); bez njega se ništa novo ne gradi.
- **Mjeseci** (`lngMonths` u `data/lngTerminals.ts`): po terminalu i kalendarskom mjesecu zbroj isporuke (GWh),
  broj prijavljenih dana i prosječna iskorištenost (zbroj isporuke / zbroj DTRS-a istih dana). Mjesec koji nema
  sve dane (tekući, ili prvi u prozoru od 400 dana) označen je kao nepotpun; usporedba s istim mjesecem lani
  samo kad su oba potpuna.
- **`/plin/lng-terminal-krk/` (en `/en/gas/krk-lng-terminal/`):** postojeća stranica (ENTSOG: koliko ulazi u
  sustav) dobiva ALSI odjeljak: rečenica za citiranje (isporuka, iskorištenost, spremnici, dani do praznog kao
  izračun, isti dan lani), tablica po mjesecima s lanjskim mjesecom. `Dataset` navodi i ALSI. Stranica postoji
  kad postoji bilo koji od dva izvora.
- **Nova `/plin/lng-terminali/` (en `/en/gas/lng-terminals/`):** svi terminali regije (HR + IT): zbroj isporuke
  zadnjeg dana koji su svi prijavili i udio Krka, tablica po terminalu (isporuka, iskorištenost, spremnici, isti
  dan lani), tablica po mjesecima po zemlji. `Dataset` + FAQ; poveznica sa stranice plina i Krka; u sitemapu.
- **Slika za dijeljenje** `?pic=lng`, vrsta „LNG terminali: zadnji plinski dan” u dijalogu slika, po zemlji s
  terminalom (HR, IT): isporuka (GWh/dan, uz iskorištenost), zaliha u spremnicima (% deklarirane), promjena
  prema istom danu lani. Zemlja s više terminala zbraja se samo na dan koji su svi prijavili. Podnožje imenuje
  GIE ALSI (uvjet korištenja). Gumb u LNG traci otvara sliku za zemlju prvog terminala.
- **Licenca:** `SOURCE_TERMS.gieAlsi = https://alsi.gie.eu/data-usage` (provjereno, 200).
- **Razmotreno:** zasebna stranica za svaki talijanski terminal: odbijeno za sada (karta je hrvatska; regionalna
  stranica ih pokriva tablicom). Isticanje klikom u traci (#44): izvan opsega.
- **Provjera:** vitest (data, seo, share, panels), tsc, eslint, prettier; prerender lokalno s uzorkom; e2e za
  sliku; snimka stranice i slike.
- [x] LNG-4 napravljeno: `data/lngTerminals.ts` (`lngMonths`, `monthBefore`, `lngTotal`, `lngCountries`),
  `seo/lngPages.ts` (ALSI odjeljak Krka s tablicom po mjesecima i lanjskim mjesecom; nova regionalna stranica
  s tablicom po terminalu i po zemlji/mjesecu, metodom, `Dataset` s `SOURCE_TERMS.gieAlsi` i FAQ), prerender
  čita `gas/lng.json` uz `parseLng`, poveznice sa stranice plina (stranica i slika), llms popis; slika
  `share/lngCard.ts` u dijalogu (`?pic=lng`). Testovi: +2 podaci, +2 slika, +1 dijalog, +2 stranice.
- **Odstupanja od pristupa:** stranica Krka i dalje postoji samo uz ENTSOG tokove (bez njih nema stranice plina
  pod kojom visi); gumb za sliku u LNG traci nije dodan (slike se otvaraju iz dijaloga i poveznicom `?pic=lng`,
  kao slika skladišta); stupac „Plinski dan” u tablici terminala prikazuje se samo kad se dani razlikuju.

### R-2b — mjesečna razmjena struje po granici: pristup (2026-12-04, „može, kreni s R-2b”)
- **Što je pokazalo izviđanje** (run 47229381131, 3. 12.): za svaku granicu dovoljan je jedan par nacionalnih
  kodova, s punom pokrivenošću u svim razdobljima u kojima granica postoji; zamjena para u radu nije potrebna.
  Italija: nacionalni `10YIT-GRTN-----B` (zone daju isto ili manje). Njemačka: `10Y1001A1001A83F` (DE) pokriva
  i razdoblje prije listopada 2018. (DE-LU i DE-AT-LU ne). Ukrajina: `10Y1001C--00003F` (od 2018.). Kosovo:
  vlastito područje (od 2021.). Granice bez podataka do nekog datuma (HU–SI do kraja 2022., ME–IT do kraja
  2019., RS–XK i ME–XK do 2021.) tada nisu postojale ili su bile unutar jednog područja: niz počinje prvim
  mjesecom s podacima. RS–AL nema podataka ni u jednom razdoblju: izostavlja se.
- **Usporedba s Eurostatom 2024.:** većina granica unutar 1–3 %; SI→HR, BA→HR, AT–CZ, IT–FR, IT–CH i HU–SK
  znatno odstupaju jer Eurostat broji trgovinu (i tranzit po ugovoru), a A11 fizički tok. Stranica to kaže.
- **Dokument `energy/exchange.json`:** mjeseci (lokalni, od 2015-01, bez rupa), po granici kodovi i za oba smjera
  niz GWh i niz pokrivenosti (udio sati s podatkom). Jedan dokument (~300 kB), ne godišnje datoteke: stranica
  zemlje treba sve godine odjednom, a dnevno se mijenjaju samo dva mjeseca.
- **Dohvat:** po granici i smjeru jedan zahtjev za najviše 12 uzastopnih mjeseci (`monthly` dijeli na lokalne
  mjesece). Novi posao `exchange-monthly`: svaki dan tekući i prošli mjesec (62 zahtjeva), ručno do 144 mjeseca
  unatrag (punjenje od 2015., oko 750 zahtjeva).
- **Spajanje s objavljenim:** mjesec s manjom pokrivenošću od objavljenog ne zamjenjuje objavljeni (platforma
  ponekad privremeno izgubi povijest); granica čiji dohvat padne zadržava objavljene mjesece.
- **Validacija (ne objavljuje se ništa ako ne prođe):** mjeseci bez rupa, nizovi iste duljine, GWh ≥ 0,
  pokrivenost 0–1,001 (mjesec s preklopljenim nizovima ispušta se uz zapis u logu), zadnji mjesec s podacima
  ne stariji od 45 dana, barem jedna granica s podacima.
- **Web (drugi PR, nakon punjenja):** stranica „Uvoz i izvoz” dobiva mjesečnu struju po susjedu (zadnji
  potpuni mjesec, isti lani, 12 mjeseci); mjesec zemlje je potpun tek kad je svaka njezina postojeća granica
  ≥ 98 %.
- **Usput:** izviđanje je za „zadnji puni mjesec” uzimalo tekući (UTC → lokalno vrijeme); ispravljeno.
- **Provjera:** pytest s lažnom platformom (spajanje, pokrivenost, granica koja pada, validacija), mypy, ruff,
  test pravila radnih tokova; ručno pokretanje punjenja na GitHubu.
- [x] R-2b pipeline spojen (#66) 2026-12-04; punjenje od 2015. pokrenuto (run 47383780532).
- [x] R-3 drugi dio, spojen u #67 2026-12-04; na gridatlas.eu provjereno 2026-12-05 (HR: studeni 2026., ušlo 747 GWh, izašlo 496 GWh) (mjesečna struja na stranici „Uvoz i izvoz”): `data/exchange.ts` (`countryMonths`,
  `latestComplete`, `yearEarlier`; mjesec zemlje potpun kad je svaka granica koja je tada postojala ≥ 98 % u oba
  smjera, smjer koji nikad nije javljen ne računa se), odjeljak „Struja po mjesecima: tokovi preko granica”
  (rečenica sa zadnjim potpunim mjesecom i najvećim susjedima, isti mjesec lani, stupci 24 mjeseca, tablice po
  susjedu i po mjesecu, napomena fizički tok ≠ trgovina), FAQ i `isBasedOn` ENTSO-E, stavka u metodi. Stranice se
  grade svaki dan nakon `prices-daily` (13:25), poslije `exchange-monthly` (06:10): novi okidač nije potreban.

### Kartice i puštanje na karti (2026-12-04, na zahtjev)
- [x] Plin: „Sakrij kartice” više ne skriva dan tokova plina; ostaje jedan red (dan, Pusti, klizač), pa se
  strelice vide dok se dani puštaju.
- [x] Sunčani potencijal: X zatvara samo karticu; sloj ostaje uključen do gašenja u filtrima, novi klik na
  kartu opet otvara karticu.
- [x] „Tokovi i cijene struje uživo” (novi naziv); otvoreno bez sata u poveznici, dan se sam pušta od 00:00
  (ne uz „manje pokreta” ni u ugrađenoj karti; poveznica na sat ostaje na tom satu; promjena dana zaustavlja).
- [x] Projekcije: posao `projections` radi i 1. siječnja, pa se horizont (godina + 5) pomiče odmah s novom
  godinom, ne tek 1. lipnja.

## Pregled otvorenih stavki (2026-12-05)
Svaka `[ ]` u planu uspoređena je s `git log`, kodom, tajnama i varijablama na GitHubu, pokretanjima poslova i
živom stranicom (L-094). Od 58 otvorenih stavki 38 je bilo gotovo, a 2 zastarjele; uz svaku je redak
„Pregled 2026-12-05” s dokazom. Što je stvarno ostalo:

**Kod, bez odluke vlasnika**
- [ ] Planirani prijenosni projekti TYNDP / PCI-PMI (ista stavka u Fazi 3, MVP-u i 7E): prvo uvjeti
  korištenja EK servisa i TYNDP-a, tek onda kod.
- [x] Opća provjera granica builda: napravljeno 2026-12-09, vidi „Provjera granica builda u `validate.py`”.
- [ ] Ostaci: rizik od poplava (7F, po želji), vremeplov kao film (brojač snage, samo se pušta).

**Pogledano na gridatlas.eu 2026-12-05:** vrste elektrana i legenda, natpisi plinskih prijelaza, natpisi
osvijetljene tehnologije, gumbi za zoom; sve u redu (stavke označene gore).
- Uočeno usput: imena iz GEM-a su na engleskom i u hrvatskom sučelju („Senj (Norinco) wind farm”,
  „Krško nuclear power plant (planirano proširenje)”, „Zadar 6 wind farm”). Nije greška prikaza; prijedlog za
  kasnije, bez plana.

**Čeka vlasnika**
- [x] Faza 1c, relacije `type=site`: odlučeno i napravljeno 2026-12-05, vidi „Faza 1c” niže.
- [ ] C2: animirani tokovi uključeni pri prvom posjetu (sad isključeni).
- [ ] 16-C6 dodatni jezici; 5.2 boje za daltoniste; 50-2 manje fontova.
- [ ] Bing Webmaster Tools; LCP i fps na stvarnom mobitelu.

Usput: posao `gem-upload` nikad nije pokrenut, a zadnja ručna pokretanja `osm-build` su pala ili otkazana.
Ništa ne blokiraju: GEM je u objavljenim buildovima, a objavljuje `osm-scheduled`.

## Faza 1c — elektrane opisane relacijom `type=site` — PLAN 2026-12-05 (vlasnik: „može, kreni s Fazom 1c”)
**Izviđanje (Overpass, 2026-12-05, svih 8 zemalja):** 240 relacija `type=site` + `power=plant` i 1 trafostanica
(živi build 20261130T134045Z broji 246 + 1). 216 vjetroelektrana, 13 hidro, 5 sunčanih, 2 vjetar+sunce, 4 bez
izvora. 226 relacija ima samo članove `power=generator` (vjetroagregati kao točke), 10 ima član koji je i sam
`power=plant`, 4 nemaju ni jedno ni drugo. Članovi: 2.428 točaka, 437 putova, 3 relacije.
**Koliko stvarno nedostaje** (usporedba sa živim `plants.ndjson.gz`, ista tehnologija unutar 5 km):
- 191 već ima GEM elektranu u blizini, 14 OSM elektranu (ili oboje): nisu nestale s karte, samo bez OSM izvora.
- **35 nema ničega u 5 km**, među njima HE Miljacka (24 MW), MHE Roški slap, VE Orljak (18,4 MW), Flumendosa
  Secondo Salto (38 MW) i desetak manjih vjetroelektrana u AT i IT.
Dakle ne „246 elektrana koje nedostaju”, nego ~35 novih točaka i OSM izvor (ime, operator, Wikidata) za ostale.

**Cilj:** relacija `type=site` elektrane ili trafostanice postaje jedna točka na karti, kao multipoligon, i ide
istim putem (validacija, spajanje s GEM-om, pločice, pretraga, preuzimanje).

**Pristup (`osm/extract.py`):**
1. Prvi, brzi prolaz kroz filtriranu datoteku samo po relacijama: za `type=site` s `power=plant|substation`
   zapamti ID-eve članova (točke i putovi; ugniježđene relacije se ne slijede, broje se).
2. Glavni prolaz (postojeći) usput spremi položaj tih točaka i središte tih putova, te jesu li član
   `power=generator` ili sam elektrana/trafostanica iste vrste.
3. Kad dođe relacija (u PBF-u dolaze zadnje): ako je neki član **sam elektrana iste vrste**, relacija se ne dodaje
   (on je već na karti; brojač `site_relation_member_is_plant`). Inače točka = **član najbliži središtu članova**,
   gdje se gledaju samo `power=generator` članovi ako ih ima (inače svi). Tako točka uvijek leži na stvarnom
   objektu (ne u moru između agregata, ne na tlačnom cjevovodu u planini). Bez ijednog člana s položajem:
   brojač `site_relation_without_members`.
4. Snaga, ime, operator, status, godina iz oznaka relacije, kao i do sad (`_add_point`); ID `osm:relation/{id}`.
   Zbrajanje `generator:output:electricity` članova kad relacija nema snagu: **ne** u ovom koraku (GEM daje
   snagu za većinu; dodaje se tek ako se pokaže da treba).
- Prefiltar (`BackReferenceWriter`) već zadržava članove relacija; test to potvrđuje.

**Alternative:** (a) ništa ne mijenjati jer GEM pokriva 191: ostaje 35 rupa, uključujući HE Miljacka. (b) Točka =
geometrijsko središte članova: kod obalnih i planinskih parkova pada izvan postrojenja. (c) Omotnica (convex hull)
kao poligon: karta elektrane ionako crta kao točke, pa nema koristi.

**Rizici:**
- Dvostruke točke: OSM relacija + GEM elektrana koju spajanje ne prepozna (ime ili udaljenost). Polumjer za vjetar
  je 5 km, ime se uspoređuje. Provjera: izvještaj spajanja (`conflation.json`) prije i poslije za HR, broj
  elektrana po zemlji i ručni pregled novih nespojenih parova.
- Relacija i član koji je sam elektrana: pokriveno korakom 3.
- Memorija: pamte se samo članovi site relacija (~3.000 objekata), ne svi čvorovi.

**Provjera:** pytest na fixtureu (vjetroelektrana od tri agregata → točka na srednjem; relacija s članom-elektranom
→ preskočena; bez članova → brojač; trafostanica; prefiltar zadržava članove), mypy --strict, ruff; zatim ručni
`osm-build` na GitHubu i usporedba manifesta i `conflation.json` sa sadašnjim buildom; na gridatlas.eu HE Miljacka
i VE Orljak na karti.
- [x] Plan potvrđen 2026-12-05 („može, kreni s Fazom 1c po planu”)
- [x] Kod i testovi: `osm/sites.py` (`collect_sites`, `SiteMembers.note/place`), grana u `osm/extract.py`,
  `ExtractResult.site_plants`; `conflate.leave_out_crowded_sites`, dvaput u `build.build`. Testovi
  `test_site_relations.py` (8, fixture `sites.osm`), `test_extract.py` (brojač).
- [ ] Build na GitHubu (s Italijom) i gridatlas.eu nakon spajanja

### Promjena plana (2026-12-05): dvostruke točke, oprezno pravilo (vlasnik: „Oprezno pravilo”)
- Build na GitHubu (bez objave) dvaput pao prije koda: GitHubovi poslužitelji ne dolaze do Geofabrika
  („Network is unreachable”, IPv4 i IPv6; run 47502093925). Provjera je napravljena lokalno za HR, SI, BA i AT
  (izvadci od 5. 12., GEM iz rujna 2026., `overrides/conflation.yaml`), bez pločica i bez objave.
- Prvi rezultat: 161 relacija, 90 spojeno s GEM-om, ali oko 10 dvostrukih točaka koje spajanje ne prepoznaje
  (Vjetropark Senj i GEM „Senj (Norinco)” 156 MW na 4,3 km; Poštak i „Zadar 6”; Freiländeralm 2; Podveležje i
  Ravne 1 već ucrtani zasebno u OSM-u) i dvije austrijske relacije koje obuhvaćaju po nekoliko GEM vjetroelektrana
  (Mönchhof-Halbturn-Nickelsdorf 207 MW, Andau-Halbturn 237 MW: ~440 MW dvaput). Rudine: relacija bi preotela
  GEM spajanje neimenovanom OSM putu na 0,3 km.
- **Pravilo** (`conflate.leave_out_crowded_sites`): elektrana iz site relacije bez GEM izvora ne ulazi na kartu
  ako u polumjeru spajanja svoje tehnologije (vjetar 5 km, sunce 3 km, ostalo 2 km) već stoji elektrana iste
  obitelji koja nije iz site relacije. Susjedne site relacije se ne broje (u gustom vjetropolju svaka je svoja
  elektrana). Provjera ide dvaput: prije spajanja s GEM-om (protiv OSM-a, pa relacija ne preotme spajanje) i
  poslije GEM-a i EMODneta. Izostavljene su u `conflation.json` pod `siteRelationsLeftOut` i u logu, kao
  kandidati za ručni `force`. Karta nikad nije lošija nego bez relacija.
- **Rezultat lokalno (HR, SI, BA, AT):** 161 relacija; 35 izostavljeno; 88 spojeno s GEM-om (OSM ime i
  položaj, GEM snaga); 38 novih: HR HE Miljacka 24 MW, VE Orljak 18,4, VE Voštane 20, VE Zadar 4 9,2,
  MHE Roški slap, SE TVIN, SE Hlad usluge; AT 31 vjetroelektrana. Elektrana ukupno +38 (HR +6, BA +1, AT +31).
  88 `gem:` ID-eva prelazi u `osm:relation/…`; stranice imaju preusmjeravanje (`seo/moved.ts`), poveznice na
  kartu `?sel=gem:…` ostaju bez odabira (kao kod 107a263).
- **Poznato, nije riješeno ovdje:** GEM „Kamensko-Vostane” (42 MW) je jedan zapis za dvije OSM relacije;
  spaja se s „VE Kamensko”, čiju točku pojednostavljena granica (Natural Earth) stavlja u BiH, a „VE Voštane”
  (20 MW) ostaje zasebno: ~20 MW dvaput i 42 MW u BA umjesto HR. Kandidati iz `siteRelationsLeftOut` za ručno
  spajanje: Vjetropark Senj, Poštak / Zadar 6, Freiländeralm 2.
- Italija (~80 relacija) nije provjerena lokalno (2,26 GB); pravilo je automatsko, a `siteRelationsLeftOut`
  prvog buildu na GitHubu treba pregledati.
- Provjera bez krađe spajanja: svaki zapis koji nije iz site relacije, u HR, SI, BA i AT, ima isti GEM izvor,
  snagu, status i položaj sa site relacijama i bez njih (0 razlika).

## ZA NASTAVAK (zapisano 2026-12-05, kraj sesije)
Stanje: spojeni #71, #72, #73; #7 i #8 zatvoreni; CI na `main` prolazi. Prvo ovo, redom:

**1. Ponedjeljak 7. 12. nakon `osm-scheduled` (03:00 UTC) — Faza 1c uživo**
- [ ] Je li `osm-scheduled` prošao? GitHubovi poslužitelji 5. 12. nisu dolazili do download.geofabrik.de
  („Network is unreachable”). Ako je pao: ponovno pokrenuti kad Geofabrik bude dostupan; karta do tada ostaje
  na OSM podacima od 30. 11. Ako pada danima: napraviti plan (zasebno ponavljanje, drugi izvor izvadaka).
- [ ] Na gridatlas.eu: HE Miljacka, VE Orljak, VE Voštane na karti; broj elektrana po zemlji prema 30. 11.
- [ ] `conflation.json` tog builda: `siteRelationsLeftOut` za Italiju (nije provjerena lokalno) i cijeli popis.
- [ ] Ručna spajanja (`overrides/conflation.yaml`, `force`) za jasne parove: Vjetropark Senj ↔ GEM „Senj
  (Norinco)” (156 MW), Poštak ↔ „Zadar 6” (44 MW), Freiländeralm 2 ↔ GEM Freilaenderalm (102 MW).
- [ ] Kamensko-Voštane: GEM ima jedan zapis (42 MW) za dvije OSM relacije, a pojednostavljena granica stavlja
  Kamensko u BiH (~20 MW dvaput, 42 MW u BA). Odlučiti kako (vidi Fazu 1c).

**2. Kod bez odluke vlasnika**
- [ ] Planirani prijenosni projekti TYNDP / PCI-PMI: prvo uvjeti korištenja podataka, tek onda plan i kod.
- [x] Opća provjera granica builda u `validate.py` (svaki objekt unutar regije). Napravljeno 2026-12-09, vidi „Provjera granica builda u `validate.py`”.
- [ ] Sitnije: vremeplov kao film (brojač snage, samo se pušta); rizik od poplava (po želji).
- [ ] Prijedlog: imena elektrana iz GEM-a su na engleskom i u hrvatskom sučelju („Senj (Norinco) wind farm”,
  „Zadar 6 wind farm”).

**3. Čeka odluku vlasnika**
- [ ] C2 animirani tokovi uključeni pri prvom posjetu; 16-C6 dodatni jezici; 5.2 boje za daltoniste;
  50-2 manje fontova; Bing Webmaster Tools; LCP i fps na stvarnom mobitelu.

**4. Edukacija — pristiglo 2026-12-05 (prijedlozi iz drugog razgovora, zalijepljeni; još bez plana)**
- [x] **Reverzibilna hidroelektrana kao „vodena baterija”** (odjeljak na Edukaciji + kratki video): tekst i
  poveznice na kartu napravljeni 2026-12-13, PR #112 (vidi „Edukacija: reverzibilna hidroelektrana” na kraju);
  **video ostaje otvoren** (Higgsfield konektor ovdje samo čita).
  - Tekst u četiri koraka: (1) dva bazena na različitim visinama, tlačni cjevovod, strojarnica; visinska razlika
    i količina vode određuju koliko se energije pohrani. (2) Pumpni rad: višak struje (noć, jako sunce i vjetar)
    tjera vodu u gornji bazen. (3) Turbinski rad: kad mreži treba snaga, voda se spušta kroz turbinu i generator.
    (4) Zašto je važna: aktivno upija viškove i brzo vraća snagu; u ciklusu se vrati oko 70–85 % uložene
    energije (prije objave provjeriti s izvorom i navesti ga, kao kod ostalih rečenica Edukacije).
  - Veza s kartom: tehnologija „Reverzibilna hidro” već postoji (čip, legenda); u HR npr. RHE Velebit.
  - Higgsfield video, tri kadra istog okoliša (isti teren, bazeni, cjevovod; image-to-video ili referentni kadar
    da gornji bazen ne „odšeta”), bez teksta na slici. Promptovi (engleski, doslovno):
    - Kadar 1, pumpanje: „Wide cinematic engineering visualization of a pumped-storage hydropower plant in a
      mountainous valley, lower reservoir in the valley and upper reservoir higher up the slope connected by a
      visible penstock pipe along the hillside. Clean water is pumped uphill through the penstock into the upper
      reservoir, with subtle glowing cyan energy flow lines moving from a nearby high-voltage power grid into the
      powerhouse. Smooth slow aerial camera push-in, crisp daylight, realistic terrain and water reflections, no
      text, no labels, no watermarks.”
    - Kadar 2, strojarnica: „Cutaway technical 3D visualization of a modern underground hydropower powerhouse
      carved into rock, featuring a reversible pump-turbine runner coupled to a motor-generator unit and heavy
      intake/discharge pipes. Smooth camera orbit around the rotating turbine assembly as water flow reverses
      cleanly inside the spiral casing, subtle blue-to-amber lighting transition indicating mode shift between
      energy storage and power generation, high-detail industrial engineering look, no text, no labels, no
      watermarks.”
    - Kadar 3, turbina: „Cinematic engineering visualization of a pumped-storage hydropower plant releasing
      stored water downhill from the upper reservoir through the penstock into the lower reservoir, spinning the
      turbine inside the powerhouse. Warm amber electrical energy lines flow from the powerhouse into
      high-voltage transmission towers and the regional power grid. Smooth sweeping camera movement across the
      valley and reservoirs, realistic water motion and industrial infrastructure, clean composition, no text, no
      labels, no watermarks.”
- [ ] **N-1 otpornost mreže: konceptualni prikaz ispada** (veći modul; prije plana odluke vlasnika):
  - Ideja: „što se mijenja u strukturi mreže”, ne „tko ostaje bez struje”. Tri pojma: pravilo N-1;
    alternativni pravci i preraspodjela tokova; granica N-1 (istodobni kvarovi, led, olujni vjetar, rezerve).
  - Šest edukativnih kartica (pitanje, odgovor, ključni pojam): Što znači N-1? Zašto mreža ne padne kad ispadne
    jedan vod? Kad nastaje pravi problem (preko N-1)? Uloga trafostanica i transformatora. BESS i fleksibilnost
    uz N-1. Što prikazuje Grid Atlas, a što radi operator sustava.
  - Predloženi model: graf iz naših slojeva (trafostanice = čvorovi, vodovi = bridovi, spajanje krajeva voda na
    najbližu trafostanicu), scenariji N / ispad voda / ispad čvora / nevrijeme, strukturne metrike (povezanost,
    najkraći putovi, betweenness); poslije po želji GNN. Uz svaki prikaz napomena: topološki model, ne
    load-flow ni SCADA, ne broj kućanstava bez struje.
  - **Otvoreno prije plana:**
    (a) *Sigurnost objave:* karta koja za stvarnu mrežu pokazuje koji jedan vod ili trafostanica razdvaja mrežu
    je karta ranjivosti kritične infrastrukture (EU direktiva CER, NIS2). Prijedlog: kartice i scenariji na
    shematskoj, izmišljenoj mreži ili samo općenito, bez rangiranja stvarnih elemenata.
    (b) *Poštenje brojki:* primjer iz prijedloga ima izmišljene vrijednosti (indeks 0,68, +22 %) i formulu indeksa
    bez fizičkog smisla; bez impedancija i tokova to bi bila lažna preciznost (CLAUDE.md: nema lažnih podataka).
    (c) *GNN:* bez stvarnih oznaka (load-flow) uči samo vlastitu grafovsku metriku; po YAGNI tek ako bude razlog.
    (d) Topologija iz OSM-a ima rupe (vodovi koji ne završavaju u trafostanici), pa „ispad” može pokazati lažne
    otoke; treba izmjeriti prije obećanja.
- **Odluka vlasnika 2026-12-05: i dalje bez sponzora** („idemo i dalje bez sponzora”). Dijelovi prijedloga o
  sponzorima (proizvođači transformatora, zaštite, BESS) se ne rade; projekt ostaje nekomercijalan, besplatan i
  bez oglasa (odluka 2026-09-16 potvrđena).

**5. Pospremanje**
- [x] `web/tsconfig.tsbuildinfo` u `.gitignore` (2026-12-09: `*.tsbuildinfo` u `web/.gitignore`).
- [x] Lokalni OSM izvadci (~1,4 GB u `pipeline/data/raw`) obrisani 2026-12-09.
- [ ] Pipeline testovi lokalno s `PYTHONUTF8=1` (L-095).

## Provjera stanja 2026-12-07 (na zahtjev: „napravi analize da li sve radi”)

Lokalno (`main` = `d14e9ee`): pipeline ruff, format i `mypy src tests` čisti; pytest s `PYTHONUTF8=1` pada samo na
dva očekivana `test_tiles` (L-095). Web nakon `npm ci`: tsc i ESLint čisti, Prettier čist uz
`--end-of-line auto` (L-083), vitest 1092 testa prolazi uz `--testTimeout=60000` (L-097).

- [x] **D-1 Objava stranica stoji od 5. 12. 11:24 (L-096).** (popravak: #80, 2026-12-07; vlasnik: „može, napravi PR za D-1”) Čuvar u `web.yml` traži uspješan push run za
  `GITHUB_SHA`; commit #78 (samo plan) ga nema. Prijedlog (čeka odobrenje): čuvar traži zadnji commit na `main`
  koji je mijenjao `web/`, `pipeline/` ili `.github/workflows/web.yml` (`git log -1 -- <putanje>`, uz
  `fetch-depth: 0` u checkoutu deploy posla) i za njega uspješan push run; build ostaje na `GITHUB_SHA` jer se
  razlikuje samo izvan putanja koje build čita (provjereno: `web` ne čita `overrides/`, `tasks/`, `infra/`).
  Proširiti `pipeline/tests/test_workflow_rules.py` (deploy posao), pa cijeli pytest (L-089, L-091). PR koji
  mijenja `web.yml` sam dobiva push run i time odmah otključava objavu.
  Razmotreno: `workflow_dispatch` za ručno otključavanje (ostaje ručni posao); ukloniti filtar `paths`
  (25 min e2e i minute za svaki commit plana).
- [x] **D-1b Objava nakon podataka pada od 7. 12. (L-099).** (popravak: #85, 2026-12-08) Čuvar iz
  D-1 radi u mapi posla `web/`, pa `git log -- web/ pipeline/ …` traži `web/web/` i vraća prazno; svaki
  `workflow_run` (podaci) od spajanja #80 pao je na „No commit … changes the code” (push objave nisu
  pogođene, jer čuvar radi samo za podatke). Korak dobiva `working-directory: ${{ github.workspace }}`;
  `test_workflow_rules` sada pokreće `git ls-files` s tim putanjama u direktoriju u kojem korak radi
  (bez popravka pada).
- [x] **D-2 Dependabot #75 (web-minor) ne prolazi tsc:** (2026-12-09, grana `deps/maplibre-together`: nadogradnje
  iz #75, ali `maplibre-gl` 6.21.0 + style-spec 27.2.0, jedna kopija (`npm ls`); zamjenjuje #75 i #77; Dependabot grupa
  `maplibre` za oba paketa i sve vrste nadogradnji, prva po redu; test u `test_workflow_rules`.) novi `maplibre-gl` ima svoj ugniježđeni
  `@maplibre/maplibre-gl-style-spec`, a naš izravni paket je druge verzije; uz `exactOptionalPropertyTypes` dva
  tipa `StyleSpecification` nisu spojiva (`src/map/style.test.ts`). Izravni paket poravnati s verzijom koju traži
  novi `maplibre-gl` (`npm ls @maplibre/maplibre-gl-style-spec` na grani). #77 (style-spec 27) je isti problem i ne
  spaja se sam.
- [x] **D-3 #74, #76, #77 crveni samo na `deploy`:** (2026-12-09: deploy u `web.yml` preskače PR-ove kojima je
  autor `dependabot[bot]`; nakon spajanja push i dalje objavljuje; test u `test_workflow_rules`.) Dependabot PR-ovi ne dobivaju Actions tajne, pa preview nema
  `CLOUDFLARE_API_TOKEN`. Prijedlog: preview deploy preskočiti za `github.actor == 'dependabot[bot]'`; check i e2e
  im prolaze.
- [x] **D-4 osm-scheduled 7. 12. otkazan:** (2026-12-09: drugi runner preuzimao 1,3 MB/s, zaustavio ga
  `timeout-minutes: 60` u Italiji; ograničenje 120 min, PR #100.) prvi pokušaj = poznato odbijanje Geofabrika na IPv4 (L-082/L-087);
  `download-again` je trajao punih sat vremena do otkazivanja. Log tog posla još nije pročitan (spor prijenos ili
  ponavljanje koje troši minute?).

## Faza AX — Albanija (AL) i Kosovo (XK) na karti — PLAN 2026-12-07 (vlasnik: „može, kreni s planom za Kosovo i Albaniju”; plan potvrđen 2026-12-07: „može, spoji #80 i kreni s AX-0, geotermalna poslije”)

**Cilj:** AL i XK dobivaju sve što imaju ostale zemlje: elektrane i mrežu (OSM, GEM, EMODnet), živi sloj
ENTSO-E (tokovi, cijene, proizvodnja) gdje platforma ima podatke, razmjenu, Eurostat, projekcije, stranice
zemalja, sitemap i API. Gdje izvor nema podataka, vrijedi postojeći obrazac `missing` (kao „Bez burze: BiH,
Crna Gora”), ne izmišljene brojke. Promjena opsega u `CLAUDE.md` je dio ovoga (§ izričit pristanak vlasnika).

**Izmjereno prije plana (2026-12-07):**
- Eurostat: AL i XK postoje u svim skupovima koje koristimo (`nrg_bal_peh`, `nrg_inf_epcrw`, `nrg_ind_ren`,
  `nrg_d_hhq`, `nrg_te/ti_eh`, `nrg_te/ti_gas`, mjesečni plin), zadnja godina 2024; iznimka: XK razmjena struje
  (`nrg_te/ti_eh`) do 2023. Nafta (`nrg_te/ti_oil*`) još neprovjerena (API traži asinkroni upit; provjera u AX-0).
- Geofabrik: `europe/albania`, `europe/kosovo` postoje. Izvadak `serbia` ne pokriva Kosovo (provjereno
  poligonom: Priština, Obilić, Prizren su samo u `kosovo`), pa OSM neće duplicirati objekte.
- GEM: zemlju na kraju određuju koordinate (`conflate.py`); dovoljno je dodati `albania`, `kosovo` u `COUNTRY_CODES`.
- Okvir karte (`REGION_BBOX` 5,5–24,5 E, 35–49,5 N) već obuhvaća obje zemlje.
- Natural Earth: Kosovo je `XK` u `ISO_A2_EH` (u `ISO_A2` je −99), što `geo/countries.py` već čita.
- Lokalno nema ENTSO-E tokena: pokrivenost ENTSO-E za AL/XK mjeri se na CI-ju (AX-0).
- Inventar: dva glavna popisa (`config.COUNTRIES`, `web/src/domain.ts SCOPE_COUNTRIES`), ~30 izvedenih mjesta,
  ~32 ručno upisana (12 u pipelineu, 6 zadanih vrijednosti u 5 radnih tokova, 8 web zapisa `Record<CountryCode>`
  koje tsc sam pokaže, ~6 datoteka teksta s imenima zemalja i „osam zemalja”), ~8 testova s popisima.

**Glavni rizik — dvostruko brojanje Kosova u Srbiji.** U A71 izviđanju (capacity) RS uključuje TE Kosovo A i B.
Ako ENTSO-E RS (A68/A75/A71) i dalje broji kosovske jedinice, a XK dobije svoje, ista elektrana bude u dvije
zemlje. Eurostat RS je bez Kosova (provjeriti napomenu skupa u AX-0). Odluka po izvoru tek nakon mjerenja.

| # | Što | Pristup | Provjera |
|---|---|---|---|
| AX-0 ✔ #81 | Izviđanje (ne mijenja opseg) | naredbe izviđanja primaju šifre iz `AREAS | exchange.OUTSIDE` (AL, XK su već u `OUTSIDE`); `AREAS` se ne dira, jer o njemu ovise `exchange.py:179` (što je unutar opsega) i provjera živog dokumenta `live.py:242`; ručno pokrenuti `capacity-survey` (AL, XK, RS), proizvodnju A75, cijene A44, tokove A11 za AL i XK od 2015.; Eurostat nafta AL/XK i napomena RS. Rezultat: tablica u ovom planu (što postoji, od kada) i odluka za RS/XK | pytest, `test_workflow_rules`; brojke iz runova u planu |
| AX-W ✔ #83 | Web podnosi i nove i nedostajuće zemlje | `projections.ts:85` `z.record(z.enum(SCOPE_COUNTRIES), …)` provjerava ključeve: dokument s AL/XK prije weba (ili web s AL/XK prije podataka) srušio bi ploču projekcija i prerender. Ključeve zemalja čitati kao `string`, nepoznate preskočiti (kao `isOneOf` u `gas.ts`, `diff.ts`, `cities.ts`), nedostajuće prikazati kao bez podataka; pregledati ostale `Record<CountryCode>` pri čitanju dokumenata | vitest s dokumentom koji ima XK i bez HR; e2e |
| AX-1 ✔ #84 | Opseg u pipelineu | `config.COUNTRIES` += `Country("AL","Albanija","albania")`, `Country("XK","Kosovo","kosovo")`; GEM imena, `cities.ALPHA3` (ALB; šifru za Kosovo provjeriti u izvornoj datoteci: XKX, KOS ili XKO), `solar.PLACES`, EMODnet (AL već ima); zadane `countries` u 5 radnih tokova; stroge provjere: `projections.py:221` traži točno sve zemlje (AL/XK imaju Eurostat nizove, pa vjerojatno prolazi; provjera u AX-0), `trade.py:217-228` traži za svaku zemlju godišnje nizove iz `REQUIRED` (struja XK postoji do 2023., nafta neprovjerena): ako niza nema, prelazak na obrazac `missing`; testovi s popisima | cijeli pytest (`PYTHONUTF8=1`), mypy, ruff; `osm-build` ručno na grani → broj objekata po zemlji |
| AX-2 ✔ #86 | ENTSO-E u opsegu | AL/XK iz `OUTSIDE` u unutarnje; njihove vanjske granice (AL–GR, AL–MK, XK–MK) u `OUTSIDE_BORDERS`; živi `BORDERS` (ME–AL, ME–XK, RS–XK, AL–XK prema AX-0; RS–AL ostaje izvan jer nema podataka); `PRICE_ZONES` i `GENERATION_COUNTRIES` samo za ono što AX-0 pokaže; popravak RS/XK prema odluci iz AX-0 | pytest; `live-hourly` i `exchange-monthly` ručno na grani; trajanje runa (minute Actionsa) |
| AX-3 ✔ #87, #88 (AX-3a, AX-3b; AX-1b #89, AX-3c #90) | Web | `SCOPE_COUNTRIES` += AL, XK; zapisi koje tsc pokaže (`COUNTRY_ANCHORS`, `COUNTRY_PRICE_ZONE`, `COUNTRY_CENTER`, `COUNTRY_NAME_AT`, `inCountry`, `usualFor_*`); „osam zemalja” iz duljine popisa, ne upisano; `index.html` poveznice; `TARGETS_2030` samo s izvorom (Energetska zajednica / NECP), inače bez; imena preko `Intl.DisplayNames` (provjeriti XK → „Kosovo”) | tsc, ESLint, Prettier, cijeli vitest, e2e na CI-ju; preview |
| AX-4 (PR u nastavku) | Tekstovi i dokumenti | README, `CLAUDE.md` (opseg; uz pristanak), stranice „O karti”; napomena uz Kosovo (vidi odluku 1) | pregled |

**Vlasnik 2026-12-07: „Kosovo i Albaniju moraš dodati i u sve ostale analitike kao i ostale zemlje: plin,
nafta… sve”.** Svaki objavljeni proizvod dobiva AL i XK; AX-0 za svaki zapisuje što izvor ima, a gdje nema,
proizvod to kaže (`missing`), ne preskače zemlju u tišini.

| Proizvod (ključ na R2) | Izvor | AL / XK: što AX-0 provjerava | Korak |
|---|---|---|---|
| Karta: elektrane, vodovi, trafostanice, punionice, pretraga, obrisi (`current.json`, pločice) | OSM (Geofabrik), GEM, EMODnet | izvaci postoje; broj objekata po sloju nakon `osm-build` na grani | AX-1 |
| Proizvodnja i potrošnja po godinama (`energy/<god>`) | ENTSO-E A75/A65 | od kada ima podataka, po tehnologiji | AX-0 → AX-2 |
| Instalirana snaga (`energy/capacity.json`) | ENTSO-E A68/A71 | po tipu i godini; TE Kosovo A/B u RS ili XK | AX-0 → AX-2 |
| Cijene (`energy/prices.json`, živi sloj) | ENTSO-E A44 | ima li AL/XK zonu s cijenom (ALPEX) | AX-0 → AX-2 |
| Razmjena struje (`energy/exchange.json`) | ENTSO-E A11 | već izmjereno (R-2b); dodati njihove vanjske granice (AL–GR, AL–MK, XK–MK) | AX-2 |
| Živi sloj (`live/current.json`, `live/days`, `live/usual.json`) | ENTSO-E | tokovi, proizvodnja, cijene po satu | AX-0 → AX-2 |
| Plin: proizvodnja u mrežu (`live/gas.json`) | ENTSOG | ima li AL točke proizvodnje (XK nema plinsku mrežu) | AX-0 → AX-1 |
| Plin: tokovi na granicama (`live/gasflows.json`) | ENTSOG, `gas/flows.py` `OPERATORS` | TAP AG i točke u Albaniji (Fier, Melendugno već postoji) | AX-0 → AX-1 |
| Plin: skladišta (`live/gasstorage.json`, `gas/storage-*.json`) | GIE AGSI | AL/XK vjerojatno bez skladišta → `missing` | AX-0 → AX-1 |
| Plin: LNG (`gas/lng.json`) | GIE ALSI | AL bez terminala u radu → `missing` | AX-0 → AX-1 |
| Uvoz i izvoz plina, nafte, struje (`eurostat/trade.json`) | Eurostat `nrg_te/ti_*` | plin i struja potvrđeni; nafta (asinkroni upit) u AX-0 | AX-0 → AX-1 |
| Kućanstva (`eurostat/households.json`) | Eurostat `nrg_d_hhq` | potvrđeno (do 2024.) | AX-1 |
| Udio OIE (`eurostat/renewables.json`) | Eurostat `nrg_ind_ren` | potvrđeno (do 2024.) | AX-1 |
| Sunce po stanovniku (`eurostat/solarcapita.json`) | Eurostat | provjeriti stanovništvo (`demo_*`) za XK | AX-0 → AX-1 |
| Projekcije 5 godina (`projections/5y.json`) | Eurostat, ENTSO-E, karta, `overrides/projects.yaml` | Eurostat nizovi postoje; projekti u AL/XK u `projects.yaml` samo s izvorom | AX-1 |
| Sunce na krovu (`solar/home.json`) | PVGIS na `REGION_BBOX` | okvir već pokriva; provjeriti ćelije | AX-1 |
| Gradovi (`cities.json`) | izvorna datoteka gradova | šifra za Kosovo u datoteci | AX-1 |
| Geotermalna (`geothermal/current.json`) | IHFC, Eurostat | Faza G | G |
| HEP ODS (`hep/*`) | HEP | samo Hrvatska: ne odnosi se na AL/XK | — |
| Stranice: zemlja, struja, uvoz i izvoz, projekcije, tranzicija, mjesečni izvještaji, API, sitemap, llms.txt | sve gore | svaka stranica postoji ako ima podataka (`hasTradePage`, `hasProjectionPage`) | AX-3 |

### AX-0 — izviđanje: pristup (2026-12-07)
- `cli._survey_codes`: naredbe izviđanja primaju šifre iz opsega i iz `exchange.OUTSIDE` (AL, XK, …); ostale
  naredbe i dalje samo opseg (`_countries`). `capacity._area_eics` za šifru izvan opsega uzima `OUTSIDE`.
- Nova naredba `energy series-survey` (`entsoe/series_survey.py`): za svaku šifru i godinu od 2015. jedan
  upit A75 (proizvodnja po vrsti, GWh i sati), A65 (potrošnja), A44 (cijene: sati, prosjek, najniža,
  najviša). Greška jednog upita se zapiše i izviđanje ide dalje. JSON u `data/entsoe/series-survey.json`,
  tablice u sažetak posla. Ništa ne objavljuje.
- Novi ručni radni tok `series-survey.yml` (kao `capacity-survey.yml`, artefakt 30 dana).
- Pokretanje na grani: `capacity-survey` i `series-survey` za `AL,XK,RS`. Lokalno bez tokena: Eurostat nafta
  (asinkroni upit), Eurostat stanovništvo XK, ENTSOG točke u AL.
- Provjera: testovi s lažnim klijentom (greška, bez podataka, cijene, potrošnja), cijeli pytest, mypy, ruff.
- **Lokalno izmjereno 2026-12-07 (bez tokena):**
  - Eurostat nafta: godišnji nizovi postoje za obje (sirova nafta uvoz AL 0, XK 0; derivati uvoz AL 975,5 kt 2023.,
    XK 958,1 kt 2024.; izvoz AL 76,1, XK 37,1 kt). `trade.REQUIRED` (struja uvoz/izvoz, plin uvoz, sirova nafta
    uvoz) time je zadovoljen; nula je vrijednost, ne rupa.
  - Eurostat stanovništvo: `demo_gind` (`AVG`) za XK samo do 2021. (AL do 2025.); `demo_pjan` za XK ima 2023.–2025. [ispravak 2026-12-08: ima samo do 2022.; vidi AX-1]
    → sunce po stanovniku za XK nakon 2021. treba drugi nazivnik ili `missing` (odluka u AX-1, uz napomenu na
    stranici; danas BA koristi `AVG` jer nema `pjan`).
  - ENTSOG: operatori u AL postoje (Albgaz, MIE Albania & Albgaz, TEE, ALKOGAP, SSO UGS Dumrea = planirano
    skladište); točke i tokovi u AX-1 kroz postojeći `gas survey`. XK nema operatora (nema plinske mreže).

### AX-0 — rezultati izviđanja (runovi 47944848715 `series-survey`, 47944854797 `capacity-survey`, 2026-12-08)
- [x] AX-0 spojen u #81 (2026-12-08); izviđanja pokrenuta s `main` za AL, XK, RS.

| | Proizvodnja A75 | Potrošnja A65 | Cijene A44 | Snaga A68 | Jedinice A71 (2027.) |
|---|---|---|---|---|---|
| AL | samo 2026., djelomično (do 4.647 h; hidro 2.628 GWh, sunce 474) | 2015.–16. i 2021.–26. (rupa 2017.–20.); 2025. 7.352 GWh | od 2023. (ALPEX); 2024. prosjek 112 €/MWh, min −500, max 4.000 | 2018.–2026. (2026. 2.980 MW: hidro 1.762 + 551, sunce 570) | 3 (Koman 600, Fierza 500, Sunny Side 100) |
| XK | od 2021.; od 2024. samo lignit (vjetar i sunce nestaju iz izvještaja) | od 2021.; 2025. 6.781 GWh | od 2024. (isto tržište kao AL; 2025. prosjek 118,44 prema AL 118,17) | samo 2021.–2023. (1.492 MW, lignit 1.288) | 6 (TE Kosovo B 678, A 610, vjetar 103 + 32, hidro 35 + 33) |
| RS | od 2016. (2016. samo 217 h), puno od 2017. | od 2015. | od 2016. | 2015.–2026. | 22, **među njima TE Kosovo A 610 i TE Kosovo B 678** |

- **Dvostruko brojanje potvrđeno u snazi, ne u proizvodnji.** ENTSO-E za RS u A71 navodi TE Kosovo A i B
  (1.288 MW), a A68 lignit RS (6.010 MW 2026.) ih uključuje; XK navodi iste jedinice i isti lignit (1.288 MW).
  Proizvodnja A75 RS nema skok od ~5 TWh u 2021. kad je XK počeo izvještavati (lignit RS 2020. 24,4 TWh,
  2022. 21,5 TWh, XK 2022. 5,8 TWh): RS proizvodnja je bez Kosova.
- **AL nema povijest proizvodnje na ENTSO-E** (samo 2026.): povijest miksa za AL iz Eurostata; ENTSO-E samo
  dani s punom pokrivenošću (postojeći mehanizam pokrivenosti).
- **XK od 2024. izvještava samo lignit**: obnovljivi izvori XK na ENTSO-E nedostaju; stranica to kaže, miks iz
  Eurostata.
- **AL i XK imaju cijene** (zajedničko tržište ALPEX, cijene gotovo iste): oba u `PRICE_ZONES` (AX-2). Krajnosti
  2024. (−500 / 4.000 €/MWh) su granice aukcije, ne greška; provjeriti prije prikaza rekorda.
- Tokovi A11 za nove granice (AL–XK, AL–GR, AL–MK, XK–MK) nisu u ovom izviđanju: `exchange-survey` treba
  primiti `_survey_codes` (mala izmjena, početak AX-2).

**Odluke vlasnika prije AX-2 (odluka 3 potvrđena 2026-12-08: „ok” → varijanta (a)):**
3. Snaga Srbije: (a) prikazati kako ENTSO-E objavljuje, s napomenom „uključuje TE Kosovo A i B (1.288 MW),
   koje navodi i Kosovo”, a u zbrojevima regije te jedinice brojati jednom; ili (b) od RS oduzeti jedinice koje
   navodi i XK (po imenu iz A71) i to napisati. Prijedlog: (a), jer ne mijenja službenu brojku zemlje, a zbroj
   regije ostaje točan.

### AX-W — web na granici: pristup i provjera (2026-12-08, „ok” na plan)
- Izmjereno: zod 4 `z.record(z.enum(SCOPE_COUNTRIES), …)` (projekcije) pada i na nepoznatoj zemlji
  (`unrecognized_keys`) i na zemlji koja nedostaje; `energy.series(ALL)` zbrajao bi svaku zemlju iz dokumenta;
  `greenCountries` i popis zemalja u prikazu energije ispisali bi je.
- `web/src/data/scope.ts`: `countryRecord(value)` čita mapu po zemlji kao `Record<string, T>` sa samo zemljama
  iz `SCOPE_COUNTRIES` (njihovim redom), `countryList()` isto za popis. Primijenjeno na energiju (pokazivač,
  razdoblja, godišnje datoteke), instaliranu snagu, projekcije, sunce po stanovniku, uvoz i izvoz, tokove plina,
  skladišta (dani, mjeseci), uobičajeni raspon i živu proizvodnju. Tip ostaje `Record<string, T>`, pa svi
  čitatelji već provjeravaju `undefined` (`noUncheckedIndexedAccess`); promijenjena su samo dva mjesta projekcija.
- Ne dira se: tokovi i cijene živog sloja (već `isCountry` / `SCOPE_COUNTRIES`), točke plina, gradovi i promjene
  (već `isOneOf`), obrisi (namjerno sadrže susjede za sliku karte), zemlje u odabiru objekta (stvarni
  interkonektori prema AL i drugima).
- Provjera: `scope.test.ts` (projekcije s XK i bez HR, zbroj energije bez XK, vrijednosti izostavljenih zemalja i
  dalje provjerene); mutacija (nefiltrirano) ruši 3 testa; tsc, ESLint, cijeli vitest 1.098.

### AX-1 — opseg u pipelineu: pristup i izmjereno (2026-12-08, vlasnik: „može, spoji #83 i kreni s AX-1”)
- `config.COUNTRIES` += `AL` (Albanija, `albania`), `XK` (Kosovo, `kosovo`). Time ih dobivaju svi izvori koji
  čitaju opseg: OSM (izvaci), GEM (`COUNTRY_CODES` += `albania`, `kosovo`; imena provjerena u izvozu GEM-a
  2026-09: „Albania” 90, „Kosovo” 36 objekata), EMODnet (AL već imenovan), gradovi (GCoM piše `al`/`xk`
  dvoslovno, pa `ALPHA3` ne treba mijenjati; provjereno u 7. izdanju, AL 9, XK 3 potpisnika), Global Solar
  Atlas (`PLACES` += `Albania`, `Kosovo`; arhive postoje), Eurostat (OIE, kućanstva, sunce po stanovniku,
  razmjena), projekcije, ENTSOG proizvodnja i točke, GIE AGSI/ALSI (obrazac `missing`).
- **ENTSO-E čeka AX-2.** Naredbe ENTSO-E (`energy fetch/refresh`, `exchange-r2/dir`, `exchange-survey`,
  `capacity-fetch`) po zadanom uzimaju samo zemlje s područjem u `client.AREAS` (`cli.ENTSOE_COUNTRIES`) i
  odbijaju AL/XK. Bez toga bi `energy-daily` i `capacity-monthly` (bez `--countries`) pali čim se AX-1 spoji.
  ENTSO-E radni tokovi (`energy-backfill`, `exchange-monthly`, `exchange-survey`, `capacity-survey`) zadržavaju
  osam zemalja do AX-2; `osm-build` dobiva AL, XK.
- **Tokovi plina (`gas/flows.OPERATORS`) bez AL:** AL ima pet operatora na ENTSOG-u, a modul čita samo zemlje s
  jednim operatorom (inače se zajedničke točke broje dvaput). AL ostaje u `missing`, kao RS, BA, ME, IT, AT.
- **Sunce po stanovniku, Kosovo (odluka vlasnika 2026-12-08: „Zadnja godina”):** Eurostat ima prosječno
  stanovništvo Kosova samo do 2021., a stanovništvo 1. siječnja do 2022. (izmjereno; ranija bilješka o
  `demo_pjan` do 2025. bila je kriva). Bez promjene bi godina usporedbe za cijelu kartu pala na 2018. (BiH
  nema 2019.–21.). Pravilo: zemlja čija zadnja godina zaostaje `LAG_YEARS` = 2 ili više za najnovijom ide u
  `behind` i prikazuje se sa svojom zadnjom godinom (XK 2021.: 16,0 GWh, 9 kWh po stanovniku; ranije
  upisanih 13,7 GWh je 2022.); ostale se
  uspoređuju u 2024. Zemlja godinu dana kasni (između izdanja Eurostata) i dalje zadržava godinu; `behind`
  manje od pola zemalja. Web to prikazuje u AX-3.
- **Lokalna proba (2026-12-08, stvarni Eurostat, u privremenu mapu):** OIE, kućanstva, razmjena i projekcije
  prolaze s AL/XK; sunce po stanovniku 2024. uz XK u `behind`. Projekcije AL: sunce 719,6 MW (2024.), faktor
  0,24 (visok; provjeriti u AX-3), vjetar 0; XK: sunce 23,7, vjetar 89,2, hidro 110,1 MW.
- **Za AX-3 (izmjereno sada):** mjesečni uvoz plina AL (`nrg_ti_gasm`) je tranzit TAP-a: ~8,5 TWh mjesečno
  iz GR i gotovo isto toliko izvoza u IT, a godišnji uvoz je 0. Stranica uvoza i izvoza to mora reći (ili
  pokazati neto), inače Albanija izgleda kao veći uvoznik plina od Hrvatske.
- Fiksture testova (stvarni Eurostat odgovori) dopunjene stvarnim ćelijama AL i XK za iste skupove i godine;
  postojeće ćelije nepromijenjene.
- Provjera: cijeli pytest, mypy, ruff; `osm-build` na grani bez objave (broj objekata po zemlji u sažetku).

### AX-2 — ENTSO-E u opsegu: pristup (2026-12-08, vlasnik: „nakon spajanja kreni s AX-2”)
1. **Izviđanje novih granica (prvo, na grani):** `OUTSIDE_BORDERS` += AL–GR, AL–MK, XK–MK, AL–XK (entsoe-py
   NEIGHBOURS); `exchange-survey` prima `_survey_codes`; ručni run `exchange-survey` za `AL,XK` na grani →
   koje granice odgovaraju, od kada, i slaže li se 2024. s Eurostatom. Ostatak koraka prema rezultatu.
2. **Područja:** `client.AREAS` += AL, XK; iz `exchange.OUTSIDE` ih nema više. `cli.ENTSOE_COUNTRIES` ih time
   sam uključuje (dnevna energija, razmjena, snaga). Granice između zemalja karte (RS–XK, ME–AL, ME–XK, AL–XK)
   prelaze u živi `BORDERS`, ostale (AL–GR, AL–MK, XK–MK) ostaju vanjske; RS–AL ostaje `SILENT`.
3. **Cijene:** `PRICE_ZONES` += AL, XK (ALPEX; AL od 2023., XK od 2024.). Krajnosti −500 / 4.000 €/MWh su
   granice aukcije: prikaz rekorda u AX-3 provjerava ih prije objave.
4. **Živa proizvodnja (`GENERATION_COUNTRIES`):** AL da (A75 postoji za 2026.; sat bez pune pokrivenosti je
   `null`, kao i dosad). XK ne (moja odluka, vlasnik može promijeniti): od 2024. izvještava samo lignit, pa bi
   miks pokazao 100 % ugljena, a vjetar i hidro postoje (A71: 103 + 32 MW vjetra, 35 + 33 MW hidro).
5. **Snaga, odluka 3 (a):** `installed.json` dobiva `overlaps`: jedinice koje ENTSO-E vodi u dvije zemlje
   (TE Kosovo A 610 MW i B 678 MW, lignit; RS i XK, prema A71 izviđanju 2026-12-08), za godine u kojima obje
   zemlje imaju lignit. Brojke zemalja ostaju službene; web u AX-3 piše napomenu uz Srbiju i zbroj regije
   broji te jedinice jednom.
6. **Radni tokovi:** zadane zemlje u `energy-backfill`, `exchange-monthly`, `exchange-survey`,
   `capacity-survey` → deset. Nakon spajanja ručno: `energy-backfill` AL,XK od 2015., `exchange-monthly` 144
   mjeseca za AL,XK, `capacity-monthly`; trajanje `live-hourly` s dvije zone i jednom zemljom više.
- Provjera: pytest (`test_entsoe_*`, `test_workflow_rules`), mypy, ruff; runovi na grani bez objave gdje
  radni tok to dopušta.
- **Izviđanje granica (run 48021937693, 2026-12-08, 2024. GWh naprijed / natrag):** AL–XK 752 / 193 (od 2021.;
  Eurostat AL–XK 0, trgovina nije fizički tok), XK–MK 1.051 / 511 (od 2021.), AL–GR 665 / 1.052 (od 2015.;
  Eurostat 2.335 / 2.669: ugovori preko Grčke), ME–AL 952 / 774, ME–XK 729 / 591, RS–XK 926 / 530. AL–MK: ništa
  ni u jednom razdoblju → `SILENT`. RS–AL: samo 2016.–2018. (vodovi Kosova prema Albaniji vođeni pod Srbijom
  prije njegova područja) → i dalje `SILENT`. AL–XK u živi `BORDERS`.
- **Snaga, zaostajanje:** Kosovo ima A68 samo 2021.–2023.; isto pravilo kao sunce po stanovniku (`behind`,
  `LAG_YEARS` = 2), inače bi godina usporedbe pala na 2023. Srbija broji TE Kosovo u lignitu svih godina
  (5,6–6,0 GW), pa `overlaps` RS–XK vrijedi za 2021.–2023., kada ih navode obje.
- **`live-hourly`:** 7–15 min uz limit 20 (jedan run 8. 12. prekinut); AX-2 dodaje ~22 % upita (4 granice, 2
  zone, 1 zemlja) → limit 30 min. Tok uvijek objavljuje, pa se provjerava prvi run nakon spajanja.

### AX-3c — opterećenje koje ne može biti mjerenje (2026-12-08, vlasnik: „Opće pravilo”)
Nalaz AX-3b proširen na sve zemlje (L-100): dan s punom pokrivenošću sati i opterećenjem ispod 0,4 medijana
istog mjeseca (potpuni dani zemlje u drugim godinama). Na objavljenim podacima: AL 433 dana (2021.–2023.,
točno četvrtina, što odgovara energiji četvrt sata objavljenoj kao snaga; sirovi odgovor nije viđen), BiH 24 (najviše 2024.), CG 6 (nule), AT 2 (2015.);
ostale zemlje nijedan, ni lockdown 2020. ni blackout 21. 6. 2024.
- `store.implausible_load` (pronađe) i `store.drop_load` (opterećenje `null`, pokrivenost 0, pa su mjesec i
  godina nepotpuni); `fetch.drop_implausible_load` ih primjenjuje nakon svakog spajanja, na sve lokalne
  godine, dok ima što čistiti (drugi prolaz ništa), i logira po zemlji.
- Razmotreno: izričit popis za Albaniju (ostavlja BiH, CG, AT i buduće pogreške); množenje s 4 (mijenja
  brojke izvora na temelju zaključka).
- **Prva objava nakon spajanja** pada na čuvaru pokrivenosti (namjerno manje pokrivenih dana): jednom
  `energy-backfill` s novim ulazom `allow_drop` (npr. `from_year` 2026, `countries` AL). Dotad dnevni
  `energy-daily` pada, pa backfill odmah nakon spajanja.
- Provjera: pytest (`test_entsoe_store_fetch`), mypy, ruff; proba na kopiji objavljenih dnevnih datoteka:
  isti brojevi, drugi prolaz prazan, AL 2023. pokrivenost opterećenja 0,08.

### AX-1b — objava preko dokumenta starog opsega (2026-12-08, L-101)
Ručni `eurostat-update` (run 48050805407): OIE, kućanstva i sunce po stanovniku objavljeni; uvoz i izvoz pao
(`the published eurostat/trade.json cannot be read`: objavljeni ima osam zemalja, model traži deset).
Popravak: objavljeni dokument čita se modelom bez pravila opsega (`TradeContent`, `ProjectionsContent`),
gubitak serija gleda samo zemlje karte; test objave preko dokumenta bez AL/XK za oba. Ostala čitanja
objavljenog (`installed`, `exchange_months`, `release`, `households`, `renewables`, `solar_capita`) već su
prošla nakon AX-1; `prices` je samo HR. Nakon spajanja: ponovno `eurostat-update`, i `projections` (pitati).

### AX-3 — web: pristup (2026-12-08, vlasnik: „javi kad završe pa kreni s AX-3”)
Inventar nakon `SCOPE_COUNTRIES` += AL, XK: tsc traži 10 zapisa (`COUNTRY_ANCHORS`, `COUNTRY_PRICE_ZONE`,
`COUNTRY_CENTER`, `COUNTRY_NAME_AT`, `usualFor_*` u hr/en, `inCountry` ×4 u `seo/copy.ts`, `seo/energyCopy.ts`,
test `countryView`). `Intl.DisplayNames` daje „Kosovo” / „Albanija” (hr), „Kosovo” / „Albania” (en).
- **AX-3a (mehanika i tekstovi):** #87
  - zapisi koje tsc traži; točke na karti po oku iz obrisa (AL ≈ 20,0 E 41,1 N; XK ≈ 20,9 E 42,6 N); zona
    cijene AL → `AL`, XK → `XK`;
  - „osam zemalja” i nabrajanja zemalja (hr/en: uvod, „O karti”, SEO opisi, `pageDoors`, `transition`) iz
    `SCOPE_COUNTRIES` (broj riječima i popis iz imena), ne upisano;
  - **rod:** „Kosovo” je srednjeg roda, a predlošci pišu „${zemlja} je proizvela / uvezla / imala”
    (`energyCopy`, `tradePages`, `projectionPages`): jedna pomoćna funkcija po šifri zemlje (ženski / srednji
    rod), s testom za XK; „na Kosovu” (ne „u Kosovu”);
  - stranice zemalja, energije, uvoza i izvoza i projekcija za AL/XK nastaju same gdje ima podataka
    (`hasTradePage`, `hasProjectionPage`); sitemap i `index.html` poveznice;
  - `TARGETS_2030` za AL/XK samo s izvorom (Energetska zajednica), inače bez cilja.
- **AX-3b (napomene uz podatke), razrada 2026-12-08 nakon runova AX-2 (vlasnik: „spoji #87 i kreni s AX-3b”):**
  ✔ #88 (tsc, ESLint, Prettier i cijeli vitest prolaze)
  - **Snaga (`data/installed.ts`, `seo/installed.ts`):** shema čita `behind` i `overlaps` (objavljeni
    `capacity.json` ih već ima). Stranice već pokazuju svaku zemlju s njezinom zadnjom godinom (Kosovo:
    početak 2023.); zemlja iz `behind` dobiva rečenicu da ENTSO-E za nju nema novijih podataka. Za svaku
    zemlju iz `overlaps.countries` rečenica iz polja zapisa (jedinice, MW, druga zemlja, godine): uz Srbiju
    „lignit uključuje TE Kosovo A i B (1.288 MW) na Kosovu, koje ENTSO-E za 2021.–2023. navodi i u snazi
    Kosova”, uz Kosovo obratno. **Zbroj regije:** web nigdje ne zbraja ENTSO-E snagu zemalja (provjereno:
    `installedCountry` je samo po zemlji), pa odluka 3 (a) za zbroj nema što mijenjati; vrijedi ako se zbroj
    ikad doda.
  - **Sunce po stanovniku (`data/solarCapita.ts`, `seo/transition.ts`):** shema čita `behind` (zadano `[]`:
    dokument bez tog polja nema zemalja koje zaostaju; objavljeni je iz runa prije AX-1). Zemlje iz `behind`
    u tablici ispod poretka, sa svojom godinom i bez mjesta; na stranici zemlje rečenica bez mjesta („novijih
    podataka Eurostat nema, pa zemlja nije u usporedbi”); slika za dijeljenje ostaje samo za uspoređene.
    Treba ručni run `eurostat-update` (tjedni je ponedjeljkom; zadnji 7. 12., prije AX-1): pitati vlasnika.
  - **Plin, tranzit (`seo/tradePages.ts`), općenito, ne samo za Albaniju:** kad je izvoz plina u istih
    dvanaest mjeseci barem 0,7 uvoza, rečenica „veći dio plina samo prolazi kroz zemlju: izvezeno X, u
    zemlji ostalo neto Y” i pločica „većinom tranzit”. Izmjereno (Eurostat, dvanaest mjeseci do jeseni 2026.):
    AL 0,99 (TAP), RS 0,78 (prema Mađarskoj), AT 0,60, HU 0,38, HR 0,35, SI 0,12, IT 0,02. Jedan mjesec nije
    mjera (AT do 1,66, HR u rujnu 0,58 zbog skladišta; L-100). Godišnja tablica Albanije i dalje pokazuje
    Eurostatov godišnji uvoz 0.
  - **Živi miks (`panels/MixCard.tsx`, `data/mix.ts` `LIGNITE_ONLY`):** Kosovo nije u popisu zemalja; ispod
    napomene redak zašto
    („Kosovo nije u popisu: ENTSO-E-u od 2024. prijavljuje samo proizvodnju iz lignita”), za zemlje karte
    bez žive proizvodnje koje imaju zapisan razlog (zasad samo XK).
  - **Stranica proizvodnje, općenito:** obnovljivi izvor koji zemlja ima u ranijoj potpunoj godini, a nema
    ga u zadnjoj potpunoj, dobiva rečenicu „od 2024. ENTSO-E za Kosovo nema hidroelektrana i vjetroelektrana, koje je
    prije navodio; udio obnovljivih izvora zato je manji od stvarnog” (izmjereno: XK hidro i vjetar `null`
    od 2024., lignit pun). Samo obnovljivi: na stvarnim podacima pravilo za sve izvore palilo se i za
    „ugljen” BiH (do 2021.) i Crne Gore (do 2017.), koji je na platformi postao lignit (L-100); s obnovljivima
    pali se samo za Kosovo.
  - **Albanija, proizvodnja:** ENTSO-E ima proizvodnju tek od 2026. (pokrivenost 2026. 0,53), pa nema potpune
    godine: stranice proizvodnje Albanije nema dok je ne bude („nema podataka, nema stranice”); ništa za
    mijenjati.
  - **Nalaz, izvan AX-3b (pipeline, AX-3c, vidi gore):** opterećenje Albanije od prosinca 2022. do studenog 2023. je
    oko četvrtine uobičajenog (npr. 2023-06: 136 GWh, 2024-06: 596 GWh) uz punu pokrivenost sati: pogreška
    izvora, koju pokrivenost ne hvata. Prijedlog: pipeline te mjesece Albanije objavljuje kao `null`, s
    dokazom u kodu (kao `OVERLAPS`). Pitati vlasnika.
  - **Nalaz, faktor sunca AL 0,24:** račun je ispravan; prosjek 2022. (0,30), 2023. (0,22) i 2024. (0,19), a
    2022. je visok jer je snaga te godine narasla peterostruko (23 → 100 MW), pa prosjek početka i kraja godine
    podcjenjuje snagu u pogonu. Bez promjene u AX-3b; moguće poboljšanje modela (medijan ili izostaviti godine
    rasta > 2×) je zasebna odluka.
- Provjera: tsc, ESLint, Prettier (samo promijenjene datoteke), cijeli vitest (`--testTimeout=60000`
  lokalno), e2e na CI-ju; preview.
- Napomena EU uz Kosovo (odluka 1) i opseg u `CLAUDE.md` ostaju za AX-4.

### AX-4 — tekstovi i dokumenti (2026-12-08, vlasnik: „javi kad je deploy gotov pa kreni s AX-4”)
- Napomena EU uz Kosovo (`seo/kosovo.ts`, službeni tekst iz akata EU na hrvatskom i engleskom): stranica
  zemlje Kosova (ispod uvoda) i „O karti” (ispod popisa zemalja); test da je nema na drugim stranicama.
- Web tekstovi s popisom zemalja već su iz AX-3a (broj riječima i nabrajanja iz `SCOPE_COUNTRIES`).
- README: opseg s napomenom, 18 granica, „deset zemalja” (Eurostat), živa proizvodnja s AL i bez XK (zašto),
  cijene AL/XK (ALPEX).
- `CLAUDE.md`: opseg deset zemalja (odluka 2).
- Stanje nakon spajanja svih koraka (provjereno uživo 2026-12-08): stranice zemalja, proizvodnje, uvoza i
  izvoza i projekcija za AL/XK postoje; napomene AX-3b vidljive; dnevna energija očišćena (AX-3c, backfill
  run 48065457856: AL 433, BA 24, ME 6, AT 2 dana); Eurostat (run 48069169285) i projekcije (run 48069208237)
  objavljeni s deset zemalja.

**Redoslijed:** AX-0 → AX-W → AX-1 → AX-2 → AX-3 → AX-4, svaki zaseban PR. Podaci idu na R2 neovisno o objavi weba, pa AX-W mora biti objavljen prije nego AX-1 počne objavljivati dokumente s AL/XK. AX-0 ne mijenja ništa što se objavljuje.
**Rizici:** dulji `osm-build` i `live-hourly` (više upita ENTSO-E; repozitorij je privatan, ~2000 minuta
mjesečno); AL/XK izvori na ENTSO-E mogu biti rupičasti (onda `missing`); prijevodi imena i padeži u tekstovima
stranica (`u Albaniji`, `na Kosovu`).
**Razmotreno i odbačeno:** jedan veliki PR (pretežak za pregled, a AX-0 može promijeniti AX-2); AL/XK samo
kao „granice izvan karte” (to već imamo, a zahtjev je pun opseg).

**Odluke vlasnika (potvrđeno 2026-12-07 uz plan):**
1. Napomena uz Kosovo: DA. Tekst je standardna EU napomena koju koriste Eurostat i ENTSO-E („Ovaj naziv ne
   dovodi u pitanje stajališta o statusu te je u skladu s RVSUN-om 1244/1999 i mišljenjem MSP-a o proglašenju
   neovisnosti Kosova.”) na stranici zemlje i u „O karti”. (Razmotreno: bez napomene, jer Hrvatska priznaje Kosovo.)
2. Opseg u `CLAUDE.md` mijenja se u AX-4 („deset zemalja”): potvrđeno.

## Faza G — geotermalna energija za sve zemlje (vlasnik 2026-12-07: „geotermalna poslije”, nakon AX-1)

Izviđanje 2026-12-07 (Eurostat API i jedan Overpass upit za brojanje, uživo): IT 5.675 GWh i 771,8 MW (2024.,
sve u Toskani); izravna uporaba (`nrg_bal_c`, RA200, FC_E + GHP) HU ≈ 7.000 TJ, IT ≈ 5.500, AT ≈ 1.200,
SI ≈ 600, HR 173, RS 67; BA, ME, AL, XK 0. Eurostat HR 2024. još vodi 10 MW (Velika 1 ne radi od 5/2023).
PPRD nije izravna toplina (uključuje paru za elektrane). OSM: `plant:source=geothermal` IT 24, HR 3, HU 1,
SI 1; `natural=hot_spring` IT 117, AL 40, HU 7, RS 7, AT 6, SI 4, BA 4, HR 2.
Odobrene stavke (redoslijed i plan razraditi prije koda):
- [x] G-1 Geotermalna statistika po zemlji i godini (Eurostat `nrg_bal_c`/`nrg_inf_epcrw`, CC BY 4.0).
- [x] G-2 Elektrane koje karta već ima (tehnologija `geothermal`, OSM/GEM) i u geotermalnom sloju i traci.
- [x] G-3 Mreža toplinskog toka (IHFC) na cijelom opsegu (deset zemalja), vidi „G-3 napravljeno” ispod.
- [ ] G-4 Termalni izvori iz OSM-a (`natural=hot_spring`, ODbL).
Izvan opsega za sada: mađarske bušotine i geotermalno grijanje (MBFSZ/DARLINGe, bez izričite licence:
prije uporabe pisana potvrda); ThinkGeoEnergy i EGEC (vlasnički); slovenske izoterme (samo jedna zemlja).

### Faza G — plan (2026-12-08, vlasnik: „kreni s Fazom G”; redoslijed potvrđen: „može, kreni s G-3”)
**Stanje (Faza 21):** `geothermal/current.json` (96 KB): 16 ručno uređenih lokacija, sve u Hrvatskoj
(`overrides/geothermal.yaml`); toplinski tok IHFC 2024 na mreži 0,1° u okviru `REGION` = 12–21,5° E,
41,5–47,5° N (287 mjerenja, 4.439 ćelija). Okvir ne pokriva zapadnu Austriju (od 9,5° E), istočnu Mađarsku
(do 22,9° E), južnu Italiju ni južnu Albaniju (do 39,6° N). Sloj, traka i stranica `/geotermalna-energija/`
pišu o Hrvatskoj.

**Redoslijed (svaki korak zaseban PR):**
1. **G-3 Toplinski tok na cijelom opsegu** (najmanji, samo podatak): `REGION` iz obrisa deset zemalja
   (≈ 6,5–23° E, 35,5–49° N; Toskana i Larderello unutra). Izmjeriti broj mjerenja, ćelija i veličinu
   dokumenta; ako prijeđe ~500 KB, ćelija 0,2° izvan Hrvatske ili samo ćelije unutar zemalja karte (odluka
   nakon mjerenja). Prikaz se ne mijenja, legenda ostaje „orijentacijski”.
2. **G-1 Statistika po zemlji i godini** (Eurostat, CC BY 4.0, isti obrazac kao `eurostat/households`):
   proizvodnja struje (`nrg_bal_peh`, RA200, GWh), instalirana snaga (`nrg_inf_epcrw`, RA200, MW) i izravna
   uporaba topline (`nrg_bal_c`, RA200, konačna potrošnja, TJ; bez dizalica topline, koje Eurostat vodi kao
   „ambient heat”). Novi dokument `eurostat/geothermal.json`, pipeline s pydantic provjerom (zemlja bez
   geotermalne = 0 s izvorom, ne nedostaje), `eurostat-update` ga objavljuje. Web: tablica zemalja na
   stranici geotermalne energije i rečenica na stranici zemlje gdje ima > 0. Zaostajanje kao `behind`
   (L-098), napomena HR 10 MW (Velika 1 ne radi od 5/2023, Eurostat je i dalje vodi).
3. **G-2 Geotermalne elektrane s karte u sloju i traci:** elektrane tehnologije `geothermal` (OSM/GEM, već u
   PMTiles i statistici zemalja; IT ~24, HR 3, HU 1, SI 1) pokazuju se i u geotermalnom sloju (isti izvor
   karte, filtar po tehnologiji, bez novog dokumenta), traka i stranica dobivaju zbroj po zemlji iz
   statistike buildova. Ručne lokacije (Hrvatska) ostaju svoj sloj; spoj s elektranama iste lokacije po
   udaljenosti, da se ne crtaju dvaput (provjeriti Veliku Ciglenu).
4. **G-4 Termalni izvori iz OSM-a** (`natural=hot_spring`, ODbL; IT 117, AL 40, HU 7, RS 7, AT 6, SI 4,
   BA 4, HR 2): najveći korak. Prijedlog: nova vrsta u `osm-build` (filtar kao `CHARGER_FILTER`, točke u
   PMTiles), sloj uključen uz geotermalni; atribucija ODbL već postoji. Alternativa: izvori u
   `geothermal/current.json` iz zasebnog Overpass upita (manje koda, ali drugi put do OSM-a i ovisnost o
   javnom Overpassu, koji pipeline inače ne koristi) — odbačeno.

**Razmotreno i odbačeno:** ručno proširiti `geothermal.yaml` na sve zemlje (stotine lokacija bez jednako
dobrih izvora; ostaje za Hrvatsku); ThinkGeoEnergy/EGEC (vlasnički).
**Rizici:** veličina dokumenta toplinskog toka (G-3); Eurostat RA200 miješa paru za elektrane i toplinu u
nekim stavkama (PPRD), pa se uzima samo konačna potrošnja; G-2 dvostruko crtanje HR lokacija.
**Provjera po koraku:** pytest/mypy/ruff ili tsc/ESLint/vitest; za G-1 i G-4 pravilo L-100 (pustiti na
stvarne podatke svih zemalja prije commita); za G-3 izmjerena veličina i pregled karte.

### G-3 napravljeno (2026-12-08)
- **Mjerenje (stvarni IHFC 2024):** okvir `REGION` = `config.REGION_BBOX` (5,5–24,5° E, 35–49,5° N; jedan
  izvor istine s kartom): 3.886 mjerenja (prije 287), 22.875 ćelija, 451 KB. Ispod praga od 500 KB, ali
  pregled karte je pokazao boju nad Njemačkom, Češkom, Rumunjskom i Grčkom te ravan rub na 24,5° E preko
  Rumunjske i Bugarske (i stari okvir je imao ravan rub, unutar Mađarske i Srbije).
- **Odluka vlasnika (2026-12-08): ćelije samo unutar deset zemalja + 0,2°** (~20 km preko granice i obale, da
  rubovi i obalno more zadrže boju). Mjerenja se i dalje čitaju iz cijelog okvira, pa ćelija uz granicu vidi i
  mjerenja susjeda. Rezultat: 9.222 ćelije, 191 KB (prije 4.439 i 96 KB). Odbačeno: samo kopno (6.938 ćelija,
  bez Jadrana, gdje mreža ima vrijednosti) i cijeli okvir bez rezanja.
- **Kod:** `heatflow.scope_area(index, scope)` (unija granica zemalja karte iz istog pinanog Natural Earth
  izdanja koji koristi build, `build.ensure_borders` + `build.load_index`, proširena za `CLIP_DEG`),
  `grid(points, area)` preskače ćelije izvan područja prije računa; `publish.collect` prima `paths` i prvo
  provjerava lokacije, pa granice, pa IHFC. Radni tok `geothermal-update` se ne mijenja (granice se skidaju u
  `data/reference`).
- **Brzina:** mjerenja po kantama od 1° (`_buckets`, `_near`; raspon dužine računat na geografskoj širini
  najdaljoj od ekvatora, gdje je stupanj najkraći). Na stvarnim podacima ćelije identične dosadašnjoj petlji
  „svaka ćelija × svako mjerenje” (22.875 od 22.875), 5,4 s umjesto 148 s.
- **Web:** bez promjene (zod shema ista, sloj se učitava tek kad je uključen); tekstovi o Hrvatskoj ostaju za
  G-1/G-2. Pregled: lokalni Vite s posrednikom za podatke, sloj na cijeloj regiji (Larderello, Panonski
  bazen, Sardinija, Albanija), ništa izvan deset zemalja.
- **Testovi:** +4 (okvir pokriva Larderello, Siciliju, Vorarlberg, Debrecen, Gjirokastër; kante nalaze
  svako mjerenje u radijusu, provjereno i namjerno pokvarenim kantama; rezanje uz granicu na malom skupu
  granica; stvarne granice: Larderello, Albanija, Austrija, Mađarska i Jadran unutra, Bavarska, Rumunjska i
  Solun vani, preskače se kad datoteke nema). ruff, mypy, pytest prolaze.
- **Nakon spajanja:** ručno pokrenuti `geothermal-update` (inače tek 5. u mjesecu).

### G-1 — statistika po zemlji i godini: pristup (2026-12-08, „ok, javi kad je geothermal objavljen pa kreni s G-1”)
- **Izmjereno na živom API-ju (2026-12-08), deset zemalja, sve imaju 2024.:**
  - `nrg_bal_peh` GEP RA200 GWh (ažurirano 2026-06-02): IT 5.675, HU 12, HR **0** (2023.: 20,6), AT 0,
    ostali 0.
  - `nrg_inf_epcrw` RA200 `plant_tec=CAP_NET_ELC` MW (2026-10-09): IT 771,8, HR **10**, HU 3, AT 0,25,
    ostali 0.
  - `nrg_bal_c` FC_E RA200 TJ (2026-08-27): HU 3.764, IT 4.452, SI 564, AT 559, HR 173, RS 67, ostali 0.
  - Zemlje bez geotermalne Eurostat vodi kao izričitu 0, ne kao prazninu, pa se 0 objavljuje kao podatak.
- **Pipeline `eurostat/geothermal.py`** (obrazac `solar_capita`, dijeli njegove `fetch`/`_table`/`_flag_labels`):
  godina zemlje ulazi samo ako ima sve tri brojke; `year` = zadnja godina koju imaju sve zemlje osim
  `behind` (zaostaju ≥ 2 godine, L-098). pydantic granice (GWh ≤ 20.000, MW ≤ 2.000, TJ ≤ 50.000, ≥ 0),
  zastavice Eurostata čuvaju se. Dokument `eurostat/geothermal.json`, toplina u TJ kao u izvoru. Objava
  odbija samo `year` koji ide unatrag i čita objavljeni dokument kao sirovi JSON (L-101).
  `energymap eurostat geothermal-fetch|-publish-r2|-publish-dir`, koraci u `eurostat-update.yml` iza
  sunca (neovisni o drugima, `!cancelled()` kao trade).
- **Web:** `data/geothermalStats.ts` (zod, `countryRecord`/`countryList`), prerender ga čita neobavezno.
  - Stranica `/geotermalna-energija/` (hr, en): odjeljak „Geotermalna energija u zemljama karte”, tablica
    za `year`: zemlja, struja (GWh), snaga elektrana (MW), izravna uporaba topline (GWh, iz TJ / 3,6),
    poredano po struji + toplini; zemlje sa svim nulama jednom rečenicom ispod tablice; zemlja iz `behind`
    sa svojom godinom. Općenito pravilo umjesto napomene samo za HR: **snaga > 0 a proizvodnja 0** →
    „prijavljena snaga, ali elektrane te godine nisu radile” (HR 10 MW, AT 0,25 MW u 2024.). Izvori: tri
    skupa s poveznicama, CC BY 4.0; `isBasedOn` u JSON-LD.
  - Stranica zemlje: rečenica u uvodu samo gdje je bilo koja brojka > 0 (struja, toplina ili snaga), s
    poveznicom na stranicu geotermalne energije.
- **Odbačeno:** dizalice topline (Eurostat ih vodi kao „ambient heat” RA600, nije geotermalna); bruto
  potrošnja RA200 (miješa paru za elektrane s toplinom, dvostruko s proizvodnjom struje); traka na karti
  (nije u planu G-1).
- **Rizik:** FC_E ne uključuje geotermalnu toplinu predanu u toplinske mreže kroz transformaciju (npr.
  daljinsko grijanje); tekst kaže „izravna uporaba (konačna potrošnja)”, ne „sva geotermalna toplina”.
- **Provjera:** pytest/mypy (`src tests scripts`)/ruff, vitest/tsc/eslint/prettier; L-100: pravila
  (nule, snaga bez proizvodnje, poredak, rečenica zemlje) pustiti na stvarni dokument svih deset zemalja
  prije commita, s primjerom gdje rečenica ne smije nastati (AL, BA, ME, XK).
- **Dorade nakon pregleda (prije koda):**
  - Stupac je **neto** snaga (`CAP_NET_ELC`). Za HR napomena iz izvora: Eurostat vodi 10 MW neto, popis
    lokacija 16,5 MW instalirano za Veliku 1, koja ne radi od 5/2023 (oba izvora navedena).
  - Pravilo „snaga > 0, proizvodnja 0” iznosi dvije brojke („prijavljeno 0,25 MW neto, proizvodnja 0 GWh u
    2024.”), bez zaključka o razlogu; razlog samo gdje ga daje izvor (HR, popis lokacija).
  - Poredak: struja, pa toplina, pa snaga (bez zbrajanja različitih veličina).
  - Rečenica na stranici zemlje samo kad stranica geotermalne energije postoji (`hasGeothermal`), kao
    `solarCapitaSentence` s `hasTransition`.
  - Tekstovi samo o Hrvatskoj: G-1 mijenja JSON-LD stranice (`spatialCoverage` deset zemalja, GWh/MW/TJ u
    `variableMeasured`, tri Eurostat skupa u `isBasedOn`) i opis stranice (spominje usporedbu zemalja);
    naslov i tekstovi trake na karti idu u G-2. „u regiji” vs „u okviru karte” čeka vlasnika.
  - `lastModified` stranice = kasniji od `generatedAt` lokacija i `retrievedAt` statistike.
  - Objava u radnom toku ovisi o ishodu vlastitog dohvata (`steps.<id>.outcome == 'success'`);
    `test_workflow_rules.py` nakon izmjene; sintetički dokument u `scripts/web_fixture.py` ako e2e/seo
    test traži odjeljak. Nakon spajanja ručno pokrenuti `eurostat-update`.
- [x] G-1 napravljeno (2026-12-08):
  - **Pipeline:** `eurostat/geothermal.py` (dijeli `fetch`/`_table`/`_flag_labels` sa `solar_capita`),
    `energymap eurostat geothermal-fetch|-publish-r2|-publish-dir`, koraci u `eurostat-update.yml` (objava
    ovisi o vlastitom dohvatu). Stvarni dokument: 2024., nitko ne zaostaje, 11 KB.
  - **Web:** `data/geothermalStats.ts` (`geothermalRows`, `usesGeothermal`, `idleCapacity`, TJ → GWh), stranica
    geotermalne energije dobiva tablicu zemalja (IT, HU, SI, AT, HR, RS), napomene za snagu bez proizvodnje (AT,
    HR; za HR uz zaustavljene elektrane iz popisa lokacija) i rečenicu o zemljama bez geotermalne (BA, ME, AL,
    XK); JSON-LD (deset zemalja, GWh, tri skupa), opis, `lastModified`. Rečenica na stranici zemlje (IT, HU,
    HR, AT, SI, RS; ne BA, ME, AL, XK). `listed` premješten u `markup.ts`.
  - **L-100:** odjeljak i rečenice izrađeni iz stvarnog dokumenta svih deset zemalja prije commita; testovi
    imaju slučajeve gdje rečenica ne smije nastati.
  - **Usput nađeno i popravljeno (L-104):** provjera `behind` u modelu mjerila je od godine usporedbe, a
    dokument se gradi od najnovije zemlje; ista greška u `solar_capita` (test pada bez popravka).
  - **Testovi:** pipeline +5 (+1 sunce), web +4 podaci, +4 stranica.
  - **Nakon spajanja:** ručno pokrenuti `eurostat-update` (sljedeći raspored je mjesečni).

### G-2 — elektrane s karte u geotermalnom sloju i traci: pristup (2026-12-08, „ok, javi kad je deploy gotov pa kreni s G-2”)
- **Izmjereno (gradnja 20261130T134045Z, `plants.ndjson.gz`):** 47 geotermalnih elektrana: IT 37 (914 MW u pogonu,
  zapisi OSM/GEM, neki dvaput: Travale i Travale 3 na istoj točki; „Termovalorizzatore TSN” u Trentu je spalionica
  krivo označena u OSM-u), HR 8, HU 3, SI 1 (bez snage). U HR se sudaraju s ručnim popisom: GEM vodi Veliku 1 kao
  „u pogonu 17,5 MW” (5,4 km od ručne točke; popis: ne radi od 5/2023), Draškovec kao „u pogonu 18,6 MW” (nikad
  izgrađen: EU je u 10/2025 povratila 14,74 mil. €, stečaj AAT Geothermae 4. 12. 2026.), Kutnjak-1 i Babina Greda
  nisu u popisu. Spoj po udaljenosti ne radi (Draškovec je 14,9 km od Legrada 1, a druga je elektrana).
- **Odluka vlasnika (2026-12-08): u Hrvatskoj vrijedi ručni popis**; elektrane s karte pokazuju se za ostale zemlje.
  Tekst o potencijalu: „u okviru karte” (umjesto „u regiji”).
- **Ručni popis (`overrides/geothermal.yaml`), +3 lokacije s izvorima:**
  - `draskovec`: zaustavljeno (napušten projekt), bez `electric_mw` (inače bi se brojala kao „elektrane koje
    trenutačno ne rade”, a nikad nije radila); bilješka: projektirano 18,6 MW struje, nikad izgrađena, potpora
    vraćena 10/2025, stečaj 12/2026. Izvori: eMeđimurje 12. 11. 2026. i 4. 12. 2026.
  - `babina-greda`: projekt (kao Slatina 2, koja također ima bušotinu), 15 MW (ENNA Geo; istražna bušotina od
    8/2025). Izvor: ThinkGeoEnergy 28. 8. 2025. Ne „istraživanje”: `totals().developing` broji istraživanja bez
    obzira na vrstu, pa bi elektrana ušla u „Gradove”, a njezini MW ne bi bili „u pripremi”.
  - `kutnjak`: projekt, 16 MW (Bukotermal, Varaždinska županija i Mali Bukovec; projektiranje i dozvole od
    4/2024). Izvor: ThinkGeoEnergy 26. 4. 2024. Mjesto Mali Bukovec (16,74, 46,29; GEM ga stavlja u Varaždin);
    Draškovec 16,68, 46,35; Babina Greda 18,54, 45,12 (Nominatim).
  - `reviewed` → 2026-12-08.
- **Karta:** novi sloj `geothermal-plants` (krug na `GRID_SOURCE`/`plants`, filtar `technology == geothermal` i
  `country != HR`), vidljiv uz geotermalni sloj, boja po fazi kao lokacije (u pogonu → `operating`, gradnja i plan →
  `project`), polumjer po snazi. Upisan u `INTERACTIVE_LAYERS` kao `plants`: klik otvara postojeće detalje
  elektrane, prelazak postojeći opis. Filtri karte (tehnologije, status, zemlje) na nj ne djeluju, kao ni na
  lokacije (sloj je tematski). Kad je uključen i sloj elektrana s tehnologijom `geothermal`, novi se sloj skriva
  (elektrane ih već crtaju; bez dvostrukih točaka i dvoznačnog klika). Pločice: elektrane < 100 MW postoje tek od z7, pa se u pregledu regije vidi samo
  toplinski tok; svjesno se ne mijenja `plant_minzoom` (promjena pločica i nova gradnja zbog jednog sloja).
- **Traka:** naslov ostaje, podnaslov dijeljenja ostaje „Hrvatska” (dijeli se popis lokacija, ne red elektrana); brojke Danas / U pripremi / Gradovi
  dobivaju oznaku „Hrvatska” (iz popisa); novi red „Elektrane na karti” po zemlji izvan HR iz `stats.json`
  (u pogonu MW i broj, u pripremi MW; zemlja ulazi po broju elektrana > 0, a bez objavljene snage piše „snaga nije
  objavljena”, npr. SI). `geoPotentialNote` „u okviru karte”, `geoScaleNote`
  bez „sjever i istok Hrvatske” (Panonski bazen i Toskana), `layer_geothermal_note` spominje elektrane s karte
  (OSM/GEM). Stats se učitava kao u `OverviewPanel` (isti `fetchJson`, zod).
- **Stranica `/geotermalna-energija/` (hr, en):** naslov i H1 za cijelu kartu („Geotermalna energija: Hrvatska i
  zemlje karte” / „Geothermal energy: Croatia and the map's countries”), opis; odlomak potencijala „u okviru karte”
  i bez „Topliji je Panonski dio na sjeveru i istoku” samo za HR; novi odjeljak „Elektrane na karti izvan Hrvatske”
  iz `site.stats` (zemlja, u pogonu MW i broj, u pripremi MW) s napomenom da su to zapisi OSM-a i GEM-a (instalirana
  snaga kako je zapisana, ne Eurostatova neto snaga gore). Hrvatski dio ostaje iz ručnog popisa.
- **Odbačeno:** spoj po udaljenosti i izričite veze na id elektrane (vlasnik); geotermalne elektrane iz HR na
  karti uz ručni popis; ispravak tehnologije u pipelineu (nema mehanizma; TSN se ispravlja u OSM-u).
- **Izvan opsega, za vlasnika:** GEM vodi Veliku 1 i Draškovec kao „u pogonu”, pa `stats.json` daje HR 36,1 MW
  geotermalne snage u pogonu (sloj elektrana, pregled, možda stranica zemlje), iako ne radi nijedna. Prijedlog:
  ispravak statusa za GEM elektrane (npr. `overrides/conflation.yaml` ili novi popis) — pitati vlasnika.
- **Rizici:** IT zbroj s karte (914 MW) veći od Eurostatove neto snage (772 MW) zbog dvostrukih zapisa i bruto
  snage: napomena na stranici i traci; gradnja bez AL/XK dok `osm-build` ne prođe (one ionako nemaju elektrana).
- **Provjera:** vitest/tsc/eslint/prettier; pytest/mypy/ruff za yaml (učitavanje popisa); L-100: red trake i
  odjeljak stranice iz stvarnog `stats.json` svih zemalja, sa slučajem gdje zemlja ne smije ući (HR, i zemlje bez
  elektrana); pregled sloja lokalno (Toskana na z8, Hrvatska bez dvostrukih točaka). Nakon spajanja ručno
  pokrenuti `geothermal-update` (novi popis).
- [x] G-2 napravljeno (2026-12-08):
  - **Popis lokacija:** +Kutnjak-1 (projekt, 16 MW, Mali Bukovec), Babina Greda (projekt, 15 MW), Draškovec
    (zaustavljeno, nikad izgrađen, bez `electric_mw`); `reviewed` 2026-12-08; zaglavlje datoteke kaže da u HR
    popis vrijedi umjesto elektrana s karte. U pripremi u HR sada 149 MW.
  - **Karta:** sloj `geothermal-plants` (elektrane s karte, `technology == geothermal`, zemlja ≠ `CURATED_COUNTRY`),
    klik i prelazak kao kod elektrana; skriva se kad sloj elektrana crta geotermalne.
  - **Traka:** brojke označene Hrvatskom („Hrvatska danas”, „U pripremi u Hrvatskoj”), red „Elektrane na karti”
    (IT 35 u pogonu, 914 MW; HU 2, 6,1 MW + 50 MW u pripremi; SI 1, snaga nije objavljena), „u okviru karte”;
    dijeljenje i dalje samo popis lokacija i toplinski tok (zato bez OSM/GEM u izvorima i s podnaslovom „Hrvatska”); zaustavljena lokacija bez snage ne piše „snaga nije objavljena”.
  - **Stranica:** naslov i H1 za Hrvatsku i zemlje karte, uvod „U Hrvatskoj u pogonu …”, potencijal „u okviru
    karte” (Panonski bazen i Toskana), odjeljak „Geotermalne elektrane na karti izvan Hrvatske” iz `stats.json`
    s napomenom o zapisima OSM/GEM, izvor u popisu; poveznica na kartu bez sloja elektrana (inače bi crtala
    GEM-ove HR elektrane uz popis).
  - **Pregled:** lokalni Vite s posrednikom: Toskana na z10 (elektrane u bojama faze), Hrvatska bez točaka s
    karte, oba sloja bez dvostrukih točaka.
  - **Testovi:** web +6 (podaci, stranica ×2, traka ×2, stil), pipeline: stvarni popis (Draškovec bez snage,
    nove lokacije); e2e naslov stranice ažuriran.
  - **Nakon spajanja:** ručno pokrenuti `geothermal-update` (novi popis). Pitanje za vlasnika: ispravak
    statusa GEM-ovih HR elektrana: tko uključi sloj Elektrane (nije zadan; zadani su samo dalekovodi) vidi u
    Hrvatskoj Draškovec i Veliku 1 kao elektrane u pogonu, uz popis koji kaže „nikad izgrađena” i „ne radi”.

### G-4 — termalni izvori iz OSM-a: pristup (2026-12-08, „može, kreni s G-4”; plan potvrđen: „može, kreni s G-4 tako”)
- **Izmjereno (Overpass, 2026-12-08, `natural=hot_spring` u deset zemalja):** 187 objekata (138 točaka, 45 putova,
  4 relacije); ime ima 98, temperaturu 7 (sve čisti brojevi: 22–80), `water_characteristic` 34 (sumporni 24,
  blato 8). Po zemljama otprilike IT 117, AL 40, HU 7, RS 7, AT 6, SI 4, BA 4, HR 2. Nijedan izvor nije na mjestu
  ručne lokacije (najbliži 14 km), a izvor je prirodna pojava, ne projekt: bez spajanja s popisom lokacija.
  Dokument ≈ 12 KB.
- **Promjena u odnosu na plan Faze G (moj prijedlog):** plan je predlagao izvore kao novu vrstu u PMTiles. Za
  187 točaka to znači novu arhivu ili sloj pločica, odabir, panel detalja, pretragu, razlike i ~30 datoteka s
  popisima koje testovi zaključavaju. Umjesto toga **mali proizvod gradnje `springs.json`** (kao `nearby.json`),
  isti `osm-build`, ista licenca (ODbL), bez javnog Overpassa.
- **Pipeline:**
  - `config.EXTRACTION_FILTER` dobiva par `natural=hot_spring` (vozi se na postojećem prolazu, kao cjevovodi:
    bez još jednog čitanja svih PBF-ova; mijenja se samo otisak filtra).
  - `osm/tags.py` `hot_spring(tags)`, `osm/extract.py` zadnji u lancu (iza cjevovoda): točka ili točka na
    površini (`_point_of`), zemlja `country_of_point` unutar opsega; `ExtractResult.springs`, `merge`, `counts`
    (`springs` kao neobavezan sloj: čuvar pada > 10 % i nestanka vrijedi i za nj).
  - `schema.py` `HotSpring` (pydantic: `id` osm:…, `name`, `temperature_c` 0–150 ili None, `country`,
    `location`, `provenance` ODbL); temperatura se čita samo kao broj (s „°C” ili bez), inače None i brojač.
  - `build.py` piše `springs.json` (`version`, `source`, `license`, `retrievedAt`, redovi
    `[lon, lat, country, name, temperatureC, id]`); `publish.py` `OPTIONAL_PRODUCTS` i ključ `springs` u
    `current.json`. Testovi: `sample.osm` +izvori (točka s temperaturom, put bez imena, jedan izvan opsega),
    točni popisi u `test_build`/`test_publish`; e2e podaci (`web_fixture.py`) ga dobivaju sami iz gradnje.
- **Web:**
  - `data/current.ts` `springs` neobavezan (starije gradnje); `data/springs.ts` (zod, učitavanje, značajke, broj po
    zemlji).
  - Isti GeoJSON izvor kao lokacije (`GEOTHERMAL_SOURCE`, značajke sa svojstvom `spring`) i krug `geothermal-springs` (mala točka, vlastita boja u paleti, svijetla i tamna),
    vidljiv uz geotermalni sloj, ispod lokacija; opis pri prelasku: ime (ili „Termalni izvor”), temperatura ako
    je ima, „OpenStreetMap”. Bez klika (nema panela; ODbL atribucija karte već postoji).
  - Traka: red „Termalni izvori (OpenStreetMap)”: ukupno i po zemlji; legenda sloja dobiva točku izvora.
  - Stranica `/geotermalna-energija/`: kratak odjeljak „Termalni izvori” s brojem po zemlji i izvorom (ODbL);
    prerender čita `springs.json` neobavezno (bez njega stranica kao dosad).
- **Odbačeno:** nova vrsta u PMTiles (puno koda za 187 točaka); zaseban prolaz filtra (10 čitanja PBF-a više);
  javni Overpass u pipelineu (plan Faze G); spajanje s popisom lokacija (druga vrsta stvari).
- **Rizici:** izvori postoje tek nakon sljedeće gradnje (`osm-scheduled` ponedjeljkom ili ručni `osm-build`
  nakon spajanja, uz pitanje vlasniku); OSM bilježi i hladne „hot_spring” (22 °C) i blatne izvore: tekst kaže
  „termalni izvori kako ih bilježi OpenStreetMap”, ne tvrdi temperaturu.
- **Provjera:** pytest/mypy/ruff, vitest/tsc/eslint/prettier; L-100: prefilter i extract pustiti lokalno na
  stvarne PBF-ove koji postoje (AT, BA, HR, SI: očekivano ≈ 6, 4, 2, 4) i usporediti s Overpassom; čitanje
  temperature na svih 187 oznaka; pregled sloja lokalno (Toskana, Albanija).
- [x] G-4 napravljeno (2026-12-08): pipeline `HOT_SPRING_TAGS` u `EXTRACTION_FILTER`, `tags.hot_spring` i
  `parse_temperature_c` (broj 0–150, s „°C” ili bez), `schema.HotSpring`, `extract._add_hot_spring` (zatvoreni put
  ostavlja površini, brojači `hot_spring_without_geometry` i `hot_spring_temperature_unread`), `springs.py`
  (`springs.json`, v1), `build.py`, `publish.py` (`OPTIONAL_PRODUCTS`, ključ `springs`). Web: `data/springs.ts`
  (zod, `springFeatures`, `withSprings`, `springsByCountry`), sloj `geothermal-springs` ispod lokacija (filtar
  lokacija isključuje `spring`), `springTooltip`, točka u legendi, red u traci, odjeljak „Termalni izvori” na stranici i izvor.
  Odstupanje od plana: umjesto vlastitog GeoJSON izvora isti izvor kao lokacije, sa svojstvom `spring` (jedan
  izvor, jedna vidljivost, bez novog učitavanja u karti). L-100 na stvarnim PBF-ovima: AT 6, BA 4, HR 2, SI 4,
  kao Overpass; Jokobanja 52 °C, Max-Quelle 40 °C. Provjere: ruff, mypy, pytest; tsc, ESLint, Prettier, vitest
  (158 datoteka, 1136 testova). Izvori su na karti tek nakon sljedećeg `osm-build` s objavom.

## Provjera granica builda u `validate.py` — PLAN 2026-12-09 (vlasnik: „dodaj provjeru granica u validate.py”; potvrđeno: „može, kreni s provjerom granica”)

**Cilj:** build koji ima objekt izvan svoje zemlje ili izvan karte ne objavljuje se (otvorena stavka od 2026-11-16,
L-068: dva grada GCoM-a u Jemenu i Iranu).

**Mjerenje na objavljenim buildovima (L-100)** `20261208T231834Z` (svi slojevi) i `20261209T064145Z` (180 izvora),
udaljenost od poligona Natural Earth:
- Točke od svoje zemlje: punionice, trafostanice, gradovi, lokacije, izvori ≤ 0,25° (obalna tolerancija);
  platforme ≤ 0,61°; EMODnet pučinske VE ≤ 0,76°, osim **Monopoli** (`emodnet:windfarms/218`, IT, 19,36° E
  39,06° N, 1,23° od Italije, kraj Krfa; grad Monopoli je na 17,3° E 40,95° N). EMODnet zemlju dodjeljuje po
  poligonu, a kad ga nema, po imenu iz izvora, bez provjere udaljenosti. (Ispravak 2026-12-09: GEM ne, on zemlju
  uzima po položaju i izostavlja jedinice izvan opsega, `gem_outside_scope`; vidi L-106.)
- Vodovi i cjevovodi (svaka točka od unije deset zemalja): podmorski kabeli ≤ 0,82°; **BRUA** (`osm:way/220422601`,
  RO–HU, cijeli put do 25,69° E, 2,93°) i **GALSI** (`osm:way/297761445`, prema Alžiru, 2,06°). OSM put se
  uzima cijeli kad dira opseg, pa prelazi i `REGION_BBOX`; zbog BRUA `tiles.grid.bounds` seže do 25,69° E.
- Sam okvir `REGION_BBOX` premalo hvata (točka u Grčkoj, Sjevernoj Makedoniji ili Tunisu prolazi) i odbio bi
  današnji build zbog BRUA.

**Pristup**
1. `validate.check_bounds` (čista funkcija, kao `check_counts`): za svaki sloj `ExtractResult` (vodovi, trafostanice,
   elektrane, cjevovodi, distribucija, podatkovni centri, punionice, ekstrakcija, izvori, gradovi):
   - točka: unutar poligona svoje zemlje ili do `OFFSHORE_TOLERANCE_DEG` (1,0°) od njega;
   - vod i cjevovod: svaka točka unutar `MAP_BBOX` (dio svijeta koji karta uopće prikazuje); da dira opseg,
     već osigurava dodjela zemalja.
   Problem navodi sloj, id, izvor, koordinatu i udaljenost (najviše 5 po sloju + ukupan broj).
2. `build()`: problemi `check_counts` i `check_bounds` zajedno u jednom `BuildValidationError`, prije objave.
3. **Monopoli:** EMODnet točka dalje od 1,0° od zemlje koju joj daje ime izostavlja se i broji
   (`marine` statistika, zapis u logu), kao gradovi po L-068; build se zbog nje ne odbija. Prije koda pogledati
   zapis u EMODnetu (možda planirano plutajuće polje s krivom koordinatom).

**Alternative:** samo `REGION_BBOX` (odbija BRUA, propušta susjede); rezanje vodova i cjevovoda na okvir (mijenja
objavljene podatke, `length_km` i zemlje; zasebna odluka); zastavica `--allow-out-of-bounds` (ne predlažem:
OSM točke bez zemlje već se izostavljaju pri dodjeli, a OSM put bi morao seći 12° izvan opsega).

**Datoteke:** `pipeline/src/energymap/validate.py`, `build.py`, `marine/emodnet.py`, testovi
`tests/test_validate.py`, `tests/test_build*.py`, `tests/test_emodnet*.py`.

**Rizici:** novi izvor ili mapper može zaustaviti `osm-scheduled` dok se ne popravi (poruka kaže točno što);
trajanje provjere na ~380.000 objekata (STRtree po zemlji, mjereno lokalno prije spajanja).

**Provjera:** pytest (točka u zemlji, 0,3° na moru, 1,5° na moru, zamijenjene koordinate, vod do `MAP_BBOX` i
preko, izvori i gradovi kao izvori koji sami navode zemlju), mypy, ruff; skriptom provjeru pustiti na oba
objavljena builda: očekivano 0 problema nakon izostavljanja Monopolija.

**Izvan opsega:** BRUA rasteže prvi pogled karte (`tiles.grid.bounds` do 25,69° E); popravak (granice prvog pogleda
iz opsega, ne iz pločica) zasebna je stavka ako je vlasnik želi.
- [x] Napravljeno (2026-12-09): `CountryIndex.distance_deg` (i `is_in_or_near` preko nje), `validate.Placed` i
  `check_bounds`, `build.placements` (svi slojevi `ExtractResult`, test da nijedan ne ostane izvan provjere),
  `build()` spaja probleme `check_counts` i `check_bounds` u jedan `BuildValidationError`; EMODnet izostavlja i broji
  vjetroelektranu dalje od 1,0° od zemlje po imenu (`windfarms_far_from_country`). Odstupanje od plana: svi
  današnji izvori (OSM, GEM, EMODnet, gradovi, podatkovni centri) već provjeravaju položaj, pa je provjera zadnja
  linija za sljedeći izvor; test na razini gradnje zato podmeće zapis, ne GEM-ov red. L-100 na stvarnim podacima:
  259.674 objekta objavljenog builda i 180 izvora za 3,6 s, jedini problem Monopoli; pravi EMODnet: zadržano 118,
  izostavljen samo Monopoli. Provjere: ruff, mypy `src tests scripts`, pytest (osim dvaju `test_tiles` koji na
  Windowsima padaju i bez ove promjene).

## Prvi pogled karte iz opsega zemalja, ne iz pločica — PLAN 2026-12-09 (vlasnik: „popravi prvi pogled karte zbog BRUA”; potvrđeno: „može, kreni s popravkom prvog pogleda”)

**Problem:** karta se prvi put namješta (`firstViewBounds`), ograničava povlačenje (`regionMaxBounds`, ±12°/±8°) i opisuje
za tražilice (`spatialCoverage`, JSON-LD) po `current.tiles.grid.bounds`, a to je opseg podataka u pločicama iz zaglavlja
PMTiles. Plinovod BRUA (OSM put cijeli, kroz Rumunjsku) gura istočni rub na 25,69° E: [6,66; 35,51; 25,69; 48,99].
Opseg deset zemalja (Natural Earth, unija poligona): **[6,603; 35,489; 22,985; 49,01]**, razlika je samo istok (−2,7°).

**Pristup (opseg zemalja iz pipelinea):**
1. `build.py`: manifest dobiva `regionBounds` = granice unije poligona zemalja u opsegu (`CountryIndex`, zaokruženo na
   6 decimala), isti izvor kao obris regije na karti.
2. `publish.pointer_document`: `regionBounds` iz manifesta u `current.json` kad postoji (stari buildovi ga nemaju).
3. Web: `data/current.ts` zod `regionBounds` neobavezan (četiri broja); jedna funkcija `regionBounds(current)` =
   `current.regionBounds ?? current.tiles.grid.bounds`; koriste je `App.tsx` (prvi pogled i granice povlačenja) i
   `seo/site.ts` (`spatialCoverage`).

**Alternative:** rezati BRUA i ostale putove na okvir (mijenja objavljene podatke, odbijeno kod provjere granica);
fiksni okvir u webu (dvostruki izvor istine uz `config.SCOPE_CODES`, pa ga treba ručno pratiti); računati iz
`outlines.json` u pregledniku (dodatno učitavanje prije prvog prikaza).

**Datoteke:** `pipeline/src/energymap/build.py`, `publish.py`, testovi `test_build.py`, `test_publish*.py`;
`web/src/data/current.ts`, `app/App.tsx`, `seo/site.ts`, njihovi testovi; e2e podaci se grade iz pipelinea.

**Rizici:** pločice izvan opsega (BRUA u Rumunjskoj) i dalje se crtaju, samo prvi pogled ne bježi na istok; granice
povlačenja (opseg ±12°) i dalje pokrivaju BRUA. Učinak je na karti tek nakon sljedeće gradnje s objavom; do tada web
koristi `tiles.grid.bounds` kao sad.

**Provjera:** pytest/mypy/ruff (manifest i `current.json` s i bez `regionBounds`), vitest/tsc/ESLint/Prettier (zod i
pričuva), lokalno na objavljenom `current.json` uz dodani `regionBounds`: prvi pogled desktop i mobitel prije/poslije.
- [x] Napravljeno (2026-12-09): `CountryIndex.bounds_of`, manifest `regionBounds` (`build.py`), `current.json`
  `regionBounds` kad ga manifest ima (`publish.pointer_document`); web `CurrentSchema.regionBounds` (neobavezan) i
  `regionBounds(current)` s pričuvom na `tiles.grid.bounds`, u `App.tsx` (prvi pogled, granice povlačenja) i
  `seo/site.ts` (`spatialCoverage`). Stvarni opseg deset zemalja: [6,602728; 35,489244; 22,984571; 49,009774].
  Provjere: ruff, mypy `src tests scripts`, pytest (osim dvaju `test_tiles` na Windowsima); tsc, ESLint, vitest;
  `web_fixture.py` prolazi gradnju. Na karti nakon sljedećeg `osm-build` s objavom.

## Planirani prijenosni projekti: provjera licencija — 2026-12-09 (vlasnik: „može, kreni s provjerom licencija za TYNDP”)

Tri izvora, uvjeti čitani na izvoru (citati provjereni u izvornom HTML-u):
- **ENTSO-E TYNDP — ne bez pisane dozvole.** https://www.entsoe.eu/about/legal-and-regulatory/disclaimer, t. 3: preuzimanje
  „only for non-commercial, personal use”; „you may not distribute, modify, … reuse, reproduce, publish, license, create
  derivative works from … without ENTSO-E's written permission”. TYNDP stranice nemaju drugu licenciju. Podaci su ipak
  najbolji: `https://tyndp2024.entsoe.eu/api/maps/all` je GeoJSON s trasama i trafostanicama (363 obilježja, 206
  projekata; 43 dodiruju opseg, npr. 343 CSE1 Lika–Melina/Konjsko/Tumbri i Banja Luka–Lika, 243 Sombor–Ernestinovo,
  227 Transbalkanski koridor). Vlasnik šalje upit za dozvolu na tyndp@entsoe.eu (nacrt 2026-12-09: karta, stranice
  projekata, preuzimanja pod ODbL-om, navođenje izvora). **Bez pisanog odgovora nema TYNDP-a u buildu.**
- **EK PCI/PMI — dopušteno uz navođenje izvora.** CINEA (https://cinea.ec.europa.eu/…/pci-transparency-platform_en):
  „Information displayed at the viewer is downloadable and it can be reused if reference is mentioned.” Sadržaj EK općenito
  CC BY 4.0 (pravna obavijest EK). Popis: Delegirana uredba (EU) 2026/764 (drugi popis, primjenjuje se od 29. 4. 2026.;
  prilog prema dokumentu Vijeća ST-16256-2025-ADD-1). U opsegu npr. 2.4 Würmlach–Somplago, 2.8 Lienz–Veneto, 2.12 PMI
  Pannonski koridor (RS–HU), 2.14 i 2.19 (IT), 2.22 Kozjak (SI), 2.25 PMI drugi Villanova–Lastva (IT–ME), 12.5 GreenSwitch
  (AT, HR, SI; jedini HR projekt). ArcGIS servis preglednika (`webgate.ec.europa.eu/getis/rest/services/TENTEA/TP_PCI_ALL/
  MapServer`) 2026-12-09 automatskim zahtjevima vraća „Server temporarily unavailable”: polja, geometrija i uvjeti servisa
  **nisu provjereni**.
- **Energetska zajednica PECI — dopušteno uz navođenje izvora, ODbL nejasan.** https://www.energy-community.org/disclaimer.html:
  „Reproduction is authorised, provided the source is acknowledged, save where otherwise stated.” Bez koordinata (samo
  krajnje TS i duljine); usvojeni popis 2026. (odluka 2026/16/MC-EnC) objavljen bez priloga. Popis 2024.: E01 Trebinje–
  Perućica (BA–ME), E04 Transbalkanski koridor, E06 AL–XK 400 kV, E07 albanski prsten.

**Sljedeći korak (vlasnik: „može, kreni s PCI/PMI dok čekamo”):** pogledati ArcGIS servis EK-a (ponovni pokušaj ili kroz
preglednik); plan PCI/PMI tek kad se zna ima li trasa i uvjeta servisa.

## Faza U — projekti s popisa Unije (PCI/PMI) na karti, shematski — PLAN 2026-12-09 (vlasnik: „može, kreni s planom bez geometrije”; čeka potvrdu)

**Cilj:** prijenosni i skladišni projekti od zajedničkog (PCI) i uzajamnog interesa (PMI) s popisa Unije koji dodiruju
deset zemalja, na karti kao **shematski prikaz**: ravna crta između krajnjih trafostanica koje pravni tekst imenuje,
ne trasa. Bez statusa i godine puštanja: popis ih ne navodi, pa karta kaže samo „na popisu Unije (PCI/PMI)”.

**Izviđanje (2026-12-09):** prilog (dokument Vijeća ST-16256-2025-ADD-1) imenuje krajnje točke. U opsegu: 1.11 Kaunertal
(AT, skladište), 1.19 ELMED (IT–TN, PMI), 1.23 Montalto–Avenza (IT), 1.28–1.31 RHE Villarosa, Taccu Sa Pruna, Favazzina,
Serra del Corvo (IT), 1.35 Medlink (IT–DZ/TN, PMI), 2.1.1 Isar/Altheim/Ottenhofen–St. Peter, 2.1.3 Westtirol–Zell/Ziller,
2.1.4 Pleinting–St. Peter, 2.4 Würmlach–Somplago, 2.5.1 Józsa–Oradea, 2.5.7 Nădab–Békéscsaba, 2.8 Lienz–„Veneto region”,
2.12 Subotica–Sándorfalva (PMI), 2.14 Villanova–Fano, 2.15 Lienz–Obersielach, 2.17 Galatina–Thesprotia, 2.18 St. Peter–
Dürnrohr, 2.19 Foggia–Forlì, 2.20 Sajóivánka–Rimavská Sobota, 2.22 RHE Kozjak (SI), 2.25 drugi Villanova–Lastva (PMI),
2.26 Bobov Dol–Leskovac 2 (PMI); pametne mreže 12.3, 12.5 GreenSwitch (AT, HR, SI), 12.6, 12.7. Imena u objavljenim OSM
trafostanicama: Würmlach, Somplago, Lienz, Obersielach, Westtirol, Józsa, Sándorfalva, Sajóivánka, Lastva (HVDC),
Galatina, Avenza, Suvereto, La Spezia nađeni; više kandidata za Villanova, St. Peter, Dürnrohr, Fano, Foggia, Forlì;
Subotica i Leskovac 2 nisu (vjerojatno ćirilica); od RHE samo Kozjak (GEM, planirano).

**Pristup**
- **U-0 (preduvjet objave):** potvrditi broj akta i tekst priloga u Službenom listu (EUR-Lex automatskim zahtjevima vraća
  provjeru za robote, Cellar 404 za `2026/764`): kroz preglednik. Do potvrde se ništa ne objavljuje.
- **U-1 ručni popis** `overrides/union_projects.yaml` (kao `datacenters.yaml`: prazno se ne nadopunjuje iz sjećanja):
  po projektu `code` (npr. „2.25”), `list` (PCI | PMI), `act` (uredba), `name` (definicija iz priloga), `knownAs`,
  `kind` (interconnector | internal_line | storage | smart_grid), `countries`, `endpoints` (ime iz priloga, zemlja,
  `[lon, lat]` i OSM id trafostanice ili elektrane iz koje je točka uzeta, ODbL). Pravila: crta samo kad prilog imenuje
  obje krajnje točke i obje su nađene u OSM-u (ili izvor lokacije za RHE); inače projekt ide u popis bez geometrije
  (ELMED „Tunisia node”, 2.8 „Veneto region”, pametne mreže). Dvoznačna imena (Villanova, St. Peter…) bira se ručno,
  po naponu iz priloga i karti, s razlogom u komentaru.
- **U-1 pipeline** `union.py` (pydantic): čita popis, provjerava (zemlje, svaka točka do 1,0° od svoje zemlje kao
  `check_bounds`, bar jedna zemlja u opsegu, jedinstveni `code`), piše `union.json` (v1, izvor „European Commission,
  Union list of PCIs and PMIs”, licencija CC BY 4.0 / ponovna uporaba uz navođenje izvora, `retrievedAt`); `build.py` i
  `publish.py` (`OPTIONAL_PRODUCTS`, ključ `unionProjects`). Datoteka s greškom ruši build glasno (kao `datacenters.yaml`).
- **U-2 web:** `data/unionProjects.ts` (zod), sloj „Projekti EU (PCI/PMI)” isključen po zadanom: isprekidana crta
  (druga boja od OSM „planiranih” vodova), krug za skladište; opis i detalji kažu „shematski: ravna crta između
  krajnjih točaka, ne trasa”; oznaka, popis (PCI/PMI), naziv, zemlje, poveznica na akt; izvor u atribuciji; red u legendi.
- **U-3 (zasebno, po želji):** stranica `/planirani-projekti/` s popisom (i onih bez geometrije), HR i EN.

**Alternative:** čekati ArcGIS servis EK-a (trase, ali nedostupan i neprovjereni uvjeti); automatsko spajanje imena s
OSM-om (dvoznačno na 6 od ~25 imena, ćirilica: ručno je pouzdanije); crtati „Veneto region” do središta regije
(izmišljena točka, odbijeno).

**Datoteke:** `overrides/union_projects.yaml`, `pipeline/src/energymap/union.py`, `build.py`, `publish.py`, testovi;
`web/src/data/unionProjects.ts`, `map/layers.ts`, legenda, tooltip, detalji, i18n (hr, en), e2e fixture
(`scripts/web_fixture.py`, pazeći na L-107).

**Rizici:** crta se može pročitati kao trasa (zato isprekidana, drugačija boja i tekst „shematski”); popis se mijenja
svake dvije godine (pregled pri novom popisu, zapis `reviewed`); krajnja trafostanica se u OSM-u preimenuje ili
premjesti (točka je spremljena s OSM id-om, pa se vidi odakle je).

**Provjera:** pytest/mypy/ruff (prazan popis, kriva zemlja, točka daleko od zemlje, dupli kod, projekt bez geometrije),
vitest/tsc/ESLint/Prettier, e2e (sloj, detalji, legenda); L-100: svaka točka provjerena na objavljenim OSM podacima.

**Stanje 2026-12-09 (vlasnik: „može, kreni s U-1 i U-2”)**
- [x] U-1: `overrides/union_projects.yaml` (30 projekata, 9 nacrtanih, svaki nenacrtani s razlogom), `union.py`,
  `build.py` (provjera točaka, `union.json`, izvor „eu” u atribuciji), `publish.py` (`unionProjects`), `cli.py`
  (`--union-projects`), testovi (20), fixture `union_sample.yaml` za e2e.
- [x] U-2: `data/unionProjects.ts` (zod; adresa akta samo https jer je poveznica), sloj `union` (isprekidana crta u
  vlastitoj boji, prsten za skladište), tooltip na prelazak i dodir („shematski … ne trasa”), red u legendi (broj
  nacrtanih od svih, poveznica na akt), napomena uz prekidač, izvor „eu” (hr/en). Bez `unionProjects` u
  `current.json` sloj nema prekidač (`unpublished`). Testovi: vitest 1149 prolazi; `e2e/union.spec.ts` se izvodi u CI-ju
  (lokalno nema preglednika Playwrighta ni tippecanoea).
  Odstupanje od plana: nema kartice s detaljima ni odabira projekta (nije u pločicama, nema što otvoriti); tooltip je
  naslovljen nazivom „poznat kao” kad postoji, pa službeni naziv tada ne piše; poveznica na akt je u legendi, ne uz
  svaki projekt. Projekt je zadnji u redu na prelasku i dodiru: krajnje točke su trafostanice i elektrane karte, koje
  zadržavaju svoj tooltip i klik. Detalji po projektu idu uz U-3 ako se radi.
- [x] U-0 (vlasnik 2026-12-24: „da, potvrdi popis EU projekata i pripremi PR”): akt je Delegirana uredba (EU) 2026/764 od
  1. 12. 2025., SL L, 2026/764, 9. 4. 2026. EUR-Lex je sada čitljiv. Svih 30 stavki uspoređeno s prilogom: 28 istih, dvije
  tiskarske razlike ispravljene (2.5.7 Bekescsaba, 2.15 „Lienz, Malta and Obersielach”); nijedan elektroenergetski projekt
  u opsegu ne nedostaje, oznake PCI/PMI točne. Izvan opsega ostaju vodik, CO2 i plin (npr. 14.2 pametna plinska mreža HR–SI).
- [x] `--union-projects ../overrides/union_projects.yaml` u `osm-build.yml` i `osm-scheduled.yml`, s testom
- [ ] probna izgradnja, spajanje i provjera sloja nakon objave
- [x] Krajnje točke izvan deset zemalja (vlasnik 2026-12-24: „da, dodaj tih pet projekata u #267”): ucrtani 2.1.4, 2.5.1,
  2.5.7, 2.20 i 2.26, sada 14 od 30. Bez crte ostaju 2.17 (nova trafostanica u Tesprotiji) i 1.35 (Annaba, Marsa Dhib):
  nije nađen izvor s položajem.
- [ ] U-3: plan u odjeljku „Stranica „Planirani projekti” (U-3)”.

## Ručni osm-build: drugi pokušaj preuzimanja na novom runneru, i D-4 — PLAN 2026-12-09 (vlasnik: „može, kreni s osm-build i D-4”)

**Nalaz (mjereno na logovima):**
- Tri pada `osm-build` 9. 12.: runneri 3.42.157.123/.136/.145, Geofabrik odbija IPv4 za 0,7 s (curl exit 7), IPv6
  nema puta; jutarnji uspjeh istog dana s 51.8.153.120 (HTTP 200). Isto kao L-082: ovisi o runneru, ne o kodu.
- **D-4 (osm-scheduled 7. 12.):** `download` na 3.41.210.132 odbijen; `download-again` na 172.208.62.173 prošao
  (HTTP 200) i preuzimao HR–ME oko 1,3 MB/s, počeo Italiju (2,26 GB) u 13:17 i u 13:59 ga je zaustavio
  `timeout-minutes: 60`. Nije bilo vrtnje ponavljanja: ograničenje je premalo za spor runner. Cijelo preuzimanje je
  ~4,4 GB (IT 2,26, AT 0,82); trajalo je 12 min (9. 12.), 21 min (30. 11.), a pri 1,3 MB/s treba ~60 min.

**Pristup**
1. `osm-build.yml` dobiva strukturu `osm-scheduled.yml`: posao `download` (dijagnostika, `continue-on-error`,
   izlaz `ok`), `download-again` na novom runneru kad prvi ne uspije, a `build` uzima izvatke iz cachea ovog
   pokretanja (`osm-raw-${{ github.run_id }}`, `fail-on-cache-miss`) i sam ne ide na Geofabrik. Zemlje iz unosa
   `countries` idu u oba preuzimanja.
2. `timeout-minutes` za oba posla preuzimanja 60 → 120 u oba radna toka (D-4).
3. `test_workflow_rules.py`: test „drugi pokušaj na drugom runneru” parametriziran za oba radna toka (posao gradnje
   `update` odnosno `build`), plus provjera da je ograničenje preuzimanja ≥ 120 min.

**Alternativa (odbijena za sada):** zajednički `workflow_call` tok za preuzimanje, bez dupliciranja ~40 redaka
YAML-a. Mijenja `osm-scheduled` (i pravila o prekidaču rasporeda u testovima) tik pred ponedjeljak, a ne može se
isprobati na grani bez objave; kopija s testom koji drži oba toka istima je manji rizik. Prisilni IPv4: isključen
(L-082, L-087, L-113).

**Rizici:** cache od ~4,4 GB po pokretanju (GitHub limit 10 GB po repozitoriju, stari unosi se brišu); ručni build na
grani pokreće se bez objave.

**Provjera:** pytest (`test_workflow_rules`), actionlint ako je dostupan; ručni `osm-build` na grani **bez objave**
(`publish=false`) mora proći preuzimanje (ili drugi pokušaj) i build.

## Faza V — vidljivost i prvi dojam (SEO, GEO, UX) — PLAN 2026-12-11 (vlasnik: „sagledaj SEO i GEO … pa frontend i UX”; „kad stigne UX, piši plan”; potvrđeno 2026-12-11: „može, pushaj i kreni s V-1”)

**Izvor:** tri pregleda živog `gridatlas.eu` 11. 12. (samo čitanje): tehnički SEO (puzanje bez JS-a, svih 8 642
URL-ova iz sitemapa), GEO (AI tražilice) i brzi UX prolaz (Claude in Chrome, desktop i 500 px; 390 px nije išlo).
Tehnička osnova je zdrava (canonical, hreflang, 308/404, sitemap, robots za AI botove, `llms.txt`, `index.md`, API,
„Kako citirati”), pa se ne dira. Problem je **sadržaj**: brojke miješaju pogon i plan, a AI ih citira doslovno.
Provjereno u kodu prije pisanja (L-106): `web/index.html:9` i `copy.ts:246` („još sedam zemalja”), `copy.ts:494`
(lead „svi statusi”), `copy.ts:363` (`${kind} ${name}` → „Elektrana Sunčana elektrana”), `tradePages.ts:841`
(poveznica na proizvodnju bez provjere), `search.ts:197` (samo „počinje s” / „sadrži”), `MapView.tsx:640` (`flyTo`
bez `padding`), indeks pretrage već nosi `expansion` (`search.ts:56`).

**Cilj:** (1) nijedna statična stranica ne daje planiranu snagu kao da je u pogonu; (2) sitne greške koje tražilice
citiraju (broj zemalja, 404, ponovljena imenica) nestanu; (3) novi posjetitelj karte ne vidi crni pravokutnik i vidi
ono što je odabrao.

### V-1 Sitni popravci (jedan PR, mali)
- Opis početne: „još sedam” → „devet” u `web/index.html:9`, `copy.ts:246`, EN `copy.ts:579`; test da broj u opisu
  odgovara `SCOPE_COUNTRIES` (da se ne ponovi kod sljedećeg proširenja, L-100).
- `tradePages.ts:841`: poveznica na `/proizvodnja/<zemlja>/` samo ako je ta stranica izgrađena (kao `hasTradePage`);
  danas AL → 404 (HR i EN).
- `asset.description` / `assetTitle`: bez prefiksa vrste kad ga ime već sadrži („Sunčana elektrana X”, „TE X”).
- Feed `<author>`: „Energetska karta – suradnici” → GridAtlas.
- `Organization` JSON-LD: `sameAs` (javni GitHub repo), `logo`, `alternateName`; `Dataset`: `temporalCoverage`
  (site, zemlje, `/gradovi/`) i `spatialCoverage` na `/gradovi/` postojećim pomoćnikom.
- Karta: `aria-label` platna na jeziku sučelja (MapLibre `locale`); udaljenosti iznad 1 km u km („1,1 km”).

### V-2 Pogon odvojen od plana na statičnim stranicama (glavni posao)
- **Prvi korak (izviđanje, prije koda):** pročitati odakle tematske stranice (`/zemlja/<cc>/<vrsta>/`), stranica
  zemlje i `/najvece-elektrane/` uzimaju broj, zbroj i „najveći”, i nose li ti zapisi status. Ako ne nose, dodati ga
  u ulaz builda (ne u tekst). Nalaz upisati ovdje prije nastavka.
- Lead: „U pogonu: N, X GW (stanje <datum builda>)”, zaseban red „u izgradnji: …, planirano: …”; „Najveći objekt”
  samo iz pogona; tablica dobiva stupac **Status** (i godinu gdje postoji) kako je 16-B3 tražio (kvačica u `:2053`
  bila je preuranjena; zapisati lekciju).
- Stranica zemlje i tematska stranica moraju dati **isti** broj za pogon (danas HR vjetar 44 / 1,1 GW naspram
  41 / 2,19 GW); test koji to uspoređuje na fixture podacima.
- `/najvece-elektrane/`: zadano samo pogon; u izgradnji i planirano u drugoj tablici; bez dvostrukih zapisa (Paks,
  Sardinia South 1); EN stranica s latiničnim imenom gdje postoji (`name:en`/`name:latn`, inače transliteracija).
- Stranice objekata koji nisu u pogonu: status na početku naslova i opisa („Planirano: …”, „U izgradnji: …”).
- Krško i slični parovi (OSM u pogonu + GEM proširenje): operativni zapis dobiva hrvatsko/englesko ime i
  `alternateName` iz Wikidate; obje stranice se međusobno povežu („elektrana u pogonu” ↔ „planirano proširenje”).

#### V-2 nalaz izviđanja (2026-12-12, kod na `main` f063f70, podaci živog builda 20261209T064145Z)
- **Odakle brojke.** Stranica zemlje (`countryPage`, `countryPages.ts:79`) sve uzima iz `stats.json` kroz
  `summarize`: snaga u pogonu i broj u pogonu su točni, ali stupac „Elektrane” u tablici (`:173`, `row.plants`)
  broji sve statuse. Tematska stranica (`hubPage`, `:417`) i `/najvece-elektrane/` (`largestPage`, `:495`) broje,
  zbrajaju i rangiraju **sve** zapise indeksa pretrage, bez obzira na status. Jedino `topPlants.ts:77` već
  filtrira pogon, i to preko `site.records`.
- **Status u indeksu nema.** `products.py:97` piše `|<status>` samo za proširenja (`expansion_of`), pa `toHit`
  (`search.ts:106`) za običan planirani zapis ne zna da je planiran. Status imaju NDJSON preuzimanja
  (`records.ts:18`). Prerender ih već skida cijele (`prerender.ts:152`), ali parsira samo zapise koji dobivaju
  vlastitu stranicu (≥ 10 MW).
- **Na živim podacima.** U indeksu je 5 814 elektrana: 5 275 u pogonu, 486 planiranih, 53 u izgradnji. Svaki zapis
  indeksa ima status u NDJSON-u (0 nedostaje).
  - HR vjetar, stats: u pogonu 31 (28 s imenom) / 1 100,6 MW, u izgradnji 1 / 45 MW, planirano 12 / 1 049,1 MW.
    Stranica zemlje daje 1,1 GW, a tablica „44 elektrane”. Tematska stranica daje 41 / 2,19 GW (pogon i plan
    zbrojeni). Isti problem u stupcu: 44 su svi statusi, 41 su svi statusi s imenom.
  - `/najvece-elektrane/`: od 100 redaka 59 je planiranih i 4 u izgradnji. Prvih 14 su sve planirani/u gradnji
    (HyMed 3,2 GW …); prvi pogon je TE Nikola Tesla A tek iza njih.
  - Dvostruki zapisi u planu nisu samo Paks: talijanski offshore vjetar dolazi i iz EMODneta i iz GEM-a
    (`emodnet:windfarms/242` „Sardinia South 1” ↔ `gem:L100000920411:planned` „Sardinia South 1 wind farm”, isto
    Puglia A, Odra Energia, Bluwind Pozzallo …; razmak do ~60 km). To je spajanje izvora u pipelineu (L-105), ne
    V-2. Paks (`Paksi Atomerőmű` u pogonu + `Paks nuclear power plant` proširenje u gradnji) se s podjelom
    tablica sam rješava, jer zapisi završe u različitim tablicama.
- **Odluka (Elegant Way): status iz `records`, bez promjene pipelinea ni formata indeksa.** `loadRecords` parsira
  sve elektrane indeksa, ne samo one koje dobivaju vlastitu stranicu. NDJSON se ionako skida cijeli; prerender radi
  samo u deployu, pa se klijentski paket ne mijenja. Zapis bez statusa je greška builda, kao i danas za
  `MAX_BROKEN_SHARE`, a ne tihi „u pogonu”.
  - Alternativa: puni status u `detail` indeksa (+4,6 KB sirovo). Odbačeno za V-2, jer stari klijent treće polje
    čita kao „proširenje”: dva deploya trebaju zajednički redoslijed, a statične stranice to ne trebaju. Za
    rangiranje pretrage o tome odlučuje V-3 (pogon ispred plana), uz novo, četvrto polje.
- **Broj na tematskoj stranici = broj na stranici zemlje.** Lead i pločice dolaze iz istog `summarize`
  (HubKey za elektrane = tehnologija). Tablica imena ostaje iz indeksa i dobiva stupac Status, uz rečenicu
  „N bez imena nije na popisu” kad se broj razlikuje. Test na fixture podacima uspoređuje dvije stranice.
- **16-B3 kvačica (`todo.md:2053`)** bila je preuranjena: stupac Status nije ni postojao. To je lekcija.

#### V-2 koraci
- [x] a) `loadRecords` čita sve elektrane indeksa (`prerender.ts`). `checkPlantStatuses` zaustavlja build kad
      elektrani nedostaje status, `statusOf` je pomoćnik. Na živom buildu 20261209T064145Z provjera prolazi.
      Bez zapisa (testovi samo s indeksom) nijedna stranica ne tvrdi da išta radi.
- [x] b) Stranica zemlje: stupac „Elektrane u pogonu” (`operatingPlants`), i u tablici i u grafu. `summarize`
      zna i gradnju i plan posebno (`constructionPlants/Mw`, `plannedPlants/Mw`). `addBucket`/`emptyTotal` dijele
      `stats.ts` i `plantGrid.ts`.
- [x] c) Tematska stranica elektrana: lead, opis i pločice iz `summarize` (isto kao stranica zemlje); „Najveća u
      pogonu” i rang-trake samo iz pogona. Tablica „U pogonu” i zasebna tablica „U izgradnji i planirano” sa
      stupcem Status. Rečenica o elektranama bez imena (živo HR vjetar: 28 od 31). JSON-LD samo pogon.
      Testovi: ista brojka kao stranica zemlje; tema u kojoj ništa ne radi (AL reverzibilne); stanje bez zapisa.
      Živo HR vjetar: zemlja 1,1 GW / 31 = tema 31 / 1,1 GW (prije 41 / 2,19 GW).
- [x] d) `/najvece-elektrane/`: 100 u pogonu + 50 najvećih projekata sa statusom; JSON-LD samo pogon. HR opis sad
      nabraja svih deset zemalja (nedostajali su AL i XK). `llms.txt` redak usklađen.
      **Izvan V-2:** EN imena latinicom. NDJSON nema `name:en`/`name:latn` (polja: id, name, status, …), pa je to
      promjena pipelinea. Ćirilična imena (TE Nikola Tesla A, HE Đerdap I) ostaju kako ih daje OSM.
- [x] e) Stranica objekta koji ne radi: „Ime (planirano): …” u naslovu, „Planirano: …” na početku opisa (proširenje
      to već kaže svojom oznakom), `status` u JSON-LD-u i u API-ju objekta. Status ide iza imena, a ne ispred,
      jer `assetTitle` već koristi dvotočku iza imena.
- [x] f) Parovi pogon ↔ proširenje iz `expansionOf` (svih 33, ne samo Krško): obje stranice se međusobno vežu
      (živo: Jedrska elektrarna Krško ↔ Nuklearna elektrana Krško (planirano proširenje)).
      **Izvan V-2:** `alternateName` iz Wikidate; zapis nosi samo Q-oznaku, ne imena.
- Pregled prije PR-a (2026-12-12): datum builda izbačen iz leada i opisa tematske stranice. Ulazi u `pageHash`,
  pa bi se `lastmod` svih tematskih stranica elektrana pomicao svaki tjedan (i išao na IndexNow). Datum podataka
  već stoji u podnožju („verzija podataka”), a test čuva hash kad se mijenja samo dan builda. Poveznica s
  stranice zemlje na temu sada kaže „(31 u pogonu)”, kao i tematska stranica, a ne „(41)”.
  Jednokratno: `lastmod` se pomiče stranicama s novim tekstom (sve teme elektrana, ~540 objekata koji ne
  rade, oni s poveznicom na proširenje).
- Zabilježeno, nije V-2: slika karte na temi i zemlji crta planirane elektrane kao obične točke (HR vjetar:
  Lički Medvjed 425 MW kao velika točka). Zasebna oznaka za projekte ide uz V-3 ili kasnije.
- Lokalno: `report.test.ts` povremeno pada na 5 s timeoutu pod punim opterećenjem (7 na čistom `main`, 3–6 s
  V-2). Isto stanje kao prije, ne dira V-2; u CI-ju prolazi.
- [ ] Zasebna odluka, nije V-2: EMODnet ↔ GEM dvostruki offshore zapisi (pipeline, L-105: prvo izmjeriti parove).

### V-3 Karta: prvi dojam i odabir (jedan PR)
- Pokazatelj „Učitavanje karte…” preko karte dok je `data-map-status=loading` (danas crno > 10 s na hladnom učitavanju).
- `flyTo` s `padding` = visina donjeg lista na mobitelu / širina panela na desktopu (odabrano je danas ispod lista).
- Pretraga: početak bilo koje riječi računa se kao „počinje s”; pogon ispred plana; izjednačenje po snazi; status
  kao vidljiva oznaka, ne u podnaslovu (danas „Krško” daje planirano proširenje ispred elektrane u pogonu).
- Padajući popis pretrage iznad ručke panela (`Header.module.css:3`, z-index 3 naspram ručke).
- Kartica dobrodošlice: jedan gumb „Prikaži elektrane” (zadani sloj ostaje samo vodovi, odluka Faze 33).
- Mobitel: fotografija u listu najviše ~120 px, ključne brojke iznad pregiba.

#### V-3 pristup (izviđanje 2026-12-12, `main` ff347a6)
- **a) Učitavanje.** `MapView.tsx:949` ima `status` = `loading` dok stil nije miran. Taj status je `loading` i kod
  svake promjene podloge, pa pokazatelj stoji samo do **prvog** `ready`. Unutar kontejnera karte je
  `role="status"` s postojećim tekstom `mapLoading` („Učitavanje karte…”), pa je dio istog regiona.
- **b) Odabir izvan pokrova: `flyTo` s `offset`, ne s `padding`.** `padding` u MapLibreu ostaje zapamćen i nakon
  leta. Onda bi svaki kasniji let bio pomaknut (priče, `goToCountry`), a `v` u adresi bi se mijenjao.
  - Odabir se postavlja prije nego što je panel nacrtan (`App.tsx:251`), pa se pokrov mjeri u sljedećem okviru
    (`requestAnimationFrame`).
  - Elementi koji pokrivaju kartu nose `data-map-cover` (panel detalja, bočni panel i list na mobitelu). Čista
    funkcija od njihovih pravokutnika izračuna vidljivi dio karte, a `offset` je razlika njegova središta i
    središta karte. Primjenjuje se na sva tri mjesta: `onPick`, `onLocate` i `flyToSelected`.
  - Nema konstanti rasporeda u JS-u. Alternativa (širine iz CSS-a prepisane u JS) je odbačena: dva izvora istine
    u dva jezika.
  - **Izvan V-3:** prvo otvaranje s poveznice „Prikaži na karti” (`sel` + `v`) ostaje centrirano na objekt.
    Pomak bi promijenio `v` koji je stranica objekta upravo poslala.
- **c) Pretraga.**
  - Status u indeksu dolazi kao **četvrto polje** retka elektrane, samo kad elektrana nije u pogonu:
    `tech|cap||planned`. Proširenja ostaju kakva jesu, s `tech|cap|<status>`.
  - Stari klijent čita samo tri polja, pa novi podaci ne mijenjaju ništa. Novi klijent na starim podacima ne zna
    status, pa ne prikazuje oznaku i rangira kao danas. Deploy weba i podataka može ići bilo kojim redom.
  - Pipeline: `products.py:97` + pytest. Podaci stižu sa sljedećim OSM buildom.
  - Rang: (1) ime ili neka njegova riječ počinje upitom, (2) ime ga sadrži. Unutar razine: pogon ispred projekata,
    pa veća snaga ili napon, pa redoslijed indeksa. Prve dvije razine iz plana su spojene, jer bi inače planirani
    „Krško nuclear power plant” (počinje upitom) i dalje bio ispred elektrane u pogonu „Jedrska elektrarna
    Krško”. Početci riječi računaju se jednom, u `prepareIndex`. Sve se sortira prije `slice(limit)`.
  - Test na stvarnim parovima iz živog indeksa: Krško, Paks („Paksi Atomerőmű” i „Paks nuclear power plant”).
  - Status je vidljiva oznaka (značka) u retku rezultata, a ne dio podnaslova.
- **d) Padajući popis** iznad otvorenog lista: na mobitelu su listovi `z-index: 4` (`App.module.css:363`), a
  zaglavlje `3`. Zaglavlje (i s njim popis) ide na `5`; ne prekriva listove jer je iznad njih.
- **e) Dobrodošlica:** gumb „Prikaži elektrane” uključuje sloj elektrana i zatvara karticu. Zadani sloj ostaje
  samo vodovi (Faza 33).
- **f) Mobitel:** fotografija u panelu ima najviše 120 px (`object-fit: cover`), pa brojke dolaze iznad pregiba.
- **a)** Pokazatelj nestaje i na putu greške. Ne blokira kartu (`pointer-events: none`). Značenje
  `data-map-status` ostaje isto, jer e2e čeka `ready`.
- **e)** Provjeriti crta li se sloj elektrana na zadanoj razini zuma.
- **d)** Zaglavlje se diže samo dok je popis otvoren (`:has([aria-expanded="true"])`), da se ne sudari s
  `EnergyView` (5) i `Screens` (4).
- **Provjera:**
  - vitest (pretraga, pokrov, dobrodošlica); pytest i `mypy src tests scripts` za indeks; e2e (prije toga
    pretražiti `web/e2e/` za redoslijed pretrage i karticu dobrodošlice, L-107).
  - Karta na 390 i 1280 px kroz chrome-devtools (`emulate`): hladno učitavanje, „Krško” u pretrazi, odabir s
    otvorenim listom.

### V-4 Klijentski paket bez SEO koda
- `PATHS` i male zajedničke konstante u list-modul bez uvoza; komponente (`App.tsx:50`, `Header.tsx:15`,
  `Welcome.tsx:5`, `CapacityBar.tsx`, `SolarBar.tsx`) i `reports/compare.ts` ne povlače graditelje stranica.
  Mjeriti veličinu `main-*.js` prije i poslije (danas ~262 KB gzip, od toga ~177 KB izvora iz `src/seo`).
- **Mjerenje 2026-12-12 (main @ 129006e, `vite build --sourcemap`, bajtovi po izvoru iz mape):** pretpostavka ne
  stoji. `main-*.js` je 876 KB / 273 KB gzip, a iz `src/seo` u njemu ostaje **~10 KB izvornog koda**:
  `capacityCopy.ts` 6 KB (tekst koji paneli stvarno prikazuju), `site.ts` 2 KB (`PATHS`), `license.ts` 1 KB, ostalo
  ~0. Graditelji stranica se već izbacuju (tree-shaking). „~177 KB” je bila veličina `sourcesContent` datoteka
  koje mapa navodi (188 KB), ne kod koji se šalje. Premještanje `PATHS` ne bi smanjilo paket.
- Najveći dijelovi `main`: `react-dom`, `src/panels` 127 KB, `src/i18n` 114 KB (oba jezika: `en.ts` 19 KB gzip,
  `hr.ts` 21 KB gzip; `map/layers.ts` uvozi oba), `src/data` 57 KB. Karta (`MapView-*.js`, 304 KB gzip) je zaseban
  komad. Jedina stvarna ušteda u ovom smjeru: drugi jezik učitati tek na zahtjev (~19–21 KB gzip, ~7 % `main`),
  uz asinkronu promjenu jezika: zasebna odluka.

### Kasnije, svako traži zasebnu odluku
- Stranice interkonektora po paru granica (vodovi: ime, kV, sustavi, status; NTC tek uz ENTSO-E/JAO token) i
  `/zemlja/hr/interkonektori/` iz 16-B3.
- „10 najvećih u pogonu” na stranici svake zemlje (danas `/en/country/ba/` ne imenuje nijednu elektranu).
- 2–3 naslova-pitanja s odgovorom iz podataka na tematskim stranicama.
- Tanke stranice objekata (~60 jedinstvenih riječi): obogatiti (godina, operator, priključni vod) ili izbaciti
  najslabije iz sitemapa — tek nakon pogleda u Search Console.
- Legenda: red statusa sa stvarnim oznakama (puno = pogon, prazno = plan) i razdvojene boje plin/nafta/lignit/geo.
- Detalji odmah iz pogotka pretrage dok se pločica učitava (danas ~5 s „Učitavanje detalja”).
- Stabilne poveznice za preuzimanje (`latest/` na vlastitoj domeni bucketa umjesto `r2.dev/builds/<id>`) — infra.
- `llms.txt`: jedan sažetak (spec), odjeljak „Ključne brojke” (pogon po zemlji, s datumom).
- Zasebne OG slike po zemlji.

### Na vlasniku (ne može se iz koda)
- Bing Webmaster Tools (hrani ChatGPT i Copilot; nema traga provjere osim moguće DNS) i Search Console → „Pages”
  (koliko stranica objekata je „Crawled – currently not indexed”).

**Alternative razmotrene:** izbaciti planirane zapise sa stranica (odbačeno: legitimna informacija, dovoljna je
oznaka statusa); promijeniti zadane slojeve karte (odbačeno: odluka Faze 33, umjesto toga gumb u dobrodošlici).

**Rizici:** promjena naslova ~7 000 stranica mijenja `lastmod` i šalje ih kroz IndexNow odjednom (ispod 10 000,
prihvatljivo, ali jednokratno); e2e i `web_fixture.py` čitaju iste podatke (L-103, L-107) — fixture dobiva zapise
sa statusom; Krško: OSM i GEM zapis moraju ostati dva objekta (L-105), samo se povežu.

**Provjera:** `npm run check` + jedinični testovi za lead (pogon/plan), jednakost brojki zemlja↔tema, rangiranje
pretrage (Krško), broj zemalja u opisu, poveznicu AL; e2e `seo.spec.ts`; nakon objave ručno na živom:
`/zemlja/hr/vjetroelektrane/`, `/zemlja/hr/`, `/en/largest-power-plants/`, `/en/asset/gem-L100000500165-planned/`,
`/uvoz-izvoz/al/`, pretraga „Krško” na 500 px.

**Redoslijed:** V-1 → V-2 → V-3 → V-4 (V-1 i V-3 su neovisni i mogu paralelno).
- [x] V-1 sitni popravci (2026-12-11): opis početne iz `SCOPE_COUNT_WORD` („Hrvatske i regije, deset zemalja”) +
  test da `index.html` kaže isto; `hasGenerationPage` u `energyPages.ts`, poveznica s uvoza/izvoza samo na izgrađenu
  stranicu (test na svim poveznicama); `kindAndName` u opisu objekta; autor feeda GridAtlas; `publisher` s
  `alternateName`, `sameAs` (repo), `logo`; `temporalCoverage` (dan builda) na Datasetu stranice i zemalja, godine
  inventara + `spatialCoverage` na `/gradovi/`; `aria-label` platna karte kroz `labelControls`; `i18n.distance`
  („1,1 km”) u panelu detalja. Statične stranice već pišu km, nisu dirane (ne mijenjaju `lastmod`).
- [x] V-2 izviđanje izvora brojki (nalaz ovdje)
- [x] V-2 pogon/plan na statičnim stranicama (2026-12-12, koraci a–f iznad)
- [x] V-3 karta (PR #106, spojen 2026-12-12): (a) napomena „Učitavanje karte…” do prvog `ready` (`data-map-loading`, ne prekriva
  kartu); (b) `cover.ts` → `offset` iz `data-map-cover` panela, u svakom `api.flyTo` (pretraga, primjer promjene,
  odabrani objekt, „prikaži zemlju”); cilj prati panel koji raste (`ResizeObserver`, pomak ≥ 24 px) dok
  čitatelj ne pomakne kartu (`movestart` s `originalEvent`: povlačenje, kotačić, dodir, tipkovnica, gumbi +/−),
  ne krene sljedeći let ili se panel ne zatvori; (c) četvrto polje statusa u indeksu (`products.py`), `project` u `toHit`,
  rang: točno ime → početak riječi → sadrži, pogon ispred projekata, veće ispred manjeg; oznaka statusa uz ime;
  (d) zaglavlje `z-index: 6` dok je popis otvoren; (e) gumb „Prikaži elektrane” na dobrodošlici; (f) fotografija
  na mobitelu 120 px. Status u pretrazi vrijedi tek od prvog OSM builda nakon spajanja (indeks se gradi u
  pipelineu); do tada ga znaju samo proširenja.
- [x] V-4 zatvoren bez koda (2026-12-12, odluka vlasnika): SEO kod je u paketu ~10 KB, premještanje `PATHS` ne
  donosi uštedu; drugi jezik na zahtjev (~7 % `main`) se ne radi, dobitak je premali za asinkronu promjenu jezika.
- [x] Bljesak teksta bez skripti pri učitavanju (2026-12-12, prijava vlasnika, PR #110, spojen 2026-12-12):
  `.no-script` skriven pod `@media (scripting: enabled)` u `tokens.css` (L-114). Provjereno na produkcijskom
  buildu s zadržanim `main-*.js`: sa skriptama skriven, bez skripti vidljiv (e2e „without JavaScript” ga čita).
- [x] CI pouzdanost (2026-12-12, PR #108, spojen): provjera deploya nakon podataka traži commit
  s `--first-parent` (od 9. 12. odbijeno 17 runova, L-112) + test koji naredbu izvodi na povijesti s merge
  commitom; dva sunčana e2e testa (kuća s baterijom, strana i nagib krova) `test.slow()`: 13–55 s prema granici
  od 45 s na svim granama, vrijeme odlazi na snimke zaslona uz softverski WebGL. #101 (MapLibre 6.21) nije uzrok:
  lokalno main i #101 jednako (bez crtanja u mirovanju, snimka ~1 s).

### Izbornik vođenih priča (2026-12-13)
- [x] Kartica dobrodošlice otvara izbornik svih pet priča (ikona, broj koraka, procjena trajanja, sažetak, oznaka
  za animiranu priču; priča s rutom onemogućena kad build nema `routes`). `StoryPicker.tsx` + test, commit
  a19f529, Prettier dad6c57 (L-115). Objavljeno na gridatlas.eu (web run 49143384770).
- [x] Dorade (PR #111, 2026-12-13): Escape zatvara izbornik; izbornik i panel detalja ne smiju stajati u istom mjestu
  istodobno (L-031); oznaka „animirano” bez velikih slova (Dizajn sustav, L-057).
- Izvan opsega: fotografije po priči, deep linkovi `/prica/<ključ>`, „ostale priče” na kraju priče, nove priče.

### D-5 Preuzimanje s Geofabrika koje ne stane u 120 min (nalaz 2026-12-13, plan, čeka vlasnika)
- Nalaz (ručni run 49143262390): veza radi (IPv4 HTTP 200, IPv6 nema puta, kao L-082), ali brzina je ~0,7 MB/s.
  Za 4 h od 17:54 do 19:53 stiglo je 9 od 10 izvadaka (Italija 2,26 GB za 53 min); posao je prekinut na granici od
  120 min, 36 s nakon Albanije, prije Kosova. Prvi ručni run (49133824402) otkazao sam ja nakon ~1,5 h (L-116).
- Dvije rupe: (1) timeout posla otkazuje posao, pa `download-again` (uvjet bez `always()`) i `update` budu
  preskočeni: drugi pokušaj radi samo kad korak padne, ne kad zastane; (2) cache se sprema samo nakon uspjeha,
  pa se sve preuzeto izgubi, a drugi pokušaj kreće ispočetka (svi md5 se mijenjaju svaki dan).
- Prijedlog: korak Download dobiva vlastiti `timeout-minutes` (npr. 100) uz postojeći `continue-on-error`
  (→ `ok=false` → `download-again`); preuzeti izvadci spremaju se i nakon neuspjeha (`if: always()`, zaseban ključ),
  pa `download-again` preskače gotove datoteke po md5 i nastavlja. Ne mijenja se protokol (L-113).
- Provjera: `test_workflow_rules.py` dobiva pravilo za oba uvjeta; cijeli `pytest` s `PYTHONUTF8=1` (L-095);
  nakon spajanja pročitati sljedeći zakazani run (L-099).

### Edukacija: reverzibilna hidroelektrana (2026-12-13, vlasnik: „napiši tekst o reverzibilnoj”)
- [x] Odjeljak „Reverzibilna hidroelektrana: baterija od vode” na `/edukacija/` i `/en/learn/`, iza puta plina: pet
  rečenica (dva bazena, pumpanje, turbina, gubici, RHE Velebit), izvori HEP Proizvodnja (276 / 240 MW, 430 GWh,
  1984., Razovac i Štikada) i EIA (79 % povrata, 2019.); dva gumba na kartu (`t=pumped_storage`: Velebit na z10 i
  cijela regija). Test drži iste brojke u oba jezika (mutacijom provjereno da pada).
- Napomena: karta za Velebit pokazuje 240 MW (snaga iz OSM/GEM zapisa), tekst navodi HEP-ovih 276 MW u
  proizvodnji i 240 MW u pumpanju.
- Izvan opsega: video (Higgsfield konektor ovdje samo čita), pojam u pojmovniku (mijenja broj u `story.spec.ts`).

### D-5 napravljeno (2026-12-13, vlasnik: „pripremi D-5”) — PR, čeka spajanje
- [x] `osm-scheduled.yml` i `osm-build.yml`: korak preuzimanja u `download` ima `timeout-minutes: 100` (posao 120), pa
  spor download završi kao neuspio korak (`ok=false` → `download-again`), a ne kao otkazan posao. Kad korak ne uspije,
  preuzeto se sprema pod `osm-raw-partial-<run>` (uvjet `outcome != 'success'`, ne ovisi o tome označi li GitHub istek kao failure ili cancelled); `download-again` vraća baš taj cache (inače najnoviji `osm-raw-`) i
  preskače gotove zemlje po md5 (`download_region` zapisuje stanje atomski nakon svake zemlje). Protokol nepromijenjen.
- [x] `test_workflow_rules.py`: rok koraka ≥ 10 min kraći od posla, dva spremanja s uvjetima, vraćanje djelomičnog
  cachea u drugom pokušaju; mutacijom provjereno (bez roka test pada). Pipeline: ruff, format, `mypy src tests scripts`,
  pytest s `PYTHONUTF8=1` (samo dva poznata `test_tiles`).
- [x] Nakon spajanja pročitati prvi run koji ide preko drugog pokušaja (L-099): spojeno 2026-12-14 (PR #113), ručni
  run 49299441327. Korak je istekao na 100 min i `download-again` je krenuo, ali spremanje djelomičnog cachea je
  palo (vidi D-6).
- Cijena: neuspio prvi pokušaj sprema još ~4,4 GB cachea (granica repozitorija 10 GB, stariji se brišu po LRU).

### D-6 Djelomični cache nije spremljen: proces preuzimanja živ nakon isteka koraka (PLAN 2026-12-14, vlasnik: „da, napiši plan D-6 i pripremi PR”)
- Nalaz (run 49299441327, prvi s D-5): brzina ~0,5 MB/s (HR 0,63, SI 0,53, HU 0,51, RS 0,60, BA 0,33, ME 0,57 MB/s;
  1,29 GB za 42 min). Korak Download istekao je u 15:20:53 dok je Italija (2,26 GB) stizala; spremanje
  `osm-raw-partial-<run>` palo je s `tar: pipeline/data/raw/italy.osm.pbf.part: file changed as we read it`.
  Uzrok: istek koraka ne zaustavlja program, `energymap` je ugašen tek u čišćenju posla („Terminate orphan
  process”), pa je i dalje pisao `.part` dok ga je tar čitao. `download-again` zato vraća stari cache od 9. 12.
  i preuzima sve iznova (MD5 se mijenja svaki dan).
- Pristup: novi korak „Stop the download the time limit left running” između preuzimanja i djelomičnog spremanja
  (uvjet `steps.fetch.outcome != 'success'`): `pkill -TERM -f 'energymap osm download'`, čeka do 30 s (`pgrep`),
  pa `pkill -KILL`; zatim `rm -f data/raw/*.part`; korak nikad ne pada. Brisanje je nužno: Python na SIGTERM
  završava bez `finally` u `download_region`, pa `.part` ostaje. Putanja cachea (sidro `&raw`) ostaje ista, pa se
  verzija cachea ne mijenja i stari `osm-raw-` se i dalje vraćaju.
- Odbačeno: izuzeće `!pipeline/data/raw/*.part` u putanji cachea (u razgovoru predloženo vlasniku). Alat cachea
  tar-u daje mapu `pipeline/data/raw`, tar sam ulazi u nju, pa izuzeće vjerojatno ne djeluje; uz to mijenja verziju
  cachea. Ručna petlja u Pythonu s vlastitim rokom: veća izmjena za isti učinak.
- Otvoreni rizik (nije dio D-6): drugom pokušaju pri ~0,5 MB/s ostaje ~3,1 GB (IT, AT, AL, XK), oko 100 min, a
  posao `download-again` ima 120 min bez roka koraka; ako ga prekorači, posao se otkaže i ništa se ne sprema.
  Protokol nepromijenjen (L-113).
- Datoteke: `.github/workflows/osm-scheduled.yml`, `.github/workflows/osm-build.yml`,
  `pipeline/tests/test_workflow_rules.py`, `tasks/lessons.md` (L-118).
- Provjera: test drži korak zaustavljanja (uvjet, ne pada, briše `*.part`) između preuzimanja i djelomičnog
  spremanja u oba radna toka; mutacijom provjeriti da pada. Pravi dokaz je ispis sljedećeg runa: spremljen
  `osm-raw-partial-<run>` i „source unchanged, skipping download” za gotove zemlje u `download-again`; ruff, format, mypy, pytest s `PYTHONUTF8=1` (L-095); nakon spajanja
  pročitati prvi run s isteklim korakom (L-099).
- [x] D6-1 izmjena radnih tokova i test: korak u oba radna toka, test (mutacijom provjereno: bez koraka i bez `rm` pada),
  ruff, format, mypy, `test_workflow_rules.py`; skripta nije pokrenuta lokalno (nema Linuxa ni WSL-a), dokaz je sljedeći run
- [x] D6-2 PR #116, CI zelen, spojio vlasnik („spoji #116”, 2026-12-14, f8d30e7).
- Run nakon spajanja (ručni 49349644083, 17:35 UTC, vlasnik: „da, pokreni osm-scheduled sada”): oba runnera
  (3.41.210.132, 3.42.157.129) bez puta do Geofabrika ni preko IPv4 ni IPv6 („Network is unreachable”, L-082);
  prvi pokušaj odustao nakon 8 min, korak zaustavljanja prošao naprazno, djelomični cache spremljen (stari
  izvadci), drugi pokušaj pao isto. Istek usred preuzimanja još nije viđen s D-6: dokaz čeka sljedeći spori run.
  Danas je ranije runner 51.57.160.195 dolazio do Geofabrika (~0,5 MB/s). Izdanje 20261209 ostaje na karti.
- [x] Otvoreno → riješeno u D-7 (#119): `download-again` sad ima 330 min. Bilo: `download-again` nema rok koraka ni treći pokušaj; pri ~0,5 MB/s cijelih 4,4 GB ne stane u 120 min.
- [x] D-6 potvrđeno (dopisano 2026-12-16, vidi ručni run 49397606407 ispod). Prva polovica: zakazani run 49363828562, GitHub ga pokrenuo tek u 18:44 UTC): korak istekao u 20:25 usred
  Italije, korak zaustavljanja ugasio program, `osm-raw-partial-49363828562` spremljen za 19 s bez greške; drugi
  pokušaj vraća baš taj cache. Druga polovica dokaza („source unchanged, skipping download” za šest gotovih
  zemalja u `download-again`) nije viđena: drugi pokušaj dobio je runner 3.41.210.120 bez puta do Geofabrika
  (L-082) i pao u 20:34 prije prve zemlje. Danas su sva tri runnera iz 3.41.x/3.42.x bila odbijena, a 51.57.160.195
  i 20.119.95.45 su prošli; izdanje 20261209 ostaje na karti. Brzina ~0,38 MB/s (HR 0,43, SI 0,36, HU 0,33, RS 0,35 uz jedan ponovni pokušaj,
  BA 0,65, ME 0,57); šest zemalja za 56 min, Italija nije stigla ni za 44 min.
- Druga polovica (ručni run 49397606407, 2026-12-14 21:30 UTC, nakon #119): prvi pokušaj (`download`) vratio je
  `osm-raw-partial-49363828562` i za HR, SI, HU, RS, BA i ME ispisao „source unchanged, skipping download”;
  preuzete su samo IT (2,26 GB za ~57 min, ~0,66 MB/s), AT, AL i XK. `download` je gotov u 22:57, za ~87 min,
  pa `download-again` nije trebao (preskočen), a rok od 300/330 min iz D-7 nije bio na kušnji. `update` je
  objavio build 20261214T231022Z (23:13 UTC); karta na gridatlas.eu: „Karta od 15. 12. 2026.”

### D-7 Preuzimanje koje stane i pri ~0,3 MB/s (PLAN 2026-12-14, vlasnik: „da, napiši plan za Italiju u zasebnom poslu”; vlasnik izabrao A: „da, podigni vremenska ograničenja”)
- Cilj: tjedno osvježenje uspije i pri današnjim brzinama (0,33–0,5 MB/s), a karta ostaje potpuna (svih deset
  zemalja svježih). Vlasnikov prvi prijedlog „izbaciti Italiju” odbačen: gradnja s 9 zemalja briše Italiju iz
  izdanja (pad broja zapisa zaustavlja gradnju, a `allow_drop` bi objavio kartu bez Italije).
- Brojke: ukupno ~4,4 GB; Italija jedna datoteka od 2,26 GB, ostalih devet ~2,1 GB. Nedovršena Italija se ne
  nastavlja (D-6 briše `.part`), nego kreće od nule. Trajanje Italije: 0,5 MB/s ~75 min, 0,38 ~99 min,
  0,33 ~114 min. Svih deset u jednom komadu: 0,5 ~147 min, 0,38 ~193 min, 0,25 ~293 min.
- **A. Podići rokove (preporuka: najjednostavnije).** GitHub dopušta posao na hosted runneru do 6 h (360 min);
  mi smo `download` ograničili na 120 min (D-4) i korak na 100 (D-5). Novo: posao `download` 330 min, korak 300
  (i posao `download-again` 330; korak u njemu bez vlastitog roka, jer nakon njega nema čemu predati preuzeto). Svih 4,4 GB stane i pri ~0,25 MB/s u jednom
  pokušaju; drugi pokušaj ostaje za odbijeni runner (L-082). Prelazak ponoći UTC unutar koraka ne smeta: MD5 svake
  zemlje dohvaća se tik prije njenog preuzimanja.
  - Cijena: run može trajati do ~11 h (dva duga pokušaja) i toliko drži `concurrency` `osm-publish` (ručni
    `osm-build` čeka); minute Actionsa (javni repozitorij: besplatno). Izmjena: nekoliko redaka YAML-a i test.
  - Rizik: ako je Geofabrik ispod ~0,22 MB/s, ni 300 min nije dosta (tada isto pomaže samo B ili čekanje).
- **B. Italija u zasebnom, paralelnom poslu (vlasnikova ideja, ubrzanje).** Matrica `part: [italy, rest]` u
  `download` i `download-again`; svaka noga svoj cache sa SAMO svojim datotekama (`italy` →
  `pipeline/data/raw/italy.*`; `rest` → `pipeline/data/raw/*`, `!pipeline/data/raw/italy.*`,
  `pipeline/data/reference`), ključevi `osm-raw-<part>-<run>` / `osm-raw-partial-<part>-<run>`; `download-again`
  radi uvijek, a noga preskače preuzimanje kad `lookup-only` vraćanje njenog gotovog ključa da `cache-hit == 'true'`
  (ne `cache-matched-key`); `update`/`build` vraća oba cachea i gradi svih deset.
  - Mehanika koju treba riješiti: u `osm-build` s `countries` bez IT noga `italy` nema datoteka, pa nema ni cachea
    i `fail-on-cache-miss` bi oborio gradnju (vraćati samo tražene noge ili zapisati oznaku); svako spremanje i
    vraćanje iste noge mora imati identičan popis putanja (o njemu ovisi verzija cachea) – pravilo u testu.
  - Ne rješava sve: Italija sama pri 0,33 MB/s traje ~114 min, preko roka koraka od 100; prag za prvi pokušaj je
    ~0,38 MB/s. Uz to pretpostavlja da je sporost po runneru: ako je Geofabrik zagušen kod sebe, dvije veze mogu
    dobiti svaka pola. Procjene ~90 min po nozi nisu očekivani ishod dok ih prvi run ne pokaže.
  - Rizici: dva runnera, veća šansa da jednog Geofabrik odbije (L-082); promjena putanja mijenja verziju cachea.
- **A + B:** podići rokove sada, B kasnije samo ako trajanje ili zauzimanje `osm-publish` bude smetalo.
- Ostale odbačene: (c) graditi sa zadnjim dobrim izvatkom Italije kad ne stigne – veća izmjena u gradnji, a u
  cacheu je Italija od 30. 11., starija od objavljene (9. 12.); (d) nastavak prekinute datoteke (HTTP Range) –
  izmjena protokola preuzimanja, L-113 traži izričito odobrenje; (e) svaka zemlja u svom poslu – deset prilika za
  odbijeni runner bez dobitka, jer je Italija sama najduža.
- Ostaje isto: protokol preuzimanja (L-113), MD5 provjera, gradnja, provjera broja zapisa, objava.
- Datoteke (A): `.github/workflows/osm-scheduled.yml`, `.github/workflows/osm-build.yml`,
  `pipeline/tests/test_workflow_rules.py` (rok posla ≤ 360, korak ≥ 10 min kraći od posla, oba pokušaja).
  (B dodatno: matrica, putanje i ključevi po nozi, pravila u testu.)
- Provjera: testovi pravila uz mutacije; ruff, format, mypy, pytest (`PYTHONUTF8=1`, L-095); granica od 6 h
  provjerena 2026-12-14 (docs.github.com/en/actions/reference/limits: „Each job in a workflow can run for up to
  6 hours of execution time”); nakon spajanja pročitati prvi run (L-099, L-118: dokaz je
  ispis, ne YAML).
- [x] D7-1 vlasnik bira A, B ili A + B: A (2026-12-14)
- [x] D7-2 izmjena i testovi: `download` 330 / korak 300, `download-again` 330 u `osm-scheduled.yml` i
  `osm-build.yml`; test: posao 330–360, korak ≥ 300 i ≥ 10 min kraći od posla; mutacije (posao 120, korak 200)
  padaju; ruff, format, mypy, `test_workflow_rules.py`. U istoj grupi `osm-publish` su i `emodnet-update`
  (3. u mjesecu, 02:00 UTC) i ručni `gem-upload`: dugi run ih može zadržati.
- [x] D7-2b PR #119, spojen 2026-12-14 (d45a3d2)
- [x] D7-3 prvi stvarni run i čitanje ispisa (dopisano 2026-12-16): ručni run 49397606407 uspio, build
  20261214T231022Z objavljen; preuzimanje je stalo u ~87 min, pa duži rok nije bio potreban. Pravi ispit roka
  ostaje prvi spori run (zakazani: ponedjeljkom 03:00 UTC, sljedeći 2026-12-21).

### N-1 — Otpornost mreže na shematskoj mreži (PLAN 2026-12-13, vlasnik: „da, kreni s N-1 na shematskoj mreži”)

**Cilj.** Odjeljak na Edukaciji (HR i EN) koji objašnjava pravilo N-1: zašto mreža ne padne kad ispadne jedan vod,
kad nastaje pravi problem i što od toga karta pokazuje, a što radi operator sustava. Sve na **izmišljenoj,
shematskoj mreži**, bez stvarne geografije i bez rangiranja stvarnih vodova i trafostanica (odluka (a) iz odjeljka
„4. Edukacija”).

**Odluke vlasnika uz ovaj plan (2026-12-13):** (a) shematska mreža, ne stvarna; (b) nema izmišljenih indeksa ni
postotaka, samo ono što se na grafu izbroji; (c) bez GNN-a; (d) stvarna OSM topologija se ne koristi.

**Pristup.**
1. `web/src/seo/gridN1.ts`: mala shematska mreža kao podatak (~8 čvorova: 2 elektrane, 4 trafostanice, 2 grada;
   ~10 vodova, imena „Elektrana A”, „Grad 1”…), i čiste funkcije nad grafom: povezanost, koji čvorovi ostaju
   odsječeni, broj neovisnih putova (edge-disjoint, mali max-flow) od elektrana do svakog grada.
2. Četiri scenarija, svaki izračunat iz istog grafa, ne nacrtan rukom: **N** (sve radi), **N-1 vod** (ispadne jedan
   vod, svi gradovi i dalje spojeni, putova manje), **N-1 trafostanica** (ispadne čvor), **iznad N-1** (dva voda
   istodobno, npr. led ili olujni vjetar: jedan grad ostaje odsječen). Test dokazuje da je mreža stvarno N-1 sigurna
   (svaki pojedinačni ispad voda ostavlja sve gradove spojene) i da scenarij „iznad N-1” stvarno odsiječe grad.
3. SVG se crta pri izgradnji (bez JavaScripta, CSP ostaje `'self'`), četiri male sheme jedna uz drugu, ispali vod
   iscrtkan, odsječeni dio prigušen; ispod svake jedna rečenica s izbrojenim (npr. „Grad 2: 2 neovisna puta → 1”).
   Boje iz tokena (Dizajn sustav), tekst u SVG-u i u `<figcaption>` (pristupačnost, tražilice).
4. Šest kartica (`list(…, "facts")`): Što znači N-1? Zašto mreža ne padne kad ispadne jedan vod? Kad nastaje pravi
   problem? Uloga trafostanica i transformatora. Baterije i fleksibilnost uz N-1. Što pokazuje GridAtlas, a što radi
   operator. Definicija pravila iz Uredbe Komisije (EU) 2017/1485 (SO GL), čl. 3; izvor naveden kao kod plina, točan
   tekst provjeriti u izvorniku prije commita (L-098).
5. Napomena uz sheme, doslovno: topološki model izmišljene mreže; nije proračun tokova snage, nije SCADA i ne govori
   koliko bi kućanstava ostalo bez struje.
6. Poveznica na kartu: „Prijenosna mreža na karti” (`l=lines,substations`, 220 kV i više), bez ikakve tvrdnje o
   ranjivosti stvarnih elemenata.

**Alternative.** (i) Interaktivna shema (klik na vod ga isključi): druga skripta na statičnim stranicama; odgođeno
dok se ne vidi statična inačica na previewu, zasebna odluka. (ii) Zasebna podstranica `/edukacija/otpornost-mreze/`:
bolje za SEO, ali nova adresa, sitemap i testovi; za sada odjeljak na postojećoj stranici (YAGNI). (iii) Stvarna mreža
iz OSM-a: odbačeno (sigurnost, CER/NIS2; rupe u topologiji, L-105).

**Datoteke.** `web/src/seo/gridN1.ts` (+ test), `web/src/seo/learnPages.ts` (+ test), po potrebi `seo/style.ts` za
mrežu shema. Pojmovnik se ne dira (broj u `e2e/story.spec.ts`), osim ako vlasnik želi pojam „N-1”.

**Rizici.** Duljina stranice (Edukacija je već duga; odjeljak ide iza „Put struje”, sheme se na mobitelu slažu 2×2);
SVG mora proći CSP i `prerender` hash stila (L-060); e2e koji broji dijelove Edukacije (L-081) — pretražiti `e2e/`
prije slanja.

**Provjera.** vitest (graf: N-1 sigurnost, scenariji, isti brojevi u oba jezika), `npm run check` cijeli nakon `npm ci`
(L-115), e2e na CI-ju, preview na računalu i mobitelu (svijetla i tamna tema), snimka zaslona (L-011).

- [x] N1-1 graf, scenariji i testovi (`web/src/seo/gridN1.ts`: 8 čvorova, 12 vodova; test: N-1 sigurna za svaki pojedinačni ispad voda i elektrane, a izdrži i ispad bilo koje trafostanice (po SO GL iznimni ispad, vidi N1-2); Grad 2: 2 → 1 → 1 → 0 puta; mutacija bez C2-S3 obara 3 testa; 2026-12-13)
- [x] N1-2 SVG sheme i tekst (HR, EN), izvor SO GL (2026-12-13). Odstupanja od plana, namjerno:
  - SO GL pročitan u izvorniku (EUR-Lex HR i EN): čl. 3 t. 14 (kriterij N-1), t. 39 (iznimni ispad: više ispada
    sa zajedničkim uzrokom), t. 54 (običan ispad: jedna grana ili jedno injektiranje); čl. 18(1)(c) rezerve;
    čl. 33(2)(b) vremenski uvjeti; čl. 72(1) analize godinu/tjedan/dan unaprijed i tijekom dana.
  - Zato treća shema nije označena „N-1”: ispad cijele trafostanice je po definiciji iznimni ispad; tekst to kaže
    i dodaje da ga ova mreža ipak izdrži. Kriterij traži i granice opterećenja; napomena kaže da sheme to ne računaju.
  - Na mobitelu sheme idu jedna ispod druge (jedan stupac, 290 px), ne 2×2: u 2×2 bi bile premalene.
  - „2 neovisna puta”, ne „2 puta” (čitalo bi se kao „dvaput”). Kartice su pitanja, da se u Markdownu ne stapaju.
  - Odjeljak ide odmah iza „Put struje”; vodi na kartu `l=lines,substations&kv=380+,220-379`.
  - Provjereno lokalno (fixture podaci): računalo i 375 px, bez vodoravnog pomicanja.
  - Tamna tema (2026-12-14, na gridatlas.eu s tamnim varijablama postavljenim kroz CSSOM, snimka zaslona): sve
    četiri sheme čitljive; kontrast natpisa 8,1:1 (elektrana) i 6,1:1 (grad), crta 5,2:1, iscrtkanog voda 4,3:1,
    trafostanice 9,0:1 prema pozadini. Sitnica: na ugašenom Gradu 2 (prozirnost 0,3) broj „2” se gotovo ne vidi;
    namjerno je blijed, a opis ispod sheme to kaže riječima. Nije mijenjano.
  - Sukob s PR #112 (oba dodaju polja u `LearnCopy` i odjeljak u `learnPages.ts`): rješiti pri rebaseu.
- [x] Pojam „Pravilo N-1” / „The N-1 rule” u pojmovniku (vlasnik 2026-12-13: „da, dodaj N-1 u pojmovnik”), iza
  „Operator prijenosnog sustava”; definicija po SO GL čl. 3 t. 14. `e2e/story.spec.ts`: 21 → 22 sklopivih unosa
  (stari komentar „fourteen … five” bio je zastario: 15 pojmova i 7 pitanja).
- [x] N1-3 preview i odobrenje vlasnika (2026-12-14, vlasnik: „može, idemo dalje, dobro je”; spajanje PR #114 na vlasniku, nakon #112)

### Edukacija: baterijski spremnici (PLAN 2026-12-14, vlasnik izabrao temu: „Baterijski spremnici”)

**Cilj.** Odjeljak na Edukaciji (HR i EN) „Baterijski spremnici u šest rečenica”: što je baterija uz mrežu, čemu
služi (rezerve snage, pomicanje viškova sunca), koliko energije vrati, koliko dugo može davati snagu i po čemu se
razlikuje od reverzibilne hidroelektrane. Nastavak na odjeljke o reverzibilnoj (PR #112) i N-1 (PR #114).

**Pristup.**
1. Šest rečenica kao kartice (`list(…, "facts")`), svaka tvrdnja s izvorom koji je pročitan u izvorniku (L-098).
   Već provjereno (2026-12-14): EIA, Today in Energy 46756: u SAD-u 2019. baterije su vratile prosječno 82 %
   uložene energije, reverzibilne 79 %; prosječno trajanje baterija 46 min (2015.) → 1,5 h (2019.); reverzibilne
   rade s otprilike dvostruko većim faktorom iskorištenja. Ostalo tek treba pronaći i pročitati:
   - uloga u rezervama: SO GL (EU 2017/1485), definicija FCR-a i tko je smije davati (tehnološki neutralno);
   - stvarni baterijski spremnik u Hrvatskoj ili regiji iz izvora operatora/vlasnika (snaga MW, energija MWh,
     godina); ako se ne nađe pouzdan izvor, rečenica o primjeru se ne piše.
2. Razlika snage (MW) i energije (MWh) kod baterije, vezana na postojeći odjeljak „Snaga i energija”.
3. Kartica koja otvara kartu s tehnologijom „Baterije” (`l=lines,plants`, `t=battery`), s poštenim tekstom o tome
   koliko ih je na karti (prije pisanja izbrojiti u aktualnom izdanju; tekst bez broja ako se mijenja s izdanjem).
4. Mjesto: iza odjeljka o reverzibilnoj hidroelektrani (nakon spajanja #112), inače iza „Sunčana energija”.

**Alternative.** (i) Dio odjeljka o reverzibilnoj: kraće, ali miješa dvije teme. (ii) Shema ili graf punjenja i
pražnjenja kroz dan: bez stvarnih podataka bila bi izmišljena krivulja (CLAUDE.md), odbačeno dok nema izvora po
satima. (iii) Video: nije potreban, tekst i karta su dovoljni.

**Datoteke.** `web/src/seo/learnPages.ts` (+ test). Pojmovnik se ne dira, osim ako vlasnik želi pojam.

**Rizici.** Sukob s #112 i #114 u `learnPages.ts` i `tasks/todo.md` (rade se nakon njih ili se rebaseaju); izvor
za regionalni primjer možda ne postoji ili je samo novinski; brojke iz SAD-a moraju biti označene kao američke.

**Provjera.** vitest (iste brojke u oba jezika, poveznica na kartu s `battery`, vanjske poveznice samo na izvore),
cijeli `npm run check` nakon `npm ci` (L-115), e2e na CI-ju, preview, snimka zaslona (L-011).

- [x] B-1 izvori (SO GL FCR, regionalni primjer) pročitani i zapisani (2026-12-14):
  - **SO GL (EU 2017/1485)**, EUR-Lex, pročitano u izvorniku: čl. 3 t. 6 FCR = rezerve djelatne snage za
    zadržavanje frekvencije nakon neravnoteže; čl. 154(7)(c) u kontinentalnoj Europi pun FCR najkasnije za
    30 sekundi (pri odstupanju ≥ 200 mHz); čl. 156(9) jedinice s ograničenim spremnikom energije moraju pun FCR
    moći davati barem 15 minuta, a operator smije odrediti razdoblje od 15 do 30 minuta. Da je baterija takva
    jedinica, zaključak je naš (Uredba ne spominje baterije), pa tekst kaže „poput baterija”.
  - **EIA, Today in Energy 46756** (već provjereno): SAD 2019., baterije 82 %, reverzibilne 79 %; prosječno
    trajanje baterija 46 min (2015.) → 1,5 h (2019.).
  - **Šibenik**: FZOEU (javno tijelo), 9. 10. 2025., https://www.fzoeu.hr/en/contract-signed-for-a-60m-eur-investment-for-60-mw-battery-energy-storage-in-sibenik/10352:
    60 MW i 120 MWh, kod tvornice IMPOL-TLM u Šibeniku, IE-Energy; usluge uravnoteženja, HOPS-u „alat za
    uravnoteženje mreže”. ESS News, 9. 11. 2026., https://www.ess-news.com/2026/11/09/croatias-first-large-scale-standalone-60-mw-bess-goes-live/:
    svečano otvoren 4. 11. 2026., 110 kV, prva faza 10 MW / 20 MWh u radu od siječnja 2026., aFRR (sekundarna
    rezerva) za HOPS po ugovoru od rujna 2026. Napomena: iznosi potpore u izvorima se ne slažu (19,8 / 16,5 mil. €),
    pa se ne navode. 120 MWh / 60 MW = dva sata punom snagom (veza na „Snaga i energija”).
  - **Karta (izdanje 20261209T064145Z)**: u cijeloj regiji samo 25 baterija (IT 11, AT 7, HU 6, HR 1); jedina
    hrvatska je OSM `way/1476831252` u Zagrebu, bez snage. **Šibenske baterije nema na karti.** Tekst kartice to
    mora reći pošteno (baterije su na karti tek djelomično, iz OSM-a i GEM-a); broj se ne piše jer se mijenja s
    izdanjem. Ispravak izvora (OSM) nije dio ovog zadatka.
- [x] B-2 tekst (HR, EN), kartica karte, testovi (2026-12-14): odjeljak iza „Sunčana energija” (#112 još nije spojen; nakon njega može ići iza reverzibilne); 6 rečenica, 4 izvora, kartica `l=lines,plants&t=battery`; test istih brojki u oba jezika, mutacija (EN 82 → 83) obara test; snimka zaslona pročitana uz tekst (L-117).
- [x] B-3 preview i odobrenje vlasnika (2026-12-14: odobreno spajanjem, vlasnik: „napravi spajanja”; PR #115 spojen)
- [x] Odjeljak premješten iza reverzibilne hidroelektrane (2026-12-14, vlasnik: „da, premjesti baterije i provjeri
  tamnu temu”), kako plan B-1 (točka 4) kaže nakon spajanja #112: prvo voda kao baterija, pa baterije. Test drži
  mjesto i redoslijed vanjskih izvora.

### Priča „Kad ispadne vod” (DIZAJN 2026-12-14, vlasnik: „da, nova priča Kad ispadne vod”; čeka odobrenje teksta)
- Namjera: N-1 s edukacijske stranice ispričati na stvarnoj karti: kako je stvarna mreža građena da izdrži jedan
  ispad, i stvaran događaj u regiji koji pokazuje granicu pravila (21. 6. 2024.). Za čitatelja koji je pročitao
  sheme N-1 ili dolazi ravno na kartu.
- Ciljevi: šesta vođena priča u izborniku i na `/edukacija/`; N-1 odjeljak dobiva gumb na priču i izvor ENTSO-E.
  Ne-ciljevi: simulacija ispada na karti (nemamo tokove snage), isticanje pojedinih vodova po id-u (priče pokazuju
  mjesta, ne objekte). Anti-cilj: senzacionalizam ili okrivljavanje operatora; samo ono što izvještaj kaže.
- Pristupi: (1) nova priča (izabrano); (2) korak u postojećoj priči: N-1 postaje usputna rečenica; (3) samo gumbi
  s edukacije na mjesta: nije priča.
- Izvori: ENTSO-E, završni izvještaj ICS Investigation Expert Panela o incidentu 21. 6. 2024. (24./25. 2. 2025.,
  entsoe.eu i PDF entso-e_incident_report_240621_250225_02.pdf); slijed (12:09, 12:22, 12:24, obnova < 3 h)
  prema sažetku izvještaja (Balkan Green Energy News); Dalmacija: Dnevnik.hr, HRT, N1 (21. 6. 2024.). Prije
  objave pročitati izvještaj u izvorniku (PDF prevelik za alat: preuzeti u scratchpad i izvući tekst; pypdf nije
  dopušten, probati `pdftotext` ili čitanje stranica) i potvrditi svaku brojku i ime voda.
- Podaci karte (izdanje 20261209): trafostanice „400kV Podgorica 2” (19.200, 42.457) i „Ribarevine S/S”
  (19.740, 42.990) postoje; kod Korçë su trafostanice OST-a; Kardia je u Grčkoj, izvan karte (vod se vidi do
  granice ili ne: provjeriti na karti).
- Koraci (nacrt HR; EN isti smisao; ključ `kad-ispadne-vod`):
  1. Regija, vodovi + trafostanice, istaknuto 400 kV. „Mreža je pletivo, ne lanac.” — Istaknuti su vodovi od
     400 kilovolta. Spojeni su u petlje, pa do većine velikih trafostanica vodi više od jednog puta: kad jedan vod
     ispadne, struja sama krene ostalima. To je pravilo N-1.
  2. Okolica Zagreba, vodovi + trafostanice. „Više putova do grada.” — Oko Zagreba se vodovi skupljaju u
     trafostanice povezane s više strana. Operator unaprijed provjerava da ispad bilo kojeg od njih ne preoptereti
     ostale ni ne ostavi grad bez struje (Uredba 2017/1485, čl. 72, kao u odjeljku N-1).
  3. Crna Gora (Podgorica – Ribarevine), istaknuto 400 kV. „21. lipnja 2024., 12:09” — Na sjeveru Crne Gore ispada
     vod od 400 kV Ribarevine – Podgorica: raslinje ispod njega izazvalo je kratki spoj. Drugi vodovi preuzimaju
     teret i nijedan nije preopterećen: mreža drži, kako N-1 i predviđa.
  4. Albanija uz grčku granicu (Korçë), istaknuto 400 kV. „12:22: drugi vod” — Trinaest minuta kasnije, opet zbog
     raslinja, ispada vod od 400 kV Zemblak – Kardia između Albanije i Grčke. Sada nedostaju dva voda, a napon na
     jugoistoku naglo pada.
  5. Jugoistok (ME, BA, AL, Dalmacija). „12:24: mrak” — Zaštita odspaja vod za vodom i taj se dio mreže odvaja od
     ostatka Europe. Bez struje ostaju Crna Gora, BiH, gotovo cijela Albanija i gotovo cijela Dalmacija; mreža od
     400 kV obnovljena je za manje od tri sata.
  6. Regija. „N-1 štiti od jednog ispada, ne od dva” — Istraga ENTSO-E našla je tri uzroka: raslinje preblizu
     vodovima, operatore koji nisu vidjeli susjedne mreže u stvarnom vremenu i premalo mjera za održanje napona.
     Preporuke su redovito orezivanje, zajednički pogled na mrežu i zajednička pravila za napon.
- Izmjene: `stories/keys.ts` (novi ključ), `stories/stories.ts` (priča), ikona u `StoryPicker.tsx` i
  `learnPages.ts` (`STORY_ICONS`), testovi koji broje priče (`StoryPicker.test.tsx` „pet”, e2e ako broji),
  `learnPages.ts` N-1 odjeljak: gumb „Pogledaj kao priču” (`?story=kad-ispadne-vod`) i izvor ENTSO-E uz EUR-Lex,
  test vanjskih poveznica.
- Prepušteno izvedbi: točni pogledi (središte, zoom) uz snimku zaslona svakog koraka; ikona (lucide, npr. `Unplug`);
  procjena trajanja u izborniku računa se kao i za ostale.
- Provjera: testovi priča (ključevi, oba jezika, broj koraka), lint, tsc, Prettier, cijeli vitest; e2e na CI-ju;
  snimka svakog koraka na previewu i tekst čitan uz sliku (L-117); svaka brojka iz izvještaja u izvorniku.
- [x] S1 odobrenje teksta koraka (vlasnik, 2026-12-14: „da, odobravam tekst, kreni”)
- [x] S2 izvještaj ENTSO-E pročitan u izvorniku (PDF 16 MB, `pdftotext`): vremena su CEST; prvi ispad
  12:09:16 (Ribarevine – Podgorica 2, 400 kV, raslinje), drugi 12:21:30 / 12:21:33 (Zemblak – Kardia, 400 kV,
  raslinje), kaskada od 12:24; „grid was fully N-1 secure until the tripping of 400kV OHL Ribarevine – Podgorica 2”
  i „from 12:09:16 CEST, the grid was no longer N-1 secure”, što proračuni u stvarnom vremenu nisu pokazali
  (područja vidljivosti operatora, 12 min premalo za ručnu analizu); obnova: prva radnja 12:33, opterećenje svih
  TSO-ova vraćeno oko 16 h. Ispravci odobrenog teksta (vlasnik potvrdio 2026-12-14: „da, potvrđujem ispravke”): korak 3 „mreža drži, ali više
  nije spremna za sljedeći ispad”; korak 4 „12:21”, „dvanaest minuta”; korak 5 „vraćena do oko 16 sati” umjesto
  „400 kV za manje od tri sata” (to izvještaj ne kaže) i „velik dio Crne Gore, BiH i Albanije” (izvještaj: djelomičan
  raspad); korak 6 uzrok prema izvještaju (N-1 sigurna do 12:09, ne poslije, nije viđeno).
- [x] S3 priča (`kad-ispadne-vod`, 6 koraka), ikona `Unplug` u izborniku i na stranici, N-1 odjeljak: gumb na
  priču i izvor ENTSO-E uz EUR-Lex; testovi (vremena, mjesta koraka 3 i 4, istaknuto 400 kV, gumb, izvor, šest
  priča u izborniku); mutacije (12:22, pogrešno mjesto) padaju; tsc, eslint, Prettier, vitest za `src/stories`,
  `src/seo`, `src/panels/StoryPicker`, `src/state`. PR i CI slijede.
- [x] S4 snimke koraka i odobrenje vlasnika (zaključeno 2026-12-16): priča je objavljena; snimke koraka 3–5 na
  produkciji, mobitel i računalo, odobrene uz oznake ispada (#120, #124), okvir kamere (#126, #128) i prsten (#129).

#### Oznake ispada u priči — GOTOVO 2026-12-15 (#120, #124; plan 2026-12-14) (vlasnik: „Kako malo drugačije označiti vodove koji su u kvaru …”; izabrao A: „može a”)
- Namjera: u koracima 3–5 čitatelj odmah vidi gdje je i kada vod ispao; sad je vod u kvaru samo jedan od
  istaknutih vodova od 400 kV.
- Pristupi: (A) oznaka na mjestu kvara: crveni prsten koji pulsira i kratak natpis (izabrano); (B) shematska
  isprekidana crta između trafostanica: ravna crta uz pravu trasu zbunjuje; (C) pravi vod iz podataka po id-u:
  krhko (id se mijenja s buildom, vodovi nemaju imena, grčki dio Zemblak – Kardia nije u podacima) i protiv
  pravila „mjesta, ne objekti”.
- Model: `StoryStep.marks?: readonly StoryMark[]`, `StoryMark = { lng, lat, label: Text, past?: true }`. Oznaka je
  mjesto (koordinata), ne objekt: ostaje točna i kad se podaci promijene.
- Mjesta (izvještaj ENTSO-E, pogl. 6.2 i 6.3): Zemblak – Kardia: raspon stupova 257–258 na albanskom tlu, kvar „at
  19.2% of the line” od Zemblaka: točka na trasi voda iz izdanja 20261209 na ~19 % od Zemblaka. Ribarevine –
  Podgorica 2: raspon 174–175, bez koordinata u izvještaju: točka na sredini trase voda iz izdanja. Natpis ne tvrdi
  točan stup („Ispad 12:09” / „Tripped 12:09”); komentar u kodu navodi izvor i da je mjesto Ribarevine približno.
  Koordinate se jednom izvuku iz `lines.ndjson.gz` (400 kV vod između tih trafostanica) i upišu kao konstante.
- Koraci: 3: [12:09]; 4: [12:09 `past`, 12:21]; 5: [12:09 `past`, 12:21 `past`]; 1, 2, 6 bez oznaka. `past`: prigušen
  prsten bez pulsiranja, natpis ostaje (ispadi se zbrajaju).
- Crtanje: novi prazan GeoJSON izvor `story-marks` i slojevi iznad vodova (prsten, jezgra, natpis; boja iz `palette`,
  crvena čitljiva u svijetloj i tamnoj temi); `MapApi.showMarks(features | null)`; čista funkcija
  `marksToFeatures(marks, lang)`; pulsiranje kroz `requestAnimationFrame` (čista funkcija vremena kao
  `selectionPulse.ts`, ponavlja se dok je korak otvoren); uz `prefers-reduced-motion` mirno. Izlaz iz priče ili
  korak bez oznaka: izvor prazan.
- Izmjene: `stories/stories.ts` (tip, oznake koraka 3–5), `stories/marks.ts` (+test), `map/layers.ts`,
  `map/sources.ts`, `map/palette.ts`, `map/MapView.tsx` (`showMarks`, pulsiranje), `app/App.tsx` (prosljeđuje oznake
  koraka i jezik), `stories/stories.test.ts`, `map/style.test.ts`.
- Rizici: natpis prekriva naziv trafostanice (pomak natpisa, provjera na snimci); korak 5 (zoom 6.3) mora imati obje
  oznake u kadru (provjera na previewu, inače pomak pogleda); mobitel: panel priče ne smije prekriti oznaku.
- Provjera: testovi (oznake samo u koracima 3–5; vremena u natpisima jednaka vremenima u naslovima; oznaka 3 unutar
  okvira Podgorica 2 – Ribarevine, oznaka 4 u Albaniji blizu Zemblaka; `past` u koracima 4–5; `marksToFeatures` za oba
  jezika i prazan popis; slojevi postoje i izvor je prazan bez priče); mutacije; tsc, eslint, Prettier, vitest; snimke
  koraka 3–5 u svijetloj i tamnoj temi i na mobitelu na previewu PR-a #120 (isti PR).
- [x] M1 plan odobren (vlasnik, 2026-12-15: „da, kreni s oznakama ispada”)
- [x] M2 koordinate iz izdanja 20261209: Podgorica 2 – Ribarevine je `osm:way/1256006069` (84,6 km), oznaka na
  polovici trase (19.408, 42.750); Zemblak – Kardia je `osm:way/666594586` (94,6 km, AL+GR): 19,2 % trase pada
  ~0,5 km u Grčkoj (Natural Earth), a izvještaj kaže albansko tlo, pa je oznaka na trasi ~3 km unutar Albanije
  (21.000, 40.602). Odstupanje od plana: pogled koraka 5 pomaknut na (18.5, 42.3, zoom 6.2), da oznaka kod
  Zemblaka ne stoji na rubu; prošla oznaka 12:09 u koraku 4 je izvan kadra (namjerno, kadar je kod Zemblaka).
  Testovi: broj oznaka po koraku, vremena u natpisima, `past`, mjesta, trenutne oznake u kadru 600×500 px;
  mutacije (oznaka u Grčkoj, prva oznaka bez `past` u koraku 4) padaju.
- [x] M3 izvor `energymap-story-marks` u stilu (diff ga nosi), slojevi prsten / točka / natpis (natpis samo uz
  fontove podloge), boja `fault` (svijetla #D0021B, tamna #FF3B3B) u bijelom obrubu da se odvoji od crvenih vodova
  400 kV; pulsiranje `markPulse` (1,6 s) kroz `requestAnimationFrame`, `data-mark-pulse` na karti, uz smanjeno
  kretanje mirno; testovi stila (prazan izvor, slojevi iznad vodova, prsten samo oko trenutne, valjan stil u obje
  teme). tsc, eslint, Prettier, vitest (`src/stories`, `map`, `seo`, `panels`, `state`, `app`: 809 prošlo).
- [x] M3b pregled s dva agenta (vlasnik: „napravi provjeru s agentima kad završi”). Nađeno i popravljeno:
  (1) pulsiranje kroz `setPaintProperty` u svakom kadru sprječavalo je `idle` karte dok je korak otvoren (L-119):
  prsten je sad HTML marker s CSS animacijom (`.markRing`, `prefers-reduced-motion` mirno), stil se ne mijenja;
  odstupanje od plana: nema `MapApi.showMarks` ni rAF petlje, oznake idu kroz izvor u stilu, pulsira samo HTML;
  (2) prošle oznake na snimci koraka 5 jedva su se vidjele: sad imaju miran prsten u stilu (kako je plan i rekao),
  točka 0,8; (3) test redoslijeda slojeva gleda zadnji sloj vodova i sva tri sloja oznaka ispod svjetla priče;
  (4) e2e `story.spec.ts`: prsten 12:09 → 12:21 → nijedan → nazad → zatvaranje, karta `ready` dok prsten radi,
  smanjeno kretanje bez animacije; (5) komentar u `stories.ts` navodi izvještaj s poveznicom, OSM vodove i Natural
  Earth. Otvoreno za vlasnika: oznaka 12:09 stoji na polovici voda (izvještaj ne daje mjesto) — dodati
  „približno” u natpis? Preview: natpisi se na previewu ne vide jer preview nema detaljnu podlogu (bez fontova);
  snimka na mobitelu nije uspjela (Chrome se zamrzavao i na produkciji pri promjeni veličine prozora).
- [x] M3c natpis prve oznake „Ispad 12:09 (približno)” / „Tripped 12:09 (approx.)” (vlasnik 2026-12-15: „da,
  dodaj približno”): izvještaj daje raspon stupova, ne mjesto; druga oznaka (12:21) ostaje bez, njezino mjesto
  izvještaj daje. Test u `stories.test.ts` i e2e natpis prstena.
- [x] M4a snimke na produkciji (Playwright, 2026-12-15): oznake na mjestu u koracima 3–5, karta `ready` u svakom,
  natpisi se crtaju (prava podloga). Nađeno: „Ispad 12:09 (približno)” lomio se u dva retka i ležao preko
  „MONTENEGRO” / „Podgorica”. Popravak (vlasnik: „da, popravi natpise oznaka ispada”): `text-max-width` 30
  (jedan redak) i `text-ignore-placement: false` (natpis i dalje uvijek nacrtan, a nazivi podloge, koji se
  postavljaju poslije jer su ispod, sklanjaju se). Provjereno podmetanjem izmjene na produkciji: jedan redak,
  „MONTENEGRO” se skloni; test u `style.test.ts`.
- [x] M4 odobrenje vlasnika (2026-12-15: „odobravam oznake”), popravak natpisa spojen u #124.

## Gumb „Vođene priče” na karti — GOTOVO 2026-12-15 (#122) (vlasnik: „vođene priče da budu stalno istaknute dok ne stisne X na njih? Kako to staviti na mobitelu kad je mal ekran?”; „da, napiši plan za gumb Vođene priče”; čeka potvrdu)
- Zašto: priče se sad otvaraju samo iz kartice dobrodošlice (nestaje nakon prvog korištenja karte; na mobitelu je
  uopće nema, `display: none` ispod 720 px) i s `/edukacija/`. Na samoj karti ništa ne kaže da postoje.
- Cilj: mali gumb na karti „Vođene priče · 6” (broj priča koje ovo izdanje može pustiti) s ×; klik otvara izbornik
  priča (`StoryPicker`, isti kao iz dobrodošlice); × ga skriva zauvijek u tom pregledniku.
  Ne-ciljevi: novi izbornik ili popis priča u gumbu; nagovaranje (nema pulsiranja ni skočnog prozora).
  Anti-cilj: gumb koji prekriva kartu, legendu ili trake na mobitelu.
- Pristupi: (A) gumb na karti s × (izabrano, vlasnik); (B) stalna stavka „Priče” u gornjem izborniku: na mobitelu
  završi u izborniku; (C) točkica na „Edukaciji”: ne vodi ravno na priče.
- Položaj:
  - računalo i tablet (> 720 px): prvi u stupcu `.dock` (dolje lijevo, desno od bočne ploče, iznad trake s
    datumom), pa se slaže s trakama uživo/plina umjesto da ih prekriva; pilula: ikona `Route`, „Vođene priče · 6”, ×.
  - mobitel (≤ 720 px): `.dock` je ondje ispod karte, pa gumb lebdi nad kartom dolje desno, iznad atribucije
    (`bottom: calc(var(--map-chrome) + 8px)`, kao legenda u ugrađenom prikazu); okrugla ikona s natpisom „Priče”,
    visina 40 px; × zasebna mala tipka uz nju, dodirna površina 44 px. Isti komponent, mjesto bira
    `useMediaQuery("(max-width: 720px)")` (već se koristi u App.tsx).
- Kad se ne prikazuje: priča traje ili je izbornik priča otvoren; odabran objekt (detalji); otvoren list legende
  na mobitelu; na mobitelu dok su trake (`.dock`) otvorene; uvodni let; ugrađeni prikaz; kartica dobrodošlice je
  na ekranu (ondje je već ulaz u priče); stranica nije karta; nijedna priča ne može se pustiti.
  Pravilo kao čista funkcija `storyChipShown(stanje): boolean` s testom za svaki uvjet.
- Pamćenje: `localStorage` ključ `gridatlas-stories-chip` = `closed`, čita se i piše u `try` kao `Welcome.tsx`
  (bez spremišta: gumb se vrati sljedeći put). Priča odgledana do kraja ne skriva gumb.
- Tekstovi (i18n hr/en): `storiesChip` „Vođene priče” / „Guided stories”, `storiesChipShort` „Priče” / „Stories”,
  `storiesChipClose` „Sakrij vođene priče” / „Hide guided stories” (aria-label ×). Broj: `{n}` uz natpis.
- Izmjene: `panels/StoriesChip.tsx` + `.module.css` + test, `app/App.tsx` (mjesto, uvjeti, otvaranje izbornika),
  `app/App.module.css` (položaj na mobitelu), `i18n/hr.ts`, `i18n/en.ts`, `e2e/story.spec.ts`.
- Rizici: tamna tema i kontrast; na mobitelu gumb uz atribuciju i gumbe za zum (zum je gore desno, nema sudara);
  zbijanje `.dock` stupca kad su otvorene dvije trake (na računalu gumb ostaje mali, jedan redak).
- Provjera: jedinični testovi (`storyChipShown` za svaki uvjet; klik otvara izbornik; × skriva i zapisuje ključ;
  zapisan ključ: nema gumba; broj priča bez ruta kad izdanje nema rute); e2e na računalu i mobitelu: gumb
  vidljiv nakon zatvaranja dobrodošlice, otvara izbornik, × ga skriva i ostaje skriven nakon ponovnog učitavanja;
  tsc, eslint, Prettier, vitest; snimke na previewu (svijetla, tamna, mobitel 390 px).
- Zaseban PR nakon #120 (oba diraju `App.tsx`).
- [x] C1 plan odobren (vlasnik 2026-12-15: „da, kreni s gumbom Vođene priče”)
- [x] C2 `panels/storiesChipRule.ts` (`storyChipShown`, `playableStories`, pamćenje × u `localStorage`
  `gridatlas-stories-chip`), `panels/StoriesChip.tsx` + CSS, tekstovi hr/en; testovi: svaki uvjet na oba ekrana,
  broj priča bez ruta, spremište bez pristupa; klik otvara, × skriva, kratki natpis na mobitelu. Datoteka pravila
  nije `storiesChip.ts`: Windows ne razlikuje velika i mala slova pa se `./StoriesChip` miješao s njom.
- [x] C3 App.tsx: na računalu prvi u `.dock`; na mobitelu iz trake bez visine između karte i `.dock`
  (`.chipAnchor`), pa lebdi nad donjim desnim kutom karte iznad atribucije gdje god karta završava (odstupanje
  od plana: `bottom` od dna `.main` pao bi na trake ispod karte). Uvjeti: zatvoren, ugrađeno, uvod, priča ili
  izbornik, odabir, nijedna priča; na računalu kartica dobrodošlice; na mobitelu list postavki ili legende i
  otvorene (nesložene) trake. Usput nađeno: izbornik priča stajao je u `.welcome` koji je na mobitelu
  `display: none`, pa se ondje ne bi otvorio; sad je u `.details` (na mobitelu donji list, na računalu se
  pomiče). Usput ispravljeno: dobrodošlica je govorila „Pet kratkih obilazaka”, priča je šest. e2e
  `story.spec.ts` (računalo i mobitel): gumb nakon dobrodošlice / odmah na mobitelu unutar karte iznad
  atribucije, otvara izbornik, nema ga dok priča traje, vraća se, × ga skriva i nakon ponovnog učitavanja.
  Lokalno: tsc, eslint, Prettier, vitest (`app`, `panels`, `i18n`, `stories`: 341 prošlo); e2e lokalno nije
  pouzdan (poslužitelj za testove nije se stigao pokrenuti u 180 s), pa ga provjerava CI.
- [x] C4 snimke na produkciji nakon objave (#122, 5448398), Playwright jer se Chrome zamrzavao pri sužavanju prozora:
  računalo 1440 px svijetla i tamna (gumb dolje lijevo iznad trake s datumom, ne dira legendu ni ploču), mobitel
  390 px svijetla i tamna (gumb dolje desno iznad mjerila i atribucije, 42 px), izbornik na mobitelu kao donji
  list; odabir priče zatvara izbornik i otvara karticu priče. Vlasnik 2026-12-15: „da, odobravam izgled gumba”.

## Obje oznake ispada na ekranu i na mobitelu (PLAN 2026-12-15, vlasnik: „da, napiši plan za 5. korak na mobitelu”; odobreno: „da, kreni s okvirom kamere za oznake”) — GOTOVO 2026-12-15 (#126)
- Što je primijećeno (snimke na produkciji 2026-12-15, mobitel 390 px): u 5. koraku priče „Kad ispadne vod”
  („12:24: mrak”) vidi se samo oznaka 12:09; 12:21 kod Zembláka je izvan ekrana. Na računalu se vide obje.
- Uzrok: korak ima stalan pogled (`SOUTH_EAST`: 18.5, 42.3, zoom 6.2) i `travelTo` ne gleda ni širinu karte ni
  ploče preko nje. 12:21 je ~260 px istočno od sredine pri zoomu 6.2, a mobitel ima ~195 px do ruba; kartica
  priče (donji list, `data-map-cover`) uz to skriva donji dio karte. Test u `stories.test.ts` provjerava
  oznake u karti od 600 × 500 px, pa mobitel ne pokriva.
- Namjera: u svakom koraku s oznakama čitatelj vidi oznake koje korak opisuje, na bilo kojem ekranu, u dijelu
  karte koji ploče ne skrivaju. Na računalu, gdje već stanu, ništa se ne mijenja.
- Pristupi:
  - (A, predlažem) kamera koja uokviri oznake: kad korak ima oznake, `travelTo` ostaje na sredini koraka, ali
    smanji zoom koliko treba da sve oznake koje se moraju vidjeti stanu u slobodni dio karte s rubom za natpis,
    i pomakne cilj u sredinu slobodnog dijela kao što to već radi `flyTo` (`coverOffset`). Zoom se nikad ne
    povećava iznad zoma koraka. Radi za sve sadašnje i buduće korake s oznakama, bez brojeva po ekranu.
  - (B) drugi pogled za uske ekrane (npr. `mobileView` u koraku): jednostavno, ali brojevi pisani rukom za jednu
    širinu; 360 px ili vodoravan mobitel opet bi mogli rezati, a svaki novi korak traži dva pogleda.
  - (C) samo spustiti zoom koraka 5 (npr. 5.6) za sve: računalo bi dobilo nepotrebno udaljenu kartu, a kartica
    na mobitelu i dalje skriva dno.
- Koje se oznake moraju vidjeti: one koje nisu `past`; ako su sve `past` (5. korak), sve. To je isto pravilo
  koje sad provjerava test od 600 × 500 px (u 4. koraku 12:09 smije biti izvan ekrana).
- Datoteke:
  - novo `web/src/stories/frame.ts`: čista funkcija
    `fitZoom(view: View, marks: readonly StoryMark[], free: { halfWidth: number; halfHeight: number }): number`
    — Web Mercator (svijet 512 px pri zoomu 0), rub za prsten i natpis (vodoravno pola najdužeg natpisa,
    procjena ~90 px; okomito ~40 px jer je natpis ispod oznake), vraća `min(view.zoom, potreban zoom)`;
    i `marksToShow(marks)` (pravilo iznad). Test `frame.test.ts`: 5. korak na 390 × ~420 px slobodnog dijela
    daje zoom < 6.2 i obje oznake unutar; isti korak na 1440 px ostaje 6.2; korak bez oznaka ne mijenja zoom;
    slobodni dio manji od ruba ne daje NaN ni negativan zoom (donja granica, npr. zoom koraka − 2).
  - `web/src/map/MapView.tsx`: `travelTo` prima i oznake koraka (neobavezno); u `requestAnimationFrame` izmjeri
    kartu i `[data-map-cover]` (kao `flyTo`), izračuna slobodni dio iz `coverOffset` i zoom iz `fitZoom`, leti
    s `offset`. Bez oznaka ponaša se točno kao sad (povratak na pogled prije priče, ostale priče).
  - `web/src/map/cover.ts`: uz pomak vraća i veličinu slobodnog dijela (nova funkcija `freeArea`, `coverOffset`
    ostaje kakav je da `flyTo` ne dira).
  - `web/src/app/App.tsx`: poziv `travelTo(..., step.marks)`.
  - `web/src/stories/stories.test.ts`: uz provjeru 600 × 500 dodati provjeru na mobitelu (390 px, slobodna visina
    kakvu ostavlja kartica) preko `fitZoom`.
- Rizici: kartica priče na mobitelu mijenja visinu s tekstom koraka; mjeri se u sljedećem okviru, kad je nova
  kartica već iscrtana (isto kao `flyTo`). Natpis širi od procjene mogao bi se malo odrezati na rubu; procjena
  se uzima za najduži natpis („Ispad 12:09 (približno)”). Pod smanjenim pokretima MapLibre skače, kao i sad.
- Provjera: tsc, eslint, Prettier, vitest (`stories`, `map`); e2e postojeći testovi priče moraju proći bez
  izmjena; snimke na previewu/produkciji Playwrightom: mobitel 390 px i 360 px, koraci 3–5, obje teme, i
  računalo 1440 px (zoom 5. koraka neizmijenjen).
- [x] P1 plan odobren (vlasnik 2026-12-15: „da, kreni s okvirom kamere za oznake”)
- [x] P2 `map/frame.ts` (ne `stories/frame.ts`: čista geometrija karte, bez znanja o pričama): `fitZoom`,
  `MARK_MARGIN` (88 px sa strane, 20 iznad, 44 ispod), `MAX_ZOOM_OUT` 2 (i `centerFor`, uklonjen u ispravku ispod); `stories/marks.ts`
  `marksInView`; `map/cover.ts` `freeArea` (`coverOffset` sad iz nje, ponašanje isto). Testovi: računalo
  ostaje na 6,2, mobitel ide van točno koliko treba, rub za natpis ispod, nema oznaka / oznaka u sredini,
  premalo mjesta daje granicu; u `stories.test.ts` svaki korak s oznakama na
  360 × 340 px stane bez udaranja u granicu.
- [x] P3 `travelTo(lng, lat, zoom, tilt, keep)`: s oznakama mjeri kartu i ploče u sljedećem okviru, računa
  zoom i leti s pomakom iz `freeArea` (u #126 središte se računalo zasebno, `centerFor`, zbog krivog zaključka
  da se MapLibreov `offset` mjeri pri početnom zoomu; ispravljeno, L-121). Okvir koji čeka otkazuje se kad dođe
  sljedeći korak ili zatvaranje priče. Bez oznaka let je isti kao prije. Na računalu 5. korak ostaje na
  zoomu 6,2, a središte se pomakne ~13 px u slobodni dio između ploča (to je dio pristupa A).
  Lokalne snimke (dev poslužitelj, testni podaci, produkcijske granice regije): mobitel 390 px 5. korak zoom
  4,91, 360 px 4,69, obje oznake iznad kartice; 3. i 4. korak isti zoom, oznaka iznad kartice; računalo
  1440 px 5. korak 6,2. Natpisi se lokalno ne crtaju (nema fontova osnovne karte), provjera na produkciji.
  tsc, eslint, Prettier, vitest (`map`, `stories`, `app`, `panels`: 527 prošlo).
- [x] P4 snimke na produkciji nakon objave i odobrenje vlasnika. Spojeno #126 (d9dafd7); prva objava pala na
  instalaciji tippecanoea (`apt`: 403 od packages.microsoft.com), ponovljeni posao prošao. Snimke (Playwright,
  2026-12-15), karta `ready` u svakom koraku: mobitel 390 px svijetla i engleski tamna, 5. korak zoom 4,91, obje
  oznake i oba natpisa iznad kartice; 360 px tamna, zoom 4,69, isto; 3. korak na mobitelu oznaka i natpis
  iznad kartice, „Podgorica” vidljiva; računalo 1440 px 5. korak zoom 6,2, obje oznake. Primijećeno: pri
  zoomu ~4,9 natpis države „MONTENEGRO” s osnovne karte prolazi kroz prsten 12:09 (prsten nije simbol, pa mu
  se natpisi ne sklanjaju); vlasnik nije tražio promjenu. Vlasnik 2026-12-15: „da, odobravam oznake”.
- Ispravak 2026-12-15 (vlasnik: „da, otvori PR s ispravkom lekcije i brisanjem centerFor”): javljeno da i let
  za odabir (pretraga, klik) krivo pada iznad lista na mobitelu; netočno, MapLibre `offset` primjenjuje pri
  ciljnom zoomu (izvor MapLibrea 6.21 i lokalni pokus s produkcijskim granicama: isto središte kao `centerFor`).
  Lokalno odstupanje bilo je od `maxBounds` testnih podataka. `centerFor` uklonjen, `travelTo` leti s
  `offset`; L-121 prepisana.
- Usput: naslov odjeljka „Oznake ispada u priči” još je pisao „PLAN 2026-12-14”; sad „GOTOVO 2026-12-15
  (#120, #124)”.

## Prsten oznake tjera natpise osnovne karte (GOTOVO 2026-12-16 (#129); PLAN 2026-12-15, vlasnik: „napiši plan da prsten oznake tjera natpise osnovne karte”; pristup A odobren 2026-12-16: „da, kreni s prozirnom ikonom za prsten”)
- Što je primijećeno (produkcija, #126/#128): u 5. koraku priče „Kad ispadne vod” na mobitelu (zoom ~4,9)
  natpis države „MONTENEGRO” prolazi kroz prsten oznake 12:09. Naš natpis „Ispad 12:09 (približno)” natpise
  osnovne karte već tjera (#124), ali točka i prsten su `circle` slojevi, a krugovi ne sudjeluju u
  raspoređivanju natpisa, pa im se natpisi ne sklanjaju.
- Namjera: oko mjesta oznake (točka i prsten, ~28 × 28 px) ne piše se nijedan natpis osnovne karte, u svakom
  koraku i na svakom ekranu; izgled oznake ostaje isti.
- Pristupi:
  - (A, predlažem) prozirna ikona u sloju natpisa oznake: `story-mark-label` dobiva `icon-image` prozirne
    slike 28 × 28 px s `icon-allow-overlap: true` i `icon-ignore-placement: false`, kao tekst. Ikona se ne
    vidi, ali zauzima mjesto prstena pri raspoređivanju, pa se natpisi osnovne karte (raspoređuju se poslije
    naših) sklanjaju i s prstena, ne samo s teksta. Ništa se ne crta drugačije.
  - (B) prazan prvi redak u tekstu natpisa (`format` s razmakom veličine prstena iznad teksta): bez slike, ali
    ovisi o mjerama znakova fonta i teže se čita što radi.
  - (C) prsten crtati kao ikonu umjesto kruga: zauzimao bi mjesto sam, ali mijenja izgled i pulsiranje (prsten
    koji raste je CSS iznad karte), pa je veći zahvat za isti učinak.
- Kako slika dolazi u kartu: karta ima jedan „resolver” za slike koje stil traži, a nema (`provideSigns` u
  `map/plantIcons.ts`, ikone elektrana; nova tema ili jezik počinje bez slika). Taj resolver dobiva i prozirnu
  sliku oznake (`story-mark-space`, `new ImageData(28, 28)`), bez drugog resolvera koji bi pregazio prvi.
- Datoteke:
  - `web/src/map/layers.ts`: `MARK_SPACE_IMAGE` i veličina (28 px); u `story-mark-label` `icon-image`,
    `icon-allow-overlap: true`, `icon-ignore-placement: false`, `icon-size: 1`. Sloj postoji samo kad
    osnovna karta ima natpise (`labels`), kao i sad; bez natpisa nema se što sklanjati.
  - `web/src/map/plantIcons.ts`: resolver poznaje i `MARK_SPACE_IMAGE` (prozirna slika); ime funkcije ostaje
    ili postaje `provideImages` ako se tako čita jasnije (bez promjene ponašanja za ikone elektrana).
  - `web/src/map/style.test.ts`: raspored sloja natpisa ima ikonu, `icon-allow-overlap` true,
    `icon-ignore-placement` false; `plantIcons` test: resolver dodaje prozirnu sliku 28 × 28 i ne dira
    poznate ikone elektrana; sliku koju karta već ima ne dodaje drugi put.
- Rizici: natpisi gradova uz samu oznaku (npr. „Podgorica” u 3. koraku) mogu nestati kad su bliže od ~14 px
  prstenu; to je i namjera, a „Podgorica” je u 3. koraku ~200 px daleko. Prozirna slika ne smije biti
  „sdf” (nije potrebno bojanje). Pri promjeni teme stil se gradi iznova i slika se traži ponovno; resolver to
  pokriva kao za ikone elektrana.
- Provjera: tsc, eslint, Prettier, vitest (`map`); e2e priče bez izmjena; snimke na produkciji nakon objave:
  mobitel 390 i 360 px, koraci 3–5, obje teme i engleski, računalo 1440 px; „MONTENEGRO” u 5. koraku ili
  odmaknut ili skriven, ne preko prstena.
- Odstupanje u izradi: `MARK_SPACE_IMAGE` (i `MARK_SPACE_PIXELS`, `markSpaceImage`) stoji u `plantIcons.ts`, ne u
  `layers.ts`, jer `layers.ts` već uvozi iz `plantIcons.ts`, pa bi obrnuti uvoz bio kružni. Resolver je
  preimenovan u `provideImages`; ponašanje za ikone elektrana je isto.
- [x] R1 plan odobren
- [x] R2 prozirna slika u resolveru, ikona u sloju natpisa, testovi (tsc, eslint, Prettier; vitest `map stories`
  217 prošlo)
- [x] R3 snimke na produkciji i odobrenje vlasnika (2026-12-16, vlasnik: „da”): 5. korak na mobitelu 390 px
  (svijetla), 360 px (tamna) i na engleskom: prsten čist, „MONTENEGRO” se na zumu ~4,9 ne crta (karta ga ne
  može odmaknuti, pa ga izostavlja); ostale države ostaju. Računalo, koraci 3 i 5: bez novih preklapanja.
  Ikone elektrana nisu snimljene u priči (sloj u priči nije uključen); isti kod kao prije, e2e prošao.
  Naknadno snimljene na produkciji (2026-12-16, vlasnik: „može, radi”): sloj Elektrane, Dalmacija i Krško,
  računalo 1440 px svijetlo i mobitel 390 px tamno, te nakon promjene teme (nova tema počinje bez slika):
  kapi, elise, sunca, plamen i atom crtaju se; konzola bez poruka o slikama koje nedostaju.

## Boje za daltoniste (5.2) — GOTOVO 2026-12-16 (#133); PLAN 2026-12-16 (vlasnik: „ok, napiši plan za boje za daltoniste”; pristup A odobren 2026-12-16: „da, kreni sa svjetlinom uz iste nijanse”)
- Otvorena odluka iz serije 5 (5.2): zadržati OpenInfraMap konvenciju (380 kV crvena, 220 kV zelena, 110 kV plava,
  60 kV ljubičasta) ili jednobojna skala za napone.
- Mjerenje (2026-12-16): boje iz `web/src/map/palette.ts` simulirane za protanopiju, deuteranopiju i tritanopiju
  (Machado i sur. 2009, puna jačina), razlika u OKLab prostoru (0 = ista boja; ispod ~0,05 se na tankoj liniji
  ne razlikuje). Najgori parovi:
  - naponi: 110 ~ 60 kV pri protanopiji 0,008 (svijetla) / 0,023 (tamna), pri deuteranopiji 0,038 / 0,023;
    380 ~ 220 kV pri deuteranopiji 0,051 / 0,050; 220 ~ 110 kV pri tritanopiji 0,041 / 0,048; „nepoznat” siv
    blizu 220 kV i <60 kV (~0,07). Pomaže to što je 380 kV već deblja linija od 220 kV, a niži naponi tanji.
  - udio zelene struje na punionicama (visok / srednji / nizak = zelena / jantarna / crvena): visok ~ nizak
    pri deuteranopiji 0,045 / 0,029, dakle baš zelena i crvena.
  - slobodni kapacitet HEP ODS: „nema mjesta” (crvena) ~ D pri protanopiji 0,070 (svijetla), ~ A 0,046 (tamna).
  - vrste elektrana (13 boja): plin ~ biomasa pri deuteranopiji 0,006 / 0,014; hidro ~ nuklearna 0,017 / 0,020;
    lignit ~ geotermalna 0,014 / 0,009; vjetar ~ baterije 0,05 / 0,014 i već bez simulacije u tamnoj temi
    0,014. Od zooma 8 vrstu nosi i znak u krugu (kap, elisa, sunce…), ispod toga samo boja; boje vrsta
    koriste i grafovi (Proizvodnja kroz vrijeme, miks), gdje znaka nema.
- Namjera: ista karta za sve, bez posebnog načina rada: tko ne razlikuje crvenu i zelenu (oko 8 % muškaraca)
  razlikuje razrede napona, pojaseve zelene struje i vrste elektrana; tko vidi normalno ne primijeti veliku
  promjenu (iste nijanse, druga svjetlina).
- Pristupi:
  - (A, predlažem) zadržati konvenciju nijansi i razdvojiti boje svjetlinom i zasićenjem, tako da par preživi
    svaku od tri simulacije: npr. 380 kV tamnija crvena, 220 kV svjetlija žućkasto-zelena, 60 kV svjetlija
    ružičasto-ljubičasta umjesto plavkaste; pojas „visok” plavkasto-zelen i tamniji, „nizak” svjetliji crveni;
    za vrste elektrana prilagoditi najgore parove. Jedna paleta po temi, kao sad; mijenjaju se samo vrijednosti.
  - (B) poseban prekidač „boje za daltoniste” s trećom paletom (npr. Okabe-Ito): savršenija razdvojenost za one
    koji ga uključe, ali ga ljudi rijetko traže, dvostruko održavanje svake boje, a stanje treba spremati,
    pokazati u legendi i provući kroz sve što čita paletu (13 datoteka).
  - (C) jednobojna skala napona (npr. od svijetle do tamne plave): radi za sve vrste daltonizma, ali napušta
    konvenciju koju korisnici OpenInfraMap/OSM karata znaju, a vodovi se slabije odvajaju od rijeka i mora.
- Cilj koji test drži (obje teme; normalan vid i tri simulacije):
  - naponi (6 razreda), pojasevi zelene struje (3) i kapacitet („nema mjesta” prema A–D): svaki par ≥ 0,10;
  - vrste elektrana: svaki par ≥ 0,05 (ostatak nose znakovi); ako se to ne može postići bez gubitka
    prepoznatljivosti (hidro plava, sunce žuto, vjetar tirkizna…), vraćam se s najboljim postignutim brojem
    prije nego što išta spojim;
  - kontrast prema kopnu podloge ≥ 3 : 1 (WCAG 1.4.11, grafički elementi) za linije napona i krugove elektrana,
    da posvjetljivanje ne izbriše vod na svijetloj karti.
- Izmjene:
  - `web/src/map/palette.ts`: nove vrijednosti `voltage`, `technology`, `green`, `capacity` (obje teme);
  - `web/src/map/cvd.ts` (novo, čisto): simulacija (Machado 2009, linearni RGB), OKLab, razlika i WCAG kontrast;
  - `web/src/map/palette.test.ts` (novo): pragovi iznad za svaki par, u obje teme i četiri pogleda, te kontrast;
    jedan test same simulacije na poznatim vrijednostima (crvena i zelena pri deuteranopiji se približe);
  - `web/src/seo/style.ts`: boje vrsta na statičnim stranicama ručno su prepisane iz palete; čitati ih iz
    `PALETTES.light.technology` (ili test jednakosti), da se ne raziđu.
- Izvan opsega (zapisano): boje godina u grafu `EnergyView` (`YEAR_COLORS`), toplinski tok, cijene i faze
  geotermalnih lokacija (jednobojne ili toplo-hladne rampe); poseban prekidač (B); crtkanje (crtkano već znači
  „u izgradnji ili planirano”).
- Rizici: promjena izgleda koju korisnici primijete (zato iste nijanse); posvijetljena boja može se slabije
  vidjeti na svijetloj podlozi (test kontrasta); grafovi i legenda mijenjaju se zajedno s kartom (ista paleta),
  što je i namjera; simulacija je model, ne stvarni korisnik.
- Provjera: tsc, eslint, Prettier, vitest; e2e bez izmjena; snimke prije i poslije (lokalno s produkcijskim
  podacima ili na produkciji nakon objave) uz Chromeovu emulaciju vida (`Emulation.setEmulatedVisionDeficiency`:
  deuteranopija, protanopija, tritanopija): mreža na zoomu 6 i 9, elektrane na zoomu 7 i 9, punionice, kapacitet
  HEP ODS i graf miksa, obje teme; vlasnik odobrava izgled.
- Odstupanja od plana (2026-12-16, pri traženju boja; vlasniku javljeno uz snimke):
  - Kontrast: pravilo „≥ 3 : 1 za svaku boju” ne može vrijediti, jer je ispod toga već danas svijetla tema: sunce
    2,3, „ostalo” 2,8, napon <60 kV 2,7, pojas „srednji” 2,7 (jasno žuto ne postiže 3 : 1 na `#F3F4F5`).
    Novo pravilo u testu: ≥ 3 : 1, osim popisa iznimaka koje ne smiju pasti ispod današnje vrijednosti; rampa
    kapaciteta A–D se ne provjerava (namjerno blijeda do tamna).
  - Pragovi razlike: naponi, pojasevi i kapacitet ≥ 0,09 (ne 0,10), vrste ≥ 0,05. Uz 0,10 svijetla tema napona
    traži velike skokove svjetline (110 kV ili 60 kV gotovo tamnoplava, 380 kV bordo); 0,09 je ~2× iznad granice
    na kojoj se tanka linija još razlikuje (~0,05), a boje ostaju blizu današnjih. Boje su tražene s ciljem ~5 %
    iznad praga (0,095 / 0,053), da test ima rezervu.
  - Nijanse: crvene (380 kV, pojas „nizak”, „nema mjesta”, geotermalna, plin) pomaknute su 5–15° prema
    narančastoj; tako crvena ostaje odvojena od zelene pri deuteranopiji. Zasićenje se mijenja najviše +0,03
    (naponi +0,05) i −0,04 u OKLCH.
- [x] B1 vlasnik bira pristup: A (2026-12-16)
- [x] B2 `cvd.ts` i test pragova: na današnjoj paleti 10 od 10 provjera palete pada (najgore: 110 ~ 60 kV
  0,008, plin ~ biomasa 0,006, zeleni pojasevi 0,045 / 0,029); model provjeren na pet razlika izračunatih
  neovisno (Python), do 1e-4
- [x] B3 nove boje (traženje: promjena svjetline i zasićenja, nijansa ±10–15°, najmanja ukupna promjena),
  testovi zeleni; `seo/style.ts` boje vrsta i pojaseva čita iz palete. Dodano uz plan: semafor zelene struje
  (`GreenLight.module.css`, `LiveBar.module.css`) nosio je stare boje pojaseva upisane ručno; sad iste kao
  paleta tamne teme (kao i prije). tsc, eslint, Prettier; vitest `map seo panels energy share reports` 823
  testa: 809 prošlo, 14 `seo` testova isteklo na 5 s (spor stroj; s duljim rokom prolaze, i na `main` jednako
  sporo, 59 s)
- [x] B4 snimke prije i poslije s emulacijom vida, odobrenje vlasnika (2026-12-16: „da, odobravam boje, spoji #133”). Snimljeno 2026-12-16 (PR #133, CI zelen):
  produkcija (prije) i preview `feat-colour-blind` (poslije), 1280 × 800, obje teme, obično oko i tri
  simulacije: mreža (zoom 6 i 9), elektrane (7), punionice, kapacitet, Proizvodnja kroz vrijeme. Preview nema
  MapTiler podlogu (ključ vezan uz domenu), pa je pozadina pojednostavljena. Kod deuteranopije 380 i 220 kV
  prije su bili ista maslinasta, sad 380 svjetliji i žućkast, 220 tamniji. Najveće promjene za obično oko:
  tamna biomasa svjetlija, svijetla 110 kV svjetlija i življa plava, svijetla 220 kV tamnija zelena.

## Hrvatska imena elektrana iz GEM-a i na samoj karti — PLAN 2026-12-16 (vlasnik: „napiši plan za hrvatska imena elektrana iz GEM-a”; odobreno 2026-12-16: „da, kreni s pipelineom i oblikom Sunčana elektrana”)
- Što već postoji (#31, 2026-11-26, odjeljak „Imena elektrana na hrvatskom”): `web/src/i18n/plantName.ts` na
  hrvatskoj stranici pretvara GEM-ovo englesko ime („Apelovac solar farm”) u „Sunčana elektrana Apelovac”, u
  oblačiću, naslovu detalja, tražilici i na stranicama objekata. Otvoreni API zadržava izvorno ime.
- Što ostaje na engleskom (izmjereno na buildu 20261214T231022Z, `search.json`: 5827 elektrana, od toga 3413
  s GEM-ovim ili engleskim imenom):
  1. **Natpisi na samoj karti**, za svih 3413. Crta ih MapLibre iz pločica (`plant-labels`,
     `"text-field": ["get", "name"]`), a izrazi stila nemaju regularne izraze, pa `plantName` tamo ne radi. Na
     snimkama: „Sibenik-Knin wind farm”, „Zadar County solar project II”, „Slovenia solar project XI”.
  2. **Oblik „… solar project”**: 1235 imena koja današnja pravila ne prepoznaju, ni u oblačiću ni u tražilici.
     GEM ih slaže od upravnog područja kad projekt nema svoje ime: HR 65 („Istria County solar project III”,
     „Croatia solar project I”), HU 762 („Baranya solar project”), AT 212 („Bezirk Baden solar project”), BA 71
     („City Of Mostar …”, „Republika Srpska …”), RS 30 („… Municipality … Administrative District”), SI 38
     („Slovenia solar project”), AL 17, IT 51, XK 8, ME 5.
  3. **Zemlja u zagradi iza opisa**: „Rudine solar farm (Croatia)”, „Kozjak hydroelectric plant (Slovenia)”
     (5 imena), te ~19 pojedinačnih oblika („Ada PVPP Solar Energy Plant”, „Eco Park”).
- Namjera: na hrvatskoj stranici elektrana se zove jednako na karti, u oblačiću, tražilici i na svojoj
  stranici; na engleskoj ostaje izvorno ime. Pravila su na jednom mjestu.
- Pristupi:
  - (A, predlažem) **ime na hrvatskom računa pipeline** i zapisuje ga uz izvorno: `name_hr` (samo kad se
    razlikuje od `name`) u pločicama, `search.json`, podacima elektrana i API-ju. Stil na hrvatskom crta
    `["coalesce", ["get", "name_hr"], ["get", "name"]]`, a oblačić, detalji, tražilica i stranice objekata čitaju
    isto polje. Pravila iz `plantName.ts` sele se u Python (`pipeline/src/energymap/names.py`) i proširuju;
    TypeScript regularni izraz se briše. Jedan izvor istine, ime je podatak kao i ostali (izvorno `name` ostaje,
    s provenijencijom GEM-a). Cijena: izmjena i u pipelineu i u webu; na karti se vidi tek nakon sljedeće
    uspješne OSM gradnje (pločice gradi samo ona; zakazana je ponedjeljkom, ili ručno).
  - (B) **izraz stila generiran iz istih pravila u TypeScriptu**: `downcase`, `index-of`, `slice` i `case`
    mogu prepoznati opis na kraju imena, bez pipelinea, odmah nakon objave. Ali rimski brojevi iza opisa (I–XXX)
    i riječi ispred opisa („Pumped Storage”, „floating”, „CHP”) daju ugniježđeni izraz od nekoliko stotina
    grana, dvije provedbe istog pravila (funkcija i izraz) drži zajedno samo test jednakosti, a svaka pločica
    to računa za svaku elektranu.
  - (C) samo ručni prijevodi u `overrides/` za hrvatske elektrane (~125): točni, ali ne pokrivaju ostale zemlje
    ni nova GEM izdanja.
- Pravila (A), na hrvatskom; vlastito ime se ne prevodi, osim upravnih područja s popisa:
  - sve što `plantName` danas radi, isto („Hidroelektrana Senj II”, „Reverzibilna hidroelektrana Blaca”,
    „Plutajuća vjetroelektrana Abruzzo 1”); vrsta iz tehnologije zapisa, ne iz engleskih riječi;
  - „<područje> solar project [broj]” → „Sunčana elektrana <područje> [broj]”, uz prijevod područja kad je na
    popisu: 21 hrvatska županija i Grad Zagreb („Istria County” → „Istarska županija”, „Zagreb County” →
    „Zagrebačka županija”), zemlje i veće cjeline („Croatia” → „Hrvatska”, „Slovenia” → „Slovenija”, „Austria”
    → „Austrija”, „Lower/Upper Austria” → „Donja/Gornja Austrija”, „Vienna” → „Beč”, „Serbia” → „Srbija”,
    „Federation Of Bosnia And Herzegovina” → „Federacija Bosne i Hercegovine”), „City Of X” / „Town Of X” →
    „Grad X”. Primjer: „Istria County solar project III” → „Sunčana elektrana Istarska županija III”;
  - područja koja su već na domaćem jeziku ostaju („Baranya”, „Bezirk Baden”, „Republika Srpska”);
  - engleski upravni opisi bez sigurnog prijevoda (RS „… Municipality … Administrative District”, AL „… County”,
    ME „… Capital City”, oko 50 imena) dobivaju hrvatsku vrstu, a područje ostaje kakvo jest;
  - zemlja u zagradi iza opisa: „Rudine solar farm (Croatia)” → „Sunčana elektrana Rudine (Hrvatska)”;
  - sve ostalo ostaje izvorno, bez pogađanja (popis neprevedenih ide u izvještaj gradnje).
- Redoslijed (da hrvatska stranica nijednog dana ne padne natrag na engleski):
  1. PR 1, pipeline: `names.py` i testovi (svi primjeri iz `plantName.test.ts` i novi), `name_hr` na
     elektranama, u pločicama (`tiles.py`), `search.json` (novo polje, nova verzija indeksa), podacima i API-ju;
     web se ne mijenja. Probni prolaz pravila nad imenima iz današnjeg `search.json`: broj prevedenih po
     zemlji i popis neprevedenih u PR-u.
  2. Sljedeća OSM gradnja objavi build s `name_hr` (provjera u `current.json` buildu i u `search.json`).
  3. PR 2, web: stil (`plant-labels` na hrvatskom s `coalesce`), oblačić, detalji, tražilica, stranice
     objekata i JSON-LD (`alternateName` s izvornim) čitaju `name_hr`; `plantName.ts` i njegov regularni izraz
     se brišu; stranica API-ja opisuje novo polje.
- Datoteke: `pipeline/src/energymap/names.py` (novo), `pipeline/tests/test_names.py` (novo),
  `pipeline/src/energymap/schema.py` (`PowerPlant.name_hr`), `build.py` ili `conflate.py` (gdje se ime
  postavlja), `tiles.py`, `products.py` (`SEARCH_FIELDS`, verzija); `web/src/map/layers.ts`, `selection.ts`,
  `i18n/index.tsx`, `i18n/plantName.ts` (briše se), `panels/SearchBox.tsx`, `seo/assetPages.ts`,
  `seo/assetFacts.ts`, `seo/api.ts`, `data/search*` (čitanje novog polja), testovi uz njih.
- Izvan opsega (zapisano): imena iz OSM-a na engleskoj stranici („Hidroelektrana Gojak” ostaje i na
  engleskom; OSM `name:en` je zasebna odluka); natpisi trafostanica i ostalih slojeva; prijevod vlastitih imena.
- Rizici: gradnja ovisi o Geofabriku (L-082, D-7), pa PR 2 čeka uspješan build; `search.json` je veći za
  jedno polje (~3400 kratkih imena); stari i novi indeks moraju se čitati dok PR 2 ne stigne (polje
  neobavezno); izbor oblika „Sunčana elektrana <područje>” za GEM-ove skupne projekte je jezični izbor
  (druga mogućnost: „Sunčani projekt <područje>”).
- Provjera: ruff, format, mypy, pytest (`PYTHONUTF8=1`, L-095); tsc, eslint, Prettier, vitest; e2e; snimke na
  produkciji nakon PR 2: natpisi na karti u Dalmaciji i Slavoniji (HR i EN), tražilica „Istria”/„Istarska”,
  detalji i stranica jedne GEM elektrane na oba jezika.
- [x] H1 vlasnik bira pristup (A, B ili C) i oblik za skupne projekte: A, „Sunčana elektrana <područje>” (2026-12-16)
- [x] H2 PR 1 (pipeline), probni prolaz nad današnjim imenima (2026-12-16, izvršeno; čeka spajanje)
  - Odstupanje od plana: „web se ne mijenja” nije moglo stati. Webov `SearchIndexSchema` (zod) traži točno
    verziju 1 i 7 polja, pa bi indeks verzije 2 srušio tražilicu i statičke stranice. PR 1 zato i u webu
    čita obje verzije (verzija 1 sa 7 polja ili verzija 2 s 8, `nameHr` string ili null); osmo polje se još
    ne koristi. Isto čita `seo/prerender.ts`.
  - Odstupanje: dodani rimski brojevi od L naviše (GEM: „Baranya solar project L … LXII”) i albanski okruzi
    koje GEM navodi same (Fier, Durrës → Drač, Kukës, kao „Okrug …”).
  - Probni prolaz nad `search.json` builda 20261214T231022Z: prevedeno 3392 imena (IT 1774, HU 801,
    AT 286, BA 136, HR 125, RS 95, AL 61, SI 61, ME 34, XK 19). Engleskih riječi ostaje u 78 imena,
    većinom imena tvrtki i proizvoda („Andromeda Wind S.R.L.”, „Equinox Power”, „Vrg Wind 1–7”) te mjesto uz
    okrug („Buje Istria County”, „Dërmenas Fier County”), što se po pravilima ne pogađa.
- [x] H2 spojen kao #134 (bec3773, 2026-12-16)
- [x] H3 build s `name_hr` objavljen: 20261216T202510Z (run 49872015858, drugi pokušaj; prvi, 49867337906, pao
  na Geofabriku, „Network is unreachable” u oba posla, L-082). `search.json` verzije 2, `nameHr` na 3392
  elektrane, isto kao probni prolaz; tražilica na produkciji radi s njim (Playwright, „Apelovac”).
- [x] H4 PR 2 (web), snimke, odobrenje vlasnika: spojen kao #135 (8c72352), vlasnik odobrio 2026-12-17
  - natpisi `plant-labels` i `plant-expansion-labels` na hrvatskoj karti: `coalesce(nameHr, name)`;
    na engleskoj `name`;
  - `i18n.plantName(name, nameHr)` umjesto regularnog izraza; `plantName.ts` i njegov test obrisani;
    oblačić, detalji, tražilica, stranice objekata i JSON-LD (`alternateName` već postoji) čitaju `nameHr`;
  - tražilica nalazi elektranu po oba imena („Istria” i „Istarska”), poredak po boljem od dva pogotka;
  - API JSON elektrane (`/api/…`) nosi `nameHr`; zasebne stranice s popisom polja nema, pa nema ni što
    dopuniti.
  - Preview #135 (CI zelen): tražilica „istarska” daje „Sunčana elektrana Istarska županija I…”, „istria” na
    engleskom „Istria County solar project I…”; detalji na hrvatskom s hrvatskim naslovom (iz pločica);
    stranice „Hidroelektrana Dubrovnik” i „Sunčana elektrana Korlat” s `alternateName` izvornim, engleske
    s izvornim; API nosi `nameHr`. Natpisi na samoj karti ne mogu se snimiti na previewu (MapTiler ključ
    vezan za domenu, pojednostavljena podloga nema fontove), pa se snimaju na produkciji nakon spajanja.
  - Produkcija nakon spajanja (deploy run 49916141890: check, e2e, deploy zeleni), s pravom podlogom:
    hrvatska karta Dalmacije „Sunčana elektrana Šibensko-kninska županija I”, „Sunčana elektrana Zadarska
    županija II”, „Vjetroelektrana Zadar”; engleska ista mjesta s izvornim imenima („Zadar County solar
    project II”, „Zadar wind farm”); sjever „Sunčana elektrana Varaždinska županija II…IX” i „Sunčana
    elektrana Međimurska županija III, V”. „Vjetroelektrana Šibenik-Knin” ostaje tako jer GEM ime nema
    „County”, pa po pravilima nije ime županije.

## Detalji odmah iz pogotka pretrage — PLAN 2026-12-17 (vlasnik: „da, napiši plan za detalje iz pogotka pretrage”; pristup A odobren 2026-12-17: „daj za gridatlas”)
**Cilj:** kad čitatelj u pretrazi odabere objekt, panel detalja odmah pokaže ono što indeks pretrage već zna
(ime, vrsta, za elektranu tehnologiju, snagu, status i zemlju), umjesto „Učitavanje detalja…” dok karta ne
doleti i ne učita pločice (~5 s, nalaz iz Faze V; prije koda izmjeriti).

**Kako je danas:** `Shell.onPick` (`app/App.tsx`) postavi samo `state.selected` i pošalje kartu letom. Detalji
dolaze tek iz `MapView` na događaj `idle`: `querySourceFeatures` po id-u → `fromProperties` → `onSelect` →
`setDetails`. Do tada `DetailsPanel` nema `selection` i piše „Učitavanje detalja…”. Pogodak (`SearchHit`) se
nakon odabira baca.

**Pristup (A, preporuka): privremeni detalji iz pogotka.**
- `Shell` pamti zadnji odabrani pogodak (`picked: SearchHit | null`) i predaje ga `Explorer`u kao prop.
- Nova čista funkcija `previewOf(hit: SearchHit): Preview` (u `data/search.ts` ili uz `selection.ts`).
  `Preview` je ono što pogodak stvarno zna: `id`, `kind`, ime (`name`, `nameHr`), `country` i polja po vrsti
  (elektrana: `technology`, `capacityMw`, status iz `project`, s `null` kao pogon; `expansion`; trafostanica:
  `maxVoltageKv`; podatkovni centar: `powerMw`; grad i nalazište: samo ime i zemlja).
- `DetailsPanel` dobiva `preview` (samo kad je `preview.id === id` i pravih detalja još nema). Zaglavlje (ikona,
  vrsta, ime s napomenom proširenja) i redovi koje pogodak zna crtaju se kao i inače. Umjesto redova koje ne zna
  (godina, operator, „u blizini”, fotografija, izvori) stoji prigušeno „Učitavanje ostalih podataka…”, nikad
  „nepoznato”, da se ne pročita kao činjenica.
- Kad karta nađe objekt, pravi detalji zamijene privremene na istom mjestu. Fokus i preklopljenost panela
  vezani su za `id`, pa se ne miču. Ako karta javi „nije pronađeno”, privremeni podaci ostaju (objekt je u
  indeksu), a prigušeni redak postaje postojeći „detailsNotLoaded”.
- Poveznica s id-om (bez pretrage), klik na kartu, priče i „Primjer promjene” (`onLocate`) ostaju kakvi jesu.

**Razmotrene alternative:**
- B: odmah učitati `/api/objekt/<slug>.json`. Odbačeno: postoji samo za objekte sa statičnom stranicom (male
  elektrane daju 404, nalaz iz #135), i to je još jedan zahtjev s čekanjem.
- C: tražiti objekt u pločicama čim let završi, ne na `idle`. Odbačeno kao glavni put: i dalje čeka let i
  pločice; dobitak je dio sekunde, ne 5 s.

**Datoteke:** `web/src/app/App.tsx` (`Shell` stanje + prop), `web/src/data/search.ts` (`previewOf`),
`web/src/panels/DetailsPanel.tsx` (prikaz `preview`), `web/src/i18n/hr.ts` i `en.ts` (jedan novi tekst),
testovi: `search.test.ts` (`previewOf` po vrsti), `DetailsPanel.test.tsx`, e2e pretrage (naslov vidljiv
prije nego karta stane).

**Rizici:** privremeni i pravi podaci se razlikuju (nisu: isti build daje indeks i pločice, ali stari indeks
v1 nema status, pa se status tada ne prikazuje); dvostruko crtanje panela pri zamjeni (isti `id`, bez skoka
fokusa); čitač zaslona čuje naslov jednom (fokus se ne seli pri zamjeni).

**Provjera:**
1. Prije koda: Playwright na gridatlas.eu, vrijeme od odabira pogotka do pravog naslova (3 elektrane, HR i EN).
2. `npm run check`, vitest, e2e.
3. Preview i nakon spajanja produkcija: isto mjerenje; naslov i snaga vidljivi odmah (< 200 ms), ostatak se
   dopuni bez skoka.

- [x] D1 mjerenje prije koda (2026-12-17, vlasnik: „daj za gridatlas”, tj. pristup A odobren): gridatlas.eu,
  Playwright, svježi preglednik po upitu, od klika na prvi pogodak. Panel se otvori za 0,1–0,2 s s
  „Učitavanje detalja…”, pravi naslov i redovi stignu za: Korlat 4,9 s, Krško (grad) 4,3 s, Apelovac 4,3 s,
  Brindisi (grad) 4,0 s, EN Dubrovnik 4,6 s, Paks 6,3 s. Odstupanje od plana: gradovi iz pogotka nose i
  godinu inventara i potrošnju (`inventoryYear`, `electricityMwh`), pa i oni idu u privremene detalje.
- [x] D2 PR (kod + testovi), CI zelen: spojen kao #137 (4e6707b, 2026-12-17)
  - Odstupanje: nema zasebne funkcije `previewOf` ni tipa `Preview`; `SearchHit` već jest ono što pogodak zna,
    pa ga `DetailsPanel` prima izravno (`preview`) i crta `previewTitle` + `PreviewRows`. Trafostanica iz
    pogotka zna samo najviši napon, pa red nosi novu oznaku „Najviši napon”, ne „Napon”.
  - Testovi: 5 novih u `DetailsPanel.test.tsx` (redovi elektrane bez „Nepoznato”, zamjena punim detaljima
    bez pomaka fokusa, „nije pronađeno” čuva podatke pogotka, proširenje na engleskom, trafostanica i grad);
    e2e u `map.spec.ts`: nakon spremne karte `grid.pmtiles` se više ne poslužuje, a odabrani pogodak ipak
    pokaže naslov, 276 MW i status. Vitest 166 datoteka, 1254 testa. Lokalno e2e ne dolazi do spremne karte
    ni na postojećim testovima (ovo računalo), pa e2e provjerava CI.
- [x] D3 provjera na previewu, spajanje na zahtjev vlasnika, mjerenje na produkciji
  - Preview #137 (CI zelen: check, e2e 14 min, deploy), isti skript, isti upiti: ime i podaci iz pogotka za
    70–110 ms, puni detalji za 3,4–4,4 s (zamjena na mjestu); produkcija bez promjene isti dan 4,4–6,7 s do
    ikakvog imena. Korlat nakon 150 ms: Status U pogonu, Vrsta Sunčana, Snaga 99 MW, Zemlja Hrvatska,
    „Učitavanje ostalih podataka…”; nakon 8 s dodani operator, najbliža trafostanica i izvori.
  - Produkcija nakon spajanja (vlasnik: „da, spoji #137 i izmjeri na produkciji”; deploy run 50047378995:
    check, e2e, deploy zeleni), isti skript i upiti, s pravom podlogom: ime i podaci iz pogotka za
    0,10–0,24 s, puni detalji za 4,2–6,1 s (prije: 4,4–6,7 s do ikakvog imena). Korlat isto kao na previewu.

## Zemlja GEM elektrane uz granicu — PLAN 2026-12-17 (vlasnik: „da, napiši plan za zemlju uz granicu”; pristup A odobren 2026-12-17: „da, kreni s pravilom za zemlju uz granicu”)
**Cilj:** GEM elektrana bez OSM para dobiva pravu zemlju i kad joj točka padne tik preko granice Natural Earth
10m. Danas `conflate.py` (korak 4) uzima samo zemlju po položaju, broji razliku (`gem_country_differs_from_position`:
15 u buildu 20261216T202510Z) i ne ispravlja je; elektrana koja padne u zemlju izvan opsega ispada s karte
(`gem_outside_scope`).

**Nalaz (probni prolaz, GEM rujan 2026 + `ne_10m_admin_0_countries`, ista logika kao korak 4; udaljenost = od
točke do zemlje koju navodi GEM):**

| Elektrana | GEM | položaj | km | snaga | tko je u pravu |
|---|---|---|---|---|---|
| Halbturn Puszta wind farm | AT | HU | 0,22 | 33 MW | GEM (Gradišće) |
| Andau wind farm | AT | HU | 0,29 | 114 MW | GEM |
| Halbturn Neuriss wind farm | AT | HU | 0,34 | 36 MW | GEM |
| Mokrice hydroelectric plant | SI | HR | 0,39 | 28 MW plan | GEM (slovenska HE na Savi) |
| Nikitsch wind farm | AT | HU | 0,61 | 20 MW | GEM |
| Gorizia CHP power station | IT | SI | 0,67 | 70 MW | GEM |
| Krapina-Zagorje County solar project III | HR | SI | 0,96 | 1,4 MW | GEM (ime) |
| Monfalcone Gorizia solar farm | IT | SI | 1,10 | 1,5 MW | GEM |
| Serbia solar project II | RS | XK | 1,47 | 3,5 MW | položaj (GEM Kosovo vodi pod RS) |
| Vas solar project | AT | HU | 2,09 | 1,3 MW | položaj (Vas je mađarska županija) |
| Dubrovnik hydroelectric plant | BA | HR | 2,17 | 252 MW | položaj (HE Dubrovnik, Plat) |
| Serbia solar project III, IV, I | RS | XK | 20–47 | 14,7 MW | položaj (vidi gore) |
| Sindia solar farm | IT | HR | 180 | 60 MW plan | nitko: Sindia je na Sardiniji, GEM točka je „approximate” i kriva |

Izvan opsega, danas izostavljene (GEM zemlja u opsegu, točka tik preko): Sternwald (AT→CZ, 0,26 km, 20 MW),
Passau-Ingling (AT→DE, 0,58 km, 96 MW), Oberaudorf-Ebbs (AT→DE, 0,82 km, 60 MW), Békés solar XXXV (HU→RO,
0,49 km), Borsod-Abaúj-Zemplén solar XLIII (HU→SK, 1,49 km).

Zaključak: do ~1,1 km GEM je u pravu u svim slučajevima (granica Natural Earth 10m je gruba za toliko); od
~2 km nadalje u pravu je položaj; Kosovo je zaseban slučaj (projekt ga prikazuje kao XK s fusnotom, GEM pod RS);
Sindia je pogrešna točka.

**Pristup (A, preporuka): GEM-ova zemlja unutar granične tolerancije, u koraku 4 `conflate.py`.**
1. `BORDER_TOLERANCE_KM = 1.5` u `config.py`. Kad zemlja po položaju nije GEM-ova, a točka je unutar 1,5 km
   od GEM-ove zemlje (`index.distance_deg`, postojeće) i GEM-ova je zemlja u opsegu, vrijedi GEM-ova zemlja.
   Brojač `gem_country_from_source_at_border`; stari brojač ostaje za ono što ostane različito.
2. Iznimka Kosovo: položaj u XK nikad ne prelazi u RS po GEM-u (GEM-ova konvencija, ne granica). Bez nje bi
   „Serbia solar project II” (1,47 km) prešao u RS.
3. GEM točka daleko od vlastite zemlje (> 25 km, osim para RS/XK) ne ulazi na kartu, uz zapis u logu i brojač
   `gem_position_far_from_country` (danas samo Sindia: 60 MW planirane sunčane u Hrvatskoj koja ne postoji).
4. Isto pravilo vrijedi i za elektrane koje danas ispadaju kao `gem_outside_scope` (5 gore): s GEM-ovom
   zemljom ulaze na kartu. `validate.check_bounds` ih prihvaća (točka do 0,25° od vlastite zemlje).

Učinak na snagu po zemlji (pogon, ako se ništa drugo ne promijeni): AT +379 MW (203 iz HU, 176 dosad
izostavljenih), HU −203 MW i +3,4 MW, SI −72,9 MW (Gorica 70, Monfalcone 1,5, Krapina 1,4), IT +71,5 MW, HR +1,4 MW; planirano: HR −28 MW (Mokrice) i
−60 MW (Sindia), SI +28 MW. Dubrovnik ostaje HR, Vas HU, četiri „Serbia solar” XK.

**Razmotrene alternative:**
- B: ručni popis u `overrides/` (GEM lokacija → zemlja ili izostavi). Točno, ali svaki novi GEM traži ručni
  pregled; pravilo pokriva i buduće slučajeve, a brojači pokazuju ostatak.
- C: preciznije granice (npr. Eurostat GISCO 1:1M) umjesto Natural Earth 10m. Rješava uzrok i za OSM zapise
  (Kamensko, vidi dolje), ali mijenja dodjelu zemlje za sve slojeve (interkonektori, brojke po zemlji, stranice),
  traži provjeru licence i Kosova u tom skupu, i ne pomaže elektranama na samoj graničnoj rijeci
  (Passau-Ingling). Veći zaseban posao; ovdje samo zapisan.
- Pravilo „GEM uvijek pobjeđuje”: odbačeno, krivo bi preselilo HE Dubrovnik u BiH i Vas u Austriju.

**Izvan opsega (zapisano):** OSM zapisi uz granicu (Kamensko 42 MW u BA, Voštane dvostruko, zasebna odluka);
spojeni GEM–OSM parovi (zemlja dolazi iz OSM položaja: Zvornik, Trebinje I, Somogy XXX, sve po jedan zapis);
Nickelsdorf sunčana (ručno spajanje, zasebno).

**Datoteke:** `pipeline/src/energymap/config.py`, `pipeline/src/energymap/conflate.py` (korak 4),
`pipeline/tests/test_conflate.py`, `tasks/todo.md`. Bez promjene weba.

**Testovi:** točka 0,3 km u HU uz AT → AT; 2 km → zemlja po položaju; točka u XK s GEM RS → XK; točka 180 km
od GEM zemlje → izostavljena + brojač; točka 0,5 km u DE uz AT → na karti kao AT (danas izvan opsega).

**Rizici:** tolerancija je izbor (1,5 km); 1,10 km je najdalji slučaj gdje je GEM u pravu, 2,09 km najbliži gdje
nije. Kosovo pravilo je politička konvencija projekta (Faza AX, fusnota), ne geometrija. Novi GEM može donijeti
slučaj blizu 1,5 km; brojači u manifestu to pokazuju.

**Provjera:** ruff, mypy --strict, pytest (`PYTHONUTF8=1`); probni prolaz ponovno: očekivano 8 ispravljenih,
5 vraćenih, 1 izostavljena, 6 nepromijenjenih (Dubrovnik, Vas, četiri XK); nakon spajanja OSM build i pogled na
`/zemlja/at/` i `/zemlja/hu/` (snaga vjetra) na produkciji.

- [x] E1 kod + testovi + probni prolaz, PR, CI zelen (#139, spojen 2026-12-17 kao 63d331c)
  - Odstupanja: konstante (`BORDER_TOLERANCE_KM`, `FAR_FROM_COUNTRY_KM`, `POSITION_STANDS`) stoje u
    `conflate.py` uz ostale granice spajanja, ne u `config.py`. Udaljenost se mjeri novim
    `CountryIndex.distance_km` (najbliža točka granice, haversine): stupnjevi × 111 iz tablice gore precjenjivali
    su istok-zapad. Stvarni km: najdalji slučaj u kojem je GEM u pravu 1,26 km (Borsod XLIII), najbliži u kojem
    je u pravu položaj 2,00 km (Vas), HE Dubrovnik 2,11 km, Sindia 138 km. Tolerancija 1,5 km ostaje.
  - Izvještaj spajanja (`conflation.json`) dobiva `gemMisplaced` (GEM ključ, ime, zemlja, točka, km).
  - Probni prolaz s pravilom (`gem_country` nad svim GEM elektranama kojima se zemlja razlikuje): 16 „border”
    (od toga 13 GEM-only: 8 ispravljenih, 5 vraćenih na kartu; Trebinje I, Somogy XXX i Zvornik su spojeni s
    OSM-om pa ih pravilo ne dira), 1 „misplaced” (Sindia), 6 po položaju na karti (Vas, HE Dubrovnik, četiri XK),
    33 talijanske planirane vjetroelektrane na moru bez zemlje (kao i dosad, izvan karte; more pokriva EMODnet).
  - Testovi: 5 u `test_conflate.py` (granica, 2 km, daleko, preko u zemlju izvan opsega, Kosovo), 1 u
    `test_countries.py` (`distance_km`); postojeći test izvan opsega sad navodi GEM-ovu zemlju SK. ruff, ruff
    format, mypy --strict (148), pytest prolaze osim dva `test_tiles` binarna testa koja na Windowsima padaju i na
    mainu.
- [x] E2 OSM build, provjera brojki po zemlji na produkciji (2026-12-17)
  - Run 50127407609 (publish) objavio build 20261217T195100Z; `current.json` i stranice zemalja nose taj build
    (`dateModified` 2026-12-17T19:51). Statistika u manifestu točno kao probni prolaz:
    `gem_country_from_source_at_border` 13, `gem_position_far_from_country` 1 (Sindia),
    `gem_country_differs_from_position` 15 → 6.
  - Produkcija: `/zemlja/hu/` vjetar 13 u pogonu, 337 MW; `/zemlja/at/` vjetar 136 u pogonu, 3,43 GW; Sindia
    se ne pojavljuje na `/zemlja/it/`. Pomak 203 MW HU → AT slijedi iz statistike builda; stare stranice nisu
    snimljene pa izravne usporedbe prije/poslije nema.
  - Usput: web deploy pokrenut buildom (run 50143523656, 19:53) odbijen je jer commit #140 još nije imao zeleni
    vlastiti push run (zaštita „deploy samo testiranog koda”, `pyproject.toml` se broji kao kod). Push run
    50142884747 je potom prošao i objavio stranice s novim buildom: zaštita je radila kako treba.

## Zrak: zadnjih 12 mjeseci i godina uz „Najgori tjedan” (2026-12-20, vlasnik: „zašto nemamo tjedan dana unazad? Kako da imamo pregled godinu dana unazad s vjetrom, temperaturom, graničnim slojem i pm2.5”; „da, prvo zrak pa kartica”)

- Nalaz: pod „Zima” stoji „Najgori tjedan” (najgora zimska epizoda svih zima, ±7 dana); os ima samo dan i mjesec,
  pa se ne zna koja je zima. Zadnjih sedam dana po satu daje Z2 (`air-hourly`, prekidač isključen). U `daily.json`
  za Zagreb PM2.5 završava 31. 12. 2025. (postaja šalje EEA-u samo provjerene podatke), PM10 i NO₂ sežu do 18. 12.,
  vrijeme do 13. 12. 2026.
- Cilj: (1) „Najgori tjedan” s godinom: naslov s datumom i zimom, oznake na osi s godinom na prvom danu i u
  oblačiću; (2) novi odjeljak na vrhu stranice o zraku „Zadnjih 12 mjeseci”: četiri grafikona jedan ispod drugog
  (čestice, temperatura, granični sloj najviši/najniži, vjetar), ista os, puni datumi, „stanje do”.
- Pristup: pipeline dodaje blok `recent` u `air/<grad>/patterns.json` (stranica ga već učitava; 365 dana × 5
  stupaca ≈ 10 kB), ne učitava se cijeli `daily.json` (≈ 400 kB, 14 godina).
  - Prozor: 365 dana do zadnjeg dana dokumenta (`firstDay + days − 1`).
  - Čestice: PM2.5 serija koja ima vrijednost u zadnjih 14 dana prozora (najviše vrijednosti u prozoru, pa
    dnevna prije satne); inače PM10 po istom pravilu; inače PM2.5 serija obrazaca, s rupom do kraja. Uzimaju se i
    neprovjerene vrijednosti (`unverifiedFrom` ide u blok, stranica kaže od kada su neprovjerene). Dvije točke
    mjerenja se ne spajaju.
  - Vrijeme iz `daily.json` (Open-Meteo, kao dosad). Rupe ostaju rupe.
- Odbačeno: učitati `daily.json` u pregledniku (40 × veće); čekati Z2 (satno, samo 7 dana, i isključeno).
- Rizici: `recent` je novo polje → shema na webu ga prima kao neobavezno (stari `patterns.json` do ponedjeljka);
  podaci osvježeni tjedno (ponedjeljak 04:50 UTC), pa „stanje do” mora pisati. PM10 umjesto PM2.5 mora biti jasno
  označen (naslov grafikona i napomena), nikad pod imenom PM2.5.
- Provjera: pytest (prozor, izbor serije: PM2.5 svjež / zastario → PM10 / nijedna; neprovjerene uključene; rupe),
  mypy, ruff; vitest (shema s i bez `recent`, oznake osi s godinom, odjeljak s PM10 napomenom); snimka stranice
  Zagreb sa stvarnim `daily.json` (lokalno izračunat `patterns.json`).
- [x] pipeline `recent` + testovi (prozor, PM2.5 svjež / PM10 umjesto / zimska serija s rupom, neprovjereni dani,
  rupe u vremenu, kraći dokument); `publish` odbija dokument bez `recent` ili s nejednakim stupcima.
- [x] web: zajednički crtež četiri grafikona (`DayCharts`) za „Najgori tjedan” i „Zadnjih 12 mjeseci”; oznake dana
  s godinom („27. pro 2015.”: `dateStyle: "medium"`, jer brojčani oblik daje „31. 12.” pa „01. 01.”); odjeljak na
  vrhu stranice i na vrhu kartice „Zime” u traci; CSV tablica; tekstovi hr/en; testovi (shema s i bez `recent`,
  oznake, tablica).
- [x] Snimke sa stvarnim `daily.json` Zagreba (lokalno izračunat `patterns.json`): PM10 do 18. 12., vrijeme do
  13. 12., neprovjereno od 1. 1. 2026.; „Najgori tjedan” je od 3. 1. 2016. (27. 12. koji je vlasnik vidio bio je
  2015.). Objava stiže s tjednim `air-update` u ponedjeljak 21. 12.
- Sljedeći korak (vlasnik, 2026-12-20: „može se osvježavati redovno za prijašnji dan? … da svatko tko dođe može
  reprezentativno sagledati sve ove podatke i da su ažurni”): dnevni posao koji skida samo zadnja dva tjedna (EEA
  E2a + ERA5) i spaja ih s objavljenim `daily.json`, pa preračuna `patterns.json`; tjedni `air-update` ostaje za
  cjelovitu provjeru. Repozitorij je javan (minute se ne naplaćuju). Otvoreno: zadnjih ~5 dana vremena (ERA5 kasni)
  prazno s natpisom ili popunjeno modelom prognoze (GFS), drugačije iscrtano. Plan dnevnog posla piše se nakon
  odgovora.
- [x] Dnevno osvježavanje (vlasnik, 2026-12-20: „ostavi prazno s natpisom”, „spoji i PR za dnevno osvježavanje”):
  `air-update` svako jutro u 04:50 UTC umjesto ponedjeljkom; cijela povijest svaki put (bez stanja između
  runova; spajanje samo zadnja dva tjedna odbačeno jer uvodi stanje koje se može razići s izvorima koji naknadno
  ispravljaju podatke). ~23 min po runu (javni repozitorij, minute se ne naplaćuju), ~4 000 od 10 000 dnevnih
  Open-Meteo poziva. Zadnjih ~5 dana vremena ostaje prazno, s natpisom „vrijeme do …”. Tekst na stranici: „svako
  jutro”.

## Faza Z — kvaliteta zraka i vremenski uvjeti (pod „Uživo”) — PLAN 2026-12-17 (vlasnik: „ajmo dodati još jednu stavku pod uživo … graditi hoćemo ali nećemo pustit van dok ne završimo”; okosnica odobrena: „analiza obrazaca iz prošlih zima kao glavna okosnica, a ‚sada’ na karti kao dodatak … Zagreb kao pilot s 2–3 godine povijesnih/validiranih podataka + satno osvježavanje i mehanizam skrivanja sloja”; čeka potvrdu plana)

**Cilj:** pokazati u kojim vremenskim uvjetima zrak postaje loš (zima, grijanje): satna mjerenja PM2.5, PM10 i
NO2 s postaja uz temperaturu, tlak, vlagu, vjetar i visinu graničnog sloja na istoj satnoj osi. Okosnica je
analiza prošlih zima (od prvog dana ima što pokazati); trenutna vrijednost na karti je dodatak. Pilot Zagreb,
zatim Hrvatska, zatim regija. Na gridatlas.eu se ne vidi dok vlasnik ne kaže.

**Ne-ciljevi:** CO2 (ne mjeri se na postajama; ako ikad, uz bilance goriva, ne ovdje); tvrdnje o uzroku
(„grijanje je krivo X %”): prikaz pokazuje podudaranje uvjeta, ne udio izvora; vlastiti model raspršenja ili
karta koncentracija između postaja (interpolacija).

**Izviđanje (2026-12-17):**
- EEA Air Quality Download Service (`eeadmz1-downloads-api-appservice.azurewebsites.net`, Swagger): POST
  `/ParquetFile/urls` s `countries`, `cities`, `pollutants`, `dataset` (1 = E2a, nevalidirano, „up-to-date”,
  od 2024.; 2 = E1a, validirano, godišnje do 30. 9. za prethodnu godinu), `aggregationType: hour`. Vraća
  popis Parquet datoteka po mjernoj točki (`HR_DOC_TYPE_D_SPO_<n>.parquet`). E2a datoteka za Zagreb promijenjena
  17. 12. u 17:46 UTC (sat prije provjere), E1a 3. 7. 2026. Vrijeme mjerenja u EEA metapodacima: UTC+1.
- Zemlje u EEA servisu: AL, AT, BA, HR, HU, IT, ME, RS, SI, ali **ne XK**. Kosovo bi trebalo vlastiti izvor
  (kasnije, zasebna odluka).
- Gradovi za HR u servisu: Zagreb, Osijek, Rijeka, Slavonski Brod, Split, Pula. Za Zagreb (PM2.5, PM10, NO2)
  vraćene su samo 3 E2a i 4 E1a datoteke, tj. malo mjernih točaka. Gradska mreža Zagreba ima ih više; je li
  ih još moguće dobiti pod jasnom licencom (npr. portal kvalitete zraka MZOZT) provjerava se u Z0.
- Open-Meteo Historical Weather API (`archive-api.open-meteo.com`, ERA5 / ECMWF IFS, CC BY 4.0, atribucija
  „Weather data by Open-Meteo.com”, besplatno za nekomercijalno): za točku u Zagrebu satno `temperature_2m`,
  `relative_humidity_2m`, `pressure_msl`, `wind_speed_10m` i `boundary_layer_height` (10. 1. 2025.: od 860 m
  danju do 10 m noću, tipična zimska inverzija). To je reanaliza modela (mreža ~9–25 km), ne mjerenje na
  postaji; tako se i označava.
- Projekt već koristi Open-Meteo, ali samo u pregledniku („blizu mene”). Pipeline nema čitač Parqueta:
  potrebna nova ovisnost `pyarrow` (Apache 2.0) u `pipeline/pyproject.toml`.

**Pristupi (izbor podataka):**
- **A (preporuka): EEA za zrak + Open-Meteo za vrijeme.** Oba imaju jasnu licencu i pokrivaju regiju jednim
  sučeljem; vrijeme dolazi za točnu točku svake postaje, bez uparivanja s udaljenom meteo postajom; visina
  graničnog sloja je izravna mjera „zarobljenog zraka”, bolja od samog tlaka. Mana: vrijeme je model, ne
  mjerenje; mali broj zagrebačkih točaka u EEA-u.
- B: EEA za zrak + izmjerene meteo postaje (DHMZ ili Meteostat, CC BY-NC). Mjerenje umjesto modela, ali
  DHMZ uvjeti korištenja nisu jasni, a uparivanje postaja (udaljenost, visina, rupe) dodaje složenost iz
  zalijepljene upute bez dobitka za pitanje „u kojim uvjetima”.
- C: nacionalni portali (HR, SI, RS …) za zrak. Više postaja, ali deset različitih sučelja i licenci; tek
  kao dopuna za Zagreb ako Z0 pokaže da EEA ima premalo točaka.

**Skrivanje dok se gradi (prijedlog):** zastavica u trenutku gradnje weba, `VITE_FEATURES=air`. Postavlja
se samo za preview grane (`web.yml`, korak gradnje za granu ≠ main); produkcijski paket taj kod ni ne sadrži
(Vite ga izbacuje), pa nema skrivenog URL-a koji bi netko našao. Datoteke podataka idu u R2 pod `air/` i ne
spominje ih `current.json` dok zastavica ne postane javna. Mana: preview nema pravu podlogu (MapTiler ključ
vezan za domenu); vlasnik može u MapTileru dodati `*.energetska-karta-a70.pages.dev` među dopuštene domene
(na vlasniku, nije nužno).
Alternativa: parametar u adresi (`?eksperiment=zrak`) na produkciji: prava podloga, ali kod i podaci su javni
i netko ih može naći. Odbačeno zbog „nećemo pustit van”.

**Faze:**
- **Z0 Izviđanje podataka (bez objave):** `pyarrow` u pipeline; skripta koja za Zagreb skine E1a (2022–2025) i
  E2a (2024–danas), izbroji mjerne točke po onečišćivaču, pokrivenost po satu (rupe), kašnjenje E2a za
  „sada”, točno značenje vremenske oznake (početak/kraj sata, UTC+1) i oznake valjanosti; isto za Open-Meteo.
  Ishod u ovaj plan, s brojkama. **Točka odluke vlasnika:** je li Zagreb s toliko točaka dovoljan pilot ili
  dodajemo izvor C.
- **Z1 Pipeline:** modul `pipeline/src/energymap/air/` (pydantic modeli, provenijencija EEA + Open-Meteo po
  zapisu): postaje (id, ime, koordinate, tip: promet/pozadina, onečišćivači); satni niz po postaji
  (vrijednost, jedinica µg/m³, valjanost E1a/E2a) spojen s vremenom na isti UTC sat; rupe ostaju rupe (bez
  interpolacije); svi zapisi u UTC, prikaz u lokalnom vremenu. Proizvodi: `air/stations.json`,
  `air/<postaja>/<godina>.json` (satno), `air/patterns.json` (unaprijed izračunati režimi, vidi Z3).
  Workflow `air-hourly` (isti obrazac kao `live-hourly`: zadnjih 48 h E2a + vrijeme) i `air-backfill`
  (jednokratno i nakon objave novog E1a). Testovi na isječcima pravih datoteka u `tests/fixtures`.
- **Z2 Sloj na karti (skriven):** postaje kao točke obojene po europskom indeksu kvalitete zraka (EAQI
  pragovi EEA za PM2.5, PM10, NO2), oblačić s vrijednošću i satom mjerenja, oznaka „nevalidirano” za E2a;
  detalji postaje: zadnjih 7 dana zraka uz temperaturu, vjetar i granični sloj na istoj osi.
- **Z3 Analiza obrazaca (okosnica):** panel „Kad je zrak loš” za grad: (a) režimi: sati razvrstani po
  uvjetima (hladno < 0 °C / 0–10 / > 10; granični sloj < 200 m / 200–800 / > 800; vjetar < 2 m/s / više) i
  raspodjela PM2.5 po režimu (medijan i 90. percentil, broj sati); (b) zima prema ljetu, radni dan prema
  vikendu; (c) primjer epizode: najgori zimski tjedan kao graf više varijabli. Uz sve tri napomene: korelacija
  nije uzrok; postaja nije prosjek grada; E2a je nevalidiran. Sve se računa u pipelineu, web samo crta.
- **Z4 Hrvatska pa regija:** ostali gradovi iz EEA (HR: Osijek, Rijeka, Slavonski Brod, Split, Pula; zatim
  glavni gradovi regije); Kosovo zasebno.
- **Z5 Objava:** odluka vlasnika; zastavica postaje zadana, atribucije (EEA, Open-Meteo) u legendi i „O karti”,
  stranice na oba jezika.

**Rizici:** EEA sučelje je mlado (stari CSV servisi ugašeni krajem 2024.), može se promijeniti, pa se
provjerava shema pri čitanju i build pada glasno; E2a može kasniti ili imati rupe; Open-Meteo besplatni
limit (10 000 poziva dnevno) je dovoljan za desetke postaja, ali satni posao šalje jedan poziv po postaji;
modelirano vrijeme u kotlini može odstupati od mjerenja; „režimi” s premalo sati ne govore ništa (prag
minimalnog broja sati, ispod njega se ne prikazuje).

**Licence:** EEA podaci uz atribuciju (točan tekst iz uvjeta EEA provjerava se u Z0); Open-Meteo CC BY 4.0;
projekt je nekomercijalan.

- [x] Z0 izviđanje podataka, brojke u plan, odluka vlasnika (2026-12-17)
  - 2026-12-17 (vlasnik: „da, kreni sa Z0 i dodaj pyarrow”): `pyarrow>=17` u `pipeline/pyproject.toml`
    (lokalno 26.0.1). Shema EEA datoteke: `Samplingpoint`, `Pollutant` (5 = PM10, 6001 = PM2.5, 8 = NO2),
    `Start`/`End` (sat, UTC+1), `Value` (decimal), `Unit` („ug.m-3”), `AggType` („hour”), `Validity` (1 valjano,
    −1 nevaljano), `Verification` (1 validirano u E1a, 3 nevalidirano u E2a), `ResultTime`, `DataCapture`.
  - E1a (validirano) seže do 31. 12. 2025.; E2a (nevalidirano) u datotekama počinje 1. 1. 2026. Zajedno daju
    neprekinut niz. Nevaljanih sati u E1a ~6 % (NO2).
  - **Zagreb u EEA-u (gradska oznaka „Zagreb”): samo 3 aktivne mjerne točke, i nijedna PM2.5.** NO2 ×2
    (SPO 402 i 412, 2013.–danas, 2021. nedostaje kod 412) i PM10 ×1 (SPO 1077, tek od 2023.). Jedna starija
    PM10 točka (SPO 414) ugašena 2014. Upit filtrom po onečišćivaču radi samo uz grad; bez grada filtar treba
    prazan popis gradova (`"cities": []`).
  - **Cijela Hrvatska u EEA-u:** aktivnih (2025.+) PM2.5 10, PM10 14, NO2 16 točaka; po gradskoj oznaci
    Osijek 3, Rijeka 4, Slavonski Brod 2, Split 1, Pula 2; ostale nemaju grad (prigradske, industrijske,
    ruralne). Gdje su točno, ne zna se: EEA servisi s metapodacima postaja (`discomap.eea.europa.eu`,
    `air.discomap…`) 17. 12. vraćaju stranicu „Temporary disruption”. Provjera ponovno.
  - E2a „sada”: zadnji sat u datotekama 17. 12. 16:00 (UTC+1), objavljen oko 18:20; „sada” kasni ~2–3 sata.
    Neke točke stoje od listopada (zadnji sat 24. 10.), tj. „sada” mora pokazati starost svakog podatka.
  - Hrvatski portal (iszz.azo.hr): izvoz u Excel i popis postaja s koordinatama, bez sučelja (API) i bez
    navedene licence; vrijednosti uživo „nisu službeni rezultati”. Kao izvor C traži upit o uvjetima.
  - Odluka vlasnika (2026-12-17, „da, idemo Zagreb s EEA podacima plus Slavonski Brod”): pilot Zagreb +
    Slavonski Brod, samo EEA.
  - **Dnevne serije (`aggregationType: day`, gravimetrijski PM) mijenjaju sliku:**
    - Zagreb PM2.5 dnevno (SPO 676) 2013.–2025. validirano; PM10 dnevno (SPO 1067 od 2022., 1075 od 2023.);
      starije PM10 (649, 791) do 2022.
    - Slavonski Brod PM2.5 dnevno (SPO 749) 2015.–2025. validirano; satno ima samo NO2 (SPO 651, 2013.–danas)
      i staro PM2.5 (653, 2013.–2014.).
    - Nevalidirani dnevni PM (E2a) stao je 3. 7. 2026. (laboratorij, ne mreža): za „sada” PM dnevno ne služi.
    - Zima (XII–II) prema ljetu (VI–VIII), prosjek valjanih dana: Slavonski Brod PM2.5 59,3 prema 12,2 µg/m³,
      468 zimskih dana iznad 50 µg/m³ (2015.–2025.); Zagreb PM2.5 30,0 prema 10,0, 152 takva dana.
  - Open-Meteo (Slavonski Brod, 1. 1. 2015.): svih pet varijabli postoji i za 2015. (−9,5 °C, 1039 hPa,
    granični sloj 10–40 m); `timezone=Etc/GMT-1` daje istu satnu os kao EEA (UTC+1). Zadnji sati u arhivi su
    prognoza modela (arhiva vraća vrijednosti i za tekući dan), pa se u nizu označavaju kao takvi.
  - **Posljedica za plan (moj izbor, uz vlasnikovu potvrdu pilota):** okosnica analize (Z3) radi na **danima**:
    dnevni PM2.5/PM10 prema dnevnim uvjetima (srednja temperatura, najniži granični sloj, srednji vjetar,
    tlak, vlaga), 10+ zima u oba grada. Satni niz (Zagreb PM10 od 2023. i NO2 od 2013., Slavonski Brod NO2)
    služi za „sada” na karti i za graf epizode. „Sada” za PM2.5 ne postoji ni u jednom gradu.
  - Otvoreno: koordinate, imena i tip postaja (EEA metapodaci u prekidu 17. 12.; ponovno u Z1, inače
    hrvatski portal „Podaci o postajama”).
- [x] Z1 pipeline (vlasnik 2026-12-17: „AJMO Z1”). Prilagođeno nalazima Z0 (zamjenjuje opis Z1 gore):
  - Sve je vezano za EEA `Samplingpoint` (npr. `HR/HR_DOC_TYPE_D_SPO_676`); imena, koordinate i tip postaja
    zaseban su korak (EEA metapodaci), potreban tek za Z2. Hrvatski portal se ne koristi bez uvjeta korištenja.
  - **Vrijeme po gradu, ne po postaji (odstupanje od pristupa A):** mreža ERA5 je ~25 km, pa su sve postaje
    jednog grada u istoj ćeliji. Model fiksiran na `models=era5` (svih pet veličina od 2013., bez skoka izvora
    2017. kad bi „najbolji izbor” prešao na IFS); ERA5 kasni ~6 dana (17. 12. zadnji sat 11. 12. 23:00), novi
    dani ostaju bez vremena dok ne stigne, bez prognoze u nizu.
  - Vremenska os: EEA `Start`/`End` su UTC+1 bez ljetnog vremena; pri čitanju se jednom pretvaraju u UTC.
    EEA dan D = [D−1 23:00, D 23:00) UTC; dnevno vrijeme se računa nad tim prozorom (24 sata, inače prazno).
    Satna vrijednost EEA je prosjek [Start, End); uparuje se s ERA5 vrijednošću u trenutku `End`.
  - Valjanost: dopušteni kodovi 1, 2, 3 (valjano; 2–3 ispod granice detekcije), nevaljani −1 i −99; svaki
    drugi kod ruši čitanje. Provjera (`Verification`) 1 i 2 = validirano, 3 = nevalidirano. Kad E1a i E2a
    pokrivaju isti sat ili dan, vrijedi E1a. `Value` (decimal) se izričito pretvara u float.
  - Dnevna srednja vrijednost satnog niza (NO2, PM10) samo uz najmanje 18 valjanih sati (75 %, pravilo EU).
  - Proizvodi (R2, `air/`, ne spominje ih `current.json`): `air/index.json` (gradovi, mjerne točke, razdoblja,
    izvori), `air/<grad>/daily.json` (stupci po EEA danu: dnevni PM i dnevne srednje vrijednosti satnih nizova,
    dnevno vrijeme), `air/<grad>/hourly-<godina>.json` (satni nizovi i satno vrijeme).
  - CLI `energymap air fetch | publish-r2 | publish-dir`; workflow `air-update` samo ručno (`workflow_dispatch`),
    bez crona do Z2 (javni r2.dev put i Open-Meteo kvota).
  - Testovi na isječcima pravih EEA datoteka (pyarrow) i jednom spremljenom Open-Meteo odgovoru.
  - **Napravljeno 2026-12-17:** `energymap/air/` (`eea.py`, `weather.py`, `series.py`, `publish.py`), CLI
    `energymap air`, `.github/workflows/air-update.yml` (samo ručno), `tests/test_air.py` (17 testova na
    isječcima: SPO 749 dnevni PM2.5 E1a, SPO 402 satni NO2 E1a→E2a na prijelazu 2025./2026., Open-Meteo
    Slavonski Brod siječanj 2025.). Lokalni pravi dohvat: 36 s, 31 datoteka (Zagreb 9 nizova ~5,8 MB,
    Slavonski Brod 3 niza ~4,5 MB; satni ~400 KB po godini).
  - Odstupanja od plana: satne datoteke idu po **EEA godini** (od 31. 12. 23:00 UTC), ne po UTC godini, inače
    bi nastala datoteka `hourly-2012.json` s jednim satom. Dnevno vrijeme računa se **po veličini zasebno**:
    ERA5 nema visinu graničnog sloja za siječanj–lipanj 2024. (4368 sati); bez toga bi 183 dana izgubila i
    temperaturu, tlak, vlagu i vjetar.
  - Prvi pogled na podatke (provjera smislenosti, ne analiza Z3): zimski PM2.5 Slavonski Brod 59,2 µg/m³ prema
    ljetnih 12,1; Zagreb 30,0 prema 10,0. Zimi uz najniži granični sloj ispod 50 m Slavonski Brod 69,8 prema
    33,9 kad je sloj 200 m ili više; Zagreb 33,6 prema 22,3.
- [x] Z2 skriveni sloj na karti — PLAN 2026-12-17 (vlasnik: „da, napiši plan za Z2”); **ZATVORENO 2026-12-18**
  (vlasnik: „da, spoji #151 i zatvori Z2”). Koraci 1–8 spojeni kroz #145–#151; Z2b ostaje otvoren (ispod).
  Stanje na zatvaranju: sloj postoji samo u preview buildovima (`FEATURES_PREVIEW=air`), main i gridatlas.eu
  ga nemaju (grep osigurač u `web.yml`, e2e `air.spec.ts`). `SCHEDULE_AIR` je isključen: `air/now.json` se
  osvježava samo ručnim `air-hourly` runom, pa preview nakon ~8 h od zadnjeg runa pokazuje sive točke
  („nema svježeg mjerenja”), kako pravilo i predviđa. Uključivanje satne objave ostaje zasebna odluka vlasnika.
  Otvoreno izvan Z2: provjera EAQI granica na izvoru EEA prije Z5; Z1 dorada (stupci samih `null` za mrtve nizove).

  **Cilj:** na preview gradnji (ne na gridatlas.eu) pod „Uživo” prekidač „Kvaliteta zraka”: točka po gradu obojena
  europskim indeksom (EAQI) iz zadnjeg satnog mjerenja, klik otvara traku grada sa zadnjim vrijednostima po
  mjernoj točki i grafom zadnjih 7 dana (zrak uz temperaturu, vjetar i granični sloj). Analiza zima je Z3, ne ovdje.

  **Zatečeno stanje (2026-12-17):**
  - Web: „Uživo” ima jedan prekidač (`live`, boolean u `AppState` i adresi `live=1`, `FiltersPanel.tsx`), nije
    `LayerKey`. Dodatni slojevi idu kroz `useOverlay` (učitava se samo dok je sloj uključen), GeoJSON izvor u
    `map/sources.ts`, klik kroz `overlayHit` u `MapView.tsx` → `onX(id)` → svoja traka (`GeothermalBar`,
    `CapacityBar`, `LngBar`). Grafovi: `chart.js` (`energy/charts.tsx`).
  - Zastavica pri gradnji već postoji kao obrazac: `VITE_SUPPORT` → `supportEnabled()` u `support.ts`, čita
    `readConfig` (`config.ts`), postavlja `web.yml` iz varijable repozitorija za sve grane.
  - Podaci (Z1): `air/<grad>/hourly-<godina>.json` nosi satne nizove, ali vrijeme iz ERA5 arhive kasni ~6 dana,
    a cijeli dohvat traje ~36 s i ~10 MB; za „sada” prevelik i bez svježeg vremena. Satni NO2 kasni ~4 h (dohvat
    19:24 UTC, zadnji sat 15:00–16:00 UTC). PM2.5 se u oba grada mjeri samo dnevno (Z0), PM10 satno samo u Zagrebu.
  - **Koordinate postaja nema:** EEA metapodaci (discomap, CDR, airindex) i dalje 503 (17. 12. navečer); servis za
    preuzimanje daje uz mjernu točku samo `pk` i `localid` (`/City/GetCountryCitySpos`), bez položaja i imena.

  **Pristupi (položaj na karti):**
  - **A (preporuka): točka po gradu** (središte grada iz `CITIES`, ista točka za koju se traži vrijeme). Iskreno
    prema podacima: vrijeme je ionako po gradu, a postaje se zasad znaju samo po oznaci. Traka navodi mjerne točke
    po oznaci (npr. „mjerna točka SPO 402, NO2”) uz rečenicu da položaj i ime postaje dolaze kasnije. Kad EEA
    metapodaci prorade, Z2b dodaje postaje kao zasebne točke (ime, tip promet/pozadina) bez promjene ostatka.
  - B: čekati EEA metapodatke i odmah crtati postaje. Točnije, ali nepoznat rok (EEA najavljuje „privremeni
    prekid”) i blokira sve ostalo.
  - C: koordinate iz OpenStreetMapa (`monitoring:air_quality`) ili hrvatskog portala. OSM je nepotpun i bez veze
    na EEA oznaku; portal nema uvjete korištenja (odluka Z0). Odbačeno.

  **Pristupi („sada”):**
  - **A (preporuka): mala datoteka `air/now.json`** iz zasebnog satnog posla: samo E2a satne datoteke (bez E1a i
    dnevnih), zadnjih 7 × 24 sata po mjernoj točki, i vrijeme za iste sate iz Open-Meteo **forecast** sučelja
    (`past_days=7`, model fiksiran nakon provjere u koraku 1, označen kao „model analize”, ne ERA5; nikad se ne
    miješa u dnevne nizove Z1/Z3). Veličina: ~2 grada × 3 niza × 168 sati, nekoliko KB.
  - B: satno ponavljati cijeli Z1 dohvat. ~10 MB i ~30 poziva Open-Meteo svaki sat, a vrijeme i dalje 6 dana staro.
    Odbačeno.

  **Indeks (EAQI, revizija EEA 2024, usklađena sa smjernicama WHO 2021):** satne koncentracije za sve
  onečišćivače (nema više 24-satnog prosjeka za PM). Granice u µg/m³ (dobro / prihvatljivo / umjereno / loše /
  vrlo loše / iznimno loše):
  - PM2.5: 0–5 / 6–15 / 16–50 / 51–90 / 91–140 / > 140
  - PM10: 0–15 / 16–45 / 46–120 / 121–195 / 196–270 / > 270
  - NO2: 0–10 / 11–25 / 26–60 / 61–100 / 101–150 / > 150
  Izvor: EEA, „EEA's revision of the European air quality index bands” (ETC HE Report 2024/17) i stranica
  airindex.eea.europa.eu. Obje su 17. 12. bile nedostupne (503), pa su brojke uzete iz dva neovisna prijepisa (Open-Meteo, PR #1166 na
  open-meteo-website; zexy2/Hava81 #1730 koji citira EEA stranicu). **Prije Z5 provjeriti na izvoru EEA**;
  dotad sloj ionako nije javan. Granice se uspoređuju nakon zaokruživanja na cijeli µg/m³ (kako ih EEA piše).
  - Indeks grada = najlošiji razred među zadnjim satnim vrijednostima njegovih mjernih točaka, ako je kraj tog
    sata mlađi od 8 h; inače siva točka „nema svježeg mjerenja” (nikad stara boja kao da je sada).
  - Zašto 8 h: E2a se ne objavljuje svaki sat nego u serijama (17. 12.: `Last-Modified` svih četiriju satnih
    datoteka 17:46 pa 20:33 UTC, ~3 h razmaka), a zadnji sat u seriji je ~2 h stariji od objave (dohvat 19:24
    vidio zadnji sat 15:00–16:00 UTC u svim nizovima). Najveća očekivana starost ~5–6 h; 8 h je prag uz rezervu.
    Satni posao u sažetku bilježi zadnji sat i `Last-Modified`, pa se prag nakon prvog tjedna potvrdi ili
    pomakne brojkama.
  - Rečenica u traci: indeks iz NO2 (i PM10 u Zagrebu); PM2.5 se ovdje mjeri samo dnevno pa nije u „sada”.

  **Skrivanje:** `VITE_FEATURES` (popis odvojen zarezom, zasad samo `air`). Kod sloja ne smije ni ući u `dist/`
  na mainu (inače je chunk javno dohvatljiv). Ni dinamički `import()` ni funkcija nad `import.meta.env` to ne
  jamče: Rollup izbacuje samo granu čiji je uvjet doslovno `false`. Zato:
  - `web/vite.config.ts` (Node, u trenutku gradnje) čita `VITE_FEATURES`, provjerava ga i ruši gradnju na
    nepoznatoj riječi (tipfeler ne prolazi tiho), te izlaže `define: { __FEATURE_AIR__: JSON.stringify(on) }`;
    deklaracija u `web/src/env.d.ts`.
  - Aplikacija pita samo `if (__FEATURE_AIR__)` (u `App.tsx`), što postaje `if (false)`: grana i `import()`
    trake i sloja nestaju. `App` dalje prosljeđuje zastavicu kao prop (`FiltersPanel`, `MapView`), pa testovi
    komponenti pokrivaju oba stanja bez trikova s okolinom.
  - `web.yml`, korak gradnje u `deploy`: `VITE_FEATURES: ${{ github.ref != 'refs/heads/main' &&
    vars.FEATURES_PREVIEW || '' }}`, dakle na mainu (push i ponovna gradnja nakon podataka) uvijek prazno,
    neovisno o varijabli. Nakon gradnje na mainu: `grep -rl "air/now.json" dist/` mora biti prazan, inače
    gradnja pada (osigurač).
  - Bez zastavice nema prekidača i `zrak=1` u adresi se ne čita. Vlasnik postavlja varijablu
    `FEATURES_PREVIEW=air` (Settings → Variables).
  - e2e posao gradi sam (Playwright `webServer`, bez `VITE_FEATURES`), pa postojeći e2e ostaje dokaz da sloja
    bez zastavice nema; uključeno stanje pokrivaju vitest testovi preko propa. Druga e2e gradnja (+~15 min CI-ja)
    ne isplati se.

  **Koraci:**
  1. Pipeline `air now`: `energymap/air/now.py`: E2a satne datoteke gradova (postojeći `eea.file_urls` +
     `read_file`), zadnjih 168 sati; nizovi bez ijedne vrijednosti u tom prozoru se izostavljaju (Z1 ih u
     godišnjim satnim datotekama nosi kao stupce samih `null`, npr. SPO 653 i SPO 414 u `hourly-2026.json`;
     to je zasebna sitna dorada Z1, ne dio Z2). Open-Meteo forecast `past_days=7` s pet istih veličina; sati
     nakon trenutka dohvata (prognoza) se režu, u `now.json` nikad ne ulazi prognoza. Prvo provjera
     (bez koda u repou) koji model forecast sučelja daje `boundary_layer_height` za HR satno (kandidati
     `ecmwf_ifs025`, `icon_eu`, `gfs_seamless`); fiksira se jedan, ako nijedan nema granični sloj, stupac ostaje
     prazan i to piše u traci. Dokument `{version, generatedAt, cities[{id, name, country, point, latestHour,
     series[{samplingPoint, pollutant, firstHour, values[168]}], weather{model, temperature, wind,
     boundaryLayer}}], sources}`; validacija duljina; CLI `air now-fetch | now-publish-r2 | now-publish-dir`;
     testovi na postojećem E2a isječku i jednom spremljenom forecast odgovoru.
  2. Workflow `air-hourly.yml`: cron `25 * * * *`, uključen tek uz `vars.SCHEDULE_AIR == 'true'` (kao
     `SCHEDULE_OSM`), plus `workflow_dispatch`; `air-update` dobiva tjedni cron pod istim uvjetom. Satno, iako
     EEA objavljuje svaka ~3 h: faza serija nije poznata, a satni posao kasni najviše sat iza objave; trošak je
     malen (2 grada × 24 = 48 poziva Open-Meteo dnevno + tjedni dohvat ~30, ~2 min Actionsa po runu).
     **Uključivanje `SCHEDULE_AIR` je zasebna odluka vlasnika**: tada počinje satna objava na javni r2.dev put.
  3. Web zastavica: `web/features.ts` (čista funkcija `parseFeatures`, koju zove `vite.config.ts`),
     `define` `__FEATURE_AIR__` + `env.d.ts`, `web.yml` (varijabla i grep osigurač na mainu), testovi
     `features.test.ts` (prazno, `air`, razmaci, nepoznato → greška).
  4. Web podaci: `data/air.ts`: zod sheme `air/now.json`, `loadAirNow`, `AIR_NOW_KEY`, `eaqiBand(pollutant,
     µg)`, `cityIndex(city, now)` (6 h pravilo), `airOverlay` (GeoJSON točke s razredom); `data/air.test.ts` s
     granicama (5 → dobro, 6 → prihvatljivo, 140/141 za PM2.5 itd.), starim satom i gradom bez nizova.
  5. Web karta: `AppState.air` + adresa `zrak=1` (čita se samo uz zastavicu), prekidač pod „Uživo”,
     `AIR_SOURCE`/`AIR_LAYER` (krug + ime grada), boje razreda u `map/palette.ts` za svijetlu i tamnu temu
     (EEA boje kao polazište, provjera kontrasta i CVD postojećim `cvd` alatom), klik kroz `overlayHit` →
     `onAirCity(id)`.
  6. `panels/AirBar.tsx` (lijeno učitan): zadnje vrijednosti po mjernoj točki (vrijednost, razred, sat u
     lokalnom vremenu, „nevalidirano”), graf 7 dana (`chart.js`: onečišćivači na lijevoj osi, temperatura i
     granični sloj kao drugi graf ispod, ista vremenska os), legenda razreda, izvori (EEA; „Weather data by
     Open-Meteo.com”, CC BY 4.0) i napomene: postaja nije prosjek grada; točka je središte grada, ne položaj
     postaje; vrijeme je model. Tekstovi u `hr.ts` i `en.ts`. Testovi trake (prazno, staro, oba grada).
  7. Testovi uključenog stanja u vitestu (prop `air` u `FiltersPanel`, `AirBar` nad fixtureom `now.json`); e2e
     ostaje bez zastavice i dokazuje da prekidača nema. Uključeno stanje u pravom pregledniku provjerava korak 8.
  8. Provjera na preview adresi PR-a: snimke (Playwright) svijetla/tamna, mobitel; vrijeme od klika do trake.
  - **Koraci 1–2 napravljeni 2026-12-17** (vlasnik: „da, odobravam, otvori PR i kreni s now.json”):
    - Provjera forecast modela (Zagreb, `past_days=7`): `boundary_layer_height` daje **samo NOAA GFS**
      (`gfs_seamless`; `best_match` ga uzima iz GFS-a); ECMWF IFS 0.25, ICON EU/seamless i Météo-France vraćaju
      ga prazno (192/192 `null`). Fiksiran `gfs_seamless` za svih pet veličina (jedan model). GFS i ERA5
      granični sloj nisu ista mjera: Z3 režimi računaju se samo iz ERA5 povijesti, „sada” se s njima uspoređuje
      tek uz napomenu.
    - `energymap/air/now.py` (`window`, `fetch_recent_weather`, `fetch_recent_measurements`, `now_document`,
      `validate_now`, `publish_now`); `publish.read_local` izuzima `now.json` iz punog objavljivanja.
      CLI `air now-fetch | now-publish-r2 | now-publish-dir`. 8 testova u `tests/test_air_now.py` (pravi E2a
      isječak, spremljen forecast odgovor, `httpx.MockTransport`).
    - Workflow `air-hourly.yml` (`25 * * * *`) i tjedni cron `air-update` (ponedjeljak 04:50 UTC), oba iza
      `vars.SCHEDULE_AIR == 'true'`; `keepalive` i `test_workflow_rules.py` znaju novi prekidač; `infra/README.md`
      i `PRIPREMA.md` ga opisuju.
    - Pravi dohvat lokalno: 11,9 s, `now.json` 13 KB; Zagreb 3 niza (PM10 SPO 1077, NO2 SPO 402 i 412), Slavonski
      Brod 1 (NO2 SPO 651); mrtvi SPO 414 i 653 izostavljeni; vrijeme 168/168 sati u svim stupcima. EEA objava
      22:44 UTC (prethodne 17:46 i 20:33), zadnji sat 19:00–20:00 UTC: ~3 h između serija i ~3 h kašnjenja,
      u skladu s pravilom od 8 h.
  - **Korak 3 napravljen 2026-12-18** (vlasnik: „da, spoji #144 i #145 pa kreni s korakom 3”):
    - `web/vite/features.ts` (`parseFeatures`, `featureDefines`; odstupanje od plana: u `web/vite/` uz ostale
      pomoćnike gradnje, ne u `web/`, jer se tamo već traže testovi `vite/**/*.test.ts`), `define` u
      `vite.config.ts`, deklaracija `web/src/features.d.ts`, 3 testa u `vite/features.test.ts`.
    - `web.yml`: `VITE_FEATURES` iz `vars.FEATURES_PREVIEW` samo kad `github.ref != 'refs/heads/main'`; na mainu
      novi korak nakon gradnje pada ako `dist/` sadrži `air/now.json`.
    - Dokaz izbacivanja (privremeni modul s oznakom iza `if (__FEATURE_AIR__) void import(...)`, nije u commitu):
      `vite build` bez zastavice: 0 datoteka s oznakom, nema chunka; s `VITE_FEATURES=air`: chunk i njegova
      mapa. `VITE_FEATURES=zrak` ruši gradnju („unknown features: zrak”).
  - **Korak 4 napravljen 2026-12-18** (vlasnik: „da, spoji #146 i kreni s korakom 4”): `web/src/data/air.ts`
    (`AirNowSchema`/`parseAirNow` uz provjeru duljina, `loadAirNow` s `loadedAt`, `EAQI_LIMITS`, `eaqiBand` nakon
    zaokruživanja na cijeli µg/m³, `cityNow`, `airOverlay`), fixture iz pravog `now.json` (zadnjih 6 sati
    17. 12.), 12 testova. Pravilo 8 h primijenjeno **po mjernoj točki**, ne po gradu: točka koja kasni (npr.
    zadnji sat jučer) ostaje u traci označena kao stara, ali ne boji grad. Trenutak „sada” je trenutak
    učitavanja (`loadedAt`), pa je boja čista funkcija podataka; sloj se ponovno učita pri uključivanju.
    Na stvarnim podacima 17. 12. u 22:49: Zagreb „loše” (NO2 63,8 na SPO 402), Slavonski Brod „umjereno”
    (NO2 33,6). Modul još nitko ne uvozi (korak 5), pa ne ulazi ni u jedan build.
  - **Korak 5 napravljen 2026-12-18** (vlasnik: „da, spoji #147 i kreni s korakom 5”):
    - Boje: EEA-ine vlastite EAQI boje (`#50F0E6`, `#50CCAA`, `#F0E641`, `#FF5050`, `#960032`, `#7D2181`) na
      obje teme, jer se tako čita svaka EAQI karta. Izmjereno `cvd` alatom: susjedni i svi razredi razmaknuti
      ≥ 0,096 (OKLab) u normalnom vidu i sve tri vrste daltonizma; kontrast prema kopnu im je slab (svijetla
      tema 1,2–8,1, tamna 1,1–7,4), pa krug dobiva prsten u boji teksta oznaka (13,9 : 1 svijetla, 7,8 : 1
      tamna). „Nema svježeg mjerenja” `#8A9097`, ≥ 0,110 od svakog razreda. Test u `palette.test.ts`.
    - Karta: `AIR_SOURCE`/`AIR_LAYER` (krug + ime grada) **samo dok je sloj uključen** (kao solarna slika), pa
      je stil svih ostalih buildova nepromijenjen (test u `style.test.ts`). Klik kroz `overlayHit` →
      `onAirCity(id)` (MapView prop; traka ga koristi u koraku 6).
    - Stanje: `AppState.air`, adresa `zrak=1` (čita se i piše u svakom buildu, djeluje samo uz zastavicu:
      `airOn = __FEATURE_AIR__ && state.air`). Prekidač „Kvaliteta zraka (pregled)” pod „Uživo” kroz prop
      `air` (`SidePanel` → `FiltersPanel`), ikona `Wind`.
    - Učitavanje: `loadAir` u `App.tsx` je `__FEATURE_AIR__ ? async … import("../data/air") … : null`. Build
      bez zastavice: 0 datoteka s `air/now.json` (data modul izbačen); sa zastavicom: 2 (chunk + mapa). U
      buildu bez zastavice ostaju samo neutralni dijelovi stila (nazivi razreda `EAQI_ORDER` u `layers.ts`,
      boje u paleti, id sloja), bez podataka i bez učitavanja; tekst prekidača je u `hr.ts`/`en.ts` kako je
      plan i predvidio.
    - Greška učitavanja (EEA ili R2 nedostupni) zasad nema svoj prikaz: točaka jednostavno nema. Poruku i
      „pokušaj ponovno” donosi traka u koraku 6.
    - Testovi: stil (isključen / uključen, `validateStyleMin`), prekidač (bez propa nema ga, s propom
      postavlja `air`), adresa `zrak=1`, paleta, `EAQI_ORDER` = `EAQI_BANDS`. Cijeli vitest 1274/1275 (pao
      `EnergyView` pod opterećenjem, sam za sebe prolazi 17/17), tsc i eslint čisti.
  - **Ručni `air-hourly` run 2026-12-18** (vlasnik: „da, spoji #148, pokreni air-hourly i kreni s korakom 6”):
    run 50280355073 uspješan, `air/now.json` na R2 (Zagreb 3 niza, Slavonski Brod 1). `SCHEDULE_AIR` i dalje
    isključen.
  - **Korak 6 napravljen 2026-12-18:** `panels/AirBar.tsx` (+ `.module.css`), lijeno učitan u `App.tsx` iza
    `__FEATURE_AIR__ ? lazy(...) : null`, u istom utoru trake kao ostale trake (`liveSlot`, `ErrorBoundary`,
    `openBars`). Sadržaj: legenda 6 razreda + „nema svježeg mjerenja”; gumbi gradova (razred i zadnji sat);
    kartica grada s tablicom po mjernoj točki (onečišćivač + SPO, vrijednost, razred, sat do, oznaka „staro”
    prema pravilu 8 h); napomena da se PM2.5 u ova dva grada mjeri samo dnevno; rečenica sa zadnjim vremenom;
    napomene (model, nevalidirani E2a, EAQI revizija 2024, točka = središte grada) i izvori s licencama.
    Stanja učitavanje / greška s „pokušaj ponovno” / nema datoteke (404). Zatvaranje gasi sloj (`zrak=1` nestaje).
    **Odstupanja od plana:** (1) drugi graf crta samo granični sloj, a temperatura i vjetar idu u rečenicu
    „Vrijeme u …”: temperatura u °C i granični sloj u m na istoj osi bili bi nečitljivi, a dvije osi u traci
    od 150 px su gužva; (2) traka ima vlastiti popis gradova, pa se grad bira i bez klika na kartu (tipkovnica,
    čitač ekrana). Klik na točku na karti bira isti grad.
    - Build bez zastavice: 0 datoteka s `air/now.json`, 0 AirBar chunkova, 0 pojava `SPO_`; sa zastavicom
      AirBar js/css chunk. Snimke (Playwright, `vite preview` buildom sa zastavicom i pravim R2 podacima,
      svijetla i tamna): traka, tablica i oba grafa ispravni; razmak točke razreda u tablici popravljen.
    - Testovi: 7 u `AirBar.test.tsx` (kratki naziv točke, legenda i odabir grada, tablica i
      graf, stara točka i sivi grad, greška + ponovno, nema datoteke + zatvaranje, izvori i licence). Cijeli vitest 1273/1282: palo 9 testova u `seo/report` i
      `seo/indexnow` na 5 s timeoutu pod opterećenjem, same za sebe prolaze 24/24; tsc i eslint čisti.
  - **Korak 7 napravljen 2026-12-18** (vlasnik: „da, spoji #149 i kreni s korakom 7”): uključeno stanje već
    pokrivaju vitest testovi iz koraka 5 (`FiltersPanel` prop `air`, stil, adresa) i 6 (`AirBar.test.tsx` nad
    fixtureom). Novo: `e2e/air.spec.ts` (desktop i mobitel): build bez zastavice s `/?zrak=1` nema prekidača
    ni trake i ne traži ništa pod `air/`; susjedni prekidač „Tokovi” mora biti vidljiv, da odsutnost nešto znači.
    `playwright.config.ts` izričito postavlja `VITE_FEATURES: ""`, jer Playwright spaja okolinu procesa i
    lokalni `VITE_FEATURES=air` bi inače tiho promijenio što e2e dokazuje. Kontrola: isti test nad buildom sa
    zastavicom pada na tvrdnji o prekidaču (očekivano 0, nađen 1); usput L-122 (Git Bash i putevi u `VITE_*`).
  - **Korak 8 napravljen 2026-12-18** (vlasnik: „da, postavi FEATURES_PREVIEW i kreni s korakom 8”):
    - `FEATURES_PREVIEW=air` postavljen kao repository variable (`gh variable set`, uz vlasnikovo odobrenje).
      Preview PR-a #151 (`feat-air-preview-check.energetska-karta-a70.pages.dev`) građen s `VITE_FEATURES: air`.
    - `web/scripts/air-preview.mjs <url> <dir>`: uključuje sloj s popisa slojeva kao posjetitelj (svijetla i
      tamna na desktopu, svijetla na mobitelu), mjeri vrijeme do trake, do gradova (`now.json` učitan) i do
      tjedna grada nakon klika, sprema snimke, pada na grešci stranice ili konzole. Greške s `api.maptiler.com`
      (preview domena nije na popisu ključa) i `cloudflareinsights.com` (Pages beacon izvan produkcije) broji
      odvojeno i ne ruše provjeru. Tema se zadaje kroz `localStorage` (`energymap-theme`) i provjerava na
      stranici: karta se uvijek otvara tamna, pa su „svijetle” snimke iz koraka 6 bile zapravo tamne.
    - Na previewu (13:10 UTC): traka 0,33–0,61 s, gradovi 0,54–0,78 s, tjedan 0,42–0,45 s nakon klika; nijedna
      greška aplikacije. Zagreb „loše” (NO2 76 na SPO 402), Slavonski Brod „umjereno”, zadnji sat 09:00.
    - Nađeno i popravljeno: na mobitelu je tablica u traci lomila riječi. SPO je sad ispod onečišćivača, a sat
      bez godine („18. 12. 09:00”; puni datum u `<time datetime>` i `title`); test na ćeliji sata.
    - Imena gradova uz točke na previewu se ne crtaju: oznake dolaze samo uz podlogu s fontovima, a MapTiler
      odbija preview domenu (isto za sve slojeve, već u rizicima). Na podlozi s ključem crtaju se.
  - Z2b (kad EEA metapodaci prorade, zasebno): imena, koordinate i tip postaja u `air/stations.json`, točke
    postaja umjesto/uz točku grada.

  **Izvan opsega Z2:** povijesni grafovi i režimi (Z3), drugi gradovi (Z4), stranice za tražilice i `current.json`
  (Z5), O3 i SO2 (EAQI ih ima, ali nisu u Z0/Z1; dodaju se uz Z4 ako ih EEA daje za gradove).

  **Rizici:** forecast model nema granični sloj (tada prazan stupac, rečeno u traci); EEA E2a kasni ili zastane
  (6 h pravilo daje sivu točku, ne laž); datoteke na javnom r2.dev putu su dostupne onome tko pogodi adresu (nisu
  povezane nigdje; prihvaćeno u planu Faze Z); preview nema pravu podlogu dok vlasnik ne doda pages.dev domenu
  u MapTiler (nije nužno); EAQI brojke iz prijepisa dok EEA ne proradi.

  **Provjera:** pytest/ruff/mypy (pipeline), vitest/tsc/eslint (web), e2e na CI-ju; `dist/` s maina bez koda
  sloja (grep teksta trake); ručni `air-hourly` run i preview snimke prije zatvaranja Z2.
- [x] Z3 analiza obrazaca — PLAN 2026-12-18 (vlasnik: „da, napiši plan za Z3”), koraci 1–6 napravljeni

  **Cilj:** za grad pokazati u kojim vremenskim uvjetima je zimski zrak loš, iz 10+ prošlih zima. Prikaz je u
  istoj traci kao „sada” (Z2), samo na preview buildovima. Pipeline sve računa, web samo crta.

  **Izviđanje (2026-12-18, lokalni Z1 podaci; brojke su preliminarne, ponovno se računaju u koraku 2):**
  - **Najniži dnevni granični sloj (`boundaryLayerMin`) gotovo ništa ne razlikuje:** zbog noćne inverzije je
    ispod 200 m na ~94 % dana (Zagreb 4256 od 4545). Os iz skice Z3 gore (< 200 / 200–800 / > 800 m) zato
    otpada.
  - **Najviši dnevni granični sloj (dnevno miješanje) jasno razdvaja dane.** Zimski PM2.5, medijan:
    - Zagreb: < 300 m 35,8; ≥ 1000 m 15,3 µg/m³;
    - Slavonski Brod: < 300 m 74,2; ≥ 1000 m 33,7 µg/m³.
  - **Mreža temperatura × najviši granični sloj**, samo zima XII–II, samo validirani dani (E1a do 31. 12. 2025.),
    medijan PM2.5 (dana):

    | grad | temperatura | < 400 m | 400–800 m | ≥ 800 m |
    |---|---|---|---|---|
    | Zagreb | < 0 °C | 53,9 (79) | 43,6 (70) | 30,3 (48) |
    | Zagreb | 0–5 °C | 31,7 (214) | 26,5 (202) | 20,5 (134) |
    | Zagreb | ≥ 5 °C | 24,1 (56) | 20,5 (120) | 13,0 (181) |
    | Slavonski Brod | < 0 °C | 83,9 (55) | 54,1 (58) | 46,5 (37) |
    | Slavonski Brod | 0–5 °C | 59,5 (141) | 40,8 (174) | 37,4 (116) |
    | Slavonski Brod | ≥ 5 °C | 69,5 (83) | 56,3 (108) | 33,7 (137) |

    Svih 9 ćelija ima ≥ 37 dana u oba grada.
  - **Satnog PM2.5 nema ni u jednom gradu** (Slavonski Brod samo 2013.–2014.). Epizoda se zato crta **dnevno**.
  - **Na R2 još ništa iz Z1 nije objavljeno:** `air/zagreb/daily.json` i `air/slavonski-brod/daily.json` daju 404,
    jer `air-update` nikad nije pokrenut s objavom.

  **Pristupi:**
  - **Gdje se računa:**
    - **(a) pipeline, `air/<grad>/patterns.json` (izbor):** mala datoteka (desetak KB) i ista logika testirana
      u Pythonu.
    - (b) web iz `daily.json` (~300 KB po gradu): veći prijenos i statistika u pregledniku. Odbačeno.
  - **Gdje se prikazuje:**
    - **(A) kartica „Zime” uz „Sada” u traci grada (izbor):** isti grad i isti sloj, bez nove navigacije, lijeno
      učitano.
    - (B) zasebna stranica u zaglavlju: tek uz Z5, kad ide van i za tražilice.
    - (C) vođena priča: nakon Z5.
  - **Režimi:**
    - **dvije osi (temperatura × najviši granični sloj), a vjetar kao zaseban prikaz (izbor);**
    - križanje 3 × 3 × 2 (18 ćelija) daje ćelije s 1–5 dana. Odbačeno.

  **Odluke (moji prijedlozi, potvrđuje vlasnik):**
  - **Zima je XII–II** (kao u Z0). Režimi se računaju samo unutar zime. Zima prema ljetu je zaseban prikaz, da
    režim ne bude samo razlika godišnjih doba.
  - **Fiksni okrugli pragovi za oba grada:** temperatura 0 i 5 °C, najviši granični sloj 400 i 800 m, vjetar
    (srednji dnevni) 2 i 4 m/s. Ne računaju se iznova pri svakom buildu (tercili bi pomicali značenje grafa).
  - **Najmanje 30 dana po ćeliji;** ispod toga ćelija piše „premalo dana” bez brojke. Broj dana uvijek se vidi.
  - **Statistika:**
    - medijan i 90. percentil, `statistics.quantiles(values, n=10, method="inclusive")[-1]`;
    - test na malom poznatom uzorku (probni izračun s indeksom `int(0.9·(n−1))` davao je p90 manji od medijana
      za n = 2).
  - **Samo validirani dani** (dan prije `unverifiedFrom` niza; E1a sada do 31. 12. 2025.). Nevalidirani dnevni PM
    (E2a) ionako je stao 3. 7. 2026. Datoteka nosi `validatedThrough`, traka to piše.
  - **Rupa u ERA5 graničnom sloju za I–VI 2024.:** ti dani nemaju najviši granični sloj, pa ne ulaze u režime
    graničnog sloja, ali ulaze u mjesece, zime i radni dan / vikend. Broj dana u svakom prikazu to pokazuje.
  - **Epizoda:**
    - prozor je zimski 7-dnevni niz s najvišim prosjekom PM2.5 (najmanje 6 valjanih dana; kod izjednačenja
      raniji);
    - crta se 21 dan oko njega: PM2.5, srednja temperatura, najviši i najniži granični sloj, vjetar.
  - **Prag dana:** broj dana iznad 25 µg/m³ po zimi. To je dnevna granična vrijednost za PM2.5 iz nove EU
    direktive (2024/2881, od 2030.); brojka iz prijepisa, provjerava se na izvoru prije Z5, kao i EAQI.

  **Koraci:**
  1. **Pipeline, `series.py`:**
     - u `DAILY_WEATHER` dodati `boundaryLayerMax` (`max`, ista pravila: EEA dan i svih 24 sata);
     - `boundaryLayerMin` ostaje;
     - `VERSION` 1 → 2 (`daily.json` još nitko ne čita);
     - testovi.
  2. **Pipeline, `air/patterns.py`:**
     - čista funkcija `patterns_document(daily: dict) -> dict` nad gotovim dnevnim dokumentom;
     - sadržaj: `{version, generatedAt, city, basis{pollutant: "pm25", samplingPoint, validatedThrough,
       winterMonths, minDays, thresholds}, regimes[3×3 {days, median, p90} ili {days}], wind[3],
       months[12], winters[{season "2013/14", days, median, p90, daysOver}], weekdays{pm25Winter, no2}
       {weekday, weekend}, episode{firstDay, peakFirstDay, pm25[], temperatureMean[], boundaryLayerMax[],
       boundaryLayerMin[], windMean[]}, sources}`;
     - NO2 (radni dan / vikend) je dnevna srednja vrijednost satnih nizova; vikend se gleda po EEA danu
       (UTC+1);
     - poziv iz `collect_city`, provjera u `validate`;
     - testovi na sintetičkom dnevnom dokumentu s točno izračunatim medijanima i p90, ćelija ispod 30 dana,
       granice pragova, validirani rez i epizoda.
  3. **Objava (odluka vlasnika):**
     - jedan ručni `air-update` run objavljuje `air/index.json`, `daily.json`, `hourly-*.json` i `patterns.json`
       na javni r2.dev put (nigdje povezano, kao `now.json`);
     - otprilike 30 poziva Open-Meteo arhive;
     - tjedni cron ostaje iza `SCHEDULE_AIR`.
  4. **Web podaci:** `data/airPatterns.ts` (zod shema, `loadAirPatterns(base, city, signal)` s 404 → „nema”),
     uvozi se samo iz lijeno učitanog dijela iza `__FEATURE_AIR__`; testovi na fixtureu iz pravog
     `patterns.json`.
  5. **Web prikaz:**
     - **prije oblikovanja grafova učitati `dataviz` skill;**
     - u kartici grada `AirBar` dobiva kartice „Sada” | „Zime”;
     - `panels/AirWinters.tsx` (lijeno) prikazuje:
       - mrežu režima 3 × 3 (tablica s ćelijama obojenim po medijanu, broj dana u ćeliji);
       - vjetar;
       - mjesece (medijan po mjesecu);
       - zime jednu po jednu (medijan i dani iznad praga);
       - radni dan / vikend;
       - epizodu (`LinesChart`).
     - napomene:
       - podudaranje nije uzrok;
       - jedna mjerna točka nije prosjek grada;
       - vrijeme je ERA5 model;
       - samo validirani dani do datuma.
     - tekstovi u `hr.ts` i `en.ts`; testovi.
  6. **Provjera na previewu:** `scripts/air-preview.mjs` otvara i karticu „Zime” (vrijeme do prikaza, snimke
     svijetla, tamna i mobitel).

  **Datoteke:**
  - `pipeline/src/energymap/air/{series,patterns,publish}.py`
  - `pipeline/tests/test_air_patterns.py` (+ postojeći testovi serija)
  - `web/src/data/airPatterns.ts` (+ test, fixture)
  - `web/src/panels/{AirBar,AirWinters}.tsx` (+ CSS, testovi)
  - `web/src/i18n/{hr,en}.ts`
  - `web/scripts/air-preview.mjs`

  - **Ručni `air-update` run 2026-12-18** (vlasnik: „da, odobravam, spoji #153 i pokreni air-update”): run
    50310287066 uspješan, 31 datoteka na R2 (`index.json`, `daily.json` Zagreb 360 KB i Slavonski Brod 207 KB,
    satne datoteke 2013.–2026.), `now.json` netaknut. Objavljen je još format Z1 (bez najvišeg graničnog sloja
    i bez `patterns.json`): nakon koraka 2 treba još jedan ručni run.
  - **Korak 1 napravljen 2026-12-18** (vlasnik: „da, kreni s korakom 1”): `boundaryLayerMax` (`max`) u
    `DAILY_WEATHER`, ista pravila (EEA dan, svih 24 sata). **Odstupanje od plana:** zajednički `VERSION` ostaje 1,
    a samo `daily.json` dobiva `DAILY_VERSION = 2`. Isti `VERSION` nose `now.json` (web ga provjerava kao
    `z.literal(1)`), `index.json` i satne datoteke; podizanje bi srušilo sloj iz Z2. Testovi u `test_air.py`
    (najviši sloj dana = max 24 sata i veći od najnižeg; verzija dnevne datoteke). ruff i mypy čisti; air testovi
    prolaze; dva `test_tiles.py` testa padaju lokalno na Windowsu jednako i na mainu (OSError pri pokretanju
    binarne datoteke), nevezano.
  - **Korak 2 napravljen 2026-12-18** (vlasnik: „da, spoji #154 i kreni s korakom 2”): `air/patterns.py`
    (`patterns_document(daily, now)`, sva pravila kao imenovane konstante), poziv iz `collect_city`, provjera
    oblika u `validate` (3 × 3, 12 mjeseci, 3 vjetra, epizoda 21 dan). PM2.5 niz: dnevni s najviše validiranih
    dana. 12 testova u `test_air_patterns.py` (rubovi pragova, inkluzivni p90 na 1–30 = 27,1, ćelija ispod 30
    dana, ljeto izvan režima, rupa graničnog sloja, validirani rez, zime i dani iznad 25, radni dan / vikend,
    epizoda i izjednačenje) + `test_air.py` (objava traži `patterns.json`).
    - Pravi lokalni dohvat (37 s, ništa objavljeno), `patterns.json` 3,5–3,8 KB po gradu. Režimi se slažu s
      izviđanjem: medijani isti ili ±0,5, dani po ćeliji ±2 (izviđanje je sate pridruživalo danu pomaknuto za
      sat; vrijedi pravilo pipelinea). Zagreb: hladno i nizak sloj 53,9 (81 dan), toplo i visok 13,0 (181).
    - Vjetar (zima): Zagreb < 2 m/s 32,2 (658), ≥ 4 m/s 11,4 (65); Slavonski Brod 60,3 (470) prema 18,3 (42).
    - Radni dan / vikend: PM2.5 gotovo isti (Zagreb 25,3 / 24,5), NO2 pada vikendom (SPO 402 39,6 / 30,7):
      grijanje prema prometu.
    - Epizoda: siječanj 2016. u oba grada; Slavonski Brod tjedni prosjek 198,9 µg/m³ (od 6. 1.), do −9,3 °C.
    - Zima 2025./26. ima zasad 31 validirani dan (prosinac); broj dana to pokazuje.
  - **Korak 3 napravljen 2026-12-18** (vlasnik: „da, spoji #155 i pokreni air-update”): run 50355209321
    uspješan, 33 datoteke na R2: `daily.json` verzije 2 s `boundaryLayerMax`, `patterns.json` Zagreb 3,8 KB i
    Slavonski Brod 3,5 KB (Zagreb hladno i nizak sloj: 53,9 µg/m³, 81 dan; validirano do 31. 12. 2025.).
    `now.json` netaknut, `SCHEDULE_AIR` i dalje isključen.
  - **Korak 4 napravljen 2026-12-18** (vlasnik: „da, spoji #156 i kreni s korakom 4”): `web/src/data/airPatterns.ts`
    (`AirPatternsSchema` uz 3 × 3 režima, 3 vjetra i 12 mjeseci kao tuple/duljinu, `parsePatterns` provjerava
    grad i jednake duljine stupaca epizode, `loadAirPatterns(base, city, signal)` s 404 → „nema”, `hasStats`,
    `episodeDay`). Skupina s premalo dana je u tipu `{days}` bez brojki, pa je prikaz ne može pokazati kao broj.
    Fixture je pravi `air/zagreb/patterns.json` s R2 (run 50355209321). 5 testova; tsc i eslint čisti. Modul još
    nitko ne uvozi (korak 5), pa ne ulazi ni u jedan build.
  - **Korak 5 napravljen 2026-12-18** (vlasnik: „da, kreni s korakom 5”; prije oblikovanja učitan `dataviz`
    skill): u kartici grada `AirBar` kartice „Sada” | „Zime” (tablist, strelice), `panels/AirWinters.tsx` se
    učitava tek kad se kartica otvori (zaseban komad, 3,5 KB gzip).
    - **Mreža režima i vjetar:** ćelije s medijanom i brojem dana; 90. percentil u nazivu ćelije (čitač zaslona,
      title). Skupina s premalo dana: „premalo dana” i broj, isprekidani rub, bez boje.
    - **Boje (moj izbor):** pet fiksnih koraka medijana 15 / 25 / 35 / 50 µg/m³ (25 je dnevna granica iz datoteke),
      jedna plava nijansa, namjerno ne boje indeksa (dnevni medijan nije satni indeks). Svijetla i tamna tema
      svaka svoja, `PALETTES.air.medianSteps` i `medianInk`; validator iz `dataviz` (ordinal) prolazi na
      površini trake obje teme, tekst u ćeliji ≥ 4,5:1.
    - **Mjeseci:** stupci (`StackedChart`), broj dana u opisu stupca. **Zime:** tablica (dana, medijan, p90, dana
      iznad 25). **Radni dan / vikend:** tablica PM2.5 (zima) i NO2 (cijela godina).
    - **Epizoda:** četiri mala grafa, jedan po jedinici (PM2.5, temperatura, granični sloj najviši i najniži,
      vjetar), nikad dvije osi na jednom.
    - Napomene (podudaranje nije uzrok, jedna točka, ERA5 model, validirano do datuma) i izvori iz
      `patterns.json`; napomene i izvori satnih podataka sada se vide samo uz „Sada”.
    - `shortPoint` premješten u `data/air.ts` (dijele ga obje kartice). `AirBar` dobiva `dataBaseUrl` iz `App`.
    - Testovi: `AirWinters.test.tsx` (7: koraci i rubovi, mreža na pravom Zagrebu, premalo dana, mjeseci, zime,
      radni dan, epizoda, engleski, 404, ponovni pokušaj) i kartice u `AirBar.test.tsx` (datoteka se ne čita dok
      se „Zime” ne otvori; strelice). vitest 121/121 u dotaknutim dijelovima, tsc i eslint čisti.
    - Lokalni build s `VITE_FEATURES=air` i Playwright snimke (svijetla, tamna, mobitel; Zagreb i Slavonski Brod):
      bez grešaka u konzoli, bez vodoravnog prelijevanja, „Zime” vidljive za 2–3,5 s od klika. Popravljeno usput:
      dvostruka točka iza hrvatskog datuma, grafovi epizode 120 → 140 px.
  - **Korak 6 napravljen 2026-12-18** (vlasnik: „kad #160 prođe spoji ga, pa kreni s korakom 6 za zrak”):
    - `web/scripts/air-preview.mjs` nakon tjedna grada otvara karticu „Zime” i mjeri vrijeme do prvog
      prikaza i do crtanja najgoreg tjedna (5 grafikona).
    - Sprema snimku vrha kartice i po jednu snimku svakog odjeljka. Odjeljak se pomiče unutar okvira trake, a
      ne cijele stranice, i snimka je obrezana na taj okvir: na mobitelu je traka viša od zaslona, pa bi
      snimka same trake bila 6597 px visoka.
    - Na previewu #158: svijetla, tamna i mobilna inačica bez grešaka; „Zime” za oko 0,9 s, najgori tjedan
      za 0,9–1,2 s; 6 odjeljaka.

  **Izvan opsega Z3:**
  - satne epizode PM2.5 (nema podataka);
  - NO2 režimi (promet, ne grijanje; moguće uz Z4);
  - ostali gradovi (Z4);
  - stranice za tražilice (Z5);
  - tvrdnje o udjelu izvora.

  **Rizici:**
  - **Jedna PM2.5 točka po gradu:** Zagreb SPO 676, Slavonski Brod SPO 749. Lokalni utjecaj postaje može
    obojiti sve; to se kaže.
  - **ERA5 granični sloj je model na ćeliji ~25 km;** u kotlini (Slavonski Brod) može odstupati.
  - **Zima 2025./26. još nije validirana**, pa je zadnja cijela zima 2024./25.
  - **Pragovi su moj izbor;** promjena znači novu verziju datoteke.

  **Provjera:**
  - pytest, ruff i mypy u pipelineu;
  - vitest, tsc i eslint u webu;
  - main bez zastavice i dalje bez koda sloja (e2e `air.spec.ts`, grep u `web.yml`);
  - brojke iz `patterns.json` uspoređene s ovim izviđanjem (moraju se slagati na ±1 dan po ćeliji, jer se
    računaju istim pravilom);
  - snimke na previewu.
- [ ] Slike za dijeljenje: provjera postojećih i godišnja kartica — PLAN 2026-12-18 (vlasnik: „da, napravi
  godišnju karticu za preuzimanje i provjeri postojeće slike”)

  **Cilj:**
  - (P) Provjeriti svaku sliku koju stranica daje za dijeljenje: brojke, tekst, izvore, izgled i rezanje.
  - (G) Dodati sliku „Godina u brojkama” (npr. „Hrvatska energija u brojkama 2026.”, usporedba s prošlom
    godinom) koju posjetitelj preuzme kao i ostale slike.

  **Odluka vlasnika (2026-12-18):** godišnja slika je kartica za preuzimanje, način (a). Slike uz poveznicu
  ostaju bez brojki (odluka 2026-11-16 vrijedi).

  **Što postoji (izviđanje 2026-12-18):**
  - **Slike uz poveznicu**, statične i bez brojki: `public/og-gridatlas.png`, `og-plin` / `og-gas`,
    `og-tranzicija` / `og-transition`, `og-izvjestaj` / `og-report` (`seo/ogImages.ts`,
    `scripts/og-image.mjs`, `scripts/og-topics.mjs`).
  - **Kartice u `DayCardDialog`**, crtane u pregledniku u dva formata (`wide`, `story`), u dvije teme i na dva
    jezika: `figures` (dan u tri brojke), `day`, `month` (od čega je struja), `gas`, `gasflow`, `gasuse`,
    `lng`, `solarhead`.
  - **Slike grafova** iz izbornika „Podijeli” (`share/chartImage.ts`) i **slika karte** (`ShareMenu`).

  **P: provjera postojećih slika (prvo):**
  1. **Popis:** svaka slika, gdje se nudi i iz kojih podataka nastaje.
  2. **Generiranje:**
     - Playwright skripta u scratchpadu, nad gridatlas.eu (pravi podaci, samo čitanje);
     - svaka kartica × format × tema × jezik, uz zemlje HR i jednu susjednu;
     - nekoliko slika grafova i karte.
  3. **Pregled svake slike:**
     - prelijevanje i rezanje teksta, hrvatski znakovi;
     - datum i razdoblje;
     - izvor i licenca (GIE, ENTSO-E, Eurostat, ENTSOG traže navođenje);
     - kontrast u obje teme.
  4. **Brojke:** neovisno preračunate iz objavljenih JSON datoteka (zasebna skripta, ne kod stranice) i
     uspoređene sa slikom.
  5. **Slike uz poveznicu:**
     - svaka stranica ima `og:image`, širinu, visinu, `og:image:alt` i `twitter:card`;
     - datoteke postoje, 1200 × 630, razumna veličina (WhatsApp preferira manje od ~300 KB);
     - jezik slike odgovara jeziku stranice.
     Facebook Sharing Debugger traži prijavu, pa njega pokreće vlasnik.
  6. **Nalazi:**
     - popis u todo;
     - popravci u zasebnom PR-u, svaki s testom gdje se može;
     - lekcija u `lessons.md` za svaku pravu grešku.

  **P napravljen 2026-12-18 (koraci 1–5, samo čitanje gridatlas.eu i objavljenih JSON datoteka):**
  - **Opseg:**
    - 8 vrsta kartica × 2 oblika × 2 jezika × HR i SI (svijetla i tamna tema daju istu sliku: kartice su
      namjerno uvijek tamne), 64 slike;
    - slike grafova sa stranice energije (3 × 2 jezika × 2 teme);
    - slika karte (2 × 2);
    - 7 slika uz poveznicu i njihove oznake na 130 stranica (120 nasumično iz sitemapa od 8650, plus naslovna i
      tematske).
  - **Brojke se slažu s izvorom:**
    - HR studeni 2026.: proizvodnja 1 362,7 GWh, potrošnja 1 604,0 GWh, razlika 241,3 GWh, ½ Krškog 251,4 GWh,
      obnovljivi 63 %;
    - SI studeni 2026.: 1 259,9 / 1 233,3 GWh, višak 26,6 GWh;
    - skladište Okoli 53,26 % (prije 7 dana 59,6 %), 2,54 TWh;
    - Krk LNG 95,5 GWh/d (93 % od 102,4), lani 97,8 GWh.
  - **Bez grešaka:** u konzoli, bez prelijevanja teksta u oba oblika i jezika, hrvatski znakovi ispravni. Slike
    uz poveznicu su 1200 × 630, 152–162 KB, jezik slike = jezik stranice.
  - **Nalazi (za popravak):**
    1. **Brojke jedna uz drugu s različitim brojem decimala**, jer `i18n.number` briše završne nule
       (`minimumFractionDigits: 0`):
       - kartica `month`: „1,36 TWh” uz „1,6 TWh” (1 604 GWh);
       - `gasflow`: „45 GWh” uz „18,2 GWh”;
       - slika grafa udjela: „5 %” uz „33,8 %”;
       - nova kartica „Zime” (#158): „13” uz „20,4”.
       Prijedlog: formatter s fiksnim decimalama za brojke koje stoje zajedno (kartice, tablice, legende);
       prozu ne dirati.
    2. **Nijedna stranica nema `og:image:alt`** (ni `twitter:image:alt`): opis slike uz poveznicu za čitače
       zaslona. Prijedlog: opis po slici (7 slika, 2 jezika) u `seo/ogImages.ts` i u `head`.
    3. **Kartica `gasflow` za Sloveniju:** granične točke nose zemlju dvaput i različite razmake:
       - „Murfeld (AT) / Ceršak (SI) (Austria)”;
       - „Gorizia (IT)/Šempeter (SI) (Italy)”.
       Prijedlog: ne dodavati zemlju kad je ime već nosi i ujednačiti „ / ”.
    4. **Slike grafova su sitne:**
       - široki grafovi izlaze 1374 × 544, s naslovom i legendom oko 12 px, nečitljivo na mobitelu;
       - prsten (752 × 520) je čitljiv.
       Prijedlog: crtati sliku u 2× razlučivosti (ili veća slova u slici).
    5. ~~Slike uz poveznicu: sadržaj je u gornjoj polovici~~ **Povučeno 2026-12-18:** netočno. Oba crtača
       (`og-image.mjs`, `og-topics.mjs`) centriraju sadržaj; krivo sam pročitao zbirnu sliku (L-123).
    6. **`solarhead`:** „6. od 9” u regiji od 10 zemalja. Kosovo nema podatke Eurostata. Prijedlog:
       „od 9 s podacima”.
    7. **Engleske stranice nose hrvatsku sliku uz poveznicu** („Regionalna energetska karta”) kad stranica nema
       svoju. Prijedlog: engleska inačica `og-gridatlas-en.png`.

  **Popravci P napravljeni 2026-12-18 (grana `fix/share-pictures`):**
  - 1: `i18n.fixed(value, digits)`, a `energy` i `percent` dobivaju zastavicu za fiksne decimale. Koriste ih
    kartice `month`/`figures` (`sourcesText`), `gasflow`/`gasuse` (samo tekst kartice, `cardGwh`), prsten na
    stranici energije (legenda i tablica) i tablice „Zime”. Proza (stranice plina, trake) ostaje bez završnih
    nula.
  - 2: `og:image:alt` i `twitter:image:alt` za svih 8 slika, oba jezika (`seo/ogImages.ts`, `ogImageTags`), na
    prerenderanim stranicama i na naslovnoj.
  - 3: `borderName` u `gasFlowCard.ts`: zemlja se dodaje samo kad ime nema oznaku „(XX)”, a „/” uvijek
    „ / ”.
  - 4: slike grafova crta `pictureOfChart` (`energy/charts.tsx`): kopija grafa izvan zaslona, širine najviše
    900 px, u 2× razlučivosti (1864 × 1088 umjesto 1374 × 544). Kartica s prstenom ostaje 752 × 520.
  - 6: natpis „mjesto među zemljama regije s podacima” („among the region's countries with data”).
  - 7: `og-gridatlas-en.png` („Regional energy map”) iz `og-image.mjs`. Hrvatska slika nije mijenjana.
  - Provjera: tsc, eslint, svi testovi (1297; tri testa koji pod punim opterećenjem prekorače čekanje od 1 s
    prolaze kad se pokrenu sami). Lokalni prerender: oznake na `/`, `/en/`, `/plin/`, `/en/gas/` i
    `/zemlja/si/trafostanice/`. Lokalne slike pregledane: `month`, `gasflow`, `gasuse`, `solarhead`, grafovi.
  - **Nije greška, ali vrijedi znati:**
    - LNG s Krka 16. 12. je 95,5 GWh na kartici `lng` (GIE ALSI, izvještaj terminala) i 96,7 GWh na kartici
      `gasflow` (ENTSOG, ulazna točka). Dva izvora, oba navedena.
    - Graf udjela na stranici energije za „sve zemlje” stoji na rujnu 2026., jer čeka da sve zemlje prijave
      mjesec.
  - **Važno za G:** ENTSO-E za HR u siječnju–studenom 2025. ima 519 GWh sunčane struje, a Eurostat za cijelu
    2024. 820 GWh. ENTSO-E očito ne vidi većinu krovnih elektrana, pa sunce u GWh iz ENTSO-E na godišnjoj
    kartici treba jasnu napomenu ili drugi izvor.

  **G: godišnja kartica (nakon P, da koristi iste provjere):** ZAMIJENJENO 2026-12-20 planom „Godišnja kartica: prosinačka kartica kao …” (put A).
  - **Gdje:** nova vrsta `year` u `DayCardDialog` („Godina u brojkama”), formati `wide` i `story`, obje teme i
    jezika. Otvara se i poveznicom `?pic=year`, pa je stranice izvještaja mogu ponuditi.
  - **Razdoblje:**
    - samo mjeseci koje je ENTSO-E prijavio u cijelosti (`COMPLETE_COVERAGE`) u obje godine;
    - nedovršena godina piše „siječanj–studeni 2026. prema istim mjesecima 2025.”;
    - cijela godina piše samo godinu.
  - **Brojke**, svaka s promjenom prema prošloj godini (% ili postotni bodovi za udio):
    1. potrošnja;
    2. proizvodnja u zemlji;
    3. udio obnovljivih u proizvodnji;
    4. sunce;
    5. vjetar;
    6. razlika potrošnje i proizvodnje (kao na kartici `month`, ne „fizički uvoz”); za HR i SI uz rečenicu
       koliko je od toga polovica Krškog (`data/krsko.ts`);
    7. prosječna cijena dan unaprijed, samo za domaću zonu i samo mjeseci sa svim satima (`priceMonths`);
    8. plin (Eurostat, `trade`), sa svojim razdobljem jer kasni: uvoz LNG-a i izvoz plina prema istim
       mjesecima prošle godine.
    Brojka bez podataka se izostavlja, nikad ne izmišlja (kao `figures`). Ako je bez nje premalo brojki
    (manje od 3), zemlja ne dobiva karticu.
  - **Kod:**
    - `share/yearCard.ts`: čista funkcija `yearCard(periods, prices, trade, country)` → podaci ili null, i
      `yearCardText`;
    - crtanje istim `paintCard` / `figureFonts` kao ostale kartice;
    - podaci: `loadSources` (već učitava mjesečne zbrojeve), plus `priceMonths` i `eurostat/trade.json`,
      lijeno, tek kad se odabere ova vrsta.
  - **Testovi:**
    - nedovršena i cijela godina;
    - mjesec nepotpun u jednoj godini ispada iz obje;
    - postotni bodovi za udio;
    - Krško samo za HR/SI;
    - nema cijene → bez cijene;
    - plin sa svojim razdobljem;
    - premalo brojki → nema kartice;
    - tekst na oba jezika.
    Plus e2e: otvori `?pic=year` i preuzmi sliku.

  **Alternative:**
  - Godišnja slika kao slika uz poveznicu izvještaja (b): odbijeno 2026-12-18 (brojke bi zastarijevale).
  - Slika generirana na serveru: odbačeno, stranica je statična i sve se crta u pregledniku.

  **Rizici:**
  - ENTSO-E vjerojatno podbrojava male krovne sunčane elektrane; kartica navodi ENTSO-E kao izvor, a rast sunca
    je rast onoga što ENTSO-E vidi.
  - Plin kasni (Eurostat, trenutno do listopada), pa dva razdoblja na jednoj slici; svako mora biti napisano.
  - Razlika potrošnje i proizvodnje nije fizički tok; tekst to kaže kao na kartici `month`.

  **Provjera:** vitest, tsc, eslint, e2e; snimke svake nove kartice (format × tema × jezik); brojke iz kartice
  uspoređene s neovisnim izračunom (kao u provjeri naslova 18. 12.: HR siječanj–studeni 2026. potrošnja
  16 867 GWh, proizvodnja 11 808 GWh).

- [ ] Z3b Stranica „Zrak”: vođena priča i analiza — PLAN 2026-12-18, potvrđen („da, potvrđujem plan, kreni”)
  **Vlasnik 2026-12-18:** „zasebna stranica da možemo to gledat, uspoređivati, imati lijepe grafikone za objave i
  dijeljenje … novinarska kvaliteta analize i slika za dijeljenje”; „kreni po svom prijedlogu”; „imamo i vođenu
  priču i analizu”. Pitanje „šta je granični sloj (m)” znači da stranica mora objasniti pojmove.

  **Cilj:**
  - Zasebna stranica o zimskom zraku u dva dijela:
    - vođena priča od nekoliko koraka;
    - analiza u kojoj čitatelj sam bira grad i uspoređuje.
  - Svaki grafikon ima sliku za objavu novinarske kvalitete: naslov koji je nalaz, podnaslov s mjestom i
    razdobljem, izvor, oznaku granice EU i napomene.
  - Do Z5 stranica je samo iza zastavice `air`, dakle samo na previewu.

  **Pristup (moj izbor):**
  - **Stranica u aplikaciji** `?p=air`, kao `energy` i `compare`:
    - `PAGES` dobiva `air` samo kad je zastavica uključena;
    - gumb u zaglavlju postoji samo u buildu sa zastavicom.
  - **Podaci:**
    - samo objavljeni `air/<grad>/patterns.json`, bez novih preuzimanja;
    - rečenice priče i naslovi kartica računaju se iz tih brojki u webu (predlošci u i18n), nikad ne pišu se
      ručno;
    - ako nalaz treba brojku koje nema (npr. omjer režima), dodaje se u pipeline (`air/patterns.py`, testovi).
  - **Priča** (otprilike 6 koraka, isti grad za sve korake, zadano Slavonski Brod):
    1. kroz godinu (mjeseci, s crtom od 25 µg/m³);
    2. hladno i bez miješanja (režimi), s objašnjenjem graničnog sloja;
    3. vjetar;
    4. najgori tjedan, s oznakom vrha;
    5. zima po zima: je li bolje nego prije;
    6. dva grada jedan uz drugi.
    Svaki korak ima jednu ključnu rečenicu s brojkom, jedan grafikon i gumb „Slika”. Priča se čita
    pomicanjem stranice, bez automatskog listanja.
  - **Analiza:**
    - kartice kao na stranici energije (`energy/Card.tsx`): grafikon ili tablica, CSV, slika, citiranje;
    - izbor grada i „usporedi s” (drugi grad u istom grafikonu: mjeseci, zima po zima, vjetar; režimi jedan uz
      drugi);
    - dijelovi kartice „Zime” prelaze u zajednički `air/` modul, pa traka i stranica crtaju isto.
  - **Slike:**
    - grafikoni idu kroz postojeći `ChartShare` (2×, iz #160);
    - toplinska mreža režima dobiva crtanje na canvasu (uz pristupačnu tablicu), da može u sliku;
    - nova vrsta kartice `airwinter` u `DayCardDialog` (1200×630 i 1080×1920): tri glavne brojke zime za grad;
      `?pic=airwinter` samo sa zastavicom.
  - **Objašnjenja u tri razine** (vlasnik 2026-12-18: „kako bi mogli stavit objašnjenja za granični sloj, za
    čestice … da imamo i to”):
    1. Uz pojam, kod prvog pojavljivanja: oznaka (i) otvara dvije rečenice (PM2.5, granični sloj, medijan,
       90. percentil, validirano).
    2. Prvi korak priče, „Što zapravo mjerimo”:
       - što su čestice i odakle zimi dolaze;
       - zašto su štetne;
       - što je granični sloj, uz crtež „poklopca” (inverzija). Crtež je i zasebna slika za dijeljenje.
    3. Pojmovnik na dnu stranice: PM2.5, PM10, granični sloj, inverzija, medijan, 90. percentil, validirana
       mjerenja, granice EU i WHO, svaki s izvorom.
    **Uvjet:** svaka zdravstvena tvrdnja i granica ima izvor (EEA, WHO, direktiva EU 2024/2881) provjeren
    prije koraka 4. Ništa se ne piše napamet.
  - **Obavezne napomene** na stranici i u slikama gdje stanu:
    - korelacija nije uzrok;
    - postaja nije prosjek grada;
    - granični sloj je iz modela (Open-Meteo), ne mjerenje.

  **Alternative:**
  - Priča kao postojeća vođena priča na karti (`stories/`): odbačeno, jer ona pomiče kartu, a ovdje su nalazi u
    grafikonima.
  - Dvije odvojene stranice (priča, analiza): odbačeno. To je dvostruka navigacija za iste podatke, a priča
    ionako vodi u analizu.
  - Prerenderane stranice za tražilice (`/zrak/…`): uz Z5, kad stranica izlazi van.

  **Koraci (svaki zaseban PR):**
  1. Z3 korak 6, provjera kartice „Zime” na previewu (`air-preview.mjs`), već napravljeno lokalno.
  2. Ljuska stranice: ruta `air` iza zastavice, gumb u zaglavlju, prazna stanja i greške, zajednički `air/`
     modul.
  3. Analiza: kartice, izbor i usporedba gradova, tablice, CSV, slike grafikona, toplinska mreža na canvasu.
  4. Priča: koraci, rečenice iz podataka, objašnjenja u tri razine i crtež graničnog sloja (nakon provjere
     izvora).
  5. Kartica `airwinter` za preuzimanje.
  6. Provjera na previewu: `air-preview.mjs` otvara i stranicu. Snimke svijetle, tamne i mobilne inačice, i
     svih slika u oba jezika. Brojke iz rečenica uspoređene s neovisnim izračunom iz `daily.json`.

  **Datoteke:**
  - `web/src/air/*` (novo: stranica, priča, kartice, toplinska mreža);
  - `web/src/panels/AirWinters.tsx` (koristi `air/`);
  - `web/src/state/url.ts`, `web/src/app/App.tsx`;
  - `web/src/i18n/{hr,en}.ts`;
  - `web/src/share/{airWinterCard.ts,DayCardDialog.tsx}`;
  - `web/scripts/air-preview.mjs`;
  - po potrebi `pipeline/src/energymap/air/patterns.py` i testovi.

  **Rizici:**
  - Samo dva grada do Z4: usporedba je zasad usporedba dvaju gradova. Kod je pisan za N gradova.
  - EAQI razredi i granica od 25 µg/m³ još nisu provjereni u izvorima (otvoreno prije Z5). Do tada slike nose
    izvor uz svaku granicu.
  - Rečenice iz predložaka mogu zvučati kruto. Svaki predložak se čita u oba jezika na stvarnim brojkama prije
    PR-a.
  - Slike stranice iza zastavice ne smiju procuriti u javni build. To provjerava test, kao za traku.

  **Korak 2 napravljen 2026-12-18** (vlasnik: „da, potvrđujem plan, kreni”):
  - `web/src/air/sections.tsx` (+ `.module.css`): dijelovi kartice „Zime” premješteni bez promjene ponašanja.
    To su mreža režima, vjetar, legenda koraka, mjeseci, zima po zima, radni dan i vikend, najgori tjedan,
    napomene i `useAirPatterns`. `panels/AirWinters.tsx` ih slaže pod h4, a stranica pod h3.
  - `web/src/air/AirView.tsx` (+ `.module.css`), lijeno učitan iza `__FEATURE_AIR__`:
    - gradovi iz `air/now.json`;
    - grad u adresi (`?p=air&grad=slavonski-brod`); nepoznat grad daje prvi;
    - kartice u mreži koja se na mobitelu slaže u jedan stupac;
    - stanja učitavanja, „nije objavljeno” i greške s „Pokušaj ponovno”.
  - `state/url.ts`: stranica `air` i `airCity`. Kao i `zrak=1`, čitaju se u svakom buildu, a bez zastavice
    se otvara karta.
  - `Header`: popis stranica dolazi iz App.tsx (`BUILD_PAGES`). „Zrak” ima ikonu vjetra, a na mobitelu je
    skriven kao „Usporedbe”. Na mobitelu se do stranice dolazi gumbom „Cijela analiza na stranici „Zrak””
    u kartici „Zime” trake.
  - Testovi: `air/AirView.test.tsx` (4), adresa, gumb u traci, e2e bez zastavice (`?p=air` daje kartu, bez
    gumba i bez zahtjeva za podatke o zraku).
  - Lokalni build sa zastavicom: svijetla, tamna i mobilna inačica bez grešaka.
  - **Za korak 3, viđeno na Slavonskom Brodu:**
    - Gotovo cijela mreža režima je u najtamnijem koraku (≥ 50; do 83,9 µg/m³), pa boja tamo ne razlikuje
      ćelije. Treba razmotriti korak iznad 50, uz validator.
    - Na ≥ 5 °C i < 400 m medijan je 71,7, više nego na 0–5 °C (59,5). To je nalaz koji tekst treba
      objasniti, a ne sakriti.
    - Kartica vjetra je poluprazna uz visoku mrežu režima, pa raspored treba drukčije.
    - Najgori tjedan počinje prazninom u PM2.5 (dani bez mjerenja). Slika mora to pokazati jasno.

  **Korak 3, odluke (2026-12-18, vlasnik: „da, spoji #161 i #162 kad prođu i kreni s korakom 3”):**
  - **Dijeljenje:** svaka kartica ima postojeći `ChartShare`: poveznicu, sliku, CSV i citiranje.
    - Izvor je ono što datoteka navodi (EEA, Open-Meteo), a datum je `generatedAt`.
    - Tablice za CSV grade čiste funkcije u `air/tables.ts` (testirane).
    - Bez ugrađivanja (embed) dok stranica nije javna.
  - **Slika toplinske mreže:** crta se na zasebnom canvasu iz istih brojki (`air/gridPicture.ts`), u 2×
    razlučivosti. Na stranici ostaje HTML tablica (pristupačnost). `ChartShare` dobiva `canvasScale` za
    canvas koji nije Chart.js.
  - **Usporedba:** „Usporedi s” drugim gradom, u adresi `uz=`.
    - Mjeseci: stupci jedan uz drugi. `StackedChart` dobiva `grouped`, jer naslagani stupci dvaju gradova
      bili bi krivi.
    - Zima po zima: grafikon po zimama, s izborom „Medijan” ili „Dana iznad 25”, a tablica ostaje ispod.
    - Vjetar i radni dan: redak po gradu. Režimi: druga mreža uz prvu.
    - Najgori tjedan ostaje samo za odabrani grad.
    - Boje gradova su kategorijske (identitet), provjerene validatorom u obje teme.
  - **Granica 25 µg/m³** na grafikonu mjeseci i zima kao vodoravna crta s imenom u legendi.
  - **Ljestvica boja mreže:** dodaje se šesti korak (≥ 75), jer je Slavonski Brod gotovo sav u „≥ 50”. Novi
    koraci prolaze validator u obje teme.

  **Provjera:**
  - vitest, tsc, eslint, e2e (stranica bez zastavice ne postoji, sa zastavicom se otvara iz linka);
  - `dataviz` validator za nove boje;
  - snimke na previewu i neovisna provjera brojki (korak 6).

  - **Korak 3 napravljen 2026-12-19.**
    - Kartice sa `ChartShare`: režimi i vjetar (slika mreže), mjeseci (stupci uz crtu 25), zima po zima
      (grafikon „Medijan”/„Dana iznad 25” i tablica), radni dan, najgori tjedan, bilješke.
    - Usporedba `uz=`. Ako drugi grad ne učita, javlja se poruka, a prvi grad ostaje.
    - Lokalni build sa zastavicom pregledan: svijetla i tamna tema, mobitel. Slike svih kartica preuzete i
      pregledane, bez grešaka u konzoli.
    - Jednom je u tamnoj temi preuzimanje slike isteklo pod opterećenjem. Ponovljeno samo i u nizu, prošlo je.
    - Ostaje za korak 4: Brodski nalaz (≥ 5 °C, < 400 m) treba objašnjenje u tekstu. „Praznina na početku
      najgoreg tjedna” nije bila praznina: nedostaje samo 31. 12., a 30. 12. se nije vidio (L-125).

  **Korak 4, odluke (2026-12-19, vlasnik: „da, spoji #163 pa #164 i kreni s korakom 4”):**
  - **Nepotpune zime (nađeno na stvarnim brojkama):**
    - 2025/26 ima 31 dan (validirano samo do 31. 12. 2025.), 2014/15 ima 60, a Brodska 2021/22 68.
    - Na „Dana iznad 25” 2025/26 izgleda kao veliki pad (21 prema 77), a nije usporedivo.
    - Zima je nepotpuna kad ima manje od 80 % svojih kalendarskih dana (prosinac + siječanj + veljača).
    - U grafikonu, tablici i CSV-u takva zima nosi oznaku „*” i napomenu „nepotpuna zima: N od M dana”.
    - Priča uspoređuje samo cjelovite zime.
  - **Priča** (`air/story.ts` + `air/Story.tsx`) ide iznad analize, za odabrani grad:
    - Brojke za rečenice računa čista funkcija `storyFacts(patterns)` (testirana na Brodskim i Zagrebačkim
      brojkama). Rečenice su predlošci u i18n. Korak čije brojke nedostaju (premalo dana) se izostavlja, a ne
      izmišlja.
    - Koraci:
      0. „Što zapravo mjerimo”: čestice, zašto štete, granični sloj s crtežom „poklopca”.
      1. Kroz godinu: najlošiji prema najboljem mjesecu.
      2. Hladno i nisko: najhladniji i najniži režim prema najtoplijem i najvišem. Ako je toplo uz nizak sloj
         lošije od blagog uz nizak sloj (Brod: 71,7 prema 59,5), rečenica to kaže, uz napomenu da podudaranje
         nije uzrok.
      3. Vjetar: tiho (< 2 m/s) prema vjetrovito (≥ 4 m/s).
      4. Najgori tjedan: prosjek i najgori dan s datumom; vrh je označen točkom; dani bez mjerenja
         spomenuti.
      5. Zima po zima: prva i zadnja cjelovita zima (medijan i dani iznad 25), bez tvrdnje o trendu.
      6. Dva grada: samo kad je odabran drugi grad. Bez njega je tu gumb „Usporedi s <grad>”.
    - Svaki korak ima rečenicu s brojkom i grafikon s `ChartShare` (isti `AirCard`).
  - **Crtež graničnog sloja** (`air/lidPicture.ts`): jedan crtež na canvasu, dvije ploče („vjetrovit dan” i
    „hladna mirna noć”). Isti canvas je na stranici (uz tekstualni opis) i u slici za dijeljenje.
  - **Objašnjenja:**
    - Uz pojam: gumb (i) otvara dvije rečenice (`Term`). Pojmovi: PM2.5, granični sloj, medijan,
      90. percentil, validirano.
    - Pojmovnik na dnu (`<dl>`). Svaki unos s izvorom koji je provjeren za korak 4. Popis izvora je ispod.
  - **Izvori provjereni 2026-12-19** (sam pročitao u službenom tekstu, preuzet s publications.europa.eu, jer
    EUR-Lex vraća praznu stranicu):
    - Direktiva (EU) 2024/2881, Prilog I, Tablica 1 („to be attained by 1 January 2030”): PM2.5 dnevno 25 µg/m³,
      „not to be exceeded more than 18 times per calendar year”; godišnje 10 µg/m³.
    - Ista, Prilog I, Tablica 2 („to be attained by 11 December 2026”): PM2.5 godišnje 25 µg/m³.
    - Ista, Prilog V, odjeljak B: najmanja pokrivenost podacima za stalna mjerenja PM10 i PM2.5 je 85 %
      (godišnje i 24-satne srednje vrijednosti). Pokrivenost je „the proportion of the calendar year for which
      valid measurement data are available”.
    - Ista, članak 31: direktive 2004/107/EZ i 2008/50/EZ stavljene su izvan snage od 12. 12. 2026.
    - **Za tekst priče:** dnevna prekoračenja broje se po kalendarskoj godini, a zima zahvaća dvije. Rečenice
      zato nikad ne kažu da je zima „prekršila granicu”. Medijan iznad 25 znači samo da je više od pola dana
      bilo iznad dnevne granične vrijednosti.
    - Ostali izvori (WHO 2021, EEA o izvorima čestica i smrtnosti, NOAA o inverziji, ECMWF o graničnom sloju,
      Open-Meteo, EAQI, E1a/E2a) su tragovi iz pretrage. Svaki pročitam sam prije nego uđe u tekst.
  - **Prvi PR koraka 4: popravci prije priče** (zaseban PR, jer rečenice priče ovise o njima):
    - Nepotpune zime: `air/facts.ts` (`winterLength`, `isPartialWinter`, prag 85 %), oznaka „*” u grafikonu i
      tablici, napomena u kartici i slici, stupac „Dana u zimi” u CSV-u (L-126).
    - Usamljena vrijednost na crti bez točaka dobiva točku, a najgori dan najgoreg tjedna veću točku
      (`bareDot`, `LinesChart` `mark`, `worstDay`) (L-125).
    - Escape opet zatvara izbornike „Podijeli” na cijeloj stranici: prečac ga propušta dok je izbornik otvoren.
      Zamjena za popover u testovima ponaša se kao preglednik. Gumb za sliku dok radi ostaje fokusiran
      (`aria-disabled` umjesto `disabled`) (L-127).
    - Zadani grad: stranica otvara prvi grad s popisa (Zagreb), a plan za priču kaže Slavonski Brod. Ostaje prvi s
      popisa, jer bi tvrdo upisan grad bio iznimka u kodu za N gradova. Priča se čita za grad koji je odabran.
    - Spojeno kao #165.
  - **Korak 4 napravljen 2026-12-19** (vlasnik: „da, spoji #165 i nastavi s pričom”; oblik izabrao vlasnik:
    „Nalaz na karticama (preporuka)”):
    - **Odstupanje od plana:** nema zasebne `Story.tsx` sekcije iznad analize. Priča je nalaz od jedne do dvije
      rečenice na vrhu svake kartice (`air/story.ts`: `storyFacts`, `storyLeads`), pa rečenica i njezin
      grafikon stoje zajedno i dijele se zajedno (nalaz ide u bilješku slike). Kartica „Usporedi s <grad>” nije
      napravljena: usporedba ostaje izbornik `uz=`, a s dva grada svaki nalaz počinje imenom grada i zima se
      uspoređuje na zadnjoj zimi cjelovitoj u oba grada (`sharedLastWinter`).
    - Nalaz koji nema svoje brojke se ne piše (null). Toplo-nisko lošije od blago-nisko (Brod 71,7 prema 59,5)
      spomenuto je bez tvrdnje o uzroku. Vjetroviti dani spomenuti kao „malo” samo ispod 10 % dana.
    - Prva kartica „Što zapravo mjerimo” (`air/Explain.tsx`): čestice, štetnost, izvori, granični sloj, poklopac,
      model (reanaliza), granice, s crtežom (`air/lidPicture.ts`). Crtež je isti na stranici i u slici; na
      uskom zaslonu (≤ 600 px) ploče su jedna ispod druge, jer bi jedna uz drugu natpisi pali na ~6 px.
    - Pojmovi uz kartice (gumb otvara dvije rečenice ispod reda) i pojmovnik na dnu (`air/glossary.ts`), svaki
      unos s izvorima. `ChartShare` bez `table` nema CSV (kartica s crtežom nema brojki).
    - **Ostali izvori, provjereni 2026-12-19 (sam pročitao):**
      - WHO AQG 2021 (PDF preko IRIS REST): godišnje PM2.5 5 µg/m³; 24-satno 15 µg/m³ kao 99. percentil
        („3–4 exceedance days per year”); PM2.5 aerodinamički promjer ≤ 2,5 µm; godišnje PM10 15 µg/m³.
      - WHO priopćenje 22. 9. 2021.: PM2.5 „can even enter the bloodstream”, učinci na srce i dišni sustav.
      - EEA, stanje 2026 (PM2.5): uglavnom izgaranje krutih goriva za grijanje kućanstava, industrija, promet.
      - EEA, zdravlje: više PM2.5 u istočnoj i jugoistočnoj Europi zbog loših krutih goriva (ugljen, drvo) u
        neučinkovitim pećima.
      - NOAA NWS Louisville: topliji zrak iznad djeluje kao „lid”; duga noć, vedro, mirno.
      - ECMWF parametar 159: granični sloj može biti nisko kao nekoliko desetaka metara noću; nizak sloj daje
        veće koncentracije onečišćenja s tla.
      - Open-Meteo, povijesni podaci: reanaliza iz mjerenja stanica, zrakoplova, plutača, radara i satelita.
      - Odluka 2011/850/EU, čl. 10: validirani podaci za cijelu godinu najkasnije 9 mjeseci nakon njezina kraja;
        tekući podaci privremeni.
    - Provjereno: tsc, eslint, vitest (seo testovi istječu samo pod punim opterećenjem, sami prolaze), lokalni
      build sa zastavicom: svijetla, tamna, mobitel, engleski, bez grešaka u konzoli; slike kartica pregledane.
    - Ostaje: korak 5 (kartica `airwinter` u `DayCardDialog`), korak 6 (provjera na previewu, brojke neovisno
      iz daily.json).
    - Spojeno kao #166.

  **Korak 5, plan (2026-12-19, vlasnik: „da, spoji #166 i kreni s korakom 5”):**
  - **Cilj:** slika „zima u tri brojke” za grad (1200×630 i 1080×1920, obje kao ostale kartice), u prozoru
    slika (`DayCardDialog`), samo u buildu sa zastavicom `air`.
  - **Tri brojke (moja odluka, iste kao nalaz kartice „Zima po zima” na stranici, iz `storyFacts().winters`):**
    1. medijan PM2.5 zadnje cjelovite zime (µg/m³);
    2. dana iznad 25 µg/m³ te zime, „od N dana s mjerenjem” (broj dana, nikad „prekršila granicu”);
    3. promjena medijana prema prvoj cjelovitoj zimi (%), s imenom te zime i njezinim medijanom.
    Nepotpuna zima se nikad ne uzima (L-126): za Brod i Zagreb je zadnja 2024/25, ne 2025/26. Manje od dvije
    cjelovite zime: kartice nema, poruka „nema dovoljno cjelovitih zima”.
  - **Podnožje:** izvor EEA, „validirano do <datum>”, jedna postaja (nije prosjek grada), gridatlas.eu.
  - **Bez curenja u javni build:**
    - `__FEATURE_AIR__` se pita samo u `App.tsx`. On daje prozoru prop `airWinter` (učitavanje preko
      dinamičkog `import("../share/airWinterCard")`). Bez propa prozor nema vrstu `airwinter`, pa javni
      build nema ni opciju ni kod (zod shema obrazaca ostaje u svom chunku).
    - `?pic=airwinter` otvara prozor na toj slici samo sa zastavicom; grad iz `grad=`.
    - e2e (`air.spec.ts`, build bez zastavice): `/?pic=airwinter` ne otvara prozor, nema opcije, nema zahtjeva
      prema `air/`.
  - **Grad umjesto zemlje:** za `airwinter` drugi izbornik je grad (popis iz `air/now.json`, kao stranica).
  - **Gdje se nudi:** prozor se iz grane karte premješta ispod svih stranica, a kartica „Zima po zima” na
    stranici o zraku dobiva gumb „Slika zime u tri brojke” koji ga otvara na tom gradu.
  - **Datoteke:** `share/airWinterCard.ts` (+ test), `panels/DayCardDialog.tsx` (+ test), `app/App.tsx`,
    `air/AirView.tsx`, `air/story.ts` (`Winter` dobiva `days`), i18n, `e2e/air.spec.ts`.
  - **Testovi:** kartica na stvarnim brojkama Broda i Zagreba (2024/25, ne 2025/26; usporedba imenuje sezonu);
    prozor bez `airWinter` nema opciju; s njim crta karticu za odabrani grad; e2e bez zastavice.
  - **Alternative:** zaseban prozor na stranici o zraku (odbačeno: dvostruki kod za formate i spremanje);
    statična import (odbačeno: shema obrazaca bi ušla u javni bundle).
  - **Korak 5 napravljen 2026-12-19:**
    - `share/airWinterCard.ts`: kartica iz `storyFacts().winters` (`Winter` dobio `days`), riječi na
      `drawDayCard`, slug `gridatlas-zrak-zima-<grad>-<sezona>`. `DayCardDialog`: vrsta `airwinter` samo uz prop
      `airWinter`, izbornik „Grad”, poruke za učitavanje, grešku i premalo zima. `App.tsx`: `AIR_WINTER` iza
      `__FEATURE_AIR__` (dinamički import), `?pic=airwinter`, prozor premješten ispod svih stranica, gumb na
      kartici „Zima po zima” otvara ga na tom gradu.
    - Brojke (provjereno prema objavljenim datotekama): Brod 2024/25 41,1 µg/m³, 77 od 90 dana, −33 % prema
      2015/16 (61,5); Zagreb 2024/25 20,4, 35 od 90, −27 % prema 2013/14 (27,8).
    - Javni build bez zastavice: nema `airWinterCard` chunka ni sheme; u glavnom bundleu ostaje samo neaktivna
      grana prozora. Build sa zastavicom: obje veličine, oba jezika, mobitel, bez grešaka u konzoli.
    - Ispravak prije spajanja: natpis „iznad 25 µg/m³, dnevne granice EU” kao da je granica vrijedila 2024/25.
      Sad piše „od 2030.”, a bilješka navodi Direktivu (EU) 2024/2881, kao na stranici (L-129).
    - [ ] Otvoreno (nije dio koraka): stara poveznica s `?lang=en&pic=…` preusmjerava na `/en/` i gubi `pic`
      (i za `solarhead`). Poveznice koje stranica sama gradi (`mapLink`) koriste put `/en/?pic=…` i rade.
    - Spojeno kao #167.

  **Korak 6, plan (2026-12-19, vlasnik: „da, spoji #167 i kreni s korakom 6”):**
  - `web/scripts/air-preview.mjs` nakon trake otvara i stranicu (`?p=air&grad=slavonski-brod&uz=zagreb`):
    vrijeme do prve kartice i do svih grafikona, snimka svake kartice (svijetla, tamna, mobitel), a u svijetloj
    inačici na oba jezika preuzima sliku svake kartice i sliku „zima u tri brojke” u oba oblika. Greška u
    konzoli ili korak koji se ne dogodi ruši provjeru, kao i dosad.
  - Neovisni izračun (skripta u scratchpadu, ne kod stranice ni pipelinea): iz objavljenih
    `air/<grad>/daily.json` preračunati sve brojke koje rečenice i slika navode (mjeseci, režimi, vjetar,
    najgori tjedan i dan, zime) po pravilima kako ih stranica opisuje, i usporediti s rečenicama skinutima s
    previewa. Svako odstupanje se istraži prije spajanja.
  - Pregled svih snimki i slika (prelijevanje, hrvatski znakovi, kontrast, izvori i godina granice).
  - **Lokalno napravljeno 2026-12-19** (build sa zastavicom, stvarni podaci s R2):
    - `air-preview.mjs`: 7 kartica, prva za 1,3–1,9 s, zadnji grafikon za 1,4–2,1 s; svijetla, tamna, mobitel
      bez grešaka; 6 slika kartica i slika zime u oba oblika, na oba jezika.
    - **Neovisni izračun** (`scratchpad/checks/air_recompute.py`, `air_week.py`, samo iz objavljenih
      `daily.json`, bez koda pipelinea): mjeseci, zime (dani, medijan, dani iznad 25, cijela ili nepotpuna),
      režimi 3×3, vjetar, radni dan i vikend (PM2.5 i svi NO₂), najgori tjedan i dani bez mjerenja, za oba grada:
      sve jednako objavljenim obrascima. Omjeri u rečenicama (5,3; 2,5; 20,8) i „42 od 970” preračunati iz toga.
    - **Nađeno i ispravljeno:**
      - Kartica „Radni dan i vikend” (samo tablica) nudila je „Spremi sliku”, koja nije davala ništa osim
        napomene. Sad je bez te stavke (`AirCard noImage`), uz test (L-130).
      - „Najgori dan, …” zvučalo je kao najgori dan uopće, a to je najgori dan u tri prikazana tjedna (Zagreb:
        najgori zimski dan je 23. 1. 2017., 147,4 µg/m³, izvan tog tjedna; u testu čak prije početka tjedna).
        Sad na oba jezika piše „najgori dan u tri prikazana tjedna” (L-130).
      - Skripta je prvo šutke preskakala slike kad se izbornik ne bi otvorio. Sad broji stavku i kad je
        skrivena, a neuspjelo preuzimanje ruši provjeru.
  - **Na previewu PR-a #168 (`4b2f8026.energetska-karta-a70.pages.dev`, 2026-12-19):** svijetla, tamna i
    mobilna inačica bez grešaka (osim poznatih MapTiler i Cloudflare zapisa); 7 kartica, prva za 0,6–1,8 s,
    zadnji grafikon za 1,2–2,1 s; 16 slika (6 kartica i slika zime u 2 oblika, × 2 jezika). Riječi svih kartica
    i slike zime jednake su lokalnom prolazu koji je provjeren neovisnim izračunom. **Z3b je time gotov**;
    ostaju Z4 (Hrvatska i regija) i Z5 (objava, na zahtjev vlasnika).

- [ ] Z4 Hrvatska i regija
  **Izviđanje 2026-12-19** (vlasnik: „kreni sa Z4”; samo čitanje EEA sučelja `/City` i `/ParquetFile/urls`):
  - Gradovi s EEA oznakom: HR Osijek, Rijeka, Zagreb, Slavonski Brod, Split, Pula-Pola; SI Ljubljana, Maribor;
    HU 13 gradova (Budimpešta, Pečuh …); AT Beč, Graz, Klagenfurt, Linz, Salzburg, Innsbruck; IT mnogi (Trst,
    Udine, Rim …). **RS, BA, ME, AL i XK nemaju nijedan grad s oznakom.**
  - Broj PM2.5 datoteka (E1a dnevno / E1a satno / E2a satno): Rijeka 1/1/1, Split 1/0/0, **Osijek i Pula 0**;
    Ljubljana 2/2/3, Maribor 2/1/2, Budimpešta 2/0/2, Pečuh 0; Beč 12/13/12, Graz 3/4/4, Klagenfurt 2/2/2.
  - Zemlje bez oznake grada šalju PM2.5 uglavnom satno: RS 13, BA 20, ME 10 (+10 dnevnih, samo E2a), AL 8
    satnih datoteka; XK samo E2a (12). Analiza bi trebala dnevne prosjeke iz satnih (≥ 18 sati), a svaku točku
    smjestiti u grad po koordinatama. Stari EEA metapodaci (`discomap…/PanEuropean_metadata.csv`) vraćaju 403;
    `/City/GetCountryCitySpos` daje samo kodove točaka (npr. `SPO-RS0040A_06001_100`), bez koordinata.
    Mogući izvor metapodataka: Zenodo „EEA Air Quality In-Situ Measurement Station Data” (17085064), nije
    provjeren (licenca, svježina).
  - Broj datoteka nije pokrivenost: godine i rupe po točki tek treba izbrojiti prije odluke o gradu.
  - Vlasnik izabrao opseg (2026-12-19): **Z4a = HR + EU susjedi**; zapadni Balkan kao zaseban Z4b nakon provjere
    izvora koordinata.

### Z4a — HR + EU susjedi (PLAN 2026-12-19, vlasnik: „Z4a: HR + EU susjedi (preporuka)”; čeka odluku o seriji)

**Pokrivenost izbrojena 2026-12-19** (samo čitanje; validirani E1a do 31. 12. 2025; „cijela zima” = ≥ 85 % dana
XII–II, kao `WHOLE_WINTER_SHARE` u `web/src/air/facts.ts`):

| Grad | Najbolja dnevna (referentna) PM2.5 serija | Cijele zime | Satna serija (dnevni prosjek, ≥ 18 h) |
|---|---|---|---|
| Split | HR SPO_921, 2015–2025 | 2015/16–2024/25 (10) | nema |
| Rijeka | HR SPO_794, **samo 2015–2021** | 2015/16–2020/21 (6), zadnja davno | SPO_1018, 2022–2025, 3 cijele |
| Ljubljana | SI0003A, 2018–2025 | 7 | dvije, 2022–2025, 3 cijele |
| Maribor | SI0059A, 2013–2025 | 11 (2024/25 samo 57 dana) | SI0002A, 2022–2025, 3 cijele |
| Budimpešta | HU0056A, 2013–2025 | 2019/20–2024/25 (6) | nema |
| Beč | 12 dnevnih; TAB 56396 i AKC 55371, 2015–2025 | 10 | 13 satnih, KEND/STAD 2013–2025, 12 cijelih |
| Graz | 3 dnevne; 138.63507, 2015–2025 | 10 | 170.68436, 2022–2025 |
| Klagenfurt | **samo KA71 siječanj–lipanj 2021 (165 dana)** | 0 | KA21 i KA71, 2013–2025, 12 cijelih |
| Trst | IT2263A (od 2019), 2019–2025 | 6 | nema |
| Udine | IT0966A, 2013–2025 | 2015/16, 2019/20–2024/25 (7) | samo od 10/2025 |

Talijanske točke nose datum u kodu (IT2263A u dva komada, 2018. i 2019–2025.); E2a koristi isti kod kao tekući
E1a komad, pa `merge()` spaja svježi rep s validiranim nizom (provjereno za Trst i Udine).

**Četiri nalaza koja mijenjaju plan:**
1. **Blokira: dva grada ruše cijeli tjedni run.** `read_file` s pravom odbija datoteku čija agregacija nije
   tražena, a `collect()` ide kroz sve gradove bez izolacije. Maribor na upit „hour” dobiva datoteku agregacije
   `var` (SI0002A_00008, NO₂); Trst dobiva datoteku IT1475A_5 (PM10) s `day` u satnom i `hour` u dnevnom upitu.
   Pravim `collect_city` lokalno potvrđeno: oba padaju s `AirDataError`. Nijedna od tih datoteka nije PM2.5.
2. **Blokira: `patterns._pm25` čita samo `kind == "day"`.** Klagenfurt tada dobiva jednu djelomičnu zimu
   (2020/21, 59 dana), a Rijeka analizu koja staje 2021. Ostali gradovi imaju dobru dnevnu seriju.
3. **Pravilo „najviše validiranih dana” bira krivu točku.** Budimpešta: HU0022A (2941 dan) pobjeđuje HU0056A
   (2740), a HU0022A zadnjih zima ima 47, 53 i 23 dana; HU0056A ima 87–91 svake zime od 2019/20.
4. **Trajanje i veličina** (pravi `collect_city` lokalno, bez objave): Zagreb 44 s i 7 MB svih datoteka, Beč
   241 s i 36 MB (69 serija), Klagenfurt 119 s i 20 MB. Procjena za 12 gradova ≈ 15–17 min uz ograničenje
   `air-update` od 30 min. Stranica čita samo `patterns.json` (mali), pa veličina `daily.json` i `hourly-*`
   opterećuje samo R2 i run, ne posjetitelja. `air-hourly` (15 min) također ide kroz sve gradove; trajanje E2a
   satnih datoteka za 12 gradova tek treba izmjeriti.

**Cilj:** analiza zime za Rijeku, Split, Ljubljanu, Maribor, Budimpeštu, Beč, Graz, Klagenfurt, Trst i Udine uz
Zagreb i Slavonski Brod, bez promjene brojki za Zagreb i Slavonski Brod (osim ako ih promijeni pravilo iz 3 —
to se provjerava i javlja).

**Pristup (prijedlog):**
- **Čitanje datoteka (nalaz 1):** datoteka čija agregacija nije tražena (`var`, ili `day` u satnom upitu) se
  preskače cijela, broji (`wrongAggregation`) i bilježi u JSON zapisniku s kodom točke, kao `notValid`. Nepoznat
  onečišćivač, jedinica i oznake i dalje ruše run. Datoteka miješanih redaka ruši run (to nije viđeno).
- **Izolacija po gradu:** grad koji padne ne ruši ostale; njegove datoteke se ne objavljuju (ostaje zadnja dobra
  verzija na R2), run završava s greškom da se vidi. `now.json` provjera gradova (`now.py:165`) mora to podnijeti.
- **Odabir PM2.5 serije (nalazi 2 i 3), odluka vlasnika:** vidi pitanje ispod. Prijedlog B: prednost dnevnoj
  (referentnoj) seriji; uzima se ona s najviše cijelih zima među serijama čija je zadnja cijela zima u zadnje
  dvije validirane sezone; ako takve dnevne nema, isto pravilo nad satnim prosjecima (`hourMean`). Ishod:
  Klagenfurt → KA21 satna (12 zima), Rijeka → SPO_1018 satna (3 zime), Budimpešta → HU0056A, ostali dnevna kao
  u tablici. `patterns.json` dobiva `pm25Kind` (`day`/`hourMean`), a kartica „Što zapravo mjerimo” i izvor slike
  kažu „dnevni prosjek satnih mjerenja” kad je tako.
- **Gradovi:** `CITIES` dobiva 10 gradova s koordinatama središta grada (iz OSM-a/Wikipodataka, provjereno);
  za Rijeku, Split i Trst provjeriti da ćelija ERA5 koju vrati Open-Meteo nije pretežno more (lat/lon i
  nadmorska visina odgovora).
- **Atribucija:** podaci nacionalnih agencija (ARSO, Umweltbundesamt/pokrajine, OKIR, ARPA FVG) dolaze preko
  EEA; izvor na stranici i slici imenuje EEA i agenciju grada.
- **Web:** gumbi gradova i usporedba već čitaju `now.json`; provjeriti 12 gumba na mobitelu i odabir „usporedi
  s”, te slike `airwinter` za grad s `hourMean`.

**Alternative:** (A) samo dnevne serije — izbacuje Klagenfurt i ostavlja Rijeku na 2021.; (C) spajanje dviju
točaka u jedan niz (Rijeka 794 + 1018) — dulji niz, ali dvije postaje i dvije metode u jednoj crti, odbačeno.

**Datoteke:** `pipeline/src/energymap/air/{eea,publish,patterns,series,now}.py` i njihovi testovi;
`web/src/data/airPatterns.ts` (zod: `pm25Kind`), `web/src/air/*` (tekst o metodi), i18n; `tasks/todo.md`.

**Rizici:** trajanje runa (mjeri se u CI-u prije uključivanja svih gradova; ako prijeđe ~20 min, gradovi se dijele
u dva posla); Open-Meteo arhiva 13 godina × 12 gradova tjedno (procjena kvote prije prvog runa); promjena
pravila odabira mijenja Zagreb/Slavonski Brod (testovi na pravim podacima to hvataju).

**Provjera:** testovi za preskakanje krive agregacije, izolaciju grada i pravilo odabira (na izbrojenim
slučajevima Budimpešte, Rijeke, Klagenfurta); lokalni pravi `collect` za svih 12 gradova u scratchpad s
mjerenjem vremena; neovisni ponovni izračun zima za 3 nova grada; pregled stranice (12 gradova, HR/EN, mobitel).
Ručni `air-update` run tek uz odobrenje vlasnika.

**Izvedba 2026-12-19** (vlasnik: „da, kreni s prijedlogom B”), grana `feat/air-z4a-plan`:
- **Odstupanje 1, čitanje:** datoteke krive agregacije nisu jednolike nego **miješane** (Maribor NO₂: 108 531
  satnih + 5 256 `var`; Trst PM10: 22 128 satnih + 2 922 dnevnih, ista datoteka stiže na oba upita). Zato
  `read_file` preskače i broji **retke** druge poznate agregacije (`hour`, `day`, `var`; zapisnik
  `otherAggregation`), a nepoznata agregacija i dalje ruši run.
- **Odstupanje 2, izolacija po gradu je ispuštena:** kad je čitanje popravljeno, nijedan grad više ne pada. Pad
  bilo kojeg grada i dalje ruši cijeli run bez objave (zadnja dobra verzija ostaje), što pravila dopuštaju; izolacija
  bi tražila gradnju indeksa iz starih datoteka s R2. Uvodi se tek kad zatreba.
- **Odstupanje 3, granica validacije:** pravi run je pao na Ljubljani: E2a za 2026. nosi oznaku 2 („preliminarno
  provjereno”) 1.–31. 1., zatim 3 od 1. 2., pa opet 2 na 42 sata 6.–7. 2. Granica je sada prvi neprovjereni sat; sve
  iza nje računa se kao nevalidirano, bez obzira na kasnije oznake (opreznije, i dalje jedna granica).
- **Odstupanje 4, atribucija nacionalnih agencija** nije u ovom PR-u: točna imena (ARSO, Umweltbundesamt …) treba
  provjeriti na izvoru; EEA, koju licenca traži, već je navedena. Otvoreno za Z5.
- **Imena gradova:** podaci nose izvorno ime (Wien, Budapest, Trieste); web ga stavlja u jezik čitatelja na mjestu
  čitanja (`web/src/data/airCityNames.ts`: Beč/Vienna, Budimpešta, Trst).
- **Metoda:** `patterns.json` `basis.kind` (`day`/`hourMean`); stranica tada kaže „dnevni prosjek satnih mjerenja
  PM2.5 (dan s barem 18 izmjerenih sati)”. Bilješka „nema satnog PM2.5” u traci „Sada” samo za grad bez njega.
- **Pravi `collect()` lokalno, svih 12 gradova, bez objave: 811 s, 170 MB** (najveći Beč 30 MB, Graz 25 MB). Odabir:
  Zagreb SPO_676 i Slavonski Brod SPO_749 dnevne, **brojke jednake objavljenima** (razlika samo novo polje
  `kind`); Rijeka SPO_1018 satna (3 cijele zime); Split SPO_921 (10); Ljubljana SI0003A (7); Maribor SI0059A (11,
  2024/25 nepotpuna); Beč TAB (10); Graz 138 (10); Klagenfurt KA21 satna (13); Budimpešta HU0056A (6); Trst IT2280A
  (7); Udine IT0966A (8).
- **Rijeka izbačena (2026-12-19, nakon pregleda):** jedina tekuća serija, satni monitor SPO_1018, ima negativne
  dnevne prosjeke na 137 od 1713 dana (najniži −5,3 µg/m³) i zimske medijane 3–6 µg/m³ (2025/26: −0,7). Ostale
  odabrane serije: najviše 1 negativan dan; gdje grad ima i satnu i dnevnu seriju, omjer medijana 0,92–1,30. Uz
  vlasnikovu potvrdu; prijedlog za Z4b: serija s više od 1 % negativnih dana ne ulazi u odabir.
- **Provjere nakon savjeta:** slika zime kaže „satna mjerenja” kad je `hourMean` (široki oblik provjeren, stane); izvor
  na slici svake kartice dobiva „PM2.5 za {grad}: dnevni prosjeci satnih mjerenja”. Granica validacije broji provjerene
  vrijednosti iza sebe (`verifiedAfterBoundary` u zapisniku); u lokalnom runu nijedna serija nema granicu prije
  31. 12. 2025. 23:00 UTC. Satni posao (`now.json`) za sve gradove lokalno: 27 s, 163 KB (ograničenje 15 min).
  Pregled stranice nad lokalnim podacima (gradnja s `air`, posrednik prema R2): Klagenfurt–Rijeka i Klagenfurt–Beč,
  HR/EN, mobitel, 7 kartica, bez grešaka; 11 gumba gradova na mobitelu u tri retka. Neovisni izračun zima iz
  `daily.json` za Klagenfurt (satni prosjek) i Budimpeštu jednak je `patterns.json`.
- **Open-Meteo kvota** (cjenik, open-meteo.com/en/pricing i /terms: zahtjev dulji od 2 tjedna broji se razmjerno,
  do 10 varijabli bez dodatka; besplatno 600/min, 5 000/h, 10 000/dan, 300 000/mjesec): arhiva od 2013. ≈ 365
  poziva po gradu, ≈ 4 000 po tjednom runu. Rizik je ograničenje po minuti ako se dva grada dohvate unutar iste
  minute; oba lokalna runa prošla su bez odbijanja.
- **ERA5 ćelija:** Open-Meteo po zadanom (`cell_selection=land`) bira ćeliju na kopnu slične visine (dokumentacija);
  za Rijeku `land` i `nearest` daju istu ćeliju 45,25° N 14,5° E. Visina u odgovoru je teren tražene točke (90 m DEM),
  ne ćelije. Nije prepreka.
- **Otvoreno za vlasnika:** (a) oznaka 2 „preliminarno provjereno” računa se kao validirano (odluka iz Z0). Austrija
  je stavlja na E2a 2026. (Klagenfurt KA21: 8 168 sati s 2), pa Klagenfurt ima „validirano do 17. 12. 2026.”, zadnju
  cijelu zimu 2025/26 koju drugi gradovi nemaju i „zimu” 2026/27 s 8 dana; Italija na E2a stavlja 1. Prijedlog: kao
  validirano računati samo 1. Ne blokira PR, blokira Z5. (b) Redoslijed prvih ručnih runova: `air-update` pa
  `air-hourly` (obrnuto bi stranica nabrojala gradove bez `patterns.json`). (c) Prvi ručni `air-update` je pravo
  mjerenje u CI-u: 811 s lokalno ne uključuje slanje ~165 MB na R2.
- **#169 spojen 2026-12-19** (vlasnik: „da, bez Rijeke i samo oznaka 1, spoji #169”).

### Što je „validirano” (ODLUKA 2026-12-19, vlasnik: „da, validirano je sve iz E1a, ništa iz E2a”)
- Zamjenjuje odluku iz Z0 („oznake 1 i 2 = validirano”) i kratko odobreno „samo oznaka 1”.
- Pravi run s „samo oznaka 1” pokazao je da Austrija u E1a satni NO₂ od 2014. označava 2: Beč, Graz i Klagenfurt
  izgubili bi sav NO₂ osim 2013. Italija na E2a stavlja 1, pa bi Trst i Udine imali „validirano” do 2026.
- Pravilo: vrijednost je validirana kad dolazi iz E1a (bilo koja oznaka), nikad kad dolazi iz E2a. `read_file`
  dobiva skup podataka; oznaka se i dalje provjerava da je poznata. Pojam „validirana mjerenja” na stranici već
  tako glasi. Učinak: svi gradovi staju na 31. 12. 2025.; Klagenfurt nema zimu 2025/26.
- Pravi run s ovim pravilom (lokalno, bez objave): svih 11 gradova validirano do 31. 12. 2025.; nijedna serija nema
  granicu prije 31. 12. 2025. 23:00 UTC; austrijski NO₂ ostaje (Graz, Beč, Klagenfurt ~3 400 radnih dana po točki);
  Zagreb i Slavonski Brod jednaki objavljenima osim polja `kind`. Trst i Udine sada 6 i 7 cijelih zima.
- **Rizik trajanja:** ovaj run trajao je **1 931 s**, a prethodni 811 s i 444 s s istim gradovima (razlika je mreža
  prema EEA/Open-Meteo). `air-update` ima `timeout-minutes: 30` (1 800 s). Prije prvog ručnog runa: podići
  ograničenje ili podijeliti gradove u dva posla — odluka uz plan, ne u ovom PR-u.
### Trajanje `air-update` runa (PLAN 2026-12-19, vlasnik: „napiši plan za trajanje air-update runa”; ODOBRENO A 2026-12-19: „da, kreni s planom A”; KOD GOTOV, čeka prvi ručni run)

**Cilj:** tjedni `air-update` za 11 gradova pouzdano završi unutar ograničenja posla, s rezervom, i to izmjereno u
CI-u, ne procijenjeno s laptopa.

**Što znamo:**
- Zadnji CI run (2 grada, 18. 12., run 50355209321): preuzimanje 36 s, objava na R2 44 s (~12 MB, ~25 datoteka).
- Lokalno za 11 gradova: 444 s, 811 s i 1 931 s za isti posao. Laptop je spor i nestalan; u CI-u je sam Zagreb
  ~18 s, lokalno 44 s.
- Objava za 11 gradova: 199 datoteka, ~137 MB. Od toga `hourly-<godina>.json` ~125 MB, `daily.json` ~9 MB,
  `patterns.json` 56 KB. Stranica čita samo `patterns.json` i `now.json`.
- Objava je slijedna (jedan `put_bytes` za drugim). Razmjerno CI-u (12 MB / 44 s) 137 MB bi bilo **~8–9 min**.
  Preuzimanje razmjerno ~3–6 min. Procjena za CI: **12–15 min**, uz ograničenje od 30 min.
- Open-Meteo: ~365 „poziva” po gradu (14 zahtjeva, jedan po godini). Slijedno 11 gradova je ispod 600/min.
  Usporedno ne bi bilo.

**Pristup (prijedlog A, mali):**
1. **Mjerenje u zapisniku:** trajanje po gradu (EEA popis i preuzimanje, Open-Meteo, gradnja) i trajanje objave.
   Ide u `$GITHUB_STEP_SUMMARY`, uz broj datoteka i MB.
2. **Usporedna objava:** `publish_air` šalje datoteke kroz ograničen skup niti (8), a `index.json` i dalje zadnji,
   tek kad su sve ostale uspjele. Svaka neuspjela datoteka ruši objavu s imenom ključa; ništa se ne briše.
   Očekivano: objava s ~8 min na ~1–2 min.
3. **`timeout-minutes: 45`:** rezerva povrh izmjerenog, ne kao zamjena za mjerenje.
4. **Prvi ručni `air-update`** (uz vlasnikovo odobrenje): izmjeri stvarno vrijeme. Ako je ispod 15 min, ostaje
   jedan posao. Ako nije, otvara se korak B.

**Alternative:**
- **B, matrica po gradu:** posao po gradu, usporedno, pa jedan posao koji skupi rezultate, provjeri i objavi.
  Vrijeme ≈ najsporiji grad, ali 11 gradova istovremeno na Open-Meteo prelazi 600 poziva u minuti. Trebalo bi
  usporiti vrijeme ili ga dohvatiti u zajedničkom koraku. Složenije; samo ako A ne bude dovoljan.
- **C, spremanje E1a i starog vremena između runova:** E1a se mijenja jednom godišnje, a ERA5 za prošle godine
  nikad. Run bi trajao minutu, a kvota bi pala na ~2 %. Ali uvodi stanje („svaki run gradi sve iznova” prestaje
  vrijediti) i pitanje kad cache vrijedi. Odbačeno dok A radi.
- **D, ne objavljivati `hourly-<godina>.json`** (~90 % bajtova; stranica ih ne čita). Brže i jeftinije, ali to su
  sirovi satni podaci Z1 za buduću uporabu i provjeru. To je vlasnikova odluka, nije dio ovog plana.

**Datoteke:** `pipeline/src/energymap/air/publish.py` (usporedna objava, mjerenje),
`pipeline/src/energymap/cli.py` (sažetak u zapisnik), `.github/workflows/air-update.yml` (45 min), testovi u
`pipeline/tests/test_air.py`.

**Rizici:** R2 ili mreža odbije dio usporednih slanja (zato ograničenih 8 i jasna greška po ključu). Djelomična
objava: neke datoteke nove, `index.json` star; to je i danas moguće pri prekidu, a čitatelj ide preko `index.json`
i `patterns.json` po gradu. Usporedni `put_bytes` traži klijent R2 koji se smije dijeliti među nitima (provjeriti
prije koda).

**Provjera:**
- Testovi: redoslijed (`index.json` zadnji i nakon svih), greška jedne datoteke zaustavlja `index.json`, svi
  ključevi poslani točno jednom.
- Lokalno: objava u `DirectoryStore` usporedno i usporedba sadržaja s pojedinačnom objavom.
- U CI-u: prvi ručni run s vremenima u sažetku.

**Napravljeno (grana `feat/air-publish-parallel`):**
- [x] `publish_air(store, files, workers=8)`: slanje u 8 niti (`PUBLISH_WORKERS`, ispod botocoreova skupa od 10
  veza; klijent R2 nema vlastitih događaja, pa se smije dijeliti među nitima). `index.json` tek nakon svih ostalih.
  Neuspjela slanja: greška s brojem i imenima ključeva, `index.json` se ne šalje, stari ostaje.
- [x] `collect` vraća i vrijeme po gradu. `air fetch` ispisuje Markdown tablicu (najsporiji grad prvi, zbroj), a
  `air publish-r2` broj datoteka, MB i sekunde. Oboje ide u `$GITHUB_STEP_SUMMARY`.
- [x] `timeout-minutes: 45` u `air-update.yml`.
- [x] Testovi: `index.json` zadnji, sve datoteke poslane, neuspjeh imenuje ključeve i ne šalje `index.json`,
  usporedna objava u mapu jednaka pojedinačnoj (bajt za bajt), sažeci.
- [x] **Usput nađeno:** `DirectoryStore._path` je na Windowsu (Python 3.14) za usporedno pisanje ponekad dobio
  `\\?\C:\...` iz `resolve()` i odbio ključ kao „izvan mape”. Provjera sada normalizira ključ kao tekst (samo
  postojeći korijen ide kroz `resolve()`); test potvrđuje da `..` i apsolutni ključevi i dalje padaju (L-134).
- [x] Prvi ručni `air-update` u CI-u (vlasnik: „pokreni prvi ručni air-update kad spojiš”), run 50531265136,
  2026-12-19: uspješan, ukupno 23,5 min (ograničenje 45). Preuzimanje 22,4 min, objava 199 datoteka / 139,7 MB za
  34 s (prije slijedno, procjena ~8 min). Po gradu (s): Beč 212, Graz 194, Klagenfurt 164, Trst 151, Ljubljana 145,
  Budimpešta 145, Udine 141, Split 134, Zagreb 21, Slavonski Brod 18, Maribor 17. Split s 3 serije traje kao
  gradovi s puno više serija: vjerojatno najviše vremena uzima vrijeme (Open-Meteo), ne EEA; tamo prvo gledati ako
  run treba skratiti. `air/index.json` na R2 ima svih 11 gradova.
- [x] Prekidači razdvojeni (vlasnik: „da, razdvoji i uključi samo tjedni”): `SCHEDULE_AIR` = tjedni `air-update`,
  novi `SCHEDULE_AIR_HOURLY` = satni `air-hourly`. `keepalive`, `test_workflow_rules.py` i `infra/README.md` znaju
  oba. Nakon spajanja uključen samo `SCHEDULE_AIR`; satni ostaje isključen do vlasnikove odluke.
  (Prije razdvajanja `SCHEDULE_AIR` je bio uključen ~2 min i vraćen jer bi pokrenuo i satni; satni se nije pokrenuo.)

## Brojke i grafikoni za dijeljenje, po uzoru na Lider (nastavljeno 2026-12-20; prvi dio: mjesečna kartica, nacrt niže)

**Zahtjev:** slike poput Liderove „Hrvatska energetika u brojkama” (6 pločica: velika promjena u %, oznaka, „prije → sad”,
razdoblje siječanj–listopad prema istom razdoblju lani, izvor) i sjajni grafikoni za usporedbe i preglede, sve
dijeljivo da nas novinari mogu citirati.
**Odluka:** **A, naše brojke** (ENTSO-E za struju, ENTSOG za plin); DZS (B) možda kasnije kao drugi korak.
**Čeka:** dok se ne zaključe zrak i struja uživo (otvoreni PR-ovi #172, #173, prvi ručni `air-update`, Z5).
**Nalaz pri pregledu (za nastavak razgovora):**
- Imamo: mjesečne izvještaje s pločicama (Faza 54-2: udio OIE, proizvodnja, CO₂, potrošnja prema istom mjesecu
  lani), slike grafikona s naslovom, izvorom, datumom i poveznicom (`share/chartImage.ts`), citate i CSV, kartice za
  plin, LNG, sunce po stanovniku i izvore.
- Nemamo: pločice kao jednu sliku; razdoblje „od početka godine”; izvoz karte s naslovom i legendom (izvoz s karte
  je gola karta s potpisom).
- ~~Otvoreno pitanje: za koga su slike~~ → **hrvatski novinari** (vlasnik, 2026-12-20).

### Nacrt: mjesečna kartica „Hrvatska energetika u brojkama” (2026-12-20, odobren: „prosjek s napomenom, kreni”)

**Zašto:** hrvatski novinar treba gotovu sliku s brojkama koju preuzme i objavi s potpisom GridAtlas, kao Liderovu
karticu; brojke putuju same, i kad netko podijeli samo poveznicu izvještaja. Cilj je da nas se citira.

**Odluke vlasnika (2026-12-20):**
- Gotova kartica svaki mjesec, razdoblje **od početka godine**: „siječanj–studeni 2026. prema siječnju–studenom
  2025.” Ne alat u kojem novinar bira razdoblje.
- Šest pločica, ovim redom: **proizvodnja struje**, **potrošnja struje**, **udio obnovljivih u proizvodnji**,
  **sunčane elektrane** (proizvodnja), **hidroelektrane** (proizvodnja), **prosječna cijena na burzi** (dan
  unaprijed, hrvatska zona). Svaka: velika promjena (% ili, za udio, postotni bodovi), oznaka, „lani → sad”.
- Izrada: **gotova PNG slika pri izradi stranica** (put 1), ne crtanje u pregledniku (put 2: nema stalne adrese ni
  slike poveznice) ni SVG (put 3: urednički sustavi i mreže ga ne primaju).

**Ciljevi:**
- Za svaki mjesec s izvještajem, u oba jezika, PNG kartica sa stalnom adresom uz izvještaj:
  `/izvjestaji/2026-11/kartica.png`, `/en/reports/2026-11/card.png` (točan oblik puta: graditelj, uz `PATHS`).
- Na stranici izvještaja gumb „Preuzmi karticu (PNG)”, ispod njega istih šest brojki kao tekst (da ih novinar
  može kopirati; isti tekst je i opis slike) i kratka rečenica kako citirati (postojeći `cite.ts`). Poseban
  odjeljak „od početka godine” u izvještaju nije cilj.
- Kartica je slika poveznice (`og:image`) stranice izvještaja, s opisom za one koji ne vide (`og:image:alt` =
  brojke riječima).
- Na kartici: naslov „Hrvatska energetika u brojkama”, razdoblje, šest pločica, izvor i napomena „ENTSO-E,
  operativni podaci; mogu se razlikovati od službene statistike (DZS)”, napomena o Krškom (postojeći
  `krskoNote`), GridAtlas i adresa izvještaja, datum stanja podataka.

**Nije cilj:** DZS-ove brojke; druge zemlje; plin (punjenost skladišta je stanje na dan, a ne zbroj; možda kasnije
zasebna kartica); neto uvoz (Eurostat kasni 2–3 mjeseca); alat za odabir razdoblja; ugradnja (iframe).

**Ne smije se dogoditi (anti-ciljevi):**
- Kartica zbraja drugačije od izvještaja: zbraja iste mjesečne redove (`periodRows`) kojima izvještaj puni tablice,
  pa zbroj mjesečnih vrijednosti iz tablica izvještaja daje brojku s kartice. (Izvještaj danas nema odjeljak „od
  početka godine”; ne dodaje se, vidi niže.)
- Kartica za nepotpun mjesec ili s lanjskim razdobljem kojemu fali mjesec, a da to ne piše.
- Kartica koja izgleda kao službena statistika.
- Objava builda u kojem kartica nije nacrtana (gradnja pada glasno, zadnji dobar build ostaje).

**Brojke (pravila):**
- Zbroj od početka godine: mjeseci 01…M godine G i isti mjeseci godine G−1, iz istih mjesečnih redova kao izvještaj
  (`periodRows`, `byTech`, `load`), samo potpuni mjeseci (`COMPLETE_COVERAGE`).
- Udio obnovljivih = zbroj obnovljivih / zbroj proizvodnje (ne prosjek mjesečnih udjela); promjena u postotnim
  bodovima.
- Cijena: prosjek po satima, tj. zbroj (`average` × `reported`) / zbroj `reported` preko mjeseci. Kad ENTSO-E nema
  sve sate (studeni 2026.: 696 od 720), prosjek je preko sati koji imaju cijenu, ako ih fali manje od 1 % razdoblja,
  a na kartici piše „bez N sati koje ENTSO-E nema” (vlasnik, 2026-12-20: „prosjek s napomenom”). Ako fali 1 % ili
  više, pločica za to razdoblje nema vrijednost (danas: izostaje; lani: bez promjene). Isto pravilo za lanjsko
  razdoblje.
- Ako lanjskom razdoblju fali mjesec, pločica pokazuje samo današnju vrijednost, bez promjene, i ne izmišlja; ako
  fali današnji, pločica izostaje (kartica ima pet). Cijene na R2 sežu do 2024-10, pa kartice za 2025. imaju
  cijenu bez promjene.
- Hidroelektrane = samo `hydro`, bez reverzibilnih (`pumped_storage`): one su spremnik, a ne izvor, i ni udio
  obnovljivih ih ne broji (`RENEWABLE`). (Odluka graditelja; napomena u opisu slike.)
- Promjene se računaju iz nezaokruženih brojeva (kao pločice izvještaja, L-ovi uz Fazu 54-2).
- Krško: hrvatska polovica nije u ENTSO-E proizvodnji za HR; napomena kao u izvještaju.

**Izgled:** 1200 × 630 (omjer slike poveznice), crtano dvostruko (2400 × 1260) da je oštro u tisku; tamna pozadina
uvoda ili svijetla: graditelj predlaže obje, vlasnik bira na snimci. Brojke fontom stranice (IBM Plex Sans), bez
ovisnosti o fontovima stroja. Boje promjene: rast/pad bez „dobro/loše” osim za udio obnovljivih (kao pločice
izvještaja, `rise`).

**Kako (odluke graditelja, uz razlog):**
- Kartica se slaže kao SVG niz u čistoj TS funkciji (testabilno bez platna), PNG iz nje u `prerender` s
  `@resvg/resvg-js` (MPL-2.0, bez preglednika; nova ovisnost samo za izradu). Playwright/Chromium u `prerender`
  odbačen: izrada stranica nakon svake objave podataka ne smije ovisiti o pregledniku.
- resvg ne čita woff2, a `@fontsource` nema TTF: IBM Plex Sans TTF (OFL) s **latin-ext** znakovima (č, ć, đ, š,
  ž; postojeće OG skripte ugrađuju samo `latin`) ulazi u repozitorij ili kao paket; bez mreže pri izradi; licenca
  fonta u bilješkama.
- `prerender` danas piše samo tekst (`staticFiles()` je `Map<string, string>`): proširuje se na binarne datoteke.
- Opis slike po mjesecu: `ogImageTags` danas zna samo stalne slike iz `OG_ALT`; dodaje se opis koji stranica sama
  daje.
- Svjesno odstupanje od odluke 2026-11-16 („slika poveznice nema brojki, da ne zastari”): vrijedi i dalje za
  stranicu i teme; kartica mjeseca ne zastarijeva jer je mjesec zatvoren. Vlasnik je to odabrao s putem 1.
- +2 datoteke po mjesecu (oko 52 danas) ulaze u `PAGES_FILE_LIMIT`.

**Rizici:** tekst predug za pločicu (engleski, velike brojke) → test duljina najduljih tekstova na stvarnim
podacima i snimka; vrijeme izrade (resvg ~desetci ms po slici); razlika prema DZS-u izaziva pitanja → napomena na
samoj slici.

**Provjera:** jedinični testovi zbroja (siječanj, prijelaz godine, mjesec koji fali, cijena s rupom); test da
kartica i izvještaj daju iste brojke; test PNG-a (dimenzije iz zaglavlja, postoji za svaki mjesec i jezik);
e2e: gumb preuzima sliku, `og:image` pokazuje na nju; snimke kartice za zadnji mjesec, hr i en.

**Ostavljeno graditelju:** točan raspored i veličine slova, oblik puta datoteke, tekst gumba i rečenice za citiranje.

### Plan provedbe: mjesečna kartica (2026-12-20)

**Cilj:** za svaki mjesec s izvještajem i oba jezika PNG kartica sa šest pločica od početka godine, na stalnoj
adresi uz izvještaj, kao slika poveznice izvještaja i s gumbom za preuzimanje.
**Arhitektura:** čista funkcija zbraja razdoblje iz istih mjesečnih redova kao izvještaj (`yearToDate.ts`); čista
funkcija slaže karticu kao SVG niz (`shareCard.ts`); `prerender` iz SVG-a crta PNG s `@resvg/resvg-js` i piše ga
uz stranice. Stranica izvještaja dobiva sliku, opis slike i odjeljak s gumbom.
**Tehnika:** TypeScript (strict), vitest, `@resvg/resvg-js` 2.6.x (MPL-2.0, samo za izradu), IBM Plex Sans TTF
(OFL) u repozitoriju.

**Opća ograničenja (vrijede za svaki korak):**
- Šest pločica ovim redom: proizvodnja, potrošnja, udio obnovljivih (postotni bodovi), sunčane, hidro (samo
  `hydro`), prosječna cijena (HR zona). Promjene iz nezaokruženih brojeva.
- Samo potpuni mjeseci (`COMPLETE_COVERAGE`, `PeriodRow.complete`); lanjsko razdoblje kojem fali mjesec → pločica bez
  promjene; današnje → pločica izostaje.
- Cijena: prosjek po satima preko sati s cijenom; fali < 1 % sati razdoblja → vrijednost + „bez N sati koje
  ENTSO-E nema”; fali ≥ 1 % ili mjesec nema zapisa → nema vrijednosti.
- Na kartici: „ENTSO-E, operativni podaci; mogu se razlikovati od službene statistike (DZS)”, napomena o Krškom
  (`krskoNote`), GridAtlas, adresa izvještaja, datum stanja. Hrvatski i engleski.
- 1200 × 630 (viewBox), crtano u 2400 × 1260; font samo iz repozitorija (`loadSystemFonts: false`), latin-ext.
- Gradnja pada glasno ako se kartica ne može nacrtati; ništa se ne objavljuje.

**Na što paziti (Review Focus):**
1. Siječanj: razdoblje od jednog mjeseca („siječanj 2026. prema siječnju 2025.”), ne „siječanj–siječanj”.
2. Množina sati u napomeni (1 sat, 24 sata, 25 sati; en 1 hour / 24 hours) preko `_one/_few/_other` ključeva.
3. Najdulji tekstovi (en oznake, „bez 24 sata koje ENTSO-E nema”, velike brojke) staju u pločicu.
4. Posebni znakovi u SVG-u (&, <) iz prijevoda su escapeani.
5. Mjesec izvještaja kojem lani nema nijednog podatka (izvještaji od 2024-11): kartica nastaje, sve bez promjene.

#### Korak 1: zbroj od početka godine — `web/src/seo/yearToDate.ts` (+ `yearToDate.test.ts`)
- Proizvodi: `interface YtdValue { now: number; before: number | null }`; `interface YtdPrice extends YtdValue
  { missingHours: number }`; `interface YearToDate { month: string; generation: YtdValue | null; load: YtdValue |
  null; share: YtdValue | null; solar: YtdValue | null; hydro: YtdValue | null; price: YtdPrice | null }`;
  `yearToDate(rows: ReadonlyMap<string, PeriodRow>, prices: PriceMonths | null | undefined, month: string):
  YearToDate`. `share` je 0–1 (zbroj `renewable` / zbroj `total`); cijena iz `prices.zones.HR.months` (sirovi
  mjeseci, ne `priceMonth`, jer on odbacuje nepotpune).
- [x] Testovi (prvo padaju): siječanj = samo siječanj; siječanj–studeni zbroj `total`, `load`, `byTech.solar`,
  `byTech.hydro` (a `pumped_storage` se ne broji); udio iz zbrojeva, ne prosjek udjela; lani nepotpun mjesec →
  `before: null`; danas nepotpun → `null`; cijena 696/720 + 744/744 → prosjek po satima, `missingHours: 24`; cijena
  s 2 % rupe → `price: null`; mjesec bez zapisa cijene → `null`; isti brojevi kao zbroj redova izvještaja.
- [x] Provedba, testovi prolaze, commit.

#### Korak 2: kartica kao SVG — `web/src/seo/shareCard.ts` (+ test), tekstovi u `reportCopy.ts` i i18n
- Troši: `YearToDate` iz koraka 1.
- Proizvodi: `interface CardMeta { lang: Lang; credits: string; link: string; note: string | null; asOf: string }`;
  `cardSvg(ytd: YearToDate, meta: CardMeta, theme: "dark" | "light"): string`; `cardText(ytd: YearToDate, lang:
  Lang): string[]` (šest redaka „Proizvodnja struje: 11,7 TWh (+4,1 % prema 2025.)”, isti za opis slike i tekst na
  stranici); `CARD_THEME` s obje inačice dok vlasnik ne odabere.
- [x] Testovi: oznake u zadanom redu; pločica bez vrijednosti izostaje, bez lanjske nema promjene; napomena o
  satima s množinom (1/24/25); escape `&` i `<`; najdulji tekst po jeziku stane (procjena širine 0,6 em po znaku
  ≤ širina pločice); razdoblje za siječanj i za studeni u oba jezika.
- [x] Provedba, testovi prolaze, commit.

#### Korak 3: PNG pri izradi — `@resvg/resvg-js`, fontovi, `web/src/seo/cardPictures.ts`, `prerender.ts`
- Fontovi: `web/src/seo/fonts/IBMPlexSans-Regular.ttf`, `-SemiBold.ttf` i `OFL.txt` iz službenog izdanja IBM/plex
  (GitHub release; npm `@ibm/plex-sans` 2.0.0 nema TTF); kopija u zasebnu mapu, provjera da su TTF.
- Proizvodi: `PATHS[lang].reportCard(month)` → `/izvjestaji/2026-11/kartica.png`, `/en/reports/2026-11/card.png`;
  `cardPictures(site: SiteData): Map<string, string>` (put bez kose crte → SVG, čisto);
  `renderCard(svg: string): Buffer` (Resvg, `fitTo: { mode: "width", value: 2400 }`, samo naši fontovi).
  `writeStaticFiles` crta i piše binarno; broj datoteka ulazi u provjeru `PAGES_FILE_LIMIT`.
- [x] Testovi: `cardPictures` ima ključ za svaki mjesec izvještaja × 2 jezika; `renderCard` daje PNG (potpis +
  IHDR 2400 × 1260); `staticFiles` se ne mijenja (ostaje tekst).
- [x] Snimka: zadnji mjesec, hr i en, tamna i svijetla → **vlasnik bira temu**; izabrana ostaje, druga se briše. Vlasnik (2026-12-20): „tamna, kreni”.
- [x] Commit.

#### Korak 4: stranica izvještaja — `report.ts`, `site.ts` (`StaticPage`), `ogImages.ts`, `html.ts`, markdown
- Troši: `PATHS[lang].reportCard`, `cardText`.
- `StaticPage.image` = put kartice; nova polja `imageAlt?: string` i `imageSize?: { width: number; height: number }`;
  `ogImageTags(url, path, escape, alt?, size?)`: stranica daje opis i veličinu, inače kao dosad.
- Odjeljak ispod pločica: gumb „Preuzmi karticu (PNG)” (`<a download>`), šest redaka `cardText`, rečenica za
  citiranje iz `pageCitation`. Markdown blizanac ima šest redaka i poveznicu na sliku.
- [x] Testovi (`report.test.ts`, `html` test): `og:image` je kartica mjeseca, širina 2400, opis = `cardText`;
  odjeljak ima gumb s `download`; indeks izvještaja i dalje ima opću sliku.
- [x] e2e (`compare.spec.ts` već otvara `/izvjestaji/2025-10/`): gumb postoji i slika se poslužuje (status 200,
  `image/png`).
- Odluke pri provedbi: energija na kartici uvijek u TWh s dvije decimale (inače „620 GWh → 1 TWh”); podnožje se
  lomi na 0,5 em po znaku (izmjereno 0,42); fontovi Regular, Medium i SemiBold (IBM/plex `@ibm/plex-sans@1.3.6`);
  odjeljak „Kartica za objavu” stoji iza „Ukratko” (sažetak ostaje prvi), citiranje se ne ponavlja jer stranica već
  ima „Kako citirati”; napomena o Krškom samo kad je Slovenija prijavila svaki mjesec razdoblja (L-138 uz provedbu).
- [x] Commit, PR #186 (spojen 2026-12-20); DoD: tsc, eslint, prettier, vitest, e2e u CI-ju; lekcija L-139.
- Završni pregled (svježi recenzent, PR #186): ispravljeno (1) izvor koji mjesec ne navodi više se ne broji kao 0
  nego mjesec nema tu brojku (poništava raniju odluku; na stvarnim HR podacima 95 potpunih mjeseci, nijednom ne
  nedostaje sunčana ni hidro serija); (2) mjesec bez ijedne brojke nema karticu, izvještaj zadržava opću sliku.
  Odgođeno (sitno): +0,0 sa znakom i bojom; lani 0 → „nema usporedbe”; lanjske rupe u cijeni bez napomene; opis
  slike može prijeći 420 znakova (X); isto ime preuzete datoteke za svaki mjesec; naslovna brojka bez usporedbe
  blizu širine pločice; oznaka „Udio obnovljivih izvora” bez „u proizvodnji”; fontovi se učitavaju po kartici;
  IndexNow posao sad učitava resvg.
- [x] Nakon #186 (vlasnik, 2026-12-20): oznaka „Udio obnovljivih u proizvodnji” / „Renewable share of generation”
  (da se ne miješa s Eurostatovim udjelom); preuzeta datoteka nosi mjesec (`gridatlas-kartica-2026-11.png`,
  `gridatlas-card-2026-11.png`); test širine sad mjeri tekst fontom kartice (resvg), umjesto 0,6 em po znaku.


## Cijene koje nedostaju za dio dana (2026-12-19, vlasnik: „da, napravi napomenu i zapis djelomičnih rupa u cijenama”)

**Nalaz:** u objavljenom `live/current.json` HR i HU nemaju nijedan sat 19. 12., a ostale zemlje imaju. Energy-Charts
(neovisan izvor, samo za provjeru) za HR i HU taj dan vraća „No content available”, a HR 18. 12. ima: rupa je kod
izvora (ENTSO-E), ne u našem kodu. `missing.prices` bilježi samo zonu bez ijednog sata, pa se takav dan nigdje nije
vidio, a na karti je Hrvatska bila samo bez boje, bez objašnjenja. I mjesečni zbroj (`energy/prices.json`) ima HR
studeni s 696/720 sati.

**Napravljeno (grana `feat/live-price-gaps`):**
- [x] Pipeline: `price_gaps(document, now)` vraća, po zoni, lokalne dane kojima nedostaje dio sati (sutra tek od
  14:00 po Zagrebu, kad su rezultati aukcije dospjeli). `report_price_gaps` to zapisuje kao upozorenje;
  `live fetch` ga ispisuje uz `missing` (`priceGaps`). Dokument i objava se ne mijenjaju.
- [x] Karta: traka „Tokovi i cijene” ispod ljestvice kaže „Za ovaj sat ENTSO-E još nema cijenu: Hrvatska, Mađarska.”
  (ili „…još nema cijena.” kad nijedna zemlja nema cijenu, npr. sutra prije aukcije). HR i EN.
- [x] Testovi: pipeline (rupa danas, sutra prije i poslije 14:00, ispis u CLI-ju), traka (jedna zemlja, sve
  zemlje, sat bez rupe bez napomene).

## „Prikaži na karti: hidro” ne pokazuje hidro (2026-12-19, vlasnik: „opet ne pokazuje hidro već nešto drugo”)

- [x] Ponovljeno na gridatlas.eu: s filtrom `t=solar` gumb iz kartice obnovljivih upali hidro, ali filtar ostane
  „samo sunčane”, pa se vide samo (prigušene) sunčane. Isto bi bilo nakon „što dolazi” (samo u izgradnji i
  planirane) ili filtra fosilnih. Uzrok: `showGenerating` je dodavao sloj i zemlju, a ostavljao vrste i statuse.
- [x] `state/showOnMap.ts` `showingCountryPlants`: sve vrste i svi statusi u prikazu, pa reflektor; test jedinice i
  e2e (`?t=solar` → gumb → nema `t=` u adresi). L-135.

## Tokovi: deblje, dulje, s kraticama (2026-12-19, vlasnik: „malo povećati taj tok … ispod MW kratice SLO-HR”; „oboje, malo deblje i dulje”)

- [x] Dulje: krajevi 0,8° od granice prema unutrašnjosti (bilo 0,55°); HU–SI i RS–HR ostaju na starim krajevima jer bi
  dulji luk prešao Hrvatsku (7,6 %) odnosno BiH (11,4 %). Test geometrije i dalje prolazi.
- [x] Deblje: širina luka po MW +30 % (2 / 5,2 / 11,5 px na 0 / 500 / 1 500 MW), vrh strelice 0,2° (bilo 0,16°).
- [x] Oznaka u dva reda: MW, a ispod „SLO → HR” u smjeru toka. HR: HR, SLO, HU, SRB, BiH, CG, ITA, AUT, ALB, KOS;
  EN: ISO kratice (SI, RS, BA, ME, …). `flowPair` u `data/live.ts`, test u `live.geometry.test.ts`.

## Gužva oznaka uživo na jugu (2026-12-19, vlasnik: „riješi gužvu oznaka na jugu (CG, KOS, ALB)”)

- Cilj: na karti uživo nijedna oznaka (MW toka, cijena, „bez burze”) ne leži preko druge, ni na računalu ni na
  mobitelu, ni na zadanom pogledu ni pri zumiranju; čim ima mjesta (zum), oznake se vraćaju.
- Stanje: na zadanom pogledu (zoom 5,2) jug (CG, KOS, ALB, jug SRB) je oko 100 × 100 px, a ondje stoji do sedam
  oznaka tokova (RS-ME, ME-BA, ME-XK, ME-AL, AL-XK, RS-XK, ME-IT) i tri cijene; jedna oznaka toka je oko 65 × 28 px.
- Pristup: prolaz sudara u pikselima zaslona, kao kod oznaka na kartama. Čista funkcija `map/labelCollision.ts`
  (pravokutnici + prednost → koje se oznake vide), pohlepno po prednosti; MapView mjeri oznake i skriva one koje bi
  pale na već prikazanu (`visibility: hidden`, `data-live-hidden`), ponovno pri svakom pomaku karte (jednom po
  okviru) i pri promjeni sata. Strelica ostaje; svaka brojka ostaje u tablici „Brojke za odabrani sat”.
- Prednost je stalna, ne po MW: inače bi „Pusti dan” svaki sat palio i gasio druge oznake. Redom: tokovi koji
  diraju Hrvatsku, cijene i „bez burze” (boja zemlje ionako kaže cijenu), ostali tokovi; unutar razine po ključu.
  (Prvi pokušaj s cijenama prije tokova sakrio je HR → BiH 1.011 MW ispod „bez burze”.)
- Usput: `translateY(-16px)` na oznakama cijena nikad nije djelovao (MapLibre stavlja vlastiti `transform` na
  element). Pokušaj s `Marker({ offset })` pomaknuo je cijene na tokove u sredini (AUT → SLO, SLO → ITA), pa
  cijene ostaju na točki, kako su se uvijek i crtale; mrtvi CSS uklonjen.
- Odbačeno: samo pomicanje točaka (`PRICE_AT`, `BORDER_ENDS`): na 100 × 100 px deset oznaka ne stane ni na jednom
  rasporedu, a na mobitelu još manje. Skraćene oznake na malom zumu: i dalje se preklapaju.
- Rizik: skrivena oznaka može zbuniti („gdje je broj za CG → ALB?”): strelica ostaje, broj je u tablici, zum ga
  vraća. Treperenje pri pomicanju: raspored se mijenja samo kad se oznake stvarno dodiruju.
- Provjera: jedinični testovi funkcije (preklapanje, dodir rubova, prednost, prazno); e2e na 1440 × 900 i 390 × 844
  da se vidljive oznake ne sijeku; snimke sa stvarnim podacima, tamna i svijetla tema.
- [x] `labelCollision.ts` + testovi; `labelPriority` u `data/live.ts` + test
- [x] MapView: mjerenje, skrivanje (`data-live-hidden`), ponovno pri pomaku i promjeni veličine
- [x] e2e (vidljive oznake se ne sijeku, računalo i mobitel) i snimke sa stvarnim podacima 19. 12. 12:00: na
  računalu jug pokazuje cijene CG i ALB i SRB → KOS, skriveni RS-ME, ME-BA, ME-AL, ME-XK, SI-IT i cijena SI; na
  zumu 7 sve se vidi.
- Izvan opsega: oznake ispod plutajućih ploča (bočna traka, traka uživo) i dalje se računaju kao vidljive; to je
  bilo i prije.

## Šrafura i oznaka za zemlje bez cijene (2026-12-19, vlasnik: „zašto nam je bosna … crna”, „napravi šrafuru i oznaku za BiH bez burze”)

- [x] Uzrok: zemlja bez cijene nije bila obojena (BiH nema burzu; HR i HU 19. 12. nemaju cijenu kod ENTSO-E), a
  objašnjenje je bilo skriveno u sklopljenim „Brojkama za odabrani sat”.
- [x] `data/live.ts`: `NO_EXCHANGE = ["BA"]`, `unpricedAt` (razlog „noExchange” ili „noPrice"), `overlay` daje
  `unpriced` i oznake `noprice-<zemlja>` na mjestu cijene.
- [x] Karta: sloj `live-price-none` sa sivom kosom šrafurom (slika iz `provideImages`, poluprozirna, za obje teme),
  uzorak samo kad ima što šrafirati (inače bi stil povlačio ikone). Oznaka „bez burze” / „još nema cijene” (EN „no
  exchange” / „no price yet”). U uvodnoj animaciji se ne crta, kao ni boja cijena.
- [x] Testovi: `overlay` (razlozi po satu), stil (vidljivost, uzorak, prazan slučaj), slika šrafure (bez šava), e2e
  oznaka BiH. Snimke: tamna i svijetla tema, desktop i mobitel.
- [x] Ispravak (vlasnik, 2026-12-19: „ostavi tako označenu bosnu, nemoj hrvatsku i mađarsku, ovo je možda sad samo
  glitch”): šrafura i oznaka samo za zemlje bez burze (`NO_EXCHANGE`, danas BiH). Zemlja kojoj cijena samo kasni
  ostaje neobojena i bez oznake na karti; napomena u traci je i dalje imenuje. Uklonjeni „još nema cijene”,
  `unpricedAt` i razlozi; oznaka se zove `noexchange-<zemlja>`.

## Lukovi tokova uživo preko treće zemlje (PLAN 2026-12-19, vlasnik: „zašto Austrija s Italijom ide preko Hrvatske?”, „napiši plan za lukove tokova”; ODOBRENO A 2026-12-19: „da, kreni s krajevima po granici za lukove”; NAPRAVLJENO)

**Nalaz:** svaka strelica toka je luk od `COUNTRY_ANCHORS[od]` do `COUNTRY_ANCHORS[do]` (`web/src/data/live.ts`,
`arc`, izbočenje 0,18 uvijek na istu stranu). Točka Italije je u središnjoj Italiji (12,4° E, 42,9° N), iako je
cijena Italije sjeverna zona (`IT_NORD`), a granica s Austrijom je u Alpama. Izračun nad Natural Earth 10m (pravim
lukom iz `arc`, 48 koraka), udio luka nad trećom zemljom:

| Granica | Preko | Udio |
|---|---|---|
| RS–HR | BA | 67 % |
| HU–SI | HR | 28 % |
| AT–IT | SI, HR | 19 %, 13 % |
| SI–IT | HR | 13 % |
| ME–IT | HR, BA | 2 %, 1 % (dodir obale) |

Ostalih 13 granica je čisto. To je crtež, ne put struje, ali karta tvrdi nešto netočno: strelica AT→IT preko Istre
čita se kao tranzit kroz Hrvatsku.

**Cilj:** svaka strelica toka leži samo nad dvjema zemljama čija je granica, a oznaka MW stoji uz tu granicu.
Bez promjene podataka i izgleda (isti luk, strelica, boje).

**Pristup (prijedlog A): krajevi po granici.**
- Nova tablica `BORDER_ENDS` u `live.ts`: za svaku od 18 granica iz `pipeline/.../entsoe/live.py` `BORDERS` po
  jedna točka u svakoj zemlji, blizu zajedničke granice i ručno odabrana. Primjeri: AT–IT u Koruškoj i Furlaniji,
  SI–IT kod Gorice/Trsta, RS–HR u Srijemu, HU–SI u Prekmurju i Zali, ME–IT preko Jadrana (Kotor–Pescara, kao kabel
  MONITA, uz provjeru mjesta na izvoru).
- `overlay` crta luk između krajeva granice. `COUNTRY_ANCHORS` ostaje za cijene i plin (krug zemlje).
- Točka Italije za cijenu seli na sjever (unutar zone `IT_NORD`, Veneto/Lombardija), jer cijena koju karta piše
  vrijedi za sjever. Plin ostaje na istoj točki (zemlja, ne zona) i dobiva svoju točku ako bi se time pomaknuo.
- Uvodna animacija (`map/introStyle.ts`) ima svoje točke zemalja; provjeriti crta li tokove iz istog `overlay` i
  vrijedi li ondje isto.

**Alternative:**
- **B, kratke strelice na samoj granici** (kao karte ENTSO-E): najtočnije, ali mijenja izgled koji je vlasnik
  odobrio (luk od zemlje do zemlje) i traži sredinu svake granice. Odbačeno, osim ako vlasnik želi taj izgled.
- **C, samo okrenuti stranu izbočenja po granici:** popravlja AT–IT i SI–IT, ali ne RS–HR (ravna crta od
  središnje Srbije do Siska ide kroz BiH). Nedovoljno.

**Datoteke:** `web/src/data/live.ts` (`BORDER_ENDS`, `overlay`, točka IT za cijenu), `web/src/data/live.test.ts`,
novi pojednostavljeni izvadak granica 10 zemalja iz Natural Earth 10m (javno dobro; ~50 KB, ispravak 0,01°) kao
ispitni podatak (`web/src/test/fixtures/scope-countries.json`), možda `map/introStyle.ts`.

**Rizici:** ručno odabrane točke mogu pasti u more ili preblizu treće zemlje; zato ih provjerava test, ne oko.
Oznake MW bliže granici mogu se preklapati s oznakama cijena ili jedna s drugom (HU–HR, HU–SI, AT–SI su blizu):
provjeriti na snimkama, i po potrebi pomaknuti točku. Tablica mora pokriti svaku granicu iz pipelinea; nova granica
bez krajeva → test pada.

**Provjera:**
- Test geometrije: za svaku granicu luk iz `overlay` (svih 25 točaka) leži unutar unije dviju zemalja, uz 2 km
  tolerancije uz obalu i granicu. Krajevi su unutar svoje zemlje. Svaka granica iz pipelinea ima krajeve.
- Test da se cijena Italije crta u sjevernoj Italiji, a plin na točki zemlje.
- Postojeći testovi `live` i karte prolaze.
- Snimke karte (Playwright): HR i EN, desktop i mobitel, sat s tokovima na svim granicama; pregled preklapanja
  oznaka.

**Napravljeno (grana `feat/live-border-ends`):**
- [x] `BORDER_ENDS` za svih 18 granica, `borderEnds(od, do)` (granica zapisana obrnuto hoda se s druge strane;
  granica bez krajeva pada na `COUNTRY_ANCHORS`), `overlay` crta luk između njih. Točke su predložene
  izračunom (središte zajedničke granice, 0,55° prema unutrašnjosti zemlje) i provjerene nad Natural Earth 10m.
  ME–IT ručno: crnogorska obala (18,80° E, 42,33° N) do obale Abruzza kod Pescare (14,07° E, 42,36° N), uz trasu
  kabela MONITA.
- [x] `PRICE_AT`: cijena Italije u Venetu (11,9° E, 45,55° N); ostale zemlje i plin ostaju na `COUNTRY_ANCHORS`.
- [x] `introStyle.ts`: njegove točke služe samo imenima zemalja; tokove u uvodu crta isti `overlay`, bez promjene.
- [x] Test `live.geometry.test.ts` nad izvatkom Natural Earth (`web/src/test/fixtures/scope-countries.json`,
  53 KB): krajevi u svojoj zemlji, nijedna točka luka nad trećom zemljom (dublje od 2 km), svaka granica iz
  `BORDERS` u pipelineu ima krajeve i nijedna višak, cijena Italije sjeverno od 44,5° N.
  **Odstupanje od plana:** umjesto „luk unutar unije dviju zemalja” test traži „ništa nad trećom zemljom”, jer luk
  ME–IT ide preko mora, a more nije ni u jednoj od dviju zemalja.
- [x] tsc, eslint, vitest (lokalno `seo/report.test.ts` istekne na 5 s pod opterećenjem, sa 60 s prolazi; nije
  vezano uz ovu promjenu).
- [x] Snimke (Playwright, stvarni podaci s R2): HR i EN, desktop i mobitel; lukovi kratki, uz granicu, oznake
  čitljive. Usput: objavljeni `live/current.json` nema cijenu HR za 2026-12-19 (24 sata `null`), pa je Hrvatska
  danas bez boje i broja; to je podatak, ne ova promjena.

- [ ] Z5 objava na zahtjev vlasnika

## Distribucijska mreža „ništa ne prikazuje” (2026-12-20, vlasnik: „provjeri distribucijska mreža - kako da ništa ne prikazuje?”, odabrana opcija 1: „da”)

**Nalaz:** sloj radi (arhiva 200, bez grešaka). Ispod zooma 10 nema pločica, pa je karta prazna i piše općenito
„nema ničega iz ovog sloja”. Na zoomu 12 u Zagrebu vide se točke i rijetke linije: OSM u Hrvatskoj ima 1 777
distribucijskih vodova i 520 trafostanica (Austrija 32 447 / 11 876, Italija 44 419 / 29 613; naš build 20261217).

**Cilj:** čitatelj zna zašto ne vidi ništa i kako doći do prikaza. **Pristup:**
- `map/inView.ts`: `InView.zoomIn: ReadonlyMap<LayerKey, number>`. Za prazan sloj čiji se svi prikazani stilski slojevi
  crtaju tek od većeg zooma, najmanji takav zoom (veći od `minzoom` sloja i izvora). Računa se iz karte, ništa
  ručno upisano. Čista funkcija `closerZoom(zoom, starts)` s testom.
- `FiltersPanel`: za takav sloj poruka „Sloj se crta tek kad kartu približite.” i gumb „Približi”. On šalje
  `onZoomTo(zoom)`; `App` leti na sredinu trenutnog prikaza. Za prazan sloj na dovoljnom zoomu ostaje dosadašnja poruka.
- Napomena distribucije kaže da je u Hrvatskoj ucrtan tek mali dio (stotine trafostanica, prema desecima
  tisuća u Austriji i Italiji). Brojke su zaokružene, da ne zastare s OSM-om.

**Alternative:** sloj od zooma 8 (izmjena pipelinea i veća arhiva; Hrvatska bi i dalje bila gotovo prazna). Nije odabrano.
**Datoteke:** `map/inView.ts` (+ test), `panels/FiltersPanel.tsx` (+ test), `panels/SidePanel.tsx`, `app/App.tsx`, i18n.
**Rizici:** gumb za sloj koji je prazan i zbog mjesta i zbog zooma. Nakon približavanja vrijedi stara poruka, što je točno.
**Provjera:** vitest (inView, FiltersPanel, i18n), tsc, eslint, snimka na živoj gradnji, e2e `distribution.spec.ts`.
- [x] Testovi (prvo padaju), provedba, snimka na gradnji sa živim podacima (zoom 8 → „Približi kartu” → zoom 10,
  trafostanice i vodovi vidljivi). Gumb se zove „Približi kartu”, jer MapLibreov gumb „+” već nosi ime „Približi”.
  Lokalni e2e ne dočeka kartu ni na `main` (zastarjeli `e2e/.data`), pa je mjerodavan CI.
- [x] PR #189; spojen 2026-12-20 nakon zelenog CI-ja, na zahtjev vlasnika.

## Godišnja kartica: prosinačka kartica kao „Hrvatska energetika u 2026.”, uz sitne popravke kartice — PLAN 2026-12-20 (vlasnik: „da, napiši plan za godišnju karticu i provjeru slika”; odabran put A: „da, prosinačka kartica kao godišnja, s popravcima”)

**Polazište:** provjera slika (P) napravljena je 2026-12-18 i popravljena u #160. Stari plan G (kartica „Godina u
brojkama” u `DayCardDialog`, deset zemalja, s plinom) **zamijenjen je ovim planom**: mjesečna kartica (#186) već
računa godinu do kraja mjeseca, pa je kartica za prosinac godišnja kartica; treba joj samo godišnji naslov i
mjesto na stranicama.

**Cilj:**
- Kartica za prosinac (`/izvjestaji/2026-12/kartica.png`, `/en/reports/2026-12/card.png`, adrese se ne mijenjaju)
  piše naslov „Hrvatska energetika u 2026.” / „Croatia's energy in 2026” i razdoblje „2026. prema 2025.” /
  „2026 compared with 2025”, umjesto „siječanj–prosinac 2026. prema istom razdoblju 2025.”.
- Na izvještaju za prosinac odjeljak kartice je prvi (ispred „Ukratko”), s naslovom „2026. u brojkama” /
  „2026 in figures” i uvodom o cijeloj godini; preuzeta datoteka je `gridatlas-kartica-2026.png` /
  `gridatlas-card-2026.png`.
- Indeks izvještaja ima odjeljak „Godine u brojkama” s poveznicom na svaki prosinac koji ima karticu (najnoviji
  prvi), da novinar godišnju karticu nađe bez traženja mjeseca.
- Opis slike (`og:image:alt`) za prosinac počinje godišnjim naslovom.

**Sitni popravci kartice (odgođeni u pregledu #186):**
- M1 „+0,0”: predznak i boja određuju se iz zaokružene brojke koja se prikazuje. Promjena koja se zaokruži na
  0,0 % ili 0,0 p. b. piše se bez predznaka i neutralno.
- M2 lani 0: kad je lanjska brojka stvarno 0 (npr. sunce prije prvih elektrana), kartica ne piše „nema usporedbe
  s 2025.” nego „0,00 → 0,12 TWh”, naslovna brojka je ovogodišnja vrijednost, bez postotka (rast od nule nema
  postotak); redak teksta: „Sunčane elektrane: 0,12 TWh (2025.: 0)”.
- M3 lanjske rupe u cijeni: `YtdPrice.missingHoursBefore`; napomena se piše kad bilo koja godina ima rupe:
  „bez 24 sata koje ENTSO-E nema (2025.: 5)”, a samo lanjske: „2025. bez 5 sati koje ENTSO-E nema”.
- M4 opis slike preko 420 znakova: `twitter:image:alt` (X prima najviše 420 znakova) dobiva skraćeni opis,
  rezan na zadnjem „; ” prije granice, s „…”; `og:image:alt` ostaje cijeli.
- Ostali odgođeni sitni nalazi (naslovna brojka bez usporedbe blizu širine pločice, fontovi po kartici, resvg u
  IndexNow poslu) ostaju odgođeni; nisu dio ove odluke.

**Nije cilj:** deset zemalja; plin; vjetar i razlika potrošnje i proizvodnje (put B, nije odabran); kartica u
pregledniku (`DayCardDialog`); nove adrese slika.

**Pristup i datoteke:**
1. `web/src/seo/shareCard.ts`: `cardHeading(ytd, lang)` (prosinac → godišnji naslov, inače `cardTitle`);
   `cardPeriod` za `last === 12` piše godinu prema godini; `signed` prima zaokruženu vrijednost (M1); `tile`
   razlikuje „lani nema brojke” od „lani 0” (M2); napomena cijene s obje godine (M3).
   i18n (`hr.ts`, `en.ts`): `cardTitleYear`, `cardPeriodYear`, `cardLineFromZero`, `cardPriceGapBefore_*`.
2. `web/src/seo/yearToDate.ts`: `missingHoursBefore` uz `missingHours`.
3. `web/src/seo/reportCopy.ts`: `card` dobiva `yearHeading(year)`, `yearIntro(year, before)`, `yearFile(year)`;
   indeks dobiva `yearsHeading` i tekst poveznice.
4. `web/src/seo/report.ts`: u prosincu odjeljak kartice ide prvi i nosi godišnje tekstove; `imageAlt` iz
   `cardHeading`; indeks dobiva odjeljak „Godine u brojkama” (isti uvjet `hasFigures` kao slika, da poveznica
   nikad ne vodi na izvještaj bez kartice).
5. `web/src/seo/ogImages.ts`: `ogImageTags` piše `twitter:image:alt` skraćen na 420 znakova (M4).
6. Markdown blizanac izvještaja slijedi isti redoslijed i naslove (ide iz istih odjeljaka).

**Alternative:**
- Zasebna stranica `/izvjestaji/2026/` s vlastitom karticom: odbačeno, ista bi brojka živjela na dvije adrese.
- Poseban godišnji izgled kartice (veći naslov, druga boja): odbačeno, kartica ostaje prepoznatljiva iz mjeseca u
  mjesec; mijenjaju se samo tekstovi.
- Godišnja kartica tek kad Eurostat objavi godišnje brojke: odbačeno, kasni mjesecima; ENTSO-E je izvor cijele
  kartice i to piše na njoj.

**Rizici:**
- Kartica za prosinac postoji tek kad je cijeli prosinac u ENTSO-E potpun (početak siječnja); do tada indeks nema
  2026. To je ispravno, ne greška.
- ENTSO-E podbrojava krovne sunčane elektrane (nalaz P, 2026-12-18): godišnja brojka sunca bit će manja od
  Eurostatove; izvor je na kartici, a uvod u prosincu kaže da su brojke ENTSO-E-ove.
- e2e podaci: 2024. je potpuna (prosinac 2024. ima karticu, bez usporedbe jer 2023. nema podataka), 2025. nema
  potpun ožujak (prosinac 2025. nema karticu). L-139: e2e otvara `/izvjestaji/2024-12/` i provjerava i da
  `/izvjestaji/2025-12/` nema karticu; oba prije pusha lokalno na e2e podacima.

**Provjera:**
- [x] Testovi crveno → zeleno: `shareCard.test.ts` (godišnji naslov i razdoblje u oba jezika; studeni ostaje
  kakav je; M1 s 0,0004 i 0,04 p. b.; M2 s lani 0; M3 s rupama ove, lanjske i obje godine), `yearToDate.test.ts`
  (`missingHoursBefore`), `report.test.ts` (prosinac: odjeljak prvi, godišnji naslov, ime datoteke, opis slike;
  studeni nepromijenjen; indeks ima „Godine u brojkama” samo za prosince s karticom), `head.test.ts` (opis preko
  420 znakova skraćen samo za X).
- [x] e2e `compare.spec.ts`: `/izvjestaji/2024-12/` ima „2024. u brojkama” i PNG s 200 `image/png`;
  `/izvjestaji/2025-12/` nema karticu; indeks vodi na 2024-12.
- [x] Stvarni podaci: kartica za prosinac 2025. (HR 2025. prema 2024.) iz objavljenih podataka, pogledana kao
  slika u oba jezika; brojke uspoređene s neovisnim izračunom iz `daily/2025.json` i `daily/2024.json`.
  **Napravljeno 2026-12-20:** kartica nacrtana iz objavljenih podataka (R2), pogledana na oba jezika, bez
  prelijevanja. Brojke uspoređene s godišnjim blokom istog izvora (`years`, zbroj pipelinea, ne `yearToDate`):
  proizvodnja 13,46 → 12,61 TWh (−6,3 %), potrošnja 18,29 → 18,23 TWh, sunce 0,24 → 0,55 TWh, hidro
  5,51 → 4,56 TWh, udio 66,6 → 69,6 %. Cijena 2025. 105 €/MWh bez usporedbe: objavljene cijene za HR počinju
  u listopadu 2024., pa 2024. nema cijenu za cijelu godinu (ispravno).
  **Odluke pri provedbi:** napomena o satima bez cijene kad i lani ima rupa glasi kratko „sati bez cijene: 24
  (2025.: 5)” da stane u pločicu (izmjereno fontom kartice); predznak i boja promjene određuju se iz brojke
  zaokružene na jednu decimalu.
- [x] tsc, eslint, prettier (samo promijenjene datoteke), vitest (`--no-file-parallelism --testTimeout=30000`
  lokalno). Vitest: 186 datoteka, 1447 testova. e2e lokalno: novi koraci prolaze na desktopu i mobitelu; mobilni
  korak „Otvori usporedbe” (stari, nepromijenjen) lokalno ne dočeka podatke (poznato, zastarjeli `e2e/.data`); CI je mjerodavan.
- [ ] PR; spajanje kad vlasnik kaže i kad CI prođe.

### Z4b — zapadni Balkan (RS, BA, ME, AL, XK) — PLAN 2026-12-20 (vlasnik: „da, popravi okruženje pa napiši plan za Z4”; odluke: „da, kreni sa sedam gradova i spremanjem vremena”) — KOD GOTOV, PR otvoren

**Izviđanje 2026-12-20** (samo čitanje: EEA `/ParquetFile/urls` po zemlji, 63 validirane E1a PM2.5 datoteke,
36 MB u scratchpadu; Zenodo tablica postaja):
- **Ispravak izviđanja od 19. 12.:** Kosovo ima validirane podatke (E1a, 12 satnih PM2.5 datoteka); bez E1a nije
  nijedna zemlja. E1a PM2.5 datoteka: RS 13, BA 20, ME 10 satnih + 10 dnevnih, AL 8, XK 12. Sve satne, osim crnogorskih.
- **Koordinate postaja:** EEA servis ih ne daje (`/City/GetCountryCitySpos` samo kodove, stari CSV 403). Izvor:
  Zenodo „EEA Air Quality In-Situ Measurement Station Data” (doi 10.5281/zenodo.17085064, EEA i J. Heisig,
  **CC BY 4.0**, v3, izmijenjeno 24. 3. 2026), `EEA_stations_meta_table.parquet` (150 kB): kod postaje, zemlja,
  tip, područje, lon, lat. 139 postaja u pet zemalja. Pokriva postaje do 2023.: AL0209A (od 2025.) nema koordinate.
  Kod postaje je dio koda točke (`SPO-RS0032A_06001_100` → `RS0032A`).
- **Pokrivenost** (dnevni prosjek satnih ≥ 18 h; cijela zima ≥ 85 % dana XII–II; validirano do 31. 12. 2025.;
  negativnih dana nigdje više od 0,1 %):

| Grad (postaja, tip) | Cijele zime | Zadnja cijela |
|---|---|---|
| Beograd (RS0032A, gradska pozadinska) | 4 | 2024/25 |
| Novi Sad, Niš, Kragujevac … (RS00xx od 2024.) | 1 | 2024/25 |
| Sarajevo (BA0043A, gradska pozadinska) | 4 | 2024/25 |
| Tuzla (BA0031A, gradska prometna; nema pozadinske) | 7 | 2023/24 |
| Zenica (BA0038A, industrijska prigradska) | 3 | 2023/24 |
| Banja Luka (BA0065A, prometna) | 2 | 2024/25 |
| Podgorica (ME0010A) / Pljevlja (ME0001A) | 1 / 0 | — |
| Tirana (AL0201A, AL0202A samo 2013.) | 0 | — |
| Korçë (AL0203A, prigradska pozadinska) | 4 | 2023/24 |
| Priština (XK0002A, gradska pozadinska) | 6 | 2024/25 |
| Prizren (XK0006A) / Peć (XK0005A) / Mitrovica (XK0004A) | 5 / 6 / 5 | 2023/24 / 2024/25 / 2023/24 |

  Crna Gora i Tirana nemaju nijednu cijelu validiranu zimu osim jedne: ne ulaze (kartice bi bile prazne).
  Srbija osim Beograda ima samo zimu 2024/25.

**Ograničenje koje mijenja plan: kvota Open-Meteo.** Otkad je `air-update` dnevni (#185), svaki run iznova
dohvaća arhivu ERA5 od 2013., ≈ 365 „poziva” po gradu: 11 gradova ≈ 4 000 na dan od 10 000 dopuštenih
(open-meteo.com/en/terms). Sedam novih gradova dovodi do ≈ 6 600 na dan, plus satni `air-hourly` kad se uključi.
Run je 19. 12. trajao 23,5 min od 45, od toga većinu vrijeme (Split s 3 serije 134 s). Sedam gradova: ≈ 40 min.

**Cilj:** analiza zime za izabrane gradove zapadnog Balkana na istoj stranici i istim pravilima kao Z4a, bez
promjene brojki postojećih 11 gradova, a dnevni run ispod polovice kvote i ograničenja vremena.

**Pristup:**
1. **Vrijeme samo za novo (prijedlog, odluka 2 ispod).** ERA5 za završene godine se ne mijenja: pipeline ga čuva na
   R2 kao `air/weather/<grad>/<godina>.json` i svaki dan dohvaća samo tekuću godinu, i prošlu do 1. travnja (zadnja 2–3 mjeseca ERA5 su
   preliminarni ERA5T i kasnije se zamijene konačnima; prije koda provjeriti u dokumentaciji Open-Meteo/ECMWF). Datoteka bez zapisa ili s krivim oblikom → dohvat iznova, ne greška. Run time i kvota padaju
   na ≈ 1/13. Ispravnost: test da sastavljeno vrijeme iz spremljenih godina jednako je jednom dohvatu cijelog niza.
2. **Dohvat EEA po zemlji, ne po gradu:** `City` dobiva `stations: tuple[str, ...]` (kodovi postaja) kad zemlja
   nema EEA grad (`eea_city = None`); `file_urls` tada traži zemlju i zadržava datoteke tih postaja. Gradovi s
   EEA imenom ostaju kakvi jesu.
3. **Koordinate:** postaje i koordinate središta grada upisane u `CITIES` (kao Z4a: Wikidata P625), uz komentar
   s kodom postaje, njenim lon/lat iz Zenoda i udaljenosti od središta (test: postaja unutar 15 km od središta).
   Zenodo se ne dohvaća u runu: koristi se jednom, pri izboru, i navodi u komentaru i u `tasks/todo.md`.
4. **Odabir serije:** pravilo B iz Z4a (najviše cijelih zima među serijama čija je zadnja cijela zima u zadnje dvije
   validirane sezone) plus prijedlog iz Rijeke: serija s više od 1 % negativnih dana ne ulazi. Najmanje 3 cijele
   zime, inače grad ne ulazi.
5. **Kosovo:** stranica „Zrak” nosi EU-ovu napomenu o Kosovu kad je kosovski grad na popisu (isti tekst kao na
   karti, Faza AX). Imena gradova u jeziku čitatelja (`airCityNames.ts`): Priština/Pristina, Prizren, Peć/Peja.
6. **Atribucija:** EEA kao i sada; Zenodo (CC BY 4.0) u izvorima stranice kao izvor koordinata postaja. Nacionalne
   agencije ostaju otvorene za Z5.

**Alternative:**
- Bez spremanja vremena, samo duže ograničenje posla: najjednostavnije, ali kvota ≈ 66 % na dan i run ≈ 40 min,
  pa bi satni posao i bilo koji ručni run prešli kvotu. Odbačeno kao trajno rješenje.
- Matrica poslova po grupi gradova: skraćuje vrijeme, ne kvotu. Odbačeno.
- Koordinate iz OSM-a ili s nacionalnih stranica agencija: više izvora i licenci za 7 točaka; Zenodo je EEA-ov.

**Datoteke:** `pipeline/src/energymap/air/{series,eea,weather,publish,patterns}.py` i testovi;
`web/src/data/airCityNames.ts`, `web/src/air/*` (napomena o Kosovu, izvor koordinata), i18n; `tasks/todo.md`.

**Rizici:** spremljeno vrijeme na R2 je novo stanje između runova (zato: kriva ili nepotpuna datoteka = dohvat
iznova, i test jednakosti); Zenodo tablica ne zna nove postaje (sve izabrane su u njoj); Tuzla i Zenica nemaju
pozadinsku postaju, pa brojke odražavaju promet ili industriju (kartica „Što zapravo mjerimo” kaže tip postaje);
dnevni run za 18 gradova prvo se mjeri ručnim runom uz odobrenje vlasnika.

**Provjera:** testovi (dohvat po postajama, sastavljanje vremena iz godina, pravilo negativnih dana, napomena o
Kosovu); lokalni pravi `collect` za nove gradove u scratchpad s mjerenjem vremena i broja poziva Open-Meteo;
neovisni izračun zima za Beograd i Prištinu; brojke 11 postojećih gradova nepromijenjene; pregled stranice
HR/EN i mobitel. Ručni `air-update` tek uz odobrenje vlasnika.

**Provedba 2026-12-20** (grana `feat/air-z4b`):
- [x] `series.py`: `Station(code, lon, lat, area)`, `City.eea_city` / `City.stations`; sedam gradova: Beograd
  (RS0028A, RS0032A, RS0036A), Sarajevo (BA0029A, BA0043A, BA0061A), Tuzla (BA0031A, BA0032A, BA0044A, BA0046A),
  Zenica (BA0038A), Priština (XK0001A, XK0002A, XK0010A–XK0012A), Prizren (XK0006A), Korçë (AL0203A). Središta:
  Wikidata P625 (provjereno 20. 12.); postaje gradske ili prigradske, sve unutar 10 km (test). Gradovi s postajama
  nose Zenodo (CC BY 4.0) u `sources` svojih datoteka.
- [x] `eea.city_file_urls`: grad s EEA imenom traži se po imenu kao dosad; inače po zemlji, uz filtriranje po
  kodu postaje iz imena datoteke (`SPO-<kod>_…`); neprepoznato ime datoteke je greška (`AirDataError`), ne tihi propust.
- [x] `weather.py`: spremljene godine `air/weather/<grad>/<godina>.json` (verzija, točka, model, varijable, godina,
  odgovor). Godina se sprema samo kad je završena (prošla godina tek od 1. travnja, ERA5T) i cijela (svaki sat,
  nijedna praznina). Kriva, tuđa (druga točka ili model), nepotpuna ili nečitljiva datoteka → zapis u log i dohvat
  iznova. `air fetch --kept-weather-url`; `air-update.yml` mu daje `DATA_BASE_URL`.
- [x] Sažetak runa: stupac „Weather years asked”.
- [x] Web: imena Priština/Korča (hr), Belgrade (en); EU-ova napomena o Kosovu (`KOSOVO_NOTE`) na stranici „Zrak”
  kad je kosovski grad na popisu.
- [x] Provjere: `ruff check`, `ruff format --check`, `mypy src tests scripts` čisto; pytest prolazi osim dva
  poznata samo-Windows testa pločica; 15 novih testova (`test_air_z4b.py`). Web: puni vitest, tsc, eslint; Prettier
  razlike samo CRLF radne kopije.
- [x] Pravi lokalni `collect` za sedam gradova (scratchpad, ništa objavljeno): 11–48 s po gradu, 9–15 godina
  vremena pitano prvi put; drugi prolaz za Beograd s spremljenim godinama pita 2 godine (2024, 2026), a sati su
  jednaki punom dohvatu (96 192). Spremljene godine ≈ 0,43 MB po gradu i godini (77 datoteka, 33 MB) → prvi run
  za 18 gradova ≈ 100 MB na R2.
- [x] Neovisni izračun zima iz sirovih E1a datoteka (dani, medijan, dani iznad 25) za Beograd RS0032A i Prištinu
  XK0001A: 0 razlika.

**Odluke tijekom provedbe:**
- Pravilo negativnih dana **nije uvedeno**: nijedna balkanska serija nema više od 0,1 % negativnih dana, a pravilo
  bi moglo promijeniti već izabrane serije postojećih gradova. Ostaje prijedlog ako se pojavi serija koja ga treba.
- **2024. se nikad ne sprema**: Open-Meteo ERA5 nema `boundary_layer_height` za 1. 1.–30. 6. 2024. (4 368 sati),
  pa godina nije cijela i pita se svaki run (jeftino, ≈ 26 poziva po gradu).
- **Zenica i Korçë** imaju validirane podatke samo do 2024. (zadnja cijela zima 2023/24): stranica to pokazuje
  kroz „validirano do”; grad ostaje jer ima ≥ 3 cijele zime.
- Izabrane serije (pravilo B): Beograd RS0032A, Sarajevo BA0043A, Tuzla BA0031A, Zenica BA0038A, Priština XK0001A,
  Prizren XK0006A, Korçë AL0203A.
- Brojke 11 postojećih gradova: njihov EEA put (po imenu) se ne mijenja, a sastavljeno vrijeme jednako je punom
  dohvatu (test i Beograd); puni pravi run za svih 18 tek ručnim `air-update` uz odobrenje vlasnika.

**Nakon spajanja (#192, 00442b3):**
- [x] Ručni `air-update` (vlasnik: „da, pokreni air-update”), run 50674162177: 10 min 11 s (dohvat 8,6 min,
  objava 69 s, 555 datoteka, 289 MB). Pitano 304 godine vremena, spremljeno 268; sljedeći run pita 36 (2024. i 2026.).
- [x] Ručni `air-hourly` (vlasnik: „da, pokreni air-hourly”), run 50676067198: `now.json` sa svih 18 gradova.
  Popis gradova na stranici „Zrak” čita se iz `now.json`; dok je raspored satnog posla isključen, novi grad se
  vidi tek nakon ručnog `air-hourly`.
- [x] Pregled na pregledu PR-a (HR/EN, računalo): 18 gumba, napomena o Kosovu za Prištinu, bez grešaka.

### Z4c — još hrvatskih gradova (IZVIĐANJE 2026-12-20, vlasnik: „da, istraži gdje su tih 8 točaka”) — PLAN

EEA zna šest hrvatskih gradova (Zagreb, Slavonski Brod, Split, Rijeka, Osijek, Pula-Pola); Osijek i Pula nemaju
nijednu validiranu PM2.5 datoteku vezanu uz grad. Od 24 hrvatske E1a PM2.5 datoteke 18 nije vezano ni uz jedan grad.
Lokacije: EEA-ov servis postaja (`air.discomap.eea.europa.eu/arcgis/rest/services/AirQuality/
AirQualityDownloadServiceEUMonitoringStations/MapServer/0`, polje `PopupInfo` nosi poveznice na datoteke postaje);
tip postaje iz Zenodo tablice. `metadata.csv` EEA-e za HR ima stare oznake bez koordinata (neupotrebljivo).

| Točka | Postaja | Tip | Cijele zime | Negativni dani |
|---|---|---|---|---|
| SPO_941 | RIJEKA - PPI PM2,5 (HR0031A), dnevna | prigradska pozadinska | 3 (do 2024/25) | 0 % |
| SPO_1028 | OSIJEK-2 PPI PM2,5 (HR0039A), dnevna | prigradska pozadinska | 3 | 0 % |
| SPO_1011 | KUTINA-2 (HR0035A), satna | gradska pozadinska | 4 | 0 % |
| SPO_1015 | KOPRIVNICA-2 (HR0037A), satna | prigradska pozadinska | 4 | 0 % |

Izvan: Plitvička jezera (460) i Desinić (927) su ruralne postaje; Velika Gorica (795) zadnja cijela zima 2022/23;
Kopački rit, Višnjan, Polača (447, 465, 471) 1,6–3 % negativnih dana; 748 i 1136 nisu u EEA servisu (lokacija
nepoznata). Izmjena koda: hrvatske datoteke nemaju kod postaje u imenu, pa grad nosi brojeve točaka umjesto kodova
postaja (isti mehanizam kao Z4b).

**PLAN 2026-12-20** (vlasnik: „da, napiši plan za četiri hrvatska grada”)

**Dodatno izviđanje (samo čitanje):**
- Svaka od četiri postaje ima u EEA-ovu servisu samo jednu datoteku, PM2.5; PM10 i NO₂ tih gradova su na drugim
  postajama i ne ulaze.
- Svježi (E2a, nevalidirani) PM2.5: Kutina (SPO_1011) i Koprivnica (SPO_1015) satni; Rijeka (941) i Osijek (1028),
  referentne dnevne, nemaju E2a. Kao Split danas: kartica „Zadnjih 12 mjeseci” kaže da svježeg PM2.5 nema.
- Središta (Wikidata P625, 2026-12-20) i udaljenost postaje: Rijeka Q1647 (14,433, 45,333) 4,2 km; Osijek Q1640
  (18,670, 45,560) 4,7 km; Kutina Q396536 (16,777, 45,479) 1,0 km; Koprivnica Q5640 (16,817, 46,150) 2,4 km.

**Cilj:** analiza zime za Rijeku, Osijek, Kutinu i Koprivnicu na stranici „Zrak”, istim pravilima, bez promjene
brojki postojećih 18 gradova.

**Pristup:**
1. **`Station.points`** (`series.py`): uz kod postaje, popis EEA-ovih imena datoteka postaje
   (`HR_DOC_TYPE_D_SPO_941`). `city_file_urls` za grad čije postaje nose točke traži zemlju i zadržava datoteke
   čije je ime na popisu; ne čita kod postaje iz imena (hrvatska imena ga nemaju). Gradovi Z4b ostaju na kodu.
   Test: grad ima ili sve postaje s točkama ili nijednu.
2. **Četiri grada u `CITIES`** (`eea_city = None`): Rijeka (HR0031A, SPO_941, prigradska pozadinska), Osijek
   (HR0039A, SPO_1028, prigradska pozadinska), Kutina (HR0035A, SPO_1011, gradska pozadinska), Koprivnica (HR0037A,
   SPO_1015, prigradska pozadinska). Koordinate postaja iz EEA-ova servisa postaja; tip iz Zenodo tablice.
   Rijeka dosad nije bila na popisu (komentar iz Z4a o SPO_1018 se ažurira: nova serija je referentna dnevna).
3. **Izvor u datotekama:** gradovi s točkama nose i izvor lokacije (EEA servis postaja, `sources`), uz Zenodo za tip.
4. **Web:** imena su ista na oba jezika (Rijeka, Osijek, Kutina, Koprivnica) — `airCityNames.ts` bez izmjene,
   provjeriti testom; nema napomene o Kosovu.
5. **Nakon spajanja (uz odobrenje vlasnika):** ručni `air-update` (4 grada × ≈ 13 godina vremena prvi put) pa
   ručni `air-hourly` da popis gradova na stranici dobije nova četiri.

**Alternative:**
- Rijeka po EEA imenu (`eea_city = "Rijeka"`): EEA uz Rijeku veže samo 794 i 1018, ne 941. Odbačeno.
- Svih 8 upotrebljivih točaka: Plitvice i Desinić nisu gradovi; 748 i 1136 bez lokacije. Odbačeno.

**Datoteke:** `pipeline/src/energymap/air/{series,eea}.py`, `pipeline/tests/test_air_z4c.py` (novo); po potrebi
`web/src/data/airCityNames.test.ts`; `tasks/todo.md`.

**Rizici:** EEA promijeni ime datoteke točke (grad tada ostane bez serije: run to bilježi kao grad bez PM2.5, ne
tiho); tri zime za Rijeku i Osijek su najmanji dopušteni broj; Kutina je industrijski grad (petrokemija), pa brojke
odražavaju i to (kartica „Što zapravo mjerimo” kaže tip postaje).

**Provjera:** testovi (filtriranje po točkama, popis gradova, udaljenosti, izvori); ruff, format, mypy, pytest;
pravi lokalni `collect` za četiri grada u scratchpad (trajanje, izabrana serija, zime); neovisni izračun zima iz
sirovih E1a datoteka za Rijeku i Kutinu; ostalih 18 gradova nepromijenjeno.

**Provedba 2026-12-20** (vlasnik: „di smo još stali, pa da nastavimo”, grana `feat/air-z4c`):
- [x] `Station.points`; `city_file_urls` za grad s točkama zadržava datoteke po imenu (bez čitanja koda postaje);
  ime datoteke koje se ne da pročitati je greška. Gradovi Z4b nepromijenjeni.
- [x] Četiri grada iza Splita; `POINTS_SOURCE` (EEA servis postaja) u izvorima gradova s točkama.
- [x] 8 novih testova (`test_air_z4c.py`); ruff, format, mypy čisti; pytest prolazi osim dva poznata samo-Windows
  testa pločica (`test_gem_build` lokalno traži `PYTHONUTF8=1`, kodna stranica Windowsa; CI je Linux).
- [x] Pravi lokalni `collect` (scratchpad, ništa objavljeno): 2–4 s po gradu; izabrane serije Rijeka SPO_941
  (dnevna), Osijek SPO_1028 (dnevna), Kutina SPO_1011 i Koprivnica SPO_1015 (satni prosjek), sve validirane do
  31. 12. 2025.; pitano 6–11 godina vremena.
- [x] Neovisni izračun zima iz sirovih E1a datoteka (dani, medijan, dani iznad 25): Rijeka i Kutina, 0 razlika.
  Kutina ima zimske medijane 33–43 µg/m³ (od 2021/22), Rijeka 5–7.
- [x] Web bez izmjene: imena su ista na oba jezika, `airCityName` uzima ime iz datoteke.

**Pitanje vlasnika tijekom provedbe** („ako nemamo sve zime, možda da ostavimo, ali da definiramo da nisu ostala
mjerenja dostupna?”): četiri grada imaju po 3–4 cijele zime i ulaze; stranica već navodi razdoblje validiranih
mjerenja i kaže kad nema svježeg PM2.5. Gradovi s 1–2 cijele zime (Novi Sad, Niš, Banja Luka, Podgorica, Velika
Gorica) u skraćenom obliku (dani bez analize obrazaca, uz napomenu) — prijedlog za zaseban korak, čeka vlasnika.

**Nakon spajanja (čeka vlasnika):**
- [x] Ručni `air-update`, zatim ručni `air-hourly` (vlasnik: „da, pokreni air-update pa air-hourly”): runovi
  50742156596 (27 min) i 50745883613 (1 min 10 s), oba uspješna; `air/now.json` ima 22 grada, a Rijeka, Osijek,
  Kutina i Koprivnica imaju `patterns.json` na R2.

### Plin: jedna kartica (PLAN 2026-12-20, vlasnik: „prvo plin, napiši plan za jednu karticu”) — SPOJENO #193 (c0e8a54)

**Što vlasnik vidi** (gridatlas.eu, `?l=gas`, snimke 1400×900 i Pixel 7): kad uključi „Plin: proizvodnja,
skladišta i LNG (dnevno)”, otvore se tri kartice jedna ispod druge (tokovi, skladišta, LNG). Dijele visinu doka
(`.liveSlot { flex: 0 1 auto }`, svaka se pomiče iznutra), pa je svaka odrezana usred sadržaja: Sankey na „iz
skladišta”, tekst skladišta u pola retka, LNG bez zadnje rečenice. Dok (lijevo 364 px, desno 300 px, do vrha karte)
pokriva cijelu Hrvatsku, pa krugovi skladišta, LNG-a i strelice na granicama ostaju ispod kartica: karta izgleda
prazno. Na mobitelu se oznake krugova preklapaju s trakom datuma, a Sankey ide ispod ruba.

**Cilj:** plin je jedna kartica koja se nikad ne reže i ne skriva kartu; čitatelj vidi kartu s plinom i jednu
jasnu priču o plinskom danu.

**Pristup:**
1. **`GasBar` (novo, `web/src/panels/GasBar.tsx`)**: jedna kartica s naslovom „Plin”, gumbom za zatvaranje i
   tri kartice (`role="tablist"`, uzorak kao `AirBar`): **Tokovi** (sadržaj `GasFlowBar`), **Skladišta**
   (`GasStorageBar`, s „Danas / Analiza” unutar), **LNG** (`LngBar`). Postojeće komponente ostaju i gube samo
   svoje zaglavlje i gumb za zatvaranje (prop `embedded`), da testovi i logika ostanu isti.
2. **Klik na karti bira karticu:** krug skladišta → Skladišta, krug LNG-a → LNG, strelica na granici → Tokovi (i
   dalje otvara `GasCrossingBar` kao sada). Kartica koja nema podatke ne prikazuje se kao tab; bez ijednog —
   kartice nema.
3. **Visina:** na računalu jedna kartica ima najviše ≈ 45 % visine karte i pomiče se cijela (nema rezanja usred
   bloka); na mobitelu ostaje postojeći jedan scroll doka. Složena kartica: zaglavlje i tabovi uvijek vidljivi.
4. **Karta ne nestaje:** kad se plin uključi, karta se prilagodi točkama plina u vidljivom dijelu (padding prema
   izmjerenoj visini kartice), kao što dok već radi za druge kartice; provjeriti postoji li već `fitBounds` s
   paddingom doka i iskoristiti ga.
5. **Mobitel:** oznake krugova ne idu ispod trake s datumom (pomak ili `text-allow-overlap: false` za oznake
   plina), Sankey se smanji na širinu kartice.
6. **Presavijeno („Sakrij kartice”):** ostaje jedan red s danom i reprodukcijom tokova, kao sada.

**Alternative:**
- Samo povećati visinu triju kartica: i dalje tri zaglavlja i karta pokrivena. Odbačeno.
- Accordion (tri sklopiva bloka): kraće, ali opet duga kartica čim se dva otvore. Odbačeno.
- Spojiti sve u jedan dugi pregled bez tabova: najviše rezanja. Odbačeno.

**Otvoreno za vlasnika:** uz plin na karti prikazati i plinske cjevovode (sloj „Cjevovodi” danas je zaseban i
isključen), da strelice i krugovi imaju mrežu ispod sebe. Prijedlog: da, samo plinski, prigušeno.

**Datoteke:** `web/src/panels/{GasBar.tsx,GasBar.module.css,GasBar.test.tsx}` (novo); `GasFlowBar.tsx`,
`GasStorageBar.tsx`, `LngBar.tsx` (prop `embedded`); `web/src/app/App.tsx` (jedan slot umjesto tri, tab po kliku);
`App.module.css`; i18n hr/en (naslov „Plin”, nazivi tabova); `web/e2e/gas.spec.ts`; `tasks/todo.md`.

**Rizici:** e2e `gas.spec.ts` i `DayCardDialog` traže naslove kartica (prilagoditi); dubinske poveznice i klikovi
na karti koji danas otvaraju točno jednu karticu; presavijeni red tokova mora i dalje upravljati strelicama.

**Provedba 2026-12-20** (vlasnik: „da, kreni s plinom i prigušenim cjevovodima”, grana `feat/gas-card`):
- [x] `GasBar` (jedna kartica „Plin”, tabovi Tokovi / Skladišta / LNG; svi dijelovi ostaju montirani, prikazan je
  samo izabrani, pa tokovi zadržavaju dan i reprodukciju, a karta ih prati; presavijeno ostaje red tokova).
- [x] `embedded` u `GasFlowBar`, `GasStorageBar`, `LngBar`: naslov kao podnaslov, zatvaranje je kartice.
- [x] `App.tsx`: jedno mjesto u doku umjesto tri; klik na skladište / LNG / granicu otvara svoj tab.
- [x] Prigušeni plinski cjevovodi (`pipelines-gas-context`): samo plin, u pogonu, u izabranim zemljama, neprozirnost
  0,45, nisu klikabilni; nestaju kad je uključen sloj „Cjevovodi” (on ih crta punima).
- [x] Snimke (lokalni poslužitelj nad objavljenim podacima): računalo HR i EN, mobitel; kartica do 45 % visine
  prozora, ništa odrezano, krugovi i strelice iznad kartice vidljivi.

**Odluke tijekom provedbe:**
- **Bez automatskog pomicanja karte (korak 4):** uz karticu do 45 % visine točke plina vide se iznad nje (snimka);
  pomicanje karte pri uključivanju sloja pregazilo bi pogled koji je čitatelj sam namjestio ili dobio poveznicom.
  Ako je krivo: karta ponekad ima točku ispod kartice, pa je treba pomaknuti rukom.
- **Oznake ispod trake s datumom na mobitelu (korak 5) nisu dirane:** traka prekriva vrh karte za svaki sloj, ne
  samo plin; to je zasebna stvar (otvorena odluka „labels under floating panels”).
- **Skladišta samo uz sloj plina:** `storageShown` sada traži uključen plin (kao LNG); prije se kartica skladišta
  mogla pojaviti i kad je otvoren samo dijalog slika.

**Provjera:** testovi `GasBar` (tabovi, tab po kliku na karti, tab bez podataka skriven, zatvaranje gasi sloj),
postojeći testovi triju komponenti, puni vitest, tsc, eslint, prettier; e2e `gas.spec.ts` lokalno; Playwright
snimke prije/poslije, 1400×900 i Pixel 7, HR i EN: nijedan blok odrezan, krugovi plina vidljivi.

### Skupina „Svježi podaci” u izborniku slojeva (2026-12-21, vlasnik: „zar to ne treba prebaciti pod karticu uživo?”, „da, preimenuj u „Svježi podaci” i stavi plin unutra”)

Plin je dnevni podatak (ENTSOG/GIE), kao tokovi i cijene uživo i zrak, pa ne spada među „Proizvodnju i potrošnju”.

- [x] Skupina „Uživo” preimenovana u „Svježi podaci” / „Fresh data” (`layerGroup_fresh`).
- [x] Redoslijed u skupini: tokovi i cijene uživo, plin (dnevno), zrak (ako je uključen); plin izbačen iz skupine
  „Proizvodnja i potrošnja”. Ključ sloja i URL (`layers=…gas`) nepromijenjeni, pa stare poveznice rade.
- [x] Test u `FiltersPanel.test.tsx`: dva okvira u „Svježi podaci” (uživo pa plin), nema plina u proizvodnji, nema
  skupine „Uživo”.

**Provjera:** testovi FiltersPanel 15/15, puni vitest, tsc, eslint, prettier.

### Z5 — objava zraka na gridatlas.eu (PLAN 2026-12-21, vlasnik: „da, napiši plan za Z5”) — ČEKA ODOBRENJE

**Cilj:** sloj „Kvaliteta zraka”, stranica zraka (22 grada) i slike zime idu na javnu stranicu, s provjerenim
granicama indeksa, atribucijom svakog izvora i satnim osvježavanjem, tako da prvi posjetitelj ne vidi zastarjele
točke.

**Stanje danas:**
- Sve postoji samo na previewu (`FEATURES_PREVIEW=air`). Main zrak isključuje na tri mjesta: `VITE_FEATURES` je na
  mainu prazan (`web.yml`), grep osigurač na `air/now.json` ruši main build, a e2e `air.spec.ts` traži da zraka
  nema.
- `SCHEDULE_AIR` (tjedni `air-update`) je uključen; `SCHEDULE_AIR_HOURLY` (satni `air-hourly`) nije, pa
  `now.json` osvježavaju samo ručni runovi i nakon 8 h točke postaju sive.
- Izvori objašnjenja na stranici (WHO, EEA, NOAA, ECMWF, Open-Meteo, Direktiva 2024/2881, Odluka 2011/850)
  provjereni su 2026-12-19. Napomena u „Rizicima” Z3b da granica od 25 µg/m³ nije provjerena je zastarjela.
- **Nije provjereno na izvoru:** granice razreda EAQI (`EAQI_LIMITS` u `web/src/data/air.ts`, iz dvaju prijepisa
  jer je EEA 17. 12. vraćala 503), ni nad kojim razdobljem EEA računa indeks. Mi ga računamo na zadnjoj satnoj
  vrijednosti. Ako EEA za čestice traži 24-satni klizni prosjek, natpis „Europski indeks kvalitete zraka (EEA)”
  bio bi netočan i uz točne granice.
- Nacionalne agencije nisu imenovane; svugdje piše samo EEA.
- Nema stranica za tražilice za zrak (`web/src/seo/`).

**Pristup (moj izbor, s alternativom):**
- **A, zastavica se uklanja (preporuka):** `air` izlazi iz `FEATURES` u `web/vite/features.ts`, a s njim i grane
  `__FEATURE_AIR__` u `App.tsx`. Lijeno učitavanje (`import()`) ostaje, jer dijeli kod. Grep osigurač i e2e testovi
  „bez zastavice” brišu se, a zrak dobiva obične e2e testove na mainu. Ako drugih zastavica nema, briše se i
  mehanizam (`features.ts`, `define`, `features.d.ts`, `VITE_FEATURES`, `FEATURES_PREVIEW`), jer kod bez korisnika
  ne čuvamo (YAGNI). Za sljedeću značajku u izradi vraća se iz gita.
- **B, zastavica uključena i na mainu:** `VITE_FEATURES=air` i za main, a osigurač i e2e se okreću. Povlačenje je
  promjena jedne varijable bez novog koda. Cijena: dvije grane koda zauvijek, i preview i main grade isto pa
  zastavica ništa ne štiti.
- Zašto A: povlačenje je i kod A jedan `git revert` PR-a koraka 4 (zadnji dobri build ostaje živ dok novi ne
  prođe). B čuva mrtvi prekidač.

**Koraci (svaki zaseban PR; kod tek nakon odobrenja):**
1. **Provjera EAQI na izvoru EEA** (bez koda, osim ako se brojke razlikuju): pročitati EEA-inu stranicu indeksa
   ili ETC HE Report 2024/17 u izvornom tekstu, za granice PM2.5, PM10 i NO2 i za razdoblje računanja po tvari.
   - Ako se slaže: komentar u `air.ts` dobiva izvor i datum; nalaz u todo.
   - Ako se ne slaže: brojke ili računanje (npr. 24-satni prosjek iz 24 satne vrijednosti u `now.json`) idu u isti
     PR, s testovima na granicama i natpisom koji kaže točno što je izračunato.
   - Ako EEA ni sada nije dostupna, Z5 čeka; prijepisi nisu izvor.
2. **Atribucija:**
   - Iz EEA-ina vlastitog zapisa postaje (servis karte postaja `MapServer/0` ili metapodaci podataka) pročitati
     tijelo koje izvještava za svaku od 22 točke. Imena se ne pišu napamet; npr. BiH ima agencije po entitetima.
     Ako takvog polja nema, piše se samo „EEA (podaci država članica i suradničkih zemalja)”, a imena traže tvoju
     odluku.
   - Mjesta: opis izvora na karti (`credits.ts`, dok je sloj uključen), traka zraka, stranica zraka, „O karti”,
     slike zime i PNG karte (`snapshot.ts`).
   - Izvori: EEA (podaci i indeks), agencija grada, Open-Meteo s ERA5/Copernicusom (vrijeme, CC BY 4.0) i Zenodo
     tablica postaja (CC BY 4.0) ako ijedno njezino polje dođe do čitatelja.
3. **Satno osvježavanje:**
   - Ti uključuješ `SCHEDULE_AIR_HOURLY=true` (Settings → Variables).
   - Trošak: jedan poziv Open-Meteo `forecast` po gradu po runu (`air/now.py`), dakle 22 na sat i 528 dnevno, uz
     limit od 10 000 dnevno. Uvjeti traže nekomercijalnu upotrebu, a projekt je nekomercijalan. Runovi traju
     oko 70 s, a repozitorij je javan pa minute Actionsa nisu trošak.
   - Broj poziva provjerava se u logu prvog zakazanog runa.
   - **Vrata:** korak 4 se ne spaja dok barem dva uzastopna zakazana runa nisu uspješna i `now.json` nije mlađi od
     sat vremena.
4. **Objava (pristup A):** zastavica se uklanja, grep osigurač i e2e „bez zastavice” brišu se, a nova e2e provjera
   na mainu traži prekidač u „Svježi podaci”, traku i stranicu. Prekidač gubi „(pregled)”, pa se imena mijenjaju u
   i18n i testovima. „O karti” dobiva odlomak o zraku. Uz ovaj PR i `infra/README.md` (rasporedi).
5. **Stranice za tražilice (`/zrak/<grad>`, HR i EN)** kao zasebni PR nakon objave: prerender iz `patterns.json`,
   sitemap, IndexNow i og slike, po uzoru na stranice plina. Može i kasnije; objava ne ovisi o njemu.

**Izvan opsega Z5 (zasebne odluke):** gradovi s 1–2 cijele zime u kraćem obliku (tvoj prijedlog, zaseban korak
nakon Z5); O3 i SO2.

**Rizici:**
- EEA mijenja sučelje ili kasni s E2a: točke postaju sive s natpisom „nema svježeg mjerenja”, a satni run pada
  glasno i ne objavljuje.
- Pogrešna tvrdnja o indeksu: zato korak 1 blokira sve ostalo.
- Više poziva prema EEA svaki sat (22 grada): odziv EEA-e prati se u logu prvog dana.
- 22 gumba grada na mobitelu: snimka prije spajanja koraka 4.

**Provjera:**
- Svaki PR: tsc, eslint, puni vitest, CI e2e.
- Korak 3: log zakazanih runova i starost `now.json`.
- Korak 4: snimke s preview builda bez zastavice (desktop i mobitel, HR i EN, svijetla i tamna tema), fusnota za
  Kosovo, konzola bez grešaka; nakon objave isto na gridatlas.eu.
- Korak 1: izvor citiran s datumom čitanja.

**Odobreno 2026-12-21** (vlasnik: „da, odobreno uz A, kreni s provjerom EAQI”): pristup A, satno osvježavanje u
koraku 3, stranice za tražilice kasnije.

**Korak 1, nalaz (2026-12-21):**
- Izvor: González Ortiz i sur. (2025), „EEA's revision of the European Air Quality Index bands”, ETC HE Report
  2024/17, DOI 10.5281/zenodo.15781195, CC BY 4.0. EEA i Eionet su vraćali „Temporary disruption to European
  Environment Agency online services” (503). PDF je preuzet iz repozitorija UBA-e (openumwelt.de) i jednak je
  datoteci pod DOI-jem na Zenodu (md5 583c77e0…, 2 158 562 B). Pročitao sam ga sam.
- **Granice se slažu:** tablica 5.2 („Final agreed updated EEA European air quality index”) daje PM2.5 0-5 / 6-15
  / 16-50 / 51-90 / 91-140 / >140, PM10 0-15 / 16-45 / 46-120 / 121-195 / 196-270 / >270, NO2 0-10 / 11-25 /
  26-60 / 61-100 / 101-150 / >150 µg/m³. To su točno `EAQI_LIMITS`.
- **Razdoblje se slaže:** „Reference time 1h” za sve tvari; odjeljak 2: „hourly values to categorize the pollutant
  sub-indexes also for PM”. Naše računanje na zadnjoj satnoj vrijednosti je ispravno.
- **Razlika:** EEA indeks daje po postaji, prema tvari s najvišim podindeksom, i samo uz najmanji skup tvari.
  Prometna postaja mora imati PM2.5 ili PM10 te NO2. Pozadinska i industrijska mora imati još i O3. Ostale EEA
  crta prozirno („not calculated with the minimum number of required pollutants”). Mi ne čitamo O3 i dajemo jedan
  razred po gradu (najlošiji među točkama). Zato naša točka nije „Europski indeks kvalitete zraka” u EEA-inu
  smislu, nego razredi tog indeksa primijenjeni na PM2.5, PM10 i NO2. Natpis `airBands` to danas prešućuje.
  Ide na odluku vlasnika.

**Odluka 2026-12-21** (vlasnik: „da, točniji natpis i kreni s atribucijom”): natpis (a), bez ozona.

**Korak 2, atribucija i natpis (2026-12-21):**
- **Agencije:** EEA-in servis postaja (`MapServer/0`: postaja, zemlja, EoI kod, ime, razred, popup) i Zenodo
  tablica (kod, zemlja, tip, područje, koordinate) nemaju tijelo koje izvještava. CDR i EEA katalog (SDI) vraćaju
  503. Zato se piše „podaci država koje izvještavaju”, bez imena agencija; imena traže odluku vlasnika.
- **Licence pročitane:**
  - EEA pravna obavijest (izmijenjena 2. 7. 2026.): „EEA materials are published under the CC-BY license”, EEA
    mora biti navedena u svakoj kopiji, ali „the re-use of certain data may be subject to different conditions”,
    a sadržaj trećih strana je izuzet. **Licenca samog skupa podataka o zraku nije pročitana** (SDI 503), pa
    natpis ne tvrdi licencu za EEA. To blokira korak 4.
  - Open-Meteo (`/en/licence`): CC BY 4.0, poveznica uz svako mjesto gdje su podaci prikazani.
  - ERA5 (CDS katalog, `reanalysis-era5-single-levels`): CC-BY-4.0, DOI 10.24381/cds.adbb2d47.
  - Zenodo 17085064: CC BY 4.0, autori European Environment Agency i Johannes Heisig (v3, 2025-09-09).
- [x] Pipeline: EEA izvori nose „data of the reporting countries”. ERA5 dobiva vlastiti izvor („Contains modified
  Copernicus Climate Change Service information”, DOI, CC-BY-4.0). Zenodo izvor dobiva oba autora i verziju.
  Test: `test_air_attribution.py`. Na R2 stiže sljedećim `air-update` i `air-hourly` runom.
- [x] Karta: `mapSources` (`web/src/map/mapSources.ts`) dodaje EEA i Open-Meteo izvorima na karti dok je zrak
  uključen, kao ENTSOG i GIE za plin. O karti i JSON-LD čitaju samo izvore builda, pa ništa ne curi prije koraka 4.
- [x] Natpis (a): „Razredi europskog indeksa kvalitete zraka (EEA) za PM2.5, PM10 i NO2”. Napomena: razredi
  ETC HE 2024/17 na satnim vrijednostima, ozon nije uključen, boja grada je njegova najlošija točka. Komentar
  `EAQI_LIMITS` navodi tablicu 5.2 i DOI.
- [x] Slike zime: „· obrada: gridatlas.eu” (CC BY traži da se kaže da su podaci mijenjani).

**Korak 3 (2026-12-21):** `SCHEDULE_AIR_HOURLY=true` postavljen (vlasnik: „ajde ti to sam postavi”; prije toga
varijabla nije postojala). Prati se prvih dvaju zakazanih runova.

**Korak 4, pripremljeno na grani `feat/z5-release` (2026-12-21, vlasnik: „da, pripremi korak 4 na grani”).
Ne spaja se dok se ne pročita licenca EEA skupa podataka o zraku i dok dva zakazana satna runa ne uspiju.**
- [x] Zastavica uklonjena s cijelim mehanizmom: `web/vite/features.ts` i test, `src/features.d.ts`, `define` u
  `vite.config.ts`, `VITE_FEATURES` u `playwright.config.ts` i `web.yml`, grep osigurač na mainu. Varijablu
  `FEATURES_PREVIEW` u postavkama repozitorija vlasnik može obrisati nakon spajanja.
- [x] `App.tsx`: zrak, njegova traka, stranica i slika zime uvijek postoje, i dalje lijeno učitani (`air-*.js` je
  zaseban dio, glavni paket ga nema). Prop `air` maknut iz `FiltersPanel` i `SidePanel`.
- [x] Natpisi bez „(pregled)” / „(preview)”; `scripts/air-preview.mjs` radi i na javnoj adresi.
- [x] e2e `air.spec.ts` okrenut: prekidač je pod „Svježi podaci” i otvara traku, zaglavlje nudi stranicu „Zrak”,
  slike nude zimu. e2e podaci nemaju zrak, pa svaki pokazuje „nije objavljeno”, nikad grešku.
- [x] „O karti”: odlomak o zraku i izvori slojeva koji se ne grade s kartom (EEA, Open-Meteo, a sada i ENTSOG i
  GIE za plin, koji dosad tamo nisu bili navedeni), preko `OVERLAY_SOURCES` u `map/mapSources.ts`.
- [x] `infra/README.md`: `SCHEDULE_AIR_HOURLY` uključen, broj poziva.
- [x] CI e2e na #199 pao dvaput (L-143): oznake gumba u zaglavlju sada se skrivaju do 1400 px (izmjereno: razmak
  imena i tražilice ≥ 16 px od 1280 do 1700 px); test stranice „Zrak” na mobitelu očekuje skriven gumb (`WIDE_ONLY`).

**Odluke za vlasnika:** (1) pristup A ili B; (2) uključivanje `SCHEDULE_AIR_HOURLY` u koraku 3; (3) stranice za
tražilice u Z5 ili kasnije.

### Z5 korak 3b — zrak u okidaču (PLAN 2026-12-21, vlasnik: „da” na prijedlog Workera) — ČEKA ODOBRENJE

**Nalaz:** GitHub pokreće zakazani `air-hourly` (cron `25 * * * *`) samo svakih 3–7 sati: od 18. do 21. 12. bilo je
14 zakazanih pokretanja, ne ~70. Dnevni `air-update` (cron `50 4 * * *`, `SCHEDULE_AIR=true` od 19. 12.) po rasporedu
se nije pokrenuo nijednom; svi njegovi runovi su ručni. Isti problem je 16. 11. riješen za `live-hourly` i dnevne
poslove okidačem `infra/trigger-worker/` (Cloudflare Worker `energetska-karta-okidac`, svaki sat u :12). On radi:
`live-hourly` je zadnjih 8 sati krenuo točno u :12. Zrak u njemu nije naveden.

**Cilj:** `air-hourly` svaki sat i `air-update` jednom dnevno, pouzdano, a prekidači `SCHEDULE_AIR_HOURLY` i
`SCHEDULE_AIR` i dalje gase zrak.

**Pristup:**
- Worker: `air-hourly.yml` u `EVERY_HOUR`, `air-update.yml` u `DAILY[5]` (prvo pokretanje Workera nakon 04:50 je
  05:12).
- **Prekidači ostaju jedini gumb za gašenje:** Worker pokreće posao kao `workflow_dispatch`, a uvjet posla danas
  gleda prekidač samo kod `schedule`. Bez promjene bi Worker zaobišao prekidač. Zato Worker zračnim poslovima šalje
  ulaz `trigger: "worker"`. Oba posla taj ulaz deklariraju (GitHub odbija nepoznat ulaz s HTTP 422), a uvjet postaje:
  zakazano ili od Workera samo uz uključen prekidač; ručno uvijek.
- Odbačeno: dodati zrak bez ulaza (prekidač bi tada gasio samo GitHubov rezervni raspored, ne Worker); isto za sve
  poslove (`live-hourly` i dnevni rade ovako od 16. 11., izvan opsega).
- GitHubov cron ostaje kao rezerva. Ako Worker i cron krenu blizu jedan drugome, `concurrency` (`air-now`,
  `cancel-in-progress`) ostavlja noviji run.

**Datoteke:** `infra/trigger-worker/src/index.js` i `index.test.mjs`; `.github/workflows/air-hourly.yml` i
`air-update.yml`; `pipeline/tests/test_workflow_rules.py` (ako pravila poslova to traže); `infra/README.md`
(dio D i tablica rasporeda).

**Provjera:**
- `node --test infra/trigger-worker/index.test.mjs`: zrak je na redu svaki sat i u 5 h, s ulazom `trigger`;
  ostali poslovi bez ulaza.
- Pipeline testovi pravila poslova, `ruff`, `mypy`.
- Nakon spajanja: **objava Workera** (`npx wrangler deploy --config ../infra/trigger-worker/wrangler.toml`) mijenja
  produkciju, pa traži tvoje odobrenje ili je radiš sam. Token se ne mijenja: već smije pokretati sve poslove.
- Zatim dva uzastopna `air-hourly` runa u :12 s oznakom `workflow_dispatch`, `air/now.json` mlađi od sat vremena, a
  sutra u 05:12 `air-update`.

**Rizici:**
- `air-update` traje ~25 min, a u 06:12 dolazi `energy-daily`: različiti `concurrency`, ne smetaju si.
- Open-Meteo: `air-update` ~4 000 + `air-hourly` ~530 poziva dnevno, ispod 10 000.
- Ako token istekne, svi poslovi padaju natrag na GitHubov raspored (već opisano u dijelu D).

**Odobreno 2026-12-21** (vlasnik: „da, radi”). **Napravljeno na grani `feat/air-trigger`:**
- [x] Worker: `air-hourly.yml` u `EVERY_HOUR`, `air-update.yml` u `DAILY[5]`, skup `GATED` šalje
  `inputs: { trigger: "worker" }`. Testovi: `node --test infra/trigger-worker/index.test.mjs` (4/4).
- [x] `air-hourly.yml` i `air-update.yml`: ulaz `trigger` (nije obavezan, prazan); uvjet
  `(github.event_name != 'schedule' && inputs.trigger != 'worker') || vars.SCHEDULE_AIR… == 'true'`.
- [x] `test_workflow_rules.py`: `WORKER_GATE` za te poslove; oba deklariraju ulaz; skup `GATED` u Workeru jednak
  je tim poslovima; popis poslova koje Worker smije pokretati.
- [x] `infra/README.md` dio D.
- [ ] Objava Workera nakon spajanja (vlasnik ili uz njegovo odobrenje), zatim provjera runova u :12 i u 05:12.

### Z5 korak 5 — stranice zraka za tražilice (PLAN 2026-12-21, vlasnik: „da, radi”; ODOBRENO: „da, odobreno, po abecedi, kreni”) — NAPRAVLJENO na grani `feat/z5-air-pages`, čeka #199

**Cilj:** zimski zrak svakog grada kao tekst koji tražilica i AI asistent mogu pročitati. Danas ti nalazi žive
samo u aplikaciji (`?p=air&grad=zagreb`), koju tražilice ne izvršavaju.

**Što nastaje:**
- `/zrak/` i `/en/air/`: pregled svih gradova s poveznicom na svaki.
- `/zrak/<grad>/` i `/en/air/<grad>/`: stranica grada. Uz 22 grada to je 46 stranica.

**Pristup (po uzoru na `seo/gasPages.ts`):**
- Novi `web/src/seo/airPages.ts`, čista funkcija `airPages(site)`. Prerender (`loadSiteData`) dohvaća
  `air/now.json` samo radi popisa gradova, pa `air/<grad>/patterns.json` za svaki (oko 13 kB po gradu).
- **Brojke i rečenice iste kao u aplikaciji:** `storyFacts` i `storyLeads` iz `air/story.ts`, te `isPartialWinter`
  iz `air/facts.ts`. Stranica i aplikacija se tako ne mogu razići, a nepotpuna zima nije ni u jednoj (L-126).
- **Samo validirani podaci:** zime, mjeseci, režimi i epizoda iz `patterns.json`. Satne vrijednosti i današnji
  indeks ne idu na statičnu stranicu, jer bi zastarjeli do sljedeće gradnje; njih ima karta, na koju stranica vodi.
- **Sadržaj stranice grada:** naslov-nalaz; odlomak koji stoji sam za sebe (brojka, zima, izvor); tablica zima
  (medijan, dani iznad 25 µg/m³, dani s mjerenjem, oznaka nepotpune zime); grafikon medijana po zimama
  (`seo/charts.ts`); što kaže vrijeme (hladno uz nizak granični sloj prema toplom uz visok); najgori tjedan;
  granice EU i SZO s izvorima iz `air/glossary.ts`; napomene (jedna postaja nije prosjek grada; podudaranje nije
  uzrok; vrijeme je model); izvori s atribucijom iz koraka 2; poveznica „Otvori u karti”. Pitanja i odgovori su
  iste rečenice, i kao FAQ strukturirani podaci.
- **Pregled:** tablica gradova s medijanom zadnje zajedničke cijele zime (`sharedLastWinter`), poredana po
  abecedi, ne kao ljestvica: jedna postaja po gradu nije prosjek grada, pa poredak „najzagađenijih” ne bismo
  mogli braniti. Ako želiš ljestvicu, to je tvoja odluka.
- Fusnota o Kosovu na stranicama Prištine i Prizrena i na pregledu (`kosovoNote`).
- Sitemap i IndexNow nastaju sami iz popisa stranica. Slika za dijeljenje: jedna po jeziku za temu zraka
  (`og-zrak.png`, `og-air.png`, `scripts/og-topics.mjs`), bez brojke, pa ne zastarijeva.
- Poveznice: „Zrak” u izborniku statičnih stranica (pod „Više”) i na „O karti”; stranica zraka u aplikaciji vodi na
  stranicu grada.

**Odbačeno:**
- Današnji indeks na statičnoj stranici: zastario bi unutar sata.
- Ponovna gradnja weba nakon svakog `air-update`: validirane zime mijenjaju se nekoliko puta godišnje, a web se
  ionako gradi svaki dan nakon drugih poslova, pa stranice kasne najviše dan.
- Zaseban predložak rečenica za stranice: dva teksta o istim brojkama s vremenom se raziđu.

**Kad nema podataka:** bez `air/now.json` nema nijedne stranice zraka; grad bez `patterns.json` ili bez cijele
zime nema svoju stranicu i nije u pregledu. Gradnja zbog toga ne pada, ali broj izostavljenih gradova piše u
dnevniku prerendera. Neispravan JSON ruši gradnju, pa zadnja dobra objava ostaje živa.

**Ovisnosti:** grana se slaže na `feat/z5-release` (#199), jer stranice vode na stranicu zraka u aplikaciji. Ne
spaja se prije #199, dakle ni prije licence EEA.

**Koraci:**
1. `SiteData.air` i dohvat u prerenderu, sa shemama koje već postoje (`AirNowSchema`, `AirPatternsSchema`); testovi
   za „nema now.json”, „grad bez patterns.json” i neispravan JSON.
2. `airPages.ts`: stranica grada i pregled, HR i EN; testovi na fixtureu (`airPatterns.fixture.ts`): brojke jednake
   `storyFacts`, nepotpuna zima označena i izvan usporedbe, fusnota Kosova, FAQ jednak tekstu.
3. Putanje (`PATHS.air`, `PATHS.airCity`), izbornik, „O karti”, poveznica iz aplikacije, og slike.
4. Provjera na pravim podacima: lokalni prerender nad objavljenim R2 podacima; pročitati Zagreb, Kutinu i Prištinu
   na oba jezika; brojke jednog grada neovisno izračunati iz `patterns.json`.

**Rizici:**
- Rečenice iz predložaka mogu zvučati kruto u duljem tekstu: čitaju se na stvarnim brojkama prije PR-a.
- Svaka zdravstvena tvrdnja i granica samo iz izvora provjerenih 19. 12. (`glossary.ts`); novih tvrdnji nema.
- 23 dodatna dohvata u prerenderu: mjeri se trajanje gradnje prije i poslije.

**Provjera:** tsc, eslint, puni vitest, prettier; CI e2e; HTML stranica kroz postojeće testove `seo.test.ts`
(kanonske poveznice, hreflang parovi, sitemap).

**Provedba (2026-12-21):**
- [x] `seo/airData.ts` (`loadAirSite`) i `SiteData.air`; prerender javlja gradove bez `patterns.json`. Testovi:
  nema podataka, grad bez datoteke, neispravna datoteka i datoteka drugog grada ruše gradnju.
- [x] `seo/airPages.ts`: pregled i stranica grada, HR i EN; 9 testova (`airPages.test.ts`).
- [x] `PATHS.air` i `PATHS.airCity`; poveznice s naslovnice, iz izbornika „Više”, iz vodiča za AI (`llms.txt`) i iz
  stranice „Zrak” u aplikaciji („Brojke ovog grada kao tekst, s izvorima”); slike `og-zrak.png` i `og-air.png`.
- [x] `incompleteNote` premješten iz `air/sections.tsx` u `air/facts.ts`, `wholeWinters` izvezen iz `air/story.ts`,
  da ih statične stranice koriste bez React datoteke.
- [x] Pravi prerender nad objavljenim R2 podacima: 22 grada na oba jezika, 322 s ukupno. Brojke Kutine jednake
  `patterns.json` (zima 2024/25: medijan 38,2, 62 od 90 dana). Snimke stranice na računalu i mobitelu.

**Odluke tijekom provedbe:**
- **Pregled daje zadnju cijelu zimu svakog grada, ne zadnju zajedničku (`sharedLastWinter`):** uz 22 grada
  zajednička zima seže daleko unatrag ili je nema (Korča, Maribor, Priština, Prizren, Tuzla i Zenica završavaju s
  2023/24). Zima je navedena uz svaki grad. Ako je krivo: redci tablice nisu iz iste zime, što napomena kaže.
- **Naslov stranice grada je nalaz bez padeža** („Kutina: zimi 2024/25 medijan PM2.5 bio je 38,2 µg/m³”), a
  popis gradova stoji iza dvotočke, jer bi iza prijedloga trebali padeži („za Budimpeštu”).
- **Bez natpisa „nema medijana” ispod stupca nepotpune zime:** na mobitelu je virio 20 px izvan ekrana; zvjezdica i
  napomena ispod grafikona kažu isto.
- **Popravljeno čitanjem pravih stranica:** dvostruka točka iza hrvatskog datuma („2025..”); test sada to hvata
  na svim stranicama.

**Uz to, na zahtjev vlasnika (2026-12-21, „da, dodaj retke s razdobljem”):** u kartici „Zime” ispod „Kroz godinu”
piše da svaki mjesec zbraja iste mjesece svih validiranih godina i da se ne mijenja s datumom, a ispod „Najgori
tjedan” da je to najgori tjedan cijelog niza, ne nedavni, s prikazanim razdobljem. Test u `AirWinters.test.tsx`.

**Popravak u #199:** stranica „Zrak” u aplikaciji više ne kaže „Stranica je u izradi i vidi se samo u pregledu”.

### Zrak: gradovi po zemljama, vjetar pod „Sada”, mreža svih zima (PLAN 2026-12-21, vlasnik: „možda bi bilo dobro da gradovi budu po državama”, „zašto ne dodamo vjetar pod sada”, „usporedbe za sve godine”; „da, može, radi”) — ODOBRENO 2026-12-21 („radi sve prema prijedlozima, idemo redom”); korak 1 NAPRAVLJEN

**Cilj:** s 22 grada kartica zraka mora ostati pregledna; vjetar zadnjih dana vidi se uz onečišćenje; svi gradovi
i sve zime vide se odjednom.

Sve tri promjene idu na granu objave (naslonjene na `feat/z5-air-pages`), svaka kao zaseban PR.

**Korak 1 — gradovi po zemljama (odabrano: skupine, Hrvatska otvorena)**
- Novi `web/src/air/cityGroups.ts`: čista funkcija koja gradove iz `now.json` razvrsta po zemlji. Hrvatska je prva,
  ostale zemlje po abecedi jezika čitatelja, a gradovi unutar zemlje po abecedi. Zemlja izvan popisa ne ruši ništa,
  ide na kraj pod svojom oznakom.
- `AirBar`: skupina po zemlji kao `<details>` (radi tipkovnicom i bez skripte). Hrvatska je otvorena, kao i
  zemlja izabranog grada. Uz ime sklopljene zemlje stoje obojene točke njezinih gradova, s tekstom za čitače
  ekrana („Bosna i Hercegovina: 3 grada, najlošiji razred Loše”).
- Klik na točku grada na karti otvara njegovu zemlju. Boja nikad nije jedini znak: razred piše riječju uz grad.
- Isti raspored na stranici „Zrak” (izbor grada), iz iste funkcije. Izbornik „usporedi s” dobiva `<optgroup>` po
  zemlji.
- Fusnota o Kosovu ostaje gdje je (uz grad na Kosovu).
- Testovi: redoslijed zemalja i gradova na oba jezika; otvorena Hrvatska; izbor grada otvara zemlju; sažetak
  sklopljene zemlje; e2e snimka na mobitelu (visina kartice prije i poslije).

**Korak 2 — vjetar pod „Sada”**
- Treći mali grafikon u `CityNow` (`AirBar.tsx`): satna brzina vjetra u zadnjih 7 dana, iz `weather.wind` koji je
  već u `now.json`. Nema novog dohvata ni novih poziva.
- Jedna os po grafikonu, kao i dosad (nikad dvije ljestvice na jednom). Ista vremenska os kao grafikon
  onečišćenja, da se zatišje i loš zrak čitaju jedno ispod drugog.
- Napomena ostaje: vjetar je model (NOAA GFS preko Open-Meteo), ne mjerenje na postaji; podudaranje nije uzrok.
- Testovi: grafikon postoji s opisom za čitače ekrana, vrijednosti jednake `weather.wind`, sat bez podatka je
  praznina, ne nula.

**Korak 3 — mreža „Svi gradovi, sve zime”**
- Redci: gradovi po zemljama (ista funkcija kao korak 1). Stupci: zime od prve izmjerene do zadnje. Ćelija:
  medijan PM2.5 te zime kao broj, obojena istim stupnjevima kao postojeće mreže (`air/steps.ts`). Nepotpuna zima
  nosi „*” i nije obojena; zima bez mjerenja je prazna.
- Zemlja je samo naslov skupine: prosjeka po državi nema, jer jedna mjerna točka nije prosjek grada, a 1–7 točaka
  nije prosjek države. Mreža nije ljestvica.
- Po zimama, ne po kalendarskim godinama: godišnji prosjeci tražili bi dodatak u pipelineu i izvan su opsega.
- Podaci: aplikacija dohvaća `patterns.json` svih gradova tek kad se mreža otvori (22 datoteke po ~13 kB).
  Statična `/zrak/` ih već ima (`site.air`), pa ista čista funkcija daje obje tablice.
- Mjesto: nova kartica na stranici „Zrak” i odjeljak na `/zrak/`; tablica s pravim zaglavljima redaka i stupaca,
  vodoravno pomična na mobitelu, s preuzimanjem CSV-a kao ostale kartice.
- Alternativa (odbačena): jedna datoteka `air/winters.json` iz pipelinea. Brže se učita, ali je novi objavljeni
  dokument i novi korak u `air-update` za podatke koji već postoje; uvodi se ako se 22 dohvata pokažu sporima.
- Testovi: brojke ćelija jednake `patterns.json`; nepotpuna zima i praznina; redoslijed; CSV; grad bez datoteke
  izostaje iz mreže uz napomenu, a ostali ostaju.

**Rizici:**
- Sklopljene zemlje skrivaju gradove: zato točke uz ime zemlje i otvorena zemlja izabranog grada.
- Mreža 22 × 14 na mobitelu: prvi stupac (grad) ostaje prikovan dok se zime pomiču; provjera snimkom.
- Boje stupnjeva moraju se razlikovati i bez boje: broj u svakoj ćeliji.

**Provjera:** tsc, eslint, puni vitest, prettier, CI e2e; snimke računalo i mobitel, HR i EN, svijetla i tamna
tema; brojke jedne zemlje neovisno izračunate iz `patterns.json`.

**Korak 1, provedba (2026-12-21, grana `feat/air-city-groups`):**
- [x] `air/cityGroups.ts` (`cityGroups`, `worstBand`, `HOME_COUNTRY`), 3 testa.
- [x] `AirBar`: zemlja je gumb s `aria-expanded`; Hrvatska otvorena, zemlja izabranog grada se otvori jednom (može se
  opet sklopiti). Sklopljena zemlja: ime, broj gradova, točke u bojama i skriveni tekst „Najlošiji razred: …”.
- [x] Stranica „Zrak”: gradovi po zemljama, izbornik „Usporedi s” s `<optgroup>`.
- [x] Snimke nad objavljenim podacima, računalo i mobitel, bez grešaka u konzoli.

**Odluke tijekom provedbe:**
- **Gumb s `aria-expanded` umjesto `<details>`:** stanje otvorenosti vodi React (izbor grada na karti otvara zemlju),
  a `<details>` bi se tukao s tim. Ako je krivo: ništa za čitatelja, isto se ponaša tipkovnicom.
- **Sklopljene zemlje su pločice u redu, ne redak po zemlji:** izmjereno, kartica je pala s 647 na 479 px na
  računalu i s 1102 na 802 px na mobitelu.
- **Na mobitelu uz grad nema sata mjerenja:** piše u kartici grada kad se otvori; ovdje je svaki grad zbog njega
  bio u svom retku.
- **Na stranici „Zrak” sve su zemlje otvorene, u tekućem redu:** stranica ima mjesta, a redak po zemlji gurnuo je
  prvu karticu ispod ekrana (9 redaka prema 2).
- **Otvoreno:** izbor grada na stranici „Zrak” na mobitelu je visok 458 px (22 gumba); padajući izbornik ondje
  bio bi kraći. Nije dirano, čeka mišljenje vlasnika.

**Dodano na popis (vlasnik, 2026-12-21: „jesmo li radili i vođene priče za zrak?”):** vođena priča za zrak nije
napravljena (u Z3b zapisana kao „nakon Z5”); dolazi na red nakon ovog plana i plana „Dijeljenje za novinare”.

**Korak 2, provedba (2026-12-21, grana `feat/air-wind-now`):**
- [x] Treći grafikon u kartici „Sada”: satna brzina vjetra u zadnjih 7 dana (`weather.wind` iz `now.json`), na
  istim satima kao onečišćenje i granični sloj. Bez novog dohvata.
- [x] Napomena o vremenu dobila je „Podudaranje nije uzrok.” Tvrdnja o tome što vjetar radi nije dodana, jer za
  nju nema provjerenog izvora.
- [x] Testovi: grafikon s opisom i vrijednostima, sat bez podatka je praznina. Snimke na računalu i mobitelu.
- **Uočeno, nije dirano:** os grafikona onečišćenja počinje na −50 µg/m³ iako koncentracija ne može biti
  negativna; test „Zime u kartici” (`AirBar.test.tsx`) padne kad je računalo opterećeno (čeka lijeni uvoz 1 s).

**Korak 3, provedba (2026-12-21, grana `feat/air-winter-grid`):**
- [x] `air/winterGrid.ts`: `winterGrid` (zime od prve do zadnje bez preskakanja, gradovi po zemljama, ćelija je
  medijan iz `patterns.json`, nepotpuna zima označena, zima bez mjerenja `null`) i `winterGridTable` (CSV: jedan
  redak po gradu i zimi, sa stupcem „Nepotpuna zima”). 5 testova.
- [x] Stranica „Zrak”: kartica „Svi gradovi, sve zime” ispod kartica grada. Datoteke ostalih gradova dohvaćaju se
  tek na gumb „Prikaži sve gradove i zime” (izmjereno: 3,5–3,9 s za 22 grada). Grad bez datoteke naveden je ispod
  mreže. Ćelije u bojama postojećih stupnjeva (`air/steps.ts`), nepotpuna zima bez boje, uz legendu i napomenu.
- [x] `/zrak/`: ista mreža kao obična tablica (brojevi, „*”, prazno), bez boja.
- [x] Snimke nad objavljenim podacima: 22 retka, 14 zima (2012/13–2025/26), računalo i mobitel, bez grešaka.

**Odluke tijekom provedbe:**
- **CSV je u dugom obliku** (zemlja, grad, zima, medijan, dani, nepotpuna): u širokom obliku zvjezdica uz broj
  pokvarila bi stupac brojeva.
- **Mreža se na uskom ekranu otvara na najnovijim zimama:** najstariji stupci su većinom prazni.
- **Na `/zrak/` zemlja je stupac, ne naslov skupine,** i nema boja: obična tablica kakvu čitaju tražilice i
  Markdown kopija stranice.
- **Zaglavlja stupaca su „24/25”,** s punom zimom za čitače ekrana; puno ime ne stane u 44 px.
- **Uočeno:** 3,5 s za 22 dohvata je sporo; ako zasmeta, uvodi se zbirna datoteka iz pipelinea (alternativa iz
  plana).

### Zrak: satni prikaz je neujednačen — transparentnost i drugi izvori (2026-12-21, vlasnik: „negdje imamo pm10, negdje pm2.5 … neki gradovi nemaju mjerenja”; „treba vidjeti gdje možemo dobiti potpune podatke, može i više izvora, da napravimo ovo baš transparentnim i dobrim”)

**Stanje (`air/now.json`, 21. 12. 2026.):** od 22 grada sedam ima PM2.5, PM10 i NO2 (Ljubljana, Maribor, Beč, Graz,
Klagenfurt, Budimpešta, Udine); Kutina i Koprivnica samo PM2.5; Zagreb i Trst PM10 i NO2 bez PM2.5; Slavonski
Brod samo NO2; deset gradova nema nijedan satni niz (Split, Rijeka, Osijek, Beograd, Sarajevo, Tuzla, Zenica,
Priština, Prizren, Korča). Validirane zime (dnevni PM2.5) ima svih 22.

**Korak A, transparentnost (grana `feat/air-now-clarity`) — NAPRAVLJENO:**
- [x] `cityNow` daje `by` (tvar koja je odredila boju) i `hourly` (grad ima satne nizove); `airOverlay` nosi
  `hourly`. Testovi u `air.test.ts`.
- [x] Kartica: uz grad piše „Loše (NO₂)”; grad bez satnih nizova ima isprekidani krug i „Bez satnih mjerenja”
  (ne „Nema svježeg mjerenja”, što znači da mjerenje kasni); njegova kartica se otvara na „Zime”, a „Sada” je
  onemogućeno uz objašnjenje. Ispod popisa rečenica da gradovi ne mjere iste tvari.
- [x] Karta: takav grad je prsten bez ispune (`circle-opacity`), i dalje se može kliknuti.

**ODLUKA 2026-12-21 (vlasnik: „Može”): `iszz.azo.hr` se smije koristiti kao drugi izvor mjerenja, uz navođenje
izvora.** Zamjenjuje ranije pravilo „ne koristiti iszz.azo.hr jer nema uvjete korištenja”. Temelj: stranica
„Servisi” sama kaže „Podaci se mogu automatski preuzimati iz aplikacije korištenjem RESTful servisa u XML ili JSON
obliku”, servis je javan, bez prijave, s uputom (`doc/servis_uputa.pdf`, pročitana 21. 12.). O daljnjem
objavljivanju stranica i uputa ne kažu ništa; to je procjena, ne pročitana dozvola. Uvjeti koje si sami
postavljamo: izvor uz svaki niz, napomena da su satni podaci nevalidirani (stranica: „nisu službeni podaci
ispitnih laboratorija”), jedan poziv po postaji na sat, prekidač za gašenje, i obavijest Ministarstvu (šalje
vlasnik).

**Izviđanje izvora (21. 12. 2026.):**
- **iszz.azo.hr, RESTful servis:** `…/iskzl/rs/podatak/export/json?postaja=&polutant=&tipPodatka=0&vrijemeOd=&vrijemeDo=`
  (datumi `dd.MM.yyyy`). Postaje s popisa: 155–157 ZAGREB-1/2/3, 159 RIJEKA-2, 160 OSIJEK-1, 161 KUTINA-1,
  165 SLAVONSKI BROD-1, 168 Split-1. Tvari: 1 NO2, 5 PM10, 28 PM2.5, 31 O3. Proba: KUTINA-1 PM2.5 i ZAGREB-1 PM10
  vraćaju 16 satnih vrijednosti za tekući dan; vrijeme je u milisekundama epohe. Koja postaja mjeri koju tvar
  treba utvrditi po postaji (Split-1 PM10 vratio je prazno).
- **data.gov.hr „Geoportal Kvaliteta zraka”** (Otvorena dozvola): samo popis zagrebačkih postaja, bez mjerenja.
- **OpenAQ (ključ vlasnika, čita se iz datoteke izvan repozitorija):** u krugu 15 km referentne postaje dolaze
  uglavnom preko EEA-e i stare su 31 dan i više. Jedina svježa referentna: Sarajevo, postaja veleposlanstva SAD-a
  (AirNow, „US Public Domain”), PM2.5 po satu. Jeftini senzori AirGradient (CC BY 4.0) s PM2.5 u zadnjih sat
  vremena: Beograd 4, Zagreb 9, Osijek 1 (Tenja), Rijeka 1 (Kostrena), Priština 1. Tuzla, Zenica, Prizren, Korča
  i Split nemaju ništa svježe.
- **Copernicus CAMS preko Open-Metea** (CC BY 4.0, 11 km, model): satni PM2.5 za svaku točku. Usporedba s
  izmjerenim PM2.5 kroz 7 dana u devet gradova: omjer medijana model/mjerenje od 0,72 (Koprivnica) do 2,09
  (Ljubljana); Graz 1,09, Klagenfurt 1,02. Pogađa red veličine, u pojedinom gradu griješi i dvostruko: samo kao
  jasno označena procjena, nikad u boji mjerenja.
- **Nacionalne stranice (RS, BA, XK, AL):** uvjeti nisu nađeni; Srbija na portalu otvorenih podataka ima
  validirane dnevne podatke; Kosovo i Albanija nisu provjereni.

**Prijedlog za korak B (čeka plan i odobrenje):** drugi izvor u pipelineu (`air/iszz.py`) za hrvatske gradove;
Sarajevo iz postaje veleposlanstva preko OpenAQ-a; za ostale gradove ili ostaje „Bez satnih mjerenja” ili model
kao označena procjena. Jeftini senzori su zasebna odluka (drugačija klasa mjerenja).

### Zrak, korak B — drugi izvori satnih mjerenja: iszz.azo.hr i Sarajevo preko OpenAQ-a (PLAN 2026-12-21, vlasnik: „može, radi”) — ODOBRENO 2026-12-21 („imamo dozvolu, imamo api i ok je opis”; „ne moraš me ništa sad pitati, samo radi”); korak 1 NAPRAVLJEN

**Cilj:** hrvatski gradovi dobivaju potpune satne podatke iz službenog servisa `iszz.azo.hr`, Sarajevo satni PM2.5
s postaje veleposlanstva SAD-a, a uz svaki niz piše odakle je. Zime (validirani dnevni PM2.5 iz EEA-e) se ne diraju.

**Dodatno izviđanje (21. 12., servis `iszz`, tekući dan):**
- ZAGREB-1/2/3, RIJEKA-2, KUTINA-1, SLAVONSKI BROD-1: NO2, PM10 i PM2.5, po 17 satnih vrijednosti do 16:00 UTC.
- OSIJEK-1: NO2 i PM10, bez PM2.5 (postoji zasebna postaja „OSIJEK - PPI PM2,5”, id 300; provjeriti).
- Split-1: ne vraća ništa ni za jednu tvar. Split zasad ostaje bez satnih mjerenja; u provedbi provjeriti
  postoji li druga splitska postaja.
- **Postaje nisu iste kao EEA-ine:** KUTINA-1 PM2.5 (iszz) i EEA-ina točka SPO 1011 imaju sličan tijek, ali
  različite brojke u svakom satu (npr. 06:00 UTC: 13,4 prema 5,6). EEA-in niz dolazi s postaje „PPI PM2,5”, a
  KUTINA-1 je postaja državne mreže. Nizovi se zato ne spajaju, nego stoje jedan uz drugi, svaki sa svojim imenom.

**Pristup:**
- **Pravilo popunjavanja:** EEA ostaje prvi izvor. Drugi izvor daje samo tvari koje grad u EEA-inu satnom toku
  nema. Zagreb tako dobiva PM2.5; Slavonski Brod PM10 i PM2.5; Kutina NO2 i PM10; Rijeka sve tri; Osijek NO2 i
  PM10. Jedna postaja po gradu (popis u kodu, s imenom i identifikatorom), da grafikon ne dobije desetak linija.
  - Odbačeno: uzeti sve s `iszz` i izbaciti EEA za Hrvatsku. Izgubili bismo vezu sa zimama, koje su iz EEA-e.
  - Odbačeno: prikazati sve postaje oba izvora. Zagreb bi imao 12 linija.
- **Pipeline:** novi `air/iszz.py` (dohvat po postaji i tvari za prozor od 7 dana, pydantic provjera odgovora,
  vrijeme iz milisekundi epohe) i `air/openaq.py` (Sarajevo, jedna lokacija, sati PM2.5). `air/now.py` ih zove
  nakon EEA-e. **Svaki izvor pada zasebno i glasno:** ako `iszz` ili OpenAQ ne odgovore, objavljuje se ono što
  je EEA dala, a u izvještaju runa piše koji izvor nije uspio. Neispravan odgovor ne ulazi u datoteku.
- **Sat mjerenja:** `iszz` daje jedno vrijeme po vrijednosti, bez riječi je li početak ili kraj sata. Utvrđuje se
  u provedbi usporedbom s EEA-inim nizom iste postaje i tvari (Zagreb NO2), prije nego što išta uđe u datoteku;
  nalaz se upisuje ovdje. Ako se ne može utvrditi, izvor se ne uvodi.
- **`air/now.json`:** svaki niz dobiva `source` (`eea`, `iszz`, `openaq`) i `station` (ime postaje). Stare
  datoteke bez tih polja čitaju se kao `eea`. Popis `sources` dobiva unos za svaki korišteni izvor.
- **Web:** u tablici mjernih točaka stupac „Izvor”; uz grad i dalje piše tvar koja je odredila boju; napomena o
  nevalidiranim podacima imenuje oba izvora; u izvorima na karti i na „O karti” novi unosi dok je sloj uključen.
- **Pozivi:** oko 14 poziva `iszz` na sat (jedna postaja po gradu, tvari koje nedostaju), slijedno, s razmakom;
  jedan poziv OpenAQ-a na sat. Ključ OpenAQ-a je tajna repozitorija (`OPENAQ_API_KEY`), koju upisuje vlasnik;
  bez nje se Sarajevo preskače uz zapis u dnevniku, run ne pada.
- **Prekidač:** varijabla repozitorija `AIR_EXTRA_SOURCES` (zadano `iszz,openaq`); prazna gasi oba izvora bez
  novog koda.

**Odluke vlasnika (21. 12., „može, radi”):** Sarajevo s postaje veleposlanstva SAD-a: da. Jeftini senzori
(Beograd, Priština): zasad ne. Model za gradove bez mjerenja: ne, ostaje „Bez satnih mjerenja”.

**Koraci (svaki zaseban PR, na lancu zraka):**
1. `iszz.py` s testovima na spremljenim odgovorima servisa; utvrđivanje sata; `now.json` s `source` i `station`;
   web čita i prikazuje izvor. Bez OpenAQ-a.
2. `openaq.py` za Sarajevo, tajna, atribucija prema poljima licence koje daje OpenAQ.
3. Atribucija na karti i „O karti”, `infra/README.md` (prekidač, tajna), ručni `air-hourly` uz odobrenje vlasnika
   i provjera na previewu.

**Rizici:**
- Servis `iszz` nema objavljene uvjete objave: uz odluku vlasnika ide obavijest Ministarstvu (tekst niže) i
  prekidač za gašenje.
- Dva izvora u jednom gradu mogu se razlikovati (Kutina): zato ime postaje i izvor uz svaki niz, bez spajanja.
- Servis može biti spor ili nedostupan: vremensko ograničenje po pozivu, EEA dio se svejedno objavljuje.
- Postaja veleposlanstva nije dio državne mreže BiH: piše se čija je.

**Provjera:** pipeline `ruff check .`, `ruff format --check .`, `mypy src tests scripts`, pytest; web tsc, eslint,
puni vitest, prettier; CI e2e; nakon ručnog runa brojke jednog grada usporediti s onima na `iszz.azo.hr`.

**Obavijest Ministarstvu (šalje vlasnik; nacrt):**
> Poštovani, na nekomercijalnoj karti gridatlas.eu prikazujemo satne podatke o kvaliteti zraka za hrvatske gradove,
> preuzete Vašim RESTful servisom (iszz.azo.hr/iskzl, „Servisi”), jednom na sat po postaji. Uz svaki podatak
> navodimo izvor („Kvaliteta zraka u Republici Hrvatskoj, iszz.azo.hr”) i napomenu da podaci u realnom vremenu
> nisu službeni podaci ispitnih laboratorija. Ako za takvu upotrebu postoje uvjeti ili želite drugačije navođenje
> izvora, molimo javite nam pa ćemo se prilagoditi. S poštovanjem, …

**Korak B-1, provedba (2026-12-21, grana `feat/air-iszz`):**
- **Sat mjerenja utvrđen:** vrijeme u servisu je **kraj** sata. Uz pomak od jednog sata vrijednosti su jednake
  EEA-inima na desetinku: ZAGREB-1 NO2 = SPO 402 (15 od 15 sati), ZAGREB-3 NO2 = SPO 412 (15 od 15), ZAGREB-3 PM10 =
  SPO 1077 (8 od 8). To potvrđuje i da su ZAGREB-1 i ZAGREB-3 postaje koje EEA već prikazuje.
- [x] `pipeline/src/energymap/air/iszz.py`: `STATIONS` (Zagreb ZAGREB-3, Slavonski Brod SLAVONSKI BROD-1, Rijeka
  RIJEKA-2, Osijek OSIJEK-1, Kutina KUTINA-1), `read_rows` (pydantic; druga jedinica, vrijeme izvan punog sata ili
  vrijednost koja nije broj odbijaju cijeli odgovor), `fill` (samo tvari koje grad nema, jedan poziv po tvari, s
  razmakom). 5 testova na spremljenom odgovoru servisa.
- [x] `air/now.py`: `extra_sources` (varijabla `AIR_EXTRA_SOURCES`), `measured`, `fill_gaps` (izvor pada zasebno:
  greška u dnevniku i u izvještaju runa, EEA dio se objavljuje), niz nosi `source` i `station`, popis `sources`
  dobiva `iszz` samo kad je nešto njegovo u datoteci. 5 novih testova.
- [x] `air-hourly.yml` prosljeđuje `AIR_EXTRA_SOURCES`; `infra/README.md`.
- [x] Web: shema čita `source` i `station` (stara datoteka je cijela `eea`; nepoznat izvor je pokvarena datoteka);
  u tablici „SPO 402 · EEA” i „ZAGREB-3 · iszz.azo.hr”; grafikon imenuje postaju; napomena imenuje oba izvora.
  Ključ retka tablice je točka i tvar (jedna postaja drugog izvora daje više tvari).
- [x] **Pravi lokalni dohvat (bez objave), 293 s:** 11 nizova iz servisa, nijedna greška. Zagreb dobio PM2.5;
  Slavonski Brod PM10 i PM2.5; Rijeka NO2, PM10 i PM2.5; Osijek NO2 i PM10; Kutina NO2 i PM10; Split ništa.
  Servis je svježiji od EEA-e (167 od 168 sati prozora).

**Odluke tijekom provedbe:**
- **`AIR_EXTRA_SOURCES` prazno znači „svi izvori”, a `none` ih gasi** (plan je rekao „prazna gasi”): nepostavljena
  varijabla u workflowu se čita kao prazna, pa bi „prazno = ugašeno” značilo da su izvori ugašeni dok ih netko
  ne upiše. Ako je krivo: gašenje traži riječ `none` umjesto brisanja varijable.
- **Zagreb uzima ZAGREB-3,** postaju s koje dolazi i EEA-in PM10 za grad, da PM2.5 i PM10 budu s istog mjesta.

**Korak B-2, provedba (2026-12-21, grana `feat/air-openaq`):**
- [x] `pipeline/src/energymap/air/openaq.py`: Sarajevo, senzor 5077681 (lokacija 9598, AirNow, „US Public
  Domain”), sati PM2.5 za prozor od 7 dana u jednom pozivu. Sat bez vrijednosti, označen sat i vrijednost ispod
  nule su praznina; druga tvar, druga jedinica ili razdoblje koje nije cijeli sat odbijaju cijeli odgovor.
  4 testa na spremljenom odgovoru.
- [x] `air/now.py`: `origin` (izvor i postaja po mjernoj točki), `fill_from_openaq`; bez ključa se grad preskače
  uz upozorenje u dnevniku i redak u izvještaju („openaq: no OPENAQ_API_KEY”), run ne pada. 2 nova testa.
- [x] `air-hourly.yml` čita tajnu `OPENAQ_API_KEY`; `infra/README.md`. **Tajnu upisuje vlasnik** (Settings →
  Secrets and variables → Actions); ključ je dosad samo u datoteci izvan repozitorija.
- [x] Web: izvor `openaq`, u tablici „Sarajevo (AirNow) · OpenAQ”; napomena kaže da je postaja izvan državne
  mreže BiH.
- [x] **Pravi dohvat s ključem vlasnika:** 151 sat PM2.5 u 7 dana, zadnji sat 10,0 µg/m³, najviši u tjednu 183.
  Model CAMS za isto mjesto dao je najviše 18,5: potvrda odluke da model ne zamjenjuje mjerenje.
- **Nađeno pravim dohvatom:** OpenAQ za sat bez mjerenja vraća `value: null`; spremljeni primjer od šest sati to
  nije imao, pa je prvi pravi poziv bio odbijen. Čitač i test dopunjeni.
- **Naziv postaje:** OpenAQ vlasnika navodi kao „Unknown Governmental Organization”, a davatelja kao AirNow. Zato
  piše „Sarajevo (AirNow)”, bez tvrdnje čija je postaja, dok se to ne pročita na izvoru.

**Korak B-3, provedba (2026-12-21, grana `feat/air-source-credits`):**
- [x] Izvori na karti: `iszz` i `openaq` kao `DataSource`, s tekstom na oba jezika. Navode se dok je sloj zraka
  uključen **i** samo ako učitana datoteka stvarno nosi njihov niz (`airExtraSources`), pa ugašen izvor nije
  naveden. „O karti” navodi sve izvore koje sloj može donijeti (`OVERLAY_SOURCES`).
- [ ] Ručni `air-hourly` s novim izvorima i provjera na previewu: **čeka spajanje pipeline dijela na main i
  odobrenje vlasnika** (ručni runovi i spajanja idu samo na izričit zahtjev). Do tada `air/now.json` na R2 nema
  nove nizove, pa ih preview adrese još ne pokazuju.
- [ ] Tajna `OPENAQ_API_KEY` u postavkama repozitorija (vlasnik).

**Pitanje vlasnika (21. 12.): „Možemo prikazati 10 najvećih gradova u Hrvatskoj?”** Od deset najvećih imamo pet
(Zagreb, Split, Rijeka, Osijek, Slavonski Brod). Servis `iszz` u uputi iz 2016. ima postaje i za Veliku Goricu
(121), Karlovac (KARLOVAC-1, 278) i Pulu (PULA FIŽELA, 286); Zadar i Varaždin u tom popisu nisu nađeni (popis je
star, treba pogledati današnji). Prepreka nije servis nego pravilo popisa gradova: grad danas ulazi samo uz tri
cijele zime validiranog PM2.5 iz EEA-e, jer sve stranice zraka računaju na zime. Grad „samo sa satnim prikazom”
traži da popis gradova razlikuje te dvije vrste. Ide kao zaseban korak B-4, nakon B-2 i B-3.

**Nakon zraka (vlasnik, 21. 12.):** pogledati što se može poboljšati oko geotermalne energije.

## Geotermalna energija: pregled što se može poboljšati (2026-12-21, vlasnik: „pogledaj možemo li što poboljšati”)

Pregledano: živa stranica `/geotermalna-energija/`, objavljeni `geothermal/current.json` (19 lokacija, popis
provjeren 8. 12. 2026.), `overrides/geothermal.yaml`, `seo/geothermal.ts`. Traka na karti nije gledana u pregledniku.
**Stavke 1–5 odobrene i napravljene (#215); 6–9 čekaju izvore i odluku vlasnika.**

Greške (mali PR, bez novih podataka): **NAPRAVLJENO 2026-12-22, PR #215** (vlasnik: „da”). Stavka 4: svaka domena
jednom, s numeriranom poveznicom po stranici; stavka 5: „snaga nije objavljena”, kao u traci na karti.
1. Temperature s decimalnom točkom u hrvatskom tekstu: „≈ 84.3 °C”, „≈ 100.5 °C”, „≈ 70.6 °C”, „≈ 79.5 °C”
   (`seo/geothermal.ts`, redak s `site.temperatureC`, bez `formatNumber`).
2. Toplinska snaga iz podatka se ne ispisuje: Velika Gorica 7,6 MW, Osijek 5 MW, Bjelovar 6 MW, Križevci 3 MW
   stoje samo u bilješci ili nigdje.
3. Ime ponovljeno kao mjesto: „Velika Gorica (Velika Gorica)”, „Lipik (Lipik)”.
4. „Izvori” nabrajaju samo domene, pa ista piše više puta (azu.hr 7 puta, tportal.hr, thinkgeoenergy.com):
   grupirati po domeni ili imenovati članak.
5. U tablici elektrana izvan Hrvatske: „Slovenija: nije objavljena”, bez objašnjenja o kojem je objektu riječ.

Sadržaj (traži izvore, pa plan):
6. Četiri lokalna projekta bez ijedne rečenice (Lipik, Kutina, Slavonski Brod, Dugo Selo).
7. „U pogonu” ima samo Topusko, a Eurostat za Hrvatsku vodi 48 GWh izravno korištene topline u 2024.: popis
   očito ne pokriva ono što već radi (toplice, staklenici, grijanje). Dopuniti samo uz javni izvor po lokaciji.
8. Statistika ima godine po zemlji, a stranica pokazuje samo 2024.: grafikon kroz godine (struja i toplina).
9. Nema slike za dijeljenje ni vođene priče za geotermalnu (ima tablicu za CSV).

## Dijeljenje za novinare: kartica u „Slikama za dijeljenje” i modernije „Usporedbe” (PLAN 2026-12-21, vlasnik: „slike za dijeljenje … Hrvatska energetika u brojkama … trebalo bi i u usporedbama”, „radi sve prema prijedlozima”) — ODOBRENO 2026-12-21 („da, radi”: usporedbe jedna ispod druge, ostale zemlje samo struja); korak 1 NAPRAVLJEN

**Cilj:** novinar na jednom mjestu dobiva nalaz (rečenicu s brojkom i izvorom), sliku koja ga nosi i gotov citat.
Ne ovisi o zraku: ide na main.

**Stanje danas:**
- Kartica „Hrvatska energetika u brojkama” (`seo/shareCard.ts`, 6 pločica: godina do sada prema istim mjesecima
  lani) postoji samo kao slika na stranici mjesečnog izvještaja (`/izvjestaji/<mjesec>/kartica.png`). Prozor
  „Slike za dijeljenje” (`DayCardDialog`) je ne nudi.
- „Usporedbe” (`reports/CompareView.tsx`) imaju tri kartice jednu ispod druge, s općim naslovima i bez nalaza.
  Grafikon slaže do 11 izvora, a os miješa GWh i TWh. Dijeljenje (poveznica, PNG, CSV, citat) je iza gumba
  „Podijeli”; slika je snimka grafikona s naslovom i izvorom.
- Ugradnja u tuđe stranice je dopuštena (`frame-ancestors *`) i postoji za kartice „Proizvodnje kroz vrijeme”
  (`embed=1`), ali ne za „Usporedbe”.

**Nacrt 1 — kartica u „Slikama za dijeljenje”:**
```
┌ Slike za dijeljenje ────────────────────────────────────┐
│ Što je na slici: [Hrvatska energetika u brojkama ▾]      │
│ Mjesec:          [studeni 2026. ▾]                       │
│ ┌──────────────────────────────────────────────────────┐ │
│ │  (ista slika kao na izvještaju, 1200 × 630)          │ │
│ └──────────────────────────────────────────────────────┘ │
│ Proizvodnja 11,70 TWh (+4,1 %) · Obnovljivi 65,2 % …     │
│ [Spremi sliku] [Kopiraj tekst] [Citiraj] [Izvještaj →]   │
└──────────────────────────────────────────────────────────┘
```
**Nacrt 2 — kartica usporedbe:**
```
┌ Studeni 2026. prema studenom 2025. · Hrvatska ───────────┐
│ Hrvatska je u studenom 2026. proizvela 1,36 TWh struje,  │
│ 17 % više nego u studenom 2025. Obnovljivi: 65 % (lani   │
│ 58 %).                              [Kopiraj rečenicu]   │
│ ┌ Proizvodnja ┐ ┌ Obnovljivi ┐ ┌ CO₂ (izračun) ┐         │
│ │  +17,0 %    │ │ +7 p. b.   │ │  −12 %        │         │
│ │ 1,16→1,36   │ │ 58 → 65 %  │ │ 142→125 g/kWh │         │
│ └─────────────┘ └────────────┘ └───────────────┘         │
│  ▇▇ ▇▇ ▇▇ ▇▇ ▇▇ ▇▇ ▇▇ ▇█   (6 izvora + Ostalo, TWh)      │
│ [Slika] [Citiraj] [CSV] [Poveznica] [Ugradi]             │
│ Izvor: ENTSO-E Transparency Platform · stanje 21. 12.    │
└──────────────────────────────────────────────────────────┘
```

**Koraci (svaki zaseban PR):**
1. **Kartica u prozoru slika.** Nova vrsta `card` u `DayCardDialog` s izborom mjeseca (mjeseci koji imaju
   izvještaj). Prikazuje se **ista PNG datoteka** koju gradi prerender, pa se prozor i izvještaj ne mogu razići.
   Ispod su rečenice kartice (`cardText`), izračunate u aplikaciji iz istih podataka. Gumbi: spremi sliku, kopiraj
   tekst, citiraj, otvori izvještaj. Ako slike nema (mjesec bez brojki, lokalni razvoj), piše to, a ne prazan okvir.
   - Odbačeno: crtati karticu u pregledniku iz SVG-a. Slova bi se razlikovala od objavljene slike, jer SVG u
     slici ne vidi fontove stranice.
2. **Nalaz i pločice u „Usporedbama”.** Čista funkcija `reports/compareFindings.ts`: iz redaka koje stranica već
   ima daje rečenicu i tri pločice (proizvodnja, udio obnovljivih, CO₂) za „mjesec kroz godine” i „godinu prema
   godini”. Pločice dijele model i boje s karticom (`CardTile`, ton dobro/loše/neutralno). Udio se uspoređuje u
   postotnim bodovima, ne u postocima. „Zemlje usporedno” dobivaju rečenicu, bez pločica (više zemalja nema
   „prije i poslije”).
   - Pravila: nepotpuno razdoblje ne ulazi u rečenicu; bez usporednog razdoblja nema promjene, samo brojka;
     hrvatska polovica Krškog ostaje napomena kao i danas.
3. **Slika i vidljivo dijeljenje.** Slika grafikona (`share/chartImage.ts`) dobiva red pločica i nalaz iznad
   grafikona, u dva formata (vodoravno 1200 × 675, kvadrat 1080 × 1080). Gumbi „Slika”, „Citiraj”, „CSV”,
   „Poveznica”, „Ugradi” stoje u redu ispod nalaza umjesto iza „Podijeli”. Citat je gotov tekst („GridAtlas prema
   ENTSO-E, stanje …, poveznica”). „Ugradi” daje `<iframe>` na istu usporedbu s `embed=1`.
4. **Čitljiviji grafikon i izbor.** Šest najvećih izvora i „Ostalo” (tablica i CSV i dalje imaju sve izvore);
   jedna jedinica na osi; izabrano razdoblje istaknuto. Mjesec i godine kao gumbi umjesto padajućih izbornika;
   područje ostaje izbornik (ima ih previše za gumbe).

**Otvoreno za vlasnika:**
- **Tri usporedbe kao tabovi ili jedna ispod druge?** Tabovi skraćuju stranicu, ali skrivaju dvije usporedbe.
  Preporuka: ostaju jedna ispod druge, jer nalaz na vrhu svake ionako skraćuje čitanje, a stare poveznice na
  kartice rade bez promjene.
- **Zemlje osim Hrvatske:** pločice samo za struju (proizvodnja, obnovljivi, CO₂), bez plina i cijene. Kartica
  „Hrvatska energetika u brojkama” ostaje samo za Hrvatsku.

**Rizici:**
- Rečenice iz predložaka u dva jezika: padeži mjeseci („u studenom”) već postoje u izvještajima
  (`seo/grammar.ts`), koriste se isti oblici; svaka rečenica se čita na stvarnim brojkama prije PR-a.
- Slika s pločicama mijenja zajednički crtač slika: postojeće slike ostalih grafikona moraju ostati iste
  (test rasporeda `pictureLayout`).
- Šest izvora + „Ostalo” ne smije sakriti izvor koji je u toj zemlji važan: bira se po veličini u prikazanom
  razdoblju, ne po stalnom popisu.

**Provjera:** tsc, eslint, puni vitest, prettier, CI e2e (`compare.spec.ts` postoji); snimke računalo i mobitel, HR
i EN, svijetla i tamna tema; brojke jedne usporedbe neovisno izračunate iz objavljenih datoteka.

**Korak 1, provedba (2026-12-21, grana `feat/card-in-pictures`):**
- [x] `share/monthCard.ts`: `cardMonths` (mjeseci s izvještajem i brojkama, najnoviji prvi) i `monthCard` (naslov,
  razdoblje, rečenice, adresa slike, ime datoteke, izvještaj), iz istih funkcija kao izvještaj. 4 testa.
- [x] `panels/MonthCardPanel.tsx`, lijeno učitan: izbor mjeseca, slika izvještaja, rečenice, „Preuzmi sliku”,
  „Kopiraj tekst” (naslov, rečenice, redak s izvorom, adresa izvještaja), „Citiraj” (za objavu i APA),
  „Otvori izvještaj”. 6 testova.
- [x] `DayCardDialog`: nova vrsta `card`; bez izbora zemlje (kartica je samo za Hrvatsku); cijene se čitaju tek
  kad se kartica zatraži. Pokvarena datoteka cijena zadržava karticu („nije se učitalo”), ne daje karticu bez
  cijene.
- **Izvan opsega, zapisano:** izravna adresa `?pic=card`. Prozor za svaku sliku iz adrese ima zasebno stanje u
  `App.tsx`; još jedno bi ga zapetljalo, a izvještaj već vodi na svoju karticu. Vraća se ako korak 3 zatreba
  poveznicu na karticu.
- **Provjera slike:** lokalni build nema prerender, pa ondje piše „Slika za ovaj mjesec nije objavljena.”;
  prava slika provjerava se na preview adresi PR-a.

**Korak 2, provedba (2026-12-21, grana `feat/compare-findings`):**
- [x] `reports/compareFindings.ts`: `monthFinding`, `yearsFinding`, `countriesFinding`; 11 testova.
- [x] `CompareView`: iznad grafikona rečenica, gumb „Kopiraj rečenicu” i pločice (proizvodnja, udio obnovljivih,
  CO₂). Boje pločica: zeleno i crveno kartice u tamnoj temi, tamnije nijanse u svijetloj.
- [x] e2e `compare.spec.ts`: nalaz za mjesec čiji je zadnji unos nepotpun govori o zadnjem potpunom.
- [x] Na objavljenim podacima (studeni 2026. prema 2025., Hrvatska): +16,9 %, 1,17 → 1,36 TWh; udio 64,7 → 63,3 %
  (−1,4 p. b.); CO₂ 205 → 203 g/kWh. Jednako tablici ispod grafikona.

**Odluke tijekom provedbe:**
- **Rečenice bez glagola koji se slaže s rodom zemlje** („Hrvatska, studeni 2026.: proizvodnja struje …”), da
  vrijede za svaku zemlju i regiju bez popisa rodova.
- **Promjena koja se zaokruži na nulu nema predznak ni boju.**
- **Kod „godina prema godini” rečenica govori o kasnijoj godini,** kojim god redom bile izabrane.
- **„Zemlje usporedno”: najveći i najmanji udio obnovljivih, te Hrvatska ako nije ni jedno ni drugo;** bez pločica.
- **Slika još ne nosi nalaz ni pločice:** to je korak 3.

**Korak 3, podijeljen na 3a i 3b (odluka 2026-12-21):** kvadratni format i ugradnja traže više nego što je plan
pretpostavio. Grafikon se za sliku crta ponovno u svom obliku (`pictureOfChart`), pa kvadrat traži novi raspored
crtanja; „Usporedbe” nemaju prikaz jedne kartice za `<iframe>` (stranica „Proizvodnja kroz vrijeme” ima `ec`).
Ako je krivo: novinar do 3b nema kvadratnu sliku ni kôd za ugradnju usporedbe; vodoravna slika i poveznica rade.

**Korak 3a, provedba (2026-12-21, grana `feat/compare-share`):**
- [x] `share/chartImage.ts`: slika može nositi nalaz (rečenica iznad grafikona) i red pločica; boja promjene po
  smjeru, zelena i crvena kartice na tamnoj slici, tamnije na svijetloj (`toneColour`, `isDarkColour`).
  `pictureLayout` za slike bez nalaza daje isti raspored kao prije (test).
- [x] `ChartShare`: `layout="row"` stavlja iste mogućnosti u karticu, bez izbornika; `finding` i `tiles` idu u
  sliku. Zadani izgled (izbornik „Podijeli”) nepromijenjen za sve ostale kartice.
- [x] „Usporedbe”: gumbi „Kopiraj poveznicu”, „Spremi sliku (PNG)”, „Preuzmi podatke (CSV)”, „Citiraj” ispod
  nalaza u sve tri kartice.
- [x] Spremljena slika pregledana (studeni, Hrvatska): naslov, nalaz, tri pločice, grafikon, napomena o Krškom,
  izvor i poveznica.

**Korak 3b (otvoreno):** kvadratni format slike (1080 × 1080); ugradnja jedne kartice usporedbe (`embed=1` uz
novi parametar kartice, „Ugradi” u redu gumba).

**Korak 4, čitljiviji grafikon i izbor — PLAN 2026-12-23 (vlasnik: „da, napiši plan za korak 4 usporedbi”) — ODOBRENO 23. 12. („da, odobren plan s tvojim prijedlozima, kreni s PR-om 4a”: godine kao dva reda gumba, na „Zemljama usporedno” istaknuta Hrvatska); 4a i 4b NAPRAVLJENI:**

**Cilj:** čitatelj koji dođe sa stranice `/usporedbe/` na grafikonu odmah vidi što se uspoređuje, a mjesec i
godine mijenja jednim dodirom. Brojke, tablice, CSV, rečenice nalaza i adrese ostaju iste.

**Stanje danas (`reports/CompareView.tsx`, `energy/charts.tsx`):**
- `techsOf` daje grafikonu sve izvore koji imaju ikakvu vrijednost: do 11 boja u stupcu i u legendi.
- Os i oblačić dijele jedan `format` (`i18n.energy`), koji jedinicu bira po veličini svakog broja: na istoj osi
  stoje „500 GWh” i „1,00 TWh”.
- Stupci su jednako istaknuti; rečenica nalaza govori o dva od njih, a grafikon ne pokazuje koja.
- Mjesec (12 stavki) i dvije godine biraju se padajućim izbornicima; „Zemlje usporedno” već imaju gumbe za
  „mjesec / godina”, a razdoblje u izborniku.

**Pristup, dva PR-a:**

*PR 4a: grafikon.*
1. **Šest izvora i „Ostali izvori”.** Čista funkcija `foldSources(series, keep = 6)` u `reports/compare.ts`:
   zadržava šest najvećih, ostale zbraja u jedan niz. Redoslijed po veličini u prikazanom grafikonu: zbroj kroz
   stupce za „mjesec kroz godine” i „godinu prema godini”; za „zemlje usporedno” (udjeli) po **najvećem udjelu u
   bilo kojoj zemlji**, da lignit Kosova ili nuklearke Slovenije ne nestanu jer su u zbroju regije male.
   Tehnologija `other` („Ostalo”) uvijek ide u skupinu, pa na grafikonu postoji samo jedna siva skupina, pod
   imenom „Ostali izvori” (novi ključ `compareOtherSources`), u boji `other`. Ako bi u skupini ostao samo jedan
   izvor, ne presavija se (prikazuje se pod svojim imenom). Oblačić skupine nabraja što je u njoj.
   Tablica i CSV i dalje imaju sve izvore; slika za dijeljenje crta isto što i grafikon.
2. **Jedna jedinica na osi.** `energyScale(maxMwh)` (u `i18n`, uz `energy`) bira MWh, GWh ili TWh po najvišem
   stupcu i daje oznake osi bez jedinice; jedinica stoji jednom, u naslovu osi. `StackedChart` dobiva neobavezni
   `tickFormat` i `axisTitle`; bez njih se ponaša kao danas (ostali grafikoni se ne mijenjaju). Oblačić zadržava
   `i18n.energy`, jer bi mali izvor u TWh glasio „0,00”.
3. **Istaknuto ono o čemu govori nalaz.** `StackedChart` dobiva neobavezni `marked: number[]`: iza tih stupaca
   crta se ista traka koju danas crta dodir (`chosenBand`), a njihove oznake na osi su podebljane. „Mjesec kroz
   godine”: dvije godine iz rečenice nalaza (`monthFinding` ih već bira; izvozi se koje su). „Zemlje usporedno”:
   Hrvatska. „Godina prema godini” ima samo dva stupca, pa nema isticanja. Dodir na stupac radi kao i dosad.

*PR 4b: izbor gumbima.*
4. **Mjesec:** 12 gumba s kratkim imenima (`i18n.months`), skupina `role="group"` s `aria-pressed`, po uzoru na
   postojeću `.segmented`. Na mobitelu dva reda po šest, gumb visok najmanje 40 px.
5. **Godine:** dva označena reda gumba („Godina” i „prema godini”), svaki s po jednim izabranim; pravilo „ista
   godina dvaput: druga se pomiče” ostaje. Redovi se na uskom zaslonu prelamaju.
6. **„Zemlje usporedno”:** za jedinicu „godina” gumbi godina; za „mjesec” ostaje izbornik (mjeseci ima
   devedesetak). Područje ostaje izbornik.
7. Imena polja (`compare-month`, `compare-year`) nestaju s izbornicima: `e2e/compare.spec.ts` red 26
   (`getByRole("combobox").selectOption`) prelazi na gumb (L-146).

**Razmotreno i odbačeno:**
- Presaviti male izvore u postojeću tehnologiju „Ostalo”: isto ime značilo bi jedno na grafikonu, a drugo u
  tablici ispod njega.
- Stalan popis šest izvora: sakrio bi izvor koji je u nekoj zemlji glavni (rizik iz plana gore).
- Oblačić u jedinici osi: gubi male vrijednosti.
- Godine u jednom redu s dva izabrana gumba: nije jasno koju od dvije godine treći dodir zamjenjuje.
- Isticanje bljeđim ostalim stupcima: bljeđi stupac već znači „nepotpuno razdoblje”.

**Datoteke:** `reports/compare.ts` (+ test), `reports/compareFindings.ts` (izvoz godina nalaza),
`reports/CompareView.tsx`, `reports/CompareView.module.css`, `energy/charts.tsx`, `i18n/index.tsx`, `i18n/hr.ts`,
`i18n/en.ts`, `e2e/compare.spec.ts`. Statična stranica `/usporedbe/` se ne mijenja (ima tablice, ne grafikone).

**Rizici:**
- `StackedChart` dijele i drugi prikazi: nova svojstva su neobavezna, a test potvrđuje da je konfiguracija bez
  njih ista kao danas.
- Siva skupina uz obojene izvore: boje šest izvora i sive provjeriti alatom za palete (`dataviz`, svijetla i
  tamna podloga); legenda ostaje, jer ima više od jednog niza.
- 12 gumba na 360 px: mjeriti širinu, bez vodoravnog pomicanja (L-142: provjera vrijedi za računalo i mobitel).
- Slika za dijeljenje nasljeđuje presavijanje: pregledati spremljenu sliku, ne samo zaslon.

**Provjera:** tsc, eslint, prettier (L-144), vitest `src/reports`, `src/energy`, `src/i18n`, `src/share`; CI e2e;
na previewu obje teme, HR i EN, računalo i mobitel: zbroj šest izvora i „Ostalih” jednak je ukupnom u tablici
(studeni, Hrvatska, izračunato i neovisno iz objavljene datoteke); os u jednoj jedinici; stare adrese
(`cm`, `cy`, `cu`, `cp`) otvaraju isti izbor na gumbima; spremljena slika.

**Otvoreno za vlasnika:**
- Godine kao dva reda gumba (prijedlog) ili ostaju dva izbornika, a gumbi samo za mjesec?
- Isticanje Hrvatske na „Zemljama usporedno”: uvijek Hrvatska (prijedlog), ili bez isticanja?

**Korak 4a, provedba (2026-12-23, grana `feat/compare-chart`):**
- [x] `reports/compare.ts`: `foldSources` (šest najvećih, ostali u skupinu; `by: "max"` za udjele; `other` uvijek
  u skupini; skupina od jednog izvora se ne radi; stupac bez ijedne brojke ostaje prazan, ne nula). 4 testa,
  među njima da zbroj svakog stupca ostaje isti.
- [x] `i18n`: `energyScale(maxMwh)` daje jedinicu i oznake bez jedinice; test (TWh, GWh, MWh, nula).
- [x] `energy/charts.tsx`: neobavezni `tickFormat`, `axisTitle`, `marked` na `StackedChart` i `hatched` na nizu.
  `energy/highlight.ts`: `labelWeight` (test).
- [x] `compareFindings.ts`: `monthPair` (dva retka o kojima govori nalaz; `monthFinding` čita iz nje; test).
- [x] `CompareView`: sve tri kartice crtaju `stackOf(foldSources(…))`; „mjesec” i „godine” imaju os u jednoj
  jedinici; „mjesec” ističe dvije godine nalaza, „zemlje” Hrvatsku. Oblačić u dnu nabraja izvore skupine.
- [x] Pregledano u pregledniku na stvarnim podacima (računalo 1366 px i mobitel 390 px): os „TWh”, šest izvora i
  skupina, trake iza 2025. i 2026. i iza Hrvatske, bez prelijevanja i grešaka.
- [ ] CI e2e; preview: svijetla i tamna tema, HR i EN, spremljena slika, zbroj prema tablici.

**Odstupanja od plana (4a):**
- **Skupina „Ostali izvori” je šrafirana.** Na prvoj snimci stajala je siva skupina tik do sivog „Ugljena” i nisu
  se razlikovali. Šrafura ih razlikuje i bez boje (i u legendi); provjera alatom za palete time otpada, jer se
  skupina više ne oslanja na nijansu.
- **Traka istaknutih stupaca je bljeđa (0,08) od trake dodira (0,14),** da dodir na stupac ostane vidljiv.
- **Nema testa „konfiguracija bez novih svojstava ista je kao prije”.** Grafikoni se u jsdomu ne crtaju, a test
  bi tražio lažni Chart.js. Umjesto toga nova svojstva dodaju ključ konfiguraciji samo kad su zadana (uvjetno
  širenje objekta), a ostale prikaze pokriva CI e2e. Ako je krivo: promjena izgleda drugog složenog grafikona
  prošla bi nezapaženo dok je netko ne vidi.
- **Na mobitelu Chart.js preskače svaku drugu oznaku osi** (kao i prije), pa podebljana oznaka jedne od dvije
  istaknute godine može izostati; traka iza stupca ostaje.

**Korak 4b, provedba (2026-12-23, grana `feat/compare-buttons`, na `feat/compare-chart`):**
- [x] `CompareView`: `Choices` (skupina gumba `role="group"` s imenom, izabrani nosi `aria-pressed`). Mjesec: 12
  gumba s kratkim imenom, puno ime je naziv gumba (`aria-label`, `title`). Godine: dva reda („Prva godina”,
  „Druga godina”), pravilo o istoj godini nepromijenjeno. „Zemlje usporedno”: godine gumbima, mjeseci i dalje
  izbornik. Područje nije dirano.
- [x] Stil: gumb najmanje 40 × 44 px; mjeseci su mreža 12 u redu, ispod 720 px 6 u redu.
- [x] `e2e/compare.spec.ts`: pet mjesta prešlo s izbornika na gumbe (L-146); dodano da bez potpunih godina
  nema ni prazne skupine gumba.
- [x] CI e2e na f7bf59d pao na toj novoj provjeri (oba projekta): brojila je skupine imena „Razdoblje”, a tako se
  zove i preklopnik „Mjesec / Godina”. Test sada broji gumbe s godinama, a skupina
  godina zove se „Godina”, da čitač zaslona ne čuje dvije skupine istog imena.
- [x] Pregledano u pregledniku (1366 px i 360 px): dodir na „ožu”, „2023” i „Godina” daje adresu
  `cm=3&cy=2023,2026&cu=year&cp=2025`; novi gumbi visoki 40 px; bez prelijevanja i grešaka.
- [ ] CI e2e; preview: HR i EN, obje teme, stare adrese otvaraju isti izbor.
- Nije dirano: gumbi „Mjesec / Godina” na „Zemljama usporedno” ostaju 32 px (postojeća `.segmented`, dijeli je
  „Proizvodnja kroz vrijeme”); ide uz otvorenu odluku o 40 px na mobitelu.

**Nakon ovoga na popisu:** vođena priča za zrak; SEO i GEO pregled.

**Spojeno na main 2026-12-21/22 (vlasnik: „sve je došlo i licenca, spoji”):** usporedbe #209 i #210; cijeli lanac
zraka kroz #214 (nosi #199, #203–#206, #211–#213, koji su zatvoreni kao spojeni kroz njega). Licencu EEA-inog
skupa podataka potvrdio je vlasnik; ja je nisam pročitao (katalog EEA-e vraćao je 503). Otvoreno: tajna
`OPENAQ_API_KEY` (vlasnik), obavijest Ministarstvu (vlasnik), provjera prvog satnog runa s novim izvorima.

## Zrak nakon objave: nepotpuni satni podaci (2026-12-22, vlasnik: „objavljeno nije sve i ima nepotpunih podataka”)

Provjereno na produkciji 22. 12. u 06:20 UTC (`air/now.json` od 06:13, dnevnik runa 50988060711, karta u pregledniku):
- Objava je prošla: 46 stranica zraka u sitemapu, `/zrak/` i gradovi se otvaraju, karta navodi iszz.azo.hr.
- **Greška 1 (moja, L-147):** iszz.azo.hr odbio je Slavonski Brod, Osijek i Kutinu s 429; stanka je vrijedila samo
  unutar jednoga grada. Popravak: stanka od 2 s prije svakog zahtjeva i jedan ponovni pokušaj nakon 429.
- **Greška 2 (pravilo):** Kutina i Koprivnica pisale su „Nema svježeg mjerenja” jer EEA za njih kasni 8–18 sati,
  a Zagrebu su PM10 i NO2 bili na rubu (8,2 h). iszz je za iste postaje star oko 2 sata, ali se pitao samo za tvar
  koju EEA uopće nema. **Odluka u provedbi (odstupa od plana „samo ono što EEA nema”):** iszz se pita i za tvar
  čiji je zadnji EEA-in sat stariji od 3 sata (`FRESH_HOURS`). Oba niza ostaju u datoteci, svaki sa svojim
  izvorom; boju grada daje svježi. Cijena ako je krivo: u tablici grada dva retka iste tvari s iste postaje
  (EEA stariji, iszz svježiji) i do 15 zahtjeva servisu na sat umjesto 11.
- **Ostaje bez satnih podataka, nema izvora:** Split (postaja servisa ne vraća ništa), Beograd, Tuzla, Zenica,
  Priština, Prizren, Korçë. Sarajevo čeka tajnu `OPENAQ_API_KEY`. Koprivnica: u popisu postaja servisa koji imam
  nije nađena, pa ovisi o EEA-i.
- [x] Nakon spajanja pročitati dnevnik prvog runa i `now.json` (L-147): run 51008038374 (08:12 UTC, commit 85dcea5),
  15 čitanja iz servisa, nijedno odbijeno; na karti Zagreb, Slavonski Brod, Rijeka, Osijek i Kutina sa satom 07:00.

### Split, Osijek PM2.5 i Koprivnica iz iszz.azo.hr (2026-12-22, vlasnik: „da, ispitaj postaju 300 i Koprivnicu”)
- **Popis postaja:** obrazac portala (`rs/podatak/frm/gg`) daje današnji popis, 93 postaje; uputa iz 2016. bila je
  nepotpuna (bez Koprivnice, OSIJEK-2, SPLIT-2 i SPLIT-3).
- **Ispitano pozivima 22. 12. (prozor 7 dana, zadnji sat star oko 2 h):**
  - 300 „OSIJEK-2 PPI PM2,5” i 306 „SPLIT-3 PPI PM2,5”: ništa, ni za jedan tip podatka.
  - 299 OSIJEK-2: NO2, PM10 i PM2.5. 160 OSIJEK-1: bez PM2.5.
  - 305 SPLIT-3: NO2, PM10 i PM2.5. 304 SPLIT-2: PM10 i PM2.5, bez NO2. 168 Split-1: ništa.
  - 294 KOPRIVNICA-1 i 295 KOPRIVNICA-2: PM10 i PM2.5, bez NO2. **295 je postaja koju prikazuje EEA** (SPO 1015):
    158 od 158 zajedničkih sati jednako, uz pomak od jednog sata; 294 se poklapa u 1 od 149.
- **Odluka u provedbi:** Split → SPLIT-3, Osijek → OSIJEK-2 (umjesto OSIJEK-1), Koprivnica → KOPRIVNICA-2. Pravilo:
  postaja koju već prikazuje EEA, inače ona koja daje sve tri tvari. Cijena ako je krivo: nije provjereno kojeg je
  tipa koja postaja (prometna ili pozadinska), pa boja grada može biti viša ili niža nego s druge postaje; ime
  postaje piše uz svaki niz. Zahtjeva servisu: do 21 na sat (7 gradova po 3 tvari).
- **Nakon ovoga svih sedam hrvatskih gradova ima satne podatke.** Otvoreno iz istog popisa, za „10 najvećih
  gradova”: VARAŽDIN-1 (277), KARLOVAC-1 (278), PULA FIŽELA (286), VELIKA GORICA (310), Luka Zadar 1 i 2 (323, 324),
  DUBROVNIK (307), SISAK-1 (162), Bjelovar (316). Traži vrstu grada „samo satni prikaz” (korak B-4).

### Deset najvećih hrvatskih gradova: što servis ima (2026-12-22, vlasnik: „ispitaj i postaje za 10 najvećih gradova”)

Deset najvećih: Zagreb, Split, Rijeka, Osijek, Zadar, Velika Gorica, Pula, Slavonski Brod, Karlovac, Varaždin. Pet je
na karti (nakon #217 svi sa satnim podacima). Za ostalih pet ispitane su sve postaje iz popisa portala, pozivima
22. 12. (prozor 7 dana; zadnji sat star 1,7 h):

| Grad | Postaja | NO2 | PM10 | PM2.5 |
|---|---|---|---|---|
| Zadar | 323 Luka Zadar 1 | da | da | da |
| Zadar | 324 Luka Zadar 2 | da | da | da |
| Velika Gorica | 310 VELIKA GORICA | da | ne | ne |
| Velika Gorica | 121 Velika Gorica - lokalna | ne | ne | ne |
| Pula | 286 PULA FIŽELA | da | ne | ne |
| Pula | 39 Pula Fižela - lokalna | ne | ne | ne |
| Karlovac | 278 KARLOVAC-1 | da | ne | ne |
| Varaždin | 277 VARAŽDIN-1 | da | ne | ne |

- **Zadar:** sve tri tvari, ali obje postaje su lučke („Luka Zadar”), pa mjere luku, ne grad; to mora pisati uz niz.
- **Velika Gorica, Pula, Karlovac, Varaždin:** samo NO2. Grad bi imao boju po NO2, bez lebdećih čestica, koje su
  zimi glavna tema ovog sloja.
- **Prepreka u kodu ostaje:** popis gradova (`air/series.py`) traži tri cijele zime validiranog PM2.5; svih 46
  stranica zraka i kartica „Zime” računaju na to. Novi grad bi bio „samo sa satnim prikazom” (korak B-4): bez
  stranice `/zrak/<grad>/`, bez kartice „Zime”, u mreži zima prazan.
- **Odluka vlasnika (22. 12.): „dodaj svih pet”.** Plan: „Zrak, korak B-4” niže.

## Mobilni prikaz: pregled i raspored karte (2026-12-22, vlasnik: „probaj vidjeti koliko možemo optimizirati mobilni prikaz”; „da, kreni s rasporedom na mobitelu”)

**Mjerenje produkcije (emulirani Pixel 7, mobilna mreža 1,6 Mbit/s, zaseban preglednik; vremena okvirna jer je
stroj bio preopterećen, veličine pouzdane):**

| Stranica | LCP | CLS | Preneseno |
|---|---|---|---|
| Karta (početna) | 17,8 s (prvo mjerenje, vjerojatno previsoko) | 0,27 | 1.280 KB |
| Karta sa zrakom | 7,2 s | 0,69 | 1.264 KB |
| Proizvodnja kroz vrijeme | 5,4 s | 0,07 | 1.135 KB |
| `/zrak/zagreb/` | 1,2 s | 0,00 | 106 KB |

Najveće stavke: sličice podloge MapTilera 340 KB (učitavaju se i na stranici bez karte), `MapView` 317 KB, `main`
286 KB, `air/now.json` 201 KB. Gumbi ispod 40 px: pločice iznad karte (26 px), prekidač „Karta / Proizvodnja” (30 px).

**Korak 1, raspored karte na mobitelu (grana `fix/mobile-map-layout`):**
- [x] **Izvori ostaju sklopljeni.** Uzrok: sklapali su se tek kad je `map.loaded()`, a MapLibre otvara svaku novu
  kontrolu; kad bi se popis izvora promijenio dok podaci sloja još stižu (zrak), ostali bi otvoreni preko karte.
  Sada se sklapanje traži odmah nakon svake zamjene i još jednom nakon učitavanja (sklapa samo otvoreno).
- [x] **Mjerilo se skriva dok su izvori otvoreni rukom,** a otvoreni izvori se pomiču unutar karte (inače mjerilo
  gura preko gumba za zumiranje).
- [x] **Popis gradova zraka na mobitelu počinje sklopljen** (sve zemlje), pa karta iznad kartice ostaje viša; grad
  odabran na karti i dalje otvara svoju zemlju.
- **Ispravak mog nalaza:** karta uz karticu zraka zauzima oko 30 % visine ekrana, ne 13 %; otvoreni izvori su joj
  prekrivali više od pola. Pločice iznad karte nisu odrezane greškom: red se pomiče vodoravno i namjerno staje
  prije gumba za zumiranje.
- Provjera: vitest (izvori, kartica zraka), tsc, eslint, prettier po L-144; e2e samo za mobitel (L-142) u CI-ju;
  pregled na previewu.

**Korak 2, pomak rasporeda na karti (grana `fix/map-layout-shift`; vlasnik 22. 12.: „nastavi s pomakom rasporeda na karti”):**

Izmjereno na produkciji po elementu (PerformanceObserver `layout-shift` s izvorima), mobilna mreža:

| Prikaz | CLS | Što se pomiče |
|---|---|---|
| Mobitel, karta | 0,204 | donja traka s 113 na 783 px kad stigne kod karte (0,150); zaglavlje sa 69 na 113 px (0,048) |
| Mobitel, zrak | 0,515 | kartice i traka s vrha na dno (0,256); kartica zraka raste kad stignu podaci (0,169 + 0,040); zaglavlje (0,048) |
| Računalo, karta | 0,023 | u redu |
| Računalo, zrak | 0,214 | kartica zraka raste s 214 na 738 px (0,160 + 0,043) |

- [x] **Traka i kartice ostaju na dnu dok se karta učitava:** `margin-top: auto` na `.dock` u stupcu mobitela (dok
  koda karte nema, ništa u stupcu ne raste; kad karta dođe, margina ne dobiva ništa).
- [x] **Zaglavlje drži red tražilice od početka** na stranici karte (`data-reserve`, visina polja tražilice).
- [x] **Utor kartice zraka drži mjesto od prvog prikaza** (`data-hold` na utoru u `App.tsx`, dok nema koda kartice
  ili podataka): na računalu traži više nego što ima i popušta do granice kartica, na mobitelu je visok koliko
  kartice smiju biti. Dva ranija pokušaja nisu djelovala i izmjerena su na previewu: visina unutar same kartice
  (njezin kod stiže kasno, pomak se samo premjestio) i `flex-basis` na mobitelu (nadjačalo ga je mobilno pravilo
  `flex: none`).
- [x] Mjerenje na previewu, isti postupak (22. 12., zadnji commit f2e70ca):

| Prikaz | Produkcija | Preview |
|---|---|---|
| Mobitel, karta | 0,203 (tri mjerenja) | 0,047 (tri mjerenja) |
| Mobitel, zrak | 0,515 | 0,002 |
| Računalo, karta | 0,023 | 0,004 |
| Računalo, zrak | 0,214 | 0,004 |

  Jedno mjerenje mobitela bez zraka odmah nakon objave previewa dalo je 0,146 s drukčijim uzorkom (stranica
  nakratko bez stilova); tri ponovljena dala su 0,047, pa ga vodim kao jednokratno. Preostalih 0,043 na mobitelu
  je gumb „Priče”, koji se pojavi kasnije; ispod granice 0,1, nije diran.

**Korak 3, list sličica podloge (grana `perf/no-basemap-off-map`; vlasnik 22. 12.: „nastavi sa sličicama podloge”):**
- **Uzrok:** `composeStyle` odbacuje MapTilerov list sličica (340 KB) kad nijedan sloj ne crta ikone (Faza 50). Otkad
  elektrane imaju znakove (`icon-image`), pravilo je vidjelo „netko crta ikone” i list se opet preuzimao na svakoj
  stranici s kartom, iako naši slojevi sve slike crtaju u kodu (`plantIcons.ts`: znakovi, prostor oznaka, šrafura).
- [x] List ostaje samo ako ga crta sama podloga. Test: naši slojevi, sa svim slojevima uključenim u obje teme,
  traže samo slike koje se crtaju u kodu, i stil nema `sprite`.
- [x] Na previewu (22. 12.): znakovi elektrana i šrafura „bez burze” crtaju se, bez ijedne poruke o slikama, a
  zahtjeva za `sprite` nema. **Ograničenje provjere:** preview ne koristi MapTilerovu podlogu nego pojednostavljenu
  (ključ je vezan uz domenu), koja lista ionako nema. Preview zato potvrđuje da naše slike rade bez lista, a
  da MapTilerov stil ostaje bez `sprite` potvrđuju samo jedinični testovi. Produkcija prije promjene: 340 KB lista
  + 5 KB opisa na svakoj stranici s kartom.
- [x] Nakon spajanja na produkciji (22. 12., 17:05 UTC): MapTilerova podloga se učitava, zahtjeva za `sprite` nema,
  znakovi elektrana i šrafura „bez burze” se crtaju, nema neuspjelih zahtjeva. Preneseno na mobitelu: karta 955 →
  654 KB, s elektranama 1.040 → 728 KB, tokovi i cijene 956 → 645 KB, `?p=energy` 1.007 → 907 KB.
- **Stranica bez karte:** produkcija i na `?p=energy` preuzima list (i cijelu kartu, ukupno oko 1.000 KB): karta se
  učitava u pozadini i kad je otvorena druga stranica. Ovaj korak joj skida list; da se karta ne učitava dok je
  čitatelj ne otvori, zasebna je i veća promjena (otvoreno, niže).

**Korak 4, karta se učitava tek kad je čitatelj otvori — PLAN (vlasnik 22. 12.: „da, nastavi s učitavanjem karte tek kad je čitatelj otvori”):**

- **Danas:** `App.tsx` uvijek montira `MapView`, a stranice „Proizvodnja kroz vrijeme”, „Usporedbe” i „Zrak” crtaju
  se preko nje. Tko dođe izravno na `?p=energy`, preuzme i kod karte (317 KB), stil, pločice i fontove podloge:
  oko 900 KB za stranicu koja kartu ne pokazuje. Zato se karta ne gubi kad se čitatelj vrati na nju.
- **Pristup:** karta se montira prvi put kad je stranica karte otvorena (ili kad adresa nosi vođenu priču, koja
  kartu traži prije nego što prebaci stranicu) i od tada ostaje montirana, kao danas. Mala kuka `useLatched`
  (jednom istina, zauvijek istina) u `app/`, s testom.
- **Razmotreno i odbačeno:** demontirati kartu pri odlasku sa stranice karte (izgubio bi se pogled i trajalo bi
  pri svakom povratku); učitati kod karte u pozadini kad preglednik miruje (i dalje 317 KB mobilnog prometa za
  stranicu koja kartu možda nikad ne otvori; prvi prelazak na kartu sada čeka učitavanje, uz postojeću poruku
  „Učitavanje karte”).
- **Rizici:** dio koda čeka `mapApi` (priča, „prikaži na karti”); provjeriti da nijedan put ne ostane čekati kartu
  koja se ne montira. E2e koji s druge stranice prelazi na kartu već postoji (`energy.spec.ts`).
- **Provjera:** vitest (`useLatched`, `App.test.tsx`), tsc, eslint, prettier; e2e: `?p=energy` nema karte u DOM-u,
  klik na „Karta” je donese; na previewu izmjeriti KB na `?p=energy`, `?p=compare`, `?p=air` prije i poslije.
- [x] **Napravljeno (grana `perf/map-on-demand`, PR #224):** `useLatched`; karta se montira kad je stranica karte
  prvi put otvorena ili adresa nosi priču. Testovi i e2e prolaze u CI-ju.
- [x] **Izmjereno na previewu** (22. 12., zaseban preglednik i isključena predmemorija za svako mjerenje, mobitel):

| Stranica | Produkcija | Preview | Razlika |
|---|---|---|---|
| `?p=energy` | 1.303 KB | 806 KB | −497 KB |
| `?p=compare` | 1.261 KB | 773 KB | −488 KB |
| `?p=air` | 1.228 KB | 854 KB | −374 KB |
| karta | 954 KB | 893 KB (preview nema MapTilerovu podlogu) | nije usporedivo |

  Na stranicama bez karte više nema koda karte (326 KB), podloge (130 KB) ni naših pločica (32 KB). Prvi prelazak
  na kartu sa stranice grafikona: karta spremna za 2,9 s (na produkciji, gdje je već učitana, 2,4 s; bez
  ograničenja mreže).
- **Ispravak ranijih brojki (L-148):** tablice „preneseno” koje sam danas dao prije ovoga (npr. karta 955 → 654 KB
  nakon lista sličica) mjerene su u jednom pregledniku s više kartica zaredom, pa je kod karte (326 KB) brojen
  samo u prvoj. Te ukupne brojke su preniske i ne vrijede. Vrijedi ono što ne ovisi o zbroju: zahtjeva za list
  sličica (340 + 5 KB) više nema, i gornja tablica.

**Otvoreno, po koristi:** `air/now.json` podijeljen na sažetak i podatke po gradu;
zašto stranice bez karte učitavaju sličice podloge; veći gumbi pločica.

- [x] **Potvrđeno na produkciji nakon #224** (22. 12., 18:49 UTC, zaseban preglednik i isključena predmemorija za
  svako mjerenje, mobitel): usporedbe 773 KB, stranica zraka 843 KB, grafikoni 878 KB (u brojci je i 62 KB podloge
  preuzete nakon klika na kartu u istom mjerenju), karta 954 KB. Na stranicama bez karte karte nema u stranici;
  nakon prvog otvaranja ostaje u pozadini; `?p=energy&story=granice` donosi kartu i karticu priče; bez grešaka.
  Prvi prelazak s grafikona na kartu: 5,7 i 6,4 s (izravno otvaranje karte u praznom pregledniku 12,1 i 20,9 s, na
  preopterećenom računalu; vrijede omjeri, ne apsolutna vremena).

## Satna datoteka zraka: sažetak i podaci po gradu — PLAN 2026-12-22 (ODOBRENO 22. 12.: „da, odobren plan, kreni s prvim PR-om”)

**Cilj:** kad čitatelj upali sloj zraka, karta preuzima samo ono što crta (boju i zadnju vrijednost svakoga grada),
a sedam dana satnih nizova i vremena jednoga grada tek kad se taj grad otvori.

**Izmjereno (22. 12., 21:18 UTC, `air/now.json` s produkcije):** 234.645 bajta, 27 gradova, 124 niza. Od toga
234.031 bajt su nizovi i vrijeme po gradu (168 sati); sve ostalo stane u 3,8 KB. Javni spremnik (`r2.dev`) datoteku
šalje **nekomprimiranu** i kad preglednik traži gzip (`Content-Length` 234.645, bez `Content-Encoding`); isto
vrijedi za `current.json`, `air/index.json` (38 KB) i `air/zagreb/patterns.json` (13,5 KB). Brojka 201 KB iz
pregleda mobitela bila je ista datoteka prije pet novih gradova.

**Pristup:**
1. **Pipeline** (`air/now.py`) uz `air/now.json` piše i:
   - `air/now/index.json`: zaglavlje kao danas (`version`, `generatedAt`, `unit`, `sources`) i gradovi s `id`,
     `name`, `country`, `point`, `winters`, `latestHour`; svaki niz bez `values`, ali sa zadnjom izmjerenom
     vrijednošću (`value`) i krajem njezina sata (`hourEnd`, ISO). Niz bez ijedne vrijednosti u prozoru ostaje u
     popisu bez tih dvaju polja (kartica i danas razlikuje „nema satnih mjerenja” od „nema svježeg”).
     Procjena na današnjim podacima: oko 20 KB.
   - `air/now/<grad>.json`: `version`, `generatedAt`, `firstHour`, `hours`, `weatherModel` i grad kakav je danas u
     `now.json` (`series` s `values`, `weather`). Danas 4,5 do 38 KB, medijan 7 KB.
   - Redoslijed objave: prvo gradovi, zadnji `index.json`, pa `now.json`. Svaka datoteka grada nosi vlastiti
     `firstHour`, pa grafikon ne ovisi o tome iz kojeg je sata sažetak.
   - `validate_now` provjerava i nove dokumente (svaki grad jednom; `value` i `hourEnd` jednaki zadnjoj
     vrijednosti niza u datoteci grada).
2. **Web** (`data/air.ts`): `loadAirNow` čita `air/now/index.json`; `cityNow` uzima `value` i `hourEnd` iz sažetka;
   novi `loadAirCity(base, id)` za grafikone. `AirBar` ga zove kad je grad odabran (`useAsync`); dok stiže, kartica
   već pokazuje zadnje vrijednosti iz sažetka, a mjesto grafikona je rezervirano (da se raspored ne pomakne, #222).
   Rečenica o vremenu (temperatura, vjetar, sloj miješanja) dolazi s datotekom grada.
   Stranica zraka, slike zima i statične stranice trebaju samo popis gradova: čitaju sažetak.
3. **Stara datoteka** `air/now.json` piše se i dalje dok se novi web ne objavi i stare otvorene kartice ne
   isteknu; uklanja se zasebnim PR-om najranije tjedan dana nakon objave weba.

**Redoslijed PR-ova:** (A) pipeline piše obje vrste datoteka → spajanje → prvi satni run ih objavi (dnevnik po
L-147) → (B) web čita nove → preview čita produkcijski spremnik, pa se B može provjeriti tek nakon A → (C) uklanjanje
`now.json`.

**Razmotreno i odbačeno:**
- *Samo komprimirati `now.json` pri objavi* (`Content-Encoding: gzip`; 234 → 62 KB, web se ne dira): manja ušteda,
  raste sa svakim novim gradom, a ponašanje `r2.dev` s tim zaglavljem nisam provjerio. Vrijedi kao **zaseban
  korak za cijeli spremnik** (sve JSON datoteke danas idu nekomprimirane); nije dio ovoga plana.
- *Kraći prozor u glavnoj datoteci* (npr. 48 sati, ostatak naknadno): i dalje nosi nizove svih gradova koje nitko
  nije otvorio.
- *Jedna datoteka po zemlji:* kartica otvara jedan grad, a Hrvatska ima 12 gradova.

**Pogođene datoteke:** `pipeline/src/energymap/air/now.py`, `cli.py` (`now-fetch` piše mapu, `now-publish-*` je
objavljuje), `pipeline/tests/test_air_now.py`; `web/src/data/air.ts`, `air.fixture.ts`, `air.test.ts`,
`data/airCityNames.ts`, `panels/AirBar.tsx` (+ test), `app/App.tsx`, `map/mapSources.ts`, `seo/airData.ts`,
`share/airWinterCard.ts`, `air/AirView.tsx`, `web/e2e/air.spec.ts`; `.github/workflows/air-hourly.yml` samo ako se
mijenja korak objave.

**Rizici:**
- 28 objava na sat umjesto jedne (oko 20.000 zapisa mjesečno; besplatna razina R2 je milijun). Objava padne na
  pola: gradovi su novi, sažetak star; svaka datoteka je sama sebi dosljedna, a sljedeći run to ispravi.
- Sažetak i grad mogu biti iz dva uzastopna sata (predmemorija 5 min): kartica pokazuje vrijednost iz sažetka, a
  grafikon sat noviji kraj. Prihvatljivo; kartica piše sat uz svaku vrijednost.
- Datoteka grada ne stigne: karta i zadnje vrijednosti rade, mjesto grafikona pokazuje grešku s „pokušaj ponovno”.
- Otvaranje grada dobiva jedan dohvat (4 do 38 KB) koji danas ne postoji.

**Provjera:** pytest, mypy, ruff (L-137); pravi lokalni `now-fetch` i usporedba sažetka s datotekama gradova
(L-145); vitest, tsc, eslint, prettier (L-144); e2e u CI-ju (L-146); nakon A dnevnik prvog runa i veličine na
spremniku; nakon B na previewu i produkciji bajtovi po L-148: paljenje sloja zraka (očekivano oko 20 KB umjesto
234 KB) i otvaranje jednoga grada, te pomak rasporeda kartice (L-142, mobitel i računalo).

**Provedba, PR A (2026-12-22, grana `feat/air-now-split`):**
- [x] `air/now.py`: `split_documents` (datoteka po gradu pa sažetak), `validate_split`, `INDEX_KEY`, `city_key`;
  `publish_now` objavljuje gradove, sažetak, pa `now.json`. Svaka datoteka grada nosi i `unit`.
- [x] Testovi: sažetak nosi zadnju vrijednost i kraj njezina sata; redoslijed objave; sažetak koji se ne slaže s
  datotekom grada ili kojem nedostaje grad se odbija; neispravan dokument ne objavljuje ništa.
- **Odstupanje od plana:** `cli.py` i `air-hourly.yml` se ne mijenjaju. Podjela je čista funkcija dokumenta
  `now.json`, pa `now-fetch` i dalje piše jednu lokalnu datoteku, a `now-publish-*` iz nje izvodi ostale. Cijena
  ako je krivo: kad se `now.json` prestane objavljivati (PR C), lokalna datoteka ostaje kao međukorak.
- **Provjera:** pytest (`test_air_now.py`, `test_air.py`, `test_air_iszz.py`), `ruff check .`,
  `ruff format --check .`, `mypy src tests scripts` (L-137). Po L-145 podjela je puštena na pravu `air/now.json` s
  produkcije (22. 12., 27 gradova, 124 niza): 27 datoteka gradova (4,6 do 38 KB, medijan 7,5 KB), sažetak
  20.082 bajta, `now.json` nepromijenjena sadržaja; nijedan niz bez zadnje vrijednosti.
- [x] Nakon spajanja (#225, ce2a1df): run 51183451880 (22. 12., 22:12 UTC) objavio je 29 datoteka, nijedan zahtjev
  odbijen (Sarajevo preskočeno: nema `OPENAQ_API_KEY`). Na spremniku: sažetak 20.077 B, gradovi 4,6 do 38 KB,
  `now.json` 234.611 B. Svih 28 novih datoteka pročitano čitačem weba (`parseAirNow`, `parseAirWeek`): sažetak se
  slaže s datotekom svakoga grada (L-145).
- **CI na #225:** prvi `check` pipelinea pao je na mom testu (podklasa dataclassa sa `slots=True`; lokalno
  Python 3.14, CI 3.12). Test zamijenjen `monkeypatch`-om; lekcija L-149.
- [ ] PR C (uklanjanje `now.json`), najranije tjedan dana nakon objave weba.

**Provedba, PR B (2026-12-22, grana `feat/air-now-split-web`, na #225):**
- [x] `data/air.ts`: `AIR_NOW_KEY` je `air/now/index.json`; `AirNowSchema` je sažetak (niz nosi `value` i `hourEnd`,
  oba ili nijedno); `AirWeekSchema`, `parseAirWeek`, `loadAirWeek`, `airWeekKey`; `cityNow(city, now)` čita sažetak.
- [x] `AirBar`: kartica grada odmah pokazuje zadnje vrijednosti iz sažetka; tjedan (rečenica o vremenu i tri
  grafikona) dohvaća `useAsync` kad je grad otvoren. Dok stiže ili ako ne stigne, mjesto grafikona je zadržano
  (`.weekHold`, 474 px); greška nudi „Pokušaj ponovno” (`airWeekFailed`, oba jezika).
- [x] Stranica zraka, slike zima, statične stranice, karta i popis izvora čitaju sažetak bez promjene koda (isti
  ključ i ista polja).
- [x] Testni podaci: `AIR_RUN_RAW` (dokument runa) i iz njega `airIndexRaw` / `airWeekRaw`, kao u pipelineu.
- **Provjera:** tsc, eslint, prettier (L-144), vitest pogođenih područja s dva radnika (`data/air`, `AirBar`,
  `src/air`, `seo/airData`, `mapSources`, `style`, `App`, `i18n`). Puni skup i e2e potvrđuje CI.
- **Ne spajati prije nego što spremnik ima nove datoteke:** build weba čita popis gradova iz sažetka; bez njega
  ne bi bilo stranica `/zrak/…` ni sloja zraka.
- [x] Preview i produkcija (#226, ea572b6; 22. 12., mobitel i računalo, zaseban preglednik, isključena
  predmemorija, usporena mreža):

| | Produkcija prije | Preview | Produkcija poslije |
|---|---|---|---|
| Paljenje sloja zraka | 229 KB (`now.json`) | 19,6 KB | 19,6 KB |
| Otvaranje Zagreba | 0 KB | 10,3 KB | 10,3 KB |
| Zadnje vrijednosti nakon klika | 0,1 s | 0,1 do 0,7 s | 0,1 s |
| Grafikoni nakon klika | 0,5 s | 0,8 do 1,1 s | 0,7 s |
| Pomak rasporeda koji se broji | 0 | 0 | 0 |

  Za datoteku grada alat je prijavio 0 bajta (`Network.dataReceived` za malu datoteku); 10,3 KB je njezina
  veličina na spremniku, koji je tada slao nekomprimirano. Bez grešaka; `/zrak/zagreb/` i dalje 200.

**Kompresija i adresa podataka (2026-12-22, vlasnik: „ispitaj kompresiju na spremniku”, „odradi sve na
cloudflare”, „promijeni DATA_BASE_URL i pokreni novi build”):**
- **Nalaz:** produkcija je podatke čitala preko `r2.dev`, adrese koju Cloudflare namjenjuje razvoju: nema
  kompresije (provjereno s gzip, br, zstd i zaglavljima preglednika), nema predmemorije, ima ograničenje prometa.
  Tekstualne datoteke po stranici: karta 70 KB, karta sa zrakom 299 KB, grafikoni 274 KB, usporedbe 232 KB.
- **Napravljeno:** u Cloudflare računu vlasnika spremniku `energetska-karta-podaci` dodana je vlastita domena
  `podaci.gridatlas.eu` (CNAME dodao Cloudflare); `r2.dev` ostaje uključen; CORS nije diran. Varijabla repozitorija
  `DATA_BASE_URL` promijenjena je s `https://pub-d31a08305f8447e7941aae56e9954102.r2.dev/` na
  `https://podaci.gridatlas.eu/`; run 51188383568 na mainu pušten ponovno (pokušaj 2: check, e2e, deploy prošli).
- **Provjereno na novoj adresi:** kompresija (gzip, br, zstd), `Access-Control-Allow-Origin: *`, čitanje pločica u
  dijelovima (206), JSON se ne sprema u predmemoriju (`DYNAMIC`).
- **Provjereno na produkciji** (22. 12., 23:40 UTC, mobitel, isključena predmemorija): CSP dopušta
  `podaci.gridatlas.eu`; nijedan zahtjev više ne ide na `r2.dev`; JSON stiže komprimiran (zstd). Karta sa zrakom
  18,6 KB (prije 299 KB, od toga 229 KB `now.json`), grafikoni 72 KB (prije 274), usporedbe 65 KB (prije 232),
  stranica zraka 15 KB (prije 287). Sažetak zraka 3,2 KB. Karta se učita, bez grešaka i neuspjelih zahtjeva.
- **Vraćanje:** `DATA_BASE_URL` na staru vrijednost i novi build; `r2.dev` zato ostaje uključen.
- **Odbačeno:** gzip pri objavi (`Content-Encoding` na objektu): mijenja svaku objavu i čitače, a ne rješava
  ograničenje prometa.
- [ ] Poslovi pipelinea čitaju objavljeno preko iste varijable: pročitati prvi run `air-update`, `energy-daily`
  i `osm-scheduled` nakon promjene (L-147).

## Vođena priča za zrak — PLAN 2026-12-22 (ODOBRENO 22. 12.: „odobren plan za vođenu priču”; vlasnik 21. 12.: „jel smo radili i vođene priče za zrak?”)

**Cilj:** sedma vođena priča, „Kako čitati zrak na karti”: u pet koraka pokazuje što znače krugovi, zašto gradovi
nisu izravno usporedivi, odakle podaci i gdje su zime. Priča uči čitati sloj; ne tvrdi zašto je zrak loš.

**Kako priče rade danas (`web/src/stories/stories.ts`):** priča je popis koraka; korak ima pogled karte, slojeve,
zemlje i **stalan tekst** na oba jezika. `applyStep` postavlja slojeve i gasi sve ostalo; `remember`/`leave` vraćaju
stanje nakon priče. Sloj zraka nije `LayerKey` nego `state.air`, pa ga korak danas ne može uključiti.

**Pristup:**
1. `StoryStep.air?: true` (kao postojeći `live?: true`); `applyStep` postavlja `air`; `Before`, `remember`, `leave` i
   `sameBefore` nose `air`, da priča vrati kartu kakva je bila.
2. Ključ `zrak` u `stories/keys.ts`; priča u `STORIES` s pet koraka:
   - **Regija, sloj zraka:** krug je grad, boja je razred najlošije svježe mjerne točke; siv krug znači da nema
     mjerenja mlađeg od 8 sati, isprekidan da grad nema satnih mjerenja.
   - **Hrvatska:** uz boju piše tvar koja ju je odredila (PM2.5, PM10 ili NO2); gradovi ne mjere iste tvari.
   - **Zagreb izbliza:** klik na grad otvara „Sada” (tjedan po satima, vjetar) i „Zime”.
   - **Regija:** odakle podaci (EEA; za Hrvatsku i iszz.azo.hr; nisu provjereni) i zašto dio zemalja nema boju.
   - **Zime:** provjereni podaci po zimama su na stranici zraka; poveznica vodi tamo.
3. Tekst je stalan i bez brojki koje stare. Jedine granice koje spominje (8 sati, razredi EEA-e) već su u kodu i
   provjerene (Z5 korak 1). Nijedna zdravstvena tvrdnja.

**Razmotreno i odbačeno:** priča s brojkama iz podataka („najgora zima u Zagrebu…”): tekst koraka je stalan, a
brojke se mijenjaju; nalazi po gradu već stoje na stranici zraka. Priča o uzrocima (grijanje, inverzija): traži
izvore koje nisam provjerio, a naši podaci pokazuju vrijeme uz loš zrak, ne uzrok.

**Datoteke:** `stories/keys.ts`, `stories/stories.ts`, `stories/stories.test.ts`, `state/url.ts` samo ako ključ
priče ide u adresu kao i ostali; e2e `story.spec.ts` (jedan test: priča uključuje sloj i vraća stanje).
**Rizici:** korak koji otvara karticu grada tražio bi novo stanje (odabrani grad nije u adresi), pa ga plan
izbjegava: treći korak samo približi Zagreb. Tekst mora ostati točan kad se doda izvor ili grad.
**Provjera:** vitest (koraci pale `air`, `leave` vraća prijašnje stanje, oba jezika imaju sve tekstove), tsc,
eslint, prettier po L-144, e2e u CI-ju, pregled na previewu.

## Zrak, korak B-4 — gradovi samo sa satnim prikazom (PLAN 2026-12-22; vlasnik: „dodaj svih pet”)

**Cilj:** Zadar, Velika Gorica, Pula, Karlovac i Varaždin na karti zraka sa satnim mjerenjima iz iszz.azo.hr, jasno
odvojeni od gradova s provjerenim zimama.

**Pristup:**
1. Pipeline, `air/series.py`: drugi popis `HOURLY_CITIES` (isti `City`; središte iz Wikidate P625, pročitano 22. 12.:
   Zadar Q3370, Velika Gorica Q331141, Pula Q4656, Karlovac Q3617, Varaždin Q5420). `CITIES` ostaje popis gradova s
   validiranim zimama; `air-update` se ne mijenja.
2. `air/now.py`: `air/now.json` nosi oba popisa; grad iz `HOURLY_CITIES` ima `"winters": false` i ne pita EEA-u
   (nema EEA-ina grada ni postaje u popisu). `validate_now` očekuje oba popisa tim redom.
3. `air/iszz.py`: postaja nosi koje tvari daje (`pollutants`), da se servis ne pita svaki sat za ono što nema:
   Luka Zadar 1 (323) sve tri; VELIKA GORICA (310), PULA FIŽELA (286), KARLOVAC-1 (278), VARAŽDIN-1 (277) samo NO2;
   KOPRIVNICA-2 bez NO2. Zahtjeva na sat: najviše 27 (prije 21).
4. Web: shema čita `winters` (bez polja: `true`, stara datoteka). Grad bez zima:
   - na karti i u popisu kao svaki drugi (boja, tvar, sat);
   - u kartici grada tab „Zime” je onemogućen, uz rečenicu zašto (zrcalno gradu bez satnih mjerenja);
   - ne ulazi u izbor gradova na stranici zraka, u mrežu zima, u slike zima ni u statične stranice `/zrak/…`.
5. Zadar: postaja se zove „Luka Zadar 1” i to ime piše uz svaki niz; napomena u kartici kaže da je postaja u luci.

**Razmotreno i odbačeno:** dodati gradove u `CITIES` (pao bi `air-update`: nemaju validirane serije); prazna
`patterns.json` za njih (lažan dokument); posebna datoteka `air/hourly.json` (dva dohvata i dva popisa na webu).
**Odluka u provedbi:** Zadar uzima „Luka Zadar 1” (prva od dvije jednake; obje daju sve tri tvari). Cijena ako je
krivo: druga lučka postaja može biti reprezentativnija; zamjena je jedan redak.
**Rizici:** NO2 na prometnoj postaji nije usporediv s PM2.5 drugdje (napomena o neusporedivosti već stoji);
`now.json` s novim poljem mora čitati i stara objavljena aplikacija (zod odbacuje nepoznata polja bez greške:
provjeriti testom na shemi s maina).
**Provjera:** pytest/mypy/ruff; vitest, tsc, eslint, prettier po L-144; pravi lokalni dohvat `now-fetch` za novih
pet; e2e u CI-ju; nakon spajanja dnevnik prvog runa (L-147) i karta.

**Vođena priča za zrak, provedba (2026-12-22, grana `feat/air-story`, na #219):**
- [x] `StoryStep.air`; `applyStep` postavlja `air` (druge priče sloj zraka sklanjaju dok traju); `Before`, `remember`,
  `leave` i `sameBefore` nose `air`.
- [x] Priča `zrak`, pet koraka, oba jezika; ikona u izborniku priča i na stranici „Edukacija”; „Sedam kratkih
  obilazaka karte”.
- [x] Testovi: koraci pale sloj i vraćaju ga; tekst ima jedinu brojku 8 (sati) i nijednu tvrdnju o zdravlju ili
  uzrocima; e2e: priča pali `zrak=1`, na kraju vraća slojeve čitatelja.
- **Odstupanja od plana:** koraci nemaju nijedan sloj karte (`layers: []`), samo zrak, da ništa ne crta preko
  krugova; test koji je tražio barem jedan sloj sada prihvaća i sloj zraka. Korak „Hrvatska” ne filtrira zemlje
  (filtar ne djeluje na sloj zraka, a ostavio bi oznaku filtra).
- **Provjera:** tsc, eslint, prettier po L-144. Puni lokalni vitest ostao je bez memorije (7 datoteka nije
  pokrenuto), pa su lokalno puštena pogođena područja s dva radnika; puni skup i e2e potvrđuje CI.
- [x] Pregled priče na previewu (22. 12., zaseban preglednik, računalo i mobitel): pet koraka, sloj se pali i
  vraća, bez grešaka. **Nađeno:** na računalu kartica „Kvaliteta zraka” prekriva sredinu karte, pa se krugovi
  o kojima priča govori ne vide. **Popravak:** `StoryStep.cards: "folded"`; koraci o krugovima (1., 2. i 5.)
  počinju sa sklopljenim karticama, koraci o popisu i kartici grada (3. i 4.) ih pokazuju; čitatelj ih može
  otvoriti, a sljedeći korak odlučuje ponovno (`app/bars.ts`). Tekst prvog koraka upućuje na gumb „Prikaži kartice”.
- [x] Ponovni pregled na previewu nakon popravka (22. 12.): na računalu su kartice sklopljene u 1., 2. i 5. koraku
  i otvaraju se na dodir; na mobitelu karta u tim koracima zauzima 74 % ekrana (prije 30 %). **Nađeno:** na
  mobitelu gumb „Prikaži kartice” leži ispod kartice priče, pa tekst prvog koraka više ne upućuje na gumb nego
  kaže gdje su legenda i popis („u kartici „Kvaliteta zraka” ispod karte”). Kartice ispod karte na mobitelu nisu
  dostupne dok priča traje, kao ni u drugim pričama.

## Statična stranica „Usporedbe” (`/usporedbe/`) — PLAN 2026-12-23 (ODOBRENO 23. 12.: „da, odobren plan s jednom stranicom, kreni”)

**Zašto:** usporedbe postoje samo u aplikaciji (`?p=compare`, Faza 49). Tražilice i AI pretraživači tu adresu
čitaju kao početnu stranicu, pa ono što usporedbe kažu (isti mjesec kroz godine, godina prema godini, zemlje
usporedno) nema vlastitu adresu ni tekst. `/usporedbe/` danas vraća 404. U Fazi 51 „statične stranice usporedbi”
ostale su zapisane kao „čeka vlasnika”.

**Cilj:** jedna statična stranica po jeziku (`/usporedbe/`, `/en/comparisons/`) koja zadnje potpune usporedbe kaže
riječima i tablicom, i od svake vodi u aplikaciju postavljenu na tu usporedbu. Stranica ne zamjenjuje aplikaciju:
slaganje vlastitih usporedbi ostaje ondje (odluka vlasnika iz Faze 49).

**Što je na stranici** (sve iz podataka koje build već ima, `site.periods`, istim funkcijama kao aplikacija):
1. **Zadnji potpuni mjesec kroz godine, Hrvatska:** rečenica nalaza (`monthFinding`), tri pločice kao u aplikaciji
   (proizvodnja, udio obnovljivih, CO₂) i tablica po godinama; poveznica „Otvori u usporedbama” (`compareLink`).
2. **Zadnja potpuna godina prema prethodnoj, Hrvatska:** `yearsFinding` nad mjesecima potpunima u obje godine, s
   izrekom koji su mjeseci uspoređeni; tablica po izvoru.
3. **Zemlje usporedno za zadnju potpunu godinu:** `countriesFinding` i tablica (udio obnovljivih, CO₂, najveći
   izvor), samo zemlje s potpunim podacima; svaka zemlja vodi na svoju stranicu proizvodnje.
4. **Kako čitati:** što je „potpuno” (pokrivenost ≥ 98 %), da se udjeli mijenjaju u postotnim bodovima, da je CO₂
   izračun iz mješavine; izvor i licenca (ENTSO-E), datum zadnjeg podatka.
5. Vrata prema mjesečnim izvještajima i slikama za dijeljenje.

**Pristup:** novi `web/src/seo/comparePages.ts` po uzoru na `airPages.ts` / `report.ts` (čista funkcija
`comparePages(site): StaticPage[]`), upisan u `seo/pages.ts`; adrese u `seo/site.ts` (`compare`); karta stranica,
`llms.txt` i `llms-full.txt` dobivaju stranicu (danas u `llms.txt` stoji samo poveznica na aplikaciju);
zaglavlje statičnih stranica već ima „Usporedbe” (`html.ts`) i dalje vodi u aplikaciju, a aplikacija i
`/izvjestaji/` dobivaju poveznicu na novu stranicu. Strukturirani podaci: `WebPage` + `Dataset` kao na
stranicama proizvodnje, bez novih vrsta.

**Razmotreno i odbačeno:**
- *Stranica po zemlji* (deset stranica × dva jezika): sadržaj bi se preklapao sa stranicama proizvodnje po zemlji
  i mjesečnim izvještajima; ostaje kao mogući drugi korak ako prva stranica dobije posjete.
- *Stranica po mjesecu:* to su već mjesečni izvještaji (`/izvjestaji/GGGG-MM/`).
- *Prikazati aplikaciju na `/usporedbe/`* (prerender React stranice): grafikoni se crtaju u pregledniku, pa bi
  tražilica dobila praznu ljusku; a dvije adrese za isto traže kanonsku odluku.

**Pravila sadržaja:** nijedna brojka koja nije u `periods`; bez projekcija i bez tumačenja uzroka; nepotpuno
razdoblje se ne uspoređuje, nego se kaže da je nepotpuno; Kosovo s fusnotom kao na ostalim stranicama; Krško po
pravilu iz usporedbi (pola slovenske proizvodnje, uz napomenu).

**Rizici:**
- Preklapanje s mjesečnim izvještajem (ista rečenica o mjesecu): stranica zato vodi godinom i zemljama, a mjesec
  je kratak, s poveznicom na izvještaj.
- Stranica se mijenja jednom mjesečno; `lastmod` u karti stranica mora pratiti zadnji potpuni mjesec, ne build.
- Bez `periods` (podaci nisu objavljeni) stranice nema, kao ni stranica proizvodnje (`hasGenerationOverview`).

**Provjera:** vitest nove datoteke na `site.fixture.ts` (rečenice, tablice, poveznice u aplikaciju s ispravnim
`cm`/`cy`/`cp`, stanje bez podataka, oba jezika); postojeći testovi karte stranica i `llms.txt`; tsc, eslint,
prettier (L-144); e2e u CI-ju; na previewu pročitati stranicu u oba jezika, provjeriti da svaka poveznica otvara
aplikaciju na istoj usporedbi i da se brojke slažu s aplikacijom; nakon objave `/usporedbe/` vraća 200 i nalazi se
u karti stranica.

**Odluka vlasnika (23. 12.):** jedna stranica.

**Provedba (2026-12-23, grana `feat/compare-page`):**
- [x] `web/src/seo/comparePages.ts`: `comparePages`, `hasComparePage`, `compareLinks`, `COMPARE_COPY` (oba jezika);
  adrese `PATHS.compare` (`/usporedbe/`, `/en/comparisons/`); upis u `seo/pages.ts`; redak u `llms.txt`.
- [x] `monthNames` i `monthSpan` premješteni iz `CompareView.tsx` u `reports/compare.ts` (čiste funkcije), da ih
  statična stranica dijeli s aplikacijom bez uvoza Reacta.
- [x] Testovi (`comparePages.test.ts`, 7): dvije stranice uparene po jeziku; bez podataka za Hrvatsku nema stranice
  ni poveznica; godine nad zajedničkim potpunim mjesecima; mjesec kroz godine s izvještajem; samo zemlje s
  potpunom godinom, Kosovo s fusnotom, Krško s brojkom; svaka poveznica u aplikaciju čita se kao ista usporedba
  (`parseState`); Markdown i `llms.txt`.
- **Odstupanja od plana:**
  - „Zadnja potpuna godina prema prethodnoj” je postala **dvije zadnje godine nad mjesecima potpunima u obje**
    (2026. prema 2025., siječanj–studeni): to je ono što aplikacija otvara bez izbora (`resolveChoice`), pa
    stranica i aplikacija kažu isto. Cijena ako je krivo: usporedba nije nad cijelim godinama dok godina traje;
    rečenica i napomena kažu koji su mjeseci.
  - Tri pločice su tablica od tri retka (pokazatelj, promjena, prije → sada), ne pločice kao u aplikaciji:
    statične stranice nemaju taj element, a tablica ulazi i u Markdown kopiju.
  - Poveznice iz aplikacije i s `/izvjestaji/` na novu stranicu nisu dodane u ovom koraku (`compareLinks` je
    spreman); stranica je u karti stranica i u `llms.txt`.
- **Provjera:** tsc, eslint, prettier (L-144); vitest `src/seo` i `src/reports` (38 datoteka, 357 testova). Po
  L-145 stranica je sagrađena iz prave `energy/periods-….json` s produkcije i pročitana: 2026. prema 2025.
  (siječanj–studeni) 11,81 TWh, +4,2 %; studeni kroz osam godina; devet zemalja za 2025. (Albanija nema potpunu
  godinu, pa je nema). **Nađeno i popravljeno:** isti poziv „Složite vlastitu usporedbu…” stajao je četiri puta;
  ispod svake usporedbe sada je samo poveznica „Otvori ovu usporedbu u aplikaciji”.
- [x] Preview (#227, 23. 12.): obje stranice 200, Markdown kopija, karta stranica, kanonska adresa i `hreflang`;
  svaka od šest poveznica u aplikaciju ispisuje istu rečenicu nalaza; bez prelijevanja i grešaka.
- [x] Produkcija (spojeno 23. 12., 5de9798; build maina prošao): `/usporedbe/` i `/en/comparisons/` vraćaju 200,
  kao i `index.md`; obje su u `sitemap-*.xml`; engleska je u `llms.txt`.
- [x] `DATA_BASE_URL` (L-147): prvi `air-update` na `podaci.gridatlas.eu` (run 51254030835) prošao je bez
  upozorenja, 307 datoteka; `weatherYearsKept: 0` jednako je kao u runu prije promjene (51053999092).
  `energy-daily` i `osm-scheduled` još nisu imali run na novoj adresi.

### Poveznice na stranicu usporedbi (23. 12., vlasnik: „da, kreni s poveznicama na stranicu usporedbi”)

Stranica je bila dostupna samo preko karte stranica i `llms.txt`. Tri mjesta, sva preko `compareLinks`
(prazno kad stranice nema) ili `PATHS[lang].compare`:

- [x] Statična početna: u popisu poveznica, iza mjesečnih izvještaja (`seo/home.ts`).
- [x] `/izvjestaji/` i `/en/reports/`: ispod poziva na aplikaciju. `reportPages(site, related)` dobiva poveznice
  izvana (`seo/pages.ts`), jer `comparePages.ts` već čita `report.ts`; tako nema kružnog uvoza. Mjesečni
  izvještaji ostaju kakvi jesu.
- [x] Aplikacija, zaglavlje „Usporedbi”: „Usporedbe na jednoj stranici” / „Comparisons on one page”
  (`comparePageLink`), ispred „Mjesečni izvještaji”. Red je `flex-wrap`, pa se na mobitelu prelama.
- [x] Test u `comparePages.test.ts`; tsc, eslint, prettier, vitest `src/seo`, `src/reports`, `src/i18n`.
- [ ] CI e2e; preview: tri mjesta u oba jezika, mobitel bez prelijevanja.
- Izvan opsega: „Usporedbe” u zaglavlju statičnih stranica i dalje vode u aplikaciju (dogovoreno uz #227).

## `live-hourly` istječe: podaci uživo kasne satima — PLAN 2026-12-23 — ODOBRENO 23. 12. („da, odobren plan za live-hourly, kreni s kodom”); KOD GOTOV, čeka prvi run

**Nađeno:** 23. 12. u 09:29 UTC `live/current.json` na produkciji bio je od 05:13 UTC. Runovi u 06, 07 i 08 sati
prekinuti su na granici od 30 minuta. Istekli runovi po danu: do 19. 12. najviše dva, 20. 12. pet, 21. 12. sedam,
22. 12. deset, 23. 12. pet od prvih jedanaest.

**Uzrok (izmjereno na runovima 51254030786 i 51283910646):**
- Jedan run šalje 60 upita jedan za drugim (36 tokova, 16 cijena, 8 proizvodnja). Uspješan run bez ijednog
  ponavljanja trajao je 899 s, dakle oko 15 s po upitu.
- Kad platforma vrati HTTP 599, klijent čeka 60 s, pa 180 s, i cijeli red stoji. U prekinutom runu bilo je 11
  ponavljanja, oko 12,5 od 30 minuta čekanja. Ostatak je spor odgovor, oko 21 s po pokušaju: i bez čekanja trebalo
  bi oko 26 minuta.
- Naš kod za satne podatke se u tom razdoblju nije mijenjao (od 18. 12. samo zapis o rupama u cijenama, #173);
  usporila je platforma.

**Pristup (prijedlog):**
1. `live.py`: upiti idu kroz `ThreadPoolExecutor` s 4 radnika. Petlje i redoslijed ostaju isti, samo čitaju
   `.result()`, pa `NoData` i `EntsoeError` izlaze na istim mjestima kao sada. Čekanje jednog upita ne zaustavlja
   ostale. Kod greške koja ruši run preostali upiti se otkazuju.
2. `client.py`: `RateLimiter.wait` dobiva bravu, da ograničenje od 120 upita u minuti vrijedi za sve radnike zajedno
   (L-147). Trajanje svakog upita ide u dnevnik; danas uspješni upiti ne ostavljaju trag.
3. `live-hourly.yml`: `timeout-minutes` 30 → 50, kao rezerva. Ispod 60, jer novi run prekida stari.

**Očekivano:** uz iste odzive oko 4 minute za uredan run i oko 8 za run poput prekinutog. To vrijedi samo ako
platforma ne uspori kad dobije četiri upita odjednom, što nije provjereno.

**Razmotreno i odbačeno:**
- *Samo dulji rok:* uklanja dio prekida, ali podaci i dalje kasne pola sata i više.
- *Kraće čekanje kod 599:* upiti za cijene SI i RS vratili su 599 dvaput zaredom u razmaku od minute, pa bi se četiri
  pokušaja brzo potrošila i run bi pao. Klijent uz to dijele i ostali ENTSO-E poslovi.
- *Objava djelomičnih podataka:* mijenja što karta pokazuje; zasebna odluka ako ovo ne bude dovoljno.

**Rizici:** platforma može usporiti ili odbiti istodobne upite; tada se broj radnika smanjuje. Granica od 400 upita u
minuti nije blizu.

**Provjera:** testovi (isti dokument s jednim i s četiri radnika, `NoData`, greška tokena ruši run i otkazuje ostalo,
ograničenje brzine vrijedi preko niti); `ruff`, `mypy --strict`, CI na Pythonu 3.12 (L-149). Nakon spajanja pročitati
prvih nekoliko runova: trajanje, broj 599, trajanje po upitu. Run s grane objavljuje na produkciju, pa se ne pokreće
bez odobrenja vlasnika.

- [x] Odobrenje vlasnika (23. 12.)
- [x] Kod i testovi (grana `fix/live-hourly-slow`): `_side_by_side` i `WORKERS = 4` u `live.py`, brava u
  `RateLimiter`, zapis „ENTSO-E answer” (status, sekunde, upit bez tokena) za svaki odgovor, rok posla 50 minuta.
  Test brave ide na pravom satu: s lažnim je prolazio i bez brave.
- [ ] Prvi runovi nakon spajanja: trajanje, broj 599, sekunde po upitu.
- Vrijedi i za rekorde: `records.py` zove isti `collect`, pa i on šalje po četiri upita.
- Razlika: kad jedan smjer granice nema podataka, drugi se smjer ipak pita (prije se preskakao). Dokument je isti.
- Kad run padne na grešci, upiti koji su već poslani dovrše se (uključujući čekanje ponavljanja), a ostali se ne šalju.

## Punionice na širem prikazu i poveznice na zemlje (2026-12-23, vlasnik: „da, kreni s punionicama i poveznicama i isprazni predmemoriju”)

Nađeno provjerom produkcije nakon #230 i #231.

- **Punionice:** karta je na širem prikazu govorila da ih nema (u podacima ih je 20.332). Program karte koji čita
  mrežu punionica (`maplibre-gl-worker-*.js`) drži se sigurnosnog pravila (CSP) s kojim je sam isporučen. Datoteke u
  `/assets/` čuvaju se godinu dana, pa ga je Cloudflare isporučivao sa starim pravilom, bez `podaci.gridatlas.eu`
  (adresa promijenjena 22. 12.).
- [x] Predmemorija Cloudflarea ispražnjena samo za tu datoteku (23. 12.); sada stiže s novim pravilom.
- [x] `policyTag` (`vite/securityHeaders.ts`) i `worker.rolldownOptions` (`vite.config.ts`): ime datoteke nosi otisak
  pravila, pa promjena pravila daje novo ime. To pokriva i preglednike koji staru datoteku već imaju.
  Odbačeno: samo pražnjenje (ne dopire do preglednika) i kraće čuvanje `/assets/` (sve bi se češće preuzimalo).
- [x] **Poveznice na zemlje** na `/usporedbe/` i `/en/comparisons/` (po devet, 404): kod zemlje malim slovima; test
  da svaka poveznica vodi na stranicu koju build ima.
- [x] CI e2e; preview (#232): ime datoteke s otiskom, punionice na širem prikazu, svih 18 poveznica vraća 200.
- Usput upisano: pregled previewa za #230 obavljen je 23. 12. (HR i EN, obje teme, stare adrese); prvi run
  `live-hourly` nakon #231 trajao je 20 min (60 odgovora, 23 puta 599) i objavio podatke.

**Ostalo iz provjere, čeka vlasnika:** dva okidača `live-hourly` prekidaju jedan drugoga; gašenje neuspješnog runa i
nestabilan test iz #231; imena na osi i iznosi u „Ostalim izvorima” na usporedbama; izabrani gumb u svijetloj temi;
upozorenje za stare podatke na sloju tokova; navod izvora na 360 px.

## `live-hourly`: okidači, gašenje i nestabilan test (2026-12-23, vlasnik: „da, spoji #232 i kreni s PR-om za live-hourly”)

Nađeno pregledom #231 (agent) i potvrđeno u povijesti runova.

- [x] **Dva okidača:** Worker pokreće posao u :12, GitHubov raspored kad stigne, a noviji je prekidao stariji (danas
  09:52 → prekinut u 10:12). `cancel-in-progress: false`: noviji čeka; od onih na čekanju GitHub zadržava najnoviji.
  Odbačeno: ukinuti GitHubov raspored, jer je to rezerva ako token Workera istekne.
- [x] **Gašenje neuspješnog runa:** nit koja naiđe na konačnu grešku sama je zabilježi, pa nijedna ne uzima novi upit.
  Prije je stigla uzeti još jedan i čekati sva njegova ponavljanja (do 13 min). Upiti koji već traju i dalje se dovrše.
- [x] **Oba smjera granice jedan su posao:** drugi se smjer pita samo ako prvi ima podatke, kao prije #231. Uredan run
  više ne čeka upit čiji se odgovor ne koristi.
- [x] **Nestabilan test** iz #231 zamijenjen: broji odbijene upite (najviše jedan po niti), ne ovisi o brzini glavne niti.
- [ ] CI; nakon spajanja: GitHubov raspored usred runa ne prekida ga.

**Prva dva runa nakon #231** (oba uspjela, prije ih je pola istjecalo): 20 min (60 odgovora, 23 greške 599) i 25 min
(60 odgovora, 16 × 599 i 4 × 527). Odgovor traje oko 28 s, jutros s jednim upitom 15 do 21 s. Dva runa ne pokazuju
usporavamo li platformu sami; pratiti nekoliko dana, pa po potrebi `WORKERS` smanjiti na 2 ili 3.

## Usporedbe, korak 5: imena na osi, iznosi u „Ostalim izvorima”, izabrani gumb — PLAN 2026-12-23 — ODOBRENO 23. 12. („da, odobren plan s punim imenima, kreni s kodom”); KOD GOTOV

Nađeno pregledom #229 i #230 (agent, na podacima s produkcije). Zbrojevi, adrese i tekstovi su ispravni.

**Problemi:**
1. Os ispušta svako drugo ime kad najdulje ne stane (`charts.tsx`, `ticks`: Chart.js `autoSkip`). Engleski na 1366 px
   pokazuje 5 od 10 zemalja, mobitel 2 od 10. Istaknuti stupac (Hrvatska) može ostati bez imena. Na kartici mjeseca na
   360 px nedostaje oznaka 2026., godine o kojoj govori rečenica.
2. „Ostali izvori” su u studenome 2026. 21 % hrvatske proizvodnje (ugljen 7 %). Oblačić navodi samo imena, bez iznosa,
   isti popis za svaku zemlju, i one izvore koje zemlja nema. Na karticama mjeseca i zemalja iznosi su samo u CSV-u,
   iako komentar uz `foldSources` tvrdi da ih tablica čuva.
3. Izabrani gumb u svijetloj temi jedva se razlikuje od reda (kontrast ispune oko 1,1 : 1, ruba oko 1,3 : 1).
4. Nijedan test to ne bi uhvatio: `CompareView` nema test komponente, a e2e podaci nemaju godinu potpunu za dvije zemlje.

**Pristup:**
1. `StackedChart` dobiva neobavezno svojstvo `everyLabel` (`autoSkip: false, maxRotation: 90`); uključuju ga samo
   kartice mjeseca i zemalja. Ostali grafikoni (proizvodnja, zrak) ostaju isti. Na mobitelu se imena zemalja nagnu, pa
   je grafikon zemalja ondje viši (visina se odredi mjerenjem: površina stupaca ne manja nego danas). Slika PNG
   preuzima iste postavke.
2. `foldSources` u `rest` vraća i vrijednosti po izvoru; oblačić za svaki stupac navodi samo izvore koje taj stupac ima,
   od najvećeg, s iznosom. Komentar se ispravlja.
3. Izabrani gumb: rub u boji teksta, kontrast barem 3 : 1 u obje teme (provjera izračunom iz boja teme).
4. `CompareView.test.tsx` s lažnim grafikonom, kao `EnergyView.test.tsx`: oznake, istaknuti stupci, tekst oblačića,
   izbor godine na „Zemljama usporedno”, zamjena kad se izabere ista godina.

**Razmotreno i odbačeno:**
- *Kratice zemalja na mobitelu (HR, SI):* uredniji grafikon, ali slika spremljena s mobitela imala bi samo kratice.
- *Ime u dva retka:* na mobitelu se preklapaju (isprobano).
- *Izvori kao stupci tablice:* do dvanaest stupaca na mobitelu.

**Rizici:** viši grafikon pomiče sadržaj ispod sebe, pa visina mora biti zadana prije učitavanja (pomak rasporeda, #222).

**Provjera:** vitest, tsc, eslint, prettier; CI e2e; preview: HR i EN, obje teme, 360, 412, 1100 i 1366 px, sva imena na
osi, spremljena slika, oblačić za Kosovo bez izvora koje nema.

**Izvan opsega:** upozorenje za stare podatke na sloju tokova i navod izvora na 360 px (čekaju vlasnika).

- [x] Odobrenje vlasnika (23. 12.)
- [x] Kod i testovi (grana `feat/compare-axis-tooltip`): `everyLabel` u `StackedChart`; `foldSources` vraća izvore s
  vrijednostima; oblačić ih navodi po stupcu, bez onih koji se zaokruže na nulu; rub izabranog gumba u boji teksta;
  `CompareView.test.tsx` (4 testa).
- [x] Izmjereno lokalno na podacima s produkcije (360, 412, 1100, 1366 px, oba jezika): sva imena na osi, bez
  prelijevanja i grešaka. Grafikon zemalja na mobitelu viši je 100 px, pa su stupci na 360 px visoki oko 245 px
  (prije 218).
- [x] CI e2e i preview (četiri širine, oba jezika, svijetla i tamna tema); spojeno u #234. Spremljena slika nije
  zasebno provjerena

## Upozorenje kad podaci uživo kasne — PLAN 2026-12-23 (vlasnik: „da, napiši plan za upozorenje o starim podacima”) — ODOBREN

**Zašto:** 23. 12. ujutro podaci uživo stajali su više od pet sati. Semafor u statusnoj traci to je rekao („Podatak je
prestar…”, siva točka), ali ostatak stranice nije:
1. Traka uživo (tokovi i cijene) pisala je samo „Stanje: 23. 12. 2026. 06:13”. Karta za sadašnji sat nije imala
   strelica, bez objašnjenja zašto.
2. Ploča semafora ispod upozorenja i dalje kaže „Obnovljivi izvori **sada** daju 1.119 MW”, a naslov je „Koliko je
   struja sada zelena”.
3. „Ostatak dolazi iz mreže, u kojoj je u Hrvatskoj **sada** najviše…” (`HereCard`) opisuje sat izabran na klizaču, pa
   „sada” nije točno ni kad su podaci svježi, npr. za jučerašnji sat.

**Pravilo:** postojeće `STALE_AFTER_HOURS = 4` (`greenShare.ts`), isto kao za semafor, punionice i stranicu za učenje.
Za tokove se računa od kraja zadnjeg sata za koji je ijedna granica javila tok, a ne od vremena objave: posao može
uredno objaviti datoteku u kojoj novih tokova nema. Danas je zadnji tok u uredno objavljenoj datoteci star 1 do 2 sata,
a prije iduće objave do oko 3, pa upozorenje ne bi iskakalo u redovitom radu.

**Pristup:**
1. `data/live.ts`: `latestFlowHour(live, now)`, zadnji sat s bar jednim tokom, ne kasniji od sadašnjeg; null kad ga nema.
2. `LiveBar`: kad je stariji od 4 sata, na vrhu trake, izvan sklopljenih dijelova, upozorenje s ikonom u bojama `--warn-*`
   (kao „Stari su {days} dana” u statusnoj traci): „Podaci kasne: zadnji tokovi su od 05:00, prije 5 h.” i gumb „Prikaži
   taj sat”, koji pomiče klizač na zadnji sat s tokovima. `role="status"`. `now` stiže iz `App` (`liveNow`), pa se
   upozorenje pojavi i bez ponovnog učitavanja. Ne prikazuje se za povijesne dane ni dok se podaci učitavaju.
3. `GreenLight`: kad je podatak star, naslov i rečenica o kućanstvima govore o satu („U 05:00 obnovljivi izvori davali su
   1.119 MW…”), bez „sada”. Rečenica o svježim podacima ostaje ista.
4. `HereCard`: rečenica o mreži navodi sat na klizaču umjesto „sada”; vrijeme i sunce na tom mjestu ostaju „sada”, jer
   dolaze iz Open-Meteo za sadašnji trenutak.
5. Tekstovi u `hr.ts` i `en.ts`.

**Razmotreno i odbačeno:**
- *Pravilo po vremenu objave (`generatedAt`):* ne hvata objavu bez novih tokova.
- *Automatski skok na zadnji sat s podacima:* karta bi bez pitanja pokazivala prošlost kao sadašnjost.
- *Upozorenje preko cijele stranice:* podaci uživo samo su jedan sloj; ostalo na karti ne kasni.
- *Dojava vlasniku kad posao stane:* korisno, ali zaseban posao (radni tok, ne stranica).

**Datoteke:** `data/live.ts`, `panels/LiveBar.tsx` i `.module.css`, `panels/GreenLight.tsx`, `panels/HereCard.tsx`,
`panels/MixCard.tsx` (prosljeđuje sat), `app/App.tsx`, `i18n/hr.ts`, `i18n/en.ts`, testovi.

**Rizici:** traka na mobitelu postaje viša za jedan red, ali samo dok podaci kasne; e2e podaci uživo imaju svoj sat, pa
se provjeri da se u njima upozorenje ne pojavi neočekivano (L-146).

**Provjera:** vitest (svježe, točno 4 i više od 4 sata, bez ijednog toka, povijesni dan, gumb vodi na pravi sat, oba
jezika); tsc, eslint, prettier; CI e2e; preview s podmetnutom starom datotekom na 360 i 1366 px, obje teme.

- [x] Odobrenje vlasnika (23. 12.)
- [x] Kod i testovi. Odstupanja od plana: `HereCard` navodi sat iz kojeg je sastav mreže (`mix.index`), jer se zna vratiti
      na raniji sat od onoga na klizaču; na povijesni dan i on nosi datum. Kad nijedna granica nema toka, traka to kaže bez
      gumba. Sat koji više nije današnji nosi datum.
- [x] Lokalno s javnim podacima i satom preglednika pomaknutim 7 h (360 i 1366 px, hr/en, obje teme): upozorenje stoji,
      gumb vraća strelice, bez vodoravnog pomicanja i grešaka; sa svježim podacima upozorenja nema
- [x] CI e2e i preview; spojeno u #235; provjereno i na produkciji s pomaknutim satom.

## Jedna vremenska zona za sate podataka uživo — 2026-12-23 (vlasnik: „ujednači vremensku zonu na semaforu i traci uživo”)

Semafor je sat pisao u zoni posjetitelja, a klizač, karta i poveznice u zagrebačkoj. Sat sada svugdje piše zajednički
`i18n.time` (Europe/Zagreb, kao `i18n.date` i `i18n.dateTime`): semafor, gumbi sati s cijenom nula ili nižom, obavijest o
cijeni, dnevna kartica, punionice; edukacijska stranica ima istu zonu u svojoj skripti. Odbačeno: sve u zoni
posjetitelja, jer poveznice (`lt=`) i podjela na dane idu po Zagrebu.

- [x] Kod i testovi (puštani u UTC-u, Zagrebu i New Yorku)
- [x] CI e2e i preview; sat je jednak iz Zagreba, New Yorka i Tokija; spojeno u #236.

## Opisi stranica u rezultatima pretrage — PLAN 2026-12-23 (vlasnik: „da, napiši plan za opise stranica”) — ODOBREN 2026-12-23

**Nalaz** (SEO/GEO pregled 23. 12., 1.044 žive stranice: sve osim objekata i trafostanica, od njih po 150 po jeziku):
1. Prekinuto s „…”: 25 mjesečnih izvještaja u svakom jeziku, svih 10 engleskih projekcija i 10 engleskih stranica zemalja
   te većina krovnih stranica (cijene, usporedbe, proizvodnja, najveće elektrane, O karti, tranzicija…).
2. Prekratko: 10 hrvatskih projekcija ima 30 do 43 znaka („Srbija: tri scenarija do 2031.”), stranica BiH 54 i bez brojke.
3. Općenito: 7.286 stranica objekata (84 % karte stranica) završava s „Podaci, izvori i položaj na GridAtlasu”, iako
   zapis često zna status, operatora, godinu, napone ili mjesto na ljestvici.

**Uzrok:** `snippet()` (`markup.ts`) reže na 155 znakova: uzima cijele rečenice koje stanu, a kad prva ne stane, reže je
uz „…”. Zato duga prva rečenica daje prekid, a redni broj s točkom („2031. za instaliranu”) ili kratka prva rečenica
(BiH) ostavi samo početak. Tekstovi su pisani bez te granice i bez brojki.

**Pristup:**
1. *Pravilo za tekst:* prva rečenica je potpuna, stane u 155 znakova i kaže ono po čemu se stranica razlikuje, s glavnom
   brojkom gdje je ima. Ostatak opisa ide iza nje i ostaje u JSON-LD-u, Markdownu i slici za dijeljenje.
2. *Izvještaji:* udio obnovljivih i CO₂ intenzitet tog mjeseca („Studeni 2026.: obnovljivi izvori dali su 63,3 % struje u
   Hrvatskoj, CO₂ oko 203 g/kWh.”). *Projekcije:* sunce i vjetar u osnovnom scenariju. *Zemlje:* snaga u pogonu, broj
   elektrana i kilometri vodova. Brojke dolaze iz istih varijabli kao uvod stranice, ne računaju se drugi put.
3. *Krovne stranice:* skraćen tekst; umjesto nabrajanja deset zemalja „Hrvatska i devet zemalja regije”
   (`SCOPE_COUNT_WORD`). *Cijene struje:* bez današnje cijene, jer bi se opis mijenjao svaki dan, a tražilica bi
   pokazivala staru.
4. *Objekti:* iza imena, vrste, snage i zemlje dolaze poznate činjenice istim redom: status, godina, operator, naponi,
   mjesto na ljestvici („Najveća hidroelektrana u Hrvatskoj.”). Bez ijedne takve činjenice ostaje današnji završetak.
   Ništa se ne izmišlja da bi opis bio dulji.
5. `snippet()`: redni broj i godina s točkom nisu kraj rečenice kad iza njih slijedi malo slovo. Rezanje s „…” ostaje kao
   zaštita za neočekivano duga imena.
6. *Test koji to čuva:* za sve stranice iz testnih podataka, u oba jezika: opis bez „…”, najmanje 70 znakova (osim objekata
   bez dodatnih činjenica), bez dva ista opisa među stranicama koje nisu objekti.

**Razmotreno i odbačeno:**
- *Povećati granicu od 155:* tražilica bi sama odrezala tekst.
- *Uvod stranice kao opis:* uvodi su dulji i sadrže poveznice, pa bi se opet rezali.
- *Izbaciti tanke stranice objekata iz karte stranica:* tek nakon uvida u Search Console, zasebna odluka.
- *Izuzeti opis iz `pageHash`:* `lastmod` tada ne bi rekao istinu.

**Rizici:** `lastmod` se jednokratno mijenja na većini od 8.700 stranica i sve idu na IndexNow (granica je 10.000 po
zahtjevu). Opis s brojkom mijenja se kad i brojka, a tada se ionako mijenja i stranica. Hrvatski padeži: činjenice
se slažu kao zasebne kratke rečenice, bez sklanjanja imena. Google opis može zamijeniti svojim; učinak se vidi tek u
Search Consoleu nakon nekoliko tjedana.

**Datoteke:** `seo/markup.ts`, `copy.ts`, `assetPages.ts`, `assetFacts.ts`, `countryPages.ts`, `reportCopy.ts`, `report.ts`,
`projectionPages.ts`, `energyCopy.ts`, `comparePages.ts`, `capacityCopy.ts`, `gasPages.ts`, `gasPlaces.ts`, `lngPages.ts`,
`geothermal.ts`, `transition.ts`, `airPages.ts`, `learnPages.ts`, `tradePages.ts` i njihovi testovi.

**Provjera:** vitest, tsc, eslint, prettier; CI e2e; na previewu isto mjerenje kao 23. 12. (duljina, prekid i ponavljanje po
vrsti stranice) i ručno čitanje po tri opisa od svake vrste u oba jezika.

**Izvan opsega:** vidljivost e-adrese bez JavaScripta (postavka Cloudflarea), latinična imena elektrana (pipeline),
poveznice s drugih stranica.

**Odstupanja od plana:** mjesto na ljestvici dolazi odmah iza imena, a ne zadnje, jer najviše govori, a zadnja rečenica prva
ispada kad nema mjesta. Uz broj zemalja piše „Hrvatska i regija, deset zemalja”, kao na naslovnici. Usput ispravljeno:
elektrana tehnologije „Ostalo” više se ne zove najvećom u zemlji (L-156), ni u opisu ni u uvodu stranice.

**Mjerenje na svih 8.700 stranica** (lokalna izgradnja s podacima izdanja 20261221T122617Z): prekinutih 0, duljih od 155
znakova 0, kraćih od 70 znakova 12 (engleske stranice objekata bez ijedne dodatne činjenice), neispravnih 0. Od 3.643
objekta 2.170 ima barem jednu činjenicu, ostali zadržavaju opći završetak.

- [x] Odobrenje vlasnika („da, odobren plan za opise stranica, kreni s kodom”, 23. 12.)
- [x] Kod i testovi
- [x] CI e2e i preview

## Zadržavanje gradova kad JRC nije dostupan (2026-12-23, „da, napiši plan za zadržavanje gradova”) — ODOBREN 2026-12-23

**Povod:** JRC-ov poslužitelj (`jeodpp.jrc.ec.europa.eu`) od 23. 12. preusmjerava na obavijest „temporarily unavailable
until 4 January”. Korak „Cities” zato pada, a izgradnja je odbijena: „layer 'cities' disappeared (was 3738)” (run
51379702582). Zaštita je ispravna, ali dok traje ispad nema nijedne objave podataka, ni ručne ni tjedne (28. 12.).

**Cilj:** ispad JRC-a ne zaustavlja objavu ostalih podataka, a gradovi ostaju točni, sa svojim stvarnim datumom.

**Pristup:** kad izgradnja nema mapu s gradovima (`--cities`), a zna objavljenu verziju (`--baseline-url`), uzima
sloj gradova iz nje.
1. `baseline.py`: `Published` dobiva i ključ manifesta; čitanje sloja već postoji (`iter_layer`).
2. `schema.py`: `CityEnergy.from_feature`, obrat od `to_feature`. Svaki zapis opet prolazi pydantic provjeru.
3. `build.py`: `carry_cities` uzima samo gradove zemalja koje se grade. `retrievedAt` u izvoru zapisa i `release` i
   `fetchedAt` u manifestu ostaju izvorni, uz novo polje `carriedFrom` (oznaka objavljene verzije). Upozorenje u zapisniku.
4. **Granica od 60 dana** od `fetchedAt`: stariji se gradovi ne prenose, izgradnja se odbija kao danas i otvara se
   prijava. Tako trajna promjena adrese ili rasporeda kod JRC-a ne može ostati neprimijećena.
5. Radni tokovi: ponašanje bez izmjene (prazan `CITIES_DIR` već znači „nema mape”); ispravak komentara i `::warning` u
   koraku „Cities”, da se prijenos vidi u pregledu runa.

**Što se i dalje odbija:** preuzete, a neispravne datoteke (greška oblika nije ispad); objavljeni sloj koji se ne može
pročitati ili ima neispravan zapis; prva izgradnja bez objavljene verzije ostaje bez gradova, kao i danas.

**Provjereno prije plana:** svih 3.738 objavljenih zapisa pročitano je i vraćeno u `CityEnergy`; `to_feature` daje
isti zapis za svih 3.738. Objavljeno izdanje je `2026_Seventh_release`, preuzeto 21. 12. 2026., pa granica istječe 19. 2. 2027.

**Alternative:** (a) čekati 4. siječnja: nema koda, ali ni objave, a isti se ispad može ponoviti; (b) `allow_drop`:
gradovi bi nestali s karte, a zaštita bi se ugasila za sve slojeve; (c) JRC datoteke u vlastitom R2, kao EMODnet: još
jedna kopija i ručno osvježavanje, a isti podaci već su u objavljenoj verziji.

**Datoteke:** `pipeline/src/energymap/{baseline,build,schema}.py`, testovi `test_baseline.py`, `test_build.py`,
`test_cities.py`; komentari u `osm-build.yml` i `osm-scheduled.yml`; `tasks/lessons.md`.

**Rizici:** prijenos zakrije pravi kvar (upozorenje, `carriedFrom` i granica od 60 dana); djelomična izgradnja prenese
gradove drugih zemalja (filtrira se po zemljama, test).

**Provjera:** testovi (obrat zapisa, filtar zemalja, izvorni datumi, 60 i 61 dan, neispravan zapis, bez objavljene
verzije, uredno preuzimanje ima prednost); ruff, mypy, pytest; CI; probna izgradnja bez objave dok je JRC ugašen: 3.738
gradova, sloj jednak objavljenom. Tek zatim objava, koju je vlasnik odobrio („pokreni ručnu objavu podataka nakon
spajanja #238”).

- [x] Odobrenje vlasnika („da, odobren plan za zadržavanje gradova, kreni s kodom”)
- [x] Kod i testovi
- [x] CI i probna izgradnja bez objave
- [x] Spajanje i ručna objava podataka

## Izvori karte uvijek vidljivi na mobitelu (2026-12-23, „sredi kratice izvora na mobitelu na 360 px”)

**Nalaz:** na uskoj karti (do 640 px) izvori su bili sklopljeni iza (i), a `CLAUDE.md` traži da su uvijek vidljivi.
**Rješenje:** dok je puni navod sklopljen, lijevo od (i) stoji kratak redak s imenom svakog prikazanog izvora
(`shortAttribution`, `shortCredits`). Puni navod s licencijama i dalje se otvara na (i), i tada kratki nestaje. Isto
vrijedi na računalu kad MapLibre sklopi izvore nakon pomicanja karte.
**Odbačeno:** stalno otvoren puni navod (na mobitelu do sedam redaka nad kratkom kartom).
**Mjerenje lokalno, stvarni podaci:** 360 i 390 px, hr i en, sa slojem zraka i bez njega: jedan ili dva retka, u ravnini
s (i), bez prelijevanja i bez grešaka; visina ugla karte 76 px u oba slučaja.

- [x] Kod i testovi
- [x] CI e2e i preview; podloga MapTiler provjerena na gridatlas.eu nakon objave (#239)

## Latinična imena — PLAN 2026-12-23 (vlasnik: „kreni s latiničnim imenima elektrana”) — ODOBREN 2026-12-23

**Nalaz** (objavljeno izdanje 20261221T122617Z, izvještaj o spajanju tjednog runa 50777819894):
1. Ćirilično ime ima 247 objekata: 64 elektrane, 138 trafostanica, 24 distribucijske trafostanice, 19 rudnika i jama,
   2 punionice. Svi su u Srbiji, osim HE Zvornik (BiH). Uz to 114 zapisa ima ćiriličnog operatora, pa je
   „Електропривреда Србије” drugi operator od „Elektroprivreda Srbije”.
2. Tražilica karte ne nalazi ih latiničnim upitom: „Bajina Bašta” ne nalazi „ХЕ Бајина Башта”.
3. `normalize_name` (`conflate.py`) briše ćirilicu, pa takva elektrana pri spajanju s GEM-om vrijedi kao da nema imena:
   - 18 ih je spojeno samo po blizini ili snazi, bez provjere imena;
   - 7 vjetroparkova izostavljeno je s karte jer „Ветропарк Кошава” i „Kosava wind farm” nisu prepoznati kao isti.

**Pristup:**
1. *Preslovljavanje u pipelineu*, u `names.py`: srpska ćirilica u latinicu po utvrđenoj tablici (30 slova; Љ, Њ i Џ daju Lj, Nj
   i Dž, a među velikim slovima LJ, NJ i DŽ). Pismo se preslovljava jednoznačno, ništa se ne prevodi.
   Tekst sa slovom izvan te tablice (ruski, bugarski…) ostaje cijel kakav jest i broji se u statistici izgradnje.
2. *Na jednom mjestu*, pri čitanju OSM-a (`osm/extract.py`): ime je `name:sr-Latn` ako postoji i latinično je, inače preslovljeno
   `name`; operator se preslovljava. Tako ga dobivaju karta, tražilica, stranice, API i preuzimanja odjednom.
3. *Tražilica* (`web/src/data/search.ts`): upit na ćirilici preslovljava se istom tablicom, pa „Бајина Башта” i dalje nalazi.
4. *Spajanje s GEM-om* sada uspoređuje stvarna imena. Izračunato na 18 današnjih parova: 16 se slaže u potpunosti, a dva
   bi se rastala jer ih GEM zove po upravnom području (SE Saraorci i Solarni park Kladovo). Oba idu u
   `overrides/conflation.yaml` kao `force`.

**Što se još mijenja na karti:** Košava, Krivača i Alibunar mogu se spojiti s OSM-om. Tada dobivaju OSM položaj i adresu, a
stare adrese stranica preusmjeravaju se same (`seo/moved.ts`, 301). Ostali izostavljeni vjetroparkovi ostaju takvi ako
im se ime ne slaže. Točan popis daje probna izgradnja, ne ovaj plan.

**Razmotreno i odbačeno:**
- *Preslovljavati samo u webu:* spajanje i preuzimanja ostala bi na ćirilici, a tablica bi trebala na više mjesta.
- *Dodati polje s izvornim imenom:* novo polje u svim slojevima radi 247 zapisa. Stranica već vodi na OSM objekt, gdje je
  izvorno ime. Može se dodati kasnije.
- *Koristiti `name:en`:* prijevod nije ime i često nedostaje.
- *Popraviti „Resinﾏ solar project” (Italija):* pogrešan znak je u samom OSM-u i ondje se ispravlja.

**Rizici:** spajanje je najosjetljivije, zato probna izgradnja prije objave i usporedba svih parova. Naslovi i opisi oko 200
objekata mijenjaju se u oba jezika, što je i cilj. Wikipedijine poveznice (`sr:…`) su adrese i ostaju netaknute.

**Datoteke:** `pipeline/src/energymap/names.py`, `osm/tags.py`, `osm/extract.py`, `overrides/conflation.yaml`,
`web/src/data/search.ts` i testovi.

**Provjera:**
1. Testovi: svih 30 slova, dvoslovi među velikim slovima, miješano pismo („Енергиjа” s latiničnim j), navodnici, strana
   ćirilica, prednost `name:sr-Latn`, parovi Kostolac i Košava; u webu upit na oba pisma.
2. ruff, mypy, pytest; vitest, tsc, eslint, prettier; CI.
3. Probni `osm-build` iz grane s isključenom objavom: popis spojenih i izostavljenih prije i poslije, bez ijednog izgubljenog
   para i bez ćirilice u imenima i operatorima (osim prebrojenih iznimaka).
4. Nakon spajanja PR-a objava ide ručnim runom ili tjednim (28. 12.), prema odluci vlasnika.

- [x] Odobrenje vlasnika („da, odobren plan za latinična imena, kreni s kodom”)
- [x] Kod i testovi
- [x] Probna izgradnja bez objave i usporedba parova
- [x] CI
- [x] Objava podataka i provjera na gridatlas.eu

**Probna izgradnja bez objave (run 51388674471, 23. 12.; bez gradova, jer je JRC ugašen do 4. siječnja):** ćiriličnih
imena i operatora 0 u svih 10 slojeva. Spojenih parova s GEM-om 1.235 (prije 1.231): novi su Košava, Kovačica, Krivača i
Alibunar I, sva četiri s istim imenom u oba izvora; zato s karte odlaze njihova četiri GEM zapisa. Zbog imena nije
izgubljen nijedan par. Pest V i XXI (Mađarska, bez imena) prešli su na nove OSM obrise istih elektrana.

## Put do „Usporedbi” i „Zraka” na mobitelu (2026-12-23, „sredi put do Usporedbi i Zraka na mobitelu”)

**Nalaz:** do 480 px gumbi „Usporedbe” i „Zrak” bili su skriveni, a s „Proizvodnje kroz vrijeme” do njih nije vodila
nijedna poveznica.
**Rješenje:** izvan karte nema tražilice, pa njezin red u zaglavlju na mobitelu drži kartice „Proizvodnja kroz
vrijeme”, „Usporedbe” i „Zrak”. S karte se do njih dolazi u dva dodira. Zaglavlje karte i računala ostaje isto.
**Odbačeno:** treći i četvrti gumb u prvom redu (na 360 px guraju ime stranice); izbornik „Više” (skriva što nudi).
**Mjerenje lokalno:** 320 i 360 px, jedan redak, visina gumba 38 px, bez prelijevanja i grešaka.

- [x] Kod i testovi
- [x] CI e2e i preview

## Oznake „danas” i „jučer” oko ponoći (2026-12-23, „sredi oznake danas/jučer oko ponoći”)

**Nalaz:** oznaka dana na klizaču uživo računala se prema srednjem danu dokumenta. Od ponoći do sljedećeg satnog
dokumenta jučerašnji dan zvao se „danas”, a današnji „sutra”.
**Rješenje:** `dayOf` računa prema satu u zoni podataka; dan dalji od jučer i sutra piše se datumom. Semafor uspoređuje
„Prema istom satu dan prije”, bez „danas”. Stranica cijena u stupcu za sutra ima datum. L-157.

- [x] Kod i testovi
- [x] CI e2e i preview (sat pomaknut iza ponoći)

## Zaglavlje na 320 px (2026-12-23, „sredi zaglavlje na 320 px”)

**Nalaz:** na 320 px ime je završavalo 2 px ispod okvira s gumbima stranica. Od 340 px naviše mjesta ima dovoljno.
**Rješenje:** do 340 px rub zaglavlja je 8 px (umjesto 10), a razmak stupaca 6 px (umjesto 10). Razmak imena i gumba
sada je 6 px; gumbi i veličina imena ostaju isti.

- [x] Mjereno na 320, 340, 360 i 390 px, karta i proizvodnja, oba jezika
- [x] CI e2e i preview

## Točnost podataka — PLAN 2026-12-24 (vlasnik: „bilo bi dobro da provjerimo podatke”; „da” na plan i ispravak zareza)

**Polazište:** provjera objave 20261223T193440Z (oznake iz OSM-a za 1918 elektrana, zbrojevi prema ENTSO-E A68). Zbroj na
karti prema ENTSO-E-u: BiH hidro 3144 / 2148 MW, Kosovo ugljen 2090 / 1288, Srbija ugljen 6782 / 6010, Crna Gora hidro
749 / 649. Hrvatska nema grešaka ove vrste.

### T-1 Decimalni zarez (PR 1)
- [x] „0,777” i „0.777” su decimalni; „1,122 MW” je dvosmislen, bez snage. Napon („110,000”) ostaje u tisućicama. L-159.
- [x] CI

### T-2 Dvostruki zapisi, zemlja i status (PR 2)
- **GEM-ov zapis za dvije elektrane** (Nikola Tesla A+B 3066 MW, Kostolac A+B 1360 MW), a OSM ih crta zasebno. Provjeriti
  jedinice u GEM-ovoj tablici. Novi ključ `covers` u `overrides/conflation.yaml`: GEM zapis pripada navedenim OSM
  elektranama; svaka zadržava svoju snagu iz OSM-a, a GEM zapis ne postaje treća elektrana.
- **Isti objekt iz oba izvora:** Kosova A i Moglicë kroz postojeći `force`.
- **Isti objekt dvaput u OSM-u** (Rama, Grabovica, Bočac, Mostar, Peć Mlini; Kosova A i kao relacija bez snage): pravilo
  spaja samo relaciju i njezin član ili dva obrisa iste vrste do 0,3 km s istom snagom i sličnim imenom; ostaje zapis s
  GEM-om. Prije pravila izmjeriti sve parove (189 kandidata, 149 u Italiji): susjedni Limberg II i III moraju ostati dva.
- **HE Trebinje I:** ENTSO-E i GEM kažu BiH, pojednostavljena granica Crna Gora. Za spojene elektrane vrijedi isto pravilo
  granice kao za one samo iz GEM-a (`gem_country`).
- **Solar4Kosovo 1 „planned”:** status iz imena samo ako OSM nema oznaku statusa; provjeriti koliko ih je takvih.
- **Provjera ubuduće:** korak u izgradnji uspoređuje zbroj po zemlji i vrsti s `energy/capacity.json` i javlja upozorenje
  (ne ruši build: krovne elektrane i godina podataka daju opravdane razlike). Prag odrediti mjerenjem.
- [x] Mjerenje parova i GEM jedinica; kod i testovi

**Izvedeno 24. 12. (odstupanja od plana i zašto):**
- **Umjesto ključa `covers`: GEM lokacija se dijeli po mjestu** (`SITE_GAP_KM` = 2,7 km). GEM za svaku jedinicu daje
  vlastite koordinate, pa Kostolac B dobiva točnih 1050 MW (OSM ima zastarjelih 697), a Nikola Tesla B 1300 MW. Tako se
  dijele 23 lokacije, uglavnom faze vjetroelektrana i planirani projekti. Usput nestaje još pet dvostrukih zapisa:
  GEM-ova „Vlasina” (129 MW) bile su Vrla 1–4, a drugo mjesto Obersiebenbrunna (21 MW) već je bilo u OSM-u. Drugo
  mjesto ima oznaku `gem:L1…-G…:status`; stara adresa ostaje prvom. Mjesta bez OSM para razlikuje naziv faze u
  zagradi: „Vjetroelektrana Zadar (2)” i „(3)”.
- **Dvaput u OSM-u:** ista imena (bez vrste objekta, ali s rednim brojem), ista vrsta, do 0,2 km, ista snaga ili jedna
  nepoznata; ne vrijedi za sunce, vjetar i baterije. Spaja 13 zapisa, a Rama i Roncovalgrande upisane su ručno (`same`).
  Prag sličnosti imena nije dovoljan: Limberg II i 3 te Ozalj I i II ostaju zasebni. Stare stranice dobivaju 301.
- **`force`:** Kosova A, Moglicë i Limberg II (njegovih 480 MW bio je uzeo stariji Limberg).
- **Zemlja na granici:** HE Trebinje I → BiH, HE Zvornik → Srbija, VE Kamensko → Hrvatska, jedna sunčana → Mađarska.
- **„- planned” na kraju imena:** dvije elektrane na Kosovu; Solar4Kosovo se time spaja s GEM-ovim projektom.
- **Provjera ubuduće:** `energymap capacity-check` ispisuje gdje karta ima barem 10 % i 100 MW više od ENTSO-E-a, a
  upozorava samo na ono čega na objavljenoj karti nije bilo (stalnih razlika je petnaestak). Nikad ne ruši izgradnju.
- **Simulacija na objavljenim podacima (MW, prije → poslije / ENTSO-E; uključuje i zarez iz T-1):** BiH hidro 3144 →
  2133 / 2148; Kosovo ugljen 2090 → 1290 / 1288; Crna Gora hidro 749 → 649 / 649; Srbija ugljen 6782 → 4785, a s
  kosovskim blokovima koje Srbija prijavljuje 6073 / 6010; Slovenija hidro 1879 → 1207 / 1293.
- [ ] CI i probna izgradnja bez objave; nakon odobrenja objava podataka

**Ostaje otvoreno:** Srbija hidro 4007 / 3184 MW (Đerdap I u OSM-u nosi snagu cijele brane, s rumunjskom stranom);
HE Perućica je u GEM-u reverzibilna, a nije; SE Novalja ima dva obrisa od 21 MW na 0,5 km, nejasno je li to jedna.

### T-3 Uživo i zrak (PR 3)
- **Lažne nule:** Crna Gora je 24. 12. od ponoći do 7 h imala hidro i lignit točno 0 MW, sat prije 298 i 202. Prvo
  pročitati ENTSO-E zapis za taj raspon i vidjeti ispravljaju li se nule kasnije. Prijedlog: sat u kojem sve upravljive
  vrste koje su radile sat prije istodobno padnu na točnu nulu smatra se neprijavljenim; semafor i karta tada pišu da
  podataka nema. Paziti na stvarne ispade: jedna vrsta na nuli nije dovoljna.
- **Zrak i 429:** Open-Meteo je u 07:12 odbio upit i srušio cijeli posao. Jedan ponovni pokušaj uz `Retry-After`, kao u
  `iszz.py`; ako i on padne, mjerenja se objavljuju, a vrijeme ostaje zadnje objavljeno i to piše u zapisu.
- [x] Kod i testovi

**Izvedeno 24. 12.:**
- **Nule su privremene.** Dnevna datoteka iz 07:28 imala je za cijeli 23. 12. hidro i lignit 0, a podaci uživo iz 09:13
  za isti dan oko 400 i 200 MW. Zato uvjet „radile su sat prije” nije dovoljan: jutros su oba dana u prozoru bila na
  nuli. Pravilo: ako zemlja ima barem dvije upravljive vrste i sve su u nekom satu točno 0, sat nije prijavljen
  (`without_placeholder_zeros`). Jedna vrsta na nuli ostaje ispad. Cijena: stvarni zastoj cijele zemlje bio bi praznina.
- **Povijest se ne dira.** U dnevnim podacima od 2015. takvih je dana 19 (svi Crna Gora, 2015. do 2020., bez dva
  sadašnja) i mogu biti stvarni: Pljevlja u remontu, hidroelektrane miruju, struja se uvozi. Grafovi proizvodnje zato
  mogu za Crnu Goru dan-dva pokazivati nulu, dok sljedeće dnevno osvježavanje ne donese prave brojke.
- **Zrak:** nakon 429 jedno čekanje po runu (`Retry-After` ili 61 s). Odbije li opet, ostali gradovi ne pitaju servis,
  a svaki zadržava zadnje objavljeno vrijeme; karta uz njega već piše sat. Mjerenja se objavljuju u svakom slučaju.
- [ ] CI; nakon spajanja provjera prvih runova `live-hourly` i `air-hourly`

**Izvan opsega:** 99 elektrana kojima se GEM i OSM razlikuju više od 30 % (npr. TE Šoštanj 684 / 1029 MW): izvori se
razlikuju i traže odluku od slučaja do slučaja. Na kartu ide sve tek nakon objave podataka, uz odobrenje vlasnika.

## Instalirana snaga: Italija 2027. i Austrija, plin — PLAN 2026-12-24 (vlasnik: „da, napiši plan i kreni s kodom za Italiju i Austriju”)

**Cilj:** stranice ne prikazuju očito krivu godinu, a na karti nema ugašenih i dvaput upisanih austrijskih elektrana.

### I-1 Italija (PR A, od `main`)
- **Nalaz:** ENTSO-E za Italiju 2027. ima vjetar 6.486 MW (2026.: 12.905), sunce 5.406 (11.872), „ostalo” 10.462 (70) i
  ukupno 134.164 (107.858). Terna krajem studenoga 2026. navodi oko 14,1 GW vjetra. Na `/zemlja/it/` i `/proizvodnja/it/`
  piše „na početku 2027. … 134,16 GW”. Provjera `MIN_KEPT` hvata samo pad ukupnog zbroja.
- **Pravilo:** godina u kojoj vjetar ili sunce padnu za više od četvrtine i 200 MW prema zadnjoj prihvaćenoj ne ulazi u
  dokument. Od 2015. to pogađa samo Italiju 2027. Ostali izvori se ne gledaju: elektrane na ugljen se gase, a zemlje
  premještaju snagu među vrstama (BiH 2022., Italija 2016.).
- Zadržana godina upisuje se u `withheld` (zemlja, godina, razlog), pa je objava ne broji kao izgubljenu i ne treba
  `--allow-drop`. Kad ENTSO-E ispravi podatak, sljedeći mjesečni posao godinu uzima sam.
- **Odbačeno:** ručni popis krivih godina (treba ga netko brisati); prag za ukupni iznos (ovdje je zbroj porastao).
- **Datoteke:** `entsoe/installed.py`, `cli.py` (ispis), testovi. Web se ne mijenja.
- [x] Mjerenje; kod i testovi
- [ ] CI; nakon odobrenja posao `capacity-monthly` (ili redovni 3. 1.) i provjera obiju stranica

### I-2 Austrija (PR B, na grani #247 jer dira iste datoteke)
- Linz-Mitte (OSM 251 + GEM 217 MW) i Voestalpine Linz (267 + 153 MW): `force`.
- Korneuburg (455 MW: jedan blok srušen, drugi trajno ugašen) i Dürnrohr (352 MW: ugljen ugašen 2019.) u OSM-u nose
  oznaku elektrane u pogonu. Novi ključ `closed` u `overrides/conflation.yaml`, s obaveznom poveznicom na izvor.
- **Rizik:** u Dürnrohru i dalje radi spalionica otpada; nestaje s karte dok je OSM ne upiše zasebno.
- [x] Kod i testovi; CI (#250)

**Izvan opsega:** dvostruke talijanske vjetroelektrane u GEM-u; oznaka približnog položaja (oko 1.050 elektrana na 90 točaka).

## Talijanske vjetroelektrane — PLAN 2026-12-24 (vlasnik: „da, napiši plan i kreni s kodom za talijanske vjetroelektrane”)

**Cilj:** isti vjetropark nije dvaput na karti i nijedan ne stoji u točki koja nije mjesto.

- **Nalaz:** GEM isti park vodi pod imenom mjesta i ponovno pod tvrtkom ili suvlasnikom. Osam parova (oko 292 MW)
  potvrđeno je javnim izvorima; šest od njih, uključujući Agrigento / Wind Power Sud, u Alerionovu prospektu iz 2022.
- **Rješenje:** `same` prihvaća i GEM zapise; izvor stoji uz par. Izvor nestalog zapisa ostaje na preostalome, pa stara
  stranica dobiva 301, a planirani dio nestalog zapisa prelazi na preostali.
- **`nowhere`:** deset elektrana (336 MW: devet vjetroparkova i sunčana Montalto Cassiopea) GEM drži u točki 42.6384,
  12.6743, sredini Italije. Ostaju izvan karte dok ne dobiju mjesto; popisane su u `conflation.json` pod `gemMisplaced`.
- **Odbačeno:** pravilo „ista točka i snaga” spojilo bi različite parkove (Troia, Carluva i Faeto Ampliamento, po 12 MW).
- **Posljedica:** vjetra u Italiji bit će još manje nego kod ENTSO-E-a; zbroj time nije točniji, ali zapisi jesu.
- [x] Kod i testovi; simulacija
- [ ] CI; objava s redovnom izgradnjom nakon odobrenja

**Nedokazani parovi (ne diraju se):** Maida Cortale / Maida & Maida Ampliamento 56 MW, Marsica 2 / Marsica II 28 MW,
Altopiano Petrasi / Agrigento 34 MW. **Izvan opsega:** oko 1.050 elektrana u središtima pokrajina; dvije točke u
sredini BiH, na kojima stoje samo projekti.

## Približni položaji elektrana — PLAN 2026-12-24 (vlasnik: „da, pokreni osvježavanje i napiši plan za približne položaje”)

**Cilj:** karta i stranice kažu kad mjesto elektrane nije točno, a talijanske sunčane elektrane stoje u svojoj općini, ne u
središtu pokrajine. Kod tek nakon odobrenja.

### Nalaz (izgradnja 20261224T092534Z, GEM rujan 2026.)
- GEM uz svaku elektranu piše je li položaj točan ili približan. Taj podatak danas služi samo spajanju s OSM-om.
- Približan položaj ima **1.582** elektrana koje su na karti samo iz GEM-a: Italija 1.327 (sunce 1.137, vjetar 172), BiH 56,
  Srbija 51, Hrvatska 46, Crna Gora 28, Albanija 28, Austrija 15, Slovenija 12, Mađarska 11, Kosovo 8.
  Još 35 ih je spojeno s OSM-om; one stoje na OSM-ovu mjestu i ne diraju se.
- Stranica takve elektrane piše koordinate na pet decimala i isto daje tražilicama (`GeoCoordinates`). `nearby.py` za nju
  može navesti „najbližu trafostanicu” izračunatu od krive točke.
- Talijanska imena glase „općina pokrajina solar farm” („Canino Viterbo solar farm I”). Od 1.066 sunčanih u pogonu s
  približnim položajem općina se jednoznačno nalazi za **953** (3.062 MW, 592 općine). Pomak je u sredini 20,5 km; 487 bi
  ih se pomaklo više od 20 km. Danas ih je najviše 39 na jednoj točki, nakon pomaka 12.
- Središte općine nije mjesto elektrane: kod 32 elektrane s točnim položajem i imenom općine razlika je u sredini 6 km.

### P-1 Oznaka približnog položaja (PR A)
- **Podaci:** `PowerPlant.location_accuracy`: `exact`, `approximate` ili `municipality`, zadano `exact`. Postavlja ga
  `gem_only_plant`; spojeni zapis ima OSM-ov položaj, dakle `exact`. Polje ide u GeoJSON, NDJSON, pločice i opis API-ja.
- **Stare izgradnje:** polja nema, pa web ne piše ništa. Web mora biti objavljen prije podataka.
- **Karta:** u ploči s detaljima redak „Položaj je približan”. Izgled točke se ne mijenja u ovom koraku.
- **Stranica elektrane:** umjesto koordinata na pet decimala „oko 41,46, 13,01 (približno)”; `GeoCoordinates` se
  izostavlja, jer strukturirani podatak nema mjesto za ogradu.
- **`nearby.py`:** elektrana koja nije `exact` ne dobiva najbližu trafostanicu ni vodove.
- **Pregledati prije koda:** `products.py`, `springs.py`, `datacenters.py`, `union.py` i popis elektrana oko grada; gdje se
  računa udaljenost, približna elektrana ne ulazi ili nosi ogradu.

### P-2 Talijanske sunčane elektrane u svoju općinu (PR B, nakon P-1)
- **Izvor općina:** GeoNames (CC BY 4.0), sažet u datoteku `pipeline/src/energymap/gem/italian_towns.csv` (`pipeline/data/` git zanemaruje): općina, pokrajina, položaj sjedišta,
  datum preuzimanja. Skripta za obnovu ide uz nju; izgradnja ne ovisi o tuđem poslužitelju. GeoNames ulazi u
  atribuciju na karti, u manifest i na stranicu o izvorima.
- **Pravilo:** Italija, sunce, `approximate`; ime bez vrste objekta i rednog broja mora biti točno „općina pokrajina” ili
  samo općina čije je ime u Italiji jedinstveno. Sve ostalo ostaje gdje jest, s oznakom iz P-1.
- **Kada:** nakon spajanja s OSM-om (`conflate`, korak 4), pa pomak ne stvara nova spajanja s krovovima u središtu mjesta.
- **Prikaz:** `municipality` uz ime općine: „U općini Canino; točno mjesto nije poznato”.
- **Zapis podrijetla:** uz GEM dodati i GeoNames kao izvor položaja (`source_id` je njegov broj).
- **Preklapanje** iz iste općine ostaje: točke se ne razmiču, jer bi razmak bio izmišljeno mjesto.

### Razmotreno i odbačeno
- Premještanje bez oznake: krivo mjesto postalo bi manje krivo, a i dalje bi izgledalo točno.
- Micanje svih približnih s karte: nestalo bi 1.582 elektrana. `nowhere` ostaje za točku u sredini zemlje.
- Labavije pravilo („općina i još nešto” u imenu): na 107 elektrana promašaji idu i do 950 km.
- Upit na mrežni geokoder pri svakoj izgradnji: spor je i ovisi o tuđem poslužitelju.

### Rizici
- Promjena općina ili pokrajina (Sardinija) ostavlja dio imena bez para; tada elektrana ostaje na staroj točki. Izvješće
  izgradnje ispisuje broj premještenih i nenađenih.
- Novo polje mijenja javni API: samo se dodaje, ništa se ne preimenuje.
- Broj elektrana oko gradova i zbrojevi po dijelu karte (`plantgrid`) promijenit će se za Italiju; zbrojevi po zemlji ne.

### Provjera
- Testovi: tri vrijednosti polja, stari zapis bez polja, ime s pokrajinom, dvije općine istog imena, ime bez para, spojena
  elektrana, `nearby` bez približnih; web testovi za ploču i stranicu na oba jezika.
- Simulacija na objavljenim podacima: broj premještenih, zbroj MW po zemlji nepromijenjen, nijedna izvan Italije.
- Ručno pet elektrana iz različitih pokrajina; probna izgradnja bez objave.

- [x] P-1 kod i testovi. Polje ima `exact` i `approximate`; `municipality` dolazi tek s P-2. Popis „U blizini” na
  stranicama izostavlja približne elektrane u oba smjera, jer i on navodi udaljenost.
- [ ] P-1 CI, web na produkciji
- [x] P-2 datoteka općina, kod i testovi. Odstupanje od plana: nema treće vrijednosti `municipality`; zapis ostaje
  `approximate` i nosi ime općine, pa ni web iz P-1 premještenu elektranu ne bi prikazao kao točnu.
  Pomak dobiva **909** elektrana (886 u pogonu, 2.912 MW, 611 općina), u sredini 22 km; zapisi i zbrojevi isti su kao bez
  pomaka. Manje od 953 iz nalaza: 151 elektrana nosi ime koje je i općina i pokrajina („Padova solar farm VI”), pa ostaje
  gdje jest. Zato su dodani Rim, Firenca, Reggio i Sardinija, gdje GEM pokrajinu zove drukčije. „Sud Sardegna” ide i do
  190 km, jer je GEM cijelu drži kod Sassarija. Premještena elektrana ne izbacuje OSM-ove „site” relacije u blizini.
- [ ] P-2 probna izgradnja bez objave, CI
- [ ] Objava podataka uz odobrenje vlasnika

**Izvan opsega:** spajanje s oko 6.000 OSM obrisa sunčanih elektrana bez snage (638 od 953 imaju barem jedan do 4 km od
općine, pa je dio vjerojatno prikazan dvaput); talijanski vjetroparkovi i ostale zemlje, čija imena ne sadrže općinu.

## Dvostruke sunčane elektrane — PLAN 2026-12-24 (vlasnik: „da, napiši plan i kreni s kodom za dvostruke elektrane”)

**Cilj:** velika sunčana elektrana stoji na karti jednom, s točnim mjestom iz OSM-a i podacima iz GEM-a.

### Nalaz
- **Talijanske male:** 5.932 OSM obrisa bez snage. U 117 općina s jednom GEM elektranom i jednom skupinom obrisa snaga se slaže
  s površinom (0,4 do 0,7 MW/ha) u 62; slučajno bi oko 16, pa je pouzdanost oko 75 %. Na elektranama s poznatim mjestom: 25
  pogodaka, 8 promašaja. **Ne spajamo ih po površini:** svaki četvrti par bio bi kriv.
- **Velike:** četiri elektrane na karti su dvaput, ukupno oko 274 MW.

| Elektrana | Dokaz | Odluka |
|---|---|---|
| Troia (IT), 103 MW | OSM i GEM: Iren, 103 MW; GEM-ova točka pala je na tuđi obris od 1,8 ha | `force` |
| Kaposvár (HU), 100 MW | isti vlasnik (Genertec), snaga i godina 2021.; 0,5 km | `force` |
| Tapolca (HU), 60 MW | isti vlasnik (Enlight) i snaga; 0,8 km | `force` |
| Kosovo II / Serbia I (XK), 10,6 MW | ista točka, snaga i godina; GEM je vodi pod dvije države | `same` |

- **Montalto di Castro nije dvojnik nego krivo spajanje:** park iz 2009. nosio je podatke Iberdroline elektrane iz 2022.
  Dobiva svoju prvu fazu (Cassiopea, 24 MW), a Iberdrolina ostaje zaseban zapis. Zbroj se ne mijenja.
- **Porto Torres (Eni, 31 MW) i Fiume Santo (E.ON, 28 MW)** ostaju: različiti vlasnici i odvojeni obrisi.

### Razmotreno i odbačeno
- Širi polumjer za istu snagu: na 1 do 4 km u Italiji i Mađarskoj ima susjednih elektrana slične snage.

### Provjera
- Simulacija: zbroj pada samo za ove parove, nijedna odluka nije neiskorištena, stare adrese imaju preusmjeravanje.
- Probna izgradnja bez objave.

- [x] odluke u `overrides/conflation.yaml`
- [ ] CI, probna izgradnja

## Snaga elektrana: ispravci — PLAN 2026-12-24 (vlasnik: „da” na plan za ispravak snaga; kod tek nakon odobrenja)

**Cilj:** elektrana na karti ima snagu koju potvrđuje vlasnik ili regulator, a dijelovi iste elektrane ne broje se dvaput.

### Nalaz
Snagu i u OSM-u i u GEM-u ima 523 spojenih elektrana; kod 83 se razlikuje više od 30 %. Kad GEM ima snagu, vrijedi njegova.
To je najčešće dobro (GEM je noviji), a griješi u tri slučaja: GEM-ov zapis obuhvaća više faza koje OSM crta zasebno, GEM ima
krivu brojku, ili je spojen s krivom elektranom.

### Nova vrsta odluke: `capacity`
Popis u `overrides/conflation.yaml`: `plant` (id na karti), `mw`, po potrebi `year`, i obvezna poveznica `source` (https).
- Primjenjuje se u `conflate` na samom kraju, nakon spajanja, pa ne mijenja koji se zapisi spajaju.
- Podrijetlo zapisa ostaje OSM + GEM; izvješće izgradnje ispisuje staru i novu snagu uz poveznicu.
- Odluka čija elektrana više ne postoji, ili je podatak već jednak, prijavljuje se kao neiskorištena, kao i kod ostalih.
- Neispravan zapis (snaga ≤ 0, bez poveznice, ista elektrana dvaput) zaustavlja izgradnju.

| Elektrana | Sada | Bit će | Izvor |
|---|---|---|---|
| Marghera Levante (IT) | 1.546 | 780, 2023. | Edison: novi blok 780 MW, stari se gase |
| Limberg I, Kaprun (AT) | 260 | 160 | Verbund, 13. 11. 2025. |
| Trebinje I (BA) | 100 + 168 | 168 | elektrana: 2×54 + 60 (DERK navodi 171), uz `same`, vidi dolje |
| Doblar 1 (SI) | 70 | 30 | SENG; Doblar 2 (40) je zaseban zapis |
| Ashta 2 (AL) | 45 | 26,5 | Verbund: obje zajedno 53 MW |
| Söjtör 2 (HU) | 45 | 25 | MET: cijeli park 45 MWp; ostalih 20 je zaseban zapis |
| Poysdorf-Wilfersdorf III (AT) | 70 | 25,6, 2013. | faze I, II i V su zasebni zapisi |
| Steinberg-Prinzendorf II (AT) | 52 | 12 | faza III je zaseban zapis |
| Kreuzstetten I (AT) | 42 | 20 | faza IV je zaseban zapis |
| Lumen Park Szolnok (HU) | 19 | 138 | meteocontrol: 138 MWp (vršna snaga panela) |

### Postojećim odlukama
- `same`: Trebinje I (`way/180233569` i `relation/17686264`); Nove 71 (GEM `L100001046222` i `L100001025687`, oba 1971.).
- `force`: San Floriano kod Egne (`way/32027443`) dobiva GEM-ov zapis od 180 MW, pa Vecchia ostaje na svojih 4 MW;
  Mazara del Vallo (45 MW, Edison, 2022.) i Fiume Santo, vjetar (30 MW), svaka uz svoj GEM-ov zapis.
- `never`: Alibunar I (RUDIS, 9 MW, 2023.) i GEM-ov Alibunar (Elicio, 42 MW, 2018.) dvije su elektrane.

Dürnkrut je izbačen pri provjeri izvora: Simonsfeld ondje ima tri faze (40,1 MW), a drugi je GEM-ov zapis (31 MW) od tvrtke W.E.B.

### Izvan opsega: nije dokazano
Lanzada, Mese, Avise, Innerfragant, Reißeck, Szügy i Peruća (GEM 42, OSM 61,4; proizvođački podatak 2×30,7) ostaju dok se ne nađe
podatak vlasnika. Razlike malih sunčanih elektrana (gotovo sve ispod 10 MW) ne diraju se.

### Razmotreno i odbačeno
- Uvijek uzeti OSM-ovu snagu: kod Kostolca B, Šoštanja, Theißa i EL-TO-a zastarjela je.
- Automatski oduzimati faze: imena i brojevi faza ne podudaraju se dovoljno; svaki se slučaj potvrđuje rukom.
- Posebna vrsta odluke za faze: `capacity` daje isti rezultat s manje koda.
- Zbrajati samo odabrane GEM-ove jedinice: kod Doblara jedinice nemaju imena.

### Rizici
- Ručna snaga može zastarjeti: zato poveznica i prijava kad se izvori slože.
- Szolnok je u MWp, a većina ostalih u AC; uz odluku stoji napomena.

### Provjera
- Testovi: primjena, godina, neiskorištena odluka, neispravan zapis, elektrana koje nema, uz `same` istog zapisa.
- Prije unosa svaka se poveznica otvori i brojka potvrdi; bez potvrde elektrana prelazi u „nije dokazano”.
- Simulacija: mijenjaju se samo navedeni zapisi, ukupno 1.252 MW manje; zbrojevi prema `capacity_check`; probna izgradnja bez objave.

- [x] kod i odluke
- [ ] CI, probna izgradnja

## Đerdap I i II, Perućica — PLAN 2026-12-24 (vlasnik: „da, istraži Đerdap I i Perućicu i napiši plan”; kod tek nakon odobrenja)

**Cilj:** Srbija ima svoju polovicu Đerdapa I i Đerdap II, koji danas nedostaje; Perućica je obična akumulacijska elektrana.

### Nalaz
Hidro u pogonu, karta (probna izgradnja #254) prema službenoj snazi za 2026.:

| | karta | službeno | nakon plana |
|---|---|---|---|
| RS hidro | 3.364 | 2.542 | 2.402 |
| RS crpne | 643 | 642 | 643 |
| ME hidro | 342 | 649 | 649 |
| ME crpne | 307 | nema | 0 |

- **Đerdap I** (`osm:relation/10245510`): OSM ima 2.371,8 MW, zbroj obiju strana. Srpska: 1.140 MW (6×190 nakon obnove, stranica EPS-a).
  Wikipedija navodi 6×201 = 1.206; vrijedi podatak vlasnika.
- **Đerdap II ne postoji na karti**, 270 MW (10×27, stranica EPS-a). `osm:relation/6271685` ima tri dijela, a jedan je u Rumunjskoj:
  nema ga u srpskom izvatku, pa se obris ne sastavi i elektrana ispadne (bilješka uz #32: „nije bučno”).
- **GEM ima oba**, ali pod Rumunjskom, pa ih `parse_unit` preskoči kao `out_of_scope`. Isti red ima stupce „Country/area 1/2” i
  snagu po državi: Đerdap I 1.166 + 1.140, Đerdap II 321 + 270. Te stupce danas ne čitamo.
- **Perućica** (`osm:way/211199776`): GEM piše „pumped storage”, OSM `water-storage`. Službeni popis ENTSO-E za Crnu Goru nema
  nijednu crpnu elektranu, a hidro 649 MW točno je Piva 342 + Perućica 307. Stranice EPCG-a i GEM-a nisu se dale otvoriti.

### Pristup
1. **GEM: udio države.** Kad glavna država nije na karti, a druga jest i ima udio veći od 0, zapis pripada njoj sa snagom tog udjela.
   U izdanju iz rujna 2026. to su samo Đerdap I i II (Wyhlen DE/AT ima udio 0 i ostaje izvan). Stupci nisu obvezni: starije datoteke rade kao dosad.
2. **OSM: obris presječen na granici izvatka.** Multipoligon elektrane ili trafostanice kojem dio članova nije u datoteci dobiva mjesto
   od članova koji jesu, istim načinom kao `site` relacije. Ako ga drugi izvadak sastavi cijelog, vrijedi taj (HE Dubrovnik).
   Obris kojem su svi članovi u datoteci, a ne zatvara se, i dalje ispada uz upozorenje. Više od pola dijelova mora biti ovdje: prva
   probna izgradnja (51592909059) dodala je češke Velenice kao austrijske. Ime je na jeziku države (Đerdap II, ne „Porțile de Fier II”).
3. **`force`** za oba para ako se ne spoje sami: `relation/10245510`↔`L100000604099`, `relation/6271685`↔`L100000604100`.
4. **Vrsta u odluci `capacity`:** neobvezno polje `technology`, provjereno prema popisu vrsta; tada `mw` nije obvezan. Perućica: `hydro`,
   izvor Power Technology („reservoir based project”). Ta stranica navodi 372,5 MW (s planiranim agregatom), pa 307 MW ostaje iz OSM-a i GEM-a.

**Razmotreno i odbačeno:** samo ručna snaga za Đerdap I (ne vraća Đerdap II); rumunjski izvadak (velik, radi jedne elektrane);
opće pravilo „OSM-ova vrsta vrijedi pred GEM-ovom” (razlikuju se i Mayrhofen, Kopswerk I, Santa Massenza, Venina, Capriati i Vinodol, a dio njih stvarno ima crpke).

### Datoteke
`gem/read.py`, `gem/normalize.py`, `osm/extract.py`, `osm/sites.py`, `conflate.py`, `overrides/conflation.yaml`, testovi.

### Rizici
- Presječeni obrisi: danas su tri. Velenice su u Češkoj i ne smiju se pojaviti; HE Dubrovnik ne smije promijeniti mjesto ni broj zapisa.
- Đerdap I je u GEM-u spojen pod Rumunjskom; država zapisa na karti mora ostati RS.
- Stranica Đerdapa II nova je adresa; Đerdap I zadržava svoju.

### Izvan opsega
- **Granične elektrane AT/DE** (Jochenstein, Braunau-Simbach i još pet, 644 MW; GEM polovicu pripisuje Njemačkoj): AT hidro je
  8.471 prema službenih 8.484 s njima u cijelosti, pa nema razloga za oduzimanje.
- **HE Dubrovnik** 252 MW pod HR: agregat A radi za HR, B za BiH (HEP). Obje su na karti; podjela traži zasebnu odluku.
- **Lisina** (RS, 29 MW): crpna stanica bez proizvodnje (EPS), ali je u službenih 642 MW. Ostaje.
- **Đerdap III** (planiran, 2.400 MW, pola rumunjski); **AT crpne** 6.061 prema 4.022, za zasebno istraživanje.

### Provjera
- Testovi: udio druge države, udio 0, obje države na karti (bez promjene), datoteka bez stupaca; presječeni obris, sastavljen u drugom
  izvatku, nezatvoren; `technology` primijenjen, nepoznat i nepotreban.
- Probna izgradnja bez objave: mijenjaju se samo Đerdap I, Đerdap II i Perućica; RS hidro ≈ 2.402, ME hidro 649.

- [x] odobrenje vlasnika (2026-12-24)
- [x] kod, testovi i odluke
- [ ] CI, probna izgradnja

## Instalirana snaga: godina koja još nije počela (2026-12-24, vlasnik: „ispravi prikaz godine”)

ENTSO-E u prosincu objavi stanje na početku iduće godine, ali ne za sve zemlje. Stranice su zato pisale „na početku 2027. je bilo
instalirano” za HR, HU i AT, a za ostale 2026. Podaci ostaju kakvi jesu; pri izgradnji stranica izostavljaju se godine koje po
zagrebačkom vremenu nisu počele (`startedYears`, `data/installed.ts`). Stranice se obnavljaju svaki dan pa 2027. dolazi 1. siječnja.
Odbačeno: zadržati godinu u pipelineu (osvježavanje je 3. u mjesecu, pa bi kasnila) i samo promijeniti tekst (zemlje bi i dalje imale različite godine).

- [x] kod i testovi
- [ ] CI; nakon objave `/zemlja/hr/` piše 5,61 GW za 2026., a 1. siječnja 6,24 GW za 2027.

## Dvostruke hidroelektrane i austrijske crpne — PLAN 2026-12-24 (vlasnik: „da, napiši plan i kreni s kodom”)

**Cilj:** elektrana koju GEM i OSM zovu različito stoji na karti jednom; austrijska stranica kaže zašto ENTSO-E ima manje crpnih.

### Nalaz
| Elektrana | danas | nakon | kako |
|---|---|---|---|
| Entracque / Luigi Einaudi (IT) | 1.200 + 1.064 + 125 | 1.200 (Enel) | `same`, oba GEM-ova dijela |
| Schwarzach (AT) | 138 + 120 | 120 (Verbund) | `force`; Wallnerau-Salzach (13 MW) ostaje zaseban |
| Riva del Garda / Ponale (IT) | 168 + 117 | 117 (GEM; Power Technology 116) | `force` |
| Ponte / Vannino (IT) | 91 + 31 | 91 | `same`; Vannino je jedan od tri dovoda elektrane Ponte |

Ukupno oko 1.526 MW manje. **Quart / Nus** (IT, 39 i 6,8 MW, 70 m) nije dokazano i ostaje.

**Crpne u Austriji:** karta 6.061 MW, E-Control 6.172 MW (34 elektrane, 1. 1. 2026., odgovor parlamentu 4862/AB), ENTSO-E 4.022 MW.
Karta je dobra. Bez šest elektrana Illwerkea u Vorarlbergu (1.966 MW) ima 4.095 MW, pa je vjerojatan razlog njemački regulacijski blok;
službena potvrda po elektrani nije nađena i tekst zato kaže „vjerojatan razlog”.

### Pristup
Postojeće odluke u `overrides/conflation.yaml`, bez novog koda u pipelineu. Rečenica u `seo/installed.ts` na stranici države i proizvodnje;
nestaje kad ENTSO-E prijeđe tri četvrtine E-Controlove brojke. Odbačeno: mijenjati ENTSO-E-ovu brojku (podaci se objavljuju kako su dani).

### Provjera
Simulacija i probna izgradnja bez objave: mijenjaju se samo četiri navedene elektrane, nijedna odluka nije neiskorištena.

- [x] kod, odluke i testovi
- [ ] CI, probna izgradnja

## Automatska provjera dvojnika — PLAN 2026-12-24 (vlasnik: „da, napiši plan za automatsku provjeru dvojnika”; kod tek nakon odobrenja)

**Cilj:** izgradnja sama kaže koje bi elektrane mogle biti na karti dvaput, umjesto da ih tražimo ručno. Ništa ne spaja sama.

### Nalaz (probna izgradnja 51600997592, bez četiri para iz #259)
Zapis samo iz GEM-a i zapis samo iz OSM-a, iste vrste i stanja, GEM-ova točka nije približna:

| udaljenost | svi | ≥ 5 MW | ≥ 10 MW |
|---|---|---|---|
| ≤ 0,5 km | 150 | 44 | 28 |
| ≤ 1 km | 201 | 66 | 48 |
| ≤ 2 km | 306 | 109 | 82 |

Do 0,5 km su gotovo svi parovi vjerojatno ista elektrana; dalje se miješaju susjedi. **Najveći nisu mali:** Termini Imerese 1.080 / 1.340 MW,
Montalto di Castro 610 / 934, Sulcis 590 / 432, TE-TO Ljubljana 238 / 124, Verzuolo 140 / 120, Lucca / Porcari 150 / 100. Ne spajaju se jer se ni ime
ni snaga ne slažu (`CAPACITY_MATCH` 10 %). Manji zapis u tih šest parova zbrojeno je 2.466 MW; jesu li svi dvojnici, tek treba provjeriti.

### Pristup
1. **`conflate`: popis `suspectedDoubles`** u `conflation.json`, nakon svih spajanja. Uvjeti: jedan zapis samo GEM, drugi samo OSM; ista porodica
   (`_family`) i stanje; točka točna; ≤ 0,5 km (`SAME_SPOT_KM`); veća snaga ≥ 5 MW, a za sunce i vjetar ≥ 10 MW. Danas 28 parova.
   Redak: oba id-ja, imena, snage, udaljenost, država; najveći prvi (po manjoj snazi, jer se toliko broji dvaput).
2. **Pregledano se ne ponavlja:** par upisan u postojeći `never` („ovo su dvije elektrane”) ne prijavljuje se. Nema nove vrste odluke.
   `never` čiji se zapis više ne nalazi već se javlja kao neiskorišten.
3. **Ispušteni zapisi s imenom i snagom:** upozorenje o obrisima koji se ne sastave dobiva ime i snagu iz OSM-a, pa se vidi da je nešto od 270 MW
   (Đerdap II, L-162) ispalo.
4. **Gdje se vidi:** tablica u sažetku izgradnje (`osm-build`, `osm-scheduled`), a u redovnoj ponedjeljkom i jedan GitHub issue „Mogući dvojnici na karti”
   koji se osvježava, ne umnožava; kad je popis prazan, zatvara se. Izgradnja i objava se zbog toga nikad ne zaustavljaju.
5. **Prvi pregled popisa** u zasebnom PR-u: prvo šest termoelektrana, svaka s izvorom, pa ostalo.

**Razmotreno i odbačeno:** automatsko spajanje do 0,5 km (Quart i Nus, Travale 3 i 4, dvije elektrane u istoj tvornici); širi `CAPACITY_MATCH` (isti
rizik, a pogreška se ne vidi); zaustavljanje izgradnje (susjedi su česti); popis razlika u snazi spojenih elektrana (83 para, većinom opravdano: šum).

### Datoteke
`conflate.py`, `osm/extract.py`, `cli.py` (naredba za sažetak), `osm-build.yml`, `osm-scheduled.yml`, testovi; `overrides/conflation.yaml` tek u drugom PR-u.

### Rizici
- Previše redaka pa ga nitko ne čita: zato pragovi i `never`; cilj je prazan popis.
- Issue traži dozvolu `issues: write`; `osm-scheduled` ga već otvara kad objava ne uspije, pa se koristi isti način.

### Provjera
- Testovi: prijavljen par; druga vrsta, drugo stanje, približna točka, predaleko, ispod praga, u `never`, već spojeno: nije prijavljen; redoslijed.
- Probna izgradnja: popis ima 28 redaka, a podaci karte isti su kao prije.

- [x] odobrenje vlasnika (2026-12-24: „da, odobren plan, kreni s kodom i provjeri termoelektrane”)
- [x] kod i testovi; na podacima izgradnje 51600997592 i odlukama iz #259 točno 28 parova
- [ ] CI, probna izgradnja
- [ ] prvi pregled popisa (zaseban PR)

### Šest termoelektrana u izvorima (2026-12-24; odluke idu u zaseban PR)
| Elektrana | GEM / OSM | izvor kaže |
|---|---|---|
| Termini Imerese | 1.080 / 1.340 | 1.340 MW je stanje 2020. (Enel, nota PBTIG20005): kombi 780, plinske 2 × 120, parna 320 u hladnoj pričuvi; plinske su zamijenjene s 2 × 150, stari blokovi konzervirani (GEM, 2023.) |
| Montalto di Castro | 610 / 934 | plinske turbine 960 MWe, plan zamjene na 600 MWe (Enel, odgovor ministarstvu 2020.); sadašnje stanje nepotvrđeno |
| Sulcis | 590 / 432 | 350 + 240 = 590 MW (Enel, Dichiarazione ambientale 2025) |
| TE-TO Ljubljana | 238 / 124 | novi plinski blok 2 × 57 + 42 MW (Balkan Green Energy News, 2025.); stanje blokova na ugljen 1 i 2 nepotvrđeno |
| Verzuolo | 140 / 120 | oko 120 MW bruto (GEVER, Dichiarazione ambientale 2020) |
| Porcari / Lucca | 150 / 100 | 98 MWe; prije Sondel, pa Edison, od 2014. DS Smith (Dichiarazione ambientale 2021) |

## Šest dvostrukih termoelektrana — PLAN 2026-12-24 (vlasnik: „da, spoji #260 ako sve prođe i kreni s termoelektranama”)

**Cilj:** svaka od šest termoelektrana iz prve provjere dvojnika na karti je jednom. Izvori su u tablici gore.

| Elektrana | sada | nakon |
|---|---|---|
| Termini Imerese (IT) | 1.080 + 1.340 | 1.080 (GEM: 780 + 2 × 150) |
| Montalto di Castro (IT) | 610 + 934 | 610 (GEM) |
| Sulcis (IT) | 590 + 432 | 590 (Enel) |
| TE-TO Ljubljana (SI) | 238 + 124 | 238 (GEM; bez parne turbine od 42 MW) |
| Verzuolo (IT) | 140 + 120 | 120 (GEVER), `capacity` |
| Porcari (IT) | 150 + 100 | 98 (DS Smith), `capacity` |

**Odstupanje od prijedloga vlasniku:** za Termini Imerese bio je predložen 1.340 MW, ali taj je dokument iz 2020., prije zamjene turbina; pričuva se ne
broji ni kod Marghere Levante.

**Pristup:** `force` za svih šest i `capacity` za dvije u `overrides/conflation.yaml`, bez novog koda. **Provjera:** simulacija i probna izgradnja: mijenjaju se
samo te elektrane, popis mogućih dvojnika pada s 28 na 22, nijedna odluka nije neiskorištena.

- [x] odluke i simulacija
- [ ] CI, probna izgradnja

## HE Dubrovnik kao dva agregata — PLAN 2026-12-24 (vlasnik: „da, napiši plan i kreni s kodom za HE Dubrovnik”)

**Cilj:** Hrvatska i BiH imaju svaka svojih 126 MW; danas je svih 252 MW pod Hrvatskom.

### Nalaz
- HEP: „Agregat A radi za EES RH, a agregat B za EES FBiH”, svaki na svom priključku od 110 kV; izvješće za 2015.: podjela 50 : 50 s ERS-om, a
  HEP-ove brojke su „bez Agregata HE Dubrovnik B koji radi za BiH”. Hidroelektrane na Trebišnjici navode svojih 126 MW.
- Ispušteni obris `relation/19686395` (117,5 MW) ista je elektrana nacrtana od tunela; ne nedostaje ništa.
- Podjela otkriva dva manjka koja je višak skrivao: RHE Velebit 240 (snaga crpki) umjesto 276 i HE Peruća 42 umjesto 60 MW (HEP, izvješće 2015.).

| Hidroelektrane s crpnima, MW | karta danas | nakon | ENTSO-E 2026. |
|---|---|---|---|
| BiH | 2.033 | 2.159 | 2.148 |
| Hrvatska | 2.151 | 2.079 | 2.155 |

### Pristup
Nova vrsta odluke `split` u `overrides/conflation.yaml`: elektrana, izvor, OSM objekt i dijelovi (id, ime, država, snaga, položaj). Prvi dio zadržava id i
adresu stranice; drugi dobiva GEM-ov oblik `L…-G…:operating`, koji web već poznaje. Primjenjuje se zadnja, nakon ispravaka snage. Točke su dva kraja zgrade
(OSM `way/843297503`), da se svaka može kliknuti; zato je i OSM među izvorima. Velebit i Peruća: postojeći `capacity`.

**Odbačeno:** napomena kao kod NE Krško (zbrojevi ostaju krivi; Krško i ENTSO-E vodi cijelo u Sloveniji); polje s udjelima po državi (mijenja svaki zbroj na webu).

### Rizici
- Agregat B stoji u Hrvatskoj, a vodi se pod BiH: to je i svrha. GEM-ov id s `-G` mogao bi se jednom pojaviti i u GEM-u: tada se odluka ne primjenjuje i
  javlja se kao neiskorištena.

- [x] kod i testovi
- [ ] CI, probna izgradnja: mijenjaju se samo HE Dubrovnik, RHE Velebit i HE Peruća

## Hrvatske hidroelektrane prema HEP-u — PLAN 2026-12-24 (vlasnik: „da, napiši plan i upiši ispravke za hrvatske hidroelektrane”)

**Cilj:** zatvoriti 76 MW koliko hrvatskim hidroelektranama nedostaje prema ENTSO-E-u nakon podjele HE Dubrovnik (#262).

| Elektrana | karta | nakon | izvor |
|---|---|---|---|
| HE Zakučac | 538 | 576 | HEP: instalirano 4 × 144 (538 je komercijalno raspoloživo) |
| HE Dubrava | 76 | 79,78 | HEP |
| HE Golubić | bez snage | 6,54 | HEP, tehnički list |
| HE Ozalj I / II | bez snage | 3,54 / 2,2 | HEP |
| HE Vinodol | crpna, 90 | obična, 90 | HEP: akumulacijska; ENTSO-E-ovih 281 MW crpnih su Velebit 276 i Fužine 4,6 |

| Hrvatska, MW | nakon #262 | nakon | ENTSO-E 2026. |
|---|---|---|---|
| obične | 1.708 | 1.852 | 1.874 |
| crpne | 372 | 282 | 281 |

**Pristup:** postojeći `capacity`, bez novog koda. **Provjera:** simulacija i probna izgradnja: mijenja se samo ovih šest zapisa.

**Izvan opsega: CS Buško Blato** (vlasnik 2026-12-24: „da, samo zabilježi Buško Blato u plan”). Ne dodaje se na kartu.
- Reverzibilna, 3 crpke-turbine, najviše 3 × 3,5 = 10,5 MW, 1974., u sastavu HE Orlovac (HEP; isto HOPS, izvješće za 2025.).
- Stoji u Podgradini kod Livna (BiH), a vodi je HEP i priključena je na HOPS-ovih 110 kV: obrnuto od agregata B u HE Dubrovnik.
- GEM je nema. U OSM-u je to gotovo sigurno `way/208755426`: samo `power=generator`, bez imena i snage, pa je `extract` ne čita kao elektranu.
- Ručno dodavanje traži novu vrstu odluke zbog 0,5 % hrvatskih hidroelektrana. Ako se dopuni u OSM-u, pojavit će se sama, ali pod BiH.
- „Crpna stanica Lipa” (`osm:way/208285303`, BiH, bez snage) druga je stanica; na karti je jer je u OSM-u označena kao elektrana.

- [x] odluke i simulacija
- [x] probna izgradnja (run 51627545900: samo ovih šest zapisa); #263 spojen 2026-12-24

## Mogući dvojnici: 22 para — PLAN 2026-12-24 (vlasnik: „da, napiši plan i upiši spajanja s ispravkom Rosena”)

**Cilj:** elektrane s popisa mogućih dvojnika koje su dokazano iste prikazati i brojiti jednom.

**Pristup:** samo `overrides/conflation.yaml` (`force`, `same`, `never`, `capacity`), bez novog koda. Alternativa, automatsko spajanje po položaju, odbijena je: Quart i Nus stoje na 70 m, a dvije su elektrane.

| Odluka | Elektrane |
|---|---|
| spojiti, broje se dvaput | Schönkirchen, Dobl-Zwaring, Thalsdorf, Peisching, Trumau (EVN), Trumau (Wien Energie; ispod praga popisa), Dugopolje, Nádasd, Oroszlány, Rózsaszentmárton, Eco Park, Zayed (Kukës) |
| spojiti, OSM nema snagu | Rosen, Torino Nord, Santa Valburga, Agri/Missanello, Caneva, LogStar Park |
| GEM-ov zapis otpada | Travale (60 MW = Travale 3 i 4 u OSM-u) |
| dvije elektrane (`never`) | Quart i Nus |
| ostaje na popisu | Acquoria i Arci (Tivoli): nema dokaza |

- Snaga prema izvoru gdje GEM ima bitno manje: Schönkirchen 15,32 (2020.), Dobl-Zwaring 20,94, Thalsdorf 13,2, Peisching 9,96 (2025.), Trumau 10 i 9,7, Zayed 12,5.
- **Rosen 536 → 325 MW:** GEM zbraja novu jedinicu iz 2018. i cijelu staru elektranu, a stara plinska turbina je zamijenjena i parna od 82 MW isključena (Gazzetta Ufficiale 2017.). 325 je iz Wikidate, koja upućuje na ENTSO-E; izravno kod ENTSO-E-a nije provjereno.
- Nepotvrđeno, ostaje GEM-ova snaga: Nádasd 9,6 (OSM 14,5), Oroszlány 10 (OSM 7,5).
- Eco Park GEM ima i pod Srbijom: postojeća odluka `same` sada čuva OSM-ov zapis.

| Simulacija, MW | prije | poslije |
|---|---|---|
| AT sunce | 1.304,1 | 1.256,9 |
| HU sunce | 5.009,6 | 4.974,0 |
| HR sunce | 484,9 | 474,9 |
| XK sunce | 34,6 | 28,6 |
| AL sunce | 491,1 | 486,4 |
| IT geotermalna | 914,0 | 854,0 |
| IT plin | 48.722 | 48.511 |

**Rizik:** izravne poveznice na 19 GEM-ovih zapisa; ID ostaje u podacima izvora spojene elektrane, kao kod prijašnjih spajanja. **Provjera:** probna izgradnja: nestaje samo tih 19 zapisa, mijenjaju se samo gornje elektrane, nema neiskorištenih odluka, na popisu ostaje Acquoria/Arci.

- [x] odluke i simulacija
- [x] probna izgradnja (run 51638456561: samo tih 19 zapisa, na popisu ostaje Acquoria/Arci); #264 spojen 2026-12-24

## Preuzimanje s Geofabrika: više pokušaja — PLAN 2026-12-24 (vlasnik: „da, napiši plan za automatsko ponavljanje izgradnje”)

**Cilj:** tjedna objava ne smije pasti zato što je GitHub dodijelio računalo koje Geofabrik odbija.

**Nalaz** (44 pokušaja preuzimanja, 28. 11. – 24. 12., iz dijagnostičkog koraka u logovima):

| Adresa računala | pokušaja | Geofabrik |
|---|---|---|
| 3.41.x i 3.42.x (regije us-east-1, us-west-2) | 14 | odbijeno svih 14 |
| sve ostale | 30 | odgovoreno svih 30 |

- Odlučuje adresa računala, a ne doba dana ni ispad Geofabrika: nakon pada u 15:07 izgradnja pokrenuta u 15:11 prošla je. Zato čekanje od nekoliko sati ne pomaže, a novo računalo da.
- Prvi pokušaj odbijen je u 8 izgradnji; drugi je tada odbijen u 5 od 8. Danas su zato pale tri izgradnje.
- Odbijeno računalo sada uzalud čeka 7,5 min (30 + 60 + 120 + 240 s) prije nego što odustane.

**Pristup** (`osm-scheduled.yml` i `osm-build.yml`):
1. Dijagnostički korak postaje provjera: `curl -4` do indeksa, tri puta u oko 30 s. Ako Geofabrik ne odgovori, posao odmah pada, prije instalacije i vraćanja predmemorije, i javlja izlaz `reachable=false`.
2. Umjesto jednog ponovnog pokušaja njih pet (`download-2` … `download-6`), svaki na novom računalu i samo ako prethodni nije uspio. Koraci su zajednički (YAML sidro), pa je svaki novi posao nekoliko redaka.
3. Treći i kasniji pokušaji kreću samo ako je prethodno računalo odbijeno. Preuzimanje koje je isteklo zbog brzine i dalje ima najviše dva pokušaja po 300 min (D-7).
4. `update`/`build` kreće ako je ijedan pokušaj uspio; `report` otvara issue tek kad nijedan nije.

**Očekivano:** ako svaki ponovni pokušaj bude odbijen kao dosad (5 od 8), svih šest pada u oko 3 % izgradnji umjesto sadašnjih oko 16 %. Odbijeni pokušaj traje oko minutu.

**Alternative:**
- Ponoviti cijelu izgradnju nekoliko sati kasnije: rješava ispad samog Geofabrika, koji u 44 pokušaja nije zabilježen; traži pravo `actions: write` i čuvanje broja pokušaja. Zasad ne.
- Preuzimanje preko posrednika ili zrcala: zaobilazilo bi Geofabrikovu zabranu. Ne.
- Vlastito ili plaćeno računalo sa stalnom adresom: trošak i održavanje. Ne.

**Datoteke:** dva tijeka, `pipeline/tests/test_workflow_rules.py`, `tasks/lessons.md` (dopuna L-082: uzrok je raspon adresa). Python se ne mijenja.

**Rizici:** Geofabrik može početi odbijati i druge adrese (provjera ispisuje adresu, pa se to vidi); uvjeti među poslovima lako preskoče `update`, zato ih testovi pokrivaju.

**Provjera:** testovi pravila tijekova (svaki posao ima prekidač rasporeda, lanac pokušaja, `update` čeka sve, `report` tek na kraju); zatim probna izgradnja bez objave na grani. Odbijeno računalo ne može se naručiti: ako ga probna izgradnja ne dobije, lanac se provjerava privremenim ulazom na grani koji prva dva pokušaja označi odbijenima, i on se ukloni prije spajanja.

**Rok:** spojeno prije ponedjeljka 28. 12., 03:00 UTC.

**Izvan opsega: kašnjenje rasporeda.** Tjedni raspored je ponedjeljkom u 03:00 UTC, a GitHub ga je zadnjih šest puta pokrenuo između 10:12 i 18:44 UTC. Točno vrijeme mogao bi davati postojeći Cloudflare Worker (`infra/trigger-worker`), kao za dnevne podatke; zaseban plan.

- [ ] odobrenje plana
- [ ] provjera, lanac pokušaja i testovi
- [ ] probna izgradnja
- [ ] prva redovna izgradnja nakon spajanja

## Točno vrijeme tjedne objave — PLAN 2026-12-24 (vlasnik: „dok čekamo, napiši plan za točno vrijeme tjedne objave”)

**Cilj:** tjedna izgradnja kreće ponedjeljkom u 03:12 UTC (4:12 zimi, 5:12 ljeti), pa je karta svježa ujutro, a ne navečer.

**Nalaz:** `osm-scheduled` ovisi samo o GitHubovu rasporedu (03:00 UTC), a zadnjih šest puta krenuo je između 10:12 i 18:44 UTC. Dnevne poslove
već pokreće Cloudflare Worker `energetska-karta-okidac`, svaki u svojoj 12. minuti; GitHubov raspored stiže satima kasnije kao rezerva.

**Pristup:**
1. **Worker:** novi popis `WEEKLY` (dan i sat UTC): ponedjeljak u 3 h → `osm-scheduled.yml`. Posao ide i u `GATED`, pa Worker šalje
   `trigger: worker`, a prekidač `SCHEDULE_OSM` i dalje gasi sve osim ručnog pokretanja.
2. **`osm-scheduled.yml`:** ulaz `trigger` i uvjet kao kod zraka u svakom poslu. `report` otvara issue i kad padne izgradnja koju je pokrenuo Worker
   (danas samo za `schedule`).
3. **GitHubov raspored ostaje rezerva, ali ne ponavlja uspjelu izgradnju.** Novi kratki posao `due` samo kod `schedule` pročita `createdAt`
   iz objavljenog `current.json`; ako je karta mlađa od 24 h, ostali poslovi se preskaču. Ako pokazivač nije čitljiv, izgradnja ide.
   - Zašto: druga objava istog dana usporedila bi se s jutarnjom, pa bi popis tjednih promjena na stranici i u feedu ostao gotovo prazan.
   - Dobitak: ako jutarnja izgradnja padne, rezerva je sama ponovi istog dana.
   - `downloaded` se tada mora preskočiti zajedno s `download`, inače bi prijavio neuspjeh.

**Alternative:**
- Samo pomaknuti GitHubov raspored ranije: kašnjenje je bilo 7–16 h i nepredvidivo. Ne.
- Ukinuti GitHubov raspored: nema rezerve ako token Workera istekne. Ne.
- Pustiti obje izgradnje kao kod dnevnih poslova: briše tjedni popis promjena. Ne.

**Datoteke:** `infra/trigger-worker/src/index.js` i `index.test.mjs`, `infra/README.md` (dio D), `.github/workflows/osm-scheduled.yml`,
`pipeline/tests/test_workflow_rules.py`.

**Rizici:** ručna objava u nedjelju navečer učinila bi da rezerva u ponedjeljak preskoči izgradnju, ali Workerova i tada ide; Worker bez tokena ne
pokreće ništa, pa tada vrijedi GitHubov raspored kao danas.

**Provjera:** `node --test infra/trigger-worker/index.test.mjs` (jednom tjedno, samo ponedjeljkom u 3 h); testovi pravila tijekova (prekidač u svakom
poslu, `due`, `report`); logika starosti karte na stvarnom `current.json`. Cijeli `osm-scheduled` ne može se isprobati bez objave.

**Redoslijed:** nakon #265 (isti tijek); spajanje, zatim **objava Workera** (`wrangler deploy`), jer GitHub odbija ulaz koji tijek ne poznaje. Objava
Workera mijenja produkciju i traži posebno odobrenje. Za prvu primjenu oboje mora biti gotovo prije ponedjeljka 28. 12., 03:12 UTC.

- [ ] odobrenje plana
- [x] tijek, Worker i testovi; `due` isprobana na karti staroj 5 h, 23 h (stvarna) i 7 dana te bez čitljivog pokazivača
- [ ] spajanje, zatim objava Workera uz odobrenje
- [ ] provjera pokretanja u 03:12 UTC i da rezerva istog dana ne ponovi izgradnju

## Stranica „Planirani projekti” (U-3) — PLAN 2026-12-24 (vlasnik: „napiši plan za stranicu Planirani projekti”)

**Cilj:** svih 30 projekata s Unijina popisa (PCI/PMI) koji dodiruju naših deset zemalja na jednoj stranici, HR i EN, i onih
16 koji na karti nemaju crtu. Sloj na karti je isključen dok ga posjetitelj ne uključi, a tražilice ga ne vide.

**Zatečeno:**
- `union.json` ima oznaku, PCI/PMI, naziv, poznato ime, vrstu, zemlje, krajnje točke i razlog zašto projekt nije ucrtan.
  Naziv i razlog su samo na engleskom.
- Službeni list ima i hrvatski tekst akta (provjereno 2026-12-24), npr. 2.4 „Interkonekcijski vod između Würmlacha (AT) i
  Somplaga (IT)”. Hrvatski nazivi se zato preuzimaju iz akta, ne prevode.
- Po vrsti: 14 interkonekcija, 6 vodova unutar zemlje, 6 skladišta, 4 pametne mreže; 25 PCI i 5 PMI. Po zemlji (projekt se
  broji u svakoj): Italija 14, Austrija 9, Mađarska 7, Slovenija 3, Srbija 2, Hrvatska 1 (GreenSwitch), Crna Gora 1; BiH,
  Albanija i Kosovo nijedan.
- Akt ne navodi stanje radova, godinu, snagu ni cijenu. Stranica to kaže i ništa od toga ne dodaje.

**Pristup:**
1. Podaci: `overrides/union_projects.yaml` dobiva `nameHr` (iz hrvatskog teksta akta) za svaki projekt i `notDrawnHr` uz
   svaki `notDrawn`. `union.py` ih traži (bez njih izgradnja staje) i objavljuje u `union.json`. `UnionProjectsSchema` ih
   čita kao neobavezne, jer starija izdanja nemaju ta polja.
2. Stranica: `web/src/seo/unionPages.ts`, adrese `/planirani-projekti/` i `/en/planned-projects/`. Naslov „Planirani
   projekti EU-a: vodovi, skladišta i pametne mreže”. Redom: uvod s brojevima izračunatima iz podataka; što su PCI i PMI;
   četiri tablice po vrsti (oznaka, naziv, zemlje, popis, na karti ili razlog); projekti po zemljama, s poveznicom na
   stranicu zemlje i izričitom nulom gdje ih nema; što popis ne govori; izvor s poveznicom na akt i datumom provjere.
   Uz Kosovo stoji fusnota kao na ostalim stranicama.
3. Karta: gumb otvara kartu s uključenim slojem (`l=` zadani slojevi + `union`), a ucrtani projekt ima poveznicu na svoj
   pogled (`v=`). U legendi sloja dolazi poveznica „Popis svih projekata” na stranicu.
4. Pronalaženje: `buildPages`, `PATHS`, početna, stranice zemalja s barem jednim projektom, `llms.txt`; karta weba i
   hreflang nastaju iz `buildPages`. Strukturirani podaci kao na sličnim stranicama, bez novih vrsta.
5. Bez `unionProjects` u `current.json` ili bez hrvatskih naziva stranica i sve poveznice na nju izostaju; ostatak weba
   se gradi normalno.

**Razmotreno i odbačeno:** zasebna stranica po projektu (akt daje jednu rečenicu, bile bi prazne); vlastiti prijevod naziva
(postoji službeni); rokovi i cijene iz TYNDP-a (drugi izvor i održavanje, može kao kasniji korak); nazivi u kodu weba umjesto
u podacima (dva mjesta za isti popis).

**Datoteke:** `overrides/union_projects.yaml`, `pipeline/src/energymap/union.py` i testovi; `web/src/data/unionProjects.ts` i
uzorak, `web/src/seo/{unionPages,site,pages,prerender,home,countryPages,sitemap}.ts`, `web/src/panels/Legend.tsx`,
`web/src/i18n/{hr,en}.ts`, testovi.

**Rizici:** „planirani” može zvučati kao obećanje, pa uvod kaže da je to popis prioriteta EU-a, a ne potvrda gradnje. Naziv
se lako zamijeni s elektranama u planu, koje karta već ima, pa stranica upućuje i na njih. Popis se mijenja svake dvije
godine; datum provjere je na stranici.

**Provjera:** hrvatski nazivi strojno uspoređeni s hrvatskim tekstom akta; pytest, ruff, mypy; vitest (30 projekata, zbrojevi
po vrsti i zemlji, izostanak stranice bez podataka, obje adrese u karti weba); tsc, eslint, prettier, e2e; pregled obje
stranice na 320 i 1280 px; probna izgradnja bez objave.

**Redoslijed:** nakon #267. Hrvatski nazivi stižu tek s objavom podataka nakon spajanja, pa se stranica pojavi kad se web
izgradi nad tim izdanjem.

- [x] plan odobren (vlasnik 2026-12-24: „da, odobren plan za stranicu Planirani projekti, kreni s kodom”)
- [x] podaci: `nameHr` i `notDrawnHr`, model, testovi; uz njih `knownAsHr` za dva imena koja akt prevodi (Panonski koridor,
  središnji balkanski koridor)
- [x] stranica HR i EN, adrese, poveznice, legenda, testovi
- [ ] provjere, probna izgradnja, PR
- [ ] provjera na gridatlas.eu nakon objave

## Još lokacija EU projekata i hrvatski nazivi u oblačiću (vlasnik 2026-12-24: „da, potraži lokacije i pripremi PR s hrvatskim nazivima”)

- [x] pet skladišta dobiva mjesto, sada 19 od 30 na karti: Kaunertal (crpna elektrana Versetz, GEM), Villarosa, Taccu Sa
  Pruna i Serra Del Corvo (postojeće jezero kao donji bazen, prema dokumentima Edisona), Favazzina (mjesto po kojem se zove;
  crpi morsku vodu). Točka je shematska, kao i dosad.
- [x] 2.15 ostaje bez crte: APG navodi trafostanice Lienz i Obersielach, a dodatnu samo „ako bude tehnički potrebna”.
- [x] oblačić na karti na hrvatskom prikazuje hrvatski naziv iz akta, na engleskom engleski
- [ ] CI, probna izgradnja, spajanje nakon #268

## Dvojnici na udaljenim mjestima i nepotvrđene snage (vlasnik 2026-12-24: „da, napiši plan i pripremi PR za dvojnike i snage”)

**Cilj:** šest elektrana koje karta broji dvaput postaje šest zapisa, a tri snage dobivaju podatak vlasnika.

**Uzrok:** GEM-ova je točka 3 do 124 km od elektrane (kod triju GEM i sam kaže da je približna), a spajanje i popis mogućih
dvojnika gledaju samo blizinu.

**Pristup:** postojeće odluke `force` i `capacity` u `overrides/conflation.yaml`; ostaje OSM-ov položaj. Jedino novo u kodu:
zapis u `capacity` smije imati `status: operating`, za elektranu koja radi, a GEM je još vodi u izgradnji (Boraja II).

| Spaja se | MW | | Ispravlja se | Sada | Bit će |
|---|---|---|---|---|---|
| Livorno Ferraris (IT) | 805 | | Lanzada (IT) | 350 | 201 |
| Torrite (IT) | 67 | | Mese (IT) | 280 | 173 |
| St. Pantaleon (AT) | 52 | | Oroszlány, sunce (HU) | 10 | 7,5 |
| Rosenau (AT) | 34 | | Opor (HR), nakon spajanja | 30 | 27 |
| Opor (HR) | 30 | | Boraja II (HR), 45 MW | u izgradnji | u pogonu |
| Ivan Sedlo (BA) | 25 | | | | |

**Razmotreno i odbačeno:** šire automatsko spajanje po imenu i snazi (u Mađarskoj spaja različite „solar project” zapise iste
županije); nova OSM elektrana za Boraju II (promjena tuđe baze umjesto naše odluke).

**Rizici:** St. Pantaleon je potvrđen samo istim imenom, operatorom i gotovo istom snagom. Enelov dokument za Lanzadu piše
„70 x 3 = 201.000 kW”; uzet je zbroj, koji ima i OSM. Kad GEM prebaci Boraju II u pogon, odluka se prijavi kao neiskorištena.

**Provjera:** pytest, ruff, mypy; probna izgradnja: nestaje točno šest GEM-ovih zapisa, novih nema, nijedna nova odluka nije
neiskorištena, a zbrojevi se mijenjaju samo za gornje iznose.

**Izvan opsega, bez pouzdanog podatka:** Szügy (izvor iz 2019. kaže 16,5 MW, a mi 65), Reißeck-Kreuzeck, Innerfragant, Rosen,
TE-TOL Ljubljana, Nádasd, Acquoria/Arci, Oroszlány biomasa, Montalto di Castro. Avise ostaje 127 (CVA: 126).
Automatski popis udaljenih dvojnika može biti zaseban korak.

- [x] odluke, `status` u kodu, testovi
- [ ] CI, probna izgradnja, spajanje nakon #269

## Provjera dvojnika na udaljenim mjestima — PLAN 2026-12-24 (vlasnik: „da, napiši plan za proširenje provjere dvojnika”; kod tek nakon odobrenja)

**Cilj:** tjedni popis „Mogući dvojnici na karti” hvata i elektranu koju GEM ima na krivom mjestu. I dalje ništa ne spaja sam.

### Nalaz (izgradnja art. #265, prije spajanja iz #270)
Današnja provjera traži par do 0,5 km i preskače GEM-ove približne točke, pa šest dvojnika iz #270 (1.013 MW) nije vidjela.
Pravilo niže, isprobano na istim podacima (zapis samo iz GEM-a i zapis samo iz OSM-a, u pogonu):

| snaga | parova | što su |
|---|---|---|
| obje poznate, razlika ≤ 20 % | 6 | točno šest parova iz #270 |
| jedna nepoznata, do 25 km | 5 | Taranto (1.044 MW), Monte Grighine (99) i Cadarese (68): vjerojatno isti; Ferrara V i VI: ne |

- Mađarski „… solar project” zapisi ne smetaju: šum iz jednokratne skripte dolazio je od zapisa koji su već spojeni s GEM-om.
- Razlika do 30 % ne donosi nijedan novi par, a do 50 % samo Taio (161 / 108) i Parndorf (68 / 38), gdje GEM vjerojatno broji
  više elektrana zajedno.
- Imena u OSM-u bez snage ne dižu zbroj MW, ali elektranu pokazuju dvaput i dvaput je broje.

**Zaseban nalaz:** planirane vjetroelektrane na moru (Italija) dolaze i iz EMODneta i iz GEM-a. Petnaest GEM-ovih zapisa ima
imenjaka u EMODnetu, zajedno oko 12,9 GW **u planu** (nije instalirana snaga). To je otvorena stavka iz faze V; vidi korak 3.

### Pristup
1. **PR A, pravilo** u `conflate.suspected_doubles`: uz postojeće (isto mjesto) dodaje se par istog imena bilo gdje u istoj državi.
   - ista država, porodica i stanje; pragovi snage kao dosad (5 MW, sunce i vjetar 10 MW);
   - razlikovne riječi jednog imena sadržane su u drugome; ime s crticom dijeli se („Pantaleon-Erla”), brojke i slova ostaju;
   - snage do 20 % razlike na bilo kojoj udaljenosti, a kad jedna nedostaje, najviše 25 km;
   - približne GEM-ove točke ovdje se gledaju; za svaki GEM-ov zapis samo najbliži par; `never` vrijedi kao i dosad.
   Tablica već ima stupac km; uvodna rečenica više ne smije tvrditi „on the same spot”.
2. **U istom PR-u pregled pet novih parova:** Taranto, Monte Grighine i Cadarese u `force` ako izvor potvrdi, Ferrara V i VI u
   `never`. Cilj je prazan popis.
3. **PR B, more (zaseban plan):** EMODnet se dodaje nakon spajanja s GEM-om, pa `force` i `same` na njega danas ne djeluju. Najprije
   pregled petnaest parova, zatim odluka čiji položaj i snaga ostaju. PR A ih ne prijavljuje, da popis ostane čitljiv.

**Razmotreno i odbačeno:** automatsko spajanje po imenu (Sant'Angelo je u Italiji ime dviju hidroelektrana na 528 km); širi krug
bez imena (do 2 km već 109 parova, većinom susjedi); popis mađarskih naziva za izuzimanje (nepotreban, vidi nalaz).

**Datoteke:** `pipeline/src/energymap/{conflate,doubles_check}.py`, `pipeline/tests/{test_conflate,test_doubles_check}.py`,
`overrides/conflation.yaml`.

**Rizici:** dvojnik pod posve drugim imenom i daleko i dalje se ne vidi. Imenjaci iste snage mogu se pojaviti; riješi ih `never`.

**Provjera:** testovi (daleko isto ime prijavljeno; druga država, drugo stanje, snaga izvan 20 %, bez snage preko 25 km, `never`, već
spojeno: nije; samo najbliži; crtica u imenu); pytest, ruff, mypy; na podacima prije #270 točno 11 parova, nakon odluka nula;
probna izgradnja: mijenjaju se samo potvrđeni parovi.

- [x] odobrenje plana (vlasnik 2026-12-24: „da, odobren plan, kreni s kodom za PR A”)
- [x] PR A: pravilo, testovi, pregled parova. Odstupanje: Ferrara V i VI ne trebaju `never`, jer pravilo u kodu uspoređuje i
  brojku u imenu; pravilo zato nalazi 9 parova umjesto 11, bez lažnih. Taranto, Monte Grighine i Cadarese potvrđeni i spojeni.
  Na popisu ostaje samo Acquoria / Arci (0,05 km, 49 i 5 MW), tamo od prije: nema izvora koji kaže je li to ista elektrana.
- [ ] CI, probna izgradnja, spajanje nakon #270
- [ ] PR B: plan za vjetroelektrane na moru

## Dvostruke vjetroelektrane na moru, EMODnet i GEM — PLAN 2026-12-24 (vlasnik: „napiši plan za vjetroelektrane na moru”; kod tek nakon odobrenja)

**Cilj:** planirana vjetroelektrana koju imaju i EMODnet i GEM na karti je jednom, a „u planu” za Italiju ne broji je dvaput.

### Nalaz (podaci izgradnje #265)
- EMODnet daje 103 planirane vjetroelektrane, sve u Italiji, 87.374 MW. Od svih 115.964 MW u planu za Italiju 106.037 je vjetar.
- Pravilo iz #271 (isto ime, snaga do 20 % razlike, najbliži par), primijenjeno i na EMODnet, nalazi točno **15 parova**.
  GEM-ovi zapisi u njima imaju 13.059 MW. Trinaest parova ima jednaku snagu, Odra Energia 1.300 / 1.350, Kailia 1.170 / 1.176.
- GEM-ova je točka kod svih 15 približna, 5 do 69 km od EMODnetove.

| GEM | EMODnet | km | | GEM | EMODnet | km |
|---|---|--:|---|---|---|--:|
| Sardinia South 1 | 242 | 29 | | Eureka Wind | 193 | 5 |
| Odra Energia | 223 | 69 | | Tyrrhenian | 588 | 19 |
| Sicily South | 251 | 14 | | San Pietro Nord | 234 | 9 |
| Kailia Energia | 204 | 20 | | San Pietro Sud | 235 | 16 |
| Hexicon Puglia 2 | 584 | 30 | | Sardegna | 237 | 40 |
| Puglia A | 227 | 30 | | Rimini | 232 | 17 |
| Bluwind Pozzallo | 180 | 9 | | Nora Energia 1 | 219 | 48 |
| Puglia B | 228 | 13 | | | | |

- Pod drugim imenom možda isto: Lupiae Maris 525 i Seawind Brindisi 532 (7 km); Corigliano 420 i Ionio 420 (29 km).
- Unutar EMODneta možda isto: Romagna 2 i Agnes 2 Romagna 2 (400 MW, 17 km); Sicily i MDV - Mazara del Vallo (504, ista točka);
  Crotone i dva zapisa Repower FOWT (495, do 7 km); Calabria i Enotria (555, 14 km). Jesu li dvojnici, tek treba provjeriti.

**Uzrok:** `merge_windfarms` EMODnetov zapis ispušta samo do 5 km od poznate elektrane, a dolazi nakon spajanja s GEM-om, pa ručne
odluke (`force`, `same`) na njega ne djeluju.

### Pristup
1. **Ručna odluka `same` smije imati i EMODnetov zapis:** `{keep: emodnet:windfarms/242, double: gem:L100000920411:planned}`. Takvi se
   parovi primjenjuju nakon dodavanja EMODneta, istim kodom (`merge_doubles` se dijeli da se ručni dio može pozvati zasebno).
   Nema nove vrste odluke. Neiskorištena se odluka prijavi kao i dosad.
2. **Ostaje EMODnetov zapis** (ime, položaj, snaga), a iz GEM-a preuzima što mu nedostaje: operatora i godinu. GEM ostaje naveden kao
   izvor, pa stara stranica preusmjerava na novu.
3. **Tjedni popis dvojnika gleda i EMODnet,** pa se novi parovi vide čim ih donese novo izdanje. Stupac „OpenStreetMap” zato
   dobiva naziv „OpenStreetMap / EMODnet”.
4. **Pregled:** petnaest parova upisuje se odmah. Šest nejasnih slučajeva (dva pod drugim imenom, četiri unutar EMODneta) provjerava se u
   talijanskom registru postupaka procjene utjecaja (va.mite.gov.it); spajaju se samo uz izvor.

**Razmotreno i odbačeno:** automatsko spajanje po imenu i snazi (danas bi pogodilo svih 15, ali „Sardegna” i „Sicily” su imena
otoka, L-105); veći `DUPLICATE_WIND_KM` (na moru se različiti projekti preklapaju: Puglia A i B); izbacivanje jednog izvora (GEM ima
sedam projekata od 200 MW naviše bez imenjaka u EMODnetu, a EMODnet 88 zapisa bez para u GEM-u).

**Datoteke:** `pipeline/src/energymap/{conflate,build,doubles_check}.py`, testovi (`test_conflate`, `test_emodnet` ili `test_build`,
`test_doubles_check`), `overrides/conflation.yaml`.

**Rizici:** EMODnetov broj zapisa može se promijeniti novim izdanjem: tada se odluka prijavi kao neiskorištena, a par se vrati na tjedni
popis. Izgradnja bez EMODneta te odluke prijavi kao neiskorištene, ali se ne zaustavlja.

**Izvan opsega:** koliko je od 87 GW ozbiljan projekt, a koliko samo zahtjev za priključak. EMODnet sve vodi kao „planned”.

**Provjera:** testovi (EMODnet i GEM postaju jedan zapis s oba izvora; godina i operator iz GEM-a; odluka bez zapisa prijavljena; par na
popisu dok nije upisan); pytest, ruff, mypy; probna izgradnja u odnosu na #271: nestaje točno 15 GEM-ovih zapisa (uz moguće potvrđene
nejasne), u planu za Italiju 13.059 MW manje, u pogonu bez promjene.

- [x] odobrenje plana (vlasnik 2026-12-24: „da, odobren plan, kreni s kodom za vjetroelektrane na moru”)
- [x] kod i testovi, petnaest odluka
- [x] provjera šest nejasnih slučajeva (registar va.mite.gov.it i objave nositelja projekata)
  - isto, spojeno: Romagna 2 / Agnes 2 Romagna 2 (400 MW), Crotone / Repower FOWT Scandale (495), Calabria / Enotria (555)
  - dva projekta: Lupiae Maris (Galileo, Hope) i Seawind Brindisi (Fred. Olsen); Corigliano (ND-Sea One) i Ionio (Ionio Prime)
  - ostaje dvaput: Sicily / MDV - Mazara del Vallo (504 MW, ista točka). MDV je Regolo Rinnovabili, a nijedan izvor ne spominje „Sicily”
  - odstupanje od plana: odluka navodi EMODnetov zapis imenom (`emodnet:Rimini`), ne brojem. EMODnet pri novom izdanju mijenja brojeve:
    24. 12. samo 76 od 103 zapisa ima isti broj i ime kao naša kopija, pa bi broj spojio krivu vjetroelektranu
  - pogrešan položaj, ne mijenja se: Repower FOWT Sicilia (495 MW) u EMODnetu je kod Crotonea, a projekt je pred Catanijom
- [ ] CI, probna izgradnja, spajanje nakon #271

## Prikaz na 320 px (vlasnik 2026-12-25: „da, pripremi PR za prikaz na 320 px”)

- Nalaz: oznake pod stupcima grafova bile su šire od stupaca, i one koje mobitel skriva: `/zelena-tranzicija/` je bila široka 343 px, a
  `/uvoz-izvoz/hr/` 482 px. Engleski gumb „Hide filters and overview” gurao je oba donja gumba preko rubova.
- [x] stupac oznaka ne raste s tekstom, oznaka je na sredini stupca; mjeseci u razmjeni kratko („pro 26”), kao u izvještajima
- [x] engleski gumb: „Hide filters”
- [x] e2e: širina zelene tranzicije (HR i EN) i donji gumbi na 320 px; testni podaci nemaju razmjenu, pa se `/uvoz-izvoz/hr/` gleda na
  pregledu, a kratke mjesece čuva jedinični test
- [ ] CI, pregled, spajanje (nakon #276, uz odobrenje vlasnika)

## Snaga „u planu” po fazama — PLAN 2026-12-24 (vlasnik: „da, napiši plan i spoji #272 nakon #271 ako sve prođe”; kod tek nakon odobrenja)

**Cilj:** tko pročita zbroj vidi koliko se stvarno gradi, koliko je u pripremi, a koliko samo najavljeno ili bez poznate faze.

### Nalaz
- Pregled na karti, stranice zemalja i „Hrvatska energetska tranzicija” zbrajaju „U izgradnji i planirano” u jedan broj, bez upozorenja. Stranice po
  vrsti elektrane već odvajaju izgradnju od plana i kažu da se neki projekti nikad ne izgrade.
- `stats.json` već ima izgradnju i plan odvojeno (`constructionMw`, `plannedMw` u `data/stats.ts`): za prvi korak ne treba novi podatak.
- GEM ima dvije faze, `pre-construction` i `announced`; `gem/normalize.py` obje pretvara u `planned`. MW po zemlji (pripremljeno / najavljeno):
  HR 2.246 / 1.768, SI 894 / 1.394, HU 189 / 326, RS 6.721 / 8.044, BA 5.315 / 1.180, ME 2.817 / 1.762, AT 2.617 / 152,
  AL 1.130 / 2.734, XK 404 / 737, IT 44.666 / 17.296 (zapisi iz GEM-ove datoteke, prije spajanja s drugim izvorima).
- Od 413 GEM-ovih lokacija u planu samo četiri imaju jedinice u obje faze (938 MW).
- EMODnet zna samo „Planned”: za Italiju oko 86 od 101,5 GW nakon #272. OSM-ovi planirani zapisi također nemaju fazu.

### Pristup
**PR A, samo web (bez čekanja nove izgradnje podataka)**
1. Dva broja umjesto jednoga, „U izgradnji” i „U planu”: ukupni pregled na karti, redak po izvoru, pločice i tablice zemalja, tranzicija.
   U tablicama po izvoru dva stupca; na stupčastom prikazu ostaje jedan svijetli dio, a opis ispod njega daje oba broja.
2. Uz svaki zbroj plana ista kratka napomena: „Dio planiranih projekata nikad se ne izgradi.” / “Some planned projects are never built.”
   Tekst na jednom mjestu, stranice po vrsti elektrane koriste isti.
3. `pipelineMw` u javnim podacima (`seo/api.ts`) ostaje radi postojećih korisnika, a dodaju se `constructionMw` i `plannedMw`.

**PR B, faza u podacima i na webu**
1. Elektrana u planu dobiva `plannedPhase`: `pre_construction`, `announced` ili `null` (faza nepoznata). Status ostaje `planned`, pa filtri,
   id-jevi, poveznice, projekcije i pločice rade kao dosad. Zapis s jedinicama u obje faze dobiva fazu većeg dijela snage.
2. Spojena elektrana (OSM ili EMODnet s GEM-om) preuzima GEM-ovu fazu, pa i 15 vjetroelektrana iz #272.
3. `stats.json` uz `planned` dobiva razdiobu po fazama; stari klijent je ne čita, a novi bez nje prikaže samo „U planu”.
4. Web: na stranici zemlje ispod broja „U planu” redak „u pripremi X · najavljeno Y · faza nepoznata Z”; faza i u kartici elektrane i na njezinoj
   stranici. Uz to jedna rečenica čije su to oznake (Global Energy Monitor) i da EMODnet fazu ne objavljuje.

**Razmotreno i odbačeno:** nova vrijednost statusa umjesto polja (lomi id-jeve `gem:…:planned`, filtre i poveznice); izbacivanje projekata bez faze (nije
naše da odlučimo da ne postoje); procjena vjerojatnosti gradnje (nema izvora); ručni popis projekata s talijanskom ocjenom utjecaja na okoliš (nema
potpunog službenog popisa, brzo zastari); drugi izgled točke na karti po fazi (četvrta oznaka uz pogon, izgradnju i plan zbunjuje).

**Datoteke:** A: `web/src/panels/OverviewPanel.tsx`, `web/src/seo/{countryPages,transition,transitionCopy,copy,api}.ts`, `web/src/i18n/{hr,en}.ts`, testovi.
B: `pipeline/src/energymap/{schema,conflate,products,tiles}.py`, `gem/normalize.py`, `web/src/{domain,data/stats,map/selection,seo/records}.ts`,
kartica i stranica elektrane, testovi.

**Rizici:** GEM-ove definicije dviju faza nisu pročitane (stranica metodologije odbija automatsko čitanje); prije PR-a B treba ih naći ili
na webu ostaviti samo GEM-ove nazive bez tumačenja. Na 320 px dva broja umjesto jednog traže provjeru širine. Od A do B vidi se samo „U planu”.

**Provjera:** A: vitest (zbroj dvaju brojeva jednak starom, zemlja bez izgradnje, bez plana, napomena samo uz plan), tsc, eslint, prettier, e2e, pregled HR i EN na
320 i 1280 px. B: pytest, ruff, mypy; zbroj faza jednak `planned` u svakoj zemlji; probna izgradnja: broj, id-jevi i snage elektrana isti, novo je samo polje.

**Redoslijed:** A nakon #272; B zatim, a na webu se vidi nakon objave podataka.

- [x] odobrenje plana (vlasnik 2026-12-24: „da, radi, ne pitaj sad, sve ovo napravi i to je to za danas”)
- [x] PR A: dva broja i napomena
  - odstupanje: naziv je „Planirano”, ne „U planu”, jer ga karta i filtri već tako zovu
  - na stranici zemlje brojevi i napomena stoje i u rečenici, jer je tablica skrivena iza klika
- [x] PR B: faza u podacima i na webu
  - GEM-ove definicije nisu nađene (stranice metodologije vraćaju 403 i 404), pa web navodi samo oznake i njihov izvor, bez tumačenja
  - kad obje faze imaju jednaku snagu, zapis dobiva raniju, „najavljeno”
  - „Ono što je na karti” u pregledu nema podjelu po fazi: mreža polja je nema, a za jedan redak ne treba je širiti
- [ ] CI i probna izgradnja za PR B; spajanje

## Stalne adrese EMODnetovih vjetroelektrana — PLAN 2026-12-24 (vlasnik: „da, napiši plan za stalne adrese EMODnetovih vjetroelektrana”; kod tek nakon odobrenja)

**Cilj:** stranica i poveznica vjetroelektrane na moru vode na istu vjetroelektranu i nakon mjesečnog osvježavanja EMODneta.
**Rok:** spojeno prije 4. 1. 2027.; `emodnet-update` preuzima novu kopiju 3. 1. u 02:00 UTC, a tjedna izgradnja 4. 1. je stavlja na kartu.

### Nalaz (izmjereno 2026-12-24: naša kopija od 4. 12. prema današnjoj objavi)
- Istih 126 vjetroelektrana, ista imena, snage i položaji. Isti broj ima 119 zapisa, a isti broj i ime samo 92.
- Id je `emodnet:windfarms/<broj>`, a iz njega nastaju adresa stranice (`/objekt/emodnet-windfarms-519/`) i `sel=` u poveznici na kartu.
- Od 100 EMODnetovih vjetroelektrana na karti nakon #272 broj mijenja 25: 16 starih adresa otvorilo bi drugu vjetroelektranu, 9 bi dalo 404.
- `seo/moved.ts` ne preusmjerava EMODnetove zapise, pa i stare stranice triju zapisa spojenih u #272 (Romagna 2, Scandale, Calabria) daju 404.
- Cjevovodi: svih 16 ima isti id i istu geometriju u oba izdanja; ne diraju se.

### Pristup (jedan PR)
1. **Id iz imena:** `emodnet:windfarms/bosa-san-vero-milis-offshore-wind-farm`. Sva su imena različita i nakon pretvorbe (126 od 126). Zapis bez imena
   dobiva id iz zaokruženog položaja. Dva zapisa s istim id-jem ostaju jedan, kao i dosad s istim imenom. Ime je jednako u točkastom i
   površinskom sloju, pa je i id uvijek `windfarms/…`.
2. **Ručne odluke** navode taj id izravno. `decision_key` iz #272 tada više ne treba i briše se.
3. **Preusmjeravanje starih adresa:** jednokratan popis stari broj → novi id, za 103 zapisa koja danas imaju stranicu. `movedPages` ga dodaje
   svojima samo ako stara adresa više nije objavljena, a nova jest, pa je svejedno objavi li se prije web ili podaci. Nakon toga preusmjeravanja
   nosi SEO manifest i popis se može obrisati.
4. **Spojeni zapisi:** `moved.ts` prepoznaje i EMODnet kao izvor, pa i buduća spajanja preusmjeravaju sama.
5. **Popis promjena:** `diff.py` stari EMODnetov zapis uspoređuje pod novim id-jem; inače bi objava javila stotinu „uklonjenih” i stotinu „novih”.

**Razmotreno i odbačeno:** id iz položaja (EMODnet položaje ispravlja, a dvije vjetroelektrane stoje na istoj točki); vlastiti trajni popis brojeva (treba ga
održavati svaki mjesec); samo preusmjeravanja bez novog id-ja (svaki mjesec drugi brojevi, ista adresa značila bi različite vjetroelektrane);
prestanak osvježavanja EMODneta (podaci bi zastarjeli).

**Datoteke:** `pipeline/src/energymap/marine/emodnet.py`, `conflate.py`, `diff.py`, `overrides/conflation.yaml`, `web/src/seo/{moved,prerender}.ts`, popis starih
brojeva, testovi. `ASSET_ID` u `web/src/domain.ts` već prima takav id.

**Rizici:** kad EMODnet promijeni ime, adresa se mijenja, a stara daje 404 (između dva izmjerena izdanja nije se promijenilo nijedno); ručna odluka
s tim imenom javlja se kao neiskorištena. Stara poveznica na kartu sa `sel=` i brojem otvara kartu na istom mjestu, ali bez odabrane
vjetroelektrane.

**Izvan opsega:** četiri zapisa koja pravilo od 5 km izostavlja, a nisu isti projekt: Brenda Energia (741 MW), Iron Solar (525), BRN Civitavecchia
(504) i Vieste (1.200). Zadnja dva u EMODnetu stoje pred Brindisijem; prije dodavanja treba potvrditi projekt i položaj.

**Provjera:** testovi (isti id kad se broj promijeni, zapis bez imena, isto ime u oba sloja, preusmjeravanje samo na objavljenu stranicu, stara adresa
koja još postoji ostaje); simulacija s oba izdanja daje iste id-jeve; probna izgradnja: iste elektrane i snage, mijenjaju se samo EMODnetovi id-jevi;
nakon objave nekoliko starih adresa na gridatlas.eu vodi na istu vjetroelektranu.

**Redoslijed:** nakon #274; poželjno prije tjedne objave 28. 12., da se adrese mijenjaju samo jednom.

- [x] odobrenje plana (vlasnik 2026-12-24: „da, odobren plan, kreni s kodom za stalne adrese”)
- [x] kod i testovi
  - dodatno: prazno novo polje više ne označava elektranu promijenjenom; `plannedPhase` iz #274 inače bi u popisu promjena javio svih 13.782
- [ ] CI, probna izgradnja, spajanje
- [ ] provjera starih adresa na gridatlas.eu nakon objave

## Ponavljanje preuzimanja granica — 2026-12-25 (vlasnik: „da, napravi ispravak i spoji ga ako sve prođe”)

- Nalaz: probna izgradnja za #275 (51677493121) pala je na `ne_10m_admin_0_countries.geojson`: GitHub je odgovorio 503 („max_conn reached”), a
  datoteka se tražila samo jednom. Lanac pokušaja (`download-3` … `-6`) nastavlja samo kad Geofabrik nije dostupan, pa je izgradnja stala.
- Ispravak: `patiently(…, busy_too=True)` za granice: do pet pokušaja (30, 60, 120, 240 s) i kod 429 ili 5xx. 404 i dalje pada odmah.
  Geofabrikova preuzimanja rade kao dosad.
- [x] kod i test
- [ ] CI, probna izgradnja, spajanje nakon #275 (prije tjedne objave 28. 12.)

## Novi izgled u osam cjelina — PLAN 2026-12-25 (vlasnik: „da, napiši plan za svih osam cjelina, Zrak prvi”; kod tek nakon odobrenja)

**Cilj:** stranica se otvara slikom i jednim zaključkom, a ne uvodom, okvirima ili tablicom. Smjer je vlasnik odabrao na klikabilnoj
skici s pravim podacima. Skica je za bacanje: njezin se kod ne prenosi.

**Ostaje isto:** brojke i pravila računanja, izvori i napomene, adrese stranica i poveznica, tablice, dijeljenje (slika, CSV, navod), HR i EN, obje teme.

### Nalaz (izmjereno 2026-12-25)
- **Zrak:** `air/<grad>/daily.json` ima dnevne nizove za sva 22 grada sa zimama. Broj dana i broj dana iznad 25 µg/m³ poklapa se s `patterns.json` u
  svakoj zimi svakog grada. Datoteke su velike: 15 do 393 KB sažeto (Beč najviše). Samo zimski dani čestica zauzmu 0,5 do 1,5 KB po gradu.
- Budimpešta ima dva niza s istom mjernom točkom (`day` i `hourMean`), pa se niz bira i po `basis.kind`, ne samo po točki.
- Provjerena mjerenja idu najdalje do 31. 12. 2025. Neprovjerena nakon toga ima 9 od 22 grada, i to do različitih datuma.
- **Statične stranice** (Cijene, Uvoz i izvoz, Zelena tranzicija, Proizvodnja, Izvještaji) rade bez skripti, a CSP ne dopušta `style` atribut.
  Jedina je iznimka `learn-live.js` u Edukaciji. Klizač iz skice ondje se ne može samo prenijeti.
- **Usporedbe** danas nude mjesec kroz godine, dvije godine i zemlje jednu uz drugu. Dvoboj dviju zemalja za isti mjesec je nov prikaz; podaci za
  njega (`energy/periods.json`) već se učitavaju.

### Zajednički dijelovi (nastaju u prvom PR-u koji ih treba, ne unaprijed)
| Dio | Nastaje u | Koriste ga još |
|---|---|---|
| Trake u boji: čista funkcija koja redove vrijednosti pretvara u SVG putanje, jedna po boji | 1 Zrak | 2 Cijene, 7 Proizvodnja |
| Dvoboj: čista funkcija za zrcalne stupce sa zajedničkim mjerilom | 3 Usporedbe | 4 Uvoz i izvoz, 8 Izvještaji |
| Naslov sa zaključkom: rečenica iz postojećih pravila (`air/story.ts`, `reports/compareFindings.ts`) | 1 Zrak | sve |

**Pravila za sve cjeline**
1. Naslov nikad ne tvrdi više od podataka: nepotpuna razdoblja ne ulaze u usporedbu, a razdoblja se u naslovu navode. Bez podataka ostaje obični naslov.
2. Prazno polje znači „nema podatka” i tako je opisano u legendi; nikad nije nula.
3. Boja nikad nije jedini nositelj: uz sliku stoji tablica, a dan ili sat može se pročitati i tipkovnicom.
4. Boje se provjeravaju u obje teme i za daltonizam, kao i dosad (dataviz provjera u testovima palete).
5. Pokret samo kao odgovor na dodir; uz `prefers-reduced-motion` ga nema.
6. Prikaz na 320, 390 i 1366 px bez pomicanja u stranu.

### 1. Zrak: „Zima u bojama” (prvi PR)
1. **Podaci:** `patterns.json` dobiva neobavezno polje `winterDays`: za svaku zimu iz `winters` dnevne čestice, srednja temperatura i vjetar, samo
   provjereni dani. Stari klijent polje zanemaruje, a novi bez njega prikazuje stranicu bez traka. Nema novog zahtjeva ni nove datoteke.
2. **Vrh stranice:** naslov sa zaključkom, trake (red = zima, crtica = dan), prekidač Čestice / Temperatura / Vjetar, broj dana iznad 25 µg/m³ uz red,
   odabrani dan s vrijednostima, klizač dan po dan i gumb „Pokaži najgori dan”.
3. **Izbor grada:** polje s pretragom i popisom po zemljama umjesto 22 gumba. Adresa (`grad=`, `uz=`) ostaje. Uz `uz=` drugi grad ima svoje trake ispod.
4. **Ostalo na stranici** (vremenske prilike, mjeseci, tjedan, epizoda, zadnjih 12 mjeseci, svi gradovi) ostaje, ispod traka.
5. **Statične stranice gradova** (`/zrak/<grad>/`, HR i EN) dobivaju iste trake kao SVG, bez skripte i bez odabira dana.
6. **Dijeljenje:** trake kao slika i CSV, kroz postojeći `ChartShare`.

Datoteke: `pipeline/src/energymap/air/patterns.py`; `web/src/data/airPatterns.ts`, `web/src/air/{AirView,sections}.tsx`, nove `air/winterDays.ts` i
komponenta traka s testovima, `web/src/map/palette.ts`, `web/src/seo/airPages.ts`, `web/src/i18n/{hr,en}.ts`, `web/e2e/air.spec.ts`.

### 2. Cijene struje: „Dan u bojama”
- Red = zemlja, polje = sat; naslov kaže kad je struja u Hrvatskoj najjeftinija, a kad najskuplja. Danas i sutra (kad je objavljeno) jedno ispod drugog.
- Bez skripte; cijena sata u `<title>` polja i u tablici, koja ostaje niže. Negativna cijena ima svoju boju. Dani s 23 i 25 sati moraju raditi.
- Uz naslov stoji da je to veleprodajna cijena, ne cijena na računu kućanstva.
- Datoteke: `web/src/seo/{energyPages,energyCopy,style}.ts`, testovi.

### 3. Usporedbe: „Dvoboj”
- Dvije zemlje ili ista zemlja godinu ranije, isti mjesec; zrcalni stupci po izvorima, udio ili GWh, klizač kroz mjesece, naslov sa zaključkom.
- Nudi se samo mjesec koji je potpun za obje strane (`usable`). Krško i napomene ostaju kao u sadašnjim usporedbama.
- Odabir ide u adresu kao novi parametar; stare poveznice (`ca`, `cm`, `cy`, `cu`, `cp`) otvaraju isto što i danas.
- Sadašnje tri usporedbe ostaju ispod. Statična `/usporedbe/` dobiva dvoboj za zadnji potpun mjesec.
- Datoteke: `web/src/reports/{CompareView.tsx,compare,compareFindings}.ts`, `web/src/state/url.ts`, `web/src/seo/comparePages.ts`, i18n, e2e.

### 4. Uvoz i izvoz (10 zemalja)
- Susjedi u sredini, uvoz lijevo, izvoz desno, zadnjih 12 mjeseci. Uvodni tekst od devet redaka dijeli se na zaključak i odlomke uz pripadne grafove.
- Umjesto klizača: red od 12 mjeseci kao izbor (`<input type="radio">` i CSS), pa stranica i dalje radi bez skripte. Ako HTML naraste više od
  30 KB sažeto, ostaje samo zadnji mjesec i to se zapisuje ovdje.
- Datoteke: `web/src/seo/{tradePages,style}.ts`, testovi.

### 5. Edukacija: „Održi mrežu na 50 herca”
- Model na vrhu: vjetar, voda i plin prema potrošačima; frekvencija, gradska slika, gumb za ravnotežu. Uz njega uvijek piše da je mreža izmišljena, a račun
  pojednostavljen. Prije koda: izvor za stvarne granice frekvencije i podfrekvencijsko rasterećenje (ENTSO-E, HOPS); skica ih uzima okruglo.
- Druga mala skripta po uzoru na `learn-live.js`. Bez skripte vidi se slika u ravnoteži i objašnjenje, bez mrtvih klizača.
- Teme se slažu u četiri poglavlja; sva sidra (`#…`), tekst i strukturirani podaci ostaju.
- Datoteke: `web/src/seo/learnPages.ts`, nova `web/src/widgets/`, `web/vite.config.ts`, `web/e2e/seo.spec.ts`.

### 6. Zelena tranzicija
- Put do cilja: udio kroz godine i crta cilja za 2030. s jasno označenim razmakom. Postojeći pokazatelji ostaju ispod, bez okvira s prijelazom boje.
- Ne crta se predviđanje: samo ostvareno i cilj.
- Datoteke: `web/src/seo/{transition,transitionCopy,charts}.ts`, testovi.

### 7. Proizvodnja po zemljama (10 stranica)
- Godina u bojama: red = mjesec, crtica = dan, boja = udio obnovljivih. Prije koda: izmjeriti koliko dana ima potpune podatke u svakoj zemlji;
  zemlja s premalo potpunih dana ostaje bez traka.
- Izgradnja stranica zasad ne čita dnevne podatke; dodaje se jedna godišnja datoteka (oko 100 KB sažeto).
- Datoteke: `web/src/seo/{energyPages,prerender,site}.ts`, testovi.

### 8. Mjesečni izvještaji (26)
- Naslov sa zaključkom i dvoboj s istim mjesecom lani; tekst i tablice ostaju. Izvještaj bez istog mjeseca lani ostaje bez dvoboja.
- Datoteke: `web/src/seo/{report,reportCopy}.ts`, testovi.

### Razmotreno i odbačeno
- **Sve u jednom PR-u:** ne može se pregledati, a greška na jednoj stranici zadržala bi sve.
- **Prvo zajednički sustav dizajna, pa stranice:** nagađanje što će trebati; ovako dio nastaje kad ga prva stranica treba.
- **Preuzimanje cijelog `daily.json` u pregledniku:** do 393 KB za sliku kojoj treba nekoliko KB.
- **Skripte na svim statičnim stranicama:** sporije, a sadržaj bi ovisio o njima; izbor mjeseca može i bez njih.
- **Biblioteka za grafove ili animacije:** trake i stupci su nekoliko SVG putanja.
- **Isti izgled na karti i 3.643 stranice objekata:** karta je već glavni prikaz, a na stranici objekta traži se jedan podatak.

### Rizici
- Boje traka (plava → žuta → crvena, prijelaz na 25 µg/m³) odstupaju od dosadašnje odluke da su zimski medijani u jednoj plavoj. Trake pokazuju dane
  prema granici, a ne medijan, pa imaju svoju ljestvicu i legendu; ne smiju sličiti službenom indeksu (EAQI).
- Za Zrak se podaci i web objavljuju odvojeno: trake se pojavljuju tek nakon prve dnevne obrade zraka poslije spajanja.
- Promjena naslova (h1) i uvoda na statičnim stranicama može utjecati na tražilice: naslov u rezultatima (`<title>`), opis i adresa ne mijenjaju se.
- Naslovi koje piše kod moraju biti gramatički točni za sve gradove, zemlje i brojeve (hr i en); testovi prolaze kroz sve kombinacije.

### Izvan opsega
Karta, stranice objekata, županija i gradova, O karti, API; neprovjerena mjerenja u trakama (nema ih za više od pola gradova); predviđanja.

### Provjera svakog PR-a
- Zrak: pytest, ruff, mypy; za svih 22 grada zbroj iz `winterDays` jednak `days` i `daysOver` u `winters`; test s dva niza na istoj mjernoj točki.
- vitest, tsc, eslint, prettier; e2e uz `prefers-reduced-motion`, tipkovnicu i 320 px; stranica bez podataka i s jednom zimom.
- Pregled na probnoj adresi: HR i EN, svijetla i tamna tema, 320, 390 i 1366 px. Nakon spajanja pregled na gridatlas.eu.
- Brojke u novom vrhu usporede se s tablicom na istoj stranici.

**Redoslijed:** 1 Zrak, 2 Cijene struje, 3 Usporedbe, 4 Uvoz i izvoz, 5 Edukacija, 6 Zelena tranzicija, 7 Proizvodnja, 8 Izvještaji. Svaka cjelina je
zaseban PR i zasebno odobrenje za spajanje; nakon svake se može stati.

- [x] smjer odabran na skici (vlasnik 2026-12-25: „odlično! radi”)
- [x] odobrenje plana (vlasnik 2026-12-25: „da, odobren plan, kreni s kodom za Zrak”)
- [x] 1 Zrak: spojeno 2026-12-25 (#278). Razlike od plana: broj dana stoji samo uz čestice (uz °C bi
      „Dana > 25” čitalo kao topli dani); slika i statične stranice nose oznaku nepotpune zime; najviša vrijednost
      na karti (Slavonski Brod, 8. 1. 2016., 518,8 µg/m³) je validirano mjerenje usred epizode i ostaje.
      Nakon spajanja: trake se pojave tek nakon sljedeće dnevne obrade; provjeriti ih za svih 22 grada.
- [x] 2 Cijene struje: spojeno 2026-12-25 (#279), pregledano na gridatlas.eu (HR i EN). Razlike od plana: polja su HTML, a ne SVG trake (sat je
      odvojeno polje sa svojom cijenom, a dani s 23 i 25 sati rade bez posebnog koda); naslov s nalazom samo kad cijenu ima svaki sat.
      Ispravljeno usput: stranica je tvrdila da Crna Gora nema burzu, a trguje dan unaprijed od travnja 2023.; zemlje bez
      cijene sad se čitaju iz podataka.
- [x] 3 Usporedbe: spojeno 2026-12-25 (#280). Novi parametar `cd=<protivnik>,<mjesec>[,mwh]`; lijeva strana je
      postojeći `ca`. Bez izbora: Hrvatska prema Sloveniji, ostali prema Hrvatskoj, zadnji mjesec potpun na obje strane. Klizač upisuje
      adresu tek kad stane (Safari odbija stotinjak promjena u 30 s). Mali izvori (nikad iznad 1 %) idu zajedno.
- [x] 4 Uvoz i izvoz: spojeno 2026-12-25 (#281), pregledano na gridatlas.eu (HR, IT i EN). Stranice imaju 16 do 20 KB sažeto (granica 30 KB). Razlike od plana:
      nalaz stoji nad svakim mjesecom i u uvodu, a h1 ostaje jer stranica pokriva struju, plin i naftu; tablicu susjeda za zadnji mjesec
      zamjenjuje sam prikaz (iste brojke, sada za svih 12 mjeseci). Mjesec koji nije cijeli zadrži mjesto, ali se ne može odabrati
      (Italija: travanj i svibanj 2026.); tada uvod uzima Eurostatovu godinu umjesto zbroja 12 mjeseci.
      Ispravljeno usput: Markdown inačica stranica izostavljala je tablicu dvoboja; tražilica gradova na Zraku nalazi grad i po
      izvornom nazivu i po nazivu na drugom jeziku („Wien”, „Beograd”).
- [x] 5 Edukacija: spojeno 2026-12-25 (#282). Granice su iz izvornika: Uredba 2017/1485, Prilog III. (±0,05 Hz, 0,2 i 0,8 Hz) i
      Uredba 2017/2196, Prilog (49 Hz i 5 %, 48 Hz i 45 %, najmanje 6 koraka); šest jednakih koraka između njih izbor je modela. Nova
      skripta `/learn-grid.js`; kontrole uključuje tek ona. Vjetrenjače se zakrenu samo na promjenu (pravilo 5), ne vrte se stalno.
      Novi odjeljak „Zašto baš 50 herca” s izvorima. Teme su u četiri poglavlja s popisom ispod modela; na mobitelu taj popis
      zamjenjuje sklopivi sadržaj. Priče su s početka stranice prešle u zadnje poglavlje.
- [x] 6 Zelena tranzicija: spojeno 2026-12-25 (#283). Slika pokazuje iste godine kao tablica (zadnjih deset) i zamjenjuje
      dosadašnji graf službenog udjela. Uz razmak stoji i računica koliko bi udio trebao rasti godišnje, s napomenom da nije predviđanje.
      Uvod je jedna rečenica; ostale tri otvaraju svoje odjeljke.
      Nađeno, nije dio ovoga: od oko 24. prosinca tekuća godina prelazi prag pokrivenosti od 98 % i računa se kao potpuna
      (`periodRows`, `COMPLETE_COVERAGE`), isto i mjesec na zadnji dan. Popraviti: razdoblje je potpuno tek kad završi.
- [ ] 7 Proizvodnja po zemljama: kod gotov 2026-12-25, čeka CI i spajanje. Izmjereno: u 2025. devet zemalja ima 364 ili 365 dana s punom
      pokrivenošću, Albanija nijedan (nema ni stranicu). Trake ima osam zemalja; Kosovo ne, jer mu u podacima nedostaju obnovljivi izvori.
      Godina je zadnja potpuna, ista kao u ostatku stranice. Nađeno: pokrivenost broji bilo koji izvor, pa je Srbija 3. 8. 2026. „potpuna” bez
      lignita i hidra i bila bi najzeleniji dan. Dan s manje od 35 % proizvodnje okolnih dana zato ostaje prazan. Isti dan i dalje ulazi
      u mjesečne i godišnje zbrojeve te u slike dana; to je zaseban posao u cjevovodu.
- [ ] 8 Mjesečni izvještaji: kod gotov 2026-12-25, čeka CI i spajanje. Naslov uspoređuje udio obnovljivih s istim mjesecom godinu ranije
      („godinu ranije”, ne „lani”, jer izvještaj ima trajnu adresu); udjeli koji se ispisuju isto zovu se jednakima. Dvoboj crta isti kod kao
      Usporedbe (`seo/duelMarkup.ts`). Bez oba potpuna mjeseca nema ni naslova ni dvoboja. Tekst, pločice i tablice ostaju.
