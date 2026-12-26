# Plan: Energetska karta Hrvatske i susjednih zemalja

Ovdje su samo otvorene stavke i planovi u tijeku. Dovršeni planovi preneseni su doslovno u `tasks/arhiva/`; kad kod ili test spominje odjeljak
„tasks/todo.md, …” kojeg ovdje nema, traži se ondje (`grep -rn "Faza Z" tasks/arhiva`).

| Datoteka | Sadržaj |
|---|---|
| `arhiva/plan-1.md` | cilj, arhitektura, izvori, model podataka, dizajn, Faze 0–42 (do 18. 11.) |
| `arhiva/plan-2.md` | Faza 43 do provjere stanja 7. 12. |
| `arhiva/plan-3.md` | Albanija i Kosovo, geotermalna energija, EU projekti, Faza V, zrak (7. do 20. 12.) |
| `arhiva/plan-4.md` | slike za dijeljenje, usporedbe, točnost podataka, dvojnici, novi izgled (20. do 25. 12.) |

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
- [ ] snage bez pouzdanog podatka: Szügy, Reißeck-Kreuzeck, Innerfragant, Nádasd, Acquoria/Arci, Oroszlány biomasa, Montalto di Castro
      (plan-4, „Dvojnici na udaljenim mjestima”)
- [ ] nadogradnje paketa weba: PR #187 (12 paketa), nakon provjere 28. 12.
- [ ] praćenje `live-hourly`: javlja li ENTSO-E greške 599; po potrebi `WORKERS` s 4 na 2 ili 3 (#231, #233)

### Čeka odluku vlasnika
- [ ] tokovi uživo uključeni pri prvom posjetu (danas isključeni)
- [ ] dodatni jezici; manje fontova (oko 40 kB, uz vidljivu promjenu); sloj rizika od poplava; brojač snage u vremeplovu
- [ ] vođena priča o geotermalnoj energiji na karti (ostatak stavke 9, plan-4)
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

## Popravci nakon završnog pregleda osam cjelina — PLAN 2026-12-26 (vlasnik: „da, napiši plan i kreni s kodom za prvi PR”)

**Cilj:** ispraviti što je pregled svih osam cjelina uživo (HR i EN, 390 i 1366 px, obje teme, axe-core 4.14) pokazao kao netočno, neujednačeno ili
nepristupačno (PR 1), a zatim skratiti ponavljanja (PR 2). Izmjereno: bez grešaka u konzoli i bočnog pomicanja, 73 do 165 KB, glavni sadržaj 1 do 2 s na
sporijoj mobilnoj vezi.

### PR 1 — točnost, pristupačnost, ujednačenost
- [x] `web.yml`: i `air-update` i `energy-daily` pokreću izgradnju stranica. Trake na Zraku i brojke o proizvodnji inače kasne do prve druge objave.
- [x] slika godine: ukloniti prag od 35 % i njegovu rečenicu. Provjereno na podacima od 26. 12.: 75 dana je povučeno, po zemlji i godini točno kao na
      odobrenom popisu; u 2025. prag bi zahvatio još samo Kosovo, koje sliku nema.
- [x] Proizvodnja: godina koja traje označava se „godina još traje”, a ne „platforma nije prijavila sve dane”
- [x] Edukacija: hrvatska imena elektrana u popisu deset najvećih (`plantName`, kao na ostalim stranicama)
- [x] Zelena tranzicija: snaga obnovljivih danas je zbroj svih elektrana u pogonu, isti kao u tablici „Što se gradi i planira”; tablica po godinama kaže
      zašto joj je zadnji redak manji
- [x] Uvoz i izvoz: pločica za struju pokazuje zadnji cijeli mjesec tokova; Eurostatova godina samo gdje mjesečnih tokova nema
- [x] kontrast ispod 4,5: označena stavka izbornika, istaknuti redak u tamnoj temi, zelena oznaka promjene
- [x] Usporedbe: dvije tablice s istim imenom za čitač zaslona dobivaju ime svog odjeljka
- [x] odjeljak o izvorima svugdje „Izvori i metoda” (EN „Sources and method”)
- [x] Cijene: uvijek dvije decimale; „Italija (sjever)” umjesto stupca s oznakom zone; kraći naslov i putanja
- [x] engleski postoci bez razmaka; u dvoboju na stranici bez redaka u kojima bi na obje strane pisalo 0,0 %
- [x] CI, pregled probne objave, spajanje (#288, 26. 12.)

### PR 2 — kraće (kod nakon PR-a 1)
- [x] Izvještaji: uvod i sažetak ne ponavljaju udio koji je već u naslovu i dvoboju
- [x] Edukacija: dulje lekcije sklopljene, vidljivi naslov i prva rečenica (danas oko 28 zaslona na mobitelu)
- [x] Zelena tranzicija: cilj za 2030. objašnjen jednom, bez praznog odjeljka o zatvorenim elektranama, a geotermalna energija kao poveznica u „Više”
- [x] CI i spajanje (#289, 26. 12.)

**Izvan opsega:** RHE Velebit (276 MW), HE Zakučac i HE Dubrovnik već su ispravljeni u `overrides/conflation.yaml` (#262, #263) i dolaze s tjednom izgradnjom
karte 28. 12.

**Razmotreno i odbačeno:** izgradnja stranica unutar samih podatkovnih poslova (drugi put do objave, bez zaštite `web.yml`); procjena godine puštanja u pogon.

**Rizici:** dvije izgradnje dnevno više. Grupa `data` ionako prekida stariju izgradnju novijom, a pokretanje dok testovi novog spajanja još traju odbija se kao
i dosad (tako 25. 12. u 18:49 i 23:28), pa objava pričeka sljedeću.

**Provjera:** jedinični i e2e testovi, `tsc`, eslint, prettier, ruff i pravila workflowa; pregled osam stranica na 390 i 1366 px u obje teme s axe-coreom.

## Geotermalna energija kroz godine — ODOBRENO 2026-12-26 (vlasnik: „da, odobren plan, kreni s kodom za grafikon”)

**Cilj:** `/geotermalna-energija/` i `/en/geothermal-energy/` pokazuju kako su se geotermalna struja i izravno korištena toplina mijenjale, a ne samo zadnju
godinu.

**Podaci (već objavljeni, `eurostat/geothermal.json`):** deset zemalja, 2015.–2024., bez rupa i bez Eurostatovih oznaka procjene. Nema novog izvora, promjene
pipelinea ni objave podataka. GWh:

| Hrvatska | 2015. | 2016. | 2017. | 2018. | 2019. | 2020. | 2021. | 2022. | 2023. | 2024. |
|---|---|---|---|---|---|---|---|---|---|---|
| struja | 0 | 0 | 0 | 2 | 91,9 | 93,7 | 89,7 | 72,7 | 20,6 | 0 |
| toplina (TJ / 3,6) | 103,6 | 105,3 | 95,9 | 88,9 | 83,6 | 84,1 | 57,7 | 55,1 | 48,4 | 48,0 |

**Pristup**
- [x] novi odjeljak „Hrvatska kroz godine” (EN „Croatia through the years”) odmah nakon popisa lokacija, s nalazom u jednoj rečenici: struja od prve do zadnje
      godine s proizvodnjom i najviša godina; toplina u prvoj i zadnjoj godini. Rečenica se slaže iz podataka i vrijedi i kad stigne 2025.
- [x] dva grafikona stupaca jedan ispod drugoga (`valueColumns`), struja i toplina, s **istom osi u GWh** da se smiju uspoređivati; ispod svakoga tablica
      (`tableBehind`) za čitač zaslona, bez JavaScripta i u Markdownu
- [x] u „Geotermalna energija u zemljama karte” tablica „prva i zadnja godina” za zemlje koje koriste geotermalnu energiju: struja i toplina, s promjenom
      topline u postocima. Zemlji koja kasni piše njezina godina, kao i danas.
- [x] napomena: AZU-ovih 39,27 GWh za 2025. i Eurostatova toplina nisu isti obuhvat, pa se ne crtaju u istom nizu
- [x] `lastModified`, `variableMeasured` i opis stranice po potrebi

- [x] CI, spajanje i provjera uživo (#295, 26. 12.)

**Odstupanja od plana:** nalaz stoji ispod podnaslova svojeg grafikona, a ne u jednoj rečenici na vrhu, jer bi inače podnaslovi u Markdownu ostali prazni;
jedna tablica nosi oba niza. Zemlja čiji podaci završavaju ranije nije u usporedbi prve i zadnje godine. `lastModified`, `variableMeasured`, opis stranice i
`seo.spec.ts` nisu trebali izmjenu.

**Zahvaćeno:** `web/src/seo/geothermal.ts`, `web/src/data/geothermalStats.ts` (niz po godinama), njihovi testovi i `web/e2e/seo.spec.ts`. `charts.ts` i stilovi
bez izmjene.

**Razmotreno i odbačeno**
- linije ili stupci svih zemalja na jednom grafikonu: Italija ima 5.675 GWh struje, pa se ostale ne bi vidjele
- struja i toplina na jednom grafikonu s dvije osi: čita se pogrešno (dataviz pravilo)
- neto snaga kroz godine: u Hrvatskoj je od 2018. stalno 10 MW, pa grafikon ne bi rekao ništa

**Rizici**
- toplina je 2021. pala za trećinu (84,1 → 57,7 GWh), a Eurostat ne kaže zašto. Stranica navodi samo brojke, bez uzroka; moguća je i promjena u prikupljanju.
- nula je podatak, a ne rupa: 2024. ima oznaku i 0 u tablici. Niz s manje od tri godine ne crta se.

**Provjera:** jedinični testovi (nalaz i kad zadnja godina ima proizvodnju, nula, kratak niz, zemlja koja kasni; HR i EN), `tsc`, eslint, prettier, e2e stranice;
izgradnja s objavljenim podacima na 390 i 1366 px u obje teme s axe-coreom; brojke uspoređene s `geothermal.json`.

**Izvan opsega:** slika za dijeljenje (stavka 9, poseban korak nakon ovoga) i grafikoni na stranicama zemalja.

## Slika za dijeljenje: geotermalna energija — ODOBRENO 2026-12-26 (vlasnik: „da, odobren plan, kreni s kodom za sliku”)

**Cilj:** u „Slici za dijeljenje” na karti postoji slika koja pokazuje kako su se geotermalna struja i izravno korištena toplina mijenjale kroz godine, a
stranica `/geotermalna-energija/` vodi ravno na nju. Zatvara stavku 9 iz pregleda geotermalne stranice (plan-4), osim vođene priče.

**Podaci:** `eurostat/geothermal.json`, već objavljen (2015.–2024.). Bez novog izvora, pipelinea i objave podataka.

**Što je na slici (Hrvatska):**
- naslov „Geotermalna energija kroz godine”, ispod „Hrvatska · 2015.–2024.”
- dva niza stupaca s istom osi u GWh, struja i toplina, uz svaki zadnja vrijednost i jedna rečenica: vrhunac struje 93,7 GWh (2020.), toplina −54 % od 2015.
- podnožje: „Eurostat (nrg_bal_peh, nrg_bal_c) · gridatlas.eu”

**Pristup**
- [x] `web/src/share/geothermalCard.ts` po uzoru na `solarCapitaCard.ts`: `?pic=geothermal`, podaci slike, tekst i crtanje u oba oblika (široki i uspravni) s
      postojećim `paintCard`, `CARD_COLOURS`, `CARD_SIZES` i `wrap`. Podaci i tekst su čiste funkcije.
- [x] nalaz (prva godina, vrhunac, zadnja godina, promjena topline) računa se jednom, u `data/geothermalStats.ts`; stranica i slika čitaju isto, pa se ne mogu
      razići. `seo/geothermal.ts` prelazi na tu funkciju bez promjene teksta.
- [x] izbor zemlje: samo zemlje koje koriste geotermalnu energiju i imaju niz od najmanje tri godine (danas HR, SI, HU, RS, IT, AT), Hrvatska prva. Zemlja
      bez struje (SI, RS) ima samo niz topline, preko cijele širine. Struja manja od 5 % osi (HU, AT) ne crta se nego piše brojkom, jer se stupci ne bi vidjeli.
- [x] `DayCardDialog.tsx` i `App.tsx`: nova vrsta slike; datoteka se čita tek kad se slike otvore, kao i sunčana struja po stanovniku
- [x] poveznica „Slika za dijeljenje” u odjeljku „Hrvatska kroz godine”, HR i EN
- [x] opis slike za čitač zaslona sadrži sve brojke; pravilo „pokvarena brojka ne ide na sliku” (`presentable`) vrijedi i ovdje

- [ ] CI, spajanje i provjera uživo

**Nađeno pregledom slika:** podnožje se preklapalo s godinama, jer su visine bile zadane. Visina stupaca sada se računa iz prostora do podnožja, jednako za oba niza.

**Razmotreno i odbačeno**
- slika s tri velike brojke kao dosad: najmanje posla, ali ne pokazuje pad kroz godine, a to je ovdje vijest
- gotov PNG pri izgradnji stranica, kao mjesečna kartica: traži drugi put crtanja i nema izbora zemlje ni uspravnog oblika
- slika koja uspoređuje zemlje: Italija (5.675 GWh struje) zasjeni ostale
- vođena priča na karti: poseban posao, ostaje otvorena

**Rizici**
- iste brojke na dva mjesta: zato zajednička funkcija i test koji uspoređuje tekst slike i stranice
- dulji tekst u uspravnom obliku ili na engleskom: pregled svih šest zemalja u oba oblika i oba jezika
- zemlja kojoj podaci kasne nosi vlastitu zadnju godinu, a ne zajedničku

**Provjera:** jedinični testovi (nalaz, zemlja bez struje, mala struja, kratak niz, zemlja koja kasni, HR i EN); e2e po uzoru na `solarhead.spec.ts` (otvaranje
s poveznice, promjena zemlje, preuzimanje PNG-a); `tsc`, eslint, prettier; 24 slike pregledane okom; axe-core na dijalogu na 390 i 1366 px.

**Izvan opsega:** vođena priča o geotermalnoj energiji i nove slike za pregled poveznica (OG).
