const madrid = new Intl.DateTimeFormat("en", {
  timeZone: "Europe/Madrid",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's date in Madrid as YYYY-MM-DD, whatever the time zone of the device. */
export function todayInMadrid(now: Date = new Date()): string {
  const parts = madrid.formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
