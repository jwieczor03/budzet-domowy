// A local time during the transition is absent in March or occurs twice in October.
// Reject both rather than silently choose an offset the user did not specify.
export function isUnambiguousWarsaw(date, time) {
  const [year, month, day] = date.split("-").map(Number);
  if ((month !== 3 && month !== 10) || !time.startsWith("02:")) return true;
  const last = new Date(Date.UTC(year, month, 0));
  const transition = last.getUTCDate() - last.getUTCDay();
  return day !== transition;
}
export function warsawLocalToEpoch(value) {
  const [date, time] = value.split("T");
  if (!isUnambiguousWarsaw(date, time))
    throw new Error("Niejednoznaczna godzina w Warszawie.");
  const [year, month, day] = date.split("-").map(Number),
    [hour, minute] = time.split(":").map(Number);
  const last = new Date(Date.UTC(year, month, 0));
  const transition = last.getUTCDate() - last.getUTCDay();
  const dst =
    (month > 3 && month < 10) ||
    (month === 3 && (day > transition || (day === transition && hour >= 3))) ||
    (month === 10 && (day < transition || (day === transition && hour < 2)));
  return (
    Date.UTC(year, month - 1, day, hour, minute) - (dst ? 120 : 60) * 60000
  );
}
export function addWarsawMinutes(value, minutes) {
  const d = new Date(warsawLocalToEpoch(value) + minutes * 60000);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Warsaw",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}
