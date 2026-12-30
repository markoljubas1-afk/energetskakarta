"""A plant added by hand: one that no source of ours has yet, taken from a public document.

The ``added`` list of ``overrides/conflation.yaml`` holds plants that are planned, being built or running. One
that runs belongs in OpenStreetMap, where everyone gains from it: its entry here only fills the gap until a
source has it, which the build then tells (``conflate.add_plants``).
"""

from __future__ import annotations

from datetime import UTC, date, datetime, time
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from energymap.schema import LocationAccuracy, PowerPlant, Provenance, Status, Technology

ID_PREFIX = "plant:"

_Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class AddedPlant(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    id: Annotated[str, StringConstraints(pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$")]
    name: _Text
    technology: Technology
    status: Literal["planned", "construction", "operating"]
    mw: Annotated[float, Field(gt=0, le=10_000)]
    operator: _Text | None = None
    #: only when the source gives one; a guess has no place here
    year: Annotated[int, Field(ge=2000, le=2100)] | None = None
    #: [longitude, latitude]
    location: tuple[Annotated[float, Field(ge=-180, le=180)], Annotated[float, Field(ge=-90, le=90)]]
    #: must be said either way: a public notice seldom gives coordinates
    approximate: bool
    source: Annotated[str, StringConstraints(pattern=r"^https://\S+$")]
    checked: date

    def plant(self, country: str) -> PowerPlant:
        return PowerPlant(
            id=f"{ID_PREFIX}{self.id}",
            status=Status(self.status),
            operator=self.operator,
            provenance=(
                Provenance(
                    source="manual",
                    source_id=self.id,
                    license="manual-sourced",
                    # the day a person read the source, not the day of the build
                    retrieved_at=datetime.combine(self.checked, time(), UTC),
                    url=self.source,
                ),
            ),
            name=self.name,
            technology=self.technology,
            capacity_mw=self.mw,
            commissioning_year=self.year,
            country=country,
            location=self.location,
            location_accuracy=LocationAccuracy.APPROXIMATE if self.approximate else LocationAccuracy.EXACT,
        )
