"""The published cities, kept while JRC cannot be reached.

JRC switched its server off from 23 December 2026 to 4 January 2027, and a build without the cities layer is
rightly refused, so nothing else could be published either. The inventories change once a year: until the
server is back a build takes the cities from the published one, with their own dates. Files that did arrive
but cannot be read are a different matter and still stop the build (cities/load.py).
"""

from __future__ import annotations

import logging
from collections import Counter
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any, Final

import httpx
from pydantic import ValidationError

from energymap.baseline import BaselineError, Published, iter_layer, read_manifest
from energymap.schema import CityEnergy

log = logging.getLogger(__name__)

#: Longer than any holiday closure; past it the source has probably moved, and the refused build says so.
MAX_AGE: Final = timedelta(days=60)


@dataclass(frozen=True, slots=True)
class CarriedCities:
    cities: tuple[CityEnergy, ...]
    release: str
    fetched_at: str
    #: the build that last read the cities from JRC
    carried_from: str

    def within(self, region: frozenset[str]) -> tuple[CityEnergy, ...]:
        return tuple(city for city in self.cities if city.country in region)

    def info(self, region: frozenset[str]) -> dict[str, Any]:
        """The manifest's note on the cities, as for a downloaded release, and where they came from."""
        kept = self.within(region)
        return {
            "release": self.release,
            "fetchedAt": self.fetched_at,
            "cities": len(kept),
            "byCountry": dict(sorted(Counter(city.country for city in kept).items())),
            "carriedFrom": self.carried_from,
        }


def _text(info: Mapping[str, Any], key: str) -> str:
    value = info.get(key)
    if not isinstance(value, str) or not value:
        raise BaselineError(f"The published manifest has no {key} for the cities")
    return value


def carry(client: httpx.Client, published: Published, now: datetime) -> CarriedCities | None:
    """The published cities; None when there are none, or when they were read from JRC too long ago."""
    if "cities" not in published.downloads:
        return None
    info = read_manifest(client, published).get("cities")
    if not isinstance(info, dict):
        raise BaselineError("The published manifest does not describe the cities")
    fetched_at = _text(info, "fetchedAt")
    try:
        age = now - datetime.fromisoformat(fetched_at)
    except (ValueError, TypeError) as exc:
        raise BaselineError(f"The published cities have an invalid fetchedAt: {fetched_at!r}") from exc
    if age > MAX_AGE:
        log.error(
            "published cities are too old to keep; check whether the JRC source has moved",
            extra={"fetched_at": fetched_at, "max_days": MAX_AGE.days},
        )
        return None
    cities: list[CityEnergy] = []
    for feature in iter_layer(client, published, "cities"):
        try:
            cities.append(CityEnergy.from_feature(feature))
        except (ValidationError, KeyError, TypeError) as exc:
            raise BaselineError(f"Published city {feature.get('id')!r} is not a valid record: {exc}") from exc
    if len(cities) != published.counts.get("cities"):
        raise BaselineError(
            f"The published cities layer has {len(cities)} records, not {published.counts.get('cities')}"
        )
    carried = CarriedCities(
        tuple(cities), _text(info, "release"), fetched_at, info.get("carriedFrom") or published.build_id
    )
    log.warning(
        "no JRC release: the published cities are kept",
        extra={"build": carried.carried_from, "fetched_at": fetched_at, "cities": len(cities)},
    )
    return carried
