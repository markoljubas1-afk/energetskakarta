from __future__ import annotations

import json
from dataclasses import replace
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest
from shapely.geometry import box

from energymap.build import cyrillic_left
from energymap.conflate import (
    Overrides,
    OverridesError,
    conflate,
    evaluate,
    merge_doubles,
    merge_same,
    name_similarity,
    normalize_name,
    suspected_doubles,
)
from energymap.gem.normalize import GemPlant
from energymap.geo.countries import CountryIndex
from energymap.names import latin
from energymap.osm.extract import ExtractResult
from energymap.schema import LocationAccuracy, PlannedPhase, PowerPlant, Provenance, Status, Technology

NOW = datetime(2026, 9, 16, tzinfo=UTC)
SCOPE = frozenset({"HR", "SI"})
# ~0.0127° of longitude ≈ 1 km at 45.5° N
KM = 1 / 78.0


def osm(id_: str, lon: float, lat: float, *, name: str | None = None, tech: Technology = Technology.HYDRO,
        status: Status = Status.OPERATING, mw: float | None = None) -> PowerPlant:  # fmt: skip
    prov = Provenance(source="openstreetmap", source_id=id_.removeprefix("osm:"), license="ODbL-1.0",
                      retrieved_at=NOW)  # fmt: skip
    return PowerPlant(id=id_, status=status, operator=None, provenance=(prov,), name=name, technology=tech,
                      capacity_mw=mw, commissioning_year=None, country="HR", location=(lon, lat))  # fmt: skip


def gem(n: int, lon: float, lat: float, *, name: str = "X", tech: Technology = Technology.HYDRO,
        status: Status = Status.OPERATING, mw: float | None = 100.0, approximate: bool = False,
        nc: bool = False, country: str = "HR") -> GemPlant:  # fmt: skip
    return GemPlant(f"L1{n:011d}", status, name, tech, mw, 1990, "Operator", country, lat, lon, approximate,
                    None, nc, 1)  # fmt: skip


def test_names_ignore_plant_type_words_and_diacritics() -> None:
    assert normalize_name("HE Đale d.o.o.") == ["dale"]
    assert normalize_name("Hidroelektrana Zakučac") == ["zakucac"]
    assert name_similarity("HE Zakučac", "Zakucac hydroelectric power plant") == 1.0
    assert name_similarity("TE Plomin 2", "Plomin") == 1.0
    assert name_similarity("HE Varaždin", "HE Čakovec") < 0.6
    assert name_similarity(None, "Plomin") == 0.0
    assert name_similarity("HE", "Plomin") == 0.0  # nothing distinctive left


def test_a_serbian_name_agrees_with_gem_once_it_is_in_latin_letters() -> None:
    assert name_similarity("Термоелектрана „Костолац А”", "Kostolac power station") == 0.0
    assert name_similarity(latin("Термоелектрана „Костолац А”"), "Kostolac power station") == 1.0
    assert name_similarity(latin("Ветропарк Кошава"), "Kosava wind farm") == 1.0
    # two plants of one river stay two: Vrla 1 is not GEM's Vlasina by name alone
    assert name_similarity(latin("ХЕ Врла 1"), "Vlasina hydroelectric plant") < 0.6


def test_family_and_status_rules() -> None:
    plant = osm("osm:way/1", 16.0, 45.5, name="Primjer")
    assert evaluate(plant, gem(1, 16.0, 45.5, name="Primjer", tech=Technology.WIND)) is None
    assert evaluate(plant, gem(1, 16.0, 45.5, name="Primjer", tech=Technology.PUMPED_STORAGE)) is not None
    # an operating OSM plant never takes planned GEM data
    assert evaluate(plant, gem(1, 16.0, 45.5, name="Primjer", status=Status.PLANNED)) is None
    # a planned OSM plant may learn from GEM that it is now operating
    planned = osm("osm:way/2", 16.0, 45.5, name="Primjer", status=Status.PLANNED)
    candidate = evaluate(planned, gem(1, 16.0, 45.5, name="Primjer"))
    assert candidate is not None and candidate.accepted


@pytest.mark.parametrize(
    ("tech", "km", "approximate", "accepted"),
    [(Technology.HYDRO, 1.5, False, True), (Technology.HYDRO, 2.5, False, False),
     (Technology.HYDRO, 2.5, True, True), (Technology.WIND, 4.5, False, True),
     (Technology.SOLAR, 3.5, False, False)],
)  # fmt: skip
def test_radius_by_technology(tech: Technology, km: float, approximate: bool, accepted: bool) -> None:
    plant = osm("osm:way/1", 16.0, 45.5, name="Primjer", tech=tech)
    candidate = evaluate(
        plant, gem(1, 16.0 + km * KM, 45.5, name="Primjer", tech=tech, approximate=approximate)
    )
    assert candidate is not None
    assert candidate.accepted is accepted


def test_unnamed_osm_plant_on_the_same_spot_matches_within_family() -> None:
    plant = osm("osm:node/3", 16.0, 45.5, tech=Technology.COAL)
    candidate = evaluate(plant, gem(3, 16.0 + 0.2 * KM, 45.5, name="TE Lignit", tech=Technology.LIGNITE))
    assert candidate is not None and candidate.accepted
    far = evaluate(plant, gem(3, 16.0 + 0.8 * KM, 45.5, name="TE Lignit", tech=Technology.LIGNITE))
    assert far is None  # unnamed, not on the same spot: not even worth reviewing


def test_unknown_technology_needs_a_stronger_name() -> None:
    plant = osm("osm:node/4", 16.0, 45.5, name="Kogeneracija Sjever", tech=Technology.OTHER)
    weak = evaluate(plant, gem(4, 16.0, 45.5, name="Kogeneracija Jug", tech=Technology.GAS))
    assert weak is not None and not weak.accepted
    strong = evaluate(plant, gem(4, 16.0, 45.5, name="Kogeneracija Sjever", tech=Technology.GAS))
    assert strong is not None and strong.accepted


@pytest.mark.parametrize(
    ("tech", "accepted"),
    [
        (Technology.SOLAR, False),
        (Technology.WIND, False),
        (Technology.HYDRO, True),
        (Technology.BIOMASS, True),
    ],
)
def test_a_plant_of_unknown_kind_never_becomes_solar_or_wind_by_itself(
    tech: Technology, accepted: bool
) -> None:
    """GEM's "Parma solar farm" and the town's incinerator share a name, not a plant."""
    plant = osm("osm:way/5", 16.0, 45.5, name="Primjer", tech=Technology.OTHER)
    candidate = evaluate(plant, gem(5, 16.0, 45.5, name="Primjer", tech=tech))
    assert candidate is not None  # refused or not, it is on the list for review
    assert candidate.accepted is accepted


@pytest.fixture
def index(fixtures: Path) -> CountryIndex:
    return CountryIndex.from_geojson(fixtures / "countries.geojson", bbox=None, min_segment_m=500,
                                     coastal_tolerance_deg=0.25)  # fmt: skip


def test_one_to_one_best_first_and_leftovers(index: CountryIndex) -> None:
    plants = {"osm:way/1": osm("osm:way/1", 16.0, 45.5, name="HE Primjer", mw=10)}
    near = gem(1, 16.0 + 0.1 * KM, 45.5, name="Primjer", mw=20)
    also_near = gem(2, 16.0 + 1.0 * KM, 45.5, name="Primjer Donji", mw=30)
    result = conflate(plants, [also_near, near], index=index, scope=SCOPE, retrieved_at=NOW)

    merged = result.plants["osm:way/1"]
    assert merged.capacity_mw == 20  # GEM capacity wins
    assert merged.location == (16.0, 45.5)  # OSM position wins
    assert merged.name == "HE Primjer"
    assert [p.source for p in merged.provenance] == ["openstreetmap", "gem"]
    assert merged.provenance[1].source_id == "L100000000001:operating"
    assert "gem:L100000000002:operating" in result.plants  # the runner-up stays a separate plant
    assert result.stats["matched"] == 1 and result.stats["gem_only"] == 1


def test_near_misses_are_reported_not_merged(index: CountryIndex) -> None:
    plants = {"osm:way/1": osm("osm:way/1", 16.0, 45.5, name="HE Primjer")}
    miss = gem(1, 16.0 + 3.0 * KM, 45.5, name="Primjer")  # right name, beyond 2 km
    result = conflate(plants, [miss], index=index, scope=SCOPE, retrieved_at=NOW)
    assert result.plants["osm:way/1"].provenance[-1].source == "openstreetmap"
    assert [(c.osm_id, c.gem_key) for c in result.review] == [("osm:way/1", "L100000000001:operating")]
    report = result.report({"osm:way/1": "HE Primjer", "L100000000001:operating": "Primjer"})
    assert report["review"][0]["osmName"] == "HE Primjer"
    assert report["review"][0]["distanceKm"] == pytest.approx(3.0, abs=0.1)


def test_overrides_force_never_and_unused(index: CountryIndex) -> None:
    plants = {
        "osm:way/1": osm("osm:way/1", 16.0, 45.5, name="Nesto"),
        "osm:way/2": osm("osm:way/2", 16.2, 45.5, name="Primjer"),
    }
    far_but_forced = gem(1, 16.5, 45.8, name="Sasvim drugo ime")
    blocked = gem(2, 16.2, 45.5, name="Primjer")
    overrides = Overrides(
        force=frozenset({("osm:way/1", "L100000000001:operating"), ("osm:way/9", "L100000000009:operating")}),
        never=frozenset({("osm:way/2", "L100000000002:operating")}),
    )
    result = conflate(plants, [far_but_forced, blocked], index=index, scope=SCOPE, retrieved_at=NOW,
                      overrides=overrides)  # fmt: skip
    assert result.plants["osm:way/1"].provenance[-1].source == "gem"
    assert result.plants["osm:way/2"].provenance[-1].source == "openstreetmap"
    assert "gem:L100000000002:operating" in result.plants
    assert result.stats["forced"] == 1
    assert result.unused_overrides == [
        {"kind": "force", "osm": "osm:way/9", "gem": "L100000000009:operating"}
    ]


def test_gem_plants_outside_scope_are_dropped(index: CountryIndex) -> None:
    outside = gem(5, 18.0, 45.5, name="Slovak", country="SK")  # SK in the fixture borders
    result = conflate({}, [outside], index=index, scope=SCOPE, retrieved_at=NOW)
    assert result.plants == {}
    assert result.stats["gem_outside_scope"] == 1


# Fixture borders: SI | HR along 15° E and HR | SK along 17° E, 45-46° N; 0.005° of longitude ≈ 0.39 km.


def test_a_plant_just_across_the_border_keeps_the_country_gem_names(index: CountryIndex) -> None:
    # HE Mokrice: Slovenian, its point 0.4 km into Croatia on the generalised border (as Andau, AT, in HU)
    mokrice = gem(6, 15.005, 45.5, name="Mokrice", country="SI")
    result = conflate({}, [mokrice], index=index, scope=SCOPE, retrieved_at=NOW)
    assert result.plants[f"gem:{mokrice.key}"].country == "SI"
    assert result.stats["gem_country_from_source_at_border"] == 1
    assert result.stats["gem_country_differs_from_position"] == 0


def test_farther_in_the_position_stands(index: CountryIndex) -> None:
    # HE Dubrovnik: GEM says Bosnia, the plant stands 2 km inside Croatia
    dubrovnik = gem(7, 15.03, 45.5, name="Dubrovnik", country="SI")
    result = conflate({}, [dubrovnik], index=index, scope=SCOPE, retrieved_at=NOW)
    assert result.plants[f"gem:{dubrovnik.key}"].country == "HR"
    assert result.stats["gem_country_differs_from_position"] == 1
    assert result.stats["gem_country_from_source_at_border"] == 0


def test_a_point_far_from_its_own_country_stays_off_the_map(index: CountryIndex) -> None:
    # Sindia (Sardinia) at a point in Croatia
    sindia = gem(8, 16.0, 45.5, name="Sindia", country="SI", status=Status.PLANNED)
    result = conflate({}, [sindia], index=index, scope=SCOPE, retrieved_at=NOW)
    assert result.plants == {}
    assert result.stats["gem_position_far_from_country"] == 1
    assert result.stats["gem_outside_scope"] == 0
    [row] = result.report({})["gemMisplaced"]
    assert (row["gem"], row["country"]) == (sindia.key, "SI")
    assert row["kmFromCountry"] == pytest.approx(78, abs=1)


def test_a_plant_just_across_into_a_country_outside_the_scope_is_kept(index: CountryIndex) -> None:
    # Passau-Ingling: Austrian, its point 0.6 km into Germany; it used to fall off the map
    passau = gem(9, 17.005, 45.5, name="Passau", country="HR")
    result = conflate({}, [passau], index=index, scope=SCOPE, retrieved_at=NOW)
    assert result.plants[f"gem:{passau.key}"].country == "HR"
    assert result.stats["gem_outside_scope"] == 0


def test_a_point_in_kosovo_stays_in_kosovo_whatever_gem_says(tmp_path: Path) -> None:
    def square(code: str, west: float) -> dict[str, object]:
        ring = [[west, 42.0], [west + 1, 42.0], [west + 1, 43.0], [west, 43.0], [west, 42.0]]
        return {"type": "Feature", "properties": {"ISO_A2_EH": code},
                "geometry": {"type": "Polygon", "coordinates": [ring]}}  # fmt: skip

    borders = tmp_path / "borders.geojson"
    features = [square("XK", 20.0), square("RS", 21.0)]
    borders.write_text(json.dumps({"type": "FeatureCollection", "features": features}))
    kosovo = CountryIndex.from_geojson(borders, bbox=None, min_segment_m=500, coastal_tolerance_deg=0.25)
    near, deep = (gem(10, 20.995, 42.5, country="RS"), gem(11, 20.4, 42.5, country="RS"))
    result = conflate({}, [near, deep], index=kosovo, scope=frozenset({"RS", "XK"}), retrieved_at=NOW)
    assert {p.country for p in result.plants.values()} == {"XK"}
    assert result.stats["gem_country_from_source_at_border"] == 0
    assert result.stats["gem_position_far_from_country"] == 0


def test_non_commercial_licence_is_recorded(index: CountryIndex) -> None:
    result = conflate({}, [gem(6, 16.0, 45.5, name="Solar", tech=Technology.SOLAR, nc=True)],
                      index=index, scope=SCOPE, retrieved_at=NOW)  # fmt: skip
    [plant] = result.plants.values()
    assert plant.provenance[0].license == "CC-BY-NC-4.0"


def test_overrides_file(tmp_path: Path) -> None:
    path = tmp_path / "o.yaml"
    path.write_text("force:\n  - osm: osm:way/1\n    gem: L100000000001:operating\nnever: []\n")
    assert Overrides.load(path).force == frozenset({("osm:way/1", "L100000000001:operating")})
    assert Overrides.load(tmp_path / "missing.yaml") == Overrides()
    assert Overrides.load(None) == Overrides()
    cases = [
        ("- a\n", "mapping"),
        ("force: 3\n", "must be a list"),
        ("force:\n  - osm: 1\n", "string"),
        ("maybe: []\n", "unknown keys"),
        ("closed:\n  - osm: osm:way/1\n", "string"),
        ("nowhere: 3\n", "must be a list"),
        ("nowhere:\n  - lat: 42.6384\n", "'lat' and 'lon'"),
        ("closed:\n  - osm: osm:way/1\n    source: somebody said so\n", "https link"),
        ("closed:\n  - gem: L1:operating\n    source: somebody said so\n", "https link"),
        ("closed:\n  - {osm: osm:way/1, gem: L1:operating, source: https://a.example}\n", "either"),
        ("closed:\n  - osm:way/1\n", "either"),
        ("closed: 3\n", "must be a list"),
        ("capacity: 3\n", "must be a list"),
        ("capacity:\n  - {plant: osm:way/1, mw: 5}\n", "https link"),
        ("capacity:\n  - {plant: osm:way/1, mw: 0, source: https://a.example}\n", "above 0"),
        ("capacity:\n  - {plant: osm:way/1, mw: true, source: https://a.example}\n", "above 0"),
        ("capacity:\n  - {plant: osm:way/1, mw: .nan, source: https://a.example}\n", "above 0"),
        ("capacity:\n  - {plant: osm:way/1, mw: 5, source: https://a.example, yaer: 2001}\n", "at most a"),
        ("capacity:\n  - {plant: osm:way/1, status: planned, source: https://a.example}\n", "operating"),
        ("capacity:\n  - {plant: osm:way/1, source: https://a.example}\n", "or a known"),
        ("capacity:\n  - {plant: osm:way/1, technology: tidal, source: https://a.example}\n", "or a known"),
        ("capacity:" + 2 * "\n  - {plant: osm:way/1, mw: 5, source: https://a.example}", "twice"),
        ("force: [\n", "not valid YAML"),
    ]
    for bad, message in cases:
        path.write_text(bad)
        with pytest.raises(OverridesError, match=message):
            Overrides.load(path)


def test_a_planned_part_of_a_running_plant_is_marked_as_its_expansion(index: CountryIndex) -> None:
    plants = {"osm:way/1": osm("osm:way/1", 16.0, 45.5, name="NE Primjer", tech=Technology.NUCLEAR, mw=700)}
    running = gem(7, 16.0, 45.5, name="Primjer", tech=Technology.NUCLEAR, mw=700)
    new_unit = gem(7, 16.0, 45.5, name="Primjer", tech=Technology.NUCLEAR, status=Status.PLANNED, mw=1100)
    # a location with nothing running yet: its parts are a new plant, not an expansion
    building = gem(8, 16.3, 45.5, name="Novi", status=Status.CONSTRUCTION)
    later = gem(8, 16.3, 45.5, name="Novi", status=Status.PLANNED)
    result = conflate(plants, [new_unit, running, building, later], index=index, scope=SCOPE,
                      retrieved_at=NOW)  # fmt: skip

    assert result.plants["osm:way/1"].expansion_of is None
    assert result.plants["gem:L100000000007:planned"].expansion_of == "osm:way/1"
    assert result.plants["gem:L100000000008:construction"].expansion_of is None
    assert result.plants["gem:L100000000008:planned"].expansion_of is None
    assert result.stats["expansions"] == 1
    feature = result.plants["gem:L100000000007:planned"].to_feature()
    assert feature["properties"]["expansionOf"] == "osm:way/1"


def test_the_search_index_tells_an_expansion_from_the_plant_it_extends(index: CountryIndex) -> None:
    from energymap.products import search_index

    plants = {"osm:way/1": osm("osm:way/1", 16.0, 45.5, name="NE Primjer", tech=Technology.NUCLEAR, mw=700)}
    running = gem(7, 16.0, 45.5, name="Primjer", tech=Technology.NUCLEAR, mw=700)
    new_unit = gem(7, 16.0, 45.5, name="Primjer", tech=Technology.NUCLEAR, status=Status.PLANNED, mw=1100)
    result = conflate(plants, [new_unit, running], index=index, scope=SCOPE, retrieved_at=NOW)

    details = {row[0]: row[6] for row in search_index(result.plants.values(), [])["rows"]}
    assert details == {"osm:way/1": "nuclear|700", "gem:L100000000007:planned": "nuclear|1100|planned"}


def test_the_search_index_tells_a_project_from_a_plant_that_runs(index: CountryIndex) -> None:
    # Faza V-3: an ordinary project (no expansion) carries its status in a fourth field, so search can rank
    # the plants that run first; a client that reads three fields sees the row as before
    from energymap.products import search_index

    project = gem(9, 16.5, 45.8, name="VE Projekt", tech=Technology.WIND, status=Status.PLANNED, mw=300)
    building = gem(
        10, 15.8, 45.2, name="SE Gradnja", tech=Technology.SOLAR, status=Status.CONSTRUCTION, mw=20
    )
    running = osm("osm:way/1", 16.0, 45.5, name="HE Primjer", tech=Technology.HYDRO, mw=40)
    result = conflate({"osm:way/1": running}, [project, building], index=index, scope=SCOPE, retrieved_at=NOW)

    details = {row[6] for row in search_index(result.plants.values(), [])["rows"]}
    assert details == {"hydro|40", "wind|300||planned", "solar|20||construction"}


def test_a_plant_on_the_same_spot_with_the_same_capacity_matches_whatever_its_name() -> None:
    # Paks: GEM "Paks nuclear power plant" 2027 MW, OSM "Paksi Atomerőmű" 2000 MW, 0.35 km apart
    plant = osm("osm:way/5", 16.0, 45.5, name="Paksi Atomerőmű", tech=Technology.NUCLEAR, mw=2000)
    paks = gem(5, 16.0 + 0.35 * KM, 45.5, name="Paks", tech=Technology.NUCLEAR, mw=2027)
    candidate = evaluate(plant, paks)
    assert candidate is not None and candidate.accepted and candidate.by_capacity
    # a name match always ranks above a match by capacity alone
    named = evaluate(osm("osm:way/6", 16.0, 45.5, name="Paks", tech=Technology.NUCLEAR, mw=500), paks)
    assert named is not None and named.accepted and not named.by_capacity
    assert named.score > candidate.score


@pytest.mark.parametrize(
    ("km", "osm_mw", "gem_mw", "status", "tech"),
    [(0.7, 2000, 2027, Status.OPERATING, Technology.NUCLEAR),  # beyond the same spot
     (0.1, 1500, 2027, Status.OPERATING, Technology.NUCLEAR),  # capacities differ by more than 10 %
     (0.1, None, 2027, Status.OPERATING, Technology.NUCLEAR),  # one capacity unknown
     (0.1, 2000, 2027, Status.PLANNED, Technology.NUCLEAR),  # statuses differ
     (0.1, 2000, 2027, Status.OPERATING, Technology.OTHER)],  # technology unknown
)  # fmt: skip
def test_capacity_alone_needs_the_same_spot_capacity_status_and_family(
    km: float, osm_mw: float | None, gem_mw: float, status: Status, tech: Technology
) -> None:
    plant = osm("osm:way/5", 16.0, 45.5, name="Paksi Atomerőmű", tech=tech, mw=osm_mw, status=status)
    candidate = evaluate(plant, gem(5, 16.0 + km * KM, 45.5, name="Paks", tech=Technology.NUCLEAR, mw=gem_mw))
    assert candidate is None or not candidate.accepted


def test_a_match_by_capacity_merges_and_is_counted(index: CountryIndex) -> None:
    plants = {"osm:way/7": osm("osm:way/7", 16.0, 45.5, name="Hidroelektrana Piva", mw=342)}
    mratinje = gem(7, 16.0 + 0.07 * KM, 45.5, name="Mratinje hydroelectric plant", mw=342)
    result = conflate(plants, [mratinje], index=index, scope=SCOPE, retrieved_at=NOW)
    assert [p.source for p in result.plants["osm:way/7"].provenance] == ["openstreetmap", "gem"]
    assert "gem:L100000000007:operating" not in result.plants
    assert result.stats["matched_by_capacity"] == 1


def test_two_neighbouring_parks_of_the_same_size_are_left_for_review(index: CountryIndex) -> None:
    # two solar parks of ~5 MW side by side: capacity and position cannot tell which GEM record is which
    plants = {
        "osm:way/8": osm("osm:way/8", 16.0, 45.5, name="SE Brdo", tech=Technology.SOLAR, mw=5.0),
        "osm:way/9": osm("osm:way/9", 16.0 + 0.3 * KM, 45.5, name="SE Polje", tech=Technology.SOLAR, mw=5.2),
    }
    county = gem(8, 16.0 + 0.15 * KM, 45.5, name="Zadar County solar I", tech=Technology.SOLAR, mw=5.1)
    result = conflate(plants, [county], index=index, scope=SCOPE, retrieved_at=NOW)
    assert "gem:L100000000008:operating" in result.plants
    assert {c.osm_id for c in result.review} == {"osm:way/8", "osm:way/9"}
    assert result.stats["matched_by_capacity"] == 0

    # the same from the other side: one OSM park, two GEM records that both fit
    one = {"osm:way/8": plants["osm:way/8"]}
    other = gem(9, 16.0 - 0.15 * KM, 45.5, name="Zadar County solar II", tech=Technology.SOLAR, mw=4.9)
    result = conflate(one, [county, other], index=index, scope=SCOPE, retrieved_at=NOW)
    assert result.plants["osm:way/8"].provenance[-1].source == "openstreetmap"
    assert result.stats["matched_by_capacity"] == 0


def test_a_name_match_takes_its_plant_before_a_match_by_capacity_can(index: CountryIndex) -> None:
    # the OSM plant goes to the GEM record that names it; the other, matching only by capacity, stays apart
    plants = {"osm:way/10": osm("osm:way/10", 16.0, 45.5, name="HE Primjer", mw=100)}
    named = gem(10, 16.0 + 0.4 * KM, 45.5, name="Primjer", mw=100)
    sized = gem(11, 16.0 + 0.05 * KM, 45.5, name="Nesto drugo", mw=100)
    result = conflate(plants, [sized, named], index=index, scope=SCOPE, retrieved_at=NOW)
    assert result.plants["osm:way/10"].provenance[1].source_id == "L100000000010:operating"
    assert "gem:L100000000011:operating" in result.plants


def test_records_left_in_cyrillic_are_counted_by_id() -> None:
    merged = ExtractResult()
    merged.plants = {
        "osm:way/1": osm("osm:way/1", 16.0, 45.5, name="HE Zvornik"),
        "osm:way/2": osm("osm:way/2", 16.0, 45.5, name="ГЕС Гінтермур"),
        "osm:way/3": osm("osm:way/3", 16.0, 45.5),
    }
    assert cyrillic_left(merged) == ["osm:way/2"]


def test_a_plant_mapped_twice_is_shown_once(index: CountryIndex) -> None:
    # HE Bočac: the building, which found its GEM plant, and the site as a relation 0.1 km away
    building = osm("osm:way/1", 16.0, 45.5, name="HE Bočac", mw=110.0)
    site = osm("osm:relation/2", 16.0 + 0.1 * KM, 45.5, name="Hidroelektrana Bočac", mw=110.0)
    site = site.model_copy(update={"wikidata": "Q1"})
    result = conflate({p.id: p for p in (building, site)}, [gem(1, 16.0, 45.5, name="Bocac", mw=110.0)],
                      index=index, scope=SCOPE, retrieved_at=NOW)  # fmt: skip
    [plant] = result.plants.values()
    assert plant.id == "osm:way/1" and plant.wikidata == "Q1"
    # the record it took in stays among its sources: the old page is sent on by it
    assert [s.source_id for s in plant.provenance] == ["way/1", "L100000000001:operating", "relation/2"]
    assert result.stats["doubles"] == 1
    [row] = result.report({})["doubles"]
    assert (row["kept"], row["double"]) == ("osm:way/1", "osm:relation/2")


def test_a_double_without_a_capacity_gives_way_to_the_one_with_it() -> None:
    plants = {p.id: p for p in (osm("osm:relation/1", 16.0, 45.5, name="Kosova A"),
                                osm("osm:way/2", 16.0, 45.5, name="Kosova A", mw=800.0))}  # fmt: skip
    merge_doubles(plants)
    assert list(plants) == ["osm:way/2"]


@pytest.mark.parametrize(
    ("first", "second"),
    [
        # two plants on one river, told apart by a numeral alone
        (("Ozalj I", None, 0.0), ("Ozalj II", None, 0.1)),
        (("Limberg II", 480.0, 0.0), ("Limberg 3", 480.0, 0.15)),
        (("Vrla 1", None, 0.0), ("Vrla 2", None, 0.1)),
        (("Kosova A", None, 0.0), ("Kosova B", None, 0.1)),
        (("Primjer VI", None, 0.0), ("Primjer VII", None, 0.1)),
        # one name, two sizes: two plants of one site
        (("Meduno", 9.0, 0.0), ("Meduno", 30.0, 0.05)),
        (("Meduno", 9.0, 0.0), ("Meduno", 9.0, 0.5)),
        # nothing distinctive in the name says nothing
        (("HE", 9.0, 0.0), ("HE", 9.0, 0.01)),
    ],
)
def test_neighbours_stay_two_plants(
    first: tuple[str, float | None, float], second: tuple[str, float | None, float]
) -> None:
    plants = {
        f"osm:way/{i}": osm(f"osm:way/{i}", 16.0 + km * KM, 45.5, name=name, mw=mw)
        for i, (name, mw, km) in enumerate((first, second))
    }
    assert merge_doubles(plants) == [] and len(plants) == 2


def test_parts_of_a_solar_farm_are_not_doubles() -> None:
    plants = {
        p.id: p
        for p in (
            osm("osm:way/1", 16.0, 45.5, name="Zlatoličje", tech=Technology.SOLAR),
            osm("osm:way/2", 16.0, 45.5, name="Zlatoličje", tech=Technology.SOLAR, mw=2.5),
        )
    }
    assert merge_doubles(plants) == []


def test_doubles_named_by_hand_and_a_pair_that_no_longer_applies() -> None:
    plants = {p.id: p for p in (osm("osm:relation/1", 16.0, 45.5, name="Rama podzemna centrala"),
                                osm("osm:way/2", 16.0, 45.5, name="Rama hala", mw=160.0))}  # fmt: skip
    rows, unused = merge_same(plants, [("osm:relation/1", "osm:way/2"), ("osm:way/8", "osm:way/9")])
    assert plants.keys() == {"osm:relation/1"} and plants["osm:relation/1"].capacity_mw == 160.0
    assert len(rows) == 1 and unused == [{"kind": "same", "keep": "osm:way/8", "double": "osm:way/9"}]


def test_a_matched_plant_at_the_border_keeps_the_country_gem_names(index: CountryIndex) -> None:
    # HE Trebinje I: Bosnian, just inside Montenegro on the generalised border
    near = osm("osm:way/1", 15.005, 45.5, name="Mokrice")
    far = osm("osm:way/2", 15.03, 45.6, name="Dubrovnik")
    gems = [gem(1, 15.005, 45.5, name="Mokrice", country="SI"),
            gem(2, 15.03, 45.6, name="Dubrovnik", country="SI")]  # fmt: skip
    plants = conflate({p.id: p for p in (near, far)}, gems, index=index, scope=SCOPE, retrieved_at=NOW).plants
    assert plants["osm:way/1"].country == "SI" and plants["osm:way/2"].country == "HR"


def test_an_expansion_belongs_to_the_nearest_site_of_its_location(index: CountryIndex) -> None:
    a = gem(1, 16.0, 45.5, name="Kostolac")
    b = replace(gem(1, 16.2, 45.5, name="Kostolac"), site="G3")
    new = gem(1, 16.19, 45.5, name="Kostolac", status=Status.PLANNED)
    result = conflate({}, [a, b, new], index=index, scope=SCOPE, retrieved_at=NOW)
    assert result.plants[f"gem:{new.key}"].expansion_of == f"gem:{b.key}" == "gem:L100000000001-G3:operating"


def test_a_site_of_a_location_is_named_by_its_units(index: CountryIndex) -> None:
    site = replace(
        gem(1, 16.0, 45.5, name="Zadar wind farm", tech=Technology.WIND), site="G2", site_units="3"
    )
    [plant] = conflate({}, [site], index=index, scope=SCOPE, retrieved_at=NOW).plants.values()
    assert plant.name == "Zadar wind farm (3)" and plant.name_hr == "Vjetroelektrana Zadar (3)"


def test_a_plant_shut_for_good_leaves_the_map(index: CountryIndex) -> None:
    # Korneuburg: tagged as running, mothballed in GEM, which the map does not show either
    plants = {p.id: p for p in (osm("osm:way/1", 16.0, 45.5, name="Korneuburg", tech=Technology.GAS, mw=455),
                                osm("osm:way/2", 16.1, 45.5, name="Theiß", tech=Technology.GAS))}  # fmt: skip
    source = "https://example.org/closed"
    overrides = Overrides(closed=frozenset({("osm:way/1", source), ("osm:way/9", source)}))
    result = conflate(plants, [], index=index, scope=SCOPE, retrieved_at=NOW, overrides=overrides)
    assert list(result.plants) == ["osm:way/2"] and result.stats["closed"] == 1
    # gone from OpenStreetMap: the entry can be deleted
    assert result.unused_overrides == [{"kind": "closed", "osm": "osm:way/9"}]


def test_a_plant_both_sources_have_as_running_needs_an_entry_for_each(index: CountryIndex) -> None:
    # Velika 1 stands still since 2023: without the GEM entry its GEM record would come back on its own
    plants = {"osm:way/1": osm("osm:way/1", 16.0, 45.5, name="Velika 1", tech=Technology.GEOTHERMAL, mw=17.5)}
    record = gem(1, 16.0, 45.5, name="Velika 1 geothermal power plant", tech=Technology.GEOTHERMAL)
    running = gem(2, 16.5, 45.5, name="Drugi", tech=Technology.GEOTHERMAL)
    source = "https://example.org/closed"

    gems = [record, running]
    half = Overrides(closed=frozenset({("osm:way/1", source)}))
    result = conflate(plants, gems, index=index, scope=SCOPE, retrieved_at=NOW, overrides=half)
    assert set(result.plants) == {f"gem:{record.key}", f"gem:{running.key}"}

    both = replace(half, closed_gem=frozenset({(record.key, source), ("L9:operating", source)}))
    result = conflate(plants, gems, index=index, scope=SCOPE, retrieved_at=NOW, overrides=both)
    assert set(result.plants) == {f"gem:{running.key}"}
    assert result.stats["closed_gem"] == 1
    assert result.unused_overrides == [{"kind": "closed", "gem": "L9:operating"}]


def test_a_capacity_known_from_the_owner_replaces_the_one_of_the_sources(
    index: CountryIndex, tmp_path: Path
) -> None:
    # Doblar: GEM's record is both plants, 70 MW, and OpenStreetMap has the second one apart
    plants = {p.id: p for p in (osm("osm:way/1", 16.0, 45.5, name="HE Doblar 1", mw=30),
                                osm("osm:way/2", 16.002, 45.5, name="HE Doblar 2", mw=40))}  # fmt: skip
    both = gem(1, 16.0, 45.5, name="Doblar", mw=70)
    path = tmp_path / "overrides.yaml"
    path.write_text(
        f"force:\n  - {{osm: osm:way/1, gem: '{both.key}'}}\n"
        "capacity:\n"
        "  - {plant: osm:way/1, mw: 30, year: 1939, source: https://example.org/doblar}\n"
        "  - {plant: osm:way/2, mw: 40, source: https://example.org/doblar}\n"
        "  - {plant: osm:way/9, mw: 5, source: https://example.org/gone}\n"
    )
    overrides = Overrides.load(path)
    result = conflate(plants, [both], index=index, scope=SCOPE, retrieved_at=NOW, overrides=overrides)
    first = result.plants["osm:way/1"]
    assert (first.capacity_mw, first.commissioning_year) == (30, 1939)
    # still the same matched plant, and the report keeps what was there before
    assert [p.source for p in first.provenance] == ["openstreetmap", "gem"]
    row = result.report({})["capacityCorrected"]
    assert [(r["plant"], r["fromMw"], r["toMw"], r["source"]) for r in row] == [
        ("osm:way/1", 70, 30, "https://example.org/doblar")
    ]
    # already right, and gone from the map: both entries can be deleted
    assert result.unused_overrides == [
        {"kind": "capacity", "plant": "osm:way/2"},
        {"kind": "capacity", "plant": "osm:way/9"},
    ]


def test_a_technology_known_from_elsewhere_replaces_the_one_of_gem(
    index: CountryIndex, tmp_path: Path
) -> None:
    plants = {p.id: p for p in (osm("osm:way/1", 16.0, 45.5, name="HE Perućica", mw=307),
                                osm("osm:way/2", 16.3, 45.5, name="HE Piva", mw=342))}  # fmt: skip
    pumped = gem(1, 16.0, 45.5, name="Perućica", tech=Technology.PUMPED_STORAGE, mw=307)
    path = tmp_path / "overrides.yaml"
    path.write_text(
        "capacity:\n"
        "  - {plant: osm:way/1, technology: hydro, source: https://example.org/perucica}\n"
        "  - {plant: osm:way/2, technology: hydro, source: https://example.org/piva}\n"
    )
    overrides = Overrides.load(path)
    result = conflate(plants, [pumped], index=index, scope=SCOPE, retrieved_at=NOW, overrides=overrides)
    plant = result.plants["osm:way/1"]
    assert (plant.technology, plant.capacity_mw) == (Technology.HYDRO, 307)
    row = result.report({})["capacityCorrected"][0]
    assert (row["fromTechnology"], row["toTechnology"], row["toMw"]) == ("pumped_storage", "hydro", 307)
    assert result.unused_overrides == [{"kind": "capacity", "plant": "osm:way/2"}]


def test_a_plant_that_runs_while_gem_still_has_it_under_construction(
    index: CountryIndex, tmp_path: Path
) -> None:
    boraja = gem(1, 16.0, 45.5, name="Boraja", tech=Technology.WIND, mw=45.0, status=Status.CONSTRUCTION)
    path = tmp_path / "overrides.yaml"
    path.write_text(
        "capacity:\n"
        f"  - {{plant: 'gem:{boraja.key}', status: operating, year: 2026, source: https://example.org/b}}\n"
    )
    overrides = Overrides.load(path)
    result = conflate({}, [boraja], index=index, scope=SCOPE, retrieved_at=NOW, overrides=overrides)
    plant = result.plants[f"gem:{boraja.key}"]
    assert (plant.status, plant.commissioning_year, plant.capacity_mw) == (Status.OPERATING, 2026, 45)
    row = result.report({})["capacityCorrected"][0]
    assert (row["fromStatus"], row["toStatus"]) == ("construction", "operating")
    # once GEM has it running, its record has another id: the entry can be deleted
    running = gem(1, 16.0, 45.5, name="Boraja", tech=Technology.WIND, mw=45.0)
    later = conflate({}, [running], index=index, scope=SCOPE, retrieved_at=NOW, overrides=overrides)
    assert later.unused_overrides == [{"kind": "capacity", "plant": f"gem:{boraja.key}"}]


def test_a_farm_placed_in_its_region_gets_its_own_place(index: CountryIndex, tmp_path: Path) -> None:
    farm = replace(gem(1, 16.0, 45.5, name="Zadar 2P", tech=Technology.WIND, mw=111.0), approximate=True)
    key = f"gem:{farm.key}"
    path = tmp_path / "overrides.yaml"
    entry = f"plant: '{key}', source: https://example.org/z"
    path.write_text(f"capacity:\n  - {{{entry}, mw: 125, location: [16.2, 45.6], osm: osm:node/5}}\n")
    overrides = Overrides.load(path)
    result = conflate({}, [farm], index=index, scope=SCOPE, retrieved_at=NOW, overrides=overrides)
    # the id, and with it the address of the plant's page, stays; the place is OpenStreetMap's
    plant = result.plants[key]
    assert (plant.location, plant.location_accuracy) == ((16.2, 45.6), LocationAccuracy.EXACT)
    assert plant.capacity_mw == 125
    assert [(p.source, p.license) for p in plant.provenance][1:] == [("openstreetmap", "ODbL-1.0")]
    assert result.unused_overrides == []
    # once GEM has the place and the capacity right, the entry can be deleted
    moved = gem(1, 16.2, 45.6, name="Zadar 2P", tech=Technology.WIND, mw=125.0)
    later = conflate({}, [moved], index=index, scope=SCOPE, retrieved_at=NOW, overrides=overrides)
    assert later.unused_overrides == [{"kind": "capacity", "plant": key}]
    # half a place, whole numbers or a place from nowhere
    for wrong in (
        "location: [16.2], osm: osm:node/5",
        "location: [16, 45], osm: osm:node/5",
        "location: [16.2, 95.6], osm: osm:node/5",
        "location: [16.2, 45.6]",
        "mw: 125, osm: osm:node/5",
    ):
        path.write_text(f"capacity:\n  - {{{entry}, {wrong}}}\n")
        with pytest.raises(OverridesError, match="'location'"):
            Overrides.load(path)


def test_a_year_that_was_overtaken_is_dropped(index: CountryIndex, tmp_path: Path) -> None:
    floating = gem(1, 16.0, 45.5, tech=Technology.SOLAR, status=Status.PLANNED)
    floating = replace(floating, commissioning_year=2026)
    path = tmp_path / "overrides.yaml"
    path.write_text(
        f"capacity:\n  - {{plant: 'gem:{floating.key}', year: null, source: https://example.org/f}}\n"
    )
    overrides = Overrides.load(path)
    result = conflate({}, [floating], index=index, scope=SCOPE, retrieved_at=NOW, overrides=overrides)
    [plant] = result.plants.values()
    assert (plant.commissioning_year, plant.status) == (None, Status.PLANNED)
    assert plant.capacity_mw == floating.capacity_mw
    # once GEM has no year either, the entry can be deleted
    result = conflate(
        {},
        [replace(floating, commissioning_year=None)],
        index=index,
        scope=SCOPE,
        retrieved_at=NOW,
        overrides=overrides,
    )
    assert result.unused_overrides == [{"kind": "capacity", "plant": f"gem:{floating.key}"}]
    # a year alone does not say what else was wrong
    path.write_text("capacity:\n  - {plant: 'gem:x', year: 2027, source: https://example.org/f}\n")
    with pytest.raises(OverridesError, match="year: null"):
        Overrides.load(path)


def test_a_plant_named_after_its_county_gets_its_own_name(index: CountryIndex, tmp_path: Path) -> None:
    county = gem(
        1, 16.0, 45.5, name="Osijek-Baranja County solar project III", tech=Technology.SOLAR, mw=11.1
    )
    key = f"gem:{county.key}"
    path = tmp_path / "overrides.yaml"
    entry = f"capacity:\n  - {{plant: '{key}', name: SE Primjer, source: https://example.org/p}}\n"
    path.write_text(entry)
    overrides = Overrides.load(path)
    result = conflate({}, [county], index=index, scope=SCOPE, retrieved_at=NOW, overrides=overrides)
    # the id, and with it the address of the plant's page, stays
    plant = result.plants[key]
    assert (plant.name, plant.capacity_mw, plant.id) == ("SE Primjer", 11.1, key)
    row = result.report({})["capacityCorrected"][0]
    assert (row["name"], row["toName"]) == (county.name, "SE Primjer")
    # once GEM has the name too, the entry can be deleted
    named = replace(county, name="SE Primjer")
    result = conflate({}, [named], index=index, scope=SCOPE, retrieved_at=NOW, overrides=overrides)
    assert result.unused_overrides == [{"kind": "capacity", "plant": key}]
    for wrong in ("' '", "7"):
        path.write_text(entry.replace("SE Primjer", wrong))
        with pytest.raises(OverridesError, match="'name'"):
            Overrides.load(path)


def test_a_planned_project_that_will_not_be_built_is_left_out(index: CountryIndex, tmp_path: Path) -> None:
    refused = gem(1, 16.0, 45.5, tech=Technology.SOLAR, status=Status.PLANNED)
    path = tmp_path / "overrides.yaml"
    path.write_text(f"closed:\n  - {{gem: '{refused.key}', source: https://example.org/refused}}\n")
    result = conflate(
        {}, [refused], index=index, scope=SCOPE, retrieved_at=NOW, overrides=Overrides.load(path)
    )
    assert result.plants == {}
    assert result.unused_overrides == []


def test_a_plant_being_built_while_gem_still_has_it_planned(index: CountryIndex, tmp_path: Path) -> None:
    promina = replace(
        gem(1, 16.0, 45.5, tech=Technology.SOLAR, status=Status.PLANNED), planned_phase=PlannedPhase.ANNOUNCED
    )
    path = tmp_path / "overrides.yaml"
    line = "capacity:\n  - {{plant: 'gem:{}', status: {}, source: 'https://example.org/'}}\n"
    path.write_text(line.format(promina.key, "construction"))
    result = conflate(
        {}, [promina], index=index, scope=SCOPE, retrieved_at=NOW, overrides=Overrides.load(path)
    )
    [plant] = result.plants.values()
    assert (plant.status, plant.planned_phase) == (Status.CONSTRUCTION, None)
    path.write_text(line.format(promina.key, "planned"))
    with pytest.raises(OverridesError, match="operating or construction"):
        Overrides.load(path)


def test_a_plant_says_when_its_place_is_approximate(index: CountryIndex) -> None:
    vague, known = gem(1, 16.0, 45.5, name="A", approximate=True), gem(2, 16.3, 45.5, name="B")
    # matched: the place is OpenStreetMap's, so it is known
    matched = gem(3, 16.6, 45.5, name="Sred", approximate=True)
    plants = {"osm:way/1": osm("osm:way/1", 16.6, 45.5, name="HE Sred", mw=100.0)}
    result = conflate(plants, [vague, known, matched], index=index, scope=SCOPE, retrieved_at=NOW)
    told = {id_: p.to_feature()["properties"]["locationAccuracy"] for id_, p in result.plants.items()}
    assert told == {f"gem:{vague.key}": "approximate", f"gem:{known.key}": "exact", "osm:way/1": "exact"}


def test_two_gem_records_of_one_plant_named_by_hand(index: CountryIndex) -> None:
    # Ururi, listed again as "Andromeda Wind", the company that runs it
    ururi = gem(1, 16.0, 45.5, name="Ururi", tech=Technology.WIND, mw=26.0)
    company = gem(2, 16.0 + 1.7 * KM, 45.5, name="Andromeda Wind", tech=Technology.WIND, mw=26.0)
    planned = gem(
        2, 16.0 + 1.7 * KM, 45.5, name="Andromeda Wind", tech=Technology.WIND, status=Status.PLANNED
    )
    pair = (f"gem:{ururi.key}", f"gem:{company.key}")
    result = conflate({}, [ururi, company, planned], index=index, scope=SCOPE, retrieved_at=NOW,
                      overrides=Overrides(same=frozenset({pair})))  # fmt: skip
    assert result.plants.keys() == {pair[0], f"gem:{planned.key}"} and not result.unused_overrides
    # both sources stay, so the old page is sent on; the planned part follows the record that stayed
    assert {p.source_id for p in result.plants[pair[0]].provenance} == {ururi.key, company.key}
    assert result.plants[f"gem:{planned.key}"].expansion_of == pair[0]


def test_an_openstreetmap_plant_with_its_gem_record_is_never_the_double() -> None:
    plants = {p.id: p for p in (osm("osm:way/1", 16.0, 45.5), osm("osm:way/2", 16.0, 45.5))}
    gem_source = plants["osm:way/2"].provenance[0].model_copy(update={"source": "gem"})
    plants["osm:way/2"] = plants["osm:way/2"].model_copy(update={"provenance": (gem_source,)})
    assert merge_same(plants, [("osm:way/1", "osm:way/2")]) == (
        [],
        [{"kind": "same", "keep": "osm:way/1", "double": "osm:way/2"}],
    )


def test_a_wind_farm_at_sea_that_gem_has_too(index: CountryIndex, tmp_path: Path) -> None:
    def farm(mw: float) -> PowerPlant:
        at_sea = osm(
            "osm:way/9", 16.2, 45.5, name="Rimini", tech=Technology.WIND, mw=mw, status=Status.PLANNED
        )
        return at_sea.model_copy(update={"id": "emodnet:windfarms/rimini"})

    rimini = gem(1, 16.0, 45.5, name="Rimini Offshore", tech=Technology.WIND, mw=330, status=Status.PLANNED)
    key, pair = f"gem:{rimini.key}", ("emodnet:windfarms/rimini", rimini.key)
    path = tmp_path / "overrides.yaml"
    path.write_text(
        f"same:\n  - {{keep: 'emodnet:windfarms/rimini', double: '{key}'}}\n"
        "  - {keep: 'osm:way/1', double: 'osm:way/2'}\n"
        f"never:\n  - {{osm: 'emodnet:windfarms/bari', gem: '{rimini.key}'}}\n"
    )
    overrides = Overrides.load(path)
    # EMODnet comes after the matching, which must not call the decisions about it unused
    result = conflate({}, [rimini], index=index, scope=SCOPE, retrieved_at=NOW, overrides=overrides)
    assert result.unused_overrides == [{"kind": "same", "keep": "osm:way/1", "double": "osm:way/2"}]
    plants = {**result.plants, "emodnet:windfarms/rimini": farm(320)}
    # listed until someone decides
    assert [(r["osm"], r["gem"]) for r in suspected_doubles(plants)] == [pair]
    assert suspected_doubles(plants, frozenset({pair})) == []
    rows, unused = merge_same(plants, overrides.same_at_sea)
    assert [(row["kept"], row["double"]) for row in rows] == [
        ("emodnet:windfarms/rimini", key)
    ] and not unused
    [kept] = plants.values()
    assert (kept.name, kept.capacity_mw, kept.location) == ("Rimini", 320, (16.2, 45.5))
    assert [p.source_id for p in kept.provenance][1] == rimini.key
    assert suspected_doubles(plants) == []


def test_plants_in_the_middle_of_the_country_stay_off_the_map(index: CountryIndex) -> None:
    lost, placed = gem(1, 16.0, 45.5, name="Alcantara"), gem(2, 16.0001, 45.5, name="Sred")
    result = conflate({}, [lost, placed], index=index, scope=SCOPE, retrieved_at=NOW,
                      overrides=Overrides(nowhere=frozenset({(45.5, 16.0), (44.0, 17.0)})))  # fmt: skip
    assert result.plants.keys() == {f"gem:{placed.key}"} and result.stats["gem_position_unknown"] == 1
    assert [row["gem"] for row in result.report({})["gemMisplaced"]] == [lost.key]
    assert result.unused_overrides == [{"kind": "nowhere", "point": "44.0, 17.0"}]


def gem_record(n: int, lon: float, mw: float | None, **kwargs: Any) -> PowerPlant:
    plant = osm("osm:way/9", lon, 45.5, name="Lucca Paper Mill", mw=mw, **kwargs)
    source = plant.provenance[0].model_copy(update={"source": "gem", "source_id": f"L{n}:operating"})
    return plant.model_copy(update={"id": f"gem:L{n}:operating", "provenance": (source,)})


def suspects(*plants: PowerPlant, never: frozenset[tuple[str, str]] = frozenset()) -> list[tuple[str, str]]:
    return [(row["osm"], row["gem"]) for row in suspected_doubles({p.id: p for p in plants}, never)]


def test_two_records_on_one_spot_are_suspected_whatever_their_names_and_capacities() -> None:
    coal, lignite, gas = Technology.COAL, Technology.LIGNITE, Technology.GAS
    small = osm("osm:way/1", 16.0, 45.5, name="Porcari", tech=gas, mw=100)
    large = osm("osm:way/2", 17.0, 45.5, name="Deledda", tech=coal, mw=432)
    rows = suspected_doubles(
        {p.id: p for p in (small, gem_record(1, 16.0 + 0.4 * KM, 150, tech=gas), large,
                           gem_record(2, 17.0, 590, tech=lignite))}
    )  # fmt: skip
    # the one counted twice for more comes first
    assert [(row["osm"], row["gem"]) for row in rows] == [
        ("osm:way/2", "L2:operating"),
        ("osm:way/1", "L1:operating"),
    ]
    assert rows[1] == {
        "osm": "osm:way/1", "osmName": "Porcari", "osmMw": 100, "gem": "L1:operating",
        "gemName": "Lucca Paper Mill", "gemMw": 150, "country": "HR", "technology": "gas",
        "distanceKm": pytest.approx(0.4, abs=0.01),
    }  # fmt: skip


def test_what_is_not_a_suspected_double() -> None:
    plant = osm("osm:way/1", 16.0, 45.5, mw=100)
    record = gem_record(1, 16.0, 150)
    assert suspects(plant, record) == [("osm:way/1", "L1:operating")]
    assert suspects(plant, record, never=frozenset({("osm:way/1", "L1:operating")})) == []
    assert suspects(plant, gem_record(1, 16.0 + 0.6 * KM, 150)) == []
    assert suspects(plant, gem_record(1, 16.0, 150, tech=Technology.GAS)) == []
    assert suspects(plant, gem_record(1, 16.0, 150, status=Status.PLANNED)) == []
    assert (
        suspects(plant, record.model_copy(update={"location_accuracy": LocationAccuracy.APPROXIMATE})) == []
    )
    # already joined with its GEM plant
    joined = plant.model_copy(update={"provenance": (*plant.provenance, *record.provenance)})
    assert suspects(joined, record) == []
    # two of OpenStreetMap, or two of GEM
    assert suspects(plant, osm("osm:way/2", 16.0, 45.5, mw=100)) == []
    assert suspects(record, gem_record(2, 16.0, 150)) == []


def test_a_plant_that_gem_has_far_away_is_suspected_by_its_name() -> None:
    def far(n: int, name: str, mw: float | None, lon: float = 17.0, **kwargs: Any) -> PowerPlant:
        return gem_record(n, lon, mw, **kwargs).model_copy(update={"name": name})

    # St. Pantaleon, 124 km from the plant
    plant = osm("osm:way/1", 16.0, 45.5, name="Wasserkraftwerk St. Pantaleon-Erla", mw=51)
    record = far(1, "St. Pantaleon hydroelectric plant", 52)
    pair = [("osm:way/1", "L1:operating")]
    assert suspects(plant, record) == pair
    # the place GEM calls approximate says nothing against it
    vague = {"location_accuracy": LocationAccuracy.APPROXIMATE}
    assert suspects(plant, record.model_copy(update=vague)) == pair
    assert suspects(plant, record.model_copy(update={**vague, "location": plant.location})) == pair
    assert suspects(plant, record, never=frozenset(pair)) == []
    assert suspects(plant, record.model_copy(update={"country": "SI"})) == []
    assert suspects(plant, far(1, "St. Pantaleon", 52, status=Status.PLANNED)) == []
    assert suspects(plant, far(1, "St. Pantaleon", 52, tech=Technology.GAS)) == []
    assert suspects(plant, far(1, "St. Pantaleon II", 52)) == []
    assert suspects(plant, far(1, "St.", 52)) == []
    # a fifth of the larger at most
    assert suspects(plant, far(1, "St. Pantaleon", 63.75)) == pair
    assert suspects(plant, far(1, "St. Pantaleon", 64)) == []
    # no capacity to compare: only within 25 km
    unknown = plant.model_copy(update={"capacity_mw": None})
    assert suspects(unknown, far(1, "St. Pantaleon", 52, lon=16.0 + 24 * KM)) == pair
    assert suspects(unknown, far(1, "St. Pantaleon", 52, lon=16.0 + 26 * KM)) == []


def test_only_the_nearest_namesake_is_suspected_and_none_beside_one_on_the_spot() -> None:
    near = osm("osm:way/1", 16.2, 45.5, name="Lucca", mw=100)
    farther = osm("osm:way/2", 15.0, 45.5, name="Lucca", mw=100)
    record = gem_record(1, 16.0, 100)
    record = record.model_copy(update={"name": "Lucca"})
    assert suspects(farther, near, record) == [("osm:way/1", "L1:operating")]
    on_the_spot = osm("osm:way/3", 16.0, 45.5, name="Porcari", mw=100)
    assert suspects(farther, near, on_the_spot, record) == [("osm:way/3", "L1:operating")]


@pytest.mark.parametrize(
    ("tech", "mw", "listed"),
    [
        (Technology.HYDRO, 5.0, True),
        (Technology.HYDRO, 4.9, False),
        (Technology.SOLAR, 10.0, True),
        (Technology.SOLAR, 9.9, False),
        (Technology.WIND, 9.9, False),
    ],
)
def test_small_plants_are_not_listed(tech: Technology, mw: float, listed: bool) -> None:
    # the larger of the two counts, and a capacity may be missing
    assert (
        bool(suspects(osm("osm:way/1", 16.0, 45.5, tech=tech), gem_record(1, 16.0, mw, tech=tech))) is listed
    )


SPLIT = """
split:
  - plant: gem:L100000000001:operating
    source: https://example.org/dubrovnik
    osm: osm:way/7
    parts:
      - {id: "gem:L100000000001:operating", name: HE Dubrovnik A, country: HR, mw: 126, lon: 16.0, lat: 45.5}
      - {id: "gem:L100000000001-G100000000009:operating", name: HE Dubrovnik B, country: BA, mw: 126,
         lon: 16.001, lat: 45.501}
"""


def test_a_plant_of_two_countries_is_a_record_for_each(index: CountryIndex, tmp_path: Path) -> None:
    path = tmp_path / "overrides.yaml"
    path.write_text(SPLIT)
    overrides = Overrides.load(path)
    whole = gem(1, 16.0, 45.5, name="Dubrovnik hydroelectric plant", mw=252)
    result = conflate({}, [whole], index=index, scope=SCOPE, retrieved_at=NOW, overrides=overrides)
    a = result.plants["gem:L100000000001:operating"]
    b = result.plants["gem:L100000000001-G100000000009:operating"]
    assert [(p.name, p.country, p.capacity_mw, p.location) for p in (a, b)] == [
        ("HE Dubrovnik A", "HR", 126, (16.0, 45.5)),
        ("HE Dubrovnik B", "BA", 126, (16.001, 45.501)),
    ]
    assert len(result.plants) == 2
    assert b.commissioning_year == whole.commissioning_year
    # the page of each is found by its own source id, and the position names its source
    assert [(s.source, s.source_id) for s in b.provenance] == [
        ("gem", "L100000000001-G100000000009:operating"),
        ("openstreetmap", "way/7"),
    ]
    (row,) = result.report({})["split"]
    assert (row["fromMw"], [part["mw"] for part in row["parts"]]) == (252, [126, 126])
    assert result.unused_overrides == []


def test_a_split_plant_is_found_when_openstreetmap_has_it_too(index: CountryIndex, tmp_path: Path) -> None:
    path = tmp_path / "overrides.yaml"
    path.write_text(SPLIT)
    mapped = osm("osm:relation/8", 16.0, 45.5, name="Hidroelektrana Dubrovnik", mw=252)
    whole = gem(1, 16.0, 45.5, name="Dubrovnik hydroelectric plant", mw=252)
    second = gem(1, 16.0, 45.52, name="Dubrovnik hydroelectric plant", mw=300, status=Status.PLANNED)
    result = conflate(
        {mapped.id: mapped},
        [whole, second],
        index=index,
        scope=SCOPE,
        retrieved_at=NOW,
        overrides=Overrides.load(path),
    )
    assert [(c.osm_id, c.gem_key) for c in result.matched] == [("osm:relation/8", "L100000000001:operating")]
    a_id, b_id = "gem:L100000000001:operating", "gem:L100000000001-G100000000009:operating"
    planned = "gem:L100000000001:planned"
    # the record they were matched into is gone, and the plant is not counted twice
    assert set(result.plants) == {a_id, b_id, planned}
    assert [(p.country, p.capacity_mw) for p in (result.plants[a_id], result.plants[b_id])] == [
        ("HR", 126),
        ("BA", 126),
    ]
    assert result.plants[planned].expansion_of == a_id
    # a page of the matched record is sent on to the first part (web moved.ts), so only that one names it
    assert [[(s.source, s.source_id) for s in result.plants[i].provenance] for i in (a_id, b_id)] == [
        [("gem", a_id[4:]), ("openstreetmap", "relation/8"), ("openstreetmap", "way/7")],
        [("gem", b_id[4:]), ("openstreetmap", "way/7")],
    ]
    (row,) = result.report({})["split"]
    assert (row["plant"], row["record"]) == (a_id, "osm:relation/8")
    assert result.unused_overrides == []


def test_a_split_names_the_building_once(index: CountryIndex, tmp_path: Path) -> None:
    path = tmp_path / "overrides.yaml"
    path.write_text(SPLIT)
    building = osm("osm:way/7", 16.0, 45.5, name="Hidroelektrana Dubrovnik", mw=252)
    whole = gem(1, 16.0, 45.5, name="Dubrovnik hydroelectric plant", mw=252)
    result = conflate(
        {building.id: building},
        [whole],
        index=index,
        scope=SCOPE,
        retrieved_at=NOW,
        overrides=Overrides.load(path),
    )
    assert len(result.plants) == 2
    for plant in result.plants.values():
        assert [s.source_id for s in plant.provenance if s.source == "openstreetmap"] == ["way/7"]


def test_a_split_of_a_plant_that_is_gone_is_unused(index: CountryIndex, tmp_path: Path) -> None:
    path = tmp_path / "overrides.yaml"
    path.write_text(SPLIT)
    result = conflate({}, [], index=index, scope=SCOPE, retrieved_at=NOW, overrides=Overrides.load(path))
    assert result.plants == {}
    assert result.unused_overrides == [{"kind": "split", "plant": "gem:L100000000001:operating"}]


@pytest.mark.parametrize(
    ("old", "new"),
    [
        ("https://", "http://"),
        ("osm: osm:way/7", "osm: way/7"),
        ("mw: 126, lon: 16.0,", "mw: 0, lon: 16.0,"),
        ("-G100000000009", ""),  # two parts with one id
        ("country: BA, ", ""),
        ("- plant: gem:L100000000001:operating", "- plant: gem:L100000000002:operating"),
    ],
)
def test_a_split_that_is_not_complete_is_refused(tmp_path: Path, old: str, new: str) -> None:
    assert old in SPLIT
    path = tmp_path / "overrides.yaml"
    path.write_text(SPLIT.replace(old, new))
    with pytest.raises(OverridesError, match="split"):
        Overrides.load(path)


def test_the_phase_gem_tells_reaches_the_map(index: CountryIndex) -> None:
    def announced(n: int, lon: float, status: Status = Status.PLANNED) -> GemPlant:
        plant = gem(n, lon, 45.5, name=f"Vjetar {n}", tech=Technology.WIND, status=status)
        return replace(plant, planned_phase=PlannedPhase.ANNOUNCED if status is Status.PLANNED else None)

    mapped = osm("osm:way/1", 16.0, 45.5, name="Vjetar 1", tech=Technology.WIND, status=Status.PLANNED)
    alone = osm("osm:way/2", 16.9, 45.5, name="Bura", tech=Technology.WIND, status=Status.PLANNED)
    plants = {mapped.id: mapped, alone.id: alone}
    gems = [announced(1, 16.0), announced(2, 16.4), announced(3, 16.6, Status.OPERATING)]
    result = conflate(plants, gems, index=index, scope=SCOPE, retrieved_at=NOW)
    phases = {plant.id: plant.planned_phase for plant in result.plants.values()}
    assert phases == {
        "osm:way/1": PlannedPhase.ANNOUNCED,  # joined with GEM's record
        "osm:way/2": None,  # no source tells
        f"gem:{gems[1].key}": PlannedPhase.ANNOUNCED,
        f"gem:{gems[2].key}": None,
    }
    # a double decided by hand brings its phase to the record that stays
    same = {alone.id: result.plants[alone.id], f"gem:{gems[1].key}": result.plants[f"gem:{gems[1].key}"]}
    merge_same(same, [(alone.id, f"gem:{gems[1].key}")])
    assert same[alone.id].planned_phase is PlannedPhase.ANNOUNCED


def test_a_plant_found_to_run_has_no_planning_phase(index: CountryIndex, tmp_path: Path) -> None:
    planned = replace(
        gem(1, 16.0, 45.5, tech=Technology.WIND, status=Status.PLANNED), planned_phase=PlannedPhase.ANNOUNCED
    )
    path = tmp_path / "overrides.yaml"
    path.write_text(
        f"capacity:\n  - {{plant: 'gem:{planned.key}', status: operating, source: 'https://example.org/'}}\n"
    )
    result = conflate(
        {}, [planned], index=index, scope=SCOPE, retrieved_at=NOW, overrides=Overrides.load(path)
    )
    [plant] = result.plants.values()
    assert (plant.status, plant.planned_phase) == (Status.OPERATING, None)


FARM = box(16.0, 45.5, 16.02, 45.51)


def solar(n: int, lon: float = 16.001, lat: float = 45.501, *, name: str = "Pest solar project IV",
          mw: float | None = 5.7, status: Status = Status.OPERATING, operator: str | None = None,
          approximate: bool = False) -> GemPlant:  # fmt: skip
    one = gem(n, lon, lat, name=name, tech=Technology.SOLAR, mw=mw, status=status, approximate=approximate)
    return replace(one, operator=operator)


def on_the_map(index: CountryIndex, *gems: GemPlant, mw: float | None = 3.9,
               overrides: Overrides | None = None) -> dict[str, PowerPlant]:  # fmt: skip
    farm = osm("osm:way/1", 16.015, 45.505, name="Duna Solar Park", tech=Technology.SOLAR, mw=mw)
    return conflate({farm.id: farm}, gems, index=index, scope=SCOPE, retrieved_at=NOW,
                    overrides=overrides, outlines={farm.id: FARM}).plants  # fmt: skip


def test_a_generic_solar_record_inside_a_mapped_farm_is_that_farm(index: CountryIndex) -> None:
    [farm] = on_the_map(index, solar(1)).values()
    assert (farm.id, farm.name, farm.capacity_mw) == ("osm:way/1", "Duna Solar Park", 3.9)
    assert farm.commissioning_year == 1990  # OpenStreetMap had none
    assert [source.source for source in farm.provenance] == ["openstreetmap", "gem"]
    [without] = on_the_map(index, solar(1), mw=None).values()
    assert without.capacity_mw == 5.7


@pytest.mark.parametrize(
    "gems",
    [
        [solar(1, 16.0201)],  # beside the outline
        [solar(1, name="Montalto di Castro (Iberdrola) solar farm")],
        [solar(1, operator="Iberdrola")],
        [solar(1, approximate=True)],
        [solar(1, status=Status.PLANNED)],
        [solar(1), solar(2, 16.002)],  # which of the two would it be
        [solar(1), solar(2, 16.002, name="Gryka solar farm")],
    ],
)
def test_what_may_be_another_farm_stays(index: CountryIndex, gems: list[GemPlant]) -> None:
    assert len(on_the_map(index, *gems)) == 1 + len(gems)


def test_a_farm_that_has_its_gem_record_takes_only_the_same_capacity(index: CountryIndex) -> None:
    first = solar(1, 16.015, 45.505, name="Duna solar farm", mw=2.8)
    assert len(on_the_map(index, first, solar(2, mw=2.8))) == 1
    assert len(on_the_map(index, first, solar(2, mw=5.7))) == 2


def test_never_keeps_a_record_inside_an_outline_apart(index: CountryIndex) -> None:
    pair = ("osm:way/1", solar(1).key)
    assert len(on_the_map(index, solar(1), overrides=Overrides(never=frozenset({pair})))) == 2
