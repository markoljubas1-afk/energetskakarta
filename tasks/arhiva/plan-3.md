<!-- Arhiva plana: Albanija i Kosovo do kvalitete zraka (7. do 20. 12. 2026.). Doslovan prijepis iz tasks/todo.md, 2026-12-26; ne mijenja se. Kućice `[ ]` ovdje nisu popis otvorenog: to je tasks/todo.md. -->

## Faza AX — Albanija (AL) i Kosovo (XK) na karti — PLAN 2026-12-07 (vlasnik: „može, kreni s planom za Kosovo i Albaniju”; plan potvrđen 2026-12-07: „može, spoji #80 i kreni s AX-0, geotermalna poslije”)

**Cilj:** AL i XK dobivaju sve što imaju ostale zemlje: elektrane i mrežu (OSM, GEM, EMODnet), živi sloj
ENTSO-E (tokovi, cijene, proizvodnja) gdje platforma ima podatke, razmjenu, Eurostat, projekcije, stranice
zemalja, sitemap i API. Gdje izvor nema podataka, vrijedi postojeći obrazac `missing` (kao „Bez burze: BiH,
Crna Gora”), ne izmišljene brojke. Promjena opsega u `CLAUDE.md` je dio ovoga (§ izričit pristanak vlasnika).

**Izmjereno prije plana (2026-12-07):**
- Eurostat: AL i XK postoje u svim skupovima koje koristimo (`nrg_bal_peh`, `nrg_inf_epcrw`, `nrg_ind_ren`,
  `nrg_d_hhq`, `nrg_te/ti_eh`, `nrg_te/ti_gas`, mjesečni plin), zadnja godina 2024; iznimka: XK razmjena struje
  (`nrg_te/ti_eh`) do 2023. Nafta (`nrg_te/ti_oil*`) još neprovjerena (API traži asinkroni upit; provjera u AX-0).
- Geofabrik: `europe/albania`, `europe/kosovo` postoje. Izvadak `serbia` ne pokriva Kosovo (provjereno
  poligonom: Priština, Obilić, Prizren su samo u `kosovo`), pa OSM neće duplicirati objekte.
- GEM: zemlju na kraju određuju koordinate (`conflate.py`); dovoljno je dodati `albania`, `kosovo` u `COUNTRY_CODES`.
- Okvir karte (`REGION_BBOX` 5,5–24,5 E, 35–49,5 N) već obuhvaća obje zemlje.
- Natural Earth: Kosovo je `XK` u `ISO_A2_EH` (u `ISO_A2` je −99), što `geo/countries.py` već čita.
- Lokalno nema ENTSO-E tokena: pokrivenost ENTSO-E za AL/XK mjeri se na CI-ju (AX-0).
- Inventar: dva glavna popisa (`config.COUNTRIES`, `web/src/domain.ts SCOPE_COUNTRIES`), ~30 izvedenih mjesta,
  ~32 ručno upisana (12 u pipelineu, 6 zadanih vrijednosti u 5 radnih tokova, 8 web zapisa `Record<CountryCode>`
  koje tsc sam pokaže, ~6 datoteka teksta s imenima zemalja i „osam zemalja”), ~8 testova s popisima.

**Glavni rizik — dvostruko brojanje Kosova u Srbiji.** U A71 izviđanju (capacity) RS uključuje TE Kosovo A i B.
Ako ENTSO-E RS (A68/A75/A71) i dalje broji kosovske jedinice, a XK dobije svoje, ista elektrana bude u dvije
zemlje. Eurostat RS je bez Kosova (provjeriti napomenu skupa u AX-0). Odluka po izvoru tek nakon mjerenja.

| # | Što | Pristup | Provjera |
|---|---|---|---|
| AX-0 ✔ #81 | Izviđanje (ne mijenja opseg) | naredbe izviđanja primaju šifre iz `AREAS | exchange.OUTSIDE` (AL, XK su već u `OUTSIDE`); `AREAS` se ne dira, jer o njemu ovise `exchange.py:179` (što je unutar opsega) i provjera živog dokumenta `live.py:242`; ručno pokrenuti `capacity-survey` (AL, XK, RS), proizvodnju A75, cijene A44, tokove A11 za AL i XK od 2015.; Eurostat nafta AL/XK i napomena RS. Rezultat: tablica u ovom planu (što postoji, od kada) i odluka za RS/XK | pytest, `test_workflow_rules`; brojke iz runova u planu |
| AX-W ✔ #83 | Web podnosi i nove i nedostajuće zemlje | `projections.ts:85` `z.record(z.enum(SCOPE_COUNTRIES), …)` provjerava ključeve: dokument s AL/XK prije weba (ili web s AL/XK prije podataka) srušio bi ploču projekcija i prerender. Ključeve zemalja čitati kao `string`, nepoznate preskočiti (kao `isOneOf` u `gas.ts`, `diff.ts`, `cities.ts`), nedostajuće prikazati kao bez podataka; pregledati ostale `Record<CountryCode>` pri čitanju dokumenata | vitest s dokumentom koji ima XK i bez HR; e2e |
| AX-1 ✔ #84 | Opseg u pipelineu | `config.COUNTRIES` += `Country("AL","Albanija","albania")`, `Country("XK","Kosovo","kosovo")`; GEM imena, `cities.ALPHA3` (ALB; šifru za Kosovo provjeriti u izvornoj datoteci: XKX, KOS ili XKO), `solar.PLACES`, EMODnet (AL već ima); zadane `countries` u 5 radnih tokova; stroge provjere: `projections.py:221` traži točno sve zemlje (AL/XK imaju Eurostat nizove, pa vjerojatno prolazi; provjera u AX-0), `trade.py:217-228` traži za svaku zemlju godišnje nizove iz `REQUIRED` (struja XK postoji do 2023., nafta neprovjerena): ako niza nema, prelazak na obrazac `missing`; testovi s popisima | cijeli pytest (`PYTHONUTF8=1`), mypy, ruff; `osm-build` ručno na grani → broj objekata po zemlji |
| AX-2 ✔ #86 | ENTSO-E u opsegu | AL/XK iz `OUTSIDE` u unutarnje; njihove vanjske granice (AL–GR, AL–MK, XK–MK) u `OUTSIDE_BORDERS`; živi `BORDERS` (ME–AL, ME–XK, RS–XK, AL–XK prema AX-0; RS–AL ostaje izvan jer nema podataka); `PRICE_ZONES` i `GENERATION_COUNTRIES` samo za ono što AX-0 pokaže; popravak RS/XK prema odluci iz AX-0 | pytest; `live-hourly` i `exchange-monthly` ručno na grani; trajanje runa (minute Actionsa) |
| AX-3 ✔ #87, #88 (AX-3a, AX-3b; AX-1b #89, AX-3c #90) | Web | `SCOPE_COUNTRIES` += AL, XK; zapisi koje tsc pokaže (`COUNTRY_ANCHORS`, `COUNTRY_PRICE_ZONE`, `COUNTRY_CENTER`, `COUNTRY_NAME_AT`, `inCountry`, `usualFor_*`); „osam zemalja” iz duljine popisa, ne upisano; `index.html` poveznice; `TARGETS_2030` samo s izvorom (Energetska zajednica / NECP), inače bez; imena preko `Intl.DisplayNames` (provjeriti XK → „Kosovo”) | tsc, ESLint, Prettier, cijeli vitest, e2e na CI-ju; preview |
| AX-4 (PR u nastavku) | Tekstovi i dokumenti | README, `CLAUDE.md` (opseg; uz pristanak), stranice „O karti”; napomena uz Kosovo (vidi odluku 1) | pregled |

**Vlasnik 2026-12-07: „Kosovo i Albaniju moraš dodati i u sve ostale analitike kao i ostale zemlje: plin,
nafta… sve”.** Svaki objavljeni proizvod dobiva AL i XK; AX-0 za svaki zapisuje što izvor ima, a gdje nema,
proizvod to kaže (`missing`), ne preskače zemlju u tišini.

| Proizvod (ključ na R2) | Izvor | AL / XK: što AX-0 provjerava | Korak |
|---|---|---|---|
| Karta: elektrane, vodovi, trafostanice, punionice, pretraga, obrisi (`current.json`, pločice) | OSM (Geofabrik), GEM, EMODnet | izvaci postoje; broj objekata po sloju nakon `osm-build` na grani | AX-1 |
| Proizvodnja i potrošnja po godinama (`energy/<god>`) | ENTSO-E A75/A65 | od kada ima podataka, po tehnologiji | AX-0 → AX-2 |
| Instalirana snaga (`energy/capacity.json`) | ENTSO-E A68/A71 | po tipu i godini; TE Kosovo A/B u RS ili XK | AX-0 → AX-2 |
| Cijene (`energy/prices.json`, živi sloj) | ENTSO-E A44 | ima li AL/XK zonu s cijenom (ALPEX) | AX-0 → AX-2 |
| Razmjena struje (`energy/exchange.json`) | ENTSO-E A11 | već izmjereno (R-2b); dodati njihove vanjske granice (AL–GR, AL–MK, XK–MK) | AX-2 |
| Živi sloj (`live/current.json`, `live/days`, `live/usual.json`) | ENTSO-E | tokovi, proizvodnja, cijene po satu | AX-0 → AX-2 |
| Plin: proizvodnja u mrežu (`live/gas.json`) | ENTSOG | ima li AL točke proizvodnje (XK nema plinsku mrežu) | AX-0 → AX-1 |
| Plin: tokovi na granicama (`live/gasflows.json`) | ENTSOG, `gas/flows.py` `OPERATORS` | TAP AG i točke u Albaniji (Fier, Melendugno već postoji) | AX-0 → AX-1 |
| Plin: skladišta (`live/gasstorage.json`, `gas/storage-*.json`) | GIE AGSI | AL/XK vjerojatno bez skladišta → `missing` | AX-0 → AX-1 |
| Plin: LNG (`gas/lng.json`) | GIE ALSI | AL bez terminala u radu → `missing` | AX-0 → AX-1 |
| Uvoz i izvoz plina, nafte, struje (`eurostat/trade.json`) | Eurostat `nrg_te/ti_*` | plin i struja potvrđeni; nafta (asinkroni upit) u AX-0 | AX-0 → AX-1 |
| Kućanstva (`eurostat/households.json`) | Eurostat `nrg_d_hhq` | potvrđeno (do 2024.) | AX-1 |
| Udio OIE (`eurostat/renewables.json`) | Eurostat `nrg_ind_ren` | potvrđeno (do 2024.) | AX-1 |
| Sunce po stanovniku (`eurostat/solarcapita.json`) | Eurostat | provjeriti stanovništvo (`demo_*`) za XK | AX-0 → AX-1 |
| Projekcije 5 godina (`projections/5y.json`) | Eurostat, ENTSO-E, karta, `overrides/projects.yaml` | Eurostat nizovi postoje; projekti u AL/XK u `projects.yaml` samo s izvorom | AX-1 |
| Sunce na krovu (`solar/home.json`) | PVGIS na `REGION_BBOX` | okvir već pokriva; provjeriti ćelije | AX-1 |
| Gradovi (`cities.json`) | izvorna datoteka gradova | šifra za Kosovo u datoteci | AX-1 |
| Geotermalna (`geothermal/current.json`) | IHFC, Eurostat | Faza G | G |
| HEP ODS (`hep/*`) | HEP | samo Hrvatska: ne odnosi se na AL/XK | — |
| Stranice: zemlja, struja, uvoz i izvoz, projekcije, tranzicija, mjesečni izvještaji, API, sitemap, llms.txt | sve gore | svaka stranica postoji ako ima podataka (`hasTradePage`, `hasProjectionPage`) | AX-3 |

### AX-0 — izviđanje: pristup (2026-12-07)
- `cli._survey_codes`: naredbe izviđanja primaju šifre iz opsega i iz `exchange.OUTSIDE` (AL, XK, …); ostale
  naredbe i dalje samo opseg (`_countries`). `capacity._area_eics` za šifru izvan opsega uzima `OUTSIDE`.
- Nova naredba `energy series-survey` (`entsoe/series_survey.py`): za svaku šifru i godinu od 2015. jedan
  upit A75 (proizvodnja po vrsti, GWh i sati), A65 (potrošnja), A44 (cijene: sati, prosjek, najniža,
  najviša). Greška jednog upita se zapiše i izviđanje ide dalje. JSON u `data/entsoe/series-survey.json`,
  tablice u sažetak posla. Ništa ne objavljuje.
- Novi ručni radni tok `series-survey.yml` (kao `capacity-survey.yml`, artefakt 30 dana).
- Pokretanje na grani: `capacity-survey` i `series-survey` za `AL,XK,RS`. Lokalno bez tokena: Eurostat nafta
  (asinkroni upit), Eurostat stanovništvo XK, ENTSOG točke u AL.
- Provjera: testovi s lažnim klijentom (greška, bez podataka, cijene, potrošnja), cijeli pytest, mypy, ruff.
- **Lokalno izmjereno 2026-12-07 (bez tokena):**
  - Eurostat nafta: godišnji nizovi postoje za obje (sirova nafta uvoz AL 0, XK 0; derivati uvoz AL 975,5 kt 2023.,
    XK 958,1 kt 2024.; izvoz AL 76,1, XK 37,1 kt). `trade.REQUIRED` (struja uvoz/izvoz, plin uvoz, sirova nafta
    uvoz) time je zadovoljen; nula je vrijednost, ne rupa.
  - Eurostat stanovništvo: `demo_gind` (`AVG`) za XK samo do 2021. (AL do 2025.); `demo_pjan` za XK ima 2023.–2025. [ispravak 2026-12-08: ima samo do 2022.; vidi AX-1]
    → sunce po stanovniku za XK nakon 2021. treba drugi nazivnik ili `missing` (odluka u AX-1, uz napomenu na
    stranici; danas BA koristi `AVG` jer nema `pjan`).
  - ENTSOG: operatori u AL postoje (Albgaz, MIE Albania & Albgaz, TEE, ALKOGAP, SSO UGS Dumrea = planirano
    skladište); točke i tokovi u AX-1 kroz postojeći `gas survey`. XK nema operatora (nema plinske mreže).

### AX-0 — rezultati izviđanja (runovi 47944848715 `series-survey`, 47944854797 `capacity-survey`, 2026-12-08)
- [x] AX-0 spojen u #81 (2026-12-08); izviđanja pokrenuta s `main` za AL, XK, RS.

| | Proizvodnja A75 | Potrošnja A65 | Cijene A44 | Snaga A68 | Jedinice A71 (2027.) |
|---|---|---|---|---|---|
| AL | samo 2026., djelomično (do 4.647 h; hidro 2.628 GWh, sunce 474) | 2015.–16. i 2021.–26. (rupa 2017.–20.); 2025. 7.352 GWh | od 2023. (ALPEX); 2024. prosjek 112 €/MWh, min −500, max 4.000 | 2018.–2026. (2026. 2.980 MW: hidro 1.762 + 551, sunce 570) | 3 (Koman 600, Fierza 500, Sunny Side 100) |
| XK | od 2021.; od 2024. samo lignit (vjetar i sunce nestaju iz izvještaja) | od 2021.; 2025. 6.781 GWh | od 2024. (isto tržište kao AL; 2025. prosjek 118,44 prema AL 118,17) | samo 2021.–2023. (1.492 MW, lignit 1.288) | 6 (TE Kosovo B 678, A 610, vjetar 103 + 32, hidro 35 + 33) |
| RS | od 2016. (2016. samo 217 h), puno od 2017. | od 2015. | od 2016. | 2015.–2026. | 22, **među njima TE Kosovo A 610 i TE Kosovo B 678** |

- **Dvostruko brojanje potvrđeno u snazi, ne u proizvodnji.** ENTSO-E za RS u A71 navodi TE Kosovo A i B
  (1.288 MW), a A68 lignit RS (6.010 MW 2026.) ih uključuje; XK navodi iste jedinice i isti lignit (1.288 MW).
  Proizvodnja A75 RS nema skok od ~5 TWh u 2021. kad je XK počeo izvještavati (lignit RS 2020. 24,4 TWh,
  2022. 21,5 TWh, XK 2022. 5,8 TWh): RS proizvodnja je bez Kosova.
- **AL nema povijest proizvodnje na ENTSO-E** (samo 2026.): povijest miksa za AL iz Eurostata; ENTSO-E samo
  dani s punom pokrivenošću (postojeći mehanizam pokrivenosti).
- **XK od 2024. izvještava samo lignit**: obnovljivi izvori XK na ENTSO-E nedostaju; stranica to kaže, miks iz
  Eurostata.
- **AL i XK imaju cijene** (zajedničko tržište ALPEX, cijene gotovo iste): oba u `PRICE_ZONES` (AX-2). Krajnosti
  2024. (−500 / 4.000 €/MWh) su granice aukcije, ne greška; provjeriti prije prikaza rekorda.
- Tokovi A11 za nove granice (AL–XK, AL–GR, AL–MK, XK–MK) nisu u ovom izviđanju: `exchange-survey` treba
  primiti `_survey_codes` (mala izmjena, početak AX-2).

**Odluke vlasnika prije AX-2 (odluka 3 potvrđena 2026-12-08: „ok” → varijanta (a)):**
3. Snaga Srbije: (a) prikazati kako ENTSO-E objavljuje, s napomenom „uključuje TE Kosovo A i B (1.288 MW),
   koje navodi i Kosovo”, a u zbrojevima regije te jedinice brojati jednom; ili (b) od RS oduzeti jedinice koje
   navodi i XK (po imenu iz A71) i to napisati. Prijedlog: (a), jer ne mijenja službenu brojku zemlje, a zbroj
   regije ostaje točan.

### AX-W — web na granici: pristup i provjera (2026-12-08, „ok” na plan)
- Izmjereno: zod 4 `z.record(z.enum(SCOPE_COUNTRIES), …)` (projekcije) pada i na nepoznatoj zemlji
  (`unrecognized_keys`) i na zemlji koja nedostaje; `energy.series(ALL)` zbrajao bi svaku zemlju iz dokumenta;
  `greenCountries` i popis zemalja u prikazu energije ispisali bi je.
- `web/src/data/scope.ts`: `countryRecord(value)` čita mapu po zemlji kao `Record<string, T>` sa samo zemljama
  iz `SCOPE_COUNTRIES` (njihovim redom), `countryList()` isto za popis. Primijenjeno na energiju (pokazivač,
  razdoblja, godišnje datoteke), instaliranu snagu, projekcije, sunce po stanovniku, uvoz i izvoz, tokove plina,
  skladišta (dani, mjeseci), uobičajeni raspon i živu proizvodnju. Tip ostaje `Record<string, T>`, pa svi
  čitatelji već provjeravaju `undefined` (`noUncheckedIndexedAccess`); promijenjena su samo dva mjesta projekcija.
- Ne dira se: tokovi i cijene živog sloja (već `isCountry` / `SCOPE_COUNTRIES`), točke plina, gradovi i promjene
  (već `isOneOf`), obrisi (namjerno sadrže susjede za sliku karte), zemlje u odabiru objekta (stvarni
  interkonektori prema AL i drugima).
- Provjera: `scope.test.ts` (projekcije s XK i bez HR, zbroj energije bez XK, vrijednosti izostavljenih zemalja i
  dalje provjerene); mutacija (nefiltrirano) ruši 3 testa; tsc, ESLint, cijeli vitest 1.098.

### AX-1 — opseg u pipelineu: pristup i izmjereno (2026-12-08, vlasnik: „može, spoji #83 i kreni s AX-1”)
- `config.COUNTRIES` += `AL` (Albanija, `albania`), `XK` (Kosovo, `kosovo`). Time ih dobivaju svi izvori koji
  čitaju opseg: OSM (izvaci), GEM (`COUNTRY_CODES` += `albania`, `kosovo`; imena provjerena u izvozu GEM-a
  2026-09: „Albania” 90, „Kosovo” 36 objekata), EMODnet (AL već imenovan), gradovi (GCoM piše `al`/`xk`
  dvoslovno, pa `ALPHA3` ne treba mijenjati; provjereno u 7. izdanju, AL 9, XK 3 potpisnika), Global Solar
  Atlas (`PLACES` += `Albania`, `Kosovo`; arhive postoje), Eurostat (OIE, kućanstva, sunce po stanovniku,
  razmjena), projekcije, ENTSOG proizvodnja i točke, GIE AGSI/ALSI (obrazac `missing`).
- **ENTSO-E čeka AX-2.** Naredbe ENTSO-E (`energy fetch/refresh`, `exchange-r2/dir`, `exchange-survey`,
  `capacity-fetch`) po zadanom uzimaju samo zemlje s područjem u `client.AREAS` (`cli.ENTSOE_COUNTRIES`) i
  odbijaju AL/XK. Bez toga bi `energy-daily` i `capacity-monthly` (bez `--countries`) pali čim se AX-1 spoji.
  ENTSO-E radni tokovi (`energy-backfill`, `exchange-monthly`, `exchange-survey`, `capacity-survey`) zadržavaju
  osam zemalja do AX-2; `osm-build` dobiva AL, XK.
- **Tokovi plina (`gas/flows.OPERATORS`) bez AL:** AL ima pet operatora na ENTSOG-u, a modul čita samo zemlje s
  jednim operatorom (inače se zajedničke točke broje dvaput). AL ostaje u `missing`, kao RS, BA, ME, IT, AT.
- **Sunce po stanovniku, Kosovo (odluka vlasnika 2026-12-08: „Zadnja godina”):** Eurostat ima prosječno
  stanovništvo Kosova samo do 2021., a stanovništvo 1. siječnja do 2022. (izmjereno; ranija bilješka o
  `demo_pjan` do 2025. bila je kriva). Bez promjene bi godina usporedbe za cijelu kartu pala na 2018. (BiH
  nema 2019.–21.). Pravilo: zemlja čija zadnja godina zaostaje `LAG_YEARS` = 2 ili više za najnovijom ide u
  `behind` i prikazuje se sa svojom zadnjom godinom (XK 2021.: 16,0 GWh, 9 kWh po stanovniku; ranije
  upisanih 13,7 GWh je 2022.); ostale se
  uspoređuju u 2024. Zemlja godinu dana kasni (između izdanja Eurostata) i dalje zadržava godinu; `behind`
  manje od pola zemalja. Web to prikazuje u AX-3.
- **Lokalna proba (2026-12-08, stvarni Eurostat, u privremenu mapu):** OIE, kućanstva, razmjena i projekcije
  prolaze s AL/XK; sunce po stanovniku 2024. uz XK u `behind`. Projekcije AL: sunce 719,6 MW (2024.), faktor
  0,24 (visok; provjeriti u AX-3), vjetar 0; XK: sunce 23,7, vjetar 89,2, hidro 110,1 MW.
- **Za AX-3 (izmjereno sada):** mjesečni uvoz plina AL (`nrg_ti_gasm`) je tranzit TAP-a: ~8,5 TWh mjesečno
  iz GR i gotovo isto toliko izvoza u IT, a godišnji uvoz je 0. Stranica uvoza i izvoza to mora reći (ili
  pokazati neto), inače Albanija izgleda kao veći uvoznik plina od Hrvatske.
- Fiksture testova (stvarni Eurostat odgovori) dopunjene stvarnim ćelijama AL i XK za iste skupove i godine;
  postojeće ćelije nepromijenjene.
- Provjera: cijeli pytest, mypy, ruff; `osm-build` na grani bez objave (broj objekata po zemlji u sažetku).

### AX-2 — ENTSO-E u opsegu: pristup (2026-12-08, vlasnik: „nakon spajanja kreni s AX-2”)
1. **Izviđanje novih granica (prvo, na grani):** `OUTSIDE_BORDERS` += AL–GR, AL–MK, XK–MK, AL–XK (entsoe-py
   NEIGHBOURS); `exchange-survey` prima `_survey_codes`; ručni run `exchange-survey` za `AL,XK` na grani →
   koje granice odgovaraju, od kada, i slaže li se 2024. s Eurostatom. Ostatak koraka prema rezultatu.
2. **Područja:** `client.AREAS` += AL, XK; iz `exchange.OUTSIDE` ih nema više. `cli.ENTSOE_COUNTRIES` ih time
   sam uključuje (dnevna energija, razmjena, snaga). Granice između zemalja karte (RS–XK, ME–AL, ME–XK, AL–XK)
   prelaze u živi `BORDERS`, ostale (AL–GR, AL–MK, XK–MK) ostaju vanjske; RS–AL ostaje `SILENT`.
3. **Cijene:** `PRICE_ZONES` += AL, XK (ALPEX; AL od 2023., XK od 2024.). Krajnosti −500 / 4.000 €/MWh su
   granice aukcije: prikaz rekorda u AX-3 provjerava ih prije objave.
4. **Živa proizvodnja (`GENERATION_COUNTRIES`):** AL da (A75 postoji za 2026.; sat bez pune pokrivenosti je
   `null`, kao i dosad). XK ne (moja odluka, vlasnik može promijeniti): od 2024. izvještava samo lignit, pa bi
   miks pokazao 100 % ugljena, a vjetar i hidro postoje (A71: 103 + 32 MW vjetra, 35 + 33 MW hidro).
5. **Snaga, odluka 3 (a):** `installed.json` dobiva `overlaps`: jedinice koje ENTSO-E vodi u dvije zemlje
   (TE Kosovo A 610 MW i B 678 MW, lignit; RS i XK, prema A71 izviđanju 2026-12-08), za godine u kojima obje
   zemlje imaju lignit. Brojke zemalja ostaju službene; web u AX-3 piše napomenu uz Srbiju i zbroj regije
   broji te jedinice jednom.
6. **Radni tokovi:** zadane zemlje u `energy-backfill`, `exchange-monthly`, `exchange-survey`,
   `capacity-survey` → deset. Nakon spajanja ručno: `energy-backfill` AL,XK od 2015., `exchange-monthly` 144
   mjeseca za AL,XK, `capacity-monthly`; trajanje `live-hourly` s dvije zone i jednom zemljom više.
- Provjera: pytest (`test_entsoe_*`, `test_workflow_rules`), mypy, ruff; runovi na grani bez objave gdje
  radni tok to dopušta.
- **Izviđanje granica (run 48021937693, 2026-12-08, 2024. GWh naprijed / natrag):** AL–XK 752 / 193 (od 2021.;
  Eurostat AL–XK 0, trgovina nije fizički tok), XK–MK 1.051 / 511 (od 2021.), AL–GR 665 / 1.052 (od 2015.;
  Eurostat 2.335 / 2.669: ugovori preko Grčke), ME–AL 952 / 774, ME–XK 729 / 591, RS–XK 926 / 530. AL–MK: ništa
  ni u jednom razdoblju → `SILENT`. RS–AL: samo 2016.–2018. (vodovi Kosova prema Albaniji vođeni pod Srbijom
  prije njegova područja) → i dalje `SILENT`. AL–XK u živi `BORDERS`.
- **Snaga, zaostajanje:** Kosovo ima A68 samo 2021.–2023.; isto pravilo kao sunce po stanovniku (`behind`,
  `LAG_YEARS` = 2), inače bi godina usporedbe pala na 2023. Srbija broji TE Kosovo u lignitu svih godina
  (5,6–6,0 GW), pa `overlaps` RS–XK vrijedi za 2021.–2023., kada ih navode obje.
- **`live-hourly`:** 7–15 min uz limit 20 (jedan run 8. 12. prekinut); AX-2 dodaje ~22 % upita (4 granice, 2
  zone, 1 zemlja) → limit 30 min. Tok uvijek objavljuje, pa se provjerava prvi run nakon spajanja.

### AX-3c — opterećenje koje ne može biti mjerenje (2026-12-08, vlasnik: „Opće pravilo”)
Nalaz AX-3b proširen na sve zemlje (L-100): dan s punom pokrivenošću sati i opterećenjem ispod 0,4 medijana
istog mjeseca (potpuni dani zemlje u drugim godinama). Na objavljenim podacima: AL 433 dana (2021.–2023.,
točno četvrtina, što odgovara energiji četvrt sata objavljenoj kao snaga; sirovi odgovor nije viđen), BiH 24 (najviše 2024.), CG 6 (nule), AT 2 (2015.);
ostale zemlje nijedan, ni lockdown 2020. ni blackout 21. 6. 2024.
- `store.implausible_load` (pronađe) i `store.drop_load` (opterećenje `null`, pokrivenost 0, pa su mjesec i
  godina nepotpuni); `fetch.drop_implausible_load` ih primjenjuje nakon svakog spajanja, na sve lokalne
  godine, dok ima što čistiti (drugi prolaz ništa), i logira po zemlji.
- Razmotreno: izričit popis za Albaniju (ostavlja BiH, CG, AT i buduće pogreške); množenje s 4 (mijenja
  brojke izvora na temelju zaključka).
- **Prva objava nakon spajanja** pada na čuvaru pokrivenosti (namjerno manje pokrivenih dana): jednom
  `energy-backfill` s novim ulazom `allow_drop` (npr. `from_year` 2026, `countries` AL). Dotad dnevni
  `energy-daily` pada, pa backfill odmah nakon spajanja.
- Provjera: pytest (`test_entsoe_store_fetch`), mypy, ruff; proba na kopiji objavljenih dnevnih datoteka:
  isti brojevi, drugi prolaz prazan, AL 2023. pokrivenost opterećenja 0,08.

### AX-1b — objava preko dokumenta starog opsega (2026-12-08, L-101)
Ručni `eurostat-update` (run 48050805407): OIE, kućanstva i sunce po stanovniku objavljeni; uvoz i izvoz pao
(`the published eurostat/trade.json cannot be read`: objavljeni ima osam zemalja, model traži deset).
Popravak: objavljeni dokument čita se modelom bez pravila opsega (`TradeContent`, `ProjectionsContent`),
gubitak serija gleda samo zemlje karte; test objave preko dokumenta bez AL/XK za oba. Ostala čitanja
objavljenog (`installed`, `exchange_months`, `release`, `households`, `renewables`, `solar_capita`) već su
prošla nakon AX-1; `prices` je samo HR. Nakon spajanja: ponovno `eurostat-update`, i `projections` (pitati).

### AX-3 — web: pristup (2026-12-08, vlasnik: „javi kad završe pa kreni s AX-3”)
Inventar nakon `SCOPE_COUNTRIES` += AL, XK: tsc traži 10 zapisa (`COUNTRY_ANCHORS`, `COUNTRY_PRICE_ZONE`,
`COUNTRY_CENTER`, `COUNTRY_NAME_AT`, `usualFor_*` u hr/en, `inCountry` ×4 u `seo/copy.ts`, `seo/energyCopy.ts`,
test `countryView`). `Intl.DisplayNames` daje „Kosovo” / „Albanija” (hr), „Kosovo” / „Albania” (en).
- **AX-3a (mehanika i tekstovi):** #87
  - zapisi koje tsc traži; točke na karti po oku iz obrisa (AL ≈ 20,0 E 41,1 N; XK ≈ 20,9 E 42,6 N); zona
    cijene AL → `AL`, XK → `XK`;
  - „osam zemalja” i nabrajanja zemalja (hr/en: uvod, „O karti”, SEO opisi, `pageDoors`, `transition`) iz
    `SCOPE_COUNTRIES` (broj riječima i popis iz imena), ne upisano;
  - **rod:** „Kosovo” je srednjeg roda, a predlošci pišu „${zemlja} je proizvela / uvezla / imala”
    (`energyCopy`, `tradePages`, `projectionPages`): jedna pomoćna funkcija po šifri zemlje (ženski / srednji
    rod), s testom za XK; „na Kosovu” (ne „u Kosovu”);
  - stranice zemalja, energije, uvoza i izvoza i projekcija za AL/XK nastaju same gdje ima podataka
    (`hasTradePage`, `hasProjectionPage`); sitemap i `index.html` poveznice;
  - `TARGETS_2030` za AL/XK samo s izvorom (Energetska zajednica), inače bez cilja.
- **AX-3b (napomene uz podatke), razrada 2026-12-08 nakon runova AX-2 (vlasnik: „spoji #87 i kreni s AX-3b”):**
  ✔ #88 (tsc, ESLint, Prettier i cijeli vitest prolaze)
  - **Snaga (`data/installed.ts`, `seo/installed.ts`):** shema čita `behind` i `overlaps` (objavljeni
    `capacity.json` ih već ima). Stranice već pokazuju svaku zemlju s njezinom zadnjom godinom (Kosovo:
    početak 2023.); zemlja iz `behind` dobiva rečenicu da ENTSO-E za nju nema novijih podataka. Za svaku
    zemlju iz `overlaps.countries` rečenica iz polja zapisa (jedinice, MW, druga zemlja, godine): uz Srbiju
    „lignit uključuje TE Kosovo A i B (1.288 MW) na Kosovu, koje ENTSO-E za 2021.–2023. navodi i u snazi
    Kosova”, uz Kosovo obratno. **Zbroj regije:** web nigdje ne zbraja ENTSO-E snagu zemalja (provjereno:
    `installedCountry` je samo po zemlji), pa odluka 3 (a) za zbroj nema što mijenjati; vrijedi ako se zbroj
    ikad doda.
  - **Sunce po stanovniku (`data/solarCapita.ts`, `seo/transition.ts`):** shema čita `behind` (zadano `[]`:
    dokument bez tog polja nema zemalja koje zaostaju; objavljeni je iz runa prije AX-1). Zemlje iz `behind`
    u tablici ispod poretka, sa svojom godinom i bez mjesta; na stranici zemlje rečenica bez mjesta („novijih
    podataka Eurostat nema, pa zemlja nije u usporedbi”); slika za dijeljenje ostaje samo za uspoređene.
    Treba ručni run `eurostat-update` (tjedni je ponedjeljkom; zadnji 7. 12., prije AX-1): pitati vlasnika.
  - **Plin, tranzit (`seo/tradePages.ts`), općenito, ne samo za Albaniju:** kad je izvoz plina u istih
    dvanaest mjeseci barem 0,7 uvoza, rečenica „veći dio plina samo prolazi kroz zemlju: izvezeno X, u
    zemlji ostalo neto Y” i pločica „većinom tranzit”. Izmjereno (Eurostat, dvanaest mjeseci do jeseni 2026.):
    AL 0,99 (TAP), RS 0,78 (prema Mađarskoj), AT 0,60, HU 0,38, HR 0,35, SI 0,12, IT 0,02. Jedan mjesec nije
    mjera (AT do 1,66, HR u rujnu 0,58 zbog skladišta; L-100). Godišnja tablica Albanije i dalje pokazuje
    Eurostatov godišnji uvoz 0.
  - **Živi miks (`panels/MixCard.tsx`, `data/mix.ts` `LIGNITE_ONLY`):** Kosovo nije u popisu zemalja; ispod
    napomene redak zašto
    („Kosovo nije u popisu: ENTSO-E-u od 2024. prijavljuje samo proizvodnju iz lignita”), za zemlje karte
    bez žive proizvodnje koje imaju zapisan razlog (zasad samo XK).
  - **Stranica proizvodnje, općenito:** obnovljivi izvor koji zemlja ima u ranijoj potpunoj godini, a nema
    ga u zadnjoj potpunoj, dobiva rečenicu „od 2024. ENTSO-E za Kosovo nema hidroelektrana i vjetroelektrana, koje je
    prije navodio; udio obnovljivih izvora zato je manji od stvarnog” (izmjereno: XK hidro i vjetar `null`
    od 2024., lignit pun). Samo obnovljivi: na stvarnim podacima pravilo za sve izvore palilo se i za
    „ugljen” BiH (do 2021.) i Crne Gore (do 2017.), koji je na platformi postao lignit (L-100); s obnovljivima
    pali se samo za Kosovo.
  - **Albanija, proizvodnja:** ENTSO-E ima proizvodnju tek od 2026. (pokrivenost 2026. 0,53), pa nema potpune
    godine: stranice proizvodnje Albanije nema dok je ne bude („nema podataka, nema stranice”); ništa za
    mijenjati.
  - **Nalaz, izvan AX-3b (pipeline, AX-3c, vidi gore):** opterećenje Albanije od prosinca 2022. do studenog 2023. je
    oko četvrtine uobičajenog (npr. 2023-06: 136 GWh, 2024-06: 596 GWh) uz punu pokrivenost sati: pogreška
    izvora, koju pokrivenost ne hvata. Prijedlog: pipeline te mjesece Albanije objavljuje kao `null`, s
    dokazom u kodu (kao `OVERLAPS`). Pitati vlasnika.
  - **Nalaz, faktor sunca AL 0,24:** račun je ispravan; prosjek 2022. (0,30), 2023. (0,22) i 2024. (0,19), a
    2022. je visok jer je snaga te godine narasla peterostruko (23 → 100 MW), pa prosjek početka i kraja godine
    podcjenjuje snagu u pogonu. Bez promjene u AX-3b; moguće poboljšanje modela (medijan ili izostaviti godine
    rasta > 2×) je zasebna odluka.
- Provjera: tsc, ESLint, Prettier (samo promijenjene datoteke), cijeli vitest (`--testTimeout=60000`
  lokalno), e2e na CI-ju; preview.
- Napomena EU uz Kosovo (odluka 1) i opseg u `CLAUDE.md` ostaju za AX-4.

### AX-4 — tekstovi i dokumenti (2026-12-08, vlasnik: „javi kad je deploy gotov pa kreni s AX-4”)
- Napomena EU uz Kosovo (`seo/kosovo.ts`, službeni tekst iz akata EU na hrvatskom i engleskom): stranica
  zemlje Kosova (ispod uvoda) i „O karti” (ispod popisa zemalja); test da je nema na drugim stranicama.
- Web tekstovi s popisom zemalja već su iz AX-3a (broj riječima i nabrajanja iz `SCOPE_COUNTRIES`).
- README: opseg s napomenom, 18 granica, „deset zemalja” (Eurostat), živa proizvodnja s AL i bez XK (zašto),
  cijene AL/XK (ALPEX).
- `CLAUDE.md`: opseg deset zemalja (odluka 2).
- Stanje nakon spajanja svih koraka (provjereno uživo 2026-12-08): stranice zemalja, proizvodnje, uvoza i
  izvoza i projekcija za AL/XK postoje; napomene AX-3b vidljive; dnevna energija očišćena (AX-3c, backfill
  run 48065457856: AL 433, BA 24, ME 6, AT 2 dana); Eurostat (run 48069169285) i projekcije (run 48069208237)
  objavljeni s deset zemalja.

**Redoslijed:** AX-0 → AX-W → AX-1 → AX-2 → AX-3 → AX-4, svaki zaseban PR. Podaci idu na R2 neovisno o objavi weba, pa AX-W mora biti objavljen prije nego AX-1 počne objavljivati dokumente s AL/XK. AX-0 ne mijenja ništa što se objavljuje.
**Rizici:** dulji `osm-build` i `live-hourly` (više upita ENTSO-E; repozitorij je privatan, ~2000 minuta
mjesečno); AL/XK izvori na ENTSO-E mogu biti rupičasti (onda `missing`); prijevodi imena i padeži u tekstovima
stranica (`u Albaniji`, `na Kosovu`).
**Razmotreno i odbačeno:** jedan veliki PR (pretežak za pregled, a AX-0 može promijeniti AX-2); AL/XK samo
kao „granice izvan karte” (to već imamo, a zahtjev je pun opseg).

**Odluke vlasnika (potvrđeno 2026-12-07 uz plan):**
1. Napomena uz Kosovo: DA. Tekst je standardna EU napomena koju koriste Eurostat i ENTSO-E („Ovaj naziv ne
   dovodi u pitanje stajališta o statusu te je u skladu s RVSUN-om 1244/1999 i mišljenjem MSP-a o proglašenju
   neovisnosti Kosova.”) na stranici zemlje i u „O karti”. (Razmotreno: bez napomene, jer Hrvatska priznaje Kosovo.)
2. Opseg u `CLAUDE.md` mijenja se u AX-4 („deset zemalja”): potvrđeno.

## Faza G — geotermalna energija za sve zemlje (vlasnik 2026-12-07: „geotermalna poslije”, nakon AX-1)

Izviđanje 2026-12-07 (Eurostat API i jedan Overpass upit za brojanje, uživo): IT 5.675 GWh i 771,8 MW (2024.,
sve u Toskani); izravna uporaba (`nrg_bal_c`, RA200, FC_E + GHP) HU ≈ 7.000 TJ, IT ≈ 5.500, AT ≈ 1.200,
SI ≈ 600, HR 173, RS 67; BA, ME, AL, XK 0. Eurostat HR 2024. još vodi 10 MW (Velika 1 ne radi od 5/2023).
PPRD nije izravna toplina (uključuje paru za elektrane). OSM: `plant:source=geothermal` IT 24, HR 3, HU 1,
SI 1; `natural=hot_spring` IT 117, AL 40, HU 7, RS 7, AT 6, SI 4, BA 4, HR 2.
Odobrene stavke (redoslijed i plan razraditi prije koda):
- [x] G-1 Geotermalna statistika po zemlji i godini (Eurostat `nrg_bal_c`/`nrg_inf_epcrw`, CC BY 4.0).
- [x] G-2 Elektrane koje karta već ima (tehnologija `geothermal`, OSM/GEM) i u geotermalnom sloju i traci.
- [x] G-3 Mreža toplinskog toka (IHFC) na cijelom opsegu (deset zemalja), vidi „G-3 napravljeno” ispod.
- [ ] G-4 Termalni izvori iz OSM-a (`natural=hot_spring`, ODbL).
Izvan opsega za sada: mađarske bušotine i geotermalno grijanje (MBFSZ/DARLINGe, bez izričite licence:
prije uporabe pisana potvrda); ThinkGeoEnergy i EGEC (vlasnički); slovenske izoterme (samo jedna zemlja).

### Faza G — plan (2026-12-08, vlasnik: „kreni s Fazom G”; redoslijed potvrđen: „može, kreni s G-3”)
**Stanje (Faza 21):** `geothermal/current.json` (96 KB): 16 ručno uređenih lokacija, sve u Hrvatskoj
(`overrides/geothermal.yaml`); toplinski tok IHFC 2024 na mreži 0,1° u okviru `REGION` = 12–21,5° E,
41,5–47,5° N (287 mjerenja, 4.439 ćelija). Okvir ne pokriva zapadnu Austriju (od 9,5° E), istočnu Mađarsku
(do 22,9° E), južnu Italiju ni južnu Albaniju (do 39,6° N). Sloj, traka i stranica `/geotermalna-energija/`
pišu o Hrvatskoj.

**Redoslijed (svaki korak zaseban PR):**
1. **G-3 Toplinski tok na cijelom opsegu** (najmanji, samo podatak): `REGION` iz obrisa deset zemalja
   (≈ 6,5–23° E, 35,5–49° N; Toskana i Larderello unutra). Izmjeriti broj mjerenja, ćelija i veličinu
   dokumenta; ako prijeđe ~500 KB, ćelija 0,2° izvan Hrvatske ili samo ćelije unutar zemalja karte (odluka
   nakon mjerenja). Prikaz se ne mijenja, legenda ostaje „orijentacijski”.
2. **G-1 Statistika po zemlji i godini** (Eurostat, CC BY 4.0, isti obrazac kao `eurostat/households`):
   proizvodnja struje (`nrg_bal_peh`, RA200, GWh), instalirana snaga (`nrg_inf_epcrw`, RA200, MW) i izravna
   uporaba topline (`nrg_bal_c`, RA200, konačna potrošnja, TJ; bez dizalica topline, koje Eurostat vodi kao
   „ambient heat”). Novi dokument `eurostat/geothermal.json`, pipeline s pydantic provjerom (zemlja bez
   geotermalne = 0 s izvorom, ne nedostaje), `eurostat-update` ga objavljuje. Web: tablica zemalja na
   stranici geotermalne energije i rečenica na stranici zemlje gdje ima > 0. Zaostajanje kao `behind`
   (L-098), napomena HR 10 MW (Velika 1 ne radi od 5/2023, Eurostat je i dalje vodi).
3. **G-2 Geotermalne elektrane s karte u sloju i traci:** elektrane tehnologije `geothermal` (OSM/GEM, već u
   PMTiles i statistici zemalja; IT ~24, HR 3, HU 1, SI 1) pokazuju se i u geotermalnom sloju (isti izvor
   karte, filtar po tehnologiji, bez novog dokumenta), traka i stranica dobivaju zbroj po zemlji iz
   statistike buildova. Ručne lokacije (Hrvatska) ostaju svoj sloj; spoj s elektranama iste lokacije po
   udaljenosti, da se ne crtaju dvaput (provjeriti Veliku Ciglenu).
4. **G-4 Termalni izvori iz OSM-a** (`natural=hot_spring`, ODbL; IT 117, AL 40, HU 7, RS 7, AT 6, SI 4,
   BA 4, HR 2): najveći korak. Prijedlog: nova vrsta u `osm-build` (filtar kao `CHARGER_FILTER`, točke u
   PMTiles), sloj uključen uz geotermalni; atribucija ODbL već postoji. Alternativa: izvori u
   `geothermal/current.json` iz zasebnog Overpass upita (manje koda, ali drugi put do OSM-a i ovisnost o
   javnom Overpassu, koji pipeline inače ne koristi) — odbačeno.

**Razmotreno i odbačeno:** ručno proširiti `geothermal.yaml` na sve zemlje (stotine lokacija bez jednako
dobrih izvora; ostaje za Hrvatsku); ThinkGeoEnergy/EGEC (vlasnički).
**Rizici:** veličina dokumenta toplinskog toka (G-3); Eurostat RA200 miješa paru za elektrane i toplinu u
nekim stavkama (PPRD), pa se uzima samo konačna potrošnja; G-2 dvostruko crtanje HR lokacija.
**Provjera po koraku:** pytest/mypy/ruff ili tsc/ESLint/vitest; za G-1 i G-4 pravilo L-100 (pustiti na
stvarne podatke svih zemalja prije commita); za G-3 izmjerena veličina i pregled karte.

### G-3 napravljeno (2026-12-08)
- **Mjerenje (stvarni IHFC 2024):** okvir `REGION` = `config.REGION_BBOX` (5,5–24,5° E, 35–49,5° N; jedan
  izvor istine s kartom): 3.886 mjerenja (prije 287), 22.875 ćelija, 451 KB. Ispod praga od 500 KB, ali
  pregled karte je pokazao boju nad Njemačkom, Češkom, Rumunjskom i Grčkom te ravan rub na 24,5° E preko
  Rumunjske i Bugarske (i stari okvir je imao ravan rub, unutar Mađarske i Srbije).
- **Odluka vlasnika (2026-12-08): ćelije samo unutar deset zemalja + 0,2°** (~20 km preko granice i obale, da
  rubovi i obalno more zadrže boju). Mjerenja se i dalje čitaju iz cijelog okvira, pa ćelija uz granicu vidi i
  mjerenja susjeda. Rezultat: 9.222 ćelije, 191 KB (prije 4.439 i 96 KB). Odbačeno: samo kopno (6.938 ćelija,
  bez Jadrana, gdje mreža ima vrijednosti) i cijeli okvir bez rezanja.
- **Kod:** `heatflow.scope_area(index, scope)` (unija granica zemalja karte iz istog pinanog Natural Earth
  izdanja koji koristi build, `build.ensure_borders` + `build.load_index`, proširena za `CLIP_DEG`),
  `grid(points, area)` preskače ćelije izvan područja prije računa; `publish.collect` prima `paths` i prvo
  provjerava lokacije, pa granice, pa IHFC. Radni tok `geothermal-update` se ne mijenja (granice se skidaju u
  `data/reference`).
- **Brzina:** mjerenja po kantama od 1° (`_buckets`, `_near`; raspon dužine računat na geografskoj širini
  najdaljoj od ekvatora, gdje je stupanj najkraći). Na stvarnim podacima ćelije identične dosadašnjoj petlji
  „svaka ćelija × svako mjerenje” (22.875 od 22.875), 5,4 s umjesto 148 s.
- **Web:** bez promjene (zod shema ista, sloj se učitava tek kad je uključen); tekstovi o Hrvatskoj ostaju za
  G-1/G-2. Pregled: lokalni Vite s posrednikom za podatke, sloj na cijeloj regiji (Larderello, Panonski
  bazen, Sardinija, Albanija), ništa izvan deset zemalja.
- **Testovi:** +4 (okvir pokriva Larderello, Siciliju, Vorarlberg, Debrecen, Gjirokastër; kante nalaze
  svako mjerenje u radijusu, provjereno i namjerno pokvarenim kantama; rezanje uz granicu na malom skupu
  granica; stvarne granice: Larderello, Albanija, Austrija, Mađarska i Jadran unutra, Bavarska, Rumunjska i
  Solun vani, preskače se kad datoteke nema). ruff, mypy, pytest prolaze.
- **Nakon spajanja:** ručno pokrenuti `geothermal-update` (inače tek 5. u mjesecu).

### G-1 — statistika po zemlji i godini: pristup (2026-12-08, „ok, javi kad je geothermal objavljen pa kreni s G-1”)
- **Izmjereno na živom API-ju (2026-12-08), deset zemalja, sve imaju 2024.:**
  - `nrg_bal_peh` GEP RA200 GWh (ažurirano 2026-06-02): IT 5.675, HU 12, HR **0** (2023.: 20,6), AT 0,
    ostali 0.
  - `nrg_inf_epcrw` RA200 `plant_tec=CAP_NET_ELC` MW (2026-10-09): IT 771,8, HR **10**, HU 3, AT 0,25,
    ostali 0.
  - `nrg_bal_c` FC_E RA200 TJ (2026-08-27): HU 3.764, IT 4.452, SI 564, AT 559, HR 173, RS 67, ostali 0.
  - Zemlje bez geotermalne Eurostat vodi kao izričitu 0, ne kao prazninu, pa se 0 objavljuje kao podatak.
- **Pipeline `eurostat/geothermal.py`** (obrazac `solar_capita`, dijeli njegove `fetch`/`_table`/`_flag_labels`):
  godina zemlje ulazi samo ako ima sve tri brojke; `year` = zadnja godina koju imaju sve zemlje osim
  `behind` (zaostaju ≥ 2 godine, L-098). pydantic granice (GWh ≤ 20.000, MW ≤ 2.000, TJ ≤ 50.000, ≥ 0),
  zastavice Eurostata čuvaju se. Dokument `eurostat/geothermal.json`, toplina u TJ kao u izvoru. Objava
  odbija samo `year` koji ide unatrag i čita objavljeni dokument kao sirovi JSON (L-101).
  `energymap eurostat geothermal-fetch|-publish-r2|-publish-dir`, koraci u `eurostat-update.yml` iza
  sunca (neovisni o drugima, `!cancelled()` kao trade).
- **Web:** `data/geothermalStats.ts` (zod, `countryRecord`/`countryList`), prerender ga čita neobavezno.
  - Stranica `/geotermalna-energija/` (hr, en): odjeljak „Geotermalna energija u zemljama karte”, tablica
    za `year`: zemlja, struja (GWh), snaga elektrana (MW), izravna uporaba topline (GWh, iz TJ / 3,6),
    poredano po struji + toplini; zemlje sa svim nulama jednom rečenicom ispod tablice; zemlja iz `behind`
    sa svojom godinom. Općenito pravilo umjesto napomene samo za HR: **snaga > 0 a proizvodnja 0** →
    „prijavljena snaga, ali elektrane te godine nisu radile” (HR 10 MW, AT 0,25 MW u 2024.). Izvori: tri
    skupa s poveznicama, CC BY 4.0; `isBasedOn` u JSON-LD.
  - Stranica zemlje: rečenica u uvodu samo gdje je bilo koja brojka > 0 (struja, toplina ili snaga), s
    poveznicom na stranicu geotermalne energije.
- **Odbačeno:** dizalice topline (Eurostat ih vodi kao „ambient heat” RA600, nije geotermalna); bruto
  potrošnja RA200 (miješa paru za elektrane s toplinom, dvostruko s proizvodnjom struje); traka na karti
  (nije u planu G-1).
- **Rizik:** FC_E ne uključuje geotermalnu toplinu predanu u toplinske mreže kroz transformaciju (npr.
  daljinsko grijanje); tekst kaže „izravna uporaba (konačna potrošnja)”, ne „sva geotermalna toplina”.
- **Provjera:** pytest/mypy (`src tests scripts`)/ruff, vitest/tsc/eslint/prettier; L-100: pravila
  (nule, snaga bez proizvodnje, poredak, rečenica zemlje) pustiti na stvarni dokument svih deset zemalja
  prije commita, s primjerom gdje rečenica ne smije nastati (AL, BA, ME, XK).
- **Dorade nakon pregleda (prije koda):**
  - Stupac je **neto** snaga (`CAP_NET_ELC`). Za HR napomena iz izvora: Eurostat vodi 10 MW neto, popis
    lokacija 16,5 MW instalirano za Veliku 1, koja ne radi od 5/2023 (oba izvora navedena).
  - Pravilo „snaga > 0, proizvodnja 0” iznosi dvije brojke („prijavljeno 0,25 MW neto, proizvodnja 0 GWh u
    2024.”), bez zaključka o razlogu; razlog samo gdje ga daje izvor (HR, popis lokacija).
  - Poredak: struja, pa toplina, pa snaga (bez zbrajanja različitih veličina).
  - Rečenica na stranici zemlje samo kad stranica geotermalne energije postoji (`hasGeothermal`), kao
    `solarCapitaSentence` s `hasTransition`.
  - Tekstovi samo o Hrvatskoj: G-1 mijenja JSON-LD stranice (`spatialCoverage` deset zemalja, GWh/MW/TJ u
    `variableMeasured`, tri Eurostat skupa u `isBasedOn`) i opis stranice (spominje usporedbu zemalja);
    naslov i tekstovi trake na karti idu u G-2. „u regiji” vs „u okviru karte” čeka vlasnika.
  - `lastModified` stranice = kasniji od `generatedAt` lokacija i `retrievedAt` statistike.
  - Objava u radnom toku ovisi o ishodu vlastitog dohvata (`steps.<id>.outcome == 'success'`);
    `test_workflow_rules.py` nakon izmjene; sintetički dokument u `scripts/web_fixture.py` ako e2e/seo
    test traži odjeljak. Nakon spajanja ručno pokrenuti `eurostat-update`.
- [x] G-1 napravljeno (2026-12-08):
  - **Pipeline:** `eurostat/geothermal.py` (dijeli `fetch`/`_table`/`_flag_labels` sa `solar_capita`),
    `energymap eurostat geothermal-fetch|-publish-r2|-publish-dir`, koraci u `eurostat-update.yml` (objava
    ovisi o vlastitom dohvatu). Stvarni dokument: 2024., nitko ne zaostaje, 11 KB.
  - **Web:** `data/geothermalStats.ts` (`geothermalRows`, `usesGeothermal`, `idleCapacity`, TJ → GWh), stranica
    geotermalne energije dobiva tablicu zemalja (IT, HU, SI, AT, HR, RS), napomene za snagu bez proizvodnje (AT,
    HR; za HR uz zaustavljene elektrane iz popisa lokacija) i rečenicu o zemljama bez geotermalne (BA, ME, AL,
    XK); JSON-LD (deset zemalja, GWh, tri skupa), opis, `lastModified`. Rečenica na stranici zemlje (IT, HU,
    HR, AT, SI, RS; ne BA, ME, AL, XK). `listed` premješten u `markup.ts`.
  - **L-100:** odjeljak i rečenice izrađeni iz stvarnog dokumenta svih deset zemalja prije commita; testovi
    imaju slučajeve gdje rečenica ne smije nastati.
  - **Usput nađeno i popravljeno (L-104):** provjera `behind` u modelu mjerila je od godine usporedbe, a
    dokument se gradi od najnovije zemlje; ista greška u `solar_capita` (test pada bez popravka).
  - **Testovi:** pipeline +5 (+1 sunce), web +4 podaci, +4 stranica.
  - **Nakon spajanja:** ručno pokrenuti `eurostat-update` (sljedeći raspored je mjesečni).

### G-2 — elektrane s karte u geotermalnom sloju i traci: pristup (2026-12-08, „ok, javi kad je deploy gotov pa kreni s G-2”)
- **Izmjereno (gradnja 20261130T134045Z, `plants.ndjson.gz`):** 47 geotermalnih elektrana: IT 37 (914 MW u pogonu,
  zapisi OSM/GEM, neki dvaput: Travale i Travale 3 na istoj točki; „Termovalorizzatore TSN” u Trentu je spalionica
  krivo označena u OSM-u), HR 8, HU 3, SI 1 (bez snage). U HR se sudaraju s ručnim popisom: GEM vodi Veliku 1 kao
  „u pogonu 17,5 MW” (5,4 km od ručne točke; popis: ne radi od 5/2023), Draškovec kao „u pogonu 18,6 MW” (nikad
  izgrađen: EU je u 10/2025 povratila 14,74 mil. €, stečaj AAT Geothermae 4. 12. 2026.), Kutnjak-1 i Babina Greda
  nisu u popisu. Spoj po udaljenosti ne radi (Draškovec je 14,9 km od Legrada 1, a druga je elektrana).
- **Odluka vlasnika (2026-12-08): u Hrvatskoj vrijedi ručni popis**; elektrane s karte pokazuju se za ostale zemlje.
  Tekst o potencijalu: „u okviru karte” (umjesto „u regiji”).
- **Ručni popis (`overrides/geothermal.yaml`), +3 lokacije s izvorima:**
  - `draskovec`: zaustavljeno (napušten projekt), bez `electric_mw` (inače bi se brojala kao „elektrane koje
    trenutačno ne rade”, a nikad nije radila); bilješka: projektirano 18,6 MW struje, nikad izgrađena, potpora
    vraćena 10/2025, stečaj 12/2026. Izvori: eMeđimurje 12. 11. 2026. i 4. 12. 2026.
  - `babina-greda`: projekt (kao Slatina 2, koja također ima bušotinu), 15 MW (ENNA Geo; istražna bušotina od
    8/2025). Izvor: ThinkGeoEnergy 28. 8. 2025. Ne „istraživanje”: `totals().developing` broji istraživanja bez
    obzira na vrstu, pa bi elektrana ušla u „Gradove”, a njezini MW ne bi bili „u pripremi”.
  - `kutnjak`: projekt, 16 MW (Bukotermal, Varaždinska županija i Mali Bukovec; projektiranje i dozvole od
    4/2024). Izvor: ThinkGeoEnergy 26. 4. 2024. Mjesto Mali Bukovec (16,74, 46,29; GEM ga stavlja u Varaždin);
    Draškovec 16,68, 46,35; Babina Greda 18,54, 45,12 (Nominatim).
  - `reviewed` → 2026-12-08.
- **Karta:** novi sloj `geothermal-plants` (krug na `GRID_SOURCE`/`plants`, filtar `technology == geothermal` i
  `country != HR`), vidljiv uz geotermalni sloj, boja po fazi kao lokacije (u pogonu → `operating`, gradnja i plan →
  `project`), polumjer po snazi. Upisan u `INTERACTIVE_LAYERS` kao `plants`: klik otvara postojeće detalje
  elektrane, prelazak postojeći opis. Filtri karte (tehnologije, status, zemlje) na nj ne djeluju, kao ni na
  lokacije (sloj je tematski). Kad je uključen i sloj elektrana s tehnologijom `geothermal`, novi se sloj skriva
  (elektrane ih već crtaju; bez dvostrukih točaka i dvoznačnog klika). Pločice: elektrane < 100 MW postoje tek od z7, pa se u pregledu regije vidi samo
  toplinski tok; svjesno se ne mijenja `plant_minzoom` (promjena pločica i nova gradnja zbog jednog sloja).
- **Traka:** naslov ostaje, podnaslov dijeljenja ostaje „Hrvatska” (dijeli se popis lokacija, ne red elektrana); brojke Danas / U pripremi / Gradovi
  dobivaju oznaku „Hrvatska” (iz popisa); novi red „Elektrane na karti” po zemlji izvan HR iz `stats.json`
  (u pogonu MW i broj, u pripremi MW; zemlja ulazi po broju elektrana > 0, a bez objavljene snage piše „snaga nije
  objavljena”, npr. SI). `geoPotentialNote` „u okviru karte”, `geoScaleNote`
  bez „sjever i istok Hrvatske” (Panonski bazen i Toskana), `layer_geothermal_note` spominje elektrane s karte
  (OSM/GEM). Stats se učitava kao u `OverviewPanel` (isti `fetchJson`, zod).
- **Stranica `/geotermalna-energija/` (hr, en):** naslov i H1 za cijelu kartu („Geotermalna energija: Hrvatska i
  zemlje karte” / „Geothermal energy: Croatia and the map's countries”), opis; odlomak potencijala „u okviru karte”
  i bez „Topliji je Panonski dio na sjeveru i istoku” samo za HR; novi odjeljak „Elektrane na karti izvan Hrvatske”
  iz `site.stats` (zemlja, u pogonu MW i broj, u pripremi MW) s napomenom da su to zapisi OSM-a i GEM-a (instalirana
  snaga kako je zapisana, ne Eurostatova neto snaga gore). Hrvatski dio ostaje iz ručnog popisa.
- **Odbačeno:** spoj po udaljenosti i izričite veze na id elektrane (vlasnik); geotermalne elektrane iz HR na
  karti uz ručni popis; ispravak tehnologije u pipelineu (nema mehanizma; TSN se ispravlja u OSM-u).
- **Izvan opsega, za vlasnika:** GEM vodi Veliku 1 i Draškovec kao „u pogonu”, pa `stats.json` daje HR 36,1 MW
  geotermalne snage u pogonu (sloj elektrana, pregled, možda stranica zemlje), iako ne radi nijedna. Prijedlog:
  ispravak statusa za GEM elektrane (npr. `overrides/conflation.yaml` ili novi popis) — pitati vlasnika.
- **Rizici:** IT zbroj s karte (914 MW) veći od Eurostatove neto snage (772 MW) zbog dvostrukih zapisa i bruto
  snage: napomena na stranici i traci; gradnja bez AL/XK dok `osm-build` ne prođe (one ionako nemaju elektrana).
- **Provjera:** vitest/tsc/eslint/prettier; pytest/mypy/ruff za yaml (učitavanje popisa); L-100: red trake i
  odjeljak stranice iz stvarnog `stats.json` svih zemalja, sa slučajem gdje zemlja ne smije ući (HR, i zemlje bez
  elektrana); pregled sloja lokalno (Toskana na z8, Hrvatska bez dvostrukih točaka). Nakon spajanja ručno
  pokrenuti `geothermal-update` (novi popis).
- [x] G-2 napravljeno (2026-12-08):
  - **Popis lokacija:** +Kutnjak-1 (projekt, 16 MW, Mali Bukovec), Babina Greda (projekt, 15 MW), Draškovec
    (zaustavljeno, nikad izgrađen, bez `electric_mw`); `reviewed` 2026-12-08; zaglavlje datoteke kaže da u HR
    popis vrijedi umjesto elektrana s karte. U pripremi u HR sada 149 MW.
  - **Karta:** sloj `geothermal-plants` (elektrane s karte, `technology == geothermal`, zemlja ≠ `CURATED_COUNTRY`),
    klik i prelazak kao kod elektrana; skriva se kad sloj elektrana crta geotermalne.
  - **Traka:** brojke označene Hrvatskom („Hrvatska danas”, „U pripremi u Hrvatskoj”), red „Elektrane na karti”
    (IT 35 u pogonu, 914 MW; HU 2, 6,1 MW + 50 MW u pripremi; SI 1, snaga nije objavljena), „u okviru karte”;
    dijeljenje i dalje samo popis lokacija i toplinski tok (zato bez OSM/GEM u izvorima i s podnaslovom „Hrvatska”); zaustavljena lokacija bez snage ne piše „snaga nije objavljena”.
  - **Stranica:** naslov i H1 za Hrvatsku i zemlje karte, uvod „U Hrvatskoj u pogonu …”, potencijal „u okviru
    karte” (Panonski bazen i Toskana), odjeljak „Geotermalne elektrane na karti izvan Hrvatske” iz `stats.json`
    s napomenom o zapisima OSM/GEM, izvor u popisu; poveznica na kartu bez sloja elektrana (inače bi crtala
    GEM-ove HR elektrane uz popis).
  - **Pregled:** lokalni Vite s posrednikom: Toskana na z10 (elektrane u bojama faze), Hrvatska bez točaka s
    karte, oba sloja bez dvostrukih točaka.
  - **Testovi:** web +6 (podaci, stranica ×2, traka ×2, stil), pipeline: stvarni popis (Draškovec bez snage,
    nove lokacije); e2e naslov stranice ažuriran.
  - **Nakon spajanja:** ručno pokrenuti `geothermal-update` (novi popis). Pitanje za vlasnika: ispravak
    statusa GEM-ovih HR elektrana: tko uključi sloj Elektrane (nije zadan; zadani su samo dalekovodi) vidi u
    Hrvatskoj Draškovec i Veliku 1 kao elektrane u pogonu, uz popis koji kaže „nikad izgrađena” i „ne radi”.

### G-4 — termalni izvori iz OSM-a: pristup (2026-12-08, „može, kreni s G-4”; plan potvrđen: „može, kreni s G-4 tako”)
- **Izmjereno (Overpass, 2026-12-08, `natural=hot_spring` u deset zemalja):** 187 objekata (138 točaka, 45 putova,
  4 relacije); ime ima 98, temperaturu 7 (sve čisti brojevi: 22–80), `water_characteristic` 34 (sumporni 24,
  blato 8). Po zemljama otprilike IT 117, AL 40, HU 7, RS 7, AT 6, SI 4, BA 4, HR 2. Nijedan izvor nije na mjestu
  ručne lokacije (najbliži 14 km), a izvor je prirodna pojava, ne projekt: bez spajanja s popisom lokacija.
  Dokument ≈ 12 KB.
- **Promjena u odnosu na plan Faze G (moj prijedlog):** plan je predlagao izvore kao novu vrstu u PMTiles. Za
  187 točaka to znači novu arhivu ili sloj pločica, odabir, panel detalja, pretragu, razlike i ~30 datoteka s
  popisima koje testovi zaključavaju. Umjesto toga **mali proizvod gradnje `springs.json`** (kao `nearby.json`),
  isti `osm-build`, ista licenca (ODbL), bez javnog Overpassa.
- **Pipeline:**
  - `config.EXTRACTION_FILTER` dobiva par `natural=hot_spring` (vozi se na postojećem prolazu, kao cjevovodi:
    bez još jednog čitanja svih PBF-ova; mijenja se samo otisak filtra).
  - `osm/tags.py` `hot_spring(tags)`, `osm/extract.py` zadnji u lancu (iza cjevovoda): točka ili točka na
    površini (`_point_of`), zemlja `country_of_point` unutar opsega; `ExtractResult.springs`, `merge`, `counts`
    (`springs` kao neobavezan sloj: čuvar pada > 10 % i nestanka vrijedi i za nj).
  - `schema.py` `HotSpring` (pydantic: `id` osm:…, `name`, `temperature_c` 0–150 ili None, `country`,
    `location`, `provenance` ODbL); temperatura se čita samo kao broj (s „°C” ili bez), inače None i brojač.
  - `build.py` piše `springs.json` (`version`, `source`, `license`, `retrievedAt`, redovi
    `[lon, lat, country, name, temperatureC, id]`); `publish.py` `OPTIONAL_PRODUCTS` i ključ `springs` u
    `current.json`. Testovi: `sample.osm` +izvori (točka s temperaturom, put bez imena, jedan izvan opsega),
    točni popisi u `test_build`/`test_publish`; e2e podaci (`web_fixture.py`) ga dobivaju sami iz gradnje.
- **Web:**
  - `data/current.ts` `springs` neobavezan (starije gradnje); `data/springs.ts` (zod, učitavanje, značajke, broj po
    zemlji).
  - Isti GeoJSON izvor kao lokacije (`GEOTHERMAL_SOURCE`, značajke sa svojstvom `spring`) i krug `geothermal-springs` (mala točka, vlastita boja u paleti, svijetla i tamna),
    vidljiv uz geotermalni sloj, ispod lokacija; opis pri prelasku: ime (ili „Termalni izvor”), temperatura ako
    je ima, „OpenStreetMap”. Bez klika (nema panela; ODbL atribucija karte već postoji).
  - Traka: red „Termalni izvori (OpenStreetMap)”: ukupno i po zemlji; legenda sloja dobiva točku izvora.
  - Stranica `/geotermalna-energija/`: kratak odjeljak „Termalni izvori” s brojem po zemlji i izvorom (ODbL);
    prerender čita `springs.json` neobavezno (bez njega stranica kao dosad).
- **Odbačeno:** nova vrsta u PMTiles (puno koda za 187 točaka); zaseban prolaz filtra (10 čitanja PBF-a više);
  javni Overpass u pipelineu (plan Faze G); spajanje s popisom lokacija (druga vrsta stvari).
- **Rizici:** izvori postoje tek nakon sljedeće gradnje (`osm-scheduled` ponedjeljkom ili ručni `osm-build`
  nakon spajanja, uz pitanje vlasniku); OSM bilježi i hladne „hot_spring” (22 °C) i blatne izvore: tekst kaže
  „termalni izvori kako ih bilježi OpenStreetMap”, ne tvrdi temperaturu.
- **Provjera:** pytest/mypy/ruff, vitest/tsc/eslint/prettier; L-100: prefilter i extract pustiti lokalno na
  stvarne PBF-ove koji postoje (AT, BA, HR, SI: očekivano ≈ 6, 4, 2, 4) i usporediti s Overpassom; čitanje
  temperature na svih 187 oznaka; pregled sloja lokalno (Toskana, Albanija).
- [x] G-4 napravljeno (2026-12-08): pipeline `HOT_SPRING_TAGS` u `EXTRACTION_FILTER`, `tags.hot_spring` i
  `parse_temperature_c` (broj 0–150, s „°C” ili bez), `schema.HotSpring`, `extract._add_hot_spring` (zatvoreni put
  ostavlja površini, brojači `hot_spring_without_geometry` i `hot_spring_temperature_unread`), `springs.py`
  (`springs.json`, v1), `build.py`, `publish.py` (`OPTIONAL_PRODUCTS`, ključ `springs`). Web: `data/springs.ts`
  (zod, `springFeatures`, `withSprings`, `springsByCountry`), sloj `geothermal-springs` ispod lokacija (filtar
  lokacija isključuje `spring`), `springTooltip`, točka u legendi, red u traci, odjeljak „Termalni izvori” na stranici i izvor.
  Odstupanje od plana: umjesto vlastitog GeoJSON izvora isti izvor kao lokacije, sa svojstvom `spring` (jedan
  izvor, jedna vidljivost, bez novog učitavanja u karti). L-100 na stvarnim PBF-ovima: AT 6, BA 4, HR 2, SI 4,
  kao Overpass; Jokobanja 52 °C, Max-Quelle 40 °C. Provjere: ruff, mypy, pytest; tsc, ESLint, Prettier, vitest
  (158 datoteka, 1136 testova). Izvori su na karti tek nakon sljedećeg `osm-build` s objavom.

## Provjera granica builda u `validate.py` — PLAN 2026-12-09 (vlasnik: „dodaj provjeru granica u validate.py”; potvrđeno: „može, kreni s provjerom granica”)

**Cilj:** build koji ima objekt izvan svoje zemlje ili izvan karte ne objavljuje se (otvorena stavka od 2026-11-16,
L-068: dva grada GCoM-a u Jemenu i Iranu).

**Mjerenje na objavljenim buildovima (L-100)** `20261208T231834Z` (svi slojevi) i `20261209T064145Z` (180 izvora),
udaljenost od poligona Natural Earth:
- Točke od svoje zemlje: punionice, trafostanice, gradovi, lokacije, izvori ≤ 0,25° (obalna tolerancija);
  platforme ≤ 0,61°; EMODnet pučinske VE ≤ 0,76°, osim **Monopoli** (`emodnet:windfarms/218`, IT, 19,36° E
  39,06° N, 1,23° od Italije, kraj Krfa; grad Monopoli je na 17,3° E 40,95° N). EMODnet zemlju dodjeljuje po
  poligonu, a kad ga nema, po imenu iz izvora, bez provjere udaljenosti. (Ispravak 2026-12-09: GEM ne, on zemlju
  uzima po položaju i izostavlja jedinice izvan opsega, `gem_outside_scope`; vidi L-106.)
- Vodovi i cjevovodi (svaka točka od unije deset zemalja): podmorski kabeli ≤ 0,82°; **BRUA** (`osm:way/220422601`,
  RO–HU, cijeli put do 25,69° E, 2,93°) i **GALSI** (`osm:way/297761445`, prema Alžiru, 2,06°). OSM put se
  uzima cijeli kad dira opseg, pa prelazi i `REGION_BBOX`; zbog BRUA `tiles.grid.bounds` seže do 25,69° E.
- Sam okvir `REGION_BBOX` premalo hvata (točka u Grčkoj, Sjevernoj Makedoniji ili Tunisu prolazi) i odbio bi
  današnji build zbog BRUA.

**Pristup**
1. `validate.check_bounds` (čista funkcija, kao `check_counts`): za svaki sloj `ExtractResult` (vodovi, trafostanice,
   elektrane, cjevovodi, distribucija, podatkovni centri, punionice, ekstrakcija, izvori, gradovi):
   - točka: unutar poligona svoje zemlje ili do `OFFSHORE_TOLERANCE_DEG` (1,0°) od njega;
   - vod i cjevovod: svaka točka unutar `MAP_BBOX` (dio svijeta koji karta uopće prikazuje); da dira opseg,
     već osigurava dodjela zemalja.
   Problem navodi sloj, id, izvor, koordinatu i udaljenost (najviše 5 po sloju + ukupan broj).
2. `build()`: problemi `check_counts` i `check_bounds` zajedno u jednom `BuildValidationError`, prije objave.
3. **Monopoli:** EMODnet točka dalje od 1,0° od zemlje koju joj daje ime izostavlja se i broji
   (`marine` statistika, zapis u logu), kao gradovi po L-068; build se zbog nje ne odbija. Prije koda pogledati
   zapis u EMODnetu (možda planirano plutajuće polje s krivom koordinatom).

**Alternative:** samo `REGION_BBOX` (odbija BRUA, propušta susjede); rezanje vodova i cjevovoda na okvir (mijenja
objavljene podatke, `length_km` i zemlje; zasebna odluka); zastavica `--allow-out-of-bounds` (ne predlažem:
OSM točke bez zemlje već se izostavljaju pri dodjeli, a OSM put bi morao seći 12° izvan opsega).

**Datoteke:** `pipeline/src/energymap/validate.py`, `build.py`, `marine/emodnet.py`, testovi
`tests/test_validate.py`, `tests/test_build*.py`, `tests/test_emodnet*.py`.

**Rizici:** novi izvor ili mapper može zaustaviti `osm-scheduled` dok se ne popravi (poruka kaže točno što);
trajanje provjere na ~380.000 objekata (STRtree po zemlji, mjereno lokalno prije spajanja).

**Provjera:** pytest (točka u zemlji, 0,3° na moru, 1,5° na moru, zamijenjene koordinate, vod do `MAP_BBOX` i
preko, izvori i gradovi kao izvori koji sami navode zemlju), mypy, ruff; skriptom provjeru pustiti na oba
objavljena builda: očekivano 0 problema nakon izostavljanja Monopolija.

**Izvan opsega:** BRUA rasteže prvi pogled karte (`tiles.grid.bounds` do 25,69° E); popravak (granice prvog pogleda
iz opsega, ne iz pločica) zasebna je stavka ako je vlasnik želi.
- [x] Napravljeno (2026-12-09): `CountryIndex.distance_deg` (i `is_in_or_near` preko nje), `validate.Placed` i
  `check_bounds`, `build.placements` (svi slojevi `ExtractResult`, test da nijedan ne ostane izvan provjere),
  `build()` spaja probleme `check_counts` i `check_bounds` u jedan `BuildValidationError`; EMODnet izostavlja i broji
  vjetroelektranu dalje od 1,0° od zemlje po imenu (`windfarms_far_from_country`). Odstupanje od plana: svi
  današnji izvori (OSM, GEM, EMODnet, gradovi, podatkovni centri) već provjeravaju položaj, pa je provjera zadnja
  linija za sljedeći izvor; test na razini gradnje zato podmeće zapis, ne GEM-ov red. L-100 na stvarnim podacima:
  259.674 objekta objavljenog builda i 180 izvora za 3,6 s, jedini problem Monopoli; pravi EMODnet: zadržano 118,
  izostavljen samo Monopoli. Provjere: ruff, mypy `src tests scripts`, pytest (osim dvaju `test_tiles` koji na
  Windowsima padaju i bez ove promjene).

## Prvi pogled karte iz opsega zemalja, ne iz pločica — PLAN 2026-12-09 (vlasnik: „popravi prvi pogled karte zbog BRUA”; potvrđeno: „može, kreni s popravkom prvog pogleda”)

**Problem:** karta se prvi put namješta (`firstViewBounds`), ograničava povlačenje (`regionMaxBounds`, ±12°/±8°) i opisuje
za tražilice (`spatialCoverage`, JSON-LD) po `current.tiles.grid.bounds`, a to je opseg podataka u pločicama iz zaglavlja
PMTiles. Plinovod BRUA (OSM put cijeli, kroz Rumunjsku) gura istočni rub na 25,69° E: [6,66; 35,51; 25,69; 48,99].
Opseg deset zemalja (Natural Earth, unija poligona): **[6,603; 35,489; 22,985; 49,01]**, razlika je samo istok (−2,7°).

**Pristup (opseg zemalja iz pipelinea):**
1. `build.py`: manifest dobiva `regionBounds` = granice unije poligona zemalja u opsegu (`CountryIndex`, zaokruženo na
   6 decimala), isti izvor kao obris regije na karti.
2. `publish.pointer_document`: `regionBounds` iz manifesta u `current.json` kad postoji (stari buildovi ga nemaju).
3. Web: `data/current.ts` zod `regionBounds` neobavezan (četiri broja); jedna funkcija `regionBounds(current)` =
   `current.regionBounds ?? current.tiles.grid.bounds`; koriste je `App.tsx` (prvi pogled i granice povlačenja) i
   `seo/site.ts` (`spatialCoverage`).

**Alternative:** rezati BRUA i ostale putove na okvir (mijenja objavljene podatke, odbijeno kod provjere granica);
fiksni okvir u webu (dvostruki izvor istine uz `config.SCOPE_CODES`, pa ga treba ručno pratiti); računati iz
`outlines.json` u pregledniku (dodatno učitavanje prije prvog prikaza).

**Datoteke:** `pipeline/src/energymap/build.py`, `publish.py`, testovi `test_build.py`, `test_publish*.py`;
`web/src/data/current.ts`, `app/App.tsx`, `seo/site.ts`, njihovi testovi; e2e podaci se grade iz pipelinea.

**Rizici:** pločice izvan opsega (BRUA u Rumunjskoj) i dalje se crtaju, samo prvi pogled ne bježi na istok; granice
povlačenja (opseg ±12°) i dalje pokrivaju BRUA. Učinak je na karti tek nakon sljedeće gradnje s objavom; do tada web
koristi `tiles.grid.bounds` kao sad.

**Provjera:** pytest/mypy/ruff (manifest i `current.json` s i bez `regionBounds`), vitest/tsc/ESLint/Prettier (zod i
pričuva), lokalno na objavljenom `current.json` uz dodani `regionBounds`: prvi pogled desktop i mobitel prije/poslije.
- [x] Napravljeno (2026-12-09): `CountryIndex.bounds_of`, manifest `regionBounds` (`build.py`), `current.json`
  `regionBounds` kad ga manifest ima (`publish.pointer_document`); web `CurrentSchema.regionBounds` (neobavezan) i
  `regionBounds(current)` s pričuvom na `tiles.grid.bounds`, u `App.tsx` (prvi pogled, granice povlačenja) i
  `seo/site.ts` (`spatialCoverage`). Stvarni opseg deset zemalja: [6,602728; 35,489244; 22,984571; 49,009774].
  Provjere: ruff, mypy `src tests scripts`, pytest (osim dvaju `test_tiles` na Windowsima); tsc, ESLint, vitest;
  `web_fixture.py` prolazi gradnju. Na karti nakon sljedećeg `osm-build` s objavom.

## Planirani prijenosni projekti: provjera licencija — 2026-12-09 (vlasnik: „može, kreni s provjerom licencija za TYNDP”)

Tri izvora, uvjeti čitani na izvoru (citati provjereni u izvornom HTML-u):
- **ENTSO-E TYNDP — ne bez pisane dozvole.** https://www.entsoe.eu/about/legal-and-regulatory/disclaimer, t. 3: preuzimanje
  „only for non-commercial, personal use”; „you may not distribute, modify, … reuse, reproduce, publish, license, create
  derivative works from … without ENTSO-E's written permission”. TYNDP stranice nemaju drugu licenciju. Podaci su ipak
  najbolji: `https://tyndp2024.entsoe.eu/api/maps/all` je GeoJSON s trasama i trafostanicama (363 obilježja, 206
  projekata; 43 dodiruju opseg, npr. 343 CSE1 Lika–Melina/Konjsko/Tumbri i Banja Luka–Lika, 243 Sombor–Ernestinovo,
  227 Transbalkanski koridor). Vlasnik šalje upit za dozvolu na tyndp@entsoe.eu (nacrt 2026-12-09: karta, stranice
  projekata, preuzimanja pod ODbL-om, navođenje izvora). **Bez pisanog odgovora nema TYNDP-a u buildu.**
- **EK PCI/PMI — dopušteno uz navođenje izvora.** CINEA (https://cinea.ec.europa.eu/…/pci-transparency-platform_en):
  „Information displayed at the viewer is downloadable and it can be reused if reference is mentioned.” Sadržaj EK općenito
  CC BY 4.0 (pravna obavijest EK). Popis: Delegirana uredba (EU) 2026/764 (drugi popis, primjenjuje se od 29. 4. 2026.;
  prilog prema dokumentu Vijeća ST-16256-2025-ADD-1). U opsegu npr. 2.4 Würmlach–Somplago, 2.8 Lienz–Veneto, 2.12 PMI
  Pannonski koridor (RS–HU), 2.14 i 2.19 (IT), 2.22 Kozjak (SI), 2.25 PMI drugi Villanova–Lastva (IT–ME), 12.5 GreenSwitch
  (AT, HR, SI; jedini HR projekt). ArcGIS servis preglednika (`webgate.ec.europa.eu/getis/rest/services/TENTEA/TP_PCI_ALL/
  MapServer`) 2026-12-09 automatskim zahtjevima vraća „Server temporarily unavailable”: polja, geometrija i uvjeti servisa
  **nisu provjereni**.
- **Energetska zajednica PECI — dopušteno uz navođenje izvora, ODbL nejasan.** https://www.energy-community.org/disclaimer.html:
  „Reproduction is authorised, provided the source is acknowledged, save where otherwise stated.” Bez koordinata (samo
  krajnje TS i duljine); usvojeni popis 2026. (odluka 2026/16/MC-EnC) objavljen bez priloga. Popis 2024.: E01 Trebinje–
  Perućica (BA–ME), E04 Transbalkanski koridor, E06 AL–XK 400 kV, E07 albanski prsten.

**Sljedeći korak (vlasnik: „može, kreni s PCI/PMI dok čekamo”):** pogledati ArcGIS servis EK-a (ponovni pokušaj ili kroz
preglednik); plan PCI/PMI tek kad se zna ima li trasa i uvjeta servisa.

## Faza U — projekti s popisa Unije (PCI/PMI) na karti, shematski — PLAN 2026-12-09 (vlasnik: „može, kreni s planom bez geometrije”; čeka potvrdu)

**Cilj:** prijenosni i skladišni projekti od zajedničkog (PCI) i uzajamnog interesa (PMI) s popisa Unije koji dodiruju
deset zemalja, na karti kao **shematski prikaz**: ravna crta između krajnjih trafostanica koje pravni tekst imenuje,
ne trasa. Bez statusa i godine puštanja: popis ih ne navodi, pa karta kaže samo „na popisu Unije (PCI/PMI)”.

**Izviđanje (2026-12-09):** prilog (dokument Vijeća ST-16256-2025-ADD-1) imenuje krajnje točke. U opsegu: 1.11 Kaunertal
(AT, skladište), 1.19 ELMED (IT–TN, PMI), 1.23 Montalto–Avenza (IT), 1.28–1.31 RHE Villarosa, Taccu Sa Pruna, Favazzina,
Serra del Corvo (IT), 1.35 Medlink (IT–DZ/TN, PMI), 2.1.1 Isar/Altheim/Ottenhofen–St. Peter, 2.1.3 Westtirol–Zell/Ziller,
2.1.4 Pleinting–St. Peter, 2.4 Würmlach–Somplago, 2.5.1 Józsa–Oradea, 2.5.7 Nădab–Békéscsaba, 2.8 Lienz–„Veneto region”,
2.12 Subotica–Sándorfalva (PMI), 2.14 Villanova–Fano, 2.15 Lienz–Obersielach, 2.17 Galatina–Thesprotia, 2.18 St. Peter–
Dürnrohr, 2.19 Foggia–Forlì, 2.20 Sajóivánka–Rimavská Sobota, 2.22 RHE Kozjak (SI), 2.25 drugi Villanova–Lastva (PMI),
2.26 Bobov Dol–Leskovac 2 (PMI); pametne mreže 12.3, 12.5 GreenSwitch (AT, HR, SI), 12.6, 12.7. Imena u objavljenim OSM
trafostanicama: Würmlach, Somplago, Lienz, Obersielach, Westtirol, Józsa, Sándorfalva, Sajóivánka, Lastva (HVDC),
Galatina, Avenza, Suvereto, La Spezia nađeni; više kandidata za Villanova, St. Peter, Dürnrohr, Fano, Foggia, Forlì;
Subotica i Leskovac 2 nisu (vjerojatno ćirilica); od RHE samo Kozjak (GEM, planirano).

**Pristup**
- **U-0 (preduvjet objave):** potvrditi broj akta i tekst priloga u Službenom listu (EUR-Lex automatskim zahtjevima vraća
  provjeru za robote, Cellar 404 za `2026/764`): kroz preglednik. Do potvrde se ništa ne objavljuje.
- **U-1 ručni popis** `overrides/union_projects.yaml` (kao `datacenters.yaml`: prazno se ne nadopunjuje iz sjećanja):
  po projektu `code` (npr. „2.25”), `list` (PCI | PMI), `act` (uredba), `name` (definicija iz priloga), `knownAs`,
  `kind` (interconnector | internal_line | storage | smart_grid), `countries`, `endpoints` (ime iz priloga, zemlja,
  `[lon, lat]` i OSM id trafostanice ili elektrane iz koje je točka uzeta, ODbL). Pravila: crta samo kad prilog imenuje
  obje krajnje točke i obje su nađene u OSM-u (ili izvor lokacije za RHE); inače projekt ide u popis bez geometrije
  (ELMED „Tunisia node”, 2.8 „Veneto region”, pametne mreže). Dvoznačna imena (Villanova, St. Peter…) bira se ručno,
  po naponu iz priloga i karti, s razlogom u komentaru.
- **U-1 pipeline** `union.py` (pydantic): čita popis, provjerava (zemlje, svaka točka do 1,0° od svoje zemlje kao
  `check_bounds`, bar jedna zemlja u opsegu, jedinstveni `code`), piše `union.json` (v1, izvor „European Commission,
  Union list of PCIs and PMIs”, licencija CC BY 4.0 / ponovna uporaba uz navođenje izvora, `retrievedAt`); `build.py` i
  `publish.py` (`OPTIONAL_PRODUCTS`, ključ `unionProjects`). Datoteka s greškom ruši build glasno (kao `datacenters.yaml`).
- **U-2 web:** `data/unionProjects.ts` (zod), sloj „Projekti EU (PCI/PMI)” isključen po zadanom: isprekidana crta
  (druga boja od OSM „planiranih” vodova), krug za skladište; opis i detalji kažu „shematski: ravna crta između
  krajnjih točaka, ne trasa”; oznaka, popis (PCI/PMI), naziv, zemlje, poveznica na akt; izvor u atribuciji; red u legendi.
- **U-3 (zasebno, po želji):** stranica `/planirani-projekti/` s popisom (i onih bez geometrije), HR i EN.

**Alternative:** čekati ArcGIS servis EK-a (trase, ali nedostupan i neprovjereni uvjeti); automatsko spajanje imena s
OSM-om (dvoznačno na 6 od ~25 imena, ćirilica: ručno je pouzdanije); crtati „Veneto region” do središta regije
(izmišljena točka, odbijeno).

**Datoteke:** `overrides/union_projects.yaml`, `pipeline/src/energymap/union.py`, `build.py`, `publish.py`, testovi;
`web/src/data/unionProjects.ts`, `map/layers.ts`, legenda, tooltip, detalji, i18n (hr, en), e2e fixture
(`scripts/web_fixture.py`, pazeći na L-107).

**Rizici:** crta se može pročitati kao trasa (zato isprekidana, drugačija boja i tekst „shematski”); popis se mijenja
svake dvije godine (pregled pri novom popisu, zapis `reviewed`); krajnja trafostanica se u OSM-u preimenuje ili
premjesti (točka je spremljena s OSM id-om, pa se vidi odakle je).

**Provjera:** pytest/mypy/ruff (prazan popis, kriva zemlja, točka daleko od zemlje, dupli kod, projekt bez geometrije),
vitest/tsc/ESLint/Prettier, e2e (sloj, detalji, legenda); L-100: svaka točka provjerena na objavljenim OSM podacima.

**Stanje 2026-12-09 (vlasnik: „može, kreni s U-1 i U-2”)**
- [x] U-1: `overrides/union_projects.yaml` (30 projekata, 9 nacrtanih, svaki nenacrtani s razlogom), `union.py`,
  `build.py` (provjera točaka, `union.json`, izvor „eu” u atribuciji), `publish.py` (`unionProjects`), `cli.py`
  (`--union-projects`), testovi (20), fixture `union_sample.yaml` za e2e.
- [x] U-2: `data/unionProjects.ts` (zod; adresa akta samo https jer je poveznica), sloj `union` (isprekidana crta u
  vlastitoj boji, prsten za skladište), tooltip na prelazak i dodir („shematski … ne trasa”), red u legendi (broj
  nacrtanih od svih, poveznica na akt), napomena uz prekidač, izvor „eu” (hr/en). Bez `unionProjects` u
  `current.json` sloj nema prekidač (`unpublished`). Testovi: vitest 1149 prolazi; `e2e/union.spec.ts` se izvodi u CI-ju
  (lokalno nema preglednika Playwrighta ni tippecanoea).
  Odstupanje od plana: nema kartice s detaljima ni odabira projekta (nije u pločicama, nema što otvoriti); tooltip je
  naslovljen nazivom „poznat kao” kad postoji, pa službeni naziv tada ne piše; poveznica na akt je u legendi, ne uz
  svaki projekt. Projekt je zadnji u redu na prelasku i dodiru: krajnje točke su trafostanice i elektrane karte, koje
  zadržavaju svoj tooltip i klik. Detalji po projektu idu uz U-3 ako se radi.
- [x] U-0 (vlasnik 2026-12-24: „da, potvrdi popis EU projekata i pripremi PR”): akt je Delegirana uredba (EU) 2026/764 od
  1. 12. 2025., SL L, 2026/764, 9. 4. 2026. EUR-Lex je sada čitljiv. Svih 30 stavki uspoređeno s prilogom: 28 istih, dvije
  tiskarske razlike ispravljene (2.5.7 Bekescsaba, 2.15 „Lienz, Malta and Obersielach”); nijedan elektroenergetski projekt
  u opsegu ne nedostaje, oznake PCI/PMI točne. Izvan opsega ostaju vodik, CO2 i plin (npr. 14.2 pametna plinska mreža HR–SI).
- [x] `--union-projects ../overrides/union_projects.yaml` u `osm-build.yml` i `osm-scheduled.yml`, s testom
- [ ] probna izgradnja, spajanje i provjera sloja nakon objave
- [x] Krajnje točke izvan deset zemalja (vlasnik 2026-12-24: „da, dodaj tih pet projekata u #267”): ucrtani 2.1.4, 2.5.1,
  2.5.7, 2.20 i 2.26, sada 14 od 30. Bez crte ostaju 2.17 (nova trafostanica u Tesprotiji) i 1.35 (Annaba, Marsa Dhib):
  nije nađen izvor s položajem.
- [ ] U-3: plan u odjeljku „Stranica „Planirani projekti” (U-3)”.

## Ručni osm-build: drugi pokušaj preuzimanja na novom runneru, i D-4 — PLAN 2026-12-09 (vlasnik: „može, kreni s osm-build i D-4”)

**Nalaz (mjereno na logovima):**
- Tri pada `osm-build` 9. 12.: runneri 3.42.157.123/.136/.145, Geofabrik odbija IPv4 za 0,7 s (curl exit 7), IPv6
  nema puta; jutarnji uspjeh istog dana s 51.8.153.120 (HTTP 200). Isto kao L-082: ovisi o runneru, ne o kodu.
- **D-4 (osm-scheduled 7. 12.):** `download` na 3.41.210.132 odbijen; `download-again` na 172.208.62.173 prošao
  (HTTP 200) i preuzimao HR–ME oko 1,3 MB/s, počeo Italiju (2,26 GB) u 13:17 i u 13:59 ga je zaustavio
  `timeout-minutes: 60`. Nije bilo vrtnje ponavljanja: ograničenje je premalo za spor runner. Cijelo preuzimanje je
  ~4,4 GB (IT 2,26, AT 0,82); trajalo je 12 min (9. 12.), 21 min (30. 11.), a pri 1,3 MB/s treba ~60 min.

**Pristup**
1. `osm-build.yml` dobiva strukturu `osm-scheduled.yml`: posao `download` (dijagnostika, `continue-on-error`,
   izlaz `ok`), `download-again` na novom runneru kad prvi ne uspije, a `build` uzima izvatke iz cachea ovog
   pokretanja (`osm-raw-${{ github.run_id }}`, `fail-on-cache-miss`) i sam ne ide na Geofabrik. Zemlje iz unosa
   `countries` idu u oba preuzimanja.
2. `timeout-minutes` za oba posla preuzimanja 60 → 120 u oba radna toka (D-4).
3. `test_workflow_rules.py`: test „drugi pokušaj na drugom runneru” parametriziran za oba radna toka (posao gradnje
   `update` odnosno `build`), plus provjera da je ograničenje preuzimanja ≥ 120 min.

**Alternativa (odbijena za sada):** zajednički `workflow_call` tok za preuzimanje, bez dupliciranja ~40 redaka
YAML-a. Mijenja `osm-scheduled` (i pravila o prekidaču rasporeda u testovima) tik pred ponedjeljak, a ne može se
isprobati na grani bez objave; kopija s testom koji drži oba toka istima je manji rizik. Prisilni IPv4: isključen
(L-082, L-087, L-113).

**Rizici:** cache od ~4,4 GB po pokretanju (GitHub limit 10 GB po repozitoriju, stari unosi se brišu); ručni build na
grani pokreće se bez objave.

**Provjera:** pytest (`test_workflow_rules`), actionlint ako je dostupan; ručni `osm-build` na grani **bez objave**
(`publish=false`) mora proći preuzimanje (ili drugi pokušaj) i build.

## Faza V — vidljivost i prvi dojam (SEO, GEO, UX) — PLAN 2026-12-11 (vlasnik: „sagledaj SEO i GEO … pa frontend i UX”; „kad stigne UX, piši plan”; potvrđeno 2026-12-11: „može, pushaj i kreni s V-1”)

**Izvor:** tri pregleda živog `gridatlas.eu` 11. 12. (samo čitanje): tehnički SEO (puzanje bez JS-a, svih 8 642
URL-ova iz sitemapa), GEO (AI tražilice) i brzi UX prolaz (Claude in Chrome, desktop i 500 px; 390 px nije išlo).
Tehnička osnova je zdrava (canonical, hreflang, 308/404, sitemap, robots za AI botove, `llms.txt`, `index.md`, API,
„Kako citirati”), pa se ne dira. Problem je **sadržaj**: brojke miješaju pogon i plan, a AI ih citira doslovno.
Provjereno u kodu prije pisanja (L-106): `web/index.html:9` i `copy.ts:246` („još sedam zemalja”), `copy.ts:494`
(lead „svi statusi”), `copy.ts:363` (`${kind} ${name}` → „Elektrana Sunčana elektrana”), `tradePages.ts:841`
(poveznica na proizvodnju bez provjere), `search.ts:197` (samo „počinje s” / „sadrži”), `MapView.tsx:640` (`flyTo`
bez `padding`), indeks pretrage već nosi `expansion` (`search.ts:56`).

**Cilj:** (1) nijedna statična stranica ne daje planiranu snagu kao da je u pogonu; (2) sitne greške koje tražilice
citiraju (broj zemalja, 404, ponovljena imenica) nestanu; (3) novi posjetitelj karte ne vidi crni pravokutnik i vidi
ono što je odabrao.

### V-1 Sitni popravci (jedan PR, mali)
- Opis početne: „još sedam” → „devet” u `web/index.html:9`, `copy.ts:246`, EN `copy.ts:579`; test da broj u opisu
  odgovara `SCOPE_COUNTRIES` (da se ne ponovi kod sljedećeg proširenja, L-100).
- `tradePages.ts:841`: poveznica na `/proizvodnja/<zemlja>/` samo ako je ta stranica izgrađena (kao `hasTradePage`);
  danas AL → 404 (HR i EN).
- `asset.description` / `assetTitle`: bez prefiksa vrste kad ga ime već sadrži („Sunčana elektrana X”, „TE X”).
- Feed `<author>`: „Energetska karta – suradnici” → GridAtlas.
- `Organization` JSON-LD: `sameAs` (javni GitHub repo), `logo`, `alternateName`; `Dataset`: `temporalCoverage`
  (site, zemlje, `/gradovi/`) i `spatialCoverage` na `/gradovi/` postojećim pomoćnikom.
- Karta: `aria-label` platna na jeziku sučelja (MapLibre `locale`); udaljenosti iznad 1 km u km („1,1 km”).

### V-2 Pogon odvojen od plana na statičnim stranicama (glavni posao)
- **Prvi korak (izviđanje, prije koda):** pročitati odakle tematske stranice (`/zemlja/<cc>/<vrsta>/`), stranica
  zemlje i `/najvece-elektrane/` uzimaju broj, zbroj i „najveći”, i nose li ti zapisi status. Ako ne nose, dodati ga
  u ulaz builda (ne u tekst). Nalaz upisati ovdje prije nastavka.
- Lead: „U pogonu: N, X GW (stanje <datum builda>)”, zaseban red „u izgradnji: …, planirano: …”; „Najveći objekt”
  samo iz pogona; tablica dobiva stupac **Status** (i godinu gdje postoji) kako je 16-B3 tražio (kvačica u `:2053`
  bila je preuranjena; zapisati lekciju).
- Stranica zemlje i tematska stranica moraju dati **isti** broj za pogon (danas HR vjetar 44 / 1,1 GW naspram
  41 / 2,19 GW); test koji to uspoređuje na fixture podacima.
- `/najvece-elektrane/`: zadano samo pogon; u izgradnji i planirano u drugoj tablici; bez dvostrukih zapisa (Paks,
  Sardinia South 1); EN stranica s latiničnim imenom gdje postoji (`name:en`/`name:latn`, inače transliteracija).
- Stranice objekata koji nisu u pogonu: status na početku naslova i opisa („Planirano: …”, „U izgradnji: …”).
- Krško i slični parovi (OSM u pogonu + GEM proširenje): operativni zapis dobiva hrvatsko/englesko ime i
  `alternateName` iz Wikidate; obje stranice se međusobno povežu („elektrana u pogonu” ↔ „planirano proširenje”).

#### V-2 nalaz izviđanja (2026-12-12, kod na `main` f063f70, podaci živog builda 20261209T064145Z)
- **Odakle brojke.** Stranica zemlje (`countryPage`, `countryPages.ts:79`) sve uzima iz `stats.json` kroz
  `summarize`: snaga u pogonu i broj u pogonu su točni, ali stupac „Elektrane” u tablici (`:173`, `row.plants`)
  broji sve statuse. Tematska stranica (`hubPage`, `:417`) i `/najvece-elektrane/` (`largestPage`, `:495`) broje,
  zbrajaju i rangiraju **sve** zapise indeksa pretrage, bez obzira na status. Jedino `topPlants.ts:77` već
  filtrira pogon, i to preko `site.records`.
- **Status u indeksu nema.** `products.py:97` piše `|<status>` samo za proširenja (`expansion_of`), pa `toHit`
  (`search.ts:106`) za običan planirani zapis ne zna da je planiran. Status imaju NDJSON preuzimanja
  (`records.ts:18`). Prerender ih već skida cijele (`prerender.ts:152`), ali parsira samo zapise koji dobivaju
  vlastitu stranicu (≥ 10 MW).
- **Na živim podacima.** U indeksu je 5 814 elektrana: 5 275 u pogonu, 486 planiranih, 53 u izgradnji. Svaki zapis
  indeksa ima status u NDJSON-u (0 nedostaje).
  - HR vjetar, stats: u pogonu 31 (28 s imenom) / 1 100,6 MW, u izgradnji 1 / 45 MW, planirano 12 / 1 049,1 MW.
    Stranica zemlje daje 1,1 GW, a tablica „44 elektrane”. Tematska stranica daje 41 / 2,19 GW (pogon i plan
    zbrojeni). Isti problem u stupcu: 44 su svi statusi, 41 su svi statusi s imenom.
  - `/najvece-elektrane/`: od 100 redaka 59 je planiranih i 4 u izgradnji. Prvih 14 su sve planirani/u gradnji
    (HyMed 3,2 GW …); prvi pogon je TE Nikola Tesla A tek iza njih.
  - Dvostruki zapisi u planu nisu samo Paks: talijanski offshore vjetar dolazi i iz EMODneta i iz GEM-a
    (`emodnet:windfarms/242` „Sardinia South 1” ↔ `gem:L100000920411:planned` „Sardinia South 1 wind farm”, isto
    Puglia A, Odra Energia, Bluwind Pozzallo …; razmak do ~60 km). To je spajanje izvora u pipelineu (L-105), ne
    V-2. Paks (`Paksi Atomerőmű` u pogonu + `Paks nuclear power plant` proširenje u gradnji) se s podjelom
    tablica sam rješava, jer zapisi završe u različitim tablicama.
- **Odluka (Elegant Way): status iz `records`, bez promjene pipelinea ni formata indeksa.** `loadRecords` parsira
  sve elektrane indeksa, ne samo one koje dobivaju vlastitu stranicu. NDJSON se ionako skida cijeli; prerender radi
  samo u deployu, pa se klijentski paket ne mijenja. Zapis bez statusa je greška builda, kao i danas za
  `MAX_BROKEN_SHARE`, a ne tihi „u pogonu”.
  - Alternativa: puni status u `detail` indeksa (+4,6 KB sirovo). Odbačeno za V-2, jer stari klijent treće polje
    čita kao „proširenje”: dva deploya trebaju zajednički redoslijed, a statične stranice to ne trebaju. Za
    rangiranje pretrage o tome odlučuje V-3 (pogon ispred plana), uz novo, četvrto polje.
- **Broj na tematskoj stranici = broj na stranici zemlje.** Lead i pločice dolaze iz istog `summarize`
  (HubKey za elektrane = tehnologija). Tablica imena ostaje iz indeksa i dobiva stupac Status, uz rečenicu
  „N bez imena nije na popisu” kad se broj razlikuje. Test na fixture podacima uspoređuje dvije stranice.
- **16-B3 kvačica (`todo.md:2053`)** bila je preuranjena: stupac Status nije ni postojao. To je lekcija.

#### V-2 koraci
- [x] a) `loadRecords` čita sve elektrane indeksa (`prerender.ts`). `checkPlantStatuses` zaustavlja build kad
      elektrani nedostaje status, `statusOf` je pomoćnik. Na živom buildu 20261209T064145Z provjera prolazi.
      Bez zapisa (testovi samo s indeksom) nijedna stranica ne tvrdi da išta radi.
- [x] b) Stranica zemlje: stupac „Elektrane u pogonu” (`operatingPlants`), i u tablici i u grafu. `summarize`
      zna i gradnju i plan posebno (`constructionPlants/Mw`, `plannedPlants/Mw`). `addBucket`/`emptyTotal` dijele
      `stats.ts` i `plantGrid.ts`.
- [x] c) Tematska stranica elektrana: lead, opis i pločice iz `summarize` (isto kao stranica zemlje); „Najveća u
      pogonu” i rang-trake samo iz pogona. Tablica „U pogonu” i zasebna tablica „U izgradnji i planirano” sa
      stupcem Status. Rečenica o elektranama bez imena (živo HR vjetar: 28 od 31). JSON-LD samo pogon.
      Testovi: ista brojka kao stranica zemlje; tema u kojoj ništa ne radi (AL reverzibilne); stanje bez zapisa.
      Živo HR vjetar: zemlja 1,1 GW / 31 = tema 31 / 1,1 GW (prije 41 / 2,19 GW).
- [x] d) `/najvece-elektrane/`: 100 u pogonu + 50 najvećih projekata sa statusom; JSON-LD samo pogon. HR opis sad
      nabraja svih deset zemalja (nedostajali su AL i XK). `llms.txt` redak usklađen.
      **Izvan V-2:** EN imena latinicom. NDJSON nema `name:en`/`name:latn` (polja: id, name, status, …), pa je to
      promjena pipelinea. Ćirilična imena (TE Nikola Tesla A, HE Đerdap I) ostaju kako ih daje OSM.
- [x] e) Stranica objekta koji ne radi: „Ime (planirano): …” u naslovu, „Planirano: …” na početku opisa (proširenje
      to već kaže svojom oznakom), `status` u JSON-LD-u i u API-ju objekta. Status ide iza imena, a ne ispred,
      jer `assetTitle` već koristi dvotočku iza imena.
- [x] f) Parovi pogon ↔ proširenje iz `expansionOf` (svih 33, ne samo Krško): obje stranice se međusobno vežu
      (živo: Jedrska elektrarna Krško ↔ Nuklearna elektrana Krško (planirano proširenje)).
      **Izvan V-2:** `alternateName` iz Wikidate; zapis nosi samo Q-oznaku, ne imena.
- Pregled prije PR-a (2026-12-12): datum builda izbačen iz leada i opisa tematske stranice. Ulazi u `pageHash`,
  pa bi se `lastmod` svih tematskih stranica elektrana pomicao svaki tjedan (i išao na IndexNow). Datum podataka
  već stoji u podnožju („verzija podataka”), a test čuva hash kad se mijenja samo dan builda. Poveznica s
  stranice zemlje na temu sada kaže „(31 u pogonu)”, kao i tematska stranica, a ne „(41)”.
  Jednokratno: `lastmod` se pomiče stranicama s novim tekstom (sve teme elektrana, ~540 objekata koji ne
  rade, oni s poveznicom na proširenje).
- Zabilježeno, nije V-2: slika karte na temi i zemlji crta planirane elektrane kao obične točke (HR vjetar:
  Lički Medvjed 425 MW kao velika točka). Zasebna oznaka za projekte ide uz V-3 ili kasnije.
- Lokalno: `report.test.ts` povremeno pada na 5 s timeoutu pod punim opterećenjem (7 na čistom `main`, 3–6 s
  V-2). Isto stanje kao prije, ne dira V-2; u CI-ju prolazi.
- [ ] Zasebna odluka, nije V-2: EMODnet ↔ GEM dvostruki offshore zapisi (pipeline, L-105: prvo izmjeriti parove).

### V-3 Karta: prvi dojam i odabir (jedan PR)
- Pokazatelj „Učitavanje karte…” preko karte dok je `data-map-status=loading` (danas crno > 10 s na hladnom učitavanju).
- `flyTo` s `padding` = visina donjeg lista na mobitelu / širina panela na desktopu (odabrano je danas ispod lista).
- Pretraga: početak bilo koje riječi računa se kao „počinje s”; pogon ispred plana; izjednačenje po snazi; status
  kao vidljiva oznaka, ne u podnaslovu (danas „Krško” daje planirano proširenje ispred elektrane u pogonu).
- Padajući popis pretrage iznad ručke panela (`Header.module.css:3`, z-index 3 naspram ručke).
- Kartica dobrodošlice: jedan gumb „Prikaži elektrane” (zadani sloj ostaje samo vodovi, odluka Faze 33).
- Mobitel: fotografija u listu najviše ~120 px, ključne brojke iznad pregiba.

#### V-3 pristup (izviđanje 2026-12-12, `main` ff347a6)
- **a) Učitavanje.** `MapView.tsx:949` ima `status` = `loading` dok stil nije miran. Taj status je `loading` i kod
  svake promjene podloge, pa pokazatelj stoji samo do **prvog** `ready`. Unutar kontejnera karte je
  `role="status"` s postojećim tekstom `mapLoading` („Učitavanje karte…”), pa je dio istog regiona.
- **b) Odabir izvan pokrova: `flyTo` s `offset`, ne s `padding`.** `padding` u MapLibreu ostaje zapamćen i nakon
  leta. Onda bi svaki kasniji let bio pomaknut (priče, `goToCountry`), a `v` u adresi bi se mijenjao.
  - Odabir se postavlja prije nego što je panel nacrtan (`App.tsx:251`), pa se pokrov mjeri u sljedećem okviru
    (`requestAnimationFrame`).
  - Elementi koji pokrivaju kartu nose `data-map-cover` (panel detalja, bočni panel i list na mobitelu). Čista
    funkcija od njihovih pravokutnika izračuna vidljivi dio karte, a `offset` je razlika njegova središta i
    središta karte. Primjenjuje se na sva tri mjesta: `onPick`, `onLocate` i `flyToSelected`.
  - Nema konstanti rasporeda u JS-u. Alternativa (širine iz CSS-a prepisane u JS) je odbačena: dva izvora istine
    u dva jezika.
  - **Izvan V-3:** prvo otvaranje s poveznice „Prikaži na karti” (`sel` + `v`) ostaje centrirano na objekt.
    Pomak bi promijenio `v` koji je stranica objekta upravo poslala.
- **c) Pretraga.**
  - Status u indeksu dolazi kao **četvrto polje** retka elektrane, samo kad elektrana nije u pogonu:
    `tech|cap||planned`. Proširenja ostaju kakva jesu, s `tech|cap|<status>`.
  - Stari klijent čita samo tri polja, pa novi podaci ne mijenjaju ništa. Novi klijent na starim podacima ne zna
    status, pa ne prikazuje oznaku i rangira kao danas. Deploy weba i podataka može ići bilo kojim redom.
  - Pipeline: `products.py:97` + pytest. Podaci stižu sa sljedećim OSM buildom.
  - Rang: (1) ime ili neka njegova riječ počinje upitom, (2) ime ga sadrži. Unutar razine: pogon ispred projekata,
    pa veća snaga ili napon, pa redoslijed indeksa. Prve dvije razine iz plana su spojene, jer bi inače planirani
    „Krško nuclear power plant” (počinje upitom) i dalje bio ispred elektrane u pogonu „Jedrska elektrarna
    Krško”. Početci riječi računaju se jednom, u `prepareIndex`. Sve se sortira prije `slice(limit)`.
  - Test na stvarnim parovima iz živog indeksa: Krško, Paks („Paksi Atomerőmű” i „Paks nuclear power plant”).
  - Status je vidljiva oznaka (značka) u retku rezultata, a ne dio podnaslova.
- **d) Padajući popis** iznad otvorenog lista: na mobitelu su listovi `z-index: 4` (`App.module.css:363`), a
  zaglavlje `3`. Zaglavlje (i s njim popis) ide na `5`; ne prekriva listove jer je iznad njih.
- **e) Dobrodošlica:** gumb „Prikaži elektrane” uključuje sloj elektrana i zatvara karticu. Zadani sloj ostaje
  samo vodovi (Faza 33).
- **f) Mobitel:** fotografija u panelu ima najviše 120 px (`object-fit: cover`), pa brojke dolaze iznad pregiba.
- **a)** Pokazatelj nestaje i na putu greške. Ne blokira kartu (`pointer-events: none`). Značenje
  `data-map-status` ostaje isto, jer e2e čeka `ready`.
- **e)** Provjeriti crta li se sloj elektrana na zadanoj razini zuma.
- **d)** Zaglavlje se diže samo dok je popis otvoren (`:has([aria-expanded="true"])`), da se ne sudari s
  `EnergyView` (5) i `Screens` (4).
- **Provjera:**
  - vitest (pretraga, pokrov, dobrodošlica); pytest i `mypy src tests scripts` za indeks; e2e (prije toga
    pretražiti `web/e2e/` za redoslijed pretrage i karticu dobrodošlice, L-107).
  - Karta na 390 i 1280 px kroz chrome-devtools (`emulate`): hladno učitavanje, „Krško” u pretrazi, odabir s
    otvorenim listom.

### V-4 Klijentski paket bez SEO koda
- `PATHS` i male zajedničke konstante u list-modul bez uvoza; komponente (`App.tsx:50`, `Header.tsx:15`,
  `Welcome.tsx:5`, `CapacityBar.tsx`, `SolarBar.tsx`) i `reports/compare.ts` ne povlače graditelje stranica.
  Mjeriti veličinu `main-*.js` prije i poslije (danas ~262 KB gzip, od toga ~177 KB izvora iz `src/seo`).
- **Mjerenje 2026-12-12 (main @ 129006e, `vite build --sourcemap`, bajtovi po izvoru iz mape):** pretpostavka ne
  stoji. `main-*.js` je 876 KB / 273 KB gzip, a iz `src/seo` u njemu ostaje **~10 KB izvornog koda**:
  `capacityCopy.ts` 6 KB (tekst koji paneli stvarno prikazuju), `site.ts` 2 KB (`PATHS`), `license.ts` 1 KB, ostalo
  ~0. Graditelji stranica se već izbacuju (tree-shaking). „~177 KB” je bila veličina `sourcesContent` datoteka
  koje mapa navodi (188 KB), ne kod koji se šalje. Premještanje `PATHS` ne bi smanjilo paket.
- Najveći dijelovi `main`: `react-dom`, `src/panels` 127 KB, `src/i18n` 114 KB (oba jezika: `en.ts` 19 KB gzip,
  `hr.ts` 21 KB gzip; `map/layers.ts` uvozi oba), `src/data` 57 KB. Karta (`MapView-*.js`, 304 KB gzip) je zaseban
  komad. Jedina stvarna ušteda u ovom smjeru: drugi jezik učitati tek na zahtjev (~19–21 KB gzip, ~7 % `main`),
  uz asinkronu promjenu jezika: zasebna odluka.

### Kasnije, svako traži zasebnu odluku
- Stranice interkonektora po paru granica (vodovi: ime, kV, sustavi, status; NTC tek uz ENTSO-E/JAO token) i
  `/zemlja/hr/interkonektori/` iz 16-B3.
- „10 najvećih u pogonu” na stranici svake zemlje (danas `/en/country/ba/` ne imenuje nijednu elektranu).
- 2–3 naslova-pitanja s odgovorom iz podataka na tematskim stranicama.
- Tanke stranice objekata (~60 jedinstvenih riječi): obogatiti (godina, operator, priključni vod) ili izbaciti
  najslabije iz sitemapa — tek nakon pogleda u Search Console.
- Legenda: red statusa sa stvarnim oznakama (puno = pogon, prazno = plan) i razdvojene boje plin/nafta/lignit/geo.
- Detalji odmah iz pogotka pretrage dok se pločica učitava (danas ~5 s „Učitavanje detalja”).
- Stabilne poveznice za preuzimanje (`latest/` na vlastitoj domeni bucketa umjesto `r2.dev/builds/<id>`) — infra.
- `llms.txt`: jedan sažetak (spec), odjeljak „Ključne brojke” (pogon po zemlji, s datumom).
- Zasebne OG slike po zemlji.

### Na vlasniku (ne može se iz koda)
- Bing Webmaster Tools (hrani ChatGPT i Copilot; nema traga provjere osim moguće DNS) i Search Console → „Pages”
  (koliko stranica objekata je „Crawled – currently not indexed”).

**Alternative razmotrene:** izbaciti planirane zapise sa stranica (odbačeno: legitimna informacija, dovoljna je
oznaka statusa); promijeniti zadane slojeve karte (odbačeno: odluka Faze 33, umjesto toga gumb u dobrodošlici).

**Rizici:** promjena naslova ~7 000 stranica mijenja `lastmod` i šalje ih kroz IndexNow odjednom (ispod 10 000,
prihvatljivo, ali jednokratno); e2e i `web_fixture.py` čitaju iste podatke (L-103, L-107) — fixture dobiva zapise
sa statusom; Krško: OSM i GEM zapis moraju ostati dva objekta (L-105), samo se povežu.

**Provjera:** `npm run check` + jedinični testovi za lead (pogon/plan), jednakost brojki zemlja↔tema, rangiranje
pretrage (Krško), broj zemalja u opisu, poveznicu AL; e2e `seo.spec.ts`; nakon objave ručno na živom:
`/zemlja/hr/vjetroelektrane/`, `/zemlja/hr/`, `/en/largest-power-plants/`, `/en/asset/gem-L100000500165-planned/`,
`/uvoz-izvoz/al/`, pretraga „Krško” na 500 px.

**Redoslijed:** V-1 → V-2 → V-3 → V-4 (V-1 i V-3 su neovisni i mogu paralelno).
- [x] V-1 sitni popravci (2026-12-11): opis početne iz `SCOPE_COUNT_WORD` („Hrvatske i regije, deset zemalja”) +
  test da `index.html` kaže isto; `hasGenerationPage` u `energyPages.ts`, poveznica s uvoza/izvoza samo na izgrađenu
  stranicu (test na svim poveznicama); `kindAndName` u opisu objekta; autor feeda GridAtlas; `publisher` s
  `alternateName`, `sameAs` (repo), `logo`; `temporalCoverage` (dan builda) na Datasetu stranice i zemalja, godine
  inventara + `spatialCoverage` na `/gradovi/`; `aria-label` platna karte kroz `labelControls`; `i18n.distance`
  („1,1 km”) u panelu detalja. Statične stranice već pišu km, nisu dirane (ne mijenjaju `lastmod`).
- [x] V-2 izviđanje izvora brojki (nalaz ovdje)
- [x] V-2 pogon/plan na statičnim stranicama (2026-12-12, koraci a–f iznad)
- [x] V-3 karta (PR #106, spojen 2026-12-12): (a) napomena „Učitavanje karte…” do prvog `ready` (`data-map-loading`, ne prekriva
  kartu); (b) `cover.ts` → `offset` iz `data-map-cover` panela, u svakom `api.flyTo` (pretraga, primjer promjene,
  odabrani objekt, „prikaži zemlju”); cilj prati panel koji raste (`ResizeObserver`, pomak ≥ 24 px) dok
  čitatelj ne pomakne kartu (`movestart` s `originalEvent`: povlačenje, kotačić, dodir, tipkovnica, gumbi +/−),
  ne krene sljedeći let ili se panel ne zatvori; (c) četvrto polje statusa u indeksu (`products.py`), `project` u `toHit`,
  rang: točno ime → početak riječi → sadrži, pogon ispred projekata, veće ispred manjeg; oznaka statusa uz ime;
  (d) zaglavlje `z-index: 6` dok je popis otvoren; (e) gumb „Prikaži elektrane” na dobrodošlici; (f) fotografija
  na mobitelu 120 px. Status u pretrazi vrijedi tek od prvog OSM builda nakon spajanja (indeks se gradi u
  pipelineu); do tada ga znaju samo proširenja.
- [x] V-4 zatvoren bez koda (2026-12-12, odluka vlasnika): SEO kod je u paketu ~10 KB, premještanje `PATHS` ne
  donosi uštedu; drugi jezik na zahtjev (~7 % `main`) se ne radi, dobitak je premali za asinkronu promjenu jezika.
- [x] Bljesak teksta bez skripti pri učitavanju (2026-12-12, prijava vlasnika, PR #110, spojen 2026-12-12):
  `.no-script` skriven pod `@media (scripting: enabled)` u `tokens.css` (L-114). Provjereno na produkcijskom
  buildu s zadržanim `main-*.js`: sa skriptama skriven, bez skripti vidljiv (e2e „without JavaScript” ga čita).
- [x] CI pouzdanost (2026-12-12, PR #108, spojen): provjera deploya nakon podataka traži commit
  s `--first-parent` (od 9. 12. odbijeno 17 runova, L-112) + test koji naredbu izvodi na povijesti s merge
  commitom; dva sunčana e2e testa (kuća s baterijom, strana i nagib krova) `test.slow()`: 13–55 s prema granici
  od 45 s na svim granama, vrijeme odlazi na snimke zaslona uz softverski WebGL. #101 (MapLibre 6.21) nije uzrok:
  lokalno main i #101 jednako (bez crtanja u mirovanju, snimka ~1 s).

### Izbornik vođenih priča (2026-12-13)
- [x] Kartica dobrodošlice otvara izbornik svih pet priča (ikona, broj koraka, procjena trajanja, sažetak, oznaka
  za animiranu priču; priča s rutom onemogućena kad build nema `routes`). `StoryPicker.tsx` + test, commit
  a19f529, Prettier dad6c57 (L-115). Objavljeno na gridatlas.eu (web run 49143384770).
- [x] Dorade (PR #111, 2026-12-13): Escape zatvara izbornik; izbornik i panel detalja ne smiju stajati u istom mjestu
  istodobno (L-031); oznaka „animirano” bez velikih slova (Dizajn sustav, L-057).
- Izvan opsega: fotografije po priči, deep linkovi `/prica/<ključ>`, „ostale priče” na kraju priče, nove priče.

### D-5 Preuzimanje s Geofabrika koje ne stane u 120 min (nalaz 2026-12-13, plan, čeka vlasnika)
- Nalaz (ručni run 49143262390): veza radi (IPv4 HTTP 200, IPv6 nema puta, kao L-082), ali brzina je ~0,7 MB/s.
  Za 4 h od 17:54 do 19:53 stiglo je 9 od 10 izvadaka (Italija 2,26 GB za 53 min); posao je prekinut na granici od
  120 min, 36 s nakon Albanije, prije Kosova. Prvi ručni run (49133824402) otkazao sam ja nakon ~1,5 h (L-116).
- Dvije rupe: (1) timeout posla otkazuje posao, pa `download-again` (uvjet bez `always()`) i `update` budu
  preskočeni: drugi pokušaj radi samo kad korak padne, ne kad zastane; (2) cache se sprema samo nakon uspjeha,
  pa se sve preuzeto izgubi, a drugi pokušaj kreće ispočetka (svi md5 se mijenjaju svaki dan).
- Prijedlog: korak Download dobiva vlastiti `timeout-minutes` (npr. 100) uz postojeći `continue-on-error`
  (→ `ok=false` → `download-again`); preuzeti izvadci spremaju se i nakon neuspjeha (`if: always()`, zaseban ključ),
  pa `download-again` preskače gotove datoteke po md5 i nastavlja. Ne mijenja se protokol (L-113).
- Provjera: `test_workflow_rules.py` dobiva pravilo za oba uvjeta; cijeli `pytest` s `PYTHONUTF8=1` (L-095);
  nakon spajanja pročitati sljedeći zakazani run (L-099).

### Edukacija: reverzibilna hidroelektrana (2026-12-13, vlasnik: „napiši tekst o reverzibilnoj”)
- [x] Odjeljak „Reverzibilna hidroelektrana: baterija od vode” na `/edukacija/` i `/en/learn/`, iza puta plina: pet
  rečenica (dva bazena, pumpanje, turbina, gubici, RHE Velebit), izvori HEP Proizvodnja (276 / 240 MW, 430 GWh,
  1984., Razovac i Štikada) i EIA (79 % povrata, 2019.); dva gumba na kartu (`t=pumped_storage`: Velebit na z10 i
  cijela regija). Test drži iste brojke u oba jezika (mutacijom provjereno da pada).
- Napomena: karta za Velebit pokazuje 240 MW (snaga iz OSM/GEM zapisa), tekst navodi HEP-ovih 276 MW u
  proizvodnji i 240 MW u pumpanju.
- Izvan opsega: video (Higgsfield konektor ovdje samo čita), pojam u pojmovniku (mijenja broj u `story.spec.ts`).

### D-5 napravljeno (2026-12-13, vlasnik: „pripremi D-5”) — PR, čeka spajanje
- [x] `osm-scheduled.yml` i `osm-build.yml`: korak preuzimanja u `download` ima `timeout-minutes: 100` (posao 120), pa
  spor download završi kao neuspio korak (`ok=false` → `download-again`), a ne kao otkazan posao. Kad korak ne uspije,
  preuzeto se sprema pod `osm-raw-partial-<run>` (uvjet `outcome != 'success'`, ne ovisi o tome označi li GitHub istek kao failure ili cancelled); `download-again` vraća baš taj cache (inače najnoviji `osm-raw-`) i
  preskače gotove zemlje po md5 (`download_region` zapisuje stanje atomski nakon svake zemlje). Protokol nepromijenjen.
- [x] `test_workflow_rules.py`: rok koraka ≥ 10 min kraći od posla, dva spremanja s uvjetima, vraćanje djelomičnog
  cachea u drugom pokušaju; mutacijom provjereno (bez roka test pada). Pipeline: ruff, format, `mypy src tests scripts`,
  pytest s `PYTHONUTF8=1` (samo dva poznata `test_tiles`).
- [x] Nakon spajanja pročitati prvi run koji ide preko drugog pokušaja (L-099): spojeno 2026-12-14 (PR #113), ručni
  run 49299441327. Korak je istekao na 100 min i `download-again` je krenuo, ali spremanje djelomičnog cachea je
  palo (vidi D-6).
- Cijena: neuspio prvi pokušaj sprema još ~4,4 GB cachea (granica repozitorija 10 GB, stariji se brišu po LRU).

### D-6 Djelomični cache nije spremljen: proces preuzimanja živ nakon isteka koraka (PLAN 2026-12-14, vlasnik: „da, napiši plan D-6 i pripremi PR”)
- Nalaz (run 49299441327, prvi s D-5): brzina ~0,5 MB/s (HR 0,63, SI 0,53, HU 0,51, RS 0,60, BA 0,33, ME 0,57 MB/s;
  1,29 GB za 42 min). Korak Download istekao je u 15:20:53 dok je Italija (2,26 GB) stizala; spremanje
  `osm-raw-partial-<run>` palo je s `tar: pipeline/data/raw/italy.osm.pbf.part: file changed as we read it`.
  Uzrok: istek koraka ne zaustavlja program, `energymap` je ugašen tek u čišćenju posla („Terminate orphan
  process”), pa je i dalje pisao `.part` dok ga je tar čitao. `download-again` zato vraća stari cache od 9. 12.
  i preuzima sve iznova (MD5 se mijenja svaki dan).
- Pristup: novi korak „Stop the download the time limit left running” između preuzimanja i djelomičnog spremanja
  (uvjet `steps.fetch.outcome != 'success'`): `pkill -TERM -f 'energymap osm download'`, čeka do 30 s (`pgrep`),
  pa `pkill -KILL`; zatim `rm -f data/raw/*.part`; korak nikad ne pada. Brisanje je nužno: Python na SIGTERM
  završava bez `finally` u `download_region`, pa `.part` ostaje. Putanja cachea (sidro `&raw`) ostaje ista, pa se
  verzija cachea ne mijenja i stari `osm-raw-` se i dalje vraćaju.
- Odbačeno: izuzeće `!pipeline/data/raw/*.part` u putanji cachea (u razgovoru predloženo vlasniku). Alat cachea
  tar-u daje mapu `pipeline/data/raw`, tar sam ulazi u nju, pa izuzeće vjerojatno ne djeluje; uz to mijenja verziju
  cachea. Ručna petlja u Pythonu s vlastitim rokom: veća izmjena za isti učinak.
- Otvoreni rizik (nije dio D-6): drugom pokušaju pri ~0,5 MB/s ostaje ~3,1 GB (IT, AT, AL, XK), oko 100 min, a
  posao `download-again` ima 120 min bez roka koraka; ako ga prekorači, posao se otkaže i ništa se ne sprema.
  Protokol nepromijenjen (L-113).
- Datoteke: `.github/workflows/osm-scheduled.yml`, `.github/workflows/osm-build.yml`,
  `pipeline/tests/test_workflow_rules.py`, `tasks/lessons.md` (L-118).
- Provjera: test drži korak zaustavljanja (uvjet, ne pada, briše `*.part`) između preuzimanja i djelomičnog
  spremanja u oba radna toka; mutacijom provjeriti da pada. Pravi dokaz je ispis sljedećeg runa: spremljen
  `osm-raw-partial-<run>` i „source unchanged, skipping download” za gotove zemlje u `download-again`; ruff, format, mypy, pytest s `PYTHONUTF8=1` (L-095); nakon spajanja
  pročitati prvi run s isteklim korakom (L-099).
- [x] D6-1 izmjena radnih tokova i test: korak u oba radna toka, test (mutacijom provjereno: bez koraka i bez `rm` pada),
  ruff, format, mypy, `test_workflow_rules.py`; skripta nije pokrenuta lokalno (nema Linuxa ni WSL-a), dokaz je sljedeći run
- [x] D6-2 PR #116, CI zelen, spojio vlasnik („spoji #116”, 2026-12-14, f8d30e7).
- Run nakon spajanja (ručni 49349644083, 17:35 UTC, vlasnik: „da, pokreni osm-scheduled sada”): oba runnera
  (3.41.210.132, 3.42.157.129) bez puta do Geofabrika ni preko IPv4 ni IPv6 („Network is unreachable”, L-082);
  prvi pokušaj odustao nakon 8 min, korak zaustavljanja prošao naprazno, djelomični cache spremljen (stari
  izvadci), drugi pokušaj pao isto. Istek usred preuzimanja još nije viđen s D-6: dokaz čeka sljedeći spori run.
  Danas je ranije runner 51.57.160.195 dolazio do Geofabrika (~0,5 MB/s). Izdanje 20261209 ostaje na karti.
- [x] Otvoreno → riješeno u D-7 (#119): `download-again` sad ima 330 min. Bilo: `download-again` nema rok koraka ni treći pokušaj; pri ~0,5 MB/s cijelih 4,4 GB ne stane u 120 min.
- [x] D-6 potvrđeno (dopisano 2026-12-16, vidi ručni run 49397606407 ispod). Prva polovica: zakazani run 49363828562, GitHub ga pokrenuo tek u 18:44 UTC): korak istekao u 20:25 usred
  Italije, korak zaustavljanja ugasio program, `osm-raw-partial-49363828562` spremljen za 19 s bez greške; drugi
  pokušaj vraća baš taj cache. Druga polovica dokaza („source unchanged, skipping download” za šest gotovih
  zemalja u `download-again`) nije viđena: drugi pokušaj dobio je runner 3.41.210.120 bez puta do Geofabrika
  (L-082) i pao u 20:34 prije prve zemlje. Danas su sva tri runnera iz 3.41.x/3.42.x bila odbijena, a 51.57.160.195
  i 20.119.95.45 su prošli; izdanje 20261209 ostaje na karti. Brzina ~0,38 MB/s (HR 0,43, SI 0,36, HU 0,33, RS 0,35 uz jedan ponovni pokušaj,
  BA 0,65, ME 0,57); šest zemalja za 56 min, Italija nije stigla ni za 44 min.
- Druga polovica (ručni run 49397606407, 2026-12-14 21:30 UTC, nakon #119): prvi pokušaj (`download`) vratio je
  `osm-raw-partial-49363828562` i za HR, SI, HU, RS, BA i ME ispisao „source unchanged, skipping download”;
  preuzete su samo IT (2,26 GB za ~57 min, ~0,66 MB/s), AT, AL i XK. `download` je gotov u 22:57, za ~87 min,
  pa `download-again` nije trebao (preskočen), a rok od 300/330 min iz D-7 nije bio na kušnji. `update` je
  objavio build 20261214T231022Z (23:13 UTC); karta na gridatlas.eu: „Karta od 15. 12. 2026.”

### D-7 Preuzimanje koje stane i pri ~0,3 MB/s (PLAN 2026-12-14, vlasnik: „da, napiši plan za Italiju u zasebnom poslu”; vlasnik izabrao A: „da, podigni vremenska ograničenja”)
- Cilj: tjedno osvježenje uspije i pri današnjim brzinama (0,33–0,5 MB/s), a karta ostaje potpuna (svih deset
  zemalja svježih). Vlasnikov prvi prijedlog „izbaciti Italiju” odbačen: gradnja s 9 zemalja briše Italiju iz
  izdanja (pad broja zapisa zaustavlja gradnju, a `allow_drop` bi objavio kartu bez Italije).
- Brojke: ukupno ~4,4 GB; Italija jedna datoteka od 2,26 GB, ostalih devet ~2,1 GB. Nedovršena Italija se ne
  nastavlja (D-6 briše `.part`), nego kreće od nule. Trajanje Italije: 0,5 MB/s ~75 min, 0,38 ~99 min,
  0,33 ~114 min. Svih deset u jednom komadu: 0,5 ~147 min, 0,38 ~193 min, 0,25 ~293 min.
- **A. Podići rokove (preporuka: najjednostavnije).** GitHub dopušta posao na hosted runneru do 6 h (360 min);
  mi smo `download` ograničili na 120 min (D-4) i korak na 100 (D-5). Novo: posao `download` 330 min, korak 300
  (i posao `download-again` 330; korak u njemu bez vlastitog roka, jer nakon njega nema čemu predati preuzeto). Svih 4,4 GB stane i pri ~0,25 MB/s u jednom
  pokušaju; drugi pokušaj ostaje za odbijeni runner (L-082). Prelazak ponoći UTC unutar koraka ne smeta: MD5 svake
  zemlje dohvaća se tik prije njenog preuzimanja.
  - Cijena: run može trajati do ~11 h (dva duga pokušaja) i toliko drži `concurrency` `osm-publish` (ručni
    `osm-build` čeka); minute Actionsa (javni repozitorij: besplatno). Izmjena: nekoliko redaka YAML-a i test.
  - Rizik: ako je Geofabrik ispod ~0,22 MB/s, ni 300 min nije dosta (tada isto pomaže samo B ili čekanje).
- **B. Italija u zasebnom, paralelnom poslu (vlasnikova ideja, ubrzanje).** Matrica `part: [italy, rest]` u
  `download` i `download-again`; svaka noga svoj cache sa SAMO svojim datotekama (`italy` →
  `pipeline/data/raw/italy.*`; `rest` → `pipeline/data/raw/*`, `!pipeline/data/raw/italy.*`,
  `pipeline/data/reference`), ključevi `osm-raw-<part>-<run>` / `osm-raw-partial-<part>-<run>`; `download-again`
  radi uvijek, a noga preskače preuzimanje kad `lookup-only` vraćanje njenog gotovog ključa da `cache-hit == 'true'`
  (ne `cache-matched-key`); `update`/`build` vraća oba cachea i gradi svih deset.
  - Mehanika koju treba riješiti: u `osm-build` s `countries` bez IT noga `italy` nema datoteka, pa nema ni cachea
    i `fail-on-cache-miss` bi oborio gradnju (vraćati samo tražene noge ili zapisati oznaku); svako spremanje i
    vraćanje iste noge mora imati identičan popis putanja (o njemu ovisi verzija cachea) – pravilo u testu.
  - Ne rješava sve: Italija sama pri 0,33 MB/s traje ~114 min, preko roka koraka od 100; prag za prvi pokušaj je
    ~0,38 MB/s. Uz to pretpostavlja da je sporost po runneru: ako je Geofabrik zagušen kod sebe, dvije veze mogu
    dobiti svaka pola. Procjene ~90 min po nozi nisu očekivani ishod dok ih prvi run ne pokaže.
  - Rizici: dva runnera, veća šansa da jednog Geofabrik odbije (L-082); promjena putanja mijenja verziju cachea.
- **A + B:** podići rokove sada, B kasnije samo ako trajanje ili zauzimanje `osm-publish` bude smetalo.
- Ostale odbačene: (c) graditi sa zadnjim dobrim izvatkom Italije kad ne stigne – veća izmjena u gradnji, a u
  cacheu je Italija od 30. 11., starija od objavljene (9. 12.); (d) nastavak prekinute datoteke (HTTP Range) –
  izmjena protokola preuzimanja, L-113 traži izričito odobrenje; (e) svaka zemlja u svom poslu – deset prilika za
  odbijeni runner bez dobitka, jer je Italija sama najduža.
- Ostaje isto: protokol preuzimanja (L-113), MD5 provjera, gradnja, provjera broja zapisa, objava.
- Datoteke (A): `.github/workflows/osm-scheduled.yml`, `.github/workflows/osm-build.yml`,
  `pipeline/tests/test_workflow_rules.py` (rok posla ≤ 360, korak ≥ 10 min kraći od posla, oba pokušaja).
  (B dodatno: matrica, putanje i ključevi po nozi, pravila u testu.)
- Provjera: testovi pravila uz mutacije; ruff, format, mypy, pytest (`PYTHONUTF8=1`, L-095); granica od 6 h
  provjerena 2026-12-14 (docs.github.com/en/actions/reference/limits: „Each job in a workflow can run for up to
  6 hours of execution time”); nakon spajanja pročitati prvi run (L-099, L-118: dokaz je
  ispis, ne YAML).
- [x] D7-1 vlasnik bira A, B ili A + B: A (2026-12-14)
- [x] D7-2 izmjena i testovi: `download` 330 / korak 300, `download-again` 330 u `osm-scheduled.yml` i
  `osm-build.yml`; test: posao 330–360, korak ≥ 300 i ≥ 10 min kraći od posla; mutacije (posao 120, korak 200)
  padaju; ruff, format, mypy, `test_workflow_rules.py`. U istoj grupi `osm-publish` su i `emodnet-update`
  (3. u mjesecu, 02:00 UTC) i ručni `gem-upload`: dugi run ih može zadržati.
- [x] D7-2b PR #119, spojen 2026-12-14 (d45a3d2)
- [x] D7-3 prvi stvarni run i čitanje ispisa (dopisano 2026-12-16): ručni run 49397606407 uspio, build
  20261214T231022Z objavljen; preuzimanje je stalo u ~87 min, pa duži rok nije bio potreban. Pravi ispit roka
  ostaje prvi spori run (zakazani: ponedjeljkom 03:00 UTC, sljedeći 2026-12-21).

### N-1 — Otpornost mreže na shematskoj mreži (PLAN 2026-12-13, vlasnik: „da, kreni s N-1 na shematskoj mreži”)

**Cilj.** Odjeljak na Edukaciji (HR i EN) koji objašnjava pravilo N-1: zašto mreža ne padne kad ispadne jedan vod,
kad nastaje pravi problem i što od toga karta pokazuje, a što radi operator sustava. Sve na **izmišljenoj,
shematskoj mreži**, bez stvarne geografije i bez rangiranja stvarnih vodova i trafostanica (odluka (a) iz odjeljka
„4. Edukacija”).

**Odluke vlasnika uz ovaj plan (2026-12-13):** (a) shematska mreža, ne stvarna; (b) nema izmišljenih indeksa ni
postotaka, samo ono što se na grafu izbroji; (c) bez GNN-a; (d) stvarna OSM topologija se ne koristi.

**Pristup.**
1. `web/src/seo/gridN1.ts`: mala shematska mreža kao podatak (~8 čvorova: 2 elektrane, 4 trafostanice, 2 grada;
   ~10 vodova, imena „Elektrana A”, „Grad 1”…), i čiste funkcije nad grafom: povezanost, koji čvorovi ostaju
   odsječeni, broj neovisnih putova (edge-disjoint, mali max-flow) od elektrana do svakog grada.
2. Četiri scenarija, svaki izračunat iz istog grafa, ne nacrtan rukom: **N** (sve radi), **N-1 vod** (ispadne jedan
   vod, svi gradovi i dalje spojeni, putova manje), **N-1 trafostanica** (ispadne čvor), **iznad N-1** (dva voda
   istodobno, npr. led ili olujni vjetar: jedan grad ostaje odsječen). Test dokazuje da je mreža stvarno N-1 sigurna
   (svaki pojedinačni ispad voda ostavlja sve gradove spojene) i da scenarij „iznad N-1” stvarno odsiječe grad.
3. SVG se crta pri izgradnji (bez JavaScripta, CSP ostaje `'self'`), četiri male sheme jedna uz drugu, ispali vod
   iscrtkan, odsječeni dio prigušen; ispod svake jedna rečenica s izbrojenim (npr. „Grad 2: 2 neovisna puta → 1”).
   Boje iz tokena (Dizajn sustav), tekst u SVG-u i u `<figcaption>` (pristupačnost, tražilice).
4. Šest kartica (`list(…, "facts")`): Što znači N-1? Zašto mreža ne padne kad ispadne jedan vod? Kad nastaje pravi
   problem? Uloga trafostanica i transformatora. Baterije i fleksibilnost uz N-1. Što pokazuje GridAtlas, a što radi
   operator. Definicija pravila iz Uredbe Komisije (EU) 2017/1485 (SO GL), čl. 3; izvor naveden kao kod plina, točan
   tekst provjeriti u izvorniku prije commita (L-098).
5. Napomena uz sheme, doslovno: topološki model izmišljene mreže; nije proračun tokova snage, nije SCADA i ne govori
   koliko bi kućanstava ostalo bez struje.
6. Poveznica na kartu: „Prijenosna mreža na karti” (`l=lines,substations`, 220 kV i više), bez ikakve tvrdnje o
   ranjivosti stvarnih elemenata.

**Alternative.** (i) Interaktivna shema (klik na vod ga isključi): druga skripta na statičnim stranicama; odgođeno
dok se ne vidi statična inačica na previewu, zasebna odluka. (ii) Zasebna podstranica `/edukacija/otpornost-mreze/`:
bolje za SEO, ali nova adresa, sitemap i testovi; za sada odjeljak na postojećoj stranici (YAGNI). (iii) Stvarna mreža
iz OSM-a: odbačeno (sigurnost, CER/NIS2; rupe u topologiji, L-105).

**Datoteke.** `web/src/seo/gridN1.ts` (+ test), `web/src/seo/learnPages.ts` (+ test), po potrebi `seo/style.ts` za
mrežu shema. Pojmovnik se ne dira (broj u `e2e/story.spec.ts`), osim ako vlasnik želi pojam „N-1”.

**Rizici.** Duljina stranice (Edukacija je već duga; odjeljak ide iza „Put struje”, sheme se na mobitelu slažu 2×2);
SVG mora proći CSP i `prerender` hash stila (L-060); e2e koji broji dijelove Edukacije (L-081) — pretražiti `e2e/`
prije slanja.

**Provjera.** vitest (graf: N-1 sigurnost, scenariji, isti brojevi u oba jezika), `npm run check` cijeli nakon `npm ci`
(L-115), e2e na CI-ju, preview na računalu i mobitelu (svijetla i tamna tema), snimka zaslona (L-011).

- [x] N1-1 graf, scenariji i testovi (`web/src/seo/gridN1.ts`: 8 čvorova, 12 vodova; test: N-1 sigurna za svaki pojedinačni ispad voda i elektrane, a izdrži i ispad bilo koje trafostanice (po SO GL iznimni ispad, vidi N1-2); Grad 2: 2 → 1 → 1 → 0 puta; mutacija bez C2-S3 obara 3 testa; 2026-12-13)
- [x] N1-2 SVG sheme i tekst (HR, EN), izvor SO GL (2026-12-13). Odstupanja od plana, namjerno:
  - SO GL pročitan u izvorniku (EUR-Lex HR i EN): čl. 3 t. 14 (kriterij N-1), t. 39 (iznimni ispad: više ispada
    sa zajedničkim uzrokom), t. 54 (običan ispad: jedna grana ili jedno injektiranje); čl. 18(1)(c) rezerve;
    čl. 33(2)(b) vremenski uvjeti; čl. 72(1) analize godinu/tjedan/dan unaprijed i tijekom dana.
  - Zato treća shema nije označena „N-1”: ispad cijele trafostanice je po definiciji iznimni ispad; tekst to kaže
    i dodaje da ga ova mreža ipak izdrži. Kriterij traži i granice opterećenja; napomena kaže da sheme to ne računaju.
  - Na mobitelu sheme idu jedna ispod druge (jedan stupac, 290 px), ne 2×2: u 2×2 bi bile premalene.
  - „2 neovisna puta”, ne „2 puta” (čitalo bi se kao „dvaput”). Kartice su pitanja, da se u Markdownu ne stapaju.
  - Odjeljak ide odmah iza „Put struje”; vodi na kartu `l=lines,substations&kv=380+,220-379`.
  - Provjereno lokalno (fixture podaci): računalo i 375 px, bez vodoravnog pomicanja.
  - Tamna tema (2026-12-14, na gridatlas.eu s tamnim varijablama postavljenim kroz CSSOM, snimka zaslona): sve
    četiri sheme čitljive; kontrast natpisa 8,1:1 (elektrana) i 6,1:1 (grad), crta 5,2:1, iscrtkanog voda 4,3:1,
    trafostanice 9,0:1 prema pozadini. Sitnica: na ugašenom Gradu 2 (prozirnost 0,3) broj „2” se gotovo ne vidi;
    namjerno je blijed, a opis ispod sheme to kaže riječima. Nije mijenjano.
  - Sukob s PR #112 (oba dodaju polja u `LearnCopy` i odjeljak u `learnPages.ts`): rješiti pri rebaseu.
- [x] Pojam „Pravilo N-1” / „The N-1 rule” u pojmovniku (vlasnik 2026-12-13: „da, dodaj N-1 u pojmovnik”), iza
  „Operator prijenosnog sustava”; definicija po SO GL čl. 3 t. 14. `e2e/story.spec.ts`: 21 → 22 sklopivih unosa
  (stari komentar „fourteen … five” bio je zastario: 15 pojmova i 7 pitanja).
- [x] N1-3 preview i odobrenje vlasnika (2026-12-14, vlasnik: „može, idemo dalje, dobro je”; spajanje PR #114 na vlasniku, nakon #112)

### Edukacija: baterijski spremnici (PLAN 2026-12-14, vlasnik izabrao temu: „Baterijski spremnici”)

**Cilj.** Odjeljak na Edukaciji (HR i EN) „Baterijski spremnici u šest rečenica”: što je baterija uz mrežu, čemu
služi (rezerve snage, pomicanje viškova sunca), koliko energije vrati, koliko dugo može davati snagu i po čemu se
razlikuje od reverzibilne hidroelektrane. Nastavak na odjeljke o reverzibilnoj (PR #112) i N-1 (PR #114).

**Pristup.**
1. Šest rečenica kao kartice (`list(…, "facts")`), svaka tvrdnja s izvorom koji je pročitan u izvorniku (L-098).
   Već provjereno (2026-12-14): EIA, Today in Energy 46756: u SAD-u 2019. baterije su vratile prosječno 82 %
   uložene energije, reverzibilne 79 %; prosječno trajanje baterija 46 min (2015.) → 1,5 h (2019.); reverzibilne
   rade s otprilike dvostruko većim faktorom iskorištenja. Ostalo tek treba pronaći i pročitati:
   - uloga u rezervama: SO GL (EU 2017/1485), definicija FCR-a i tko je smije davati (tehnološki neutralno);
   - stvarni baterijski spremnik u Hrvatskoj ili regiji iz izvora operatora/vlasnika (snaga MW, energija MWh,
     godina); ako se ne nađe pouzdan izvor, rečenica o primjeru se ne piše.
2. Razlika snage (MW) i energije (MWh) kod baterije, vezana na postojeći odjeljak „Snaga i energija”.
3. Kartica koja otvara kartu s tehnologijom „Baterije” (`l=lines,plants`, `t=battery`), s poštenim tekstom o tome
   koliko ih je na karti (prije pisanja izbrojiti u aktualnom izdanju; tekst bez broja ako se mijenja s izdanjem).
4. Mjesto: iza odjeljka o reverzibilnoj hidroelektrani (nakon spajanja #112), inače iza „Sunčana energija”.

**Alternative.** (i) Dio odjeljka o reverzibilnoj: kraće, ali miješa dvije teme. (ii) Shema ili graf punjenja i
pražnjenja kroz dan: bez stvarnih podataka bila bi izmišljena krivulja (CLAUDE.md), odbačeno dok nema izvora po
satima. (iii) Video: nije potreban, tekst i karta su dovoljni.

**Datoteke.** `web/src/seo/learnPages.ts` (+ test). Pojmovnik se ne dira, osim ako vlasnik želi pojam.

**Rizici.** Sukob s #112 i #114 u `learnPages.ts` i `tasks/todo.md` (rade se nakon njih ili se rebaseaju); izvor
za regionalni primjer možda ne postoji ili je samo novinski; brojke iz SAD-a moraju biti označene kao američke.

**Provjera.** vitest (iste brojke u oba jezika, poveznica na kartu s `battery`, vanjske poveznice samo na izvore),
cijeli `npm run check` nakon `npm ci` (L-115), e2e na CI-ju, preview, snimka zaslona (L-011).

- [x] B-1 izvori (SO GL FCR, regionalni primjer) pročitani i zapisani (2026-12-14):
  - **SO GL (EU 2017/1485)**, EUR-Lex, pročitano u izvorniku: čl. 3 t. 6 FCR = rezerve djelatne snage za
    zadržavanje frekvencije nakon neravnoteže; čl. 154(7)(c) u kontinentalnoj Europi pun FCR najkasnije za
    30 sekundi (pri odstupanju ≥ 200 mHz); čl. 156(9) jedinice s ograničenim spremnikom energije moraju pun FCR
    moći davati barem 15 minuta, a operator smije odrediti razdoblje od 15 do 30 minuta. Da je baterija takva
    jedinica, zaključak je naš (Uredba ne spominje baterije), pa tekst kaže „poput baterija”.
  - **EIA, Today in Energy 46756** (već provjereno): SAD 2019., baterije 82 %, reverzibilne 79 %; prosječno
    trajanje baterija 46 min (2015.) → 1,5 h (2019.).
  - **Šibenik**: FZOEU (javno tijelo), 9. 10. 2025., https://www.fzoeu.hr/en/contract-signed-for-a-60m-eur-investment-for-60-mw-battery-energy-storage-in-sibenik/10352:
    60 MW i 120 MWh, kod tvornice IMPOL-TLM u Šibeniku, IE-Energy; usluge uravnoteženja, HOPS-u „alat za
    uravnoteženje mreže”. ESS News, 9. 11. 2026., https://www.ess-news.com/2026/11/09/croatias-first-large-scale-standalone-60-mw-bess-goes-live/:
    svečano otvoren 4. 11. 2026., 110 kV, prva faza 10 MW / 20 MWh u radu od siječnja 2026., aFRR (sekundarna
    rezerva) za HOPS po ugovoru od rujna 2026. Napomena: iznosi potpore u izvorima se ne slažu (19,8 / 16,5 mil. €),
    pa se ne navode. 120 MWh / 60 MW = dva sata punom snagom (veza na „Snaga i energija”).
  - **Karta (izdanje 20261209T064145Z)**: u cijeloj regiji samo 25 baterija (IT 11, AT 7, HU 6, HR 1); jedina
    hrvatska je OSM `way/1476831252` u Zagrebu, bez snage. **Šibenske baterije nema na karti.** Tekst kartice to
    mora reći pošteno (baterije su na karti tek djelomično, iz OSM-a i GEM-a); broj se ne piše jer se mijenja s
    izdanjem. Ispravak izvora (OSM) nije dio ovog zadatka.
- [x] B-2 tekst (HR, EN), kartica karte, testovi (2026-12-14): odjeljak iza „Sunčana energija” (#112 još nije spojen; nakon njega može ići iza reverzibilne); 6 rečenica, 4 izvora, kartica `l=lines,plants&t=battery`; test istih brojki u oba jezika, mutacija (EN 82 → 83) obara test; snimka zaslona pročitana uz tekst (L-117).
- [x] B-3 preview i odobrenje vlasnika (2026-12-14: odobreno spajanjem, vlasnik: „napravi spajanja”; PR #115 spojen)
- [x] Odjeljak premješten iza reverzibilne hidroelektrane (2026-12-14, vlasnik: „da, premjesti baterije i provjeri
  tamnu temu”), kako plan B-1 (točka 4) kaže nakon spajanja #112: prvo voda kao baterija, pa baterije. Test drži
  mjesto i redoslijed vanjskih izvora.

### Priča „Kad ispadne vod” (DIZAJN 2026-12-14, vlasnik: „da, nova priča Kad ispadne vod”; čeka odobrenje teksta)
- Namjera: N-1 s edukacijske stranice ispričati na stvarnoj karti: kako je stvarna mreža građena da izdrži jedan
  ispad, i stvaran događaj u regiji koji pokazuje granicu pravila (21. 6. 2024.). Za čitatelja koji je pročitao
  sheme N-1 ili dolazi ravno na kartu.
- Ciljevi: šesta vođena priča u izborniku i na `/edukacija/`; N-1 odjeljak dobiva gumb na priču i izvor ENTSO-E.
  Ne-ciljevi: simulacija ispada na karti (nemamo tokove snage), isticanje pojedinih vodova po id-u (priče pokazuju
  mjesta, ne objekte). Anti-cilj: senzacionalizam ili okrivljavanje operatora; samo ono što izvještaj kaže.
- Pristupi: (1) nova priča (izabrano); (2) korak u postojećoj priči: N-1 postaje usputna rečenica; (3) samo gumbi
  s edukacije na mjesta: nije priča.
- Izvori: ENTSO-E, završni izvještaj ICS Investigation Expert Panela o incidentu 21. 6. 2024. (24./25. 2. 2025.,
  entsoe.eu i PDF entso-e_incident_report_240621_250225_02.pdf); slijed (12:09, 12:22, 12:24, obnova < 3 h)
  prema sažetku izvještaja (Balkan Green Energy News); Dalmacija: Dnevnik.hr, HRT, N1 (21. 6. 2024.). Prije
  objave pročitati izvještaj u izvorniku (PDF prevelik za alat: preuzeti u scratchpad i izvući tekst; pypdf nije
  dopušten, probati `pdftotext` ili čitanje stranica) i potvrditi svaku brojku i ime voda.
- Podaci karte (izdanje 20261209): trafostanice „400kV Podgorica 2” (19.200, 42.457) i „Ribarevine S/S”
  (19.740, 42.990) postoje; kod Korçë su trafostanice OST-a; Kardia je u Grčkoj, izvan karte (vod se vidi do
  granice ili ne: provjeriti na karti).
- Koraci (nacrt HR; EN isti smisao; ključ `kad-ispadne-vod`):
  1. Regija, vodovi + trafostanice, istaknuto 400 kV. „Mreža je pletivo, ne lanac.” — Istaknuti su vodovi od
     400 kilovolta. Spojeni su u petlje, pa do većine velikih trafostanica vodi više od jednog puta: kad jedan vod
     ispadne, struja sama krene ostalima. To je pravilo N-1.
  2. Okolica Zagreba, vodovi + trafostanice. „Više putova do grada.” — Oko Zagreba se vodovi skupljaju u
     trafostanice povezane s više strana. Operator unaprijed provjerava da ispad bilo kojeg od njih ne preoptereti
     ostale ni ne ostavi grad bez struje (Uredba 2017/1485, čl. 72, kao u odjeljku N-1).
  3. Crna Gora (Podgorica – Ribarevine), istaknuto 400 kV. „21. lipnja 2024., 12:09” — Na sjeveru Crne Gore ispada
     vod od 400 kV Ribarevine – Podgorica: raslinje ispod njega izazvalo je kratki spoj. Drugi vodovi preuzimaju
     teret i nijedan nije preopterećen: mreža drži, kako N-1 i predviđa.
  4. Albanija uz grčku granicu (Korçë), istaknuto 400 kV. „12:22: drugi vod” — Trinaest minuta kasnije, opet zbog
     raslinja, ispada vod od 400 kV Zemblak – Kardia između Albanije i Grčke. Sada nedostaju dva voda, a napon na
     jugoistoku naglo pada.
  5. Jugoistok (ME, BA, AL, Dalmacija). „12:24: mrak” — Zaštita odspaja vod za vodom i taj se dio mreže odvaja od
     ostatka Europe. Bez struje ostaju Crna Gora, BiH, gotovo cijela Albanija i gotovo cijela Dalmacija; mreža od
     400 kV obnovljena je za manje od tri sata.
  6. Regija. „N-1 štiti od jednog ispada, ne od dva” — Istraga ENTSO-E našla je tri uzroka: raslinje preblizu
     vodovima, operatore koji nisu vidjeli susjedne mreže u stvarnom vremenu i premalo mjera za održanje napona.
     Preporuke su redovito orezivanje, zajednički pogled na mrežu i zajednička pravila za napon.
- Izmjene: `stories/keys.ts` (novi ključ), `stories/stories.ts` (priča), ikona u `StoryPicker.tsx` i
  `learnPages.ts` (`STORY_ICONS`), testovi koji broje priče (`StoryPicker.test.tsx` „pet”, e2e ako broji),
  `learnPages.ts` N-1 odjeljak: gumb „Pogledaj kao priču” (`?story=kad-ispadne-vod`) i izvor ENTSO-E uz EUR-Lex,
  test vanjskih poveznica.
- Prepušteno izvedbi: točni pogledi (središte, zoom) uz snimku zaslona svakog koraka; ikona (lucide, npr. `Unplug`);
  procjena trajanja u izborniku računa se kao i za ostale.
- Provjera: testovi priča (ključevi, oba jezika, broj koraka), lint, tsc, Prettier, cijeli vitest; e2e na CI-ju;
  snimka svakog koraka na previewu i tekst čitan uz sliku (L-117); svaka brojka iz izvještaja u izvorniku.
- [x] S1 odobrenje teksta koraka (vlasnik, 2026-12-14: „da, odobravam tekst, kreni”)
- [x] S2 izvještaj ENTSO-E pročitan u izvorniku (PDF 16 MB, `pdftotext`): vremena su CEST; prvi ispad
  12:09:16 (Ribarevine – Podgorica 2, 400 kV, raslinje), drugi 12:21:30 / 12:21:33 (Zemblak – Kardia, 400 kV,
  raslinje), kaskada od 12:24; „grid was fully N-1 secure until the tripping of 400kV OHL Ribarevine – Podgorica 2”
  i „from 12:09:16 CEST, the grid was no longer N-1 secure”, što proračuni u stvarnom vremenu nisu pokazali
  (područja vidljivosti operatora, 12 min premalo za ručnu analizu); obnova: prva radnja 12:33, opterećenje svih
  TSO-ova vraćeno oko 16 h. Ispravci odobrenog teksta (vlasnik potvrdio 2026-12-14: „da, potvrđujem ispravke”): korak 3 „mreža drži, ali više
  nije spremna za sljedeći ispad”; korak 4 „12:21”, „dvanaest minuta”; korak 5 „vraćena do oko 16 sati” umjesto
  „400 kV za manje od tri sata” (to izvještaj ne kaže) i „velik dio Crne Gore, BiH i Albanije” (izvještaj: djelomičan
  raspad); korak 6 uzrok prema izvještaju (N-1 sigurna do 12:09, ne poslije, nije viđeno).
- [x] S3 priča (`kad-ispadne-vod`, 6 koraka), ikona `Unplug` u izborniku i na stranici, N-1 odjeljak: gumb na
  priču i izvor ENTSO-E uz EUR-Lex; testovi (vremena, mjesta koraka 3 i 4, istaknuto 400 kV, gumb, izvor, šest
  priča u izborniku); mutacije (12:22, pogrešno mjesto) padaju; tsc, eslint, Prettier, vitest za `src/stories`,
  `src/seo`, `src/panels/StoryPicker`, `src/state`. PR i CI slijede.
- [x] S4 snimke koraka i odobrenje vlasnika (zaključeno 2026-12-16): priča je objavljena; snimke koraka 3–5 na
  produkciji, mobitel i računalo, odobrene uz oznake ispada (#120, #124), okvir kamere (#126, #128) i prsten (#129).

#### Oznake ispada u priči — GOTOVO 2026-12-15 (#120, #124; plan 2026-12-14) (vlasnik: „Kako malo drugačije označiti vodove koji su u kvaru …”; izabrao A: „može a”)
- Namjera: u koracima 3–5 čitatelj odmah vidi gdje je i kada vod ispao; sad je vod u kvaru samo jedan od
  istaknutih vodova od 400 kV.
- Pristupi: (A) oznaka na mjestu kvara: crveni prsten koji pulsira i kratak natpis (izabrano); (B) shematska
  isprekidana crta između trafostanica: ravna crta uz pravu trasu zbunjuje; (C) pravi vod iz podataka po id-u:
  krhko (id se mijenja s buildom, vodovi nemaju imena, grčki dio Zemblak – Kardia nije u podacima) i protiv
  pravila „mjesta, ne objekti”.
- Model: `StoryStep.marks?: readonly StoryMark[]`, `StoryMark = { lng, lat, label: Text, past?: true }`. Oznaka je
  mjesto (koordinata), ne objekt: ostaje točna i kad se podaci promijene.
- Mjesta (izvještaj ENTSO-E, pogl. 6.2 i 6.3): Zemblak – Kardia: raspon stupova 257–258 na albanskom tlu, kvar „at
  19.2% of the line” od Zemblaka: točka na trasi voda iz izdanja 20261209 na ~19 % od Zemblaka. Ribarevine –
  Podgorica 2: raspon 174–175, bez koordinata u izvještaju: točka na sredini trase voda iz izdanja. Natpis ne tvrdi
  točan stup („Ispad 12:09” / „Tripped 12:09”); komentar u kodu navodi izvor i da je mjesto Ribarevine približno.
  Koordinate se jednom izvuku iz `lines.ndjson.gz` (400 kV vod između tih trafostanica) i upišu kao konstante.
- Koraci: 3: [12:09]; 4: [12:09 `past`, 12:21]; 5: [12:09 `past`, 12:21 `past`]; 1, 2, 6 bez oznaka. `past`: prigušen
  prsten bez pulsiranja, natpis ostaje (ispadi se zbrajaju).
- Crtanje: novi prazan GeoJSON izvor `story-marks` i slojevi iznad vodova (prsten, jezgra, natpis; boja iz `palette`,
  crvena čitljiva u svijetloj i tamnoj temi); `MapApi.showMarks(features | null)`; čista funkcija
  `marksToFeatures(marks, lang)`; pulsiranje kroz `requestAnimationFrame` (čista funkcija vremena kao
  `selectionPulse.ts`, ponavlja se dok je korak otvoren); uz `prefers-reduced-motion` mirno. Izlaz iz priče ili
  korak bez oznaka: izvor prazan.
- Izmjene: `stories/stories.ts` (tip, oznake koraka 3–5), `stories/marks.ts` (+test), `map/layers.ts`,
  `map/sources.ts`, `map/palette.ts`, `map/MapView.tsx` (`showMarks`, pulsiranje), `app/App.tsx` (prosljeđuje oznake
  koraka i jezik), `stories/stories.test.ts`, `map/style.test.ts`.
- Rizici: natpis prekriva naziv trafostanice (pomak natpisa, provjera na snimci); korak 5 (zoom 6.3) mora imati obje
  oznake u kadru (provjera na previewu, inače pomak pogleda); mobitel: panel priče ne smije prekriti oznaku.
- Provjera: testovi (oznake samo u koracima 3–5; vremena u natpisima jednaka vremenima u naslovima; oznaka 3 unutar
  okvira Podgorica 2 – Ribarevine, oznaka 4 u Albaniji blizu Zemblaka; `past` u koracima 4–5; `marksToFeatures` za oba
  jezika i prazan popis; slojevi postoje i izvor je prazan bez priče); mutacije; tsc, eslint, Prettier, vitest; snimke
  koraka 3–5 u svijetloj i tamnoj temi i na mobitelu na previewu PR-a #120 (isti PR).
- [x] M1 plan odobren (vlasnik, 2026-12-15: „da, kreni s oznakama ispada”)
- [x] M2 koordinate iz izdanja 20261209: Podgorica 2 – Ribarevine je `osm:way/1256006069` (84,6 km), oznaka na
  polovici trase (19.408, 42.750); Zemblak – Kardia je `osm:way/666594586` (94,6 km, AL+GR): 19,2 % trase pada
  ~0,5 km u Grčkoj (Natural Earth), a izvještaj kaže albansko tlo, pa je oznaka na trasi ~3 km unutar Albanije
  (21.000, 40.602). Odstupanje od plana: pogled koraka 5 pomaknut na (18.5, 42.3, zoom 6.2), da oznaka kod
  Zemblaka ne stoji na rubu; prošla oznaka 12:09 u koraku 4 je izvan kadra (namjerno, kadar je kod Zemblaka).
  Testovi: broj oznaka po koraku, vremena u natpisima, `past`, mjesta, trenutne oznake u kadru 600×500 px;
  mutacije (oznaka u Grčkoj, prva oznaka bez `past` u koraku 4) padaju.
- [x] M3 izvor `energymap-story-marks` u stilu (diff ga nosi), slojevi prsten / točka / natpis (natpis samo uz
  fontove podloge), boja `fault` (svijetla #D0021B, tamna #FF3B3B) u bijelom obrubu da se odvoji od crvenih vodova
  400 kV; pulsiranje `markPulse` (1,6 s) kroz `requestAnimationFrame`, `data-mark-pulse` na karti, uz smanjeno
  kretanje mirno; testovi stila (prazan izvor, slojevi iznad vodova, prsten samo oko trenutne, valjan stil u obje
  teme). tsc, eslint, Prettier, vitest (`src/stories`, `map`, `seo`, `panels`, `state`, `app`: 809 prošlo).
- [x] M3b pregled s dva agenta (vlasnik: „napravi provjeru s agentima kad završi”). Nađeno i popravljeno:
  (1) pulsiranje kroz `setPaintProperty` u svakom kadru sprječavalo je `idle` karte dok je korak otvoren (L-119):
  prsten je sad HTML marker s CSS animacijom (`.markRing`, `prefers-reduced-motion` mirno), stil se ne mijenja;
  odstupanje od plana: nema `MapApi.showMarks` ni rAF petlje, oznake idu kroz izvor u stilu, pulsira samo HTML;
  (2) prošle oznake na snimci koraka 5 jedva su se vidjele: sad imaju miran prsten u stilu (kako je plan i rekao),
  točka 0,8; (3) test redoslijeda slojeva gleda zadnji sloj vodova i sva tri sloja oznaka ispod svjetla priče;
  (4) e2e `story.spec.ts`: prsten 12:09 → 12:21 → nijedan → nazad → zatvaranje, karta `ready` dok prsten radi,
  smanjeno kretanje bez animacije; (5) komentar u `stories.ts` navodi izvještaj s poveznicom, OSM vodove i Natural
  Earth. Otvoreno za vlasnika: oznaka 12:09 stoji na polovici voda (izvještaj ne daje mjesto) — dodati
  „približno” u natpis? Preview: natpisi se na previewu ne vide jer preview nema detaljnu podlogu (bez fontova);
  snimka na mobitelu nije uspjela (Chrome se zamrzavao i na produkciji pri promjeni veličine prozora).
- [x] M3c natpis prve oznake „Ispad 12:09 (približno)” / „Tripped 12:09 (approx.)” (vlasnik 2026-12-15: „da,
  dodaj približno”): izvještaj daje raspon stupova, ne mjesto; druga oznaka (12:21) ostaje bez, njezino mjesto
  izvještaj daje. Test u `stories.test.ts` i e2e natpis prstena.
- [x] M4a snimke na produkciji (Playwright, 2026-12-15): oznake na mjestu u koracima 3–5, karta `ready` u svakom,
  natpisi se crtaju (prava podloga). Nađeno: „Ispad 12:09 (približno)” lomio se u dva retka i ležao preko
  „MONTENEGRO” / „Podgorica”. Popravak (vlasnik: „da, popravi natpise oznaka ispada”): `text-max-width` 30
  (jedan redak) i `text-ignore-placement: false` (natpis i dalje uvijek nacrtan, a nazivi podloge, koji se
  postavljaju poslije jer su ispod, sklanjaju se). Provjereno podmetanjem izmjene na produkciji: jedan redak,
  „MONTENEGRO” se skloni; test u `style.test.ts`.
- [x] M4 odobrenje vlasnika (2026-12-15: „odobravam oznake”), popravak natpisa spojen u #124.

## Gumb „Vođene priče” na karti — GOTOVO 2026-12-15 (#122) (vlasnik: „vođene priče da budu stalno istaknute dok ne stisne X na njih? Kako to staviti na mobitelu kad je mal ekran?”; „da, napiši plan za gumb Vođene priče”; čeka potvrdu)
- Zašto: priče se sad otvaraju samo iz kartice dobrodošlice (nestaje nakon prvog korištenja karte; na mobitelu je
  uopće nema, `display: none` ispod 720 px) i s `/edukacija/`. Na samoj karti ništa ne kaže da postoje.
- Cilj: mali gumb na karti „Vođene priče · 6” (broj priča koje ovo izdanje može pustiti) s ×; klik otvara izbornik
  priča (`StoryPicker`, isti kao iz dobrodošlice); × ga skriva zauvijek u tom pregledniku.
  Ne-ciljevi: novi izbornik ili popis priča u gumbu; nagovaranje (nema pulsiranja ni skočnog prozora).
  Anti-cilj: gumb koji prekriva kartu, legendu ili trake na mobitelu.
- Pristupi: (A) gumb na karti s × (izabrano, vlasnik); (B) stalna stavka „Priče” u gornjem izborniku: na mobitelu
  završi u izborniku; (C) točkica na „Edukaciji”: ne vodi ravno na priče.
- Položaj:
  - računalo i tablet (> 720 px): prvi u stupcu `.dock` (dolje lijevo, desno od bočne ploče, iznad trake s
    datumom), pa se slaže s trakama uživo/plina umjesto da ih prekriva; pilula: ikona `Route`, „Vođene priče · 6”, ×.
  - mobitel (≤ 720 px): `.dock` je ondje ispod karte, pa gumb lebdi nad kartom dolje desno, iznad atribucije
    (`bottom: calc(var(--map-chrome) + 8px)`, kao legenda u ugrađenom prikazu); okrugla ikona s natpisom „Priče”,
    visina 40 px; × zasebna mala tipka uz nju, dodirna površina 44 px. Isti komponent, mjesto bira
    `useMediaQuery("(max-width: 720px)")` (već se koristi u App.tsx).
- Kad se ne prikazuje: priča traje ili je izbornik priča otvoren; odabran objekt (detalji); otvoren list legende
  na mobitelu; na mobitelu dok su trake (`.dock`) otvorene; uvodni let; ugrađeni prikaz; kartica dobrodošlice je
  na ekranu (ondje je već ulaz u priče); stranica nije karta; nijedna priča ne može se pustiti.
  Pravilo kao čista funkcija `storyChipShown(stanje): boolean` s testom za svaki uvjet.
- Pamćenje: `localStorage` ključ `gridatlas-stories-chip` = `closed`, čita se i piše u `try` kao `Welcome.tsx`
  (bez spremišta: gumb se vrati sljedeći put). Priča odgledana do kraja ne skriva gumb.
- Tekstovi (i18n hr/en): `storiesChip` „Vođene priče” / „Guided stories”, `storiesChipShort` „Priče” / „Stories”,
  `storiesChipClose` „Sakrij vođene priče” / „Hide guided stories” (aria-label ×). Broj: `{n}` uz natpis.
- Izmjene: `panels/StoriesChip.tsx` + `.module.css` + test, `app/App.tsx` (mjesto, uvjeti, otvaranje izbornika),
  `app/App.module.css` (položaj na mobitelu), `i18n/hr.ts`, `i18n/en.ts`, `e2e/story.spec.ts`.
- Rizici: tamna tema i kontrast; na mobitelu gumb uz atribuciju i gumbe za zum (zum je gore desno, nema sudara);
  zbijanje `.dock` stupca kad su otvorene dvije trake (na računalu gumb ostaje mali, jedan redak).
- Provjera: jedinični testovi (`storyChipShown` za svaki uvjet; klik otvara izbornik; × skriva i zapisuje ključ;
  zapisan ključ: nema gumba; broj priča bez ruta kad izdanje nema rute); e2e na računalu i mobitelu: gumb
  vidljiv nakon zatvaranja dobrodošlice, otvara izbornik, × ga skriva i ostaje skriven nakon ponovnog učitavanja;
  tsc, eslint, Prettier, vitest; snimke na previewu (svijetla, tamna, mobitel 390 px).
- Zaseban PR nakon #120 (oba diraju `App.tsx`).
- [x] C1 plan odobren (vlasnik 2026-12-15: „da, kreni s gumbom Vođene priče”)
- [x] C2 `panels/storiesChipRule.ts` (`storyChipShown`, `playableStories`, pamćenje × u `localStorage`
  `gridatlas-stories-chip`), `panels/StoriesChip.tsx` + CSS, tekstovi hr/en; testovi: svaki uvjet na oba ekrana,
  broj priča bez ruta, spremište bez pristupa; klik otvara, × skriva, kratki natpis na mobitelu. Datoteka pravila
  nije `storiesChip.ts`: Windows ne razlikuje velika i mala slova pa se `./StoriesChip` miješao s njom.
- [x] C3 App.tsx: na računalu prvi u `.dock`; na mobitelu iz trake bez visine između karte i `.dock`
  (`.chipAnchor`), pa lebdi nad donjim desnim kutom karte iznad atribucije gdje god karta završava (odstupanje
  od plana: `bottom` od dna `.main` pao bi na trake ispod karte). Uvjeti: zatvoren, ugrađeno, uvod, priča ili
  izbornik, odabir, nijedna priča; na računalu kartica dobrodošlice; na mobitelu list postavki ili legende i
  otvorene (nesložene) trake. Usput nađeno: izbornik priča stajao je u `.welcome` koji je na mobitelu
  `display: none`, pa se ondje ne bi otvorio; sad je u `.details` (na mobitelu donji list, na računalu se
  pomiče). Usput ispravljeno: dobrodošlica je govorila „Pet kratkih obilazaka”, priča je šest. e2e
  `story.spec.ts` (računalo i mobitel): gumb nakon dobrodošlice / odmah na mobitelu unutar karte iznad
  atribucije, otvara izbornik, nema ga dok priča traje, vraća se, × ga skriva i nakon ponovnog učitavanja.
  Lokalno: tsc, eslint, Prettier, vitest (`app`, `panels`, `i18n`, `stories`: 341 prošlo); e2e lokalno nije
  pouzdan (poslužitelj za testove nije se stigao pokrenuti u 180 s), pa ga provjerava CI.
- [x] C4 snimke na produkciji nakon objave (#122, 5448398), Playwright jer se Chrome zamrzavao pri sužavanju prozora:
  računalo 1440 px svijetla i tamna (gumb dolje lijevo iznad trake s datumom, ne dira legendu ni ploču), mobitel
  390 px svijetla i tamna (gumb dolje desno iznad mjerila i atribucije, 42 px), izbornik na mobitelu kao donji
  list; odabir priče zatvara izbornik i otvara karticu priče. Vlasnik 2026-12-15: „da, odobravam izgled gumba”.

## Obje oznake ispada na ekranu i na mobitelu (PLAN 2026-12-15, vlasnik: „da, napiši plan za 5. korak na mobitelu”; odobreno: „da, kreni s okvirom kamere za oznake”) — GOTOVO 2026-12-15 (#126)
- Što je primijećeno (snimke na produkciji 2026-12-15, mobitel 390 px): u 5. koraku priče „Kad ispadne vod”
  („12:24: mrak”) vidi se samo oznaka 12:09; 12:21 kod Zembláka je izvan ekrana. Na računalu se vide obje.
- Uzrok: korak ima stalan pogled (`SOUTH_EAST`: 18.5, 42.3, zoom 6.2) i `travelTo` ne gleda ni širinu karte ni
  ploče preko nje. 12:21 je ~260 px istočno od sredine pri zoomu 6.2, a mobitel ima ~195 px do ruba; kartica
  priče (donji list, `data-map-cover`) uz to skriva donji dio karte. Test u `stories.test.ts` provjerava
  oznake u karti od 600 × 500 px, pa mobitel ne pokriva.
- Namjera: u svakom koraku s oznakama čitatelj vidi oznake koje korak opisuje, na bilo kojem ekranu, u dijelu
  karte koji ploče ne skrivaju. Na računalu, gdje već stanu, ništa se ne mijenja.
- Pristupi:
  - (A, predlažem) kamera koja uokviri oznake: kad korak ima oznake, `travelTo` ostaje na sredini koraka, ali
    smanji zoom koliko treba da sve oznake koje se moraju vidjeti stanu u slobodni dio karte s rubom za natpis,
    i pomakne cilj u sredinu slobodnog dijela kao što to već radi `flyTo` (`coverOffset`). Zoom se nikad ne
    povećava iznad zoma koraka. Radi za sve sadašnje i buduće korake s oznakama, bez brojeva po ekranu.
  - (B) drugi pogled za uske ekrane (npr. `mobileView` u koraku): jednostavno, ali brojevi pisani rukom za jednu
    širinu; 360 px ili vodoravan mobitel opet bi mogli rezati, a svaki novi korak traži dva pogleda.
  - (C) samo spustiti zoom koraka 5 (npr. 5.6) za sve: računalo bi dobilo nepotrebno udaljenu kartu, a kartica
    na mobitelu i dalje skriva dno.
- Koje se oznake moraju vidjeti: one koje nisu `past`; ako su sve `past` (5. korak), sve. To je isto pravilo
  koje sad provjerava test od 600 × 500 px (u 4. koraku 12:09 smije biti izvan ekrana).
- Datoteke:
  - novo `web/src/stories/frame.ts`: čista funkcija
    `fitZoom(view: View, marks: readonly StoryMark[], free: { halfWidth: number; halfHeight: number }): number`
    — Web Mercator (svijet 512 px pri zoomu 0), rub za prsten i natpis (vodoravno pola najdužeg natpisa,
    procjena ~90 px; okomito ~40 px jer je natpis ispod oznake), vraća `min(view.zoom, potreban zoom)`;
    i `marksToShow(marks)` (pravilo iznad). Test `frame.test.ts`: 5. korak na 390 × ~420 px slobodnog dijela
    daje zoom < 6.2 i obje oznake unutar; isti korak na 1440 px ostaje 6.2; korak bez oznaka ne mijenja zoom;
    slobodni dio manji od ruba ne daje NaN ni negativan zoom (donja granica, npr. zoom koraka − 2).
  - `web/src/map/MapView.tsx`: `travelTo` prima i oznake koraka (neobavezno); u `requestAnimationFrame` izmjeri
    kartu i `[data-map-cover]` (kao `flyTo`), izračuna slobodni dio iz `coverOffset` i zoom iz `fitZoom`, leti
    s `offset`. Bez oznaka ponaša se točno kao sad (povratak na pogled prije priče, ostale priče).
  - `web/src/map/cover.ts`: uz pomak vraća i veličinu slobodnog dijela (nova funkcija `freeArea`, `coverOffset`
    ostaje kakav je da `flyTo` ne dira).
  - `web/src/app/App.tsx`: poziv `travelTo(..., step.marks)`.
  - `web/src/stories/stories.test.ts`: uz provjeru 600 × 500 dodati provjeru na mobitelu (390 px, slobodna visina
    kakvu ostavlja kartica) preko `fitZoom`.
- Rizici: kartica priče na mobitelu mijenja visinu s tekstom koraka; mjeri se u sljedećem okviru, kad je nova
  kartica već iscrtana (isto kao `flyTo`). Natpis širi od procjene mogao bi se malo odrezati na rubu; procjena
  se uzima za najduži natpis („Ispad 12:09 (približno)”). Pod smanjenim pokretima MapLibre skače, kao i sad.
- Provjera: tsc, eslint, Prettier, vitest (`stories`, `map`); e2e postojeći testovi priče moraju proći bez
  izmjena; snimke na previewu/produkciji Playwrightom: mobitel 390 px i 360 px, koraci 3–5, obje teme, i
  računalo 1440 px (zoom 5. koraka neizmijenjen).
- [x] P1 plan odobren (vlasnik 2026-12-15: „da, kreni s okvirom kamere za oznake”)
- [x] P2 `map/frame.ts` (ne `stories/frame.ts`: čista geometrija karte, bez znanja o pričama): `fitZoom`,
  `MARK_MARGIN` (88 px sa strane, 20 iznad, 44 ispod), `MAX_ZOOM_OUT` 2 (i `centerFor`, uklonjen u ispravku ispod); `stories/marks.ts`
  `marksInView`; `map/cover.ts` `freeArea` (`coverOffset` sad iz nje, ponašanje isto). Testovi: računalo
  ostaje na 6,2, mobitel ide van točno koliko treba, rub za natpis ispod, nema oznaka / oznaka u sredini,
  premalo mjesta daje granicu; u `stories.test.ts` svaki korak s oznakama na
  360 × 340 px stane bez udaranja u granicu.
- [x] P3 `travelTo(lng, lat, zoom, tilt, keep)`: s oznakama mjeri kartu i ploče u sljedećem okviru, računa
  zoom i leti s pomakom iz `freeArea` (u #126 središte se računalo zasebno, `centerFor`, zbog krivog zaključka
  da se MapLibreov `offset` mjeri pri početnom zoomu; ispravljeno, L-121). Okvir koji čeka otkazuje se kad dođe
  sljedeći korak ili zatvaranje priče. Bez oznaka let je isti kao prije. Na računalu 5. korak ostaje na
  zoomu 6,2, a središte se pomakne ~13 px u slobodni dio između ploča (to je dio pristupa A).
  Lokalne snimke (dev poslužitelj, testni podaci, produkcijske granice regije): mobitel 390 px 5. korak zoom
  4,91, 360 px 4,69, obje oznake iznad kartice; 3. i 4. korak isti zoom, oznaka iznad kartice; računalo
  1440 px 5. korak 6,2. Natpisi se lokalno ne crtaju (nema fontova osnovne karte), provjera na produkciji.
  tsc, eslint, Prettier, vitest (`map`, `stories`, `app`, `panels`: 527 prošlo).
- [x] P4 snimke na produkciji nakon objave i odobrenje vlasnika. Spojeno #126 (d9dafd7); prva objava pala na
  instalaciji tippecanoea (`apt`: 403 od packages.microsoft.com), ponovljeni posao prošao. Snimke (Playwright,
  2026-12-15), karta `ready` u svakom koraku: mobitel 390 px svijetla i engleski tamna, 5. korak zoom 4,91, obje
  oznake i oba natpisa iznad kartice; 360 px tamna, zoom 4,69, isto; 3. korak na mobitelu oznaka i natpis
  iznad kartice, „Podgorica” vidljiva; računalo 1440 px 5. korak zoom 6,2, obje oznake. Primijećeno: pri
  zoomu ~4,9 natpis države „MONTENEGRO” s osnovne karte prolazi kroz prsten 12:09 (prsten nije simbol, pa mu
  se natpisi ne sklanjaju); vlasnik nije tražio promjenu. Vlasnik 2026-12-15: „da, odobravam oznake”.
- Ispravak 2026-12-15 (vlasnik: „da, otvori PR s ispravkom lekcije i brisanjem centerFor”): javljeno da i let
  za odabir (pretraga, klik) krivo pada iznad lista na mobitelu; netočno, MapLibre `offset` primjenjuje pri
  ciljnom zoomu (izvor MapLibrea 6.21 i lokalni pokus s produkcijskim granicama: isto središte kao `centerFor`).
  Lokalno odstupanje bilo je od `maxBounds` testnih podataka. `centerFor` uklonjen, `travelTo` leti s
  `offset`; L-121 prepisana.
- Usput: naslov odjeljka „Oznake ispada u priči” još je pisao „PLAN 2026-12-14”; sad „GOTOVO 2026-12-15
  (#120, #124)”.

## Prsten oznake tjera natpise osnovne karte (GOTOVO 2026-12-16 (#129); PLAN 2026-12-15, vlasnik: „napiši plan da prsten oznake tjera natpise osnovne karte”; pristup A odobren 2026-12-16: „da, kreni s prozirnom ikonom za prsten”)
- Što je primijećeno (produkcija, #126/#128): u 5. koraku priče „Kad ispadne vod” na mobitelu (zoom ~4,9)
  natpis države „MONTENEGRO” prolazi kroz prsten oznake 12:09. Naš natpis „Ispad 12:09 (približno)” natpise
  osnovne karte već tjera (#124), ali točka i prsten su `circle` slojevi, a krugovi ne sudjeluju u
  raspoređivanju natpisa, pa im se natpisi ne sklanjaju.
- Namjera: oko mjesta oznake (točka i prsten, ~28 × 28 px) ne piše se nijedan natpis osnovne karte, u svakom
  koraku i na svakom ekranu; izgled oznake ostaje isti.
- Pristupi:
  - (A, predlažem) prozirna ikona u sloju natpisa oznake: `story-mark-label` dobiva `icon-image` prozirne
    slike 28 × 28 px s `icon-allow-overlap: true` i `icon-ignore-placement: false`, kao tekst. Ikona se ne
    vidi, ali zauzima mjesto prstena pri raspoređivanju, pa se natpisi osnovne karte (raspoređuju se poslije
    naših) sklanjaju i s prstena, ne samo s teksta. Ništa se ne crta drugačije.
  - (B) prazan prvi redak u tekstu natpisa (`format` s razmakom veličine prstena iznad teksta): bez slike, ali
    ovisi o mjerama znakova fonta i teže se čita što radi.
  - (C) prsten crtati kao ikonu umjesto kruga: zauzimao bi mjesto sam, ali mijenja izgled i pulsiranje (prsten
    koji raste je CSS iznad karte), pa je veći zahvat za isti učinak.
- Kako slika dolazi u kartu: karta ima jedan „resolver” za slike koje stil traži, a nema (`provideSigns` u
  `map/plantIcons.ts`, ikone elektrana; nova tema ili jezik počinje bez slika). Taj resolver dobiva i prozirnu
  sliku oznake (`story-mark-space`, `new ImageData(28, 28)`), bez drugog resolvera koji bi pregazio prvi.
- Datoteke:
  - `web/src/map/layers.ts`: `MARK_SPACE_IMAGE` i veličina (28 px); u `story-mark-label` `icon-image`,
    `icon-allow-overlap: true`, `icon-ignore-placement: false`, `icon-size: 1`. Sloj postoji samo kad
    osnovna karta ima natpise (`labels`), kao i sad; bez natpisa nema se što sklanjati.
  - `web/src/map/plantIcons.ts`: resolver poznaje i `MARK_SPACE_IMAGE` (prozirna slika); ime funkcije ostaje
    ili postaje `provideImages` ako se tako čita jasnije (bez promjene ponašanja za ikone elektrana).
  - `web/src/map/style.test.ts`: raspored sloja natpisa ima ikonu, `icon-allow-overlap` true,
    `icon-ignore-placement` false; `plantIcons` test: resolver dodaje prozirnu sliku 28 × 28 i ne dira
    poznate ikone elektrana; sliku koju karta već ima ne dodaje drugi put.
- Rizici: natpisi gradova uz samu oznaku (npr. „Podgorica” u 3. koraku) mogu nestati kad su bliže od ~14 px
  prstenu; to je i namjera, a „Podgorica” je u 3. koraku ~200 px daleko. Prozirna slika ne smije biti
  „sdf” (nije potrebno bojanje). Pri promjeni teme stil se gradi iznova i slika se traži ponovno; resolver to
  pokriva kao za ikone elektrana.
- Provjera: tsc, eslint, Prettier, vitest (`map`); e2e priče bez izmjena; snimke na produkciji nakon objave:
  mobitel 390 i 360 px, koraci 3–5, obje teme i engleski, računalo 1440 px; „MONTENEGRO” u 5. koraku ili
  odmaknut ili skriven, ne preko prstena.
- Odstupanje u izradi: `MARK_SPACE_IMAGE` (i `MARK_SPACE_PIXELS`, `markSpaceImage`) stoji u `plantIcons.ts`, ne u
  `layers.ts`, jer `layers.ts` već uvozi iz `plantIcons.ts`, pa bi obrnuti uvoz bio kružni. Resolver je
  preimenovan u `provideImages`; ponašanje za ikone elektrana je isto.
- [x] R1 plan odobren
- [x] R2 prozirna slika u resolveru, ikona u sloju natpisa, testovi (tsc, eslint, Prettier; vitest `map stories`
  217 prošlo)
- [x] R3 snimke na produkciji i odobrenje vlasnika (2026-12-16, vlasnik: „da”): 5. korak na mobitelu 390 px
  (svijetla), 360 px (tamna) i na engleskom: prsten čist, „MONTENEGRO” se na zumu ~4,9 ne crta (karta ga ne
  može odmaknuti, pa ga izostavlja); ostale države ostaju. Računalo, koraci 3 i 5: bez novih preklapanja.
  Ikone elektrana nisu snimljene u priči (sloj u priči nije uključen); isti kod kao prije, e2e prošao.
  Naknadno snimljene na produkciji (2026-12-16, vlasnik: „može, radi”): sloj Elektrane, Dalmacija i Krško,
  računalo 1440 px svijetlo i mobitel 390 px tamno, te nakon promjene teme (nova tema počinje bez slika):
  kapi, elise, sunca, plamen i atom crtaju se; konzola bez poruka o slikama koje nedostaju.

## Boje za daltoniste (5.2) — GOTOVO 2026-12-16 (#133); PLAN 2026-12-16 (vlasnik: „ok, napiši plan za boje za daltoniste”; pristup A odobren 2026-12-16: „da, kreni sa svjetlinom uz iste nijanse”)
- Otvorena odluka iz serije 5 (5.2): zadržati OpenInfraMap konvenciju (380 kV crvena, 220 kV zelena, 110 kV plava,
  60 kV ljubičasta) ili jednobojna skala za napone.
- Mjerenje (2026-12-16): boje iz `web/src/map/palette.ts` simulirane za protanopiju, deuteranopiju i tritanopiju
  (Machado i sur. 2009, puna jačina), razlika u OKLab prostoru (0 = ista boja; ispod ~0,05 se na tankoj liniji
  ne razlikuje). Najgori parovi:
  - naponi: 110 ~ 60 kV pri protanopiji 0,008 (svijetla) / 0,023 (tamna), pri deuteranopiji 0,038 / 0,023;
    380 ~ 220 kV pri deuteranopiji 0,051 / 0,050; 220 ~ 110 kV pri tritanopiji 0,041 / 0,048; „nepoznat” siv
    blizu 220 kV i <60 kV (~0,07). Pomaže to što je 380 kV već deblja linija od 220 kV, a niži naponi tanji.
  - udio zelene struje na punionicama (visok / srednji / nizak = zelena / jantarna / crvena): visok ~ nizak
    pri deuteranopiji 0,045 / 0,029, dakle baš zelena i crvena.
  - slobodni kapacitet HEP ODS: „nema mjesta” (crvena) ~ D pri protanopiji 0,070 (svijetla), ~ A 0,046 (tamna).
  - vrste elektrana (13 boja): plin ~ biomasa pri deuteranopiji 0,006 / 0,014; hidro ~ nuklearna 0,017 / 0,020;
    lignit ~ geotermalna 0,014 / 0,009; vjetar ~ baterije 0,05 / 0,014 i već bez simulacije u tamnoj temi
    0,014. Od zooma 8 vrstu nosi i znak u krugu (kap, elisa, sunce…), ispod toga samo boja; boje vrsta
    koriste i grafovi (Proizvodnja kroz vrijeme, miks), gdje znaka nema.
- Namjera: ista karta za sve, bez posebnog načina rada: tko ne razlikuje crvenu i zelenu (oko 8 % muškaraca)
  razlikuje razrede napona, pojaseve zelene struje i vrste elektrana; tko vidi normalno ne primijeti veliku
  promjenu (iste nijanse, druga svjetlina).
- Pristupi:
  - (A, predlažem) zadržati konvenciju nijansi i razdvojiti boje svjetlinom i zasićenjem, tako da par preživi
    svaku od tri simulacije: npr. 380 kV tamnija crvena, 220 kV svjetlija žućkasto-zelena, 60 kV svjetlija
    ružičasto-ljubičasta umjesto plavkaste; pojas „visok” plavkasto-zelen i tamniji, „nizak” svjetliji crveni;
    za vrste elektrana prilagoditi najgore parove. Jedna paleta po temi, kao sad; mijenjaju se samo vrijednosti.
  - (B) poseban prekidač „boje za daltoniste” s trećom paletom (npr. Okabe-Ito): savršenija razdvojenost za one
    koji ga uključe, ali ga ljudi rijetko traže, dvostruko održavanje svake boje, a stanje treba spremati,
    pokazati u legendi i provući kroz sve što čita paletu (13 datoteka).
  - (C) jednobojna skala napona (npr. od svijetle do tamne plave): radi za sve vrste daltonizma, ali napušta
    konvenciju koju korisnici OpenInfraMap/OSM karata znaju, a vodovi se slabije odvajaju od rijeka i mora.
- Cilj koji test drži (obje teme; normalan vid i tri simulacije):
  - naponi (6 razreda), pojasevi zelene struje (3) i kapacitet („nema mjesta” prema A–D): svaki par ≥ 0,10;
  - vrste elektrana: svaki par ≥ 0,05 (ostatak nose znakovi); ako se to ne može postići bez gubitka
    prepoznatljivosti (hidro plava, sunce žuto, vjetar tirkizna…), vraćam se s najboljim postignutim brojem
    prije nego što išta spojim;
  - kontrast prema kopnu podloge ≥ 3 : 1 (WCAG 1.4.11, grafički elementi) za linije napona i krugove elektrana,
    da posvjetljivanje ne izbriše vod na svijetloj karti.
- Izmjene:
  - `web/src/map/palette.ts`: nove vrijednosti `voltage`, `technology`, `green`, `capacity` (obje teme);
  - `web/src/map/cvd.ts` (novo, čisto): simulacija (Machado 2009, linearni RGB), OKLab, razlika i WCAG kontrast;
  - `web/src/map/palette.test.ts` (novo): pragovi iznad za svaki par, u obje teme i četiri pogleda, te kontrast;
    jedan test same simulacije na poznatim vrijednostima (crvena i zelena pri deuteranopiji se približe);
  - `web/src/seo/style.ts`: boje vrsta na statičnim stranicama ručno su prepisane iz palete; čitati ih iz
    `PALETTES.light.technology` (ili test jednakosti), da se ne raziđu.
- Izvan opsega (zapisano): boje godina u grafu `EnergyView` (`YEAR_COLORS`), toplinski tok, cijene i faze
  geotermalnih lokacija (jednobojne ili toplo-hladne rampe); poseban prekidač (B); crtkanje (crtkano već znači
  „u izgradnji ili planirano”).
- Rizici: promjena izgleda koju korisnici primijete (zato iste nijanse); posvijetljena boja može se slabije
  vidjeti na svijetloj podlozi (test kontrasta); grafovi i legenda mijenjaju se zajedno s kartom (ista paleta),
  što je i namjera; simulacija je model, ne stvarni korisnik.
- Provjera: tsc, eslint, Prettier, vitest; e2e bez izmjena; snimke prije i poslije (lokalno s produkcijskim
  podacima ili na produkciji nakon objave) uz Chromeovu emulaciju vida (`Emulation.setEmulatedVisionDeficiency`:
  deuteranopija, protanopija, tritanopija): mreža na zoomu 6 i 9, elektrane na zoomu 7 i 9, punionice, kapacitet
  HEP ODS i graf miksa, obje teme; vlasnik odobrava izgled.
- Odstupanja od plana (2026-12-16, pri traženju boja; vlasniku javljeno uz snimke):
  - Kontrast: pravilo „≥ 3 : 1 za svaku boju” ne može vrijediti, jer je ispod toga već danas svijetla tema: sunce
    2,3, „ostalo” 2,8, napon <60 kV 2,7, pojas „srednji” 2,7 (jasno žuto ne postiže 3 : 1 na `#F3F4F5`).
    Novo pravilo u testu: ≥ 3 : 1, osim popisa iznimaka koje ne smiju pasti ispod današnje vrijednosti; rampa
    kapaciteta A–D se ne provjerava (namjerno blijeda do tamna).
  - Pragovi razlike: naponi, pojasevi i kapacitet ≥ 0,09 (ne 0,10), vrste ≥ 0,05. Uz 0,10 svijetla tema napona
    traži velike skokove svjetline (110 kV ili 60 kV gotovo tamnoplava, 380 kV bordo); 0,09 je ~2× iznad granice
    na kojoj se tanka linija još razlikuje (~0,05), a boje ostaju blizu današnjih. Boje su tražene s ciljem ~5 %
    iznad praga (0,095 / 0,053), da test ima rezervu.
  - Nijanse: crvene (380 kV, pojas „nizak”, „nema mjesta”, geotermalna, plin) pomaknute su 5–15° prema
    narančastoj; tako crvena ostaje odvojena od zelene pri deuteranopiji. Zasićenje se mijenja najviše +0,03
    (naponi +0,05) i −0,04 u OKLCH.
- [x] B1 vlasnik bira pristup: A (2026-12-16)
- [x] B2 `cvd.ts` i test pragova: na današnjoj paleti 10 od 10 provjera palete pada (najgore: 110 ~ 60 kV
  0,008, plin ~ biomasa 0,006, zeleni pojasevi 0,045 / 0,029); model provjeren na pet razlika izračunatih
  neovisno (Python), do 1e-4
- [x] B3 nove boje (traženje: promjena svjetline i zasićenja, nijansa ±10–15°, najmanja ukupna promjena),
  testovi zeleni; `seo/style.ts` boje vrsta i pojaseva čita iz palete. Dodano uz plan: semafor zelene struje
  (`GreenLight.module.css`, `LiveBar.module.css`) nosio je stare boje pojaseva upisane ručno; sad iste kao
  paleta tamne teme (kao i prije). tsc, eslint, Prettier; vitest `map seo panels energy share reports` 823
  testa: 809 prošlo, 14 `seo` testova isteklo na 5 s (spor stroj; s duljim rokom prolaze, i na `main` jednako
  sporo, 59 s)
- [x] B4 snimke prije i poslije s emulacijom vida, odobrenje vlasnika (2026-12-16: „da, odobravam boje, spoji #133”). Snimljeno 2026-12-16 (PR #133, CI zelen):
  produkcija (prije) i preview `feat-colour-blind` (poslije), 1280 × 800, obje teme, obično oko i tri
  simulacije: mreža (zoom 6 i 9), elektrane (7), punionice, kapacitet, Proizvodnja kroz vrijeme. Preview nema
  MapTiler podlogu (ključ vezan uz domenu), pa je pozadina pojednostavljena. Kod deuteranopije 380 i 220 kV
  prije su bili ista maslinasta, sad 380 svjetliji i žućkast, 220 tamniji. Najveće promjene za obično oko:
  tamna biomasa svjetlija, svijetla 110 kV svjetlija i življa plava, svijetla 220 kV tamnija zelena.

## Hrvatska imena elektrana iz GEM-a i na samoj karti — PLAN 2026-12-16 (vlasnik: „napiši plan za hrvatska imena elektrana iz GEM-a”; odobreno 2026-12-16: „da, kreni s pipelineom i oblikom Sunčana elektrana”)
- Što već postoji (#31, 2026-11-26, odjeljak „Imena elektrana na hrvatskom”): `web/src/i18n/plantName.ts` na
  hrvatskoj stranici pretvara GEM-ovo englesko ime („Apelovac solar farm”) u „Sunčana elektrana Apelovac”, u
  oblačiću, naslovu detalja, tražilici i na stranicama objekata. Otvoreni API zadržava izvorno ime.
- Što ostaje na engleskom (izmjereno na buildu 20261214T231022Z, `search.json`: 5827 elektrana, od toga 3413
  s GEM-ovim ili engleskim imenom):
  1. **Natpisi na samoj karti**, za svih 3413. Crta ih MapLibre iz pločica (`plant-labels`,
     `"text-field": ["get", "name"]`), a izrazi stila nemaju regularne izraze, pa `plantName` tamo ne radi. Na
     snimkama: „Sibenik-Knin wind farm”, „Zadar County solar project II”, „Slovenia solar project XI”.
  2. **Oblik „… solar project”**: 1235 imena koja današnja pravila ne prepoznaju, ni u oblačiću ni u tražilici.
     GEM ih slaže od upravnog područja kad projekt nema svoje ime: HR 65 („Istria County solar project III”,
     „Croatia solar project I”), HU 762 („Baranya solar project”), AT 212 („Bezirk Baden solar project”), BA 71
     („City Of Mostar …”, „Republika Srpska …”), RS 30 („… Municipality … Administrative District”), SI 38
     („Slovenia solar project”), AL 17, IT 51, XK 8, ME 5.
  3. **Zemlja u zagradi iza opisa**: „Rudine solar farm (Croatia)”, „Kozjak hydroelectric plant (Slovenia)”
     (5 imena), te ~19 pojedinačnih oblika („Ada PVPP Solar Energy Plant”, „Eco Park”).
- Namjera: na hrvatskoj stranici elektrana se zove jednako na karti, u oblačiću, tražilici i na svojoj
  stranici; na engleskoj ostaje izvorno ime. Pravila su na jednom mjestu.
- Pristupi:
  - (A, predlažem) **ime na hrvatskom računa pipeline** i zapisuje ga uz izvorno: `name_hr` (samo kad se
    razlikuje od `name`) u pločicama, `search.json`, podacima elektrana i API-ju. Stil na hrvatskom crta
    `["coalesce", ["get", "name_hr"], ["get", "name"]]`, a oblačić, detalji, tražilica i stranice objekata čitaju
    isto polje. Pravila iz `plantName.ts` sele se u Python (`pipeline/src/energymap/names.py`) i proširuju;
    TypeScript regularni izraz se briše. Jedan izvor istine, ime je podatak kao i ostali (izvorno `name` ostaje,
    s provenijencijom GEM-a). Cijena: izmjena i u pipelineu i u webu; na karti se vidi tek nakon sljedeće
    uspješne OSM gradnje (pločice gradi samo ona; zakazana je ponedjeljkom, ili ručno).
  - (B) **izraz stila generiran iz istih pravila u TypeScriptu**: `downcase`, `index-of`, `slice` i `case`
    mogu prepoznati opis na kraju imena, bez pipelinea, odmah nakon objave. Ali rimski brojevi iza opisa (I–XXX)
    i riječi ispred opisa („Pumped Storage”, „floating”, „CHP”) daju ugniježđeni izraz od nekoliko stotina
    grana, dvije provedbe istog pravila (funkcija i izraz) drži zajedno samo test jednakosti, a svaka pločica
    to računa za svaku elektranu.
  - (C) samo ručni prijevodi u `overrides/` za hrvatske elektrane (~125): točni, ali ne pokrivaju ostale zemlje
    ni nova GEM izdanja.
- Pravila (A), na hrvatskom; vlastito ime se ne prevodi, osim upravnih područja s popisa:
  - sve što `plantName` danas radi, isto („Hidroelektrana Senj II”, „Reverzibilna hidroelektrana Blaca”,
    „Plutajuća vjetroelektrana Abruzzo 1”); vrsta iz tehnologije zapisa, ne iz engleskih riječi;
  - „<područje> solar project [broj]” → „Sunčana elektrana <područje> [broj]”, uz prijevod područja kad je na
    popisu: 21 hrvatska županija i Grad Zagreb („Istria County” → „Istarska županija”, „Zagreb County” →
    „Zagrebačka županija”), zemlje i veće cjeline („Croatia” → „Hrvatska”, „Slovenia” → „Slovenija”, „Austria”
    → „Austrija”, „Lower/Upper Austria” → „Donja/Gornja Austrija”, „Vienna” → „Beč”, „Serbia” → „Srbija”,
    „Federation Of Bosnia And Herzegovina” → „Federacija Bosne i Hercegovine”), „City Of X” / „Town Of X” →
    „Grad X”. Primjer: „Istria County solar project III” → „Sunčana elektrana Istarska županija III”;
  - područja koja su već na domaćem jeziku ostaju („Baranya”, „Bezirk Baden”, „Republika Srpska”);
  - engleski upravni opisi bez sigurnog prijevoda (RS „… Municipality … Administrative District”, AL „… County”,
    ME „… Capital City”, oko 50 imena) dobivaju hrvatsku vrstu, a područje ostaje kakvo jest;
  - zemlja u zagradi iza opisa: „Rudine solar farm (Croatia)” → „Sunčana elektrana Rudine (Hrvatska)”;
  - sve ostalo ostaje izvorno, bez pogađanja (popis neprevedenih ide u izvještaj gradnje).
- Redoslijed (da hrvatska stranica nijednog dana ne padne natrag na engleski):
  1. PR 1, pipeline: `names.py` i testovi (svi primjeri iz `plantName.test.ts` i novi), `name_hr` na
     elektranama, u pločicama (`tiles.py`), `search.json` (novo polje, nova verzija indeksa), podacima i API-ju;
     web se ne mijenja. Probni prolaz pravila nad imenima iz današnjeg `search.json`: broj prevedenih po
     zemlji i popis neprevedenih u PR-u.
  2. Sljedeća OSM gradnja objavi build s `name_hr` (provjera u `current.json` buildu i u `search.json`).
  3. PR 2, web: stil (`plant-labels` na hrvatskom s `coalesce`), oblačić, detalji, tražilica, stranice
     objekata i JSON-LD (`alternateName` s izvornim) čitaju `name_hr`; `plantName.ts` i njegov regularni izraz
     se brišu; stranica API-ja opisuje novo polje.
- Datoteke: `pipeline/src/energymap/names.py` (novo), `pipeline/tests/test_names.py` (novo),
  `pipeline/src/energymap/schema.py` (`PowerPlant.name_hr`), `build.py` ili `conflate.py` (gdje se ime
  postavlja), `tiles.py`, `products.py` (`SEARCH_FIELDS`, verzija); `web/src/map/layers.ts`, `selection.ts`,
  `i18n/index.tsx`, `i18n/plantName.ts` (briše se), `panels/SearchBox.tsx`, `seo/assetPages.ts`,
  `seo/assetFacts.ts`, `seo/api.ts`, `data/search*` (čitanje novog polja), testovi uz njih.
- Izvan opsega (zapisano): imena iz OSM-a na engleskoj stranici („Hidroelektrana Gojak” ostaje i na
  engleskom; OSM `name:en` je zasebna odluka); natpisi trafostanica i ostalih slojeva; prijevod vlastitih imena.
- Rizici: gradnja ovisi o Geofabriku (L-082, D-7), pa PR 2 čeka uspješan build; `search.json` je veći za
  jedno polje (~3400 kratkih imena); stari i novi indeks moraju se čitati dok PR 2 ne stigne (polje
  neobavezno); izbor oblika „Sunčana elektrana <područje>” za GEM-ove skupne projekte je jezični izbor
  (druga mogućnost: „Sunčani projekt <područje>”).
- Provjera: ruff, format, mypy, pytest (`PYTHONUTF8=1`, L-095); tsc, eslint, Prettier, vitest; e2e; snimke na
  produkciji nakon PR 2: natpisi na karti u Dalmaciji i Slavoniji (HR i EN), tražilica „Istria”/„Istarska”,
  detalji i stranica jedne GEM elektrane na oba jezika.
- [x] H1 vlasnik bira pristup (A, B ili C) i oblik za skupne projekte: A, „Sunčana elektrana <područje>” (2026-12-16)
- [x] H2 PR 1 (pipeline), probni prolaz nad današnjim imenima (2026-12-16, izvršeno; čeka spajanje)
  - Odstupanje od plana: „web se ne mijenja” nije moglo stati. Webov `SearchIndexSchema` (zod) traži točno
    verziju 1 i 7 polja, pa bi indeks verzije 2 srušio tražilicu i statičke stranice. PR 1 zato i u webu
    čita obje verzije (verzija 1 sa 7 polja ili verzija 2 s 8, `nameHr` string ili null); osmo polje se još
    ne koristi. Isto čita `seo/prerender.ts`.
  - Odstupanje: dodani rimski brojevi od L naviše (GEM: „Baranya solar project L … LXII”) i albanski okruzi
    koje GEM navodi same (Fier, Durrës → Drač, Kukës, kao „Okrug …”).
  - Probni prolaz nad `search.json` builda 20261214T231022Z: prevedeno 3392 imena (IT 1774, HU 801,
    AT 286, BA 136, HR 125, RS 95, AL 61, SI 61, ME 34, XK 19). Engleskih riječi ostaje u 78 imena,
    većinom imena tvrtki i proizvoda („Andromeda Wind S.R.L.”, „Equinox Power”, „Vrg Wind 1–7”) te mjesto uz
    okrug („Buje Istria County”, „Dërmenas Fier County”), što se po pravilima ne pogađa.
- [x] H2 spojen kao #134 (bec3773, 2026-12-16)
- [x] H3 build s `name_hr` objavljen: 20261216T202510Z (run 49872015858, drugi pokušaj; prvi, 49867337906, pao
  na Geofabriku, „Network is unreachable” u oba posla, L-082). `search.json` verzije 2, `nameHr` na 3392
  elektrane, isto kao probni prolaz; tražilica na produkciji radi s njim (Playwright, „Apelovac”).
- [x] H4 PR 2 (web), snimke, odobrenje vlasnika: spojen kao #135 (8c72352), vlasnik odobrio 2026-12-17
  - natpisi `plant-labels` i `plant-expansion-labels` na hrvatskoj karti: `coalesce(nameHr, name)`;
    na engleskoj `name`;
  - `i18n.plantName(name, nameHr)` umjesto regularnog izraza; `plantName.ts` i njegov test obrisani;
    oblačić, detalji, tražilica, stranice objekata i JSON-LD (`alternateName` već postoji) čitaju `nameHr`;
  - tražilica nalazi elektranu po oba imena („Istria” i „Istarska”), poredak po boljem od dva pogotka;
  - API JSON elektrane (`/api/…`) nosi `nameHr`; zasebne stranice s popisom polja nema, pa nema ni što
    dopuniti.
  - Preview #135 (CI zelen): tražilica „istarska” daje „Sunčana elektrana Istarska županija I…”, „istria” na
    engleskom „Istria County solar project I…”; detalji na hrvatskom s hrvatskim naslovom (iz pločica);
    stranice „Hidroelektrana Dubrovnik” i „Sunčana elektrana Korlat” s `alternateName` izvornim, engleske
    s izvornim; API nosi `nameHr`. Natpisi na samoj karti ne mogu se snimiti na previewu (MapTiler ključ
    vezan za domenu, pojednostavljena podloga nema fontove), pa se snimaju na produkciji nakon spajanja.
  - Produkcija nakon spajanja (deploy run 49916141890: check, e2e, deploy zeleni), s pravom podlogom:
    hrvatska karta Dalmacije „Sunčana elektrana Šibensko-kninska županija I”, „Sunčana elektrana Zadarska
    županija II”, „Vjetroelektrana Zadar”; engleska ista mjesta s izvornim imenima („Zadar County solar
    project II”, „Zadar wind farm”); sjever „Sunčana elektrana Varaždinska županija II…IX” i „Sunčana
    elektrana Međimurska županija III, V”. „Vjetroelektrana Šibenik-Knin” ostaje tako jer GEM ime nema
    „County”, pa po pravilima nije ime županije.

## Detalji odmah iz pogotka pretrage — PLAN 2026-12-17 (vlasnik: „da, napiši plan za detalje iz pogotka pretrage”; pristup A odobren 2026-12-17: „daj za gridatlas”)
**Cilj:** kad čitatelj u pretrazi odabere objekt, panel detalja odmah pokaže ono što indeks pretrage već zna
(ime, vrsta, za elektranu tehnologiju, snagu, status i zemlju), umjesto „Učitavanje detalja…” dok karta ne
doleti i ne učita pločice (~5 s, nalaz iz Faze V; prije koda izmjeriti).

**Kako je danas:** `Shell.onPick` (`app/App.tsx`) postavi samo `state.selected` i pošalje kartu letom. Detalji
dolaze tek iz `MapView` na događaj `idle`: `querySourceFeatures` po id-u → `fromProperties` → `onSelect` →
`setDetails`. Do tada `DetailsPanel` nema `selection` i piše „Učitavanje detalja…”. Pogodak (`SearchHit`) se
nakon odabira baca.

**Pristup (A, preporuka): privremeni detalji iz pogotka.**
- `Shell` pamti zadnji odabrani pogodak (`picked: SearchHit | null`) i predaje ga `Explorer`u kao prop.
- Nova čista funkcija `previewOf(hit: SearchHit): Preview` (u `data/search.ts` ili uz `selection.ts`).
  `Preview` je ono što pogodak stvarno zna: `id`, `kind`, ime (`name`, `nameHr`), `country` i polja po vrsti
  (elektrana: `technology`, `capacityMw`, status iz `project`, s `null` kao pogon; `expansion`; trafostanica:
  `maxVoltageKv`; podatkovni centar: `powerMw`; grad i nalazište: samo ime i zemlja).
- `DetailsPanel` dobiva `preview` (samo kad je `preview.id === id` i pravih detalja još nema). Zaglavlje (ikona,
  vrsta, ime s napomenom proširenja) i redovi koje pogodak zna crtaju se kao i inače. Umjesto redova koje ne zna
  (godina, operator, „u blizini”, fotografija, izvori) stoji prigušeno „Učitavanje ostalih podataka…”, nikad
  „nepoznato”, da se ne pročita kao činjenica.
- Kad karta nađe objekt, pravi detalji zamijene privremene na istom mjestu. Fokus i preklopljenost panela
  vezani su za `id`, pa se ne miču. Ako karta javi „nije pronađeno”, privremeni podaci ostaju (objekt je u
  indeksu), a prigušeni redak postaje postojeći „detailsNotLoaded”.
- Poveznica s id-om (bez pretrage), klik na kartu, priče i „Primjer promjene” (`onLocate`) ostaju kakvi jesu.

**Razmotrene alternative:**
- B: odmah učitati `/api/objekt/<slug>.json`. Odbačeno: postoji samo za objekte sa statičnom stranicom (male
  elektrane daju 404, nalaz iz #135), i to je još jedan zahtjev s čekanjem.
- C: tražiti objekt u pločicama čim let završi, ne na `idle`. Odbačeno kao glavni put: i dalje čeka let i
  pločice; dobitak je dio sekunde, ne 5 s.

**Datoteke:** `web/src/app/App.tsx` (`Shell` stanje + prop), `web/src/data/search.ts` (`previewOf`),
`web/src/panels/DetailsPanel.tsx` (prikaz `preview`), `web/src/i18n/hr.ts` i `en.ts` (jedan novi tekst),
testovi: `search.test.ts` (`previewOf` po vrsti), `DetailsPanel.test.tsx`, e2e pretrage (naslov vidljiv
prije nego karta stane).

**Rizici:** privremeni i pravi podaci se razlikuju (nisu: isti build daje indeks i pločice, ali stari indeks
v1 nema status, pa se status tada ne prikazuje); dvostruko crtanje panela pri zamjeni (isti `id`, bez skoka
fokusa); čitač zaslona čuje naslov jednom (fokus se ne seli pri zamjeni).

**Provjera:**
1. Prije koda: Playwright na gridatlas.eu, vrijeme od odabira pogotka do pravog naslova (3 elektrane, HR i EN).
2. `npm run check`, vitest, e2e.
3. Preview i nakon spajanja produkcija: isto mjerenje; naslov i snaga vidljivi odmah (< 200 ms), ostatak se
   dopuni bez skoka.

- [x] D1 mjerenje prije koda (2026-12-17, vlasnik: „daj za gridatlas”, tj. pristup A odobren): gridatlas.eu,
  Playwright, svježi preglednik po upitu, od klika na prvi pogodak. Panel se otvori za 0,1–0,2 s s
  „Učitavanje detalja…”, pravi naslov i redovi stignu za: Korlat 4,9 s, Krško (grad) 4,3 s, Apelovac 4,3 s,
  Brindisi (grad) 4,0 s, EN Dubrovnik 4,6 s, Paks 6,3 s. Odstupanje od plana: gradovi iz pogotka nose i
  godinu inventara i potrošnju (`inventoryYear`, `electricityMwh`), pa i oni idu u privremene detalje.
- [x] D2 PR (kod + testovi), CI zelen: spojen kao #137 (4e6707b, 2026-12-17)
  - Odstupanje: nema zasebne funkcije `previewOf` ni tipa `Preview`; `SearchHit` već jest ono što pogodak zna,
    pa ga `DetailsPanel` prima izravno (`preview`) i crta `previewTitle` + `PreviewRows`. Trafostanica iz
    pogotka zna samo najviši napon, pa red nosi novu oznaku „Najviši napon”, ne „Napon”.
  - Testovi: 5 novih u `DetailsPanel.test.tsx` (redovi elektrane bez „Nepoznato”, zamjena punim detaljima
    bez pomaka fokusa, „nije pronađeno” čuva podatke pogotka, proširenje na engleskom, trafostanica i grad);
    e2e u `map.spec.ts`: nakon spremne karte `grid.pmtiles` se više ne poslužuje, a odabrani pogodak ipak
    pokaže naslov, 276 MW i status. Vitest 166 datoteka, 1254 testa. Lokalno e2e ne dolazi do spremne karte
    ni na postojećim testovima (ovo računalo), pa e2e provjerava CI.
- [x] D3 provjera na previewu, spajanje na zahtjev vlasnika, mjerenje na produkciji
  - Preview #137 (CI zelen: check, e2e 14 min, deploy), isti skript, isti upiti: ime i podaci iz pogotka za
    70–110 ms, puni detalji za 3,4–4,4 s (zamjena na mjestu); produkcija bez promjene isti dan 4,4–6,7 s do
    ikakvog imena. Korlat nakon 150 ms: Status U pogonu, Vrsta Sunčana, Snaga 99 MW, Zemlja Hrvatska,
    „Učitavanje ostalih podataka…”; nakon 8 s dodani operator, najbliža trafostanica i izvori.
  - Produkcija nakon spajanja (vlasnik: „da, spoji #137 i izmjeri na produkciji”; deploy run 50047378995:
    check, e2e, deploy zeleni), isti skript i upiti, s pravom podlogom: ime i podaci iz pogotka za
    0,10–0,24 s, puni detalji za 4,2–6,1 s (prije: 4,4–6,7 s do ikakvog imena). Korlat isto kao na previewu.

## Zemlja GEM elektrane uz granicu — PLAN 2026-12-17 (vlasnik: „da, napiši plan za zemlju uz granicu”; pristup A odobren 2026-12-17: „da, kreni s pravilom za zemlju uz granicu”)
**Cilj:** GEM elektrana bez OSM para dobiva pravu zemlju i kad joj točka padne tik preko granice Natural Earth
10m. Danas `conflate.py` (korak 4) uzima samo zemlju po položaju, broji razliku (`gem_country_differs_from_position`:
15 u buildu 20261216T202510Z) i ne ispravlja je; elektrana koja padne u zemlju izvan opsega ispada s karte
(`gem_outside_scope`).

**Nalaz (probni prolaz, GEM rujan 2026 + `ne_10m_admin_0_countries`, ista logika kao korak 4; udaljenost = od
točke do zemlje koju navodi GEM):**

| Elektrana | GEM | položaj | km | snaga | tko je u pravu |
|---|---|---|---|---|---|
| Halbturn Puszta wind farm | AT | HU | 0,22 | 33 MW | GEM (Gradišće) |
| Andau wind farm | AT | HU | 0,29 | 114 MW | GEM |
| Halbturn Neuriss wind farm | AT | HU | 0,34 | 36 MW | GEM |
| Mokrice hydroelectric plant | SI | HR | 0,39 | 28 MW plan | GEM (slovenska HE na Savi) |
| Nikitsch wind farm | AT | HU | 0,61 | 20 MW | GEM |
| Gorizia CHP power station | IT | SI | 0,67 | 70 MW | GEM |
| Krapina-Zagorje County solar project III | HR | SI | 0,96 | 1,4 MW | GEM (ime) |
| Monfalcone Gorizia solar farm | IT | SI | 1,10 | 1,5 MW | GEM |
| Serbia solar project II | RS | XK | 1,47 | 3,5 MW | položaj (GEM Kosovo vodi pod RS) |
| Vas solar project | AT | HU | 2,09 | 1,3 MW | položaj (Vas je mađarska županija) |
| Dubrovnik hydroelectric plant | BA | HR | 2,17 | 252 MW | položaj (HE Dubrovnik, Plat) |
| Serbia solar project III, IV, I | RS | XK | 20–47 | 14,7 MW | položaj (vidi gore) |
| Sindia solar farm | IT | HR | 180 | 60 MW plan | nitko: Sindia je na Sardiniji, GEM točka je „approximate” i kriva |

Izvan opsega, danas izostavljene (GEM zemlja u opsegu, točka tik preko): Sternwald (AT→CZ, 0,26 km, 20 MW),
Passau-Ingling (AT→DE, 0,58 km, 96 MW), Oberaudorf-Ebbs (AT→DE, 0,82 km, 60 MW), Békés solar XXXV (HU→RO,
0,49 km), Borsod-Abaúj-Zemplén solar XLIII (HU→SK, 1,49 km).

Zaključak: do ~1,1 km GEM je u pravu u svim slučajevima (granica Natural Earth 10m je gruba za toliko); od
~2 km nadalje u pravu je položaj; Kosovo je zaseban slučaj (projekt ga prikazuje kao XK s fusnotom, GEM pod RS);
Sindia je pogrešna točka.

**Pristup (A, preporuka): GEM-ova zemlja unutar granične tolerancije, u koraku 4 `conflate.py`.**
1. `BORDER_TOLERANCE_KM = 1.5` u `config.py`. Kad zemlja po položaju nije GEM-ova, a točka je unutar 1,5 km
   od GEM-ove zemlje (`index.distance_deg`, postojeće) i GEM-ova je zemlja u opsegu, vrijedi GEM-ova zemlja.
   Brojač `gem_country_from_source_at_border`; stari brojač ostaje za ono što ostane različito.
2. Iznimka Kosovo: položaj u XK nikad ne prelazi u RS po GEM-u (GEM-ova konvencija, ne granica). Bez nje bi
   „Serbia solar project II” (1,47 km) prešao u RS.
3. GEM točka daleko od vlastite zemlje (> 25 km, osim para RS/XK) ne ulazi na kartu, uz zapis u logu i brojač
   `gem_position_far_from_country` (danas samo Sindia: 60 MW planirane sunčane u Hrvatskoj koja ne postoji).
4. Isto pravilo vrijedi i za elektrane koje danas ispadaju kao `gem_outside_scope` (5 gore): s GEM-ovom
   zemljom ulaze na kartu. `validate.check_bounds` ih prihvaća (točka do 0,25° od vlastite zemlje).

Učinak na snagu po zemlji (pogon, ako se ništa drugo ne promijeni): AT +379 MW (203 iz HU, 176 dosad
izostavljenih), HU −203 MW i +3,4 MW, SI −72,9 MW (Gorica 70, Monfalcone 1,5, Krapina 1,4), IT +71,5 MW, HR +1,4 MW; planirano: HR −28 MW (Mokrice) i
−60 MW (Sindia), SI +28 MW. Dubrovnik ostaje HR, Vas HU, četiri „Serbia solar” XK.

**Razmotrene alternative:**
- B: ručni popis u `overrides/` (GEM lokacija → zemlja ili izostavi). Točno, ali svaki novi GEM traži ručni
  pregled; pravilo pokriva i buduće slučajeve, a brojači pokazuju ostatak.
- C: preciznije granice (npr. Eurostat GISCO 1:1M) umjesto Natural Earth 10m. Rješava uzrok i za OSM zapise
  (Kamensko, vidi dolje), ali mijenja dodjelu zemlje za sve slojeve (interkonektori, brojke po zemlji, stranice),
  traži provjeru licence i Kosova u tom skupu, i ne pomaže elektranama na samoj graničnoj rijeci
  (Passau-Ingling). Veći zaseban posao; ovdje samo zapisan.
- Pravilo „GEM uvijek pobjeđuje”: odbačeno, krivo bi preselilo HE Dubrovnik u BiH i Vas u Austriju.

**Izvan opsega (zapisano):** OSM zapisi uz granicu (Kamensko 42 MW u BA, Voštane dvostruko, zasebna odluka);
spojeni GEM–OSM parovi (zemlja dolazi iz OSM položaja: Zvornik, Trebinje I, Somogy XXX, sve po jedan zapis);
Nickelsdorf sunčana (ručno spajanje, zasebno).

**Datoteke:** `pipeline/src/energymap/config.py`, `pipeline/src/energymap/conflate.py` (korak 4),
`pipeline/tests/test_conflate.py`, `tasks/todo.md`. Bez promjene weba.

**Testovi:** točka 0,3 km u HU uz AT → AT; 2 km → zemlja po položaju; točka u XK s GEM RS → XK; točka 180 km
od GEM zemlje → izostavljena + brojač; točka 0,5 km u DE uz AT → na karti kao AT (danas izvan opsega).

**Rizici:** tolerancija je izbor (1,5 km); 1,10 km je najdalji slučaj gdje je GEM u pravu, 2,09 km najbliži gdje
nije. Kosovo pravilo je politička konvencija projekta (Faza AX, fusnota), ne geometrija. Novi GEM može donijeti
slučaj blizu 1,5 km; brojači u manifestu to pokazuju.

**Provjera:** ruff, mypy --strict, pytest (`PYTHONUTF8=1`); probni prolaz ponovno: očekivano 8 ispravljenih,
5 vraćenih, 1 izostavljena, 6 nepromijenjenih (Dubrovnik, Vas, četiri XK); nakon spajanja OSM build i pogled na
`/zemlja/at/` i `/zemlja/hu/` (snaga vjetra) na produkciji.

- [x] E1 kod + testovi + probni prolaz, PR, CI zelen (#139, spojen 2026-12-17 kao 63d331c)
  - Odstupanja: konstante (`BORDER_TOLERANCE_KM`, `FAR_FROM_COUNTRY_KM`, `POSITION_STANDS`) stoje u
    `conflate.py` uz ostale granice spajanja, ne u `config.py`. Udaljenost se mjeri novim
    `CountryIndex.distance_km` (najbliža točka granice, haversine): stupnjevi × 111 iz tablice gore precjenjivali
    su istok-zapad. Stvarni km: najdalji slučaj u kojem je GEM u pravu 1,26 km (Borsod XLIII), najbliži u kojem
    je u pravu položaj 2,00 km (Vas), HE Dubrovnik 2,11 km, Sindia 138 km. Tolerancija 1,5 km ostaje.
  - Izvještaj spajanja (`conflation.json`) dobiva `gemMisplaced` (GEM ključ, ime, zemlja, točka, km).
  - Probni prolaz s pravilom (`gem_country` nad svim GEM elektranama kojima se zemlja razlikuje): 16 „border”
    (od toga 13 GEM-only: 8 ispravljenih, 5 vraćenih na kartu; Trebinje I, Somogy XXX i Zvornik su spojeni s
    OSM-om pa ih pravilo ne dira), 1 „misplaced” (Sindia), 6 po položaju na karti (Vas, HE Dubrovnik, četiri XK),
    33 talijanske planirane vjetroelektrane na moru bez zemlje (kao i dosad, izvan karte; more pokriva EMODnet).
  - Testovi: 5 u `test_conflate.py` (granica, 2 km, daleko, preko u zemlju izvan opsega, Kosovo), 1 u
    `test_countries.py` (`distance_km`); postojeći test izvan opsega sad navodi GEM-ovu zemlju SK. ruff, ruff
    format, mypy --strict (148), pytest prolaze osim dva `test_tiles` binarna testa koja na Windowsima padaju i na
    mainu.
- [x] E2 OSM build, provjera brojki po zemlji na produkciji (2026-12-17)
  - Run 50127407609 (publish) objavio build 20261217T195100Z; `current.json` i stranice zemalja nose taj build
    (`dateModified` 2026-12-17T19:51). Statistika u manifestu točno kao probni prolaz:
    `gem_country_from_source_at_border` 13, `gem_position_far_from_country` 1 (Sindia),
    `gem_country_differs_from_position` 15 → 6.
  - Produkcija: `/zemlja/hu/` vjetar 13 u pogonu, 337 MW; `/zemlja/at/` vjetar 136 u pogonu, 3,43 GW; Sindia
    se ne pojavljuje na `/zemlja/it/`. Pomak 203 MW HU → AT slijedi iz statistike builda; stare stranice nisu
    snimljene pa izravne usporedbe prije/poslije nema.
  - Usput: web deploy pokrenut buildom (run 50143523656, 19:53) odbijen je jer commit #140 još nije imao zeleni
    vlastiti push run (zaštita „deploy samo testiranog koda”, `pyproject.toml` se broji kao kod). Push run
    50142884747 je potom prošao i objavio stranice s novim buildom: zaštita je radila kako treba.

## Zrak: zadnjih 12 mjeseci i godina uz „Najgori tjedan” (2026-12-20, vlasnik: „zašto nemamo tjedan dana unazad? Kako da imamo pregled godinu dana unazad s vjetrom, temperaturom, graničnim slojem i pm2.5”; „da, prvo zrak pa kartica”)

- Nalaz: pod „Zima” stoji „Najgori tjedan” (najgora zimska epizoda svih zima, ±7 dana); os ima samo dan i mjesec,
  pa se ne zna koja je zima. Zadnjih sedam dana po satu daje Z2 (`air-hourly`, prekidač isključen). U `daily.json`
  za Zagreb PM2.5 završava 31. 12. 2025. (postaja šalje EEA-u samo provjerene podatke), PM10 i NO₂ sežu do 18. 12.,
  vrijeme do 13. 12. 2026.
- Cilj: (1) „Najgori tjedan” s godinom: naslov s datumom i zimom, oznake na osi s godinom na prvom danu i u
  oblačiću; (2) novi odjeljak na vrhu stranice o zraku „Zadnjih 12 mjeseci”: četiri grafikona jedan ispod drugog
  (čestice, temperatura, granični sloj najviši/najniži, vjetar), ista os, puni datumi, „stanje do”.
- Pristup: pipeline dodaje blok `recent` u `air/<grad>/patterns.json` (stranica ga već učitava; 365 dana × 5
  stupaca ≈ 10 kB), ne učitava se cijeli `daily.json` (≈ 400 kB, 14 godina).
  - Prozor: 365 dana do zadnjeg dana dokumenta (`firstDay + days − 1`).
  - Čestice: PM2.5 serija koja ima vrijednost u zadnjih 14 dana prozora (najviše vrijednosti u prozoru, pa
    dnevna prije satne); inače PM10 po istom pravilu; inače PM2.5 serija obrazaca, s rupom do kraja. Uzimaju se i
    neprovjerene vrijednosti (`unverifiedFrom` ide u blok, stranica kaže od kada su neprovjerene). Dvije točke
    mjerenja se ne spajaju.
  - Vrijeme iz `daily.json` (Open-Meteo, kao dosad). Rupe ostaju rupe.
- Odbačeno: učitati `daily.json` u pregledniku (40 × veće); čekati Z2 (satno, samo 7 dana, i isključeno).
- Rizici: `recent` je novo polje → shema na webu ga prima kao neobavezno (stari `patterns.json` do ponedjeljka);
  podaci osvježeni tjedno (ponedjeljak 04:50 UTC), pa „stanje do” mora pisati. PM10 umjesto PM2.5 mora biti jasno
  označen (naslov grafikona i napomena), nikad pod imenom PM2.5.
- Provjera: pytest (prozor, izbor serije: PM2.5 svjež / zastario → PM10 / nijedna; neprovjerene uključene; rupe),
  mypy, ruff; vitest (shema s i bez `recent`, oznake osi s godinom, odjeljak s PM10 napomenom); snimka stranice
  Zagreb sa stvarnim `daily.json` (lokalno izračunat `patterns.json`).
- [x] pipeline `recent` + testovi (prozor, PM2.5 svjež / PM10 umjesto / zimska serija s rupom, neprovjereni dani,
  rupe u vremenu, kraći dokument); `publish` odbija dokument bez `recent` ili s nejednakim stupcima.
- [x] web: zajednički crtež četiri grafikona (`DayCharts`) za „Najgori tjedan” i „Zadnjih 12 mjeseci”; oznake dana
  s godinom („27. pro 2015.”: `dateStyle: "medium"`, jer brojčani oblik daje „31. 12.” pa „01. 01.”); odjeljak na
  vrhu stranice i na vrhu kartice „Zime” u traci; CSV tablica; tekstovi hr/en; testovi (shema s i bez `recent`,
  oznake, tablica).
- [x] Snimke sa stvarnim `daily.json` Zagreba (lokalno izračunat `patterns.json`): PM10 do 18. 12., vrijeme do
  13. 12., neprovjereno od 1. 1. 2026.; „Najgori tjedan” je od 3. 1. 2016. (27. 12. koji je vlasnik vidio bio je
  2015.). Objava stiže s tjednim `air-update` u ponedjeljak 21. 12.
- Sljedeći korak (vlasnik, 2026-12-20: „može se osvježavati redovno za prijašnji dan? … da svatko tko dođe može
  reprezentativno sagledati sve ove podatke i da su ažurni”): dnevni posao koji skida samo zadnja dva tjedna (EEA
  E2a + ERA5) i spaja ih s objavljenim `daily.json`, pa preračuna `patterns.json`; tjedni `air-update` ostaje za
  cjelovitu provjeru. Repozitorij je javan (minute se ne naplaćuju). Otvoreno: zadnjih ~5 dana vremena (ERA5 kasni)
  prazno s natpisom ili popunjeno modelom prognoze (GFS), drugačije iscrtano. Plan dnevnog posla piše se nakon
  odgovora.
- [x] Dnevno osvježavanje (vlasnik, 2026-12-20: „ostavi prazno s natpisom”, „spoji i PR za dnevno osvježavanje”):
  `air-update` svako jutro u 04:50 UTC umjesto ponedjeljkom; cijela povijest svaki put (bez stanja između
  runova; spajanje samo zadnja dva tjedna odbačeno jer uvodi stanje koje se može razići s izvorima koji naknadno
  ispravljaju podatke). ~23 min po runu (javni repozitorij, minute se ne naplaćuju), ~4 000 od 10 000 dnevnih
  Open-Meteo poziva. Zadnjih ~5 dana vremena ostaje prazno, s natpisom „vrijeme do …”. Tekst na stranici: „svako
  jutro”.

## Faza Z — kvaliteta zraka i vremenski uvjeti (pod „Uživo”) — PLAN 2026-12-17 (vlasnik: „ajmo dodati još jednu stavku pod uživo … graditi hoćemo ali nećemo pustit van dok ne završimo”; okosnica odobrena: „analiza obrazaca iz prošlih zima kao glavna okosnica, a ‚sada’ na karti kao dodatak … Zagreb kao pilot s 2–3 godine povijesnih/validiranih podataka + satno osvježavanje i mehanizam skrivanja sloja”; čeka potvrdu plana)

**Cilj:** pokazati u kojim vremenskim uvjetima zrak postaje loš (zima, grijanje): satna mjerenja PM2.5, PM10 i
NO2 s postaja uz temperaturu, tlak, vlagu, vjetar i visinu graničnog sloja na istoj satnoj osi. Okosnica je
analiza prošlih zima (od prvog dana ima što pokazati); trenutna vrijednost na karti je dodatak. Pilot Zagreb,
zatim Hrvatska, zatim regija. Na gridatlas.eu se ne vidi dok vlasnik ne kaže.

**Ne-ciljevi:** CO2 (ne mjeri se na postajama; ako ikad, uz bilance goriva, ne ovdje); tvrdnje o uzroku
(„grijanje je krivo X %”): prikaz pokazuje podudaranje uvjeta, ne udio izvora; vlastiti model raspršenja ili
karta koncentracija između postaja (interpolacija).

**Izviđanje (2026-12-17):**
- EEA Air Quality Download Service (`eeadmz1-downloads-api-appservice.azurewebsites.net`, Swagger): POST
  `/ParquetFile/urls` s `countries`, `cities`, `pollutants`, `dataset` (1 = E2a, nevalidirano, „up-to-date”,
  od 2024.; 2 = E1a, validirano, godišnje do 30. 9. za prethodnu godinu), `aggregationType: hour`. Vraća
  popis Parquet datoteka po mjernoj točki (`HR_DOC_TYPE_D_SPO_<n>.parquet`). E2a datoteka za Zagreb promijenjena
  17. 12. u 17:46 UTC (sat prije provjere), E1a 3. 7. 2026. Vrijeme mjerenja u EEA metapodacima: UTC+1.
- Zemlje u EEA servisu: AL, AT, BA, HR, HU, IT, ME, RS, SI, ali **ne XK**. Kosovo bi trebalo vlastiti izvor
  (kasnije, zasebna odluka).
- Gradovi za HR u servisu: Zagreb, Osijek, Rijeka, Slavonski Brod, Split, Pula. Za Zagreb (PM2.5, PM10, NO2)
  vraćene su samo 3 E2a i 4 E1a datoteke, tj. malo mjernih točaka. Gradska mreža Zagreba ima ih više; je li
  ih još moguće dobiti pod jasnom licencom (npr. portal kvalitete zraka MZOZT) provjerava se u Z0.
- Open-Meteo Historical Weather API (`archive-api.open-meteo.com`, ERA5 / ECMWF IFS, CC BY 4.0, atribucija
  „Weather data by Open-Meteo.com”, besplatno za nekomercijalno): za točku u Zagrebu satno `temperature_2m`,
  `relative_humidity_2m`, `pressure_msl`, `wind_speed_10m` i `boundary_layer_height` (10. 1. 2025.: od 860 m
  danju do 10 m noću, tipična zimska inverzija). To je reanaliza modela (mreža ~9–25 km), ne mjerenje na
  postaji; tako se i označava.
- Projekt već koristi Open-Meteo, ali samo u pregledniku („blizu mene”). Pipeline nema čitač Parqueta:
  potrebna nova ovisnost `pyarrow` (Apache 2.0) u `pipeline/pyproject.toml`.

**Pristupi (izbor podataka):**
- **A (preporuka): EEA za zrak + Open-Meteo za vrijeme.** Oba imaju jasnu licencu i pokrivaju regiju jednim
  sučeljem; vrijeme dolazi za točnu točku svake postaje, bez uparivanja s udaljenom meteo postajom; visina
  graničnog sloja je izravna mjera „zarobljenog zraka”, bolja od samog tlaka. Mana: vrijeme je model, ne
  mjerenje; mali broj zagrebačkih točaka u EEA-u.
- B: EEA za zrak + izmjerene meteo postaje (DHMZ ili Meteostat, CC BY-NC). Mjerenje umjesto modela, ali
  DHMZ uvjeti korištenja nisu jasni, a uparivanje postaja (udaljenost, visina, rupe) dodaje složenost iz
  zalijepljene upute bez dobitka za pitanje „u kojim uvjetima”.
- C: nacionalni portali (HR, SI, RS …) za zrak. Više postaja, ali deset različitih sučelja i licenci; tek
  kao dopuna za Zagreb ako Z0 pokaže da EEA ima premalo točaka.

**Skrivanje dok se gradi (prijedlog):** zastavica u trenutku gradnje weba, `VITE_FEATURES=air`. Postavlja
se samo za preview grane (`web.yml`, korak gradnje za granu ≠ main); produkcijski paket taj kod ni ne sadrži
(Vite ga izbacuje), pa nema skrivenog URL-a koji bi netko našao. Datoteke podataka idu u R2 pod `air/` i ne
spominje ih `current.json` dok zastavica ne postane javna. Mana: preview nema pravu podlogu (MapTiler ključ
vezan za domenu); vlasnik može u MapTileru dodati `*.energetska-karta-a70.pages.dev` među dopuštene domene
(na vlasniku, nije nužno).
Alternativa: parametar u adresi (`?eksperiment=zrak`) na produkciji: prava podloga, ali kod i podaci su javni
i netko ih može naći. Odbačeno zbog „nećemo pustit van”.

**Faze:**
- **Z0 Izviđanje podataka (bez objave):** `pyarrow` u pipeline; skripta koja za Zagreb skine E1a (2022–2025) i
  E2a (2024–danas), izbroji mjerne točke po onečišćivaču, pokrivenost po satu (rupe), kašnjenje E2a za
  „sada”, točno značenje vremenske oznake (početak/kraj sata, UTC+1) i oznake valjanosti; isto za Open-Meteo.
  Ishod u ovaj plan, s brojkama. **Točka odluke vlasnika:** je li Zagreb s toliko točaka dovoljan pilot ili
  dodajemo izvor C.
- **Z1 Pipeline:** modul `pipeline/src/energymap/air/` (pydantic modeli, provenijencija EEA + Open-Meteo po
  zapisu): postaje (id, ime, koordinate, tip: promet/pozadina, onečišćivači); satni niz po postaji
  (vrijednost, jedinica µg/m³, valjanost E1a/E2a) spojen s vremenom na isti UTC sat; rupe ostaju rupe (bez
  interpolacije); svi zapisi u UTC, prikaz u lokalnom vremenu. Proizvodi: `air/stations.json`,
  `air/<postaja>/<godina>.json` (satno), `air/patterns.json` (unaprijed izračunati režimi, vidi Z3).
  Workflow `air-hourly` (isti obrazac kao `live-hourly`: zadnjih 48 h E2a + vrijeme) i `air-backfill`
  (jednokratno i nakon objave novog E1a). Testovi na isječcima pravih datoteka u `tests/fixtures`.
- **Z2 Sloj na karti (skriven):** postaje kao točke obojene po europskom indeksu kvalitete zraka (EAQI
  pragovi EEA za PM2.5, PM10, NO2), oblačić s vrijednošću i satom mjerenja, oznaka „nevalidirano” za E2a;
  detalji postaje: zadnjih 7 dana zraka uz temperaturu, vjetar i granični sloj na istoj osi.
- **Z3 Analiza obrazaca (okosnica):** panel „Kad je zrak loš” za grad: (a) režimi: sati razvrstani po
  uvjetima (hladno < 0 °C / 0–10 / > 10; granični sloj < 200 m / 200–800 / > 800; vjetar < 2 m/s / više) i
  raspodjela PM2.5 po režimu (medijan i 90. percentil, broj sati); (b) zima prema ljetu, radni dan prema
  vikendu; (c) primjer epizode: najgori zimski tjedan kao graf više varijabli. Uz sve tri napomene: korelacija
  nije uzrok; postaja nije prosjek grada; E2a je nevalidiran. Sve se računa u pipelineu, web samo crta.
- **Z4 Hrvatska pa regija:** ostali gradovi iz EEA (HR: Osijek, Rijeka, Slavonski Brod, Split, Pula; zatim
  glavni gradovi regije); Kosovo zasebno.
- **Z5 Objava:** odluka vlasnika; zastavica postaje zadana, atribucije (EEA, Open-Meteo) u legendi i „O karti”,
  stranice na oba jezika.

**Rizici:** EEA sučelje je mlado (stari CSV servisi ugašeni krajem 2024.), može se promijeniti, pa se
provjerava shema pri čitanju i build pada glasno; E2a može kasniti ili imati rupe; Open-Meteo besplatni
limit (10 000 poziva dnevno) je dovoljan za desetke postaja, ali satni posao šalje jedan poziv po postaji;
modelirano vrijeme u kotlini može odstupati od mjerenja; „režimi” s premalo sati ne govore ništa (prag
minimalnog broja sati, ispod njega se ne prikazuje).

**Licence:** EEA podaci uz atribuciju (točan tekst iz uvjeta EEA provjerava se u Z0); Open-Meteo CC BY 4.0;
projekt je nekomercijalan.

- [x] Z0 izviđanje podataka, brojke u plan, odluka vlasnika (2026-12-17)
  - 2026-12-17 (vlasnik: „da, kreni sa Z0 i dodaj pyarrow”): `pyarrow>=17` u `pipeline/pyproject.toml`
    (lokalno 26.0.1). Shema EEA datoteke: `Samplingpoint`, `Pollutant` (5 = PM10, 6001 = PM2.5, 8 = NO2),
    `Start`/`End` (sat, UTC+1), `Value` (decimal), `Unit` („ug.m-3”), `AggType` („hour”), `Validity` (1 valjano,
    −1 nevaljano), `Verification` (1 validirano u E1a, 3 nevalidirano u E2a), `ResultTime`, `DataCapture`.
  - E1a (validirano) seže do 31. 12. 2025.; E2a (nevalidirano) u datotekama počinje 1. 1. 2026. Zajedno daju
    neprekinut niz. Nevaljanih sati u E1a ~6 % (NO2).
  - **Zagreb u EEA-u (gradska oznaka „Zagreb”): samo 3 aktivne mjerne točke, i nijedna PM2.5.** NO2 ×2
    (SPO 402 i 412, 2013.–danas, 2021. nedostaje kod 412) i PM10 ×1 (SPO 1077, tek od 2023.). Jedna starija
    PM10 točka (SPO 414) ugašena 2014. Upit filtrom po onečišćivaču radi samo uz grad; bez grada filtar treba
    prazan popis gradova (`"cities": []`).
  - **Cijela Hrvatska u EEA-u:** aktivnih (2025.+) PM2.5 10, PM10 14, NO2 16 točaka; po gradskoj oznaci
    Osijek 3, Rijeka 4, Slavonski Brod 2, Split 1, Pula 2; ostale nemaju grad (prigradske, industrijske,
    ruralne). Gdje su točno, ne zna se: EEA servisi s metapodacima postaja (`discomap.eea.europa.eu`,
    `air.discomap…`) 17. 12. vraćaju stranicu „Temporary disruption”. Provjera ponovno.
  - E2a „sada”: zadnji sat u datotekama 17. 12. 16:00 (UTC+1), objavljen oko 18:20; „sada” kasni ~2–3 sata.
    Neke točke stoje od listopada (zadnji sat 24. 10.), tj. „sada” mora pokazati starost svakog podatka.
  - Hrvatski portal (iszz.azo.hr): izvoz u Excel i popis postaja s koordinatama, bez sučelja (API) i bez
    navedene licence; vrijednosti uživo „nisu službeni rezultati”. Kao izvor C traži upit o uvjetima.
  - Odluka vlasnika (2026-12-17, „da, idemo Zagreb s EEA podacima plus Slavonski Brod”): pilot Zagreb +
    Slavonski Brod, samo EEA.
  - **Dnevne serije (`aggregationType: day`, gravimetrijski PM) mijenjaju sliku:**
    - Zagreb PM2.5 dnevno (SPO 676) 2013.–2025. validirano; PM10 dnevno (SPO 1067 od 2022., 1075 od 2023.);
      starije PM10 (649, 791) do 2022.
    - Slavonski Brod PM2.5 dnevno (SPO 749) 2015.–2025. validirano; satno ima samo NO2 (SPO 651, 2013.–danas)
      i staro PM2.5 (653, 2013.–2014.).
    - Nevalidirani dnevni PM (E2a) stao je 3. 7. 2026. (laboratorij, ne mreža): za „sada” PM dnevno ne služi.
    - Zima (XII–II) prema ljetu (VI–VIII), prosjek valjanih dana: Slavonski Brod PM2.5 59,3 prema 12,2 µg/m³,
      468 zimskih dana iznad 50 µg/m³ (2015.–2025.); Zagreb PM2.5 30,0 prema 10,0, 152 takva dana.
  - Open-Meteo (Slavonski Brod, 1. 1. 2015.): svih pet varijabli postoji i za 2015. (−9,5 °C, 1039 hPa,
    granični sloj 10–40 m); `timezone=Etc/GMT-1` daje istu satnu os kao EEA (UTC+1). Zadnji sati u arhivi su
    prognoza modela (arhiva vraća vrijednosti i za tekući dan), pa se u nizu označavaju kao takvi.
  - **Posljedica za plan (moj izbor, uz vlasnikovu potvrdu pilota):** okosnica analize (Z3) radi na **danima**:
    dnevni PM2.5/PM10 prema dnevnim uvjetima (srednja temperatura, najniži granični sloj, srednji vjetar,
    tlak, vlaga), 10+ zima u oba grada. Satni niz (Zagreb PM10 od 2023. i NO2 od 2013., Slavonski Brod NO2)
    služi za „sada” na karti i za graf epizode. „Sada” za PM2.5 ne postoji ni u jednom gradu.
  - Otvoreno: koordinate, imena i tip postaja (EEA metapodaci u prekidu 17. 12.; ponovno u Z1, inače
    hrvatski portal „Podaci o postajama”).
- [x] Z1 pipeline (vlasnik 2026-12-17: „AJMO Z1”). Prilagođeno nalazima Z0 (zamjenjuje opis Z1 gore):
  - Sve je vezano za EEA `Samplingpoint` (npr. `HR/HR_DOC_TYPE_D_SPO_676`); imena, koordinate i tip postaja
    zaseban su korak (EEA metapodaci), potreban tek za Z2. Hrvatski portal se ne koristi bez uvjeta korištenja.
  - **Vrijeme po gradu, ne po postaji (odstupanje od pristupa A):** mreža ERA5 je ~25 km, pa su sve postaje
    jednog grada u istoj ćeliji. Model fiksiran na `models=era5` (svih pet veličina od 2013., bez skoka izvora
    2017. kad bi „najbolji izbor” prešao na IFS); ERA5 kasni ~6 dana (17. 12. zadnji sat 11. 12. 23:00), novi
    dani ostaju bez vremena dok ne stigne, bez prognoze u nizu.
  - Vremenska os: EEA `Start`/`End` su UTC+1 bez ljetnog vremena; pri čitanju se jednom pretvaraju u UTC.
    EEA dan D = [D−1 23:00, D 23:00) UTC; dnevno vrijeme se računa nad tim prozorom (24 sata, inače prazno).
    Satna vrijednost EEA je prosjek [Start, End); uparuje se s ERA5 vrijednošću u trenutku `End`.
  - Valjanost: dopušteni kodovi 1, 2, 3 (valjano; 2–3 ispod granice detekcije), nevaljani −1 i −99; svaki
    drugi kod ruši čitanje. Provjera (`Verification`) 1 i 2 = validirano, 3 = nevalidirano. Kad E1a i E2a
    pokrivaju isti sat ili dan, vrijedi E1a. `Value` (decimal) se izričito pretvara u float.
  - Dnevna srednja vrijednost satnog niza (NO2, PM10) samo uz najmanje 18 valjanih sati (75 %, pravilo EU).
  - Proizvodi (R2, `air/`, ne spominje ih `current.json`): `air/index.json` (gradovi, mjerne točke, razdoblja,
    izvori), `air/<grad>/daily.json` (stupci po EEA danu: dnevni PM i dnevne srednje vrijednosti satnih nizova,
    dnevno vrijeme), `air/<grad>/hourly-<godina>.json` (satni nizovi i satno vrijeme).
  - CLI `energymap air fetch | publish-r2 | publish-dir`; workflow `air-update` samo ručno (`workflow_dispatch`),
    bez crona do Z2 (javni r2.dev put i Open-Meteo kvota).
  - Testovi na isječcima pravih EEA datoteka (pyarrow) i jednom spremljenom Open-Meteo odgovoru.
  - **Napravljeno 2026-12-17:** `energymap/air/` (`eea.py`, `weather.py`, `series.py`, `publish.py`), CLI
    `energymap air`, `.github/workflows/air-update.yml` (samo ručno), `tests/test_air.py` (17 testova na
    isječcima: SPO 749 dnevni PM2.5 E1a, SPO 402 satni NO2 E1a→E2a na prijelazu 2025./2026., Open-Meteo
    Slavonski Brod siječanj 2025.). Lokalni pravi dohvat: 36 s, 31 datoteka (Zagreb 9 nizova ~5,8 MB,
    Slavonski Brod 3 niza ~4,5 MB; satni ~400 KB po godini).
  - Odstupanja od plana: satne datoteke idu po **EEA godini** (od 31. 12. 23:00 UTC), ne po UTC godini, inače
    bi nastala datoteka `hourly-2012.json` s jednim satom. Dnevno vrijeme računa se **po veličini zasebno**:
    ERA5 nema visinu graničnog sloja za siječanj–lipanj 2024. (4368 sati); bez toga bi 183 dana izgubila i
    temperaturu, tlak, vlagu i vjetar.
  - Prvi pogled na podatke (provjera smislenosti, ne analiza Z3): zimski PM2.5 Slavonski Brod 59,2 µg/m³ prema
    ljetnih 12,1; Zagreb 30,0 prema 10,0. Zimi uz najniži granični sloj ispod 50 m Slavonski Brod 69,8 prema
    33,9 kad je sloj 200 m ili više; Zagreb 33,6 prema 22,3.
- [x] Z2 skriveni sloj na karti — PLAN 2026-12-17 (vlasnik: „da, napiši plan za Z2”); **ZATVORENO 2026-12-18**
  (vlasnik: „da, spoji #151 i zatvori Z2”). Koraci 1–8 spojeni kroz #145–#151; Z2b ostaje otvoren (ispod).
  Stanje na zatvaranju: sloj postoji samo u preview buildovima (`FEATURES_PREVIEW=air`), main i gridatlas.eu
  ga nemaju (grep osigurač u `web.yml`, e2e `air.spec.ts`). `SCHEDULE_AIR` je isključen: `air/now.json` se
  osvježava samo ručnim `air-hourly` runom, pa preview nakon ~8 h od zadnjeg runa pokazuje sive točke
  („nema svježeg mjerenja”), kako pravilo i predviđa. Uključivanje satne objave ostaje zasebna odluka vlasnika.
  Otvoreno izvan Z2: provjera EAQI granica na izvoru EEA prije Z5; Z1 dorada (stupci samih `null` za mrtve nizove).

  **Cilj:** na preview gradnji (ne na gridatlas.eu) pod „Uživo” prekidač „Kvaliteta zraka”: točka po gradu obojena
  europskim indeksom (EAQI) iz zadnjeg satnog mjerenja, klik otvara traku grada sa zadnjim vrijednostima po
  mjernoj točki i grafom zadnjih 7 dana (zrak uz temperaturu, vjetar i granični sloj). Analiza zima je Z3, ne ovdje.

  **Zatečeno stanje (2026-12-17):**
  - Web: „Uživo” ima jedan prekidač (`live`, boolean u `AppState` i adresi `live=1`, `FiltersPanel.tsx`), nije
    `LayerKey`. Dodatni slojevi idu kroz `useOverlay` (učitava se samo dok je sloj uključen), GeoJSON izvor u
    `map/sources.ts`, klik kroz `overlayHit` u `MapView.tsx` → `onX(id)` → svoja traka (`GeothermalBar`,
    `CapacityBar`, `LngBar`). Grafovi: `chart.js` (`energy/charts.tsx`).
  - Zastavica pri gradnji već postoji kao obrazac: `VITE_SUPPORT` → `supportEnabled()` u `support.ts`, čita
    `readConfig` (`config.ts`), postavlja `web.yml` iz varijable repozitorija za sve grane.
  - Podaci (Z1): `air/<grad>/hourly-<godina>.json` nosi satne nizove, ali vrijeme iz ERA5 arhive kasni ~6 dana,
    a cijeli dohvat traje ~36 s i ~10 MB; za „sada” prevelik i bez svježeg vremena. Satni NO2 kasni ~4 h (dohvat
    19:24 UTC, zadnji sat 15:00–16:00 UTC). PM2.5 se u oba grada mjeri samo dnevno (Z0), PM10 satno samo u Zagrebu.
  - **Koordinate postaja nema:** EEA metapodaci (discomap, CDR, airindex) i dalje 503 (17. 12. navečer); servis za
    preuzimanje daje uz mjernu točku samo `pk` i `localid` (`/City/GetCountryCitySpos`), bez položaja i imena.

  **Pristupi (položaj na karti):**
  - **A (preporuka): točka po gradu** (središte grada iz `CITIES`, ista točka za koju se traži vrijeme). Iskreno
    prema podacima: vrijeme je ionako po gradu, a postaje se zasad znaju samo po oznaci. Traka navodi mjerne točke
    po oznaci (npr. „mjerna točka SPO 402, NO2”) uz rečenicu da položaj i ime postaje dolaze kasnije. Kad EEA
    metapodaci prorade, Z2b dodaje postaje kao zasebne točke (ime, tip promet/pozadina) bez promjene ostatka.
  - B: čekati EEA metapodatke i odmah crtati postaje. Točnije, ali nepoznat rok (EEA najavljuje „privremeni
    prekid”) i blokira sve ostalo.
  - C: koordinate iz OpenStreetMapa (`monitoring:air_quality`) ili hrvatskog portala. OSM je nepotpun i bez veze
    na EEA oznaku; portal nema uvjete korištenja (odluka Z0). Odbačeno.

  **Pristupi („sada”):**
  - **A (preporuka): mala datoteka `air/now.json`** iz zasebnog satnog posla: samo E2a satne datoteke (bez E1a i
    dnevnih), zadnjih 7 × 24 sata po mjernoj točki, i vrijeme za iste sate iz Open-Meteo **forecast** sučelja
    (`past_days=7`, model fiksiran nakon provjere u koraku 1, označen kao „model analize”, ne ERA5; nikad se ne
    miješa u dnevne nizove Z1/Z3). Veličina: ~2 grada × 3 niza × 168 sati, nekoliko KB.
  - B: satno ponavljati cijeli Z1 dohvat. ~10 MB i ~30 poziva Open-Meteo svaki sat, a vrijeme i dalje 6 dana staro.
    Odbačeno.

  **Indeks (EAQI, revizija EEA 2024, usklađena sa smjernicama WHO 2021):** satne koncentracije za sve
  onečišćivače (nema više 24-satnog prosjeka za PM). Granice u µg/m³ (dobro / prihvatljivo / umjereno / loše /
  vrlo loše / iznimno loše):
  - PM2.5: 0–5 / 6–15 / 16–50 / 51–90 / 91–140 / > 140
  - PM10: 0–15 / 16–45 / 46–120 / 121–195 / 196–270 / > 270
  - NO2: 0–10 / 11–25 / 26–60 / 61–100 / 101–150 / > 150
  Izvor: EEA, „EEA's revision of the European air quality index bands” (ETC HE Report 2024/17) i stranica
  airindex.eea.europa.eu. Obje su 17. 12. bile nedostupne (503), pa su brojke uzete iz dva neovisna prijepisa (Open-Meteo, PR #1166 na
  open-meteo-website; zexy2/Hava81 #1730 koji citira EEA stranicu). **Prije Z5 provjeriti na izvoru EEA**;
  dotad sloj ionako nije javan. Granice se uspoređuju nakon zaokruživanja na cijeli µg/m³ (kako ih EEA piše).
  - Indeks grada = najlošiji razred među zadnjim satnim vrijednostima njegovih mjernih točaka, ako je kraj tog
    sata mlađi od 8 h; inače siva točka „nema svježeg mjerenja” (nikad stara boja kao da je sada).
  - Zašto 8 h: E2a se ne objavljuje svaki sat nego u serijama (17. 12.: `Last-Modified` svih četiriju satnih
    datoteka 17:46 pa 20:33 UTC, ~3 h razmaka), a zadnji sat u seriji je ~2 h stariji od objave (dohvat 19:24
    vidio zadnji sat 15:00–16:00 UTC u svim nizovima). Najveća očekivana starost ~5–6 h; 8 h je prag uz rezervu.
    Satni posao u sažetku bilježi zadnji sat i `Last-Modified`, pa se prag nakon prvog tjedna potvrdi ili
    pomakne brojkama.
  - Rečenica u traci: indeks iz NO2 (i PM10 u Zagrebu); PM2.5 se ovdje mjeri samo dnevno pa nije u „sada”.

  **Skrivanje:** `VITE_FEATURES` (popis odvojen zarezom, zasad samo `air`). Kod sloja ne smije ni ući u `dist/`
  na mainu (inače je chunk javno dohvatljiv). Ni dinamički `import()` ni funkcija nad `import.meta.env` to ne
  jamče: Rollup izbacuje samo granu čiji je uvjet doslovno `false`. Zato:
  - `web/vite.config.ts` (Node, u trenutku gradnje) čita `VITE_FEATURES`, provjerava ga i ruši gradnju na
    nepoznatoj riječi (tipfeler ne prolazi tiho), te izlaže `define: { __FEATURE_AIR__: JSON.stringify(on) }`;
    deklaracija u `web/src/env.d.ts`.
  - Aplikacija pita samo `if (__FEATURE_AIR__)` (u `App.tsx`), što postaje `if (false)`: grana i `import()`
    trake i sloja nestaju. `App` dalje prosljeđuje zastavicu kao prop (`FiltersPanel`, `MapView`), pa testovi
    komponenti pokrivaju oba stanja bez trikova s okolinom.
  - `web.yml`, korak gradnje u `deploy`: `VITE_FEATURES: ${{ github.ref != 'refs/heads/main' &&
    vars.FEATURES_PREVIEW || '' }}`, dakle na mainu (push i ponovna gradnja nakon podataka) uvijek prazno,
    neovisno o varijabli. Nakon gradnje na mainu: `grep -rl "air/now.json" dist/` mora biti prazan, inače
    gradnja pada (osigurač).
  - Bez zastavice nema prekidača i `zrak=1` u adresi se ne čita. Vlasnik postavlja varijablu
    `FEATURES_PREVIEW=air` (Settings → Variables).
  - e2e posao gradi sam (Playwright `webServer`, bez `VITE_FEATURES`), pa postojeći e2e ostaje dokaz da sloja
    bez zastavice nema; uključeno stanje pokrivaju vitest testovi preko propa. Druga e2e gradnja (+~15 min CI-ja)
    ne isplati se.

  **Koraci:**
  1. Pipeline `air now`: `energymap/air/now.py`: E2a satne datoteke gradova (postojeći `eea.file_urls` +
     `read_file`), zadnjih 168 sati; nizovi bez ijedne vrijednosti u tom prozoru se izostavljaju (Z1 ih u
     godišnjim satnim datotekama nosi kao stupce samih `null`, npr. SPO 653 i SPO 414 u `hourly-2026.json`;
     to je zasebna sitna dorada Z1, ne dio Z2). Open-Meteo forecast `past_days=7` s pet istih veličina; sati
     nakon trenutka dohvata (prognoza) se režu, u `now.json` nikad ne ulazi prognoza. Prvo provjera
     (bez koda u repou) koji model forecast sučelja daje `boundary_layer_height` za HR satno (kandidati
     `ecmwf_ifs025`, `icon_eu`, `gfs_seamless`); fiksira se jedan, ako nijedan nema granični sloj, stupac ostaje
     prazan i to piše u traci. Dokument `{version, generatedAt, cities[{id, name, country, point, latestHour,
     series[{samplingPoint, pollutant, firstHour, values[168]}], weather{model, temperature, wind,
     boundaryLayer}}], sources}`; validacija duljina; CLI `air now-fetch | now-publish-r2 | now-publish-dir`;
     testovi na postojećem E2a isječku i jednom spremljenom forecast odgovoru.
  2. Workflow `air-hourly.yml`: cron `25 * * * *`, uključen tek uz `vars.SCHEDULE_AIR == 'true'` (kao
     `SCHEDULE_OSM`), plus `workflow_dispatch`; `air-update` dobiva tjedni cron pod istim uvjetom. Satno, iako
     EEA objavljuje svaka ~3 h: faza serija nije poznata, a satni posao kasni najviše sat iza objave; trošak je
     malen (2 grada × 24 = 48 poziva Open-Meteo dnevno + tjedni dohvat ~30, ~2 min Actionsa po runu).
     **Uključivanje `SCHEDULE_AIR` je zasebna odluka vlasnika**: tada počinje satna objava na javni r2.dev put.
  3. Web zastavica: `web/features.ts` (čista funkcija `parseFeatures`, koju zove `vite.config.ts`),
     `define` `__FEATURE_AIR__` + `env.d.ts`, `web.yml` (varijabla i grep osigurač na mainu), testovi
     `features.test.ts` (prazno, `air`, razmaci, nepoznato → greška).
  4. Web podaci: `data/air.ts`: zod sheme `air/now.json`, `loadAirNow`, `AIR_NOW_KEY`, `eaqiBand(pollutant,
     µg)`, `cityIndex(city, now)` (6 h pravilo), `airOverlay` (GeoJSON točke s razredom); `data/air.test.ts` s
     granicama (5 → dobro, 6 → prihvatljivo, 140/141 za PM2.5 itd.), starim satom i gradom bez nizova.
  5. Web karta: `AppState.air` + adresa `zrak=1` (čita se samo uz zastavicu), prekidač pod „Uživo”,
     `AIR_SOURCE`/`AIR_LAYER` (krug + ime grada), boje razreda u `map/palette.ts` za svijetlu i tamnu temu
     (EEA boje kao polazište, provjera kontrasta i CVD postojećim `cvd` alatom), klik kroz `overlayHit` →
     `onAirCity(id)`.
  6. `panels/AirBar.tsx` (lijeno učitan): zadnje vrijednosti po mjernoj točki (vrijednost, razred, sat u
     lokalnom vremenu, „nevalidirano”), graf 7 dana (`chart.js`: onečišćivači na lijevoj osi, temperatura i
     granični sloj kao drugi graf ispod, ista vremenska os), legenda razreda, izvori (EEA; „Weather data by
     Open-Meteo.com”, CC BY 4.0) i napomene: postaja nije prosjek grada; točka je središte grada, ne položaj
     postaje; vrijeme je model. Tekstovi u `hr.ts` i `en.ts`. Testovi trake (prazno, staro, oba grada).
  7. Testovi uključenog stanja u vitestu (prop `air` u `FiltersPanel`, `AirBar` nad fixtureom `now.json`); e2e
     ostaje bez zastavice i dokazuje da prekidača nema. Uključeno stanje u pravom pregledniku provjerava korak 8.
  8. Provjera na preview adresi PR-a: snimke (Playwright) svijetla/tamna, mobitel; vrijeme od klika do trake.
  - **Koraci 1–2 napravljeni 2026-12-17** (vlasnik: „da, odobravam, otvori PR i kreni s now.json”):
    - Provjera forecast modela (Zagreb, `past_days=7`): `boundary_layer_height` daje **samo NOAA GFS**
      (`gfs_seamless`; `best_match` ga uzima iz GFS-a); ECMWF IFS 0.25, ICON EU/seamless i Météo-France vraćaju
      ga prazno (192/192 `null`). Fiksiran `gfs_seamless` za svih pet veličina (jedan model). GFS i ERA5
      granični sloj nisu ista mjera: Z3 režimi računaju se samo iz ERA5 povijesti, „sada” se s njima uspoređuje
      tek uz napomenu.
    - `energymap/air/now.py` (`window`, `fetch_recent_weather`, `fetch_recent_measurements`, `now_document`,
      `validate_now`, `publish_now`); `publish.read_local` izuzima `now.json` iz punog objavljivanja.
      CLI `air now-fetch | now-publish-r2 | now-publish-dir`. 8 testova u `tests/test_air_now.py` (pravi E2a
      isječak, spremljen forecast odgovor, `httpx.MockTransport`).
    - Workflow `air-hourly.yml` (`25 * * * *`) i tjedni cron `air-update` (ponedjeljak 04:50 UTC), oba iza
      `vars.SCHEDULE_AIR == 'true'`; `keepalive` i `test_workflow_rules.py` znaju novi prekidač; `infra/README.md`
      i `PRIPREMA.md` ga opisuju.
    - Pravi dohvat lokalno: 11,9 s, `now.json` 13 KB; Zagreb 3 niza (PM10 SPO 1077, NO2 SPO 402 i 412), Slavonski
      Brod 1 (NO2 SPO 651); mrtvi SPO 414 i 653 izostavljeni; vrijeme 168/168 sati u svim stupcima. EEA objava
      22:44 UTC (prethodne 17:46 i 20:33), zadnji sat 19:00–20:00 UTC: ~3 h između serija i ~3 h kašnjenja,
      u skladu s pravilom od 8 h.
  - **Korak 3 napravljen 2026-12-18** (vlasnik: „da, spoji #144 i #145 pa kreni s korakom 3”):
    - `web/vite/features.ts` (`parseFeatures`, `featureDefines`; odstupanje od plana: u `web/vite/` uz ostale
      pomoćnike gradnje, ne u `web/`, jer se tamo već traže testovi `vite/**/*.test.ts`), `define` u
      `vite.config.ts`, deklaracija `web/src/features.d.ts`, 3 testa u `vite/features.test.ts`.
    - `web.yml`: `VITE_FEATURES` iz `vars.FEATURES_PREVIEW` samo kad `github.ref != 'refs/heads/main'`; na mainu
      novi korak nakon gradnje pada ako `dist/` sadrži `air/now.json`.
    - Dokaz izbacivanja (privremeni modul s oznakom iza `if (__FEATURE_AIR__) void import(...)`, nije u commitu):
      `vite build` bez zastavice: 0 datoteka s oznakom, nema chunka; s `VITE_FEATURES=air`: chunk i njegova
      mapa. `VITE_FEATURES=zrak` ruši gradnju („unknown features: zrak”).
  - **Korak 4 napravljen 2026-12-18** (vlasnik: „da, spoji #146 i kreni s korakom 4”): `web/src/data/air.ts`
    (`AirNowSchema`/`parseAirNow` uz provjeru duljina, `loadAirNow` s `loadedAt`, `EAQI_LIMITS`, `eaqiBand` nakon
    zaokruživanja na cijeli µg/m³, `cityNow`, `airOverlay`), fixture iz pravog `now.json` (zadnjih 6 sati
    17. 12.), 12 testova. Pravilo 8 h primijenjeno **po mjernoj točki**, ne po gradu: točka koja kasni (npr.
    zadnji sat jučer) ostaje u traci označena kao stara, ali ne boji grad. Trenutak „sada” je trenutak
    učitavanja (`loadedAt`), pa je boja čista funkcija podataka; sloj se ponovno učita pri uključivanju.
    Na stvarnim podacima 17. 12. u 22:49: Zagreb „loše” (NO2 63,8 na SPO 402), Slavonski Brod „umjereno”
    (NO2 33,6). Modul još nitko ne uvozi (korak 5), pa ne ulazi ni u jedan build.
  - **Korak 5 napravljen 2026-12-18** (vlasnik: „da, spoji #147 i kreni s korakom 5”):
    - Boje: EEA-ine vlastite EAQI boje (`#50F0E6`, `#50CCAA`, `#F0E641`, `#FF5050`, `#960032`, `#7D2181`) na
      obje teme, jer se tako čita svaka EAQI karta. Izmjereno `cvd` alatom: susjedni i svi razredi razmaknuti
      ≥ 0,096 (OKLab) u normalnom vidu i sve tri vrste daltonizma; kontrast prema kopnu im je slab (svijetla
      tema 1,2–8,1, tamna 1,1–7,4), pa krug dobiva prsten u boji teksta oznaka (13,9 : 1 svijetla, 7,8 : 1
      tamna). „Nema svježeg mjerenja” `#8A9097`, ≥ 0,110 od svakog razreda. Test u `palette.test.ts`.
    - Karta: `AIR_SOURCE`/`AIR_LAYER` (krug + ime grada) **samo dok je sloj uključen** (kao solarna slika), pa
      je stil svih ostalih buildova nepromijenjen (test u `style.test.ts`). Klik kroz `overlayHit` →
      `onAirCity(id)` (MapView prop; traka ga koristi u koraku 6).
    - Stanje: `AppState.air`, adresa `zrak=1` (čita se i piše u svakom buildu, djeluje samo uz zastavicu:
      `airOn = __FEATURE_AIR__ && state.air`). Prekidač „Kvaliteta zraka (pregled)” pod „Uživo” kroz prop
      `air` (`SidePanel` → `FiltersPanel`), ikona `Wind`.
    - Učitavanje: `loadAir` u `App.tsx` je `__FEATURE_AIR__ ? async … import("../data/air") … : null`. Build
      bez zastavice: 0 datoteka s `air/now.json` (data modul izbačen); sa zastavicom: 2 (chunk + mapa). U
      buildu bez zastavice ostaju samo neutralni dijelovi stila (nazivi razreda `EAQI_ORDER` u `layers.ts`,
      boje u paleti, id sloja), bez podataka i bez učitavanja; tekst prekidača je u `hr.ts`/`en.ts` kako je
      plan i predvidio.
    - Greška učitavanja (EEA ili R2 nedostupni) zasad nema svoj prikaz: točaka jednostavno nema. Poruku i
      „pokušaj ponovno” donosi traka u koraku 6.
    - Testovi: stil (isključen / uključen, `validateStyleMin`), prekidač (bez propa nema ga, s propom
      postavlja `air`), adresa `zrak=1`, paleta, `EAQI_ORDER` = `EAQI_BANDS`. Cijeli vitest 1274/1275 (pao
      `EnergyView` pod opterećenjem, sam za sebe prolazi 17/17), tsc i eslint čisti.
  - **Ručni `air-hourly` run 2026-12-18** (vlasnik: „da, spoji #148, pokreni air-hourly i kreni s korakom 6”):
    run 50280355073 uspješan, `air/now.json` na R2 (Zagreb 3 niza, Slavonski Brod 1). `SCHEDULE_AIR` i dalje
    isključen.
  - **Korak 6 napravljen 2026-12-18:** `panels/AirBar.tsx` (+ `.module.css`), lijeno učitan u `App.tsx` iza
    `__FEATURE_AIR__ ? lazy(...) : null`, u istom utoru trake kao ostale trake (`liveSlot`, `ErrorBoundary`,
    `openBars`). Sadržaj: legenda 6 razreda + „nema svježeg mjerenja”; gumbi gradova (razred i zadnji sat);
    kartica grada s tablicom po mjernoj točki (onečišćivač + SPO, vrijednost, razred, sat do, oznaka „staro”
    prema pravilu 8 h); napomena da se PM2.5 u ova dva grada mjeri samo dnevno; rečenica sa zadnjim vremenom;
    napomene (model, nevalidirani E2a, EAQI revizija 2024, točka = središte grada) i izvori s licencama.
    Stanja učitavanje / greška s „pokušaj ponovno” / nema datoteke (404). Zatvaranje gasi sloj (`zrak=1` nestaje).
    **Odstupanja od plana:** (1) drugi graf crta samo granični sloj, a temperatura i vjetar idu u rečenicu
    „Vrijeme u …”: temperatura u °C i granični sloj u m na istoj osi bili bi nečitljivi, a dvije osi u traci
    od 150 px su gužva; (2) traka ima vlastiti popis gradova, pa se grad bira i bez klika na kartu (tipkovnica,
    čitač ekrana). Klik na točku na karti bira isti grad.
    - Build bez zastavice: 0 datoteka s `air/now.json`, 0 AirBar chunkova, 0 pojava `SPO_`; sa zastavicom
      AirBar js/css chunk. Snimke (Playwright, `vite preview` buildom sa zastavicom i pravim R2 podacima,
      svijetla i tamna): traka, tablica i oba grafa ispravni; razmak točke razreda u tablici popravljen.
    - Testovi: 7 u `AirBar.test.tsx` (kratki naziv točke, legenda i odabir grada, tablica i
      graf, stara točka i sivi grad, greška + ponovno, nema datoteke + zatvaranje, izvori i licence). Cijeli vitest 1273/1282: palo 9 testova u `seo/report` i
      `seo/indexnow` na 5 s timeoutu pod opterećenjem, same za sebe prolaze 24/24; tsc i eslint čisti.
  - **Korak 7 napravljen 2026-12-18** (vlasnik: „da, spoji #149 i kreni s korakom 7”): uključeno stanje već
    pokrivaju vitest testovi iz koraka 5 (`FiltersPanel` prop `air`, stil, adresa) i 6 (`AirBar.test.tsx` nad
    fixtureom). Novo: `e2e/air.spec.ts` (desktop i mobitel): build bez zastavice s `/?zrak=1` nema prekidača
    ni trake i ne traži ništa pod `air/`; susjedni prekidač „Tokovi” mora biti vidljiv, da odsutnost nešto znači.
    `playwright.config.ts` izričito postavlja `VITE_FEATURES: ""`, jer Playwright spaja okolinu procesa i
    lokalni `VITE_FEATURES=air` bi inače tiho promijenio što e2e dokazuje. Kontrola: isti test nad buildom sa
    zastavicom pada na tvrdnji o prekidaču (očekivano 0, nađen 1); usput L-122 (Git Bash i putevi u `VITE_*`).
  - **Korak 8 napravljen 2026-12-18** (vlasnik: „da, postavi FEATURES_PREVIEW i kreni s korakom 8”):
    - `FEATURES_PREVIEW=air` postavljen kao repository variable (`gh variable set`, uz vlasnikovo odobrenje).
      Preview PR-a #151 (`feat-air-preview-check.energetska-karta-a70.pages.dev`) građen s `VITE_FEATURES: air`.
    - `web/scripts/air-preview.mjs <url> <dir>`: uključuje sloj s popisa slojeva kao posjetitelj (svijetla i
      tamna na desktopu, svijetla na mobitelu), mjeri vrijeme do trake, do gradova (`now.json` učitan) i do
      tjedna grada nakon klika, sprema snimke, pada na grešci stranice ili konzole. Greške s `api.maptiler.com`
      (preview domena nije na popisu ključa) i `cloudflareinsights.com` (Pages beacon izvan produkcije) broji
      odvojeno i ne ruše provjeru. Tema se zadaje kroz `localStorage` (`energymap-theme`) i provjerava na
      stranici: karta se uvijek otvara tamna, pa su „svijetle” snimke iz koraka 6 bile zapravo tamne.
    - Na previewu (13:10 UTC): traka 0,33–0,61 s, gradovi 0,54–0,78 s, tjedan 0,42–0,45 s nakon klika; nijedna
      greška aplikacije. Zagreb „loše” (NO2 76 na SPO 402), Slavonski Brod „umjereno”, zadnji sat 09:00.
    - Nađeno i popravljeno: na mobitelu je tablica u traci lomila riječi. SPO je sad ispod onečišćivača, a sat
      bez godine („18. 12. 09:00”; puni datum u `<time datetime>` i `title`); test na ćeliji sata.
    - Imena gradova uz točke na previewu se ne crtaju: oznake dolaze samo uz podlogu s fontovima, a MapTiler
      odbija preview domenu (isto za sve slojeve, već u rizicima). Na podlozi s ključem crtaju se.
  - Z2b (kad EEA metapodaci prorade, zasebno): imena, koordinate i tip postaja u `air/stations.json`, točke
    postaja umjesto/uz točku grada.

  **Izvan opsega Z2:** povijesni grafovi i režimi (Z3), drugi gradovi (Z4), stranice za tražilice i `current.json`
  (Z5), O3 i SO2 (EAQI ih ima, ali nisu u Z0/Z1; dodaju se uz Z4 ako ih EEA daje za gradove).

  **Rizici:** forecast model nema granični sloj (tada prazan stupac, rečeno u traci); EEA E2a kasni ili zastane
  (6 h pravilo daje sivu točku, ne laž); datoteke na javnom r2.dev putu su dostupne onome tko pogodi adresu (nisu
  povezane nigdje; prihvaćeno u planu Faze Z); preview nema pravu podlogu dok vlasnik ne doda pages.dev domenu
  u MapTiler (nije nužno); EAQI brojke iz prijepisa dok EEA ne proradi.

  **Provjera:** pytest/ruff/mypy (pipeline), vitest/tsc/eslint (web), e2e na CI-ju; `dist/` s maina bez koda
  sloja (grep teksta trake); ručni `air-hourly` run i preview snimke prije zatvaranja Z2.
- [x] Z3 analiza obrazaca — PLAN 2026-12-18 (vlasnik: „da, napiši plan za Z3”), koraci 1–6 napravljeni

  **Cilj:** za grad pokazati u kojim vremenskim uvjetima je zimski zrak loš, iz 10+ prošlih zima. Prikaz je u
  istoj traci kao „sada” (Z2), samo na preview buildovima. Pipeline sve računa, web samo crta.

  **Izviđanje (2026-12-18, lokalni Z1 podaci; brojke su preliminarne, ponovno se računaju u koraku 2):**
  - **Najniži dnevni granični sloj (`boundaryLayerMin`) gotovo ništa ne razlikuje:** zbog noćne inverzije je
    ispod 200 m na ~94 % dana (Zagreb 4256 od 4545). Os iz skice Z3 gore (< 200 / 200–800 / > 800 m) zato
    otpada.
  - **Najviši dnevni granični sloj (dnevno miješanje) jasno razdvaja dane.** Zimski PM2.5, medijan:
    - Zagreb: < 300 m 35,8; ≥ 1000 m 15,3 µg/m³;
    - Slavonski Brod: < 300 m 74,2; ≥ 1000 m 33,7 µg/m³.
  - **Mreža temperatura × najviši granični sloj**, samo zima XII–II, samo validirani dani (E1a do 31. 12. 2025.),
    medijan PM2.5 (dana):

    | grad | temperatura | < 400 m | 400–800 m | ≥ 800 m |
    |---|---|---|---|---|
    | Zagreb | < 0 °C | 53,9 (79) | 43,6 (70) | 30,3 (48) |
    | Zagreb | 0–5 °C | 31,7 (214) | 26,5 (202) | 20,5 (134) |
    | Zagreb | ≥ 5 °C | 24,1 (56) | 20,5 (120) | 13,0 (181) |
    | Slavonski Brod | < 0 °C | 83,9 (55) | 54,1 (58) | 46,5 (37) |
    | Slavonski Brod | 0–5 °C | 59,5 (141) | 40,8 (174) | 37,4 (116) |
    | Slavonski Brod | ≥ 5 °C | 69,5 (83) | 56,3 (108) | 33,7 (137) |

    Svih 9 ćelija ima ≥ 37 dana u oba grada.
  - **Satnog PM2.5 nema ni u jednom gradu** (Slavonski Brod samo 2013.–2014.). Epizoda se zato crta **dnevno**.
  - **Na R2 još ništa iz Z1 nije objavljeno:** `air/zagreb/daily.json` i `air/slavonski-brod/daily.json` daju 404,
    jer `air-update` nikad nije pokrenut s objavom.

  **Pristupi:**
  - **Gdje se računa:**
    - **(a) pipeline, `air/<grad>/patterns.json` (izbor):** mala datoteka (desetak KB) i ista logika testirana
      u Pythonu.
    - (b) web iz `daily.json` (~300 KB po gradu): veći prijenos i statistika u pregledniku. Odbačeno.
  - **Gdje se prikazuje:**
    - **(A) kartica „Zime” uz „Sada” u traci grada (izbor):** isti grad i isti sloj, bez nove navigacije, lijeno
      učitano.
    - (B) zasebna stranica u zaglavlju: tek uz Z5, kad ide van i za tražilice.
    - (C) vođena priča: nakon Z5.
  - **Režimi:**
    - **dvije osi (temperatura × najviši granični sloj), a vjetar kao zaseban prikaz (izbor);**
    - križanje 3 × 3 × 2 (18 ćelija) daje ćelije s 1–5 dana. Odbačeno.

  **Odluke (moji prijedlozi, potvrđuje vlasnik):**
  - **Zima je XII–II** (kao u Z0). Režimi se računaju samo unutar zime. Zima prema ljetu je zaseban prikaz, da
    režim ne bude samo razlika godišnjih doba.
  - **Fiksni okrugli pragovi za oba grada:** temperatura 0 i 5 °C, najviši granični sloj 400 i 800 m, vjetar
    (srednji dnevni) 2 i 4 m/s. Ne računaju se iznova pri svakom buildu (tercili bi pomicali značenje grafa).
  - **Najmanje 30 dana po ćeliji;** ispod toga ćelija piše „premalo dana” bez brojke. Broj dana uvijek se vidi.
  - **Statistika:**
    - medijan i 90. percentil, `statistics.quantiles(values, n=10, method="inclusive")[-1]`;
    - test na malom poznatom uzorku (probni izračun s indeksom `int(0.9·(n−1))` davao je p90 manji od medijana
      za n = 2).
  - **Samo validirani dani** (dan prije `unverifiedFrom` niza; E1a sada do 31. 12. 2025.). Nevalidirani dnevni PM
    (E2a) ionako je stao 3. 7. 2026. Datoteka nosi `validatedThrough`, traka to piše.
  - **Rupa u ERA5 graničnom sloju za I–VI 2024.:** ti dani nemaju najviši granični sloj, pa ne ulaze u režime
    graničnog sloja, ali ulaze u mjesece, zime i radni dan / vikend. Broj dana u svakom prikazu to pokazuje.
  - **Epizoda:**
    - prozor je zimski 7-dnevni niz s najvišim prosjekom PM2.5 (najmanje 6 valjanih dana; kod izjednačenja
      raniji);
    - crta se 21 dan oko njega: PM2.5, srednja temperatura, najviši i najniži granični sloj, vjetar.
  - **Prag dana:** broj dana iznad 25 µg/m³ po zimi. To je dnevna granična vrijednost za PM2.5 iz nove EU
    direktive (2024/2881, od 2030.); brojka iz prijepisa, provjerava se na izvoru prije Z5, kao i EAQI.

  **Koraci:**
  1. **Pipeline, `series.py`:**
     - u `DAILY_WEATHER` dodati `boundaryLayerMax` (`max`, ista pravila: EEA dan i svih 24 sata);
     - `boundaryLayerMin` ostaje;
     - `VERSION` 1 → 2 (`daily.json` još nitko ne čita);
     - testovi.
  2. **Pipeline, `air/patterns.py`:**
     - čista funkcija `patterns_document(daily: dict) -> dict` nad gotovim dnevnim dokumentom;
     - sadržaj: `{version, generatedAt, city, basis{pollutant: "pm25", samplingPoint, validatedThrough,
       winterMonths, minDays, thresholds}, regimes[3×3 {days, median, p90} ili {days}], wind[3],
       months[12], winters[{season "2013/14", days, median, p90, daysOver}], weekdays{pm25Winter, no2}
       {weekday, weekend}, episode{firstDay, peakFirstDay, pm25[], temperatureMean[], boundaryLayerMax[],
       boundaryLayerMin[], windMean[]}, sources}`;
     - NO2 (radni dan / vikend) je dnevna srednja vrijednost satnih nizova; vikend se gleda po EEA danu
       (UTC+1);
     - poziv iz `collect_city`, provjera u `validate`;
     - testovi na sintetičkom dnevnom dokumentu s točno izračunatim medijanima i p90, ćelija ispod 30 dana,
       granice pragova, validirani rez i epizoda.
  3. **Objava (odluka vlasnika):**
     - jedan ručni `air-update` run objavljuje `air/index.json`, `daily.json`, `hourly-*.json` i `patterns.json`
       na javni r2.dev put (nigdje povezano, kao `now.json`);
     - otprilike 30 poziva Open-Meteo arhive;
     - tjedni cron ostaje iza `SCHEDULE_AIR`.
  4. **Web podaci:** `data/airPatterns.ts` (zod shema, `loadAirPatterns(base, city, signal)` s 404 → „nema”),
     uvozi se samo iz lijeno učitanog dijela iza `__FEATURE_AIR__`; testovi na fixtureu iz pravog
     `patterns.json`.
  5. **Web prikaz:**
     - **prije oblikovanja grafova učitati `dataviz` skill;**
     - u kartici grada `AirBar` dobiva kartice „Sada” | „Zime”;
     - `panels/AirWinters.tsx` (lijeno) prikazuje:
       - mrežu režima 3 × 3 (tablica s ćelijama obojenim po medijanu, broj dana u ćeliji);
       - vjetar;
       - mjesece (medijan po mjesecu);
       - zime jednu po jednu (medijan i dani iznad praga);
       - radni dan / vikend;
       - epizodu (`LinesChart`).
     - napomene:
       - podudaranje nije uzrok;
       - jedna mjerna točka nije prosjek grada;
       - vrijeme je ERA5 model;
       - samo validirani dani do datuma.
     - tekstovi u `hr.ts` i `en.ts`; testovi.
  6. **Provjera na previewu:** `scripts/air-preview.mjs` otvara i karticu „Zime” (vrijeme do prikaza, snimke
     svijetla, tamna i mobitel).

  **Datoteke:**
  - `pipeline/src/energymap/air/{series,patterns,publish}.py`
  - `pipeline/tests/test_air_patterns.py` (+ postojeći testovi serija)
  - `web/src/data/airPatterns.ts` (+ test, fixture)
  - `web/src/panels/{AirBar,AirWinters}.tsx` (+ CSS, testovi)
  - `web/src/i18n/{hr,en}.ts`
  - `web/scripts/air-preview.mjs`

  - **Ručni `air-update` run 2026-12-18** (vlasnik: „da, odobravam, spoji #153 i pokreni air-update”): run
    50310287066 uspješan, 31 datoteka na R2 (`index.json`, `daily.json` Zagreb 360 KB i Slavonski Brod 207 KB,
    satne datoteke 2013.–2026.), `now.json` netaknut. Objavljen je još format Z1 (bez najvišeg graničnog sloja
    i bez `patterns.json`): nakon koraka 2 treba još jedan ručni run.
  - **Korak 1 napravljen 2026-12-18** (vlasnik: „da, kreni s korakom 1”): `boundaryLayerMax` (`max`) u
    `DAILY_WEATHER`, ista pravila (EEA dan, svih 24 sata). **Odstupanje od plana:** zajednički `VERSION` ostaje 1,
    a samo `daily.json` dobiva `DAILY_VERSION = 2`. Isti `VERSION` nose `now.json` (web ga provjerava kao
    `z.literal(1)`), `index.json` i satne datoteke; podizanje bi srušilo sloj iz Z2. Testovi u `test_air.py`
    (najviši sloj dana = max 24 sata i veći od najnižeg; verzija dnevne datoteke). ruff i mypy čisti; air testovi
    prolaze; dva `test_tiles.py` testa padaju lokalno na Windowsu jednako i na mainu (OSError pri pokretanju
    binarne datoteke), nevezano.
  - **Korak 2 napravljen 2026-12-18** (vlasnik: „da, spoji #154 i kreni s korakom 2”): `air/patterns.py`
    (`patterns_document(daily, now)`, sva pravila kao imenovane konstante), poziv iz `collect_city`, provjera
    oblika u `validate` (3 × 3, 12 mjeseci, 3 vjetra, epizoda 21 dan). PM2.5 niz: dnevni s najviše validiranih
    dana. 12 testova u `test_air_patterns.py` (rubovi pragova, inkluzivni p90 na 1–30 = 27,1, ćelija ispod 30
    dana, ljeto izvan režima, rupa graničnog sloja, validirani rez, zime i dani iznad 25, radni dan / vikend,
    epizoda i izjednačenje) + `test_air.py` (objava traži `patterns.json`).
    - Pravi lokalni dohvat (37 s, ništa objavljeno), `patterns.json` 3,5–3,8 KB po gradu. Režimi se slažu s
      izviđanjem: medijani isti ili ±0,5, dani po ćeliji ±2 (izviđanje je sate pridruživalo danu pomaknuto za
      sat; vrijedi pravilo pipelinea). Zagreb: hladno i nizak sloj 53,9 (81 dan), toplo i visok 13,0 (181).
    - Vjetar (zima): Zagreb < 2 m/s 32,2 (658), ≥ 4 m/s 11,4 (65); Slavonski Brod 60,3 (470) prema 18,3 (42).
    - Radni dan / vikend: PM2.5 gotovo isti (Zagreb 25,3 / 24,5), NO2 pada vikendom (SPO 402 39,6 / 30,7):
      grijanje prema prometu.
    - Epizoda: siječanj 2016. u oba grada; Slavonski Brod tjedni prosjek 198,9 µg/m³ (od 6. 1.), do −9,3 °C.
    - Zima 2025./26. ima zasad 31 validirani dan (prosinac); broj dana to pokazuje.
  - **Korak 3 napravljen 2026-12-18** (vlasnik: „da, spoji #155 i pokreni air-update”): run 50355209321
    uspješan, 33 datoteke na R2: `daily.json` verzije 2 s `boundaryLayerMax`, `patterns.json` Zagreb 3,8 KB i
    Slavonski Brod 3,5 KB (Zagreb hladno i nizak sloj: 53,9 µg/m³, 81 dan; validirano do 31. 12. 2025.).
    `now.json` netaknut, `SCHEDULE_AIR` i dalje isključen.
  - **Korak 4 napravljen 2026-12-18** (vlasnik: „da, spoji #156 i kreni s korakom 4”): `web/src/data/airPatterns.ts`
    (`AirPatternsSchema` uz 3 × 3 režima, 3 vjetra i 12 mjeseci kao tuple/duljinu, `parsePatterns` provjerava
    grad i jednake duljine stupaca epizode, `loadAirPatterns(base, city, signal)` s 404 → „nema”, `hasStats`,
    `episodeDay`). Skupina s premalo dana je u tipu `{days}` bez brojki, pa je prikaz ne može pokazati kao broj.
    Fixture je pravi `air/zagreb/patterns.json` s R2 (run 50355209321). 5 testova; tsc i eslint čisti. Modul još
    nitko ne uvozi (korak 5), pa ne ulazi ni u jedan build.
  - **Korak 5 napravljen 2026-12-18** (vlasnik: „da, kreni s korakom 5”; prije oblikovanja učitan `dataviz`
    skill): u kartici grada `AirBar` kartice „Sada” | „Zime” (tablist, strelice), `panels/AirWinters.tsx` se
    učitava tek kad se kartica otvori (zaseban komad, 3,5 KB gzip).
    - **Mreža režima i vjetar:** ćelije s medijanom i brojem dana; 90. percentil u nazivu ćelije (čitač zaslona,
      title). Skupina s premalo dana: „premalo dana” i broj, isprekidani rub, bez boje.
    - **Boje (moj izbor):** pet fiksnih koraka medijana 15 / 25 / 35 / 50 µg/m³ (25 je dnevna granica iz datoteke),
      jedna plava nijansa, namjerno ne boje indeksa (dnevni medijan nije satni indeks). Svijetla i tamna tema
      svaka svoja, `PALETTES.air.medianSteps` i `medianInk`; validator iz `dataviz` (ordinal) prolazi na
      površini trake obje teme, tekst u ćeliji ≥ 4,5:1.
    - **Mjeseci:** stupci (`StackedChart`), broj dana u opisu stupca. **Zime:** tablica (dana, medijan, p90, dana
      iznad 25). **Radni dan / vikend:** tablica PM2.5 (zima) i NO2 (cijela godina).
    - **Epizoda:** četiri mala grafa, jedan po jedinici (PM2.5, temperatura, granični sloj najviši i najniži,
      vjetar), nikad dvije osi na jednom.
    - Napomene (podudaranje nije uzrok, jedna točka, ERA5 model, validirano do datuma) i izvori iz
      `patterns.json`; napomene i izvori satnih podataka sada se vide samo uz „Sada”.
    - `shortPoint` premješten u `data/air.ts` (dijele ga obje kartice). `AirBar` dobiva `dataBaseUrl` iz `App`.
    - Testovi: `AirWinters.test.tsx` (7: koraci i rubovi, mreža na pravom Zagrebu, premalo dana, mjeseci, zime,
      radni dan, epizoda, engleski, 404, ponovni pokušaj) i kartice u `AirBar.test.tsx` (datoteka se ne čita dok
      se „Zime” ne otvori; strelice). vitest 121/121 u dotaknutim dijelovima, tsc i eslint čisti.
    - Lokalni build s `VITE_FEATURES=air` i Playwright snimke (svijetla, tamna, mobitel; Zagreb i Slavonski Brod):
      bez grešaka u konzoli, bez vodoravnog prelijevanja, „Zime” vidljive za 2–3,5 s od klika. Popravljeno usput:
      dvostruka točka iza hrvatskog datuma, grafovi epizode 120 → 140 px.
  - **Korak 6 napravljen 2026-12-18** (vlasnik: „kad #160 prođe spoji ga, pa kreni s korakom 6 za zrak”):
    - `web/scripts/air-preview.mjs` nakon tjedna grada otvara karticu „Zime” i mjeri vrijeme do prvog
      prikaza i do crtanja najgoreg tjedna (5 grafikona).
    - Sprema snimku vrha kartice i po jednu snimku svakog odjeljka. Odjeljak se pomiče unutar okvira trake, a
      ne cijele stranice, i snimka je obrezana na taj okvir: na mobitelu je traka viša od zaslona, pa bi
      snimka same trake bila 6597 px visoka.
    - Na previewu #158: svijetla, tamna i mobilna inačica bez grešaka; „Zime” za oko 0,9 s, najgori tjedan
      za 0,9–1,2 s; 6 odjeljaka.

  **Izvan opsega Z3:**
  - satne epizode PM2.5 (nema podataka);
  - NO2 režimi (promet, ne grijanje; moguće uz Z4);
  - ostali gradovi (Z4);
  - stranice za tražilice (Z5);
  - tvrdnje o udjelu izvora.

  **Rizici:**
  - **Jedna PM2.5 točka po gradu:** Zagreb SPO 676, Slavonski Brod SPO 749. Lokalni utjecaj postaje može
    obojiti sve; to se kaže.
  - **ERA5 granični sloj je model na ćeliji ~25 km;** u kotlini (Slavonski Brod) može odstupati.
  - **Zima 2025./26. još nije validirana**, pa je zadnja cijela zima 2024./25.
  - **Pragovi su moj izbor;** promjena znači novu verziju datoteke.

  **Provjera:**
  - pytest, ruff i mypy u pipelineu;
  - vitest, tsc i eslint u webu;
  - main bez zastavice i dalje bez koda sloja (e2e `air.spec.ts`, grep u `web.yml`);
  - brojke iz `patterns.json` uspoređene s ovim izviđanjem (moraju se slagati na ±1 dan po ćeliji, jer se
    računaju istim pravilom);
  - snimke na previewu.
- [ ] Slike za dijeljenje: provjera postojećih i godišnja kartica — PLAN 2026-12-18 (vlasnik: „da, napravi
  godišnju karticu za preuzimanje i provjeri postojeće slike”)

  **Cilj:**
  - (P) Provjeriti svaku sliku koju stranica daje za dijeljenje: brojke, tekst, izvore, izgled i rezanje.
  - (G) Dodati sliku „Godina u brojkama” (npr. „Hrvatska energija u brojkama 2026.”, usporedba s prošlom
    godinom) koju posjetitelj preuzme kao i ostale slike.

  **Odluka vlasnika (2026-12-18):** godišnja slika je kartica za preuzimanje, način (a). Slike uz poveznicu
  ostaju bez brojki (odluka 2026-11-16 vrijedi).

  **Što postoji (izviđanje 2026-12-18):**
  - **Slike uz poveznicu**, statične i bez brojki: `public/og-gridatlas.png`, `og-plin` / `og-gas`,
    `og-tranzicija` / `og-transition`, `og-izvjestaj` / `og-report` (`seo/ogImages.ts`,
    `scripts/og-image.mjs`, `scripts/og-topics.mjs`).
  - **Kartice u `DayCardDialog`**, crtane u pregledniku u dva formata (`wide`, `story`), u dvije teme i na dva
    jezika: `figures` (dan u tri brojke), `day`, `month` (od čega je struja), `gas`, `gasflow`, `gasuse`,
    `lng`, `solarhead`.
  - **Slike grafova** iz izbornika „Podijeli” (`share/chartImage.ts`) i **slika karte** (`ShareMenu`).

  **P: provjera postojećih slika (prvo):**
  1. **Popis:** svaka slika, gdje se nudi i iz kojih podataka nastaje.
  2. **Generiranje:**
     - Playwright skripta u scratchpadu, nad gridatlas.eu (pravi podaci, samo čitanje);
     - svaka kartica × format × tema × jezik, uz zemlje HR i jednu susjednu;
     - nekoliko slika grafova i karte.
  3. **Pregled svake slike:**
     - prelijevanje i rezanje teksta, hrvatski znakovi;
     - datum i razdoblje;
     - izvor i licenca (GIE, ENTSO-E, Eurostat, ENTSOG traže navođenje);
     - kontrast u obje teme.
  4. **Brojke:** neovisno preračunate iz objavljenih JSON datoteka (zasebna skripta, ne kod stranice) i
     uspoređene sa slikom.
  5. **Slike uz poveznicu:**
     - svaka stranica ima `og:image`, širinu, visinu, `og:image:alt` i `twitter:card`;
     - datoteke postoje, 1200 × 630, razumna veličina (WhatsApp preferira manje od ~300 KB);
     - jezik slike odgovara jeziku stranice.
     Facebook Sharing Debugger traži prijavu, pa njega pokreće vlasnik.
  6. **Nalazi:**
     - popis u todo;
     - popravci u zasebnom PR-u, svaki s testom gdje se može;
     - lekcija u `lessons.md` za svaku pravu grešku.

  **P napravljen 2026-12-18 (koraci 1–5, samo čitanje gridatlas.eu i objavljenih JSON datoteka):**
  - **Opseg:**
    - 8 vrsta kartica × 2 oblika × 2 jezika × HR i SI (svijetla i tamna tema daju istu sliku: kartice su
      namjerno uvijek tamne), 64 slike;
    - slike grafova sa stranice energije (3 × 2 jezika × 2 teme);
    - slika karte (2 × 2);
    - 7 slika uz poveznicu i njihove oznake na 130 stranica (120 nasumično iz sitemapa od 8650, plus naslovna i
      tematske).
  - **Brojke se slažu s izvorom:**
    - HR studeni 2026.: proizvodnja 1 362,7 GWh, potrošnja 1 604,0 GWh, razlika 241,3 GWh, ½ Krškog 251,4 GWh,
      obnovljivi 63 %;
    - SI studeni 2026.: 1 259,9 / 1 233,3 GWh, višak 26,6 GWh;
    - skladište Okoli 53,26 % (prije 7 dana 59,6 %), 2,54 TWh;
    - Krk LNG 95,5 GWh/d (93 % od 102,4), lani 97,8 GWh.
  - **Bez grešaka:** u konzoli, bez prelijevanja teksta u oba oblika i jezika, hrvatski znakovi ispravni. Slike
    uz poveznicu su 1200 × 630, 152–162 KB, jezik slike = jezik stranice.
  - **Nalazi (za popravak):**
    1. **Brojke jedna uz drugu s različitim brojem decimala**, jer `i18n.number` briše završne nule
       (`minimumFractionDigits: 0`):
       - kartica `month`: „1,36 TWh” uz „1,6 TWh” (1 604 GWh);
       - `gasflow`: „45 GWh” uz „18,2 GWh”;
       - slika grafa udjela: „5 %” uz „33,8 %”;
       - nova kartica „Zime” (#158): „13” uz „20,4”.
       Prijedlog: formatter s fiksnim decimalama za brojke koje stoje zajedno (kartice, tablice, legende);
       prozu ne dirati.
    2. **Nijedna stranica nema `og:image:alt`** (ni `twitter:image:alt`): opis slike uz poveznicu za čitače
       zaslona. Prijedlog: opis po slici (7 slika, 2 jezika) u `seo/ogImages.ts` i u `head`.
    3. **Kartica `gasflow` za Sloveniju:** granične točke nose zemlju dvaput i različite razmake:
       - „Murfeld (AT) / Ceršak (SI) (Austria)”;
       - „Gorizia (IT)/Šempeter (SI) (Italy)”.
       Prijedlog: ne dodavati zemlju kad je ime već nosi i ujednačiti „ / ”.
    4. **Slike grafova su sitne:**
       - široki grafovi izlaze 1374 × 544, s naslovom i legendom oko 12 px, nečitljivo na mobitelu;
       - prsten (752 × 520) je čitljiv.
       Prijedlog: crtati sliku u 2× razlučivosti (ili veća slova u slici).
    5. ~~Slike uz poveznicu: sadržaj je u gornjoj polovici~~ **Povučeno 2026-12-18:** netočno. Oba crtača
       (`og-image.mjs`, `og-topics.mjs`) centriraju sadržaj; krivo sam pročitao zbirnu sliku (L-123).
    6. **`solarhead`:** „6. od 9” u regiji od 10 zemalja. Kosovo nema podatke Eurostata. Prijedlog:
       „od 9 s podacima”.
    7. **Engleske stranice nose hrvatsku sliku uz poveznicu** („Regionalna energetska karta”) kad stranica nema
       svoju. Prijedlog: engleska inačica `og-gridatlas-en.png`.

  **Popravci P napravljeni 2026-12-18 (grana `fix/share-pictures`):**
  - 1: `i18n.fixed(value, digits)`, a `energy` i `percent` dobivaju zastavicu za fiksne decimale. Koriste ih
    kartice `month`/`figures` (`sourcesText`), `gasflow`/`gasuse` (samo tekst kartice, `cardGwh`), prsten na
    stranici energije (legenda i tablica) i tablice „Zime”. Proza (stranice plina, trake) ostaje bez završnih
    nula.
  - 2: `og:image:alt` i `twitter:image:alt` za svih 8 slika, oba jezika (`seo/ogImages.ts`, `ogImageTags`), na
    prerenderanim stranicama i na naslovnoj.
  - 3: `borderName` u `gasFlowCard.ts`: zemlja se dodaje samo kad ime nema oznaku „(XX)”, a „/” uvijek
    „ / ”.
  - 4: slike grafova crta `pictureOfChart` (`energy/charts.tsx`): kopija grafa izvan zaslona, širine najviše
    900 px, u 2× razlučivosti (1864 × 1088 umjesto 1374 × 544). Kartica s prstenom ostaje 752 × 520.
  - 6: natpis „mjesto među zemljama regije s podacima” („among the region's countries with data”).
  - 7: `og-gridatlas-en.png` („Regional energy map”) iz `og-image.mjs`. Hrvatska slika nije mijenjana.
  - Provjera: tsc, eslint, svi testovi (1297; tri testa koji pod punim opterećenjem prekorače čekanje od 1 s
    prolaze kad se pokrenu sami). Lokalni prerender: oznake na `/`, `/en/`, `/plin/`, `/en/gas/` i
    `/zemlja/si/trafostanice/`. Lokalne slike pregledane: `month`, `gasflow`, `gasuse`, `solarhead`, grafovi.
  - **Nije greška, ali vrijedi znati:**
    - LNG s Krka 16. 12. je 95,5 GWh na kartici `lng` (GIE ALSI, izvještaj terminala) i 96,7 GWh na kartici
      `gasflow` (ENTSOG, ulazna točka). Dva izvora, oba navedena.
    - Graf udjela na stranici energije za „sve zemlje” stoji na rujnu 2026., jer čeka da sve zemlje prijave
      mjesec.
  - **Važno za G:** ENTSO-E za HR u siječnju–studenom 2025. ima 519 GWh sunčane struje, a Eurostat za cijelu
    2024. 820 GWh. ENTSO-E očito ne vidi većinu krovnih elektrana, pa sunce u GWh iz ENTSO-E na godišnjoj
    kartici treba jasnu napomenu ili drugi izvor.

  **G: godišnja kartica (nakon P, da koristi iste provjere):** ZAMIJENJENO 2026-12-20 planom „Godišnja kartica: prosinačka kartica kao …” (put A).
  - **Gdje:** nova vrsta `year` u `DayCardDialog` („Godina u brojkama”), formati `wide` i `story`, obje teme i
    jezika. Otvara se i poveznicom `?pic=year`, pa je stranice izvještaja mogu ponuditi.
  - **Razdoblje:**
    - samo mjeseci koje je ENTSO-E prijavio u cijelosti (`COMPLETE_COVERAGE`) u obje godine;
    - nedovršena godina piše „siječanj–studeni 2026. prema istim mjesecima 2025.”;
    - cijela godina piše samo godinu.
  - **Brojke**, svaka s promjenom prema prošloj godini (% ili postotni bodovi za udio):
    1. potrošnja;
    2. proizvodnja u zemlji;
    3. udio obnovljivih u proizvodnji;
    4. sunce;
    5. vjetar;
    6. razlika potrošnje i proizvodnje (kao na kartici `month`, ne „fizički uvoz”); za HR i SI uz rečenicu
       koliko je od toga polovica Krškog (`data/krsko.ts`);
    7. prosječna cijena dan unaprijed, samo za domaću zonu i samo mjeseci sa svim satima (`priceMonths`);
    8. plin (Eurostat, `trade`), sa svojim razdobljem jer kasni: uvoz LNG-a i izvoz plina prema istim
       mjesecima prošle godine.
    Brojka bez podataka se izostavlja, nikad ne izmišlja (kao `figures`). Ako je bez nje premalo brojki
    (manje od 3), zemlja ne dobiva karticu.
  - **Kod:**
    - `share/yearCard.ts`: čista funkcija `yearCard(periods, prices, trade, country)` → podaci ili null, i
      `yearCardText`;
    - crtanje istim `paintCard` / `figureFonts` kao ostale kartice;
    - podaci: `loadSources` (već učitava mjesečne zbrojeve), plus `priceMonths` i `eurostat/trade.json`,
      lijeno, tek kad se odabere ova vrsta.
  - **Testovi:**
    - nedovršena i cijela godina;
    - mjesec nepotpun u jednoj godini ispada iz obje;
    - postotni bodovi za udio;
    - Krško samo za HR/SI;
    - nema cijene → bez cijene;
    - plin sa svojim razdobljem;
    - premalo brojki → nema kartice;
    - tekst na oba jezika.
    Plus e2e: otvori `?pic=year` i preuzmi sliku.

  **Alternative:**
  - Godišnja slika kao slika uz poveznicu izvještaja (b): odbijeno 2026-12-18 (brojke bi zastarijevale).
  - Slika generirana na serveru: odbačeno, stranica je statična i sve se crta u pregledniku.

  **Rizici:**
  - ENTSO-E vjerojatno podbrojava male krovne sunčane elektrane; kartica navodi ENTSO-E kao izvor, a rast sunca
    je rast onoga što ENTSO-E vidi.
  - Plin kasni (Eurostat, trenutno do listopada), pa dva razdoblja na jednoj slici; svako mora biti napisano.
  - Razlika potrošnje i proizvodnje nije fizički tok; tekst to kaže kao na kartici `month`.

  **Provjera:** vitest, tsc, eslint, e2e; snimke svake nove kartice (format × tema × jezik); brojke iz kartice
  uspoređene s neovisnim izračunom (kao u provjeri naslova 18. 12.: HR siječanj–studeni 2026. potrošnja
  16 867 GWh, proizvodnja 11 808 GWh).

- [ ] Z3b Stranica „Zrak”: vođena priča i analiza — PLAN 2026-12-18, potvrđen („da, potvrđujem plan, kreni”)
  **Vlasnik 2026-12-18:** „zasebna stranica da možemo to gledat, uspoređivati, imati lijepe grafikone za objave i
  dijeljenje … novinarska kvaliteta analize i slika za dijeljenje”; „kreni po svom prijedlogu”; „imamo i vođenu
  priču i analizu”. Pitanje „šta je granični sloj (m)” znači da stranica mora objasniti pojmove.

  **Cilj:**
  - Zasebna stranica o zimskom zraku u dva dijela:
    - vođena priča od nekoliko koraka;
    - analiza u kojoj čitatelj sam bira grad i uspoređuje.
  - Svaki grafikon ima sliku za objavu novinarske kvalitete: naslov koji je nalaz, podnaslov s mjestom i
    razdobljem, izvor, oznaku granice EU i napomene.
  - Do Z5 stranica je samo iza zastavice `air`, dakle samo na previewu.

  **Pristup (moj izbor):**
  - **Stranica u aplikaciji** `?p=air`, kao `energy` i `compare`:
    - `PAGES` dobiva `air` samo kad je zastavica uključena;
    - gumb u zaglavlju postoji samo u buildu sa zastavicom.
  - **Podaci:**
    - samo objavljeni `air/<grad>/patterns.json`, bez novih preuzimanja;
    - rečenice priče i naslovi kartica računaju se iz tih brojki u webu (predlošci u i18n), nikad ne pišu se
      ručno;
    - ako nalaz treba brojku koje nema (npr. omjer režima), dodaje se u pipeline (`air/patterns.py`, testovi).
  - **Priča** (otprilike 6 koraka, isti grad za sve korake, zadano Slavonski Brod):
    1. kroz godinu (mjeseci, s crtom od 25 µg/m³);
    2. hladno i bez miješanja (režimi), s objašnjenjem graničnog sloja;
    3. vjetar;
    4. najgori tjedan, s oznakom vrha;
    5. zima po zima: je li bolje nego prije;
    6. dva grada jedan uz drugi.
    Svaki korak ima jednu ključnu rečenicu s brojkom, jedan grafikon i gumb „Slika”. Priča se čita
    pomicanjem stranice, bez automatskog listanja.
  - **Analiza:**
    - kartice kao na stranici energije (`energy/Card.tsx`): grafikon ili tablica, CSV, slika, citiranje;
    - izbor grada i „usporedi s” (drugi grad u istom grafikonu: mjeseci, zima po zima, vjetar; režimi jedan uz
      drugi);
    - dijelovi kartice „Zime” prelaze u zajednički `air/` modul, pa traka i stranica crtaju isto.
  - **Slike:**
    - grafikoni idu kroz postojeći `ChartShare` (2×, iz #160);
    - toplinska mreža režima dobiva crtanje na canvasu (uz pristupačnu tablicu), da može u sliku;
    - nova vrsta kartice `airwinter` u `DayCardDialog` (1200×630 i 1080×1920): tri glavne brojke zime za grad;
      `?pic=airwinter` samo sa zastavicom.
  - **Objašnjenja u tri razine** (vlasnik 2026-12-18: „kako bi mogli stavit objašnjenja za granični sloj, za
    čestice … da imamo i to”):
    1. Uz pojam, kod prvog pojavljivanja: oznaka (i) otvara dvije rečenice (PM2.5, granični sloj, medijan,
       90. percentil, validirano).
    2. Prvi korak priče, „Što zapravo mjerimo”:
       - što su čestice i odakle zimi dolaze;
       - zašto su štetne;
       - što je granični sloj, uz crtež „poklopca” (inverzija). Crtež je i zasebna slika za dijeljenje.
    3. Pojmovnik na dnu stranice: PM2.5, PM10, granični sloj, inverzija, medijan, 90. percentil, validirana
       mjerenja, granice EU i WHO, svaki s izvorom.
    **Uvjet:** svaka zdravstvena tvrdnja i granica ima izvor (EEA, WHO, direktiva EU 2024/2881) provjeren
    prije koraka 4. Ništa se ne piše napamet.
  - **Obavezne napomene** na stranici i u slikama gdje stanu:
    - korelacija nije uzrok;
    - postaja nije prosjek grada;
    - granični sloj je iz modela (Open-Meteo), ne mjerenje.

  **Alternative:**
  - Priča kao postojeća vođena priča na karti (`stories/`): odbačeno, jer ona pomiče kartu, a ovdje su nalazi u
    grafikonima.
  - Dvije odvojene stranice (priča, analiza): odbačeno. To je dvostruka navigacija za iste podatke, a priča
    ionako vodi u analizu.
  - Prerenderane stranice za tražilice (`/zrak/…`): uz Z5, kad stranica izlazi van.

  **Koraci (svaki zaseban PR):**
  1. Z3 korak 6, provjera kartice „Zime” na previewu (`air-preview.mjs`), već napravljeno lokalno.
  2. Ljuska stranice: ruta `air` iza zastavice, gumb u zaglavlju, prazna stanja i greške, zajednički `air/`
     modul.
  3. Analiza: kartice, izbor i usporedba gradova, tablice, CSV, slike grafikona, toplinska mreža na canvasu.
  4. Priča: koraci, rečenice iz podataka, objašnjenja u tri razine i crtež graničnog sloja (nakon provjere
     izvora).
  5. Kartica `airwinter` za preuzimanje.
  6. Provjera na previewu: `air-preview.mjs` otvara i stranicu. Snimke svijetle, tamne i mobilne inačice, i
     svih slika u oba jezika. Brojke iz rečenica uspoređene s neovisnim izračunom iz `daily.json`.

  **Datoteke:**
  - `web/src/air/*` (novo: stranica, priča, kartice, toplinska mreža);
  - `web/src/panels/AirWinters.tsx` (koristi `air/`);
  - `web/src/state/url.ts`, `web/src/app/App.tsx`;
  - `web/src/i18n/{hr,en}.ts`;
  - `web/src/share/{airWinterCard.ts,DayCardDialog.tsx}`;
  - `web/scripts/air-preview.mjs`;
  - po potrebi `pipeline/src/energymap/air/patterns.py` i testovi.

  **Rizici:**
  - Samo dva grada do Z4: usporedba je zasad usporedba dvaju gradova. Kod je pisan za N gradova.
  - EAQI razredi i granica od 25 µg/m³ još nisu provjereni u izvorima (otvoreno prije Z5). Do tada slike nose
    izvor uz svaku granicu.
  - Rečenice iz predložaka mogu zvučati kruto. Svaki predložak se čita u oba jezika na stvarnim brojkama prije
    PR-a.
  - Slike stranice iza zastavice ne smiju procuriti u javni build. To provjerava test, kao za traku.

  **Korak 2 napravljen 2026-12-18** (vlasnik: „da, potvrđujem plan, kreni”):
  - `web/src/air/sections.tsx` (+ `.module.css`): dijelovi kartice „Zime” premješteni bez promjene ponašanja.
    To su mreža režima, vjetar, legenda koraka, mjeseci, zima po zima, radni dan i vikend, najgori tjedan,
    napomene i `useAirPatterns`. `panels/AirWinters.tsx` ih slaže pod h4, a stranica pod h3.
  - `web/src/air/AirView.tsx` (+ `.module.css`), lijeno učitan iza `__FEATURE_AIR__`:
    - gradovi iz `air/now.json`;
    - grad u adresi (`?p=air&grad=slavonski-brod`); nepoznat grad daje prvi;
    - kartice u mreži koja se na mobitelu slaže u jedan stupac;
    - stanja učitavanja, „nije objavljeno” i greške s „Pokušaj ponovno”.
  - `state/url.ts`: stranica `air` i `airCity`. Kao i `zrak=1`, čitaju se u svakom buildu, a bez zastavice
    se otvara karta.
  - `Header`: popis stranica dolazi iz App.tsx (`BUILD_PAGES`). „Zrak” ima ikonu vjetra, a na mobitelu je
    skriven kao „Usporedbe”. Na mobitelu se do stranice dolazi gumbom „Cijela analiza na stranici „Zrak””
    u kartici „Zime” trake.
  - Testovi: `air/AirView.test.tsx` (4), adresa, gumb u traci, e2e bez zastavice (`?p=air` daje kartu, bez
    gumba i bez zahtjeva za podatke o zraku).
  - Lokalni build sa zastavicom: svijetla, tamna i mobilna inačica bez grešaka.
  - **Za korak 3, viđeno na Slavonskom Brodu:**
    - Gotovo cijela mreža režima je u najtamnijem koraku (≥ 50; do 83,9 µg/m³), pa boja tamo ne razlikuje
      ćelije. Treba razmotriti korak iznad 50, uz validator.
    - Na ≥ 5 °C i < 400 m medijan je 71,7, više nego na 0–5 °C (59,5). To je nalaz koji tekst treba
      objasniti, a ne sakriti.
    - Kartica vjetra je poluprazna uz visoku mrežu režima, pa raspored treba drukčije.
    - Najgori tjedan počinje prazninom u PM2.5 (dani bez mjerenja). Slika mora to pokazati jasno.

  **Korak 3, odluke (2026-12-18, vlasnik: „da, spoji #161 i #162 kad prođu i kreni s korakom 3”):**
  - **Dijeljenje:** svaka kartica ima postojeći `ChartShare`: poveznicu, sliku, CSV i citiranje.
    - Izvor je ono što datoteka navodi (EEA, Open-Meteo), a datum je `generatedAt`.
    - Tablice za CSV grade čiste funkcije u `air/tables.ts` (testirane).
    - Bez ugrađivanja (embed) dok stranica nije javna.
  - **Slika toplinske mreže:** crta se na zasebnom canvasu iz istih brojki (`air/gridPicture.ts`), u 2×
    razlučivosti. Na stranici ostaje HTML tablica (pristupačnost). `ChartShare` dobiva `canvasScale` za
    canvas koji nije Chart.js.
  - **Usporedba:** „Usporedi s” drugim gradom, u adresi `uz=`.
    - Mjeseci: stupci jedan uz drugi. `StackedChart` dobiva `grouped`, jer naslagani stupci dvaju gradova
      bili bi krivi.
    - Zima po zima: grafikon po zimama, s izborom „Medijan” ili „Dana iznad 25”, a tablica ostaje ispod.
    - Vjetar i radni dan: redak po gradu. Režimi: druga mreža uz prvu.
    - Najgori tjedan ostaje samo za odabrani grad.
    - Boje gradova su kategorijske (identitet), provjerene validatorom u obje teme.
  - **Granica 25 µg/m³** na grafikonu mjeseci i zima kao vodoravna crta s imenom u legendi.
  - **Ljestvica boja mreže:** dodaje se šesti korak (≥ 75), jer je Slavonski Brod gotovo sav u „≥ 50”. Novi
    koraci prolaze validator u obje teme.

  **Provjera:**
  - vitest, tsc, eslint, e2e (stranica bez zastavice ne postoji, sa zastavicom se otvara iz linka);
  - `dataviz` validator za nove boje;
  - snimke na previewu i neovisna provjera brojki (korak 6).

  - **Korak 3 napravljen 2026-12-19.**
    - Kartice sa `ChartShare`: režimi i vjetar (slika mreže), mjeseci (stupci uz crtu 25), zima po zima
      (grafikon „Medijan”/„Dana iznad 25” i tablica), radni dan, najgori tjedan, bilješke.
    - Usporedba `uz=`. Ako drugi grad ne učita, javlja se poruka, a prvi grad ostaje.
    - Lokalni build sa zastavicom pregledan: svijetla i tamna tema, mobitel. Slike svih kartica preuzete i
      pregledane, bez grešaka u konzoli.
    - Jednom je u tamnoj temi preuzimanje slike isteklo pod opterećenjem. Ponovljeno samo i u nizu, prošlo je.
    - Ostaje za korak 4: Brodski nalaz (≥ 5 °C, < 400 m) treba objašnjenje u tekstu. „Praznina na početku
      najgoreg tjedna” nije bila praznina: nedostaje samo 31. 12., a 30. 12. se nije vidio (L-125).

  **Korak 4, odluke (2026-12-19, vlasnik: „da, spoji #163 pa #164 i kreni s korakom 4”):**
  - **Nepotpune zime (nađeno na stvarnim brojkama):**
    - 2025/26 ima 31 dan (validirano samo do 31. 12. 2025.), 2014/15 ima 60, a Brodska 2021/22 68.
    - Na „Dana iznad 25” 2025/26 izgleda kao veliki pad (21 prema 77), a nije usporedivo.
    - Zima je nepotpuna kad ima manje od 80 % svojih kalendarskih dana (prosinac + siječanj + veljača).
    - U grafikonu, tablici i CSV-u takva zima nosi oznaku „*” i napomenu „nepotpuna zima: N od M dana”.
    - Priča uspoređuje samo cjelovite zime.
  - **Priča** (`air/story.ts` + `air/Story.tsx`) ide iznad analize, za odabrani grad:
    - Brojke za rečenice računa čista funkcija `storyFacts(patterns)` (testirana na Brodskim i Zagrebačkim
      brojkama). Rečenice su predlošci u i18n. Korak čije brojke nedostaju (premalo dana) se izostavlja, a ne
      izmišlja.
    - Koraci:
      0. „Što zapravo mjerimo”: čestice, zašto štete, granični sloj s crtežom „poklopca”.
      1. Kroz godinu: najlošiji prema najboljem mjesecu.
      2. Hladno i nisko: najhladniji i najniži režim prema najtoplijem i najvišem. Ako je toplo uz nizak sloj
         lošije od blagog uz nizak sloj (Brod: 71,7 prema 59,5), rečenica to kaže, uz napomenu da podudaranje
         nije uzrok.
      3. Vjetar: tiho (< 2 m/s) prema vjetrovito (≥ 4 m/s).
      4. Najgori tjedan: prosjek i najgori dan s datumom; vrh je označen točkom; dani bez mjerenja
         spomenuti.
      5. Zima po zima: prva i zadnja cjelovita zima (medijan i dani iznad 25), bez tvrdnje o trendu.
      6. Dva grada: samo kad je odabran drugi grad. Bez njega je tu gumb „Usporedi s <grad>”.
    - Svaki korak ima rečenicu s brojkom i grafikon s `ChartShare` (isti `AirCard`).
  - **Crtež graničnog sloja** (`air/lidPicture.ts`): jedan crtež na canvasu, dvije ploče („vjetrovit dan” i
    „hladna mirna noć”). Isti canvas je na stranici (uz tekstualni opis) i u slici za dijeljenje.
  - **Objašnjenja:**
    - Uz pojam: gumb (i) otvara dvije rečenice (`Term`). Pojmovi: PM2.5, granični sloj, medijan,
      90. percentil, validirano.
    - Pojmovnik na dnu (`<dl>`). Svaki unos s izvorom koji je provjeren za korak 4. Popis izvora je ispod.
  - **Izvori provjereni 2026-12-19** (sam pročitao u službenom tekstu, preuzet s publications.europa.eu, jer
    EUR-Lex vraća praznu stranicu):
    - Direktiva (EU) 2024/2881, Prilog I, Tablica 1 („to be attained by 1 January 2030”): PM2.5 dnevno 25 µg/m³,
      „not to be exceeded more than 18 times per calendar year”; godišnje 10 µg/m³.
    - Ista, Prilog I, Tablica 2 („to be attained by 11 December 2026”): PM2.5 godišnje 25 µg/m³.
    - Ista, Prilog V, odjeljak B: najmanja pokrivenost podacima za stalna mjerenja PM10 i PM2.5 je 85 %
      (godišnje i 24-satne srednje vrijednosti). Pokrivenost je „the proportion of the calendar year for which
      valid measurement data are available”.
    - Ista, članak 31: direktive 2004/107/EZ i 2008/50/EZ stavljene su izvan snage od 12. 12. 2026.
    - **Za tekst priče:** dnevna prekoračenja broje se po kalendarskoj godini, a zima zahvaća dvije. Rečenice
      zato nikad ne kažu da je zima „prekršila granicu”. Medijan iznad 25 znači samo da je više od pola dana
      bilo iznad dnevne granične vrijednosti.
    - Ostali izvori (WHO 2021, EEA o izvorima čestica i smrtnosti, NOAA o inverziji, ECMWF o graničnom sloju,
      Open-Meteo, EAQI, E1a/E2a) su tragovi iz pretrage. Svaki pročitam sam prije nego uđe u tekst.
  - **Prvi PR koraka 4: popravci prije priče** (zaseban PR, jer rečenice priče ovise o njima):
    - Nepotpune zime: `air/facts.ts` (`winterLength`, `isPartialWinter`, prag 85 %), oznaka „*” u grafikonu i
      tablici, napomena u kartici i slici, stupac „Dana u zimi” u CSV-u (L-126).
    - Usamljena vrijednost na crti bez točaka dobiva točku, a najgori dan najgoreg tjedna veću točku
      (`bareDot`, `LinesChart` `mark`, `worstDay`) (L-125).
    - Escape opet zatvara izbornike „Podijeli” na cijeloj stranici: prečac ga propušta dok je izbornik otvoren.
      Zamjena za popover u testovima ponaša se kao preglednik. Gumb za sliku dok radi ostaje fokusiran
      (`aria-disabled` umjesto `disabled`) (L-127).
    - Zadani grad: stranica otvara prvi grad s popisa (Zagreb), a plan za priču kaže Slavonski Brod. Ostaje prvi s
      popisa, jer bi tvrdo upisan grad bio iznimka u kodu za N gradova. Priča se čita za grad koji je odabran.
    - Spojeno kao #165.
  - **Korak 4 napravljen 2026-12-19** (vlasnik: „da, spoji #165 i nastavi s pričom”; oblik izabrao vlasnik:
    „Nalaz na karticama (preporuka)”):
    - **Odstupanje od plana:** nema zasebne `Story.tsx` sekcije iznad analize. Priča je nalaz od jedne do dvije
      rečenice na vrhu svake kartice (`air/story.ts`: `storyFacts`, `storyLeads`), pa rečenica i njezin
      grafikon stoje zajedno i dijele se zajedno (nalaz ide u bilješku slike). Kartica „Usporedi s <grad>” nije
      napravljena: usporedba ostaje izbornik `uz=`, a s dva grada svaki nalaz počinje imenom grada i zima se
      uspoređuje na zadnjoj zimi cjelovitoj u oba grada (`sharedLastWinter`).
    - Nalaz koji nema svoje brojke se ne piše (null). Toplo-nisko lošije od blago-nisko (Brod 71,7 prema 59,5)
      spomenuto je bez tvrdnje o uzroku. Vjetroviti dani spomenuti kao „malo” samo ispod 10 % dana.
    - Prva kartica „Što zapravo mjerimo” (`air/Explain.tsx`): čestice, štetnost, izvori, granični sloj, poklopac,
      model (reanaliza), granice, s crtežom (`air/lidPicture.ts`). Crtež je isti na stranici i u slici; na
      uskom zaslonu (≤ 600 px) ploče su jedna ispod druge, jer bi jedna uz drugu natpisi pali na ~6 px.
    - Pojmovi uz kartice (gumb otvara dvije rečenice ispod reda) i pojmovnik na dnu (`air/glossary.ts`), svaki
      unos s izvorima. `ChartShare` bez `table` nema CSV (kartica s crtežom nema brojki).
    - **Ostali izvori, provjereni 2026-12-19 (sam pročitao):**
      - WHO AQG 2021 (PDF preko IRIS REST): godišnje PM2.5 5 µg/m³; 24-satno 15 µg/m³ kao 99. percentil
        („3–4 exceedance days per year”); PM2.5 aerodinamički promjer ≤ 2,5 µm; godišnje PM10 15 µg/m³.
      - WHO priopćenje 22. 9. 2021.: PM2.5 „can even enter the bloodstream”, učinci na srce i dišni sustav.
      - EEA, stanje 2026 (PM2.5): uglavnom izgaranje krutih goriva za grijanje kućanstava, industrija, promet.
      - EEA, zdravlje: više PM2.5 u istočnoj i jugoistočnoj Europi zbog loših krutih goriva (ugljen, drvo) u
        neučinkovitim pećima.
      - NOAA NWS Louisville: topliji zrak iznad djeluje kao „lid”; duga noć, vedro, mirno.
      - ECMWF parametar 159: granični sloj može biti nisko kao nekoliko desetaka metara noću; nizak sloj daje
        veće koncentracije onečišćenja s tla.
      - Open-Meteo, povijesni podaci: reanaliza iz mjerenja stanica, zrakoplova, plutača, radara i satelita.
      - Odluka 2011/850/EU, čl. 10: validirani podaci za cijelu godinu najkasnije 9 mjeseci nakon njezina kraja;
        tekući podaci privremeni.
    - Provjereno: tsc, eslint, vitest (seo testovi istječu samo pod punim opterećenjem, sami prolaze), lokalni
      build sa zastavicom: svijetla, tamna, mobitel, engleski, bez grešaka u konzoli; slike kartica pregledane.
    - Ostaje: korak 5 (kartica `airwinter` u `DayCardDialog`), korak 6 (provjera na previewu, brojke neovisno
      iz daily.json).
    - Spojeno kao #166.

  **Korak 5, plan (2026-12-19, vlasnik: „da, spoji #166 i kreni s korakom 5”):**
  - **Cilj:** slika „zima u tri brojke” za grad (1200×630 i 1080×1920, obje kao ostale kartice), u prozoru
    slika (`DayCardDialog`), samo u buildu sa zastavicom `air`.
  - **Tri brojke (moja odluka, iste kao nalaz kartice „Zima po zima” na stranici, iz `storyFacts().winters`):**
    1. medijan PM2.5 zadnje cjelovite zime (µg/m³);
    2. dana iznad 25 µg/m³ te zime, „od N dana s mjerenjem” (broj dana, nikad „prekršila granicu”);
    3. promjena medijana prema prvoj cjelovitoj zimi (%), s imenom te zime i njezinim medijanom.
    Nepotpuna zima se nikad ne uzima (L-126): za Brod i Zagreb je zadnja 2024/25, ne 2025/26. Manje od dvije
    cjelovite zime: kartice nema, poruka „nema dovoljno cjelovitih zima”.
  - **Podnožje:** izvor EEA, „validirano do <datum>”, jedna postaja (nije prosjek grada), gridatlas.eu.
  - **Bez curenja u javni build:**
    - `__FEATURE_AIR__` se pita samo u `App.tsx`. On daje prozoru prop `airWinter` (učitavanje preko
      dinamičkog `import("../share/airWinterCard")`). Bez propa prozor nema vrstu `airwinter`, pa javni
      build nema ni opciju ni kod (zod shema obrazaca ostaje u svom chunku).
    - `?pic=airwinter` otvara prozor na toj slici samo sa zastavicom; grad iz `grad=`.
    - e2e (`air.spec.ts`, build bez zastavice): `/?pic=airwinter` ne otvara prozor, nema opcije, nema zahtjeva
      prema `air/`.
  - **Grad umjesto zemlje:** za `airwinter` drugi izbornik je grad (popis iz `air/now.json`, kao stranica).
  - **Gdje se nudi:** prozor se iz grane karte premješta ispod svih stranica, a kartica „Zima po zima” na
    stranici o zraku dobiva gumb „Slika zime u tri brojke” koji ga otvara na tom gradu.
  - **Datoteke:** `share/airWinterCard.ts` (+ test), `panels/DayCardDialog.tsx` (+ test), `app/App.tsx`,
    `air/AirView.tsx`, `air/story.ts` (`Winter` dobiva `days`), i18n, `e2e/air.spec.ts`.
  - **Testovi:** kartica na stvarnim brojkama Broda i Zagreba (2024/25, ne 2025/26; usporedba imenuje sezonu);
    prozor bez `airWinter` nema opciju; s njim crta karticu za odabrani grad; e2e bez zastavice.
  - **Alternative:** zaseban prozor na stranici o zraku (odbačeno: dvostruki kod za formate i spremanje);
    statična import (odbačeno: shema obrazaca bi ušla u javni bundle).
  - **Korak 5 napravljen 2026-12-19:**
    - `share/airWinterCard.ts`: kartica iz `storyFacts().winters` (`Winter` dobio `days`), riječi na
      `drawDayCard`, slug `gridatlas-zrak-zima-<grad>-<sezona>`. `DayCardDialog`: vrsta `airwinter` samo uz prop
      `airWinter`, izbornik „Grad”, poruke za učitavanje, grešku i premalo zima. `App.tsx`: `AIR_WINTER` iza
      `__FEATURE_AIR__` (dinamički import), `?pic=airwinter`, prozor premješten ispod svih stranica, gumb na
      kartici „Zima po zima” otvara ga na tom gradu.
    - Brojke (provjereno prema objavljenim datotekama): Brod 2024/25 41,1 µg/m³, 77 od 90 dana, −33 % prema
      2015/16 (61,5); Zagreb 2024/25 20,4, 35 od 90, −27 % prema 2013/14 (27,8).
    - Javni build bez zastavice: nema `airWinterCard` chunka ni sheme; u glavnom bundleu ostaje samo neaktivna
      grana prozora. Build sa zastavicom: obje veličine, oba jezika, mobitel, bez grešaka u konzoli.
    - Ispravak prije spajanja: natpis „iznad 25 µg/m³, dnevne granice EU” kao da je granica vrijedila 2024/25.
      Sad piše „od 2030.”, a bilješka navodi Direktivu (EU) 2024/2881, kao na stranici (L-129).
    - [ ] Otvoreno (nije dio koraka): stara poveznica s `?lang=en&pic=…` preusmjerava na `/en/` i gubi `pic`
      (i za `solarhead`). Poveznice koje stranica sama gradi (`mapLink`) koriste put `/en/?pic=…` i rade.
    - Spojeno kao #167.

  **Korak 6, plan (2026-12-19, vlasnik: „da, spoji #167 i kreni s korakom 6”):**
  - `web/scripts/air-preview.mjs` nakon trake otvara i stranicu (`?p=air&grad=slavonski-brod&uz=zagreb`):
    vrijeme do prve kartice i do svih grafikona, snimka svake kartice (svijetla, tamna, mobitel), a u svijetloj
    inačici na oba jezika preuzima sliku svake kartice i sliku „zima u tri brojke” u oba oblika. Greška u
    konzoli ili korak koji se ne dogodi ruši provjeru, kao i dosad.
  - Neovisni izračun (skripta u scratchpadu, ne kod stranice ni pipelinea): iz objavljenih
    `air/<grad>/daily.json` preračunati sve brojke koje rečenice i slika navode (mjeseci, režimi, vjetar,
    najgori tjedan i dan, zime) po pravilima kako ih stranica opisuje, i usporediti s rečenicama skinutima s
    previewa. Svako odstupanje se istraži prije spajanja.
  - Pregled svih snimki i slika (prelijevanje, hrvatski znakovi, kontrast, izvori i godina granice).
  - **Lokalno napravljeno 2026-12-19** (build sa zastavicom, stvarni podaci s R2):
    - `air-preview.mjs`: 7 kartica, prva za 1,3–1,9 s, zadnji grafikon za 1,4–2,1 s; svijetla, tamna, mobitel
      bez grešaka; 6 slika kartica i slika zime u oba oblika, na oba jezika.
    - **Neovisni izračun** (`scratchpad/checks/air_recompute.py`, `air_week.py`, samo iz objavljenih
      `daily.json`, bez koda pipelinea): mjeseci, zime (dani, medijan, dani iznad 25, cijela ili nepotpuna),
      režimi 3×3, vjetar, radni dan i vikend (PM2.5 i svi NO₂), najgori tjedan i dani bez mjerenja, za oba grada:
      sve jednako objavljenim obrascima. Omjeri u rečenicama (5,3; 2,5; 20,8) i „42 od 970” preračunati iz toga.
    - **Nađeno i ispravljeno:**
      - Kartica „Radni dan i vikend” (samo tablica) nudila je „Spremi sliku”, koja nije davala ništa osim
        napomene. Sad je bez te stavke (`AirCard noImage`), uz test (L-130).
      - „Najgori dan, …” zvučalo je kao najgori dan uopće, a to je najgori dan u tri prikazana tjedna (Zagreb:
        najgori zimski dan je 23. 1. 2017., 147,4 µg/m³, izvan tog tjedna; u testu čak prije početka tjedna).
        Sad na oba jezika piše „najgori dan u tri prikazana tjedna” (L-130).
      - Skripta je prvo šutke preskakala slike kad se izbornik ne bi otvorio. Sad broji stavku i kad je
        skrivena, a neuspjelo preuzimanje ruši provjeru.
  - **Na previewu PR-a #168 (`4b2f8026.energetska-karta-a70.pages.dev`, 2026-12-19):** svijetla, tamna i
    mobilna inačica bez grešaka (osim poznatih MapTiler i Cloudflare zapisa); 7 kartica, prva za 0,6–1,8 s,
    zadnji grafikon za 1,2–2,1 s; 16 slika (6 kartica i slika zime u 2 oblika, × 2 jezika). Riječi svih kartica
    i slike zime jednake su lokalnom prolazu koji je provjeren neovisnim izračunom. **Z3b je time gotov**;
    ostaju Z4 (Hrvatska i regija) i Z5 (objava, na zahtjev vlasnika).

- [ ] Z4 Hrvatska i regija
  **Izviđanje 2026-12-19** (vlasnik: „kreni sa Z4”; samo čitanje EEA sučelja `/City` i `/ParquetFile/urls`):
  - Gradovi s EEA oznakom: HR Osijek, Rijeka, Zagreb, Slavonski Brod, Split, Pula-Pola; SI Ljubljana, Maribor;
    HU 13 gradova (Budimpešta, Pečuh …); AT Beč, Graz, Klagenfurt, Linz, Salzburg, Innsbruck; IT mnogi (Trst,
    Udine, Rim …). **RS, BA, ME, AL i XK nemaju nijedan grad s oznakom.**
  - Broj PM2.5 datoteka (E1a dnevno / E1a satno / E2a satno): Rijeka 1/1/1, Split 1/0/0, **Osijek i Pula 0**;
    Ljubljana 2/2/3, Maribor 2/1/2, Budimpešta 2/0/2, Pečuh 0; Beč 12/13/12, Graz 3/4/4, Klagenfurt 2/2/2.
  - Zemlje bez oznake grada šalju PM2.5 uglavnom satno: RS 13, BA 20, ME 10 (+10 dnevnih, samo E2a), AL 8
    satnih datoteka; XK samo E2a (12). Analiza bi trebala dnevne prosjeke iz satnih (≥ 18 sati), a svaku točku
    smjestiti u grad po koordinatama. Stari EEA metapodaci (`discomap…/PanEuropean_metadata.csv`) vraćaju 403;
    `/City/GetCountryCitySpos` daje samo kodove točaka (npr. `SPO-RS0040A_06001_100`), bez koordinata.
    Mogući izvor metapodataka: Zenodo „EEA Air Quality In-Situ Measurement Station Data” (17085064), nije
    provjeren (licenca, svježina).
  - Broj datoteka nije pokrivenost: godine i rupe po točki tek treba izbrojiti prije odluke o gradu.
  - Vlasnik izabrao opseg (2026-12-19): **Z4a = HR + EU susjedi**; zapadni Balkan kao zaseban Z4b nakon provjere
    izvora koordinata.

### Z4a — HR + EU susjedi (PLAN 2026-12-19, vlasnik: „Z4a: HR + EU susjedi (preporuka)”; čeka odluku o seriji)

**Pokrivenost izbrojena 2026-12-19** (samo čitanje; validirani E1a do 31. 12. 2025; „cijela zima” = ≥ 85 % dana
XII–II, kao `WHOLE_WINTER_SHARE` u `web/src/air/facts.ts`):

| Grad | Najbolja dnevna (referentna) PM2.5 serija | Cijele zime | Satna serija (dnevni prosjek, ≥ 18 h) |
|---|---|---|---|
| Split | HR SPO_921, 2015–2025 | 2015/16–2024/25 (10) | nema |
| Rijeka | HR SPO_794, **samo 2015–2021** | 2015/16–2020/21 (6), zadnja davno | SPO_1018, 2022–2025, 3 cijele |
| Ljubljana | SI0003A, 2018–2025 | 7 | dvije, 2022–2025, 3 cijele |
| Maribor | SI0059A, 2013–2025 | 11 (2024/25 samo 57 dana) | SI0002A, 2022–2025, 3 cijele |
| Budimpešta | HU0056A, 2013–2025 | 2019/20–2024/25 (6) | nema |
| Beč | 12 dnevnih; TAB 56396 i AKC 55371, 2015–2025 | 10 | 13 satnih, KEND/STAD 2013–2025, 12 cijelih |
| Graz | 3 dnevne; 138.63507, 2015–2025 | 10 | 170.68436, 2022–2025 |
| Klagenfurt | **samo KA71 siječanj–lipanj 2021 (165 dana)** | 0 | KA21 i KA71, 2013–2025, 12 cijelih |
| Trst | IT2263A (od 2019), 2019–2025 | 6 | nema |
| Udine | IT0966A, 2013–2025 | 2015/16, 2019/20–2024/25 (7) | samo od 10/2025 |

Talijanske točke nose datum u kodu (IT2263A u dva komada, 2018. i 2019–2025.); E2a koristi isti kod kao tekući
E1a komad, pa `merge()` spaja svježi rep s validiranim nizom (provjereno za Trst i Udine).

**Četiri nalaza koja mijenjaju plan:**
1. **Blokira: dva grada ruše cijeli tjedni run.** `read_file` s pravom odbija datoteku čija agregacija nije
   tražena, a `collect()` ide kroz sve gradove bez izolacije. Maribor na upit „hour” dobiva datoteku agregacije
   `var` (SI0002A_00008, NO₂); Trst dobiva datoteku IT1475A_5 (PM10) s `day` u satnom i `hour` u dnevnom upitu.
   Pravim `collect_city` lokalno potvrđeno: oba padaju s `AirDataError`. Nijedna od tih datoteka nije PM2.5.
2. **Blokira: `patterns._pm25` čita samo `kind == "day"`.** Klagenfurt tada dobiva jednu djelomičnu zimu
   (2020/21, 59 dana), a Rijeka analizu koja staje 2021. Ostali gradovi imaju dobru dnevnu seriju.
3. **Pravilo „najviše validiranih dana” bira krivu točku.** Budimpešta: HU0022A (2941 dan) pobjeđuje HU0056A
   (2740), a HU0022A zadnjih zima ima 47, 53 i 23 dana; HU0056A ima 87–91 svake zime od 2019/20.
4. **Trajanje i veličina** (pravi `collect_city` lokalno, bez objave): Zagreb 44 s i 7 MB svih datoteka, Beč
   241 s i 36 MB (69 serija), Klagenfurt 119 s i 20 MB. Procjena za 12 gradova ≈ 15–17 min uz ograničenje
   `air-update` od 30 min. Stranica čita samo `patterns.json` (mali), pa veličina `daily.json` i `hourly-*`
   opterećuje samo R2 i run, ne posjetitelja. `air-hourly` (15 min) također ide kroz sve gradove; trajanje E2a
   satnih datoteka za 12 gradova tek treba izmjeriti.

**Cilj:** analiza zime za Rijeku, Split, Ljubljanu, Maribor, Budimpeštu, Beč, Graz, Klagenfurt, Trst i Udine uz
Zagreb i Slavonski Brod, bez promjene brojki za Zagreb i Slavonski Brod (osim ako ih promijeni pravilo iz 3 —
to se provjerava i javlja).

**Pristup (prijedlog):**
- **Čitanje datoteka (nalaz 1):** datoteka čija agregacija nije tražena (`var`, ili `day` u satnom upitu) se
  preskače cijela, broji (`wrongAggregation`) i bilježi u JSON zapisniku s kodom točke, kao `notValid`. Nepoznat
  onečišćivač, jedinica i oznake i dalje ruše run. Datoteka miješanih redaka ruši run (to nije viđeno).
- **Izolacija po gradu:** grad koji padne ne ruši ostale; njegove datoteke se ne objavljuju (ostaje zadnja dobra
  verzija na R2), run završava s greškom da se vidi. `now.json` provjera gradova (`now.py:165`) mora to podnijeti.
- **Odabir PM2.5 serije (nalazi 2 i 3), odluka vlasnika:** vidi pitanje ispod. Prijedlog B: prednost dnevnoj
  (referentnoj) seriji; uzima se ona s najviše cijelih zima među serijama čija je zadnja cijela zima u zadnje
  dvije validirane sezone; ako takve dnevne nema, isto pravilo nad satnim prosjecima (`hourMean`). Ishod:
  Klagenfurt → KA21 satna (12 zima), Rijeka → SPO_1018 satna (3 zime), Budimpešta → HU0056A, ostali dnevna kao
  u tablici. `patterns.json` dobiva `pm25Kind` (`day`/`hourMean`), a kartica „Što zapravo mjerimo” i izvor slike
  kažu „dnevni prosjek satnih mjerenja” kad je tako.
- **Gradovi:** `CITIES` dobiva 10 gradova s koordinatama središta grada (iz OSM-a/Wikipodataka, provjereno);
  za Rijeku, Split i Trst provjeriti da ćelija ERA5 koju vrati Open-Meteo nije pretežno more (lat/lon i
  nadmorska visina odgovora).
- **Atribucija:** podaci nacionalnih agencija (ARSO, Umweltbundesamt/pokrajine, OKIR, ARPA FVG) dolaze preko
  EEA; izvor na stranici i slici imenuje EEA i agenciju grada.
- **Web:** gumbi gradova i usporedba već čitaju `now.json`; provjeriti 12 gumba na mobitelu i odabir „usporedi
  s”, te slike `airwinter` za grad s `hourMean`.

**Alternative:** (A) samo dnevne serije — izbacuje Klagenfurt i ostavlja Rijeku na 2021.; (C) spajanje dviju
točaka u jedan niz (Rijeka 794 + 1018) — dulji niz, ali dvije postaje i dvije metode u jednoj crti, odbačeno.

**Datoteke:** `pipeline/src/energymap/air/{eea,publish,patterns,series,now}.py` i njihovi testovi;
`web/src/data/airPatterns.ts` (zod: `pm25Kind`), `web/src/air/*` (tekst o metodi), i18n; `tasks/todo.md`.

**Rizici:** trajanje runa (mjeri se u CI-u prije uključivanja svih gradova; ako prijeđe ~20 min, gradovi se dijele
u dva posla); Open-Meteo arhiva 13 godina × 12 gradova tjedno (procjena kvote prije prvog runa); promjena
pravila odabira mijenja Zagreb/Slavonski Brod (testovi na pravim podacima to hvataju).

**Provjera:** testovi za preskakanje krive agregacije, izolaciju grada i pravilo odabira (na izbrojenim
slučajevima Budimpešte, Rijeke, Klagenfurta); lokalni pravi `collect` za svih 12 gradova u scratchpad s
mjerenjem vremena; neovisni ponovni izračun zima za 3 nova grada; pregled stranice (12 gradova, HR/EN, mobitel).
Ručni `air-update` run tek uz odobrenje vlasnika.

**Izvedba 2026-12-19** (vlasnik: „da, kreni s prijedlogom B”), grana `feat/air-z4a-plan`:
- **Odstupanje 1, čitanje:** datoteke krive agregacije nisu jednolike nego **miješane** (Maribor NO₂: 108 531
  satnih + 5 256 `var`; Trst PM10: 22 128 satnih + 2 922 dnevnih, ista datoteka stiže na oba upita). Zato
  `read_file` preskače i broji **retke** druge poznate agregacije (`hour`, `day`, `var`; zapisnik
  `otherAggregation`), a nepoznata agregacija i dalje ruši run.
- **Odstupanje 2, izolacija po gradu je ispuštena:** kad je čitanje popravljeno, nijedan grad više ne pada. Pad
  bilo kojeg grada i dalje ruši cijeli run bez objave (zadnja dobra verzija ostaje), što pravila dopuštaju; izolacija
  bi tražila gradnju indeksa iz starih datoteka s R2. Uvodi se tek kad zatreba.
- **Odstupanje 3, granica validacije:** pravi run je pao na Ljubljani: E2a za 2026. nosi oznaku 2 („preliminarno
  provjereno”) 1.–31. 1., zatim 3 od 1. 2., pa opet 2 na 42 sata 6.–7. 2. Granica je sada prvi neprovjereni sat; sve
  iza nje računa se kao nevalidirano, bez obzira na kasnije oznake (opreznije, i dalje jedna granica).
- **Odstupanje 4, atribucija nacionalnih agencija** nije u ovom PR-u: točna imena (ARSO, Umweltbundesamt …) treba
  provjeriti na izvoru; EEA, koju licenca traži, već je navedena. Otvoreno za Z5.
- **Imena gradova:** podaci nose izvorno ime (Wien, Budapest, Trieste); web ga stavlja u jezik čitatelja na mjestu
  čitanja (`web/src/data/airCityNames.ts`: Beč/Vienna, Budimpešta, Trst).
- **Metoda:** `patterns.json` `basis.kind` (`day`/`hourMean`); stranica tada kaže „dnevni prosjek satnih mjerenja
  PM2.5 (dan s barem 18 izmjerenih sati)”. Bilješka „nema satnog PM2.5” u traci „Sada” samo za grad bez njega.
- **Pravi `collect()` lokalno, svih 12 gradova, bez objave: 811 s, 170 MB** (najveći Beč 30 MB, Graz 25 MB). Odabir:
  Zagreb SPO_676 i Slavonski Brod SPO_749 dnevne, **brojke jednake objavljenima** (razlika samo novo polje
  `kind`); Rijeka SPO_1018 satna (3 cijele zime); Split SPO_921 (10); Ljubljana SI0003A (7); Maribor SI0059A (11,
  2024/25 nepotpuna); Beč TAB (10); Graz 138 (10); Klagenfurt KA21 satna (13); Budimpešta HU0056A (6); Trst IT2280A
  (7); Udine IT0966A (8).
- **Rijeka izbačena (2026-12-19, nakon pregleda):** jedina tekuća serija, satni monitor SPO_1018, ima negativne
  dnevne prosjeke na 137 od 1713 dana (najniži −5,3 µg/m³) i zimske medijane 3–6 µg/m³ (2025/26: −0,7). Ostale
  odabrane serije: najviše 1 negativan dan; gdje grad ima i satnu i dnevnu seriju, omjer medijana 0,92–1,30. Uz
  vlasnikovu potvrdu; prijedlog za Z4b: serija s više od 1 % negativnih dana ne ulazi u odabir.
- **Provjere nakon savjeta:** slika zime kaže „satna mjerenja” kad je `hourMean` (široki oblik provjeren, stane); izvor
  na slici svake kartice dobiva „PM2.5 za {grad}: dnevni prosjeci satnih mjerenja”. Granica validacije broji provjerene
  vrijednosti iza sebe (`verifiedAfterBoundary` u zapisniku); u lokalnom runu nijedna serija nema granicu prije
  31. 12. 2025. 23:00 UTC. Satni posao (`now.json`) za sve gradove lokalno: 27 s, 163 KB (ograničenje 15 min).
  Pregled stranice nad lokalnim podacima (gradnja s `air`, posrednik prema R2): Klagenfurt–Rijeka i Klagenfurt–Beč,
  HR/EN, mobitel, 7 kartica, bez grešaka; 11 gumba gradova na mobitelu u tri retka. Neovisni izračun zima iz
  `daily.json` za Klagenfurt (satni prosjek) i Budimpeštu jednak je `patterns.json`.
- **Open-Meteo kvota** (cjenik, open-meteo.com/en/pricing i /terms: zahtjev dulji od 2 tjedna broji se razmjerno,
  do 10 varijabli bez dodatka; besplatno 600/min, 5 000/h, 10 000/dan, 300 000/mjesec): arhiva od 2013. ≈ 365
  poziva po gradu, ≈ 4 000 po tjednom runu. Rizik je ograničenje po minuti ako se dva grada dohvate unutar iste
  minute; oba lokalna runa prošla su bez odbijanja.
- **ERA5 ćelija:** Open-Meteo po zadanom (`cell_selection=land`) bira ćeliju na kopnu slične visine (dokumentacija);
  za Rijeku `land` i `nearest` daju istu ćeliju 45,25° N 14,5° E. Visina u odgovoru je teren tražene točke (90 m DEM),
  ne ćelije. Nije prepreka.
- **Otvoreno za vlasnika:** (a) oznaka 2 „preliminarno provjereno” računa se kao validirano (odluka iz Z0). Austrija
  je stavlja na E2a 2026. (Klagenfurt KA21: 8 168 sati s 2), pa Klagenfurt ima „validirano do 17. 12. 2026.”, zadnju
  cijelu zimu 2025/26 koju drugi gradovi nemaju i „zimu” 2026/27 s 8 dana; Italija na E2a stavlja 1. Prijedlog: kao
  validirano računati samo 1. Ne blokira PR, blokira Z5. (b) Redoslijed prvih ručnih runova: `air-update` pa
  `air-hourly` (obrnuto bi stranica nabrojala gradove bez `patterns.json`). (c) Prvi ručni `air-update` je pravo
  mjerenje u CI-u: 811 s lokalno ne uključuje slanje ~165 MB na R2.
- **#169 spojen 2026-12-19** (vlasnik: „da, bez Rijeke i samo oznaka 1, spoji #169”).

### Što je „validirano” (ODLUKA 2026-12-19, vlasnik: „da, validirano je sve iz E1a, ništa iz E2a”)
- Zamjenjuje odluku iz Z0 („oznake 1 i 2 = validirano”) i kratko odobreno „samo oznaka 1”.
- Pravi run s „samo oznaka 1” pokazao je da Austrija u E1a satni NO₂ od 2014. označava 2: Beč, Graz i Klagenfurt
  izgubili bi sav NO₂ osim 2013. Italija na E2a stavlja 1, pa bi Trst i Udine imali „validirano” do 2026.
- Pravilo: vrijednost je validirana kad dolazi iz E1a (bilo koja oznaka), nikad kad dolazi iz E2a. `read_file`
  dobiva skup podataka; oznaka se i dalje provjerava da je poznata. Pojam „validirana mjerenja” na stranici već
  tako glasi. Učinak: svi gradovi staju na 31. 12. 2025.; Klagenfurt nema zimu 2025/26.
- Pravi run s ovim pravilom (lokalno, bez objave): svih 11 gradova validirano do 31. 12. 2025.; nijedna serija nema
  granicu prije 31. 12. 2025. 23:00 UTC; austrijski NO₂ ostaje (Graz, Beč, Klagenfurt ~3 400 radnih dana po točki);
  Zagreb i Slavonski Brod jednaki objavljenima osim polja `kind`. Trst i Udine sada 6 i 7 cijelih zima.
- **Rizik trajanja:** ovaj run trajao je **1 931 s**, a prethodni 811 s i 444 s s istim gradovima (razlika je mreža
  prema EEA/Open-Meteo). `air-update` ima `timeout-minutes: 30` (1 800 s). Prije prvog ručnog runa: podići
  ograničenje ili podijeliti gradove u dva posla — odluka uz plan, ne u ovom PR-u.
### Trajanje `air-update` runa (PLAN 2026-12-19, vlasnik: „napiši plan za trajanje air-update runa”; ODOBRENO A 2026-12-19: „da, kreni s planom A”; KOD GOTOV, čeka prvi ručni run)

**Cilj:** tjedni `air-update` za 11 gradova pouzdano završi unutar ograničenja posla, s rezervom, i to izmjereno u
CI-u, ne procijenjeno s laptopa.

**Što znamo:**
- Zadnji CI run (2 grada, 18. 12., run 50355209321): preuzimanje 36 s, objava na R2 44 s (~12 MB, ~25 datoteka).
- Lokalno za 11 gradova: 444 s, 811 s i 1 931 s za isti posao. Laptop je spor i nestalan; u CI-u je sam Zagreb
  ~18 s, lokalno 44 s.
- Objava za 11 gradova: 199 datoteka, ~137 MB. Od toga `hourly-<godina>.json` ~125 MB, `daily.json` ~9 MB,
  `patterns.json` 56 KB. Stranica čita samo `patterns.json` i `now.json`.
- Objava je slijedna (jedan `put_bytes` za drugim). Razmjerno CI-u (12 MB / 44 s) 137 MB bi bilo **~8–9 min**.
  Preuzimanje razmjerno ~3–6 min. Procjena za CI: **12–15 min**, uz ograničenje od 30 min.
- Open-Meteo: ~365 „poziva” po gradu (14 zahtjeva, jedan po godini). Slijedno 11 gradova je ispod 600/min.
  Usporedno ne bi bilo.

**Pristup (prijedlog A, mali):**
1. **Mjerenje u zapisniku:** trajanje po gradu (EEA popis i preuzimanje, Open-Meteo, gradnja) i trajanje objave.
   Ide u `$GITHUB_STEP_SUMMARY`, uz broj datoteka i MB.
2. **Usporedna objava:** `publish_air` šalje datoteke kroz ograničen skup niti (8), a `index.json` i dalje zadnji,
   tek kad su sve ostale uspjele. Svaka neuspjela datoteka ruši objavu s imenom ključa; ništa se ne briše.
   Očekivano: objava s ~8 min na ~1–2 min.
3. **`timeout-minutes: 45`:** rezerva povrh izmjerenog, ne kao zamjena za mjerenje.
4. **Prvi ručni `air-update`** (uz vlasnikovo odobrenje): izmjeri stvarno vrijeme. Ako je ispod 15 min, ostaje
   jedan posao. Ako nije, otvara se korak B.

**Alternative:**
- **B, matrica po gradu:** posao po gradu, usporedno, pa jedan posao koji skupi rezultate, provjeri i objavi.
  Vrijeme ≈ najsporiji grad, ali 11 gradova istovremeno na Open-Meteo prelazi 600 poziva u minuti. Trebalo bi
  usporiti vrijeme ili ga dohvatiti u zajedničkom koraku. Složenije; samo ako A ne bude dovoljan.
- **C, spremanje E1a i starog vremena između runova:** E1a se mijenja jednom godišnje, a ERA5 za prošle godine
  nikad. Run bi trajao minutu, a kvota bi pala na ~2 %. Ali uvodi stanje („svaki run gradi sve iznova” prestaje
  vrijediti) i pitanje kad cache vrijedi. Odbačeno dok A radi.
- **D, ne objavljivati `hourly-<godina>.json`** (~90 % bajtova; stranica ih ne čita). Brže i jeftinije, ali to su
  sirovi satni podaci Z1 za buduću uporabu i provjeru. To je vlasnikova odluka, nije dio ovog plana.

**Datoteke:** `pipeline/src/energymap/air/publish.py` (usporedna objava, mjerenje),
`pipeline/src/energymap/cli.py` (sažetak u zapisnik), `.github/workflows/air-update.yml` (45 min), testovi u
`pipeline/tests/test_air.py`.

**Rizici:** R2 ili mreža odbije dio usporednih slanja (zato ograničenih 8 i jasna greška po ključu). Djelomična
objava: neke datoteke nove, `index.json` star; to je i danas moguće pri prekidu, a čitatelj ide preko `index.json`
i `patterns.json` po gradu. Usporedni `put_bytes` traži klijent R2 koji se smije dijeliti među nitima (provjeriti
prije koda).

**Provjera:**
- Testovi: redoslijed (`index.json` zadnji i nakon svih), greška jedne datoteke zaustavlja `index.json`, svi
  ključevi poslani točno jednom.
- Lokalno: objava u `DirectoryStore` usporedno i usporedba sadržaja s pojedinačnom objavom.
- U CI-u: prvi ručni run s vremenima u sažetku.

**Napravljeno (grana `feat/air-publish-parallel`):**
- [x] `publish_air(store, files, workers=8)`: slanje u 8 niti (`PUBLISH_WORKERS`, ispod botocoreova skupa od 10
  veza; klijent R2 nema vlastitih događaja, pa se smije dijeliti među nitima). `index.json` tek nakon svih ostalih.
  Neuspjela slanja: greška s brojem i imenima ključeva, `index.json` se ne šalje, stari ostaje.
- [x] `collect` vraća i vrijeme po gradu. `air fetch` ispisuje Markdown tablicu (najsporiji grad prvi, zbroj), a
  `air publish-r2` broj datoteka, MB i sekunde. Oboje ide u `$GITHUB_STEP_SUMMARY`.
- [x] `timeout-minutes: 45` u `air-update.yml`.
- [x] Testovi: `index.json` zadnji, sve datoteke poslane, neuspjeh imenuje ključeve i ne šalje `index.json`,
  usporedna objava u mapu jednaka pojedinačnoj (bajt za bajt), sažeci.
- [x] **Usput nađeno:** `DirectoryStore._path` je na Windowsu (Python 3.14) za usporedno pisanje ponekad dobio
  `\\?\C:\...` iz `resolve()` i odbio ključ kao „izvan mape”. Provjera sada normalizira ključ kao tekst (samo
  postojeći korijen ide kroz `resolve()`); test potvrđuje da `..` i apsolutni ključevi i dalje padaju (L-134).
- [x] Prvi ručni `air-update` u CI-u (vlasnik: „pokreni prvi ručni air-update kad spojiš”), run 50531265136,
  2026-12-19: uspješan, ukupno 23,5 min (ograničenje 45). Preuzimanje 22,4 min, objava 199 datoteka / 139,7 MB za
  34 s (prije slijedno, procjena ~8 min). Po gradu (s): Beč 212, Graz 194, Klagenfurt 164, Trst 151, Ljubljana 145,
  Budimpešta 145, Udine 141, Split 134, Zagreb 21, Slavonski Brod 18, Maribor 17. Split s 3 serije traje kao
  gradovi s puno više serija: vjerojatno najviše vremena uzima vrijeme (Open-Meteo), ne EEA; tamo prvo gledati ako
  run treba skratiti. `air/index.json` na R2 ima svih 11 gradova.
- [x] Prekidači razdvojeni (vlasnik: „da, razdvoji i uključi samo tjedni”): `SCHEDULE_AIR` = tjedni `air-update`,
  novi `SCHEDULE_AIR_HOURLY` = satni `air-hourly`. `keepalive`, `test_workflow_rules.py` i `infra/README.md` znaju
  oba. Nakon spajanja uključen samo `SCHEDULE_AIR`; satni ostaje isključen do vlasnikove odluke.
  (Prije razdvajanja `SCHEDULE_AIR` je bio uključen ~2 min i vraćen jer bi pokrenuo i satni; satni se nije pokrenuo.)
