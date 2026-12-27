"""The fast charging stations in one small file, so that the website can find the nearest by itself.

The map's tiles hold only what is on the screen, and the reader's place must not leave the browser: the page
fetches the whole file and measures the distances there. What goes in:

* ``stations``: every fast station in operation that is not private, with what its row in the list says;
  the plugs are written as in the tiles, "ccs:2,type2:";
* ``unknown``: only the places of the stations whose power and plugs nobody wrote down. They are not in the
  list, but the page says how many of them are nearer: in Split the nearest fast one is 13 km away and
  twelve unknown ones are closer (27 December 2026). To about 100 m, which is enough to count them.

Measured on the build 20261227T145538Z: 2,804 stations and 11,191 places, about 112 KB compressed.
"""

from __future__ import annotations

from collections.abc import Iterable
from typing import Any

from energymap.schema import ChargingStation, Socket, Status

FAST_CHARGERS_VERSION = 1
FAST_CHARGERS_FILE = "fastchargers.json"
FIELDS = ("id", "lon", "lat", "name", "operator", "maxKw", "sockets", "access", "country")
#: about a metre: a station's own place is where navigation leads
_PLACE_DIGITS = 5
_COUNTED_DIGITS = 3


def _plugs(sockets: Iterable[Socket]) -> str | None:
    return ",".join(f"{socket.kind.value}:{socket.count or ''}" for socket in sockets) or None


def _row(station: ChargingStation) -> list[Any]:
    lon, lat = station.location
    return [
        station.id,
        round(lon, _PLACE_DIGITS),
        round(lat, _PLACE_DIGITS),
        station.name,
        station.operator,
        station.max_kw,
        _plugs(station.sockets),
        station.access,
        station.country,
    ]


def fast_chargers(chargers: Iterable[ChargingStation]) -> dict[str, Any]:
    """The file's content; rows are in the order of ``FIELDS`` and of the stations given."""
    usable = [c for c in chargers if c.status is Status.OPERATING and c.access != "private"]
    sources = [source for c in usable for source in c.provenance]
    # when OpenStreetMap was read; a hand-kept entry's date is the day a person checked it
    read = max((s.retrieved_at for s in sources if s.source == "openstreetmap"), default=None)
    by_hand = any(s.source == "manual" for s in sources)
    return {
        "version": FAST_CHARGERS_VERSION,
        "source": "openstreetmap",
        "license": "ODbL-1.0",
        "attribution": "© OpenStreetMap contributors" + ("; hand-kept list" if by_hand else ""),
        "retrievedAt": read.isoformat() if read else None,
        "fields": list(FIELDS),
        "stations": [_row(c) for c in usable if c.fast],
        "unknown": [
            [round(value, _COUNTED_DIGITS) for value in c.location] for c in usable if c.fast is None
        ],
    }
