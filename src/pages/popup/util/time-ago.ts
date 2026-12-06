// "3 hours ago" etc. Same output as the `twas` package it replaces; in other
// languages, Chrome's own wording (Intl.RelativeTimeFormat).
import { lang } from "./i18n";

let format: Intl.RelativeTimeFormat | undefined;
const units = (size: number, n: number) =>
  n >= size ? Math.round(n / size) : 0;

export default function timeAgo(time: number, now = Date.now()): string {
  const seconds = (now - time) / 1000;
  if (seconds <= 1 && lang === "en") return "just now";
  const minutes = units(60, seconds);
  const hours = units(60, minutes);
  const days = units(24, hours);
  const weeks = units(7, days);
  const months = units(30, days);
  const years = units(12, months);
  const [n, unit] =
    years > 0
      ? [years, "year"]
      : months > 0
        ? [months, "month"]
        : weeks > 0
          ? [weeks, "week"]
          : days > 0
            ? [days, "day"]
            : hours > 0
              ? [hours, "hour"]
              : minutes > 0
                ? [minutes, "minute"]
                : [seconds, "second"];
  const rounded = Math.round(n);
  if (lang !== "en") {
    format ??= new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
    return format.format(-rounded, unit as Intl.RelativeTimeFormatUnit);
  }
  const count = rounded === 1 ? (n === hours ? "an" : "a") : rounded;
  return `${count} ${unit}${rounded > 1 ? "s" : ""} ago`;
}
