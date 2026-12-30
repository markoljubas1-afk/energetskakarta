/**
 * The quiz of the learning corner (tasks/todo.md, "Plan: kviz i radni listovi u Edukaciji"), one page per language.
 *
 * Seven questions ask what the learning page itself explains. Three are worked out from the release at every
 * build, as the map's own figures are; one whose answer is close, tied or not in the data is left out of that
 * build, so the quiz never marks a right answer wrong. The page is whole without a script: every question opens
 * to its answer. The script (widgets/quiz.ts, served as /learn-quiz.js) puts the questions to the reader one at
 * a time instead; what the reader picks is neither stored nor sent.
 */
import { summarize, type TechnologyTotal } from "../data/stats";
import { SCOPE_COUNTRIES, type CountryCode } from "../domain";
import { createI18n } from "../i18n";
import { LANGS, type Lang } from "../state/url";
import type { QuizWords } from "../widgets/quiz";
import { COPY } from "./copy";
import { LEARN_COPY } from "./learnPages";
import { anchor, counted, e, type Forms } from "./markup";
import { home, mapLink, other, PATHS, publisher, type SiteData, type StaticPage } from "./site";
import { operatingPlants } from "./topPlants";

/** The first must be this many times the second, or the question is not asked: sources differ by a few per cent. */
const CLEAR = 1.15;
/** The plants of Croatia offered as answers, each of another kind. */
const PLANTS_OFFERED = 4;
/** The countries of the question about solar. */
const SOLAR_COUNTRIES: readonly CountryCode[] = ["AT", "HU", "RS", "SI"];
/** The question about nuclear plants names Krško and Paks, so it holds only while these two are the ones. */
const NUCLEAR_COUNTRIES: readonly CountryCode[] = ["HU", "SI"];

export interface Question {
  key: string;
  question: string;
  options: readonly string[];
  /** the right one's place among the options */
  answer: number;
  why: string;
  link: { href: string; label: string };
}

type FixedKey = "energy" | "hertz" | "voltage" | "n1" | "gas" | "pumped" | "price" | "nuclear";
/** A question whose words never change; `label` is its link's text. */
type FixedCopy = Omit<Question, "key" | "link"> & { label: string };

interface QuizCopy {
  title: string;
  heading: string;
  crumb: string;
  description: (questions: string) => string;
  lead: (questions: string) => string;
  questions: Forms;
  sectionHeading: string;
  offered: string;
  progress: (now: number, all: number) => string;
  words: QuizWords;
  next: string;
  finish: string;
  again: string;
  back: string;
  capacitySource: string;
  gasSource: string;
  fixed: Record<FixedKey, FixedCopy>;
  largest: { question: string; why: (first: string, rest: string) => string; label: string };
  solar: {
    question: string;
    why: (country: string, solar: string, second: string, rest: string) => string;
    label: (country: string) => string;
  };
}

export const QUIZ_COPY: Record<Lang, QuizCopy> = {
  hr: {
    title: "Kviz o struji i energiji",
    heading: "Koliko znaš o struji?",
    crumb: "Kviz",
    description: (questions) =>
      `Kviz za učenike i sve znatiželjne: ${questions} o struji, mreži, elektranama i plinu, uz objašnjenje svakog odgovora.`,
    lead: (questions) =>
      `U kvizu je ${questions}, svako s objašnjenjem. Odgovori se ne spremaju i nitko ih ne vidi.`,
    questions: ["pitanje", "pitanja", "pitanja"],
    sectionHeading: "Pitanja",
    offered: "Ponuđeno",
    progress: (now, all) => `Pitanje ${String(now)} od ${String(all)}`,
    words: {
      right: "Točno",
      wrong: "Netočno",
      answer: "Točan odgovor",
      score: "Točno: {score} od {all}",
      high: "Odlično. Sad u Edukaciji pokušaj održati mrežu na 50 herca.",
      middle: "Dobro ide. Ono što nije pogođeno objašnjeno je u Edukaciji i na karti.",
      low: "Sve o čemu te kviz pita objašnjeno je u Edukaciji i na karti. Pogledaj pa pokušaj ponovno.",
    },
    next: "Sljedeće pitanje",
    finish: "Pogledaj rezultat",
    again: "Ponovi kviz",
    back: "Natrag na Edukaciju",
    capacitySource: "Snage elektrana: OpenStreetMap i Global Energy Monitor, isti podaci kao na karti.",
    gasSource: "Plin: HERA, Godišnje izvješće za 2024.",
    fixed: {
      energy: {
        question: "Elektrana od 100 MW radi deset sati punom snagom. Koliko energije proizvede?",
        options: ["10 MWh", "1000 MW", "1000 MWh", "100 MWh"],
        answer: 2,
        why: "Energija je snaga puta vrijeme: 100 MW × 10 h = 1000 MWh. MW je mjera snage, a MWh energije.",
        label: "Snaga i energija u Edukaciji",
      },
      hertz: {
        question: "Kojom frekvencijom titra struja u kontinentalnoj Europi?",
        options: ["50 Hz", "60 Hz", "100 Hz", "230 Hz"],
        answer: 0,
        why: "Generatori u velikim elektranama od Portugala do Turske vrte se usklađeno s tim titranjem. 230 je napon u utičnici, u voltima.",
        label: "Zašto baš 50 herca",
      },
      voltage: {
        question: "Zašto se struja na velike udaljenosti prenosi visokim naponom?",
        options: ["Brže stiže", "Sigurnije je za ljude", "Elektrane tada proizvode više", "Gubici su manji"],
        answer: 3,
        why: "Za istu snagu viši napon znači manju struju, a time i manje gubitke u vodu.",
        label: "Vodovi od 220 kV naviše na karti",
      },
      n1: {
        question: "Što traži pravilo N-1?",
        options: [
          "Da jedan vod uvijek bude isključen",
          "Da mreža izdrži ispad jednog elementa",
          "Da jedna elektrana uvijek miruje",
          "Da svaki grad ima jedan vod",
        ],
        answer: 1,
        why: "Kad ispadne jedan vod, transformator ili elektrana, ostatak mreže mora raditi dalje bez preopterećenja.",
        label: "Pravilo N-1 u slikama",
      },
      nuclear: {
        question: "U kojim zemljama na karti rade nuklearne elektrane?",
        options: ["Austrija i Mađarska", "Hrvatska i Slovenija", "Italija i Srbija", "Slovenija i Mađarska"],
        answer: 3,
        why: "Krško je u Sloveniji, a Paks u Mađarskoj. Pola struje iz Krškog pripada Hrvatskoj, ali elektrana ne stoji u Hrvatskoj.",
        label: "Nuklearne elektrane u Sloveniji",
      },
      gas: {
        question: "Kojim je putem 2024. u Hrvatsku ušlo najviše plina?",
        options: [
          "Brodom, preko terminala na Krku",
          "Iz domaćih polja",
          "Iz skladišta Okoli",
          "Plinovodima iz susjedstva",
        ],
        answer: 0,
        why: "S terminala za ukapljeni plin na Krku ušlo je 69 % plina, iz domaćih polja 16 %, iz skladišta 12 %, a plinovodima iz Slovenije i Mađarske 2,5 %.",
        label: "Prirodni plin u Edukaciji",
      },
      pumped: {
        question: "Što RHE Velebit radi kad struje ima previše?",
        options: [
          "Pušta vodu kroz turbinu",
          "Puni velike baterije",
          "Pumpa vodu u gornji bazen",
          "Ispušta vodu u more",
        ],
        answer: 2,
        why: "Višak struje pokreće pumpe, a energija ostaje spremljena kao voda na visini. Kad struje zatreba, voda se pušta natrag kroz turbinu.",
        label: "RHE Velebit na karti",
      },
      price: {
        question: "Što znači negativna cijena struje na burzi?",
        options: [
          "Račun kućanstva je negativan",
          "Prodavač plaća kupcu",
          "Struje nema dovoljno",
          "Struja se dijeli besplatno",
        ],
        answer: 1,
        why: "Struje se nudi više nego što itko treba, pa prodavač plaća da je netko preuzme. To je cijena među tvrtkama, a ne na kućnom računu.",
        label: "Negativna cijena u Edukaciji",
      },
    },
    largest: {
      question: "Koja od ovih elektrana u Hrvatskoj ima najveću snagu?",
      why: (first, rest) =>
        `${first} ima najveću zabilježenu snagu među elektranama u pogonu u Hrvatskoj. Ostale: ${rest}.`,
      label: "Najveće elektrane u regiji",
    },
    solar: {
      question: "U kojoj od ovih zemalja sunčane elektrane imaju veću ukupnu snagu od svake druge vrste?",
      why: (country, solar, second, rest) =>
        `${country} na karti ima ${solar} sunčanih elektrana. Iduća je vrsta ${second}. U ostalim zemljama na prvom su mjestu druge vrste: ${rest}.`,
      label: (country) => `${country}: elektrane i mreža`,
    },
  },
  en: {
    title: "A quiz about electricity and energy",
    heading: "How much do you know about electricity?",
    crumb: "Quiz",
    description: (questions) =>
      `A quiz for students and the curious: ${questions} on electricity, the grid, power plants and gas, with every answer explained.`,
    lead: (questions) =>
      `The quiz has ${questions}, each with an explanation. Your answers are not stored and nobody sees them.`,
    questions: ["question", "questions", "questions"],
    sectionHeading: "Questions",
    offered: "Choices",
    progress: (now, all) => `Question ${String(now)} of ${String(all)}`,
    words: {
      right: "Correct",
      wrong: "Wrong",
      answer: "Correct answer",
      score: "Correct: {score} of {all}",
      high: "Excellent. Now try to keep the grid at 50 hertz in the learning corner.",
      middle: "Going well. What you missed is explained in the learning corner and on the map.",
      low: "Everything the quiz asks is explained in the learning corner and on the map. Have a look and try again.",
    },
    next: "Next question",
    finish: "See the result",
    again: "Play again",
    back: "Back to the learning corner",
    capacitySource: "Plant capacities: OpenStreetMap and Global Energy Monitor, the same data as on the map.",
    gasSource: "Gas: HERA, Annual Report for 2024 (in Croatian).",
    fixed: {
      energy: {
        question: "A 100 MW plant runs at full power for ten hours. How much energy does it generate?",
        options: ["10 MWh", "1,000 MW", "1,000 MWh", "100 MWh"],
        answer: 2,
        why: "Energy is power times time: 100 MW × 10 h = 1,000 MWh. A MW measures power, a MWh energy.",
        label: "Power and energy in the learning corner",
      },
      hertz: {
        question: "At what frequency does the current swing in Continental Europe?",
        options: ["50 Hz", "60 Hz", "100 Hz", "230 Hz"],
        answer: 0,
        why: "The generators of the large power plants from Portugal to Türkiye turn in step with it. 230 is the voltage in a socket, in volts.",
        label: "Why 50 hertz",
      },
      voltage: {
        question: "Why is electricity carried over long distances at high voltage?",
        options: [
          "It arrives faster",
          "It is safer for people",
          "Plants then generate more",
          "The losses are smaller",
        ],
        answer: 3,
        why: "For the same power a higher voltage means a smaller current and so smaller losses in the line.",
        label: "Lines of 220 kV and above on the map",
      },
      n1: {
        question: "What does the N-1 rule ask for?",
        options: [
          "That one line is always switched off",
          "That the grid withstands the loss of one element",
          "That one plant always stands idle",
          "That every town has one line",
        ],
        answer: 1,
        why: "When one line, transformer or power plant fails, the rest of the grid must carry on without being overloaded.",
        label: "The N-1 rule in pictures",
      },
      nuclear: {
        question: "In which countries on the map do nuclear power plants operate?",
        options: ["Austria and Hungary", "Croatia and Slovenia", "Italy and Serbia", "Slovenia and Hungary"],
        answer: 3,
        why: "Krško is in Slovenia and Paks in Hungary. Half of Krško's electricity belongs to Croatia, but the plant does not stand in Croatia.",
        label: "Nuclear power plants in Slovenia",
      },
      gas: {
        question: "By which route did most gas enter Croatia in 2024?",
        options: [
          "By ship, through the terminal on Krk",
          "From the country's own fields",
          "From the Okoli storage",
          "Through pipelines from the neighbours",
        ],
        answer: 0,
        why: "The liquefied gas terminal on Krk brought in 69% of the gas, the country's own fields 16%, storage 12% and the pipelines from Slovenia and Hungary 2.5%.",
        label: "Natural gas in the learning corner",
      },
      pumped: {
        question: "What does the Velebit pumped-storage plant do when there is too much electricity?",
        options: [
          "Lets water through its turbine",
          "Charges large batteries",
          "Pumps water to the upper reservoir",
          "Releases water into the sea",
        ],
        answer: 2,
        why: "The surplus drives the pumps, and the energy stays stored as water high up. When electricity is needed, the water is let back through the turbine.",
        label: "The Velebit plant on the map",
      },
      price: {
        question: "What does a negative electricity price on the exchange mean?",
        options: [
          "A household's bill is negative",
          "The seller pays the buyer",
          "There is not enough electricity",
          "Electricity is given away free",
        ],
        answer: 1,
        why: "More electricity is on offer than anyone needs, so the seller pays to have it taken. It is a price between companies, not the one on a household's bill.",
        label: "Negative prices in the learning corner",
      },
    },
    largest: {
      question: "Which of these power plants in Croatia has the largest capacity?",
      why: (first, rest) =>
        `${first} has the largest recorded capacity among the plants in operation in Croatia. The others: ${rest}.`,
      label: "The largest power plants in the region",
    },
    solar: {
      question: "In which of these countries do solar plants have more total capacity than any other kind?",
      why: (country, solar, second, rest) =>
        `On the map ${country} has ${solar} of solar plants. The next kind is ${second}. In the other countries another kind comes first: ${rest}.`,
      label: (country) => `${country}: power plants and the grid`,
    },
  },
};

function fixedQuestion(lang: Lang, key: FixedKey, href: string): Question {
  const { label, ...rest } = QUIZ_COPY[lang].fixed[key];
  return { key, ...rest, link: { href, label } };
}

/** The largest plant in operation in Croatia against the largest of other kinds. */
function largestQuestion(site: SiteData, lang: Lang): Question | null {
  const plants = operatingPlants(site);
  const [first, second] = plants;
  if (!first || !second || first.capacityMw < second.capacityMw * CLEAR) return null;
  const offered = plants
    .filter((plant, at) => plants.findIndex((each) => each.technology === plant.technology) === at)
    .slice(0, PLANTS_OFFERED);
  if (offered.length < PLANTS_OFFERED) return null;
  const i18n = createI18n(lang);
  const copy = QUIZ_COPY[lang].largest;
  const name = (plant: (typeof plants)[number]): string => i18n.plantName(plant.name, plant.nameHr);
  // by name, so that the order says nothing about the size
  const options = offered.map(name).sort((a, b) => a.localeCompare(b, lang));
  const others = offered.slice(1).map((plant) => `${name(plant)} (${i18n.power(plant.capacityMw)})`);
  return {
    key: "largest",
    question: copy.question,
    options,
    answer: options.indexOf(name(first)),
    why: copy.why(`${name(first)} (${i18n.power(first.capacityMw)})`, others.join(", ")),
    link: { href: PATHS[lang].largest, label: copy.label },
  };
}

function nuclearQuestion(site: SiteData, lang: Lang): Question | null {
  const running = SCOPE_COUNTRIES.filter((code) =>
    summarize(site.stats, code, SCOPE_COUNTRIES).technologies.some(
      (row) => row.technology === "nuclear" && row.operatingPlants > 0,
    ),
  );
  if ([...running].sort().join() !== NUCLEAR_COUNTRIES.join()) return null;
  return fixedQuestion(lang, "nuclear", PATHS[lang].hub("si", "nuclear"));
}

/** The one of four countries where solar comes first, clearly; in the others it must clearly not. */
function solarQuestion(site: SiteData, lang: Lang): Question | null {
  const i18n = createI18n(lang);
  const copy = QUIZ_COPY[lang].solar;
  const kind = (row: TechnologyTotal): string =>
    `${i18n.technology(row.technology).toLowerCase()} (${i18n.power(row.operatingMw)})`;
  const winners: { code: CountryCode; solar: TechnologyTotal; second: TechnologyTotal }[] = [];
  const rest: string[] = [];
  for (const code of SOLAR_COUNTRIES) {
    const { technologies } = summarize(site.stats, code, SCOPE_COUNTRIES);
    const [first, second] = technologies;
    if (!first || !second || first.operatingMw <= 0) return null;
    // the row solar has to be clear of: the runner-up where it leads, solar itself where it does not
    const rival =
      first.technology === "solar" ? second : technologies.find((row) => row.technology === "solar");
    if (first.operatingMw < (rival?.operatingMw ?? 0) * CLEAR) return null;
    if (first.technology === "solar") winners.push({ code, solar: first, second });
    else rest.push(`${i18n.country(code)}, ${kind(first)}`);
  }
  const [winner] = winners;
  if (!winner || winners.length > 1) return null;
  const country = i18n.country(winner.code);
  const options = SOLAR_COUNTRIES.map((code) => i18n.country(code)).sort((a, b) => a.localeCompare(b, lang));
  return {
    key: "solar",
    question: copy.question,
    options,
    answer: options.indexOf(country),
    why: copy.why(country, i18n.power(winner.solar.operatingMw), kind(winner.second), rest.join("; ")),
    link: { href: PATHS[lang].country(winner.code.toLowerCase()), label: copy.label(country) },
  };
}

/** The questions this release can answer, in their order. */
export function quizQuestions(site: SiteData, lang: Lang): Question[] {
  const learn = LEARN_COPY[lang];
  const lesson = (heading: string): string => `${PATHS[lang].learn}#${anchor(heading)}`;
  return [
    fixedQuestion(lang, "energy", lesson(learn.unitsHeading)),
    fixedQuestion(lang, "hertz", lesson(learn.hertzHeading)),
    fixedQuestion(lang, "voltage", mapLink(lang, { l: "lines,substations", kv: "380+,220-379" })),
    fixedQuestion(lang, "n1", lesson(learn.n1Heading)),
    largestQuestion(site, lang),
    nuclearQuestion(site, lang),
    solarQuestion(site, lang),
    fixedQuestion(lang, "gas", lesson(learn.gasHeading)),
    fixedQuestion(
      lang,
      "pumped",
      mapLink(lang, { l: "lines,plants", t: "pumped_storage", v: "44.208,15.754,10" }),
    ),
    fixedQuestion(lang, "price", lesson(learn.priceHeading)),
  ].filter((each) => each !== null);
}

/** Every question with its answer behind a click: the page without a script, and its Markdown copy. */
function answers(questions: readonly Question[], copy: QuizCopy): string {
  const rows = questions.map(
    ({ question, options, answer, why, link }) =>
      `<details><summary>${e(question)}</summary><p>${e(copy.offered)}: ${e(options.join("; "))}. ${e(
        copy.words.answer,
      )}: <b>${e(options[answer] ?? "")}</b>. ${e(why)} <a href="${e(link.href)}">${e(link.label)}</a></p></details>`,
  );
  return `<div class="glossary" data-quiz-answers>${rows.join("")}</div>`;
}

function card(question: Question, at: number, all: number, copy: QuizCopy): string {
  const options = question.options.map(
    (option) =>
      `<button type="button" data-option aria-pressed="false"><span>${e(option)}</span> <b></b></button>`,
  );
  const next = at === all - 1 ? copy.finish : copy.next;
  return [
    `<fieldset data-answer="${String(question.answer)}" data-why="${e(question.why)}" hidden>`,
    `<legend tabindex="-1"><small>${e(copy.progress(at + 1, all))}</small> ${e(question.question)}</legend>`,
    ...options,
    `<div role="status"></div>`,
    `<div class="on" hidden><a href="${e(question.link.href)}">${e(question.link.label)}</a>`,
    `<button type="button" class="go" data-next>${e(next)}</button></div></fieldset>`,
  ].join("");
}

/**
 * The quiz the script plays, hidden until it runs. No paragraph or list inside, so the Markdown copy, which has
 * the questions from the list above, does not carry them twice.
 */
function play(questions: readonly Question[], lang: Lang): string {
  const copy = QUIZ_COPY[lang];
  return [
    `<div class="quiz" data-quiz data-words="${e(JSON.stringify(copy.words))}" hidden>`,
    `<div class="quiz-bar" aria-hidden="true">${"<i></i>".repeat(questions.length)}</div>`,
    ...questions.map((question, at) => card(question, at, questions.length, copy)),
    `<div class="quiz-end" data-end hidden><strong tabindex="-1"></strong><span></span>`,
    `<div class="on"><a href="${PATHS[lang].learn}">${e(copy.back)}</a>`,
    `<button type="button" class="go" data-again>${e(copy.again)}</button></div></div></div>`,
    `<script type="module" src="/learn-quiz.js"></script>`,
  ].join("");
}

export function quizPages(site: SiteData): StaticPage[] {
  return LANGS.map((lang) => {
    const copy = QUIZ_COPY[lang];
    const questions = quizQuestions(site, lang);
    const howMany = counted(lang, questions.length, copy.questions);
    const fromMap = questions.some(({ key }) => ["largest", "nuclear", "solar"].includes(key));
    const sources = [...(fromMap ? [copy.capacitySource] : []), copy.gasSource];
    return {
      path: PATHS[lang].quiz,
      lang,
      alternatePath: PATHS[other(lang)].quiz,
      title: copy.title,
      description: copy.description(howMany),
      heading: copy.heading,
      crumb: copy.crumb,
      lead: `<p>${e(copy.lead(howMany))}</p>`,
      sections: [
        {
          heading: copy.sectionHeading,
          html: `${answers(questions, copy)}${play(questions, lang)}<p class="quiz-from">${e(sources.join(" "))}</p>`,
        },
      ],
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "Quiz",
          name: copy.title,
          description: copy.description(howMany),
          inLanguage: lang,
          learningResourceType: "Quiz",
          isAccessibleForFree: true,
          publisher: publisher(site, createI18n(lang)),
          ...(site.siteUrl ? { url: site.siteUrl + PATHS[lang].quiz } : {}),
        },
      ],
      lastModified: site.current.createdAt,
      breadcrumbs: [home(lang), { name: COPY[lang].nav.learn, path: PATHS[lang].learn }],
      // it teaches; the figures it repeats are cited on the pages they come from
      citable: false,
    };
  });
}
