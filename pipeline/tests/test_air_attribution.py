"""Every source the air documents credit, as their licences ask (tasks/todo.md, Z5 step 2)."""

from __future__ import annotations

from energymap.air import now, series


def test_winter_weather_credits_copernicus_era5_as_modified() -> None:
    era5 = [source for source in series.SOURCES if "Copernicus" in source["name"]]
    assert len(era5) == 1
    assert "modified" in era5[0]["name"]
    assert era5[0]["url"] == "https://doi.org/10.24381/cds.adbb2d47"
    assert era5[0]["license"] == "CC-BY-4.0"


def test_station_table_credits_both_of_its_creators() -> None:
    assert "European Environment Agency" in series.STATIONS_SOURCE["name"]
    assert "Heisig" in series.STATIONS_SOURCE["name"]


def test_eea_is_credited_as_the_channel_of_the_reporting_countries_data() -> None:
    for sources in (series.SOURCES, now.SOURCES):
        eea = [source for source in sources if source["name"].startswith("European Environment Agency")]
        assert len(eea) == 1
        assert "reporting countries" in eea[0]["name"]
