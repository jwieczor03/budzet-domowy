export const warsawZone = "Europe/Warsaw";

const dateKey = new Intl.DateTimeFormat("en-CA", {
  timeZone: warsawZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const fullDate = new Intl.DateTimeFormat("pl-PL", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});

const shortDate = new Intl.DateTimeFormat("pl-PL", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
});

export const today = () => dateKey.format(new Date());
export const displayDate = (date: string) =>
  fullDate.format(new Date(`${date}T00:00:00Z`));
export const displayShortDate = (date: string) =>
  shortDate.format(new Date(`${date}T00:00:00Z`));
