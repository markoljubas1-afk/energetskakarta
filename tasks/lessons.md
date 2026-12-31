# Lessons Learned

> Svaki put kad me ispraviš ili pronađemo grešku u mojoj logici, ovdje dodajem zapis.
> Čita se na početku svake sesije, zajedno s `CLAUDE.md`.

## Format
```
### L-### — <kratki naslov> (YYYY-MM-DD)
- Što se dogodilo:
- Uzrok:
- Pravilo ubuduće:
```

---

### L-001 — Demo podaci moraju poštovati fiziku sustava (2026-09-16)
- Što se dogodilo: prvi demo model dao je negativnu proizvodnju iz upravljivih izvora (HR u 01:00, HU u 09:00).
- Uzrok: uvozi su zadani neovisno o potrošnji i sunčanoj proizvodnji.
- Pravilo ubuduće: svaki model ima ugrađenu provjeru (baca grešku) i test svih sati prije prikaza. Uvoz izvan regije pada kad sunce raste.

### L-002 — Inline element ne dobiva visinu (2026-09-16)
- Što se dogodilo: stupci neto pozicije bili su nevidljivi.
- Uzrok: `.netbar` je bio `<span>` bez `display: block`, pa `height` nije djelovao.
- Pravilo ubuduće: nakon svake promjene rasporeda pogledati snimku zaslona, ne pretpostavljati.

### L-003 — Oznake na karti se sudaraju kod kratkih veza (2026-09-16)
- Što se dogodilo: oznake tokova (MW) prekrivale su oznake zemalja (GW) kod SI–HR i BA–HR.
- Uzrok: dvije vrste oznaka natječu se za isti prostor oko malih, bliskih zemalja.
- Pravilo ubuduće: u jednom stanju prikaza na karti je samo jedna vrsta brojčanih oznaka; ostalo ide u popis ili traku brojki.

### L-004 — Tipovi vanjskih biblioteka nisu ukras (2026-09-16)
- Što se dogodilo: prva verzija ekstrakcije koristila je `obj.is_area()` i slične provjere; `mypy --strict` je pokazao da tip objekta nije sužen i da bi pogrešan pristup atributu prošao nezamijećeno.
- Uzrok: oslanjanje na metode-predikate umjesto na `isinstance`.
- Pravilo ubuduće: za pyosmium objekte uvijek `isinstance(obj, osmium.osm.Node | Way | Relation | Area)`. Kod nije gotov dok `mypy --strict` ne prođe.

### L-005 — Testovi ne smiju pisati u izvorni kod (2026-09-16)
- Što se dogodilo: test je generirao PBF datoteku u `tests/fixtures/`.
- Uzrok: fixture je koristio mapu s uzorcima kao radni prostor.
- Pravilo ubuduće: sve što testovi stvaraju ide u `tmp_path` / `tmp_path_factory`.

### L-006 — Logging vezan uz zatvoreni tok (2026-09-16)
- Što se dogodilo: nakon CLI testova kasniji testovi su ispisivali "Logging error".
- Uzrok: `log.configure()` je vezao handler uz stderr koji pytest zatvara nakon testa.
- Pravilo ubuduće: testovi uvijek vraćaju globalno stanje (logging, env) u početno stanje; autouse fixture to radi za logging.

### L-007 — Ne pretpostavljati determinizam vanjskih alata (2026-09-16)
- Što se dogodilo: test je očekivao bajt-identičan PMTiles pri ponovnom pokretanju; razlika je bila 1 bajt.
- Uzrok: tippecanoe u metapodatke upisuje putanje privremenih datoteka.
- Pravilo ubuduće: uspoređivati značenje (broj pločica, zoomovi, granice), ne bajtove, kad alat ne jamči determinizam.

### L-008 — Test koji se tiho preskače nije test (2026-09-16)
- Što se dogodilo: testovi s tippecanoeom bi se u CI-ju mogli tiho preskočiti ako instalacija ne uspije.
- Pravilo ubuduće: CI postavlja `ENERGYMAP_REQUIRE_TIPPECANOE=1`, pa nedostatak alata ruši build umjesto da ga preskoči.

### L-009 — tippecanoe tiho gubi objekte s `tippecanoe.minzoom` (2026-09-16)
- Što se dogodilo: na prvoj snimci stranice pola kopna bilo je "more". Uzrok je bio širi: kad objekt nosi `tippecanoe.minzoom`, tippecanoe 2.49 u svakoj pločici zadrži **samo jedan** objekt, bez obzira na `-r1` i ostale opcije. Isto je vrijedilo za sloj mreže.
- Uzrok zašto testovi nisu to vidjeli: testni uzorak nikad nije imao dva objekta u istoj pločici, a provjera pločica gledala je samo zaglavlje i jednu pločicu.
- Pravilo ubuduće: zoom pravilo je običan atribut `minzoom` + globalni `--feature-filter` (`$zoom`); nema `--drop-*` opcija, pa prevelika pločica ruši build umjesto da tiho gubi podatke. Regresijski test puni jednu z14 pločicu sa 114 objekata i provjerava svaki zoom; dokazano pada sa starim kodom.

### L-010 — Filtar tippecanoea i isključeni atributi (2026-09-16)
- Što se dogodilo: uz `--exclude=minzoom` filtar je odbacio sve objekte (atribut više nije postojao).
- Pravilo ubuduće: atribut na kojem filtar radi ostaje u pločicama. Svaku kombinaciju opcija alata provjeriti dekodiranjem stvarne pločice.

### L-011 — Snimka zaslona je test (2026-09-16)
- Što se dogodilo: konzola bez grešaka i uspješan build nisu otkrili problem; otkrila ga je tek snimka zaslona.
- Pravilo ubuduće: svaka promjena koja utječe na prikaz završava pregledom snimke; e2e testovi uz to provjeravaju i sadržaj karte.

### L-012 — Plutajući elementi na mobitelu moraju imati rezervirano mjesto (2026-09-16)
- Što se dogodilo: e2e je pokazao da otvoreni list s filtrima prekriva gumb za zatvaranje, a otvoreni detalji gumb za filtre. Prva zakrpa ("podigni gumb iznad lista") rješavala je samo jedan od dva slučaja.
- Uzrok: dva lista i gumb natjecali su se za isti donji rub bez zajedničkog pravila.
- Pravilo ubuduće: na mobitelu gumb živi u fiksnoj traci, a svi listovi otvaraju se iznad nje (`--mobile-bar`). Nema zakrpa koje ovise o visini sadržaja.

### L-013 — Oznaka "spremno" mora opisivati trenutno stanje, ne prvo (2026-09-16)
- Što se dogodilo: `data-map-status="ready"` ostajao je uključen nakon prvog iscrtavanja, pa je test kliknuo kartu dok se novi filtar još primjenjivao.
- Pravilo ubuduće: stanje se izvodi iz podataka (`posljednji primijenjeni stil === stil koji je iscrtan`), ne postavlja se jednom i zaboravi.

### L-014 — Pretpostavke o okruženju pregledati prije zaključka (2026-09-16)
- Što se dogodilo: dvaput sam "pogrešku" pripisao aplikaciji, a uzrok je bio u provjeri: zastarjeli zapis testa i engleski jezik preglednika u skripti.
- Pravilo ubuduće: prije zaključka provjeriti vrijeme zapisa, postavke preglednika i je li provjera uopće pokrenuta.

### L-015 — Zaštita koja ovisi o lokalnom stanju ne radi na čistom stroju (2026-09-16)
- Što se dogodilo: pri planiranju Faze 5 uočeno je da pravilo "pad > 10 % = stop" uspoređuje s *lokalnim* prethodnim buildom, kojeg na novom GitHub runneru nema. Zaštita bi u automatici bila tiho isključena.
- Pravilo ubuduće: svaka zaštita mora imati izvor istine koji postoji i u CI-ju (ovdje objavljeni `current.json`). Nedostupan izvor je greška, a ne razlog za preskakanje; samo izričit 404 znači "prva objava".

### L-016 — Format identifikatora čitati doslovno (2026-09-16)
- Što se dogodilo: GEM piše "L1 + 11 znamenki"; pročitao sam to kao ukupno 11 znamenki, pa bi pravi GEM zapisi bili odbačeni kao neispravni.
- Kako je uhvaćeno: testni uzorak je koristio primjer iz GEM-ove dokumentacije (`L100000603791`), a ne izmišljen oblik.
- Pravilo ubuduće: testni podaci za vanjske formate prepisuju se iz dokumentacije izvora, a ne iz vlastitog tumačenja.

### L-017 — Isti parser ne vrijedi za sve izvore (2026-09-16)
- Što se dogodilo: GEM koordinate ("45.812") prošle su kroz OSM parser brojeva, koji zapis s točkom i tri znamenke namjerno odbacuje kao dvosmislen.
- Pravilo ubuduće: pravila čitanja brojeva ovise o izvoru (OSM je višejezičan, GEM je engleski); svaki izvor ima svoj parser i svoje testove.

### L-018 — `pkill -f` pogađa i vlastitu naredbu (2026-09-16)
- Što se dogodilo: `pkill -f "vite preview"` ubijao je i ljusku koja ga je pokrenula, pa su neka pokretanja testova tiho nestajala.
- Pravilo ubuduće: `pkill -f "[v]ite preview"` (uzorak koji ne odgovara samom sebi) i uvijek provjeriti vrijeme zapisa prije čitanja rezultata.

### L-019 — Rezervirana imena u strukturiranom logiranju (2026-09-16)
- Što se dogodilo: `log.info(..., extra=asdict(source))` bi pri svakom uploadu GEM-a srušio program, jer podaci sadrže ključ `name`, koji Python rezervira za zapis loga. Otkrio ga je CLI test.
- Pravilo ubuduće: `extra` je uvijek doslovni rječnik bez rezerviranih ključeva, a složeni podaci idu ugniježđeni pod jedan ključ. Test `test_logging_rules.py` to provodi za cijeli paket i dokazano hvata izvornu grešku.

### L-020 — `echo "x=$(naredba)"` skriva neuspjeh naredbe (2026-09-16)
- Što se dogodilo: u workflowu bi neuspjelo preuzimanje GEM-a dalo prazan rezultat, a build bi se tiho napravio bez GEM-a.
- Uzrok: `set -e` ne reagira na neuspjeh unutar `$(...)` koji je argument druge naredbe.
- Pravilo ubuduće: rezultat se prvo dodijeli varijabli (`x=$(naredba)`), pa tek onda koristi. Korisnički unosi u workflowima idu isključivo kroz `env`, nikad izravno u skriptu.

### L-021 — Oduzimanje vremena u istoj zoni ignorira prijelaz na ljetno vrijeme (2026-09-16)
- Što se dogodilo: dan 29. 3. imao je "24 sata", pa bi pokrivenost potpuno prijavljenog dana bila 96 %, a dijelovi intervala oko promjene sata dobili bi krivu energiju.
- Uzrok: Python dva `datetime` objekta s istim `tzinfo` oduzima po satu na zidu, ne po stvarnom vremenu.
- Pravilo ubuduće: trajanja se računaju u UTC-u; granice lokalnog dana vraćaju se u UTC-u. Testovi uvijek uključuju dane od 23 i 25 sati.

### L-022 — Globalno stanje biblioteka između testova (2026-09-16)
- Što se dogodilo: test zaštite tokena prolazio je sam, a padao u punom pokretanju jer je CLI test utišao `httpx` logger.
- Pravilo ubuduće: fixture vraća i razine loggera biblioteka koje `log.configure()` mijenja; testovi koji ovise o logu sami postavljaju razinu za logger koji provjeravaju.

### L-023 — Dva istodobna dinamička uvoza istog modula (2026-09-16)
- Što se dogodilo: u testu je jedan grafikon dobio podmetnuti modul, a drugi pravi Chart.js, iako su oba uvozila isti `./charts`.
- Uzrok: dva odvojena `import("./charts")` u istom trenutku; Vitestovo podmetanje nije pokrilo oba.
- Pravilo ubuduće: jedan modul se lijeno učitava kroz jedno zajedničko obećanje (`loading ??= import(...)`). To je i u produkciji čišće: jedan zahtjev, jedna instanca.

### L-024 — Aritmetiku u testu provjeriti prije koda (2026-09-16)
- Što se dogodilo: test je očekivao 38, a točan zbroj bio je 33; kod je bio ispravan.
- Pravilo ubuduće: očekivane vrijednosti u testu pišu se s kratkim računom u komentaru (npr. "HR 20 + 3, SI 10"), da se greška u testu odmah vidi.

### L-025 — Skriptirana izmjena koja ništa ne pronađe mora pasti (2026-09-16)
- Što se dogodilo: formatter je prelomio kod, pa moja zamjena teksta nije ništa promijenila, a test je i dalje padao iz "neobjašnjivog" razloga.
- Pravilo ubuduće: svaka automatska zamjena ima provjeru da je tekst pronađen (`assert old in s`). Testovi se ne oslanjaju na privatne atribute kad postoji javni parametar (ovdje `limiter=`).

### L-026 — Dvostruko okretanje smjera (2026-09-16)
- Što se dogodilo: kod obrnutog toka luk se gradio od odredišta prema izvoru i zatim još jednom okretao, pa bi svaka strelica toka "unatrag" pokazivala krivi smjer. Na karti bi to izgledalo uvjerljivo i nitko ne bi posumnjao.
- Kako je uhvaćeno: test provjerava da strelica počinje u zemlji koja šalje, i da obrnuti luk ima iste točke obrnutim redom.
- Pravilo ubuduće: smjer se primjenjuje na jednom mjestu. Za sve što pokazuje smjer postoji test koji provjerava početnu i završnu točku, a ne samo broj.

### L-028 — `StrEnum` je i `str` (2026-09-16)
- Što se dogodilo: `isinstance(status, str)` bio je istinit i za ispravno prepoznat `Status`, pa bi svaki cjevovod s poznatim statusom bio odbačen kao "nepoznat".
- Pravilo ubuduće: funkcija koja vraća "prepoznato ili sirovi tekst" vraća par `(vrijednost, neprepoznato)`, a ne jednu vrijednost čiji se tip provjerava. Namjerno vraćena greška potvrdila je da je test hvata.

### L-029 — Jedan neispravan zapis ne smije srušiti preuzimanje (2026-09-16)
- Što se dogodilo: trasa s jednom točkom rušila je cijelo preuzimanje EMODneta unutar biblioteke shapely.
- Pravilo ubuduće: podaci izvana prvo se provjeravaju vlastitim kodom (granice iz koordinata); neispravni zapisi broje se i preskaču, a greška se diže samo kad je cijeli skup sumnjiv (prazan, zamijenjene osi).

### L-030 — Provjera koja ništa ne provjerava (2026-09-16)
- Što se dogodilo: e2e korak `if (vidljivo) expect(vidljivo)` prolazi uvijek.
- Pravilo ubuduće: uvjet u testu ovisi o poznatom okruženju (npr. projekt "desktop"), nikad o samom stanju koje se provjerava.

### L-031 — Element koji sam bira svoj položaj prije ili kasnije nekoga prekrije (2026-09-17)
- Što se dogodilo: statusna traka (`bottom: 40px`) prekrivala je dno trake tokova (`bottom: 48px`); na mobitelu je traka tokova prekrivala atribuciju. L-012 je isti problem riješio samo za gumb na mobitelu, a pravilo nije primijenjeno na nove elemente.
- Uzrok: svaka komponenta nosila je vlastite apsolutne pomake; testovi su provjeravali sadržaj, ne raspored.
- Pravilo ubuduće: komponenta ne zna gdje stoji; položaj određuje jedan spremnik (dok na računalu, stupac na mobitelu). `e2e/layout.spec.ts` provjerava sve parove plutajućih elemenata; svaki novi plutajući element dodaje se u njegov popis.

### L-032 — Nalaz sa snimke zaslona izmjeriti prije nego što se prijavi (2026-09-17)
- Što se dogodilo: u pregledu sam prijavio da detalji prekrivaju gumbe za zumiranje. Mjerenje okvira pokazalo je da presjeka nema; "prekrivanje" je bila linija granice iz testnih podataka.
- Pravilo ubuduće: snimka otkriva sumnju, a potvrđuje je mjerenje (`boundingBox`) ili uvećani isječak. U izvještaj ide samo potvrđeno (nastavak L-014).

### L-033 — Okvir sadržaja nije okvir onoga što se vidi (2026-09-17)
- Što se dogodilo: test je javio da legenda prekriva atribuciju i nakon popravka, jer je mjerio `<details>` unutar okvira koji kliže, a ne sam okvir.
- Pravilo ubuduće: u provjerama rasporeda mjeri se element koji reže sadržaj (`overflow`), ne njegov sadržaj.

### L-034 — Automatika se projektira i za prvi dan, ne samo za uhodano stanje (2026-09-17)
- Što se dogodilo: svi zakazani poslovi pretpostavljali su postavljene tajne; u novom repozitoriju `live-hourly` bi padao svaki sat do dolaska ENTSO-E tokena (do 3 radna dana), a deploy bi bio crven do postavljanja Cloudflarea.
- Pravilo ubuduće: raspored je izričit prekidač koji se uključuje nakon prvog uspješnog ručnog pokretanja; ručno pokretanje nikad nije ograničeno i bez postavki glasno pada. Upute za postavljanje provjeravaju se "na suho" redom kojim ih korisnik izvodi: što je crveno nakon svakog koraka?

### L-035 — Isto pravilo napisano dvaput se razilazi (2026-09-17)
- Što se dogodilo: uvođenjem klase „< 60 kV" ispravio sam `voltageClass()` u TypeScriptu, ali ne i `voltageClassExpr`, isto pravilo pisano kao MapLibre izraz. Karta je 20 kV vod bojala i filtrirala kao 60–109 kV. Testovi su prolazili; otkrio je tek e2e u kojem filtar nije sakrio ono što je trebao.
- Uzrok: dvije izvedbe istog pravila bez ijedne provjere da daju isti odgovor.
- Pravilo ubuduće: kad pravilo mora postojati dvaput (jednom kao kod, jednom kao izraz za kartu), postoji test koji izraz stvarno **izvrši** (`expression.createExpression`) i usporedi s funkcijom na graničnim vrijednostima. Namjerno vraćena stara verzija potvrdila je da test pada.

### L-036 — „Ne dohvaća se" treba izmjeriti, ne pretpostaviti (2026-09-17)
- Što se dogodilo: napisao sam da MapLibre ne dohvaća pločice izvora bez vidljivog sloja, pa distribucijski arhiv može stajati deklariran. E2e koji broji mrežne zahtjeve pokazao je jedan zahtjev za `distribution.pmtiles` i prije nego što je sloj uključen: MapLibre čita zaglavlje arhiva čim izvor postoji.
- Pravilo ubuduće: obećanje o performansama je tvrdnja o ponašanju, pa ima test koji ga mjeri. Izvor se sada deklarira tek kad se sloj crta, a e2e broji zahtjeve.

### L-037 — Test ne smije ovisiti o smjeru koji se mijenja po satu (2026-09-17)
- Što se dogodilo: test rasporeda čekao je redak „Slovenija → Hrvatska". U punom pokretanju u drugo doba dana neto tok je bio obrnut, pa je redak glasio „Hrvatska → Slovenija" i test je pao.
- Pravilo ubuduće: test koji ne provjerava podatak ne smije se vezati uz njegovu vrijednost; čeka strukturu (tablicu), a test koji podatak stvarno provjerava sam fiksira sat (nastavak L-030).

### L-038 — Ključ prekidača i ključ datoteke nisu isti pojam (2026-09-17)
- Što se dogodilo: `LAYER_KEYS` je istovremeno bio popis prekidača na karti i popis datoteka za preuzimanje. Distribucija ima jedan prekidač, a dvije datoteke, pa se popis raspao.
- Pravilo ubuduće: dva pojma koja su slučajno bila isti popis razdvajaju se čim se prvi put raziđu (`LAYER_KEYS`, `DEFAULT_LAYER_KEYS`, `DOWNLOAD_KEYS`). Isto vrijedi za `INTERACTIVE_LAYERS`: vrijednost je ime sloja u pločici, a ne ime prekidača.

### L-039 — Ono što raste mora se mjeriti, ne procijeniti jednom (2026-09-18)
- Što se dogodilo: donje trake i legenda odmicale su se od MapLibreove atribucije za fiksnih 40 px. Dodavanjem šestog izvora podataka atribucija se prelomila u dva reda i prekrila statusnu traku i mjerilo na užem prozoru.
- Uzrok: fiksna brojka za visinu elementa koji po prirodi raste sa svakim novim izvorom.
- Pravilo ubuduće: visina takvog elementa se mjeri (`ResizeObserver`) i objavljuje kao CSS varijabla (`--map-chrome`), a ostalo se odmiče od nje. Fiksni razmak smije ostati samo prema nečemu čija je visina stvarno stalna.

### L-040 — Prazna datoteka je ispravan sadržaj, ako je shema uz nju (2026-09-18)
- Što se dogodilo: za podatkovne centre ne postoji otvorena baza za regiju. Napast je bila „popuniti" popis poznatim imenima iz sjećanja.
- Pravilo ubuduće: ako podatak nema izvor, ne upisuje se. `overrides/datacenters.yaml` ide u repozitorij prazan, sa shemom i pravilima u komentaru, a validacija odbija zapis bez https poveznice na izvor i procijenjenu snagu. Test provjerava da je datoteka u repozitoriju i dalje prazna.

### L-041 — Keširana međudatoteka mora nositi i pravila po kojima je nastala (2026-09-18)
- Što se dogodilo: predfiltar je keširao datoteke po imenu `<zemlja>-<md5 izvora>`. Proširenje popisa ključeva (dodan `telecom`) ne bi promijenilo ime, pa bi build tiho koristio staru datoteku i podatkovni centri se nikad ne bi pojavili.
- Pravilo ubuduće: ime keširane datoteke sadrži sve što određuje njezin sadržaj — ovdje i kratki hash popisa ključeva.

### L-042 — Kad jedan filtar ne može obuhvatiti dvije stvari, dva prolaza su rješenje, a ne kompromis (2026-09-18)
- Što se dogodilo: punionice traže `amenity=charging_station`, a `amenity` je jedan od najčešćih ključeva u OSM-u. Filtriranje po ključu učinilo bi predfiltar besmislenim (Italija ~2 GB), a pyosmium filtri se lančaju kao I, pa se „power ILI amenity=charging_station" ne može izraziti u jednom prolazu.
- Pravilo ubuduće: umjesto širenja jednog filtra do besmisla, uvodi se **popis prolaza**, svaki sa svojim izborom i svojom izlaznom datotekom. Cijena je čitanje izvora jednom više, dobitak je da svaka datoteka ostaje onoliko mala koliko treba biti. `SourceFilter` odbija prolaz koji istovremeno bira po ključu i po paru, da razlika ostane jasna.


### L-043 — Animacija koja crta svaki kadar izgladnjuje „idle" (2026-09-19)
- Što se dogodilo: animacija tokova mijenjala je `line-dasharray` svaki kadar. MapLibre zato nikad nije javio `idle`, a „spremno" na karti (koje čeka `idle` nakon novog stila) nije stiglo: svi e2e testovi s uključenim slojem uživo pali su na čekanju karte.
- Uzrok: dva mehanizma dijelila su isti signal (`idle`) s oprečnim potrebama — jedan ga čeka, drugi ga stalno odgađa.
- Pravilo ubuduće: petlja koja crta bez kraja mora znati kad se karta smiruje i **pričekati** (`settledRef`: false nakon `setStyle`, true na prvi `idle`). Svaki test koji čeka „spremno" uz uključenu animaciju sada to i dokazuje.

### L-044 — Vite obrađuje `href` svake `<link>` oznake u index.html (2026-09-19)
- Što se dogodilo: `hreflang` poveznice `<link rel="alternate" href="/">` srušile su build s `EISDIR`: Vite svaki `<link href>` smatra datotekom koju treba uvrstiti u bundle, a `/` je mapa.
- Pravilo ubuduće: `<link>` koji pokazuje na stranicu, a ne na datoteku (alternate, canonical), dobiva `vite-ignore`. Test e2e za SEO gradi cijeli `dist`, pa bi se ponavljanje uhvatilo prije objave.

### L-045 — Pozadinski poslužitelj + `reuseExistingServer` = testovi na starom buildu (2026-09-19)
- Što se dogodilo: e2e pokrenut u pozadini ostavio je `vite preview` živim. Sljedeći `playwright test` ga je (po `reuseExistingServer`) ponovno iskoristio i testirao **stari** build: popravak rasporeda na mobitelu izgledao je kao da ne radi.
- Pravilo ubuduće: prije lokalnog e2e provjeriti da na portu ne visi stari poslužitelj (`pkill -f "vite preview"`), a u CI-ju `reuseExistingServer` ostaje isključen. Test koji „ne vidi" promjenu prvo je pitanje: koji build gleda?

### L-046 — `getAttribute("open")` na otvorenom `<details>` je `""`, dakle „false" (2026-09-19)
- Što se dogodilo: e2e test za legendu provjeravao je `if (!(await legend.getAttribute("open"))) click(summary)`. Na otvorenoj legendi atribut je prazan string → uvjet istinit → klik ju je **zatvorio**, pa je test pao s „hidden". U `cities.spec.ts` isti kod je radio samo zato što je legenda ondje bila kompaktna (zatvorena).
- Uzrok: boolean HTML atribut se čita kao string; prisutnost, ne vrijednost, nosi značenje.
- Pravilo ubuduće: stanje boolean atributa pitati element (`el.open`, `el.checked`, `el.disabled`) ili `hasAttribute`, nikad kroz istinitost `getAttribute`. Oba testa sad koriste `evaluate((el) => el.open)`.

### L-047 — Kad treći opcionalni arhiv stigne, dva boolean argumenta postaju zapis (2026-09-19)
- Što se dogodilo: `dataSources(tiles, live, showDistribution, showChargers)` i `LayerOptions.showDistribution/showChargers` — s trećim opt-in arhivom (crpilišta) svaki poziv bi dobio još jedan pozicijski boolean i još jedno mjesto gdje se odluka „prekidač uključen I arhiv objavljen" ponavlja.
- Pravilo ubuduće: čim se isti oblik odluke ponovi treći put, ona dobiva ime i jedno mjesto: `OptIn = Record<OptInArchive, boolean>` i `optedIn(tiles, layers)`; izvori i slojevi je čitaju iz istog zapisa. Dodavanje sljedećeg arhiva je jedan unos u `OPT_IN_ARCHIVES`, ne još jedan parametar.

### L-048 — Skriven tekst u gumbu ruši `getByText(...).click()`, ne gumb (2026-09-19)
- Što se dogodilo: donja traka na mobitelu dobila je gumbe samo s ikonom (tekst `display: none` ispod 720 px). Tri e2e testa klikala su `getByText("Preuzmi bazu", { exact: true })` — to nađe **unutarnji span**, koji je sad skriven, pa klik pada iako je gumb vidljiv i radi. Isto s dva datuma (dugi/kratki) u jednoj pilulici: `getByText(/^Podaci od /)` nađe dva elementa i puca na strict mode.
- Pravilo ubuduće: u testu se klika **kontrola** (`locator("summary", { hasText })`, `getByRole`), ne tekst u njoj; element koji ima više prikaza istog sadržaja dobiva `data-*` oznaku i test cilja nju. Tekst je sadržaj, ne selektor.

### L-049 — Zip i `.gitignore` odbacili su izvorni kod: uzorak `data/` bez sidra (2026-09-19)
- Što se dogodilo: završna provjera iz **raspakiranog zipa u čistom direktoriju** pokazala je da `web/src/data/` (kod koji učitava podatke) uopće nije u arhivi — isključenje `*/data/*` mišljeno za `pipeline/data` pogodilo je i njega. Gore: isti uzorak `data/` stajao je i u `.gitignore`, pa bi i GitHub push tiho izostavio taj direktorij i CI bi pao na prvom buildu. Svi prethodni zipovi imali su istu rupu, a nitko je nije vidio jer su sve provjere išle nad radnom kopijom, ne nad artefaktom.
- Uzrok: uzorci bez sidra (`data/`, `*/data/*`) hvataju svaki direktorij tog imena; i ime „data" je za kod jednako prirodno kao za podatke.
- Pravilo ubuduće: (1) uzorci u `.gitignore` i pri pakiranju su **usidreni** (`/pipeline/data/`, `energetska-karta/web/e2e/.data/*`); (2) `tests/test_repo_rules.py` pita sam git (`git check-ignore`) jesu li izvorni direktoriji ignorirani; (3) svaka isporuka se provjerava **iz artefakta**: raspakirati, svježi `venv`/`npm ci`, sve provjere i produkcijski build — ne iz radne kopije.

### L-050 — Polje izvora može proturječiti nazivu (2026-11-08)
- Što se dogodilo: HEP-ov redak „TS 110/35 kV BJELOVAR 1" ima prijenosni omjer „35/10(20) kV". Razina napona
  iz polja omjera svrstala bi TS 110 kV među TS 35 kV, i analitika po razini bila bi kriva bez ikakve greške.
- Uzrok: pretpostavka da su dva polja istog zapisa usklađena.
- Pravilo ubuduće: kad dva polja kažu isto, kod bira izvor s razlogom (ovdje naziv, koji HEP koristi i u
  službenim PDF-ovima) i test sadrži baš taj stvarni proturječni primjer.

### L-051 — Regex za čišćenje imena testira se na svakom obliku iz izvora (2026-11-08)
- Što se dogodilo: uzorak za vodeći kod („4TS26 ") s opcionalnom znamenkom i razmakom pojeo je „RP 35 " iz
  „RP 35 KV GTE CIGLENA", pa je kratko ime postalo „KV GTE CIGLENA". Uhvatio ga je parametrizirani test sa
  stvarnim imenima.
- Pravilo ubuduće: uzorci su što uži (znamenka obavezna, bez razmaka unutar koda), a test nabraja po jedan
  stvarni primjer za svaki oblik imena koji izvor koristi.

### L-052 — Intl stavlja neprelomivi razmak prije „%" (2026-11-08)
- Što se dogodilo: test HTML-a tražio je „1 (100 %)" s običnim razmakom; hrvatski `Intl.NumberFormat` piše
  neprelomivi razmak, pa je test pao iako je ispis bio ispravan.
- Pravilo ubuduće: test koji provjerava formatirane brojke koristi isti formatter ili `\s` u regexu, nikad
  doslovni razmak iz glave.

### L-053 — Lokalna provjera bez node_modules nije CI (2026-11-08)
- Što se dogodilo: sandbox nije imao mrežu za npm/pip. Logika i tipovi provjereni su lokalnim okvirom
  (transpilacija globalnim TypeScriptom, tipske zamjene za zod/React, vitest API na `node:test`, zamjene za
  httpx/boto3/osmium u Pythonu), ali ESLint, stvarni zod, e2e i snimke nisu pokrenuti.
- Pravilo ubuduće: izvještaj uvijek razdvaja što je provjereno lokalno od onoga što čeka CI; promjene
  sučelja (karta, React) rade se tek uz build, e2e i snimke (L-011). Zamjene nikad ne ulaze u repozitorij.

### L-054 — Datum builda nije datum promjene stranice (2026-11-08)
- Što se dogodilo: sitemap je svim stranicama svaki tjedan davao datum builda kao `lastmod`, pa bi ga
  tražilice prestale uzimati u obzir.
- Pravilo ubuduće: datum promjene izvodi se iz sadržaja (hash), a ne iz trenutka izvođenja; prethodno stanje
  čita se s objavljene stranice (isti princip kao L-015).

### L-055 — Mock koji odgovara za fiksni datum, a kod pita za danas (2026-11-08)
- Što se dogodilo: `test_cli_gas_fetch_and_publish` prolazio je 19. 9., a od kraja rujna pada: CLI traži
  zadnje plinske dane od `datetime.now()`, a mock je vraćao dane računate od fiksnog `NOW`. Izvan prozora,
  odbačeni su i dokument je odbijen kao zastario. CI bi bio crven bez ijedne promjene koda.
- Pravilo ubuduće: mock odgovara na ono što zahtjev traži (raspon iz parametara), a test koji ide kroz CLI s
  pravim satom ne smije ovisiti o fiksnom datumu. Provjera „iz artefakta" pokreće i stare testove (L-049).

### L-056 — Lokalni okvir je prevodio i neispravan kod (2026-11-08)
- Što se dogodilo: komentar je progutao zagradu u testu (`toContain("…" // …);`), a lokalni okvir je test ipak
  pokrenuo: `ts.transpileModule` vraća izlaz i kad ima sintaksnih grešaka. Uhvatio ga je tek Prettier.
- Pravilo ubuduće: okvir traži `reportDiagnostics` i pada na svakoj sintaksnoj grešci; Prettier i `tsc` se
  pokreću nakon svake izmjene, ne samo na kraju. Očekivane brojke u testu računaju se istim formatterom kao
  kod (`power()` zaokružuje od 10 MW na cijeli MW — nastavak L-024).


### L-057 — Prototip efekata otišao izvan odobrenog dizajna (2026-11-15)
- Što se dogodilo: prototip „Energetska karta u pokretu” imao je crnu pozadinu, mono etikete VELIKIM slovima,
  ukrasna iskakanja i sjaj, ručno ucrtanu kartu i žute tokove. Korisnik: „karta mi malo bježi od dizajna”.
- Uzrok: prototip je rađen kao samostalna stranica po općim smjernicama, a „Dizajn sustav” iz `tasks/todo.md`
  (srednji tonovi, Plex bez mono i velikih slova, miču se samo tokovi, boje uvoza i izvoza) nije pročitan prije
  rada; od tokena je preuzet samo dio.
- Pravilo ubuduće: prije svakog vizualnog rada, i prototipa, pročitati „Dizajn sustav” i `tokens.css`/`palette.ts`
  i držati ih se. Efekti se prikazuju u pravoj karti sa stvarnim podacima; izmišljeni podaci samo uz jasnu oznaku
  i samo kad pravi ne postoje.

### L-058 — Inženjerski pregled Faza 18–19: dodatni podaci ne smiju rušiti glavne (2026-11-15)
- Što se dogodilo: pregled je našao tri greške u vlastitom kodu: (1) jedna neuspjela ENTSO-E proizvodnja
  (nakon ponovnih pokušaja) srušila bi cijelo satno objavljivanje tokova i cijena; (2) dok s trakom uživo,
  karticom mješavine i vremeplovom nije imao gornju granicu, pa bi na nižim ekranima izrastao iznad karte, a
  na mobitelu je pojeo kartu; (3) polje „kW” nije se dalo isprazniti pri tipkanju.
- Uzrok: nova polja dodana su uz postojeći tok bez pitanja „što ako baš ovo padne / naraste”.
- Pravilo ubuduće: svaki dodatni izvor u postojećem poslu hvata vlastite greške i bilježi ih u `missing` i log,
  a glavni podaci se objavljuju; svaki novi blok u plutajućem sučelju provjerava najveću visinu dok svi blokovi
  stoje zajedno; kontrolirana polja za brojeve drže tekst, a računaju iz zadnje valjane vrijednosti.

### L-059 — Pregled mora pokazati ono što pokazuje prava stvar (2026-11-15)
- What happened: simulacija uvoda (video) prikazala je samo Hrvatsku jer su offline bili dostupni samo hrvatski
  obrisi; korisnik je zaključio da uvod ne pokazuje regiju, iako prava karta završava na cijeloj regiji.
- Root cause: natpis u videu rekao je da su podloga i trase shematske, ali ne i da nedostaje cijela regija;
  pregled je izostavio upravo ono po čemu se proizvod zove („Hrvatske i regije”).
- Rule going forward: kad pregled ne može prikazati dio prave stvari, to se kaže izričito, uz poruku i u samom
  pregledu, a za vizualnu ocjenu predlaže se pravi preview (grana + PR → Cloudflare preview).

### L-060 — CSP je u produkciji blokirao stil svih statičnih stranica (2026-11-15)
- What happened: `_headers` šalje `style-src 'self'`, a svaka statična stranica ima samo ugrađeni `<style>`.
  Pregled podagentom (Faza 31) to je našao; nijedan test nije, jer `vite preview` u e2e ne primjenjuje `_headers`.
- Root cause: politika i stranice su se mijenjale odvojeno, bez testa koji ih spaja.
- Rule going forward: svaki ugrađeni stil ili skripta ide kroz jedan modul, a test renderira stvarne stranice i
  provjerava ih prema CSP-u (hash). Ono što e2e ne vidi (zaglavlja, CDN) provjerava se jediničnim testom.

### L-061 — „vidljivo” nije „može se kliknuti” (2026-11-15)
- What happened: izbornici za preuzimanje i dijeljenje unutar donjeg spremnika (overflow) bili su odrezani;
  e2e `toBeVisible()` prolazi i za odrezan element.
- Root cause: apsolutno pozicionirani izbornik unutar spremnika koji klizi; provjera samo vidljivosti.
- Rule going forward: plutajući izbornici idu u gornji sloj (Popover API); provjera rasporeda koristi
  `elementFromPoint` na sredini ciljanog elementa, ne samo vidljivost.


### L-062 — Dvije datoteke koje se razlikuju samo veličinom slova (2026-11-15)
- What happened: na Windowsu se stranica nije podigla: `import { Intro } from "./Intro"` dobio je `intro.ts`
  umjesto `Intro.tsx` („does not provide an export named 'Intro'”). Na Linuxu (CI) radi, pa nitko nije vidio.
- Root cause: `src/app/intro.ts` i `src/app/Intro.tsx` u istoj mapi; Windows i macOS ne razlikuju velika i mala slova.
- Rule going forward: imena modula u istoj mapi razlikuju se i bez obzira na veličinu slova (logika je sada
  `introMode.ts`). Vite dev poslužitelj treba ponovno pokrenuti nakon takvog preimenovanja.

### L-063 — Preglednik ne smije uvoziti iz alata za build (2026-11-15)
- What happened: `src/data/weather.ts` uvozio je `WEATHER_ORIGINS` iz `vite/securityHeaders.ts`; otkad taj modul
  pri učitavanju računa hash (`node:crypto`, Faza 31), stranica u pregledniku pada prije prvog prikaza.
- Root cause: zajednička konstanta živjela je u Node modulu; jedinični testovi rade u Nodeu pa to ne vide.
- Rule going forward: ovisnost ide samo u smjeru build → `src/`. Zajedničke konstante žive u `src/` u modulu bez
  uvoza (`src/data/weatherOrigins.ts`). Nakon promjene u `vite/` stranicu treba stvarno otvoriti u pregledniku.

### L-064 — Čitač pisan prema opisu, ne prema datoteci (2026-11-15)
- What happened: prvi pravi `osm-build` pao je na sloju gradova: 7. izdanje GCoM-a počinje listovima `README` i
  `df*_METADATA`, podaci su u listovima „1”, „2”, „2D_1”, sektori i energenti su zbirni
  (`aggregated_sector`: „Transportation”, „Non-ETS”), a grad s više planova ima više baznih inventara.
- Root cause: `cities/read.py` i fixture pisani su prema znanstvenom radu o podacima, bez stvarne datoteke.
- Rule going forward: list se bira po prefiksu imena **i** zaglavlju, nikad po položaju. Čitač vanjskog
  izvora nije gotov dok jednom ne prođe na stvarnoj datoteci; test nosi imena listova i stupaca prepisana
  iz nje (`test_seventh_release_layout_is_read`).

### L-065 — Provjere koje nikad nisu pokrenute zajedno (2026-11-15)
- What happened: prvi `web` na GitHubu pao je na `tsc` (7 grešaka); iza toga su čekale 24 lint primjedbe i 16
  testova koji su stavke tražili u izborniku prije nego što ga otvore (Popover API iz Faze 31; jsdom ga nema).
- Root cause: `npm run check` staje na prvoj grešci, a nakon Faze 31 nije pokrenut do kraja ni jednom.
- Rule going forward: faza nije gotova dok `npm run check` ne prođe cijeli. Testovi izbornik prvo otvore;
  jsdom dobiva Popover API iz `src/test/popover.ts`. Automatski `eslint --fix` se pregleda u diffu (zamjena
  `a && a.b !== null` u `a?.b !== null` mijenja značenje).

### L-066 — Traka viša od svog okvira (2026-11-16)
- What happened: otkad traka „Tokovi i cijene” nosi karticu sastava struje, na desktopu je ulazila pod panel s
  detaljima, a njezin donji dio ležao je skriven ispod retka s izvorima i, na mobitelu, ispod gumba „Filtri i
  pregled”. e2e `layout.spec.ts` je to uhvatio; e2e nije pokrenut nakon te promjene.
- Root cause: dock je bio jedini okvir koji se pomiče, pa je traka unutra bila viša od onoga što se vidi; širina
  docka nije računala stupac s detaljima.
- Rule going forward: traka se pomiče unutar vlastitog okvira (`.liveSlot > *`), a redak sa stanjem podataka
  ostaje vidljiv; dock završava prije stupca s detaljima (od 1200 px). e2e ima 45 minuta i sprema izvještaj i
  kad istekne; testni podaci su artefakt `e2e-data`, pa se e2e može vrtjeti i na Windowsu
  (`PW_CHROMIUM_PATH`, `--workers=1`).

### L-067 — „Provjereno na živom API-ju” koje nije bilo (2026-11-16)
- What happened: prvi `gas-daily` nije dobio nijednu vrijednost. Upit `operationalData` filtrirao je po polju
  `id` iz popisa točaka („5HR-TSO-0001PRD-00197entry”), a ENTSOG na to odgovara 404; prihvaća operator + točku +
  smjer („HR-TSO-0001PRD-00197entry”). Testni stand-in je odgovarao upravo na krivi oblik.
- Root cause: stand-in je pisan iz iste pretpostavke kao i kod, pa ju je potvrđivao umjesto provjeravao.
- Rule going forward: oznaka se slaže iz stabilnih polja (`entsog.point_direction_of`), u oba modula. Uz to:
  `pipeline` provjere su `ruff check .`, `ruff format --check .`, `mypy src tests` i `pytest`, sve četiri prije
  pusha (mypy samo nad `src` propustio je šest grešaka u testovima); `%` u `help=` teksta argparsea piše se `%%`.

### L-068 — Jedna kriva koordinata rasteže cijelu kartu (2026-11-16)
- What happened: nakon prve objave svih zemalja karta se otvarala nad istočnim Sredozemljem. Dva grada u 7.
  izdanju GCoM-a (Istrana, Csongrád) imaju zamijenjenu širinu i dužinu, pa su završila u Jemenu i Iranu, a
  granice pločica (`current.json` → `tiles.grid.bounds`), po kojima se karta prvi put namješta, protegnule su se do tamo.
- Root cause: izvor koji sam navodi zemlju uzet je za riječ; lokacija nije provjerena prema toj zemlji.
- Rule going forward: točka iz izvora koji navodi zemlju provjerava se prema granicama te zemlje
  (`CountryIndex.is_in_or_near`). Zamijenjene koordinate koje padaju u navedenu zemlju se ispravljaju i broje,
  ostalo se izostavlja i broji. Nakon svake objave pogledati i `tiles.*.bounds`, ne samo brojeve objekata.

### L-069 — Novo izdanje izvora mijenja nazive bez najave (2026-11-16)
- What happened: GEM tablica iz rujna 2026. prošla je provjeru, ali bi sve plinske elektrane postale naftne, a
  sve sunčane „ostalo”: stupac „Fuel” sada je „Fuel (combustion only)”, a vrsta „solar” je „utility-scale solar”.
- Root cause: neobavezan stupac koji nedostaje i nepoznata vrsta padaju na zadanu vrijednost bez upozorenja.
- Rule going forward: prije prve objave novog izdanja izvora pogledati zbroj po tehnologiji za jednu poznatu
  zemlju (Hrvatska: hidro ~1,5 GW, plin ~1,1 GW, vjetar ~1,1 GW). Otvoreno: nepoznata vrsta i prazan stupac goriva
  trebaju brojač u statistici builda, da se ovo vidi i bez ručne provjere.

### L-070 — Granica domaćina koju testovi ne poznaju (2026-11-16)
- What happened: nakon spajanja s GEM-om objava je pala: „Pages only supports up to 20,000 files”. Stranica je
  imala 20 251 datoteku, od toga 14 212 za stranice pojedinih objekata (HTML i Markdown, na dva jezika).
- Root cause: broj stranica raste s podacima, a ograničenje Cloudflare Pagesa nije bilo nigdje u kodu.
- Rule going forward: stranica jednog objekta nema Markdown blizanca (ima JSON u API-ju); `prerender` odbija
  build koji bi prešao `PAGES_FILE_LIMIT` i kaže brojke. Novo ograničenje domaćina upisuje se kao provjera u buildu.

### L-071 — Promjena vidljivog teksta bez pokretanja e2e testova koji ga čitaju (2026-11-16)
- What happened: pri preimenovanju u GridAtlas naslovu početne stranice dodan je opis („GridAtlas: Regionalna
  energetska karta”). Jedinični testovi su ažurirani i prošli, ali `e2e/seo.spec.ts` je i dalje očekivao samo
  ime, pa je objava dvaju commitova (ime, semafor) pala na e2e i stranica nije objavljena.
- Root cause: lokalno je pokrenut samo `npm run check` (bez e2e), a tekst je promijenjen nakon automatske
  zamjene koja je e2e datoteke već „popravila” na staru vrijednost.
- Rule going forward: nakon promjene bilo kojeg vidljivog teksta pretraži `e2e/` za stari i novi tekst i pokreni
  pogođene e2e datoteke lokalno prije slanja; „check prolazi” ne znači da prolazi i e2e.

### L-072 — Uzastopna slanja prekidaju objavu, a korisniku je rečeno da je stvar objavljena (2026-11-16)
- What happened: nakon slanja sunčanog potencijala (c780002) poslana su još dva commita u dvadesetak minuta.
  Svako slanje prekida testove prethodnoga (ista grupa u `web.yml`), pa su objave c780002 i b89abf0 otkazane.
  Korisniku je javljeno da će sloj „proraditi s objavom koja se vrti”; nije ga našao na stranici.
- Root cause: novo slanje je krenulo bez provjere je li prethodna objava završila; izvještaj je pisan po
  očekivanju, ne po provjeri žive stranice.
- Rule going forward: dok traje objava nečega što je korisniku najavljeno, sljedeće izmjene se skupljaju lokalno
  i šalju tek kad objava završi. „Objavljeno” se javlja tek nakon provjere na živoj stranici (sadržaj paketa ili
  stranice), a do tada se kaže „poslano, objava traje”.


### L-073 — Test koji prolazi samo u mojoj vremenskoj zoni (2026-11-17)
- What happened: test kartice punionice očekivao je „u satu od 09:00”. Lokalno (Europe/Zagreb) je prošao, na
  GitHubu (UTC) pao jer komponenta ispisuje „08:00”; objava `fe28577` nije prošla i stranica je ostala na
  prethodnoj verziji dok to nisam primijetio.
- Root cause: komponenta ispravno prikazuje sat u zoni čitatelja, a test je imao upisan sat moje zone. Prije
  slanja pokrenuo sam testove samo u svojoj zoni.
- Rule going forward: test koji provjerava ispisano vrijeme očekivanu vrijednost računa istim formatiranjem
  (ili zadaje zonu), nikad je ne upisuje ručno. Novi test s datumom ili satom prije slanja pokrenuti i s
  `TZ=UTC`, jer tako radi CI.

### L-074 — Novi zahtjev pri učitavanju stranice poslan bez e2e testa „bez grešaka u konzoli” (2026-11-17)
- What happened: pratitelj ciljeva 2030 je pri svakom otvaranju karte tražio `eurostat/renewables.json`. U
  testnim podacima te datoteke nema, preglednik je 404 upisao u konzolu i `map.spec.ts` („loads real tiles …
  without errors”) je pao na GitHubu; objava `c91182a` nije prošla. Lokalno sam prije slanja pokrenuo samo
  jedinične testove i e2e za dijelove koje sam smatrao pogođenima.
- Root cause: novi mrežni zahtjev pri učitavanju dira svaki e2e test koji gleda konzolu, a ne samo testove
  te značajke. Uz to je zahtjev bio nepotreban: podatak treba tek onome tko otvori karticu.
- Rule going forward: što god se učitava pri otvaranju stranice (novi `useAsync` bez uvjeta na sloj ili
  radnju) prije slanja prolazi i `e2e/map.spec.ts`. Podatak koji treba samo otvorenoj kartici ili izborniku
  traži se pri otvaranju, ne pri učitavanju.

### L-075 — httpx zamjenjuje upit iz adrese kad dobije `params` (2026-11-17)
- What happened: izviđanje AGSI-ja je za svaki skup podataka dobilo prazan odgovor. Adresa iz AGSI-jeva popisa
  već nosi upit (`?country=HR&company=…`), a `client.get(url, params={"size": 1})` ga je zamijenio, pa je
  otišao zahtjev samo sa `size=1`. Lažni poslužitelj u testu nije provjeravao da je upit stigao.
- Root cause: pretpostavio sam da se `params` dodaju postojećem upitu; httpx ga zamjenjuje.
- Rule going forward: adresi koja već ima upit parametri se dodaju s `httpx.URL(url).copy_merge_params(...)`.
  Lažni poslužitelj u testu odbija zahtjev kojem nedostaje parametar koji stvarni poslužitelj treba.

### L-076 — Dva ispravka naslijepo umjesto čitanja filtra (2026-11-17)
- What happened: natpis „(planirano proširenje)” kod Krškog nije se vidio na karti. Dvaput sam ga „ispravio”
  pretpostavljajući sudar natpisa (pomak, pa vlastiti sloj koji se uvijek crta) i oba puta objavio bez
  učinka. Pravi uzrok: sloj natpisa koristi `plantFilter(state, true)`, to jest samo elektrane u pogonu, a
  proširenje to nikad nije.
- Root cause: nisam pročitao filtar sloja koji sam mijenjao, a lokalno natpise nisam mogao vidjeti (bez
  MapTiler ključa nema fontova), pa sam teoriju provjeravao tek na živoj stranici.
- Rule going forward: kad se nešto na karti ne crta, prvo pročitati filtar i `minzoom` tog sloja i potvrditi
  da objekt uopće ulazi u sloj; tek onda tražiti uzrok u prikazu. Ono što se lokalno ne može vidjeti pokriti
  testom stila koji provjerava filtar, prije slanja.

### L-077 — Lokalno `mypy src`, a CI vrti `mypy src tests`; pad provjere pipelinea nisam ni pogledao (2026-11-17)
- What happened: novi test `test_eurostat_households.py` imao je tipske greške. Lokalno sam vrtio
  `mypy --strict src`, pa ih nisam vidio; CI vrti `mypy src tests` i provjera `pipeline` je pala na dva
  uzastopna slanja (`9475be6`, `f1a1fea`). Nakon slanja sam pratio samo workflow `web`, pa sam pad primijetio
  tek slučajno u popisu pokretanja. Objava weba je prošla jer ne ovisi o toj provjeri.
- Root cause: lokalna naredba nije ista kao u CI-ju, a „objava je prošla” sam izjednačio s „sve je prošlo”.
- Rule going forward: u pipelineu lokalno vrtjeti točno ono što vrti `.github/workflows/pipeline.yml`
  (`ruff check`, `ruff format --check`, `mypy src tests`, `pytest`). Nakon slanja koje dira `pipeline/`
  pogledati i rezultat workflowa `pipeline`, ne samo `web`.

### L-078 — Kartica je narasla preko zaslona mobitela, a lokalni e2e to nije uhvatio (2026-11-18)
- What happened: redak i napomena o ugljičnom otisku produljili su karticu semafora; u CI-ju je na mobilnom
  profilu pao test „cilj 2030. je cijeli na zaslonu” (dno na 900 px, zaslon 839 px) i objava je stala. Isti
  test je lokalno prošao jer lokalni Chrome daje drugu visinu prikaza.
- Root cause: dodavao sam tekst u karticu koja je već bila na rubu visine telefona, bez mjerenja visine;
  test je provjeravao jedno područje umjesto samog izbornika.
- Rule going forward: svaki novi sadržaj u kartici statusne trake ide ili umjesto nečega ili iza
  `<details>`; nakon dodavanja izmjeri visinu kartice na 412×839. Test provjerava da je izbornik na zaslonu
  i da se do sadržaja može doći pomicanjem unutar njega.

### L-079 — Napisao sam drugi izračun CO₂ pokraj postojećeg; i opet nisam pokrenuo cijeli pytest (2026-11-18)
- What happened: (1) za karticu semafora napisao sam `data/carbon.ts` s vlastitim faktorima i rekao korisniku
  da „dosad nemamo ništa takvo”, a `data/co2.ts` (Faza 20-1) već računa CO₂ intenzitet za karticu mješavine,
  mjesečne izvještaje i stranicu tranzicije, s drukčijim postupkom za naftu i „ostalo” (650/700 g/kWh
  umjesto izostavljanja). Isti sat mogao je imati dvije brojke. (2) Dodao sam raspored u `live-days.yml`,
  pokrenuo samo dva pytest modula, a CI je pao na `test_workflow_rules.py` (svaki raspored mora imati prekidač).
- Root cause: prije gradnje nisam pretražio kod po pojmu (co2, intensity, emisij); pri promjeni tijeka rada
  nisam pokrenuo cijeli skup testova, protivno L-077.
- Rule going forward: prije nove značajke `grep -ri` po pojmu kroz `web/src` i `pipeline/src` i reći
  korisniku što već postoji. Svaka promjena u `.github/workflows` ili `pipeline/` → cijeli `pytest -q`
  (šest poznatih Windows padova se zanemaruje), ne odabrani moduli.


### L-080 — Sliku provjeriti na najpunijem slučaju, ne na testnim podacima (2026-11-18)
- What happened: okomita slika „Izvori struje” objavljena je s rečenicom o uvozu koja dodiruje redak s izvorom. Lokalno je izgledala dobro jer testni podaci imaju četiri izvora, a stvarni dan šest redaka legende. Uz to je linija „Podaci za sat” na kartici izvora udvostručila sat koji traka uživo već ispisuje i srušila `live.spec.ts`.
- Root cause: raspored sam gledao samo na slici iz testnih podataka; test crteža provjeravao je da je tekst unutar slike, ne i da se dijelovi ne dodiruju. Liniju sam dodao bez pogleda na to gdje kartica stoji.
- Rule going forward: test crteža slike radi se na najpunijem mogućem sadržaju (najviše redaka, sve brojke, najduža rečenica) i provjerava razmak među dijelovima. Prije dodavanja teksta u karticu pogledati što već piše oko nje.

### L-081 — Promjena statične stranice traži i testove u pregledniku za tu stranicu (2026-11-18)
- What happened: dodao sam odjeljak „Česta pitanja” na Edukaciju, pokrenuo samo jedinične testove i poslao. Objava je pala jer `e2e/story.spec.ts` broji sklopive stavke na toj stranici (14, a postalo ih je 19). Stranica je ostala na prethodnoj inačici dok nisam popravio.
- Root cause: isto kao L-077/L-079, samo za web: provjerio sam ono što sam pisao, ne ono što već provjerava tu stranicu.
- Rule going forward: prije slanja izmjene statične stranice `grep` po `e2e/` za njezinu adresu i klase koje diram, i pokrenuti te specifikacije lokalno.

### L-082 — „Network is unreachable” nije bio uzrok, nego zadnja od dvije greške (2026-11-19)
- What happened: sedam buildova zaredom palo je na dohvatu s Geofabrika s porukom „[Errno 101] Network is
  unreachable”. Dijagnostički korak (`curl -4`, `curl -6`, `getent ahosts`) pokazao je da runner dobije i
  IPv4 i IPv6 adrese, da IPv4 veza bude odbijena za 0,45 s (curl exit 7), a IPv6 uopće nema puta.
- Root cause: httpx proba sve adrese i javlja grešku zadnje (IPv6, kojeg runner nema), pa je stvarni
  uzrok, odbijanje na IPv4, ostao skriven. Čekanja i ponavljanja ne pomažu kad poslužitelj odbija adresu.
- Rule going forward: kad dohvat s vanjskog izvora padne više puta zaredom, prije novog pokušaja ispisati
  što se vidi po protokolu i adresi; poruku transportne greške ne uzimati kao uzrok dok to nije potvrđeno.

### L-083 — Objava pala na Prettieru nakon izmjene teksta sedom (2026-11-25)
- What happened: rečenica o licenci dodana je u `geothermal.ts` naredbom `sed`; lokalno su prošli testovi, tipovi i lint, ali CI `npm run check` pao je na `prettier --check` (predugi red), pa se objava nije dogodila.
- Root cause: prije pusha nisam pokrenuo Prettier; lokalni `prettier --check .` uz to javlja i datoteke koje se razlikuju samo po CRLF-u, pa nije jasan signal.
- Rule going forward: prije pusha na main pokrenuti `npx prettier --check <izmijenjene datoteke>` (ili `--write` na njima), uz testove, `tsc` i lint.

### L-084 — Promjena zajedničkog pomoćnika provjerena samo u svojoj mapi (2026-11-26)
- Što se dogodilo: PR #24 (58-A) promijenio je HTML tablica u `seo/markup.ts` (`th scope="row"`); pokrenuti su samo
  testovi iz `src/seo`, a `src/share/solarCapitaCard.test.ts` koristi istu tablicu i pao je tek u CI-ju.
- Uzrok: pretpostavka da pomoćnik iz `seo/` koriste samo stranice iz `seo/`; kartice za dijeljenje ga uvoze.
- Pravilo: nakon promjene zajedničkog pomoćnika (HTML, formatiranje, i18n) prije slanja pokrenuti cijeli vitest
  (`npx vitest run`) ili barem `grep` po svim testovima za stari izlaz, ne samo testove mape u kojoj je promjena.
  E2e se lokalno ne pokreće: promjena uloge elementa (ovdje `td` → `th scope="row"`, uloga `cell` → `rowheader`)
  traži `grep` po `e2e/` za `getByRole("cell"` i slične lokatore prije slanja.

### L-085 — Test rada bez mreže koji je prošao samo zato što je stranicu učitao dvaput (2026-11-26)
- Što se dogodilo: prvi e2e za PWA (Faza 59) učitao je stranicu još jednom dok je mreža radila, pa je SW spremio
  kod aplikacije i test je prošao; stvarni prvi posjet bez mreže dao bi praznu stranicu (kod se učitao prije SW-a).
  Isti pregled našao je i da bi verzionirana predmemorija pri novom izdanju obrisala datoteke tog izdanja.
- Uzrok: test je napisan tako da prođe, a ne prema putu korisnika; životni ciklus SW-a (instalacija, preuzimanje
  stranice, novo izdanje dok je stranica otvorena) nije prođen korak po korak.
- Pravilo: test rada bez mreže ide točno putem korisnika (jedan posjet, pa bez mreže), i prije PR-a za SW proći
  instalaciju i nadogradnju na papiru: što je u kojoj predmemoriji u svakom koraku.

### L-086 — Playwright ne može oduzeti mrežu service workeru (2026-11-26)
- Što se dogodilo: e2e i provjere previewa za PWA (Faza 59) koristili su `context.setOffline`; zahtjevi koje šalje
  sam SW i dalje su išli na mrežu, pa su testovi „bez mreže” prolazili i kad posluživanje kopija nije radilo
  (dokazano mutacijom). Ni `context.route` ni `PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS` to ne mijenjaju.
  Pravi test (Chrome preko lokalnog proxyja koji se ugasi) odmah je našao grešku koju lažni nisu: prva poruka SW-a
  stigla je prije nego što ju je itko slušao, pa obavijest bez mreže nije bilo.
- Uzrok: pretpostavka da emulacija mreže u alatu vrijedi za sve zahtjeve stranice, i provjera bez mutacije.
- Pravilo: rad bez mreže sa SW-om provjerava se pravim prekidom (proxy koji se ugasi, ili DevTools u pravom
  pregledniku); u e2e se provjerava ono što se može dokazati (što je spremljeno, i da se čita iz predmemorije), uz
  mutaciju koja pokaže da test pada kad funkcija ne radi.

### L-087 — Predložen popravak koji je lekcija L-082 već isključila (2026-11-27)
- What happened: nakon dva pada preuzimanja („Network is unreachable”) predložio sam prisilni IPv4; vlasnik je
  odobrio. Tek tada sam u `tasks/lessons.md` našao L-082: isti simptom 19. 11., a uzrok je bio odbijanje na
  IPv4. Dijagnostika na runneru 27. 11. potvrdila je da IPv4 radi s jednih runnera, a s drugih ne.
- Root cause: dijagnozu sam postavio iz poruke greške, bez pretrage lekcija i plana za isti simptom.
- Rule going forward: prije prijedloga popravka za grešku vanjskog izvora pretražiti `tasks/lessons.md` i
  `tasks/todo.md` po poruci greške i imenu izvora; ako lekcija postoji, prvo pokrenuti njezinu dijagnostiku.

### L-088 — mypy samo nad `src` propustio grešku u testu (2026-11-27)
- What happened: PR #37 je pao na CI-ju jer test patcha `cli.EntsoeClient`, ime koje `cli` ne izvozi; lokalno je
  mypy pokrenut samo nad `src`.
- Root cause: lokalna provjera nije bila ista kao u CI-ju (`mypy src tests`).
- Rule going forward: u pipelineu uvijek `mypy src tests` (i `ruff check src tests`), isto kao CI; objekt se
  patcha ondje gdje je definiran.

### L-089 — Cijeli skup testova nakon zadnje promjene, i radnih tokova (2026-11-27)
- What happened: PR #39 je u CI-ju pao na `test_workflow_rules` (novi zakazani `capacity-monthly.yml` nije bio upisan
  u `EXPECTED`). Lokalno je cijeli pytest prošao, ali pokrenut je prije nego što je radni tok napisan.
- Root cause: provjera je pokrenuta usred posla, a ne nakon zadnje promjene; radni tokovi imaju svoje testove u
  `pipeline/tests`.
- Rule going forward: nakon svake promjene u `.github/workflows` (i prije commita uopće) ponovno cijeli pytest; novi
  zakazani radni tok dobiva prekidač i u `test_workflow_rules.EXPECTED`.

### L-090 — Capacity and production from sources that do not count the same plants (2026-12-03)
- What happened: the projections plan took installed capacity from ENTSO-E A68 and production from A75 to
  get a capacity factor. Measured before any code, solar came out at 0.05 in Slovenia and 0.5 in Italy: A68
  counts rooftop plants in some countries and not in others, A75 only what the grid operator meters. A68 also
  steps by reclassification (Hungary's solar 4,029 → 8,281 MW in one year), and the live capacity page shows
  Italy's solar at 8,922 MW against Eurostat's 35,437 MW. Also caught in review: projects still planned for
  2025-2026 were placed in years already over.
- Root cause: two figures were divided because they had the same unit and country, without checking that
  they describe the same set of plants; and "late" was measured from the data's last year, not from today.
- Rule going forward: before dividing or comparing capacity and production, check that both come from one
  scope (same statistic, rooftop counted in both) by computing the ratio for every country and looking at
  its range. A project not built by the time the model is made counts from the first year of the horizon.

### L-091 — A new scheduled workflow without its switch in the rule test (2026-12-03)
- What happened: P-1 added `projections.yml` with a `schedule`, but not to `EXPECTED` in
  `pipeline/tests/test_workflow_rules.py`; CI on PR #56 failed and the PR was listed as ready to merge.
- Root cause: locally I ran only `test_projections.py`, not the whole pipeline suite, and did not read the
  PR's checks before reporting it.
- Rule going forward: a new or changed workflow → run `tests/test_workflow_rules.py`; read `gh pr checks` of
  every PR before calling it ready or giving a merge order.

### L-092 — Prettier preformatirao cijeli `tasks/todo.md` (2026-12-02)
- What happened: `prettier --write` pokrenut je i na `tasks/todo.md` da se uredi novi odjeljak; prepisao je tablice i
  razmake u cijeloj datoteci (oko 1900 redaka razlike). Primijećeno u `git diff --stat` i vraćeno prije commita.
- Root cause: Prettier nije dio provjere za `tasks/*.md`; pokrenut je na datoteci koja nikad nije bila formatirana.
- Rule going forward: Prettier samo na izmijenjenim datotekama u `web/`; `tasks/*.md` se ne formatira, a nakon
  svakog `--write` provjeriti `git diff --stat`.

### L-093 — ENTSOG „Too many exports are running” dva dana bez ponovnog pokušaja (2026-12-04)
- What happened: posao `flows` padao je na svakom pokretanju od 2. 12. popodne (HTTP 503), `gas` povremeno; tokovi
  plina na karti nisu se osvježili dva dana. Odgovor je bio `{"message":"Too many exports are running. Retry later."}`,
  a isti upit sekundu kasnije prolazi.
- Root cause: `entsog._get` je svaki odgovor osim 200 i 404 tretirao kao konačnu grešku; ENTSOG ograničava broj
  istodobnih izvoza, a `gas` i `flows` u istom workflowu pitaju ga u isto vrijeme.
- Rule going forward: klijent svakog vanjskog API-ja ponavlja odgovore koji znače „kasnije” (429, 503) s čekanjem,
  kao ENTSO-E i AGSI klijenti; posao koji pada više dana zaredom s istom greškom znak je za popravak, ne za čekanje.

### L-094 — Spojen posao prijavljen kao otvoren jer kvačica nije označena (2026-12-05)
- What happened: nakon restarta računala R-3 drugi dio predložen je kao sljedeći korak jer je u `tasks/todo.md`
  stajao `- [ ]`. Posao je bio spojen dan ranije u #67 (commit 86fb0c6) i već se vidio na gridatlas.eu.
- Root cause: #67 je stavku dodao u plan kao otvorenu, ali je nakon spajanja nije označio. Kod pregleda stanja
  plan je pročitan bez usporedbe s `git log`.
- Rule going forward: PR koji završava stavku iz plana sam je označava (`[x]`, broj PR-a, datum). Prije nego se
  neka stavka predloži kao „sljedeći korak”, njezin naziv ili šifra (npr. R-3) traži se u `git log --oneline`.

### L-095 — „Poznati padovi na Windowsima” bili su samo kodiranje (2026-12-05)
- What happened: šest testova (`test_gem_build` ×3, `test_sources`, `test_tiles` ×2) godinama je zapisano kao
  padovi „samo na Windowsima” i preskakano. Faza 1c mijenja `build.py`, koji `test_gem_build` provjerava; s
  `PYTHONUTF8=1` četiri od šest prolaze (© i ostali znakovi čitani su kodnom stranicom cp1250).
- Root cause: pad je prihvaćen kao okolina, bez provjere zašto; tako je lokalno bio slijep baš test koji
  pokriva izmijenjeni kod.
- Rule going forward: pipeline testove lokalno pokretati s `PYTHONUTF8=1`; jedini očekivani padovi su dva
  `test_tiles` (tippecanoe nema na Windowsima).


### L-096 — Spoj samo plana zaključao objavu stranica na dva i pol dana (2026-12-07)
- What happened: #78 (samo `tasks/todo.md`) spojen je 5. 12.; zbog filtra `paths` u `web.yml` nije dobio svoj push
  run. Korak „Deploy only code that passed its own tests” traži uspješan push run baš za `GITHUB_SHA`, pa je od
  tada svaka objava nakon osvježenja podataka pala (najmanje 13 puta do 7. 12.). Statične stranice, sitemap i mjesečni
  izvještaji ostali su na stanju od 5. 12. 11:24; podaci karte (R2) osvježavali su se normalno. Isto se dogodilo
  i nakon #72, ali je sljedeći spoj s kodom slučajno stigao brzo.
- Root cause: čuvar je vezan za commit, a filtar `paths` jamči da commit izvan `web/`, `pipeline/` i `web.yml`
  nikad neće imati push run; `web.yml` nema `workflow_dispatch`, pa se zastoj ne može ručno otkloniti.
- Rule going forward: provjera „je li ovaj kod prošao testove” traži zadnji commit koji je mijenjao gledane
  putanje, ne zadnji commit uopće; pri svakom filtru `paths` provjeriti što se događa s commitom izvan njega.
  Kad radni tok pada više dana zaredom, pročitati log, ne čekati (L-093).

### L-097 — Lokalne web provjere na zastarjelom `node_modules` (2026-12-07)
- What happened: lokalni ESLint javio je dva upozorenja kojih u CI-ju nema; `npm ls` pokazao je desetak paketa
  starijih od lockfilea (npr. jsdom 30 umjesto 31) jer nakon spajanja Dependabot PR-ova nije pokrenut `npm ci`.
- Root cause: lokalna okolina nije bila ista kao u CI-ju (isti obrazac kao L-088).
- Rule going forward: prije lokalnih web provjera nakon `git pull` pokrenuti `npm ci` (ili barem `npm ls`
  bez „invalid”). Lokalno se vitest testovi iz `src/seo` na ovom računalu ruše na 5 s timeoutu i prolaze s
  `--testTimeout=60000`: to je brzina računala, ne greška.

### L-098 — Bilješka o izvoru zapisana bez upita koji je to pokazao (2026-12-08)
- What happened: u planu AX-0 stajalo je da Eurostat `demo_pjan` ima stanovništvo Kosova 2023.–2025.; ponovljeni
  upit u AX-1 pokazao je samo do 2022. Odluka o nazivniku za sunce po stanovniku zamalo je građena na krivoj
  pretpostavci (pjan kao zamjena), a lokalna proba otkrila je i da bi godina usporedbe pala na 2018.
- Root cause: mjerenje zapisano u plan bez točnog upita (filtri `sex`, `age`, `unit`) pa se nije moglo ponoviti.
- Rule going forward: brojka iz izvora u planu ide s upitom koji ju je dao (skup i filtri), i prije odluke koja
  na njoj stoji upit se ponovi. Svaki proizvod s pravilom „sve zemlje imaju godinu” lokalno se pokrene sa
  stvarnim podacima nakon promjene opsega, i pročita se odabrana godina, ne samo izlazni kod.
### L-099 — Popravak čuvara provjeren samo na putu kojim čuvar ne ide (2026-12-08)
- What happened: D-1 (#80) je čuvaru objave dao `git log -- web/ pipeline/ …`, ali posao `deploy` ima zadani
  direktorij `web/`, pa su putanje tražile `web/web/`. Čuvar radi samo za objavu nakon podataka
  (`workflow_run`); provjera „objave opet rade” gledala je push objavu, koja čuvar preskače. Od 7. 12. pao je
  svaki `workflow_run`, a statične stranice nisu pratile nove podatke.
- Root cause: naredba isprobana iz korijena repozitorija, a ne iz direktorija u kojem korak stvarno radi; test
  je provjeravao tekst naredbe, ne njezin učinak; nakon spajanja nije pročitan run događaja koji je popravak
  ciljao.
- Rule going forward: naredba koraka s putanjama isproba se iz `working-directory` tog koraka (ili `defaults`
  posla), a test je pokreće ondje. Nakon popravka radnog toka pročitati sljedeći run baš onog događaja
  (`--event workflow_run`) koji je popravak ciljao.
### L-100 — Opće pravilo provjereno samo na zemlji zbog koje je napisano (2026-12-08)
- What happened: AX-3b je dobio dva opća pravila za napomene. (1) „Tranzit plina” je gledao jedan mjesec s
  pragom 0,5: u rujnu 2026. Hrvatska je izvezla 58 % uvoza (skladište), pa bi njezina stranica rekla da plin
  „samo prolazi”. (2) „Izvor koji zemlja više ne prijavljuje” je gledao sve izvore: na stvarnim podacima
  palio se i za ugljen BiH i Crne Gore, koji je na platformi samo preimenovan u lignit. Testovi su bili
  zeleni, jer su imali samo Albaniju i Kosovo. U planu je uz to stajalo 13,7 GWh sunca Kosova za 2021., a to
  je brojka za 2022. (stvarno je 16,0 GWh).
- Root cause: pravilo napisano za jednu zemlju, a prag i uvjet nisu provjereni na svim zemljama u stvarnim
  podacima, iako su bili pri ruci; brojka u planu prepisana iz sažetka bez provjere godine.
- Rule going forward: svako opće pravilo za napomenu (prag, „nestalo”, „zaostaje”) prije commita se pusti
  na stvarne objavljene podatke svih zemalja i zapiše gdje se pali; prag se mjeri na razdoblju koje ne
  ovisi o sezoni ili skladištu (dvanaest mjeseci, ne jedan); test ima i zemlju na kojoj se ne smije
  upaliti. Brojka u planu ima godinu provjerenu u izvoru.
### L-101 — Objavljeni dokument provjeren pravilom novog opsega (2026-12-08)
- What happened: ručni `eurostat-update` nakon AX-1 pao je na objavi uvoza i izvoza: korak čita objavljeni
  `trade.json` da usporedi je li novi izgubio seriju, a čita ga istim modelom kao novi, koji traži točno
  deset zemalja. Objavljeni ih ima osam, pa je „nečitljiv” i ništa se ne objavljuje (zadnji dobri ostaje).
  Isti obrazac imaju projekcije (još nisu pokrenute nakon AX-1). Testovi AX-1 to nisu vidjeli: objavljivali
  su preko dokumenta istog opsega.
- Root cause: model dokumenta spaja dvije provjere, ispravnost serija i „točno zemlje karte”, a za usporedbu
  sa starim dokumentom vrijedi samo prva. Kod promjene opsega nisu pregledana mjesta koja čitaju objavljeno.
- Rule going forward: dokument se čita iz bucketa modelom bez pravila opsega (`TradeContent`,
  `ProjectionsContent`), a usporedba gleda samo zemlje karte. Promjena opsega uključuje popis svih
  `store.get_bytes(` čitanja i test objave preko dokumenta starog opsega.

### L-102 — Plan je mjerio samo veličinu sloja, a ne kako izgleda na rubu (2026-12-08)
- What happened: plan za G-3 rekao je „ako dokument prijeđe ~500 KB, režemo”. Cijeli okvir dao je 451 KB,
  dakle „u redu” po planu, ali na karti je bojao Njemačku, Rumunjsku i Grčku i završavao ravnom crtom preko
  Rumunjske. Vidjelo se tek u pregledu karte, ne u brojkama.
- Root cause: kriterij odluke bio je tehnički (veličina), a ne ono što korisnik vidi; okvir (bbox) nije oblik
  zemalja.
- Rule going forward: sloj na mreži ili okviru prije odluke se pogleda na karti na rubovima opsega; ono što
  se crta reže se po granicama zemalja karte (pinani Natural Earth), a okvir služi samo za čitanje ulaza.

### L-103 — Promijenjen potpis, a skripta za e2e podatke ostala na starom (2026-12-08)
- What happened: G-3 je promijenio `geothermal.publish.document` (točke i područje zajedno). Testovi, ruff
  i mypy prošli su lokalno i u CI-ju, ali e2e je pao: `scripts/web_fixture.py` ga zove sa starim
  argumentima pa se popis od 140 točaka raspakirao u argumente.
- Root cause: `mypy src tests` (lokalno i u `pipeline.yml`) ne gleda `scripts/`, a pozivatelje sam tražio
  samo u `src` i `tests`.
- Rule going forward: CI pokreće `mypy src tests scripts`; kod promjene potpisa traže se pozivatelji u
  cijelom `pipeline/` (i `scripts/`), ne samo u paketu.

### L-104 — Model je provjeravao „zaostaje” od druge godine nego što ga je gradio (2026-12-08)
- What happened: kod G-1 test „Srbija godinu kasni, a Kosovo dvije” pao je na vlastitom dokumentu:
  `behind` se računa od zadnje godine najnovije zemlje (2024.), a model ga provjerava od godine usporedbe
  (2023.). Kosovo s 2022. tada je „iza” po gradnji, a „nije iza” po provjeri, pa se ništa ne bi objavilo.
  Isti kod ima `solar_capita` od Faze AX; dosad se nije pokazalo jer nijedna zemlja nije kasnila godinu.
- Root cause: isto pravilo napisano dvaput (gradnja i provjera) s dvije različite referentne godine.
- Rule going forward: provjera u modelu koristi istu referencu kao gradnja (najnoviju zemlju); kod
  pravila s pragom testira se i kombinacija dvaju odstupanja (jedna zemlja kasni, druga zaostaje).

### L-105 — Plan je pretpostavio da se dvije točke iste elektrane mogu spojiti po udaljenosti (2026-12-08)
- What happened: plan G-2 predvidio je spoj elektrana s karte i ručnih lokacija po udaljenosti. Na stvarnim
  podacima GEM-ova Velika 1 je 5,4 km od ručne točke, a Draškovec (GEM: „u pogonu 18,6 MW”) 14,9 km od Legrada 1,
  iako je druga elektrana; Draškovec uz to nikad nije izgrađen (EU je povratila potporu, tvrtka u stečaju).
- Root cause: pravilo spajanja zamišljeno bez pogleda u podatke, i status iz jednog izvora (GEM) uzet kao istina.
- Rule going forward: prije pravila koje spaja dva izvora izmjeriti udaljenosti i statuse svih parova na
  stvarnim podacima (L-100); gdje postoji ručno provjeren popis s izvorima, on vrijedi za svoje područje, a
  status koji se kosi s njim provjeriti u novijem izvoru prije prikaza.

### L-106 — Plan je tvrdio kako izvor dodjeljuje zemlju bez pogleda u kod (2026-12-09)
- What happened: plan provjere granica navodio je da GEM zemlju daje „samo po imenu”, pa je test na razini
  gradnje trebao GEM-ov red s krivom širinom. Test nije pao: `conflate` GEM-u zemlju uzima po položaju i
  jedinicu izvan opsega izostavlja (`gem_outside_scope`).
- Root cause: tvrdnja o ponašanju izvora napisana iz sjećanja (normalizacija čita ime zemlje), a ne iz mjesta
  gdje se zapis stvarno stvara.
- Rule going forward: prije tvrdnje u planu kako izvor dodjeljuje zemlju ili položaj, pronaći mjesto gdje
  nastaje zapis koji ide u build (`grep` na konstruktor) i citirati ga u planu.

### L-107 — Pomaknut testni podatak koji čita i e2e (2026-12-09)
- What happened: kod provjere granica testna vjetroelektrana „VE More” pomaknuta je u
  `pipeline/tests/fixtures/emodnet/windfarms.geojson` (14,0; 44,5 → 15,5; 44,6). Pytest je prošao, a e2e u CI-ju je
  pao: `web/e2e/changes.spec.ts` očekuje da karta odleti točno na staru koordinatu.
- Root cause: pipelineove fixture datoteke grade i podatke za e2e (`scripts/web_fixture.py`), a pretražio sam samo
  `pipeline/` i nisam lokalno pustio e2e.
- Rule going forward: prije promjene bilo koje datoteke u `pipeline/tests/fixtures/` pretražiti i `web/e2e/` po
  imenu i koordinatama zapisa; ako se mijenja nešto što e2e čita, ispraviti očekivanje u istom commitu.

### L-108 — Broj i poveznica napisani rukom, bez izvora istine (2026-12-11)
- What happened: opis početne stranice (tekst koji tražilice prikazuju za najvažniji URL) govorio je „još sedam
  zemalja” od proširenja na deset; stranica uvoza/izvoza za Albaniju vodila je na `/proizvodnja/al/`, koja se ne
  gradi (404, HR i EN). Oboje je našao vanjski pregled živog sajta, ne testovi.
- Root cause: broj zemalja upisan kao riječ u `copy.ts` i `index.html` mimo `SCOPE_COUNT_WORD`; poveznica na
  proizvodnju dodana bez provjere postoji li stranica, iako je odmah ispod nje susjedna poveznica tu provjeru imala
  (`hasTradePage`). Pregled opsega u AX tražio je `SCOPE_COUNTRIES`, a riječ „sedam” se ne vidi u takvoj pretrazi.
- Rule going forward: svaka brojka o opsegu u tekstu dolazi iz `SCOPE_COUNT_WORD` ili `SCOPE_COUNTRIES`, a
  rukom pisani HTML (`index.html`) ima test koji ga veže uz izvor. Svaka poveznica na stranicu koju gradi drugi
  modul ide kroz `has…Page` tog modula; test provjerava da je svaki takav cilj u `buildPages`.

### L-109 — PR složen na drugi PR spojio se u plansku granu, ne u main (2026-12-12)
- What happened: #103 (V-1) imao je za bazu `plan/visibility-seo-geo-ux` (#102). Nakon što je #102 spojen,
  `gh pr merge 103` spojio je V-1 u tu plansku granu, ne u `main`. GitHub bazu mijenja samo kad se stara
  baza obriše. V-1 je na `main` stigao tek kroz #104.
- Root cause: prije spajanja nisam provjerio `baseRefName`; „MERGED” sam čitao kao „na mainu”.
- Rule going forward: prije spajanja PR-a provjeriti `gh pr view N --json baseRefName`. PR složen na drugi
  nakon spajanja donjeg prebaciti na `main` (`gh pr edit N --base main`), pa tek onda spojiti. Nakon spajanja
  potvrditi `git branch -r --contains <commit>` za `origin/main`.

### L-110 — Kvačica 16-B3 stavljena bez stupca Status (2026-12-12)
- What happened: 16-B3 (tematske stranice i `/najvece-elektrane/`) tražio je razlikovanje statusa i označen je
  gotovim (`todo.md:2053`). Stranice su ipak zbrajale pogon i plan: HR vjetar 2,19 GW umjesto 1,1 GW u pogonu,
  a na popisu najvećih elektrana 63 od 100 nisu u pogonu. Indeks pretrage uopće ne nosi status običnog
  planiranog zapisa.
- Root cause: stavka je odrađena kroz kod (stranice postoje), a ne kroz zahtjev (što stranica tvrdi). Nijedan
  test nije uspoređivao brojku tematske stranice sa stranicom zemlje.
- Rule going forward: svaka brojka statične stranice koja se može izračunati na dva mjesta ima test da se ta
  mjesta slažu. Kvačica na stavci sa sadržajnim zahtjevom (status, godina) ide tek kad se zahtjev vidi u
  izgrađenom HTML-u.

### L-111 — Veličina paketa procijenjena iz `sourcesContent` (2026-12-12)
- What happened: plan V-4 tvrdio je da ~177 KB klijentskog paketa dolazi iz `src/seo` i predlagao premještanje
  `PATHS`. Mjerenje bajtova po izvoru iz source mape pokazalo je ~10 KB; graditelji stranica već se izbacuju.
- Root cause: zbrojena je duljina `sourcesContent` datoteka koje mapa navodi, a mapa navodi i datoteke od kojih je
  u paketu ostao samo jedan izraz.
- Rule going forward: veličina dijela paketa mjeri se iz mapiranja (generirani bajtovi po izvoru), nikad iz
  `sourcesContent`; plan koji obećava uštedu navodi tu brojku prije koraka koda.

### L-112 — Provjera deploya tražila commit s grane PR-a (2026-12-12)
- What happened: od 9. 12. (spajanje #99) svaki deploy pokrenut novim podacima (17 runova) odbijen je s „Commit …,
  the last to change the code, has no successful 'web' push run”. Statične stranice su se obnavljale samo kad
  se nešto spoji u main.
- Root cause: `git log -1 -- <putanje>` bez `--first-parent` slijedi granu PR-a kroz merge commit i vraća njezin
  zadnji commit; on je imao samo `pull_request` run, a `push` run ima merge commit. Test je provjeravao tekst
  naredbe, ne što ona vrati na povijesti s merge commitom. Treći lom iste provjere (L-096, L-099).
- Rule going forward: naredba koja bira commit iz povijesti testira se izvođenjem na maloj povijesti oblika kakav
  main stvarno ima (merge commit, commit izvan filtera), ne regexom nad njezinim tekstom. Nakon promjene načina
  spajanja PR-ova pogledati i deploy runove pokrenute podacima, ne samo push runove.

### L-113 — Opet predložen prisilni IPv4 za Geofabrik, protiv L-082 i L-087 (2026-12-09)
- What happened: nakon tri pada ručnog `osm-build` („[Errno 101] Network is unreachable”) vlasniku sam kao moguć
  popravak predložio „po potrebi tražiti samo IPv4”. L-082 i L-087 pokazuju da Geofabrik s nekih runnera odbija upravo
  IPv4, a `osm-scheduled.yml` za to već ima dijagnostiku i `download-again` na novom runneru; `osm-build.yml` ga nema.
- Root cause: pravilo iz L-087 (pretražiti lekcije po poruci greške prije prijedloga) nisam primijenio jer je prijedlog
  bio „samo opcija”, ne popravak.
- Rule going forward: i opcija koja se samo spominje vlasniku je prijedlog: prije nje `grep` po `tasks/lessons.md` i
  `tasks/todo.md` za poruku greške i ime izvora. Za Geofabrik: ručni build koji pada ponavlja se na novom runneru (ili
  se čeka `osm-scheduled`), ne mijenja se protokol.

### L-114 — Tekst za preglednike bez JavaScripta vidio se pri svakom učitavanju (2026-12-12)
- What happened: vlasnik je primijetio da se pri učitavanju gridatlas.eu na trenutak vidi „SEO stranica”: blok
  `.no-script` u `#root` (naslov, popis zemalja, tablica) stajao je vidljiv dok glavni paket (~270 KB gzip) ne
  stigne i React ga ne zamijeni.
- Root cause: blok je pisan za čitatelje bez skripti i za tražilice, ali ga je vidio i svaki čitatelj sa
  skriptama; CSP ne dopušta inline skriptu ni stil, pa uobičajeni razred `js` na `<html>` nije bio moguć.
- Rule going forward: sadržaj samo za preglednike bez skripti skriva se s `@media (scripting: enabled)` u
  vanjskom CSS-u; svaka promjena `index.html` provjerava se i s usporenim glavnim paketom, ne samo kad se učita.

### L-115 — Izbornik priča pao na Prettieru: L-083 i L-097 ponovljeni (2026-12-13)
- Što se dogodilo: commit a19f529 (izbornik priča) poslan je izravno na `main`; CI `web` pao je na
  `prettier --check` (`App.tsx`, `Welcome.test.tsx`), ispravak dad6c57. Lokalno je `tsc` pokrenut nad zastarjelim
  `node_modules` (stotine grešaka „lucide-react”), a stvarne greške tražene su `grep -v` filtrom.
- Uzrok: prije slanja nisam pokrenuo `npm ci` (L-097) ni `prettier --check` na izmijenjenim datotekama (L-083);
  filtrirani izlaz alata nije dokaz da prolazi.
- Pravilo ubuduće: prije slanja `npm ci`, pa `npm run check` cijeli (bez filtriranja izlaza); izmjena sučelja ide
  na granu i PR, ne izravno na `main`.

### L-116 — Spori download otkazan po pogrešnoj procjeni trajanja (2026-12-13)
- Što se dogodilo: ručni `osm-scheduled` (49133824402) otkazan je nakon ~1,5 h uz tvrdnju da je „normalno 8–10
  min”; komentar u `osm-scheduled.yml` (D-4) kaže da pri 1,3 MB/s download traje oko sat vremena, a granica je
  120 min. Uz to sam vlasniku rekao da je sljedeći zakazani run 16. 12. (14. 12. je ponedjeljak, MEMORY je bio
  točan) i da „dijagnostika Geofabrika prolazi”, a taj korak namjerno nikad ne pada.
- Uzrok: procjena iz sjećanja umjesto iz radnog toka i lekcija (isti obrazac kao L-087, L-113); datum nisam
  provjerio s `date`.
- Pravilo ubuduće: prije tvrdnje o trajanju ili ispravnosti posla pročitati njegov workflow (timeout, komentari)
  i `grep` lekcije po imenu izvora; dan u tjednu provjeriti naredbom; korak koji ne može pasti nije dokaz da
  veza radi, dokaz je njegov ispis.

### L-117 — Legenda shema N-1 opisivala broj kojeg na crtežu nema (2026-12-13)
- What happened: legenda je govorila da „broj uz grad” kaže koliko do grada vodi neovisnih putova, a jedini broj
  na crtežu bila je oznaka grada („1”, „2”) u rombu; čitatelj bi Grad 1 s dva puta pročitao kao „1 put”.
  Uočeno u pregledu prije predaje, nije objavljeno.
- Root cause: legenda je napisana prije crteža i nije ponovno pročitana uz snimku zaslona; testovi provjeravaju
  brojeve u opisima, ne slaže li se tekst legende s onim što se vidi.
- Rule going forward: svaki tekst koji opisuje crtež (legenda, opis, alt) čita se uz snimku zaslona tog crteža,
  element po element; svaka tvrdnja „X na crtežu znači Y” mora pokazivati na nešto što se stvarno vidi.

### L-118 — D-5 provjeren samo na YAML-u: istek koraka ne zaustavlja program (2026-12-14)
- What happened: prvi run s D-5 (49299441327) prekinuo je korak preuzimanja na 100 min i pokrenuo drugi pokušaj, ali
  spremanje djelomičnog cachea palo je („file changed as we read it” na `italy.osm.pbf.part`): GitHub korak označi
  neuspjelim, a program `energymap` radi dalje do kraja posla („Terminate orphan process”). Drugi pokušaj zato kreće
  ispočetka.
- Root cause: test i pregled provjeravali su uvjete i redoslijed koraka u YAML-u, a ne što se na runneru događa s
  procesom kad korak istekne; pretpostavka „istek = proces gotov” nije provjerena ni u dokumentaciji ni u ispisu.
- Rule going forward: kad se oslanjam na ponašanje platforme (istek, otkazivanje, cache), napišem pretpostavku u
  plan i provjerim je u izvoru ili u ispisu stvarnog runa; YAML test drži samo oblik, dokaz je ispis (L-099).

### L-119 — Pulsiranje kroz `setPaintProperty` u svakom kadru: karta nikad ne miruje (2026-12-15)
- What happened: prva izvedba oznaka ispada u priči „Kad ispadne vod” mijenjala je radijus i prozirnost prstena
  kroz `requestAnimationFrame` + `setPaintProperty` dok je korak otvoren. Neovisni pregled (agent) našao je da
  MapLibre tada ne ispaljuje `idle`: stil je stalno „prljav” (uz prijelaz od 400 ms), pa za vrijeme koraka stanu
  smirivanje karte, animacija tokova, legenda „u kadru” i `data-map-status` ostaje `loading`. Testovi su prošli jer
  nijedan nije gledao kartu dok oznaka pulsira; i prijelaz stila izobličavao je prsten.
- Root cause: preuzet obrazac odabirnog prstena (kratko, dvaput, nakon smirivanja) za beskonačnu animaciju, bez
  provjere što stalna promjena stila radi s `idle`; jedinični testovi pokrivali su samo vremensku funkciju.
- Rule going forward: animacija koja traje dok je nešto otvoreno ne dira stil karte; ide kroz HTML marker i CSS
  (ili kroz izvor koji se ne mijenja svaki kadar). Za svaku animaciju na karti e2e provjerava da karta dođe u
  `ready` dok animacija traje.


### L-120 — Dvije datoteke koje se razlikuju samo velikim slovom (2026-12-15)
- What happened: `panels/storiesChip.ts` (pravilo) i `panels/StoriesChip.tsx` (komponent) u istoj mapi; na
  Windowsu je `import "./StoriesChip"` u testu dohvatio `.ts` datoteku i komponent je bio `undefined`.
- Root cause: datotečni sustav na Windowsu (i macOS) ne razlikuje velika i mala slova; Vite razrješava `.ts`
  prije `.tsx`. Na Linuxu u CI-ju bi radilo, pa bi greška ovisila o stroju.
- Rule going forward: u istoj mapi nikad dva imena koja se razlikuju samo velikim slovom; pravilo uz
  komponent dobiva svoje ime (`storiesChipRule.ts`).

### L-121 — Lokalne snimke pokazale su granice testnih podataka, a ne grešku u kodu (2026-12-15)
- What happened: pri okviru kamere za oznake priče lokalna snimka 5. koraka na mobitelu stala je gotovo u
  sredini umjesto iznad kartice. Zaključio sam da MapLibreov `offset` u `flyTo` mjeri pomak pri početnom zoomu,
  dodao `centerFor` (#126) i vlasniku javio da isto pogađa let iz pretrage. Netočno: MapLibre (6.21,
  `cameraAtAnimationEnd` + `setLocationAtPoint`) primjenjuje `offset` pri ciljnom zoomu; lokalni pokus s
  `offset` i produkcijskim granicama dao je isto središte kao `centerFor` (40,3571 pri zoomu 4,91). `centerFor`
  je uklonjen.
- Root cause: testni `current.json` ima regiju samo za kut Hrvatske, pa `maxBounds` (regija ± 8°) nije dao karti
  pri zoomu ~4,9 otići dovoljno na jug i vratio ju je. Prvo mjerenje bilo je s tim granicama; promijenio sam
  kod i pravilo izveo iz izračuna umjesto da prvo ponovim pokus s istim uvjetima i pogledam izvor MapLibrea.
- Rule going forward: lokalne snimke koje ovise o položaju karte rade s produkcijskim `regionBounds`
  (presretanje `current.json`). Prije nego što ponašanje biblioteke proglasim uzrokom, pročitam njezin izvor u
  `node_modules` ili ga provjerim pokusom koji mijenja samo tu jednu stvar.

### L-122 — Git Bash pretvara `/local-data/` u varijabli okoline u Windows put (2026-12-18)
- What happened: ručna provjera da novi e2e test pada na buildu sa zastavicom `air` dvaput je „pala” prije
  ijedne provjere sloja (karta nije došla do `ready`), i to jednako i bez zastavice. Uzrok nije bio test ni
  aplikacija: `VITE_DATA_BASE_URL=/local-data/` postao je `C:/Program Files/Git/local-data/`, pa je build
  tražio podatke na `file://` adresi.
- Root cause: MSYS (Git Bash) pretvara vrijednosti varijabli okoline koje izgledaju kao POSIX putevi kad pokreće
  Windows program (`node`). Playwrightov `webServer` to ne radi jer varijable postavlja sam Node.
- Rule going forward: kad u Git Bashu ručno gradim web s putem u `VITE_*` varijabli, postavim
  `MSYS2_ENV_CONV_EXCL='*'` (i `MSYS_NO_PATHCONV=1`). Kad provjera pada, prvo istim postupkom pokrenem i
  poznato ispravnu varijantu: ako i ona pada, kriv je postupak, ne promjena. Neuspjeh se računa kao dokaz tek
  kad padne na tvrdnji koju test stvarno provjerava.

### L-123 — Nalaz iz zbirne slike koji izvor ne potvrđuje (2026-12-18)
- What happened: u provjeri slika za dijeljenje (#159) upisao sam nalaz 5: „sadržaj slika uz poveznicu je u
  gornjoj polovici”. To nije točno. Oba crtača (`og-image.mjs`, `og-topics.mjs`) centriraju sadržaj okomito.
  Krivo sam pročitao umanjenu zbirnu sliku (contact sheet), a nalaz je ušao u plan spojen na main.
- Root cause: vizualni dojam s umanjene slike nisam provjerio ni u kodu koji sliku crta ni na slici u punoj
  veličini.
- Rule going forward: nalaz o rasporedu ili izgledu upisujem tek kad ga potvrdim na slici u punoj veličini i u
  kodu koji je crta. Zbirna slika služi da nađem što treba pogledati, ne kao dokaz.

### L-124 — Slika grafikona u tamnoj temi dobila svijetlu podlogu (2026-12-19)
- What happened: #160 je slike grafikona počeo crtati na kopiji grafikona izvan stranice (`pictureOfChart`).
  `ChartShare` je temu slike i dalje čitao s tog canvasa (`pictureTheme(chart)`). Canvas izvan DOM-a nema CSS
  varijabli (provjereno u Chromeu: `--surface` je prazan), pa je slika u tamnoj temi dobila svijetlu zadanu
  podlogu uz svijetla slova grafikona. Lokalno sam pregledao samo slike u svijetloj temi.
- Root cause: promijenio sam odakle dolazi canvas, a nisam provjerio što još čita svojstva s njega. Provjera
  slika pokrila je samo jednu temu.
- Rule going forward: kad se mijenja izvor elementa (u DOM-u ili izvan njega), provjerim svako čitanje stila s
  tog elementa. Slike za dijeljenje uvijek pregledam u obje teme.

### L-125 — „Praznina na početku najgoreg tjedna” bila je greška u crtanju (2026-12-19)
- What happened: u bilješkama koraka 2 i 3 upisao sam da najgori tjedan u Slavonskom Brodu počinje danima bez
  mjerenja. U podacima nedostaje samo 31. 12. 2015., a 30. 12. ima 46,0 µg/m³. Grafikon tjedna crta se bez
  točaka (`points={false}`), pa vrijednost bez susjeda nije imala ni crtu ni točku i nestala je.
- Root cause: zaključak o podacima izveo sam iz slike grafikona, ne iz brojki.
- Rule going forward: nalaz o podacima (praznina, vrh, pad) provjerim u samoj datoteci prije nego ga upišem. Crta
  bez točaka mora pokazati usamljenu vrijednost (`bareDot` u `energy/highlight.ts`).

### L-126 — Nepotpune zime prikazane kao usporedive (2026-12-19)
- What happened: kartica „Zima po zima” (#164) crtala je 2025/26 (31 dan, validirano samo prosinac) uz cijele
  zime. Na „Dana iznad 25” izgledalo je kao veliko poboljšanje (21 prema 77), a medijan je bio samo prosinački.
  Isto za 2014/15 i 2012/13 (60 dana) i Brodsku 2021/22 (68 dana).
- Root cause: grafikon je prikazivao sve zime jednako, bez pogleda na broj izmjerenih dana. Brojke sam provjerio
  tek kad sam pisao rečenice za priču.
- Rule going forward: niz po razdobljima prikazuje pokrivenost. Razdoblje s manje od 85 % dana (po uzoru na
  Direktivu 2024/2881, Prilog V) nosi oznaku „*” i napomenu, i ne ulazi u usporedbe u tekstu.

### L-127 — Escape nije zatvarao izbornike „Podijeli”, a testovi to nisu mogli vidjeti (2026-12-19)
- What happened: aplikacijin prečac za Escape (`app/shortcuts.ts`) zove `preventDefault()`, a preglednik tada ne
  zatvara otvoreni popover. Izbornici „Podijeli” ostajali su otvoreni na Escape na cijeloj stranici. Zamjena za
  Popover API u testovima (`test/popover.ts`) zatvarala je izbornik bez obzira na `preventDefault` i čitala
  svojstvo `popover`, koje jsdom nema, pa Escape i klik izvan izbornika u testovima nisu radili ništa.
- Root cause: zamjena za API preglednika nije se ponašala kao preglednik, a nijedan test nije provjeravao
  Escape s otvorenim izbornikom. Uočeno tek na snimci zaslona, kad je izbornik prekrio drugu karticu.
- Rule going forward: zamjena za API preglednika poštuje `defaultPrevented` i čita atribute koje jsdom ima.
  Globalni prečac propušta tipku kad je otvoren element koji je preglednik sam zatvara (dijalog, popover).

### L-128 — Crtež na canvasu na mobitelu imao je natpise od ~6 px (2026-12-19)
- What happened: crtež graničnog sloja (640 px širok, dvije ploče jedna uz drugu) na stranici se rasteže na
  širinu kartice. Na mobitelu je to ~340 px, pa su natpisi od 12 px pali na ~6 px i bili nečitljivi. Testovi su
  prolazili; vidjelo se tek na snimci zaslona mobitela.
- Root cause: canvas s tekstom skaliran na širinu spremnika smanjuje i tekst, za razliku od HTML-a koji se prelama.
  Raspored je bio smišljen samo za sliku za dijeljenje (fiksna širina).
- Rule going forward: svaki canvas s tekstom na stranici provjeri se na snimci mobitela. Kad bi se tekst smanjio
  ispod ~10 px, painter dobiva uži raspored (ovdje `layout: "column"`), a ne manji font; slika za dijeljenje
  zadržava svoj raspored.

### L-129 — Slika je granicu od 2030. predstavila kao da vrijedi danas (2026-12-19)
- What happened: kartica „zima u tri brojke” pisala je „77 dana iznad 25 µg/m³, dnevne granice EU” za zimu
  2024/25. Dnevna granica PM2.5 od 25 µg/m³ vrijedi tek od 1. 1. 2030. (Direktiva 2024/2881, Prilog I, Tablica 1),
  pa bi čitatelj dijeljene slike pročitao 77 prekršaja. Stranica je to već govorila ispravno („od 2030.”), a
  slika nije. Uočio savjetnik pri pregledu, prije spajanja.
- Root cause: tekst slike napisan je iznova, a ne preuzet iz provjerenih izraza stranice (`airLimitLine`,
  `airLimitNote`). Testovi su provjeravali tekst koji sam napisao, ne njegovu točnost.
- Rule going forward: svaka granica na slici za dijeljenje nosi godinu od koje vrijedi i svoj izvor na samoj
  slici, istim riječima kao provjereni tekst stranice. Prije PR-a usporedi svaku tvrdnju slike s bilješkom
  izvora u todo.

### L-130 — Rečenica i izbornik obećavali više nego što su davali (2026-12-19)
- What happened: (1) „Najgori dan, 8. siječnja 2016.” uz najgori tjedan čitalo se kao najgori dan uopće, a
  brojka je najveća u tri prikazana tjedna; u Zagrebu je najgori zimski dan bio drugdje (23. 1. 2017.). (2)
  Kartica sa samo tablicom nudila je „Spremi sliku (PNG)”, koja je samo ispisala da slike nema. Oboje je
  nađeno tek u koraku 6: neovisnim izračunom iz daily.json i skriptom koja klikne svaku stavku.
- Root cause: rečenica je opisivala ono što kod računa samo uz kontekst koji čitatelj nema; komponenta je dobila
  `canvas` za svaku karticu jer je to bio zadani put, iako je komentar govorio drukčije.
- Rule going forward: svaka rečenica s „najgori/najbolji” imenuje skup nad kojim vrijedi. Izbornik nudi samo
  ono što može napraviti, a provjera na previewu klikne svaku ponuđenu radnju i ruši se kad ona ništa ne da.

### L-131 — Izviđačka skripta sakrila kvar koji bi srušio pravi run (2026-12-19)
- What happened: brojanje pokrivenosti za Z4a hvatalo je `AirDataError` i išlo dalje, pa je izgledalo da Maribor i
  Trst samo imaju „jednu lošu datoteku”. Pravi `collect_city` na njima pada i ruši cijeli tjedni run. Kasnije je
  pravi run otkrio i treći kvar (Ljubljana: oznaka „preliminarno provjereno” iza neprovjerenih sati), kojeg
  brojanje uopće nije moglo vidjeti jer je čitalo samo E1a.
- Root cause: provjera je bila pisana za pitanje „koliko ima podataka”, a ne „hoće li proizvodni kod to progutati”;
  uz to sam pretpostavio da je datoteka krive agregacije jednolika, a bila je miješana.
- Rule going forward: prije plana koji dodaje izvor, pokreni pravi proizvodni put (bez objave) nad stvarnim
  podacima, uključujući svježi skup (E2a). Izviđačka skripta ne hvata greške proizvodnog koda; ako mora, ispisuje
  ih kao nalaz. Pretpostavku o obliku datoteke provjeri na samoj datoteci prije pravila.

### L-132 — Pravilo o oznaci predloženo bez pogleda na sve podatke (2026-12-19)
- What happened: predložio sam „validirano = samo oznaka 1” gledajući jedan grad (Klagenfurt, E2a). Pravi run je
  pokazao da Austrija cijele E1a godine NO₂ označava 2, pa bi pravilo izbrisalo 12 godina NO₂ za tri grada.
- Root cause: prijedlog je popravljao vidljiv simptom (jedan datum) na polju čije značenje među državama nisam
  provjerio; vlasnik je odobrio prijedlog na temelju mog nepotpunog opisa.
- Rule going forward: pravilo nad poljem iz izvora (oznaka, kod, jedinica) prije prijedloga vlasniku provjeri na
  svim izvorima i skupovima kojih se tiče (ovdje: svi gradovi, E1a i E2a, svi onečišćivači) i navedi učinak.

### L-133 — Strelica toka crtana kroz treću zemlju (2026-12-19)
- What happened: vlasnik je primijetio da strelica Austrija → Italija ide preko Hrvatske. Lukovi su se crtali između središta zemalja, pa je pet od 18 granica prelazilo treću zemlju (RS–HR 67 % preko BiH).
- Root cause: geometrija strelica nikad nije provjerena prema obrisima zemalja; „luk između dviju točaka” se pretpostavljao kao ispravan jer je izgledao uredno na prototipu s manje granica.
- Rule going forward: sve što karta crta kao tvrdnju o mjestu (strelica, oznaka, točka zemlje) ima test nad stvarnim obrisima (izvadak Natural Earth u `web/src/test/fixtures/`), a nova granica u pipelineu bez krajeva ruši test.

### L-134 — Provjera putanje preko `resolve()` pala pod usporednim pisanjem (2026-12-19)
- What happened: nakon uvođenja usporedne objave zraka, `DirectoryStore` je na Windowsu odbijao ispravne ključeve kao „izvan mape”; `resolve()` je za mapu koju druga nit upravo stvara vratio `\\?\C:\...`.
- Root cause: sigurnosna provjera ključa oslanjala se na stanje datotečnog sustava (koje se mijenja dok druge niti pišu), a ne samo na sam ključ.
- Rule going forward: provjera da ključ ostaje unutar mape radi nad tekstom ključa (normalizacija) i jednom razriješenim korijenom; uz svaku promjenu na usporedan rad pokrenuti testove više puta i na Windowsu.

### L-135 — Gumb „prikaži na karti” ostavio stari filtar (2026-12-19)
- What happened: „Prikaži na karti: hidro” upalio je hidro, ali filtar vrsta iz ranijeg klika (npr. samo sunčane) ostao je, pa hidro nije bio vidljiv; vlasnik je to prijavio kao „opet”.
- Root cause: od tri gumba koji vode na kartu, dva su postavljala cijeli filtar, a jedan samo dodavao sloj i reflektor; nitko nije provjerio gumb s već postavljenim filtrom.
- Rule going forward: svaka radnja „prikaži X na karti” postavlja sve filtre koji bi X mogli sakriti, kao čista funkcija s testom koji kreće iz stanja s drugim filtrom.

### L-136 — Složeni PR zatvoren kad je spojen PR ispod njega (2026-12-20)
- What happened: #179 je stajao na grani #178 (isti kod oznaka). Spajanje #178 s `--delete-branch` obrisalo je tu granu, GitHub je zatvorio #179, a zatvorenom PR-u ne može se promijeniti baza ni ponovno ga otvoriti; isti posao otvoren je kao #180. Prvi pokušaj iste promjene (`Marker({ offset })` za cijene) usput je pomaknuo cijene na tokove u sredini karte; vidjelo se tek na snimci.
- Root cause: na složenom PR-u treba prvo promijeniti bazu gornjeg PR-a na `main`, pa tek onda brisati donju granu. „Popravak” mrtvog CSS-a promijenio je izgled koji su svi već gledali kao ispravan.
- Rule going forward: prije spajanja PR-a na kojem stoji drugi: `gh pr edit <gornji> --base main`, pa spoji donji, pa rebase gornjeg. Kad kod koji nikad nije djelovao „proradi”, to je promjena izgleda: snimka prije i poslije, i radije ga ukloniti nego oživjeti.

### L-137 — Lokalna provjera tipova samo nad kodom, CI i nad testovima (2026-12-20)
- What happened: #184 je pao na CI-ju: `mypy` nije prihvatio rječnik `{…: None}` u novom testu. Lokalno sam pokrenuo `mypy --strict src/energymap/air`, a CI pokreće `mypy src tests scripts`. Isto se dogodilo s `ruff` na #176.
- Root cause: provjeravao sam ono što sam mijenjao, a ne ono što CI provjerava.
- Rule going forward: prije pusha pipelinea pokrenuti točno CI-jeve naredbe: `ruff check .`, `ruff format --check .`, `mypy src tests scripts`, uz testove koje je promjena dirnula.

### L-138 — Skripta za izmjenu ispraznila datoteku kad provjera nije prošla (2026-12-20)
- What happened: na kartici sam mijenjao `web/src/seo/markup.ts` Python skriptom oblika `open(p, "w").write(f(s))`. Provjera unutar `f` (zamjena koja mora postojati točno jednom) pala je, ali je `open(p, "w")` već bio pozvan, pa je datoteka ostala prazna (0 bajtova); tsc je javio „not a module”. Vraćena iz zadnjeg commita, a izgubljena izmjena (moja) ponovljena.
- Root cause: u izrazu `open(...).write(f(...))` datoteka se otvara (i skraćuje) prije nego se izračuna novi sadržaj.
- Rule going forward: skripta za izmjenu najprije izračuna i provjeri cijeli novi sadržaj svih datoteka, a tek onda piše (`with open(p, "w")` nakon provjera); za jednostavne izmjene radije alat Edit.

### L-139 — Ispravak ponašanja promijenio ono što e2e test pretpostavlja o testnim podacima (2026-12-20)
- What happened: nakon pregleda #186 kartica se ne objavljuje za mjesec bez ijedne brojke. e2e test je tražio gumb kartice na `/izvjestaji/2025-10/`, a u izmišljenim e2e podacima ožujak 2025. je nepotpun, pa listopad nema karticu: CI je pao, PR nije spojen.
- Root cause: ispravak sam provjerio jediničnim testovima, a nisam provjerio vrijedi li e2e pretpostavka ("ovaj mjesec ima karticu") i na e2e podacima (`pipeline/scripts/web_fixture.py`).
- Rule going forward: kad ispravak suzi kad se nešto prikazuje, provjeriti stvarne e2e podatke za stranice koje e2e otvara (npr. pokrivenost mjeseci u `e2e/.data`) i pokrenuti taj e2e test lokalno prije pusha.

### L-140 — Nadzornik CI-ja uspoređivao je PR s krivim commitom (2026-12-20)
- What happened: pozadinski nadzornik za #188 trebao je spojiti PR kad CI prođe i ako je glava PR-a ista kao moj zadnji push. Glavu je uspoređivao s `git rev-parse HEAD`, a ja sam u međuvremenu prešao na drugu granu, pa se usporedba nikad ne bi poklopila i PR se ne bi spojio. Primijetio sam, zaustavio nadzornika i spojio #188 ručno (CI zelen, vlasnik odobrio).
- Root cause: provjera je čitala stanje radne kopije u trenutku provjere, a ne stanje zabilježeno pri pokretanju nadzornika.
- Rule going forward: nadzornik pri pokretanju zabilježi SHA koji je pushao (`git rev-parse <grana>` odmah nakon pusha) i uspoređuje ga s `gh pr view <br> --json headRefOid`; nikad s `HEAD` radne kopije, koja se mijenja s promjenom grane.

### L-141 — Privremeni test-proba ušao u cijeli paket testova (2026-12-20)
- What happened: za provjeru godišnje kartice na stvarnim podacima napisao sam privremeni `probe.tmp.test.ts` u `web/src/seo/`, a istodobno u pozadini pokrenuo cijeli paket testova. Paket je pokupio i probu: dohvatio je podatke s R2 i zapisao dvije PNG slike u `web/` (premještene u scratchpad, ništa nije commitano). Paket je uz to prekoračio 10 minuta pozadinskog ograničenja s `--no-file-parallelism`.
- Root cause: proba je imala ime `*.test.ts`, pa je dio svakog pokretanja vitesta, a izlazna mapa joj je bila zadano „.”.
- Rule going forward: proba se pokreće sama i briše prije cijelog paketa; izlaz joj nikad nije zadano „.” nego scratchpad. Cijeli paket u pozadini pokretati bez vremenskog ograničenja (`--maxWorkers=4 --testTimeout=60000`).

### L-142 — Novi e2e test rasporeda pao je dvaput na mobitelu (2026-12-20)
- What happened: novi e2e test za karticu plina (#193) pao je u CI-ju dvaput, oba puta samo u projektu „mobile”.
  Prvo je provjerio da kartica nije viša od pola karte, a to ograničenje namjerno vrijedi samo na širokom zaslonu.
  Zatim je kliknuo sredinu karte izmjerenu prije sakrivanja kartica; na mobitelu se karta tada poveća, pa klik nije
  pogodio terminal. Lokalno ga nisam mogao pokrenuti (stari e2e podaci, karta se ne učita), pa je CI bio prva provjera.
- Root cause: test sam pisao gledajući samo raspored na računalu, a e2e se vrti i na računalu i na mobitelu, s
  drugačijim dokom.
- Rule going forward: svaka mjera rasporeda u e2e testu (visina, položaj, klik na koordinatu) ili vrijedi za oba
  projekta ili je izričito vezana uz jedan (`testInfo.project.name`); koordinate se mjere nakon zadnje promjene
  rasporeda (sakrivanje kartica, otvaranje panela), nikad unaprijed.

### L-143 — Gumb u zaglavlju pomaknuo izmjerene granice, a mobitel ga skriva (2026-12-21)
- What happened: PR #199 (objava zraka) uveo je gumb „Zrak” u zaglavlje. e2e je pao dvaput. Na računalu je od
  1310 do 1360 px tražilica prekrila ime. Na mobitelu test je tražio gumb koji `WIDE_ONLY` ondje namjerno skriva.
- Root cause: granice u `Header.module.css` izmjerene su za četiri gumba (Faza 57-C1), a nisu ponovno izmjerene
  kad je dodan peti. Novi e2e test pisan je prema računalu, iako L-142 kaže da test vrijedi za oba projekta ili je
  izričito vezan uz jedan.
- Rule going forward: kad se zaglavlju doda element, ponovno se izmjeri razmak imena i tražilice za svaku širinu
  od 1280 do 1700 px po 10 px (Playwright nad lokalnim buildom) i granica se pomakne na izmjereno. Prije pisanja
  e2e testa za gumb provjeri se postoji li pravilo koje ga na mobitelu skriva (`WIDE_ONLY`).

### L-144 — Provjera formata samo na „mojim” datotekama propustila je jednu (2026-12-21)
- What happened: CI je na #209 i #210 pao na `prettier --check .` zbog jednog predugog retka u `web/src/i18n/en.ts`. Lokalno sam format provjeravao samo na datotekama koje sam nabrojao rukom, a `en.ts` na toj grani nisam naveo.
- Root cause: `prettier --check .` lokalno prijavljuje stotine datoteka zbog CRLF završetaka radne kopije, pa sam ga zamijenio ručnim popisom. Ručni popis ovisi o mom pamćenju.
- Rule going forward: prije pusha format provjeriti na svim datotekama koje grana mijenja prema bazi, uz zanemarene završetke redaka: `git diff --name-only <baza>...HEAD -- . | xargs npx prettier --check --end-of-line auto`. Popis daje git, ne ja.

### L-145 — Spremljeni primjer od šest sati nije imao sat bez vrijednosti (2026-12-21)
- What happened: čitač OpenAQ-a prošao je sve testove, a prvi pravi poziv za cijeli tjedan je odbijen: OpenAQ sat bez mjerenja vraća s `value: null`, što primjer od zadnjih šest sati nije sadržavao.
- Root cause: primjer za test izrezan je iz najsvježijeg, urednog kraja odgovora; strogi model je oblik izveo iz njega.
- Rule going forward: prije nego se čitač vanjskog izvora proglasi gotovim, pustiti ga na cijeli pravi odgovor za puni prozor koji će se u radu tražiti, i svaki nađeni oblik (prazno, null, oznaka) dodati u test.

### L-146 — Promijenjen raspored kontrola, a e2e je i dalje klikao stari gumb (2026-12-21)
- What happened: na #210 kontrole za dijeljenje na stranici usporedbi stoje otvorene u retku, bez gumba „Podijeli”. Dva testa u `e2e/compare.spec.ts` i dalje su ga klikala i istekla (desktop i mobitel). Otkrio je tek CI, jer lokalni e2e na ovom stroju ne radi.
- Root cause: jedinični testovi komponente su ažurirani, a e2e nisam pretražio po tekstu kontrole koju sam uklonio.
- Rule going forward: kad promjena uklanja ili preimenuje vidljivu kontrolu, prije pusha `grep -rn "<stari tekst>" web/e2e` i uskladiti svaki pogodak; budući da se e2e lokalno ne može pustiti, grana nije gotova dok CI e2e ne prođe.

### L-147 — Stanka između zahtjeva vrijedila je samo unutar jednoga grada (2026-12-22)
- What happened: prvi satni runovi s iszz.azo.hr dali su podatke za Zagreb i Rijeku, a Slavonski Brod, Osijek i Kutinu servis je odbio s 429. Vlasnik je to vidio kao nepotpune podatke na karti.
- Root cause: `iszz.fill` je čekao sekundu između tvari jednoga grada, ali ne prije prve tvari sljedećeg. Lokalna provjera to nije pokazala jer je između gradova trajao spori dohvat EEA-e; u CI-ju je razmak bio 0,4–0,7 s. Uz to je provjera bila jedna, na mom stroju, a ne u okruženju u kojem posao radi.
- Rule going forward: ograničenje brzine prema vanjskom servisu vrijedi za svaki zahtjev, ne za petlju u kojoj je napisano; provjerava se pozivima zaredom bez ičega između. Nakon spajanja novog izvora pročitati dnevnik prvog pravog runa (tražiti „second source failed”) prije nego se javi da radi.

### L-148 — Zbroj prenesenih bajtova mjeren u jednom pregledniku bio je prenizak (2026-12-22)
- What happened: vlasniku sam javio ukupne KB po stranici (npr. karta 955 → 654 KB) i procjenu uštede. Kad je ušteda na previewu ispala trećina očekivane, izravni dohvat pokazao je da dio s kodom karte ima 324 KB, a moje mjerenje ga je brojilo kao 0 ili 10 KB.
- Root cause: mjerio sam više stranica zaredom u istom pregledniku (novi kontekst po stranici) i zbrajao `encodedDataLength` iz `loadingFinished`. Nepromjenjive datoteke dolazile su iz predmemorije dijeljene među mjerenjima, pa je kod karte brojen samo u prvom.
- Rule going forward: prijenos mjeriti sa zasebnim preglednikom i isključenom predmemorijom za svako mjerenje, zbrajajući primljene bajtove po zahtjevu. Prije nego brojku javim, jednu poznatu veliku datoteku dohvatiti izravno i usporediti s onim što je mjerenje za nju zabilježilo. Kad se rezultat ne slaže s procjenom, prvo posumnjati u mjerenje.

### L-149 — Lokalni Python je noviji od CI-jeva: test koji prolazi lokalno može pasti u CI-ju (2026-12-22)
- What happened: test u #225 naslijedio je `DirectoryStore` (dataclass sa `slots=True`) i zvao `super().__init__`.
  Lokalno (Python 3.14) je prošao, u CI-ju (Python 3.12) pao s `TypeError: super(type, obj)`.
- Root cause: `slots=True` stvara novu klasu, pa `super()` bez argumenata u njezinim podklasama do 3.14 ne radi;
  lokalno okruženje nije ista inačica Pythona kao CI, a ja sam lokalni prolaz uzeo kao dokaz.
- Rule going forward: klase sa `slots=True` se u testovima ne nasljeđuju (zamijeniti metodu s `monkeypatch` ili
  omotati). Za pipeline je mjerodavan CI na 3.12: PR nije „provjeren” dok njegov `check` ne prođe.

### L-150 — Nova provjera „nema skupine” brojila je drugu skupinu istog imena (2026-12-23)
- What happened: na #230 nova e2e provjera da na „Zemljama usporedno” nema skupine „Razdoblje” pala je u CI-ju u oba projekta: našla je preklopnik „Mjesec / Godina”, koji se zove jednako.
- Root cause: `energyUnit` i `energyPeriod` na hrvatskom su oba „Razdoblje”; novoj skupini dao sam postojeći tekst bez provjere tko ga na kartici već nosi. Dvije skupine istog imena bile su i nedostatak za čitač zaslona.
- Rule going forward: prije nego nova kontrola dobije ime, provjeriti u `hr.ts` i `en.ts` nosi li ga na istoj kartici već neka druga. Provjera „toHaveCount(0)” traži ono što stvarno ne smije postojati (gumbe s godinama), a ne opće ime skupine.

### L-151 — Promjena adrese podataka nije stigla do datoteke koja se čuva godinu dana (2026-12-23)
- What happened: nakon prelaska na `podaci.gridatlas.eu` karta na širem prikazu nije pokazivala punionice i pisalo je da ih nema. Program karte dolazio je iz predmemorije sa starim sigurnosnim pravilom (CSP), koje novu adresu ne dopušta.
- Root cause: worker se drži pravila iz zaglavlja vlastite datoteke, a ime datoteke ovisi samo o njezinu sadržaju. Promijenilo se zaglavlje, ime nije, a čuva se godinu dana.
- Rule going forward: kad se mijenja zaglavlje za datoteke koje se trajno čuvaju, ime mora pratiti i zaglavlje (`policyTag`). Nakon takve promjene na produkciji `curl -I` svake datoteke na koju zaglavlje utječe, bez dodatka u adresi, i pregled sloja koji čita s nove adrese.

### L-152 — Poveznice provjerene samo po jednoj vrsti (2026-12-23)
- What happened: `/usporedbe/` je objavljena s devet poveznica na zemlje koje vraćaju 404 (`/proizvodnja/HR/` umjesto `/hr/`), u oba jezika. Na previewu sam provjerio samo poveznice u aplikaciju.
- Root cause: `generationCountry` prima kod malim slovima, a poziv ga je dao velikim; test je gledao samo poveznice u aplikaciju.
- Rule going forward: nova statična stranica dobiva test da svaka unutarnja poveznica postoji među stranicama builda, a na previewu se provjeri status svih njezinih poveznica, ne samo novih.

### L-153 — Otkazivanje niti oslonjeno na brzinu glavne niti (2026-12-23)
- What happened: #231 je tvrdio da se nakon greške ostali upiti ne šalju. Nit koja je pala stigla je uzeti sljedeći prije nego je glavna nit otkazala red, pa se neuspješan run gasio dvostruko dulje, a test je padao u oko 0,2 % pokretanja. U popravku sam zatim pretpostavio da se odbačeni upit uvijek čita nakon palog; ni to nije točno.
- Root cause: o redoslijedu niti zaključivao sam iz redoslijeda predaje, a on ne jamči redoslijed izvršavanja.
- Rule going forward: odluku „stani” donosi nit koja je naišla na grešku, a ishod ne smije ovisiti o tome koja je brža. Svaki test s nitima pustiti nekoliko tisuća puta prije pusha, ne jednom.

### L-154 — Test sata u zoni posjetitelja prolazio je samo u Zagrebu (2026-12-23)
- What happened: novi testovi semafora tražili su „u 09:00”; lokalno su prošli, a u CI-ju je pisalo „u 08:00” i #235 je pao.
- Root cause: kartica ispisuje sat u vremenskoj zoni računala, a CI radi u UTC-u.
- Rule going forward: očekivani sat u testu izračunaj u zoni računala ili zonu izričito zadaj; testove koji provjeravaju
  ispisan sat prije slanja pokreni i s `TZ=UTC`.

### L-155 — Opis u rezultatima pretrage završavao je na „2031.” (2026-12-23)
- What happened: opis deset hrvatskih stranica projekcija u rezultatima pretrage bio je samo „Srbija: tri scenarija do 2031.”, a 50 izvještaja i većina krovnih stranica završavali su s „…”.
- Root cause: `snippet()` je svaku točku s razmakom smatrao krajem rečenice, a hrvatski redni broj i godina imaju točku usred rečenice. Tekstovi su uz to pisani bez granice od 155 znakova, a test je provjeravao samo funkciju, ne stvarne opise.
- Rule going forward: hrvatski tekst ne dijeli se na rečenice samo po točki. Opis složen iz podataka gradi se dodavanjem cijelih rečenica (`composed`), a svaka nova vrsta stranice u svom testu zove `weakDescriptions`.

### L-156 — „Najveća elektrana u Italiji” bila je najveća među nerazvrstanima (2026-12-23)
- What happened: stranica elektrane Taranto (240 MW, tehnologija „Ostalo”) tvrdila je da je najveća elektrana u pogonu u Italiji.
- Root cause: ljestvica se računa po tehnologiji, a naziv vrste „ostalo” u rečenici je samo „elektrana”, pa je rečenica izgubila ograničenje.
- Rule going forward: rečenica o mjestu na ljestvici mora imenovati skupinu unutar koje vrijedi; skupina bez imena nema takvu rečenicu. Novi tekst iz podataka pročitati na stvarnim zapisima svake vrste, ne samo na testnima.

### L-157 — „Danas” prema dokumentu, a ne prema satu (2026-12-23)
- What happened: nakon ponoći, dok ne stigne novi satni dokument, klizač uživo jučerašnji je dan zvao „danas”, a
  semafor je za jučerašnji sat pisao „danas 6 post. bodova više”.
- Root cause: `dayOf` je dan računao prema srednjem danu dokumenta, pa je oznaka vrijedila samo dok je dokument od danas.
- Rule going forward: riječi „danas”, „jučer” i „sutra” računaju se prema satu u zoni podataka i imaju test na samoj
  ponoći; statična stranica umjesto njih piše datum.

### L-158 — Spor test popravljen u testu, a spor je bio kod (2026-12-23)
- What happened: run na glavnoj grani dvaput je pao na 5 s u `report.test.ts` i zaustavio objavu. Prvi popravak
  (#243) dijelio je izgradnju stranica unutar testa; sljedeći put pao je drugi test iste datoteke.
- Root cause: `createI18n` je pri svakom pozivu stvarao 12 formatera za imena mjeseci, a svaki datum i postotak
  još jedan. Stvaranje je sporo, pa je izgradnja 50 izvještaja trajala oko 10 s. Nije bilo izmjereno.
- Rule going forward: kad test prelazi vrijeme, prvo profilirati što troši vrijeme, pa tek onda dirati test. Formateri
  (`Intl.*`) stvaraju se jednom po jeziku.

### L-159 — „0,777 MW” na karti kao 777 MW (2026-12-24)
- What happened: pet elektrana bilo je 1000 puta prejako (Zlatoličje 777 MW, Ceršak 650 MW, Ivančica 497 MW), a četiri
  sa zapisom „0.375 MW” bile su bez snage.
- Root cause: tri znamenke iza zareza uvijek su se čitale kao tisućice, i kad broj počinje nulom. Granica najveće moguće
  snage hvata samo tisuće megavata, a zbrojeve po zemlji nitko nije uspoređivao sa službenima.
- Rule going forward: broj u tisućicama ne počinje nulom; dvosmislen zapis ostaje bez vrijednosti. Zbroj po zemlji i vrsti
  uspoređuje se s ENTSO-E-om, jer pojedinačna provjera ne vidi grešku koja izgleda kao stvarna elektrana.

### L-160 — Ista elektrana dvaput na karti (2026-12-24)
- What happened: Nikola Tesla B, Kostolac B, Kosova A, Moglicë i niz hidroelektrana bili su na karti dvaput. BiH je zato
  imala 996 MW hidroelektrana previše, a Kosovo 802 MW ugljena (dio BiH-a bio je i krivo pročitan zarez, L-159).
- Root cause: spajanje je tražilo par jedan na jedan između OSM-a i GEM-a. GEM-ova lokacija s dvije elektrane i
  elektrana koju OSM crta kao zgradu i kao krug nisu bile predviđene.
- Rule going forward: prije ručnog popisa iznimaka pogledati ima li izvor finiji podatak (GEM ima koordinate svake
  jedinice). Kad se mijenja oblik oznake zapisa, provjeriti sva mjesta koja ga čitaju: `ASSET_ID` u `web/src/domain.ts`
  tiho bi odbio novu oznaku i elektrana se na karti ne bi mogla otvoriti.

### L-161 — Nula koja znači „još nije stiglo” (2026-12-24)
- What happened: Crna Gora je uživo imala hidro i lignit 0 MW, a vjetar prijavljen, pa je sat izgledao kao 100 %
  obnovljiv. Istog jutra jedan odbijen upit za vrijeme (429) zaustavio je objavu svih mjerenja zraka.
- Root cause: ENTSO-E zna u niz upisati nule prije pravih vrijednosti, a kod je nulu uvijek čitao kao izmjerenu. U
  poslu za zrak sporedni izvor (vrijeme) mogao je srušiti glavni (mjerenja).
- Rule going forward: kad se sumnja na krivi podatak u izvoru, usporediti dvije objave istog sata iz različitog
  vremena; to pokazuje je li vrijednost privremena. Sporedni izvor ne smije zaustaviti glavni.

### L-162 — Upozorenje o ispuštenom zapisu značilo je da nedostaje elektrana od 270 MW (2026-12-24)
- What happened: Đerdap II nije bio na karti. Izgradnja ga je od studenoga navodila u upozorenju o obrisima koji se ne
  sastave (`relation/6271685`), a bilješka uz #32 kaže „nije bučno”. Đerdap I je istodobno nosio i rumunjsku polovicu.
- Root cause: provjeren je broj redaka u upozorenju, ne što je u njima. GEM je oba imao pod Rumunjskom, pa ni on nije pomogao.
- Rule going forward: svaki zapis iz upozorenja „ispušteno” provjeriti po imenu i snazi prije nego se proglasi nevažnim.
  Zbroj po državi koji odstupa od službenog tražiti i u onome čega nema, ne samo u onome što je previše.

### L-163 — Predložen lijek prije nego što je izmjereno od čega izgradnja pada (2026-12-24)
- What happened: nakon tri pada u jednom danu predložio sam ponavljanje izgradnje nekoliko sati kasnije. Logovi 44
  pokušaja pokazali su da Geofabrik odbija svih 14 računala s adresom 3.41.x ili 3.42.x, a odgovara svim ostalima.
- Root cause: dijagnostički korak (L-082) od studenoga ispisuje adresu, a nitko nije usporedio adrese kroz više izgradnji.
- Rule going forward: kad nešto pada povremeno, prije prijedloga usporediti zapise uspjelih i palih pokušaja po svemu što
  bilježe. Vrijeme publikacije ne navoditi po rasporedu, nego po stvarnim pokretanjima: GitHub kasni satima.

### L-164 — Odluka vezana uz broj zapisa koji izvor mijenja (2026-12-24)
- What happened: petnaest odluka o vjetroelektranama na moru upisano je EMODnetovim brojem (`emodnet:windfarms/584`). Usporedba
  naše kopije s današnjom objavom pokazala je da samo 76 od 103 zapisa ima isti broj i ime; nakon osvježavanja bi odluka
  spojila drugu vjetroelektranu, i to bez upozorenja. Uočeno prije PR-a.
- Root cause: funkcija se zove „A stable id”, a stalnost broja nitko nije izmjerio na dva izdanja.
- Rule going forward: prije nego što se ručna odluka veže uz id izvora, usporediti id-jeve dvaju izdanja; kad se mijenjaju,
  vezati je uz ono što ostaje (ime), a kad se to više ne nađe, odluka se prijavi kao neiskorištena.

### L-165 — „Naša kopija je zastarjela” zaključeno iz usporedbe po broju koji se mijenja (2026-12-24)
- What happened: vlasniku je kao sljedeći posao predloženo osvježavanje EMODneta jer „ima 120 zapisa, a mi 103” i „samo 76 ih se
  slaže”. Usporedba preuzetih datoteka pokazala je istih 126 vjetroelektrana s istim podacima; promijenili su se samo brojevi, a
  103 je broj nakon pravila spajanja. Preuzimanje je k tome već automatsko, svakog trećeg u mjesecu.
- Root cause: uspoređena je sirova objava s već obrađenom kartom, i to po broju zapisa.
- Rule going forward: starost izvora provjeriti usporedbom iste vrste datoteka (naša spremljena kopija prema današnjoj), po imenu ili
  sadržaju, i prvo pogledati postoji li već posao koji izvor osvježava.

### L-166 — Tekuća godina proglašena potpunom od 24. prosinca (2026-12-25)
- What happened: na gridatlas.eu je pisalo „U 2026. obnovljivi izvori dali su 68,4 %”, a godina je trajala još tjedan dana.
- Root cause: potpunost se mjerila samo pokrivenošću (98 %), koju razdoblje pri kraju prijeđe prije nego što završi. Isti je
  prag stajao na pet mjesta, svaki put bez tog pitanja.
- Rule going forward: „potpuno” znači da je razdoblje završilo i da je izviješteno. Pravilo je jedno (`isComplete` u
  `data/energy.ts`); novi prikaz ga koristi, a ne uvodi svoj prag.

### L-167 — Potpun dan ne znači da su u njemu svi izvori (2026-12-25)
- What happened: Srbija 3. 8. 2026. vodila se kao potpun dan bez lignita i gotovo bez hidra, a Crna Gora 35 dana bez lignita i hidra. Prvi popis za plan
  imao je 32 takva dana umjesto 75, a prvo pravilo je u Crnoj Gori povlačilo i stvarne vikende bez proizvodnje.
- Root cause: pokrivenost broji bilo koju vrijednost. Pravilo je podešeno na dva poznata dana, a usporedba sa sedam dana ne vidi dulju rupu.
- Rule going forward: prije plana popisati sve pojave iste vrste bez ograničenja duljine, a svako pravilo koje briše podatke provjeriti dan po dan
  na cijelom popisu (dani u tjednu, blagdani, što je bilo dan prije) prije nego što se prihvati.

### L-168 — Objavljeni podaci nisu na stranici dok se stranica ne izgradi (2026-12-26)
- What happened: trake zimskih dana spojene su 25. 12. i podaci su objavljeni za sva 22 grada, a stranica Zrak ih ni sutradan ujutro nije imala.
- Root cause: `web.yml` se pokreće nakon popisa podatkovnih poslova, a `air-update` i `energy-daily` nisu bili na njemu. Provjeren je bio podatak, a ne stranica.
- Rule going forward: posao čije podatke čitaju statične stranice ide na popis u `web.yml` (test ga čuva), a novi prikaz je gotov tek kad se vidi na
  javnoj adresi.

### L-169 — Adresa sadrži i ono što nije stanje karte (2026-12-26)
- What happened: stara poveznica `?lang=en&pic=…` otvarala je englesku kartu bez slike, a `?lang=en&sun=…` bez mjesta za sunčani sloj.
- Root cause: `canonicalUrl` je adresu slagao iznova iz stanja, a `pic` i `sun` se čitaju jednom pri otvaranju i nisu dio stanja.
- Rule going forward: preusmjeravanje mijenja samo dio adrese zbog kojeg postoji, a sve ostalo prenosi kako je napisano.

### L-170 — Test čuva datoteku samo ako ga njezina izmjena pokreće (2026-12-27)
- What happened: test koji uspoređuje vođenu priču s `overrides/geothermal.yaml` ne bi se pokrenuo u PR-u koji mijenja samo tu datoteku. Nađeno prije spajanja.
- Root cause: `web.yml` se pokreće samo za `web/**` i `pipeline/**`, a test čita datoteku izvan tih mapa.
- Rule going forward: kad test čita datoteku izvan svoje mape, ta datoteka ide i u `paths` workflowa koji ga pokreće.

### L-171 — Pogled koji čuva oznake mora znati za sve što stoji nad kartom (2026-12-27)
- What happened: u zadnjem koraku priče o geotermalnoj energiji gumb „Preuzmi bazu” prekrio je natpis „Babina Greda” na računalu. Na probnoj objavi bio je
  tik iznad gumba i zapisan je kao sitnica.
- Root cause: `freeArea` je računao samo s pločama i karticom priče (`data-map-cover`), a red gumba uz dno (`dock`) nije bio označen.
- Rule going forward: što stoji nad kartom nosi `data-map-cover` ili `data-map-foot`. Natpis koji jedva stane na jednoj veličini prozora provjerava se na više
  visina prije spajanja, jer na drugoj ne stane.

### L-172 — Novo polje označilo je sve elektrane kao izmijenjene (2026-12-27)
- What happened: objava 20261227T143727Z u kartici „Novo” kaže da je promijenjeno 13.753 elektrana, 0 bez promjene.
  Stvarno ih je 1.029, većinom premještaj u općinu.
- Root cause: `diff.py` je zanemarivao samo prazna nova svojstva, a `locationAccuracy` ima vrijednost kod svake elektrane.
  Probna izgradnja je dala iste elektrane kao objava, ali popis promjena u njoj nitko nije pogledao.
- Rule going forward: svojstvo koje objavljena izgradnja nema ne računa se kao promjena (PR #301). Uz svaku probnu izgradnju
  pogledati i broj promijenjenih u `diff.json`, ne samo podatke.

### L-173 — Zaglavlje se preklapalo između širina koje je test mjerio (2026-12-28)
- What happened: polje za pretraživanje prekrivalo je kraj logotipa, opis ili gumb „Karta” na 900–1045 i 1481–1539 px (i na 1536 px, čestoj širini prijenosnika), a gumbi stranica logotip na 480–515 px. Test „the search never covers the name” prolazio je cijelo vrijeme.
- Root cause: test je mjerio šest širina (1100–1600), samo hrvatski i samo ime bez opisa. Preklapanje nastaje tik iznad širine na kojoj se nešto sakrije, a baš te širine nisu bile na popisu.
- Rule going forward: kad se mijenja zaglavlje ili prag u CSS-u, izmjeriti cijeli raspon od 1700 do 320 px na oba jezika, a u test staviti širine odmah iznad i ispod svakog praga i sve susjedne dijelove, ne samo jedan par.

### L-174 — Razmak izmjeren bez podatka tko sve smije na odmorište (2026-12-28)
- What happened: vlasniku je kao najduža dionica bez brze punionice na A1 prema Zagrebu navedeno 164 km. Točno je 126 km: Rašćane Gornje služe obama smjerovima. Isto mjerenje brojalo je i
  Teslinu punionicu uz izlaz Otočac kao odmorište, a nije vidjelo južni dio A7.
- Root cause: smjer je izveden samo iz geometrije, a karta ne kaže da se na odmorište može iz oba smjera. Brojka je iznesena prije usporedbe s HAC-ovom tablicom.
- Rule going forward: brojku o „najvećem razmaku” ne iznositi prije usporedbe svakog retka sa službenim popisom; jedno propušteno mjesto mijenja upravo nju.

### L-175 — Postotak od gotovo ničega čitao se kao nagli rast (2026-12-28)
- What happened: Usporedbe su uživo pisale „Nafta +1.838,9 %” za rast s 0,9 na 16,8 GWh, a mjesečni izvještaji „novo” za izvor koji je godinu ranije samo mirovao (geotermalna s 0 na nekoliko MWh).
- Root cause: jedina zaštita bila je od dijeljenja s nulom. Nitko nije pitao vrijedi li postotak od osnovice koja je desettisućiti dio ukupne proizvodnje.
- Rule going forward: promjena izvora ide kroz `sourceChange` (`compare.ts`): ispod 0,1 % proizvodnje polaznog razdoblja piše se razlika u količini. Uz svaki novi stupac promjene pogledati najveću vrijednost
  u objavljenim podacima, ne samo tipičnu. Ni naslov s dvije krajnosti ne smije zvučati kao kretanje: „najviše … najmanje …”, ne „od … do …”.

### L-176 — Tekstualna kopija ispustila je retke tablice bez greške (2026-12-29)
- What happened: tablice stranice „Obećano i izgrađeno” u kopiji `index.md` imale su samo zaglavlje. Nađeno pregledom kopije prije PR-a.
- Root cause: `markdown.ts` tražio je točno `<tr>`, a redci imaju `id` da se na njih može doći poveznicom. Test provjerava da ne ostane oznaka, ne da ništa ne nedostaje.
- Rule going forward: kad HTML dobije novi oblik (atribut, oznaku), pročitati i tekstualnu kopiju, a u test staviti barem jedan redak koji u njoj mora pisati.

### L-177 — Odobreni plan tražio je brojku koju ciljna stranica zabranjuje (2026-12-29)
- What happened: plan stranice za novinare predvidio je „grad s najviše loših dana” i broj probijenih rokova „od svih s rokom”. Stranice `/zrak/` i `/obecano-i-izgradeno/` izričito pišu da se to iz njihovih podataka ne može zaključiti. Nađeno prije koda.
- Root cause: nalazi su birani po tome što je zanimljivo, a ne po tome što ciljna stranica dopušta reći.
- Rule going forward: prije nego što se brojka izvuče na drugu stranicu, pročitati ograde stranice s koje dolazi; izvučena rečenica smije reći samo ono što i ona, po mogućnosti istom funkcijom.

### L-178 — Jedan test od četiri slike rušio je objavu na sporom poslužitelju (2026-12-29)
- What happened: `daycard.spec.ts` je u jednom testu crtao i spremao četiri slike. Na sporom poslužitelju prešao je 45 s i zaustavio objavu #329, iako u kodu nije bilo greške.
- Root cause: provjere su se dodavale istom testu sa svakom novom slikom, a rok od 45 s vrijedi za cijeli test.
- Rule going forward: nova slika ili prikaz dobiva svoj test sa zajedničkim otvaranjem u pomoćnoj funkciji; rok se ne produljuje da bi test prošao.

### L-179 — Odluka vezana uz id zapisa prestala je vrijediti bez greške (2026-12-30)
- What happened: podjela HE Dubrovnik na dva agregata nije se primijenila u probnoj izgradnji, pa je BiH ostala bez 126 MW. Nađeno je slučajno, provjerom županija; javljala ju je samo stavka u `unusedOverrides`.
- Root cause: odluka je elektranu tražila po id-u zapisa na karti. Kad je OSM promijenio vrstu relacije, zapis je dobio drugi id, iako je elektrana ista.
- Rule going forward: ručna odluka traži objekt po njegovu izvoru, ne po id-u koji ovisi o spajanju. U svakoj probnoj i tjednoj izgradnji pogledati je li `unusedOverrides` prazan.

### L-180 — Elektrana prepoznata samo po imenu ili procijenjenom mjestu (2026-12-30)
- What happened: vlasniku je javljeno da nedostaju tri HEP-ove elektrane, a dvije su bile na karti, 0,7 i 0,8 km od svojih naselja, pod GEM-ovim imenima po županiji. Zatim je HEP-ova snaga SE Stankovci upisana istoimenoj elektrani tvrtke Soltech; testovi i zbroj to nisu mogli uhvatiti, vidjelo se tek u ispisu svih zapisa s tim imenom.
- Root cause: pretraga je krenula od koordinata procijenjenih napamet i od imena koje GEM nema. Kod Stankovaca nisu pogledani operator ni drugi zapisi istog imena.
- Rule going forward: prije tvrdnje da nešto nedostaje, položaj naselja uzeti iz izvora i tražiti po vrsti i udaljenosti, ne po imenu. Prije upisa vlasnikova podatka ispisati sve zapise s tim imenom i provjeriti operatora.

### L-181 — Pogrešna država najavljena kao pogrešan zbroj (2026-12-31)
- What happened: vlasniku je rečeno da pet elektrana s krivom državom kvari zbrojeve snage triju zemalja i stranice županija. Mjerenje je pokazalo da nijedna nema upisanu snagu, a stranice županija ih već izostavljaju.
- Root cause: posljedica je zaključena iz starog nalaza, bez pogleda u same zapise.
- Rule going forward: prije nego što se popravak predloži zbog učinka, učinak izmjeriti na zapisima (koliko objekata, koliko megavata, na kojoj stranici se vidi).

### L-182 — Testni podaci stranice imaju svoj ulaz u izgradnju (2026-12-31)
- What happened: #346 je pao u `e2e`, iako su lokalno prošli pytest i mypy. `pipeline/scripts/web_fixture.py` gradi kartu s izmišljenim državama, a novo pravilo ispravljalo ih je pravom Hrvatskom.
- Root cause: ista smetnja već je bila popravljena u `conftest.py`, ali nisu potraženi drugi pozivi `build.build` izvan testova.
- Rule going forward: kad se mijenja što izgradnja uzima samo od sebe, pregledati sve pozive `build.build` i `load_index`, i u `pipeline/scripts`, te lokalno pokrenuti `web_fixture.py` (na Windowsima smije stati tek na `tippecanoe`). Tipove provjeravati kao CI: `mypy src tests scripts`; prvi popravak pao je upravo na tome.

### L-183 — Zajednički kod mijenja i ono što plan nije spomenuo (2026-12-31)
- What happened: plan za prekogranične vodove rekao je da se plinovodi ne diraju. Probna izgradnja pokazala je deset plinovoda s drugom državom, od toga jedan pogrešan (Virje–Lendava uz tromeđu).
- Root cause: `countries_of_line` računa zemlje i za plinovode i za distribucijske vodove, a mjereni su samo vodovi od 110 kV naviše. Komad zemljišta na tromeđi dodjeljivao se cijeli jednom susjedu prema jednoj točki.
- Rule going forward: prije tvrdnje „ne dira se” potražiti sve pozive promijenjene funkcije i izmjeriti svaki sloj koji je koristi. Kod dodjele površina provjeriti i komade koji diraju više susjeda.
