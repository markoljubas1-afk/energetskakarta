/**
 * Guided stories (Faza 35-2): a few steps in which the map moves by itself, switches on what the step is
 * about and lights one kind of thing, while the reader reads two sentences. A story is data, not code: each
 * step names a view, layers and at most one spotlight, and is applied through the same state the address
 * bar holds, so a step can show nothing the reader could not have set by hand.
 *
 * Steps point at places, never at single objects by id: an object can leave the data with the next build,
 * a place cannot.
 */
import type { CountryCode, LayerKey } from "../domain";
import type { Spotlight } from "../map/spotlight";
import type { AppState, Lang, View } from "../state/url";
import { STORY_KEYS, type StoryKey } from "./keys";
import type { StoryMark } from "./marks";

export { STORY_KEYS, type StoryKey };

type Text = Record<Lang, string>;

export interface StoryStep {
  view: View;
  layers: readonly LayerKey[];
  /** the live flows and prices are part of the picture */
  live?: true;
  /** the air quality layer is the picture (it is not one of `layers`: its data is not part of the build) */
  air?: true;
  /** the cards under the map start folded: the step is about what is on the map, and they would cover it */
  cards?: "folded";
  /** only these countries; absent: the whole region */
  countries?: readonly CountryCode[];
  /** one technology or voltage lit, the rest receding */
  spotlight?: Exclude<Spotlight, null>;
  /**
   * The story's point of light in this step: waiting at the start of the route, travelling its whole
   * length, or arrived at its end. Absent: no light.
   */
  traveller?: "start" | "travel" | "end";
  /** the map tilted and turned for this step (degrees); absent: flat, north up */
  tilt?: { pitch: number; bearing: number };
  /** places where something happened, with a short label (stories/marks.ts); absent: none */
  marks?: readonly StoryMark[];
  title: Text;
  text: Text;
}

export interface Story {
  key: StoryKey;
  title: Text;
  summary: Text;
  /** the route its point of light follows (data/routes.ts); the story is offered only when the data has it */
  route?: string;
  steps: readonly StoryStep[];
}

const REGION: View = { lng: 16.2, lat: 44.6, zoom: 5.2 };
const CROATIA: View = { lng: 16.4, lat: 44.5, zoom: 6.5 };
const ZAGREB_AREA: View = { lng: 16.0, lat: 45.8, zoom: 9.3 };
const KRSKO: View = { lng: 15.515, lat: 45.938, zoom: 9.5 };
/** between the 400 kV substations Podgorica 2 and Ribarevine (Montenegro), both on screen */
const RIBAREVINE_PODGORICA: View = { lng: 19.47, lat: 42.72, zoom: 8.4 };
/** Zemblak, by Korçë, where the 400 kV line leaves Albania for Kardia in Greece */
const ZEMBLAK: View = { lng: 20.95, lat: 40.6, zoom: 8.6 };
/**
 * the area that went dark on 21 June 2024: Montenegro, Bosnia and Herzegovina, Albania and Dalmatia, with both
 * fault marks (the second, by Zemblak, is the furthest south-east) on screen
 */
const SOUTH_EAST: View = { lng: 18.5, lat: 42.3, zoom: 6.2 };

/*
 * Where the two lines failed on 21 June 2024. Source: ENTSO-E, "Final report on the grid incident in South-East
 * Europe on 21 June 2024" (2025), sections 6.2 and 6.3
 * (https://www.entsoe.eu/news/2025/02/25/entso-e-publishes-the-final-report-on-the-grid-incident-in-south-east-europe/).
 * Placed on the lines' routes in build 20261209 (OpenStreetMap, ODbL):
 * - Podgorica 2 – Ribarevine, osm:way/1256006069 (84.6 km): the report names "span 174–175" but gives no
 *   position, so the mark stands halfway along the line: it marks the line, not the span (approximate).
 * - Zemblak – Kardia, osm:way/666594586 (94.6 km): between pylons 257 and 258 "on Albanian territory", at 19.2 %
 *   of the line from Zemblak; on this route that share falls about 0.5 km past the Greek border (Natural Earth
 *   borders), so the mark stands on the route about 3 km inside Albania.
 */
// the first label says its place is approximate (owner, 2026-12-15): the report gives the span, not where it lies
const FIRST_FAULT = {
  lng: 19.408,
  lat: 42.75,
  label: { hr: "Ispad 12:09 (približno)", en: "Tripped 12:09 (approx.)" },
} as const;
const SECOND_FAULT = { lng: 21.0, lat: 40.602, label: { hr: "Ispad 12:21", en: "Tripped 12:21" } } as const;

/** A place of the geothermal layer by its name, at the point overrides/geothermal.yaml gives it. */
const named = (lng: number, lat: number, hr: string, en = hr): StoryMark => ({
  lng,
  lat,
  label: { hr, en },
  place: true,
});
const VELIKA_1 = named(16.88, 45.87, "Velika 1");
const HEAT_IN_USE: readonly StoryMark[] = [
  named(15.97, 45.3, "Topusko"),
  named(15.94, 45.78, "Sveta Nedelja i Zagreb", "Sveta Nedelja and Zagreb"),
  named(18.45, 45.59, "Bizovac"),
  named(18.75, 45.05, "Bošnjaci"),
];
const PLANNED_PLANTS: readonly StoryMark[] = [
  named(16.85, 46.3, "Mali Bukovec i Legrad", "Mali Bukovec and Legrad"),
  named(17.7, 45.7, "Slatina"),
  named(18.54, 45.12, "Babina Greda"),
];

export const STORIES: Record<StoryKey, Story> = {
  "put-struje": {
    key: "put-struje",
    title: { hr: "Put struje od elektrane do utičnice", en: "From the plant to the socket" },
    summary: {
      hr: "Šest kratkih koraka kroz mrežu: gdje struja nastaje, kako putuje i kako stiže do vas.",
      en: "Six short steps through the grid: where electricity is made, how it travels and how it reaches you.",
    },
    steps: [
      {
        view: REGION,
        layers: ["lines"],
        title: { hr: "Jedna mreža za cijelu regiju", en: "One grid for the whole region" },
        text: {
          hr: "Svaka crta je dalekovod. Zajedno čine mrežu koja ne staje na granicama: struja proizvedena u jednoj zemlji u istom se trenutku troši u drugoj.",
          en: "Every line is a transmission line. Together they form a grid that does not stop at borders: electricity made in one country is used in another at the same moment.",
        },
      },
      {
        view: KRSKO,
        layers: ["lines", "plants", "substations"],
        title: { hr: "Sve počinje u elektrani", en: "It all starts at a plant" },
        text: {
          hr: "Krugovi su elektrane: boja je tehnologija, a veličina snaga. Ovo je okolica Nuklearne elektrane Krško. Uz svaku veću elektranu je trafostanica u kojoj se napon podiže za put.",
          en: "The discs are power plants: colour is the technology, size the power. This is the area around the Krško nuclear plant. Next to every larger plant is a substation where the voltage is raised for the journey.",
        },
      },
      {
        view: { lng: 16.3, lat: 45.6, zoom: 7.2 },
        layers: ["lines", "substations"],
        spotlight: { kind: "voltage", value: "380+" },
        title: { hr: "Autoceste za struju", en: "Motorways for electricity" },
        text: {
          hr: "Istaknuti su vodovi od 400 kilovolta. Što je napon viši, to se manje energije izgubi putem, pa se na velike udaljenosti struja prenosi baš njima.",
          en: "The 400-kilovolt lines are lit. The higher the voltage, the less energy is lost on the way, so over long distances electricity travels along these.",
        },
      },
      {
        view: ZAGREB_AREA,
        layers: ["lines", "substations"],
        title: { hr: "Čvorišta: trafostanice", en: "The nodes: substations" },
        text: {
          hr: "Oko velikog grada vodovi se skupljaju u trafostanice. Ondje se napon spušta, a mreža je isprepletena, tako da struja ima više putova ako jedan vod ispadne.",
          en: "Around a large city the lines gather in substations. There the voltage is lowered, and the grid is meshed, so electricity has more than one way round if a line fails.",
        },
      },
      {
        view: { lng: 15.98, lat: 45.81, zoom: 11.6 },
        layers: ["lines", "substations", "distribution"],
        title: { hr: "Zadnji kilometri", en: "The last kilometres" },
        text: {
          hr: "Tanje crte su distribucijska mreža: vodovi nižeg napona koji se granaju po četvrtima i ulicama sve do kućnog priključka.",
          en: "The thinner lines are the distribution grid: lower-voltage lines that branch through districts and streets all the way to the connection of a house.",
        },
      },
      {
        view: REGION,
        layers: ["lines", "plants"],
        title: { hr: "I sve to u istom trenutku", en: "And all of it at the same moment" },
        text: {
          hr: "Struja se ne skladišti u mreži: koliko se u ovom trenutku troši, toliko se u ovom trenutku proizvodi. Zato je cijela ova slika jedan stroj koji nikad ne staje.",
          en: "Electricity is not stored in the grid: as much as is being used right now is being generated right now. That makes this whole picture one machine that never stops.",
        },
      },
    ],
  },
  kilovatsat: {
    key: "kilovatsat",
    title: { hr: "Put jednog kilovatsata", en: "The journey of one kilowatt-hour" },
    summary: {
      hr: "Točka svjetla putuje stvarnim dalekovodima od vjetra u Dalmaciji do utičnice u Zagrebu.",
      en: "A point of light travels along real transmission lines from the wind in Dalmatia to a socket in Zagreb.",
    },
    route: "dalmacija-zagreb",
    steps: [
      {
        view: { lng: 16.45, lat: 43.78, zoom: 8.4 },
        layers: ["lines", "plants"],
        spotlight: { kind: "technology", value: "wind" },
        title: { hr: "Ovdje hvatamo vjetar", en: "Here we catch the wind" },
        text: {
          hr: "Istaknute su vjetroelektrane u zaleđu Dalmacije. Kad puše, proizvode struju, ali potrošači su daleko: do Zagreba je oko 250 kilometara zračne linije.",
          en: "The wind farms of the Dalmatian hinterland are lit. When it blows they generate electricity, but the users are far away: Zagreb is about 250 kilometres off as the crow flies.",
        },
      },
      {
        view: { lng: 16.501, lat: 43.602, zoom: 10.2 },
        layers: ["lines", "substations"],
        traveller: "start",
        title: { hr: "Priprema za put", en: "Getting ready for the road" },
        text: {
          hr: "Uz elektranu se napon diže na 110 ili 220 kilovolta, a u velikoj trafostanici Konjsko kraj Splita na 400. Što je napon viši, manje se energije izgubi na dugom putu.",
          en: "At the plant the voltage is raised to 110 or 220 kilovolts, and at the large Konjsko substation near Split to 400. The higher the voltage, the less energy is lost on a long way.",
        },
      },
      {
        // seen from the south-east, looking along the route towards Zagreb
        view: { lng: 15.45, lat: 44.85, zoom: 7.1 },
        tilt: { pitch: 48, bearing: -28 },
        layers: ["lines"],
        spotlight: { kind: "voltage", value: "380+" },
        traveller: "travel",
        title: { hr: "Energetska autocesta", en: "The energy motorway" },
        text: {
          hr: "Točka ide stvarnim vodovima od 400 kilovolta: od Konjskog preko Velebita i Meline kod Rijeke do Tumbra kraj Zagreba, oko četiristo kilometara. Tom mrežom upravlja HOPS.",
          en: "The point follows real 400-kilovolt lines: from Konjsko over Velebit and Melina near Rijeka to Tumbri near Zagreb, about four hundred kilometres. HOPS runs this grid.",
        },
      },
      {
        view: { lng: 15.868, lat: 45.681, zoom: 10.2 },
        layers: ["lines", "substations"],
        traveller: "end",
        title: { hr: "Silazak s autoceste", en: "Leaving the motorway" },
        text: {
          hr: "U trafostanici Tumbri napon se spušta s 400 na 110 kilovolta. Odavde vodovi nižeg napona kreću prema gradu i njegovim trafostanicama.",
          en: "At the Tumbri substation the voltage is lowered from 400 to 110 kilovolts. From here lower-voltage lines set off towards the city and its substations.",
        },
      },
      {
        view: { lng: 15.98, lat: 45.81, zoom: 11.6 },
        layers: ["lines", "substations", "distribution"],
        title: { hr: "Do utičnice, uz jednu ispravku", en: "To the socket, with one correction" },
        text: {
          hr: "Distribucijska mreža spušta napon do 230 volti u utičnici. I ispravka: struja ne putuje kao paket. Kilovatsat koji Zagreb troši netko u mreži proizvodi u istom trenutku; točka je bila slika, ne fizika.",
          en: "The distribution grid lowers the voltage to 230 volts at the socket. And a correction: electricity does not travel as a parcel. The kilowatt-hour Zagreb uses is generated somewhere in the grid at the same moment; the point was a picture, not physics.",
        },
      },
    ],
  },
  sunce: {
    key: "sunce",
    title: { hr: "Sunce: gdje ga ima i kamo s njim", en: "The sun: where it shines and where to put it" },
    summary: {
      hr: "Koliko sunčana elektrana daje na sjeveru, a koliko na jugu, gdje već stoje i što još treba osim sunca.",
      en: "How much a solar plant yields in the north and in the south, where they already stand, and what it takes besides sun.",
    },
    steps: [
      {
        view: { lng: 15.2, lat: 43.6, zoom: 5.4 },
        layers: ["solar"],
        title: { hr: "Karta sunca", en: "A map of the sun" },
        text: {
          hr: "Boja kaže koliko bi struje u prosječnoj godini dao jedan kilovat sunčanih panela: tamnije je manje, žuto je više. Kliknite bilo gdje i u traci dolje piše brojka za to mjesto.",
          en: "The colour says how much electricity one kilowatt of solar panels would give in an average year: darker is less, yellow is more. Click anywhere and the bar below gives the figure for that place.",
        },
      },
      {
        view: { lng: 13.2, lat: 46.4, zoom: 6.6 },
        layers: ["solar"],
        title: { hr: "Sjever: Alpe i magla", en: "The north: the Alps and the fog" },
        text: {
          hr: "U alpskim dolinama i kotlinama sjeverno od njih prinos je najmanji: planine bacaju sjenu, a zimi se magla danima ne diže. Isti panel ovdje daje osjetno manje nego na obali.",
          en: "In the Alpine valleys and the basins north of them the yield is the lowest: mountains cast shade, and in winter the fog does not lift for days. The same panel gives noticeably less here than on the coast.",
        },
      },
      {
        view: { lng: 16.6, lat: 43.6, zoom: 7.2 },
        layers: ["solar"],
        title: { hr: "Jug: Dalmacija", en: "The south: Dalmatia" },
        text: {
          hr: "Na dalmatinskoj obali i otocima isti kilovat panela daje oko petinu više nego u Zagrebu. Razlika nije golema, ali kroz dvadeset i pet godina rada elektrane odlučuje o isplativosti.",
          en: "On the Dalmatian coast and islands the same kilowatt of panels gives about a fifth more than in Zagreb. The difference is not huge, but over twenty-five years of a plant's life it decides whether it pays.",
        },
      },
      {
        view: { lng: 16.4, lat: 44.5, zoom: 6.5 },
        layers: ["solar", "plants"],
        countries: ["HR"],
        spotlight: { kind: "technology", value: "solar" },
        title: { hr: "Gdje elektrane već stoje", en: "Where plants already stand" },
        text: {
          hr: "Istaknute su sunčane elektrane u Hrvatskoj koje otvoreni izvori poznaju. Nisu sve na najsunčanijim mjestima: jednako važni su ravno zemljište, vlasništvo i blizina mreže.",
          en: "The solar plants in Croatia that open sources know of are lit. Not all of them are in the sunniest places: flat land, ownership and a grid nearby matter just as much.",
        },
      },
      {
        view: { lng: 16.4, lat: 44.5, zoom: 6.5 },
        layers: ["solar", "lines", "capacity"],
        title: { hr: "Sunce nije dovoljno: treba i mreža", en: "Sun is not enough: it takes a grid" },
        text: {
          hr: "Struju treba nekamo predati. Točke su trafostanice HEP ODS-a: zelene još imaju mjesta za nove elektrane, crvene nemaju. Dobra lokacija je ondje gdje se poklope sunce i slobodan priključak.",
          en: "The electricity has to be handed over somewhere. The dots are HEP ODS substations: green ones still have room for new plants, red ones do not. A good site is where sun and a free connection coincide.",
        },
      },
    ],
  },
  "odakle-struja": {
    key: "odakle-struja",
    title: { hr: "Odakle struja u Hrvatskoj", en: "Where Croatia's electricity comes from" },
    summary: {
      hr: "Voda, vjetar, sunce, pola jedne nuklearke i susjedi: izvori hrvatske struje, jedan po jedan.",
      en: "Water, wind, sun, half of a nuclear plant and the neighbours: the sources of Croatia's electricity, one by one.",
    },
    steps: [
      {
        view: CROATIA,
        layers: ["lines", "plants"],
        countries: ["HR"],
        title: { hr: "Elektrane u Hrvatskoj", en: "The plants in Croatia" },
        text: {
          hr: "Ovo su sve elektrane u Hrvatskoj koje otvoreni izvori poznaju. Boje u legendi kažu koja je koje vrste.",
          en: "These are all the plants in Croatia that open sources know of. The colours in the legend say which is which kind.",
        },
      },
      {
        view: CROATIA,
        layers: ["lines", "plants"],
        countries: ["HR"],
        spotlight: { kind: "technology", value: "hydro" },
        title: { hr: "Voda", en: "Water" },
        text: {
          hr: "Hidroelektrane su okosnica domaće proizvodnje: na Dravi na sjeveru te na rijekama i akumulacijama od Like do Dalmacije. Koliko daju, ovisi o tome koliko je godina kišna.",
          en: "Hydro plants are the backbone of domestic generation: on the Drava in the north and on rivers and reservoirs from Lika to Dalmatia. How much they give depends on how wet the year is.",
        },
      },
      {
        view: { lng: 16.4, lat: 43.9, zoom: 7.6 },
        layers: ["lines", "plants"],
        countries: ["HR"],
        spotlight: { kind: "technology", value: "wind" },
        title: { hr: "Vjetar", en: "Wind" },
        text: {
          hr: "Vjetroelektrane stoje ondje gdje puše: na grebenima dalmatinskog zaleđa i Like, uz vodove koji njihovu struju odvode prema gradovima.",
          en: "Wind farms stand where it blows: on the ridges of the Dalmatian hinterland and Lika, next to the lines that carry their electricity towards the cities.",
        },
      },
      {
        view: CROATIA,
        layers: ["lines", "plants"],
        countries: ["HR"],
        spotlight: { kind: "technology", value: "solar" },
        title: { hr: "Sunce", en: "Sun" },
        text: {
          hr: "Sunčane elektrane su najmlađe i najbrže rastu. Na karti su one veće, samostalne; krovne elektrane na kućama otvoreni izvori uglavnom ne bilježe.",
          en: "Solar plants are the youngest and grow the fastest. The map has the larger, stand-alone ones; rooftop systems on houses are mostly not recorded by open sources.",
        },
      },
      {
        view: KRSKO,
        layers: ["lines", "plants"],
        spotlight: { kind: "technology", value: "nuclear" },
        title: { hr: "Pola nuklearke preko granice", en: "Half of a nuclear plant across the border" },
        text: {
          hr: "Nuklearna elektrana Krško je u Sloveniji, ali je napola u hrvatskom vlasništvu, pa polovica njezine proizvodnje pripada Hrvatskoj.",
          en: "The Krško nuclear plant is in Slovenia, but it is half Croatian-owned, so half of what it generates belongs to Croatia.",
        },
      },
      {
        view: REGION,
        layers: ["lines"],
        live: true,
        title: { hr: "A ostatak: susjedi", en: "And the rest: the neighbours" },
        text: {
          hr: "Što domaće elektrane u nekom satu ne pokriju, dolazi preko granica, a kad je viška, odlazi. Strelice pokazuju kamo struja teče upravo sada.",
          en: "What domestic plants do not cover in a given hour arrives across the borders, and when there is a surplus it leaves. The arrows show where electricity is flowing right now.",
        },
      },
    ],
  },
  granice: {
    key: "granice",
    title: { hr: "Zašto su granice važne", en: "Why borders matter" },
    summary: {
      hr: "Kako su zemlje spojene, kamo struja teče i zašto u svakoj stoji drukčije.",
      en: "How countries are joined, where electricity flows and why it costs something different in each.",
    },
    steps: [
      {
        view: REGION,
        layers: ["lines"],
        spotlight: { kind: "voltage", value: "380+" },
        title: { hr: "Sustav bez granica", en: "A system without borders" },
        text: {
          hr: "Vodovi najvišeg napona prelaze granice kao da ih nema. Kontinentalna Europa radi kao jedan sustav na istoj frekvenciji od 50 herca.",
          en: "The highest-voltage lines cross borders as if they were not there. Continental Europe runs as one system at the same frequency of 50 hertz.",
        },
      },
      {
        view: { lng: 16.6, lat: 46.1, zoom: 7.3 },
        layers: ["lines", "substations"],
        spotlight: { kind: "voltage", value: "380+" },
        title: { hr: "Prijelazi: interkonektori", en: "The crossings: interconnectors" },
        text: {
          hr: "Vod koji spaja dvije zemlje zove se interkonektor. Ovdje se na malom prostoru susreću mreže Hrvatske, Slovenije i Mađarske.",
          en: "A line that joins two countries is called an interconnector. Here the grids of Croatia, Slovenia and Hungary meet within a small area.",
        },
      },
      {
        view: { lng: 16.3, lat: 42.6, zoom: 6.4 },
        layers: ["lines"],
        title: { hr: "I ispod mora", en: "Under the sea as well" },
        text: {
          hr: "Granica može biti i more. Podmorski kabel ispod Jadrana spaja Italiju i Crnu Goru, pa struja s Balkana može izravno do talijanskog tržišta i natrag.",
          en: "A border can be the sea. A submarine cable under the Adriatic joins Italy and Montenegro, so electricity from the Balkans can go straight to the Italian market and back.",
        },
      },
      {
        view: REGION,
        layers: ["lines"],
        live: true,
        title: { hr: "Kamo teče i koliko stoji", en: "Where it flows and what it costs" },
        text: {
          hr: "Strelice su tokovi preko granica u ovom satu, a boja zemlje cijena na burzi. Struja teče onamo gdje je skuplja, sve dok vodovi na granici imaju mjesta.",
          en: "The arrows are the flows across borders in this hour, and a country's colour is its price on the exchange. Electricity flows to where it is dearer, for as long as the lines at the border have room.",
        },
      },
      {
        view: REGION,
        layers: ["lines", "plants"],
        title: { hr: "Zato se isplati biti spojen", en: "Why being connected pays" },
        text: {
          hr: "Kad jednoj zemlji stane velika elektrana ili presuši voda, ostale je pokriju u istom trenutku. Što je više prijelaza, to je sustav sigurniji, a cijene ujednačenije.",
          en: "When a large plant stops in one country, or the water runs low, the others cover for it at the same moment. The more crossings there are, the safer the system and the more even the prices.",
        },
      },
    ],
  },
  "kad-ispadne-vod": {
    key: "kad-ispadne-vod",
    title: { hr: "Kad ispadne vod", en: "When a line fails" },
    summary: {
      hr: "Kako je mreža građena da izdrži jedan ispad, i što se dogodilo 21. lipnja 2024., kad su ispala dva.",
      en: "How the grid is built to survive one outage, and what happened on 21 June 2024, when two came.",
    },
    // The incident as the ENTSO-E Expert Panel's final report gives it (24 February 2025; times in CEST):
    // first trip 12:09:16, second 12:21:30, cascade from 12:24, load restored for all TSOs around 16h.
    steps: [
      {
        view: REGION,
        layers: ["lines", "substations"],
        spotlight: { kind: "voltage", value: "380+" },
        title: { hr: "Mreža je pletivo, ne lanac", en: "A mesh, not a chain" },
        text: {
          hr: "Istaknuti su vodovi od 400 kilovolta. Spojeni su u petlje, pa do većine velikih trafostanica vodi više od jednog puta: kad jedan vod ispadne, struja sama krene ostalima. To je pravilo N-1.",
          en: "The 400-kilovolt lines are lit. They are joined in loops, so most large substations can be reached by more than one way: when one line fails, electricity takes the others by itself. That is the N-1 rule.",
        },
      },
      {
        view: ZAGREB_AREA,
        layers: ["lines", "substations"],
        title: { hr: "Više putova do grada", en: "More than one way into the city" },
        text: {
          hr: "Oko Zagreba se vodovi skupljaju u trafostanice povezane s više strana. Operator unaprijed provjerava da ispad bilo kojeg od njih ne preoptereti ostale ni ne ostavi grad bez struje.",
          en: "Around Zagreb the lines gather in substations connected from more than one side. The operator checks in advance that the loss of any one of them neither overloads the rest nor leaves the city without power.",
        },
      },
      {
        view: RIBAREVINE_PODGORICA,
        layers: ["lines", "substations"],
        spotlight: { kind: "voltage", value: "380+" },
        marks: [FIRST_FAULT],
        title: { hr: "21. lipnja 2024., 12:09", en: "21 June 2024, 12:09" },
        text: {
          hr: "Na sjeveru Crne Gore ispada vod od 400 kV Ribarevine – Podgorica: raslinje ispod njega izazvalo je kratki spoj. Struja teče drugim vodovima i mreža drži, ali više nije spremna za sljedeći ispad, a proračuni operatora to ne pokazuju.",
          en: "In the north of Montenegro the 400 kV line Ribarevine – Podgorica fails: vegetation beneath it caused a short circuit. Electricity flows along the other lines and the grid holds, but it is no longer ready for the next outage, and the operators' calculations do not show it.",
        },
      },
      {
        view: ZEMBLAK,
        layers: ["lines", "substations"],
        spotlight: { kind: "voltage", value: "380+" },
        marks: [{ ...FIRST_FAULT, past: true }, SECOND_FAULT],
        title: { hr: "12:21: drugi vod", en: "12:21: a second line" },
        text: {
          hr: "Dvanaest minuta kasnije, opet zbog raslinja, ispada vod od 400 kV Zemblak – Kardia između Albanije i Grčke. Sada nedostaju dva voda, a napon na jugoistoku naglo pada.",
          en: "Twelve minutes later, again because of vegetation, the 400 kV line Zemblak – Kardia between Albania and Greece fails. Two lines are now missing, and the voltage in the south-east falls fast.",
        },
      },
      {
        view: SOUTH_EAST,
        layers: ["lines"],
        marks: [
          { ...FIRST_FAULT, past: true },
          { ...SECOND_FAULT, past: true },
        ],
        title: { hr: "12:24: mrak", en: "12:24: darkness" },
        text: {
          hr: "Zaštita odspaja vod za vodom i taj se dio mreže odvaja od ostatka Europe. Bez struje ostaju velik dio Crne Gore, BiH i Albanije te gotovo cijela Dalmacija; opskrba svih kupaca vraćena je do oko 16 sati.",
          en: "Protection disconnects one line after another, and this part of the grid separates from the rest of Europe. Much of Montenegro, Bosnia and Herzegovina and Albania and nearly all of Dalmatia lose power; supply to all customers was back by about 4 pm.",
        },
      },
      {
        view: REGION,
        layers: ["lines", "substations"],
        title: { hr: "N-1 štiti od jednog ispada, ne od dva", en: "N-1 guards against one outage, not two" },
        text: {
          hr: "Istraga ENTSO-E kaže da je mreža do 12:09 bila N-1 sigurna, a poslije nije; to se nije vidjelo jer pogled operatora nije sezao dovoljno daleko u susjedne mreže, a dvanaest minuta premalo je za ručni proračun. Preporuke: orezivati raslinje i dijeliti pogled na mrežu.",
          en: "The ENTSO-E investigation found the grid N-1 secure until 12:09 and not after; nobody saw it, because the operators' view did not reach far enough into neighbouring grids, and twelve minutes were too few for a manual calculation. Its advice: trim the vegetation and share the view of the grid.",
        },
      },
    ],
  },
  /*
   * How to read the air quality layer (tasks/todo.md, „Vođena priča za zrak”, owner 2026-12-22). It teaches
   * the layer's own rules and says nothing about causes or health: the eight hours are STALE_AFTER_HOURS
   * (data/air.ts), the sources are those the layer credits. No figure that ages.
   */
  zrak: {
    key: "zrak",
    title: { hr: "Kako čitati zrak na karti", en: "How to read the air on the map" },
    summary: {
      hr: "Što znače krugovi i boje, zašto gradovi nisu izravno usporedivi i odakle mjerenja dolaze.",
      en: "What the circles and colours mean, why cities are not directly comparable and where the measurements come from.",
    },
    steps: [
      {
        view: REGION,
        layers: [],
        air: true,
        cards: "folded",
        title: { hr: "Krug je grad, boja je razred", en: "A circle is a city, its colour a class" },
        text: {
          hr: "Svaki krug je jedan grad. Boja je razred kvalitete zraka njegove najlošije mjerne točke u zadnjem izmjerenom satu, prema ljestvici Europske agencije za okoliš (EEA). Legenda boja i popis gradova su u kartici „Kvaliteta zraka” ispod karte.",
          en: 'Each circle is one city. Its colour is the air quality class of its worst sampling point in the newest measured hour, on the scale of the European Environment Agency (EEA). The legend of the colours and the list of cities are in the "Air quality" card below the map.',
        },
      },
      {
        view: REGION,
        layers: [],
        air: true,
        cards: "folded",
        title: { hr: "Sivo i isprekidano", en: "Grey and dashed" },
        text: {
          hr: "Siv krug znači da je zadnje mjerenje starije od 8 sati, pa karta ne tvrdi kakav je zrak sada. Isprekidan krug znači da za grad nema satnih mjerenja: za njega postoje samo provjereni podaci po zimama.",
          en: "A grey circle means the newest measurement is more than 8 hours old, so the map does not claim what the air is like now. A dashed circle means the city has no hourly measurements: only validated data by winter exists for it.",
        },
      },
      {
        view: CROATIA,
        layers: [],
        air: true,
        title: { hr: "Koja je tvar odredila boju", en: "Which pollutant gave the colour" },
        text: {
          hr: "Uz svaki grad u popisu piše tvar koja mu je odredila boju: PM2.5, PM10 ili NO₂. Gradovi ne mjere iste tvari, pa dvije jednake boje ne znače isti zrak. Uspoređujte grad sa samim sobom kroz vrijeme, ne s drugim gradom.",
          en: "Next to each city in the list stands the pollutant that gave its colour: PM2.5, PM10 or NO₂. Cities do not measure the same pollutants, so two equal colours do not mean the same air. Compare a city with itself over time, not with another city.",
        },
      },
      {
        view: ZAGREB_AREA,
        layers: [],
        air: true,
        title: { hr: "Kartica grada: sada i zime", en: "A city's card: now and winters" },
        text: {
          hr: "Klik na grad otvara njegovu karticu. „Sada” pokazuje svaku mjernu točku s imenom postaje i izvorom, tjedan po satima i vjetar. „Zime” pokazuje provjerena mjerenja zimu po zimu, tamo gdje ih grad ima.",
          en: 'Clicking a city opens its card. "Now" shows each sampling point with its station and source, the week hour by hour and the wind. "Winters" shows validated measurements winter by winter, where the city has them.',
        },
      },
      {
        view: REGION,
        layers: [],
        air: true,
        cards: "folded",
        title: { hr: "Odakle mjerenja", en: "Where the measurements come from" },
        text: {
          hr: "Satna mjerenja dolaze od EEA-e, a za hrvatske gradove i s državnog portala iszz.azo.hr. Nisu provjerena i mogu se naknadno ispraviti. Gdje nijedan izvor ne objavljuje satne podatke, grad nema boju.",
          en: "The hourly measurements come from EEA, and for Croatian cities also from the national portal iszz.azo.hr. They are not verified and may be corrected later. Where no source publishes hourly data, a city has no colour.",
        },
      },
    ],
  },
  /*
   * Geothermal energy (tasks/todo.md, „Vođena priča o geotermalnoj energiji”, owner 2026-12-27). Every figure
   * carries its year: Eurostat's generation (nrg_bal_peh, read 2026-12-21), to be looked at again when a new
   * year comes in. The places and what is said of them are overrides/geothermal.yaml's; stories.test.ts reads
   * that file and fails when a site named here moves or changes its phase. Where nearby names would run into
   * each other (Zagreb and Sveta Nedelja, Legrad and Mali Bukovec), one label names both.
   */
  geotermalna: {
    key: "geotermalna",
    title: { hr: "Toplina ispod nas", en: "The heat beneath us" },
    summary: {
      hr: "Gdje je tlo toplo, zašto je hrvatska geotermalna elektrana stala, gdje toplina već grije i što se planira.",
      en: "Where the ground is warm, what became of Croatia's geothermal plant, where the heat is already used and what is planned.",
    },
    steps: [
      {
        view: REGION,
        layers: ["geothermal"],
        cards: "folded",
        title: { hr: "Koliko topline stiže iz dubine", en: "How much heat comes from below" },
        text: {
          hr: "Boja tla pokazuje koliko topline stiže iz dubine: najmanje gdje je žućkasta, najviše gdje je crvena. Ljestvica je u legendi. To je procjena iz mjerenja u bušotinama i služi za orijentaciju. Gdje mjerenja nema dovoljno, nema ni boje.",
          en: "The colour of the ground shows how much heat comes up from below: least where it is yellowish, most where it is red. The scale is in the legend. It is an estimate from measurements in boreholes, for orientation only. Where there are too few measurements, there is no colour.",
        },
      },
      {
        // a little lower and further out than CROATIA: on a phone the card covers the south, and both the north
        // and the coast are what the step compares
        view: { lng: 16.6, lat: 44.1, zoom: 6.1 },
        layers: ["geothermal"],
        cards: "folded",
        title: { hr: "Topli sjever, hladnija obala", en: "A warm north, a cooler coast" },
        text: {
          hr: "Na sjeveru i istoku Hrvatske toplinski tok je uglavnom iznad 80 milivata po četvornom metru, a uz obalu uglavnom ispod 50. Sve hrvatske lokacije na ovom sloju su u toplijem, panonskom dijelu zemlje.",
          en: "In Croatia's north and east the heat flow is mostly above 80 milliwatts per square metre, along the coast mostly below 50. Every Croatian site on this layer lies in the warmer, Pannonian part of the country.",
        },
      },
      {
        view: { lng: 11.25, lat: 43.05, zoom: 8 },
        layers: ["geothermal"],
        cards: "folded",
        title: { hr: "Toskana: struja iz Zemlje", en: "Tuscany: electricity from the Earth" },
        text: {
          hr: "U Toskani je toplinski tok među najvišima na karti i ondje su talijanske geotermalne elektrane. Italija je 2024. iz njih dobila oko 5.700 gigavatsati struje. Nijedna druga zemlja na karti nije ni blizu.",
          en: "Tuscany has some of the highest heat flow on the map, and Italy's geothermal power plants stand there. In 2024 they gave Italy about 5,700 gigawatt-hours of electricity. No other country on the map comes close.",
        },
      },
      {
        view: { lng: 16.88, lat: 45.87, zoom: 9 },
        layers: ["geothermal"],
        cards: "folded",
        marks: [VELIKA_1],
        title: { hr: "Elektrana koja je stala", en: "The plant that stopped" },
        text: {
          hr: "Velika 1 kraj Bjelovara prva je hrvatska geotermalna elektrana. Počela je raditi krajem 2018., a najviše je dala 2020.: 93,7 gigavatsati. Od 20. svibnja 2023. ne radi, pa je hrvatska geotermalna struja u 2024. bila nula.",
          en: "Velika 1 near Bjelovar is Croatia's first geothermal power plant. It started at the end of 2018 and gave the most in 2020: 93.7 gigawatt-hours. It has not run since 20 May 2023, so Croatia's geothermal electricity in 2024 was zero.",
        },
      },
      {
        view: { lng: 17.35, lat: 45.45, zoom: 7.4 },
        layers: ["geothermal"],
        cards: "folded",
        marks: HEAT_IN_USE,
        title: { hr: "Toplina se već koristi", en: "The heat is already used" },
        text: {
          hr: "Topla voda može se koristiti i izravno, bez elektrane. U Topuskom i Bizovcu služi toplicama i grijanju, u Zagrebu grije bazene i sportske objekte, a u Svetoj Nedelji i Bošnjacima staklenike.",
          en: "Hot water can also be used directly, without a power plant. In Topusko and Bizovac it serves the spas and heating, in Zagreb it heats pools and sports buildings, and in Sveta Nedelja and Bošnjaci greenhouses.",
        },
      },
      {
        view: { lng: 17.65, lat: 45.72, zoom: 7.7 },
        layers: ["geothermal"],
        cards: "folded",
        marks: PLANNED_PLANTS,
        title: { hr: "Što se planira", en: "What is planned" },
        text: {
          hr: "Uz lokacije koje rade, krugovi pokazuju projekte, istraživanja i mjesta s potvrđenim potencijalom; boje su u legendi. Nove elektrane planiraju se kod Legrada, Malog Bukovca, Slatine i Babine Grede. Sve su popisane na stranici „Geotermalna energija”.",
          en: 'Besides the sites that run, the circles show projects, exploration and places with confirmed potential; the legend has the colours. New power plants are planned near Legrad, Mali Bukovec, Slatina and Babina Greda. All are listed on the page "Geothermal energy".',
        },
      },
    ],
  },
};

export function isStoryKey(raw: string | null): raw is StoryKey {
  return (STORY_KEYS as readonly string[]).includes(raw ?? "");
}

/**
 * The state a step shows: its layers, countries, live layer and air layer; nothing selected, the time machine off and
 * the map page in front. Everything else (language, theme, filters by status and voltage) stays the
 * reader's own.
 */
export function applyStep(state: AppState, step: StoryStep): AppState {
  return {
    ...state,
    page: "map",
    layers: new Set(step.layers),
    countries: new Set(step.countries ?? []),
    live: step.live === true,
    air: step.air === true,
    liveHour: null,
    selected: null,
    year: null,
  };
}

/** What a story changes and must give back when it ends. */
export type Before = Pick<AppState, "layers" | "countries" | "live" | "air" | "liveHour" | "year" | "view">;

export function remember(state: AppState): Before {
  const { layers, countries, live, air, liveHour, year, view } = state;
  return { layers, countries, live, air, liveHour, year, view };
}

/** The map as it was before the story, with the story gone from the address. */
export function leave(state: AppState, before: Before | null): AppState {
  return { ...state, ...(before ?? {}), story: null };
}

/** Whether `state` still holds exactly what was remembered (the sets and the view by identity). */
export function sameBefore(before: Before, state: AppState): boolean {
  return (
    before.layers === state.layers &&
    before.countries === state.countries &&
    before.live === state.live &&
    before.air === state.air &&
    before.liveHour === state.liveHour &&
    before.year === state.year &&
    before.view === state.view
  );
}
