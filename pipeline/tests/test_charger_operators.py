from __future__ import annotations

from energymap.charger_operators import settle_operators
from energymap.schema import ChargingStation


def stations(*operators: str | None) -> dict[str, ChargingStation]:
    return {
        f"osm:node/{number}": ChargingStation.model_validate(
            {
                "id": f"osm:node/{number}",
                "name": None,
                "points": None,
                "country": "HR",
                "location": (15.9, 45.8),
                "status": "operating",
                "operator": operator,
                "provenance": [
                    {
                        "source": "openstreetmap",
                        "source_id": f"node/{number}",
                        "license": "ODbL-1.0",
                        "retrieved_at": "2026-12-27T12:00:00Z",
                    }
                ],
            }
        )
        for number, operator in enumerate(operators, start=1)
    }


def settled(*operators: str | None) -> list[str | None]:
    chargers = stations(*operators)
    settle_operators(chargers)
    return [charger.operator for charger in chargers.values()]


def test_spellings_become_the_most_common_one() -> None:
    assert settled("Elen", "ELEN", "elen", "ELEN") == ["ELEN"] * 4
    assert settled("EON", "E.ON", "E.ON") == ["E.ON"] * 3


def test_equally_common_spellings_give_the_same_name_in_any_order() -> None:
    assert settled("Aldi", "ALDI") == settled("ALDI", "Aldi") == ["ALDI", "ALDI"]


def test_a_longer_name_stays_another_company() -> None:
    assert settled("Enel", "Enel X", "HEP", "ELEN") == ["Enel", "Enel X", "HEP", "ELEN"]


def test_names_settled_by_hand() -> None:
    assert settled("a2a", "a2a", "A2A") == ["A2A"] * 3
    assert settled("Tesla, Inc.", "petrol.si") == ["Tesla", "Petrol"]


def test_missing_and_unreadable_names_stay_and_changes_are_counted() -> None:
    assert settled(None, "-") == [None, "-"]
    assert settle_operators(stations("ELEN", "ELEN", "Elen", None)) == 1
