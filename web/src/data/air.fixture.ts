/**
 * The last six hours of a real run (17 December 2026, 22:49 UTC), cut from 168 hours to six so the test can read
 * it whole: the document the pipeline builds before it splits it into the files the map reads (air/now.py,
 * `split_documents`). The two empty hours at the end are EEA's delay, as published.
 */
export const AIR_RUN_RAW = {
  version: 1,
  generatedAt: "2026-12-17T22:49:02.828679+00:00",
  firstHour: "2026-12-17T16:00:00Z",
  hours: 6,
  unit: "µg/m³",
  weatherModel: "gfs_seamless",
  cities: [
    {
      id: "zagreb",
      name: "Zagreb",
      country: "HR",
      point: [15.977, 45.813],
      latestHour: "2026-12-17T19:00:00Z",
      series: [
        {
          samplingPoint: "HR/HR_DOC_TYPE_D_SPO_1077",
          pollutant: "pm10",
          values: [9.3, 10.1, 10.1, 14.9, null, null],
        },
        {
          samplingPoint: "HR/HR_DOC_TYPE_D_SPO_402",
          pollutant: "no2",
          values: [37.0, 40.0, 32.7, 63.8, null, null],
        },
        {
          samplingPoint: "HR/HR_DOC_TYPE_D_SPO_412",
          pollutant: "no2",
          values: [26.9, 18.5, 26.9, 59.7, null, null],
        },
      ],
      weather: {
        temperature: [10.1, 9.7, 9.5, 9.4, 9.4, 9.5],
        humidity: [88.0, 90.0, 90.0, 89.0, 88.0, 86.0],
        pressure: [1019.9, 1019.9, 1019.9, 1019.7, 1019.7, 1019.6],
        wind: [2.9, 2.6, 2.5, 2.5, 2.6, 2.7],
        boundaryLayer: [360.0, 285.0, 250.0, 240.0, 280.0, 320.0],
      },
    },
    {
      id: "slavonski-brod",
      name: "Slavonski Brod",
      country: "HR",
      point: [18.016, 45.16],
      latestHour: "2026-12-17T19:00:00Z",
      series: [
        {
          samplingPoint: "HR/HR_DOC_TYPE_D_SPO_651",
          pollutant: "no2",
          values: [58.4, 51.9, 39.0, 33.6, null, null],
        },
      ],
      weather: {
        temperature: [7.3, 7.2, 6.9, 6.7, 6.4, 6.2],
        humidity: [79.0, 79.0, 80.0, 80.0, 81.0, 82.0],
        pressure: [1021.2, 1021.2, 1021.2, 1021.1, 1021.0, 1020.9],
        wind: [0.8, 0.5, 0.5, 0.6, 0.5, 0.6],
        boundaryLayer: [10.0, 10.0, 10.0, 10.0, 10.0, 10.0],
      },
    },
  ],
  sources: [
    {
      name: "European Environment Agency, Air Quality Download Service (E2a up-to-date, not verified)",
      url: "https://eeadmz1-downloads-webapp.azurewebsites.net/",
    },
    {
      name: "Weather data by Open-Meteo.com (NOAA GFS)",
      url: "https://open-meteo.com/",
      license: "CC-BY-4.0",
    },
  ],
};

interface RunSeries {
  values: (number | null)[];
}
interface RunCity {
  id: string;
  series: RunSeries[];
  weather: unknown;
}
interface Run<C extends RunCity> {
  version: number;
  generatedAt: string;
  firstHour: string;
  hours: number;
  unit: string;
  weatherModel: string;
  cities: C[];
  sources: unknown[];
}

const without = <T extends object, K extends keyof T>(value: T, ...keys: K[]): Omit<T, K> =>
  Object.fromEntries(Object.entries(value).filter(([key]) => !keys.includes(key as K))) as Omit<T, K>;

/** `air/now/index.json` of a run: every city, each series with only its newest value and that hour's end. */
export function airIndexRaw<C extends RunCity>(run: Run<C>) {
  const cities = run.cities.map((whole) => {
    return {
      // the summary carries no weather
      ...without(whole, "weather", "series"),
      series: (whole.series as C["series"][number][]).map(({ values, ...head }) => {
        const newest = values.findLastIndex((value) => value !== null);
        const value = values[newest];
        return value == null
          ? head
          : {
              ...head,
              value,
              hourEnd: new Date(Date.parse(run.firstHour) + (newest + 1) * 3_600_000)
                .toISOString()
                .replace(".000Z", "Z"),
            };
      }),
    };
  });
  const { version, generatedAt, unit, sources } = run;
  return { version, generatedAt, unit, cities, sources };
}

/** `air/now/<city>.json` of a run: the city's week of hours and weather, with its own window. */
export function airWeekRaw<C extends RunCity>(run: Run<C>, id: string) {
  const city = run.cities.find((candidate) => candidate.id === id);
  if (!city) throw new Error(`the run has no ${id}`);
  const { version, generatedAt, firstHour, hours, unit, weatherModel } = run;
  return { version, generatedAt, firstHour, hours, unit, weatherModel, city };
}

/** The summary of that run, as the map reads it. */
export const AIR_NOW_RAW = airIndexRaw(AIR_RUN_RAW);

/** The moment of that run. */
export const AIR_NOW_LOADED = new Date("2026-12-17T22:49:02Z");
