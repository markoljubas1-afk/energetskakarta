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
  - Nakon objave povijesti nađena je i albanska rupa: 14. 9. 2026. nema nijedne cijene, pa se preskače i rujan za Albaniju.
- [x] **Objava povijesti cijena.** Ručni `energy-daily` s `price_months` = 27 (od 10. 2024.), uz zasebno odobrenje (dobiveno 31. 12., posao 52936543792; provjereno uživo, HR i EN: svih devet zemalja ima 27 mjeseci i lanjski prosinac). Nakon spajanja PR-a 2 dnevni posao ionako sam počinje objavljivati zadnja dva mjeseca za sve zone, pa spajanje znači i pristanak na to.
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
- [ ] država objekata uz hrvatsku granicu prema granicama iz OSM-a: vidi plan „država objekata uz hrvatsku granicu” na dnu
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

---

## Plan: država objekata uz hrvatsku granicu (2026-12-31, PR 1 odobren 31. 12.)

**Problem:** državu objekta određuju državne granice iz Natural Eartha, koje su uz Hrvatsku mjestimice pomaknute i do 2,8 km. Točne granice Hrvatske (županije iz OSM-a, `geo/croatian_counties.geojson`) već su u repozitoriju, ali služe samo stranicama županija.

**Izmjereno 31. 12.** na probnoj izgradnji 20261230T215432Z (#343):

| Objekti | Sada HR, a stoje vani | Sada vani, a stoje u HR |
|---|---|---|
| elektrane | 5 (HU 3, SI 2) | 0 (HE Dubrovnik B namjerno je BA) |
| trafostanice | 0 | 11 (BA 6, SI 5), među njima TS Straža 110 kV i EVP Ličko Dugo Polje |
| punionice | 2 (Središče ob Dravi i jedna bez imena) | 2 (Metković i jedna bez imena) |
| bušotine | 0 | 5 (HU) |
| distribucijske trafostanice | 3 (SI 2, HU 1) | 3 (BA 2, RS 1) |

Svih pet elektrana su sunčane i **nemaju upisanu snagu**: zbroj megavata ne mijenja se ni u jednoj zemlji, samo broj elektrana. Stranice županija ne griješe, jer te elektrane već izostavljaju (`outside`), ali im nedostaju trafostanice i punionice iz desnog stupca.

### PR 1: točke
1. `CountryIndex.country_of_point` (`geo/countries.py`), samo kad je točka u nekom poligonu Natural Eartha:
   - unutar točnih granica Hrvatske → HR;
   - Natural Earth kaže HR, a točka je izvan njih → najbliža susjedna zemlja;
   - inače kao dosad. Točka na moru ili obali izvan svih poligona ide postojećim putem, pa se platforme ne pomiču.
2. Točne granice daje postojeći `counties.croatian_counties()`, spojen u jedan lik i predan pri `load_index`; nema novog preuzimanja ni nove datoteke.
3. Udaljenosti (`distance_km`), dalekovodi, plinovodi i nacrtana granica ostaju na Natural Earthu. Prag od 1,5 km za GEM izmjeren je na njemu, pa se ne dira.

**Očekivano:** elektrane u HR 229 → 224, HU +3, SI +2, bez promjene megavata; ostalo prema tablici; `outside` u `counties.json` prazan; dalekovodi, plinovodi, oznake interkonektora i obrisi jednaki.

**Provjera:** testovi (točka u svakom od četiri slučaja, more, HE Dubrovnik B ostaje BA); ruff, mypy, pytest; probna izgradnja bez objave i usporedba s prethodnom, zapis po zapis. Prije koda: pet objekata manje od 100 m od granice (četiri trafostanice, među njima TS Straža, i jedna punionica) usporediti s nepojednostavnjenom granicom iz OSM-a, jer je naša pojednostavnjena na oko 50 m.

**Rizici**
- Granica s Srbijom na Dunavu je sporna. OSM bilježi stanje na terenu, a mi ga već koristimo za županije. U PR-u 1 mijenja se samo jedna distribucijska trafostanica (RS → HR); navesti je u opisu PR-a da je vlasnik vidi.
- Nacrtana granica ostaje gruba, pa ispravljen objekt može stajati s „krive” strane naše crte.
- Mijenja se broj elektrana, pa spajanje tek nakon provjere izgradnje 4. 1., koja očekuje 229.

**Datoteke:** `pipeline/src/energymap/geo/countries.py`, `build.py`, testovi; `tasks/`.

### PR 2: dalekovodi (2026-12-31, odobren 31. 12.; nastavlja se na PR 1)

**Problem:** interkonektorom se danas smatra svaki komad voda koji barem 500 m prolazi kroz dvije zemlje. To griješi na tri načina:
- vod je u OSM-u podijeljen na samoj granici, pa je svaki komad „domaći” (400 kV Žerjavinec prema Mađarskoj, 220 kV Pehlin prema Sloveniji);
- gruba granica prikazuje da domaći vod zalazi u susjednu zemlju;
- vod prolazi kroz kut druge zemlje i vraća se (110 kV kroz Neum), a ne spaja dvije zemlje.

**Novo pravilo**
1. `countries` ostaje popis zemalja kroz koje vod prolazi (najmanje 500 m). Uz Hrvatsku se računa prema točnim granicama; na kopnu se mijenja samo međa, a more i obala ostaju kakvi jesu.
2. Interkonektor je vod koji prolazi kroz barem dvije zemlje **i čiji su krajevi u različitim zemljama**.
3. Ako se dva voda od 110 kV naviše spajaju u istoj krajnjoj točki, najviše 500 m od granice, a svaki je u drugoj zemlji, oba su interkonektori i svaki dobiva i drugu zemlju u `countries`.

**Izmjereno** na izgradnji 20261231T105716Z, vodovi u radu od 110 kV naviše (broje se komadi iz OSM-a, ne cijeli vodovi):

| | danas | po novom | dobiva | gubi |
|---|---|---|---|---|
| s Hrvatskom | 35 | 46 | 17 | 7 |
| svih deset zemalja | 142 | 159 | 40 | 23 |

- **Dobiva, uz Hrvatsku:** šest komada od 400 kV (`89823799`, `1074821540`, `333128594` HU; `378140319` SI; `96700752` RS; `659990679` BA), pet od 220 kV (`105899469`, `130796263`, `113972959` SI; `336065021`, `793076723` BA) i šest od 110 kV (`113701001`, `1160271390` HU; `171149510` RS; `185369971`, `185371348`, `185426184` BA).
- **Gubi, uz Hrvatsku:** sve 110 kV: `137059293`, `159594273`, `273477749` (SI), `178536219`, `180876641`, `336064322` (BA) zbog grube granice, te `180692206` kroz Neum.
- 400 kV vod Slovenija – Mađarska (`1046702318`) prema točnim granicama prolazi i 1,3 km kroz Hrvatsku. Ostaje interkonektor, a u popisu zemalja dobiva i Hrvatsku.
- Duljine po zemljama (110 kV naviše) mijenjaju se: HR oko +25 km, BA −21, SI −12, RS +6, HU +2. Na Dunavu dva voda prelaze po oko 6 km iz HR u RS; granica je ondje sporna, a slijedimo OSM.
- Prag od 500 m za spoj: s točnim granicama su svi spojevi hrvatskih vodova na samoj granici unutar 240 m, a s 1000 m Hrvatska ne dobiva nijedan više.

**Kod:** `geo/countries.py` (hrvatska međa i za vodove, udaljenosti i dalje po Natural Earthu, jer je na njima izmjeren prag za GEM), pravilo spoja u novom `interconnectors.py`, pozvano iz `build.py` nakon spajanja svih isječaka (dva komada mogu doći iz različitih), `schema.py` (interkonektor traži barem dvije zemlje, ali dvije zemlje više ne znače interkonektor), `osm/extract.py`, `products.py`, testovi.

**Provjera:** testovi za sva tri slučaja, spoj izvan 500 m, spoj manjih napona i podmorski kabel (Italija – Crna Gora ostaje); probna izgradnja bez objave i popis svih vodova koji mijenjaju oznaku, uspoređen s gornjim; ukupna duljina vodova jednaka; stranice zemalja i vođena priča „Prijelazi” pregledane na slikama.

**Rizici i ograničenja**
- Na ostalim granicama ostaju grube granice, pa ondje spoj dalje od 500 m može ostati neoznačen: s pragom od 3 km bilo bi još oko 50 oznaka, ali ne znamo koje su točne.
- Vodovi prema zemljama izvan karte ponekad u podacima završavaju na granici (23 kraja, najviše prema Njemačkoj): bez nastavka nemaju oznaku ni danas.
- Vod sastavljen od više komada ima oznaku samo na komadima uz granicu, kao i danas.
- Plinovodi nemaju oznaku interkonektora, ali njihove zemlje računa isti kod: uz Hrvatsku se promijenilo deset dionica. Devet je točno ili ostaje unutar praga od 500 m, a Virje–Lendava je dobila Mađarsku umjesto Slovenije.
- Tromeđe: zemljište koje po točnoj granici nije hrvatsko, a dira dva susjeda (tri komada: Mura, Baranja, Sava), dijeli se prema bližem susjedu, u kvadratićima od oko 200 m. Prije je cijeli komad išao jednome. Od 37 točaka provjerenih u OSM-u krivo je bilo 19, sada 9; ostatak traži točne granice susjeda.

**Razmotreno**
- zamijeniti granice Hrvatske u cijelom indeksu odjednom: odbačeno, jer bi pokvarilo oznake interkonektora i pomaknulo pragove za GEM;
- točne granice za svih deset zemalja: iste greške vjerojatno postoje i drugdje (unutar oko 1 km od ostalih granica je 56 elektrana, 106 trafostanica i 102 punionice), ali koliko ih je pogrešno ne zna se bez novih granica. Zaseban korak ako se PR 1 pokaže dobrim;
- ručni popis iznimaka: odbačeno, jer ne hvata nove objekte.

- [x] odobrenje plana za PR 1 (31. 12.)
- [x] provjera šest objekata uz samu granicu (pet trafostanica i punionica): prema nepojednostavnjenoj granici iz OSM-a svi su u Hrvatskoj
- [x] PR 1: kod i testovi; pravilo isprobano na svim točkama izgradnje 20261230T215432Z, rezultat jednak tablici
- [x] PR 1: probna izgradnja bez objave (52949406151): samo objekti iz tablice promijenili su državu, HR 229 → 224 elektrane i jednakih 5398,29 MW, `outside` prazan, obrisi, dalekovodi i plinovodi bez promjene države
- [ ] spajanje uz odobrenje, nakon provjere izgradnje 4. 1.
- [x] PR 2: istraženo i plan dopunjen (31. 12.)
- [x] odobrenje plana za PR 2 (31. 12.)
- [x] PR 2: kod i testovi; na vodovima izgradnje 20261231T105716Z daje točno gornje brojke
- [x] PR 2: probna izgradnja bez objave (52958359806): vodovi točno prema tablici, duljine kako je izmjereno, slike uz granicu pregledane
- [x] PR 2: ispravak na tromeđama (31. 12.); od 93 voda i plinovoda na tim mjestima mijenja se samo Virje–Lendava (`1057919608`), na SI
- [ ] PR 2: CI i nova probna izgradnja; spajanje odobreno 31. 12., nakon PR-a 1 i provjere izgradnje 4. 1.
