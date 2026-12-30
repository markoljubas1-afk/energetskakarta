/**
 * The words and figures of the three worksheets (seo/worksheetPages.ts), in both languages. The figures are fixed
 * and dated, not read from the release: a printed sheet and its answers must agree next year too. Every figure is
 * from the learning page (with its sources there) or, for capacities, from the map's build of 28 December 2026.
 */
import type { Lang } from "../state/url";

export const SHEET_KEYS = ["path", "energy", "sources"] as const;
export type SheetKey = (typeof SHEET_KEYS)[number];

/** What stands between a task's question and its lines: the drawing, a table to fill in, the capacities. */
export type Figure =
  | { kind: "path"; label: string; words: string }
  | { kind: "fill"; head: string[]; rows: string[][] }
  | { kind: "capacities"; column: string };

export interface Task {
  text: string;
  figure?: Figure;
  /** empty lines to write on */
  lines: number;
  answer: string;
}

export interface Sheet {
  title: string;
  /** subject and age, above the tasks */
  kind: string;
  description: string;
  /** what the card on the list of sheets says */
  summary: string;
  /** three things to know before the tasks */
  recall?: [term: string, text: string][];
  tasks: Task[];
  sources: string;
  /** a common mistake, for the teacher */
  mistake: string;
  /** schema.org typicalAgeRange */
  age: string;
}

type Source = "water" | "wind" | "sun" | "gas" | "coal" | "nuclear";

/**
 * Capacity in operation, MW, rounded to ten: the four kinds with the most in each country. Sums of what the
 * sources record in build 20261228T220625Z; water includes pumped storage, coal includes lignite.
 */
export const CAPACITIES: { country: "HR" | "SI" | "HU" | "RS"; sources: [Source, number][] }[] = [
  {
    country: "HR",
    sources: [
      ["water", 2130],
      ["wind", 1150],
      ["gas", 1100],
      ["sun", 470],
    ],
  },
  {
    country: "SI",
    sources: [
      ["water", 1170],
      ["coal", 920],
      ["nuclear", 730],
      ["gas", 340],
    ],
  },
  {
    country: "HU",
    sources: [
      ["sun", 4970],
      ["gas", 2830],
      ["nuclear", 2030],
      ["coal", 940],
    ],
  },
  {
    country: "RS",
    sources: [
      ["coal", 4790],
      ["water", 3050],
      ["wind", 660],
      ["gas", 600],
    ],
  },
];

export const SOURCE_NAMES: Record<Lang, Record<Source, string>> = {
  hr: { water: "voda", wind: "vjetar", sun: "sunce", gas: "plin", coal: "ugljen", nuclear: "nuklearna" },
  en: { water: "water", wind: "wind", sun: "sun", gas: "gas", coal: "coal", nuclear: "nuclear" },
};

export const SHEETS: Record<Lang, Record<SheetKey, Sheet>> = {
  hr: {
    path: {
      title: "Put struje",
      kind: "Radni list 1, Tehnička kultura, 8. razred",
      description:
        "Radni list za Tehničku kulturu u 8. razredu: dijelovi mreže od elektrane do kuće, naponi, pravilo N-1 i frekvencija. Jedna stranica A4.",
      summary: "Tehnička kultura, 8. razred: dijelovi mreže, naponi, pravilo N-1 i frekvencija",
      tasks: [
        {
          text: "Na crtežu je put struje od elektrane do kuće. Uz svaki broj upiši dio sustava.",
          figure: {
            kind: "path",
            label:
              "Crtež s lijeva na desno: elektrana, transformator, visoki stupovi s vodovima, trafostanica, niski stupovi s vodovima, kuća. Dijelovi su označeni brojevima od 1 do 6.",
            words:
              "Ponuđeno: kućanstvo, dalekovod, elektrana, vod nižeg napona, transformator koji podiže napon, trafostanica koja spušta napon.",
          },
          lines: 0,
          answer:
            "1 elektrana, 2 transformator koji podiže napon, 3 dalekovod, 4 trafostanica koja spušta napon, 5 vod nižeg napona, 6 kućanstvo.",
        },
        {
          text: "Razvrstaj napone u tablicu: 0,4 kV, 10 kV, 20 kV, 35 kV, 110 kV, 220 kV, 400 kV.",
          figure: {
            kind: "fill",
            head: ["Dio mreže", "Naponi"],
            rows: [
              ["Prijenosna mreža (dalekovodi)", ""],
              ["Distribucijska mreža (do naselja)", ""],
              ["Priključak kuće", ""],
            ],
          },
          lines: 0,
          answer:
            "Prijenosna mreža: 110, 220 i 400 kV. Distribucijska mreža: 10, 20 i 35 kV. Priključak kuće: 0,4 kV.",
        },
        {
          text: "Zašto se struja na velike udaljenosti prenosi visokim naponom?",
          lines: 2,
          answer:
            "Za istu snagu viši napon znači manju struju, a manja struja manje gubitke u žicama. Zagrijavanje žica raste s kvadratom struje.",
        },
        {
          text: "Grad napajaju dva dalekovoda i jedan ispadne. Ostaje li grad nužno bez struje? Kako se zove pravilo prema kojem se mreža tako vodi?",
          lines: 2,
          answer:
            "Ne ostaje: struja dolazi drugim dalekovodom, ako ga to ne preoptereti. To je pravilo N-1: mreža mora izdržati ispad jednog elementa.",
        },
        {
          text: "Koliko iznosi frekvencija mreže u Europi i što se s njom događa kad se troši više struje nego što se proizvodi?",
          lines: 2,
          answer:
            "50 Hz. Kad se troši više nego što se proizvodi, generatori se usporavaju i frekvencija pada.",
        },
        {
          text: "Otvori gridatlas.eu i u tražilicu upiši „Velebit” pa odaberi elektranu. Koja je to vrsta elektrane, na kojoj je rijeci i što radi kad struje ima previše?",
          lines: 2,
          answer:
            "RHE Velebit je reverzibilna hidroelektrana na Zrmanji, kod Obrovca. Kad struje ima previše, pumpa vodu u gornji bazen.",
        },
      ],
      sources:
        "HEP Proizvodnja (RHE Velebit), Uredba (EU) 2017/1485 (frekvencija i pravilo N-1), GridAtlas, Edukacija.",
      mistake:
        "„Visoki napon gura struju brže.” Napon ne mijenja brzinu dolaska struje, nego gubitke. Rijeka uz RHE Velebit piše i u Edukaciji, ako je na karti nije lako pročitati.",
      age: "13-15",
    },
    energy: {
      title: "Snaga i energija",
      kind: "Radni list 2, Fizika, 8. razred",
      description:
        "Radni list za Fiziku u 8. razredu: računanje s kilovatima, megavatima i megavatsatima na primjerima iz Hrvatske. Jedna stranica A4.",
      summary: "Fizika, 8. razred: računi s kW, MW i MWh na primjerima iz Hrvatske",
      recall: [
        ["Snaga P", "koliko elektrana daje u jednom trenutku (W, kW, MW)"],
        ["Vrijeme t", "koliko dugo radi tom snagom (h)"],
        ["Energija E = P · t", "koliko je ukupno proizvela (Wh, kWh, MWh)"],
      ],
      tasks: [
        {
          text: "Kuhalo od 2 kW radi 15 minuta. Koliko kilovatsati potroši?",
          lines: 2,
          answer: "15 min = 0,25 h. E = 2 kW × 0,25 h = 0,5 kWh.",
        },
        {
          text: "Sunčana elektrana Korlat ima 99 MW. Koliko energije proizvede ako pet sati radi punom snagom?",
          lines: 2,
          answer: "E = 99 MW × 5 h = 495 MWh.",
        },
        {
          text: "Baterijski spremnik u Šibeniku ima 60 MW i 120 MWh. Koliko dugo može raditi punom snagom, a koliko s 30 MW?",
          lines: 2,
          answer: "t = 120 MWh ÷ 60 MW = 2 h. S 30 MW: 120 ÷ 30 = 4 h.",
        },
        {
          text: "Reverzibilna hidroelektrana potroši 100 MWh da vodu ispumpa gore i vrati 79 % te energije. Koliko energije vrati, a koliko se izgubi?",
          lines: 2,
          answer: "Vrati 100 × 0,79 = 79 MWh. Izgubi se 100 − 79 = 21 MWh.",
        },
        {
          text: "Kućanstvo u Zagrebu troši 3500 kWh godišnje. Jedan kilovat sunčanih panela ondje proizvede oko 1250 kWh godišnje. Kolika snaga panela pokriva tu količinu?",
          lines: 2,
          answer: "3500 ÷ 1250 = 2,8 kW panela. To je godišnji zbroj: zimi i noću i dalje treba mreža.",
        },
        {
          text: "Sunčana i nuklearna elektrana imaju jednaku snagu. Hoće li u godini proizvesti jednako energije? Obrazloži.",
          lines: 3,
          answer:
            "Neće. Sunčana punom snagom radi samo dio dana i ovisi o vremenu i godišnjem dobu, a nuklearna radi gotovo stalno. Prihvatiti svako obrazloženje koje razlikuje snagu od sati rada.",
        },
      ],
      sources:
        "OpenStreetMap i Global Energy Monitor (Korlat, podaci od 28. 12. 2026.), FZOEU (Šibenik), EIA (povrat energije, SAD 2019.), Global Solar Atlas (Zagreb).",
      mistake:
        "Miješanje MW i MWh. Usporedba koja pomaže: snaga je kao brzina automobila, a energija kao prijeđeni put.",
      age: "13-15",
    },
    sources: {
      title: "Izvori energije",
      kind: "Radni list 3, Geografija, 6. razred; zadaci sa zvjezdicom za 2. razred gimnazije",
      description:
        "Radni list za Geografiju: obnovljivi i neobnovljivi izvori i snage elektrana u Hrvatskoj, Sloveniji, Mađarskoj i Srbiji. Jedna stranica A4.",
      summary: "Geografija, 6. razred i 2. razred gimnazije: vrste izvora i usporedba četiriju zemalja",
      tasks: [
        {
          text: "Razvrstaj izvore energije: ugljen, vjetar, nafta, sunce, prirodni plin, voda, uran, geotermalna toplina, biomasa.",
          figure: {
            kind: "fill",
            head: ["Vrsta", "Izvori"],
            rows: [
              ["Obnovljivi", ""],
              ["Neobnovljivi", ""],
            ],
          },
          lines: 0,
          answer:
            "Obnovljivi: vjetar, sunce, voda, geotermalna toplina, biomasa. Neobnovljivi: ugljen, nafta, prirodni plin, uran.",
        },
        {
          text: "Tablice pokazuju snagu elektrana u pogonu, za četiri vrste s najvećom snagom u svakoj zemlji. Koji je izvor prvi u kojoj zemlji? U kojim zemljama rade nuklearne elektrane? Koliko puta više sunčanih elektrana, po snazi, ima Mađarska od Hrvatske?",
          figure: { kind: "capacities", column: "Snaga (MW)" },
          lines: 2,
          answer:
            "Prvi su voda u Hrvatskoj i Sloveniji, sunce u Mađarskoj i ugljen u Srbiji. Nuklearne elektrane rade u Sloveniji i Mađarskoj. 4970 ÷ 470 = 10,6, dakle oko 11 puta.",
        },
        {
          text: "Kakav kraj treba vjetroelektrani, kakav velikoj hidroelektrani, a kakav sunčanoj elektrani?",
          lines: 2,
          answer:
            "Vjetroelektrani otvoreni hrptovi i obale sa stalnim vjetrom, hidroelektrani rijeka s mnogo vode i velikim padom, sunčanoj mnogo sunčanih sati i otvoren teren bez sjene. Prihvatiti i druge smislene odgovore.",
        },
        {
          text: "* Mogu li nuklearni reaktori u Mađarskoj (2030 MW) u godini proizvesti više struje od svih mađarskih sunčanih elektrana (4970 MW)? Godina ima 8760 sati, a 1 MW sunčanih panela u regiji daje najviše oko 1600 MWh godišnje.",
          lines: 2,
          answer:
            "Mogu, iako imaju manje od pola te snage. Nuklearni najviše 2030 × 8760 = 17 782 800 MWh, oko 17,8 TWh. Sunčane najviše 4970 × 1600 = 7 952 000 MWh, oko 8 TWh. Snaga nije isto što i proizvodnja.",
        },
        {
          text: "* U Hrvatsku je 2024. ušlo 38,8 TWh plina, od toga 69 % preko terminala na Krku. Koliko je to TWh? Navedi jednu prednost i jedan rizik oslanjanja na jedan ulaz.",
          lines: 2,
          answer:
            "38,8 × 0,69 = 26,8 TWh. Prednost: plin može stići brodom iz mnogo zemalja. Rizik: zastoj na jednom mjestu pogađa većinu dobave. Prihvatiti i druge obrazložene odgovore.",
        },
      ],
      sources:
        "OpenStreetMap i Global Energy Monitor (zbroj snaga zabilježenih 28. 12. 2026., zaokruženo na 10 MW; voda uključuje reverzibilne elektrane, ugljen i lignit), HERA (plin 2024.), Global Solar Atlas (sunce).",
      mistake:
        "„Veća snaga znači i više struje.” Četvrti zadatak pokazuje zašto to ne vrijedi. Snage su zbroj onoga što izvori bilježe, pa stvarne mogu biti nešto veće, osobito za plin u Hrvatskoj.",
      age: "11-17",
    },
  },
  en: {
    path: {
      title: "The path of electricity",
      kind: "Worksheet 1, technology, ages 13 to 15",
      description:
        "A technology worksheet for ages 13 to 15: the parts of the grid from plant to home, voltages, the N-1 rule and frequency. One A4 page.",
      summary: "Technology, ages 13 to 15: the parts of the grid, voltages, the N-1 rule and frequency",
      tasks: [
        {
          text: "The drawing shows the path of electricity from a power plant to a house. Write the part of the system beside each number.",
          figure: {
            kind: "path",
            label:
              "A drawing from left to right: a power plant, a transformer, tall pylons with lines, a substation, low poles with lines, a house. The parts are numbered from 1 to 6.",
            words:
              "Choose from: household, transmission line, power plant, lower-voltage line, transformer that raises the voltage, substation that lowers the voltage.",
          },
          lines: 0,
          answer:
            "1 power plant, 2 transformer that raises the voltage, 3 transmission line, 4 substation that lowers the voltage, 5 lower-voltage line, 6 household.",
        },
        {
          text: "Sort the voltages into the table: 0.4 kV, 10 kV, 20 kV, 35 kV, 110 kV, 220 kV, 400 kV.",
          figure: {
            kind: "fill",
            head: ["Part of the grid", "Voltages"],
            rows: [
              ["Transmission grid (long distances)", ""],
              ["Distribution grid (to towns)", ""],
              ["Connection of a house", ""],
            ],
          },
          lines: 0,
          answer:
            "Transmission grid: 110, 220 and 400 kV. Distribution grid: 10, 20 and 35 kV. Connection of a house: 0.4 kV. These are the levels used in Croatia.",
        },
        {
          text: "Why is electricity carried over long distances at high voltage?",
          lines: 2,
          answer:
            "For the same power a higher voltage means a smaller current, and a smaller current means smaller losses in the line. The heating of a line grows with the square of the current.",
        },
        {
          text: "Two lines lead to a town and one of them fails. Does the town have to lose its power? What is the rule called by which the grid is run that way?",
          lines: 2,
          answer:
            "No: electricity arrives by the other line, if that does not overload it. This is the N-1 rule: the grid must withstand the loss of one element.",
        },
        {
          text: "What is the frequency of the grid in Europe, and what happens to it when more electricity is used than generated?",
          lines: 2,
          answer:
            "50 Hz. When more is used than generated, the generators slow down and the frequency falls.",
        },
        {
          text: "Open gridatlas.eu/en and search for “Velebit”, then choose the power plant. What kind of power plant is it, on which river, and what does it do when there is too much electricity?",
          lines: 2,
          answer:
            "It is a pumped-storage hydro plant on the Zrmanja, near Obrovac. When there is too much electricity, it pumps water to its upper reservoir.",
        },
      ],
      sources:
        "HEP Proizvodnja (the Velebit plant), Regulation (EU) 2017/1485 (frequency and the N-1 rule), GridAtlas learning corner.",
      mistake:
        "“High voltage pushes electricity faster.” Voltage does not change how soon electricity arrives, but how much is lost. The river of the Velebit plant is also named in the learning corner, if it is hard to read on the map.",
      age: "13-15",
    },
    energy: {
      title: "Power and energy",
      kind: "Worksheet 2, physics, ages 13 to 15",
      description:
        "A physics worksheet for ages 13 to 15: working with kilowatts, megawatts and megawatt-hours on examples from Croatia. One A4 page.",
      summary: "Physics, ages 13 to 15: working with kW, MW and MWh on examples from Croatia",
      recall: [
        ["Power P", "how much a plant delivers at one moment (W, kW, MW)"],
        ["Time t", "how long it runs at that power (h)"],
        ["Energy E = P · t", "how much it generated in all (Wh, kWh, MWh)"],
      ],
      tasks: [
        {
          text: "A 2 kW kettle runs for 15 minutes. How many kilowatt-hours does it use?",
          lines: 2,
          answer: "15 min = 0.25 h. E = 2 kW × 0.25 h = 0.5 kWh.",
        },
        {
          text: "The Korlat solar plant has 99 MW. How much energy does it generate if it runs at full power for five hours?",
          lines: 2,
          answer: "E = 99 MW × 5 h = 495 MWh.",
        },
        {
          text: "The battery in Šibenik has 60 MW and 120 MWh. How long can it run at full power, and how long at 30 MW?",
          lines: 2,
          answer: "t = 120 MWh ÷ 60 MW = 2 h. At 30 MW: 120 ÷ 30 = 4 h.",
        },
        {
          text: "A pumped-storage plant uses 100 MWh to pump water up and gives back 79% of that energy. How much does it give back, and how much is lost?",
          lines: 2,
          answer: "It gives back 100 × 0.79 = 79 MWh. Lost: 100 − 79 = 21 MWh.",
        },
        {
          text: "A household in Zagreb uses 3,500 kWh a year. One kilowatt of solar panels there generates about 1,250 kWh a year. What power of panels covers that amount?",
          lines: 2,
          answer:
            "3,500 ÷ 1,250 = 2.8 kW of panels. That is a yearly sum: in winter and at night the grid is still needed.",
        },
        {
          text: "A solar plant and a nuclear plant have the same power. Will they generate the same energy in a year? Explain.",
          lines: 3,
          answer:
            "No. A solar plant runs at full power for only part of the day and depends on the weather and the season, while a nuclear plant runs almost all the time. Accept any explanation that tells power from hours of running.",
        },
      ],
      sources:
        "OpenStreetMap and Global Energy Monitor (Korlat, data of 28 December 2026), FZOEU (Šibenik), EIA (energy given back, USA 2019), Global Solar Atlas (Zagreb).",
      mistake:
        "Mixing up MW and MWh. A comparison that helps: power is like a car's speed, energy like the distance travelled.",
      age: "13-15",
    },
    sources: {
      title: "Energy sources",
      kind: "Worksheet 3, geography, ages 11 to 13; tasks with an asterisk for ages 15 to 17",
      description:
        "A geography worksheet: renewable and non-renewable sources, and plant capacities in Croatia, Slovenia, Hungary and Serbia. One A4 page.",
      summary: "Geography, ages 11 to 13 and 15 to 17: kinds of sources and four countries compared",
      tasks: [
        {
          text: "Sort the energy sources: coal, wind, oil, sun, natural gas, water, uranium, geothermal heat, biomass.",
          figure: {
            kind: "fill",
            head: ["Kind", "Sources"],
            rows: [
              ["Renewable", ""],
              ["Non-renewable", ""],
            ],
          },
          lines: 0,
          answer:
            "Renewable: wind, sun, water, geothermal heat, biomass. Non-renewable: coal, oil, natural gas, uranium.",
        },
        {
          text: "The tables show the capacity of plants in operation, for the four kinds with the most capacity in each country. Which source comes first in which country? In which countries do nuclear plants operate? How many times more solar capacity does Hungary have than Croatia?",
          figure: { kind: "capacities", column: "Capacity (MW)" },
          lines: 2,
          answer:
            "First are water in Croatia and Slovenia, sun in Hungary and coal in Serbia. Nuclear plants operate in Slovenia and Hungary. 4,970 ÷ 470 = 10.6, so about 11 times.",
        },
        {
          text: "What kind of landscape does a wind farm need, what kind a large hydro plant, and what kind a solar plant?",
          lines: 2,
          answer:
            "A wind farm open ridges and coasts with steady wind, a hydro plant a river with much water and a large drop, a solar plant many hours of sunshine and open ground without shade. Accept other sensible answers.",
        },
        {
          text: "* Can Hungary's nuclear reactors (2,030 MW) generate more electricity in a year than all its solar plants (4,970 MW)? A year has 8,760 hours, and 1 MW of solar panels in the region gives at most about 1,600 MWh a year.",
          lines: 2,
          answer:
            "They can, with less than half the capacity. Nuclear at most 2,030 × 8,760 = 17,782,800 MWh, about 17.8 TWh. Solar at most 4,970 × 1,600 = 7,952,000 MWh, about 8 TWh. Capacity is not generation.",
        },
        {
          text: "* In 2024, 38.8 TWh of gas entered Croatia, 69% of it through the terminal on Krk. How many TWh is that? Name one advantage and one risk of relying on one entry point.",
          lines: 2,
          answer:
            "38.8 × 0.69 = 26.8 TWh. Advantage: gas can come by ship from many countries. Risk: a stoppage in one place hits most of the supply. Accept other reasoned answers.",
        },
      ],
      sources:
        "OpenStreetMap and Global Energy Monitor (sums of capacities recorded on 28 December 2026, rounded to 10 MW; water includes pumped storage, coal includes lignite), HERA (gas in 2024), Global Solar Atlas (sun).",
      mistake:
        "“More capacity means more electricity.” Task 4 shows why that does not hold. Capacities are sums of what the sources record, so the real ones may be somewhat higher, above all for gas in Croatia.",
      age: "11-17",
    },
  },
};
