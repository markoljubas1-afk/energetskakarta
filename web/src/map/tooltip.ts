/**
 * The two lines shown next to the pointer while it rests on a feature: what it is, and the one number
 * that matters for its kind. Everything else waits for a click (DetailsPanel).
 */
import { latest } from "../data/gas";
import { heatLevel, PHASES } from "../data/geothermal";
import { oilCapacity, oilGroupOf, type OilSites } from "../data/oilSites";
import { UNION_KINDS } from "../data/unionProjects";
import { isOneOf, TECHNOLOGIES } from "../domain";
import type { I18n } from "../i18n";
import { expansionNote, type Selection } from "./selection";

export interface Tooltip {
  title: string;
  detail: string | null;
}

const kv = (i18n: I18n, voltages: number[]): string | null =>
  voltages.length > 0 ? `${voltages.map((v) => i18n.number(v)).join(" / ")} ${i18n.t("unitKv")}` : null;

const join = (...parts: (string | null)[]): string | null => {
  const present = parts.filter((part): part is string => part !== null);
  return present.length > 0 ? present.join(" · ") : null;
};

export function tooltipFor(selection: Selection, i18n: I18n): Tooltip {
  const { t } = i18n;
  const kind = t(`kind_${selection.kind}`);
  if (selection.kind === "city") {
    return {
      title: selection.name,
      detail: join(
        kind,
        `${i18n.energy(selection.electricityMwh)}/${t("unitYear")}`,
        String(selection.inventoryYear),
      ),
    };
  }
  if (selection.kind === "gas") {
    const last = latest(selection.kwhPerDay);
    return {
      title: i18n.country(selection.country),
      detail: join(
        kind,
        last ? `${i18n.number(last.kwh / 1_000_000, 1)} ${t("unitGwh")}/${t("unitDay")}` : null,
      ),
    };
  }
  const status = selection.status === "operating" ? null : t(`status_${selection.status}`);
  switch (selection.kind) {
    case "line":
    case "cable":
      return {
        title: join(kind, kv(i18n, selection.voltagesKv)) ?? kind,
        detail: join(
          selection.isInterconnector ? selection.countries.map((c) => i18n.country(c)).join(" – ") : null,
          selection.isHvdc ? "HVDC" : null,
          status,
        ),
      };
    case "substation":
      return { title: selection.name ?? kind, detail: join(kind, kv(i18n, selection.voltagesKv), status) };
    case "plant": {
      const note = expansionNote(selection, i18n.t);
      const name = selection.name ? i18n.plantName(selection.name, selection.nameHr) : kind;
      return {
        title: note ? `${name} (${note})` : name,
        detail: join(
          i18n.technology(selection.technology),
          selection.capacityMw !== null ? i18n.power(selection.capacityMw) : null,
          status,
        ),
      };
    }
    case "pipeline":
      return {
        title: selection.name ?? kind,
        detail: join(
          t(`medium_${selection.medium}`),
          selection.lengthKm !== null ? i18n.km(selection.lengthKm) : null,
          status,
        ),
      };
    case "datacenter":
      return {
        title: selection.name ?? kind,
        detail: join(kind, selection.powerMw !== null ? i18n.power(selection.powerMw) : null, status),
      };
    case "extraction":
      return {
        title: selection.name ?? t(`extraction_${selection.extractionKind}`),
        detail: join(
          selection.name ? t(`extraction_${selection.extractionKind}`) : null,
          t(`substance_${selection.substance}`),
          status,
        ),
      };
    case "charger":
      return {
        title: selection.name ?? kind,
        detail: join(
          kind,
          selection.points !== null ? `${selection.points} ${t("detailsPoints").toLowerCase()}` : null,
          status,
        ),
      };
  }
}

/**
 * Plants the time machine draws from the timeline (GEM), which are not in the tiles: running in the chosen
 * year, or already closed. Their properties come from `retiredFeatures` (data/timeline.ts).
 */
export function timelineTooltip(properties: Record<string, unknown>, i18n: I18n): Tooltip | null {
  const { name, technology, capacityMw, commissioningYear, retiredYear } = properties;
  if (typeof name !== "string" || typeof retiredYear !== "number") return null;
  const tech =
    typeof technology === "string" && isOneOf(TECHNOLOGIES, technology) ? i18n.technology(technology) : null;
  const mw = typeof capacityMw === "number" ? i18n.power(capacityMw) : null;
  const years =
    typeof commissioningYear === "number"
      ? i18n.t("timelineYears", { from: String(commissioningYear), to: String(retiredYear) })
      : i18n.t("timelineClosed", { year: String(retiredYear) });
  return { title: name, detail: join(tech, mw, years) };
}

/** A cell of the geothermal potential: its heat flow, in words too, and what it rests on. */
export function heatTooltip(properties: Record<string, unknown>, i18n: I18n): Tooltip | null {
  const { q, n } = properties;
  if (typeof q !== "number") return null;
  const { t } = i18n;
  return {
    title: t("geoHeatTitle"),
    detail: t("geoHereValue", {
      q: i18n.number(q),
      level: t(`geoLevel_${heatLevel(q)}`),
      points: i18n.number(typeof n === "number" ? n : 0),
    }),
  };
}

/** A thermal spring (Faza G-4): its name or the word, its temperature where one is mapped, and its source. */
export function springTooltip(properties: Record<string, unknown>, i18n: I18n): Tooltip | null {
  const { spring, name, temperatureC } = properties;
  if (spring !== true) return null;
  const { t } = i18n;
  return {
    title: typeof name === "string" ? name : t("geoSpring"),
    detail: join(
      typeof name === "string" ? t("geoSpring") : null,
      typeof temperatureC === "number" ? t("geoTemperature", { value: i18n.number(temperatureC) }) : null,
      "OpenStreetMap",
    ),
  };
}

/**
 * A project of the EU Union list (Faza U): the name it is known by, then its list and code, its kind, its
 * countries and that the drawing is schematic, so a straight line is never taken for the route.
 */
export function unionTooltip(properties: Record<string, unknown>, i18n: I18n): Tooltip | null {
  const { union, code, list, name, nameHr, knownAs, knownAsHr, kind, countries } = properties;
  if (union !== true || typeof code !== "string" || typeof list !== "string" || typeof name !== "string") {
    return null;
  }
  if (typeof kind !== "string" || !isOneOf(UNION_KINDS, kind)) return null;
  const { t } = i18n;
  // the act's Croatian words where the list has them; a name it leaves in English stays as it is
  const names = i18n.lang === "hr" ? [knownAsHr, knownAs, nameHr] : [knownAs];
  const title = names.find((each) => typeof each === "string") ?? name;
  return {
    title,
    detail: join(
      `${list} ${code}`,
      t(`unionKind_${kind}`),
      typeof countries === "string" ? countries : null,
      t(kind === "storage" ? "unionSchematicSite" : "unionSchematic"),
    ),
  };
}

/** An oil terminal or a refinery: what it is, whether it operates, and its capacity where one is published. */
export function oilTooltip(doc: OilSites, id: string, i18n: I18n): Tooltip | null {
  const site = doc.sites.find((each) => each.id === id);
  if (!site) return null;
  const { t } = i18n;
  // one figure for a group of terminals would read as this one's: the card says whose it is
  const capacity = oilGroupOf(doc, site) ? null : oilCapacity(site, i18n);
  return {
    title: site.name,
    detail: join(
      t(`oilKind_${site.kind}`),
      site.status === "operating" ? null : t(`oilStatus_${site.status}`),
      capacity,
    ),
  };
}

/** A geothermal site: its name, its phase, and the figures its sources state (or that none is published). */
export function geoSiteTooltip(properties: Record<string, unknown>, i18n: I18n): Tooltip | null {
  const { name, status, mw, thermalMw, temperatureC } = properties;
  if (typeof name !== "string" || typeof status !== "string" || !isOneOf(PHASES, status)) return null;
  const { t } = i18n;
  const figures = join(
    typeof mw === "number" && mw > 0 ? `${i18n.number(mw, 1)} MW` : null,
    typeof thermalMw === "number" ? t("geoThermal", { value: i18n.number(thermalMw, 1) }) : null,
    typeof temperatureC === "number" ? t("geoTemperature", { value: i18n.number(temperatureC) }) : null,
  );
  return { title: name, detail: join(t(`geoPhase_${status}`), figures ?? t("geoNoPower")) };
}
