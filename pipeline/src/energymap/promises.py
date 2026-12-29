"""What was promised and what was built, kept by hand (plan 2026-12-28, "Obećano i izgrađeno").

Global Energy Monitor gives a planned plant one year, the newest it knows: a date that moved cannot be seen
in it, and some of its projects already run. So ``overrides/promises.yaml`` keeps, for each project, the
dates of operation its investor, a public body or the press named, each with the page it was read on, and
what the newest page found says about it now, with that page's date.

A date for the start of works is not a promise that a plant will run, and a year from GEM alone is not one
either: a project without a public date stays on the list with none and with a note on what was found.
``unknown`` means that no page says how far the project is, not that nothing was built.

All promises of one project are for the same step (running, or finished): the website reads two dates in a
row as one that moved, so a trial run and commercial operation never stand in one list.

Goes out as one small file, ``promises.json``, joined with the plant on the map; the website reads it.
"""

from __future__ import annotations

import calendar
import logging
import re
from collections.abc import Mapping
from datetime import date, timedelta
from pathlib import Path
from typing import Annotated, Any, Literal

import yaml
from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    ValidationError,
    model_validator,
)
from pydantic.alias_generators import to_camel

from energymap.schema import PowerPlant

log = logging.getLogger(__name__)

PROMISES_VERSION = 1
PROMISES_FILE = "promises.json"
CHECK_EVERY = timedelta(days=90)

_DUE = re.compile(
    r"(?P<year>20\d\d)(?:-(?:(?P<month>0[1-9]|1[0-2])|Q(?P<quarter>[1-4])|H(?P<half>[12])|(?P<summer>summer)))?"
)


def last_day(due: str) -> date:
    """The last day on which a promise is still kept: "2026" lasts to the end of the year."""
    found = _DUE.fullmatch(due)
    if found is None:
        raise ValueError(f"'{due}' is not a year, a month, a quarter (Q), a half (H) or a summer")
    month = 12
    if found["month"]:
        month = int(found["month"])
    elif found["quarter"]:
        month = 3 * int(found["quarter"])
    elif found["half"]:
        month = 6 * int(found["half"])
    elif found["summer"]:
        month = 9
    year = int(found["year"])
    return date(year, month, calendar.monthrange(year, month)[1])


def _due(value: str) -> str:
    last_day(value)
    return value


_Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
_Url = Annotated[str, StringConstraints(pattern=r"^https://\S+$")]
_GemKey = Annotated[str, StringConstraints(pattern=r"^L\d+:(operating|construction|planned)$")]


class PromisesError(ValueError):
    """The hand-kept list cannot be read or breaks a rule. It is never partly used."""


class _Model(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", alias_generator=to_camel, populate_by_name=True)


class Promise(_Model):
    #: when the plant was to run: "2026", "2028-08", "2026-Q2", "2026-H2" or "2027-summer"
    due: Annotated[str, AfterValidator(_due)]
    #: the day the page is dated; left out only where the page names an earlier plan without its date
    said: date | None = None
    #: whose words the page gives; ``media`` where it names no one
    by: Literal["investor", "authority", "media"]
    source: _Url


class Now(_Model):
    state: Literal["operating", "trial", "building", "preparing", "unknown"]
    seen: date | None = None
    source: _Url | None = None

    @model_validator(mode="after")
    def _a_state_has_a_page(self) -> Now:
        known = self.state != "unknown"
        if known != (self.source is not None) or known != (self.seen is not None):
            raise ValueError("a known state needs 'source' and 'seen', and 'unknown' has neither")
        return self


class Project(_Model):
    #: GEM's location and status group, as in conflation.yaml
    gem: _GemKey
    #: for the reader of the file; the website shows the map's own name
    name: _Text
    promises: tuple[Promise, ...] = ()
    now: Now
    note_hr: _Text | None = None
    note_en: _Text | None = None
    #: the pages the note was read on
    note_sources: tuple[_Url, ...] = ()
    checked: date

    @model_validator(mode="after")
    def _is_consistent(self) -> Project:
        if any(promise.said is None for promise in self.promises[1:]):
            raise ValueError("only the first promise may be without 'said'")
        said = [promise.said for promise in self.promises if promise.said is not None]
        if said != sorted(said):
            raise ValueError("promises go from the oldest to the newest")
        if any(a.due == b.due for a, b in zip(self.promises, self.promises[1:], strict=False)):
            raise ValueError("a date repeated is not a new promise")
        if any(day > self.checked for day in (*said, *([self.now.seen] if self.now.seen else []))):
            raise ValueError("a page cannot be newer than the day it was checked")
        if (self.note_hr is None) != (self.note_en is None):
            raise ValueError("a note needs both 'noteHr' and 'noteEn'")
        if (self.note_hr is None) != (not self.note_sources):
            raise ValueError("a note needs 'noteSources', and 'noteSources' a note")
        if not self.promises and self.note_hr is None:
            raise ValueError("a project without a promise needs a note saying what was found")
        return self


class Promises(_Model):
    version: Literal[1]
    projects: Annotated[tuple[Project, ...], Field(min_length=1)]

    @model_validator(mode="after")
    def _projects_are_unique(self) -> Promises:
        keys = [project.gem for project in self.projects]
        if twice := sorted({key for key in keys if keys.count(key) > 1}):
            raise ValueError(f"duplicate projects {twice}")
        return self


def load(path: Path) -> Promises:
    """Read the hand-kept list. It is read only when named, so a missing file is an error."""
    try:
        data = yaml.safe_load(path.read_text(encoding="utf-8"))
    except (OSError, yaml.YAMLError) as exc:
        raise PromisesError(f"{path}: cannot read: {exc}") from exc
    try:
        return Promises.model_validate(data)
    except ValidationError as exc:
        raise PromisesError(f"{path}: {exc}") from exc


def gem_keys(plant: PowerPlant) -> frozenset[str]:
    """GEM's location and status group, one or more, behind a plant: "L100000915185:construction"."""
    return frozenset(p.source_id for p in plant.provenance if p.source == "gem")


def _find(project: Project, plants: Mapping[str, PowerPlant]) -> PowerPlant | None:
    """The project's plant on the map, by its GEM key. The key changes when GEM moves the project from planned
    to construction, and that one step is followed. Nothing else is: another record at the same place may be a
    phase that has run for years (Košava) or one still to come (Gvozd), so that needs a hand edit."""
    for key in (project.gem, project.gem.replace(":planned", ":construction")):
        if found := [plant for plant in plants.values() if key in gem_keys(plant)]:
            return min(found, key=lambda plant: plant.id)
    return None


def document(
    listed: Promises, plants: Mapping[str, PowerPlant], today: date
) -> tuple[dict[str, Any] | None, dict[str, int]]:
    """The published product and the build's counters. A project the map no longer has is left out and logged
    (its GEM record is gone or split); one nobody has read about for three months is logged and stays."""
    projects: list[dict[str, Any]] = []
    gone = old = 0
    for project in listed.projects:
        if today - project.checked > CHECK_EVERY:
            old += 1
            log.warning(
                "promised project not checked for three months",
                extra={"project": project.gem, "checked": project.checked.isoformat()},
            )
        plant = _find(project, plants)
        if plant is None:
            gone += 1
            log.warning("promised project is not on the map", extra={"project": project.gem})
            continue
        kept = project.model_dump(mode="json", by_alias=True, exclude_none=True, exclude={"gem", "name"})
        for promise in kept["promises"]:
            promise["until"] = last_day(promise["due"]).isoformat()
        projects.append({"id": plant.id, **kept})
    counters = {"promises_to_check": old, "promises_not_on_map": gone}
    if not projects:
        return None, counters
    projects.sort(key=lambda each: str(each["id"]))
    return {
        "version": PROMISES_VERSION,
        "source": "Hand-kept list; each date names its page",
        "license": "ODbL-1.0",
        "checked": min(str(each["checked"]) for each in projects),
        "projects": projects,
    }, counters
