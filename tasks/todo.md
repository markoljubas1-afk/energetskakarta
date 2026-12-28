# Plan: Energetska karta Hrvatske i susjednih zemalja

Ovdje su samo otvorene stavke i planovi u tijeku. Dovršeni planovi preneseni su doslovno u `tasks/arhiva/`; kad kod ili test spominje odjeljak
„tasks/todo.md, …” kojeg ovdje nema, traži se ondje (`grep -rn "Faza Z" tasks/arhiva`).

| Datoteka | Sadržaj |
|---|---|
| `arhiva/plan-1.md` | cilj, arhitektura, izvori, model podataka, dizajn, Faze 0–42 (do 18. 11.) |
| `arhiva/plan-2.md` | Faza 43 do provjere stanja 7. 12. |
| `arhiva/plan-3.md` | Albanija i Kosovo, geotermalna energija, EU projekti, Faza V, zrak (7. do 20. 12.) |
| `arhiva/plan-4.md` | slike za dijeljenje, usporedbe, točnost podataka, dvojnici, novi izgled, geotermalna energija kroz godine, punionice, RHE Vinodol, zalihe nafte (20. do 28. 12.) |

**Kako se vodi:** novi plan dolazi na dno. Kad je cjelina spojena i provjerena uživo, seli se u zadnju datoteku arhive, a što od nje ostane otvoreno upisuje
se u popis ispod.

## Cilj
Moderna, brza interaktivna karta energetske infrastrukture, građena isključivo iz primarnih otvorenih izvora, za deset zemalja: HR, SI, HU, RS, BA, ME, IT,
AT, AL i XK. Projekt je nekomercijalan (odluka 2026-09-16).

## Otvoreno (pregled 2026-12-26, dopunjen 2026-12-28)

Svaka od 83 neoznačene stavke dotadašnjeg plana uspoređena je sa spojenim PR-ovima (zadnji #287), kodom, tajnama i varijablama na GitHubu, pokretanjima
poslova i objavljenim podacima (izgradnja 20261223T193440Z).

### Vezano uz datum
- [x] **26. 12., nakon objave #288:** trake zime vide se na stranicama gradova u Zraku na gridatlas.eu (L-168)
- [ ] **Od 29. 12.:** uklanjanje `air/now.json`, uz odobrenje vlasnika (web ga više ne čita; plan-4, „Satna datoteka zraka”, PR C)
- [x] **Prijelaz u 2027.** (provjera 28. 12., vlasnik: „da, kreni s provjerom prijelaza u 2027.”): dnevni podaci o struji, stranice i
      aplikacija isprobani su lokalno za 31. 12., 1. 1., 2. 1. i 2. 2., a projekcije za 1. 1. Nađeno: „Zbroj za odabrano razdoblje” nudio bi ljeto
      2027., dakle prazno, do ljeta. Ispravak: nudi zadnje ljeto koje podaci u cijelosti pokrivaju (`latestSummer`)
- [ ] **Prije 1. 1.:** `SCHEDULE_OSM` mora biti `true`. O njoj ovise i `projections` (1. 1. u 05:40 UTC, razdoblje 2028.–2032.),
      `eurostat-update`, `emodnet-update`, `geothermal-update` i `images-update`, ne samo tjedna izgradnja. Vraća se kad GitHubov zakazani run
      od 28. 12. završi kao preskočen, da ne bi sam objavio (vlasnik odobrio)
- [ ] **1. 1. 2027.:** instalirana snaga prelazi na 2027. (HR, HU, AT): `/zemlja/hr/` ispod sažetka
- [ ] **3. 1.:** `capacity-monthly` (Italija 2027., Austrija plin; #249, #250) i EMODnet. Isprobano lokalno 28. 12. s datumom 3. 1.: bez novih podataka ne mijenja ništa,
      nova godina ulazi, nestala objavljena godina zaustavlja objavu. Rubni slučaj: ako jedna zemlja objavi 2028. prije nego što većina ima 2027., posao pada i ostaju stari podaci
- [ ] **Od 4. 1.:** gradovi kad se JRC vrati; zadržani podaci vrijede do 19. 2. 2027. (#240)
- [ ] **4. 1.:** prva tjedna izgradnja iz okidača (03:12 UTC); GitHubova rezerva istog dana ne smije je ponoviti (#265, #266, #276). Termin 28. 12. bio je
      isključen, pa ovo još nije viđeno u radu
- [ ] **Nakon 4. 1.:** u Eurostatovu Statistics Explained (do tada nedostupan) provjeriti kako se računaju dani zaliha nafte (#312, #313)

### Kod, bez odluke vlasnika
- [ ] potvrda dana bez izvora: `series-survey` zemlju po zemlju; run 51856181212 prekinut je nakon sat vremena (plan-4, „Dani kojima nedostaju izvori”)
- [ ] snage bez pouzdanog podatka: Szügy, Reißeck-Kreuzeck, Innerfragant, Nádasd, Acquoria/Arci, Oroszlány biomasa, Montalto di Castro
      (plan-4, „Dvojnici na udaljenim mjestima”)
- [ ] nadogradnje paketa weba: PR #297 (14 paketa, zamijenio #187); objava 28. 12. je provjerena, pa više ništa ne čeka
- [ ] punionice na Mosoru (sjever i jug, 200 kW) i Stupniku zapad (dvije ultrabrze): članak na dnevnik.hr (`---974774.html`) odbija automatsko čitanje, pa ga treba otvoriti vlasnik; do tada
      „nije poznata” (#309, potraga 28. 12.). Bez objavljene brzine i dalje: Krka zapad, Kozjak, Novoselec, Stari Grabovac (HEP: „Novska”, nedostupno zbog radova), Sava, Rastovica,
      Spačvanska šuma, Tuhobić, Zamet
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

### Provjereno 28. 12. na objavljenoj karti (izgradnja 20261228T074331Z)
Podaci iz #246–#275 objavljeni su ručno 27. i 28. 12., pa su provjereni bez tjednog termina:
- **Snage:** RHE Velebit 276 MW, Zakučac 576, Peruća 60, Đerdap I 1.140 i II 270, Perućica 307, HE Dubrovnik kao dva agregata po 126 (A u HR, B u BA).
- **Ručne odluke u `overrides/conflation.yaml`:** svih 56 spajanja i 35 dvojnika na karti je jednom, svih osam zapisa u `closed` nema, a sve upisane snage, vrste i
  statusi su preneseni. U issueu #302 ostao je jedan par: Acquoria i Arci (i na popisu snaga gore).
- **VE Kamensko i VE Voštane:** obje u Hrvatskoj, svaka 21 MW.
- **Približan položaj:** 1.296 elektrana u Italiji ima oznaku, od toga 909 u svojoj općini. **„U planu” po fazama:** faza je poznata za 389 elektrana.
- **EU projekti:** 30 projekata, svi s hrvatskim nazivom; `/planirani-projekti/` i `/en/planned-projects/` rade.
- **Stare adrese EMODneta:** `/objekt/emodnet-windfarms-519/` i engleska preusmjeravaju (301) na nove, koje rade.
- **Popis promjena:** nove adrese nisu napravile lažne promjene. Objava 20261227T143727Z ipak je jednom prijavila 13.753 promijenjene elektrane od 13.793, jer je polje o
  točnosti položaja tada prvi put dodano svima. Od #301 uspoređuju se samo polja koja obje izgradnje imaju; sljedeće objave imaju 0, 17 i 3 promjene.
- **Čitanje objavljenog:** `osm-scheduled` ide preko varijable `DATA_BASE_URL` i u sva četiri runa usporedio je s prethodnom objavom.

### Zatvoreno pregledom 26. 12.
- **Koraci „CI, probna izgradnja, spajanje”** za #227–#277: svi PR-ovi su spojeni. Što je od njih ovisilo o objavi, provjereno je 28. 12.
- **Faza 1c:** HE Miljacka, VE Orljak i VE Voštane su na karti; Senj (156 MW), Zadar 6 (44 MW) i Freilaenderalm u podacima su po jednom.
- **G-4** termalni izvori: 180 izvora u izgradnji. **U-3:** #268. **Dvostruki zapisi EMODnet i GEM:** #272. **Boje za daltoniste:** #133.
- **Zrak Z3b, Z4 i Z5, okidači Workera:** spojeno (#159–#201, #214); `air-hourly` radi svaki sat, `air-update` u 05:12 UTC.
- **Slike za dijeljenje i godišnja kartica:** #160 i #191. **Usporedbe:** #227–#234. **Prvi pregled dvojnika:** #264 i #270.
- **N-1:** kartice i sheme na izmišljenoj mreži su na Edukaciji. Prikaz ispada na stvarnoj mreži ne radi se zbog sigurnosti (plan-2).
- **Stare engleske poveznice** zadržavaju sliku i mjesto (#291). **Četiri geotermalna projekta** imaju opis (#292), a popis i mjesta koja već rade: Zagreb, Bošnjaci, Sveta Nedelja i Bizovac. **Vođena priča „Toplina ispod nas”** (#298) je uživo. **#118 i #202** zatvoreni bez spajanja.
- **Četiri vjetroelektrane iz EMODneta** koje naša karta nema (istraženo 25. 12.): nema se što dodati.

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
- [x] objava podataka (odobrena 28. 12., izgradnja 20261228T093434Z): 24 objekta, ostali slojevi bez promjene broja; sloj, kartica i tablice provjereni uživo, HR i EN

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

## Punionice na autocestama — ODOBRENO 2026-12-28 („da, odobren plan, kreni s kodom za PR s podacima”)

**Cilj:** tko kreće na put električnim autom vidi, za svoju autocestu i svoj smjer, na kojim odmorištima može puniti, koje su punionice brze i gdje je najduža dionica bez brze.

**Izmjereno 2026-12-28** kodom iz PR-a A (ceste i odmorišta iz OSM-a, punionice iz izgradnje 20261228T093434Z i tri nova ručna zapisa)

| Autocesta | Odmorišta s punionicom, po smjeru | Najduža dionica bez poznate brze |
|---|---|---|
| A1, prema Pločama | 15, od toga 11 s brzom | 134 km, Prokljan jug – Rašćane Gornje; između su Krka zapad, Kozjak i Mosor s nepoznatom brzinom |
| A1, prema Zagrebu | 13, od toga 11 s brzom | 126 km, Rašćane Gornje – Krka istok; između su Mosor i Kozjak s nepoznatom brzinom |
| A3, u oba smjera | po 6, od toga po 2 s brzom | 154 km, Gradna – Dragalić; između su Novoselec i Stari Grabovac s nepoznatom brzinom |
| A2 | samo Lepa Bukva, prema Macelju | 61 i 56 km |
| A4 | po 2, sve brze | 45 km |
| A6 | 2 i 3 | 29 i 46 km |
| A7 | 1 i 2 | 26 km |
| A8 | samo Kvarner, prema Matuljima, nepoznata brzina | 64 km |
| A5, A9, A10, A11 | nijedno upisano | – |

Prvo mjerenje istog dana bilo je pogrešno za A1 prema Zagrebu (164 km): Rašćane Gornje služe obama smjerovima, što na karti ne piše.
Usporedba s HAC-ovom tablicom, svih 45 redaka s punionicom: strana i kilometar slažu se svugdje (do 2 km) osim kod Desinca. Ondje tablica navodi smjer Zagreb, a OSM ima Petrolov uređaj
HR*PET0046 „Desinec sjever”, na strani prema Splitu; zadržan je OSM.

**Pristup**
- [x] *PR A, podaci:* izgradnja iz hrvatskog izvatka OSM-a čita trase s oznakom A1–A11 i odmorišta, veže punionice uz odmorište i smjer i sprema malu datoteku `motorwaychargers.json`
      (nova `pipeline/src/energymap/motorways.py`, ključ `motorwayChargers` u `current.json`). Tako se stranica osvježava sa svakom izgradnjom i ne treba novi ručni popis
- [x] punionica se broji ako je na odmorištu uz kolnik tog smjera; u nejasnom slučaju ne pogađa se. U oba smjera broje se četiri odmorišta za koja to kaže HAC-ova tablica (Vukova Gorica, Rašćane
      Gornje, Spačvanska šuma, Kupjak)
- [x] tri nova zapisa u `overrides/chargers.yaml` (Stupnik zapad, Krka zapad, Novoselec sjever): HAC ondje označava punionicu, OSM je nema; brzina nepoznata
- [x] *PR B, stranica:* `/punionice-na-autocestama/` i `/en/motorway-charging/`. Na vrhu nalaz (najduža dionica bez poznate brze), zatim za svaku autocestu crta trase s odmorištima u oba smjera i
      tablica: odmorište, kilometar od početka, brza / sporija / nepoznato, operator, poveznica na kartu
- [x] autoceste bez upisane punionice navode se poimence, s napomenom da to ne znači da je nema
- [x] poveznice: sa stranice „Punionice”, sa stranice Hrvatske i iz `llms.txt`; sitemap; slika za dijeljenje zajednička, kao kod stranice „Punionice”
- [ ] objava podataka (uz odobrenje ili s tjednom izgradnjom 4. 1.): do tada stranice nema i ništa na nju ne upućuje; zatim provjera uživo

**Pravila teksta**
- piše „bez punionice za koju znamo da je brza”, nikad samo „bez brze punionice”; odmorišta s nepoznatom brzinom unutar dionice navode se poimence
- dionica od početka ili do kraja autoceste označena je kao takva, jer se ondje može puniti u gradu
- punionice uz izlaze (Vrankovec na A2, Ivanić-Grad i Slavonski Brod na A3) ne ulaze u razmake; stranica to kaže
- ne daje se savjet za put: ne znamo je li punionica u kvaru ni zauzeta

**Razmotreno i odbačeno**
- ručni popis svih odmorišta: zastarijevao bi, a OSM i postojećih 14 ručnih zapisa već nose podatke
- službena stacionaža: HAC je ne objavljuje kao podatke; kilometar računamo iz trase i pišemo da je približan
- računanje u pregledniku: trase su nekoliko MB, a rezultat nekoliko kB
- ostale zemlje: samo za Hrvatsku imamo provjerena odmorišta. Ako se stranica pokaže korisnom, sljedeća je Slovenija

**Rizici**
- kriva strana: punionica pripisana suprotnom smjeru šalje vozača na pogrešno odmorište. Zato test s pravim parovima (Dragalić, Mosor, Prokljan, Rašćane) i ručna usporedba svih redaka s HAC-ovom tablicom
- promjena oznaka u OSM-u može skratiti trasu: ako duljina neke autoceste odstupa više od 5 % od tablice u kodu, ta se autocesta izostavlja i izgradnja upozorava
- naše su granice pojednostavnjene i do 2,8 km pomaknute (A10 je ispao u BiH), pa se trasa reže na upisanim krajnjim točkama, a ne na granici
- mnogo „nepoznato” na A3: to je stvarno stanje podataka; stranica poziva na dopunu u OSM-u

**Provjera:** testovi na izmišljenoj cesti s dva kolnika (strana, naplatna postaja, prekid trase, jedno odmorište za oba smjera); probna izgradnja bez objave: duljine usporedive sa službenima, ostali
slojevi isti; stranica na 320, 390 i 1366 px, svijetla i tamna, HR i EN; e2e za poveznice i širinu.

**Opseg:** dva PR-a; objava podataka između njih uz zasebno odobrenje ili s tjednom izgradnjom 4. 1.

**Zahvaćeno:** `pipeline/src/energymap/` (nova `motorways.py`, `build.py`, `publish.py`), `pipeline/scripts/web_fixture.py`, `web/src/data/` (`current.ts`, nova `motorwayChargers.ts`), `web/src/seo/`
(nova `motorwayPages.ts`, `site.ts`, `prerender.ts`, `chargerPages.ts`), testovi.
