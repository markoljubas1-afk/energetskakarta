/** Words of the energy transition page (Faza 20-3, the official share Faza 28), in both languages. */
import type { Lang } from "../state/url";
import { listed, type Forms } from "./markup";

/** What a section of the page is about: its description and its data set name only what is on the page (58-B). */
export const TRANSITION_TOPICS = ["official", "share", "co2", "capacity", "pipeline", "grid"] as const;
export type TransitionTopic = (typeof TRANSITION_TOPICS)[number];

interface TransitionCopy {
  title: string;
  /** one phrase per section shown, in this order, for the page's description */
  topics: Record<TransitionTopic, string>;
  /** "A, B i C u Hrvatskoj, iz otvorenih podataka." */
  describe: (phrases: readonly string[]) => string;
  heading: string;
  linkText: string;
  leadShare: (year: string, share: string, prevYear: string, prevShare: string) => string;
  leadShareOnly: (year: string, share: string) => string;
  leadCapacity: (year: string, mw: string) => string;
  leadCo2: (month: string, value: string) => string;
  leadOfficial: (year: string, share: string, target: string) => string;
  /** the picture that opens the page: the official share against the target (new look, part 6) */
  path: {
    /** the finding, as a heading */
    short: (target: string, gap: string) => string;
    reached: (target: string) => string;
    /** the latest year against the first of the picture; `change` is null when they are shown as equal */
    since: (
      year: string,
      share: string,
      first: string,
      change: { size: string; more: boolean } | null,
    ) => string;
    /** what is left, spread evenly over the years to the target: arithmetic, not a forecast */
    pace: (points: string, years: string) => string;
    /** on the target's line, over the latest column and in the gap */
    line: (target: string) => string;
    gap: (points: string) => string;
    scope: string;
    sourceLink: string;
  };
  official: {
    heading: string;
    sentence: (year: string, share: string, eu: string | null) => string;
    gap: (target: string, gap: string) => string;
    reached: (target: string) => string;
    /** "postotni bod" in the right form for the gap */
    points: Forms;
    columns: [string, string, string, string, string];
    flags: (list: string) => string;
    /** Eurostat's flags in words; Eurostat's own English words come with the data */
    flagWords: Record<string, string>;
    electricity: string;
    source: string;
    updated: (date: string) => string;
  };
  compare: {
    heading: (year: string) => string;
    columns: [string, string, string, string, string];
    eu: string;
    earlier: (year: string) => string;
    note: (year: string) => string;
    missing: (names: string) => string;
  };
  share: { heading: string; note: string; columns: [string, string, string, string] };
  /** solar electricity per inhabitant, a calculation from two of Eurostat's figures (Faza 46) */
  solarCapita: {
    heading: string;
    sentence: (year: string, gwh: string, kwh: string, place: string, of: string) => string;
    behind: (first: string, kwh: string, times: string) => string;
    first: string;
    before: (year: string, kwh: string) => string;
    columns: [string, string, string, string];
    note: (year: string) => string;
    picture: string;
    /** the sentence on a country's own page; `link` is the words that lead to the comparison */
    country: (year: string, gwh: string, kwh: string, place: string, of: string) => string;
    /** the sentence on the page of a country in `behind`: no place, and why */
    countryBehind: (year: string, gwh: string, kwh: string) => string;
    link: string;
    /** a country in `behind` in the table: its name and its year */
    lagging: (country: string, year: string) => string;
    laggingNote: string;
  };
  co2: { heading: string; note: string; columns: [string, string] };
  capacity: {
    heading: string;
    /** `now` is the capacity of all renewable plants in operation, when the last row has less */
    note: (undated: string, now: string | null) => string;
    columns: [string, string, string, string, string, string];
  };
  pipeline: {
    heading: string;
    sentence: (construction: string, planned: string, renewable: string) => string;
    columns: [string, string, string, string];
  };
  closed: {
    heading: string;
    item: (name: string, from: number, to: number, mw: string) => string;
    none: string;
  };
  grid: { heading: string; sentence: (free: string, total: string, date: string) => string; link: string };
  geothermalHeading: string;
  target: { heading: string; text: string; measured: string };
  method: { heading: string; items: string[]; official: string };
  /** the measured variable of each section, for the data set's JSON-LD */
  variables: Record<TransitionTopic, string>;
}

const capitalized = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** The first two topics are the sentence a search result shows whole; the rest go into a second one. */
function describedAs(
  phrases: readonly string[],
  and: string,
  where: string,
  also: string,
  from: string,
): string {
  const [first, rest] = [phrases.slice(0, 2), phrases.slice(2)];
  const opening = `${capitalized(listed(first, and))} ${where}`;
  return rest.length > 0 ? `${opening}. ${also} ${listed(rest, and)}, ${from}.` : `${opening}, ${from}.`;
}

export const TRANSITION_COPY: Record<Lang, TransitionCopy> = {
  hr: {
    title: "Zelena tranzicija u Hrvatskoj: pokazatelji",
    topics: {
      official: "službeni udio obnovljivih izvora prema Eurostatu i cilj za 2030.",
      share: "udio obnovljivih izvora u proizvodnji struje",
      co2: "CO₂ intenzitet",
      capacity: "instalirana snaga obnovljivih izvora i što se gasi",
      pipeline: "što se gradi",
      grid: "slobodni kapacitet mreže",
    },
    describe: (phrases) => describedAs(phrases, " i ", "u Hrvatskoj", "Uz to", "iz otvorenih podataka"),
    heading: "Zelena tranzicija u Hrvatskoj",
    linkText: "Zelena tranzicija: pokazatelji za Hrvatsku",
    leadShare: (year, share, prevYear, prevShare) =>
      `U ${year}. obnovljivi izvori dali su ${share} proizvodnje struje u Hrvatskoj (${prevYear}.: ${prevShare}).`,
    leadShareOnly: (year, share) =>
      `U ${year}. obnovljivi izvori dali su ${share} proizvodnje struje u Hrvatskoj.`,
    leadCapacity: (year, mw) => `Instalirana snaga obnovljivih izvora u ${year}.: ${mw}.`,
    leadCo2: (month, value) => `CO₂ intenzitet proizvodnje struje (${month}): oko ${value} g/kWh.`,
    leadOfficial: (year, share, target) =>
      `Prema Eurostatu, obnovljivi izvori činili su ${share} bruto konačne potrošnje energije u Hrvatskoj u ${year}. (cilj za 2030.: ${target}).`,
    path: {
      short: (target, gap) => `Do cilja od ${target} za 2030. nedostaje ${gap}`,
      reached: (target) => `Cilj od ${target} za 2030. je dosegnut`,
      since: (year, share, first, change) =>
        `Udio obnovljivih izvora u ${year}. bio je ${share}, ${change ? `${change.size} ${change.more ? "više" : "manje"} nego` : "jednako kao"} ${first}.`,
      pace: (points, years) =>
        `Za cilj bi do 2030. trebao rasti prosječno ${points} godišnje (${years}). To je računica, a ne predviđanje.`,
      line: (target) => `Cilj za 2030.: ${target}`,
      gap: (points) => `još ${points} p. b.`,
      scope: "Računa se sva energija: struja, grijanje i hlađenje te promet.",
      sourceLink: "Brojke po godinama i izvor",
    },
    official: {
      heading: "Službeni udio obnovljivih izvora (Eurostat)",
      sentence: (year, share, eu) =>
        `U ${year}. obnovljivi izvori činili su ${share} bruto konačne potrošnje energije u Hrvatskoj${eu ? ` (EU-27: ${eu})` : ""}.`,
      gap: (target, gap) => `Do cilja od ${target} za 2030. nedostaje ${gap}.`,
      reached: (target) => `Cilj od ${target} za 2030. je dosegnut.`,
      points: ["postotni bod", "postotna boda", "postotnih bodova"],
      columns: ["Godina", "Ukupno", "Struja", "Grijanje i hlađenje", "Promet"],
      flags: (list) => `Oznake Eurostata: ${list}.`,
      flagWords: {
        b: "prekid vremenske serije",
        c: "povjerljivo",
        d: "drukčija definicija",
        e: "procjena",
        f: "prognoza",
        n: "nije značajno",
        p: "privremeno",
        r: "revidirano",
        s: "procjena Eurostata",
        u: "manja pouzdanost",
        z: "nije primjenjivo",
      },
      electricity:
        "„Struja” je udio prema pravilima Direktive o obnovljivoj energiji: proizvodnja hidroelektrana i vjetroelektrana svodi se na prosječnu godinu, a obnovljiva struja dijeli se s bruto konačnom potrošnjom struje. Zato se razlikuje od udjela obnovljivih izvora u proizvodnji struje na ovoj stranici, koji broji stvarnu proizvodnju svake godine.",
      source: "Izvor:",
      updated: (date) => `, Eurostat ažurirao ${date}`,
    },
    compare: {
      heading: (year) => `Usporedba sa susjedima i EU-om (${year}.)`,
      columns: ["Zemlja", "Ukupno", "Struja", "Grijanje i hlađenje", "Promet"],
      eu: "EU-27",
      earlier: (year) => `${year}.`,
      note: (year) =>
        `Srbija, Bosna i Hercegovina i Crna Gora nisu u EU-u, nego u Energetskoj zajednici; Eurostat objavljuje i njihove udjele, katkad godinu kasnije. Gdje za ${year}. nema podatka, uz udio stoji godina zadnjeg podatka.`,
      missing: (names) => `Zemlje bez Eurostatovih udjela: ${names}.`,
    },
    share: {
      heading: "Udio obnovljivih izvora u proizvodnji struje",
      note: "Obnovljivi: hidro, vjetar, sunce, biomasa i geotermalna. Reverzibilne hidroelektrane se ne broje jer vraćaju struju koju su potrošile. Samo potpune godine.",
      columns: ["Godina", "Proizvodnja", "Iz obnovljivih", "Udio"],
    },
    solarCapita: {
      heading: "Sunčana struja po stanovniku",
      sentence: (year, gwh, kwh, place, of) =>
        `Fotonaponske elektrane u Hrvatskoj proizvele su ${year}. godine ${gwh} GWh struje, što je ${kwh} kWh po stanovniku: ${place}. mjesto među ${of} zemalja regije.`,
      behind: (first, kwh, times) => `Prva je ${first} s ${kwh} kWh po stanovniku, ${times} puta više.`,
      first: "To je najviše u regiji.",
      before: (year, kwh) => `Godine ${year}. bilo je ${kwh} kWh po stanovniku.`,
      columns: ["Zemlja", "kWh po stanovniku", "Proizvodnja (GWh)", "Stanovnika (prosjek godine)"],
      note: (year) =>
        `Izračun GridAtlasa, a ne brojka koju Eurostat objavljuje: bruto proizvodnja fotonaponskih elektrana podijeljena s prosječnim brojem stanovnika iste godine. Zemlje se uspoređuju u zadnjoj godini za koju sve imaju oba podatka (${year}.).`,
      picture: "Slika za dijeljenje: sunčana struja po stanovniku",
      country: (year, gwh, kwh, place, of) =>
        `Sunčana struja po stanovniku: ${kwh} kWh u ${year}. godini (${gwh} GWh iz fotonaponskih elektrana), ${place}. mjesto među ${of} zemalja regije.`,
      countryBehind: (year, gwh, kwh) =>
        `Sunčana struja po stanovniku: ${kwh} kWh u ${year}. godini (${gwh} GWh iz fotonaponskih elektrana). Novijih podataka Eurostat nema, pa ova zemlja nije u poretku zemalja regije.`,
      link: "Usporedba zemalja i izvori",
      lagging: (country, year) => `${country} (${year}.)`,
      laggingNote:
        "Zemlja čiji su zadnji podaci dvije ili više godina stariji od ostalih na kraju je tablice, sa svojom godinom, i nije u poretku.",
    },
    co2: {
      heading: "CO₂ intenzitet proizvodnje struje",
      note: "Grami CO₂ ekvivalenta po kWh proizvedene struje, u cijelom životnom ciklusu elektrane. Samo potpuni mjeseci. Uvoz se ovdje ne računa.",
      columns: ["Mjesec", "g CO₂/kWh"],
    },
    capacity: {
      heading: "Instalirana snaga obnovljivih izvora kroz godine",
      note: (undated, now) =>
        // the count is of plants of every kind, fossil too: the table above has the renewables only (58-B)
        `Elektrane u pogonu, od godine prve jedinice. Elektrane bez godine puštanja u pogon nisu u tablici; takvih je u pogonu, svih vrsta: ${undated}.${now === null ? "" : ` Zato zadnji redak ima manje od svih obnovljivih izvora u pogonu (${now}).`}`,
      columns: ["Godina", "Hidro", "Vjetar", "Sunce", "Ostali obnovljivi", "Ukupno"],
    },
    pipeline: {
      heading: "Što se gradi i planira",
      sentence: (construction, planned, renewable) =>
        `U Hrvatskoj je u izgradnji ${construction}, a planirano je ${planned}. Od toga je zajedno ${renewable} iz obnovljivih izvora.`,
      columns: ["Izvor", "U pogonu", "U izgradnji", "Planirano"],
    },
    closed: {
      heading: "Zatvorene fosilne elektrane",
      item: (name, from, to, mw) => `${name}: ${from}.–${to}., ${mw}`,
      none: "U podacima nema zatvorenih fosilnih elektrana s godinom zatvaranja.",
    },
    grid: {
      heading: "Slobodni kapacitet distribucijske mreže",
      sentence: (free, total, date) =>
        `Prema HEP ODS-u (${date}) slobodnog kapaciteta za priključenje ima ${free} od ${total}.`,
      link: "Kapaciteti po trafostanicama",
    },
    geothermalHeading: "Geotermalna energija",
    target: {
      heading: "Cilj za 2030.",
      text: "Ažurirani Integrirani nacionalni energetski i klimatski plan (NECP) postavlja cilj od 42,5 % obnovljivih izvora u bruto konačnoj potrošnji energije 2030. Taj cilj obuhvaća svu energiju (struju, grijanje i hlađenje te promet), pa ga pokazatelji za struju na ovoj stranici ne mjere izravno; službenu vrijednost objavljuje Eurostat.",
      measured:
        "Ažurirani Integrirani nacionalni energetski i klimatski plan (NECP) postavlja cilj od 42,5 % obnovljivih izvora u bruto konačnoj potrošnji energije 2030. Taj cilj obuhvaća svu energiju (struju, grijanje i hlađenje te promet) i mjeri se službenim udjelom Eurostata (gore), ne udjelom u proizvodnji struje.",
    },
    method: {
      heading: "Izvori i metoda",
      items: [
        "Proizvodnja po izvorima: ENTSO-E Transparency Platform (stvarna proizvodnja), zbrojevi po godinama i mjesecima.",
        "CO₂ intenzitet: emisijski faktori životnog ciklusa (IPCC AR5 WGIII, Annex III, medijani): ugljen 820, plin 490, biomasa 230, sunce 48, geotermalna 38, hidro 24, nuklearna 12, vjetar 11 g/kWh. Lignit se računa kao ugljen (stvarna vrijednost je viša), a nafta (650) i neraspoređeno (700) su pretpostavke. Skladištenje se ne broji.",
        "Instalirana snaga i zatvorene elektrane: OpenStreetMap i Global Energy Monitor; elektrana proširena kasnije broji se cijelom snagom od prve jedinice.",
        "U izgradnji i planirano: statusi iz OpenStreetMapa i Global Energy Monitora u ovom izdanju podataka.",
        "Slobodni kapacitet: HEP ODS (kapaciteti.hep.hr), uz dopuštenje, samo informativno.",
        "Sve brojke su iz otvorenih podataka i mogu se provjeriti; izvori i licence su na stranici „O karti”.",
      ],
      official:
        "Službeni udio obnovljivih izvora: Eurostat, skup podataka nrg_ind_ren (SHARES, pravila Direktive o obnovljivoj energiji), licenca CC BY 4.0; provjerava se jednom mjesečno. Vrijednosti s oznakom p (privremeno) ili e (procjena) još se mogu promijeniti.",
    },
    variables: {
      official: "udio obnovljivih izvora u bruto konačnoj potrošnji energije (Eurostat)",
      share: "udio obnovljivih izvora u proizvodnji struje",
      co2: "CO₂ intenzitet proizvodnje struje",
      capacity: "instalirana snaga obnovljivih izvora",
      pipeline: "snaga u izgradnji i planirana",
      grid: "slobodni kapacitet mreže",
    },
  },
  en: {
    title: "Croatia's energy transition: indicators",
    topics: {
      official: "the official renewable share (Eurostat) against the 2030 target",
      share: "the renewable share of electricity generation",
      co2: "carbon intensity",
      capacity: "installed renewable capacity and what is being closed",
      pipeline: "what is being built",
      grid: "free grid capacity",
    },
    describe: (phrases) => describedAs(phrases, ", and ", "in Croatia", "Also", "from open data"),
    heading: "Croatia's energy transition",
    linkText: "Energy transition: indicators for Croatia",
    leadShare: (year, share, prevYear, prevShare) =>
      `In ${year}, renewable sources made ${share} of Croatia's electricity (${prevYear}: ${prevShare}).`,
    leadShareOnly: (year, share) => `In ${year}, renewable sources made ${share} of Croatia's electricity.`,
    leadCapacity: (year, mw) => `Installed renewable capacity in ${year}: ${mw}.`,
    leadCo2: (month, value) => `Carbon intensity of electricity generation (${month}): about ${value} g/kWh.`,
    leadOfficial: (year, share, target) =>
      `According to Eurostat, renewable sources made up ${share} of Croatia's gross final energy consumption in ${year} (2030 target: ${target}).`,
    path: {
      short: (target, gap) => `Croatia is ${gap} short of its 2030 target of ${target}`,
      reached: (target) => `Croatia has reached its 2030 target of ${target}`,
      since: (year, share, first, change) =>
        `The renewable share was ${share} in ${year}, ${change ? `${change.size} ${change.more ? "more" : "less"} than` : "the same as"} in ${first}.`,
      pace: (points, years) =>
        `To reach the target it would have to rise by ${points} a year on average until 2030 (${years}). That is arithmetic, not a forecast.`,
      line: (target) => `2030 target: ${target}`,
      gap: (points) => `${points} pp to go`,
      scope: "It counts all energy: electricity, heating and cooling, and transport.",
      sourceLink: "The figures by year and the source",
    },
    official: {
      heading: "Official renewable share (Eurostat)",
      sentence: (year, share, eu) =>
        `In ${year}, renewable sources made up ${share} of Croatia's gross final energy consumption${eu ? ` (EU-27: ${eu})` : ""}.`,
      gap: (target, gap) => `That is ${gap} short of the 2030 target of ${target}.`,
      reached: (target) => `The 2030 target of ${target} has been reached.`,
      points: ["percentage point", "percentage points", "percentage points"],
      columns: ["Year", "Overall", "Electricity", "Heating and cooling", "Transport"],
      flags: (list) => `Eurostat's flags: ${list}.`,
      flagWords: {
        b: "break in time series",
        c: "confidential",
        d: "definition differs",
        e: "estimated",
        f: "forecast",
        n: "not significant",
        p: "provisional",
        r: "revised",
        s: "Eurostat estimate",
        u: "low reliability",
        z: "not applicable",
      },
      electricity:
        "“Electricity” is the share under the Renewable Energy Directive's rules: hydro and wind generation is normalised to an average year, and renewable electricity is divided by gross final electricity consumption. That is why it differs from the renewable share of generation on this page, which counts each year's actual generation.",
      source: "Source:",
      updated: (date) => `, updated by Eurostat on ${date}`,
    },
    compare: {
      heading: (year) => `Compared with the neighbours and the EU (${year})`,
      columns: ["Country", "Overall", "Electricity", "Heating and cooling", "Transport"],
      eu: "EU-27",
      earlier: (year) => year,
      note: (year) =>
        `Serbia, Bosnia and Herzegovina and Montenegro are not in the EU but in the Energy Community; Eurostat publishes their shares too, sometimes a year later. Where ${year} has no value, the year of the latest value stands by the share.`,
      missing: (names) => `Countries without Eurostat shares: ${names}.`,
    },
    share: {
      heading: "Renewable share of electricity generation",
      note: "Renewable: hydro, wind, solar, biomass and geothermal. Pumped storage is not counted, as it returns electricity it consumed. Complete years only.",
      columns: ["Year", "Generation", "From renewables", "Share"],
    },
    solarCapita: {
      heading: "Solar electricity per inhabitant",
      sentence: (year, gwh, kwh, place, of) =>
        `Photovoltaic plants in Croatia generated ${gwh} GWh of electricity in ${year}, which is ${kwh} kWh per inhabitant: place ${place} among the ${of} countries of the region.`,
      behind: (first, kwh, times) =>
        `${first} is first with ${kwh} kWh per inhabitant, ${times} times as much.`,
      first: "That is the most in the region.",
      before: (year, kwh) => `In ${year} it was ${kwh} kWh per inhabitant.`,
      columns: ["Country", "kWh per inhabitant", "Generation (GWh)", "Inhabitants (year's average)"],
      note: (year) =>
        `Calculated by GridAtlas, not a figure Eurostat publishes: the gross electricity production of photovoltaic plants divided by the average population of the same year. The countries are compared in the latest year all of them have both figures for (${year}).`,
      picture: "Picture to share: solar electricity per inhabitant",
      country: (year, gwh, kwh, place, of) =>
        `Solar electricity per inhabitant: ${kwh} kWh in ${year} (${gwh} GWh from photovoltaic plants), place ${place} among the ${of} countries of the region.`,
      countryBehind: (year, gwh, kwh) =>
        `Solar electricity per inhabitant: ${kwh} kWh in ${year} (${gwh} GWh from photovoltaic plants). Eurostat has nothing newer, so the country is not ranked among the countries of the region.`,
      link: "The countries compared, and the sources",
      lagging: (country, year) => `${country} (${year})`,
      laggingNote:
        "A country whose latest figures are two or more years older than the others' is at the end of the table, with its own year, and is not ranked.",
    },
    co2: {
      heading: "Carbon intensity of electricity generation",
      note: "Grams of CO₂ equivalent per kWh generated, over the plant's whole life cycle. Complete months only. Imports are not counted here.",
      columns: ["Month", "g CO₂/kWh"],
    },
    capacity: {
      heading: "Installed renewable capacity over the years",
      note: (undated, now) =>
        `Plants in operation, from the year of their first unit. Plants without a commissioning year are not in the table; in operation, of every kind, there are ${undated}.${now === null ? "" : ` That is why the last row has less than all renewable plants in operation (${now}).`}`,
      columns: ["Year", "Hydro", "Wind", "Solar", "Other renewables", "Total"],
    },
    pipeline: {
      heading: "What is being built and planned",
      sentence: (construction, planned, renewable) =>
        `In Croatia ${construction} is under construction and ${planned} is planned. Of the two together, ${renewable} is renewable.`,
      columns: ["Source", "In operation", "Under construction", "Planned"],
    },
    closed: {
      heading: "Closed fossil power plants",
      item: (name, from, to, mw) => `${name}: ${from}–${to}, ${mw}`,
      none: "The data has no closed fossil power plants with a closing year.",
    },
    grid: {
      heading: "Free capacity in the distribution grid",
      sentence: (free, total, date) =>
        `According to HEP ODS (${date}), ${free} of ${total} have free capacity for new connections.`,
      link: "Capacity by substation",
    },
    geothermalHeading: "Geothermal energy",
    target: {
      heading: "The 2030 target",
      text: "Croatia's updated National Energy and Climate Plan (NECP) sets a target of 42.5% renewable energy in gross final energy consumption by 2030. The target covers all energy (electricity, heating and cooling, and transport), so the electricity indicators on this page do not measure it directly; Eurostat publishes the official value.",
      measured:
        "Croatia's updated National Energy and Climate Plan (NECP) sets a target of 42.5% renewable energy in gross final energy consumption by 2030. The target covers all energy (electricity, heating and cooling, and transport) and is measured by Eurostat's official share (above), not by the share of electricity generation.",
    },
    method: {
      heading: "Sources and method",
      items: [
        "Generation by source: ENTSO-E Transparency Platform (actual generation), totals by year and month.",
        "Carbon intensity: lifecycle emission factors (IPCC AR5 WGIII, Annex III, medians): coal 820, gas 490, biomass 230, solar 48, geothermal 38, hydro 24, nuclear 12, wind 11 g/kWh. Lignite is counted as coal (its real figure is higher); oil (650) and unclassified (700) are assumptions. Storage is not counted.",
        "Installed capacity and closed plants: OpenStreetMap and Global Energy Monitor; a plant extended later counts at its full capacity from its first unit.",
        "Under construction and planned: statuses from OpenStreetMap and Global Energy Monitor in this data release.",
        "Free capacity: HEP ODS (kapaciteti.hep.hr), with permission, for information only.",
        "Every figure comes from open data and can be checked; sources and licences are on the About page.",
      ],
      official:
        "Official renewable share: Eurostat, dataset nrg_ind_ren (SHARES, the Renewable Energy Directive's rules), licence CC BY 4.0; checked once a month. Values flagged p (provisional) or e (estimated) may still change.",
    },
    variables: {
      official: "renewable share of gross final energy consumption (Eurostat)",
      share: "renewable share of electricity generation",
      co2: "carbon intensity of electricity generation",
      capacity: "installed renewable capacity",
      pipeline: "capacity under construction and planned",
      grid: "free grid capacity",
    },
  },
};
