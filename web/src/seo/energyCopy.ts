/** The prose of the generation and price pages (ENTSO-E, Faza 17-10), per language. */
import type { CountryCode } from "../domain";
import type { Lang } from "../state/url";
import { pastHr } from "./grammar";

/** whole hours of a day, "from 4 to 5" */
interface Hours {
  from: number;
  to: number;
}
const hoursHr = ({ from, to }: Hours): string => `od ${String(from)} do ${String(to)}\u00a0h`;
const clock = (hour: number): string => `${String(hour).padStart(2, "0")}:00`;
const hoursEn = ({ from, to }: Hours): string => `${clock(from)}–${clock(to)}`;

export interface EnergyCopy {
  sourcesHeading: string;
  generation: {
    title: string;
    description: string;
    heading: string;
    lead: (year: string) => string;
    linkText: string;
    columns: {
      country: string;
      year: string;
      total: string;
      renewable: string;
      load: string;
      largest: string;
      /** the generation-by-source table: one row per source */
      source: string;
      share: string;
    };
    countryTitle: (inCountry: string, from: string, to: string) => string;
    countryDescription: (
      country: string,
      from: string,
      year: string,
      total: string,
      renewable: string,
    ) => string;
    countryHeading: (inCountry: string) => string;
    countryLead: (
      country: string,
      year: string,
      total: string,
      renewable: string,
      mix: string,
      load: string,
    ) => string;
    yearsHeading: string;
    lastYearHeading: (year: string) => string;
    /** under the yearly table, for the years marked in it: the running one, or one with days missing */
    running: (year: string) => string;
    incomplete: (years: string) => string;
    /** sources the platform listed for the country in earlier complete years and no longer does */
    dropped: (since: string, sources: string) => string;
    note: string;
    /** "in Croatia" / "u Hrvatskoj"; Croatian needs the locative */
    inCountry: Record<CountryCode, string>;
  };
  prices: {
    title: string;
    description: string;
    heading: (date: string) => string;
    /** the heading of a day whose every hour has a price: when it is lowest and highest */
    headingFinding: (date: string, inCountry: string, low: Hours, high: Hours) => string;
    dayFinding: (date: string, inCountry: string, low: Hours, high: Hours) => string;
    wholesale: string;
    colourHeading: string;
    colourNote: (inCountry: string) => string;
    /** the countries the platform has no price for that day */
    without: (countries: string) => string;
    lead: (
      date: string,
      country: string,
      average: string,
      low: string,
      lowHour: string,
      high: string,
      highHour: string,
    ) => string;
    tomorrowLead: (date: string, average: string) => string;
    summaryHeading: string;
    hoursHeading: (date: string) => string;
    columns: {
      country: string;
      average: string;
      low: string;
      high: string;
      tomorrow: (date: string) => string;
      hour: string;
    };
    note: string;
    /** the price zone shown for Italy, in the tables */
    northernItaly: string;
    linkText: string;
  };
}

const hr: EnergyCopy = {
  sourcesHeading: "Izvori i metoda",
  generation: {
    title: "Proizvodnja struje po zemljama i izvorima: Hrvatska i regija",
    description:
      "Koliko struje proizvode Hrvatska i zemlje regije i iz kojih izvora: godišnji zbrojevi i udio obnovljivih, podaci ENTSO-E. Uz Hrvatsku: Slovenija, Mađarska, Srbija, BiH, Crna Gora, Italija, Austrija, Albanija i Kosovo.",
    heading: "Proizvodnja struje po zemljama i izvorima",
    lead: (year) =>
      `Zadnja potpuna godina u podacima ENTSO-E Transparency platforme: ${year}. Proizvodnja je zbroj prijavljene proizvodnje po izvoru; potrošnja je ukupno opterećenje sustava.`,
    linkText: "Proizvodnja struje po zemljama",
    columns: {
      country: "Zemlja",
      year: "Godina",
      total: "Proizvodnja",
      renewable: "Obnovljivi izvori",
      load: "Potrošnja",
      largest: "Najveći izvor",
      source: "Izvor",
      share: "Udio",
    },
    countryTitle: (inCountry, from, to) => `Proizvodnja struje ${inCountry} po izvorima (${from}.–${to}.)`,
    countryDescription: (country, from, year, total, renewable) =>
      `${country}: proizvodnja struje po izvorima od ${from}. U ${year}. ukupno ${total}, obnovljivi izvori ${renewable}. Podaci ENTSO-E Transparency platforme, po godinama i izvorima.`,
    countryHeading: (inCountry) => `Proizvodnja struje ${inCountry}`,
    countryLead: (country, year, total, renewable, mix, load) =>
      `${country} je u ${year}. ${pastHr(country, "proizvela")} ${total} struje; obnovljivi izvori dali su ${renewable}${mix ? ` (${mix})` : ""}.${load ? ` Potrošnja (ukupno opterećenje sustava) bila je ${load}.` : ""}`,
    yearsHeading: "Po godinama",
    lastYearHeading: (year) => `Po izvorima, ${year}.`,
    running: (year) => `* ${year}.: godina još traje`,
    incomplete: (years) => `* ${years}.: platforma nije prijavila sve dane`,
    dropped: (since, sources) =>
      `Od ${since}. ENTSO-E za ovu zemlju nema proizvodnje iz izvora koje je prije navodio (${sources}), pa su ukupna proizvodnja i udio obnovljivih izvora manji od stvarnih.`,
    note: "Izvor: ENTSO-E Transparency Platform (stvarna proizvodnja po vrsti izvora, ukupno opterećenje). Dan bez podatka nije nula, nego ga nema; nepotpune godine su označene. Obnovljivi izvori: hidro, vjetar, sunce, biomasa, geotermalna; reverzibilne hidroelektrane nisu uračunate jer troše struju koju zatim vraćaju.",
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
  },
  prices: {
    title: "Cijena struje danas i sutra: burza, Hrvatska i regija",
    description:
      "Satne cijene struje na burzi za danas i sutra u Hrvatskoj (CROPEX) i regiji, s prosjekom, najnižom i najvišom cijenom dana. Uz Hrvatsku: Slovenija, Mađarska, Srbija, Austrija, sjeverna Italija, Albanija i Kosovo (ALPEX), burza dan unaprijed.",
    heading: (date) => `Cijena struje na burzi, ${date}`,
    headingFinding: (date, inCountry, low, high) =>
      `Cijena struje ${inCountry}, ${date}: najniža ${hoursHr(low)}, najviša ${hoursHr(high)}`,
    dayFinding: (date, inCountry, low, high) =>
      `${date}: cijena ${inCountry} najniža ${hoursHr(low)}, najviša ${hoursHr(high)}`,
    wholesale: "To je veleprodajna cijena, ne cijena na računu kućanstva.",
    colourHeading: "Dan u bojama",
    colourNote: (inCountry) =>
      `Svako je polje jedan sat po lokalnom vremenu, a boja cijena u tom satu. Prazno polje znači da cijene nema. Okvirom su označeni najjeftiniji i najskuplji sat ${inCountry}. Desno je prosjek dana. Za Italiju je prikazana sjeverna zona.`,
    without: (countries) => `ENTSO-E za taj dan nema cijenu za: ${countries}.`,
    lead: (date, country, average, low, lowHour, high, highHour) =>
      `Cijena struje na burzi dan-unaprijed za ${date}, ${country}: prosječno ${average} €/MWh, najniža ${low} €/MWh (${lowHour}), najviša ${high} €/MWh (${highHour}).`,
    tomorrowLead: (date, average) => `Za ${date} prosjek je ${average} €/MWh.`,
    summaryHeading: "Po zemljama",
    hoursHeading: (date) => `Po satu, ${date} (€/MWh)`,
    columns: {
      country: "Zemlja",
      average: "Prosjek",
      low: "Najniža",
      high: "Najviša",
      tomorrow: (date) => `Prosjek, ${date}`,
      hour: "Sat",
    },
    note: "Izvor: ENTSO-E Transparency Platform, cijene dan-unaprijed po zoni trgovanja u €/MWh, po lokalnom satu. Cijene za sutra objavljuju se oko podneva.",
    northernItaly: "Italija (sjever)",
    linkText: "Cijena struje danas",
  },
};

const en: EnergyCopy = {
  sourcesHeading: "Sources and method",
  generation: {
    title: "Electricity generation by country and source: the region",
    description:
      "How much electricity Croatia and the countries of the region generate and from which sources: yearly totals and renewable shares. Besides Croatia: Slovenia, Hungary, Serbia, Bosnia and Herzegovina, Montenegro, Italy, Austria, Albania and Kosovo, from the ENTSO-E Transparency Platform.",
    heading: "Electricity generation by country and source",
    lead: (year) =>
      `Latest complete year in the ENTSO-E Transparency Platform data: ${year}. Generation is the sum of reported generation per source; consumption is the total system load.`,
    linkText: "Electricity generation by country",
    columns: {
      country: "Country",
      year: "Year",
      total: "Generation",
      renewable: "Renewables",
      load: "Consumption",
      largest: "Largest source",
      source: "Source",
      share: "Share",
    },
    countryTitle: (inCountry, from, to) => `Electricity generation ${inCountry} by source (${from}–${to})`,
    countryDescription: (country, from, year, total, renewable) =>
      `${country}: electricity generation by source since ${from}. In ${year}, ${total} in total, renewables ${renewable}. ENTSO-E Transparency Platform data by year and source.`,
    countryHeading: (inCountry) => `Electricity generation ${inCountry}`,
    countryLead: (country, year, total, renewable, mix, load) =>
      `In ${year}, ${country} generated ${total} of electricity; renewables provided ${renewable}${mix ? ` (${mix})` : ""}.${load ? ` Consumption (total system load) was ${load}.` : ""}`,
    yearsHeading: "By year",
    lastYearHeading: (year) => `By source, ${year}`,
    running: (year) => `* ${year}: the year is not over yet`,
    incomplete: (years) => `* ${years}: the platform did not report every day`,
    dropped: (since, sources) =>
      `Since ${since}, ENTSO-E has no generation for this country from sources it listed before (${sources}), so the total and the renewable share are lower than the real ones.`,
    note: "Source: ENTSO-E Transparency Platform (actual generation per production type, total load). A day without data is missing, not zero; incomplete years are marked. Renewables: hydro, wind, solar, biomass, geothermal; pumped storage is left out because it returns electricity it consumed.",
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
  },
  prices: {
    title: "Electricity prices today and tomorrow: Croatia and region",
    description:
      "Hourly day-ahead electricity prices for today and tomorrow in Croatia (CROPEX) and the region, with the day's average, lowest and highest. Besides Croatia: Slovenia, Hungary, Serbia, Austria, northern Italy, Albania and Kosovo (ALPEX).",
    heading: (date) => `Electricity prices, ${date}`,
    headingFinding: (date, inCountry, low, high) =>
      `Electricity price ${inCountry}, ${date}: lowest ${hoursEn(low)}, highest ${hoursEn(high)}`,
    dayFinding: (date, inCountry, low, high) =>
      `${date}: price ${inCountry} lowest ${hoursEn(low)}, highest ${hoursEn(high)}`,
    wholesale: "This is the wholesale price, not a household tariff.",
    colourHeading: "The day in colour",
    colourNote: (inCountry) =>
      `Each field is one hour, local time, and its colour the price in that hour. An empty field means there is no price. The cheapest and the dearest hour ${inCountry} are outlined. On the right is the day's average. Italy is shown by its northern zone.`,
    without: (countries) => `ENTSO-E has no price that day for: ${countries}.`,
    lead: (date, country, average, low, lowHour, high, highHour) =>
      `Day-ahead electricity price for ${date}, ${country}: ${average} €/MWh on average, lowest ${low} €/MWh (${lowHour}), highest ${high} €/MWh (${highHour}).`,
    tomorrowLead: (date, average) => `For ${date} the average is ${average} €/MWh.`,
    summaryHeading: "By country",
    hoursHeading: (date) => `By hour, ${date} (€/MWh)`,
    columns: {
      country: "Country",
      average: "Average",
      low: "Lowest",
      high: "Highest",
      tomorrow: (date) => `Average, ${date}`,
      hour: "Hour",
    },
    note: "Source: ENTSO-E Transparency Platform, day-ahead prices per bidding zone in €/MWh, by local hour. Tomorrow's prices are published around noon.",
    northernItaly: "Italy (north)",
    linkText: "Electricity prices today",
  },
};

export const ENERGY_COPY: Record<Lang, EnergyCopy> = { hr, en };
