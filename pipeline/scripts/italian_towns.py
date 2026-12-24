"""Write ``src/energymap/gem/italian_towns.csv``: Italy's municipalities, where their seats lie.

GEM names most Italian solar farms after the municipality and the province but puts them in the middle of the
province (gem/towns.py). The list is kept in the repository, so a build does not depend on GeoNames' server.
Run it again when municipalities merge::

    curl -O https://download.geonames.org/export/dump/IT.zip
    python scripts/italian_towns.py IT.zip 2026-12-24
"""

from __future__ import annotations

import csv
import re
import sys
import zipfile
from datetime import date
from pathlib import Path

TARGET = Path(__file__).parents[1] / "src" / "energymap" / "gem" / "italian_towns.csv"
#: GeoNames' words around the name of a province, in Italian and English
_PROVINCE_WORDS = re.compile(
    r"^(provincia autonoma di|provincia di|provincia del|provincia della|provincia dell'|provincia|"
    r"città metropolitana di|libero consorzio comunale di|province of|metropolitan city of)\s*",
    re.IGNORECASE,
)
_SEATS = ("PPLC", "PPLA", "PPLA2", "PPLA3")


def main(archive: Path, retrieved: date) -> int:
    with zipfile.ZipFile(archive) as opened:
        rows = [line.split("\t") for line in opened.read("IT.txt").decode("utf-8").splitlines()]
    # columns: 0 id, 1 name, 4 latitude, 5 longitude, 7 feature code, 11 province, 12 municipality
    provinces = {row[11]: _PROVINCE_WORDS.sub("", row[1]).strip() for row in rows if row[7] == "ADM2"}
    seats: dict[str, list[str]] = {}
    for row in rows:
        if row[7] in _SEATS and row[12]:
            seats.setdefault(row[12], row)
    towns: list[tuple[str, str, str, str, str]] = []
    for row in rows:
        if row[7] == "ADM3" and row[11] in provinces:
            at = seats.get(row[12], row)
            towns.append((at[0], row[1], provinces[row[11]], f"{float(at[4]):.5f}", f"{float(at[5]):.5f}"))
    towns.sort(key=lambda town: (town[1], town[0]))
    if len(towns) < 7_500:
        print(f"only {len(towns)} municipalities; Italy has about 7 900", file=sys.stderr)
        return 1
    with TARGET.open("w", encoding="utf-8", newline="") as out:
        out.write(f"# GeoNames (CC BY 4.0), https://www.geonames.org, retrieved {retrieved.isoformat()}\n")
        writer = csv.writer(out, lineterminator="\n")
        writer.writerow(("geonames", "name", "province", "lat", "lon"))
        writer.writerows(towns)
    print(f"{len(towns)} municipalities in {len(provinces)} provinces")
    return 0


if __name__ == "__main__":
    sys.exit(main(Path(sys.argv[1]), date.fromisoformat(sys.argv[2])))
