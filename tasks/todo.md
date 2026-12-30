# Plan: Energetska karta Hrvatske i susjednih zemalja

Ovdje su samo otvorene stavke i planovi u tijeku. Dovršeni planovi preneseni su doslovno u `tasks/arhiva/`; kad kod ili test spominje odjeljak
„tasks/todo.md, …” kojeg ovdje nema, traži se ondje (`grep -rn "Faza Z" tasks/arhiva`).

| Datoteka | Sadržaj |
|---|---|
| `arhiva/plan-1.md` | cilj, arhitektura, izvori, model podataka, dizajn, Faze 0–42 (do 18. 11.) |
| `arhiva/plan-2.md` | Faza 43 do provjere stanja 7. 12. |
| `arhiva/plan-3.md` | Albanija i Kosovo, geotermalna energija, EU projekti, Faza V, zrak (7. do 20. 12.) |
| `arhiva/plan-4.md` | slike za dijeljenje, usporedbe, točnost podataka, dvojnici, novi izgled, geotermalna energija kroz godine, punionice, RHE Vinodol, zalihe nafte, naftni terminali, punionice na autocestama (20. do 28. 12.) |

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
- [x] (29. 12.: prvi satni posao s novim kodom uspio, stara datoteka obrisana iz pohrane uz odobrenje vlasnika) **Od 29. 12.:** `air/now.json` (plan-4, „Satna datoteka zraka”, PR C). Kod je više ne objavljuje; datoteka ostaje samo na disku posla, između dohvata i objave.
      Ostaje: spajanje uz odobrenje, provjera sljedećeg `air-hourly`, pa brisanje objavljene datoteke sa spremnika uz zasebno odobrenje
- [x] **Prijelaz u 2027.** (provjera 28. 12., vlasnik: „da, kreni s provjerom prijelaza u 2027.”): dnevni podaci o struji, stranice i
      aplikacija isprobani su lokalno za 31. 12., 1. 1., 2. 1. i 2. 2., a projekcije za 1. 1. Nađeno: „Zbroj za odabrano razdoblje” nudio bi ljeto
      2027., dakle prazno, do ljeta. Ispravak: nudi zadnje ljeto koje podaci u cijelosti pokrivaju (`latestSummer`)
- [x] **Prije 1. 1.:** `SCHEDULE_OSM` mora biti `true` (vraćeno 28. 12., nakon što je zakazani run završio kao preskočen). O njoj ovise i `projections` (1. 1. u 05:40 UTC, razdoblje 2028.–2032.),
      `eurostat-update`, `emodnet-update`, `geothermal-update` i `images-update`, ne samo tjedna izgradnja
- [ ] **1. 1. 2027.:** instalirana snaga prelazi na 2027. (HR, HU, AT): `/zemlja/hr/` ispod sažetka
- [ ] **3. 1.:** `capacity-monthly` (Italija 2027., Austrija plin; #249, #250) i EMODnet. Isprobano lokalno 28. 12. s datumom 3. 1.: bez novih podataka ne mijenja ništa,
      nova godina ulazi, nestala objavljena godina zaustavlja objavu. Rubni slučaj: ako jedna zemlja objavi 2028. prije nego što većina ima 2027., posao pada i ostaju stari podaci
- [ ] **Od 4. 1.:** gradovi kad se JRC vrati; zadržani podaci vrijede do 19. 2. 2027. (#240)
- [ ] **4. 1.:** prva tjedna izgradnja iz okidača (03:12 UTC); GitHubova rezerva istog dana ne smije je ponoviti (#265, #266, #276). Termin 28. 12. bio je
      isključen, pa ovo još nije viđeno u radu
- [ ] **Nakon 4. 1.:** u Eurostatovu Statistics Explained (do tada nedostupan) provjeriti kako se računaju dani zaliha nafte (#312, #313)

### Kod, bez odluke vlasnika
- [x] potvrda dana bez izvora (plan-4, „Dani kojima nedostaju izvori”), 28. 12., run 52381072895: ENTSO-E je ponovno upitan samo za 29 razdoblja s povučenim danima. Svih 75 dana i dalje je
      manjkavo kod izvora (Crna Gora 37, BiH 18, Srbija 11, Italija 7, Mađarska 2), pa se nema što nadopuniti. 514 okolnih dana jednako je našima. Provjera je dva dana (BiH 19. 3. 2017., Crna
      Gora 16. 7. 2015.) krivo označila ispravljenima, jer platforma nema dane poslije njih; iznosi su ostali manjkavi. Godišnji `series-survey` ovo ne može pokazati: daje samo zbroj godine
- [ ] snage bez pouzdanog podatka: Szügy, Reißeck-Kreuzeck, Innerfragant, Nádasd, Acquoria/Arci, Oroszlány biomasa, Montalto di Castro
      (plan-4, „Dvojnici na udaljenim mjestima”)
- [x] nadogradnje paketa weba: 14 paketa u #318, a #297 je zatvoren
- [ ] naftni objekti (plan-4, „Naftni terminali i rafinerije na karti”): od kada sisačka rafinerija ne prerađuje naftu, tko vodi Lobau; Rijeku podići na 4 mil. t kad INA javi puni kapacitet
- [ ] punionice na Mosoru (sjever i jug, 200 kW) i Stupniku zapad (dvije ultrabrze): članak na dnevnik.hr (`---974774.html`) odbija automatsko čitanje, pa ga treba otvoriti vlasnik; do tada
      „nije poznata” (#309, potraga 28. 12.). Bez objavljene brzine i dalje: Krka zapad, Kozjak, Novoselec, Stari Grabovac (HEP: „Novska”, nedostupno zbog radova), Sava, Rastovica,
      Spačvanska šuma, Tuhobić, Zamet
- [x] dopune iz #322 (Kvarner kao brza u oba smjera, operater ELEN na Kozjaku i Rastovici): objavljene i provjerene uživo 28. 12. (izgradnja 20261228T143612Z); najduža dionica na A8 je 54 km umjesto 64
- [ ] stranica o autocestama za Sloveniju: čeka odgovor NAP-a. Izmjereno 28. 12.: 30 stajališta, 29 s brzom, ali nedostaje sedam s Petrolova popisa (Lopata zapad, Dul, Čatež, Podlehnik i
      Murska Sobota u oba smjera), pa bi najduže dionice bile pogrešne. Ako registar otpadne, tih sedam može u ručni popis
- [x] praćenje `live-hourly` (#231, #233), pregled 28. 12.: od ispravka 23. 12. 142 uspješna pokretanja, dva pada i nijedan prekid; prije njega, od 21. 12., 36 uspješnih i 31 prekinuto.
      Pokretanje obično traje 7 min (najdulje 31), a najdulji razmak objava je 1 h 55 min. Platforma odbija oko 9 % upita (599 i 527), od 3 % na Božić do 20 % 23. 12. uz ista četiri
      upita, pa se čini da ovisi o njoj: `WORKERS` ostaje 4. Oba pada: jedan upit odbijen četiri puta zaustavi cijelo pokretanje. Ako učestaju, za taj upit zadržati zadnju objavljenu vrijednost
- [ ] izgradnja stranica više ne pada kad podaci stignu usred testova koda (#325; 13 takvih padova 27. i 28. 12.): vidjeti prvi takav slučaj u radu, mora završiti zeleno i bez objave

- [x] **slika karte bez MapTilera** (29. 12., vlasnik: „da, pripremi PR za sliku karte na našoj podlozi”): uvjeti MapTiler Clouda (6.2, 7.2) izvoz karte vežu uz pisani
      dogovor, a gumb „Preuzmi sliku” spremao je i njegovu podlogu. Sliku sada crta druga, nevidljiva karta na našim granicama država (`pictureMap.ts`): isti slojevi i
      pogled, natpisi u fontu stranice, nazivi država. Provjera s lažnom crvenom podlogom: nijedan crveni piksel i nijedan zahtjev MapTileru dok slika nastaje.
      Odbačeno: skrivanje podloge na samoj karti (treptaj pred čitateljem) i čekanje dozvole. Cijena: slika nastaje koju sekundu dulje

### Čeka odluku vlasnika
- [ ] tokovi uživo uključeni pri prvom posjetu (danas isključeni)
- [ ] dodatni jezici; manje fontova (oko 40 kB, uz vidljivu promjenu); sloj rizika od poplava; brojač snage u vremeplovu
- [ ] video o reverzibilnoj hidroelektrani; promptovi su u plan-2, „ZA NASTAVAK”
- [ ] TYNDP: bez pisane dozvole ENTSO-E-a ne ulazi u kartu (plan-3, „provjera licencija”). Projekti s popisa Unije već su na karti (#267).

### Radi vlasnik
- [ ] tajna `OPENAQ_API_KEY` na GitHubu (Sarajevo po satu); bez nje se taj izvor preskače
- [ ] Bing Webmaster Tools; izvoz „Stranice” iz Search Consolea; vanjske poveznice na stranicu
- [ ] LCP i fps na stvarnom mobitelu
- [ ] upit slovenskom NAP-u o registru punionica (sastavljen 28. 12.): pristup traži registraciju, licencija je CC BY-SA 4.0, a snaga po punionici nije potvrđena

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

---

## Plan: stranica „Obećano i izgrađeno” (2026-12-28, odobreno 28. 12. s obje preporuke)

**Cilj:** novinarima i građanima pokazati što je najavljeno, za kada, i što od toga radi. Svaka tvrdnja ima izvor i datum.

**Nalaz provjere 28. 12.** (izgradnja 20261228T143612Z; elektrane koje kod nas ne rade, a imaju godinu do 2026.: 35 s 2026. i jedna s 2024.)

| Stanje prema izvorima | Projekti |
|---|---|
| radi ili je počeo raditi (2) | Gvozd (ME, probni rad od svibnja 2026.); Nickelsdorf Hybrid (AT, početak rada objavljen u rujnu; vlasnik i snaga se ne slažu s našim zapisom, potvrditi) |
| rok je kraj 2026., završetak nije potvrđen (4) | Freiländeralm (AT), Ostiglia (IT), Dunaföldvár (HU), Kanalski Vrh (SI; prva faza od 2,9 MW radi od lipnja 2025.) |
| objavljen kasniji rok (6) | Kühtai 2 (ljeto 2027.), Tauernmoos (s kraja 2025. na ljeto 2028.), Lavamünd (2027.), Monfalcone (2. tromjesečje 2027.), Košava 2 (2027.), Montečevo (ugovor o priključku: do kraja 2027.) |
| radovi počeli, novi rok nije nađen (3) | Stolac (rok je bio godinu dana od travnja 2025.; priključni vod je 14. 12. 2026. još u postupku dozvole), Široka Draga, Gjakova (2021. najavljena za 2022.) |
| gradnja nije potvrđena, postupci u tijeku (5) | Lički medvjed (HR; sjednica o utjecaju na okoliš prekinuta 28. 10. 2026., sada 390 MW, kod nas 425), Bijela (ME), Kula i Vetrozelena (RS), Zlatoličje-Formin (SI) |
| nema vijesti iz 2026. (7) | Kutnjak, Brda Umovi, Katuni, Slavonia/Klakar (HR); Orlovac, Pločno, Rostovo (BA) |
| zapis je upitan ili ništa pouzdano nije nađeno (9) | Uniper 276 MW (HU; Uniper navodi samo 61 i 90 MW, moguć dvojnik Dunaföldvára), P2X Kufstein (AT, postrojenje za vodik), Loidesthal i Halbturn Heide (AT), Agnes, Paternò, Baltex, Foggia Celone i Valentano (IT) |

Dio nalaza je iz sažetaka pretraživanja. Prije upisa svaki se izvor otvara i čita.

**Što iz toga slijedi**
- Pet hrvatskih projekata s godinom 2026. ima 938 od 4.174 MW najavljenih. Ni za jedan nije nađena potvrda da radi.
- Godinu ima samo 110 od 530 elektrana u planu i gradnji (u Hrvatskoj 10 od 53), pa se „koliko ih kasni” ne može računati za sve.
- GEM daje samo zadnju godinu. Pomak roka iz njega se ne vidi: prvo obećanje treba naći u izvoru, a buduće pomake početi bilježiti.

**Pristup**
1. **Ručni popis** `overrides/promises.yaml`: elektrana (id), svako obećanje (rok, kada je izrečeno, tko, poveznica), današnje stanje s poveznicom i datumom provjere. Bez izvora nema retka.
2. **Bilježenje pomaka:** izgradnja uz svaku elektranu u planu pamti godinu i datum kad je prvi put viđena te dopisuje promjenu. Prenosi se iz prethodne objave, pa povijest raste od sada.
3. **Stranica** `/obecano-i-izgradeno/` i `/en/promised-and-built/`: nalaz u naslovu, tablica projekata s prvim i sadašnjim rokom, MW po stanju i zemlji, „kako računamo”, CSV, citat, prijava ispravka. Poveznice sa `/zemlja/*`, `/planirani-projekti/` i kartice elektrane.

**Pravila teksta**
- „rok je prošao” samo uz rok koji je javno naveo investitor ili nadležno tijelo; godina iz GEM-a sama nije obećanje
- „nismo našli potvrdu da radi”, a ne „nije izgrađeno”; bez navođenja razloga i krivnje ako ih izvor ne navodi
- rok „2026.” prolazi tek 1. 1. 2027.; provjera starija od 90 dana vidljivo se označava

**Opseg i redoslijed**
- [ ] PR 1, podaci: popis za Hrvatsku (svih 10 s godinom) i projekti u susjedstvu s pročitanim izvorom; bilježenje pomaka; ispravci na karti (Gvozd, Lički medvjed 390 MW, Uniper) nakon čitanja izvora; probna izgradnja
- [x] objava podataka, uz zasebno odobrenje (28. 12. 2026., izgradnja 20261228T220625Z: 21 projekt, godine za 109 elektrana)
- [x] PR 2, stranica HR i EN s testovima; 320, 390 i 1366 px, svijetla i tamna
  - vremenska crta po projektu, tablica s izvorima, napomene, pomaci godina iz zapisa izgradnji, „kako računamo”, CSV uz svaku stranicu
  - poveznice: zemlje s projektom na popisu, početna, Planirani projekti, stranica elektrane i njezina kartica u aplikaciji (vode na redak tog projekta)
  - „danas” je dan izgradnje stranica po zagrebačkom vremenu, pa rok „2026.” prolazi 1. siječnja bez nove objave karte
  - datum koji su naveli samo mediji broji se odvojeno od roka investitora ili nadležnog tijela
- Nije u opsegu: vlasnici elektrana (iznad 10 MW operatera ima 54 od 112 hrvatskih, a neki su proizvođači turbina), dosje mjesta, stranica za novinare, sponzori i škole

**Alternative:** samo automatski iz GEM-a (brzo, ali bi 2 projekta koja rade i upitne zapise prikazalo kao kašnjenje); ručno za cijelu regiju (530 projekata, neodrživo).

**Rizici:** kriva tvrdnja o tvrtki (zato izvor, datum i neutralan tekst); zastarijevanje popisa (tromjesečni pregled, oznaka starosti); promjena GEM-ova id-a (izgradnja upozorava ako zapis s popisa više ne postoji).

**Provjera:** testovi sheme (rok bez poveznice pada), prijenos i dopisivanje povijesti na dvije izgradnje, obje stranice iz istih brojki, svaka poveznica pročitana na dan upisa.

**Zahvaćeno:** `overrides/promises.yaml`, `pipeline/src/energymap/` (nova `promises.py`, `build.py`, `publish.py`), `.github/workflows/osm-*.yml` (novi popis), `web/src/data/`, `web/src/seo/` (nova `promisePages.ts`, `site.ts`, `prerender.ts`), testovi.

**Dopune pri izradi PR-a 1 (28. 12.):**
- **Promina** se prema izvorima gradi od siječnja 2026., a na karti je „u planu”: dodan je ispravak statusa, kojeg nije bilo u odobrenom popisu.
- **Uniper 276 MW ostaje:** točka je u Budimpešti i označena kao približna, ali to nije dokaz da projekt ne postoji. Otvoreno, uz mogući dvojnik.
- **Datum rada i drugi datumi se ne miješaju:** početak gradnje, priključenje i postavljanje turbina idu u napomenu. Od 10 hrvatskih projekata javni rok početka rada nađen je za četiri: Kutnjak (kraj 2026.), Slavonia/Klakar (2. tromjesečje 2026., jedini koji je prošao), Promina (kolovoz 2028.) i Zagocha (2028.).
- **Izvan popisa za sada**, jer izvor nije otvoren i pročitan: Nickelsdorf Hybrid, Freiländeralm, Ostiglia, Dunaföldvár, Kanalski Vrh, Kula, Vetrozelena i Zlatoličje-Formin.
- **Dopuna 29. 12. (odobreno):** pročitani su izvori za tih osam. Dodano ih je sedam, pa popis ima 28 projekata. Na karti su ispravljeni Vetrozelena (u gradnji), Zlatoličje-Formin (21,9 MW) i Kanalski Vrh (4,4 MW). **Nickelsdorf Hybrid ostaje izvan:** vlasnik piše o postojećim vjetroelektranama uz sunce i bateriju, a 44 MW novog vjetra ne potvrđuje nijedan izvor; zapis na karti treba zasebno provjeriti. Snage koje se ne slažu, a nisu mijenjane: Freiländeralm (102, vlasnik 105 MW) i Kula (660, mediji 726 i oko 800 MW).
- [ ] Freiländeralm i Ostiglia: početkom siječnja 2027. ponovno potražiti potvrdu da rade
- **Legrad:** GEM ima 80 MW, tportal i ThinkGeoEnergy 98 MW. Nije mijenjano.
- **Zapis o godinama ne može se ponoviti**, pa ga nijedna objava ne smije izgubiti: izgradnja bez GEM-a prenosi ga nepromijenjenog, a objava zadržava postojeći ako ga izgradnja nema ili je počeo kasnije.

**Odluke vlasnika:** (1) opseg: Hrvatska u cijelosti, susjedi samo gdje je izvor pročitan (preporuka); (2) probni rad (Gvozd) na karti kao „u pogonu” uz napomenu (preporuka).

## Plan: popravci u Usporedbama i grafikon u Izvještajima (2026-12-28, odobreno: „da, napiši plan i kreni s kodom za prvi PR”)

**Cilj.** Pregled uživo 28. 12. (1366 i 390 px): `/izvjestaji/` je tablica od 25 redaka bez grafikona, a na `/usporedbe/` samo prva usporedba ima sliku, na mobitelu su
odrezani „Promjena” i „Ukupna proizvodnja”, „Nafta +1.838,9 %” zavarava (0,9 → 16,8 GWh), a ne piše da u tablici zemalja nedostaje Albanija.

**Pristup** (postojeći crteži iz `charts.ts`, bez skripte i bez novih podataka):
- [x] **Promjena od male osnovice** (`compare.ts`, `changeOf`): izvor koji je u prvom razdoblju dao manje od 0,1 % sve proizvodnje dobiva razliku u količini („+16 GWh”), ne postotak.
      Isto pravilo na stranici, u aplikaciji i u mjesečnim izvještajima, i ondje umjesto „novo” (geotermalna s 0 na 10 MWh nije nov izvor). Preuzeta tablica u aplikaciji ne mijenja se: ima oba stupca
- [x] **Godina prema godini:** traka po izvoru s prošlom godinom ispod nje (`sourceBars`), promjena uvijek vidljiva; tablica iza „Tablica s brojkama”
- [x] **Isti mjesec kroz godine:** stupci udjela obnovljivih (`shareColumns`), nepotpuna godina je praznina
- [x] **Zemlje usporedno:** poredak s trakom (`rankBars`), Hrvatska istaknuta, uz CO₂, najveći izvor i proizvodnju; imenovane zemlje bez potpunih podataka
- [x] **Izvještaji:** prva cjelina je nalaz u naslovu (najniži i najviši mjesec) i stupci svih mjeseci, ta dva istaknuta; „Godine u brojkama” su kartice s udjelom i proizvodnjom;
      poveznica na Usporedbe više nije odmah ispod gumba koji vodi na isto, nego ispod popisa izvještaja

**Odbačeno.** Postotak ograničen na „> 1.000 %”: i dalje zvuči kao velika promjena. Uže tablice na mobitelu (manji font ili skriven stupac): brojka se opet ne vidi.
Grafikon u aplikaciji na `/izvjestaji/`: traži skriptu, a stranica je bez nje.

**Datoteke:** `web/src/reports/compare.ts`, `CompareView.tsx`, `web/src/i18n/{hr,en}.ts`, `web/src/seo/{charts,comparePages,report,reportCopy,style}.ts` i testovi.

**Rizici.** Izvještaji s izvorom male osnovice mijenjaju tekst, pa i datum izmjene u sitemapu (samo ti). `/izvjestaji/` raste za stupac mjesečno: razmak oznaka računa se iz broja stupaca.

**Provjera:** testovi za prag (0, ispod, iznad, pad), jednake i nepotpune mjesece, imenovanje zemalja; izgradnja s objavljenim podacima, slike na 320, 390 i 1366 px, svijetlo i tamno, HR i EN;
tsc, eslint, prettier, vitest, e2e u CI-ju. Spajanje traži odobrenje vlasnika.

---

## Plan: stranica „Za novinare i istraživače” (2026-12-29, odobreno 29. 12. s obje preporuke)

**Cilj:** osoba s rokom od sat vremena nađe provjerenu brojku, njezin datum i izvor, sliku i način navođenja na jednoj stranici. Istraživač nađe podatke, licence i ograničenja.

**Nalaz pregleda 29. 12.:** gotovo sve već postoji, ali na desetak mjesta: citat na dnu svake stranice (`citation.ts`), preuzimanje baze na „O karti”, adrese datoteka i pravila na „API”, ugradnja karte i grafa u izborniku za dijeljenje, mjesečne i godišnje kartice u Izvještajima, CSV u „Obećano i izgrađeno”. Riječ „novinari” na stranicama se pojavljuje jednom, u opisu čemu karta služi.

**Adrese:** `/za-novinare/` i `/en/press/`. Naslov: „Za novinare i istraživače” / „For journalists and researchers”.

**Sadržaj, redom**
1. **Nalazi (najviše šest).** Svaki ima rečenicu s brojkom, razdoblje, izvor, „što ovo ne znači” i poveznicu na cijeli prikaz. Računa ih izgradnja iz istih funkcija kao i ciljne stranice; ništa se ne upisuje rukom.

| Nalaz | Danas bi pisalo | Ograda uz njega | Ciljna stranica |
|---|---|---|---|
| obnovljiva struja u zadnjem potpunom mjesecu | studeni 2026.: 63,3 % proizvodnje u Hrvatskoj | proizvodnja, ne potrošnja; krovne elektrane većinom nisu uključene | izvještaj za taj mjesec |
| obećano i izgrađeno | hrvatski projekti po stanju: radi, rok prošao, rok još traje, bez roka (ispravak 29. 12.: ne „od svih s rokom”, jer se to čita kao udio projekata koji kasne, a stranica kaže da se on ne može izračunati) | samo projekti čiji je izvor pročitan; „nismo našli potvrdu da radi” nije „nije izgrađeno” | `/obecano-i-izgradeno/` |
| službeni udio obnovljivih i cilj | 27,9 % u 2025., cilj za 2030. 42,5 % | sva energija, ne samo struja | `/zelena-tranzicija/` |
| zimski zrak | dani iznad 25 µg/m³ u Zagrebu, od broja dana s mjerenjem (ispravak 29. 12.: ne „grad s najviše takvih dana”, jer `/zrak/` kaže da se gradovi po jednoj mjernoj točki ne mogu poredati) | granična vrijednost vrijedi od 2030.; zadnja validirana zima | `/zrak/` |
| punionice na autocestama | najduža dionica bez poznate brze: oko 154 km, na A3 | „poznate”: nekima se brzina ne zna | `/punionice-na-autocestama/` |
| zalihe nafte | rujan 2026.: 76 dana neto uvoza, Direktiva traži 90 | **ne ulazi dok se ne provjeri Eurostatov način računanja dana** (otvorena stavka „Nakon 4. 1.”) | `/zalihe-nafte/` |

2. **Brojka za vašu temu:** kratak popis „tema → stranica → koliko često se osvježava” (struja, cijene, plin, nafta, zrak, elektrane, projekti, punionice).
3. **Slike za objavu:** zadnja mjesečna i zadnja godišnja kartica s poveznicom na PNG, te upute gdje se sprema slika karte (ugradnja je ispala: vidi provjeru uvjeta niže).
4. **Podaci:** datoteke za preuzimanje, CSV, API. Licenca uz svaku skupinu, bez općenitog „slobodno za sve”.
5. **Kako navesti izvor:** gotova rečenica za članak te oblik za rad, iz postojeće `citation.ts`; uz podatak uvijek i izvorni autor (ENTSO-E, Eurostat, EEA, OpenStreetMap…).
6. **Što podaci ne pokazuju:** karta nije službeni registar, snaga je ono što je upisano u izvorima, početak rada potvrđuje se izvorom, brojke ENTSO-E-a naknadno se mijenjaju.
7. **Pitanja i ispravci:** postojeća adresa autora i prijava greške. Bez obećanja roka odgovora.

**Pravila**
- Nalaz bez podataka ili s podacima starijima od praga svoje stranice ispada; ne prikazuje se stara brojka. Bez ijednog nalaza ostaje ostatak stranice.
- Nalaz i ciljna stranica moraju dati istu brojku: test uspoređuje obje.
- Naslovi su činjenice, bez ocjene i bez uzroka koje izvor ne navodi.
- Dnevne vrijednosti (cijene, plin) ne idu u nalaze: stranica se čita i sljedeći tjedan. Za njih vodi popis tema.
- Stranica ne spominje sponzore, donatore ni podršku edukaciji.

**Poveznice na nju:** podnožje svih stranica, „O karti”, „API”, Izvještaji i „Obećano i izgrađeno”. Ulazi u sitemap, `index.md` i `llms.txt` kao i ostale. U zaglavlje karte ne ide.

**Alternative:** odjeljak na „O karti” (manje posla, ali stranica je već duga i nema svoju adresu za slanje); zasebne objave za medije s arhivom (traži stalno pisanje, a mjesečni izvještaji to već djelomično rade).

**Rizici:** izvučena brojka bez ograde (zato ograda stoji u istom okviru); licenca: baza u cjelini je nekomercijalna, a mediji su često komercijalni (vidi odluku 1); preklapanje s „O karti” (preuzimanje se povezuje, ne prepisuje).

**Opseg i redoslijed**
- [x] PR 1: stranica HR i EN s pet nalaza (bez zaliha nafte), temama, slikama, podacima, citatom i ogradama; poveznice; testovi (iste brojke kao ciljna stranica, ispadanje nalaza bez podataka, nema riječi o sponzorima); pregled na 320, 390 i 1366 px, svijetlo i tamno
- [ ] PR 2, nakon 4. 1.: zalihe nafte, ako provjera računanja potvrdi tekst
- Nije u opsegu: dosje mjesta, obrazac za upite, popis e-adresa, slanje medijima

**Zahvaćeno:** nova `web/src/seo/pressPages.ts` (+ test), `site.ts`, `pages.ts`, `prerender.ts`, `sitemap.ts`, `html.ts` (podnožje), `aboutPages.ts`, `api.ts`, `report.ts`, `promisePages.ts`, `web/e2e/seo.spec.ts`. Bez promjena u podacima i pipelineu. Počinje tek kad su #329 i #330 spojeni.

**Odluke vlasnika**
1. **Slike u komercijalnim medijima.** Preporuka: na stranici navesti da mjesečne i godišnje kartice te snimke karte mediji smiju objaviti uz „GridAtlas” i izvore ispisane na slici, a da za preuzetu bazu i dalje vrijede ODbL i nekomercijalni dio. Prije objave teksta provjeriti uvjete svakog izvora na kartici (posebno ENTSO-E i MapTiler za podlogu karte); ono što se ne može potvrditi, ne navodi se.
2. **Kontakt.** Preporuka: ista javna adresa koja već stoji na stranici autora.

**Provjera uvjeta izvora za slike (29. 12.):**
- **Eurostat i EEA:** komercijalna upotreba dopuštena uz navođenje izvora. **OSM:** slika uz „OpenStreetMap” i oznaku ODbL-a, bez navedene zabrane komercijalne upotrebe. **GEM:** tekst licence CC BY 4.0.
- **ENTSO-E:** slobodan je samo popis „List of Data available for free re-use”. Proizvodnja, potrošnja i cijene nisu na njemu (Faza 53), a uvjeti (3.1) traže navođenje izvora i poštovanje prava operatera. Zato stranica za mjesečne i godišnje kartice **ne daje dopuštenje**, nego navodi izvor i upućuje na njegove uvjete.
- **MapTiler (Cloud, 6.2 i 7.2):** izvoz sadržaja karte traži pisani dogovor; spremanje i dijeljenje snimkom zaslona ili drugom slikom umjesto preko API-ja je zabranjeno (pod naslovom o predmemoriji na poslužitelju, pa doseg nije posve jasan). Besplatni plan je samo za nekomercijalnu upotrebu; ugradnja na tuđe stranice nije spomenuta. Zato stranica **ne nudi snimke karte ni ugradnju karte komercijalnim medijima**.
- [x] (#331, uživo 29. 12.: slika za 2,1 s, bez zahtjeva MapTileru) **Postojeći gumb za spremanje slike karte** (`MapView.tsx`, `snapshot.ts`) sprema i MapTilerovu podlogu. Prijedlog, čeka odluku vlasnika: slika se crta na našoj pričuvnoj podlozi (granice država), pa u njoj nema MapTilerova sadržaja.

---

## Plan: deset upitnih projekata na karti (2026-12-29, odobreno 29. 12.)

**Cilj:** projekti koje je provjera za „Obećano i izgrađeno” ostavila kao upitne neka na karti budu onakvi kakvima ih opisuju javni izvori.

| Zapis | Ispravak | Izvor |
|---|---|---|
| Loidesthal II (AT, 68 MW) | radi od siječnja 2026. | ImWind |
| GreenHill Valentano (IT, 30,5 MW) | uklonjen: negativna ocjena utjecaja na okoliš 28. 10. 2026. | Infobuildenergia |
| Foggia Celone (IT, 103 MW) | 76 MW: 01 i 02 odobreni, 03 odbijen | pv magazine Italia |
| P2X Kufstein (AT) | uklonjen: troši struju za vodik, ne proizvodi je | ZfK |
| Nickelsdorf Hybrid (AT, 44 MW vjetra) | uklonjen: park se veže na postojeće vjetroelektrane; novu vlasnik ne navodi | pv Europe, PÜSPÖK |
| Agnes, plutajuća (IT, 100 MW) | bez godine 2026.: nema aukcije ni dozvole | il Resto del Carlino |
| Nickelsdorf Solar (AT, 68 MW, u gradnji) | spojen s Nickelsdorf 2, koji radi | PÜSPÖK |
| Romagna 1 (IT) | dva zapisa u jedan, 200 MW; ostaje GEM-ov, jer su mu snaga i udaljenost od obale kao kod investitora | Agnes |

**Pristup:** postojeća pravila u `overrides/conflation.yaml`. Novo je samo `year: null` u `capacity`, za godinu koju su događaji pretekli, a druga nije poznata. Alternativa,
upisati pretpostavljenu godinu, odbačena je: nijedan je izvor ne daje.

**Bez promjene:** Halbturn Heide II (investitor potvrđuje 12,6 MW u gradnji), Paternò (nema potvrde da radi), Uniper 276 MW (vjerojatno sadrži Tét i Dunaföldvár, ali to
nijedan pročitani izvor ne kaže), Baltex 140 MW (nađen samo Ennas, 48 MW).

**Rizici:** Nickelsdorf Hybrid je uklonjen jer ga vlasnik ne navodi, a ne jer netko kaže da ne postoji; ako se pojavi izvor, unos se briše. Izgradnja javlja unose koji se više ne
primjenjuju.

- [x] ispravci i testovi
- [ ] probna izgradnja bez objave: svih osam ispravaka primijenjeno, nijedan nov neiskorišten unos
- [ ] spajanje i objava podataka, svako uz zasebno odobrenje (redovna tjedna izgradnja je 4. 1.)

## Plan: kviz i radni listovi u Edukaciji (2026-12-30, odobreno 30. 12.)

**Cilj:** učenik na kraju Edukacije provjeri što je naučio, a nastavnik dobije listove koje može ispisati i koristiti na satu, s rješenjima. Oboje iz podataka i tekstova koje stranica već ima s izvorom.

**Gdje:** zasebne stranice ispod Edukacije, a na `/edukacija/` samo dvije poveznice.

| Stranica | HR | EN |
|---|---|---|
| Kviz | `/edukacija/kviz/` | `/en/learn/quiz/` |
| Popis listova i upute nastavnicima | `/edukacija/radni-listovi/` | `/en/learn/worksheets/` |
| Tri lista | `…/put-struje/`, `…/snaga-i-energija/`, `…/izvori-energije/` | `…/path-of-electricity/`, `…/power-and-energy/`, `…/energy-sources/` |
| Rješenja | `…/rjesenja/` | `…/answers/` |

**Alternative:** kviz u samoj Edukaciji (stranica već ima 134 kB i 17 cjelina, pa bi se izgubio); PDF umjesto stranice za ispis (još jedan alat u izgradnji i datoteke koje zastare, a preglednik sam sprema PDF); vanjski servis za kvizove (šalje podatke o učenicima trećoj strani).

### Kviz: deset pitanja

| # | Pitanje | Točan odgovor | Pogrešni | Odgovor |
|---|---|---|---|---|
| 1 | Elektrana od 100 MW radi deset sati punom snagom. Koliko energije proizvede? | 1000 MWh | 10 MWh, 100 MWh, 1000 MW | stalan |
| 2 | Kojom frekvencijom titra struja u kontinentalnoj Europi? | 50 Hz | 60, 100, 230 Hz | stalan |
| 3 | Zašto se struja na daljinu prenosi visokim naponom? | manji su gubici | brže stiže, sigurnije je za ljude, elektrane tada proizvode više | stalan |
| 4 | Što traži pravilo N-1? | da mreža izdrži ispad jednog elementa | da jedan vod uvijek bude isključen, jedna elektrana u pričuvi, jedan vod po gradu | stalan |
| 5 | Koja je najveća elektrana u Hrvatskoj po snazi? | HE Zakučac (576 MW) | RHE Velebit, TE Plomin, VE Senj | iz podataka |
| 6 | U kojim zemljama na karti rade nuklearne elektrane? | Slovenija i Mađarska | Hrvatska i Slovenija, Austrija i Mađarska, Italija i Srbija | iz podataka |
| 7 | U kojoj od ovih zemalja najveći dio snage čine sunčane elektrane? | Mađarska (4972 MW, plin 2832) | Srbija, Austrija, Slovenija | iz podataka |
| 8 | Kojim je putem 2024. u Hrvatsku ušlo najviše plina? | terminal na Krku (69 %) | domaća polja, skladište Okoli, plinovodi iz susjedstva | stalan, uz godinu |
| 9 | Što RHE Velebit radi kad struje ima previše? | pumpa vodu u gornji bazen | ispušta vodu u more, puni baterije, šalje vodu kroz turbinu | stalan |
| 10 | Što znači negativna cijena struje na burzi? | prodavač plaća kupcu | račun kućanstva je negativan, struje nema dovoljno, struja se dijeli besplatno | stalan |

- Pitanja 5 do 7 računaju se pri svakoj izgradnji iz istih podataka kao karta. Ako je prvi manje od 15 % ispred drugog, ako je izjednačeno ili podatak nedostaje, pitanje se u toj izgradnji izostavlja.
- Izostavljeno jer podaci ne nose odgovor: poredak plina i vjetra u Hrvatskoj (1.101 i 1.146 MW, a sedam plinskih elektrana nema snagu), broj elektrana (mijenja se svaki tjedan), baterije i geotermalne elektrane po snazi.
- Uz svaki odgovor: jedna rečenica zašto i poveznica na kartu ili cjelinu Edukacije.
- Bez skripte: pitanje i odgovor iza `<details>`. Sa skriptom: radio-gumbi u `fieldset`, odmah točno ili netočno (riječju, ne samo bojom), zbroj na kraju i „Ponovi”. Tipkovnica i čitač zaslona. Ništa se ne sprema i ne šalje, nema imena ni ljestvice.

### Tri radna lista (A4, jedna stranica, crno-bijeli ispis)

1. **Put struje** (Tehnička kultura 8): dopuni shemu od elektrane do utičnice, spoji napon i dio mreže, pronađi na karti RHE Velebit i njezinu rijeku.
2. **Snaga i energija** (Fizika 8): računi s MW i MWh; baterija od 60 MW i 120 MWh; 100 MWh kroz reverzibilnu elektranu uz povrat od 79 %; koliko kWp treba kućanstvu od 3500 kWh u Zagrebu.
3. **Izvori energije** (Geografija 6, s težim zadacima za 2. razred gimnazije): razvrstaj izvore, usporedi stupce snage četiriju zemalja, obrazloži zašto snaga nije isto što i proizvodnja.

- Brojke na listovima su stalne i imaju godinu ili datum, da rješenja vrijede i kad se karta osvježi. Zadaci na karti traže samo ono što se ne mijenja. Na svakom listu: datum podataka, izvori i adresa.
- Crteži su naši, bez isječka karte (uvjeti MapTilera).
- Rješenja su na zasebnoj stranici. Javna su, pa ih mogu naći i učenici; to piše u uputama nastavniku.
- Listovi se za nastavu smiju slobodno umnožavati uz navođenje GridAtlasa i izvora.

**Kurikulum** (Narodne novine 7/2019 i 10/2019, pročitano 30. 12.): TK OŠ B.8.2, FIZ OŠ D.7.6 i D.8.3, GEO OŠ C.6.4, GEO SŠ B.C.2.8. Piše „povezano s ishodima”, nikad „odobreno” ni „usklađeno s Ministarstvom”. Prije objave provjeriti kasnije izmjene. Engleske stranice nemaju oznake, nego dob i predmet.

**Datoteke:** `seo/site.ts` (putanje), `seo/pages.ts`, novi `seo/quizPages.ts` i `seo/worksheetPages.ts`, `seo/learnPages.ts` i `seo/pageDoors.ts` (poveznice), `seo/style.ts` (kviz i pravila za ispis A4), `seo/sitemap.ts` (i `llms.txt`), novi `widgets/quiz.ts` i oba mjesta u `vite.config.ts`, `seo/markdown.ts` ako kopija stranice traži drukčiji prikaz odgovora; testovi jedinica i `e2e/seo.spec.ts`.

**Isporuka, svako spajanje uz zasebno odobrenje**
- [x] PR 1: kviz, HR i EN (#335, spojen 30. 12.). Odstupanja od plana:
  - umjesto radio-gumba obični gumbi u `fieldset`, kao u skici: strelice na tipkovnici kod radio-gumba odmah biraju, pa bi prvi pritisak već bio odgovor;
  - pitanje 5 nudi najveću elektranu i najveće iz tri druge vrste, iz podataka, a ne stalna imena (danas Zakučac, TE-TO Zagreb, TE Rijeka i RHE Velebit);
  - pitanje 7 pita gdje sunčane elektrane imaju veću snagu od svake druge vrste („najveći dio” moglo se shvatiti kao više od pola);
  - kad se neko pitanje izostavi, uvod i opis stranice kažu stvaran broj pitanja.
- [ ] PR 2: radni listovi, rješenja i upute, HR i EN (kod gotov 30. 12., čeka CI i odobrenje za spajanje). Odstupanja od plana:
  - brojke u trećem listu su za četiri vrste s najvećom snagom u svakoj zemlji, zaokružene na 10 MW i s datumom 28. 12. 2026.; test traži da je prva vrsta barem 15 % ispred druge;
  - ispis je provjeren samo u Chromiumu, jer Firefox i WebKit ovdje nisu instalirani; prije dijeljenja školama isprobati ispis u Firefoxu i Safariju;
  - kasnije izmjene kurikuluma: za Tehničku kulturu pročitana odluka NN 69/2019, br. 1435 (na zakon.hr): mijenja samo grupiranje učenika, ne ishode; za Fiziku i Geografiju dvije pretrage i stranice Narodnih novina ne pokazuju izmjenu, ali to nije potvrda da je nema;
  - početna stranica dobila je običnu poveznicu na Edukaciju, da su i listovi najviše tri klika od nje (postojeće pravilo u testu);
  - listove još nije pogledao nastavnik.

**Provjera:** svaki točan odgovor stoji u tekstu ili podacima iz kojih je uzet (test); test s izjednačenim i praznim podacima izostavlja pitanje; kviz radi bez skripte i samo tipkovnicom; rješenja se u testu računaju iz brojki na listu; svaki list stane na jednu stranicu A4 u ispisu, i iz tamne teme; 320, 390 i 1366 px.

**Rizici:** podatak se promijeni i odgovor više ne vrijedi (zato izračun pri izgradnji i datum na listu); prelagano ili preteško za razred (jedan nastavnik neka pogleda listove prije PR-a 2, ako ga vlasnik ima); ispis ovisi o pregledniku (provjera u Chromiumu, Firefoxu i WebKitu).

---

## Plan: cijene struje te uvoz i izvoz u Usporedbama (2026-12-30, odobreno 30. 12.)

**Cilj:** `/usporedbe/` danas uspoređuje samo proizvodnju. Čitatelj treba na istoj stranici vidjeti i koliko koja zemlja ovisi o struji preko granice te gdje je struja na burzi skuplja.

**Stanje podataka (izmjereno 30. 12. na objavljenim datotekama)**

| | Razmjena (`energy/exchange.json`) | Cijene (`energy/prices.json`) |
|---|---|---|
| Zemlje | svih deset, po granicama | **samo Hrvatska** |
| Razdoblje | mjeseci od 2015. do 11. 2026. | mjeseci od 10. 2024. |
| Novi dohvat | ne treba | treba, isti izvor (ENTSO-E, A44) koji satni sloj već koristi za devet zemalja |

BiH nema cijenu ni u satnom sloju. Italija nema jednu cijenu nego sedam zona; kao i na `/cijene-struje/` uzima se sjeverna i tako se naziva.

**Neto uvoz kao udio potrošnje, 12. 2025. – 11. 2026.** Provjera: proizvodnja i neto uvoz zajedno trebaju dati približno potrošnju.

| Zemlja | Neto uvoz (GWh) | Udio potrošnje | (proizvodnja + neto uvoz) / potrošnja | Ide u poredak |
|---|---|---|---|---|
| Hrvatska | 5.818 | 31,3 % | 101,6 % | da |
| Mađarska | 11.306 | 25,7 % | 100,4 % | da |
| Kosovo* | 1.458 | 21,6 % | 93,6 % | da |
| Austrija | 9.788 | 16,5 % | 104,9 % | da |
| Srbija | 4.409 | 12,8 % | 105,3 % | ne: jednom mjesecu nedostaje dio proizvodnje |
| Slovenija | 578 | 4,3 % | 103,7 % | da |
| Italija | – | – | – | ne: dva mjeseca razmjene nisu potpuna |
| Crna Gora | 348 | 10,9 % | **114,1 %** | ne: zbroj se ne slaže (2025. čak 136 %, iako je pokrivenost svih granica 100 %) |
| BiH | −2.589 | – | – | ne: potrošnja potpuna samo 8 od 12 mjeseci |
| Albanija | −2.699 | – | – | ne: proizvodnja potpuna samo 5 od 12 mjeseci |

Pokrivenost sama ne hvata slučaj Crne Gore, pa treba i pravilo o zbroju.

### Što se dodaje na `/usporedbe/` i `/en/…`

1. **„Koliko struje dolazi preko granice”**, zadnjih dvanaest potpunih mjeseci.
   - Rečenica s nalazom, pa poredak s trakom (`rankBars`): neto uvoz kao udio potrošnje, ispod njega ušlo, izašlo i razlika u GWh. Neto izvoznik ima oznaku „izvozi”, a ne negativnu traku. Tablica iza „Tablica s brojkama”.
   - Zemlja ulazi samo ako su razmjena, proizvodnja i potrošnja potpune svih dvanaest mjeseci i ako zbroj iz gornje tablice daje 90–110 %. Ostale su imenovane s razlogom.
   - Napomene: to je fizički tok, a ne trgovina, i dio samo prolazi kroz zemlju; hrvatska polovica Krškog ulazi u uvoz iz Slovenije (s brojkom, postojeći `krskoHalfOfPeriod`); fusnota za Kosovo.
   - Poveznica na „Uvoz i izvoz” te zemlje.
2. **„Cijena struje na burzi”**, zadnji potpuni mjesec.
   - Rečenica: najniža i najviša prosječna cijena i Hrvatska prema njima. Razlika manja od 1 €/MWh kaže se kao „gotovo jednako”.
   - Poredak s trakom u €/MWh; ispod svake zemlje isti mjesec godinu prije i broj sati s cijenom nula ili nižom.
   - Zemlja bez cijene za svaki sat mjeseca nije u poretku. Cjelina se ne prikazuje s manje od tri zemlje.
   - Napomena: to je veleprodajna cijena dan unaprijed, bez mrežarine, poreza i naknada, dakle ne račun kućanstva.
3. **Naslov, opis i uvod stranice** šire se s proizvodnje na cijene i razmjenu. Adresa ostaje ista.
4. **Aplikacija:** kartica „Zemlje usporedno” već ima stupac cijene, danas popunjen samo za Hrvatsku. Popunit će se sam, a ispravlja se napomena „zasad samo za Hrvatsku”.

**Odbačeno**
- *Eurostatova razmjena umjesto ENTSO-E-ove:* ima trgovinu po partneru, ali je za većinu zemalja zadnja godina 2024.
- *Poredak po GWh:* veličina zemlje odlučuje, pa Italija uvijek pobjeđuje.
- *Zbroj uvoza bez odbitka izvoza:* tranzitne zemlje izgledale bi kao da ovise o uvozu.
- *Cijena kućanstva:* drugo pitanje i drugi izvor; ovdje bi se miješala s burzom.
- *Zasebna stranica:* cijene i razmjena već imaju svoje; ovdje treba samo usporedba.
- *Novi stupac razmjene u aplikaciji:* zasad ne; prvo vidjeti koristi li se cjelina na stranici.

### Isporuka, svako spajanje uz zasebno odobrenje

- [ ] **PR 1: razmjena** (kod gotov 30. 12., čeka CI i odobrenje za spajanje). Bez novih podataka. Odstupanja od plana:
  - izračun je u novoj datoteci `web/src/reports/netImport.ts`, a ne u `data/exchange.ts`: treba i proizvodnju i potrošnju;
  - razdoblje je zadnjih dvanaest mjeseci u kojima Hrvatska može u poredak; ako joj neki mjesec nedostaje, uzima se ranije razdoblje, a piše koje;
  - naslov i opis spominju razmjenu, a cijene tek s PR-om 2;
  - razlika u GWh je u tablici, a ne ispod trake, jer se na mobitelu lomila u dva retka.
- [ ] **PR 2: cijene, dohvat i prikaz** (kod napisan 30. 12., čeka CI i odobrenje za spajanje). `pipeline/src/energymap/entsoe/prices.py`: `collect` i `merge` za više zona (danas `merge` zapisuje samo jednu zemlju), `cli.py`, testovi; `comparePages.ts`; `web/src/i18n/{hr,en}.ts` (napomena).
  - Ako dohvat jedne strane zone ne uspije, ostaju njezini objavljeni mjeseci i piše se upozorenje; Hrvatska i dalje mora uspjeti, jer o njoj ovise izvještaji.
  - Postojeći čitači uzimaju `zones.HR`, pa se oblik datoteke ne mijenja.
  - Broj sati s cijenom nula ili nižom je u tablici, a ne ispod trake, jer se redak lomio.
  - Objavljeni studeni 2026. za Hrvatsku ima 696 od 720 sati, pa ga stranica preskače i uzima zadnji potpuni mjesec. Uzrok rupe nije istražen.
- [ ] **Objava povijesti cijena.** Ručni `energy-daily` s `price_months` = 27 (od 10. 2024.), uz zasebno odobrenje. Nakon spajanja PR-a 2 dnevni posao ionako sam počinje objavljivati zadnja dva mjeseca za sve zone, pa spajanje znači i pristanak na to.
- [ ] Provjera uživo, HR i EN.

**Provjera:** testovi za neto izvoznika, nepotpun mjesec, granicu 90 i 110 %, zemlju bez podataka i manje od tri cijene; zona koja ne odgovori ne briše objavljeno; prosjek i satovi ispod nule ručno provjereni za dva mjeseca u dvije zone prema ENTSO-E-u; broj na stranici jednak broju na `/uvoz-izvoz/…`; slike na 320, 390 i 1366 px, svijetlo i tamno; tsc, eslint, prettier, vitest, mypy, ruff, pytest, e2e.

**Rizici**
- „Hrvatska je prva po uvozu” lako se pročita kao ocjena. Zato uz brojku odmah stoji Krško i ograda o fizičkom toku, a naslov je neutralan.
- Povijest cijena za sve zone od 10. 2024. nije još ispitana: izviđanje je potvrdilo Srbiju, Albaniju i Kosovo, a Sloveniju, Mađarsku, Austriju, Crnu Goru i sjevernu Italiju potvrđuje samo satni sloj, dakle današnji podaci. Zemlja bez povijesti nema usporedbu s prošlom godinom, a cjelina ostaje.
- Uzrok neslaganja za Crnu Goru nije poznat; pravilo je drži izvan poretka dok se zbroj ne složi.

## Plan: dvostruke sunčane elektrane u hrvatskim županijama (2026-12-30, odobreno: „da, napiši plan i pripremi PR s ispravkom”)

**Cilj:** prije tjedne izgradnje 4. 1. 2027. svaka je hrvatska sunčana elektrana na karti jednom, pa stranice županija ne počinju s uvećanim zbrojevima.

**Nalaz** (probna izgradnja 20261230T192837Z, svi parovi iste vrste do 3 km):
- 21 par na istom mjestu (do 170 m): GEM male elektrane naziva po županiji, OSM pravim imenom, pa ih pravilo ne spaja. `suspectedDoubles` ih ne javlja jer je prag za sunčane 10 MW.
- SE Novalja, 21 MW, tri puta: dva obrisa u OSM-u, oba sa snagom cijele elektrane, i GEM-ov zapis „u gradnji”. Radi od svibnja 2026.
- SE Korlat, 99 MW, dva puta: OSM „u radu”, GEM „u gradnji”. HEP: u redovnom pogonu od lipnja 2026.

**Pristup:** samo ručne odluke u `overrides/conflation.yaml`, bez promjene koda: 21 `force`, tri `same`, četiri snage prema vlasniku (Kaštelir 2, Marići, Kosore Jug, Virje). Bez vlasnikova podatka vrijedi snaga iz GEM-a, kao i dosad. Spojeni zapis zadržava ime i adresu iz OSM-a, a stara GEM-ova adresa preusmjerava se na njega.

**Odbačeno:** novo pravilo „isto mjesto = ista elektrana” za sve sunčane: pogodilo bi još oko 90 parova u drugim zemljama koji nisu pregledani, a Selnik pokazuje da uz jednu GEM-ovu točku mogu stajati dvije elektrane.

**Rizici:** dokaz za većinu parova je položaj, ne neovisna potvrda; snage se u nekim parovima dosta razlikuju (Jumasol 0,3 i 1,8 MW), a koja je točna, nije poznato.

**Izvan ovog PR-a, bez odluke vlasnika**
- isti obrazac u drugim zemljama: oko 90 parova do 200 m (HU 48, AT 26, SI 9, BA 4, XK 3)
- Selnik: GEM 1,4 MW, a u OSM-u dvije elektrane od 0,2 MW različitih vlasnika
- SE Bukovica: bura ju je teško oštetila u prosincu 2024.; je li obnovljena i radi li, nije potvrđeno
- SE Cres: HEP je navodi u probnom radu od listopada 2026., a na karti je u gradnji

**Provjera:** testovi; probna izgradnja bez objave: 21 novo spajanje, tri nova dvojnika, nema neiskorištenih odluka, Hrvatska 249 → 227 elektrana u radu i −66,4 MW, u gradnji −120 MW, ostale zemlje bez promjene (osim novih izmjena u OSM-u).

- [x] odluke upisane
- [x] CI i probna izgradnja (52831536715: sve kako je očekivano)
- [x] spajanje uz odobrenje (#342, 30. 12.)
- [ ] provjera uživo nakon izgradnje 4. 1.

## HE Dubrovnik opet kao dva agregata — PLAN 2026-12-30 (vlasnik: „pripremi ispravak za HE Dubrovnik”)

**Cilj:** prije tjedne izgradnje 4. 1. 2027. Hrvatska i BiH opet imaju svaka svojih 126 MW. Bez ispravka bi objava svih 252 MW stavila pod Hrvatsku.

**Nalaz:** `relation/19686395` u OSM-u je 29. 12. promijenjena iz `multipolygon` u `site`, pa je sada elektrana s točkom. GEM-ov zapis spojen je s njom i
više nema svoj id, a odluka `split` tražila ga je upravo po njemu. Ostala je neiskorištena (`unusedOverrides`), bez pada izgradnje.

**Pristup:** `split` traži elektranu po GEM-ovu izvoru, u kojem god je zapisu. Ako je to zapis iz OSM-a, dijelovi ga zamjenjuju, a proširenja se preusmjere na
prvi dio. Adrese obiju stranica ostaju iste.

**Odbačeno:** `never` i `same` za tu relaciju (vrijedi samo do sljedeće izmjene u OSM-u); `closed` (elektrana radi).

**Datoteke:** `conflate.py`, `test_conflate.py`, bilješka u `conflation.yaml`.

**Rizik:** ako se elektrana u OSM-u spoji s pogrešnim GEM-ovim zapisom, podjela ide za GEM-om, a ne za položajem; id-ovi i položaji dijelova i dalje su iz odluke.

- [x] kod i testovi
- [x] CI i probna izgradnja bez objave: jedna podjela, nema neiskorištenih odluka, Hrvatska −126 MW, BiH +126 MW, ništa drugo se nije promijenilo
- [x] spajanje uz odobrenje (#340, 30. 12.)
- [ ] provjera uživo nakon izgradnje 4. 1.

## Plan: dosje županije (2026-12-30, odobreno 30. 12.)

**Cilj:** jedna stranica po županiji koja na jednom mjestu kaže koje elektrane i mreža ondje postoje, što se planira i kakvi su punionice i zrak. Za građane i lokalne novinare, s brojkama i poveznicama koje se mogu navesti.

**Zašto županija, a ne općina:** izmjereno 30. 12. na objavljenim imenovanim objektima (izgradnja 20261228T220625Z) i granicama iz OSM-a:

| Razina | Jedinica | S barem jednom elektranom | Napomena |
|---|---|---|---|
| općina ili grad | 557 | 150 | samo 34 imaju pet ili više objekata bilo koje vrste |
| županija (i Grad Zagreb) | 21 | 21 | od 3 elektrane (Zagreb) do 38 (Splitsko-dalmatinska) |

Stotine gotovo praznih stranica nikome ne pomažu. Općina se zato javlja samo kao podatak uz elektranu, i to tek ako se županije pokažu korisnima.

**Adrese:** popis `/zupanije/` i `/en/counties/`; županija `/zupanije/splitsko-dalmatinska/` i `/en/counties/split-dalmatia/`. Ukupno 44 stranice.

**Na stranici županije**
1. Rečenica s nalazom: broj i snaga elektrana u radu, najveća elektrana, udio obnovljivih izvora u snazi.
2. Elektrane u radu po vrsti (traka i tablica), najveće s poveznicom na svoju stranicu. Elektrane bez poznate snage broje se i navode zasebno.
3. U gradnji i u planu, s poveznicom na „Obećano i izgrađeno” gdje projekt ondje postoji.
4. Mreža: trafostanice po naponu; slobodni kapacitet HEP ODS-a poveznicom na postojeće stranice, bez zbrajanja.
5. Punionice za aute: broj i koliko ih je sigurno brzih.
6. Gradovi u županiji koji imaju stranicu o zraku ili podatke o potrošnji.
7. Gumb „Otvori na karti”, izvori, datum podataka i citat.

Na popisu: poredak županija po snazi i udjelu obnovljivih izvora, s tablicom.

**Što stranica ne tvrdi**
- proizvodnju ni potrošnju po županiji: te podatke nemamo, pa piše „snaga”, nikad „proizvodi”
- snagu po stanovniku: treba popis stanovništva s provjerenim izvorom, nije u ovom planu
- potpunost: naša karta prikazuje ono što je u izvorima, a male krovne elektrane nedostaju

**Pristup**
- Granice: 21 jedinica iz OSM-a (`admin_level=4`, oznaka `ISO3166-2`), jednom pojednostavnjene i spremljene u repozitorij, uz skriptu koja ih ponovno izrađuje. Mijenjaju se iznimno rijetko.
- Pipeline svakom hrvatskom objektu odredi županiju i objavi malu datoteku `counties.json` (županija → oznake objekata i zbrojevi). Stranice čitaju nju; karta se ne mijenja.
- Objekt izvan svih županija stvarno je u susjednoj zemlji i ne dodjeljuje se nijednoj, nego se navodi u `outside` (prvotno pravilo „najbliža do 3 km” odbačeno je nakon mjerenja, vidi PR 1).

**Razmotreno i odbačeno**
- granice iz tjednog OSM isječka: svaki tjedan nova prilika da se granica pokvari, a korist nikakva
- Natural Earth: već su državne granice pomaknute i do 2,8 km
- računanje pri izgradnji stranica: isti posao u dva jezika i dva alata; pipeline već ima geometrijske alate
- županija kao svojstvo u kartografskim pločicama: povećava pločice, a karta je ne treba

**Rizici**
- približan položaj elektrane može je smjestiti u susjednu županiju: takva se označava na stranici, kao i na karti
- elektrana na granici dviju županija ili s dijelovima u obje pripada onoj u kojoj je njezina točka; stranica to kaže
- slične stranice tražilice mogu smatrati dvojnicima: nalaz, tablice i opis računaju se iz podataka svake županije
- županije s malo elektrana (Zagreb, Dubrovačko-neretvanska) imaju kratku stranicu; prazne cjeline se izostavljaju

**Isporuka, svako spajanje i svaka objava uz zasebno odobrenje**
- [x] skica jedne velike (Splitsko-dalmatinska) i jedne male (Požeško-slavonska) županije s pravim podacima (odobrena 30. 12.). Nalazi:
  - 297 od 302 elektrane je u nekoj županiji (skica je pogrešno dodijelila i preostalih pet, koje su preko granice); poznata snaga elektrana u radu zbrojeno je 5.456 MW, od 3,9 (Požeško-slavonska) do 1.307 (Splitsko-dalmatinska);
  - približan položaj ima 46 od 302 elektrane; u ove dvije županije samo planirane;
  - granice primorskih županija u OSM-u obuhvaćaju i more: za obris na stranici treba obala, za pripadnost ne;
  - brzina je nepoznata za 35 od 49 punionica u Splitsko-dalmatinskoj, pa stranica mora pokazati i taj broj.
- [x] PR 1, podaci: granice, `counties.json`, testovi, probna izgradnja bez objave (#339, spojen 30. 12.)
  - Nalaz: pet sunčanih elektrana i dvije punionice (Središče ob Dravi, Terme Olimia) na karti se vode kao hrvatske, a stoje 0,2 do 1,8 km u Mađarskoj ili Sloveniji. Obrnuto, 11 trafostanica i dvije punionice (jedna u Metkoviću) vode se kao strane, a unutar su hrvatskih županija. Uzrok: pojednostavnjene državne granice (Natural Earth). HE Dubrovnik B namjerno je pod BA.
- [ ] zasebno, bez odluke vlasnika: državu objekata uz hrvatsku granicu određivati prema granicama iz OSM-a. Mijenja zbrojeve na karti, pa traži svoj plan
- [ ] objava podataka
- [ ] PR 2, stranice HR i EN, popis, poveznice s naslovnice, sa stranice Hrvatske i sa stranica elektrana, sitemap (grana `zupanije-stranice`). Bez `counties.json` u izgradnji nema ni stranica ni poveznica. Odluke uz skicu:
  - slika županije nema natpise elektrana jer su na mobitelu nečitljivi; ime i snaga su u opisu kruga i u tablici;
  - obrisi za sliku (`countyOutlines.json`) su granice iz OSM-a bez mora, po kopnu iz Natural Eartha; pripadnost se i dalje određuje po cijelim granicama;
  - gradovi su vezani uz županije popisom u kodu, jer su točke u registru potrošnje grube (Dugo Selo leži u Zagrebu);
  - baterijski spremnici broje se među elektrane kao i na karti, uz napomenu na stranici.
- [ ] zasebno, bez odluke vlasnika: mogući dvojnici koje su stranice pokazale (SE Hrvatska I i SE Koljane, SE Kosore Jug i SE Splitsko-dalmatinska županija II, svaki par do 100 m)
- [ ] provjera uživo

**Provjera:** svaki hrvatski objekt u najviše jednoj županiji, a zbroj županija i neraspoređenih jednak zbroju za Hrvatsku; ručna provjera deset elektrana, među njima onih uz granicu županije; brojke jednake onima na stranicama elektrana; slike na 320, 390 i 1366 px, svijetlo i tamno; pytest, mypy, ruff, vitest, tsc, eslint, e2e.

**Zahvaćeno:** `pipeline/src/energymap/geo/` (nova `counties.py` i datoteka granica), `build.py`, `publish.py`, `pipeline/scripts/web_fixture.py`; `web/src/data/` (nova `counties.ts`), `web/src/seo/` (nova `countyPages.ts`, `site.ts`, `pages.ts`, `sitemap.ts`, `countryPages.ts`, `assetPages.ts`), testovi.

## Plan: HEP-ove sunčane elektrane: Cres, Lipik, Radosavci, Črnkovci i Jambrek (2026-12-30, odobreno: „da, odobren plan, kreni s kodom i pripremi PR”)

**Cilj:** pet HEP-ovih elektrana na karti ima pravo ime, snagu i stanje prema stranici vlasnika (https://www.hep.hr/projekti/obnovljivi-izvori-energije/neintegrirane-suncane-elektrane/3422, pročitano 2026-12-30).

**Nalaz.** Položaji su provjereni na snimkama Sentinel-2 (2023. do 2026.). Prva procjena da nedostaju tri elektrane bila je pogrešna: nedostaje samo Lipik, a dvije su na karti pod GEM-ovim općenitim imenima.

| Elektrana | Na karti | HEP | Položaj |
|---|---|---|---|
| Cres | `osm:way/773198692`, 6,5 MW, u gradnji | 6,5 MW, probni rad od 10/2026 | točan (OSM) |
| Lipik | nema je; najbliži zapis je planirana elektrana od 96 MW, 4,7 km dalje | 5 MW, probni rad od 12/2025 | 17,1315, 45,4176: Dobrovac, novo polje uz prugu, oko 740 × 100 m |
| Radosavci | `gem:L100001007155:operating` „Virovitica-Podravina County solar project I”, 10 MW, 2023. | 9,99 MW, probni rad od 8/2026 | GEM-ova točka je na elektrani |
| Črnkovci | `gem:L100001052748:operating` „Osijek-Baranja County solar project III”, 11,1 MW, 2024. | 8,5 MW, redovni pogon od 8/2025 | GEM-ova točka je na elektrani |
| Jambrek | `gem:L100001007164:operating` „Varaždin County solar project V”, 5,5 MW, 2022. | 4,99 MW, probni rad od 2024., redovni od 9/2025 | GEM-ova točka je na elektrani; jedino sunčano polje u 6 × 6 km oko Vinice |

**Pristup**
1. `capacity` u `overrides/conflation.yaml` dobiva neobavezno `name`: ime prema javnom izvoru, za zapise kojima je GEM dao samo ime županije. Adresa zapisa ostaje ista.
2. Popis `added` prima i `status: operating`, ali samo uz izvor. Postojeća provjera već javlja kad neki izvor dobije elektranu u blizini, pa se ručni zapis tada briše. Opis u `added_plants.py`, koji to sada izričito isključuje, mijenja se u istom PR-u.
3. Upisi: Cres (u radu, 2026.), Lipik (dodan, 2025.), Radosavci, Črnkovci i Jambrek (ime, snaga, godina). Stankovci se ne mijenjaju: HEP-ova elektrana (`osm:way/1173238389`) već ima svojih 2,5 MW, a ona iz #342 (`osm:way/772989531`) pripada tvrtki Soltech. Godina je početak probnog rada; za Črnkovce nije objavljen, pa ostaje GEM-ova 2024.

**Razmotreno:** ucrtati Lipik u OpenStreetMap umjesto ručnog zapisa. Dugoročno je bolje jer koristi svima, ali traži korisnički račun vlasnika; može i naknadno, pa se ručni zapis briše. Dodavanje Radosavaca i Črnkovaca kao novih zapisa odbačeno je jer bi nastali dvojnici.

**Datoteke:** `pipeline/src/energymap/conflate.py`, `added_plants.py`, njihovi testovi, `overrides/conflation.yaml`, `tasks/`.

**Rizici:** HEP navodi priključnu, a GEM vjerojatno instaliranu snagu; vrijedi priključna, kao i kod ostalih ispravaka. Položaj Lipika određen je sa snimke, ne iz HEP-ova dokumenta: poklapaju se zona, veličina i vrijeme gradnje.

**Provjera:** testovi (ime se mijenja, prazno ime i nepoznat zapis ruše izgradnju, `operating` prolazi); probna izgradnja bez objave: Hrvatska +2 elektrane u radu i oko +8,4 MW (Cres +6,5; Lipik +5; Črnkovci −2,6; Jambrek −0,51; Radosavci −0,01), u gradnji −6,5 MW, ostale zemlje bez promjene.

**Izvan opsega:** SE Bukovica ostaje „u radu” dok vlasnik ne potvrdi stanje; SE Čakovec tek se priključuje.

- [x] odobrenje plana
- [x] „Varaždin County solar project V” je Jambrek: ista općina, slična snaga, jedino polje na snimkama
- [x] kod, testovi i upisi
- [ ] probna izgradnja
- [ ] spajanje uz odobrenje
