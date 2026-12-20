/**
 * The real `air/zagreb/patterns.json` as published by air-update run 50355209321 (18 December 2026, 17:58 UTC):
 * winter PM2.5 at SPO 676, validated days 2012-12-31 to 2025-12-31.
 */
export const AIR_PATTERNS_RAW = {
  version: 1,
  generatedAt: "2026-12-18T17:58:42.269123+00:00",
  city: {
    id: "zagreb",
    name: "Zagreb",
    country: "HR",
    weatherPoint: [15.977, 45.813],
  },
  unit: "µg/m³",
  basis: {
    pollutant: "pm25",
    samplingPoint: "HR/HR_DOC_TYPE_D_SPO_676",
    firstDay: "2012-12-31",
    validatedThrough: "2025-12-31",
    winterMonths: [12, 1, 2],
    minDays: 30,
    dailyLimit: 25.0,
    thresholds: {
      temperatureMean: [0.0, 5.0],
      boundaryLayerMax: [400.0, 800.0],
      windMean: [2.0, 4.0],
    },
  },
  regimes: [
    [
      {
        days: 81,
        median: 53.9,
        p90: 100.3,
      },
      {
        days: 69,
        median: 43.4,
        p90: 81.3,
      },
      {
        days: 48,
        median: 30.3,
        p90: 53.0,
      },
    ],
    [
      {
        days: 216,
        median: 31.5,
        p90: 60.5,
      },
      {
        days: 200,
        median: 26.7,
        p90: 49.2,
      },
      {
        days: 134,
        median: 20.5,
        p90: 38.6,
      },
    ],
    [
      {
        days: 58,
        median: 24.1,
        p90: 46.6,
      },
      {
        days: 118,
        median: 20.4,
        p90: 35.3,
      },
      {
        days: 181,
        median: 13.0,
        p90: 26.8,
      },
    ],
  ],
  wind: [
    {
      days: 658,
      median: 32.2,
      p90: 65.6,
    },
    {
      days: 442,
      median: 18.2,
      p90: 36.4,
    },
    {
      days: 65,
      median: 11.4,
      p90: 36.6,
    },
  ],
  months: [
    {
      days: 403,
      median: 26.8,
      p90: 61.4,
    },
    {
      days: 361,
      median: 21.7,
      p90: 44.9,
    },
    {
      days: 400,
      median: 16.8,
      p90: 32.2,
    },
    {
      days: 390,
      median: 10.9,
      p90: 18.7,
    },
    {
      days: 403,
      median: 8.1,
      p90: 13.1,
    },
    {
      days: 388,
      median: 9.1,
      p90: 15.1,
    },
    {
      days: 402,
      median: 8.9,
      p90: 14.6,
    },
    {
      days: 400,
      median: 9.0,
      p90: 17.6,
    },
    {
      days: 390,
      median: 8.6,
      p90: 15.9,
    },
    {
      days: 400,
      median: 13.2,
      p90: 30.2,
    },
    {
      days: 390,
      median: 19.9,
      p90: 42.4,
    },
    {
      days: 401,
      median: 26.0,
      p90: 61.7,
    },
  ],
  winters: [
    {
      season: "2012/13",
      days: 60,
      median: 36.9,
      p90: 69.5,
      daysOver: 45,
    },
    {
      season: "2013/14",
      days: 90,
      median: 27.8,
      p90: 66.6,
      daysOver: 51,
    },
    {
      season: "2014/15",
      days: 90,
      median: 26.1,
      p90: 47.5,
      daysOver: 47,
    },
    {
      season: "2015/16",
      days: 90,
      median: 29.7,
      p90: 71.5,
      daysOver: 53,
    },
    {
      season: "2016/17",
      days: 89,
      median: 39.8,
      p90: 89.9,
      daysOver: 66,
    },
    {
      season: "2017/18",
      days: 90,
      median: 25.1,
      p90: 45.7,
      daysOver: 45,
    },
    {
      season: "2018/19",
      days: 90,
      median: 26.5,
      p90: 56.4,
      daysOver: 52,
    },
    {
      season: "2019/20",
      days: 91,
      median: 23.0,
      p90: 56.7,
      daysOver: 43,
    },
    {
      season: "2020/21",
      days: 90,
      median: 22.8,
      p90: 41.2,
      daysOver: 38,
    },
    {
      season: "2021/22",
      days: 84,
      median: 22.4,
      p90: 39.5,
      daysOver: 34,
    },
    {
      season: "2022/23",
      days: 89,
      median: 18.5,
      p90: 36.6,
      daysOver: 27,
    },
    {
      season: "2023/24",
      days: 91,
      median: 17.9,
      p90: 38.7,
      daysOver: 30,
    },
    {
      season: "2024/25",
      days: 90,
      median: 20.4,
      p90: 41.4,
      daysOver: 35,
    },
    {
      season: "2025/26",
      days: 31,
      median: 23.1,
      p90: 42.5,
      daysOver: 13,
    },
  ],
  weekdays: {
    pm25Winter: {
      weekday: {
        days: 835,
        median: 25.3,
        p90: 54.5,
      },
      weekend: {
        days: 330,
        median: 24.5,
        p90: 56.5,
      },
    },
    no2: [
      {
        samplingPoint: "HR/HR_DOC_TYPE_D_SPO_402",
        weekday: {
          days: 3210,
          median: 39.6,
          p90: 63.6,
        },
        weekend: {
          days: 1294,
          median: 30.7,
          p90: 52.6,
        },
      },
      {
        samplingPoint: "HR/HR_DOC_TYPE_D_SPO_412",
        weekday: {
          days: 2904,
          median: 25.9,
          p90: 42.3,
        },
        weekend: {
          days: 1162,
          median: 20.6,
          p90: 35.9,
        },
      },
    ],
  },
  episode: {
    firstDay: "2015-12-27",
    peakFirstDay: "2016-01-03",
    peakMean: 91.6,
    pm25: [
      75.6,
      35.5,
      20.5,
      88.5,
      null,
      40.0,
      44.0,
      73.7,
      95.9,
      57.5,
      71.2,
      133.8,
      144.6,
      64.5,
      9.0,
      22.3,
      34.1,
      51.1,
      28.2,
      13.8,
      20.1,
    ],
    temperatureMean: [
      1.3, -0.8, 0.5, 2.1, -3.1, -2.3, -2.2, -3.9, -8.0, -5.9, -0.0, -0.4, -1.2, 3.1, 4.2, 10.4, 7.2, 3.9,
      1.4, 2.6, 0.2,
    ],
    boundaryLayerMax: [
      110.0, 120.0, 255.0, 495.0, 805.0, 340.0, 385.0, 665.0, 285.0, 155.0, 490.0, 305.0, 95.0, 70.0, 115.0,
      1360.0, 1225.0, 390.0, 250.0, 360.0, 1240.0,
    ],
    boundaryLayerMin: [
      10.0, 10.0, 15.0, 115.0, 25.0, 10.0, 20.0, 45.0, 45.0, 10.0, 130.0, 15.0, 10.0, 15.0, 20.0, 65.0, 15.0,
      15.0, 15.0, 15.0, 25.0,
    ],
    windMean: [
      1.3, 1.0, 1.1, 2.1, 1.5, 0.6, 1.6, 3.2, 1.2, 0.9, 2.1, 1.6, 1.1, 1.0, 1.8, 4.4, 2.0, 1.7, 1.4, 1.2, 2.8,
    ],
  },
  sources: [
    {
      name: "European Environment Agency, Air Quality Download Service (E1a verified, E2a up-to-date)",
      url: "https://eeadmz1-downloads-webapp.azurewebsites.net/",
    },
    {
      name: "Weather data by Open-Meteo.com (ERA5 reanalysis)",
      url: "https://open-meteo.com/",
      license: "CC-BY-4.0",
    },
  ],
};

/** Three days of the last twelve months, PM10 standing in for PM2.5, weather a day behind. */
export const AIR_RECENT_RAW = {
  firstDay: "2025-12-19",
  lastDay: "2025-12-21",
  pollutant: "pm10",
  samplingPoint: "HR/HR_DOC_TYPE_D_SPO_1077",
  kind: "hourMean",
  unverifiedFrom: "2025-12-20",
  measuredThrough: "2025-12-21",
  weatherThrough: "2025-12-20",
  values: [30.5, null, 75.2],
  temperatureMean: [1.5, 2.5, null],
  boundaryLayerMax: [400, 600, null],
  boundaryLayerMin: [20, 30, null],
  windMean: [1.2, 2.2, null],
};
