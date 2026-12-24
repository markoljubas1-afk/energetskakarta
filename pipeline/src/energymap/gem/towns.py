"""The municipality a GEM plant is named after, for Italian solar farms (plan „Približni položaji elektrana”).

GEM calls them "Canino Viterbo solar farm I" (municipality, province) and puts them all in the middle of the
province: 39 plants at one point near Alessandria, on average 20 km from the municipality in their own name.
The seat of the municipality is not the plant's place either, but it is much nearer; the record says so
(``PowerPlant.municipality``).

Only a name that is exactly a municipality and its province, or a municipality whose name is the only one in
Italy and not a province's as well ("Padova solar farm VI"), is trusted. A looser rule ("Lopez", "Cimo Nord")
was wrong by up to 950 km.
"""

from __future__ import annotations

import csv
import re
import unicodedata
from collections import defaultdict
from dataclasses import dataclass
from datetime import UTC, datetime
from functools import cache
from pathlib import Path

from energymap.gem.normalize import GemPlant
from energymap.geo.countries import haversine_m
from energymap.schema import Technology

TOWNS_FILE = Path(__file__).with_name("italian_towns.csv")
#: farther than any municipality lies from the middle of its province. A name without the province is not
#: trusted beyond it; with the province it is, for GEM puts all of "Sud Sardegna" 190 km away, near Sassari
MAX_MOVE_KM = 75.0
#: provinces GEM names otherwise than GeoNames; the two of Sardinia have been divided since
_PROVINCES: dict[str, frozenset[str]] = {
    "roma": frozenset({"roma capitale"}),
    "firenze": frozenset({"florence"}),
    "reggio di calabria": frozenset({"reggio calabria"}),
    "reggio nell emilia": frozenset({"reggio emilia"}),
    "sud sardegna": frozenset({"cagliari", "medio campidano", "sulcis iglesiente"}),
    "sassari": frozenset({"sassari", "gallura nord est sardegna"}),
}
_RETRIEVED = re.compile(r"retrieved (\d{4}-\d{2}-\d{2})")
#: the kind of plant and what follows it: "solar farm IV", "solar project"
_KIND = re.compile(r"\bsolar\b.*$")


@dataclass(frozen=True, slots=True)
class Town:
    geonames_id: str
    name: str
    province: str
    lat: float
    lon: float
    retrieved_at: datetime


def _words(name: str) -> str:
    plain = unicodedata.normalize("NFKD", name.casefold()).encode("ascii", "ignore").decode()
    return " ".join(re.findall(r"[a-z0-9]+", plain))


@cache
def _towns() -> dict[str, list[Town]]:
    with TOWNS_FILE.open(encoding="utf-8", newline="") as file:
        dated = _RETRIEVED.search(file.readline())
        if dated is None:
            raise ValueError(f"{TOWNS_FILE.name}: the first line must say when it was retrieved")
        retrieved_at = datetime.fromisoformat(dated[1]).replace(tzinfo=UTC)
        found: defaultdict[str, list[Town]] = defaultdict(list)
        for row in csv.DictReader(file):
            town = Town(
                row["geonames"],
                row["name"],
                row["province"],
                float(row["lat"]),
                float(row["lon"]),
                retrieved_at,
            )
            found[_words(town.name)].append(town)
    return dict(found)


@cache
def _province_names() -> frozenset[str]:
    return frozenset(_PROVINCES) | {_words(town.province) for same in _towns().values() for town in same}


def town_named(name: str, lon: float, lat: float) -> Town | None:
    """The municipality in the name of a solar farm that GEM puts at this point, when there is no doubt."""
    words = _KIND.sub("", _words(name)).split()
    towns = _towns()
    for cut in range(len(words) - 1, 0, -1):
        province = " ".join(words[cut:])
        named = _PROVINCES.get(province, frozenset({province}))
        same = [t for t in towns.get(" ".join(words[:cut]), ()) if _words(t.province) in named]
        if len(same) == 1:
            return same[0]
    alone = towns.get(" ".join(words), [])
    if " ".join(words) in _province_names():
        return None
    if len(alone) != 1 or haversine_m(lon, lat, alone[0].lon, alone[0].lat) > MAX_MOVE_KM * 1000:
        return None
    return alone[0]


def town_of(gem: GemPlant) -> Town | None:
    """Where to show a plant whose own point is only the middle of its province; None to leave it there."""
    if not gem.approximate or gem.country != "IT" or gem.technology is not Technology.SOLAR:
        return None
    return town_named(gem.name, gem.longitude, gem.latitude)
