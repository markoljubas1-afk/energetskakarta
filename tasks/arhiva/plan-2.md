<!-- Arhiva plana: Faza 43 do provjere stanja 7. 12. 2026.. Doslovan prijepis iz tasks/todo.md, 2026-12-26; ne mijenja se. Kućice `[ ]` ovdje nisu popis otvorenog: to je tasks/todo.md. -->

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
