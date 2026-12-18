/**
 * The last six hours of a real `air/now.json` (run of 17 December 2026, 22:49 UTC), cut from 168 hours to six
 * so the test can read it whole. The two empty hours at the end are EEA's delay, as published.
 */
export const AIR_NOW_RAW = {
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

/** The moment of that run. */
export const AIR_NOW_LOADED = new Date("2026-12-17T22:49:02Z");
