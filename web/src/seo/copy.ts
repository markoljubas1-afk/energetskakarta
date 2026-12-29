/**
 * The prose of the static pages, per language. It lives here rather than in the i18n dictionary
 * because these are paragraphs and question–answer pairs, not labels.
 */
import { SCOPE_COUNT_WORD, type CountryCode, type Technology } from "../domain";
import type { Lang } from "../state/url";
import { composed } from "./markup";

/** A topic page per country: one per plant technology, plus substations, data centres and extraction sites. */
/** The author's public contact and KEKS Pay tag, shown at their request (2026-11-16). */
/**
 * "HE Velika: hidroelektrana 276 MW, Hrvatska"; a name that already says what it is keeps the title from
 * saying it twice ("Hidroelektrana Zakučac: 538 MW, Hrvatska", Faza 51-4).
 */
export function assetTitle(name: string, kind: string, figure: string, country: string): string {
  const what = [saysKind(name, kind) ? "" : kind, figure].filter(Boolean).join(" ");
  return `${name}${what ? `: ${what}` : ""}${country ? `, ${country}` : ""}`;
}

/** Whether `name` already says `kind` ("Sunčana elektrana Aprilia-5" says "elektrana"). */
function saysKind(name: string, kind: string): boolean {
  return kind !== "" && name.toLocaleLowerCase().includes(kind.toLocaleLowerCase());
}

/** "Elektrana HE Velika", but "Sunčana elektrana Aprilia-5", not "Elektrana Sunčana elektrana …" (Faza V-1). */
function kindAndName(kind: string, name: string): string {
  return saysKind(name, kind) ? name : `${kind} ${name}`;
}

export const AUTHOR = { email: "marko.ljubas1@gmail.com", keksTag: "#markol363" } as const;

export type HubKey = Technology | "substations" | "datacenters" | "extraction";

/** A plant topic's figures, already formatted; a capacity is null when no plant of that status states one. */
export interface PlantFigures {
  operating: string;
  operatingMw: string | null;
  construction: string;
  constructionMw: string | null;
  planned: string;
  plannedMw: string | null;
  /** whether anything is under construction or planned at all */
  pipeline: boolean;
}

/** A country's main figures, already formatted with their nouns; null when the build has none. */
export interface CountryFigures {
  /** "5,6 GW (123 elektrane)" */
  operating: string | null;
  lineKm: string | null;
  substations: string | null;
}

/** "Hrvatska: a, b, c." or, with no figure at all, the country with what the page is about. */
function countryLine(country: string, figures: (string | null)[], otherwise: string): string {
  const known = figures.filter((figure) => figure !== null);
  return `${country}: ${known.length > 0 ? known.join(", ") : otherwise}.`;
}

/** "Najveća hidroelektrana u pogonu u Hrvatskoj po upisanoj snazi", "2. najveća …" */
function rankedHr(ordinal: string | null, kind: string, where: string, masculine: boolean): string {
  const largest = masculine ? "najveći" : "najveća";
  const first = largest.charAt(0).toUpperCase() + largest.slice(1);
  return `${ordinal === null ? first : `${ordinal} ${largest}`} ${kind}${where} po upisanoj snazi`;
}

/** "The largest operating wind farm in Croatia by recorded capacity", "The 2nd largest …" */
function rankedEn(ordinal: string | null, kind: string, where: string): string {
  return `The ${ordinal === null ? "" : `${ordinal} `}largest ${kind} ${where} by recorded capacity`;
}

export interface Faq {
  question: string;
  answer: string;
}

export interface Copy {
  /** appears in <title> and og:title of the home and about pages */
  siteTitle: string;
  siteDescription: string;
  /** the home page's description in search results: 155 characters at most */
  metaDescription: string;
  /** schema.org Dataset keywords and measured variables */
  keywords: string[];
  variables: string[];
  about: {
    title: string;
    intro: string[];
    whatHeading: string;
    what: string[];
    /** who the map is for, how to read it, how it is made, what it is not, and where to correct a mistake */
    purposeHeading: string;
    purpose: string[];
    readingHeading: string;
    reading: string[];
    methodHeading: string;
    method: string[];
    limitsHeading: string;
    limits: string[];
    fixHeading: string;
    fix: string;
    authorHeading: string;
    authorSupportHeading: string;
    author: string[];
    authorContact: string;
    authorQrAlt: string;
    authorKeksTag: string;
    sourcesHeading: string;
    updatesHeading: string;
    updates: string;
    downloadsHeading: string;
    downloadsNote: string;
    faqHeading: string;
    faq: Faq[];
    /** shown only when the support page is on (Faza 24) */
    supportHeading: string;
    support: string;
  };
  country: {
    /** "{country}: elektrane, dalekovodi i trafostanice" */
    title: (country: string) => string;
    /** the country's own figures first; a figure the build does not have is null and left out */
    description: (country: string, figures: CountryFigures) => string;
    heading: (country: string) => string;
    intro: (country: string, operatingMw: string, plants: string, lineKm: string) => string;
    capacityHeading: string;
    linesHeading: string;
    /** said in place of a table that would have no rows (Faza 58-A) */
    noPlants: string;
    noLines: string;
    openMap: string;
    /** the section linking the country's generation page and the price page (17-10) */
    energyHeading: string;
  };
  asset: {
    /**
     * detail and country may be empty: the sentence must still read well. `facts` are whole sentences, the
     * most telling first; `before` opens it ("Planirano: ").
     */
    description: (
      kind: string,
      name: string,
      detail: string,
      country: string,
      facts?: readonly string[],
      before?: string,
    ) => string;
    /** "HE X: hidroelektrana 120 MW, Hrvatska"; figure and country may be empty */
    title: (name: string, kind: string, figure: string, country: string) => string;
    /** a city page is about consumption by purpose, and its title says so */
    cityTitle: (name: string, country: string) => string;
    /** lower-case singular for titles: a plant by its technology, the other kinds as they are */
    plant: Record<Technology, string>;
    substation: string;
    datacenter: string;
    /** links from an asset to the topic page it belongs to and to its country */
    allOfKind: string;
    countryOverview: string;
    /** what the complete record adds (Faza 17-11) */
    more: {
      status: string;
      operator: string;
      year: string;
      voltages: string;
      sources: string;
      nearby: string;
      /** `operating`: the ranking counts operating plants only (when the full records are loaded) */
      rank: (
        rank: number,
        ordinal: string,
        kind: string,
        inCountry: string,
        of: string,
        masculine: boolean,
        operating: boolean,
      ) => string;
      /** the rank alone, for the description: "2. najveća hidroelektrana u pogonu u Hrvatskoj po upisanoj snazi." */
      rankShort: (
        rank: number,
        ordinal: string,
        kind: string,
        inCountry: string,
        masculine: boolean,
        operating: boolean,
      ) => string;
      since: (year: string) => string;
      share: (percent: string, inCountry: string) => string;
      /** on an expansion's page, the plant that runs; on that plant's page, its expansions (Faza V-2) */
      expansionOf: string;
      expansions: string;
    };
    openMap: string;
    /** on a city's page: the house with panels, opened on that city */
    homeHere: string;
    onOsm: string;
    coordinates: string;
    /** in place of the coordinates when the source knows only the area */
    approximately: (lat: string, lon: string, municipality: string | null, ofProject: boolean) => string;
    sources: string;
  };
  cities: {
    title: string;
    description: string;
    heading: string;
    intro: string[];
    columns: {
      city: string;
      country: string;
      year: string;
      population: string;
      electricity: string;
      lighting: string;
      transport: string;
    };
    perCapita: string;
    note: string;
    /** heading of the sector table on a city page */
    sectorsHeading: string;
    sectorColumns: { sector: string; electricity: string; share: string };
  };
  api: {
    title: string;
    description: string;
    heading: string;
    intro: string[];
    endpointsHeading: string;
    endpoints: { index: string; country: string; asset: string; cities: string; feed: string };
    exampleHeading: string;
    /** before a real address of a templated one: "Na primjer:" */
    exampleLabel: string;
    rulesHeading: string;
    rules: string[];
  };
  hub: {
    plural: Record<HubKey, string>;
    /** "u Hrvatskoj" / "in Croatia": Croatian needs the locative, so it is spelled out per country */
    inCountry: Record<CountryCode, string>;
    title: (plural: string, where: string) => string;
    description: (plural: string, where: string, count: string, total: string | null) => string;
    /** the citable line on top of the list; total is the summed capacity, when the kind has one */
    lead: (count: string, total: string | null) => string;
    truncated: (shown: string, total: string) => string;
    /** the tiles on top of a topic page (D4) */
    figures: { count: string; total: string; largest: string };
    /** the section of the country page that links its topic pages */
    sectionHeading: string;
    /** next to a plant topic's link: how many run, the figure the topic page opens with (Faza V-2) */
    inOperation: (count: string) => string;
    columns: {
      name: string;
      capacity: string;
      voltage: string;
      kind: string;
      substance: string;
      country: string;
      status: string;
    };
    /** a plant topic page tells what runs from what is only built or planned (Faza V-2) */
    plants: {
      /**
       * the figures come from the build's statistics, so they match the country page; no build day here: it
       * would change the page every week (lastmod, IndexNow), and the footer already gives the data's date
       */
      lead: (figures: PlantFigures) => string;
      description: (plural: string, where: string, figures: PlantFigures) => string;
      /** the list has the plants with a name; the statistics count those without one too */
      unnamed: (listed: string, operating: string) => string;
      operatingHeading: string;
      pipelineHeading: string;
      /** the projects' list: not running; the page adds that some are never built (i18n plannedNote) */
      pipelineNote: string;
      figures: { operating: string; operatingMw: string; largest: string };
    };
  };
  largest: {
    title: string;
    description: string;
    heading: string;
    lead: (count: string) => string;
    linkText: string;
    /** the second table: the largest projects that do not run yet (Faza V-2) */
    pipelineHeading: string;
    pipelineLead: (count: string) => string;
  };
  home: {
    countriesHeading: string;
    columns: { country: string; operating: string; plants: string };
    more: string;
    /** the paragraph under the title of the home page for readers without JavaScript (English: on /en/) */
    intro: string;
    /** og:description of the home page */
    shareDescription: string;
  };
  notFound: { title: string; heading: string; text: string; textOther: string; linksHeading: string };
  breadcrumbHome: string;
  nav: {
    map: string;
    about: string;
    learn: string;
    reports: string;
    author: string;
    countries: string;
    cities: string;
    api: string;
    /** the page for journalists and researchers */
    press: string;
    otherLang: string;
  };
  footer: string;
  labels: {
    technology: string;
    operating: string;
    /** in place of a power figure when the sources state none for any plant of that kind */
    notStated: string;
    plants: string;
    voltage: string;
    km: string;
    substations: string;
    datacenters: string;
    status: string;
    capacity: string;
    power: string;
    country: string;
    kind: string;
    substance: string;
  };
}

const hr: Copy = {
  siteTitle: "GridAtlas",
  keywords: [
    "elektrane",
    "dalekovodi",
    "trafostanice",
    "elektroenergetska mreža",
    "obnovljivi izvori",
    "otvoreni podaci",
    "Hrvatska",
    "jugoistočna Europa",
  ],
  variables: ["instalirana snaga (MW)", "napon (kV)", "duljina vodova (km)", "status objekta"],
  metaDescription: `Otvorena karta elektrana, dalekovoda, trafostanica i plinovoda Hrvatske i regije, ${SCOPE_COUNT_WORD.hr} zemalja, s podacima uživo. Besplatno, pod otvorenom licencom.`,
  siteDescription:
    "Otvorena karta elektrana, dalekovoda, trafostanica, cjevovoda i podatkovnih centara Hrvatske i regije. Obuhvaća Hrvatsku, Sloveniju, Mađarsku, Srbiju, BiH, Crnu Goru, Italiju, Austriju, Albaniju i Kosovo. Podaci OpenStreetMap, Global Energy Monitor i ENTSO-E, tjedno ažurirani, za preuzimanje pod otvorenom licencom.",
  about: {
    title: "O karti: izvori, licence i način rada",
    intro: [
      "GridAtlas je regionalna energetska karta: otvoren i besplatan prikaz elektroenergetske infrastrukture Hrvatske i šire regije (Slovenije, Mađarske, Srbije, Bosne i Hercegovine, Crne Gore, Italije, Austrije, Albanije i Kosova).",
      "Prikazuje elektrane po tehnologiji i snazi, dalekovode i kabele po naponu, trafostanice, plinovode i naftovode, vjetroelektrane na Jadranu, podatkovne centre, punionice za električna vozila, naftne i plinske bušotine, platforme i rudnike, dnevnu proizvodnju plina po zemlji te satne tokove struje preko granica i cijene na dan-unaprijed tržištima.",
    ],
    whatHeading: "Koje podatke karta sadrži",
    what: [
      "Elektrane: tehnologija, instalirana snaga, status (u pogonu, u izgradnji, planirano), operator i godina puštanja u rad, gdje je poznata.",
      "Dalekovodi i kabeli: napon, broj strujnih krugova, istosmjerni (HVDC) i prekogranični vodovi; zasebno i distribucijska mreža srednjeg i niskog napona.",
      "Trafostanice s najvišim naponom, cjevovodi (plin, nafta) i planirane vjetroelektrane na moru, podatkovni centri s objavljenom snagom, punionice s brojem mjesta, crpilišta i rudnici prema sirovini (samo lokacija, bez proizvodnje).",
      "Uživo: satni neto tokovi između zemalja i cijene struje po satu, te proizvodnja i potrošnja po mjesecima i godinama.",
      "Kvaliteta zraka: satne vrijednosti PM2.5, PM10 i NO2 za gradove Hrvatske i regije u razredima europskog indeksa kvalitete zraka (EEA), uz vrijeme i granični sloj, te stranica „Zrak” sa zimama prema validiranim mjerenjima.",
    ],
    purposeHeading: "Čemu karta služi",
    purpose: [
      "Tko planira elektranu ili veći priključak vidi gdje su dalekovodi i trafostanice te, za Hrvatsku, koliko slobodnog kapaciteta objavljuje HEP ODS.",
      "Novinari, studenti i istraživači dobivaju brojke s izvorom i datumom, koje se mogu citirati, preuzeti i provjeriti.",
      "Svi ostali mogu vidjeti odakle dolazi struja: što je izgrađeno, gdje i kada, i što se u mreži događa ovaj sat.",
    ],
    readingHeading: "Kako čitati kartu",
    reading: [
      "Boja voda i trafostanice označava napon, a boja elektrane tehnologiju. Legenda je uvijek na karti.",
      "Površina kruga elektrane raste sa snagom. Puni krug je elektrana u pogonu; prazan prsten ili isprekidana crta je ono što je u izgradnji ili planirano.",
      "Karta se otvara samo s dalekovodima. Ostali slojevi uključuju se u popisu slojeva, a pretraga i poveznice sami uključe sloj onoga što otvaraju.",
      "Slobodni kapacitet: crveno znači da trafostanica prema objavi HEP ODS-a nema mogućnosti prihvata, zeleno da ima, izraženije što je kapacitet veći.",
      "Tokovi uživo su neto razmjena između dviju zemalja u jednom satu: strelica pokazuje smjer, a debljina snagu.",
      "Vremeplov pokazuje koje su elektrane radile u odabranoj godini.",
    ],
    methodHeading: "Kako karta nastaje",
    method: [
      `Jednom tjedno preuzimaju se podaci OpenStreetMapa za svih ${SCOPE_COUNT_WORD.hr} zemalja i iz njih se izdvajaju elektrane, vodovi, trafostanice i ostali objekti.`,
      "Elektrane se uparuju s bazom Global Energy Monitor. Gdje se zapisi poklapaju, objekt nosi oba izvora; što postoji samo u jednom, ostaje označeno tim izvorom.",
      "Svaki zapis prolazi provjere. Snaga koja je nemoguća za tu vrstu elektrane ne prikazuje se, a lokacija koja ne odgovara navedenoj zemlji ispravlja se ili izostavlja. Ništa se ne procjenjuje ni ne nadopunjuje.",
      "Nova objava uspoređuje se s prethodnom. Ako provjere ne prođu ili broj objekata neobjašnjivo padne, objava se odbija i na karti ostaje zadnja ispravna.",
      "Uz svaki objekt ostaje zapisano odakle je podatak, pod kojom licencom i kada je preuzet.",
    ],
    limitsHeading: "Što karta nije",
    limits: [
      "Nije službeni registar. Podaci dolaze iz otvorenih izvora i mogu kasniti za stanjem na terenu ili biti nepotpuni.",
      "Zbroj snage je donja granica: zbraja se samo ono što je u izvorima upisano.",
      "Slobodni kapaciteti su informativni i ne jamče priključenje; mjerodavan je HEP ODS.",
      "Struja se u mreži miješa, pa karta ne tvrdi iz koje elektrane dolazi struja u pojedino mjesto.",
    ],
    authorHeading: "Tko stoji iza GridAtlasa",
    authorSupportHeading: "Podrška i kontakt",
    author: [
      "Ovo je isključivo neovisni hobi projekt. Karta je potpuno besplatna, nema oglasa, ne tražim komercijalna sponzorstva i na njoj se ne zarađuje. Sve što vidite temelji se na otvorenim izvorima podataka.",
      "Ako vam se sviđa to što radim i želite mi simbolično pomoći u pokrivanju troškova servera i daljnjeg razvoja, možete me „počastiti kavom” putem dobrovoljne donacije preko KEKS Paya. Naravno, bez ikakve obveze – projekt je i ostaje besplatan za sve.",
      "Ako ste uočili nešto što ne štima ili imate ideju što bi još vrijedilo prikazati, javite se. Svaka poruka je dobrodošla!",
    ],
    authorContact: "Kontakt: Marko Ljubas, e-mail",
    authorQrAlt: "QR kod za donaciju preko KEKS Paya",
    authorKeksTag: "KEKS tag",
    fixHeading: "Našli ste grešku?",
    fix: "Većina podataka dolazi iz OpenStreetMapa, koji svatko može urediti. Ispravak upisan ondje pojavit će se na karti nakon sljedećeg tjednog osvježavanja, i od njega imaju korist svi koji te podatke koriste.",
    sourcesHeading: "Izvori i licence",
    updatesHeading: "Koliko su podaci svježi",
    updates:
      "Podaci iz OpenStreetMapa obnavljaju se tjedno, tokovi i cijene svaki sat, mjesečna proizvodnja svaki dan. Datum zadnje obnove piše na karti, a svaka objava sadrži izvještaj o tome što je dodano, promijenjeno i uklonjeno.",
    downloadsHeading: "Preuzimanje baze",
    downloadsNote:
      "Cijela baza može se preuzeti kao NDJSON (jedan zapis po retku). Baza je pod licencom ODbL, ali sadrži i zapise TransitionZero Solar Asset Mappera (preko Global Energy Monitora) pod CC BY-NC 4.0, pa je preuzimanje u cjelini dopušteno samo za nekomercijalnu upotrebu. Uz svaki zapis stoje izvor i licenca: zapisi bez oznake CC-BY-NC-4.0 smiju se koristiti i komercijalno pod ODbL-om.",
    faqHeading: "Česta pitanja",
    supportHeading: "Podrška i partneri",
    support:
      "Karta je neovisan projekt otvorenih podataka, besplatna i bez oglasa. Kako je podržati i tko je podržava:",
    faq: [
      {
        question: "Odakle karti podaci o elektranama i dalekovodima?",
        answer:
          "Iz OpenStreetMapa (licenca ODbL), dopunjeno bazom Global Energy Monitor (CC BY 4.0) za snagu i status većih elektrana te EMODnet-om za objekte na moru. Uz svaki objekt na karti navedeni su njegovi izvori.",
      },
      {
        question: "Je li karta potpuna?",
        answer:
          "Nije, i to je vidljivo: snaga se zbraja samo gdje je upisana, a pregled po zemlji pokazuje koliko elektrana nema upisanu snagu. Pokrivenost distribucijske mreže i punionica razlikuje se po zemljama.",
      },
      {
        question: "Smijem li podatke koristiti u vlastitom projektu?",
        answer:
          "Da, za nekomercijalnu upotrebu uz navođenje izvora: baza je pod licencom ODbL, a dio solarnih zapisa (TransitionZero Solar Asset Mapper, CC BY-NC 4.0) dopušta samo nekomercijalnu upotrebu, pa to vrijedi za preuzimanje u cjelini. Licenca je navedena uz svaki zapis; zapisi bez CC BY-NC smiju se koristiti i komercijalno pod ODbL-om. Kod stranice je pod licencom MIT.",
      },
      {
        question: "Koliko često se karta ažurira?",
        answer:
          "OpenStreetMap podaci tjedno, tokovi struje i cijene svaki sat, proizvodnja po mjesecima svaki dan.",
      },
      {
        question: "Kako ispraviti grešku na karti?",
        answer:
          "Objekti iz OpenStreetMapa ispravljaju se u OpenStreetMapu; uz svaki takav objekt stoji poveznica. Ispravak se pojavi na karti nakon sljedeće tjedne obnove.",
      },
      {
        question: "Šalje li kartica „Kod mene” moju lokaciju?",
        answer:
          "Samo ako to dopustiš u pregledniku. Tada karta pošalje Open-Meteu (vremenski podaci, CC BY 4.0) koordinate zaokružene na dvije decimale, oko kilometar točnosti, samo za procjenu sunčeve energije; lokacija se ne sprema i ne šalje nikamo drugdje. Bez dopuštenja koristi se središte karte.",
      },
    ],
  },
  country: {
    title: (country) => `${country}: elektrane, dalekovodi i trafostanice`,
    description: (country, { operating, lineKm, substations }) =>
      `${countryLine(
        country,
        [operating && `snaga u pogonu ${operating}`, lineKm && `dalekovodi ${lineKm}`, substations],
        "elektrane, dalekovodi, trafostanice i podatkovni centri na karti",
      )} Elektrane po tehnologiji i vodovi po naponu, otvoreni podaci.`,
    heading: (country) => `Energetska infrastruktura: ${country}`,
    intro: (country, operatingMw, plants, lineKm) =>
      `${country} ima ${operatingMw} instalirane snage u pogonu i ${lineKm} dalekovoda u pogonu. Elektrane u pogonu zabilježene na karti: ${plants}. Brojke su zbroj onoga što je upisano u izvorima, pa su donja granica stvarnog stanja.`,
    capacityHeading: "Instalirana snaga po tehnologiji",
    linesHeading: "Dalekovodi u pogonu po naponu",
    noPlants: "Na karti još nema elektrana iz ove zemlje.",
    noLines: "Na karti još nema dalekovoda iz ove zemlje.",
    openMap: "Otvori na karti",
    energyHeading: "Proizvodnja struje i cijene",
  },
  asset: {
    description: (kind, name, detail, country, facts = [], before = "") =>
      composed(
        `${before}${kindAndName(kind, name)}${detail ? ` (${detail})` : ""}${country ? `, ${country}` : ""}.`,
        [...facts, "Podaci, izvori i položaj na GridAtlasu."],
      ),
    title: (name, kind, figure, country) => assetTitle(name, kind, figure, country),
    cityTitle: (name, country) => `${name}: potrošnja struje po namjeni${country ? `, ${country}` : ""}`,
    plant: {
      hydro: "hidroelektrana",
      pumped_storage: "reverzibilna hidroelektrana",
      solar: "sunčana elektrana",
      wind: "vjetroelektrana",
      nuclear: "nuklearna elektrana",
      gas: "plinska elektrana",
      coal: "elektrana na ugljen",
      lignite: "elektrana na lignit",
      oil: "elektrana na naftu",
      biomass: "elektrana na biomasu",
      geothermal: "geotermalna elektrana",
      battery: "baterijski spremnik",
      other: "elektrana",
    },
    substation: "trafostanica",
    datacenter: "podatkovni centar",
    allOfKind: "Sve iz iste skupine",
    countryOverview: "Pregled zemlje",
    more: {
      status: "Status",
      operator: "Operator",
      year: "Godina puštanja u pogon",
      voltages: "Naponi",
      sources: "Izvori i licence",
      nearby: "U blizini",
      rank: (rank, ordinal, kind, inCountry, of, masculine, operating) => {
        const where = `${operating ? " u pogonu" : ""} ${inCountry}`;
        const among = `(od ${of}${operating ? " u pogonu" : ""} s upisanom snagom)`;
        return `${rankedHr(rank === 1 ? null : ordinal, kind, where, masculine)}${of === "1" ? "" : ` ${among}`}.`;
      },
      rankShort: (rank, ordinal, kind, inCountry, masculine, operating) =>
        `${rankedHr(rank === 1 ? null : ordinal, kind, `${operating ? " u pogonu" : ""} ${inCountry}`, masculine)}.`,
      since: (year) => `U pogonu od ${year}.`,
      share: (percent, inCountry) => `To je ${percent} snage u pogonu zabilježene ${inCountry}.`,
      expansionOf: "Elektrana u pogonu",
      expansions: "Proširenja u izgradnji i planirana",
    },
    openMap: "Prikaži na karti",
    homeHere: "Kuća s panelima na ovom mjestu: kamo ide struja",
    onOsm: "Pogledaj ili ispravi u OpenStreetMapu",
    coordinates: "Položaj",
    approximately: (lat, lon, municipality, ofProject) =>
      municipality
        ? `u općini ${municipality} (približno ${lat}, ${lon}); točno mjesto nije poznato`
        : ofProject
          ? `približno ${lat}, ${lon}; izvor ne navodi točno mjesto, točka pokazuje područje projekta`
          : `približno ${lat}, ${lon}; izvor ne navodi točno mjesto, elektrana može biti i desetke kilometara dalje`,
    sources: "Izvori",
  },
  cities: {
    title: "Registar gradova: potrošnja struje po namjeni",
    description:
      "Koliko struje troše gradovi Hrvatske i regije: javna rasvjeta, javni prijevoz, zgrade i industrija, iz inventara samih gradova. Inventari su predani Sporazumu gradonačelnika; otvoreni podaci JRC-a (CC BY 4.0).",
    heading: "Registar gradova: potrošnja struje po namjeni",
    intro: [
      "Gradovi koji su potpisali Sporazum gradonačelnika predaju inventar potrošnje energije po sektoru i energentu. Ovaj registar izdvaja struju: ukupno te za javnu rasvjetu i javni prijevoz, uz godinu na koju se inventar odnosi.",
      "Registar nije mjerenje uživo: svaki grad ima jednu ili nekoliko godina inventara, a grad koji nije predao inventar nije naveden. Brojke su onakve kakve ih je grad prijavio.",
    ],
    columns: {
      city: "Grad",
      country: "Zemlja",
      year: "Godina",
      population: "Stanovnika",
      electricity: "Struja ukupno (MWh/god)",
      lighting: "Javna rasvjeta (MWh/god)",
      transport: "Javni prijevoz (MWh/god)",
    },
    perCapita: "po stanovniku",
    note: "Izvor: Sporazum gradonačelnika / Zajednički istraživački centar EK (JRC), CC BY 4.0. Sektori koje grad nije prijavio ostaju prazni.",
    sectorsHeading: "Struja po namjeni",
    sectorColumns: { sector: "Namjena", electricity: "MWh/god", share: "Udio" },
  },
  api: {
    title: "Otvoreni JSON (API) i feed promjena",
    description:
      "Statične JSON datoteke po zemlji, objektu i gradu te Atom feed promjena, obnovljeni sa svakim buildom podataka. Za skripte, AI agente i ugradnju bez skidanja cijele baze.",
    heading: "Otvoreni JSON i feed promjena",
    intro: [
      "Uz svaki build podataka objavljuju se statične JSON datoteke: sažetak po zemlji, po većem objektu i registar gradova. Datoteke su bez prijave, s CORS zaglavljem, pa ih smije čitati bilo koja stranica ili skripta. Potpuni zapisi sa svom provenijencijom ostaju u NDJSON preuzimanjima na koja svaka datoteka upućuje.",
      "Atom feed nosi izvještaj o tome što je dodano, promijenjeno i uklonjeno od prošle objave, s poveznicama na kartu.",
    ],
    endpointsHeading: "Adrese",
    endpoints: {
      index: "popis svega, verzija builda, licence i preuzimanja",
      country: "sažetak zemlje: snaga po tehnologiji, km vodova, trafostanice, podatkovni centri",
      asset: "jedan objekt (elektrana ≥ 10 MW, trafostanica ≥ 220 kV, podatkovni centar, grad ≥ 50 GWh)",
      cities: "registar gradova: struja po namjeni, godina inventara, stanovnici",
      feed: "Atom feed promjena od prošle objave",
    },
    exampleHeading: "Primjer u JavaScriptu",
    exampleLabel: "Na primjer:",
    rulesHeading: "Pravila",
    rules: [
      "Podaci su pod ODbL 1.0 uz navođenje izvora; dijelovi iz Global Energy Monitora CC BY 4.0, TransitionZero CC BY-NC 4.0 (zato su preuzimanja u cjelini samo za nekomercijalnu upotrebu), Sporazum gradonačelnika/JRC CC BY 4.0.",
      "Adrese su stabilne: identifikator objekta ne mijenja se između buildova (slug je izveden iz njega, ne iz imena).",
      "Datoteke su sažetak; polje summary: true to i kaže. Za potpune zapise preuzmi NDJSON iz links.fullRecords.",
      "Predmemorija je jedan sat; podaci se obnavljaju tjedno (OSM) i po objavi novih izvora.",
    ],
  },
  hub: {
    plural: {
      hydro: "Hidroelektrane",
      pumped_storage: "Reverzibilne hidroelektrane",
      solar: "Sunčane elektrane",
      wind: "Vjetroelektrane",
      nuclear: "Nuklearne elektrane",
      gas: "Plinske elektrane",
      coal: "Elektrane na ugljen",
      lignite: "Elektrane na lignit",
      oil: "Elektrane na naftu",
      biomass: "Elektrane na biomasu",
      geothermal: "Geotermalne elektrane",
      battery: "Baterijski spremnici",
      other: "Ostale elektrane",
      substations: "Trafostanice",
      datacenters: "Podatkovni centri",
      extraction: "Crpilišta i rudnici",
    },
    inCountry: {
      HR: "u Hrvatskoj",
      SI: "u Sloveniji",
      HU: "u Mađarskoj",
      RS: "u Srbiji",
      BA: "u Bosni i Hercegovini",
      ME: "u Crnoj Gori",
      IT: "u Italiji",
      AT: "u Austriji",
      AL: "u Albaniji",
      XK: "na Kosovu",
    },
    title: (plural, where) => `${plural} ${where}: popis, snaga i karta`,
    description: (plural, where, count, total) =>
      `${plural} ${where} na GridAtlasu: popis (ukupno ${count}${total ? `, zbroj upisane snage ${total}` : ""}), položaj i izvori. Otvoreni podaci, tjedno ažurirani.`,
    lead: (count, total) =>
      `Ukupno na karti: ${count}${total ? ` · zbroj upisane snage (svi statusi): ${total}` : ""}. Brojke su ono što je upisano u izvorima, pa su donja granica stvarnog stanja.`,
    truncated: (shown, total) => `Prikazano je ${shown} najvećih od ${total}; svi su na karti.`,
    figures: { count: "Na karti", total: "Zbroj upisane snage", largest: "Najveći objekt" },
    sectionHeading: "Po vrstama objekata",
    inOperation: (count) => `${count} u pogonu`,
    columns: {
      name: "Naziv",
      capacity: "Snaga",
      voltage: "Najviši napon",
      kind: "Vrsta",
      substance: "Sirovina",
      country: "Zemlja",
      status: "Status",
    },
    plants: {
      lead: (f) =>
        `U pogonu: ${f.operating}${f.operatingMw ? `, ${f.operatingMw}` : ""}.` +
        (f.pipeline
          ? ` U izgradnji: ${f.construction}${f.constructionMw ? ` (${f.constructionMw})` : ""} · planirano: ${f.planned}${f.plannedMw ? ` (${f.plannedMw})` : ""}.`
          : "") +
        " Snaga je ono što je upisano u izvorima, pa je donja granica stvarnog stanja.",
      description: (plural, where, f) =>
        `${plural} ${where}: u pogonu ${f.operating}${f.operatingMw ? ` (${f.operatingMw})` : ""}` +
        (f.pipeline ? `, u izgradnji ${f.construction}, planirano ${f.planned}` : "") +
        `. Popis, položaj i izvori na GridAtlasu; otvoreni podaci, tjedno ažurirani.`,
      unnamed: (listed, operating) =>
        `Popis ima elektrane s imenom u izvorima: ${listed} od ${operating} u pogonu. Sve su na karti.`,
      operatingHeading: "U pogonu",
      pipelineHeading: "U izgradnji i planirano",
      pipelineNote: "Ovi objekti još ne rade i nisu zbrojeni u snagu u pogonu.",
      figures: {
        operating: "U pogonu",
        operatingMw: "Snaga u pogonu",
        largest: "Najveća u pogonu",
      },
    },
  },
  largest: {
    title: "Najveće elektrane Hrvatske i regije: popis po snazi",
    description: `Sto najvećih elektrana u pogonu u Hrvatskoj i regiji, ${SCOPE_COUNT_WORD.hr} zemalja, po upisanoj snazi, s tehnologijom i položajem na karti. Uz njih najveći projekti u izgradnji i planirani.`,
    heading: "Najveće elektrane Hrvatske i regije",
    lead: (count) =>
      `${count} elektrana u pogonu s najvećom upisanom snagom u ${SCOPE_COUNT_WORD.hr} zemalja karte. Snaga je ono što je upisano u izvorima (OpenStreetMap, Global Energy Monitor).`,
    linkText: "Najveće elektrane u regiji",
    pipelineHeading: "Najveći projekti u izgradnji i planirani",
    pipelineLead: (count) =>
      `${count} najvećih objekata koji još ne rade. Nisu u tablici iznad i neki se nikad ne izgrade; isti projekt ponekad dolazi iz dvaju izvora pod malo drukčijim imenom.`,
  },
  home: {
    countriesHeading: "Zemlje na karti",
    columns: { country: "Zemlja", operating: "Snaga u pogonu", plants: "Elektrane u pogonu" },
    more: "Više",
    intro:
      "Otvorena karta elektrana, dalekovoda, trafostanica, cjevovoda, podatkovnih centara, punionica, crpilišta i rudnika Hrvatske, Slovenije, Mađarske, Srbije, Bosne i Hercegovine, Crne Gore, Italije, Austrije, Albanije i Kosova, sa satnim tokovima struje preko granica, cijenama, dnevnom proizvodnjom plina i stanjem skladišta plina (zimske zalihe). Karta traži JavaScript; podaci su dostupni i bez njega:",
    shareDescription:
      "Otvorena karta elektrana, dalekovoda i trafostanica Hrvatske i regije, s tokovima struje i cijenama uživo.",
  },
  notFound: {
    title: "Stranica nije pronađena (404) – GridAtlas",
    heading: "Stranica nije pronađena",
    text: "Ova adresa ne postoji ili je objekt uklonjen iz izvora podataka (npr. iz OpenStreetMapa) pri zadnjoj obnovi.",
    textOther: "This page does not exist, or the asset was removed from the source data in the last refresh.",
    linksHeading: "Nastavi ovdje",
  },
  breadcrumbHome: "Početna",
  nav: {
    map: "Karta",
    about: "O karti",
    learn: "Edukacija",
    reports: "Izvještaji",
    author: "GridAtlas",
    countries: "Zemlje",
    cities: "Gradovi",
    api: "API",
    press: "Za novinare i istraživače",
    otherLang: "English",
  },
  footer:
    "Podaci: ODbL, CC BY i dijelom CC BY-NC, uz navođenje izvora; preuzimanje u cjelini samo nekomercijalno. Kod: MIT.",
  labels: {
    technology: "Tehnologija",
    operating: "U pogonu",
    notStated: "nije upisano",
    plants: "Elektrane",
    voltage: "Napon",
    km: "km",
    substations: "Trafostanice",
    datacenters: "Podatkovni centri",
    status: "Status",
    capacity: "Snaga",
    power: "Snaga",
    country: "Zemlja",
    kind: "Vrsta",
    substance: "Sirovina",
  },
};

const en: Copy = {
  siteTitle: "GridAtlas",
  keywords: [
    "power plants",
    "transmission lines",
    "substations",
    "electricity grid",
    "renewable energy",
    "open data",
    "Croatia",
    "South East Europe",
  ],
  variables: ["installed capacity (MW)", "voltage (kV)", "line length (km)", "asset status"],
  metaDescription: `An open map of power plants, transmission lines, substations and gas pipelines in Croatia and the region, ${SCOPE_COUNT_WORD.en} countries, with live data. Free.`,
  siteDescription:
    "An open map of power plants, transmission lines, substations, pipelines and data centres in Croatia and the region. It covers Croatia, Slovenia, Hungary, Serbia, Bosnia and Herzegovina, Montenegro, Italy, Austria, Albania and Kosovo. Data from OpenStreetMap, Global Energy Monitor and ENTSO-E, updated weekly, downloadable under an open licence.",
  about: {
    title: "About the map: sources, licences and how it works",
    intro: [
      "GridAtlas is a regional energy map: an open, free picture of the electricity infrastructure of Croatia and the wider region (Slovenia, Hungary, Serbia, Bosnia and Herzegovina, Montenegro, Italy, Austria, Albania and Kosovo).",
      "It shows power plants by technology and capacity, transmission lines and cables by voltage, substations, gas and oil pipelines, wind farms in the Adriatic, data centres, charging stations for electric vehicles, oil and gas wells, platforms and mines, daily gas production per country, how full the gas storage facilities are, and hourly cross-border electricity flows and day-ahead prices.",
    ],
    whatHeading: "What the map contains",
    what: [
      "Power plants: technology, installed capacity, status (operating, under construction, planned), operator and commissioning year where known.",
      "Lines and cables: voltage, number of circuits, HVDC and cross-border lines; the medium- and low-voltage distribution network as a separate layer.",
      "Substations with their highest voltage, pipelines (gas, oil) and planned offshore wind farms, data centres with published power, charging stations with their number of points, wells and mines by substance (location only, no production).",
      "Live: hourly net flows between countries and hourly electricity prices, plus generation and consumption by month and year.",
      'Air quality: hourly PM2.5, PM10 and NO2 for cities in Croatia and the region in the bands of the European Air Quality Index (EEA), with the weather and the boundary layer, and an "Air" page with the winters from validated measurements.',
    ],
    purposeHeading: "What the map is for",
    purpose: [
      "Anyone planning a plant or a large connection sees where the lines and substations are and, for Croatia, how much free capacity HEP ODS publishes.",
      "Journalists, students and researchers get figures with a source and a date, which can be cited, downloaded and checked.",
      "Everyone else can see where electricity comes from: what was built, where and when, and what is happening in the grid this hour.",
    ],
    readingHeading: "How to read the map",
    reading: [
      "The colour of a line or substation is its voltage; the colour of a plant is its technology. The legend is always on the map.",
      "The area of a plant's circle grows with its capacity. A filled circle is a plant in operation; a hollow ring or a dashed line is something under construction or planned.",
      "The map opens with transmission lines only. The other layers are switched on in the layer list, and a search result or a link switches on the layer of what it opens.",
      "Free capacity: red means the substation has no room according to HEP ODS, green means it has, stronger the more room there is.",
      "Live flows are the net exchange between two countries in one hour: the arrow shows the direction, its width the power.",
      "The time machine shows which plants were running in the chosen year.",
    ],
    methodHeading: "How the map is made",
    method: [
      `Once a week the OpenStreetMap data of all ${SCOPE_COUNT_WORD.en} countries is downloaded, and plants, lines, substations and the other objects are extracted from it.`,
      "Plants are matched with the Global Energy Monitor database. Where records agree, the object carries both sources; what exists in only one stays marked with that source.",
      "Every record is checked. A capacity that is impossible for that kind of plant is not shown, and a location that does not fit the stated country is corrected or left out. Nothing is estimated or filled in.",
      "A new release is compared with the previous one. If the checks fail or the number of objects drops without explanation, the release is refused and the last good one stays on the map.",
      "Every object keeps a record of where its data came from, under which licence and when it was retrieved.",
    ],
    limitsHeading: "What the map is not",
    limits: [
      "It is not an official register. The data comes from open sources and may lag behind reality or be incomplete.",
      "Total capacity is a lower bound: only what the sources state is added up.",
      "Free capacities are informative and do not guarantee a connection; HEP ODS is the authority.",
      "Electricity mixes in the grid, so the map does not claim which plant supplies which place.",
    ],
    authorHeading: "Who is behind GridAtlas",
    authorSupportHeading: "Support and contact",
    author: [
      "This is purely an independent hobby project. The map is completely free, has no ads, I am not looking for commercial sponsorship and it earns nothing. Everything you see is based on open data sources.",
      "If you like what I do and would like to help a little with the cost of servers and further development, you can “buy me a coffee” with a voluntary donation through KEKS Pay. No obligation, of course – the project is and stays free for everyone.",
      "If you have spotted something that looks wrong, or have an idea for what else is worth showing, do get in touch. Every message is welcome!",
    ],
    authorContact: "Contact: Marko Ljubas, email",
    authorQrAlt: "QR code for a donation through KEKS Pay",
    authorKeksTag: "KEKS tag",
    fixHeading: "Found a mistake?",
    fix: "Most of the data comes from OpenStreetMap, which anyone can edit. A correction made there appears on the map after the next weekly refresh, and everyone who uses that data benefits from it.",
    sourcesHeading: "Sources and licences",
    updatesHeading: "How fresh the data is",
    updates:
      "OpenStreetMap data is refreshed weekly, flows and prices every hour, monthly generation every day. The date of the last refresh is shown on the map, and every release carries a report of what was added, changed and removed.",
    downloadsHeading: "Download the database",
    downloadsNote:
      "The whole database can be downloaded as NDJSON (one record per line). It is licensed under ODbL but also contains TransitionZero Solar Asset Mapper records (via Global Energy Monitor) under CC BY-NC 4.0, so the download as a whole is for non-commercial use only. Every record names its source and licence: records not marked CC-BY-NC-4.0 may be used commercially under ODbL.",
    faqHeading: "Frequently asked questions",
    supportHeading: "Support and partners",
    support:
      "The map is an independent open-data project, free and without ads. How to support it, and who does:",
    faq: [
      {
        question: "Where does the map get its data on power plants and lines?",
        answer:
          "From OpenStreetMap (ODbL), completed with Global Energy Monitor (CC BY 4.0) for the capacity and status of larger plants, and EMODnet for offshore assets. Every object on the map lists its sources.",
      },
      {
        question: "Is the map complete?",
        answer:
          "No, and it shows where it is not: capacity is summed only where it is recorded, and the country overview says how many plants have no capacity on record. Coverage of the distribution network and charging stations varies by country.",
      },
      {
        question: "Can I use the data in my own project?",
        answer:
          "Yes, for non-commercial use with attribution: the database is ODbL, and part of the solar records (TransitionZero Solar Asset Mapper, CC BY-NC 4.0) allows non-commercial use only, which therefore applies to the download as a whole. Every record states its licence; records without CC BY-NC may be used commercially under ODbL. The site's code is MIT-licensed.",
      },
      {
        question: "How often is the map updated?",
        answer:
          "OpenStreetMap data weekly, electricity flows and prices every hour, monthly generation every day.",
      },
      {
        question: "How do I fix an error on the map?",
        answer:
          "Objects from OpenStreetMap are corrected in OpenStreetMap; every such object links there. The fix appears on the map after the next weekly refresh.",
      },
      {
        question: "Does the “Near me” card send my location?",
        answer:
          "Only if you allow it in your browser. The map then sends Open-Meteo (weather data, CC BY 4.0) coordinates rounded to two decimals, about a kilometre, only to estimate solar energy; the location is not stored and is sent nowhere else. Without permission the centre of the map is used.",
      },
    ],
  },
  country: {
    title: (country) => `${country}: power plants, transmission lines and substations`,
    description: (country, { operating, lineKm, substations }) =>
      `${countryLine(
        country,
        [
          operating && `operating capacity ${operating}`,
          lineKm && `${lineKm} of transmission lines`,
          substations,
        ],
        "power plants, transmission lines, substations and data centres on a map",
      )} Plants by technology and lines by voltage, open data.`,
    heading: (country) => `Energy infrastructure: ${country}`,
    intro: (country, operatingMw, plants, lineKm) =>
      `${country} has ${operatingMw} of operating capacity and ${lineKm} of transmission lines in operation. Operating power plants recorded on the map: ${plants}. The figures sum what the sources record, so they are a lower bound.`,
    capacityHeading: "Installed capacity by technology",
    linesHeading: "Operating lines by voltage",
    noPlants: "No power plants from this country are on the map yet.",
    noLines: "No transmission lines from this country are on the map yet.",
    openMap: "Open on the map",
    energyHeading: "Electricity generation and prices",
  },
  asset: {
    description: (kind, name, detail, country, facts = [], before = "") =>
      composed(
        `${before}${kindAndName(kind, name)}${detail ? ` (${detail})` : ""}${country ? `, ${country}` : ""}.`,
        [...facts, "Data, sources and location on GridAtlas."],
      ),
    title: (name, kind, figure, country) => assetTitle(name, kind, figure, country),
    cityTitle: (name, country) => `${name}: electricity use by purpose${country ? `, ${country}` : ""}`,
    plant: {
      hydro: "hydropower plant",
      pumped_storage: "pumped-storage plant",
      solar: "solar power plant",
      wind: "wind farm",
      nuclear: "nuclear power plant",
      gas: "gas-fired power plant",
      coal: "coal-fired power plant",
      lignite: "lignite-fired power plant",
      oil: "oil-fired power plant",
      biomass: "biomass power plant",
      geothermal: "geothermal power plant",
      battery: "battery storage",
      other: "power plant",
    },
    substation: "substation",
    datacenter: "data centre",
    allOfKind: "All of the same kind",
    countryOverview: "Country overview",
    more: {
      status: "Status",
      operator: "Operator",
      year: "Commissioned",
      voltages: "Voltages",
      sources: "Sources and licences",
      nearby: "Nearby",
      rank: (rank, ordinal, kind, inCountry, of, _masculine, operating) => {
        const what = `${operating ? "operating " : ""}${kind}`;
        const among = `(of ${of}${operating ? " operating" : ""} with a recorded capacity)`;
        return `${rankedEn(rank === 1 ? null : ordinal, what, inCountry)}${of === "1" ? "" : ` ${among}`}.`;
      },
      rankShort: (rank, ordinal, kind, inCountry, _masculine, operating) =>
        `${rankedEn(rank === 1 ? null : ordinal, `${operating ? "operating " : ""}${kind}`, inCountry)}.`,
      since: (year) => `In operation since ${year}.`,
      share: (percent, inCountry) => `That is ${percent} of the operating capacity recorded ${inCountry}.`,
      expansionOf: "The plant in operation",
      expansions: "Expansions under construction and planned",
    },
    openMap: "Show on the map",
    homeHere: "A house with panels at this place: where the electricity goes",
    onOsm: "View or fix in OpenStreetMap",
    coordinates: "Location",
    approximately: (lat, lon, municipality, ofProject) =>
      municipality
        ? `in the municipality of ${municipality} (approximately ${lat}, ${lon}); the exact place is not known`
        : ofProject
          ? `approximately ${lat}, ${lon}; the source does not give the exact place, the point shows the area of the project`
          : `approximately ${lat}, ${lon}; the source does not give the exact place, the plant may be tens of kilometres away`,
    sources: "Sources",
  },
  cities: {
    title: "City register: electricity consumption by purpose",
    description:
      "How much electricity the cities of Croatia and the region use: public lighting, public transport, buildings and industry. From the inventories cities submitted to the Covenant of Mayors; open JRC data (CC BY 4.0).",
    heading: "City register: electricity consumption by purpose",
    intro: [
      "Cities that signed the Covenant of Mayors submit an inventory of energy consumption by sector and carrier. This register singles out electricity: in total and for public lighting and public transport, with the year the inventory refers to.",
      "The register is not a live meter: each city has one or a few inventory years, and a city that never submitted one is not listed. The figures are as the city reported them.",
    ],
    columns: {
      city: "City",
      country: "Country",
      year: "Year",
      population: "Population",
      electricity: "Electricity, total (MWh/yr)",
      lighting: "Public lighting (MWh/yr)",
      transport: "Public transport (MWh/yr)",
    },
    perCapita: "per capita",
    note: "Source: Covenant of Mayors / Joint Research Centre of the European Commission (JRC), CC BY 4.0. Sectors a city did not report stay empty.",
    sectorsHeading: "Electricity by purpose",
    sectorColumns: { sector: "Purpose", electricity: "MWh/yr", share: "Share" },
  },
  api: {
    title: "Open JSON (API) and change feed",
    description:
      "Static JSON files per country, asset and city plus an Atom feed of changes, refreshed with every data build. For scripts, AI agents and embeds without downloading the whole database.",
    heading: "Open JSON and change feed",
    intro: [
      "Every data build publishes static JSON files: a summary per country, per larger asset and the city register. They need no login and carry a CORS header, so any page or script may read them. The complete records with full provenance stay in the NDJSON downloads every file links to.",
      "The Atom feed carries the report of what was added, changed and removed since the previous release, with links to the map.",
    ],
    endpointsHeading: "Endpoints",
    endpoints: {
      index: "everything listed, build version, licences and downloads",
      country: "country summary: capacity by technology, line km, substations, data centres",
      asset: "one asset (plant ≥ 10 MW, substation ≥ 220 kV, data centre, city ≥ 50 GWh)",
      cities: "city register: electricity by purpose, inventory year, population",
      feed: "Atom feed of changes since the previous release",
    },
    exampleHeading: "Example in JavaScript",
    exampleLabel: "For example:",
    rulesHeading: "Rules",
    rules: [
      "Data is ODbL 1.0 with attribution; parts from Global Energy Monitor CC BY 4.0, TransitionZero CC BY-NC 4.0 (which makes the downloads non-commercial as a whole), Covenant of Mayors/JRC CC BY 4.0.",
      "Addresses are stable: an asset's identifier does not change between builds (the slug derives from it, not from the name).",
      "The files are summaries; the field summary: true says so. For complete records fetch the NDJSON in links.fullRecords.",
      "Cached for one hour; data is refreshed weekly (OSM) and whenever a source publishes.",
    ],
  },
  hub: {
    plural: {
      hydro: "Hydropower plants",
      pumped_storage: "Pumped-storage plants",
      solar: "Solar power plants",
      wind: "Wind farms",
      nuclear: "Nuclear power plants",
      gas: "Gas-fired power plants",
      coal: "Coal-fired power plants",
      lignite: "Lignite-fired power plants",
      oil: "Oil-fired power plants",
      biomass: "Biomass power plants",
      geothermal: "Geothermal power plants",
      battery: "Battery storage",
      other: "Other power plants",
      substations: "Substations",
      datacenters: "Data centres",
      extraction: "Oil and gas sites and mines",
    },
    inCountry: {
      HR: "in Croatia",
      SI: "in Slovenia",
      HU: "in Hungary",
      RS: "in Serbia",
      BA: "in Bosnia and Herzegovina",
      ME: "in Montenegro",
      IT: "in Italy",
      AT: "in Austria",
      AL: "in Albania",
      XK: "in Kosovo",
    },
    title: (plural, where) => `${plural} ${where}: list, capacity and map`,
    description: (plural, where, count, total) =>
      `${plural} ${where} on GridAtlas: the list (${count} in total${total ? `, ${total} of recorded capacity` : ""}), locations and sources. Open data, updated weekly.`,
    lead: (count, total) =>
      `On the map: ${count}${total ? ` · recorded capacity, all statuses: ${total}` : ""}. The figures are what the sources record, so they are a lower bound.`,
    truncated: (shown, total) => `Showing the ${shown} largest of ${total}; all of them are on the map.`,
    figures: { count: "On the map", total: "Capacity recorded", largest: "Largest" },
    sectionHeading: "By kind of asset",
    inOperation: (count) => `${count} in operation`,
    columns: {
      name: "Name",
      capacity: "Capacity",
      voltage: "Highest voltage",
      kind: "Kind",
      substance: "Substance",
      country: "Country",
      status: "Status",
    },
    plants: {
      lead: (f) =>
        `In operation: ${f.operating}${f.operatingMw ? `, ${f.operatingMw}` : ""}.` +
        (f.pipeline
          ? ` Under construction: ${f.construction}${f.constructionMw ? ` (${f.constructionMw})` : ""} · planned: ${f.planned}${f.plannedMw ? ` (${f.plannedMw})` : ""}.`
          : "") +
        " Capacity is what the sources record, so it is a lower bound.",
      description: (plural, where, f) =>
        `${plural} ${where}: ${f.operating} in operation${f.operatingMw ? ` (${f.operatingMw})` : ""}` +
        (f.pipeline ? `, ${f.construction} under construction, ${f.planned} planned` : "") +
        `. The list, locations and sources on GridAtlas; open data, updated weekly.`,
      unnamed: (listed, operating) =>
        `The list has the plants the sources name: ${listed} of ${operating} in operation. All of them are on the map.`,
      operatingHeading: "In operation",
      pipelineHeading: "Under construction and planned",
      pipelineNote: "These do not run yet and are not counted in the operating capacity.",
      figures: {
        operating: "In operation",
        operatingMw: "Operating capacity",
        largest: "Largest in operation",
      },
    },
  },
  largest: {
    title: "Largest power plants in Croatia and the region by capacity",
    description: `The hundred largest operating power plants in Croatia and the region, ${SCOPE_COUNT_WORD.en} countries, by recorded capacity, with technology and location. Also the largest projects under construction and planned.`,
    heading: "Largest power plants in Croatia and the region",
    lead: (count) =>
      `The ${count} operating power plants with the largest recorded capacity in the ${SCOPE_COUNT_WORD.en} countries of the map. Capacity is what the sources record (OpenStreetMap, Global Energy Monitor).`,
    linkText: "Largest power plants in the region",
    pipelineHeading: "Largest projects under construction and planned",
    pipelineLead: (count) =>
      `The ${count} largest that do not run yet. They are not in the table above, and some are never built; the same project sometimes comes from two sources under a slightly different name.`,
  },
  home: {
    countriesHeading: "Countries on the map",
    columns: { country: "Country", operating: "Operating capacity", plants: "Operating plants" },
    more: "More",
    intro:
      "An open map of power plants, transmission lines, substations, pipelines, data centres, charging stations, oil and gas sites and mines in Croatia, Slovenia, Hungary, Serbia, Bosnia and Herzegovina, Montenegro, Italy, Austria, Albania and Kosovo, with hourly cross-border flows, prices, daily gas production and how full the gas storage is (the winter reserve). The map needs JavaScript; the data is available without it:",
    shareDescription:
      "An open map of power plants, transmission lines and substations in Croatia and the region, with live power flows and prices.",
  },
  notFound: {
    title: "Page not found (404) – GridAtlas",
    heading: "Page not found",
    text: "This page does not exist, or the asset was removed from the source data (for example OpenStreetMap) in the last refresh.",
    textOther: "Ova adresa ne postoji ili je objekt uklonjen iz izvora podataka pri zadnjoj obnovi.",
    linksHeading: "Continue here",
  },
  breadcrumbHome: "Home",
  nav: {
    map: "Map",
    about: "About",
    learn: "Learn",
    reports: "Reports",
    author: "GridAtlas",
    countries: "Countries",
    cities: "Cities",
    api: "API",
    press: "For journalists and researchers",
    otherLang: "Hrvatski",
  },
  footer:
    "Data: ODbL, CC BY and partly CC BY-NC, with attribution; downloads as a whole are non-commercial. Code: MIT.",
  labels: {
    technology: "Technology",
    operating: "Operating",
    notStated: "not stated",
    plants: "Power plants",
    voltage: "Voltage",
    km: "km",
    substations: "Substations",
    datacenters: "Data centres",
    status: "Status",
    capacity: "Capacity",
    power: "Power",
    country: "Country",
    kind: "Kind",
    substance: "Substance",
  },
};

export const COPY: Record<Lang, Copy> = { hr, en };
