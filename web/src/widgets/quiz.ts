/**
 * The learning corner's quiz, one question at a time (markup and words: seo/quizPages.ts). Without this script
 * the page lists every question with its answer behind a click; here that list steps aside for the quiz.
 * What the reader picks lives in this page only: nothing is stored and nothing is sent.
 */
export interface QuizWords {
  right: string;
  wrong: string;
  /** beside the right answer when another was picked */
  answer: string;
  /** with {score} and {all} */
  score: string;
  /** under the score, for a high, a middling and a low one */
  high: string;
  middle: string;
  low: string;
}

/** From these shares of right answers up, the better words are said. */
const HIGH = 0.9;
const MIDDLE = 0.6;

const optionsOf = (card: HTMLElement): HTMLButtonElement[] => [
  ...card.querySelectorAll<HTMLButtonElement>("button[data-option]"),
];

const write = (box: HTMLElement, selector: string, text: string): void => {
  const slot = box.querySelector(selector);
  if (slot) slot.textContent = text;
};

const reveal = (box: HTMLElement, selector: string, shown: boolean): void => {
  const part = box.querySelector<HTMLElement>(selector);
  if (part) part.hidden = !shown;
};

export function start(box: HTMLElement, answers: HTMLElement | null): void {
  const words = JSON.parse(box.dataset.words ?? "{}") as QuizWords;
  const cards = [...box.querySelectorAll<HTMLElement>("fieldset")];
  const marks = [...box.querySelectorAll<HTMLElement>(".quiz-bar i")];
  /** whether each question was answered rightly; null: not answered yet */
  let results: (boolean | null)[] = cards.map(() => null);

  /** One question, or the result after the last. */
  const show = (index: number): void => {
    cards.forEach((card, at) => {
      card.hidden = at !== index;
    });
    marks.forEach((mark, at) => mark.toggleAttribute("data-now", at === index));
    const done = index >= cards.length;
    if (done) {
      const score = results.filter((right) => right === true).length;
      const share = score / cards.length;
      write(
        box,
        "[data-end] strong",
        words.score.replace("{score}", String(score)).replace("{all}", String(cards.length)),
      );
      write(box, "[data-end] span", share >= HIGH ? words.high : share >= MIDDLE ? words.middle : words.low);
    }
    reveal(box, "[data-end]", done);
  };

  /** The reader's own click goes on: the focus follows, so the keyboard and a screen reader start there. */
  const goTo = (index: number): void => {
    show(index);
    (
      cards[index]?.querySelector<HTMLElement>("legend") ??
      box.querySelector<HTMLElement>("[data-end] strong")
    )?.focus();
  };

  const answer = (card: HTMLElement, at: number, pick: number): void => {
    if (results[at] !== null) return;
    const good = Number(card.dataset.answer);
    const right = pick === good;
    results[at] = right;
    optionsOf(card).forEach((button, index) => {
      // not `disabled`: the reader's focus stays on what they picked
      button.setAttribute("aria-disabled", "true");
      button.setAttribute("aria-pressed", String(index === pick));
      if (index === good) {
        button.dataset.is = "right";
        write(button, "b", right ? words.right : words.answer);
      } else if (index === pick) {
        button.dataset.is = "wrong";
        write(button, "b", words.wrong);
      }
    });
    const mark = marks[at];
    if (mark) mark.dataset.is = right ? "right" : "wrong";
    write(card, "[role=status]", `${right ? words.right : words.wrong}. ${card.dataset.why ?? ""}`);
    reveal(card, ".on", true);
  };

  const reset = (): void => {
    results = cards.map(() => null);
    for (const mark of marks) delete mark.dataset.is;
    for (const card of cards) {
      for (const button of optionsOf(card)) {
        button.removeAttribute("aria-disabled");
        button.setAttribute("aria-pressed", "false");
        delete button.dataset.is;
        write(button, "b", "");
      }
      write(card, "[role=status]", "");
      reveal(card, ".on", false);
    }
  };

  cards.forEach((card, at) => {
    optionsOf(card).forEach((button, index) => {
      button.addEventListener("click", () => {
        answer(card, at, index);
      });
    });
    card.querySelector("[data-next]")?.addEventListener("click", () => {
      goTo(at + 1);
    });
  });
  box.querySelector("[data-again]")?.addEventListener("click", () => {
    reset();
    goTo(0);
  });
  show(0);
  if (answers) answers.hidden = true;
  box.hidden = false;
}

const box = typeof document === "undefined" ? null : document.querySelector<HTMLElement>("[data-quiz]");
if (box) start(box, document.querySelector<HTMLElement>("[data-quiz-answers]"));
