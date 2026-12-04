/**
 * "LNG terminals": a picture for sharing of one country's LNG terminals on their last reported gas day (plan
 * "LNG", step LNG-4). The figures are the operators' own reports as GIE's ALSI platform publishes them
 * (data/lngTerminals.ts): what was sent into the grid, against the send-out the terminals declared, how full
 * their tanks are, and the same day a year earlier. A country with several terminals is added up only on a day
 * every one of them reported. The picture always names GIE ALSI, which is the condition the data is given
 * under.
 */
import type { LngTotal } from "../data/lngTerminals";
import type { I18n } from "../i18n";
import type { CardFigure, CardText } from "./dayCard";
import { signed } from "./gasCard";

/** What the picture says, in the reader's language. */
export function lngCardText(total: LngTotal, i18n: I18n): CardText {
  const { t } = i18n;
  const [only] = total.terminals;
  const where =
    total.terminals.length === 1 && only ? only.name : t("lngCardMany", { count: total.terminals.length });
  const figures: CardFigure[] = [
    {
      value: i18n.number(total.sendOut, 1),
      unit: t("lngCardUnit"),
      label: t("lngCardSendOut"),
      note:
        (total.utilization === null
          ? where
          : t("lngCardSendOutNote", { where, share: i18n.number(total.utilization, 0) })) +
        (total.estimated ? `; ${t("storageEstimated")}` : ""),
    },
  ];
  if (total.fill !== null) {
    figures.push({
      value: i18n.number(total.fill, 0),
      unit: "%",
      label: t("lngCardTanks"),
      note: t("lngCardTanksNote"),
    });
  }
  if (total.yearAgo) {
    figures.push({
      value: signed(total.sendOut - total.yearAgo.sendOut, i18n),
      unit: t("lngCardUnit"),
      label: t("lngCardYear"),
      note: t("lngCardYearNote", {
        date: i18n.date(total.yearAgo.day),
        before: i18n.number(total.yearAgo.sendOut, 1),
      }),
    });
  }
  return {
    title: t("lngCardTitle"),
    subtitle: `${i18n.country(total.country ?? "")} · ${i18n.date(total.day)}`,
    figures,
    footer: t("lngCardFooter"),
  };
}
