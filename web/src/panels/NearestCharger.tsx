import { ExternalLink, LocateFixed } from "lucide-react";
import { useMemo, useState } from "react";

import { useAsync } from "../app/useAsync";
import {
  loadFastChargers,
  navigationUrl,
  nearestFast,
  NEAREST_WITHIN_KM,
  type ChargingPlace,
} from "../data/fastChargers";
import { useI18n } from "../i18n";
import type { Locate } from "./ChangesPanel";
import styles from "./NearestCharger.module.css";

export interface NearestChargerProps {
  /** the build's file of fast charging stations */
  url: string;
  /** the middle of the map, for a reader who does not share a location or plans for another place */
  mapCenter: { lat: number; lng: number } | null;
  onLocate: (target: Locate) => void;
}

interface Props extends NearestChargerProps {
  /** switches "fast only" off, so that the stations of unknown speed show on the map; absent when it is off */
  onShowAll?: () => void;
}

/**
 * The nearest fast charging stations. The location is asked for only on a press and stays in this component:
 * the list is worked out here, the map does not move to the reader, and nothing goes into the page's address.
 */
export function NearestCharger({ url, mapCenter, onLocate, onShowAll }: Props) {
  const i18n = useI18n();
  const { t, plural } = i18n;
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState<{ lat: number; lon: number } | null>(null);
  const [asking, setAsking] = useState(false);
  const [refused, setRefused] = useState(false);
  const [data, retry] = useAsync(from ? url : null, (signal) => loadFastChargers(url, signal));
  const nearest = useMemo(
    () => (from && data?.status === "ready" ? nearestFast(data.value, from) : null),
    [data, from],
  );

  const locate = (): void => {
    setRefused(false);
    if (!("geolocation" in navigator)) {
      setRefused(true);
      return;
    }
    setAsking(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setAsking(false);
        setFrom({ lat: coords.latitude, lon: coords.longitude });
      },
      () => {
        setAsking(false);
        setRefused(true);
      },
      { maximumAge: 60_000, timeout: 10_000 },
    );
  };

  const about = (place: ChargingPlace): string =>
    [
      place.maxKw === null
        ? t("nearChargerNoPower")
        : t("nearChargerPower", { kw: i18n.number(place.maxKw) }),
      place.sockets.map((kind) => t(`socket_${kind}`)).join(", "),
      place.stations > 1 ? plural("nearChargerStations", place.stations) : "",
      place.customersOnly ? t("nearChargerCustomers") : "",
      i18n.country(place.country),
    ]
      .filter(Boolean)
      .join("; ");

  return (
    <div className={styles.near}>
      <button
        type="button"
        className={styles.button}
        aria-expanded={open}
        aria-controls="nearest-charger"
        onClick={() => {
          setOpen((o) => !o);
        }}
      >
        <LocateFixed size={15} strokeWidth={1.75} aria-hidden="true" />
        {t("nearCharger")}
      </button>
      {open && (
        <div id="nearest-charger" className={styles.body}>
          <div className={styles.from}>
            <button type="button" className={styles.button} onClick={locate}>
              {t("hereUseDevice")}
            </button>
            {mapCenter && (
              <button
                type="button"
                className={styles.button}
                onClick={() => {
                  setRefused(false);
                  setFrom({ lat: mapCenter.lat, lon: mapCenter.lng });
                }}
              >
                {t("hereUseMap")}
              </button>
            )}
          </div>
          <p className={styles.note}>{t("nearChargerPrivacy")}</p>
          <div role="status">
            {refused && <p className={styles.note}>{t("hereNoLocation")}</p>}
            {(asking || data?.status === "loading") && <p className={styles.note}>{t("loadingData")}</p>}
            {data?.status === "error" && (
              <p className={styles.note}>
                {t("nearChargerFailed")}{" "}
                <button type="button" className={styles.link} onClick={retry}>
                  {t("retry")}
                </button>
              </p>
            )}
            {nearest?.places.length === 0 && (
              <p className={styles.note}>{t("nearChargerNone", { km: i18n.number(NEAREST_WITHIN_KM) })}</p>
            )}
            {nearest && nearest.unknownNearer > 0 && (
              <p className={styles.note}>
                {plural(
                  nearest.places.length > 0 ? "nearChargerCloser" : "nearChargerUnknown",
                  nearest.unknownNearer,
                )}{" "}
                {onShowAll && (
                  <button type="button" className={styles.link} onClick={onShowAll}>
                    {t("nearChargerShowAll")}
                  </button>
                )}
              </p>
            )}
          </div>
          {nearest && nearest.places.length > 0 && (
            <>
              <ol className={styles.list} aria-label={t("nearChargerList")}>
                {nearest.places.map((place) => (
                  <li key={place.id}>
                    <button
                      type="button"
                      className={styles.place}
                      onClick={() => {
                        onLocate({ id: place.id, layer: "chargers", lon: place.lon, lat: place.lat });
                      }}
                    >
                      <span className={styles.name}>
                        <strong>{place.label ?? t("legendCharger")}</strong>
                        <span>{i18n.distance(place.metres)}</span>
                      </span>
                      <span className={styles.about}>{about(place)}</span>
                    </button>
                    <a
                      className={styles.go}
                      href={navigationUrl(place)}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={t("nearChargerGoTo", { name: place.label ?? t("legendCharger") })}
                    >
                      {t("nearChargerGo")}
                      <ExternalLink size={13} strokeWidth={1.75} aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ol>
              <p className={styles.note}>{t("nearChargerNote")}</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
