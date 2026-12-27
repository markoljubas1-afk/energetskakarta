"""One spelling per company that runs charging stations.

Mappers write the same operator in many ways ("ELEN", "Elen", "elen"), and a list by operator would show
each as a company of its own. Spellings that differ only in case, spaces and punctuation become the one used
most often. Nothing else is guessed: a longer name may be another company ("Enel" and "Enel X").
"""

from __future__ import annotations

from collections import Counter, defaultdict
from collections.abc import MutableMapping

from energymap.schema import ChargingStation

#: by ``name_key``: the names the rule cannot settle, each checked by hand
_SETTLED: dict[str, str] = {
    # the company writes itself in capitals; most mappers do not
    "a2a": "A2A",
    "ionitygmbh": "Ionity",
    "petroldd": "Petrol",
    "petrolsi": "Petrol",
    "petrolchargingstation": "Petrol",
    "teslainc": "Tesla",
    "teslamotors": "Tesla",
    "teslamotorsinc": "Tesla",
    "teslamotorsaustriagmbh": "Tesla",
    "teslasupercharger": "Tesla",
}


def name_key(name: str) -> str:
    """What is left of a name without case, spaces and punctuation: the same for spellings of one company."""
    return "".join(letter for letter in name.casefold() if letter.isalnum())


def settle_operators(chargers: MutableMapping[str, ChargingStation]) -> int:
    """Gives every station its operator's settled name, in place; returns how many names changed."""
    spellings: defaultdict[str, Counter[str]] = defaultdict(Counter)
    for charger in chargers.values():
        if charger.operator is not None:
            spellings[name_key(charger.operator)][charger.operator] += 1
    settled = {
        # of equally common spellings the first in the alphabet, so that every build picks the same one
        key: _SETTLED.get(key) or min(names, key=lambda name: (-names[name], name))
        for key, names in spellings.items()
        if key
    }
    changed = 0
    for charger_id, charger in chargers.items():
        name = charger.operator and settled.get(name_key(charger.operator))
        if name and name != charger.operator:
            chargers[charger_id] = charger.model_copy(update={"operator": name})
            changed += 1
    return changed
