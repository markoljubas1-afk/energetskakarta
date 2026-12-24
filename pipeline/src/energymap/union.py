"""Projects on the Union list (PCIs and PMIs) drawn on the map, schematically (Faza U).

The Union list of projects of common interest (PCI) and of mutual interest (PMI) is a legal act: it names each
project and its end points ("Interconnector between Würmlach (AT) - Somplago (IT)"), never a route, a status
or a year. The map shows what the act says and nothing more: a straight line between the substations it
names, or a point for a storage plant, marked as schematic. A project whose end point the act leaves vague
("Veneto region", "Tunisia node") is listed without a line rather than drawn to an invented point.

The list is kept by hand in ``overrides/union_projects.yaml``; every end point carries the id of the
OpenStreetMap or GEM record its location was taken from. Licences differ by part, so the product states
both: the list's text is European Commission content (reuse with acknowledgement, CC BY 4.0), the end
points' locations are OpenStreetMap's (ODbL) or GEM's (CC BY 4.0).

Not a tile layer: a few dozen projects go out as one small file, ``union.json``, read by the website only
while its layer is on.
"""

from __future__ import annotations

from datetime import date
from pathlib import Path
from typing import Annotated, Any, Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, ValidationError, model_validator
from pydantic.alias_generators import to_camel

from energymap.schema import Coordinate, CountryCode
from energymap.validate import DistanceToCountry

UNION_VERSION = 1
UNION_FILE = "union.json"

# Where an end point's location was taken from: an OpenStreetMap object or a GEM location.
Ref = Annotated[
    str,
    StringConstraints(
        pattern=r"^(osm:(node|way|relation)/\d+|gem:L1\d{11}(-G\d+)?(:(operating|construction|planned))?)$"
    ),
]
Kind = Literal["interconnector", "internal_line", "storage", "smart_grid"]
LINE_KINDS: frozenset[str] = frozenset({"interconnector", "internal_line"})


class UnionListError(ValueError):
    """The hand-kept list cannot be read or breaks a rule; the build stops rather than guess."""


class _Model(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", alias_generator=to_camel, populate_by_name=True)


class EndPoint(_Model):
    """A place the act names, located by the record it was taken from."""

    name: Annotated[str, StringConstraints(min_length=1)]
    country: CountryCode
    location: Coordinate
    ref: Ref


class UnionProject(_Model):
    code: Annotated[str, StringConstraints(pattern=r"^\d{1,2}\.\d{1,2}(\.\d{1,2})?$")]
    #: PCI (project of common interest) or PMI (of mutual interest, with a country outside the EU)
    designation: Literal["PCI", "PMI"] = Field(alias="list")
    #: the project's definition as the act writes it
    name: Annotated[str, StringConstraints(min_length=1)]
    #: the same definition in the act's Croatian text
    name_hr: Annotated[str, StringConstraints(min_length=1)]
    known_as: str | None = None
    #: only where the act's Croatian text translates it
    known_as_hr: str | None = None
    kind: Kind
    countries: Annotated[tuple[CountryCode, ...], Field(min_length=1)]
    #: lines: one pair of end points per link (Medlink has two); storage: none, see ``site``
    segments: tuple[tuple[EndPoint, EndPoint], ...] = ()
    site: EndPoint | None = None
    #: why the project has no geometry on the map; required exactly when it has none
    not_drawn: str | None = None
    not_drawn_hr: str | None = None

    @model_validator(mode="after")
    def _check(self) -> UnionProject:
        if self.kind in LINE_KINDS and self.site is not None:
            raise ValueError(f"{self.code}: a line has segments, not a site")
        if self.kind not in LINE_KINDS and self.segments:
            raise ValueError(f"{self.code}: only lines have segments")
        if self.kind == "smart_grid" and self.site is not None:
            raise ValueError(f"{self.code}: a smart grid project has no single site")
        drawn = bool(self.segments) or self.site is not None
        if drawn == (self.not_drawn is not None):
            raise ValueError(f"{self.code}: give either a geometry or the reason it is not drawn, not both")
        if (self.not_drawn is None) != (self.not_drawn_hr is None):
            raise ValueError(f"{self.code}: give the reason it is not drawn in both languages")
        if self.known_as_hr is not None and self.known_as is None:
            raise ValueError(f"{self.code}: knownAsHr translates knownAs, which is missing")
        named = {point.country for point in self.end_points()}
        if not named <= set(self.countries):
            raise ValueError(
                f"{self.code}: end points in {sorted(named - set(self.countries))} not in countries"
            )
        return self

    def end_points(self) -> list[EndPoint]:
        return [point for pair in self.segments for point in pair] + ([self.site] if self.site else [])


class UnionList(_Model):
    version: Literal[1]
    #: the act the list is taken from, and where to read it
    act: Annotated[str, StringConstraints(min_length=1)]
    act_url: Annotated[str, StringConstraints(pattern=r"^https://")]
    #: last time every entry was checked against the act
    reviewed: date
    projects: tuple[UnionProject, ...]

    @model_validator(mode="after")
    def _unique_codes(self) -> UnionList:
        codes = [project.code for project in self.projects]
        duplicates = sorted({code for code in codes if codes.count(code) > 1})
        if duplicates:
            raise ValueError(f"duplicate project codes {duplicates}")
        return self


def load(path: Path) -> UnionList:
    """Read the hand-kept list. It is read only when named, so a missing file is an error."""
    try:
        data = yaml.safe_load(path.read_text(encoding="utf-8"))
    except (OSError, yaml.YAMLError) as exc:
        raise UnionListError(f"{path}: cannot read: {exc}") from exc
    try:
        return UnionList.model_validate(data)
    except ValidationError as exc:
        raise UnionListError(f"{path}: {exc}") from exc


def check(
    union: UnionList, distance: DistanceToCountry, scope: frozenset[str], *, tolerance_deg: float
) -> list[str]:
    """Problems that need the borders: a project outside the scope, an end point far from its country."""
    problems: list[str] = []
    for project in union.projects:
        if not scope & set(project.countries):
            problems.append(f"union project {project.code} has no country in scope")
        for point in project.end_points():
            lon, lat = point.location
            away = distance(point.country, lon, lat)
            if away is None or away > tolerance_deg:
                where = "in an unknown country" if away is None else f"{away:.2f}° from {point.country}"
                problems.append(f"union project {project.code}: {point.name} at ({lon}, {lat}) is {where}")
    return problems


def document(union: UnionList, retrieved_at: str) -> dict[str, Any]:
    """The published product, ordered by code so that a rebuild of the same list is the same file."""
    return {
        "version": UNION_VERSION,
        "source": "European Commission, Union list of projects of common and mutual interest",
        "act": union.act,
        "actUrl": union.act_url,
        "reviewed": union.reviewed.isoformat(),
        "retrievedAt": retrieved_at,
        # the list's text is EU content; the end points' locations come from the records named in `ref`
        "license": "CC-BY-4.0",
        "locationLicenses": {"osm": "ODbL-1.0", "gem": "CC-BY-4.0"},
        "projects": [_project(p) for p in sorted(union.projects, key=lambda p: _code_key(p.code))],
    }


def _project(project: UnionProject) -> dict[str, Any]:
    return {
        "code": project.code,
        "list": project.designation,
        "name": project.name,
        "nameHr": project.name_hr,
        "knownAs": project.known_as,
        "knownAsHr": project.known_as_hr,
        "kind": project.kind,
        "countries": list(project.countries),
        "geometry": _geometry(project),
        "places": [{"name": p.name, "country": p.country, "ref": p.ref} for p in project.end_points()],
        "notDrawn": project.not_drawn,
        "notDrawnHr": project.not_drawn_hr,
    }


def _geometry(project: UnionProject) -> dict[str, Any] | None:
    if project.site is not None:
        return {"type": "Point", "coordinates": list(project.site.location)}
    if len(project.segments) == 1:
        a, b = project.segments[0]
        return {"type": "LineString", "coordinates": [list(a.location), list(b.location)]}
    if project.segments:
        return {
            "type": "MultiLineString",
            "coordinates": [[list(a.location), list(b.location)] for a, b in project.segments],
        }
    return None


def _code_key(code: str) -> tuple[int, ...]:
    return tuple(int(part) for part in code.split("."))
