<!-- Arhiva plana: Slike za dijeljenje do radnih listova (20. do 30. 12. 2026.). Doslovan prijepis iz tasks/todo.md, 2026-12-26 do 30.; ne mijenja se. Kućice `[ ]` ovdje nisu popis otvorenog: to je tasks/todo.md. -->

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
- [x] 7 Proizvodnja po zemljama: spojeno 2026-12-25 (#285). Izmjereno: u 2025. devet zemalja ima 364 ili 365 dana s punom
      pokrivenošću, Albanija nijedan (nema ni stranicu). Trake ima osam zemalja; Kosovo ne, jer mu u podacima nedostaju obnovljivi izvori.
      Godina je zadnja potpuna, ista kao u ostatku stranice. Nađeno: pokrivenost broji bilo koji izvor, pa je Srbija 3. 8. 2026. „potpuna” bez
      lignita i hidra i bila bi najzeleniji dan. Dan s manje od 35 % proizvodnje okolnih dana zato ostaje prazan. Isti dan i dalje ulazi
      u mjesečne i godišnje zbrojeve te u slike dana; to je zaseban posao u cjevovodu.
- [x] 8 Mjesečni izvještaji: spojeno 2026-12-25 (#286). Naslov uspoređuje udio obnovljivih s istim mjesecom godinu ranije
      („godinu ranije”, ne „lani”, jer izvještaj ima trajnu adresu); udjeli koji se ispisuju isto zovu se jednakima. Dvoboj crta isti kod kao
      Usporedbe (`seo/duelMarkup.ts`). Bez oba potpuna mjeseca nema ni naslova ni dvoboja. Tekst, pločice i tablice ostaju.

## Dani kojima nedostaju izvori — PLAN 2026-12-25 (odobren, kod gotov)

**Cilj:** dan za koji je ENTSO-E objavio samo dio proizvodnje prikazati kao prazninu, a ne kao potpun dan s malo struje.

**Što je izmjereno (svi dnevni podaci od 2015., deset zemalja)**
- Naša pokrivenost je udio dana za koji postoji *bilo koja* vrijednost. Dan je zato „potpun” i kad mu nedostaje najveći izvor.
- Pravilo ispod nalazi 32 takva dana: BiH 9, Srbija 8, Italija 7, Crna Gora 6, Mađarska 2, Hrvatska 0. Rekordni dani su samo za Hrvatsku, pa
  nisu zahvaćeni.
- Srbija 3. 8. 2026.: lignit 0 i hidro 480 MWh, a dan prije i poslije 60 000 do 72 000 i oko 10 000 MWh. BiH 2. 4. 2025.: oko četvrtine dana,
  sunce gotovo 0. Italija 27. do 31. 10. 2016.: plina nema uopće.
- Učinak na udio obnovljivih je malen (Srbija 8. 2026.: 20,5 → 20,4 %), osim Italije 10. 2016. (26,3 → 24,2 %). Zbroj mjeseca je manji od
  stvarnog 2 do 5 %. Godišnji udjeli mijenjaju se najviše 0,1 postotni bod.

**Uzrok:** kod izvora, ne kod nas. Zbroj srpskog lignita za 2026. u anketi ENTSO-E-a od 7. 12. nije veći od našeg, a morao bi biti za oko 70 GWh da je 3. 8.
naknadno ispravljen. Uz to su prijavljeni svi sati (nule), pa ni pokrivenost po izvoru ne bi pomogla.
Svi ti dani preuzeti su tek 16. 11. 2026. (`energy-backfill`), mjesecima ili godinama nakon što su nastali, pa ih izvor očito nije popravio ni naknadno.
Anketa za BiH, Mađarsku, Italiju i Crnu Goru (`series-survey`, run 51856181212) pokrenuta je kao potvrda. Prekinuta je
nakon sat vremena (ograničenje posla), bez rezultata; ponoviti zemlju po zemlju.

**Pristup:** pri objavi se svaki dan usporedi sa 7 dana prije i 7 dana poslije. Dan se povlači ako vrijedi jedno od dvoga:
1. izvor koji inače daje barem 2 % proizvodnje nema nijednu vrijednost, ili
2. svi glavni izvori (barem dva, svaki inače barem 10 %) istog su dana ispod tri četvrtine svoje najniže vrijednosti u tih 14 dana, a ukupna
   proizvodnja je ispod 60 % uobičajene.

Povučen dan dobiva prazne vrijednosti i pokrivenost 0, a u datoteci ostaje popis takvih dana s razlogom. Sve stranice, mjesečni zbrojevi i grafovi već
znaju prikazati prazninu, pa se ne mijenjaju. Potrošnja tog dana ostaje. Ako ENTSO-E dan ispravi, ponovno dohvaćanje ga samo vrati.

**Razmotreno i odbačeno**
- *Samo ponovno preuzeti:* ne pomaže gdje je rupa kod izvora.
- *Pokrivenost po izvoru:* nula prijavljena za cijeli dan izgleda kao potpun podatak.
- *Samo prag „manje od 35 % okolnih dana”* (sadašnji na slici godine): u Crnoj Gori, s dvije velike elektrane, hvata i dane koji mogu biti stvarni,
  a talijanske dane bez plina ne vidi.
- *Procijeniti što nedostaje:* protivno pravilu projekta, ništa se ne procjenjuje.

**Posljedica o kojoj treba odlučiti:** mjesec s povučenim danom pada ispod praga od 98 % i više nije potpun, pa ga izvještaji i usporedbe izostavljaju. To su
23 mjeseca, nijedan hrvatski; u izvještajima (od 11. 2024.) samo tri u tablici regije: BiH 4. i 8. 2025. te Srbija 8. 2026. Preporuka: tako
ostaviti, jer isto pravilo već vrijedi za svaki drugi dan koji nedostaje. Godine ostaju potpune.

**Koraci**
- [x] `pipeline/src/energymap/entsoe/`: novi modul s pravilom, preko granice godine; poziv u `release.py` prije zbrojeva; popis u dnevniku posla
- [x] zadnjih 7 dana se ne ocjenjuje (nema dana poslije), pa se dan može povući tek tjedan kasnije
- [x] `check_coverage` ne smije zaustaviti objavu zbog povučenih dana, ali mora i dalje zbog svakog drugog pada
- [x] testovi: Srbija 3. 8. 2026., BiH 2. 4. 2025., Italija 27. 10. 2016. povučeni; vikend u Crnoj Gori, dan bez vjetra i remont ostaju
- [x] BiH 17. do 22. 11. 2024.: više loših dana zaredom, pravilo hvata samo dio; provjeriti drugi prolaz bez već povučenih dana
- [x] slika godine (`seo/greenDays.ts`): ukloniti prag od 35 % i njegovu rečenicu, tek kad su novi podaci objavljeni (26. 12.)
- [x] probno pokretanje bez objave: popis povučenih dana vlasniku na uvid prije prve objave

**Datoteke:** `pipeline/src/energymap/entsoe/{release,store}.py` i novi modul, `pipeline/tests/`, kasnije `web/src/seo/greenDays.ts`.

**Rizici:** stvaran ispad cijelog sustava izgledao bi jednako; zato popis s razlogom ostaje javan u datoteci. Pravilo je podešeno na poznatim danima, pa svaki novi
povučeni dan ide u dnevnik posla.

- [x] odobrenje plana (vlasnik 2026-12-25: „da, odobren plan, kreni s kodom bez objave podataka”)
- [x] spajanje = objava (#287, objavljeno 26. 12. u 06:18 UTC, 75 dana, Hrvatska nijedan): `energy-daily` svaki dan u 05:30 UTC sam primijeni pravilo na sve godine, pa odobrenje za spajanje vrijedi i kao odobrenje za objavu

**Što se pri kodiranju promijenilo (2026-12-25)**
- Prvi popis (32 dana) bio je prekratak: sedam dana prije i poslije ne vidi dulju rupu. Crnoj Gori nedostaju lignit i hidro 29. 12. 2022. do
  13. 1. 2023. i 7. do 25. 11. 2023. Praznina se zato traži između zadnjeg dana prije i prvog dana poslije nje, do 31 dan.
- Pad glavnih izvora uspoređuje se s donjom četvrtinom okolnih dana, a ne s najnižim, jer se loši dani jedan blizu drugoga (BiH 2024.) inače skrivaju. Vjetar
  i sunce nisu dio obrasca. Dan do kojeg je elektrana već stajala je ispad, a ne rupa (Crna Gora 2. i 3. 12. 2017.).
- Uvjet „ništa nije proizvedeno” isproban i odbačen: pogađao je vikende i blagdane u Crnoj Gori 2015. do 2018., što može biti stvarno.
- Rezultat na objavljenim podacima: **75 dana** (Crna Gora 37, BiH 18, Srbija 11, Italija 7, Mađarska 2), Hrvatska nijedan.
- 24 mjeseca više nisu potpuna, nijedan hrvatski. Nisu potpune ni dvije godine: Crna Gora 2023. (91,2 %) i BiH 2024. (96,7 %); plan je
  predviđao da godine ostaju potpune.
- Povlačenje ide odmah nakon dohvaćanja (`fetch.update`), uz isti obrazac kao nemoguća potrošnja (`drop_implausible_load`), a ne pri objavi.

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

- [x] CI, spajanje i provjera uživo (#296, 27. 12.)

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
- [x] CI, spajanje i provjera uživo: #298 spojen 27. 12., šest koraka pregledano na gridatlas.eu na oba jezika. Nađeno: red gumba uz dno karte
      prekrivao je natpis „Babina Greda” na računalu; popravljeno odmah nakon toga (`data-map-foot`, L-171)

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

# Preneseno 2026-12-28: planovi dovršeni 27. i 28. 12.

Odluke i tekst su doslovni; pri prijenosu su samo označene stavke koje su spojene, objavljene i provjerene (#300–#314, izgradnja 20261228T074331Z).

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
- [x] `closed` u `overrides/conflation.yaml` prima i `gem:` ključ, uz obavezan https izvor. Danas prima samo OSM, pa bi se Velika 1 vratila kao samostalan zapis GEM-a,
      a Draškovec se uopće ne može upisati. Zapis GEM-a izostavlja se prije spajanja; neiskorišten unos prijavljuje se kao i dosad.
- [x] unosi: Velika 1 (OSM i GEM), Draškovec (GEM), TSN (OSM), svaki s izvorom; opis popisa: „ne radi”, a ne samo „zatvoreno zauvijek”
- [x] `never` za Trst: spalionica i GEM-ova elektrana postaju dva zapisa. Prije upisa u probnoj izgradnji potvrditi ime i vrstu GEM-ova zapisa.
- [x] test: elektrana koja u `overrides/geothermal.yaml` ima status `stopped` mora biti i u `closed`, i obratno; tko promijeni jedno, mora i drugo
- [x] `pipeline.yml` se pokreće i na `overrides/**`: danas se testovi pipelinea ne pokreću u PR-u koji mijenja samo te datoteke (L-170)
- [x] uskladiti komentar u `web/src/data/geothermal.ts`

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
- [x] svaki zapis ima izvor (https), datum provjere i ono što izvor doista kaže; snaga se upisuje samo ako je objavljena za to mjesto
- [x] „brza” samo uz izvor koji to kaže; sama HAC-ova oznaka znači „brzina nije poznata”
- [x] izvor stariji od dvije godine vrijedi samo ako HAC-ova tablica punionicu označava i danas
- [x] GoingElectric, Open Charge Map i PlugShare služe samo kao trag i ne prepisuju se
- [x] zapis neprovjeren dulje od godinu dana izgradnja prijavljuje kao upozorenje, ali ne pada zbog njega

**Pristup**
- [x] *PR A, podaci:* `overrides/chargers.yaml` i `pipeline/src/energymap/charger_list.py` po uzoru na `datacenters.py`; neispravan popis ruši izgradnju, nikad se ne koristi djelomično
- [x] *dopuna* navodi OSM-ovu oznaku (`completes: osm:node/…`) i popunjava samo prazna polja; OSM zadržava oznaku, položaj i sve što sam navodi. Ne spaja se po blizini, jer su
      odmorišta u dva smjera udaljena stotinjak metara
- [x] *novi zapis* ima oznaku `ev:<naziv>` i položaj odmorišta iz OSM-a. Povlači se čim OSM dobije punionicu na tom odmorištu (unutar 80 m), uz poruku u zapisniku izgradnje
- [x] ako OSM-ova punionica iz `completes` nestane, izgradnja to prijavi i preskoči dopunu
- [x] broj dopunjenih i novih ide u `stats.json`, a `fastchargers.json` navodi oba izvora
- [x] *PR B, web:* kartica pokazuje izvor i datum provjere ručnog zapisa; stranica o punionicama više ne kaže da su svi podaci iz OpenStreetMapa, nego i koliko ih je dopunjeno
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
- (preneseno na popis otvorenog) nakon 4. 1. 2027.: u Eurostatovu Statistics Explained (do tada nedostupan) provjeriti kako se računaju dani

**PR 3, terminali na karti** (nakon PR-a 1 i 2, uz zasebno odobrenje) — zamijenjen planom „Naftni terminali i rafinerije na karti” na dnu
- [x] izmjereno 2026-12-28 (Overpass, bez izgradnje). Površina s naftnom oznakom ili nazivom, većih od 5 ha: HR 17, SI 1, HU 65, RS 44, BA 8, ME 0, IT 155, AT 27, AL 1, XK 0.
      Od tih 318 oznaku `depot` ima 171, često autobusna, tramvajska i željeznička spremišta. Kapacitet nema nijedna. Naftnih spremnika s kapacitetom: HR 64 od 170, IT 146 od 706,
      u ostalih osam zemalja 3 od 631. Potpun je samo Omišalj (1,4 mil. m³ i 80.000 m³); Žitnjak ima 6 od 25, Sisak 11 od 15. Zaključak: sloj po oznakama ne, prijedlog je ručni popis
- [x] prvotna zamisao mjerenja: `landuse=industrial` + `industrial=oil|refinery|depot` i `man_made=storage_tank` u deset zemalja. U Hrvatskoj oznaka `industrial=oil` obuhvaća i
      desetke bušotina („Mol-11”), a `depot` autobusna spremišta, pa samo po oznaci ne ide
- (zamijenjeno ručnim popisom) ako je pokrivenost dovoljna: sloj terminala i rafinerija, s kapacitetom samo ondje gdje ga navodi izvor ili gdje ga imaju svi spremnici. Inače samo pet JANAF-ovih terminala iz ručnog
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
- [x] objava podataka (odobrena 28. 12., izgradnja 20261228T133003Z): 11 autocesta i 54 stajališta, ostali slojevi bez promjene broja. Provjereno uživo: obje stranice na 1366, 390 i 320 px bez
      grešaka, šest punionica otvara svoju karticu, poveznice sa stranica Hrvatske i „Punionice”, `llms.txt` i sitemap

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
- [x] PR 2: radni listovi, rješenja i upute, HR i EN (#336, spojen 30. 12.). Odstupanja od plana:
  - brojke u trećem listu su za četiri vrste s najvećom snagom u svakoj zemlji, zaokružene na 10 MW i s datumom 28. 12. 2026.; test traži da je prva vrsta barem 15 % ispred druge;
  - ispis je provjeren samo u Chromiumu, jer Firefox i WebKit ovdje nisu instalirani; prije dijeljenja školama isprobati ispis u Firefoxu i Safariju;
  - kasnije izmjene kurikuluma: za Tehničku kulturu pročitana odluka NN 69/2019, br. 1435 (na zakon.hr): mijenja samo grupiranje učenika, ne ishode; za Fiziku i Geografiju dvije pretrage i stranice Narodnih novina ne pokazuju izmjenu, ali to nije potvrda da je nema;
  - početna stranica dobila je običnu poveznicu na Edukaciju, da su i listovi najviše tri klika od nje (postojeće pravilo u testu);
  - listove još nije pogledao nastavnik.

**Provjera:** svaki točan odgovor stoji u tekstu ili podacima iz kojih je uzet (test); test s izjednačenim i praznim podacima izostavlja pitanje; kviz radi bez skripte i samo tipkovnicom; rješenja se u testu računaju iz brojki na listu; svaki list stane na jednu stranicu A4 u ispisu, i iz tamne teme; 320, 390 i 1366 px.

**Rizici:** podatak se promijeni i odgovor više ne vrijedi (zato izračun pri izgradnji i datum na listu); prelagano ili preteško za razred (jedan nastavnik neka pogleda listove prije PR-a 2, ako ga vlasnik ima); ispis ovisi o pregledniku (provjera u Chromiumu, Firefoxu i WebKitu).

---
