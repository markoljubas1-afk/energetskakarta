/**
 * The seats of Croatia's counties, for the distances on the page about charging stations. Their places are
 * from GeoNames (CC BY 4.0, https://www.geonames.org), read on 2026-12-27: its places of the class PPLA, and
 * the capital, which is the seat of Zagreb County as well. The page names the source.
 */
export interface CountySeat {
  geonames: number;
  name: string;
  lon: number;
  lat: number;
}

export const COUNTY_SEATS: readonly CountySeat[] = [
  { geonames: 3203982, name: "Bjelovar", lon: 16.85071, lat: 45.89789 },
  { geonames: 3202888, name: "Čakovec", lon: 16.43389, lat: 46.38444 },
  { geonames: 3201047, name: "Dubrovnik", lon: 18.10909, lat: 42.64125 },
  { geonames: 3199873, name: "Gospić", lon: 15.37472, lat: 44.54611 },
  { geonames: 3345300, name: "Karlovac", lon: 15.55, lat: 45.49167 },
  { geonames: 3197728, name: "Koprivnica", lon: 16.8297, lat: 46.16364 },
  { geonames: 3197369, name: "Krapina", lon: 15.8737, lat: 46.16076 },
  { geonames: 3193935, name: "Osijek", lon: 18.6942, lat: 45.55066 },
  { geonames: 3193561, name: "Pazin", lon: 13.93945, lat: 45.23917 },
  { geonames: 3190589, name: "Požega", lon: 17.68528, lat: 45.34028 },
  { geonames: 3191648, name: "Rijeka", lon: 14.44241, lat: 45.32673 },
  { geonames: 3190813, name: "Sisak", lon: 16.37748, lat: 45.46608 },
  { geonames: 3190586, name: "Slavonski Brod", lon: 18.0163, lat: 45.16158 },
  { geonames: 3190261, name: "Split", lon: 16.43915, lat: 43.50891 },
  { geonames: 3190941, name: "Šibenik", lon: 15.8942, lat: 43.73429 },
  { geonames: 3188383, name: "Varaždin", lon: 16.33778, lat: 46.30444 },
  { geonames: 3187694, name: "Virovitica", lon: 17.38555, lat: 45.83448 },
  { geonames: 3187047, name: "Vukovar", lon: 19.00225, lat: 45.35161 },
  { geonames: 3186952, name: "Zadar", lon: 15.22514, lat: 44.11578 },
  { geonames: 3186886, name: "Zagreb", lon: 15.97798, lat: 45.81444 },
];
