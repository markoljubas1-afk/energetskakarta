import { beforeEach, describe, expect, it, vi } from "vitest";

import { quizPages, quizQuestions } from "../seo/quizPages";
import { bareSite } from "../seo/site.fixture";
import { start } from "./quiz";

const site = bareSite();
const questions = quizQuestions(site, "hr");

const find = (selector: string): HTMLElement => {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`no ${selector}`);
  return found;
};
/** The one question in sight. */
const card = (): HTMLElement => find("fieldset:not([hidden])");
const options = (): HTMLElement[] => [...card().querySelectorAll<HTMLElement>("[data-option]")];
const next = (): void => {
  card().querySelector<HTMLElement>("[data-next]")?.click();
};
/** Play to the end, the first `misses` questions wrongly. */
const play = (misses: number): void => {
  questions.forEach(({ answer }, at) => {
    options()[at < misses ? (answer + 1) % 4 : answer]?.click();
    next();
  });
};

beforeEach(() => {
  document.body.innerHTML = quizPages(site)[0]?.sections[0]?.html ?? "";
  start(find("[data-quiz]"), find("[data-quiz-answers]"));
});

describe("the quiz's script", () => {
  it("takes the place of the list of answers and shows one question", () => {
    expect(find("[data-quiz]").hidden).toBe(false);
    expect(find("[data-quiz-answers]").hidden).toBe(true);
    expect(document.querySelectorAll("fieldset:not([hidden])")).toHaveLength(1);
    expect(card().querySelector("legend")?.textContent).toBe(
      `Pitanje 1 od 7 ${questions[0]?.question ?? ""}`,
    );
    expect(card().querySelector<HTMLElement>(".on")?.hidden).toBe(true);
    // opening the page does not take the focus
    expect(document.activeElement).toBe(document.body);
  });

  it("says a right answer is right, why, and keeps the first pick", () => {
    const [first] = questions;
    const good = options()[first?.answer ?? 0];
    good?.click();
    expect(good?.textContent).toBe("1000 MWh Točno");
    expect(card().querySelector("[role=status]")?.textContent).toBe(`Točno. ${first?.why ?? ""}`);
    expect(card().querySelector<HTMLElement>(".on")?.hidden).toBe(false);
    options()[0]?.click();
    expect(options()[0]?.getAttribute("aria-pressed")).toBe("false");
    expect(good?.getAttribute("aria-pressed")).toBe("true");
  });

  it("says a wrong answer is wrong in words and shows the right one", () => {
    options()[0]?.click();
    expect(options().map((each) => each.querySelector("b")?.textContent)).toEqual([
      "Netočno",
      "",
      "Točan odgovor",
      "",
    ]);
    expect(card().querySelector("[role=status]")?.textContent).toMatch(/^Netočno\. /);
    expect(find(".quiz-bar i").dataset.is).toBe("wrong");
  });

  it("moves the focus with the reader, counts the right answers and starts again clean", () => {
    options()[0]?.click();
    next();
    expect(document.activeElement).toBe(card().querySelector("legend"));
    find("[data-again]").click();
    play(2);
    expect(find("[data-end]").hidden).toBe(false);
    expect(document.querySelector("fieldset:not([hidden])")).toBeNull();
    expect(find("[data-end] strong").textContent).toBe("Točno: 5 od 7");
    expect(document.activeElement).toBe(find("[data-end] strong"));
    expect(find("[data-end] span").textContent).toMatch(/^Dobro ide/);

    find("[data-again]").click();
    expect(find("[data-end]").hidden).toBe(true);
    expect(card().querySelector("legend")?.textContent).toContain("Pitanje 1 od 7");
    expect(document.querySelector("[data-is], [aria-disabled], [aria-pressed=true]")).toBeNull();
    play(0);
    expect(find("[data-end] span").textContent).toMatch(/^Odlično/);
    find("[data-again]").click();
    play(7);
    expect(find("[data-end] strong").textContent).toBe("Točno: 0 od 7");
    expect(find("[data-end] span").textContent).toMatch(/^Sve o čemu/);
  });

  it("stores and sends nothing", () => {
    const store = vi.spyOn(Storage.prototype, "setItem");
    const send = vi.spyOn(globalThis, "fetch");
    play(1);
    expect(store).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
    expect(document.cookie).toBe("");
  });
});
