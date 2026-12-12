const escapeText = (s) =>
  String(s)
    .replaceAll("\\", "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replaceAll(",", "\\,")
    .replaceAll(";", "\\;");
function fold(line) {
  const encoder = new TextEncoder();
  let out = "",
    part = "";
  for (const char of line) {
    if (encoder.encode(part + char).length > 75) {
      out += part + "\r\n";
      part = " ";
    }
    part += char;
  }
  return out + part;
}
function localDateTime(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))
    throw new Error("Oczekiwano daty YYYY-MM-DDTHH:mm.");
  const [date, time] = value.split("T");
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day ||
    hour > 23 ||
    minute > 59
  )
    throw new Error("Niepoprawna data lub godzina.");
  return value.replaceAll("-", "").replace(":", "") + "00";
}

function eventTiming(event) {
  if (event.date !== undefined) {
    const date = localDateTime(`${event.date}T00:00`).slice(0, 8);
    return [`DTSTART;VALUE=DATE:${date}`];
  }
  const start = localDateTime(event.start);
  const startLine = `DTSTART;TZID=Europe/Warsaw:${start}`;
  if (event.duration === undefined) {
    const end = localDateTime(event.end);
    if (end <= start) throw new Error("Koniec musi następować po początku.");
    return [startLine, `DTEND;TZID=Europe/Warsaw:${end}`];
  }
  if (
    !Number.isInteger(event.duration) ||
    event.duration < 1 ||
    event.duration > 1440
  )
    throw new Error("Niepoprawny czas trwania.");
  return [startLine, `DURATION:PT${event.duration}M`];
}

export function renderCalendar(input) {
  if (!Array.isArray(input.events)) throw new Error("Brak listy wydarzeń.");
  const ids = new Set();
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Aktywnosc//Calendar Probe 1//PL",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Aktywność",
    "X-WR-TIMEZONE:Europe/Warsaw",
    "BEGIN:VTIMEZONE",
    "TZID:Europe/Warsaw",
    "BEGIN:DAYLIGHT",
    "TZOFFSETFROM:+0100",
    "TZOFFSETTO:+0200",
    "TZNAME:CEST",
    "DTSTART:19700329T020000",
    "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
    "END:DAYLIGHT",
    "BEGIN:STANDARD",
    "TZOFFSETFROM:+0200",
    "TZOFFSETTO:+0100",
    "TZNAME:CET",
    "DTSTART:19701025T030000",
    "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];
  for (const event of input.events) {
    if (!/^[a-zA-Z0-9_-]{1,100}$/.test(event.id) || ids.has(event.id))
      throw new Error("Niepoprawny lub powtórzony identyfikator.");
    ids.add(event.id);
    if (event.skipped) continue;
    if (
      !["activity", "supplement"].includes(event.kind) ||
      typeof event.title !== "string" ||
      !event.title.trim() ||
      event.title.length > 200
    )
      throw new Error("Niepoprawne wydarzenie.");
    const timing = eventTiming(event);
    if (!Number.isInteger(event.sequence) || event.sequence < 0)
      throw new Error("Wymagana nieujemna wersja wydarzenia.");
    const stamp = new Date(input.updatedAt);
    if (Number.isNaN(stamp.valueOf()))
      throw new Error("Niepoprawny updatedAt.");
    const utc = stamp
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.id}@aktywnosc-proba.local`,
      `DTSTAMP:${utc}`,
      `LAST-MODIFIED:${utc}`,
      `SEQUENCE:${event.sequence}`,
      ...timing,
      `SUMMARY:${escapeText(event.title)}`,
    );
    if (event.daily) lines.push("RRULE:FREQ=DAILY");
    if (event.date === undefined) {
      lines.push(
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:${escapeText(event.title)}`,
        `TRIGGER:${event.kind === "activity" ? "-PT15M" : "-PT0M"}`,
        "END:VALARM",
      );
    }
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

function activityEvent(entry, sequence, allDay = false) {
  return {
    id: `activity-${entry.id}`,
    kind: "activity",
    title: entry.title,
    ...(allDay
      ? { date: entry.date }
      : { start: `${entry.date}T${entry.time}`, duration: entry.duration }),
    sequence,
  };
}

export function calendarForEntries(entries, updatedAt, sequence) {
  return renderCalendar({
    updatedAt,
    events: entries.map((entry) => activityEvent(entry, sequence, true)),
  });
}

export function calendarForState(state, updatedAt, sequence) {
  const events = state.entries
    .filter((e) => !state.illness.includes(e.date))
    .map((entry) => activityEvent(entry, sequence));
  for (const [key, title] of [
    ["creatine", "Kreatyna"],
    ["protein", "Białko"],
  ]) {
    const time = state.supplements?.[key];
    if (!time) continue;
    const start = `2020-01-01T${time}`;
    events.push({
      id: `supplement-${key}`,
      kind: "supplement",
      title,
      start,
      duration: 5,
      sequence,
      daily: true,
    });
  }
  return renderCalendar({ updatedAt, events });
}
