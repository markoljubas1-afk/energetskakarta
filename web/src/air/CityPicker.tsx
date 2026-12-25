/**
 * The air page's city as one button that opens a list to search in, by country (air/cityGroups.ts). It took the
 * place of 22 buttons, which filled a phone's first screen (tasks/todo.md, „Novi izgled u osam cjelina”, 1).
 */
import { ChevronDown } from "lucide-react";
import { useId, useRef, useState } from "react";

import { airCityAliases } from "../data/airCityNames";
import { normalize } from "../data/search";
import { useI18n } from "../i18n";
import { closeMenuOf, PopoverMenu } from "../share/PopoverMenu";
import styles from "./CityPicker.module.css";
import type { CityGroup } from "./cityGroups";

interface City {
  id: string;
  name: string;
  country: string;
}

export function CityPicker({
  groups,
  chosen,
  onPick,
}: {
  groups: readonly CityGroup<City>[];
  chosen: City;
  onPick: (id: string) => void;
}) {
  const { t } = useI18n();
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const wanted = normalize(query);
  const shown = groups
    .map((group) => ({
      ...group,
      // a country's name finds all of its cities
      cities: normalize(group.name).includes(wanted)
        ? group.cities
        : group.cities.filter((city) =>
            [city.name, ...airCityAliases(city.id)].some((name) => normalize(name).includes(wanted)),
          ),
    }))
    .filter((group) => group.cities.length > 0);
  const pick = (city: City, element: Element): void => {
    closeMenuOf(element);
    setQuery("");
    onPick(city.id);
  };
  return (
    <PopoverMenu
      label={t("airCityOpen", { city: chosen.name })}
      triggerClassName={styles.trigger}
      menuClassName={styles.menu}
      trigger={
        <>
          {chosen.name}
          <ChevronDown size={20} aria-hidden />
        </>
      }
      onOpen={() => {
        // on a phone the keyboard would cover the list the reader has just asked for
        if (window.matchMedia("(pointer: fine)").matches) field.current?.focus();
      }}
    >
      <form
        className={styles.find}
        onSubmit={(event) => {
          event.preventDefault();
          const first = wanted === "" ? undefined : shown[0]?.cities[0];
          if (first) pick(first, event.currentTarget);
        }}
      >
        <label htmlFor={id}>{t("airCityFind")}</label>
        <input
          ref={field}
          id={id}
          type="search"
          autoComplete="off"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
        />
      </form>
      <div role="group" aria-label={t("airPageCity")}>
        {shown.map((group) => (
          <div key={group.country} className={styles.country} role="group" aria-label={group.name}>
            <span className={styles.name} aria-hidden="true">
              {group.name}
            </span>
            {group.cities.map((city) => (
              <button
                key={city.id}
                type="button"
                aria-pressed={city.id === chosen.id}
                onClick={(event) => {
                  pick(city, event.currentTarget);
                }}
              >
                {city.name}
              </button>
            ))}
          </div>
        ))}
      </div>
      <p className={styles.none} role="status">
        {shown.length === 0 ? t("airCityNoHit") : ""}
      </p>
    </PopoverMenu>
  );
}
