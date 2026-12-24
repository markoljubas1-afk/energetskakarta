import { describe, expect, it } from "vitest";

import { createI18n } from "../i18n";
import { fromProperties } from "./selection";
import {
  geoSiteTooltip,
  heatTooltip,
  springTooltip,
  timelineTooltip,
  tooltipFor,
  unionTooltip,
} from "./tooltip";

const i18n = createI18n("hr");
const en = createI18n("en");

function selection(layer: string, props: Record<string, unknown>) {
  const result = fromProperties(layer, { id: "osm:way/1", status: "operating", ...props });
  if (!result) throw new Error("fixture does not parse");
  return result;
}

describe("tooltipFor", () => {
  it("names a plant with its technology and capacity", () => {
    const plant = selection("plants", { name: "RHE Primjer", technology: "hydro", capacityMw: 276 });
    expect(tooltipFor(plant, i18n)).toEqual({ title: "RHE Primjer", detail: "Hidro · 276 MW" });
    expect(tooltipFor(plant, en).detail).toBe("Hydro · 276 MW");
  });

  it("says a plant known by GEM's English name by the pipeline's Croatian name, and leaves it in English", () => {
    const plant = selection("plants", {
      name: "Apelovac solar farm",
      nameHr: "Sunčana elektrana Apelovac",
      technology: "solar",
      capacityMw: 9,
    });
    expect(tooltipFor(plant, i18n).title).toBe("Sunčana elektrana Apelovac");
    expect(tooltipFor(plant, en).title).toBe("Apelovac solar farm");
    // a tile from a build before the field: the name as it is
    const older = selection("plants", { name: "Apelovac solar farm", technology: "solar" });
    expect(tooltipFor(older, i18n).title).toBe("Apelovac solar farm");
  });

  it("says when a plant record is a new part of a running plant, which the source names alike", () => {
    const props = { name: "NE Primjer", technology: "nuclear", expansionOf: "osm:way/2" };
    expect(tooltipFor(selection("plants", { ...props, status: "planned" }), i18n).title).toBe(
      "NE Primjer (planirano proširenje)",
    );
    expect(tooltipFor(selection("plants", { ...props, status: "construction" }), en).title).toBe(
      "NE Primjer (expansion under construction)",
    );
  });

  it("falls back to the kind when there is no name, and leaves out what is unknown", () => {
    const plant = selection("plants", { technology: "solar" });
    expect(tooltipFor(plant, i18n)).toEqual({ title: "Elektrana", detail: "Sunčana" });
  });

  it("describes a line by its voltage and shows an interconnector's countries", () => {
    const line = selection("lines", {
      kind: "line",
      voltages: "400;220",
      maxVoltageKv: 400,
      isInterconnector: true,
      countries: "HR,SI",
    });
    expect(tooltipFor(line, i18n)).toEqual({
      title: "Dalekovod · 400 / 220 kV",
      detail: "Hrvatska – Slovenija",
    });
    const cable = selection("lines", { kind: "cable", status: "planned" });
    expect(tooltipFor(cable, i18n)).toEqual({ title: "Kabel", detail: "Planirano" });
  });

  it("says what a substation, data centre and charger are, not only their names", () => {
    const station = selection("substations", { name: "TS Primjer", voltages: "110;35", country: "HR" });
    expect(tooltipFor(station, i18n).detail).toBe("Trafostanica · 110 / 35 kV");
    const centre = selection("datacenters", { name: "DC", country: "HR" });
    expect(tooltipFor(centre, i18n).detail).toBe("Podatkovni centar");
    const charger = selection("chargers", { points: 4, country: "HR", status: "planned" });
    expect(tooltipFor(charger, i18n)).toEqual({
      title: "Punionica za električna vozila",
      detail: "Punionica za električna vozila · 4 mjesta za punjenje · Planirano",
    });
  });

  it("never returns an empty detail string", () => {
    const pipeline = selection("pipelines", { medium: "gas" });
    expect(tooltipFor(pipeline, i18n)).toEqual({ title: "Cjevovod", detail: "Plin" });
  });
});

describe("cities in the tooltip", () => {
  it("shows the city's yearly electricity and the inventory year", () => {
    const city = fromProperties("cities", {
      id: "com:1001",
      name: "Grad Primjer",
      inventoryYear: 2019,
      electricityMwh: 186500,
      totalMwh: 204500,
    });
    if (!city) throw new Error("fixture does not parse");
    expect(tooltipFor(city, i18n)).toEqual({ title: "Grad Primjer", detail: "Grad · 187 GWh/god · 2019" });
  });
});

describe("timelineTooltip (Faza 27)", () => {
  it("names a plant the time machine draws from the timeline, with its years", () => {
    const i18n = createI18n("hr");
    expect(
      timelineTooltip(
        {
          name: "TE Plomin 1",
          technology: "coal",
          capacityMw: 125,
          commissioningYear: 1970,
          retiredYear: 2017,
        },
        i18n,
      ),
    ).toEqual({
      title: "TE Plomin 1",
      detail: `${i18n.technology("coal")} · ${i18n.power(125)} · 1970–2017`,
    });
    expect(timelineTooltip({ name: "TE X", retiredYear: 2015 }, i18n)?.detail).toBe("zatvorena 2015.");
    expect(timelineTooltip({ retiredYear: 2015 }, i18n)).toBeNull();
  });
});

describe("geothermal tooltips", () => {
  it("give a coloured area's heat flow in figures and words, and what it rests on", () => {
    expect(heatTooltip({ q: 92, n: 5 }, i18n)).toEqual({
      title: "Toplinski tok iz podzemlja",
      detail: "≈ 92 mW/m² · visok · iz 5 mjerenja u blizini",
    });
    expect(heatTooltip({}, i18n)).toBeNull();
  });

  it("give a site's phase and the figures its sources state, or say none is published", () => {
    expect(
      geoSiteTooltip({ name: "Velika 1", status: "operating", mw: 16.5, temperatureC: 170 }, i18n),
    ).toEqual({ title: "Velika 1", detail: "U pogonu · 16,5 MW · ≈ 170 °C" });
    expect(geoSiteTooltip({ name: "Lipik", status: "local_project", mw: 0 }, en)).toEqual({
      title: "Lipik",
      detail: "Local project · capacity not published",
    });
    expect(geoSiteTooltip({ name: "X", status: "nonsense" }, i18n)).toBeNull();
  });

  it("give a thermal spring's name, its temperature only where one is mapped, and its source (G-4)", () => {
    expect(springTooltip({ spring: true, name: "Jokobanja", temperatureC: 52 }, i18n)).toEqual({
      title: "Jokobanja",
      detail: "Termalni izvor · ≈ 52 °C · OpenStreetMap",
    });
    // no name: the word is the title, and nothing is said twice
    expect(springTooltip({ spring: true }, en)).toEqual({ title: "Thermal spring", detail: "OpenStreetMap" });
    // a site is not a spring
    expect(springTooltip({ name: "Velika 1", status: "stopped" }, i18n)).toBeNull();
  });
});

describe("unionTooltip (Faza U)", () => {
  const corridor = {
    union: true,
    code: "2.12",
    list: "PMI",
    name: "Interconnector between Subotica (RS) and Sándorfalva (HU)",
    knownAs: "Pannonian Corridor",
    kind: "interconnector",
    countries: "RS, HU",
  };

  it("names the project, its list and code, and says the line is not the route", () => {
    expect(unionTooltip(corridor, i18n)).toEqual({
      title: "Pannonian Corridor",
      detail: "PMI 2.12 · interkonektor · RS, HU · shematski: ravna crta između krajnjih točaka, ne trasa",
    });
    // no name it is known by: the list's own name
    const plain: Record<string, unknown> = { ...corridor };
    delete plain.knownAs;
    expect(unionTooltip(plain, i18n)?.title).toBe(corridor.name);
    expect(unionTooltip(plain, en)?.title).toBe("Interconnector between Subotica (RS) and Sándorfalva (HU)");
  });

  it("speaks Croatian with the act's Croatian names, and keeps a name the act leaves in English", () => {
    const named = {
      ...corridor,
      nameHr: "Interkonekcijski vod između Subotice (RS) i Sándorfalve (HU)",
      knownAsHr: "Panonski koridor",
    };
    expect(unionTooltip(named, i18n)?.title).toBe("Panonski koridor");
    expect(unionTooltip(named, en)?.title).toBe("Pannonian Corridor");
    expect(unionTooltip({ ...named, knownAs: "Medlink", knownAsHr: undefined }, i18n)?.title).toBe("Medlink");
    const plain = { ...named, knownAs: undefined, knownAsHr: undefined };
    expect(unionTooltip(plain, i18n)?.title).toBe(named.nameHr);
    expect(unionTooltip(plain, en)?.title).toBe(named.name);
  });

  it("calls a storage project's point its site, and reads nothing that is not a project", () => {
    const kozjak = { ...corridor, code: "2.22", list: "PCI", kind: "storage", countries: "SI" };
    expect(unionTooltip(kozjak, en)?.detail).toBe(
      "PCI 2.22 · energy storage · SI · schematic: the project's site",
    );
    expect(unionTooltip({ ...corridor, union: undefined }, i18n)).toBeNull();
    expect(unionTooltip({ ...corridor, kind: "pipeline" }, i18n)).toBeNull();
  });
});
