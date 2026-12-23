"""Names in the Latin script, and a plant's name in Croatian for the Croatian pages and the map's own labels.

Serbian names come from OpenStreetMap in Cyrillic; `latin` writes them in Serbian's own Latin alphabet, letter
by letter, so nothing is translated (plan „Latinična imena”, 2026-12-23). The rest of this module is about
plants:

About 3400 plants are known by an English name made of the plant's own name and a description of its kind,
mostly from Global Energy Monitor: "Senj II hydroelectric plant", "Apelovac solar farm", and, for a project
GEM knows only by the area it lies in, "Istria County solar project III". In Croatian the kind goes in front,
as Croatian names go, and comes from the record's technology rather than from the English words:
"Hidroelektrana Senj II", "Sunčana elektrana Apelovac", "Sunčana elektrana Istarska županija III".

* The plant's own name is not translated, except an area that is the whole of it and is on the list below
  (Croatia's counties, the countries and a few regions and cities with a Croatian name) and GEM's
  "City Of X" / "Town Of X".
* A country in brackets after the description is said in Croatian: "Rudine solar farm (Croatia)" →
  "Sunčana elektrana Rudine (Hrvatska)".
* A name without such a description (OpenStreetMap's local names: "Hidroelektrana Zakučac", "TE Plomin"),
  or a description alone ("Solar Farm"), stays as it is: nothing is guessed.

The map shows `name` on the English pages and this name on the Croatian ones; `name` itself is never changed
(plan „Hrvatska imena elektrana iz GEM-a i na samoj karti”, 2026-12-16; the rules came from
web/src/i18n/plantName.ts).
"""

from __future__ import annotations

import re
import unicodedata
from typing import TYPE_CHECKING

if TYPE_CHECKING:  # schema.py imports this module, so the enum is only a type here
    from energymap.schema import Technology

_CYRILLIC = re.compile("[\u0400-\u052f]")
#: Serbian Cyrillic and Serbian Latin are two alphabets of one language: every letter has its counterpart.
_LATIN: dict[str, str] = {
    **{"а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "ђ": "đ", "е": "e", "ж": "ž", "з": "z", "и": "i"},
    **{"ј": "j", "к": "k", "л": "l", "љ": "lj", "м": "m", "н": "n", "њ": "nj", "о": "o", "п": "p", "р": "r"},
    **{"с": "s", "т": "t", "ћ": "ć", "у": "u", "ф": "f", "х": "h", "ц": "c", "ч": "č", "џ": "dž", "ш": "š"},
}


def has_cyrillic(text: str | None) -> bool:
    return text is not None and _CYRILLIC.search(text) is not None


def latin(text: str) -> str:
    """Serbian Cyrillic in Latin letters: "ХЕ Ђердап" → "HE Đerdap", "ЊЕГОШ" → "NJEGOŠ".

    Latin letters among them stay. A text with a letter Serbian does not have (Russian, Bulgarian) is returned
    whole, as it came: half a transliteration would be a name nobody uses."""
    if not has_cyrillic(text):
        return text
    source = unicodedata.normalize("NFC", text)
    if any(ch.lower() not in _LATIN for ch in _CYRILLIC.findall(source)):
        return text
    parts: list[str] = []
    for at, ch in enumerate(source):
        letter = _LATIN.get(ch.lower())
        if letter is None:
            parts.append(ch)
        elif ch.islower():
            parts.append(letter)
        else:
            # Љ is "Lj" in "Љиг" and "LJ" in "ЉИГ": the letter after it tells, at a word's end the one before
            after, before = source[at + 1 : at + 2], source[at - 1 : at] if at else ""
            capitals = after.isupper() if after.isalpha() else before.isupper()
            parts.append(letter.upper() if capitals else letter.capitalize())
    return unicodedata.normalize("NFC", "".join(parts))


#: The kind of plant as the start of a Croatian name, by technology (schema.Technology's values).
KIND_HR: dict[str, str] = {
    "hydro": "Hidroelektrana",
    "pumped_storage": "Reverzibilna hidroelektrana",
    "solar": "Sunčana elektrana",
    "wind": "Vjetroelektrana",
    "nuclear": "Nuklearna elektrana",
    "gas": "Plinska elektrana",
    "coal": "Elektrana na ugljen",
    "lignite": "Elektrana na lignit",
    "oil": "Elektrana na naftu",
    "biomass": "Elektrana na biomasu",
    "geothermal": "Geotermalna elektrana",
    "battery": "Baterijski spremnik",
    "other": "Elektrana",
}

#: English words before the description that say what the technology already says: dropped.
_REDUNDANT = (
    r"pumped[- ]storage|onshore|gas|coal|lignite|oil|nuclear|biomass|geothermal|thermal|chp|"
    r"combined[- ]cycle|ccgt|run[- ]of[- ]river|hydro"
)
#: English words before the description that say something the technology does not: said in Croatian.
_SAID = {"floating": "Plutajuća", "offshore": "Pučinska"}

_DESCRIPTION = re.compile(
    r"^(?P<own>.+?)"
    rf"(?P<before>(?:\s+(?:{_REDUNDANT}|floating|offshore))*)"
    r"\s+(?:hydroelectric plant|hydro ?power plant|power plant|power station|solar farm|solar plant|"
    r"solar park|solar project|pv plant|wind farm|wind park)"
    r"(?P<number>\s+(?:[IVXLC]+|\d+))?"
    r"(?:\s+\((?P<bracket>[^()]+)\))?$",
    re.IGNORECASE,
)

#: Areas GEM names in English, as the whole of a plant's own name: in Croatian.
_AREAS = {
    # Croatia's counties and its capital
    "Bjelovar-Bilogora County": "Bjelovarsko-bilogorska županija",
    "Brod-Posavina County": "Brodsko-posavska županija",
    "Dubrovnik-Neretva County": "Dubrovačko-neretvanska županija",
    "Istria County": "Istarska županija",
    "Karlovac County": "Karlovačka županija",
    "Koprivnica-Križevci County": "Koprivničko-križevačka županija",
    "Krapina-Zagorje County": "Krapinsko-zagorska županija",
    "Lika-Senj County": "Ličko-senjska županija",
    "Međimurje County": "Međimurska županija",
    "Osijek-Baranja County": "Osječko-baranjska županija",
    "Požega-Slavonia County": "Požeško-slavonska županija",
    "Primorje-Gorski Kotar County": "Primorsko-goranska županija",
    "Sisak-Moslavina County": "Sisačko-moslavačka županija",
    "Split-Dalmatia County": "Splitsko-dalmatinska županija",
    "Šibenik-Knin County": "Šibensko-kninska županija",
    "Varaždin County": "Varaždinska županija",
    "Virovitica-Podravina County": "Virovitičko-podravska županija",
    "Vukovar-Srijem County": "Vukovarsko-srijemska županija",
    "Vukovar-Syrmia County": "Vukovarsko-srijemska županija",
    "Zadar County": "Zadarska županija",
    "Zagreb County": "Zagrebačka županija",
    "City of Zagreb": "Grad Zagreb",
    # the countries of the map
    "Albania": "Albanija",
    "Austria": "Austrija",
    "Bosnia and Herzegovina": "Bosna i Hercegovina",
    "Croatia": "Hrvatska",
    "Hungary": "Mađarska",
    "Italy": "Italija",
    "Kosovo": "Kosovo",
    "Montenegro": "Crna Gora",
    "Serbia": "Srbija",
    "Slovenia": "Slovenija",
    # regions and cities with a name of their own in Croatian
    "Federation of Bosnia and Herzegovina": "Federacija Bosne i Hercegovine",
    "Lower Austria": "Donja Austrija",
    "Upper Austria": "Gornja Austrija",
    "Vienna": "Beč",
    "Budapest": "Budimpešta",
    # Albanian counties GEM names a plant by alone (build 20261214T231022Z); Durrës has a Croatian name
    "Durrës County": "Okrug Drač",
    "Fier County": "Okrug Fier",
    "Kukës County": "Okrug Kukës",
}


def _key(text: str) -> str:
    """Case, diacritics and spacing do not matter: GEM writes "Sibenik-Knin" and "City Of Mostar"."""
    plain = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    return " ".join(plain.casefold().split())


_AREA_BY_KEY = {_key(english): croatian for english, croatian in _AREAS.items()}
_TOWN = re.compile(r"^(?:city|town) of\s+(?P<name>.+)$", re.IGNORECASE)


def _area(own: str) -> str:
    """The plant's own name, in Croatian when it is an area on the list or GEM's "City Of X"."""
    known = _AREA_BY_KEY.get(_key(own))
    if known is not None:
        return known
    town = _TOWN.match(own)
    return f"Grad {town.group('name')}" if town else own


def croatian_name(name: str | None, technology: Technology) -> str | None:
    """The plant's name in Croatian, or None when it reads the same as `name` (nothing to translate)."""
    if not name:
        return None
    match = _DESCRIPTION.match(name.strip())
    if match is None:
        return None
    said = [_SAID[word.casefold()] for word in match["before"].split() if word.casefold() in _SAID]
    kind = KIND_HR[technology]
    start = f"{' '.join(said)} {kind[0].lower()}{kind[1:]}" if said else kind
    result = f"{start} {_area(match['own'].strip())}{match['number'] or ''}"
    if match["bracket"]:
        result += f" ({_area(match['bracket'].strip())})"
    return result if result != name else None
