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
- [ ] **1. 1. 2027.:** instalirana snaga prelazi na 2027. (HR, HU, AT): `/zemlja/hr/` ispod sažetka
- [ ] **3. 1.:** `capacity-monthly` (Italija 2027., Austrija plin; #249, #250) i EMODnet
- [ ] **Od 4. 1.:** gradovi kad se JRC vrati; zadržani podaci vrijede do 19. 2. 2027. (#240)

### Kod, bez odluke vlasnika
- [ ] potvrda dana bez izvora: `series-survey` zemlju po zemlju; run 51856181212 prekinut je nakon sat vremena (plan-4, „Dani kojima nedostaju izvori”)
- [ ] geotermalne elektrane u sloju elektrana: Velika 1 (stoji od 2023.) i Draškovec (nikad izgrađen) vode se kao „u pogonu”, suprotno popisu u
      `overrides/geothermal.yaml`; „Termovalorizzatore TSN” u Italiji vodi se kao geotermalna (nađeno 27. 12., izgradnja 20261223T193440Z)
- [ ] snage bez pouzdanog podatka: Szügy, Reißeck-Kreuzeck, Innerfragant, Nádasd, Acquoria/Arci, Oroszlány biomasa, Montalto di Castro
      (plan-4, „Dvojnici na udaljenim mjestima”)
- [ ] nadogradnje paketa weba: PR #297 (14 paketa, zamijenio #187), nakon provjere 28. 12.
- [ ] praćenje `live-hourly`: javlja li ENTSO-E greške 599; po potrebi `WORKERS` s 4 na 2 ili 3 (#231, #233)

### Čeka odluku vlasnika
- [ ] tokovi uživo uključeni pri prvom posjetu (danas isključeni)
- [ ] dodatni jezici; manje fontova (oko 40 kB, uz vidljivu promjenu); sloj rizika od poplava; brojač snage u vremeplovu
- [ ] vođena priča o geotermalnoj energiji na karti (ostatak stavke 9, plan-4): u izradi, plan na dnu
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
- **Stare engleske poveznice** zadržavaju sliku i mjesto (#291). **Četiri geotermalna projekta** imaju opis (#292), a popis i mjesta koja već rade: Zagreb, Bošnjaci, Sveta Nedelja i Bizovac. **#118 i #202** zatvoreni bez spajanja.
- **Četiri vjetroelektrane iz EMODneta** koje naša karta nema (istraženo 25. 12.): nema se što dodati.

## Vođena priča o geotermalnoj energiji — ODOBRENO 2026-12-27 (vlasnik: „da, odobren plan, kreni s kodom za vođenu priču”)

**Cilj:** osma vođena priča, „Toplina ispod nas”: u šest koraka pokazuje gdje je tlo toplo, zašto Italija ima struju iz Zemlje, što je bilo s hrvatskom
elektranom, gdje se toplina već koristi i što se planira. Zatvara zadnji dio stavke 9 iz pregleda geotermalne stranice (plan-4).

**Podaci:** sve je već objavljeno: sloj `geothermal` (`geothermal/current.json`, 23 lokacije u Hrvatskoj i toplinski tok iz IHFC-a), geotermalne elektrane izvan
Hrvatske iz karte i `eurostat/geothermal.json`. Bez novog izvora, pipelinea i objave podataka.

**Koraci (svi pale samo sloj `geothermal`; tekst na engleskom piše se uz kod)**

| # | Pogled | Naslov | Tekst |
|---|---|---|---|
| 1 | regija | Toplina ispod nas | Boja tla pokazuje koliko topline stiže iz dubine: što je crvenija, to je više. Procjena je iz mjerenja u bušotinama i služi za orijentaciju; gdje mjerenja nema, nema ni boje. |
| 2 | Hrvatska | Topli sjever, hladnija obala | Na sjeveru i istoku Hrvatske toplinski tok je uglavnom iznad 80 mW/m², a uz obalu uglavnom ispod 50. Zato su sve lokacije na karti u panonskom dijelu zemlje. |
| 3 | Toskana | Struja iz Zemlje | U Toskani je toplinski tok među najvišima na karti i ondje su talijanske geotermalne elektrane. Italija je 2024. iz njih dobila oko 5.700 GWh struje, a nijedna druga zemlja na karti ni približno toliko. |
| 4 | Velika Ciglena | Elektrana koja je stala | Velika 1 kraj Bjelovara počela je raditi krajem 2018. i 2020. dala 93,7 GWh. Od 20. svibnja 2023. ne radi, pa je u 2024. hrvatska geotermalna struja bila nula. |
| 5 | Topusko do Bošnjaka | Toplina se već koristi | Bez elektrane se topla voda može koristiti izravno. U Topuskom i Bizovcu grije toplice i zgrade, u Zagrebu bazene i dvorane, a u Svetoj Nedelji i Bošnjacima staklenike. |
| 6 | Podravina i Slavonija | Što se planira | Svjetliji krugovi su projekti i istraživanja. Nove elektrane planiraju se kod Legrada, Slatine, Malog Bukovca i Babine Grede. Klik na krug otvara karticu s fazom i izvorima. |

**Pristup**
- [x] ključ `geotermalna` u `stories/keys.ts`, priča u `stories/stories.ts`; kartice ispod karte sklopljene (`cards: "folded"`) u svim koracima
- [x] imena mjesta na karti u koracima 4, 5 i 6. Današnje oznake priče su **crvene i pulsiraju, jer znače kvar**, pa ovdje ne odgovaraju. `StoryMark` dobiva
      `kind?: "place"`: samo natpis uz krug koji sloj već crta, bez crvene točke i prstena. Pogled ih drži na ekranu kao i dosad (`marksInView`).
- [x] ikona (`StoryPicker.tsx`, `seo/learnPages.ts`) i „Osam kratkih obilazaka karte” (EN „Eight…”). Izbornik, broj na gumbu i popis na Edukaciji čitaju
      popis priča sami.
- [x] poveznica „Vođena priča: toplina ispod nas” na `/geotermalna-energija/` i `/en/geothermal-energy/`, uz poveznicu na sloj
- [x] **čuvar zastarjelog teksta:** test čita `overrides/geothermal.yaml` i pada ako se status bilo koje lokacije koju priča imenuje promijeni (Velika 1
      `stopped`, pet toplinskih `operating`, četiri projekta `project`). Tko promijeni status, mora popraviti i priču.
- [ ] CI, spajanje i provjera uživo

**Što se pri kodiranju promijenilo**
- Tekst u `stories.ts` je mjerodavan; tablica gore je nacrt. Koraci 1 i 6 više ne opisuju „crvenije” i „svjetlije” krugove, jer u tamnoj temi boje nisu takve,
  nego upućuju na legendu. Zadnji korak upućuje na stranicu, jer kartice ispod karte na mobitelu nisu dostupne dok priča traje.
- Blizu položena mjesta dijele natpis: „Sveta Nedelja i Zagreb”, „Mali Bukovec i Legrad”.
- `web.yml` se za PR pokreće i na `overrides/geothermal.yaml`: inače čuvar ne bi radio baš u PR-u koji mijenja samo tu datoteku.
- Poveznica stoji u uvodu stranice, a ne na dnu uz izvore, gdje je nitko ne bi našao.
- Potvrđeno: Velika 1 puštena je u prosincu 2018. (Turboden 13. 12., Balkan Green Energy News 21. 12.). Elektrane u Italiji su sve u Toskani osim
  „Termovalorizzatore TSN” (Trentino), koja je po imenu spalionica otpada, a u kartu je ušla kao geotermalna.

**Prije pisanja teksta provjereno:** „krajem 2018.” prema izvorima u `overrides/geothermal.yaml` (Eurostat za 2018. ima 2 GWh) i da su sve elektrane u Italiji
koje karta crta u koraku 3 doista u Toskani. Što se ne potvrdi, ne ulazi u tekst.

**Razmotreno i odbačeno**
- brojke koje se u tekst same upisuju iz podataka: priče imaju stalan tekst, a brojke ovdje nose godinu, pa ne zastarijevaju; Eurostat ih ipak može
  naknadno ispraviti, pa se 93,7 i 5.700 GWh provjere uz svaku godišnju objavu
- postojeće crvene oznake: radile bi bez izmjene, ali bi pogon koji radi izgledao kao kvar
- otvaranje kartice lokacije iz koraka: odabrana lokacija nije u adresi, isto kao grad u priči o zraku
- grafikon u kartici priče: već postoji na stranici i na slici za dijeljenje

**Rizici**
- zastarjeli status (Velika 1 može ponovno krenuti): čuvar iznad
- toplinski tok je procjena na mreži od 0,1°, pa tekst govori „uglavnom” i ne obećava da se negdje isplati bušiti
- na mobitelu kartica priče zauzima dio karte, a pet imena u koraku 5 leži blizu (Zagreb i Sveta Nedelja, 13 km): pregled na 390 px; ako se preklapaju, jedan natpis

**Zahvaćeno:** `web/src/stories/{keys,stories,marks}.ts` i testovi, `web/src/map/layers.ts`, `web/src/map/MapView.tsx`, `web/src/panels/StoryPicker.tsx`,
`web/src/seo/{learnPages,geothermal}.ts`, `web/src/i18n/{hr,en}.ts`, `web/e2e/story.spec.ts`.

**Provjera:** jedinični testovi (koraci, oba jezika, čuvar statusa, oznaka mjesta bez crvene i prstena, stare priče bez promjene); e2e: priča pali sloj i na
kraju vraća kartu; `tsc`, eslint, prettier; svih šest koraka pregledano okom na 390 i 1366 px u obje teme, s axe-coreom.

**Izvan opsega:** priče o drugim izvorima i nove lokacije u sloju.
