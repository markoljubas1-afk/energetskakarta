import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { OilSitesSchema } from "../data/oilSites";
import { SAMPLE_OIL_SITES } from "../data/oilSites.fixture";
import { renderWithI18n } from "../test/render";
import { OilSiteCard } from "./OilSiteCard";

const doc = OilSitesSchema.parse(SAMPLE_OIL_SITES);

describe("OilSiteCard", () => {
  it("says that a terminal's capacity is its group's, and links both sources", async () => {
    const onClose = vi.fn();
    renderWithI18n(<OilSiteCard doc={doc} id="uzorak-terminal" onClose={onClose} />);
    expect(screen.getByRole("heading", { name: "Terminal Uzorak" })).toHaveFocus();
    expect(screen.getByText(/900\.000 m³ nafte i 120\.000 m³ naftnih derivata/)).toBeInTheDocument();
    expect(screen.getByText(/po terminalu nije objavljen/)).toBeInTheDocument();
    expect(screen.getByText("Popunjenost ovog objekta nije objavljena.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Izvor podatka" })).toHaveAttribute(
      "href",
      "https://example.invalid/terminal",
    );
    expect(screen.getByRole("link", { name: "Izvor kapaciteta" })).toHaveAttribute(
      "href",
      "https://example.invalid/report",
    );
    await userEvent.setup().click(screen.getByRole("button", { name: "Zatvori detalje" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("says that a capacity is not known, and why a refinery does not run", () => {
    renderWithI18n(<OilSiteCard doc={doc} id="stara-rafinerija" onClose={vi.fn()} />, "en");
    expect(screen.getByText("Not known")).toBeInTheDocument();
    expect(screen.queryByText(/How full/)).toBeNull();
    expect(screen.getByText("Not operating")).toBeInTheDocument();
    expect(screen.getByText("Not running since 2018.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Source of the capacity" })).toBeNull();
    expect(screen.getByRole("link", { name: "Location in OpenStreetMap" })).toHaveAttribute(
      "href",
      "https://www.openstreetmap.org/way/913",
    );
  });

  it("shows nothing for a site the list no longer has", () => {
    const { container } = renderWithI18n(<OilSiteCard doc={doc} id="nema-ga" onClose={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });
});
