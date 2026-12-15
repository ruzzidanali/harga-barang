"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { matchDistrict, nearestDistrict, type Area } from "@/lib/area";
import { districtCentres } from "@/lib/districtCentres";
import { setCookie } from "@/lib/clientCookies";
import { t, type Lang } from "@/lib/i18n";

type Props = { area: Area | null; districts: Area[]; lang: Lang; variant?: "chip" | "button" };

export default function AreaPicker({ area, districts, lang, variant = "chip" }: Props) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState(area?.state ?? "");
  const [district, setDistrict] = useState(area?.district ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const states = useMemo(() => [...new Set(districts.map((d) => d.state))], [districts]);
  const inState = useMemo(() => districts.filter((d) => d.state === state).map((d) => d.district), [districts, state]);

  const open = () => {
    setState(area?.state ?? "");
    setDistrict(area?.district ?? "");
    setMessage(null);
    dialog.current?.showModal();
  };

  const save = (a: Area) => {
    setCookie("hb_area", JSON.stringify(a));
    dialog.current?.close();
    router.refresh();
  };

  const locate = () => {
    if (!("geolocation" in navigator)) {
      setMessage(t(lang, "locationFailed"));
      return;
    }
    setBusy(true);
    setMessage(t(lang, "locating"));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBusy(false);
        const centre = nearestDistrict(pos.coords.latitude, pos.coords.longitude, districtCentres);
        const match = centre ? matchDistrict(centre, districts) : null;
        if (match) {
          save(match);
        } else {
          if (centre) setState(states.find((s) => s.toLowerCase().includes(centre.state.toLowerCase())) ?? "");
          setMessage(t(lang, "locationNoMatch"));
        }
      },
      () => {
        setBusy(false);
        setMessage(t(lang, "locationFailed"));
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 600_000 },
    );
  };

  return (
    <>
      {variant === "chip" ? (
        <button
          type="button"
          onClick={open}
          className="flex max-w-[11rem] items-center gap-1.5 truncate rounded-full border border-rule bg-card px-3 py-1.5 text-xs font-medium hover:border-accent"
          aria-label={t(lang, "changeArea")}
        >
          <span aria-hidden>📍</span>
          <span className="truncate">{area ? area.district : t(lang, "pickArea")}</span>
        </button>
      ) : (
        <button type="button" onClick={open} className="rounded-xl bg-accent px-5 py-3 font-semibold text-white hover:bg-ink">
          {area ? t(lang, "changeArea") : t(lang, "pickArea")}
        </button>
      )}

      <dialog
        ref={dialog}
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl border border-rule bg-card p-0 text-ink shadow-xl backdrop:bg-ink/40"
        aria-labelledby="area-title"
      >
        <form
          method="dialog"
          className="space-y-4 p-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (state && district) save({ state, district });
          }}
        >
          <h2 id="area-title" className="text-lg font-semibold">
            {t(lang, "pickArea")}
          </h2>

          <button
            type="button"
            onClick={locate}
            disabled={busy}
            className="w-full rounded-xl border border-accent bg-accent-soft px-4 py-3 font-semibold text-accent disabled:opacity-60"
          >
            📍 {t(lang, "nearMe")}
          </button>
          {message && (
            <p className="text-sm text-muted" role="status">
              {message}
            </p>
          )}

          <label className="block text-sm">
            <span className="mb-1 block font-medium">{t(lang, "state")}</span>
            <select
              value={state}
              onChange={(e) => {
                setState(e.target.value);
                setDistrict("");
              }}
              className="w-full rounded-lg border border-rule bg-paper px-3 py-2"
              required
            >
              <option value="" disabled>
                —
              </option>
              {states.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">{t(lang, "district")}</span>
            <select
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="w-full rounded-lg border border-rule bg-paper px-3 py-2"
              disabled={!state}
              required
            >
              <option value="" disabled>
                —
              </option>
              {inState.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => dialog.current?.close()} className="rounded-lg px-4 py-2 text-sm text-muted hover:text-ink">
              {t(lang, "cancel")}
            </button>
            <button type="submit" disabled={!state || !district} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-paper disabled:opacity-40">
              {t(lang, "save")}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
