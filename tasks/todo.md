# Plan: Energetska karta Hrvatske i susjednih zemalja

Ovdje su samo otvorene stavke i planovi u tijeku. Dovršeni planovi preneseni su doslovno u `tasks/arhiva/`; kad kod ili test spominje odjeljak
„tasks/todo.md, …” kojeg ovdje nema, traži se ondje (`grep -rn "Faza Z" tasks/arhiva`).

| Datoteka | Sadržaj |
|---|---|
| `arhiva/plan-1.md` | cilj, arhitektura, izvori, model podataka, dizajn, Faze 0–42 (do 18. 11.) |
| `arhiva/plan-2.md` | Faza 43 do provjere stanja 7. 12. |
| `arhiva/plan-3.md` | Albanija i Kosovo, geotermalna energija, EU projekti, Faza V, zrak (7. do 20. 12.) |
| `arhiva/plan-4.md` | slike za dijeljenje, usporedbe, točnost podataka, dvojnici, novi izgled, geotermalna energija kroz godine, punionice, RHE Vinodol, zalihe nafte, naftni terminali, punionice na autocestama, „Obećano i izgrađeno”, popravci u Usporedbama, stranica za novinare, deset upitnih projekata, kviz i radni listovi (20. do 30. 12.) |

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

- [ ] **4. 1.:** na objavljenoj karti provjeriti projekte u susjedstvu (#330) i osam ispravaka upitnih projekata (#334), HR i EN
- [ ] **Sredinom siječnja (oko 15. 1.):** ponovno provjeriti 20. 11. 2026. u cijenama na burzi. Dnevni posao od 1. 1. više ne dohvaća studeni, pa treba
      ručni `energy-daily` s `price_months` = 3 (studeni, prosinac, siječanj), uz odobrenje vlasnika. Ako dana i dalje nema, studeni ostaje preskočen
      (nalaz je u planu „cijene struje te uvoz i izvoz u Usporedbama”, PR 2)
- [ ] **Početkom siječnja:** Freiländeralm i Ostiglia: ponovno potražiti potvrdu da rade (plan-4, „Obećano i izgrađeno”)
- [ ] **Nakon 4. 1.:** stranica za novinare, PR 2: nalaz o zalihama nafte, ako provjera računanja potvrdi tekst (plan-4, „Za novinare i istraživače”)

### Kod, bez odluke vlasnika
- [x] potvrda dana bez izvora (plan-4, „Dani kojima nedostaju izvori”), 28. 12., run 52381072895: ENTSO-E je ponovno upitan samo za 29 razdoblja s povučenim danima. Svih 75 dana i dalje je
      manjkavo kod izvora (Crna Gora 37, BiH 18, Srbija 11, Italija 7, Mađarska 2), pa se nema što nadopuniti. 514 okolnih dana jednako je našima. Provjera je dva dana (BiH 19. 3. 2017., Crna
      Gora 16. 7. 2015.) krivo označila ispravljenima, jer platforma nema dane poslije njih; iznosi su ostali manjkavi. Godišnji `series-survey` ovo ne može pokazati: daje samo zbroj godine
- [ ] snage bez pouzdanog podatka: ostaju samo Acquoria/Arci; ostalih šest riješeno je u planu „snage četiriju elektrana” na dnu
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
- [ ] radni listovi: neka ih pogleda nastavnik prije šireg dijeljenja; ispis u Firefoxu i Safariju nije isproban (plan-4, „kviz i radni listovi”)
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

- [x] **PR 1: razmjena** (#337, spojen 30. 12.). Bez novih podataka. Odstupanja od plana:
  - izračun je u novoj datoteci `web/src/reports/netImport.ts`, a ne u `data/exchange.ts`: treba i proizvodnju i potrošnju;
  - razdoblje je zadnjih dvanaest mjeseci u kojima Hrvatska može u poredak; ako joj neki mjesec nedostaje, uzima se ranije razdoblje, a piše koje;
  - naslov i opis spominju razmjenu, a cijene tek s PR-om 2;
  - razlika u GWh je u tablici, a ne ispod trake, jer se na mobitelu lomila u dva retka.
- [x] **PR 2: cijene, dohvat i prikaz** (#338, spojen 30. 12.). `pipeline/src/energymap/entsoe/prices.py`: `collect` i `merge` za više zona (danas `merge` zapisuje samo jednu zemlju), `cli.py`, testovi; `comparePages.ts`; `web/src/i18n/{hr,en}.ts` (napomena).
  - Ako dohvat jedne strane zone ne uspije, ostaju njezini objavljeni mjeseci i piše se upozorenje; Hrvatska i dalje mora uspjeti, jer o njoj ovise izvještaji.
  - Postojeći čitači uzimaju `zones.HR`, pa se oblik datoteke ne mijenja.
  - Broj sati s cijenom nula ili nižom je u tablici, a ne ispod trake, jer se redak lomio.
  - Objavljeni studeni 2026. za Hrvatsku ima 696 od 720 sati, pa ga stranica preskače i uzima zadnji potpuni mjesec.
  - **Nalaz 31. 12.:** nedostaje cijeli 20. 11., i to u HR, SI, HU i AT. ENTSO-E za HR, SI i HU nema nijednu cijenu za taj dan. Austrija je ima samo u drugom nizu (`classificationSequence` 2), a to je po svemu sudeći zasebna aukcija EXAA u 10:15, ne zajednička europska (SDAC) u 12:00. Izvor je održavatelj alata entsoe-py (fboerman/entsoe-py, #518 i #521); službena potvrda ENTSO-E-a nije nađena, a u #518 drugi korisnik tvrdi suprotno. Zato kod i dalje uzima samo prvi niz (`_first_sequence`), a rupa se ne popunjava cijenama druge aukcije. Zašto cijena nema, nije poznato: CROPEX, EXAA, BSP i NEMO Committee na pregledanim stranicama nemaju obavijest o smetnji.
- [ ] **Objava povijesti cijena.** Ručni `energy-daily` s `price_months` = 27 (od 10. 2024.), uz zasebno odobrenje (dobiveno i pokrenuto 31. 12., posao 52936543792; označiti nakon provjere uživo). Nakon spajanja PR-a 2 dnevni posao ionako sam počinje objavljivati zadnja dva mjeseca za sve zone, pa spajanje znači i pristanak na to.
- [x] Provjera uživo cijena, HR i EN (31. 12.): prosinac 2026. potpun za svih devet zemalja, stranice bez grešaka. Usporedba s neovisnim izvorom nije uspjela (Energy-Charts nije odgovarao).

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
- [x] PR 2 (#341, spojen 30. 12.), stranice HR i EN, popis, poveznice s naslovnice, sa stranice Hrvatske i sa stranica elektrana, sitemap (grana `zupanije-stranice`). Bez `counties.json` u izgradnji nema ni stranica ni poveznica. Odluke uz skicu:
  - slika županije nema natpise elektrana jer su na mobitelu nečitljivi; ime i snaga su u opisu kruga i u tablici;
  - obrisi za sliku (`countyOutlines.json`) su granice iz OSM-a bez mora, po kopnu iz Natural Eartha; pripadnost se i dalje određuje po cijelim granicama;
  - gradovi su vezani uz županije popisom u kodu, jer su točke u registru potrošnje grube (Dugo Selo leži u Zagrebu);
  - baterijski spremnici broje se među elektrane kao i na karti, uz napomenu na stranici.
- [x] mogući dvojnici koje su stranice pokazale: riješeno u #342, vidi „dvostruke sunčane elektrane”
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
- [x] probna izgradnja (52845326540: 227 → 229 elektrana, +8,4 MW, ostale zemlje bez promjene)
- [x] spajanje uz odobrenje (#343, 30. 12.)
- [ ] provjera uživo nakon izgradnje 4. 1.
- [ ] SE Bukovica: pitati vlasnika radi li i kolika joj je priključna snaga (OSM 6,25 MW, GEM 4,8 MW)

## Snage četiriju elektrana (ODOBRENO 2026-12-31, vlasnik: „pripremi PR s ispravcima”)

**Cilj:** Szügy, Reißeck, Innerfragant i Nádasd na karti imaju snagu iz izvora i stoje na pravom mjestu.

**Nalaz (31. 12.) za svih sedam elektrana s popisa:**

| Elektrana | Bilo | Odluka | Pouzdanost i izvor |
|---|---|---|---|
| Szügy, park iz 2019. | 65 | 16,5 | visoka: Portfolio, 33 jedinice po 0,5 MW |
| Szügy, park iz 2022. | 20 („Matricum”) | 65 | snaga visoka (Greencells, Berenberg: 65,2 MWp); da je to taj park zaključeno je iz mjesta, veličine i godine na Sentinelu 2 |
| park od 5 ha uz Szügy | 18,5 | nepoznata | GEM-ov zapis pripisan je većem parku iz iste godine; pretpostavka, 18,5 MW ne stane na 5 ha |
| Reißeck (AT) | 68, protočna | 68, crpna; naziv „Reißeck” | visoka: Verbund |
| Reißeck Tagesspeicher (AT) | nema je | 23 | visoka: Verbund; u istoj zgradi |
| Innerfragant (AT) | 114 | 178 | srednja: strojevi u OSM-u (3 × 36, 2 × 33, 4); raspored strojeva potvrđuje rad TU Wien, Kelag raščlambu ne objavljuje |
| Nádasd (HU) | 9,6 | 14,7 | srednja: BNRG, snaga panela; priključna nije nađena |
| Montalto di Castro (IT) | 610 | ostaje | Enel: 4 × 152 MW; stare četiri ugašene 30. 11. 2024. |
| Oroszlány, biomasa (HU) | 100 | ostaje | 2 × 49,9 MW od kraja 2024. (analiza, ne službeni podatak) |
| Acquoria i Arci (IT) | 49 i 5 | ostaje | dvije elektrane; današnja snaga nije nađena |

**Pristup:** samo `overrides/conflation.yaml` (`force`, `capacity`, `added`), bez koda.
**Odbačeno:** Kolbnitz kao jedna elektrana od 136 MW (Verbund vodi tri, a samo je jedna crpna); `split` (dijelovi nasljeđuju istu vrstu).
**Rizik:** dnevnik izgradnje za ručno dodanu elektranu stalno upozorava da je izvor možda već ima, jer su Reißeck i Kreuzeck u istoj zgradi.
Mali park može ostati bez snage ili dobiti drugi GEM-ov zapis; to pokazuje probna izgradnja.
**Provjera:** testovi i probna izgradnja bez objave: mijenja se samo šest postojećih zapisa u tablici i dodaje jedan; Mađarska oko −17 MW, Austrija +87 MW,
Hrvatska ista, nema neiskorištenih odluka.

- [x] odluke upisane
- [ ] CI i probna izgradnja
- [ ] spajanje uz odobrenje, nakon provjere tjedne izgradnje 4. 1.
- [ ] provjera uživo nakon objave podataka

**Izvan opsega:** Verbund navodi i Reißeck II plus (45 MW, 2025.); provjeriti ima li ga karta.

## Sunčane elektrane: snaga prema površini (ODOBRENO 2026-12-31, vlasnik: „napiši plan i pripremi PR s tih šest ispravaka”)

**Cilj:** šest sunčanih elektrana kojima snaga ne odgovara površini ili se broji dvaput dobiva točnu snagu.

**Nalaz:** uspoređeno je 997 obrisa sa snagom (izgradnja 20261231T105716Z); medijan je 0,76 MW/ha. Odskaču 52: kod 28 od 40 „prevelikih” park je u OSM-u
nacrtan u više dijelova, pa zbroj odgovara. GEM-ova tablica uz to daje točne točke, po kojima se vidi kojem parku zapis pripada.

| Elektrana | Bilo | Odluka | Zašto |
|---|---|---|---|
| Ada (RS) | 27 + 15,7 | 27 | jedan park od dvije jedinice (Balkan Green Energy News) |
| Solar Green Energy (XK) | 3 + 3,5 + 3,5 | 3 | GEM ga ima dvaput, pod Kosovom i pod Srbijom; regulator: 3 MW |
| Stolac (BA) | obris od 86 ha: 4,5; zasebno 64 | obris 64; 4,5 na svojoj točki | 4,5 MW je druga, manja elektrana 1,8 km dalje (Sentinel 2, 17. 7. 2026.) |
| Borealis, Schwechat (AT) | 2,31 + 1,96 + 5,4 | treći dio 0,43 | cijeli park ima 4,7 MW (Borealis) |
| Stankovci (HR) | 2,5 (HEP), 1,8 (Soltech), 4,6 | HEP 2,5; 4,6 nestaje | GEM-ova točka je na HEP-ovoj elektrani; obris od 0,8 ha ostaje bez snage |
| Kidričevo (SI) | 1 + 9,3 | 6 | Talum: oko 6 MW iz 2010.; GEM-ovih 9,3 nema potvrde |

**Pristup:** samo `overrides/conflation.yaml` (`force`, `same`, `capacity`), bez koda. Grana je složena na „snage četiriju elektrana” (#348), jer mijenja isti popis.
**Odbačeno:** Stolac kao dvojnik (izbrisao bi stvarnu elektranu); za Kidričevo 9,3 MW, kako je prvo predloženo.
**Provjera:** testovi i probna izgradnja bez objave. Očekivano: nestaju zapisi za Adu, dva s Kosova, zasebni Stolac od 64 MW i Kidričevo; dodaje se zapis za 4,5 MW kod
Stolca. Snaga: RS −15,7; XK −7; AT oko −5; HR −4,6; SI −4,3; BA ista.

- [x] odluke upisane
- [x] CI i probna izgradnja (52966156585): promijenjeni su samo zapisi iz tablice; HR −4,6, RS −15,7, XK −7, AT −5, SI −4,3 MW, `unusedOverrides` prazan
- [x] ime velikog parka kod Stolca: OSM mu daje ime male elektrane, pa bi se dva zapisa zvala isto; sada „Stolac Solarni Park”
- [ ] CI i nova probna izgradnja nakon ispravka imena
- [ ] spajanje uz odobrenje, nakon #348
- [ ] provjera uživo nakon objave podataka

**Ostaje otvoreno:** „Attila” kod Záhonyja (57 MW na 20 ha; možda je to Kira u Királyegyházi, 57,47 MWp, gdje je oko 90 ha obrisa bez snage), Traiskirchen (2,9 i 4,4 MW),
Montalto di Castro (Iberdrolinih 23 MW na točki parka od 84 MW) te manji dvojnici: 57 zapisa tik uz obris koji već ima snagu, s ovdje riješenima.

## Plan: dvostruke sunčane elektrane (2026-12-31, ODOBRENO: „da, odobren plan, kreni s kodom za prvi PR”)

**Cilj:** park koji je ucrtan u OSM-u i još jednom stoji kao GEM-ov zapis s općim imenom („Pest solar project IV”) na karti je jednom, s vjerodostojnom snagom.

**Nalaz** (izgradnja PR-a #349, sve GEM-ove sunčane s točnim položajem, obrisi iz OSM-a):

| | zapisa | GEM-ova snaga |
|---|---|---|
| točka unutar obrisa koji ima svoju snagu: broji se dvaput | 44 | 130,0 MW |
| točka unutar obrisa bez snage: dva znaka, megavati jednom | 32 | oko 90 MW |
| točka tik uz obris ili između dvaju dijelova (7 do 55 m), dvojnik sa snagom | 5 | 8,8 MW |

- Višak je po zemljama: HU 86,7; AT 40,3; SI 6,3; XK 4,1; HR 1,4 MW. Ukupno 138,8 MW.
- GEM-ova snaga ovdje je procjena iz snimki i prevelika je: gdje OSM-ova odgovara površini (31 park), GEM-ova je u sredini 1,4 puta veća.
- Nisu dvojnici: Borsod XL (L100001051816, zaseban park na snimci), Iberdrolin Montalto (L100001004204, stvarna elektrana na krivom mjestu). Nejasno: Beč III (L100001073956, 316 m od obrisa).

**Pravilo**
1. GEM-ov sunčani zapis koji nije našao par, ima točan položaj i opće ime spaja se s OSM-ovim parkom **ako mu je točka unutar obrisa**, status je isti, i u tom obrisu nema drugog GEM-ova zapisa. Park koji je svoj GEM-ov zapis već našao uzima još jedan samo ako im je snaga ista (Kosovo III i Srbija IV).
2. Ostaje OSM-ov zapis sa svojim imenom, snagom i godinom; GEM popunjava samo ono čega nema (`_absorb`, kao i kod dosadašnjih dvojnika). GEM ostaje naveden kao izvor, a stara stranica vodi na park.
3. Svako spajanje ide u izvješće `conflation.json` (`doubles`), a `never` ga može zaustaviti.

Pravilo „isto mjesto = ista elektrana” odbačeno je 30. 12. jer parovi nisu bili pregledani i jer uz točku kod Selnika stoje dvije elektrane. Ovo je uže: traži obris, a ne udaljenost, pa Selnik ostaje ručna odluka.

**Ručne odluke** (`overrides/conflation.yaml`)
- `same`: Győrvár (relation/13559199 – L100001051933), Somogyhatvan (way/759394620 – L100001051832), Selnik (way/908150674 – L100001052752), Eling (way/1039461402 – L100001073909), Trumau (way/951654529 – L100001074045). Krenica, Euratsfeld i „Solarni paneli” way/1293504197 ostaju zasebni: u OSM-u nemaju snagu, pa se ništa ne broji dvaput, a kod druga dva uz jednu GEM-ovu točku stoje po dva parka.
- `capacity`: Guntramsdorf way/391383538 3,39 MW (Wien Energie, 2019.); Ganna way/1019988924 1,5 MW (veol.hu, 2018.); Zorenci way/1343176752 1,309 MW (0,546 + 0,763, Moja elektrarna).
- Traiskirchen: GEM L100001073996 (4,4 MW) prebaciti s way/1030335344 na relation/13791958; ostaje 2,9 MW (Wien Energie), a dio krova bez snage.
- **15 parkova s premalom OSM-ovom snagom** (0,16 do 0,33 MW/ha, uobičajeno 0,76): Baktakék, Untermühlbach, Győrvár, Öskü, Somogyhatvan, Tiszasüly, Mezőhegyes, Kiskunhalas, Bátmonostor, Selnik, Oberwaltersdorf, Liesing II, Bicske, Dány, Zwentendorf. Za svaki tražiti izvor; gdje ga nema, **preporuka je ostaviti OSM-ovu snagu**: premala je, ali je nečiji upis, a GEM-ova je procjena.

**Pristup**
- `osm/extract.py`: obris sunčanog parka danas se čita i odmah svodi na točku. Zadržati ga u `ExtractResult.outlines` (samo sunčane elektrane; ne objavljuje se), s istim postupkom za obrise presječene granicom kao i za točku. Ništa se ne sprema na disk između koraka, pa se format podataka ne mijenja.
- `conflate.py`: novi korak nakon spajanja parova, uz `merge_doubles`; obrisi u `STRtree`. Prepoznavanje općeg imena: „… solar project” s rimskim brojem ili bez njega, bez upisanog vlasnika.
- `build.py`: prosljeđuje obrise.

**Odbačeno:** 76 ručnih upisa (ne hvata nove zapise nakon svakog GEM-ova izdanja); pravilo po udaljenosti (Beč III i Selnik); GEM-ova snaga umjesto OSM-ove (precjenjuje).

**PR-ovi**
1. Pravilo, testovi i pet ručnih `same`.
2. Snage: tri potvrđene, Traiskirchen i što se nađe za 15 parkova. Samo `overrides/`.

**Provjera**
- testovi: točka unutar i izvan obrisa; obris bez snage dobiva GEM-ovu; dva GEM-ova zapisa u jednom obrisu ostaju (Gryka i Topojë); pravo ime ostaje (Iberdrola); drukčiji status ostaje; rupa u obrisu; `never`; obris u dva isječka uz granicu;
- probna izgradnja bez objave i usporedba zapis po zapis: u PR-u 1 nestaju samo gore navedeni GEM-ovi zapisi (76 po pravilu i ručni), nijedan OSM-ov; snaga −138,8 MW s podjelom po zemljama kao gore, Hrvatska −1,4 MW; svaki spojeni par pregledan na popisu; trajanje i memorija izgradnje kao prije.

**Rizici:** krivo spojena dva parka (zato traži točku u obrisu i samo jedan GEM-ov zapis); „200KW” u imenu Szigetbecse uz GEM-ov 1,0 MW i slični slučajevi bez OSM-ove snage dobili bi GEM-ovu procjenu, koju karta ionako već pokazuje.

- [x] odobrenje plana (31. 12.); za 15 parkova ostaje OSM-ova snaga gdje izvora nema
- [x] PR 1: kod i testovi
- [ ] PR 1: CI i probna izgradnja
- [ ] PR 1: spajanje uz odobrenje, nakon #349
- [x] PR 2: izvori za 15 parkova (31. 12.), vidi nalaz ispod
- [x] PR 1: spajanje odobreno 31. 12., nakon #349 i provjere 4. 1.
- [x] PR 2: upis snaga (11 parkova). Očekivano prema izgradnji 20261231T144456Z: Guntramsdorf 2,034 → 3,39; Traiskirchen ostaje 2,9, a dio krova gubi 4,4; Ganna 0,5 → 1,5; Zorenci 0,546 → 1,309; Győrvár 0,5 → 1; Öskü 0,5 → 1; Baktakék 0,48 → 0,96; Csókakő 1,3 → 0,5; Csorna 1,0 → 0,5; Kajárpéc 1,1 → 0,5; Szigetbecse 1,0 → 0,22. Ukupno AT −3,044, HU −0,2, SI +0,763 MW; Hrvatska bez promjene
- [x] PR 2: probna izgradnja (52989372279) točno po planu; spajanje odobreno 31. 12., nakon #350
- [ ] provjera uživo nakon objave podataka

**Probna izgradnja PR-a 1 (52980924450, uspoređena s 20261231T134916Z):** spojeno 80 GEM-ovih zapisa (75 po pravilu, 5 ručno), svi s općim imenom, nijedan OSM-ov; −138,8 MW (HU −86,7, AT −40,3, SI −6,3, XK −4,1, HR −1,4); 31 park bez snage dobio je GEM-ovu. Jedan manje od očekivanog: CSP2 SOLINPAR kod GEM-a je u gradnji, a park u OSM-u radi, pa ih pravilo s razlogom ne spaja. Ostali slojevi isti.

**Nalaz za 15 parkova (PR 2):**
- **OSM-ova je snaga točna (8):** Selnik (dvije po 200 kW, popis HROTE-a), Bátmonostor (607 kWp, Optimum Solar), Dány (498 kVA, 2108 panela, Energy Hungary), Oberwaltersdorf (500 kWp, Lightcraft), Liesing II (494 kWp, Wien Energie), Zwentendorf (oko 450 kW, općina), Untermühlbach (ORF: 15 GWh u 13 godina, što odgovara 1 MW), Bicske (jedna MVM-ova elektrana od najviše 0,5 MW).
- **Treba ispraviti (3):** Győrvár relation/13559199 → 1,0 MW i Öskü way/764465571 → 1,0 MW (po dvije elektrane od 0,5 MW, popis MVM Zöld Generáció); Baktakék way/1196368279 → 0,96 MW (tri elektrane po 480 kW, Pannonwatt; dvije su na većem obrisu od 2,5 ha, što je zaključeno iz površine).
- **Bez izvora (4), ostaje OSM-ova:** Somogyhatvan (upis s terena), Tiszasüly, Mezőhegyes (izvođač navodi jednu elektranu do 500 kW, ali ondje ih ima više) i Kiskunhalas (OSM navodi 2080 panela, što odgovara 0,5 MW).
- Usput: Csókakő way/764460593, Csorna way/764589214 i Kajárpéc way/806570356 (MVM, po 0,5 MW) te Szigetbecse way/1090305727 (200 kW u imenu) u OSM-u nemaju snagu, pa bi u PR-u 1 dobili GEM-ovih 1,0 do 1,3 MW.
- Pouka: mala snaga na velikoj površini nije dokaz greške; stariji parkovi imaju i 0,2 do 0,3 MW/ha.

**Izvan plana:** „Attila” (57 MW na 20 ha) i Kira u Királyegyházi (57,47 MWp, radi od 2024.), mjesto Iberdrolina Montalta, Reißeck II plus (45 MW, 2025.), točne granice ostalih zemalja.

## Plan: četiri elektrane na krivom mjestu ili izvan karte (31. 12. 2026.)

**Status: odobreno 31. 12. 2026.** Mijenja samo `overrides/conflation.yaml`; PR ide na main nakon spajanja #346 do #351.

**Nalaz**
- **„Attila” (HU):** 57 MW je zbroj triju Enlightovih parkova: Tuzsér, Nádasd i Kapuvár (index.hu, 19. 2. 2020.). Nádasd (14,7 MW) i Kapuvár (25 MW) već su na karti, pa se 39,5 MW broji dvaput. Na obrisu way/562599408 (20 ha) stoji samo Tuzsér: 17,5 MWp, 2019. (bnrg.eu, izvođač).
- **Kira (HU):** 57,47 MWp, radi od srpnja 2024. (energyglobal.com, 24. 7. 2026.). Dva obrisa kod Királyegyháze, way/1416954440 (42 ha) i way/1416954424 (32 ha), na snimkama Sentinel-2 građena su istodobno od rujna 2023. i gotova do srpnja 2024. Snaga po površini (0,78 MW/ha) odgovara. Karta ih ima bez imena i snage.
- **Lafargeov park (HU), 28,5 MW:** GEM L100000822758 stoji zasebno, a obris way/1416954429 uz cementaru (nastao između srpnja i listopada 2024.) nema snagu. Isti park; pušten 2025. Dio panela je u samoj cementari, izvan obrisa.
- **Reißeck II plus (AT):** 45 MW, dvije pumpne turbine, crpna, u podzemnoj strojarnici između Malog i Velikog Mühldorfskog jezera; službeno u radu od 2. 6. 2025. (ORF). Nema ga ni GEM ni OSM. Točan položaj strojarnice nije objavljen; dovodni tunel iz Malog jezera dug je oko 300 m (izvođač Östu-Stettin).
- **Montalto, Iberdrola (IT), 23 MW:** GEM-ova je točka unutar starog parka od 84 MW. Na snimkama je od kolovoza do prosinca 2021. na području od oko 9,6 km nastao samo pojas zapadno od njega: way/1313732000, way/1313731999 i way/1459073268 (ukupno 27 ha, 0,84 MW/ha). Iberdrola je radove dovršila u lipnju 2022. Mjesto je zaključeno iz snimaka; izvor ga ne navodi.

**Upisi**
1. `capacity` way/562599408: 17,5 MW, 2019., ime „Tuzsér Solar Park”.
2. `same` way/1416954440 ← way/1416954424; `capacity` 57,47 MW, 2024., ime „Kira Solar Park”.
3. `force` way/1416954429 – L100000822758; `capacity` godina 2025. (snaga ostaje 28,5).
4. `added` reisseck-ii-plus: `pumped_storage`, u radu, 45 MW, 2025., Verbund Hydro Power, [13.369, 46.921], `approximate: true`.
5. `force` way/1313732000 – L100001004204; `same` way/1313732000 ← way/1313731999 i way/1459073268. Snaga ostaje 23 MW.

**Odbačeno:** obrisati „Attilu” (park kod Tuzséra postoji); Kiru podijeliti na dva zapisa (izvor daje samo zbroj); Montalto ostaviti (dvije elektrane na istoj točki); Reißeck II plus pribrojiti Reißecku II (druga strojarnica i druga jezera).

**Očekivani učinak:** Mađarska +17,97 MW (−39,5 i +57,47) i dva zapisa manje; Austrija +45 MW i jedan zapis više; Italija ista snaga i tri zapisa manje; Hrvatska bez promjene.

**Rizici:** dalekovodi ni drugi slojevi nisu zahvaćeni; stare stranice spojenih zapisa moraju voditi na novi zapis; ako GEM ili OSM doda Reißeck II plus, izgradnja to javlja preko `maybeSameAs`.

**Provjera**
- `Overrides.load`, testovi pipelinea, `unusedOverrides` prazno;
- probna izgradnja bez objave i usporedba zapis po zapis s izgradnjom #351: samo gore navedeni zapisi; ostali slojevi isti.

- [x] odobrenje plana (31. 12.)
- [x] upisi i PR
- [ ] CI i probna izgradnja
- [ ] spajanje uz odobrenje, nakon #351
- [ ] provjera uživo nakon objave podataka

## Nalaz: 21 veliki sunčani park bez snage izvan Mađarske i Italije (31. 12. 2026.) - ODOBRENO 31. 12.

Obrisi od barem 10 ha bez snage u HR, BA, AL, AT, RS i XK; snimke Sentinel-2 iz kolovoza i rujna 2026. (za Mining, Parndorf i Dürnrohr nema snimke bez oblaka).

**Za upis:**

| Obris | Elektrana | MW | Stanje | Izvor |
|---|---|---|---|---|
| way/1389840561 (HR, 74,8 ha) | Dugobabe 19,9 + Torine 9,9 + Vidukin Gaj 19,9, zona Pometeno brdo | 49,7 | radi; godina ostaje 2025. iz OSM-a, jer HOPS daje samo mjesec ugovora (srpanj 2024.) | HOPS, popis priključenih OIE; ENCRO (mjesto) |
| way/1304745979 (BA, 35,4 ha) | Zvizdan, 2 km od sela Cerno; GEM ga ima 60 km dalje (28 MW) | 28,5 | radi, 2024. | hercegovina.info 237004; mjesto Cerno iz odluke Vlade FBiH |
| relation/20691291 + relation/5758892 (AT, 27,9 ha) | Traidersberg | 27,8 | radi, 2025. | windheimat.com |
| way/28282451 + way/28282452 (AT, 18,4 ha) | Dürnrohr; karta sada ima 17,1 na jednom polju | 23,5 | radi, 2024. | derinstallateur.at |
| way/1528713069 (BA, 134,5 ha) | Komanje brdo, isto što i GEM L100000806213:construction | 125 | u gradnji: priključni vod 14. 12. 2026. tek u postupku | hercegovina.info 267140 |
| way/1362823334 (XK, 125,2 ha) | Lindja, isto što i GEM L100001047044:planned | 105 | u gradnji od srpnja 2026.; na snimci nema panela; radovi otvoreni | kosovo.energy |
| way/1546596253 + way/1546596252 (AT, 70,9 ha) | Agri-PV St. Andrä | 81,2 | u gradnji | puespoek.at/projekt/st-andrae |

Pri spajanju Komanjeg brda paziti na `promises.yaml`, koji ga vodi pod GEM-ovom oznakom.

**Bez upisa dok se ne potvrdi:** Kucura (RS, 4 obrisa: po 9,99 MW, ali nema potvrde da radi), Parndorf (AT, 2 obrisa: Püspök 37,8 MWp ili EWS 17 MWp, mjesto nerazlučeno), Mining (AT: snaga cijele elektrane nije objavljena, samo EWS-ov dio od 4,2 MWp), Babindub (HR, 2 obrisa i treći od 9,9 ha), Međine kod Mostara (BA), tri obrisa kod Topoje (AL; Blue 2 ima 63 MWp, ali se ne zna koji je obris).

**Tijarica i Tarabnik (HOPS, po 19,8 MW):** na snimci od 17. 10. 2026. dva su parka. Sjeverni je na karti kao „Split-Dalmatia County solar project III” sa 16,3 MW i to je Tijarica (uz Bravice i Volodere), a južni, Tarabnik (uz Volodere i Pervane), nedostaje.

**Pristup:** samo upisi u `overrides/conflation.yaml` (3 `force`, 3 `same`, 8 `capacity`, 1 `added`), bez promjene koda. Odbačeno: procjena snage iz površine; tri zasebna zapisa na Pometenom brdu, jer granice među njima nisu objavljene.
**Rizici:** Zvizdan i St. Andrä prepoznati su po mjestu i površini, a ne po koordinatama iz izvora. `promises.yaml` vodi Stolac pod GEM-ovom oznakom; ona ostaje u porijeklu spojenog zapisa, pa se projekt i dalje nalazi.
**Provjera:** testovi i probna izgradnja bez objave prema izgradnji #352. Očekivano: HR +73,0 MW i jedan zapis više; BA dva zapisa manje, Zvizdan +0,5 MW; XK jedan zapis manje; AT tri zapisa manje, Traidersberg +27,8 i Dürnrohr +6,4 MW, St. Andrä u gradnji; Komanje brdo ostaje u „Obećano i izgrađeno”; `unusedOverrides` prazno.

- [x] upisi
- [x] PR; probna izgradnja bez objave u tijeku
- [ ] spajanje nakon #352 (čeka odobrenje)

**Za kasnije:** HOPS vodi i SE Drava 12,4, Izlazak 1 9,9 i Izlazak 2 7,6 MW; usporediti s kartom.

## Hrvatske vjetroelektrane prema HOPS-u (31. 12. 2026.) - U RADU

**Izvori:** HOPS, izvještaj o proizvodnji vjetroelektrana za rujan 2026. (32 elektrane, 1314,15 MW instalirano, sve u redovnom pogonu): https://www.hops.hr/page-file/ZGpOvQLMS4gPJBKC0Ajb81/izvjestaji-o-proizvodnji-ve-u-rh/HOPS%20-%20Mjese%C4%8Dni%20izvje%C5%A1taj%20o%20proizvodnji%20VE%20u%20HR%20za%20Rujan%202026.pdf ; izvješće o sigurnosti opskrbe za 2025., prilog 1. Položaji: vjetroagregati u OpenStreetMapu. Karta (izgradnja #352) ima 1146,2 MW vjetra.

| Elektrana | Karta | HOPS, instalirano | Ispravak |
|---|---|---|---|
| Visoka Zelovo | GEM „Visoka”, planirana, 56 | 56, od 2026. | radi; 8 vjetroagregata kod [16.602, 43.679], 3,5 km dalje |
| Bruvno | nema | 45, od 2025. | dodati; 10 vjetroagregata kod [15.909, 44.413] |
| Mazin 2 | nema | 21, od 2025. | dodati; 7 vjetroagregata kod [15.861, 44.412] |
| Zadar 2P i 3P | 111, oko 40 km zapadnije | 125 | snaga i mjesto; uz ZD2 i ZD3 kod [15.72, 44.10] i [15.78, 44.06] |
| Krš-Pađene | 130 | 144 | snaga |
| Zadar 6 i 6P | 44 | 53,4 | snaga |
| Pometeno brdo | 15 | 20 | snaga |
| Korlat | 58 (snaga priključka) | 63 | snaga |
| Boraja II | 45 (snaga priključka) | 50 | snaga |
| Ljubač i Ljubač II | 30 | 21,6 + 10,8 | 32,4 |
| Ravne, Pag (way/1379382289) | bez imena i snage | 5,95, od 2005. | ime, snaga, godina |
| „Sibenik-Knin” (GEM, približan položaj) | 14 | nema je | ukloniti: svih devet u županiji već je na karti |
| Ponikve (way/1376985310), Rudine (way/1376986134) | drugi obris bez podataka | po jedna elektrana | spojiti |

Zbroj nakon ispravaka: 1314,95 MW (razlika od 0,8 MW je GEM-ovo zaokruživanje).

**Hidroelektrane i termoelektrane:** slažu se do nekoliko MW, osim ovih za provjeru: TE-TO Zagreb (karta 420, HOPS zbroj blokova 526,5, priključak 459, raspoloživo 410), EL-TO Zagreb (227,8 prema 242, raspoloživo 198), HE Zakučac (576 prema 590, raspoloživo 538).
**Sunčane:** SE Drava (12,4 MW priključka, 15,1 MWp, uz Drava International) vjerojatno je zapis od 13 MW kod Osijeka i susjedni obris way/1237326845; SE Izlazak 1 i 2 (9,9 i 7,6 MW) nisu pronađene.

**Odluka (31. 12. 2026.): plan i PR s ispravcima vjetroelektrana.**

**Pristup.** Snage, godine, stanja i imena idu u `capacity`; Ponikve u `force`, Rudine u `same`, „Sibenik-Knin” u `closed`, Bruvno u `added`. Pravilo `capacity` dobiva `location` i `osm` (objekt iz kojeg je položaj pročitan): elektrana zadržava svoj id i adresu stranice, a OpenStreetMap ulazi među izvore.

**Razmotreno.** `closed` i `added` za Zelovo i Zadar 2P i 3P ne trebaju nov kod, ali stranice tih elektrana dobile bi nove adrese, a stare bi vraćale 404.

**Dopuna nalaza.** GEM-ov planirani „Mazin Gračac” (50 MW, vlasnik Professio Energia) je Mazin 2, pa se ispravlja taj zapis i ne dodaje novi. Godina je HOPS-ova („u redovnom pogonu od”); investitor za Mazin 2 navodi 2024.

**Datoteke.** `conflate.py`, `test_conflate.py`, `README.md`, `overrides/conflation.yaml`.

**Rizici.** Ako GEM promijeni stanje zapisa, id se mijenja i ispravak se više ne primjenjuje; to se vidi u `unusedOverrides`. HOPS objavljuje snagu po elektrani, a ne po fazi.

**Provjera.** Probna izgradnja prema onoj za #353: hrvatski vjetar u pogonu 1314,95 MW (+168,75), hrvatskih zapisa dva manje (+1 Bruvno, -1 Sibenik-Knin, -2 dvojnika), planiranih 106 MW manje, `unusedOverrides` prazan, druge zemlje i slojevi isti.

- [x] kod i testovi
- [x] upisi
- [ ] probna izgradnja
- [ ] spajanje (nakon #353, uz odobrenje)

## Nalaz: TE-TO Zagreb, EL-TO Zagreb i HE Zakučac (31. 12. 2026.) - UPISANO

**Odluka (31. 12. 2026.):** TE-TO Zagreb na 440 MW ide u #354. Očekivano u probnoj izgradnji: još +20 MW za Hrvatsku.

| Elektrana | Karta | Vlasnik (HEP) | Zaključak |
|---|---|---|---|
| TE-TO Zagreb (way/33848854) | 420 (GEM: C 120, K 200, L 100) | C 120, K 208, L 112 = 440 | upisati 440 |
| EL-TO Zagreb (way/181670980) | 227,8 (GEM: B 30, H i J 47,8, L 150) | B 30, H i J 2 × 25, L 2 × 57 + 36,8 = 230,8 | bez ispravka; razlika je zaokruživanje, blok A (12 MW) više nije na popisu |
| HE Zakučac (way/497448560) | 576 | 4 × 144 = 576 | bez ispravka |

Izvori: HEP, Informacije za javnost, TE-TO Zagreb 2026.: https://www.hep.hr/proizvodnja/UserDocsImages/dokumenti/Sustav_upravljanja_sigurnoscu/2026/HEP_Informacije_za_javnost_TE_TO%20Zagreb.pdf ; EL-TO Zagreb 2025.: https://www.hep.hr/proizvodnja/UserDocsImages/dokumenti/Sustav_upravljanja_sigurnoscu/informacije_za_javnost/2025/HEP_Informacije_za_javnost_SUS_EL_TO_Zagreb.pdf ; HE Zakučac: https://www.hep.hr/proizvodnja/hidroelektrane-1528/pp-he-jug/he-zakucac/1555

HOPS-ov zbroj za TE-TO (526,5 MW) nije objašnjen: ni priključak (459) ni raspoloživa snaga (410) ne idu do njega, pa vrijedi vlasnikov podatak po blokovima.

## Nalaz: elektrane u BiH prema službenim popisima (31. 12. 2026.) - PLAN ODOBREN, PR

**Izvori:** DERK, izvještaj za 2025., prilog A: http://www.derk.ba/DocumentsPDFs/Osnovni-podaci-o-EE-sistemu-BiH-en.pdf ; NOSBiH, Indikativni plan razvoja proizvodnje 2027-2036 (travanj 2026.): https://www.derk.ba/DocumentsPDFs/Indikativni-plan-razvoja-proizvodnje-2027-2036.pdf ; snimke Sentinel-2 od 29. 7. 2026. Karta: izgradnja #353.

| Elektrana | Karta | Službeno | Ispravak |
|---|---|---|---|
| VE Baljci, faza I (Šujica) | nema | 48 MW, privremeni pogon od početka 2026. | dodati; 16 mjesta oko [17.217, 43.850], koordinate iz studije Vjetropark Baljci slažu se sa snimkom |
| VE Oštrc (Posušje) | nema | 28,8 MW (6 × 4,8), 2025. | dodati; greben oko [17.308, 43.546], točno mjesto očitati pri upisu |
| Polog kod Mostara (way/1443785291) | bez snage i imena | Plavo sunce 1 i 2 (40) i Polog 1-8 (7,99) od 2025., Liwno 1-6 (27,6) od 2026. = 75,6 MW | jedan zapis; na snimci su dva susjedna polja |
| HE Jajce I | 48 | 2 × 30 = 60 | snaga; isto navodi vlasnik |
| HE Rama | 160 | 80 + 90 = 170 | snaga; vlasnikova stranica navodi i 160 i 180 |
| HE Trebinje I | 168 | 2 × 54 + 63 = 171 | **ništa**: vlasnik navodi 2 × 54 + 60 = 168, što već imamo |
| VE Hrgud (planirana) | 48 | 10 × 6 = 60 | snaga |

Vjetar u pogonu: 244 → 320,8 MW; službeno 272,4 na kraju 2025. i 48 iz 2026. = 320,4.

**Bez ispravka:** termoelektrane (za Tuzlu DERK 615, NOSBiH 623, vlasnik 640 za blokove 4 do 6), ostale hidroelektrane, Čapljina (DERK 420, NOSBiH i GEM 440). Sunčane Petnjik 45, Bileća 60, Hodovo i Stolac 156,5 i Deling Invest 37 MW na karti su snaga panela; službeno je snaga prema mreži 29,9, 55, 104,5 i 29,75.

**Nerazjašnjeno:** pet vjetroagregata kod [18.083, 43.235] (OSM node/12895373690 do 94) vidi se i na snimci, ali ih službeni popisi nemaju; Komanje brdo (priključak planiran 2026.) i Deling Invest 2: nema potvrde da rade.

### Plan (odobren 31. 12. 2026.: „pripremi plan i PR za BiH”)

- **Cilj:** snaga i popis elektrana u BiH u skladu sa službenim popisima, bez promjene koda.
- **Pristup:** šest unosa u `overrides/conflation.yaml`: četiri u `capacity` (Jajce I 60, Rama 170, Hrgud 60, Polog 75,6 s imenom) i dva u `added` (`ve-ostrc` 28,8, `ve-baljci` 48).
- **Razmotreno:** tri zapisa za Polog umjesto jednoga; odbačeno jer granice među njima nisu objavljene. Trebinje I na 171; odbačeno jer vlasnik navodi 168.
- **Rizik:** GEM ili OpenStreetMap kasnije dodaju Oštrc ili Baljke. Tada ih provjera dvojnika prijavi u `maybeSameAs`. Rad Baljaka potvrđuje samo NOSBiH.
- **Provjera:** ruff, mypy i testovi; probna izgradnja bez objave prema onoj iz #354 (53010895415). Očekivano: BiH +2 zapisa i u pogonu +174,4 MW (vjetar +76,8, sunce +75,6, voda +22), planirano +12 MW, `unusedOverrides` prazan, druge zemlje i slojevi isti.
- **Redoslijed:** složeno na #354; spajanje nakon njega, uz odobrenje.
