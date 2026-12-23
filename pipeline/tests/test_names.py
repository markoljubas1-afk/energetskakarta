"""A plant's name in Croatian (names.py)."""

from __future__ import annotations

from datetime import UTC, datetime

import pytest

from energymap.names import KIND_HR, croatian_name, has_cyrillic, latin
from energymap.products import SEARCH_FIELDS, search_index
from energymap.schema import PowerPlant, Provenance, Status, Technology
from energymap.tiles import tile_feature


def test_every_technology_has_a_croatian_kind() -> None:
    assert set(KIND_HR) == {technology.value for technology in Technology}


@pytest.mark.parametrize(
    ("name", "technology", "expected"),
    [
        # the kind, in Croatian, in place of GEM's English description (as web/src/i18n/plantName.ts did)
        ("Senj II hydroelectric plant", Technology.HYDRO, "Hidroelektrana Senj II"),
        ("Apelovac solar farm", Technology.SOLAR, "Sunčana elektrana Apelovac"),
        ("Brda Umovi wind farm", Technology.WIND, "Vjetroelektrana Brda Umovi"),
        ("Babina Greda geothermal power plant", Technology.GEOTHERMAL, "Geotermalna elektrana Babina Greda"),
        ("Ajka Power Plant", Technology.GAS, "Plinska elektrana Ajka"),
        ("Bar gas power station", Technology.GAS, "Plinska elektrana Bar"),
        ("Gorizia CHP power station", Technology.GAS, "Plinska elektrana Gorizia"),
        ("Boraja Wind Park", Technology.WIND, "Vjetroelektrana Boraja"),
        ("Senj (Norinco) wind farm", Technology.WIND, "Vjetroelektrana Senj (Norinco)"),
        # the kind comes from the technology, so the description's own words can go
        (
            "Blaca Pumped Storage hydroelectric plant",
            Technology.PUMPED_STORAGE,
            "Reverzibilna hidroelektrana Blaca",
        ),
        # a number after the description stays with the name; floating and offshore are said
        ("Acate Ragusa solar farm II", Technology.SOLAR, "Sunčana elektrana Acate Ragusa II"),
        ("Abruzzo 1 floating wind farm", Technology.WIND, "Plutajuća vjetroelektrana Abruzzo 1"),
        ("Rimini offshore wind farm", Technology.WIND, "Pučinska vjetroelektrana Rimini"),
        # GEM's projects known only by their area: the area in Croatian when it is on the list
        ("Istria County solar project III", Technology.SOLAR, "Sunčana elektrana Istarska županija III"),
        ("Zagreb County solar project II", Technology.SOLAR, "Sunčana elektrana Zagrebačka županija II"),
        ("Baranya solar project LXII", Technology.SOLAR, "Sunčana elektrana Baranya LXII"),
        ("Fier County solar project 2", Technology.SOLAR, "Sunčana elektrana Okrug Fier 2"),
        ("Durres County solar project", Technology.SOLAR, "Sunčana elektrana Okrug Drač"),
        (
            "Šibenik-Knin County solar project",
            Technology.SOLAR,
            "Sunčana elektrana Šibensko-kninska županija",
        ),
        (
            "Sibenik-Knin County solar project",
            Technology.SOLAR,
            "Sunčana elektrana Šibensko-kninska županija",
        ),
        ("Croatia solar project I", Technology.SOLAR, "Sunčana elektrana Hrvatska I"),
        ("Slovenia solar project XI", Technology.SOLAR, "Sunčana elektrana Slovenija XI"),
        ("Lower Austria solar project", Technology.SOLAR, "Sunčana elektrana Donja Austrija"),
        ("Vienna solar project", Technology.SOLAR, "Sunčana elektrana Beč"),
        (
            "Federation Of Bosnia And Herzegovina solar project",
            Technology.SOLAR,
            "Sunčana elektrana Federacija Bosne i Hercegovine",
        ),
        ("City Of Mostar solar project", Technology.SOLAR, "Sunčana elektrana Grad Mostar"),
        ("Town Of Gradiška solar project", Technology.SOLAR, "Sunčana elektrana Grad Gradiška"),
        # an area already in its own language, or one not on the list, stays as it is
        ("Baranya solar project", Technology.SOLAR, "Sunčana elektrana Baranya"),
        ("Bezirk Baden solar project", Technology.SOLAR, "Sunčana elektrana Bezirk Baden"),
        ("Republika Srpska solar project", Technology.SOLAR, "Sunčana elektrana Republika Srpska"),
        ("Buje Istria County solar project", Technology.SOLAR, "Sunčana elektrana Buje Istria County"),
        # a country in brackets after the description
        ("Rudine solar farm (Croatia)", Technology.SOLAR, "Sunčana elektrana Rudine (Hrvatska)"),
        ("Kozjak hydroelectric plant (Slovenia)", Technology.HYDRO, "Hidroelektrana Kozjak (Slovenija)"),
        (
            "Gradina wind farm (Bosnia and Herzegovina)",
            Technology.WIND,
            "Vjetroelektrana Gradina (Bosna i Hercegovina)",
        ),
    ],
)
def test_says_the_kind_in_croatian(name: str, technology: Technology, expected: str) -> None:
    assert croatian_name(name, technology) == expected


@pytest.mark.parametrize(
    ("name", "technology"),
    [
        ("Hidroelektrana Zakučac", Technology.HYDRO),
        ("TE Plomin", Technology.COAL),
        ("Ada PVPP Solar Energy Plant", Technology.SOLAR),
        ("wind farm", Technology.WIND),
        ("Solar Farm", Technology.SOLAR),
        ("Photovoltaik Park Langenlois", Technology.SOLAR),
        ("", Technology.SOLAR),
        (None, Technology.SOLAR),
    ],
)
def test_leaves_alone_what_has_no_english_description(name: str | None, technology: Technology) -> None:
    assert croatian_name(name, technology) is None


def _plant(name: str, technology: Technology, unit: str = "L100000000001") -> PowerPlant:
    gem = Provenance(
        source="gem",
        source_id=unit,
        license="CC-BY-4.0",
        retrieved_at=datetime(2026, 12, 16, tzinfo=UTC),
    )
    return PowerPlant(
        id=f"gem:{unit}:operating",
        status=Status.OPERATING,
        operator=None,
        provenance=(gem,),
        name=name,
        technology=technology,
        capacity_mw=10,
        commissioning_year=None,
        country="HR",
        location=(15.9, 45.8),
    )


def test_the_croatian_name_travels_with_the_plant_beside_its_own() -> None:
    translated = _plant("Apelovac solar farm", Technology.SOLAR)
    local = _plant("Hidroelektrana Zakučac", Technology.HYDRO, "L100000000002")
    assert translated.name_hr == "Sunčana elektrana Apelovac"
    feature = translated.to_feature()
    props = feature["properties"]
    assert (props["name"], props["nameHr"]) == ("Apelovac solar farm", "Sunčana elektrana Apelovac")
    assert local.to_feature()["properties"]["nameHr"] is None
    assert tile_feature("plants", feature)["properties"]["nameHr"] == "Sunčana elektrana Apelovac"

    index = search_index([translated, local], [])
    assert index["version"] == 2
    assert SEARCH_FIELDS[-1] == "nameHr"
    rows = {row[0]: row for row in index["rows"]}
    assert len(rows[translated.id]) == len(SEARCH_FIELDS)
    assert rows[translated.id][-1] == "Sunčana elektrana Apelovac"
    assert rows[local.id][-1] is None


@pytest.mark.parametrize(
    ("cyrillic", "expected"),
    [
        ("абвгдђежзијклљмнњопрстћуфхцчџш", "abvgdđežzijklljmnnjoprstćufhcčdžš"),
        ("ХЕ Бајина Башта", "HE Bajina Bašta"),
        ("Термоелектрана „Костолац А”", "Termoelektrana „Kostolac A”"),
        # a two-letter counterpart follows the case of its word
        ("Љиг, Њива, Џеп", "Ljig, Njiva, Džep"),
        ("ЉИГ ПОЉЕ КОЊ", "LJIG POLJE KONJ"),
        ("Њ", "Nj"),
        # the source mixes the alphabets: a Latin j in a Cyrillic word and the other way round
        ("Бео Чиста Енергиjа", "Beo Čista Energija"),
        ("„METER&CONTROL” d.o.o. Bijelјina", "„METER&CONTROL” d.o.o. Bijeljina"),
        ("HE Zakučac", "HE Zakučac"),
        # not Serbian: whole as it came, never half
        ("ГЕС-ГАЕС Гінтермур", "ГЕС-ГАЕС Гінтермур"),
        ("Белый", "Белый"),
    ],
)
def test_serbian_cyrillic_becomes_latin(cyrillic: str, expected: str) -> None:
    assert latin(cyrillic) == expected
    assert latin(expected) == expected


def test_every_serbian_capital_has_its_latin_letter() -> None:
    assert not has_cyrillic(latin("АБВГДЂЕЖЗИЈКЛЉМНЊОПРСТЋУФХЦЧЏШ"))
    assert not has_cyrillic(None)
