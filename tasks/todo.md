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
- [ ] **Od 29. 12.:** uklanjanje `air/now.json`, uz odobrenje vlasnika (web ga više ne čita; plan-4, „Satna datoteka zraka”, PR C)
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
