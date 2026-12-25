"""Days whose generation was published without some of its sources.

Coverage says for how much of a day the platform had *any* value, so a day without its largest source still
counts as whole (tasks/todo.md, „Dani kojima nedostaju izvori”). Two things give such days away:

* a source has no value, although it had one before and has one after: Italy's gas on 2016-10-27..31,
  Montenegro's lignite and hydro on 2023-11-07..25
* the main sources all drop at once: Serbia's lignite and hydro on 2026-08-03. Every hour was reported, so
  no measure of reported hours can tell it from a whole day

Such a day is withheld: no values, nothing reported, and the reason kept in the file. Nothing is estimated in
its place. A day of zeros alone is not enough: by the figures Montenegro's few plants stood still on many
weekends and holidays of 2015-2018, and that may well be so.
"""

from __future__ import annotations

import statistics
from collections.abc import Mapping, Sequence
from datetime import date, timedelta
from itertools import pairwise

from energymap.entsoe.store import COMPLETE_DAY, YearFile

#: the days before and the days after that a day is held against
NEIGHBOUR_DAYS = 7
#: so many of them must be reported in full, on each side, or the day is not judged
MIN_SIDE = 3
#: a source without a value is missed when it gives at least this share both before and after ...
MISSED_SHARE = 0.02
#: ... and the gap is no longer than this; a longer one may be a source that stood still
MAX_GAP_DAYS = 31
#: the sources that usually give at least this share are the main ones; two of them make a pattern
MAIN_SHARE = 0.1
MIN_MAIN = 2
#: a calm or a dark day is weather, so these two are no part of the pattern
WEATHER = frozenset({"wind", "solar"})
#: the pattern: each main source below this share of the lower quartile of its days around, at once ...
QUARTILE_SHARE = 0.6
#: ... and all generation together below this share of the usual
TOTAL_SHARE = 0.6
#: a main source below this share of its usual stands still
STOPPED_SHARE = 0.1

Values = dict[str, float]


def _lower_quartile(values: Sequence[float]) -> float:
    return sorted(values)[len(values) // 4]


def _share(tech: str, days: Sequence[Values]) -> float:
    total = sum(sum(day.values()) for day in days)
    return sum(day.get(tech, 0.0) for day in days) / total if total > 0 else 0.0


def _gaps(whole: Mapping[date, Values]) -> dict[date, list[str]]:
    """Per day, the sources without a value that had one before the gap and have one after it."""
    days = sorted(whole)
    found: dict[date, list[str]] = {}
    for tech in sorted({tech for values in whole.values() for tech in values}):
        reported = [index for index, day in enumerate(days) if tech in whole[day]]
        for last, following in pairwise(reported):
            gap = days[last + 1 : following]
            if not gap or (days[following] - days[last]).days - 1 > MAX_GAP_DAYS:
                continue
            before = [whole[day] for day in days[max(0, last + 1 - NEIGHBOUR_DAYS) : last + 1]]
            after = [whole[day] for day in days[following : following + NEIGHBOUR_DAYS]]
            if len(before) < MIN_SIDE or len(after) < MIN_SIDE:
                continue
            if min(_share(tech, before), _share(tech, after)) >= MISSED_SHARE:
                for day in gap:
                    found.setdefault(day, []).append(tech)
    return found


def _collapse(day: Values, before: Sequence[Values], after: Sequence[Values]) -> str | None:
    """The main sources that fell together on ``day``, as a reason, or None. Both sides nearest day first.

    A plant that stops is not a gap: Montenegro's lignite stood still from 2017-11-30 and its hydro only for
    the weekend after. So on the nearest day of each side that is not as low in all of them, none may stand
    still.
    """
    around = [*before, *after]
    techs = sorted({tech for each in around for tech in each})
    usual = {tech: statistics.median(each.get(tech, 0.0) for each in around) for tech in techs}
    total = sum(usual.values())
    main = [tech for tech in techs if tech not in WEATHER and usual[tech] >= MAIN_SHARE * total]
    if len(main) < MIN_MAIN or sum(day.values()) >= TOTAL_SHARE * total:
        return None
    floor = {
        tech: QUARTILE_SHARE * _lower_quartile([each.get(tech, 0.0) for each in around]) for tech in main
    }

    def all_low(values: Values) -> bool:
        return all(values.get(tech, 0.0) < floor[tech] for tech in main)

    if not all_low(day):
        return None
    for side in (before, after):
        nearest = next((each for each in side if not all_low(each)), None)
        if nearest and any(nearest.get(tech, 0.0) < STOPPED_SHARE * usual[tech] for tech in main):
            return None
    return f"far below the days around: {', '.join(main)}"


def _whole_days(files: Sequence[YearFile], code: str) -> dict[date, Values]:
    whole: dict[date, Values] = {}
    for f in files:
        country = f.countries.get(code)
        if country is None:
            continue
        for index, day in enumerate(f.days):
            if country.generation_coverage[index] >= COMPLETE_DAY:
                whole[day] = {
                    tech: value
                    for tech, column in country.generation.items()
                    if (value := column[index]) is not None
                }
    return whole


def missing_sources(files: Sequence[YearFile]) -> dict[str, dict[date, str]]:
    """Per country, the days reported as whole that lack some of their sources, each with the reason.

    A day is judged by its drop only once a whole week after it has been reported, so never while the platform
    is still filling it in; a gap is one only when the source is back.
    """
    found: dict[str, dict[date, str]] = {}
    for code in sorted({code for f in files for code in f.countries}):
        whole = _whole_days(files, code)
        if not whole:
            continue
        reasons = {day: f"no value: {', '.join(techs)}" for day, techs in _gaps(whole).items()}
        last = max(whole)
        for day, values in whole.items():
            if day in reasons or day + timedelta(days=NEIGHBOUR_DAYS) > last:
                continue
            steps = [timedelta(days=n) for n in range(1, NEIGHBOUR_DAYS + 1)]
            before = [whole[day - step] for step in steps if day - step in whole]
            after = [whole[day + step] for step in steps if day + step in whole]
            if len(before) < MIN_SIDE or len(after) < MIN_SIDE:
                continue
            reason = _collapse(values, before, after)
            if reason is not None:
                reasons[day] = reason
        if reasons:
            found[code] = reasons
    return found


def withhold(files: Sequence[YearFile], days: Mapping[str, Mapping[date, str]]) -> set[int]:
    """Clear the generation of the given days and note why; the years that changed. The load stays."""
    by_year = {f.year: f for f in files}
    changed: set[int] = set()
    for code, reasons in days.items():
        for day, reason in reasons.items():
            country = by_year[day.year].countries[code]
            index = (day - date(day.year, 1, 1)).days
            for column in (*country.generation.values(), *country.consumption.values()):
                column[index] = None
            country.generation_coverage[index] = 0.0
            country.withheld[day] = reason
            changed.add(day.year)
    return changed
