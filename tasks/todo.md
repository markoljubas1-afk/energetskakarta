# Plan: Energetska karta Hrvatske i susjednih zemalja

Ovdje su samo otvorene stavke i planovi u tijeku. Dovršeni planovi preneseni su doslovno u `tasks/arhiva/`; kad kod ili test spominje odjeljak
„tasks/todo.md, …” kojeg ovdje nema, traži se ondje (`grep -rn "Faza Z" tasks/arhiva`).

| Datoteka | Sadržaj |
|---|---|
| `arhiva/plan-1.md` | cilj, arhitektura, izvori, model podataka, dizajn, Faze 0–42 (do 18. 11.) |
| `arhiva/plan-2.md` | Faza 43 do provjere stanja 7. 12. |
| `arhiva/plan-3.md` | Albanija i Kosovo, geotermalna energija, EU projekti, Faza V, zrak (7. do 20. 12.) |
| `arhiva/plan-4.md` | slike za dijeljenje, usporedbe, točnost podataka, dvojnici, novi izgled, geotermalna energija kroz godine (20. do 27. 12.) |

**Kako se vodi:** novi plan dolazi na dno. Kad je cjelina spojena i provjerena uživo, seli se u zadnju datoteku arhive, a što od nje ostane otvoreno upisuje
se u popis ispod.

## Cilj
Moderna, brza interaktivna karta energetske infrastrukture, građena isključivo iz primarnih otvorenih izvora, za deset zemalja: HR, SI, HU, RS, BA, ME, IT,
AT, AL i XK. Projekt je nekomercijalan (odluka 2026-09-16).

## Otvoreno (pregled 2026-12-26)

Svaka od 83 neoznačene stavke dotadašnjeg plana uspoređena je sa spojenim PR-ovima (zadnji #287), kodom, tajnama i varijablama na GitHubu, pokretanjima
poslova i objavljenim podacima (izgradnja 20261223T193440Z).

### Vezano uz datum
- [x] **26. 12., nakon objave #288:** trake zime vide se na stranicama gradova u Zraku na gridatlas.eu (L-168)
- [ ] **Pon 28. 12., tjedna izgradnja karte:** pokretanje u 03:12 UTC iz okidača, a rezerva istog dana ne ponavlja izgradnju (#265, #266, #276). Tek ta objava
      donosi podatke iz #246–#275, pa uživo provjeriti:
  - [ ] snage: RHE Velebit 276 MW, HE Zakučac, HE Dubrovnik kao dva agregata, HE Peruća, Đerdap I i II, Perućica
  - [ ] dvojnici iz #250, #251, #254, #259, #261, #264, #270 i #272 su na karti jednom; popis u issueu „Mogući dvojnici na karti”
  - [ ] VE Kamensko i VE Voštane u Hrvatskoj, svaka s 21 MW (#247, #290); GEM za obje ima jedan zapis od 42 MW
  - [ ] oznaka približnog položaja i talijanske elektrane u svojim općinama (#252, #253)
  - [ ] sloj EU projekata, `/planirani-projekti/` i `/en/planned-projects/` (danas još 404), hrvatski nazivi u oblačiću
  - [ ] snaga „u planu” po fazama (#273, #274)
  - [ ] stare adrese EMODnetovih vjetroelektrana preusmjeravaju, npr. `/objekt/emodnet-windfarms-519/` (#275)
  - [ ] popis promjena nema lažnih promjena zbog novih adresa
  - [ ] `osm-scheduled` čita objavljeno preko nove varijable (L-147)
- [ ] **Od 29. 12.:** uklanjanje `air/now.json`, uz odobrenje vlasnika (web ga više ne čita; plan-4, „Satna datoteka zraka”, PR C)
- [x] **Prijelaz u 2027.** (provjera 28. 12., vlasnik: „da, kreni s provjerom prijelaza u 2027.”): dnevni podaci o struji, stranice i
      aplikacija isprobani su lokalno za 31. 12., 1. 1., 2. 1. i 2. 2., a projekcije za 1. 1. Nađeno: „Zbroj za odabrano razdoblje” nudio bi ljeto
      2027., dakle prazno, do ljeta. Ispravak: nudi zadnje ljeto koje podaci u cijelosti pokrivaju (`latestSummer`)
- [ ] **Prije 1. 1.:** `SCHEDULE_OSM` mora biti `true`. O njoj ovise i `projections` (1. 1. u 05:40 UTC, razdoblje 2028.–2032.),
      `eurostat-update`, `emodnet-update`, `geothermal-update` i `images-update`, ne samo tjedna izgradnja
- [ ] **1. 1. 2027.:** instalirana snaga prelazi na 2027. (HR, HU, AT): `/zemlja/hr/` ispod sažetka
- [ ] **3. 1.:** `capacity-monthly` (Italija 2027., Austrija plin; #249, #250) i EMODnet. Isprobano lokalno 28. 12. s datumom 3. 1.: bez novih podataka ne mijenja ništa,
      nova godina ulazi, nestala objavljena godina zaustavlja objavu. Rubni slučaj: ako jedna zemlja objavi 2028. prije nego što većina ima 2027., posao pada i ostaju stari podaci
- [ ] **Od 4. 1.:** gradovi kad se JRC vrati; zadržani podaci vrijede do 19. 2. 2027. (#240)

### Kod, bez odluke vlasnika
- [ ] potvrda dana bez izvora: `series-survey` zemlju po zemlju; run 51856181212 prekinut je nakon sat vremena (plan-4, „Dani kojima nedostaju izvori”)
- [ ] geotermalne elektrane u sloju elektrana: Velika 1 (stoji od 2023.) i Draškovec (nikad izgrađen) vode se kao „u pogonu”, suprotno popisu u
      `overrides/geothermal.yaml`; „Termovalorizzatore TSN” u Italiji vodi se kao geotermalna (nađeno 27. 12., izgradnja 20261223T193440Z)
- [ ] snage bez pouzdanog podatka: Szügy, Reißeck-Kreuzeck, Innerfragant, Nádasd, Acquoria/Arci, Oroszlány biomasa, Montalto di Castro
      (plan-4, „Dvojnici na udaljenim mjestima”)
- [ ] nadogradnje paketa weba: PR #297 (14 paketa, zamijenio #187), nakon provjere 28. 12.
- [ ] elektrane s pogrešnom vrstom (pregled 27. 12.): plan na dnu, odobren; kod nakon pregleda 28. 12.
- [ ] praćenje `live-hourly`: javlja li ENTSO-E greške 599; po potrebi `WORKERS` s 4 na 2 ili 3 (#231, #233)

### Čeka odluku vlasnika
- [ ] tokovi uživo uključeni pri prvom posjetu (danas isključeni)
- [ ] dodatni jezici; manje fontova (oko 40 kB, uz vidljivu promjenu); sloj rizika od poplava; brojač snage u vremeplovu
- [ ] video o reverzibilnoj hidroelektrani; promptovi su u plan-2, „ZA NASTAVAK”
- [ ] TYNDP: bez pisane dozvole ENTSO-E-a ne ulazi u kartu (plan-3, „provjera licencija”). Projekti s popisa Unije već su na karti (#267).

### Radi vlasnik
- [ ] tajna `OPENAQ_API_KEY` na GitHubu (Sarajevo po satu); bez nje se taj izvor preskače
- [ ] Bing Webmaster Tools; izvoz „Stranice” iz Search Consolea; vanjske poveznice na stranicu
- [ ] LCP i fps na stvarnom mobitelu

### Zatvoreno ovim pregledom
- **Koraci „CI, probna izgradnja, spajanje”** za #227–#277: svi PR-ovi su spojeni. Što od njih ovisi o objavi, na popisu je za 28. 12.
- **Faza 1c:** HE Miljacka, VE Orljak i VE Voštane su na karti; Senj (156 MW), Zadar 6 (44 MW) i Freilaenderalm u podacima su po jednom.
- **G-4** termalni izvori: 180 izvora u izgradnji. **U-3:** #268. **Dvostruki zapisi EMODnet i GEM:** #272. **Boje za daltoniste:** #133.
- **Zrak Z3b, Z4 i Z5, okidači Workera:** spojeno (#159–#201, #214); `air-hourly` radi svaki sat, `air-update` u 05:12 UTC.
- **Slike za dijeljenje i godišnja kartica:** #160 i #191. **Usporedbe:** #227–#234. **Prvi pregled dvojnika:** #264 i #270.
- **N-1:** kartice i sheme na izmišljenoj mreži su na Edukaciji. Prikaz ispada na stvarnoj mreži ne radi se zbog sigurnosti (plan-2).
- **Stare engleske poveznice** zadržavaju sliku i mjesto (#291). **Četiri geotermalna projekta** imaju opis (#292), a popis i mjesta koja već rade: Zagreb, Bošnjaci, Sveta Nedelja i Bizovac. **Vođena priča „Toplina ispod nas”** (#298) je uživo. **#118 i #202** zatvoreni bez spajanja.
- **Četiri vjetroelektrane iz EMODneta** koje naša karta nema (istraženo 25. 12.): nema se što dodati.

## Elektrane koje su krivo „u pogonu” — ODOBRENO 2026-12-27 (vlasnik: „da, odobren plan, kreni s kodom i probnom izgradnjom”)

**Cilj:** sloj „Elektrane” više ne prikazuje kao pogone koji rade tri elektrane koje ne rade, a spalionica u Trstu više nije sunčana elektrana.

**Nalaz** (izgradnja 20261223T193440Z)

| Zapis | Na karti | Što kažu izvori |
|---|---|---|
| Velika 1: `osm:way/773126631` + `gem:L100001042905:operating` | u pogonu, 17,5 MW | stoji od 20. 5. 2023.; 12. 1. 2026. vraćena je u posjed Geoena, a za ponovno pokretanje nema roka (tportal 21. 1. 2026.) |
| Draškovec: `gem:L100001042906:operating` | u pogonu, 18,6 MW, od 2018. | nikad izgrađen (eMeđimurje 12. 11. 2026.); na karti je samo zbog GEM-a |
| Termovalorizzatore TSN: `osm:way/237588774` | geotermalna, u pogonu, bez snage | toplana na drvo u Selleru (Val Camonica, ne Trentino), 3 MW struje; od ožujka 2019. na plin, vlasnik najavio gašenje 31. 12. 2019. Oznaka u OSM-u je iz 2021. |
| Termovalorizzatore di Trieste: `osm:way/1260583615` + `gem:L100000823929:operating` | sunčana, 8,6 MW | u OSM-u spalionica otpada; tehnologija i vjerojatno snaga došle su iz spojenog GEM-ova zapisa |

Hrvatskoj se tako kao snaga u pogonu broji 36,1 MW geotermalne energije (od ukupno 5.479,5 MW), a ne radi ništa od toga.

**Pristup**
- [ ] `closed` u `overrides/conflation.yaml` prima i `gem:` ključ, uz obavezan https izvor. Danas prima samo OSM, pa bi se Velika 1 vratila kao samostalan zapis GEM-a,
      a Draškovec se uopće ne može upisati. Zapis GEM-a izostavlja se prije spajanja; neiskorišten unos prijavljuje se kao i dosad.
- [ ] unosi: Velika 1 (OSM i GEM), Draškovec (GEM), TSN (OSM), svaki s izvorom; opis popisa: „ne radi”, a ne samo „zatvoreno zauvijek”
- [ ] `never` za Trst: spalionica i GEM-ova elektrana postaju dva zapisa. Prije upisa u probnoj izgradnji potvrditi ime i vrstu GEM-ova zapisa.
- [ ] test: elektrana koja u `overrides/geothermal.yaml` ima status `stopped` mora biti i u `closed`, i obratno; tko promijeni jedno, mora i drugo
- [ ] `pipeline.yml` se pokreće i na `overrides/**`: danas se testovi pipelinea ne pokreću u PR-u koji mijenja samo te datoteke (L-170)
- [ ] uskladiti komentar u `web/src/data/geothermal.ts`

**Što korisnik vidi:** Velika 1 i Draškovec nestaju iz sloja „Elektrane” i iz zbroja snage. U sloju „Geotermalna energija” ostaju kao „ne radi”, s objašnjenjem.
TSN nestaje. U Trstu ostaju spalionica bez poznate snage i zasebna sunčana elektrana.

**Razmotreno i odbačeno**
- novi status „ne radi” u sloju elektrana: točniji prikaz, ali mijenja shemu, filtre, boje, legendu, stranice i prijevode zbog jedne elektrane koju geotermalni sloj
  već tako prikazuje. GEM-ove zapise `mothballed` i `retired` karta i danas izostavlja.
- TSN prebaciti na biomasu sa 3 MW: vrijedilo bi da radi
- `nowhere` za Draškovec: radi, ali znači nešto drugo (nepoznat položaj)

**Rizici**
- za TSN je potvrđena odluka o gašenju, a ne i stanje nakon 2019.; ako se nađe da radi, unos se briše i upisuje biomasa
- Velika 1 može ponovno krenuti: čuvar u priči i novi test traže da se tada ukloni i unos u `closed`
- stranice tih elektrana nestaju iz sljedeće objave: provjeriti kako se ponašaju stare adrese

**Provjera:** jedinični testovi (GEM zapis u `closed`, OSM i GEM iste elektrane, neiskorišten unos, neispravan ključ), ruff, `mypy --strict`, pytest; probna izgradnja iz
grane bez objave, s popisom promjena u kojem su samo ta četiri mjesta; nakon tjedne izgradnje pregled uživo.

**Rok:** da uđe u izgradnju 28. 12. u 03:12 UTC, mora biti spojeno prije toga. Ako probna izgradnja ne završi na vrijeme, čeka sljedeću.

**Zahvaćeno:** `overrides/conflation.yaml`, `pipeline/src/energymap/conflate.py`, `pipeline/tests/test_conflate.py`, `pipeline/tests/test_geothermal.py`,
`.github/workflows/pipeline.yml`, `web/src/data/geothermal.ts` (komentar).

**Izvori:** [tportal](https://www.tportal.hr/biznis/clanak/najveca-geotermalna-elektrana-u-groznom-stanju-umjesto-da-proizvodi-potrosit-ce-milijune-20260121),
[eMeđimurje](https://emedjimurje.net.hr/vijesti/drustvo/3313175/draskovec-drzava-vratila-1474-milijuna-eura-za-elektranu-koja-nikad-nije-proradila/),
[Gazzetta delle Valli](https://www.gazzettadellevalli.it/valle-camonica/sellero-il-caso-tsn-e-le-proteste-delle-famiglie-243466),
[Servizi a Rete](https://serviziarete.it/energy-wood-acquisisce-il-sistema-di-teleriscaldamento-di-sellero-novelle/), oznake zapisa na openstreetmap.org.

## Elektrane s pogrešnom vrstom — ODOBRENO 2026-12-27 (vlasnik: „da, odobren plan, kreni s kodom nakon sutrašnjeg pregleda”)

**Cilj:** vrsta elektrane na karti odgovara izvoru, a spajanje dvaju izvora više ne može spalionici ili trafostanici dati sunce.

**Pregled 27. 12.** (izgradnja 20261223T193440Z, 13.864 zapisa): uspoređena su imena svih zapisa s vrstom, a oznake u OSM-u za 1.235 spojenih s GEM-om i za skupinu
„ostalo”. Bez ikakve oznake vrste ostaje 377 malih elektrana, kod kojih ni ime ne pomaže.

**Istražena tri slučaja**
- **Eni Power Taranto** (`osm:way/1372480985`, 240 MW, „ostalo”): 240 MW je plinski projekt iz 2007., odobren 2010. (Ministarstvo okoliša). Isti pogon GEM vodi kao Taranto
  Refinery, 48,5 MW, u pogonu (`L100000407557:operating`), a Ministarstvo je 2017. za postojeću kogeneraciju odobrilo zamjenu opreme od oko 42 + 12 MW. Isti je pogon
  dakle na karti dvaput, a 240 MW najvjerojatnije nikad nije izgrađeno. Izravna potvrda da nije građeno nije nađena.
- **„UDINE N.E.”** (`osm:relation/3314926`, „sunčana”, 1,5 MW): trafostanica Udine Nord Est, 132 kV. Isti obris u OSM-u postoji i kao trafostanica (`way/60334030`), a relacija je
  pogrešno označena kao elektrana. Snaga i vrsta došle su iz GEM-ova zapisa sunčane elektrane u blizini.
- **„Courdoun (dismessa)”** (`osm:node/3575169223`): „dismessa” znači ugašena; na karti je kao pogon koji radi. Drugi izvor nije nađen.

**Pristup**
- [x] `osm/tags.py`: `wood`, `biomethane` i `biowaste` su biomasa. Osam hrvatskih elektrana na drvo (31,4 MW) prelazi iz „ostalo”; biomasa u pogonu u HR 32,7 → 64,1 MW
- [x] `conflate.evaluate`: zapis OSM-a bez poznate vrste (i spalionica) ne spaja se sam sa suncem ni vjetrom iz GEM-a, nego ide na popis za pregled. U sadašnjim podacima
      takva su samo tri spajanja, Trst, Parma i Udine, i sva tri su kriva; ispravno se ne gubi nijedno
- [x] `conflation.yaml`, `closed`: Udine N.E. (nije elektrana) i Courdoun, s poveznicom na zapis u OSM-u
- [x] `conflation.yaml`, `force`: Taranto `osm:way/1372480985` + `L100000407557:operating`: jedan zapis, plin, 48,5 MW
- [x] `conflation.yaml`, `capacity` samo s vrstom: Crljenac, Ribbe i Tenneck su hidroelektrane (po imenu, snaga ostaje nepoznata)
- [x] unos `never` za Trst ostaje: čuva spajanje i ako OSM promijeni oznaku

**Što korisnik vidi:** osam hrvatskih elektrana dobiva boju i filtar biomase. U Parmi i Udinama sunčane elektrane postaju zasebni zapisi; Udine N.E. ostaje u sloju trafostanica.
Italija gubi 240 MW snage koja ne postoji.

**Razmotreno i odbačeno**
- samo pojedinačni unosi `never`: ispravljaju današnja tri slučaja, a sljedeći bi opet prošao
- zabraniti svako spajanje zapisa bez vrste: izgubila bi se dva ispravna spajanja hidroelektrana (Roncovalgrande, Maso Corona)
- pogađanje vrste iz imena: danas vrijedi za tri elektrane, a uvelo bi pravilo za više jezika

**Rizici**
- kad drvo postane biomasa, zapisi se mogu spojiti ili sudariti s GEM-ovima; popis promjena i popis mogućih dvojnika u probnoj izgradnji
- Taranto: ako se nađe da je 240 MW izgrađeno, unos `force` se mijenja

**Provjera:** jedinični testovi (nove oznake; spalionica i zapis bez vrste uz sunce, vjetar, vodu i biomasu), ruff, `mypy --strict`, pytest; probna izgradnja bez objave,
s popisom promjena; nakon objave pregled uživo.

**Redoslijed:** zaseban PR, nakon pregleda tjedne izgradnje 28. 12. Na karti je nakon sljedeće tjedne izgradnje ili ručne objave uz odobrenje.

**Zahvaćeno:** `pipeline/src/energymap/osm/tags.py`, `pipeline/src/energymap/conflate.py`, `overrides/conflation.yaml` i testovi.

**Izvori:** [projekt 240 MW](https://va.mite.gov.it/it-IT/Oggetti/Documentazione/117/146), [dekret 2017.](https://va.mite.gov.it/it-IT/Oggetti/Info/996),
[trafostanica Udine Nord Est](https://www.openstreetmap.org/way/60334030), [Courdoun](https://www.openstreetmap.org/node/3575169223)

**Mogući dvojnik kod Tivolija (2026-12-27): ostaje na popisu za pregled.** GEM-ova Acquoria (49 MW) i `osm:relation/18341564` „Centrale Arci - Tivoli”
(5 MW, reverzibilna) stoje na istom mjestu (52 m). Dokument Ministarstva okoliša vodi Arci i Acquoriju kao dvije elektrane, pa je u OSM-u kriv ili naziv ili
položaj. Bez potvrde se ne spaja ni ne razdvaja.

## Punionice: bogatija kartica i filtar „Samo brze” — ODOBRENO 2026-12-27 (vlasnik: „da”; podaci odmah, u zasebnoj grani)

**Cilj:** kartica punionice kaže koje priključke ima, naplaćuje li se i je li otvorena 0–24, a karta može prikazati samo brze.
Vlasnik je 2026-12-27 odobrio da PR s podacima krene odmah i da se doda veza iz točke 8.

**Stanje (izmjereno 2026-12-27, svih 596 hrvatskih punionica, oznake iz OSM-a):**
- Priključci su upisani za 47 % (Type 2, CCS, CHAdeMO, rijetko Schuko i Tesla), naplata za 45 %, radno vrijeme za 26 %
  (150 od 154 zapisa je „24/7”), pristup za 37 %. Ništa od toga danas ne preuzimamo.
- Brzih je 140 (23 %): 105 ima upisanih 50 kW ili više, ostale se prepoznaju po istosmjernom priključku. CCS ima 137, pa bi
  zaseban filtar „CCS” bio gotovo isti popis. Za 314 (53 %) nema ni snage ni priključaka.
- 12 zapisa ima `motorcar=no`: nisu za automobile (većinom punjači za bicikle), a danas su na karti kao punionice.
- Isti operater pisan je na više načina („ELEN”, „Elen”, „elen”): u regiji 156 takvih skupina, 8.206 punionica.

**Odluke:**
1. Izvor ostaje OSM (ODbL, već naveden). Bez novih izvora u ovom planu.
2. „Brza” = najveća upisana snaga ≥ 50 kW; kad snage nema, istosmjerni priključak (CCS, CHAdeMO, Tesla Supercharger).
   Upisana snaga ima prednost: CCS s 25 kW nije brza. Punionica bez oba podatka nije brza ni spora, nego nepoznata.
3. Filtar je jedan prekidač „Samo brze punionice”, vidljiv kad je sloj uključen. Uz njega piše da punionice bez podatka o
   snazi i priključku nisu prikazane. Stanje ide u poveznicu.
4. Zbirni krugovi na širokom prikazu moraju pratiti filtar: ćelija dobiva `fastCount`, a veličina i broj čitaju njega.
   Odbačeno: zasebni krugovi za brze i ostale (dva kruga na istom mjestu).
5. Kartica: „Priključci” (npr. „CCS × 2, Type 2 × 1”; bez broja kad nije čitljiv), „Naplata” (da/ne), „Otvoreno 0–24” samo
   za `24/7`, „Pristup” samo kad je ograničen (kupci, privatno). Nepoznati red se ne prikazuje, osim operatera kao i dosad.
6. Operateri: skupine koje se razlikuju samo velikim slovima, točkama i razmacima dobivaju najčešći zapis; kratak popis
   u `charger_operators.py` rješava ostalo („Tesla, Inc.” → „Tesla”, „a2a” → „A2A”). HEP se ne spaja s ELEN-om: to nije isti zapis.
7. Zapisi s `motorcar=no` izlaze iz sloja.
8. Kartica ima vezu „Nedostaje podatak?” na taj objekt u OpenStreetMapu, gdje ga svatko s računom može dopuniti.

**PR A, podaci:** `osm/tags.py` (priključci, naplata, 24/7, pristup, brza), `schema.py`, `osm/extract.py`, sređivanje operatera u
izgradnji, `tiles.py`, `products.py` (`fastCount`), `diff.py`; testovi za svako pravilo. Probna izgradnja bez objave.
**PR B, stranica:** `selection.ts`, `DetailsPanel.tsx`, `filters.ts`, `layers.ts`, `FiltersPanel.tsx`, `url.ts`, `hr.ts`/`en.ts`; jedinični
testovi i e2e za karticu i filtar (široki i bliski prikaz, 320 px). Spaja se tek kad su novi podaci objavljeni, da filtar ne
bi prikazao praznu kartu.

**Rizici:**
- Popis promjena („što je novo”) prijavio bi tisuće izmjena zbog novih polja. Riješeno u PR-u A: svojstvo koje objavljena
  karta još nema ne računa se kao promjena objekta. Preimenovani operateri jesu promjena (oko 800 punionica, jednom).
- Pločice i datoteka za preuzimanje narastu: izmjeriti na probnoj izgradnji.
- Udjeli su mjereni za Hrvatsku; za ostale zemlje mjeri ih probna izgradnja.

**Regija (probna izgradnja 20261227T145538Z):** 19.332 punionice, 2.852 brze, za 11.471 (59 %) nema ni snage ni priključka
(IT 78 %, AT 42 %, HU 25 %, HR 53 %; AL, ME i XK gotovo sve). Iz sloja je izašlo 1.035 zapisa s `motorcar=no`, oko 97 % za
bicikle, ostalo za autobuse, kamione i brod. PR s podacima (#301) spojen je 2026-12-27.

**Provjera:** broj punionica prije i poslije razlikuje se samo za zapise s `motorcar=no` i promjene u OSM-u; zbroj `fastCount` =
broj brzih u podacima; hrvatske brojke odgovaraju gornjima; ruff, mypy, pytest, tsc, eslint, vitest, e2e; pregled uživo HR/EN.

**Izvan opsega:** cijena i zauzetost uživo, službeni registri (austrijski uvjeti nisu pročitani, slovenski je CC BY-SA pa treba
provjeriti spajanje s ODbL-om, talijanski nema izričitu licencu, hrvatski registar nema ni licencu ni preuzimanje), usporedba sa
zagrebačkim popisom, stranica „Punionice u Hrvatskoj”, složena radna vremena.

**Zagrebački popis (usporedba 2026-12-27): ne uvoziti.** Otvorena dozvola, ali samo 40 punionica (datoteka iz lipnja 2025.), bez
snage i operatera, s vrstom „AC” ili „AC, DC” umjesto priključka. Mi na širem području Zagreba imamo 104. Unutar 50 m od naše je
15, dalje od 300 m je 11 (npr. Tomislavov dom, Slavonska avenija 100, Maslenička 1); jesu li ondje još, popis ne kaže.

## Najbliža brza punionica — ODOBRENO 2026-12-27 (vlasnik: „da, odobren plan, kreni s kodom za PR s podacima”)

**Cilj:** vozač jednim pritiskom vidi nekoliko najbližih brzih punionica, s udaljenošću, snagom, priključcima i vezom na navigaciju, a njegova lokacija ne napušta
preglednik.

**Izmjereno** (probna izgradnja 20261227T145538Z; brze u pogonu bez privatnih: 2.804, nepoznate brzine: 11.191)

| Mjesto | Najbliža brza | Brzih do 100 km | Nepoznatih koje su bliže |
|---|---|---|---|
| Zagreb | 0,5 km | 101 | 4 |
| Split | 13,1 km | 24 | 12 |
| Knin | 34,4 km | 30 | 3 |
| Dubrovnik | 67,5 km | 2 | 7 |
| Podgorica | 164,6 km | 0 | 76 |
| Tirana | 176,4 km (Italija, preko mora) | 0 | 103 |

- Popis samo s brzima zavarava: u Splitu je bliže 12 punionica kojima snaga nije upisana.
- 417 brzih ima drugi zapis istog operatera unutar 100 m; bez grupiranja bi u Zagrebu i Kninu isto mjesto zauzelo više redaka.
- Datoteka: brze sa svim poljima 59 KB, položaji nepoznatih 52 KB, zajedno oko 112 KB (gzip). Preuzima se samo na pritisak.

**Pristup**

*PR A, podaci*
- [x] nova datoteka `fastchargers.json` u izgradnji: verzija, izvor, licenca i vrijeme preuzimanja jednom na vrhu; brze u pogonu bez privatnih (id, položaj, naziv, operater,
      snaga, priključci, pristup, zemlja) i samo položaji onih nepoznate brzine
- [x] adresa datoteke u `current.json`, neobavezna kao `nearby`: stranica radi i s izgradnjom koja je nema

*PR B, stranica*
- [x] gumb „Najbliža brza punionica” ispod sloja Punionice, uz „Samo brze”; nudi „Koristi moju lokaciju” i „Koristi središte karte” (to vrijedi i nakon pretrage grada)
- [x] do pet mjesta unutar 100 km, s udaljenošću, operaterom, snagom ili „snaga nije upisana”, priključcima, zemljom i oznakom „samo za kupce”
- [x] zapisi istog operatera do 100 m jedno su mjesto, s brojem punionica; dva različita operatera ostaju odvojena
- [x] redak „Bliže je još N punionica kojima snaga nije upisana”, s gumbom koji isključuje „Samo brze”
- [x] kad u krugu od 100 km nema nijedne: poruka to kaže i ne nudi onu preko mora
- [x] odabir retka otvara postojeću karticu punionice; „Navigacija” otvara vanjsku kartu samo s odredištem, bez polazišta, i to piše uz vezu
- [x] napomena: zračna udaljenost, ne cestovna; ne znamo je li punionica slobodna; pokriveno je deset zemalja

**Privatnost:** lokacija se čita samo na pritisak, računa se u pregledniku, ne sprema se i ne upisuje u adresu stranice. Karta se ne pomiče na korisnika, jer bi se dijelovi
karte za to područje tražili od MapTilera. Kad se odabere punionica, karta se pomiče na nju, pa poslužitelj karte tada vidi koje se područje gleda; tekst uz gumb ne smije
obećati više od toga.

**Odstupanje od prvog prijedloga:** „klik na mjesto” otpada. Klik na kartu već otvara objekte, a središte karte daje isto bez novog načina rada.

**Razmotreno i odbačeno**
- u kartici „Kod mene”: ona zaokruženu lokaciju šalje servisu za vrijeme
- računanje iz pločica karte: učitan je samo vidljivi dio, pa bi najbliža mogla nedostajati
- preuzimanje svih punionica s punim podacima: 229 KB umjesto 112 KB, bez koristi za popis
- cestovna udaljenost: traži vanjski servis kojem bi se slala lokacija

**Rizici**
- u OSM-u brza punionica može biti upisana, a ugašena; kartica već vodi na ispravak u OpenStreetMapu
- 100 km je naš odabir; u Dubrovniku daje dva zapisa, u Crnoj Gori i Albaniji nijedan

**Provjera:** jedinični testovi za izgradnju datoteke, udaljenost, grupiranje, granicu od 100 km i broj nepoznatih, na primjerima Zagreba, Splita, Dubrovnika i Tirane. Test u
pregledniku: lažna lokacija, odbijena dozvola, izgradnja bez datoteke, 320 px, HR i EN, te da nijedan zahtjev ni adresa stranice ne sadrže zadanu lokaciju. Zatim pregled uživo.

**Redoslijed:** PR A, probna izgradnja, objava podataka (redovito 4. 1. ili ranije uz odobrenje), pa PR B.

**Zahvaćeno:** `pipeline/src/energymap/` (nova `fast_chargers.py`, `build.py`), `web/src/data/` (`current.ts`, nova `fastChargers.ts`), `web/src/panels/` (nova kartica,
`FiltersPanel.tsx`), `web/src/app/App.tsx`, `web/src/i18n/`, testovi i `web/e2e/chargers.spec.ts`.

## Stranica „Punionice u Hrvatskoj” — ODOBRENO 2026-12-27 (vlasnik: „da, odobren plan, kreni s kodom za PR s podacima”)

**Cilj:** tko u tražilici pita gdje su punionice za električna vozila u Hrvatskoj, dobiva stranicu s provjerljivim brojkama i put do karte i najbliže brze punionice.

**Izmjereno** (probna izgradnja za #305, punionice u pogonu upisane u OpenStreetMap)

| Zemlja | Punionica | Brzih | Brzina nepoznata |
|---|---|---|---|
| Hrvatska | 583 | 140 | 53 % |
| Slovenija | 505 | 95 | 57 % |
| Mađarska | 1.861 | 467 | 25 % |
| Srbija | 113 | 43 | 31 % |
| BiH | 196 | 10 | 65 % |
| Italija | 9.505 | 767 | 78 % |
| Austrija | 6.448 | 1.326 | 42 % |
| Crna Gora, Albanija i Kosovo | 102 | 0 | gotovo sve |

- **Operateri u HR:** ELEN 135, Qelo 41, Petrol 34, Tesla 23, Lidl 16; za 208 (36 %) nije upisan. Među brzima: ELEN 52, Tesla 15, Petrol 12.
- **Ostalo u HR:** CCS ima 137 punionica, CHAdeMO 88, Type 2 218; o naplati se zna za 261 (45 %).
- **Zračna udaljenost do najbliže brze:** Dubrovnik 68 km, Knin 34, Metković 26, Zadar 14, Požega 14, Split 13; od 25 provjerenih gradova 18 ima brzu unutar 10 km.

**Sadržaj stranice** (`/punionice/` i `/en/charging-stations/`)
- [x] odgovor u prvoj rečenici: koliko je punionica i koliko brzih upisano, s datumom podataka
- [x] najveće mreže: ukupno i brzih, s brojem onih bez upisanog operatera
- [x] priključci i što je „brza” (50 kW ili više, ili istosmjerni priključak kad snaga nije upisana)
- [x] udaljenost do najbliže brze za županijska središta, od najveće; uz svaku broj bližih nepoznate brzine
- [x] deset zemalja u tablici, uvijek sa stupcem „brzina nepoznata”
- [x] napomena pri vrhu: ovo je što je upisano u OpenStreetMap, nije službeni registar; kako dopuniti podatak
- [x] poveznice na kartu (sve i samo brze) i na „Najbliža brza punionica”; opis, strukturirani podaci, karta weba i verzija u Markdownu kao na ostalim stranicama

**Pristup**
- [x] *PR A, podaci:* `stats.json` dobiva neobavezan odjeljak `chargers`: po zemlji broj, brze, nepoznate, priključci i operateri. Datoteka već služi za zbrojeve po zemljama
- [x] *PR B, stranica:* `web/src/seo/chargerPages.ts`; udaljenosti se računaju pri izradi stranica iz `fastchargers.json`. Bez tih podataka stranica se ne izrađuje i nitko na nju
      ne vodi
- [x] županijska središta: popis s položajima u repozitoriju, iz GeoNamesa (CC BY 4.0), s navođenjem izvora na stranici

**Što stranica ne smije reći**
- da je neka zemlja „najbolja” ili ima „najviše brzih po stanovniku”: udio nepoznatih je od 25 do 100 %, pa bi poredak mjerio upisanost, a ne punionice
- da u Dubrovniku nema brze punionice: samo da nijedna nije upisana; ondje je bliže 7 punionica nepoznate brzine
- kretanje kroz vrijeme: nemamo pouzdan datum puštanja u rad

**Razmotreno i odbačeno**
- stranica za svaki grad: s nekoliko punionica po gradu bile bi to prazne stranice
- stranica za svaku zemlju: tek ako se hrvatska pokaže korisnom
- zagrebački otvoreni popis: samo 40 punionica i drugačija pravila brojanja

**Rizici**
- operater se u OSM-u piše na više načina; `charger_operators.py` ujednačuje poznate, a mreža i vlasnik mjesta (npr. trgovina) mogu biti pomiješani, što stranica navodi
- brojke se mijenjaju svakim tjednom; u tekst ne ide nijedna upisana rukom

**Provjera:** testovi zbrojeva (zbroj po zemlji jednak je broju zapisa), udaljenosti i stranice bez podataka; HR i EN; pregled na računalu i mobitelu do 320 px, svijetlo i tamno;
ispravnost strukturiranih podataka; nakon objave pregled uživo.

**Redoslijed:** nakon #306. Najjednostavnije je da PR A uđe prije sljedeće objave podataka, pa jedna objava donosi oboje.

**Izvedeno 2026-12-27** (PR B; provjereno lokalno s podacima probne izgradnje za #307): županijska središta su u `web/src/seo/countySeats.ts`, 20 mjesta. Njih 15 ima
upisanu brzu punionicu unutar 10 km, a najdalje je Dubrovnik (69 km). Stranica se pojavljuje tek s prvom objavom podataka koja ima `chargers` i `fastChargers`; do tada je
nema i nitko na nju ne vodi. Preostaje objava podataka i pregled uživo.

**Zahvaćeno:** `pipeline/src/energymap/products.py`, `web/src/data/stats.ts`, `web/src/seo/` (nova `chargerPages.ts`, `site.ts`, `prerender.ts`, `sitemap.ts`), testovi i e2e.

## Ručne dopune punionica na odmorištima — ODOBRENO 2026-12-27 („da, odobren plan, kreni s kodom za PR s podacima”)

**Potvrda izvora 2026-12-27, prije upisa** (mijenja tablicu niže)
- Vrata Jadrana: ne upisuju se. OSM ondje već ima dvije Petrolove brze punionice (`node/14137899429`, `node/14023884601`).
- Dragalić, oba smjera: potvrđuje Petrolova objava od 29. 10. 2026. (petrol.eu), bez snage po odmorištu.
- Mosor: 200 kW stoji samo u članku koji se ne može otvoriti, pa se upisuje bez brzine (izvor je HAC-ova tablica).
- Dobra: Bug.hr navodi 50 kW za sve Tifonove uređaje zajedno, pa se upisuje „brza” bez snage.
- Stari Grabovac: nijedan izvor ne potvrđuje rad nakon preuređenja. OSM-ovi zapisi ostaju s nepoznatom brzinom, bez dopune.
- Popis: 14 unosa, od toga 4 dopunjuju 6 OSM-ovih zapisa, a 10 je novih (2 brza, 8 nepoznate brzine).
- PR A je #309. Probna izgradnja 52166610241: 10 novih i 6 dopunjenih punionica, ostali slojevi isti; najveći razmak na A3 pao je s 258 na 149 km, na A4 s 87 na 45 km, a na A1
  je ostao 124 km. Vlasnik 2026-12-27: spojiti nakon objave podataka 28. 12.
- PR B (kartica, stranica, tekst filtra) ide na #309. Podaci s ručnim popisom objavljuju se tek kad su spojena oba.
- Novi zapis povlači se kad je OSM-ova punionica unutar 80 m; ako je unutar 400 m, izgradnja samo upozori, jer su odmorišta duga i do 730 m.

**Cilj:** gumb „Najbliža brza punionica”, filtar „Samo brze” i stranica o punionicama poznaju i brze punionice na odmorištima autocesta koje OpenStreetMap nema ili ih ima bez
snage i priključka.

**Izmjereno 2026-12-27** (probna izgradnja za #307, trase i odmorišta iz OSM-a, tablica odmorišta HAC-a)
- A1: najveći razmak između upisanih brzih je 124 km (Krka – Rašćane Gornje), a HAC između njih označava punionice na Kozjaku i Mosoru. S njima bi razmak bio oko 60 km.
- A3: 258 km bez upisane brze (Rugvica – Lipovac). HAC ondje označava Novoselec, Stari Grabovac, Dragalić, Savu, Rastovicu i Spačvansku Šumu.
- HAC-ova tablica kaže da punionica postoji, ne i kolika joj je snaga.

**Predloženi zapisi**

| Odmorište | Zapisa | Vrsta | Brza | Izvor za brzinu |
|---|---|---|---|---|
| Mosor (A1), sjever i jug | 2 | novi | da, 200 kW | Dnevnik.hr (tekst Petrola); članak treba otvoriti prije upisa |
| Dobra (A1), oba smjera | 2 | dopuna OSM-a | da, 50 kW | Bug.hr 2019. |
| Dragalić (A3), sjever | 3 | dopuna OSM-a | da, bez snage | Ekovjesnik 30. 10. 2026. |
| Dragalić (A3), jug | 1 | novi | da, bez snage | Ekovjesnik 30. 10. 2026. |
| Stari Grabovac (A3), sjever i jug | 2 | dopuna OSM-a | tek nakon potvrde HEP-a | HEP-ov popis iz 2022.; odmorište je poslije preuređivano |
| Ljubešćica (A4), zapad / istok | 1 / 1 | dopuna / novi | da, bez snage | eVaraždin 2020., HEP-ov popis iz 2022. |
| Vrata Jadrana (A7), sjever i jug | 2 | novi | da, bez snage | Ekovjesnik 30. 10. 2026. |
| Kozjak (A1), sjever i jug | 2 | novi | nepoznato | HAC, HEP-ov popis iz 2022. |
| Sava, Rastovica, Spačvanska Šuma (A3), Tuhobić (A6) | 4 | novi | nepoznato | HAC |

Novoselec je već upisan s nepoznatom brzinom i ostaje takav. Za Dragalić jug i Vrata Jadrana HAC označava samo jedan smjer, a Petrol navodi oba; prije upisa to treba razriješiti.

**Pravila popisa**
- [ ] svaki zapis ima izvor (https), datum provjere i ono što izvor doista kaže; snaga se upisuje samo ako je objavljena za to mjesto
- [ ] „brza” samo uz izvor koji to kaže; sama HAC-ova oznaka znači „brzina nije poznata”
- [ ] izvor stariji od dvije godine vrijedi samo ako HAC-ova tablica punionicu označava i danas
- [ ] GoingElectric, Open Charge Map i PlugShare služe samo kao trag i ne prepisuju se
- [ ] zapis neprovjeren dulje od godinu dana izgradnja prijavljuje kao upozorenje, ali ne pada zbog njega

**Pristup**
- [ ] *PR A, podaci:* `overrides/chargers.yaml` i `pipeline/src/energymap/charger_list.py` po uzoru na `datacenters.py`; neispravan popis ruši izgradnju, nikad se ne koristi djelomično
- [ ] *dopuna* navodi OSM-ovu oznaku (`completes: osm:node/…`) i popunjava samo prazna polja; OSM zadržava oznaku, položaj i sve što sam navodi. Ne spaja se po blizini, jer su
      odmorišta u dva smjera udaljena stotinjak metara
- [ ] *novi zapis* ima oznaku `ev:<naziv>` i položaj odmorišta iz OSM-a. Povlači se čim OSM dobije punionicu na tom odmorištu (unutar 80 m), uz poruku u zapisniku izgradnje
- [ ] ako OSM-ova punionica iz `completes` nestane, izgradnja to prijavi i preskoči dopunu
- [ ] broj dopunjenih i novih ide u `stats.json`, a `fastchargers.json` navodi oba izvora
- [ ] *PR B, web:* kartica pokazuje izvor i datum provjere ručnog zapisa; stranica o punionicama više ne kaže da su svi podaci iz OpenStreetMapa, nego i koliko ih je dopunjeno
      ručno. Uz ručni zapis ne nudi se poveznica za uređivanje u OSM-u kao da ondje postoji

**Razmotreno i odbačeno**
- upis u OpenStreetMap umjesto kod nas: najbolje dugoročno, ali traži provjeru na terenu ili izvor s dopuštenom licencijom; popis je zato privremen i sam se prazni
- automatsko čitanje HAC-ove tablice: nema snage ni operatera, a promjena izgleda stranice tiho bi pokvarila podatke
- preuzimanje Open Charge Mapa: potrebni su račun i ključ, a podatke unose korisnici bez provjere

**Rizici**
- popis zastari jer ga održavamo ručno: zato datum provjere, upozorenje i najviše dvadesetak zapisa
- punionica iz izvora više ne radi: kartica kaže kada je podatak provjeren, a stranica već navodi da ne znamo je li punionica u kvaru
- položaj novog zapisa je središte odmorišta, a ne sama punionica; kartica to kaže

**Provjera:** testovi za dopunu, novi zapis, povlačenje, suprotni smjer na 100 m, nestali OSM-ov zapis i neispravan popis; probna izgradnja uspoređena s prethodnom: mijenjaju se samo
navedene punionice; ponovno mjerenje razmaka na A1 i A3; kartica i stranica na HR i EN do 320 px.

**Redoslijed:** potvrda otvorenih izvora (Mosor, Stari Grabovac, Dragalić jug, Vrata Jadrana), PR A s probnom izgradnjom, PR B, pa objava podataka uz odobrenje. Ne zadržava sutrašnju objavu.
Stranica o razmacima uz autoceste razmatra se tek nakon ovoga.

**Zahvaćeno:** `overrides/chargers.yaml` (nova), `pipeline/src/energymap/` (nova `charger_list.py`, `build.py`, `cli.py`, `schema.py`, `products.py`, `fast_chargers.py`), `.github/workflows/`
(putanja popisa), `web/src/panels/DetailsPanel.tsx`, `web/src/seo/chargerPages.ts`, `web/src/i18n/`, testovi.

## RHE Vinodol na karti — ODOBRENO 2026-12-27 („da, odobrena oba plana, kreni s kodom za RHE Vinodol”)

**Cilj:** planirana crpna elektrana Vinodol (HEP, do 160 MW), koje nema ni u OSM-u ni u GEM-u, vidi se na karti i u popisima planiranih elektrana, s izvorom i oznakom približnog
položaja.

**Izvor:** Ministarstvo zaštite okoliša i zelene tranzicije, informacija o zahtjevu, KLASA UP/I-351-03/26-08/15 od 11. 8. 2026.
(https://mzozt.gov.hr/UserDocsImages/UPRAVA-ZA-PROCJENU-UTJECAJA-NA-OKOLIS-ODRZIVO-GOSPODARENJE-OTPADOM/Puo/13_08_2026_Informacija_CHE_RHE_Vinodol.pdf)
- instalirana snaga do 160 MW, dvije jedinice; donji bazen postojeći Tribalj, gornji novi Razromir; podzemna strojarnica, pristup s DC99; priključak na 110 kV
- u tijeku je procjena utjecaja na okoliš; gradnja nije odobrena. Godina i cijena nisu objavljene, pa se ne upisuju
- odvojeno od HE Vinodol (90 MW, `osm:way/845743853`), koja ostaje kakva jest

**Zapis:** „Reverzibilna hidroelektrana Vinodol”, `pumped_storage`, planirana, 160 MW, HEP d.d., bez godine, položaj uz jezero Tribalj [14.6674, 45.2250] (središte jezera u OSM-u), približan.

**Pristup**
- [x] nov odjeljak `added` u `overrides/conflation.yaml`: `id`, `name`, `technology`, `status` (samo `planned` ili `construction`), `mw`, `operator`, `location`, `approximate`, `source`,
      `checked`. Datoteku već čitaju oba posla izgradnje, pa ne treba ni nova opcija ni promjena radnih tokova
- [x] oznaka `plant:<naziv>`, podrijetlo `manual` s poveznicom na izvor; `ASSET_ID` na webu prihvaća novu oznaku
- [x] neispravan unos ruši izgradnju; unos neprovjeren dulje od godinu dana izgradnja prijavi (kao kod punionica, #309)
- [x] kad se u OSM-u ili GEM-u pojavi planirana elektrana iste vrste unutar 5 km, izgradnja to prijavi da se unos ukloni. Ne spaja se automatski, a postojeće elektrane se ne računaju
- [x] kartica elektrane pokazuje poveznicu na izvor i datum provjere; tekst izvora (`attr_manual`) već postoji
- [x] provjeriti sve što čita planirane elektrane: `stats.json`, stranica Hrvatske, popis crpnih elektrana, projekcije (bez godine ne smije ući u scenarije s godinom), „Novo”

**Razmotreno i odbačeno**
- `overrides/projects.yaml`: služi samo projekcijama i traži godinu, a nje nema
- upis u OpenStreetMap: planirani objekti bez ičega na terenu ondje se u pravilu ne ucrtavaju
- dva bazena kao zasebni objekti: karta nema sloj akumulacija, a položaj Razromira nije objavljen u koordinatama

**Rizici:** projekt može odustati ili promijeniti snagu (ranije se spominjalo 150 i 400 MW), zato datum provjere; čitatelj može pomisliti da je gradnja odobrena, zato status „planirano” i izvor.

**Provjera:** testovi za ispravan i neispravan unos, prijavu dvojnika i zastarjelost; probna izgradnja: točno jedna nova elektrana, planirane crpne u Hrvatskoj +160 MW, u pogonu bez
promjene; kartica na HR i EN do 320 px.

**Opseg:** jedan PR.

**Napravljeno 2026-12-27 (#311, nakon #309 i #310):** probna izgradnja 52175830829 prema izgradnji #309: jedna nova elektrana (`plant:rhe-vinodol`), svi ostali zapisi isti; planirane crpne u
Hrvatskoj 498 → 658 MW; `unusedOverrides` prazan. Kartica i stranica pregledane na 320, 390 i 1366 px, HR i EN. Upozorenje o mogućem dvojniku gleda i isto ime u istoj zemlji, ne samo 5 km, jer
GEM-ove točke znaju biti daleko. Ostaje: spajanje, objava podataka uz odobrenje, pregled uživo.

## Zalihe i skladišta nafte — ODOBRENO 2026-12-27 („da, odobrena oba plana, kreni s kodom za RHE Vinodol”)

**Cilj:** čitatelj vidi za koliko dana zemlje imaju obveznih zaliha nafte i kako se to mijenja, a poslije i gdje su veći terminali i koliki su im kapaciteti.

**Izmjereno 2026-12-27**
- Eurostat `nrg_stk_oem` (Statistics API, bez ključa, CC BY 4.0): mjesečno od siječnja 2013., zaostatak oko tri mjeseca. `STK_EUE_DIR` u danima, `STK_MIN_CAL` najmanja količina i `IMP_DNC`
  dnevni neto uvoz u tisućama tona.
- Ima HR, SI, HU, IT, AT i RS. Nema BA, ME, AL ni XK.
- Rujan 2026.: SI 97, HU 90, AT 89, IT 78, HR 76, RS 57 dana. HR je u siječnju imala 92. Najmanja količina je kod svih šest 90 dana neto uvoza.
- `nrg_stk_oilm` daje i tone: na području Hrvatske krajem rujna 1.626 tisuća t svih zaliha, od toga 1.110 sirove nafte.
- Pregled Komisije od 27. 11. 2026. za Hrvatsku navodi 85 dana, bez datuma na koji se odnosi. Prikazuje se samo Eurostat, uvijek uz mjesec.
- Popunjenost pojedinog terminala nitko ne objavljuje.
- JANAF navodi 2,1 mil. m³ za sirovu naftu i 242.000 m³ za derivate na pet terminala. OSM ima svih pet kao površine; za Omišalj se zbroj spremnika (1,4 mil. m³ i 80.000 m³) slaže s
  objavljenim, za Sisak četiri spremnika nemaju kapacitet, a u drugim zemljama to nije provjereno.

**PR 1, podaci** (#312)
- [x] `pipeline/src/energymap/eurostat/oil_stocks.py` po uzoru na `renewables.py`: dani, najmanja količina, dnevni neto uvoz i ukupne zalihe za šest zemalja; dokument `eurostat/oil-stocks.json`
- [x] provjere: poznate dimenzije, dani između 0 i 400, mjeseci bez rupa, najnoviji mjesec ne stariji od šest mjeseci; loš odgovor ne mijenja objavljeni dokument. Mjesec koji zemlja još
      nije prijavila ostaje prazan, ne nula
- [x] korak u postojećem poslu `eurostat-update` (ponedjeljkom 04:17 UTC). Prvo pokretanje objavljuje podatke, pa čeka odobrenje

**PR 2, stranica „Zalihe nafte”** (`/zalihe-nafte/`, `/en/oil-stocks/`)
- [x] uvod s mjesecom podataka; ključne brojke za Hrvatsku: dani, najmanje 90, zalihe u tonama
- [x] linijski grafikon po zemljama s crtom na 90 dana, tablica zadnjeg mjeseca i Hrvatske kroz godinu; boje iz postojeće palete, provjerene alatom
- [x] što brojka znači: dani neto uvoza, a ne dani dok gorivo ne nestane; pad ispod 90 može biti posljedica dogovorenog puštanja zaliha. Srbija nije članica EU-a, pa se za nju ne piše da
      krši obvezu. Za četiri zemlje piše da podataka nema
- [x] poveznice sa stranice plina, uvoza i izvoza i Hrvatske; sitemap, llms.txt. API stranica opisuje samo vlastite datoteke pod `/api/` (nema ni `trade.json`), pa stranica sama
      vodi na svoj JSON
- [x] odstupanje: umjesto jednog grafikona sa šest boja, svaka zemlja ima svoj mali grafikon na istom mjerilu. Linije se oko 90 dana preklapaju, a ovako boja ne nosi značenje pa paletu
      ne treba provjeravati
- [x] dodano: zašto su se zalihe 2026. smanjile. Vlada je 1. 4. 2026. pustila 35.000 t dizela (NN 35/2026) uz akciju IEA-e od 11. 3.; obvezne zalihe od siječnja do srpnja pale su za
      122 tisuće t, a za ostatak službeno objašnjenje nije nađeno, pa to stranica i piše
- [ ] nakon 4. 1. 2027.: u Eurostatovu Statistics Explained (do tada nedostupan) provjeriti kako se računaju dani

**PR 3, terminali na karti** (nakon PR-a 1 i 2, uz zasebno odobrenje) — zamijenjen planom „Naftni terminali i rafinerije na karti” na dnu
- [x] izmjereno 2026-12-28 (Overpass, bez izgradnje). Površina s naftnom oznakom ili nazivom, većih od 5 ha: HR 17, SI 1, HU 65, RS 44, BA 8, ME 0, IT 155, AT 27, AL 1, XK 0.
      Od tih 318 oznaku `depot` ima 171, često autobusna, tramvajska i željeznička spremišta. Kapacitet nema nijedna. Naftnih spremnika s kapacitetom: HR 64 od 170, IT 146 od 706,
      u ostalih osam zemalja 3 od 631. Potpun je samo Omišalj (1,4 mil. m³ i 80.000 m³); Žitnjak ima 6 od 25, Sisak 11 od 15. Zaključak: sloj po oznakama ne, prijedlog je ručni popis
- [x] prvotna zamisao mjerenja: `landuse=industrial` + `industrial=oil|refinery|depot` i `man_made=storage_tank` u deset zemalja. U Hrvatskoj oznaka `industrial=oil` obuhvaća i
      desetke bušotina („Mol-11”), a `depot` autobusna spremišta, pa samo po oznaci ne ide
- [ ] ako je pokrivenost dovoljna: sloj terminala i rafinerija, s kapacitetom samo ondje gdje ga navodi izvor ili gdje ga imaju svi spremnici. Inače samo pet JANAF-ovih terminala iz ručnog
      popisa

**Razmotreno i odbačeno**
- procjena popunjenosti iz satelitskih snimaka: nema otvorenog izvora
- poredak zemalja po danima: način računanja razlikuje se među zemljama (`STK_EUE_MTH`)
- grafikon na kartici plina na karti: nafta nije plin, a mjesečni podatak star tri mjeseca ne pripada među dnevne

**Rizici:** Eurostat naknadno mijenja mjesece (dokument se svaki put gradi iznova); tema je osjetljiva, pa stranica ne daje ocjene ni savjete.

**Provjera:** testovi čitača na pravom odgovoru, brojke za rujan 2026. usporedive s gornjima; stranica na 320, 390 i 1366 px, svijetla i tamna, HR i EN; e2e za poveznice i širinu.

**Redoslijed za oba plana:** nakon #309 i #310. Vinodol prvi (mali PR), zatim PR 1 i PR 2 za naftu.

## Naftni terminali i rafinerije na karti — ODOBRENO 2026-12-28 („da, odobren plan, kreni s kodom za PR s podacima”; nasljeđuje „PR 3” iz zaliha nafte)

**Cilj:** čitatelj na karti vidi gdje su veći naftni terminali i rafinerije, rade li i koliki su im kapaciteti, uz izvor za svaku brojku.

**Pristup:** ručni popis `overrides/oil_sites.yaml`, isti obrazac kao `geothermal.yaml` i `chargers.yaml`. Izgradnja ga provjerava i sprema u malu datoteku
`oilsites.json` (kao `springs.json`), a web je učitava tek kad se sloj uključi.

**Pravila popisa**
- ulazi: rafinerija koja prerađuje ili je prerađivala sirovu naftu; terminal na magistralnom naftovodu ili sa službeno navedenih 100.000 m³ ili više
- ne ulazi: benzinske postaje, bušotine i otpremne stanice, petrokemija, biorafinerije (ne prerađuju naftu), pojedini spremnici
- položaj je sredina površine iz OpenStreetMapa, uz njezinu oznaku (`osm`), pa vrijedi ODbL
- kapacitet samo od operatera, državnog tijela ili strukovne udruge, uz adresu i datum provjere (`checked`). Novinska brojka ne ulazi: za Priolo jedan članak navodi 19,4, a drugi
  16 milijuna t; za Taranto 5,2 i 6,5. Bez takvog izvora piše „kapacitet nije poznat”
- terminal ima m³ nafte i m³ derivata, rafinerija milijune tona prerade godišnje. To dvoje se nikad ne zbraja ni ne uspoređuje veličinom kruga
- stanje: radi, ne radi, prenamjena; ako ne radi, napomena na oba jezika od kada

**Popis za prvi PR (24)**
| Objekt | Vrsta | Kapacitet | Izvor |
| --- | --- | --- | --- |
| Omišalj, Sisak, Virje, Slavonski Brod, Žitnjak (JANAF) | terminal | zajedno 2,1 mil. m³ nafte i 242.000 m³ derivata; po terminalu JANAF u izvješću ne navodi | JANAF, godišnje izvješće za 2025. |
| Rijeka (INA) | rafinerija | 4,5 mil. t samo iz starijih napisa; provjeriti nakon modernizacije 2026. | ina.hr |
| Sisak (INA) | rafinerija, prenamjena | – | ina.hr; od kada ne prerađuje naftu treba potvrditi |
| Sermin kraj Kopra (Petrol) | terminal | 480.000 m³, 23 spremnika | upute za luku, gov.si |
| Trst, San Dorligo (SIOT/TAL) | terminal | više od 2 mil. m³, 32 spremnika | tal-oil.com |
| Schwechat (OMV) | rafinerija | 10,2 mil. t; 2025. prerađeno 8,6 | WKO, izvješće 2025./2026. |
| Lobau (OMV) | terminal | nije poznat | WKO navodi samo ulogu |
| Százhalombatta (MOL) | rafinerija | 8,1 mil. t iz stručnih medija; naći MOL-ov izvor | – |
| Pančevo (NIS) | rafinerija | 4,8 mil. t | nis.rs |
| Brod (BiH) | rafinerija, ne radi od 2018. | – | Radio Slobodna Europa |
| Priolo (ISAB), Sarroch, Milazzo, Sannazzaro, Trecate, Augusta, Taranto, Falconara, Busalla, Ravenna | rafinerija | članci se razilaze; naći UNEM ili ministarstvo | – |

**Provjeriti prije unosa, ulaze samo uz izvor:** Solin (INA), Tiszaújváros i Zala (MOL), Novi Sad (NIS), Modriča i Blažuj (BiH), Bar (Crna Gora), Ballsh/Fier i terminali u Albaniji.
Kosovo u mjerenju nema većeg objekta.

**PR 1, podaci**
- [x] izvori potvrđeni na stranicama operatera i javnih tijela 2026-12-28. Kapacitet ima 9 objekata sam za sebe i JANAF-ovih 5 zajedno; bez njega je 10: Sisak (rafinerija), Brod, Lobau,
      Sarroch, Sannazzaro, Trecate, Augusta, Taranto, Falconara i Ravenna. Rijeka: upisano je sadašnjih „nešto više od 3 mil. t”, a u napomeni oko 4 od 2027. (INA);
      MOL-ova stranica još ima 4,5. Priolo je u izvoru u barelima na dan (320.000) i ne preračunava se. Augusta: operater navodi oko 800 tisuća t mjesečno, ali zajedno
      s preradom nakon destilacije, pa ne ulazi
- [ ] otvoreno: od kada sisačka rafinerija ne prerađuje naftu (INA na stranici ne navodi datum); tko vodi Lobau (WKO ne navodi, pa je operater prazan);
      Rijeku podići na 4 mil. t kad INA javi puni kapacitet
- [x] iz popisa „provjeriti” ništa nije ušlo: Tiszaújváros je kod MOL-a samo petrokemija, Modriča proizvodi maziva, a za Solin, Zalu, Novi Sad, Blažuj, Bar i Albaniju nema potvrde
      operatera ili javnog tijela. Livorno se prenamjenjuje u biorafineriju i nije na popisu
- [x] `overrides/oil_sites.yaml` i čitač `pipeline/src/energymap/oil_sites.py`; zajednički kapacitet stoji u skupini (`groups`), nikad podijeljen po terminalima
- [x] izgradnja javlja unos čija površina više ne postoji (traži se po broju objekta u sirovoj datoteci zemlje) i unos neprovjeren dulje od godinu dana; oba broja su u `manifest.json`
- [x] `oilsites.json` u izgradnji, `current.json` dobiva neobavezni ključ `oilSites`
- [x] probna izgradnja bez objave (52248560359): 24 objekta, nijedna površina ne nedostaje, ostali slojevi jednaki objavljenima; traženje površina traje oko 20 s za sve zemlje
- [ ] objava podataka uz zasebno odobrenje

**PR 2, karta i stranica** (nakon objave podataka iz PR-a 1)
- [x] sloj „Naftni terminali i rafinerije” u skupini mreže, isključen na početku; terminal i rafinerija razlikuju se oblikom, a ne samo bojom; objekt koji ne radi je prazan
- [x] kartica: vrsta, stanje, operater, kapacitet ili „nije poznat”, izvor s datumom provjere. Kod JANAF-ovih pet piše zajednički kapacitet i da je zajednički
- [x] odjeljak s tablicom na stranici „Zalihe nafte”, HR i EN, i poveznica na kartu s uključenim slojem
- [x] piše da popunjenost pojedinog objekta nitko ne objavljuje i da popis nije potpun

**Razmotreno i odbačeno**
- automatski sloj po oznakama OSM-a: 171 od 318 većih površina je `depot`, a kapacitet nema nijedna (mjerenje gore)
- zbroj spremnika iz OSM-a kao kapacitet: potpun je samo Omišalj, pa bi drugi izgledali manji nego što jesu
- punopravni sloj u pločicama (kao podatkovni centri): za tridesetak točaka preskupo, dira preuzimanja, tražilicu i popis promjena
- pojedinačne stranice objekata: premalo sadržaja; dovoljna je kartica i tablica

**Rizici:** stanje rafinerija se mijenja (Livorno se prenamjenjuje, Százhalombatta se vraćala nakon požara), pa svaki unos ima datum provjere. Tema je osjetljiva: prikazuje se samo ono
što operateri i javna tijela već objavljuju, bez rasporeda spremnika i sigurnosnih pojedinosti.

**Provjera:** testovi čitača (loš unos, točka u krivoj zemlji, kapacitet bez izvora), popis usporediv s tablicom; karta i stranica na 320, 390 i 1366 px, svijetlo i tamno, HR i EN; e2e za
uključivanje sloja i karticu.
