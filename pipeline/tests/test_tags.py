from __future__ import annotations

import pytest

from energymap.osm import tags as t
from energymap.schema import ExtractionKind, Status, Substance, Technology


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("400000", (400.0,)),
        ("400000;220000", (400.0, 220.0)),
        ("220000;400000;220000", (400.0, 220.0)),
        ("110 kV", (110.0,)),
        ("110kV", (110.0,)),
        ("110 000", (110.0,)),
        ("110,000", (110.0,)),
        ("27500", (27.5,)),
        ("400000;foo", (400.0,)),
        ("", ()),
        (None, ()),
        ("medium", ()),
        ("5000000", ()),
    ],
)
def test_parse_voltages(raw: str | None, expected: tuple[float, ...]) -> None:
    assert t.parse_voltages(raw) == expected


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("276 MW", 276.0),
        ("276MW", 276.0),
        ("9,9 MW", 9.9),
        ("1.2 GW", 1200.0),
        ("1,2 GW", 1200.0),
        ("1 200 MW", 1200.0),
        # nothing below one is grouped in thousands: Zlatoličje's 0,777 MW was on the map as 777 MW
        ("0,777 MW", 0.777),
        ("0.777 MW", 0.777),
        ("0,023 MW", 0.023),
        # 1.122 in Croatian and Italian, 1122 in English: a farm of 1.1 MW was on the map as 1122 MW
        ("1,122 MW", None),
        ("1,200,000 W", 1.2),
        ("400 kW", 0.4),
        ("0.5 MWp", 0.5),
        ("1.200 MW", None),
        ("210", None),
        ("yes", None),
        ("", None),
        (None, None),
    ],
)
def test_parse_capacity(raw: str | None, expected: float | None) -> None:
    assert t.parse_capacity_mw(raw) == expected


def test_a_name_that_says_planned() -> None:
    assert t.named_planned("Solar4Kosovo 1 PV - planned")
    assert t.named_planned("Parku Solar 100MW (Planned)")
    assert not t.named_planned("Kraftwerk Plansee") and not t.named_planned(None)
    assert not t.named_planned("Planned Parenthood solar roof")


@pytest.mark.parametrize(
    ("tags", "expected"),
    [
        ({"power": "line"}, t.Lifecycle(t.Kind.LINE, Status.OPERATING)),
        ({"power": "plant"}, t.Lifecycle(t.Kind.PLANT, Status.OPERATING)),
        ({"construction:power": "line"}, t.Lifecycle(t.Kind.LINE, Status.CONSTRUCTION)),
        (
            {"power": "construction", "construction": "substation"},
            t.Lifecycle(t.Kind.SUBSTATION, Status.CONSTRUCTION),
        ),
        ({"proposed:power": "plant"}, t.Lifecycle(t.Kind.PLANT, Status.PLANNED)),
        ({"power": "proposed", "proposed": "cable"}, t.Lifecycle(t.Kind.CABLE, Status.PLANNED)),
        ({"planned:power": "line"}, t.Lifecycle(t.Kind.LINE, Status.PLANNED)),
        ({"disused:power": "line"}, None),
        ({"power": "minor_line"}, t.Lifecycle(t.Kind.MINOR_LINE, Status.OPERATING)),
        ({"proposed:power": "minor_line"}, t.Lifecycle(t.Kind.MINOR_LINE, Status.PLANNED)),
        ({"power": "tower"}, None),
        ({"power": "construction", "construction": "tower"}, None),
        ({}, None),
    ],
)
def test_lifecycle(tags: dict[str, str], expected: t.Lifecycle | None) -> None:
    assert t.lifecycle(tags) == expected


@pytest.mark.parametrize(
    ("tags", "expected"),
    [
        ({"plant:source": "hydro"}, Technology.HYDRO),
        ({"plant:source": "hydro", "plant:method": "water-pumped-storage"}, Technology.PUMPED_STORAGE),
        ({"plant:source": "Solar"}, Technology.SOLAR),
        ({"plant:source": "gas;oil"}, Technology.GAS),
        ({"plant:source": "biogas"}, Technology.BIOMASS),
        ({"plant:source": "wood"}, Technology.BIOMASS),
        ({"plant:source": "biowaste"}, Technology.BIOMASS),
        ({"plant:source": "biomethane"}, Technology.BIOMASS),
        ({"plant:source": "waste"}, Technology.OTHER),
        ({}, Technology.OTHER),
    ],
)
def test_technology(tags: dict[str, str], expected: Technology) -> None:
    assert t.technology(tags) == expected


@pytest.mark.parametrize(
    ("raw", "expected"), [("2", 2), ("2;1", 3), ("0", None), ("two", None), ("", None), (None, None)]
)
def test_parse_circuits(raw: str | None, expected: int | None) -> None:
    assert t.parse_circuits(raw) == expected


@pytest.mark.parametrize(
    ("raw", "expected"), [("1985-05", 1985), ("2027", 2027), ("~1960", None), ("1700", None), (None, None)]
)
def test_parse_year(raw: str | None, expected: int | None) -> None:
    assert t.parse_year(raw) == expected


TRANSMISSION = t.Role.TRANSMISSION
DISTRIBUTION = t.Role.DISTRIBUTION


@pytest.mark.parametrize(
    ("kind", "tags", "voltages", "expected"),
    [
        (t.Kind.LINE, {}, (400.0,), TRANSMISSION),
        (t.Kind.LINE, {}, (60.0,), TRANSMISSION),  # exactly at the threshold
        (t.Kind.LINE, {}, (), TRANSMISSION),  # unknown voltage overhead line: HV by OSM convention
        (t.Kind.LINE, {}, (35.0,), DISTRIBUTION),
        (t.Kind.CABLE, {}, (110.0,), TRANSMISSION),
        (t.Kind.CABLE, {}, (), DISTRIBUTION),  # a bare cable could be anything, so it goes low
        (t.Kind.MINOR_LINE, {}, (20.0,), DISTRIBUTION),
        (t.Kind.MINOR_LINE, {}, (), DISTRIBUTION),
        # a mistagged minor_line stays distribution: power=minor_line says what it is
        (t.Kind.MINOR_LINE, {}, (110.0,), DISTRIBUTION),
        (t.Kind.LINE, {"line": "busbar"}, (110.0,), None),  # substation internals are not lines
        (t.Kind.MINOR_LINE, {"line": "bay"}, (20.0,), None),
    ],
)
def test_line_role(
    kind: t.Kind, tags: dict[str, str], voltages: tuple[float, ...], expected: t.Role | None
) -> None:
    assert t.line_role(kind, tags, voltages) is expected


@pytest.mark.parametrize(
    ("tags", "voltages", "expected"),
    [
        ({}, (110.0, 35.0), TRANSMISSION),  # the highest voltage decides
        ({}, (60.0,), TRANSMISSION),
        ({}, (), TRANSMISSION),  # unmapped voltage: usually a large named station
        ({}, (35.0,), DISTRIBUTION),
        ({"substation": "minor_distribution"}, (), DISTRIBUTION),
        ({"substation": "minor_distribution"}, (110.0,), DISTRIBUTION),
    ],
)
def test_substation_role(tags: dict[str, str], voltages: tuple[float, ...], expected: t.Role) -> None:
    assert t.substation_role(tags, voltages) is expected


def test_text_joins_multi_values() -> None:
    assert t.text({"operator": "HOPS;ELES"}, "operator") == "HOPS; ELES"
    assert t.text({"name": " ", "name:en": "Plant"}, "name", "name:en") == "Plant"
    assert t.text({}, "name") is None


def test_names_and_operators_are_in_latin_letters() -> None:
    assert t.name({"name": "ХЕ Зворник", "name:en": "Zvornik HPP"}) == "HE Zvornik"
    # what a mapper wrote in Latin comes before our own transliteration, unless it is Cyrillic after all
    assert t.name({"name": "ТС Нови Сад 3", "name:sr-Latn": "TS Novi Sad III"}) == "TS Novi Sad III"
    assert t.name({"name": "ТС Нови Сад 3", "name:sr-Latn": "ТС Нови Сад 3"}) == "TS Novi Sad 3"
    # a Latin name is the object's own and stays
    assert t.name({"name": "TS Žerjavinec", "name:sr-Latn": "TS Drugo"}) == "TS Žerjavinec"
    assert t.name({"name:en": "Plant"}) == "Plant" and t.name({}) is None
    assert t.operator({"operator": "Електропривреда Србије"}) == "Elektroprivreda Srbije"
    assert t.operator({"network": "Електропуњачи"}, "network", "brand") == "Elektropunjači"
    assert t.operator({"network": "X"}) is None


@pytest.mark.parametrize(
    ("raw", "expected"), [("4", 4), ("1", 1), ("0", None), ("2;4", None), ("many", None), (None, None)]
)
def test_parse_points(raw: str | None, expected: int | None) -> None:
    assert t.parse_points(raw) == expected


def test_charging_station_is_recognised_with_lifecycle_prefixes() -> None:
    assert t.charging_station({"amenity": "charging_station"}) is Status.OPERATING
    assert t.charging_station({"proposed:amenity": "charging_station"}) is Status.PLANNED
    assert t.charging_station({"amenity": "charging_station", "motorcar": "no", "bicycle": "yes"}) is None
    assert t.charging_station({"amenity": "charging_station", "motorcar": "designated"}) is Status.OPERATING
    assert t.charging_station({"amenity": "parking"}) is None
    assert t.charging_station({}) is None


P, W, M, S, A, Q = ExtractionKind
OP, CO, PL = Status.OPERATING, Status.CONSTRUCTION, Status.PLANNED


@pytest.mark.parametrize(
    ("tags", "expected"),
    [
        ({"man_made": "petroleum_well"}, (W, OP, Substance.OIL_GAS)),
        ({"man_made": "petroleum_well", "substance": "oil"}, (W, OP, Substance.OIL)),
        ({"man_made": "petroleum_well", "resource": "oil;gas"}, (W, OP, Substance.OIL_GAS)),
        ({"man_made": "offshore_platform"}, (P, OP, Substance.OIL_GAS)),
        ({"proposed:man_made": "offshore_platform"}, (P, PL, Substance.OIL_GAS)),
        ({"construction:man_made": "mineshaft"}, (S, CO, Substance.UNKNOWN)),
        ({"landuse": "industrial", "industrial": "mine"}, (M, OP, Substance.UNKNOWN)),
        ({"industrial": "mine", "resource": "brown_coal"}, (M, OP, Substance.LIGNITE)),
        ({"industrial": "mine", "resource": "bauxite"}, (M, OP, Substance.OTHER)),
        ({"industrial": "mine", "landuse": "quarry", "resource": "salt"}, (M, OP, Substance.OTHER)),
        ({"man_made": "mineshaft", "resource": "uranium"}, (S, OP, Substance.URANIUM)),
        ({"man_made": "adit", "resource": "Coal"}, (A, OP, Substance.COAL)),
        ({"landuse": "quarry", "resource": "lignite"}, (Q, OP, Substance.LIGNITE)),
        ({"landuse": "quarry", "resource": "peat"}, (Q, OP, Substance.PEAT)),
        ({"landuse": "quarry", "resource": "limestone"}, None),
        ({"landuse": "quarry"}, None),
        ({"disused:man_made": "mineshaft"}, None),
        ({"abandoned:landuse": "quarry", "resource": "coal"}, None),
        ({"man_made": "water_tower"}, None),
    ],
)
def test_extraction_site(
    tags: dict[str, str], expected: tuple[ExtractionKind, Status, Substance] | None
) -> None:
    found = t.extraction_site(tags)
    assert (found and (found.kind, found.status, found.substance)) == expected


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("Q1234", "Q1234"),
        (" Q1234 ", "Q1234"),
        ("Q12;Q34", "Q12"),
        ("q1234", None),  # Wikidata ids are upper case; anything else is not an id
        ("Q0", None),
        ("https://www.wikidata.org/wiki/Q1234", None),
        ("", None),
    ],
)
def test_wikidata(raw: str, expected: str | None) -> None:
    assert t.wikidata({"wikidata": raw}) == expected
    assert t.wikidata({}) is None


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("hr:HE Zakučac", "hr:HE Zakučac"),
        ("en: Krško Nuclear Power Plant", "en:Krško Nuclear Power Plant"),
        ("sr-latn:TE Nikola Tesla", "sr-latn:TE Nikola Tesla"),
        ("HE Zakučac", None),  # without the language there is no address to link to
        ("hr:", None),
        ("", None),
    ],
)
def test_wikipedia(raw: str, expected: str | None) -> None:
    assert t.wikipedia({"wikipedia": raw}) == expected


def test_every_technology_has_a_plausible_maximum() -> None:
    assert set(t.MAX_PLAUSIBLE_MW) == set(Technology)


@pytest.mark.parametrize(
    ("capacity", "technology", "expected"),
    [
        (21_636.0, Technology.SOLAR, False),  # "Area ex S.A.R.O.M.", Ravenna: kW entered as MW
        (10_935.0, Technology.SOLAR, False),
        (600.0, Technology.SOLAR, True),
        (2_000.0, Technology.SOLAR, True),  # the limit itself is allowed
        (3_200.0, Technology.WIND, True),  # an offshore project in planning
        (2_640.0, Technology.COAL, True),  # Brindisi "Federico II"
        (696.0, Technology.NUCLEAR, True),  # Krško
        (9_000.0, Technology.NUCLEAR, False),
    ],
)
def test_implausible_capacity_is_recognised(capacity: float, technology: Technology, expected: bool) -> None:
    assert t.is_plausible_mw(capacity, technology) is expected


@pytest.mark.parametrize(
    ("tags", "expected"),
    [
        ({"socket:type2:output": "22 kW"}, 22.0),
        ({"socket:type2:output": "22kW", "socket:type2_combo:output": "150 kW"}, 150.0),
        ({"socket:chademo:output": "62.5 kW;50 kW"}, 62.5),
        ({"charging_station:output": "18,86 kW"}, 18.9),
        ({"socket:type2:output": "11000 W"}, 11.0),
        # no unit, a voltage, an absurd figure, an unrelated key: not a power we can state
        ({"socket:type2:output": "50"}, None),
        ({"socket:type2:output": "220V"}, None),
        ({"socket:type2:output": "22000 kW"}, None),
        ({"socket:type2": "2", "capacity": "4"}, None),
        ({}, None),
    ],
)
def test_parse_output_kw(tags: dict[str, str], expected: float | None) -> None:
    assert t.parse_output_kw(tags) == expected


@pytest.mark.parametrize(
    ("tags", "expected"),
    [
        ({"socket:type2": "2", "socket:type2_combo": "1"}, [("ccs", 1), ("type2", 2)]),
        # a socket and a cable are two places to charge; one unreadable count leaves the sum unknown
        ({"socket:type2": "2", "socket:type2_cable": "1"}, [("type2", 3)]),
        ({"socket:type2": "2", "socket:type2_cable": "yes"}, [("type2", None)]),
        # the same plugs under two names
        ({"socket:type2_combo": "8", "socket:tesla_supercharger_ccs": "8"}, [("ccs", 8)]),
        ({"socket:chademo": "1;1", "socket:type2": "220V"}, [("chademo", None), ("type2", None)]),
        ({"socket:schuko": "1", "socket:bosch_3pin": "4"}, [("household", 1), ("other", 4)]),
        ({"socket:type2": "no", "socket:type1": "0", "socket:type2:output": "22 kW"}, []),
        ({}, []),
    ],
)
def test_sockets(tags: dict[str, str], expected: list[tuple[str, int | None]]) -> None:
    assert [(s.kind.value, s.count) for s in t.sockets(tags)] == expected


@pytest.mark.parametrize(
    ("tags", "expected"),
    [
        ({"socket:type2_combo:output": "50 kW"}, True),
        ({"charging_station:output": "150 kW"}, True),
        ({"socket:type2:output": "43 kW"}, False),
        # no power stated: a direct-current plug
        ({"socket:chademo": "1"}, True),
        ({"socket:type2_combo": "1", "socket:type2:output": "22 kW"}, True),
        ({"socket:type2_combo": "no", "socket:type2": "2"}, False),
        # a stated power wins over the plug
        ({"socket:type2_combo": "1", "socket:type2_combo:output": "25 kW"}, False),
        ({"socket:type2_combo": "1", "charging_station:output": "25 kW"}, False),
        # nothing we can tell it by
        ({"socket:bosch_3pin": "4"}, None),
        ({"capacity": "2", "socket:type2_combo": "no"}, None),
        ({}, None),
    ],
)
def test_is_fast(tags: dict[str, str], expected: bool | None) -> None:
    assert t.is_fast(tags) is expected


def test_fee_opening_and_access_of_a_charging_station() -> None:
    assert t.fee({"fee": "yes"}) is True and t.fee({"fee": "no"}) is False
    assert t.fee({"fee": "Mo-Fr 08:00-18:00"}) is None and t.fee({}) is None
    assert t.always_open({"opening_hours": "24/7"})
    assert not t.always_open({"opening_hours": "Mo-Su 07:00-22:00"}) and not t.always_open({})
    assert t.restricted_access({"access": "customers"}) == "customers"
    assert t.restricted_access({"access": "no"}) == "private"
    assert t.restricted_access({"access": "yes"}) is None and t.restricted_access({}) is None


def test_pipeline_tags() -> None:
    from energymap.schema import Medium

    assert t.pipeline({"man_made": "pipeline", "substance": "gas"}) == (Status.OPERATING, Medium.GAS)
    assert t.pipeline({"man_made": "pipeline", "substance": "Natural_Gas"}) == (Status.OPERATING, Medium.GAS)
    assert t.pipeline({"man_made": "pipeline", "type": "oil"}) == (Status.OPERATING, Medium.OIL)
    assert t.pipeline({"man_made": "pipeline", "substance": "oil;gas"}) == (Status.OPERATING, Medium.GAS)
    assert t.pipeline({"proposed:man_made": "pipeline", "substance": "gas"}) == (Status.PLANNED, Medium.GAS)
    for other in ("water", "sewage", "hot_water", "heat", "hydrogen", ""):
        assert t.pipeline({"man_made": "pipeline", "substance": other}) is None
    assert t.pipeline({"man_made": "pipeline"}) is None
    assert t.pipeline({"disused:man_made": "pipeline", "substance": "gas"}) is None
    assert t.pipeline({"man_made": "tower", "substance": "gas"}) is None


def test_pipe_diameters_are_millimetres() -> None:
    assert t.parse_diameter_in("1200") == 47.2
    assert t.parse_diameter_in("508 mm") == 20.0
    assert t.parse_diameter_in("406,4") == 16.0
    for unreadable in (None, "", '28"', "28 in", "DN500", "5", "90000"):
        assert t.parse_diameter_in(unreadable) is None
